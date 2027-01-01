import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Sculptor, createCityMaterials } from '../src/game/Sculptor.js';
import { SignAtlas, flattenColors, bake } from '../src/game/LandmarkKit.js';
import { buildLandmarkBuildings, inForecourt, SKINS } from '../src/game/LandmarkBuildings.js';
import { BUILDINGS } from '../src/config/worldData.js';
import * as street from '../src/game/LandmarkStreet.js';

test('every sign gets its own part of the sheet', () => {
  const signs = new SignAtlas();
  for (let i = 0; i < 60; i++) signs.add(`SIGN ${i % 40}`, '#ff2a85', i % 7 ? 6 : 1, i % 7 ? 1.5 : 5, 0, 0, 0);
  const { regions, width, height } = signs.layout();
  const all = [...regions.values()];
  for (const [i, a] of all.entries()) {
    assert.ok(a.u + a.w <= width && a.v + a.h <= height);
    for (const b of all.slice(i + 1)) assert.ok(a.u + a.w <= b.u || b.u + b.w <= a.u || a.v + a.h <= b.v || b.v + b.h <= a.v);
  }
});

test('landmarks build without a document and leave their doorways open', () => {
  const s = new Sculptor();
  buildLandmarkBuildings(s, new SignAtlas());
  assert.ok(s.build(createCityMaterials(), (o) => o).children.length > 0);
  const hotel = BUILDINGS.find((b) => b.id === 'ei-oceanview');
  assert.equal(inForecourt(hotel.x, hotel.z), false);
  assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, z]) => inForecourt(hotel.x + x * (hotel.w / 2 + 3), hotel.z + z * (hotel.d / 2 + 3))));
});

test('joining meshes keeps the ones their owner still moves', () => {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  const mesh = (color) => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color }));
  const rotor = mesh('#111111');
  root.add(mesh('#ff0000'), mesh('#00ff00'), mesh('#0000ff'), rotor);
  scene.add(root);
  flattenColors({ scene, group: root, rotor }, root, createCityMaterials());
  assert.equal(root.children.length, 2);
  assert.ok(root.children.includes(rotor));
});

test('boats, arches and the petrol station draw with finite corners', () => {
  const s = new Sculptor();
  const signs = new SignAtlas();
  street.drawSpeedYacht(s, '#ff2a85', '#6fffe9');
  street.drawSuperYacht(s);
  street.drawCargoShip(s);
  street.drawRaceArch(s, signs, 0, 0, 0, 0, 'x');
  street.drawGasStation(s, signs, 0, 0, 0);
  const meshes = s.build(createCityMaterials()).children;
  assert.ok(meshes.every((m) => m.geometry.attributes.position.array.every(Number.isFinite)));
});

test('a baked thing keeps one mesh for each look, though its small parts span several squares', () => {
  const group = bake(createCityMaterials(), (s) => {
    for (const z of [-90, 0, 90]) s.add('box', 0, 0, z, 1, 1, 1, '#ffffff', { near: true });
    s.add('box', 0, 0, 0, 1, 1, 1, '#ffffff');
  });
  assert.equal(group.children.length, 2);
  assert.deepEqual(group.children.map((m) => !!m.userData.reach).sort(), [false, true]);
});

test('posts in front of landmarks are solid and leave the doorway open', async () => {
  const { BUILDINGS, FENCE_AABBS, BUILDING_AABBS } = await import('../src/config/worldData.js');
  const { facing } = await import('../src/config/landmarkPosts.js');
  const posts = FENCE_AABBS.filter((p) => p.id.startsWith('post-'));
  assert.ok(posts.length > 40);
  for (const b of BUILDINGS) {
    const [sin, cos] = [Math.round(Math.sin(facing(b))), Math.round(Math.cos(facing(b)))];
    const half = (sin ? b.w : b.d) / 2;
    // the walk from the kerb to the middle of the door
    for (let out = 0.6; out < 6; out += 0.6) {
      const [x, z] = [b.x + (half + out) * sin, b.z + (half + out) * cos];
      const hit = posts.find((p) => x > p.minX - 0.6 && x < p.maxX + 0.6 && z > p.minZ - 0.6 && z < p.maxZ + 0.6);
      assert.ok(!hit, `${b.id} door blocked by ${hit?.id}`);
    }
  }
  for (const p of posts) assert.ok(!BUILDING_AABBS.some((a) => p.minX > a.minX && p.maxX < a.maxX && p.minZ > a.minZ && p.maxZ < a.maxZ), `${p.id} is buried in a building`);
});

test('every tower wears its own skin, and all of them draw with finite corners', () => {
  const towers = BUILDINGS.filter((b) => b.deco === 'skyscraper');
  assert.equal(new Set(towers.map((b) => `${SKINS[b.id].mode} ${SKINS[b.id].glass} ${SKINS[b.id].frame}`)).size, towers.length);
  const s = new Sculptor();
  buildLandmarkBuildings(s, new SignAtlas());
  assert.ok(s.build(createCityMaterials()).children.every((m) => m.geometry.attributes.position.array.every(Number.isFinite)));
});

test('nothing hides a landmark door, villa garden walls leave the gate open and stay off the road', async () => {
  const { BUILDINGS, CITY_FILLER_BUILDINGS, ROADS } = await import('../src/config/worldData.js');
  const { blocksArrival, gardenWalls, facing } = await import('../src/config/landmarkPosts.js');
  assert.ok(CITY_FILLER_BUILDINGS.every((h) => !blocksArrival(BUILDINGS, h.x, h.z, h.w / 2, h.d / 2)));
  for (const b of BUILDINGS) {
    for (const { u, out, len } of gardenWalls(b)) {
      assert.ok(Math.abs(u) - len / 2 >= 2, `${b.id} wall closes the gate`);
      const z = b.z + (b.d / 2 + out) * Math.round(Math.cos(facing(b)));
      assert.ok(!ROADS.horizontal.some((r) => Math.abs(z - r.z) < r.width / 2 + 2 && b.x > r.minX && b.x < r.maxX), `${b.id} wall stands on the pavement`);
    }
  }
});

test('the squares before landmarks stop at the next building and leave pickups in the open', async () => {
  const { decorateLandmarks } = await import('../src/game/LandmarkDetails.js');
  const { CITY_PLACES } = await import('../src/config/cityPlaces.js');
  const { INITIAL_PICKUPS } = await import('../src/config/worldData.js');
  const s = new Sculptor();
  const add = s.add;
  const beds = [];
  let paving = 0;
  s.add = function (shape, x, y, z, w, h, d, ...rest) {
    const [cos, sin] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    const at = { x: this.x + x * cos + z * sin, z: this.z - x * sin + z * cos };
    if (shape === 'slab' && y === 0.09 && h === 0.08) {
      paving++;
      for (const p of [...BUILDINGS, ...CITY_PLACES]) assert.ok(Math.abs(at.x - p.x) >= p.w / 2 || Math.abs(at.z - p.z) >= p.d / 2, `paving inside ${p.id} at ${at.x}, ${at.z}`);
    }
    if (shape === 'box' && y === 0.3 && w === 3.2 && d === 2.2) beds.push(at);
    return add.call(this, shape, x, y, z, w, h, d, ...rest);
  };
  for (const _ of decorateLandmarks(s));
  assert.ok(paving > 50 && beds.length > 20, `${paving} ${beds.length}`);
  for (const p of INITIAL_PICKUPS) for (const b of beds) assert.ok(Math.hypot(b.x - p.x, b.z - p.z) > 1.9, `a bed over ${p.id}`);
});
