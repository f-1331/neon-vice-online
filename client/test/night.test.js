import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NIGHT, buildLightPools, darkness, lightCityAtNight } from '../src/game/NightLight.js';

test('the night patches take hold in three\'s shaders', () => {
  const glass = new THREE.MeshStandardMaterial();
  const solid = new THREE.MeshStandardMaterial();
  lightCityAtNight({ solid, glass });
  for (const material of [solid, glass]) {
    const { uniforms, vertexShader, fragmentShader } = THREE.ShaderLib.standard;
    const shader = { uniforms: THREE.UniformsUtils.clone(uniforms), vertexShader, fragmentShader };
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uCityNight.value, NIGHT, 'every program reads the one clock of the night');
    assert.match(shader.vertexShader, /vStreetAt = /);
    assert.match(shader.fragmentShader, /vStreetAt\./);
  }
  assert.notEqual(solid.customProgramCacheKey(), glass.customProgramCacheKey());
  assert.match(THREE.ShaderChunk.opaque_fragment, /moonRim/);
  // the moonlit shade touches only reflected light: windows and signs keep their own colour
  assert.match(THREE.ShaderChunk.opaque_fragment, /outgoingLight = totalEmissiveRadiance \+ mix\( moonLit/);
});

test('pools and halos are dark-only and stand where the lamps are', () => {
  assert.equal(darkness(0), 0);
  assert.equal(darkness(0.32), 0, 'no search beams at sunset');
  assert.equal(darkness(1), 1);
  const lights = buildLightPools([{ x: 3, y: 6, z: 4, r: 7, color: '#ff8a2e' }, { x: 1, z: 2, r: 5, color: '#00f0ff' }]);
  assert.equal(lights.pools.count, 2);
  assert.equal(lights.halos.geometry.attributes.position.count, 1, 'a sign on the ground has no lamp head');
  assert.equal(lights.pools.visible, false);
  // a bridge lamp stands on the rail: its pool is thrown inwards, onto the deck
  const at = new THREE.Matrix4();
  buildLightPools([{ x: 3, y: 6, z: 9, r: 5, color: '#ff8a2e', sz: -4 }]).pools.getMatrixAt(0, at);
  assert.deepEqual([at.elements[12], at.elements[14]], [3, 5]);
  lights.setNight(1);
  assert.equal(lights.pools.visible && lights.halos.visible, true);
});
