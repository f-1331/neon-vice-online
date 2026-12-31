import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { drawSeen, copyRig, hideTinyMeshes, mergeStaticMeshes } from '../src/game/renderCost.js';
import { FarPeople, personShape } from '../src/game/FarPeople.js';
import { CharacterRig, streetLook } from '../src/game/CharacterMesh.js';
import { FarCars, farShape, standsIn } from '../src/game/FarCars.js';
import { VehicleRig } from '../src/game/VehicleMesh.js';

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
