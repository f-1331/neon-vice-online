import test from 'node:test';
import assert from 'node:assert/strict';
import { Sculptor, SHAPES } from '../src/game/Sculptor.js';
import { buildTree, treeKind } from '../src/game/CityHouses.js';

test('Eight kinds of tree grow, none dearer to draw from afar than the old three-ball tree', () => {
  const grown = new Map();
  for (let seed = 1; seed < 400; seed++) grown.set(treeKind(seed * 7, seed, seed), seed);
  assert.equal(grown.size, 8);
  for (const [kind, seed] of grown) {
    const s = new Sculptor();
    buildTree(s, seed * 7, seed, seed);
    let far = 0;
    for (const [cell, buckets] of s.cells) if (!cell.startsWith('near')) for (const b of Object.values(buckets)) far += b.count / 3;
    assert.ok(far > 0 && far <= 252, `${kind}: ${far} triangles`);
  }
});

test('Every shape has one normal per corner and no corner is left out of range', () => {
  for (const [name, t] of Object.entries(SHAPES)) {
    assert.equal(t.nor.length, t.pos.length, name);
    if (t.tone) assert.equal(t.tone.length * 3, t.pos.length, name);
    assert.ok(t.index.every((i) => i < t.pos.length / 3), name);
    assert.ok(t.pos.every(Number.isFinite), name);
  }
});

test('Leaf shapes have a place on the plant picture for every corner and go to the leaf mesh', () => {
  for (const [name, t] of Object.entries(SHAPES)) {
    if (!t.uv) continue;
    assert.equal(t.uv.length / 2, t.pos.length / 3, name);
    assert.equal(t.sway.length, t.pos.length / 3, name);
    assert.ok(t.uv.every((v) => v >= 0 && v <= 1) && t.sway.every((v) => v >= 0 && v <= 1) && t.tone.every((v) => v <= 1), name);
    const s = new Sculptor();
    s.add(name, 0, 0, 0, 1, 1, 1, '#ffffff');
    assert.ok(s.cells.get('0,0').leaf.uv && !s.cells.get('0,0').solid, name);
  }
});

test('A tree beside a wall draws its crown in', () => {
  let seed = 1;
  while (treeKind(0, 0, seed) !== 'oak') seed++;
  const reach = (cramped) => {
    const s = new Sculptor();
    buildTree(s, 0, 0, seed, cramped);
    let most = 0;
    for (const buckets of s.cells.values()) for (const b of Object.values(buckets)) for (let i = 0; i < b.verts; i++) most = Math.max(most, Math.hypot(b.pos[i * 3], b.pos[i * 3 + 2]));
    return most;
  };
  assert.ok(reach(true) < reach(false) * 0.75, `${reach(true)} against ${reach(false)}`);
});

test('Hedge pieces swell and dip but meet at the same height', () => {
  const s = new Sculptor();
  s.hedge(0, 0, 5.2, 0.8, 1, '#ffffff');
  const b = s.cells.get('0,0').leaf;
  const each = SHAPES.hedge.pos.length / 3;
  for (const joint of [-1.3, 0, 1.3]) {
    const tops = [];
    for (let piece = 0; piece < 4; piece++) {
      let top = 0;
      for (let i = piece * each; i < (piece + 1) * each; i++) if (Math.abs(b.pos[i * 3] - joint) < 1e-4) top = Math.max(top, b.pos[i * 3 + 1]);
      if (top) tops.push(top);
    }
    assert.equal(tops.length, 2, `two pieces at ${joint}`);
    assert.ok(Math.abs(tops[0] - tops[1]) < 1e-4, `${tops} at ${joint}`);
  }
});
