import assert from 'node:assert/strict';
import test from 'node:test';
import { steerRate, enginePull, slideAlong, gearRevs, followSpeed, redAhead, makeBend, bendPoint, onRoad, bodyGap } from '../src/game/handling.js';

test('Steering is quickest at town speed and calm on the open road; weight and speed shape the pull', () => {
  assert.equal(steerRate(2, 0), 0);
  assert.ok(steerRate(2, 12) > steerRate(2, 3) && steerRate(2, 12) > 2 * steerRate(2, 45));
  assert.ok(steerRate(2, 45) > 0.5, 'still turns at top speed');
  assert.equal(steerRate(2, -12), steerRate(2, 12));
  assert.ok(enginePull(20, 0, 40) > enginePull(20, 39, 40) && enginePull(20, 40, 40) > 0, 'top speed is still reached');
});

test('A glancing wall hit slides along it, a head-on one stops', () => {
  // Wall on the right of a car going +x and a little +z: the surface faces -z
  const run = (yaw) => {
    const car = { yaw, speed: 20, vx: Math.sin(yaw) * 20, vz: Math.cos(yaw) * 20 };
    const into = slideAlong(car, 0, -1, 1 / 60);
    for (let i = 0; i < 90; i++) {
      // the engine pulls the velocity back towards the nose and the wall stops it again
      car.vx += (Math.sin(car.yaw) * car.speed - car.vx) * 0.15;
      car.vz += (Math.cos(car.yaw) * car.speed - car.vz) * 0.15;
      if (car.vz > 0) slideAlong(car, 0, -1, 1 / 60);
    }
    return { into, car };
  };
  const glance = run(Math.PI / 3);
  assert.ok(glance.car.speed > 10, `slides on at ${glance.car.speed}`);
  assert.ok(Math.abs(glance.car.yaw - Math.PI / 2) < 0.05, 'nose along the wall');
  const head = run(0);
  assert.ok(head.into > 19 && Math.abs(head.car.speed) < 6, `stops, ${head.car.speed}`);
});

test('Cars touch where their bodies do: side by side in two lanes is a miss, nose into door is a hit', () => {
  const gap = (x, z, yaw) => bodyGap(0, 0, 0, 1.45, x, z, yaw, 1.45, {}).d;
  assert.ok(Math.abs(gap(2.8, 0, 0) - 2.8) < 1e-9, 'passing alongside');
  assert.ok(gap(0, 4.5, Math.PI) < 1.9, 'head on');
  assert.ok(gap(2.5, 1, Math.PI / 2) < 1.9, 'nose into the side');
});

test('Revs climb in each gear and drop at the change', () => {
  assert.ok(gearRevs(0.15) > gearRevs(0.17));
  assert.ok(gearRevs(0.5) > gearRevs(0.35));
  assert.ok(gearRevs(0) === 0 && gearRevs(1) > 0.9 && gearRevs(2) <= 1.001);
});

test('Following distance: full speed with room, standing at the stop line, never past it', () => {
  assert.equal(followSpeed(13, 40, 5), 13);
  assert.equal(followSpeed(13, 5, 5), 0);
  assert.equal(followSpeed(13, 2, 5), 0);
  assert.ok(followSpeed(13, 9, 5) > 0 && followSpeed(13, 9, 5) < 13);
});

test('A corner bend starts and ends along its two lanes; kerbside counts as road, a beach does not', () => {
  const bend = makeBend(0, 0, 0, 1, 5, 5, 1, 0, 0.39 * Math.hypot(5, 5));
  const p = bendPoint(bend, 0.02, {});
  assert.ok(Math.abs(p.x) < 0.02 && p.z > 0, 'leaves heading +z');
  assert.deepEqual(bendPoint(bend, 1, {}), { x: 5, z: 5 });
  assert.ok(bend.len > 7 && bend.len < 9, `about a quarter circle, ${bend.len}`);
  assert.ok(onRoad(305, 100) && !onRoad(345, 100));
});

test('A red light stops the road it faces, the crossing road gets the other colour', () => {
  const lamp = [{ x: 305, z: 78, _lastGreen: false }];
  assert.equal(redAhead(lamp, 'z', 307.5, 46, 1), 19);
  assert.equal(redAhead(lamp, 'z', 302.5, 110, -1), 19);
  assert.equal(redAhead(lamp, 'x', 80.5, 285, 1), Infinity, 'crossing road has green');
  assert.equal(redAhead(lamp, 'z', 307.5, 66, 1), -1, 'just over the line: still held');
  assert.equal(redAhead(lamp, 'z', 307.5, 70, 1), Infinity, 'well past: drive on');
  assert.equal(redAhead(lamp, 'z', 195, 46, 1), Infinity, 'another road');
  lamp[0]._lastGreen = true;
  assert.equal(redAhead(lamp, 'z', 307.5, 46, 1), Infinity);
  assert.equal(redAhead(lamp, 'x', 80.5, 285, 1), 7);
});
