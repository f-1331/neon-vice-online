import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { drawSeen, copyRig, hideTinyMeshes, mergeStaticMeshes, plainMaterials, resolutionGovernor, glowInOnePass } from '../src/game/renderCost.js';
import { FarPeople, personShape } from '../src/game/FarPeople.js';
import { CharacterRig, streetLook } from '../src/game/CharacterMesh.js';
import { FarCars, farShape, standsIn } from '../src/game/FarCars.js';
import { VehicleRig } from '../src/game/VehicleMesh.js';
import { Sculptor, ownLeafPerKind } from '../src/game/Sculptor.js';

// Vehicles paint their little textures on a canvas; here nothing needs to be seen
const pixels = (a, b, c, d) => ({ data: new Uint8ClampedArray((c ?? a) * (d ?? b) * 4) });
const gradient = () => ({ addColorStop() {} });
const ctx = new Proxy({}, { get: (t, k) => (/Gradient/.test(k) ? gradient : /ImageData/.test(k) ? pixels : () => {}) });
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };

const worldX = (o) => o.matrixWorld.elements[12];

test('Cached matrices still follow moves, moved parents and new parents', () => {
  const scene = new THREE.Scene();
  const a = new THREE.Group();
  const b = new THREE.Group();
  const child = new THREE.Object3D();
  scene.add(a, b);
  a.add(child);
  a.position.x = 5;
  b.position.x = 50;
  child.position.x = 1;
  scene.updateMatrixWorld();
  assert.equal(worldX(child), 6);
  scene.updateMatrixWorld();
  a.position.x = 7;
  scene.updateMatrixWorld();
  assert.equal(worldX(child), 8);
  b.add(child);
  scene.updateMatrixWorld();
  assert.equal(worldX(child), 51);
});

test('Tiny far meshes are skipped and come back when near', () => {
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.5));
  const cam = new THREE.PerspectiveCamera();
  scene.add(mesh, cam);
  cam.position.z = 400;
  scene.updateMatrixWorld();
  hideTinyMeshes(scene, cam);
  assert.equal(mesh.layers.isEnabled(0), false);
  cam.position.z = 10;
  scene.updateMatrixWorld();
  hideTinyMeshes(scene, cam);
  assert.equal(mesh.layers.isEnabled(0), true);
});

test('A hidden object catches up with every move when it is shown again', () => {
  const scene = new THREE.Scene();
  const car = new THREE.Group();
  const driver = new THREE.Group();
  const hat = new THREE.Object3D();
  scene.add(car);
  car.add(driver);
  driver.add(hat);
  scene.updateMatrixWorld();
  driver.visible = false;
  car.position.x = 9;
  scene.updateMatrixWorld();
  driver.visible = true;
  scene.updateMatrixWorld();
  assert.equal(worldX(hat), 9);
});

test('Merging keeps the shape, mirrored parts and everything the rig animates', () => {
  const paint = new THREE.MeshStandardMaterial();
  const wide = new THREE.BoxGeometry(2, 1, 1);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const build = () => {
    const rig = { group: new THREE.Group(), wheels: [] };
    const side = new THREE.Group();
    side.position.x = 3;
    side.scale.x = -1;
    side.add(new THREE.Mesh(cube, paint));
    const wheel = new THREE.Mesh(cube, paint);
    rig.wheels.push(wheel);
    rig.group.add(new THREE.Mesh(wide, paint), side, wheel);
    mergeStaticMeshes(rig, rig.group);
    return rig;
  };
  const rig = build();
  const meshes = [];
  rig.group.traverse((o) => o.isMesh && meshes.push(o));
  assert.equal(meshes.length, 2);
  assert.ok(meshes.includes(rig.wheels[0]));
  const body = meshes.find((m) => m !== rig.wheels[0]);
  const box = new THREE.Box3().setFromObject(body);
  assert.deepEqual([box.min.x, box.max.x], [-1, 3.5]);
  // The mirrored box still faces outwards
  rig.group.updateMatrixWorld();
  const hits = new THREE.Raycaster(new THREE.Vector3(9, 0, 0), new THREE.Vector3(-1, 0, 0)).intersectObject(body);
  assert.equal(hits[0].point.x, 3.5);
  assert.ok(build().group.children.some((o) => o.geometry === body.geometry), 'equal rigs share one geometry');
});

test('A copied rig can change without touching the original', () => {
  const paint = new THREE.MeshStandardMaterial({ color: '#ff0000' });
  const chrome = new THREE.MeshStandardMaterial();
  const wheel = new THREE.Mesh(new THREE.BoxGeometry(), chrome);
  const body = new THREE.Mesh(new THREE.BoxGeometry(), paint);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(), chrome);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  const group = new THREE.Group();
  group.add(wheel, body, bumper, badge);
  group.userData.wheels = [wheel];
  const source = { group, wheels: [wheel], paintMat: paint, damage: { hood: 0 }, overlays: new Map(), disposables: [paint, chrome] };
  const car = {};
  copyRig(source, car);
  car.wheels[0].rotation.x = 1;
  car.paintMat.color.set('#0000ff');
  car.damage.hood = 3;

  assert.equal(car.group.children[0], car.wheels[0]);
  assert.equal(car.group.userData.wheels[0], car.wheels[0]);
  assert.equal(car.group.children[1].material, car.paintMat);
  assert.equal(car.group.children[1].geometry, body.geometry);
  assert.equal(car.group.children[3].material, badge.material, 'parts that never change share a material');
  assert.equal(wheel.rotation.x, 0);
  assert.equal(paint.color.getHexString(), 'ff0000');
  assert.equal(source.damage.hood, 0);
  assert.deepEqual(new Set(car.disposables), new Set([car.paintMat, car.wheels[0].material]));
});

test('Only cars in front of the camera and near enough are drawn, and all are shown again afterwards', () => {
  const at = (x, y, z) => Object.assign(new THREE.Group(), {}).translateX(x).translateY(y).translateZ(z);
  const [ahead, behind, far, plane, off] = [at(0, 0, -50), at(0, 0, 60), at(0, 0, -400), at(0, 60, -400), at(0, 0, -20)];
  off.visible = false;
  const all = [ahead, behind, far, plane, off];
  let seen;
  drawSeen(all, new THREE.PerspectiveCamera(60, 1.7, 0.1, 680), () => (seen = all.map((g) => g.visible)));
  assert.deepEqual(seen, [true, false, false, true, false]);
  assert.deepEqual(all.map((g) => g.visible), [true, true, true, true, false]);
});

test('The light copy of a vehicle is small and keeps its size', () => {
  for (const model of ['hatch', 'bus', 'oceanic', 'van']) {
    const { shape } = farShape(model);
    assert.ok(shape.attributes.position.count / 3 <= 1500, `${model}: ${shape.attributes.position.count / 3} triangles`);
    const real = new THREE.Box3().setFromObject(new VehicleRig({ model }).chassisGroup, true);
    shape.computeBoundingBox();
    assert.ok(shape.boundingBox.max.y > real.max.y - 0.35, `${model} lost its roof`);
    const parts = shape.attributes.surf.array.filter((v, i) => i % 3 === 2);
    assert.ok(parts.includes(1) && parts.includes(2), `${model} has no paint or no lamps`);
  }
});

test('Far vehicles are drawn as copies that follow them, near ones as their own rigs', () => {
  const scene = new THREE.Scene();
  const far = new FarCars(scene);
  const camera = new THREE.PerspectiveCamera(60, 1.7, 0.1, 680);
  const car = { rig: new VehicleRig({ model: 'hatch', color: '#ff0000' }), meta: {} };
  const { group } = car.rig;
  group.position.set(5, 0, -100);
  group.rotation.y = 1;
  const frame = () => {
    let drawn;
    far.offer(car);
    drawSeen([group], camera, () => (drawn = group.visible), far);
    assert.equal(group.visible, true, 'the rig is shown again after drawing');
    return drawn;
  };
  assert.equal(frame(), true, 'the real rig until the shape is made');
  assert.equal(frame(), false);
  const { body } = far.models.get('hatch');
  assert.equal(body.count, 1);
  const m = new THREE.Matrix4();
  body.getMatrixAt(0, m);
  assert.deepEqual(m.elements.map((v) => v.toFixed(3)), group.matrix.compose(group.position, group.quaternion, group.scale).elements.map((v) => v.toFixed(3)));
  const paint = new THREE.Color();
  body.getColorAt(0, paint);
  assert.equal(paint.getHexString(), 'ff0000');

  group.position.set(0, 0, -59);
  assert.equal(frame(), false, 'no flipping at the border');
  group.position.z = -40;
  assert.equal(frame(), true);
  assert.equal(body.count, 0);
  assert.equal(body.visible, false);
  group.position.z = -59;
  assert.equal(frame(), true);

  group.position.z = -100;
  car.meta.driverId = 'friend';
  assert.equal(frame(), true, 'a player is never replaced');
  car.meta.driverId = null;
  group.visible = false;
  far.offer(car);
  drawSeen([group], camera, () => {}, far);
  assert.equal(body.count, 0, 'a hidden rig stays hidden');
  assert.equal(group.visible, false);
  far.dispose();
  assert.equal(scene.children.length, 0);
});

test('Only intact vehicles on the ground with no player in them are replaced', () => {
  const rig = (model) => ({ model, group: new THREE.Group() });
  const parked = (meta, model = 'taxi') => standsIn({ rig: rig(model), meta });
  assert.ok(parked({ hp: 100, passengerIds: [] }));
  for (const meta of [{ driverId: 'a' }, { passengerIds: ['b'] }, { burning: true }, { submerged: true }, { hp: 30 }]) assert.ok(!parked(meta), JSON.stringify(meta));
  for (const model of ['maverick', 'dodo', 'squalo', 'trawler']) assert.ok(!parked({}, model), model);
  const traffic = (state) => standsIn({ rig: rig('van'), hp: 100, maxHp: 100, ...state });
  assert.ok(traffic({ wreckedTimer: 0 }));
  for (const state of [{ wreckedTimer: 5 }, { burning: true }, { hp: 20 }, { isSecuricar: true }]) assert.ok(!traffic(state), JSON.stringify(state));
});

test('Far passers-by are drawn as one crowd in their own colours, near or fallen ones in full', () => {
  assert.ok(personShape().attributes.position.count / 3 <= 600);
  const scene = new THREE.Scene();
  const crowd = new FarPeople(scene, new THREE.MeshBasicMaterial());
  const camera = new THREE.PerspectiveCamera(60, 1.7, 0.1, 680);
  const person = { rig: new CharacterRig({ nickname: 'p1', outfitId: 'x', role: 'citizen', look: streetLook('p1') }) };
  const { group } = person.rig;
  const frame = (z) => {
    let drawn;
    group.position.z = z;
    crowd.offer(person);
    drawSeen([group], camera, () => (drawn = group.visible), crowd);
    return drawn;
  };
  assert.equal(frame(-20), true);
  assert.equal(frame(-50), false);
  assert.equal(crowd.body.count, 1);
  const top = new THREE.Color();
  crowd.body.getColorAt(0, top);
  assert.equal(`#${top.getHexString()}`, streetLook('p1').jacket);
  assert.equal(frame(-32), false, 'no flipping at the border');
  person.rig.bodyPivot.rotation.x = -Math.PI / 2;
  assert.equal(frame(-50), true, 'somebody lying down');
  crowd.dispose();
  assert.equal(scene.children.length, 0);
});

test('Far city squares leave out their small shapes and keep the big and the tall ones', () => {
  const s = new Sculptor();
  for (let i = 0; i < 200; i++) s.add('slab', i - 100, 1, 0, 0.1, 0.1, 0.1, '#ffffff');
  s.add('slab', 0, 5, 0, 8, 10, 8, '#ffffff');
  s.add('stick', 60, 4, 0, 0.2, 8, 0.2, '#ffffff');
  const [mesh] = s.build({ solid: new THREE.MeshBasicMaterial() }).children;
  const camera = new THREE.PerspectiveCamera();
  const drawn = (z) => {
    camera.position.set(0, 0, z);
    camera.updateMatrixWorld();
    mesh.onBeforeRender(null, null, camera, mesh.geometry);
    return Math.min(mesh.geometry.drawRange.count, mesh.geometry.index.count);
  };
  const all = drawn(0);
  assert.equal(all, mesh.geometry.index.count);
  const far = drawn(900);
  assert.ok(far > 36 && far < all / 10, `${far} of ${all}`);
  // what is left is the start of the list: the big box and the pole
  const { array } = mesh.geometry.index;
  const highest = Math.max(...Array.from(array.subarray(0, far), (v) => mesh.geometry.attributes.position.getY(v)));
  assert.equal(highest, 10);
});

test('Instanced leaves get a material per kind that still runs the leaf shader', () => {
  const leaf = new THREE.MeshStandardMaterial();
  leaf.onBeforeCompile = () => {};
  const box = new THREE.BoxGeometry();
  const plain = new THREE.Mesh(box, leaf);
  const many = new THREE.InstancedMesh(box, leaf, 1);
  const tinted = new THREE.InstancedMesh(box, leaf, 1);
  tinted.setColorAt(0, new THREE.Color());
  ownLeafPerKind(new THREE.Group().add(plain, many, tinted), leaf);
  assert.equal(new Set([plain.material, many.material, tinted.material]).size, 3);
  assert.equal(tinted.material.onBeforeCompile, leaf.onBeforeCompile);
});

test('Only flat or purely additive see-through things are drawn in one pass', () => {
  const see = () => new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(), see());
  const ball = new THREE.Mesh(new THREE.SphereGeometry(), see());
  glowInOnePass(new THREE.Group().add(sheet, ball));
  assert.equal(sheet.material.forceSinglePass, true);
  assert.equal(ball.material.forceSinglePass, false);
});

test('Resolution steps down while slow, comes back if that did not help, and rises again when fast', () => {
  const run = (govern, fps, seconds) => {
    const seen = [];
    for (let t = 0; t < seconds; t += 0.5) {
      const scale = govern(typeof fps === 'function' ? fps() : fps, 0.5);
      if (scale) seen.push(scale);
    }
    return seen;
  };
  // the processor is the limit: one trial, given back, then a long wait
  assert.deepEqual(run(resolutionGovernor(), 20, 40), [0.9, 1]);
  // the graphics chip is the limit: every step helps, down to three quarters and no further
  let scale = 1;
  const govern = resolutionGovernor();
  const gpu = () => 24 / (scale * scale);
  for (let i = 0; i < 200; i++) scale = govern(gpu(), 0.5) ?? scale;
  assert.equal(scale, 0.82); // 24 fps at full size is above 30 here
  assert.deepEqual(run(govern, 60, 30).at(-1), 1);
});

test('Plain matte colours are written into one material, ones the rig can still change are not', () => {
  const plain = plainMaterials();
  const shared = plain(THREE.FrontSide);
  const red = new THREE.MeshStandardMaterial({ color: '#ff0000' });
  const blue = new THREE.MeshStandardMaterial({ color: '#0000ff' });
  const lamp = new THREE.MeshStandardMaterial({ color: '#ffffff' });
  const rig = { group: new THREE.Group(), disposables: [], lamp };
  for (const m of [red, blue, lamp, lamp]) rig.group.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
  mergeStaticMeshes(rig, rig.group, Infinity, plain);
  const joined = rig.group.children.find((o) => o.material === shared);
  const rest = rig.group.children.filter((o) => o !== joined);
  assert.ok(joined);
  assert.equal(rest.length, 1);
  assert.equal(rest[0].material, lamp);
  const colours = new Set(Array.from({ length: joined.geometry.attributes.color.count }, (_, i) => joined.geometry.attributes.color.getX(i)));
  assert.deepEqual([...colours].sort(), [0, 1]);
});

test('Far vehicles of different models share one soft shadow', () => {
  const scene = new THREE.Scene();
  const far = new FarCars(scene);
  const camera = new THREE.PerspectiveCamera(60, 1.7, 0.1, 680);
  const groups = ['hatch', 'van'].map((model, i) => {
    const group = new THREE.Group();
    group.position.set(i * 6, 0, -100);
    group.farRig = { model, paintMat: new THREE.MeshStandardMaterial() };
    far.build(model);
    return group;
  });
  drawSeen(groups, camera, () => {}, far);
  assert.equal(far.shadows.size, 1);
  assert.equal([...far.shadows.values()][0].count, 2);
});

test('Close-range shapes stay packed until somebody is near, then look the same, and are let go again', () => {
  const draw = (s) => {
    s.at(30, 40, 0.7);
    s.add('box', 1, 0.5, 2, 1, 2, 3, '#aa3355', { near: true, ry: 0.4, shade: 0.5 });
    s.add('blob', -2, 1, 0, 1.5, 1, 1.5, '#3f7d3b', { near: true, leaf: true });
    s.add('pane', 0, 2, 0, 2, 1, 1, '#88ccff', { near: true, kind: 'glass', lit: 0.3 });
    const group = s.build({ solid: new THREE.MeshBasicMaterial(), glass: new THREE.MeshBasicMaterial(), leaf: new THREE.MeshBasicMaterial() });
    return group.children;
  };
  const plain = draw(new Sculptor());
  const packed = draw(new Sculptor({ packNear: true }));
  assert.equal(packed.length, plain.length);
  const camera = new THREE.PerspectiveCamera();
  const look = (x) => {
    camera.position.set(x, 2, 40);
    camera.updateMatrixWorld(true);
    for (const mesh of packed) hideTinyMeshes(mesh, camera);
  };
  look(2000);
  assert.ok(packed.every((mesh) => !mesh.userData.packed.here && mesh.layers.mask === 0));
  look(30);
  packed.forEach((mesh, i) => {
    assert.ok(mesh.userData.packed.here && mesh.layers.mask === 1);
    for (const [name, { array }] of Object.entries(plain[i].geometry.attributes)) {
      const made = mesh.geometry.attributes[name].array;
      assert.equal(made.length, array.length, name);
      const most = name === 'position' ? 1e-4 : 1;
      assert.ok(made.every((v, k) => Math.abs(v - array[k]) <= most), name);
    }
    assert.deepEqual(mesh.geometry.index.array, plain[i].geometry.index.array);
    const [loose, tight] = [mesh.geometry.boundingSphere, plain[i].geometry.boundingSphere];
    assert.ok(loose.center.distanceTo(tight.center) + tight.radius <= loose.radius + 1e-4 && loose.radius < tight.radius * 2); // a lone flat ball sits loosest in its box
  });
  look(2000);
  assert.ok(packed.every((mesh) => !mesh.userData.packed.here));
});
