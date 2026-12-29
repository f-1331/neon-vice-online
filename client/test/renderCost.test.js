import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { hideTinyMeshes } from '../src/game/renderCost.js';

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
