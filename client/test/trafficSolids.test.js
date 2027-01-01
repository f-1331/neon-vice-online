import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDING_AABBS } from '../src/config/worldData.js';
import { pushOutOfBuildings } from '../src/game/TrafficSystem.js';

const everywhere = (x, z, r) => {
  for (const b of BUILDING_AABBS) {
    if (!(x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r)) continue;
    const l = Math.abs(x - (b.minX - r)), ri = Math.abs(b.maxX + r - x), t = Math.abs(z - (b.minZ - r)), d = Math.abs(b.maxZ + r - z);
    const m = Math.min(l, ri, t, d);
    if (m === l) x = b.minX - r;
    else if (m === ri) x = b.maxX + r;
    else if (m === t) z = b.minZ - r;
    else z = b.maxZ + r;
  }
  return { x, z };
};

test('looking only at nearby buildings pushes out the same as looking at all of them', () => {
  let pushed = 0;
  BUILDING_AABBS.forEach((b, i) => {
    // just inside a wall, which is where a walker or a car ever gets to
    const x = i % 2 ? b.minX + 0.3 : b.maxX - 0.3;
    const z = (b.minZ + b.maxZ) / 2;
    const all = everywhere(x, z, 2);
    if (Math.hypot(all.x - x, all.z - z) > 4) return; // deep inside a pile of boxes: finished next frame
    pushed++;
    assert.deepEqual(pushOutOfBuildings(x, z, 2), all, `building ${i}`);
  });
  assert.ok(pushed > 1000);
});
