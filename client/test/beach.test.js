import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildBeach } from '../src/game/BeachLife.js';
import { SHAPES } from '../src/game/Sculptor.js';
import { TRAFFIC_ROUTES } from '../src/game/TrafficSystem.js';
import { BEACH_SOLIDS, shoreX } from '../src/config/beachLayout.js';
import { BUILDING_AABBS, INITIAL_PICKUPS, INITIAL_VEHICLES, ROADS, SAFE_SPAWNS } from '../src/config/worldData.js';
import { KEEP_CLEAR } from '../src/config/keepClear.js';
import { HIDDEN_PACKAGES } from '../src/config/sideActivities.js';

const gap = (b, x, z) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
const overlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

test('nothing solid on the beach is in the way of a road, a spawn, a pickup, a parked vehicle, a walker or a building', () => {
  const spots = [
    ...INITIAL_VEHICLES.map((p) => [p.x, p.z, 2.6, 'vehicle']),
    ...INITIAL_PICKUPS.map((p) => [p.x, p.z, 1.5, 'pickup']),
    ...SAFE_SPAWNS.map((p) => [p.x, p.z, 2, 'spawn']),
    ...HIDDEN_PACKAGES.map((p) => [p.x, p.z, 1.5, 'package']),
    ...KEEP_CLEAR.map(([x, z]) => [x, z, 1.5, 'keep clear']),
  ];
  const roads = [
    ...ROADS.vertical.map((r) => ({ minX: r.x - r.width / 2, maxX: r.x + r.width / 2, minZ: r.minZ, maxZ: r.maxZ })),
    ...ROADS.horizontal.map((r) => ({ minX: r.minX, maxX: r.maxX, minZ: r.z - r.width / 2, maxZ: r.z + r.width / 2 })),
  ];
  const others = BUILDING_AABBS.filter((b) => !b.id.startsWith('beach-'));
  assert.equal(BUILDING_AABBS.length - others.length, BEACH_SOLIDS.length, 'the beach solids are bumped into');
  for (const b of BEACH_SOLIDS) {
    for (const [x, z, r, what] of spots) assert.ok(gap(b, x, z) > r, `${b.id} is on a ${what} at ${x},${z}`);
    for (const road of roads) assert.ok(!overlap(b, road), `${b.id} is on a road`);
    for (const other of [...others, ...BEACH_SOLIDS]) if (other !== b) assert.ok(!overlap(b, other), `${b.id} overlaps ${other.id}`);
    for (const w of TRAFFIC_ROUTES) {
      if (w.laneX !== undefined && w.id.startsWith('ped')) {
        assert.ok(!(w.laneX > b.minX - 1 && w.laneX < b.maxX + 1 && b.maxZ > w.min && b.minZ < w.max), `${b.id} is on ${w.id}`);
      }
    }
    // towers, kiosks and bars stand on dry sand; only the pier goes out to sea
    if (!b.id.includes('pier') && b.maxX < 520) assert.ok(b.maxX < shoreX((b.minZ + b.maxZ) / 2) - 2, `${b.id} is in the water`);
  }
});

test('the beach builds without a page, the same every time, and within its triangle budget', () => {
  const material = () => new THREE.MeshBasicMaterial();
  const build = () => buildBeach({ solid: material(), glass: material(), glow: material(), leaf: material() });
  const measure = (beach) => {
    const tris = { far: 0, mid: 0, near: 0 };
    let sum = 0;
    for (const mesh of beach.group.children) {
      if (mesh === beach.night) continue;
      const reach = mesh.userData.reach;
      tris[reach > 200 ? 'far' : reach > 60 ? 'mid' : 'near'] += mesh.geometry.index.count / 3;
      const p = mesh.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 97) sum += p[i];
    }
    return { tris, sum };
  };
  const beach = build();
  const first = measure(beach);
  assert.deepEqual(measure(build()), first);
  // whole-map totals; a view only draws the cells in front of the camera and near enough
  // far is what every view pays for, so it has the tightest limit
  assert.ok(first.tris.far < 78000, `far ${first.tris.far}`);
  assert.ok(first.tris.mid < 190000, `mid ${first.tris.mid}`);
  assert.ok(first.tris.near < 205000, `near ${first.tris.near}`);
  assert.ok(beach.flags.length >= 4);
  // the low preset draws the small things from closer, and gets the distance back with the preset
  const far = beach.group.children.find((mesh) => mesh.userData.reach > 200);
  const smallReach = () => Math.min(...beach.group.children.map((mesh) => mesh.userData.reach ?? Infinity));
  const full = smallReach();
  far.onBeforeRender(null, null, { far: 520 });
  assert.ok(smallReach() < full, `low ${smallReach()}`);
  far.onBeforeRender(null, null, { far: 680 });
  assert.equal(smallReach(), full);
  beach.setNight(0);
  assert.equal(beach.night.visible, false);
  beach.setNight(1);
  assert.equal(beach.night.visible, true);
});

// the city's materials draw one side only: a face wound the wrong way is a hole in the cushion
test('the lounger cushion and the flame tongue are closed solids with every face turned outwards', () => {
  for (const name of ['beSling', 'beFlame']) closed(SHAPES[name]);
});

function closed({ pos, index }) {
  const corner = (i) => new THREE.Vector3().fromArray(pos, index[i] * 3);
  const edges = new Map();
  let volume = 0;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [corner(i), corner(i + 1), corner(i + 2)];
    volume += tri[0].dot(tri[1].clone().cross(tri[2])) / 6;
    for (let k = 0; k < 3; k++) {
      const [a, b] = [tri[k], tri[(k + 1) % 3]].map((v) => v.toArray().map((n) => Math.round(n * 1e4) + 0).join());
      edges.set(`${a}>${b}`, (edges.get(`${a}>${b}`) || 0) + 1);
    }
  }
  assert.ok(volume > 0, `volume ${volume}`);
  for (const [e, n] of edges) assert.equal(edges.get(e.split('>').reverse().join('>')), n, `open edge ${e}`);
}
