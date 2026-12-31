import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_PLACES, getPlaceAt, PLACE_AABBS } from '../src/config/cityPlaces.js';
import { INITIAL_PICKUPS, INITIAL_VEHICLES, isPointOnLand } from '../src/config/worldData.js';
import { HIDDEN_PACKAGES } from '../src/config/sideActivities.js';

test('every named place has something to find, standing clear of its solids', () => {
  const things = [...INITIAL_PICKUPS, ...INITIAL_VEHICLES, ...HIDDEN_PACKAGES].filter((t) => getPlaceAt(t.x, t.z));
  for (const p of CITY_PLACES) assert.ok(things.some((t) => getPlaceAt(t.x, t.z) === p), `${p.id} is empty`);
  for (const t of things) {
    assert.ok(isPointOnLand(t.x, t.z), `${t.id} is off land`);
    const hit = PLACE_AABBS.find((a) => t.x > a.minX - 1 && t.x < a.maxX + 1 && t.z > a.minZ - 1 && t.z < a.maxZ + 1);
    assert.equal(hit, undefined, `${t.id} is inside ${hit?.id}`);
  }
});
