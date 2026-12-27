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

import {
  BUILDING_AABBS,
  INITIAL_VEHICLES,
  LAND_ZONES,
  PAY_N_SPRAY,
  WEAPON_STATS,
  WORLD_BOUNDS,
  getDistrictAt,
  isPointOnLand,
} from '../src/config/worldData.js';
import { HIDDEN_PACKAGES, STUNT_RAMPS } from '../src/config/sideActivities.js';
import { STORY_CHAPTERS } from '../src/config/storyMissions.js';
import { CHEAT_CODES, EASTER_EGGS } from '../src/config/easterEggs.js';
import { CollisionSystem } from '../src/game/CollisionSystem.js';
import { CameraDirector } from '../src/game/CameraDirector.js';
import { StuntSystem } from '../src/game/StuntRamps.js';
import { LocalSoloSocket } from '../src/net/LocalGameBridge.js';
import { importSaveJson, loadSaveData, resetSaveData, writeSaveData } from '../src/net/SaveManager.js';

function overlapsBuilding(x, z, pad = 0.6) {
  for (const b of BUILDING_AABBS) {
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
      return b.id;
    }
  }
  return null;
}

test('All 20 Hidden Packages, 8 Stunt Ramps, 17 Vehicles (14 cars/bikes + 2 Mavericks + 1 Squalo), 5 Weapons & Pay n Spray (60, 58) are valid on LAND_ZONES & outside buildings', () => {
  assert.ok(LAND_ZONES.length >= 10);
  assert.equal(STUNT_RAMPS.length, 8);
  assert.equal(HIDDEN_PACKAGES.length, 20);
  assert.equal(INITIAL_VEHICLES.length, 17);
  assert.equal(PAY_N_SPRAY.x, 60);
  assert.equal(PAY_N_SPRAY.z, 58);

  // Verify all 5 iconic Vice City weapons exist in WEAPON_STATS
  for (const weaponId of ['fists', 'pistol', 'smg', 'shotgun', 'rpg']) {
    assert.ok(WEAPON_STATS[weaponId], `WEAPON_STATS missing ${weaponId}`);
    assert.equal(WEAPON_STATS[weaponId].id, weaponId);
  }

  // Verify Downtown district lookup
  assert.equal(getDistrictAt(-84, -16), 'Downtown');

  // Verify both flyable Maverick helicopters and Squalo speedboat exist & are valid
  const mavericks = INITIAL_VEHICLES.filter((v) => v.model === 'maverick');
  const squalos = INITIAL_VEHICLES.filter((v) => v.model === 'squalo');
  assert.equal(mavericks.length, 2, 'Expected 2 Maverick helicopters in INITIAL_VEHICLES');
  assert.equal(squalos.length, 1, 'Expected 1 Squalo speedboat in INITIAL_VEHICLES');
  for (const special of [...mavericks, ...squalos]) {
    assert.equal(isPointOnLand(special.x, special.z), true, `${special.id} must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(special.x, special.z, 1.0), null, `${special.id} overlaps building`);
  }

  assert.equal(isPointOnLand(PAY_N_SPRAY.x, PAY_N_SPRAY.z), true, 'Pay n Spray must be on LAND_ZONES');
  assert.equal(overlapsBuilding(PAY_N_SPRAY.x, PAY_N_SPRAY.z, 0.5), null, 'Pay n Spray overlaps building');

  for (const r of STUNT_RAMPS) {
    assert.ok(r.x > WORLD_BOUNDS.minX && r.x < WORLD_BOUNDS.maxX, `Ramp ${r.id} X bounds`);
    assert.ok(r.z > WORLD_BOUNDS.minZ && r.z < WORLD_BOUNDS.maxZ, `Ramp ${r.id} Z bounds`);
    assert.equal(isPointOnLand(r.x, r.z), true, `Ramp ${r.id} must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(r.x, r.z, 0.5), null, `Ramp ${r.id} overlaps building`);
  }

  for (const p of HIDDEN_PACKAGES) {
    assert.ok(p.x > WORLD_BOUNDS.minX && p.x < WORLD_BOUNDS.maxX, `Pkg ${p.id} X bounds`);
    assert.ok(p.z > WORLD_BOUNDS.minZ && p.z < WORLD_BOUNDS.maxZ, `Pkg ${p.id} Z bounds`);
    assert.equal(isPointOnLand(p.x, p.z), true, `Pkg ${p.id} must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(p.x, p.z, 0.8), null, `Pkg ${p.id} overlaps building`);
    assert.ok(Math.hypot(p.x - 122, p.z - 46) >= 5, `Pkg ${p.id} must not auto-collect on Ocean View spawn`);
  }

  for (const v of INITIAL_VEHICLES) {
    assert.ok(v.x > WORLD_BOUNDS.minX && v.x < WORLD_BOUNDS.maxX, `Vehicle ${v.id} X bounds`);
    assert.ok(v.z > WORLD_BOUNDS.minZ && v.z < WORLD_BOUNDS.maxZ, `Vehicle ${v.id} Z bounds`);
    assert.equal(isPointOnLand(v.x, v.z), true, `Vehicle ${v.id} must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(v.x, v.z, 1.0), null, `Vehicle ${v.id} overlaps building`);
  }
});

test('All 7 Canonical Story Chapters have portrait, giverRole & valid on-land non-colliding waypoints, checkpoints, packages & guards', () => {
  assert.equal(STORY_CHAPTERS.length, 7);
  for (const ch of STORY_CHAPTERS) {
    assert.ok(typeof ch.portrait === 'string' && ch.portrait.length > 0, `Chapter ${ch.id} missing portrait`);
    assert.ok(typeof ch.giverRole === 'string' && ch.giverRole.length > 0, `Chapter ${ch.id} missing giverRole`);

    const points = [
      ...(ch.waypoint ? [{ ...ch.waypoint, label: ch.title }] : []),
      ...(ch.checkpoints || []),
      ...(ch.packages || []),
      ...(ch.waypoints || []),
    ];
    for (const pt of points) {
      assert.ok(pt.x > WORLD_BOUNDS.minX && pt.x < WORLD_BOUNDS.maxX, `Point ${pt.label} X`);
      assert.ok(pt.z > WORLD_BOUNDS.minZ && pt.z < WORLD_BOUNDS.maxZ, `Point ${pt.label} Z`);
      assert.equal(isPointOnLand(pt.x, pt.z), true, `Point ${pt.label} must be on LAND_ZONES`);
      assert.equal(overlapsBuilding(pt.x, pt.z, 0.3), null, `Point ${pt.label} inside building`);
    }
    for (const g of ch.guards || []) {
      assert.equal(isPointOnLand(g.x, g.z), true, `Guard ${g.id} must be on LAND_ZONES`);
      assert.equal(overlapsBuilding(g.x, g.z, 0.4), null, `Guard ${g.id} inside building`);
    }
  }
});

test('CollisionSystem pushes players out of Ocean View Hotel (102, 46), Vercetti Estate (0, -11), clamps water (45, 50) & camera rays', () => {
  const cs = new CollisionSystem();

  // 1. Ocean View Hotel (x: 102, z: 46, w: 30, d: 26 -> X: 87..117, Z: 33..59)
  const hotelRes = cs.resolvePlayerCircle(102, 46, 0.55);
  assert.equal(hotelRes.collided, true);
  assert.equal(overlapsBuilding(hotelRes.x, hotelRes.z, 0.1), null);

  // Camera ray outside Ocean View Hotel looking into the wall stops cleanly outside X >= 117
  const clamped = cs.clampCameraPosition({ x: 122, y: 2, z: 46 }, { x: 102, y: 2, z: 46 });
  assert.ok(clamped.x > 116.5, `Camera should stop cleanly outside Ocean View Hotel wall, got ${clamped.x}`);

  // 2. Vercetti Estate on Starfish Island (x: 0, z: -11, w: 34, d: 22 -> X: -17..17, Z: -22..0)
  const estateRes = cs.resolvePlayerCircle(0, -11, 0.55);
  assert.equal(estateRes.collided, true);
  assert.equal(isPointOnLand(estateRes.x, estateRes.z), true);
  assert.equal(overlapsBuilding(estateRes.x, estateRes.z, 0.1), null);

  // 3. Water-Boundary Land Clamping (Vice Bay water at x: 45, z: 50 clamps back to nearest land)
  const waterRes = cs.resolvePlayerCircle(45, 50, 0.55);
  assert.equal(waterRes.collided, true);
  assert.equal(isPointOnLand(waterRes.x, waterRes.z, 0.5), true, 'Water point must clamp cleanly onto land');
  assert.ok(waterRes.x >= 52 || waterRes.x <= 38, `Expected clamped seawall X, got ${waterRes.x}`);
});

test('CameraDirector cycles 3 modes, handles rear-view flip, nitro FOV & trauma shake', () => {
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 900);
  const cs = new CollisionSystem();
  const dir = new CameraDirector(camera, cs);

  assert.equal(dir.getModeName(), 'Standard TPS');
  assert.equal(dir.cycleMode(), 'Close Aim');
  assert.equal(dir.cycleMode(), 'Cinematic Wide');
  assert.equal(dir.cycleMode(), 'Standard TPS');

  dir.update({ dt: 0.016, targetPos: { x: 132, y: 0, z: 46 }, camYaw: 0, camPitch: 0.2, isDriving: true, speedAbs: 45, maxSpeed: 47, nitroActive: true });
  const zForward = camera.position.z;
  dir.setRearView(true);
  dir.update({ dt: 0.016, targetPos: { x: 132, y: 0, z: 46 }, camYaw: 0, camPitch: 0.2, isDriving: true, speedAbs: 45, maxSpeed: 47, nitroActive: true });
  assert.ok(camera.position.z < 46 && zForward > 46, 'Rear view flips camera to opposite side');
  assert.ok(camera.fov > 70, 'High-speed Nitro raises camera FOV');

  dir.addShake(0.6);
  for (let i = 0; i < 60; i++) {
    dir.update({ dt: 0.016, targetPos: { x: 132, y: 0, z: 46 }, camYaw: 0, camPitch: 0.2, isDriving: false });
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

test('LocalSoloSocket: Ocean View spawn (122, 46), vehicle HP combat, Pay n Spray (60, 58), /unstuck & side-activity rewards', () => {
  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'TommyV', outfit: 'tommy-hawaiian' });
  try {
    assert.equal(solo.player.x, 122);
    assert.equal(solo.player.z, 46);

    const firstCarId = INITIAL_VEHICLES[0].id;
    let fireRes = null;
    solo.emit('combat:fire', { weapon: 'pistol', vehicleTargetId: firstCarId }, (r) => { fireRes = r; });
    assert.equal(fireRes.ok, true);
    assert.equal(fireRes.hit, true);
    assert.equal(fireRes.vehicleHit.hp, 75);

    // Enter, drive to Pay 'n' Spray (60, 58) & repair
    solo.emit('vehicle:enter', { vehicleId: firstCarId }, () => {});
    solo.emit('vehicle:update', { x: 60, z: 58, yaw: 0, speed: 0, steer: 0, drifting: false, nitro: false });
    assert.equal(solo.player.x, PAY_N_SPRAY.x);
    assert.equal(solo.player.z, PAY_N_SPRAY.z);
    solo.emit('world:payNSpray', {}, () => {});
    assert.equal(solo.vehicles.get(firstCarId).hp, 100);

    // Exit & test /unstuck returns to Ocean View Hotel safe spawn (122, 46)
    solo.emit('vehicle:exit', {}, () => {});
    solo.player.x = -50;
    solo.player.z = 50;
    let cmdRes = null;
    solo.emit('chat:send', { text: '/unstuck' }, (r) => { cmdRes = r; });
    assert.equal(cmdRes.ok, true);
    assert.equal(solo.player.x, 122);
    assert.equal(solo.player.z, 46);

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

test('All 7 Vice City Easter Eggs, 8 Classic Cheat Codes & SaveManager discoveredEggs persistence are valid', () => {
  assert.equal(EASTER_EGGS.length, 7);
  const eggIds = new Set();
  for (const egg of EASTER_EGGS) {
    assert.ok(typeof egg.id === 'string' && egg.id.length > 0, 'Easter egg must have id');
    assert.ok(!eggIds.has(egg.id), `Duplicate easter egg id: ${egg.id}`);
    eggIds.add(egg.id);
    assert.ok(typeof egg.name === 'string' && egg.name.length > 0, `Egg ${egg.id} missing name`);
    assert.ok(typeof egg.hint === 'string' && egg.hint.length > 0, `Egg ${egg.id} missing hint`);
    assert.ok(typeof egg.reward === 'number' && egg.reward > 0, `Egg ${egg.id} must have reward > 0`);

    if (egg.trigger === 'proximity' || egg.trigger === 'beachball') {
      assert.ok(egg.x > WORLD_BOUNDS.minX && egg.x < WORLD_BOUNDS.maxX, `Egg ${egg.id} X bounds`);
      assert.ok(egg.z > WORLD_BOUNDS.minZ && egg.z < WORLD_BOUNDS.maxZ, `Egg ${egg.id} Z bounds`);
      assert.equal(overlapsBuilding(egg.x, egg.z, 0.2), null, `Egg ${egg.id} overlaps building`);
    }
  }

  assert.equal(CHEAT_CODES.length, 8);
  const codes = new Set(CHEAT_CODES.map((c) => c.code));
  for (const requiredCode of ['PANZER', 'SEAWAYS', 'ASPIRINE', 'BIGBANG']) {
    assert.ok(codes.has(requiredCode), `Missing required cheat code: ${requiredCode}`);
  }
  for (const c of CHEAT_CODES) {
    assert.ok(typeof c.label === 'string' && c.label.length > 0, `Cheat ${c.code} missing label`);
    assert.ok(typeof c.desc === 'string' && c.desc.length > 0, `Cheat ${c.code} missing desc`);
  }

  // SaveManager discoveredEggs sanitization & round-trip
  resetSaveData();
  assert.deepEqual(loadSaveData().discoveredEggs, []);

  const manyEggs = Array.from({ length: 25 }, (_, i) => `egg-extra-${i}`);
  const written = writeSaveData({
    discoveredEggs: ['egg-chocolate', 'egg-chocolate', '', null, 42, '  egg-shark  ', ...manyEggs],
  });
  assert.equal(written.discoveredEggs.length, 20, 'discoveredEggs capped at 20 unique string IDs');
  assert.equal(written.discoveredEggs[0], 'egg-chocolate');
  assert.equal(written.discoveredEggs[1], 'egg-shark');
  assert.deepEqual(loadSaveData().discoveredEggs, written.discoveredEggs);

  const imported = importSaveJson(
    JSON.stringify({
      cash: 1500,
      discoveredEggs: ['egg-apt3c', 'egg-apt3c', 'egg-shoot-moon', 99, '   '],
    })
  );
  assert.deepEqual(imported.discoveredEggs, ['egg-apt3c', 'egg-shoot-moon']);
  assert.deepEqual(loadSaveData().discoveredEggs, ['egg-apt3c', 'egg-shoot-moon']);
});
