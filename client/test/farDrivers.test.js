import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TrafficSystem } from '../src/game/TrafficSystem.js';

// Far from the player a driver looks only every 3rd frame: it must still roll on every frame, queue and stop at red
test('Far cars roll every frame, stop at a red light and queue without touching', () => {
  const car = (id, pos) => ({
    id, axis: 'z', dir: -1, laneX: 302.5, laneZ: 302.5, min: -600, max: 600, pos, x: 302.5, z: pos, yaw: Math.PI, speed: 14, curSpeed: 14,
    offsetLat: 0, wreckedTimer: 0, stunnedTimer: 0, hijackedTimer: 0,
    rig: { group: new THREE.Group(), updateVisuals() {}, setHeadlights() {} },
  });
  const cars = [car('a', 60), car('b', 75), car('c', 90)];
  const signals = [{ x: 307.5, z: 0, _lastGreen: false }];
  const street = Object.assign(Object.create(TrafficSystem.prototype), {
    cars, signals, pedestrians: [], ejectedDrivers: [], droppedCash: [], impactRings: [], _aggroHits: [], _elapsed: 0, _frameCount: 0, _gatherAround() {},
  });
  for (let i = 0; i < 600; i++) {
    const before = cars[0].z;
    street.update(1 / 20, 302.5, 200, []); // 200 m off
    if (i < 20) assert.ok(cars[0].z < before, `did not roll on frame ${i}`);
    for (let k = 1; k < 3; k++) assert.ok(cars[k].z - cars[k - 1].z > 4.5, `car ${k} ran into the one ahead on frame ${i}`);
  }
  assert.ok(cars[0].z > 11 && cars[0].z < 20, `stopped at ${cars[0].z}, the line is at 13`);
  signals[0]._lastGreen = true;
  for (let i = 0; i < 300; i++) street.update(1 / 20, 302.5, 200, []);
  for (const c of cars) assert.ok(c.z < -20, `${c.id} never drove off: ${c.z}`);
});
