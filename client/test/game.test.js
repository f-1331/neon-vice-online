import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Minimal localStorage polyfill for Node test environment
const memStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => memStorage.set(k, String(v)),
  removeItem: (k) => memStorage.delete(k),
  clear: () => memStorage.clear(),
};

import { BUILDING_AABBS, INITIAL_VEHICLES, WORLD_BOUNDS } from '../src/config/worldData.js';
import { HIDDEN_PACKAGES, STUNT_RAMPS } from '../src/config/sideActivities.js';
import { STORY_CHAPTERS } from '../src/config/storyMissions.js';
import { CollisionSystem } from '../src/game/CollisionSystem.js';
import { CameraDirector } from '../src/game/CameraDirector.js';
import { StuntSystem } from '../src/game/StuntRamps.js';
import { LocalSoloSocket } from '../src/net/LocalGameBridge.js';
import { importSaveJson, loadSaveData, resetSaveData } from '../src/net/SaveManager.js';

function overlapsBuilding(x, z, pad = 0.6) {
  for (const b of BUILDING_AABBS) {
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
      return b.id;
    }
  }
  return null;
}

test('All 20 Hidden Packages & 8 Stunt Ramps are inside WORLD_BOUNDS and outside buildings', () => {
  assert.equal(STUNT_RAMPS.length, 8);
  assert.equal(HIDDEN_PACKAGES.length, 20);

  for (const r of STUNT_RAMPS) {
    assert.ok(r.x > WORLD_BOUNDS.minX && r.x < WORLD_BOUNDS.maxX, `Ramp ${r.id} X bounds`);
    assert.ok(r.z > WORLD_BOUNDS.minZ && r.z < WORLD_BOUNDS.maxZ, `Ramp ${r.id} Z bounds`);
    assert.equal(overlapsBuilding(r.x, r.z, 0.5), null, `Ramp ${r.id} overlaps building`);
  }

  for (const p of HIDDEN_PACKAGES) {
    assert.ok(p.x > WORLD_BOUNDS.minX && p.x < WORLD_BOUNDS.maxX, `Pkg ${p.id} X bounds`);
    assert.ok(p.z > WORLD_BOUNDS.minZ && p.z < WORLD_BOUNDS.maxZ, `Pkg ${p.id} Z bounds`);
    assert.equal(overlapsBuilding(p.x, p.z, 0.8), null, `Pkg ${p.id} overlaps building`);
    assert.ok(Math.hypot(p.x - 30, p.z + 10) >= 5, `Pkg ${p.id} must not auto-collect on spawn`);
  }
});

test('All 7 Story Chapters have portrait, giverRole & valid non-colliding waypoints & guards', () => {
  assert.equal(STORY_CHAPTERS.length, 7);
  for (const ch of STORY_CHAPTERS) {
    assert.ok(typeof ch.portrait === 'string' && ch.portrait.length > 0, `Chapter ${ch.id} missing portrait`);
    assert.ok(typeof ch.giverRole === 'string' && ch.giverRole.length > 0, `Chapter ${ch.id} missing giverRole`);
    for (const wp of ch.waypoints || []) {
      assert.ok(wp.x > WORLD_BOUNDS.minX && wp.x < WORLD_BOUNDS.maxX, `Waypoint ${wp.label} X`);
      assert.ok(wp.z > WORLD_BOUNDS.minZ && wp.z < WORLD_BOUNDS.maxZ, `Waypoint ${wp.label} Z`);
      assert.equal(overlapsBuilding(wp.x, wp.z, 0.3), null, `Waypoint ${wp.label} inside building`);
    }
    for (const g of ch.guards || []) {
      assert.equal(overlapsBuilding(g.x, g.z, 0.4), null, `Guard ${g.id} inside building`);
    }
  }
});

test('CollisionSystem pushes players out of Ocean View Hotel & clamps camera rays', () => {
  const cs = new CollisionSystem();
  const res = cs.resolvePlayerCircle(16, -10, 0.55);
  assert.equal(res.collided, true);
  assert.equal(overlapsBuilding(res.x, res.z, 0.1), null);

  const clamped = cs.clampCameraPosition({ x: 30, y: 2, z: -10 }, { x: 14, y: 2, z: -10 });
  assert.ok(clamped.x > 25, 'Camera should stop cleanly outside Ocean View Hotel wall');
});

test('CameraDirector cycles 3 modes, handles rear-view flip, nitro FOV & trauma shake', () => {
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 900);
  const cs = new CollisionSystem();
  const dir = new CameraDirector(camera, cs);

  assert.equal(dir.getModeName(), 'Standard TPS');
  assert.equal(dir.cycleMode(), 'Close Aim');
  assert.equal(dir.cycleMode(), 'Cinematic Wide');
  assert.equal(dir.cycleMode(), 'Standard TPS');

  dir.update({ dt: 0.016, targetPos: { x: 40, y: 0, z: 0 }, camYaw: 0, camPitch: 0.2, isDriving: true, speedAbs: 45, maxSpeed: 47, nitroActive: true });
  const zForward = camera.position.z;
  dir.setRearView(true);
  dir.update({ dt: 0.016, targetPos: { x: 40, y: 0, z: 0 }, camYaw: 0, camPitch: 0.2, isDriving: true, speedAbs: 45, maxSpeed: 47, nitroActive: true });
  assert.ok(camera.position.z < 0 && zForward > 0, 'Rear view flips camera to opposite side');
  assert.ok(camera.fov > 70, 'High-speed Nitro raises camera FOV');

  dir.addShake(0.6);
  for (let i = 0; i < 60; i++) {
    dir.update({ dt: 0.016, targetPos: { x: 40, y: 0, z: 0 }, camYaw: 0, camPitch: 0.2, isDriving: false });
  }
  assert.equal(dir._trauma, 0);
});

test('StuntSystem ramp height sampling & package pickup deduplication', () => {
  const scene = new THREE.Scene();
  const stunts = new StuntSystem(scene);
  const ramp = STUNT_RAMPS[0];

  const mid = stunts.sampleRampHeight(ramp.x, ramp.z);
  assert.equal(mid.onRamp, true);
  assert.ok(mid.height > 1.0 && mid.height < 1.6);

  const lipX = ramp.x + Math.sin(ramp.yaw) * (ramp.length * 0.45);
  const lipZ = ramp.z + Math.cos(ramp.yaw) * (ramp.length * 0.45);
  const lip = stunts.sampleRampHeight(lipX, lipZ);
  assert.equal(lip.onRamp, true);
  assert.ok(lip.launchVzBoost > 10);

  const collected = new Set();
  const pkg = HIDDEN_PACKAGES[0];
  const hit1 = stunts.checkPackagePickup(pkg.x, pkg.z, collected);
  assert.equal(hit1.id, pkg.id);
  assert.equal(hit1.collectedCount, 1);
  const hit2 = stunts.checkPackagePickup(pkg.x, pkg.z, collected);
  assert.equal(hit2, null, 'Same package cannot be collected twice');

  stunts.dispose();
});

test('LocalSoloSocket: vehicle HP combat, Pay n Spray repair, /unstuck & side-activity rewards', () => {
  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'TommyV', outfit: 'tommy-hawaiian' });
  try {
    const firstCarId = INITIAL_VEHICLES[0].id;
    let fireRes = null;
    solo.emit('combat:fire', { weapon: 'pistol', vehicleTargetId: firstCarId }, (r) => { fireRes = r; });
    assert.equal(fireRes.ok, true);
    assert.equal(fireRes.hit, true);
    assert.equal(fireRes.vehicleHit.hp, 75);

    // Enter & repair at Pay 'n' Spray
    solo.emit('vehicle:enter', { vehicleId: firstCarId }, () => {});
    solo.emit('world:payNSpray', {}, () => {});
    assert.equal(solo.vehicles.get(firstCarId).hp, 100);

    // Exit & test /unstuck
    solo.emit('vehicle:exit', {}, () => {});
    solo.player.x = -50;
    solo.player.z = 50;
    let cmdRes = null;
    solo.emit('chat:send', { text: '/unstuck' }, (r) => { cmdRes = r; });
    assert.equal(cmdRes.ok, true);
    assert.equal(solo.player.x, 30);
    assert.equal(solo.player.z, -10);

    // Package & stunt rewards grant cash without inflating storyChapter
    const cashBefore = solo.player.cash;
    solo.emit('story:reward', { chapterId: 'pkg-01', rewardCash: 9999 }, () => {});
    assert.equal(solo.player.cash, cashBefore + 250, 'Package reward capped at $250');
    assert.equal(solo.player.storyChapter, 0, 'Side-activity does not bump storyChapter');
  } finally {
    solo.destroy();
  }
});

test('SaveManager sanitizes, clamps storyIndex to 7, and round-trips JSON save data', () => {
  resetSaveData();
  const imported = importSaveJson(JSON.stringify({
    cash: 2400,
    storyIndex: 6,
    kills: 7,
    deaths: 1,
    collectedPackages: ['pkg-01', 'pkg-01', 'bad-id', 'pkg-09'],
    stuntsCompleted: 3,
    graphics: 'balanced',
  }));
  assert.equal(imported.cash, 2400);
  assert.equal(imported.storyIndex, 6);
  assert.deepEqual(imported.collectedPackages, ['pkg-01', 'pkg-09']);
  assert.equal(imported.stuntsCompleted, 3);
  assert.equal(loadSaveData().graphics, 'balanced');

  const clampedHigh = importSaveJson(JSON.stringify({ storyIndex: 42 }));
  assert.equal(clampedHigh.storyIndex, 7);
  assert.equal(loadSaveData().storyIndex, 7);

  const clampedLow = importSaveJson(JSON.stringify({ storyIndex: -3 }));
  assert.equal(clampedLow.storyIndex, 0);
  assert.equal(loadSaveData().storyIndex, 0);
});
