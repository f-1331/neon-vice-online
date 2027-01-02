import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { refill } from '../src/game/cardLoss.js';
import { bake } from '../src/game/LandmarkKit.js';
import { createCityMaterials, Sculptor } from '../src/game/Sculptor.js';

const town = (materials) => {
  const s = new Sculptor();
  for (let i = 0; i < 40; i++) {
    s.at(i * 30, 0);
    s.add('box', 0, 5, 0, 12, 10, 12, '#e0a080');
    s.add('ball', 9, 1, 0, 1, 1, 1, '#40a050');
  }
  const group = new THREE.Group();
  group.add(s.build(materials));
  return group;
};
const shapes = (group) => group.children[0].children.filter((m) => !m.userData.packed).map((m) => m.geometry);
const parts = (g) => [...Object.values(g.attributes), g.index];
const send = (group) => shapes(group).forEach((g) => parts(g).forEach((part) => part.onUploadCallback()));

test('A city the graphics card has lost gets every shape back, as often as it is lost', () => {
  const materials = createCityMaterials();
  const city = town(materials);
  const before = shapes(city).map((g) => parts(g).map((part) => part.array));
  assert.ok(before.length > 1);
  for (let round = 0; round < 2; round++) {
    send(city);
    assert.ok(shapes(city).every((g) => parts(g).every((part) => part.array === null)), 'let go of once sent');
    refill(city, town(materials));
    assert.deepEqual(shapes(city).map((g) => parts(g).map((part) => part.array)), before);
  }
});

test('Things outside the city keep their shapes themselves', () => {
  const group = bake(createCityMaterials(), (s) => s.at(0, 0).add('box', 0, 1, 0, 1, 1, 1, '#ffffff'));
  for (const { geometry } of group.children) for (const part of parts(geometry)) {
    part.onUploadCallback();
    assert.ok(part.array.length);
  }
});

test('A city is not given the shapes of a different one', () => {
  const materials = createCityMaterials();
  const city = town(materials);
  city.add(town(materials));
  send(city);
  assert.throws(() => refill(city, town(materials)), /twin city/);
});

test('Every picture is kept in memory: a canvas on the graphics card comes back blank', () => {
  const dir = new URL('../src/game/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.js'))) {
    assert.ok(!readFileSync(new URL(file, dir), 'utf8').includes("getContext('2d')"), `${file}: say willReadFrequently`);
  }
});
