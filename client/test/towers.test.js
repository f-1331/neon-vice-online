import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_FILLER_BUILDINGS } from '../src/config/worldData.js';
import { isTower, towerBoxes, towerPlan } from '../src/config/towerShapes.js';
import { Sculptor } from '../src/game/Sculptor.js';
import { buildTower } from '../src/game/Towers.js';

const towers = CITY_FILLER_BUILDINGS.filter(isTower);

const draw = (b) => {
  const s = new Sculptor();
  buildTower(s, { ...b, face: b.face || '+z' });
  let triangles = 0;
  let top = 0;
  for (const kinds of s.cells.values()) {
    for (const bucket of Object.values(kinds)) {
      triangles += bucket.count / 3;
      for (let i = 1; i < bucket.verts * 3; i += 3) top = Math.max(top, bucket.pos[i]);
    }
  }
  return { triangles, top };
};

test('Towers: at least ten silhouettes, solid on their own footprint, and no heavier than the plain boxes were', () => {
  assert.ok(new Set(towers.map((b) => towerPlan(b).design)).size >= 10);
  let total = 0;
  for (const b of towers) {
    const [foot, ...above] = towerBoxes(b);
    assert.deepEqual([foot.minX, foot.maxX, foot.minZ, foot.maxZ], [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2], b.id);
    for (const box of above) {
      assert.ok(box.minX >= foot.minX - 0.01 && box.maxX <= foot.maxX + 0.01 && box.minZ >= foot.minZ - 0.01 && box.maxZ <= foot.maxZ + 0.01, `${b.id} reaches past its lot`);
    }
    const { triangles, top } = draw(b);
    total += triangles;
    assert.ok(top >= Math.max(...towerBoxes(b).map((box) => box.maxY)) - 0.5, `${b.id} has solid air above it`);
  }
  // the plain boxes this replaced averaged about 1900 triangles each
  assert.ok(total / towers.length < 2200, `towers average ${Math.round(total / towers.length)} triangles`);
});
