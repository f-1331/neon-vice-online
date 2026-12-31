import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildSmallCraft } from '../src/game/LandVehicles.js';

test('a small craft keeps a handle on both bike wheel groups so they can lean with the body', () => {
  const data = (a, b, c, d) => ({ data: new Uint8ClampedArray((c ?? a) * (d ?? b) * 4) });
  const ctx = new Proxy({}, { get: (t, k) => (/ImageData/.test(k) ? data : () => ({ addColorStop() {}, measureText: () => ({ width: 1 }) })) });
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const mat = new THREE.MeshStandardMaterial();
  const rig = { model: 'chopper', chassisGroup: new THREE.Group(), group: new THREE.Group(), wheelMeshes: [], frontWheelPivots: [] };
  for (const k of ['headlightMat', 'taillightMat', 'taillightGlowMat', 'underglowMat']) rig[k] = mat;
  const m = new Proxy({ track: (x) => x }, { get: (t, k) => t[k] ?? mat });
  buildSmallCraft(rig, m, { beam: null, glow: null });
  assert.equal(rig.rearWheelPivot.parent, rig.group);
  assert.equal(rig.frontWheelPivots[0].parent, rig.group);
});

test('lettering stays out of far copies, and a taxiing Puffin does not bank into the ground', async () => {
  const { VehicleRig } = await import('../src/game/VehicleMesh.js');
  const lettered = [];
  new VehicleRig({ model: 'ambulance' }).chassisGroup.traverse((o) => o.material?.map && o.material.alphaTest && lettered.push(o.material));
  assert.equal(lettered.length, 1);
  assert.ok(lettered[0].transparent);
  const rig = new VehicleRig({ model: 'dodo' });
  const roll = (altitude) => {
    for (let i = 0; i < 30; i++) rig.updateVisuals({ speed: 10, steer: 1, occupied: true, altitude, dt: 0.05 });
    return Math.abs(rig.chassisGroup.rotation.z);
  };
  assert.ok(roll(0) < 0.01);
  assert.ok(roll(30) > 0.25);
});
