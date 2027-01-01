import test from 'node:test';
import assert from 'node:assert/strict';
import { write, SHOP_NAMES, HOTEL_NAMES, DEPOT_NAMES } from '../src/game/Lettering.js';
import * as THREE from 'three';
import { lightCityAtNight } from '../src/game/NightLight.js';
import { ADVERTS, weatherWalls, roomsBehindGlass } from '../src/game/FacadeKit.js';
import { tradeOf } from '../src/game/CityHouses.js';

test('every painted name has its letters and keeps to its board', () => {
  const names = [...SHOP_NAMES, ...HOTEL_NAMES, ...DEPOT_NAMES, ...ADVERTS.flatMap((a) => a.slice(0, 2)), 'OPEN', 'CINEMA', '0123456789'];
  for (const name of names) {
    const strokes = [];
    write({ add: (...a) => strokes.push(a) }, name, 0, 0, 0, 1, '#fff', { max: 3 }); // an unknown letter throws
    assert.ok(strokes.length, name);
    for (const [, x, y] of strokes) assert.ok(Math.abs(x) <= 1.501 && Math.abs(y) <= 0.501, `${name} spills at ${x}, ${y}`);
  }
});

test('the wall and window patches find their place in three\'s shader', () => {
  const [solid, glass] = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()];
  lightCityAtNight({ solid, glass });
  weatherWalls(solid, null);
  roomsBehindGlass(glass);
  for (const [material, mark] of [[solid, /wFoot/], [glass, /rRoom/]]) {
    const { uniforms, vertexShader, fragmentShader } = THREE.ShaderLib.standard;
    const shader = { uniforms: { ...uniforms }, vertexShader, fragmentShader };
    material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader, mark);
    assert.ok(shader.fragmentShader.includes('vStreetAt'), 'both read the place in the world');
  }
});

test('a shop window is stocked for the name over it', () => {
  assert.deepEqual(['PINK HERON', 'PELICAN PIZZA', 'DUNE BOOKS', 'TIDE RECORDS'].map(tradeOf), [0, 1, 2, 3]);
});
