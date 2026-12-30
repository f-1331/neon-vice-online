import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { drawSeen, copyRig, hideTinyMeshes, mergeStaticMeshes } from '../src/game/renderCost.js';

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
