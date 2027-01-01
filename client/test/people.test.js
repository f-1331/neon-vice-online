import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CharacterRig, streetLook } from '../src/game/CharacterMesh.js';
import { copyRig } from '../src/game/renderCost.js';
import { SLOT, bodyGeometry, recipeFor } from '../src/game/PeopleBody.js';

const make = (name, o = {}) => new CharacterRig({ nickname: name, outfitId: 'x', role: 'citizen', look: streetLook(name), ...o });
const someone = [...Array.from({ length: 40 }, (_, i) => make(`p${i}`)), make('cop', { role: 'police', look: null }), make('swat', { role: 'swat', look: null }), make('me', { role: 'player', look: null, isLocal: true, outfitId: 'tommy-hawaiian' })];

test('Every body is one skinned mesh inside its triangle budget, with a lighter copy for far away', () => {
  for (const rig of someone) {
    const skinned = [];
    rig.group.traverse((o) => o.isSkinnedMesh && skinned.push(o));
    assert.deepEqual(skinned, [rig.bodyMesh]);
    const { nearCount, farCount } = rig.bodyMesh.geometry.userData;
    assert.ok(nearCount / 3 <= 11000, `near ${nearCount / 3}`);
    assert.ok(farCount / 3 <= 5000, `far ${farCount / 3}`);
    assert.ok(farCount < nearCount / 2, `far ${farCount / 3}`);
    assert.equal(rig.bodyMesh.geometry.index.count, nearCount + farCount);
  }
});

test('The bones leave the body where it was modelled until something moves them', () => {
  const rig = make('p1');
  rig.group.scale.setScalar(1);
  rig.leftArm.rotation.z = rig.rightArm.rotation.z = 0;
  rig.group.updateMatrixWorld(true);
  rig.bodyMesh.skeleton.update();
  const { position } = rig.bodyMesh.geometry.attributes;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 97) {
    rig.bodyMesh.getVertexPosition(i, v);
    assert.ok(v.distanceTo(new THREE.Vector3().fromBufferAttribute(position, i)) < 1e-4, `vertex ${i}`);
  }
});

test('Hit flashes and gang colours still reach the top, trousers and skin', () => {
  const rig = make('p2');
  rig._flashMaterials[0].color.set('#ff0000');
  assert.equal(rig.bodyMesh.material.palette[0].getHexString(), 'ff0000');
  assert.equal(rig.streetColors.top.getHexString(), 'ff0000');
  rig.setHitFlash(0.7);
  assert.ok(rig.bodyMesh.material.emissiveIntensity > 0 && rig.bodyMesh.material.emissive.r > 0);
});

test('Long guns close both hands, and a copied rig bends with its own bones', () => {
  const rig = make('p3');
  rig.setWeapon('shotgun');
  assert.ok(rig.bones.curlL.rotation.z !== 0 && rig.bones.curlR.rotation.z !== 0);
  rig.setWeapon('pistol');
  assert.equal(rig.bones.curlL.rotation.z, 0);
  const copy = {};
  copyRig(rig, copy);
  assert.notEqual(copy.bodyMesh.skeleton, rig.bodyMesh.skeleton);
  assert.ok(copy.bodyMesh.skeleton.bones.includes(copy.leftArm));
  assert.equal(copy.bodyMesh.onBeforeRender, rig.bodyMesh.onBeforeRender);
});

test('Trousers close over the seat down the middle, and a dress stays one colour below the waist', () => {
  const points = (recipe) => {
    const { position, paint } = bodyGeometry(recipe).attributes;
    return Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), paint.getX(i)]);
  };
  const seat = points(recipeFor('tee')).filter(([x, y, slot]) => slot === SLOT.legs && Math.abs(x) < 0.001 && y > 0.86 && y < 0.95);
  assert.ok(seat.length > 4, `${seat.length} points down the middle`);
  assert.ok(!points(recipeFor('dress', { female: true })).some(([, y, slot]) => slot === SLOT.legs && y > 0.9 && y < 1.03));
});

test('Sleeve and body are one surface: every point of an armhole is shared by both', () => {
  const { position, skinIndex, skinWeight } = bodyGeometry(recipeFor('tee')).attributes;
  const at = new Map();
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v.toFixed(4)).join();
    at.set(key, [...(at.get(key) || []), i]);
  }
  // coincident points must bend together, or the seam would open when the arm swings
  const arm = (i) => [0, 1].reduce((n, k) => n + ([5, 11].includes(skinIndex.array[i * 4 + k]) ? skinWeight.getComponent(i, k) : 0), 0);
  let seam = 0;
  for (const [key, list] of at) {
    const [x, y] = key.split(',').map(Number);
    if (Math.abs(x) < 0.12 || y < 1.33 || y > 1.5 || list.length < 2) continue;
    seam++;
    for (const i of list) assert.ok(Math.abs(arm(i) - arm(list[0])) < 0.02, `${key} splits`);
  }
  assert.ok(seam >= 24, `${seam} shared points`);
});

test('Thighs stay inside a skirt, whatever the build', () => {
  for (const build of ['average', 'slim', 'broad', 'heavy', 'older', 'teen']) {
    for (const kind of ['dress', 'skirttop', 'suit']) {
      const { position, paint, skinIndex } = bodyGeometry(recipeFor(kind, { female: true, build, legs: 'skirt' })).attributes;
      let thigh = 0, skirt = 0;
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i);
        if (y < 0.85 || y > 0.95 || (skinIndex.getX(i) >= 5 && skinIndex.getX(i) <= 16)) continue; // arms
        const x = Math.abs(position.getX(i));
        if (paint.getX(i) === SLOT.skin) thigh = Math.max(thigh, x);
        else skirt = Math.max(skirt, x);
      }
      assert.ok(thigh < skirt, `${kind} ${build}: thigh ${thigh.toFixed(3)} skirt ${skirt.toFixed(3)}`);
    }
  }
});

test('A crowd is drawn from a fixed cast, so its shapes are shared, and officers have different faces', () => {
  const head = (rig) => rig.headGroup.children[0].geometry;
  const crowd = Array.from({ length: 160 }, (_, i) => make(`crowd-${i}`));
  const bodies = new Set(crowd.map((r) => r.bodyMesh.geometry)).size;
  const heads = new Set(crowd.map(head)).size;
  assert.ok(bodies <= 64 && heads <= 64 && heads > 40, `${bodies} bodies, ${heads} heads`);
  const cops = Array.from({ length: 12 }, (_, i) => make('SPD Officer', { role: 'police', look: null, face: `cop-${i}` }));
  assert.ok(new Set(cops.map(head)).size > 3);
});
