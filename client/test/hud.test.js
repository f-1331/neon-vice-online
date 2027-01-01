import test from 'node:test';
import assert from 'node:assert/strict';
import { freshFeed, hasFoundFeet, placeLabel, FEED_TTL } from '../src/components/hudFeed.js';

test('messages fade after a while, counted from when they were first on screen', () => {
  const seen = new Map();
  const items = [1, 2, 3, 4, 5, 6].map((id) => ({ id }));
  assert.deepEqual(freshFeed(items, seen, 1000).map((m) => m.id), [3, 4, 5, 6]);
  const later = [...items, { id: 7 }];
  assert.deepEqual(freshFeed(later, seen, 1000 + FEED_TTL).map((m) => m.id), [7]);
  assert.deepEqual(freshFeed(later, seen, 1000 + FEED_TTL * 2), []);
});

test('the first-steps card leaves once the player has walked or driven', () => {
  const from = { x: 0, z: 0 };
  assert.equal(hasFoundFeet(from, { x: 3, z: 4 }, null), false);
  assert.equal(hasFoundFeet(from, { x: 12, z: 0 }, null), true);
  assert.equal(hasFoundFeet(from, from, { kmh: 0 }), true);
});

test('map names never print across each other', () => {
  const placed = [];
  assert.equal(placeLabel(placed, 100, 100, 80), 100);
  assert.equal(placeLabel(placed, 300, 100, 80), 100); // far enough apart to share a line
  assert.equal(placeLabel(placed, 110, 104, 80), 120); // steps down past the first name
  for (let i = 0; i < 4; i++) placeLabel(placed, 100, 100, 80);
  assert.equal(placeLabel(placed, 100, 100, 80), null);
});
