import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { WEAPON_IDS, weaponGeometries } from '../src/game/WeaponModels.js';
import { pickupGeometry } from '../src/game/PickupModels.js';
import { CharacterRig } from '../src/game/CharacterMesh.js';
import { CombatEffects } from '../src/game/CombatEffects.js';

test('held weapons stay within two draws and 2.5k triangles, muzzles at their anchors', () => {
  const rig = new CharacterRig({ nickname: 'a', role: 'citizen' });
  for (const id of WEAPON_IDS) {
    const parts = weaponGeometries(id);
    assert.equal(parts.length, 2, id);
    const triangles = parts.reduce((n, g) => n + g.attributes.position.count / 3, 0);
    assert.ok(triangles <= 2500, `${id}: ${triangles} triangles`);
    assert.ok(parts.every((g) => g.attributes.position.array.every(Number.isFinite)), id);
    if (id === 'bat') continue;
    rig.setWeapon(id);
    const front = Math.min(...parts.map((g) => (g.computeBoundingBox(), g.boundingBox.min.y))) + rig.weaponMeshes[id].position.y;
    // the SMG has always flashed from the shared default anchor
    assert.ok(Math.abs(front - rig.muzzleAnchor.position.y) < 0.06, `${id}: muzzle at ${front}`);
  }
  for (const type of ['health', 'armor', 'cash', 'bribe', 'outfit']) {
    assert.ok(pickupGeometry(type).attributes.position.count / 3 <= 1000, type);
  }
});

test('the bat handle runs through the closed right fist', () => {
  const rig = new CharacterRig({ nickname: 'a', role: 'citizen' });
  rig.setWeapon('bat');
  rig.group.updateMatrixWorld(true);
  // the middle of the curled fingers, seen from the bat: its handle lies along the Y axis
  const fist = rig.batMesh.worldToLocal(rig.bones.palmR.localToWorld(new THREE.Vector3(-0.024, -0.045, 0)));
  assert.ok(Math.hypot(fist.x, fist.z) < 0.02 && fist.y > -0.05 && fist.y < 0.12, `fist at ${fist.toArray()}`);
});

test('a shot throws one casing that lands, expires and stops drawing', () => {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (t, k) => t[k] ?? (k.startsWith('create') ? () => ({ addColorStop: noop }) : noop), set: (t, k, v) => ((t[k] = v), true) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try {
    const fx = new CombatEffects(new THREE.Scene());
    fx.spawnShot({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 1.4, z: 10 }, 'rpg');
    assert.equal(fx.casings.filter((c) => c.active).length, 0);
    fx.spawnShot({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 1.4, z: 10 }, 'pistol');
    const [casing] = fx.casings.filter((c) => c.active);
    for (let i = 0; i < 10; i++) fx.update(0.1);
    assert.ok(fx.casingMesh.visible && casing.y >= 0.03 && casing.x < 0, 'on the ground, to the right of the shot');
    for (let i = 0; i < 10; i++) fx.update(0.1);
    assert.equal(fx.casingMesh.visible, false);
    fx.dispose();
  } finally {
    delete globalThis.document;
  }
});
