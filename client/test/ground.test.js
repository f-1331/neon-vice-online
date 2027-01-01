import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bunkerGeometry, roadMarkings, scatterGround, stripGeometry } from '../src/game/GroundDetail.js';
import { CoverMap, GrassBlades, GRASS_DETAIL } from '../src/game/GrassBlades.js';
import { Sculptor } from '../src/game/Sculptor.js';
import { BRIDGES, ROADS, isPointOnLand, getTerrainHeight } from '../src/config/worldData.js';

test('road paint lies on a road or its pavement, faces up, and keeps to the right', () => {
  const g = roadMarkings();
  const p = g.getAttribute('position');
  const onStreet = (x, z) =>
    ROADS.vertical.some((r) => Math.abs(x - r.x) <= r.width / 2 + 1.01 && z >= r.minZ - 0.01 && z <= r.maxZ + 0.01) ||
    ROADS.horizontal.some((r) => Math.abs(z - r.z) <= r.width / 2 + 1.01 && x >= r.minX - 0.01 && x <= r.maxX + 0.01) ||
    BRIDGES.some((b) => (b.orientation === 'vertical' ? Math.abs(x - b.x) <= b.width / 2 : Math.abs(z - b.z) <= b.width / 2));
  for (let i = 0; i < p.count; i++) assert.ok(onStreet(p.getX(i), p.getZ(i)), `paint off the street at ${p.getX(i)}, ${p.getZ(i)}`);
  const index = g.getIndex().array;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const up = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
    assert.ok(up > 0, 'a face looks down');
  }
  // heading +z on an avenue means its -x side, so the stop lines before a crossing sit left of the centre line in x
  const avenue = ROADS.vertical.find((r) => r.x === 305);
  const crossings = ROADS.horizontal.filter((h) => h.minX <= avenue.x && h.maxX >= avenue.x && h.z > avenue.minZ + 40 && h.z < avenue.maxZ - 40);
  let seen = 0;
  for (const h of crossings) {
    const at = h.z - h.width / 2 - 3.7;
    for (let i = 0; i < p.count; i += 4) {
      if (Math.abs(p.getX(i) - avenue.x) > avenue.width / 2 || Math.abs(Math.abs(p.getZ(i) - at) - 0.22) > 0.01) continue;
      seen++;
      assert.ok(p.getX(i) < avenue.x, `stop line on the wrong side at z ${at}`);
    }
  }
  assert.ok(seen > 0, 'no stop lines found');
});

test('the promenade leaves every cross street open', () => {
  const p = stripGeometry(3.6, 0.12, 314.8, 0.04, -381, 385).getAttribute('position');
  const crossing = ROADS.horizontal.filter((h) => h.minX <= 314.8 && h.maxX >= 314.8 && h.z > -381 && h.z < 385);
  assert.equal(crossing.length, 4);
  // each box is 24 corners; its span in z must not reach into a road
  for (let first = 0; first < p.count; first += 24) {
    const zs = Array.from({ length: 24 }, (_, i) => p.getZ(first + i));
    for (const h of crossing) assert.ok(Math.min(...zs) >= h.z + h.width / 2 - 0.01 || Math.max(...zs) <= h.z - h.width / 2 + 0.01, `paving across the road at z ${h.z}`);
  }
});

test('ground extras stay under 60k near triangles within 110 m of any street corner', () => {
  const s = new Sculptor();
  for (const _ of scatterGround(s, { free: (x, z, pad) => isPointOnLand(x, z, pad) && getTerrainHeight(x, z) < 0.05, taken: () => false }));
  const mesh = s.build({}, (x) => x);
  const found = [];
  mesh.traverse((o) => {
    if (o.isMesh) found.push(o);
  });
  assert.ok(found.length, 'nothing built');
  for (const o of found) o.geometry.computeBoundingSphere();
  let most = 0;
  for (const v of ROADS.vertical) {
    for (const h of ROADS.horizontal) {
      let tris = 0;
      // the same rule the renderer uses for near extras
      for (const o of found) {
        const { center, radius } = o.geometry.boundingSphere;
        if (Math.hypot(center.x - v.x, center.z - h.z) - radius <= 110) tris += o.geometry.getIndex().count / 3;
      }
      most = Math.max(most, tris);
    }
  }
  console.log(`most near ground triangles around a street corner: ${most}`);
  assert.ok(most <= 60000, `${most} triangles`);
});

test('blades grow only on open lawn, within the triangle budget, and not at all on low', () => {
  const world = new THREE.Group();
  const lawn = new THREE.MeshStandardMaterial();
  lawn.userData.lawn = {};
  const slab = (w, d, x, y, z, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), material);
    mesh.position.set(x, y - 0.02, z);
    world.add(mesh);
  };
  slab(200, 200, 0, 0, 0, lawn);
  // a road 6 m wide along z, and a wall across the lawn
  slab(6, 200, 5, 0.05, 0, new THREE.MeshStandardMaterial());
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 8), new THREE.MeshStandardMaterial());
  wall.position.set(-4, 0.5, 6);
  world.add(wall);
  // a paved lot that reaches under the lawn, its top lower than the grass
  slab(4, 4, -6, -0.006, -12, new THREE.MeshStandardMaterial());
  // a flat pavement whose edge falls just past a half-metre line
  slab(3, 30, -11.4, 0.06, 0, new THREE.MeshStandardMaterial());
  // a painted marker ring on the grass, and a thin post
  const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.8, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8 }));
  ring.position.set(-3, 0.08, 2);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 8), new THREE.MeshStandardMaterial());
  post.position.set(-2, 1.5, 8);
  world.add(ring, post);
  const blades = new GrassBlades(world, new THREE.Texture());
  const at = blades.data.array;
  const cell = (x, z) => blades.cover.chunk(x, z, { builds: 1 }).kind[Math.floor((((z % 32) + 32) % 32) * 2) * 64 + Math.floor((((x % 32) + 32) % 32) * 2)];
  assert.ok(cell(-6, -12), 'a slab under the lawn cleared the grass over it');
  for (const name of ['high', 'balanced']) {
    blades.setDetail(name);
    blades.update(0, 0, 8, 0, 0); // camera at the origin looking along +z
    const n = blades.mesh.geometry.instanceCount;
    const tris = (n * blades.mesh.geometry.attributes.position.count) / 3;
    console.log(`${name}: ${n} clumps, ${tris} triangles`);
    assert.ok(n > 1000 && n <= GRASS_DETAIL[name].max && tris <= (name === 'high' ? 45000 : 23000), `${n} clumps`);
    let fringe = 0;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [at[i * 8], at[i * 8 + 1], at[i * 8 + 2]];
      assert.ok(x < 2.25 || x > 7.75, `grass on the road at ${x}, ${z}`); // a blade may spill a hand over the edge
      assert.ok(Math.abs(x + 4) > 0.1 || z < 2.25 || z > 9.75, `grass through the wall at ${x}, ${z}`);
      assert.ok(Math.abs(y) < 0.001 && z > -6, `blade at ${x}, ${y}, ${z}`);
      const r = Math.hypot(x + 3, z - 2);
      assert.ok(r < 0.9 || r > 1.9 || at[i * 8 + 3] > 0.22, `grass through the marker at ${x}, ${z}`);
      if (Math.hypot(x + 2, z - 8) < 0.4) assert.ok(at[i * 8 + 3] > 0.25, 'short grass at the foot of a post');
      if (x > -9.9 && x < -9.65 && z > 0 && z < 10) fringe++;
    }
    assert.ok(fringe > 3, `bare strip beside the pavement: ${fringe} clumps`);
  }
  blades.setDetail('low');
  blades.update(1, 0, 8, 0, 0);
  assert.equal(blades.mesh.geometry.instanceCount, 0);
  // walking on fills the new ground without losing the old
  blades.setDetail('balanced');
  blades.update(2, 0, 8, 0, 0);
  const before = blades.mesh.geometry.instanceCount;
  for (let z = 0.5; z < 6; z += 0.5) blades.update(3, 0, z + 8, 0, z);
  assert.ok(Math.abs(blades.mesh.geometry.instanceCount - before) < before * 0.15, `${before} then ${blades.mesh.geometry.instanceCount}`);
});

test('a bunker is a ragged disc whose every face looks up', () => {
  const g = bunkerGeometry();
  const p = g.getAttribute('position');
  const index = g.getIndex().array;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    assert.ok((p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getY(b) - p.getY(a)) * (p.getX(c) - p.getX(a)) > 0, 'a face looks down');
  }
  assert.ok(index.length / 3 < 500);
});

test('grass keeps clear of things on the lawn whether or not they are still packed', () => {
  const cover = (options) => {
    const world = new THREE.Group();
    const lawn = new THREE.MeshStandardMaterial();
    lawn.userData.lawn = {};
    world.add(new THREE.Mesh(new THREE.BoxGeometry(100, 0.04, 100).translate(0, -0.02, 0), lawn));
    const s = new Sculptor(options).at(3, 2, 0.4);
    s.add('box', 0, 0.3, 0, 4, 0.6, 2, '#aaaaaa', { near: true });
    s.add('slab', 9, 0.05, 3, 5, 0.1, 5, '#aaaaaa', { near: true });
    s.add('box', -8, 3, 0, 6, 1, 6, '#aaaaaa', { near: true }); // overhead: hides nothing
    world.add(s.build({ solid: new THREE.MeshStandardMaterial() }));
    return new CoverMap(world).chunk(5, 5, { builds: 1 }).kind;
  };
  const plain = cover();
  assert.ok(plain.includes(0) && plain.some((k) => k > 0));
  assert.deepEqual(cover({ packNear: true }), plain);
});
