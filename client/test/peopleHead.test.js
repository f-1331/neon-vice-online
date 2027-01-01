import test from 'node:test';
import assert from 'node:assert/strict';
import { CharacterRig, streetLook } from '../src/game/CharacterMesh.js';
import { HAIR_STYLES, FACE_SHAPES, headSpec } from '../src/game/PeopleHead.js';
import { HAIR_STYLES_SHOP, ACCESSORIES_SHOP } from '../src/config/economy.js';

const cost = (rig) => {
  let draws = 0;
  let triangles = 0;
  rig.headGroup.traverse((o) => {
    if (!o.isMesh) return;
    draws++;
    triangles += o.geometry.index.count / 3;
    // normals and the blink are computed by hand: one bad number blanks the whole head
    for (const a of [o.geometry.attributes.position, o.geometry.attributes.normal, ...(o.geometry.morphAttributes.position || [])]) assert.ok(a.array.every(Number.isFinite));
  });
  return { draws, triangles };
};

test('Every head stays within three draws and 4000 triangles, whatever hair, hat or uniform', () => {
  assert.ok(HAIR_STYLES.length >= 14 && FACE_SHAPES.length >= 6);
  for (const { hairStyle } of HAIR_STYLES_SHOP) assert.ok(HAIR_STYLES.includes(hairStyle), hairStyle);
  const hero = { nickname: 'Tom', outfitId: 'tommy-hawaiian' };
  const people = [
    ...HAIR_STYLES.map((hairStyle) => ({ ...hero, hairStyle })),
    ...ACCESSORIES_SHOP.map(({ accessoryId }) => ({ ...hero, hairStyle: 'afro', accessory: accessoryId })),
    { ...hero, role: 'police' },
    { ...hero, role: 'swat' },
    ...Array.from({ length: 80 }, (_, i) => ({ nickname: `ped-${i}`, outfitId: 'x', role: 'citizen', look: streetLook(`ped-${i}`) })),
  ];
  for (const person of people) {
    const rig = new CharacterRig(person);
    const { draws, triangles } = cost(rig);
    assert.ok(draws <= 3 && triangles <= 4000, `${person.nickname} ${person.hairStyle} ${person.accessory}: ${draws} draws, ${triangles}`);
    rig.dispose();
  }
});

test('A name always gets the same face; players keep the hair they chose and never turn grey', () => {
  const look = streetLook('ped-3');
  assert.deepEqual(headSpec({ nickname: 'ped-3', role: 'citizen', look }), headSpec({ nickname: 'ped-3', role: 'citizen', look }));
  for (let i = 0; i < 60; i++) {
    const spec = headSpec({ nickname: `p${i}`, hairStyle: 'mohawk', hairColor: '#123456' });
    assert.deepEqual([spec.hairStyle, spec.hairColor, spec.old, spec.female], ['mohawk', '#123456', false, false]);
    assert.ok(['none', 'stubble'].includes(spec.facial));
  }
  const older = { ...look, build: 'older' };
  assert.ok(headSpec({ nickname: 'x', role: 'citizen', look: older, hairColor: older.hair }).old);
  assert.equal(headSpec({ nickname: 'x', role: 'citizen', look: { ...look, hat: 'hardhat' } }).hat, 'hardhat');
});
