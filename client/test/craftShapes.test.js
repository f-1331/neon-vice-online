import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { curve, shell, wakeGeometry } from '../src/game/CraftShapes.js';

test('a lofted body keeps its drawn sizes, never overshoots and faces outwards', () => {
  const step = curve([0, 1, 1.1, 2], [2, 2, 1, 1]);
  for (let x = 0; x <= 2; x += 0.01) assert.ok(step(x) >= 1 && step(x) <= 2);

  const body = shell([[-1, 0.3, 0.2, 0.8], [0, 0.6, 0, 1], [1, 0.1, 0.3, 0.6]]);
  assert.ok(Math.abs(body.at(0, Math.PI / 2)[0] - 0.6) < 1e-6);
  assert.ok(Math.abs(body.at(0, 0)[1] - 1) < 1e-6);
  for (const [, y] of body.level(0.7, 1, -0.5, 0.5, 0)) assert.ok(Math.abs(y - 0.7) < 1e-6);

  const g = body.geo(12, 16);
  const [p, n] = [g.attributes.position, g.attributes.normal];
  const v = new THREE.Vector3();
  let volume = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < g.index.count; i += 3) {
    v.fromBufferAttribute(p, g.index.getX(i));
    a.fromBufferAttribute(p, g.index.getX(i + 1));
    b.fromBufferAttribute(p, g.index.getX(i + 2));
    volume += v.dot(a.cross(b)) / 6;
  }
  assert.ok(volume > 1, `wound inside out: ${volume}`);
  for (let i = 0; i < n.count; i++) assert.ok(Number.isFinite(n.getX(i) + p.getX(i)));
});

test('the wake is lit as flat water from either side', () => {
  const w = wakeGeometry({ length: 6, from: 0.8, to: 3.2, tail: 0.85 });
  const n = w.attributes.normal;
  for (let i = 0; i < n.count; i++) assert.deepEqual([n.getX(i), n.getY(i), n.getZ(i)], [0, 1, 0]);
  // every triangle is there with both windings, so no face is a back face lit from below
  const sets = new Map();
  for (let i = 0; i < w.index.count; i += 3) {
    const t = [w.index.getX(i), w.index.getX(i + 1), w.index.getX(i + 2)].sort((a, b) => a - b).join();
    sets.set(t, (sets.get(t) || 0) + 1);
  }
  assert.ok([...sets.values()].every((c) => c === 2));
});

test('the speedboat has a helmsman with hands and its name lies on the flank', async () => {
  const ctx = new Proxy({}, { get: (t, k) => t[k] ?? (() => ctx), set: (t, k, v) => ((t[k] = v), true) });
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const { VehicleRig } = await import('../src/game/VehicleMesh.js');
  const rig = new VehicleRig({ model: 'squalo' });
  assert.ok(rig.driverArmsGroup.children.length > 0);
  let name = null;
  rig.chassisGroup.traverse((o) => { if (o.isMesh && o.material.alphaTest === 0.4 && o.material.map) name ||= o; }); // both flanks baked together
  const p = name.geometry.attributes.position;
  const x = Array.from({ length: p.count }, (_, i) => Math.abs(p.getX(i)));
  assert.ok(Math.max(...x) < 1.08 && Math.min(...x) < 0.99, `stands off the hull: ${Math.min(...x)} to ${Math.max(...x)}`);
});
