import test from 'node:test';
import assert from 'node:assert/strict';
import { startedAhead } from '../src/game/ahead.js';

const counting = (log) =>
  startedAhead(function* () {
    const made = [];
    for (let i = 0; i < 4; i++) {
      made.push(i);
      log.push(i);
      yield;
    }
    return made;
  });

test('The game goes on with a job where the menu stopped, and the next game gets a new one', () => {
  const log = [];
  const job = counting(log);
  const menu = job.ahead();
  menu.next();
  menu.next();
  assert.deepEqual(log, [0, 1]);
  const first = job.take();
  assert.deepEqual(first, [0, 1, 2, 3]);
  assert.deepEqual(log, [0, 1, 2, 3], 'nothing was done twice');
  // back in the menu: a second visit, finished there, is not done again by the game
  for (const _ of job.ahead());
  for (const _ of job.ahead());
  assert.equal(log.length, 8);
  const second = job.take();
  assert.notEqual(second, first);
  assert.equal(log.length, 8);
});

test('A step that fails in the menu leaves the game to start the job afresh', () => {
  let broken = true;
  const job = startedAhead(function* () {
    yield;
    if (broken) throw new Error('no memory');
    return ['whole'];
  });
  const menu = job.ahead();
  menu.next();
  assert.throws(() => menu.next(), /no memory/);
  broken = false;
  assert.deepEqual(job.take(), ['whole']);
});
