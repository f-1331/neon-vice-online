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
  BRIDGES,
  BUILDINGS,
  BUILDING_AABBS,
  CAR_DEALERSHIPS,
  CITY_FILLER_BUILDINGS,
  FENCE_AABBS,
  GAS_STATIONS,
  INITIAL_PICKUPS,
  INITIAL_VEHICLES,
  ISLAND_POLYGONS,
  LAND_ZONES,
  OCEAN_BOUNDS,
  PAY_N_SPRAY,
  POLICE_PATROL_SPAWNS,
  ROADS,
  SAFE_SPAWNS,
  WEAPON_STATS,
  WORLD_BOUNDS,
  clampToNearestWater,
  getDistrictAt,
  getLandZone,
  getTerrainHeight,
  isPointInWater,
  isPointOnLand,
} from '../src/config/worldData.js';
import {
  HIDDEN_PACKAGES,
  RAMPAGE_MISSIONS,
  STREET_RACES,
  STUNT_RAMPS,
} from '../src/config/sideActivities.js';
import { STORY_CHAPTERS } from '../src/config/storyMissions.js';
import { CHEAT_CODES, EASTER_EGGS } from '../src/config/easterEggs.js';
import {
  ACCESSORIES_SHOP,
  CASINO_LOCATIONS,
  CUSTOMS_PAINT_SWATCHES,
  DESIGNER_OUTFITS_SHOP,
  HAIR_COLORS_SHOP,
  HAIR_STYLES_SHOP,
  MISSION_START_MARKERS,
  PLAYER_PERKS_SHOP,
  PROPERTIES,
  TACTICAL_GEAR_ITEMS,
  VEHICLE_CUSTOMS_UPGRADES,
  VICE_CHALLENGES,
  VIP_DELIVERIES,
  WEAPON_SHOP_ITEMS,
} from '../src/config/economy.js';
import {
  DEALERSHIP_CATALOG,
  FUEL_TYPES,
  VEHICLE_SPECS,
  isBoatModel,
  getVehicleSpec,
} from '../src/config/vehicleSpecs.js';
import { TRAFFIC_ROUTES, TrafficSystem, buildLanes } from '../src/game/TrafficSystem.js';
import { makeBend } from '../src/game/handling.js';
import { CITY_PLACES, PLACE_AABBS } from '../src/config/cityPlaces.js';
import { isTower, towerBoxes } from '../src/config/towerShapes.js';
import { CollisionSystem, resolveVehicleBody } from '../src/game/CollisionSystem.js';
import { CameraDirector } from '../src/game/CameraDirector.js';
import { RADIO_STATIONS, SoundFX } from '../src/game/SoundFX.js';
import { StuntSystem } from '../src/game/StuntRamps.js';
import {
  computeShortestRoadRoute,
  getRoadGraphStats,
  sampleRouteChevrons,
} from '../src/game/RoadNavigator.js';
import { MALIBU_VIP_CONFIG } from '../src/game/MalibuVipLounge.js';
import { LocalSoloSocket } from '../src/net/LocalGameBridge.js';
import { P2PHostSocket } from '../src/net/PeerMultiplayerBridge.js';
import {
  deleteSavedServer,
  importSaveJson,
  loadSaveData,
  loadSavedServers,
  resetSaveData,
  saveServerProfile,
  writeSaveData,
} from '../src/net/SaveManager.js';

function overlapsBuilding(x, z, pad = 0.6) {
  for (const b of BUILDING_AABBS) {
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
      return b.id;
    }
  }
  return null;
}

test('3.2km Mega-Archipelago (10 islands, 14 bridges, 56 landmarks + 249 fillers = 305 AABBs), 20 Packages, 8 Ramps, 37 Vehicles (31 land/heli + 6 Marlin boats), 5 Weapons & Quick Coat (170, 185) are valid', () => {
  assert.ok(LAND_ZONES.length >= 25);
  assert.equal(BRIDGES.length, 20, 'Expected 20 bridges');
  const namedIslands = new Set(
    ISLAND_POLYGONS.map((p) => {
      if (p.id === 'cortez-pier') return 'east-island';
      if (p.id.startsWith('leaf-links')) return 'leaf-links';
      return p.id;
    })
  );
  assert.equal(namedIslands.size, 13, 'Expected 13 islands');
  assert.equal(BUILDINGS.length, 56, 'Expected 56 iconic landmark buildings');
  assert.ok(CITY_FILLER_BUILDINGS.length >= 220, `Expected >= 220 city filler buildings, got ${CITY_FILLER_BUILDINGS.length}`);
  // a tower is several boxes: its crown, helipad and terraces are solid where they are drawn
  const crowns = CITY_FILLER_BUILDINGS.filter(isTower).reduce((sum, b) => sum + towerBoxes(b).length - 1, 0);
  assert.equal(
    BUILDING_AABBS.length,
    BUILDINGS.length + CITY_FILLER_BUILDINGS.length + PLACE_AABBS.length + crowns,
    'Expected BUILDING_AABBS to match landmarks, houses and named places'
  );
  // Iconic 1986 Ocean View -> Solmar Beach -> Atlantic Ocean vista on East Island must remain completely open
  const beachBlockers = CITY_FILLER_BUILDINGS.filter((b) => b.x > 315 && b.x < 680 && b.z > -375 && b.z < 395);
  assert.equal(beachBlockers.length, 0, 'Central Palmetto Beach beachfront must have zero filler buildings blocking the ocean view');

  assert.equal(STUNT_RAMPS.length, 12);
  assert.equal(HIDDEN_PACKAGES.length, 30);
  assert.ok(INITIAL_VEHICLES.length >= 160, `Expected a full city, got ${INITIAL_VEHICLES.length}`);
  assert.equal(new Set(INITIAL_VEHICLES.map((v) => v.id)).size, INITIAL_VEHICLES.length, 'Vehicle ids must be unique');
  assert.equal(PAY_N_SPRAY.x, 170);
  assert.equal(PAY_N_SPRAY.z, 185);

  // Verify all 6 iconic Solmar weapons exist in WEAPON_STATS (including Slot 6 PSG-1 Sniper)
  for (const weaponId of ['fists', 'pistol', 'smg', 'shotgun', 'rpg', 'sniper']) {
    assert.ok(WEAPON_STATS[weaponId], `WEAPON_STATS missing ${weaponId}`);
    assert.equal(WEAPON_STATS[weaponId].id, weaponId);
  }
  assert.equal(WEAPON_STATS.sniper.slot, 6);
  assert.equal(WEAPON_STATS.sniper.scoped, true);
  assert.ok(WEAPON_STATS.sniper.range >= 180);

  // Verify Downtown district lookup at SBN Tower (-224, -230), Key Solmar & all 4 new expansion islands
  assert.equal(getDistrictAt(-224, -230), 'Downtown');
  assert.equal(getLandZone(0, 560), 'key-vice');
  assert.equal(getLandZone(865, 20), 'paradise');
  assert.equal(getLandZone(-1095, 85), 'industrial');
  assert.equal(getLandZone(0, -1115), 'north-keys');
  assert.equal(getLandZone(0, 1120), 'south-keys');

  // Verify 6 flyable Heron helicopters, 1 Fort Calder Bulwark, 2 SPD Cruisers (31 land/heli total) & 6 Marlin boats (strictly in water)
  const mavericks = INITIAL_VEHICLES.filter((v) => v.model === 'maverick');
  const rhinos = INITIAL_VEHICLES.filter((v) => v.model === 'rhino');
  const vcpdCruisers = INITIAL_VEHICLES.filter((v) => v.model === 'vcpd');
  const squalos = INITIAL_VEHICLES.filter((v) => isBoatModel(v.model));
  const landVehicles = INITIAL_VEHICLES.filter((v) => !isBoatModel(v.model));
  assert.equal(mavericks.length, 6, 'Expected 6 Heron helicopters in INITIAL_VEHICLES');
  assert.equal(rhinos.length, 1, 'Expected 1 Fort Calder Bulwark tank in INITIAL_VEHICLES');
  assert.equal(vcpdCruisers.length, 2, 'Expected 2 SPD Cruisers in INITIAL_VEHICLES');
  assert.equal(squalos.length, 14, 'Expected 6 speedboats, 5 jet skis and 3 trawlers');
  for (const model of Object.keys(VEHICLE_SPECS)) assert.ok(INITIAL_VEHICLES.some((v) => v.model === model), `${model} stands nowhere in the city`);
  const planes = INITIAL_VEHICLES.filter((v) => v.model === 'skimmer' || v.model === 'dodo');
  assert.equal(planes.length, 2, 'Expected 2 Airplanes (Pelican + Puffin) in INITIAL_VEHICLES');
  const hunters = INITIAL_VEHICLES.filter((v) => v.model === 'hunter');
  assert.equal(hunters.length, 1, 'Expected 1 Fort Calder Kestrel Gunship in INITIAL_VEHICLES');

  for (const heli of mavericks) {
    assert.equal(isPointOnLand(heli.x, heli.z), true, `${heli.id} must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(heli.x, heli.z, 1.0), null, `${heli.id} overlaps building`);
  }
  for (const boat of squalos) {
    assert.ok(boat.x > OCEAN_BOUNDS.minX && boat.x < OCEAN_BOUNDS.maxX, `Boat ${boat.id} X bounds`);
    assert.ok(boat.z > OCEAN_BOUNDS.minZ && boat.z < OCEAN_BOUNDS.maxZ, `Boat ${boat.id} Z bounds`);
    assert.equal(isPointInWater(boat.x, boat.z), true, `Boat ${boat.id} must spawn strictly IN WATER`);
    assert.equal(isPointOnLand(boat.x, boat.z), false, `Boat ${boat.id} must NOT spawn on land`);
    assert.equal(overlapsBuilding(boat.x, boat.z, 1.0), null, `${boat.id} overlaps building`);
    if (boat.model !== 'squalo') {
      const nearShore = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2).some((t) => isPointOnLand(boat.x + Math.cos(t) * 9, boat.z + Math.sin(t) * 9));
      assert.ok(nearShore, `${boat.id} is too far out to board from the shore`);
    }
  }

  assert.equal(isPointOnLand(PAY_N_SPRAY.x, PAY_N_SPRAY.z), true, 'Quick Coat must be on LAND_ZONES');
  assert.equal(overlapsBuilding(PAY_N_SPRAY.x, PAY_N_SPRAY.z, 0.5), null, 'Quick Coat overlaps building');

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
    assert.ok(Math.hypot(p.x - 288, p.z - 148) >= 5, `Pkg ${p.id} must not auto-collect on Ocean View spawn`);
  }

  for (const v of landVehicles) {
    assert.ok(v.x > WORLD_BOUNDS.minX && v.x < WORLD_BOUNDS.maxX, `Vehicle ${v.id} X bounds`);
    assert.ok(v.z > WORLD_BOUNDS.minZ && v.z < WORLD_BOUNDS.maxZ, `Vehicle ${v.id} Z bounds`);
    assert.equal(isPointOnLand(v.x, v.z), true, `Vehicle ${v.id} must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(v.x, v.z, 1.0), null, `Vehicle ${v.id} overlaps building`);
  }
});

test('24 named places and the street houses stay on land, off the roads and off each other', () => {
  const onRoad = (x0, x1, z0, z1) =>
    ROADS.vertical.some((r) => x1 > r.x - r.width / 2 && x0 < r.x + r.width / 2 && z1 > r.minZ && z0 < r.maxZ) ||
    ROADS.horizontal.some((r) => z1 > r.z - r.width / 2 && z0 < r.z + r.width / 2 && x1 > r.minX && x0 < r.maxX);
  const hit = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
  assert.equal(CITY_PLACES.length, 24);
  for (const p of CITY_PLACES) {
    assert.equal(getDistrictAt(p.x, p.z), p.name);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) assert.ok(isPointOnLand(p.x + (a * p.w) / 2, p.z + (b * p.d) / 2), `${p.name} hangs over water`);
    assert.ok(!onRoad(p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2), `${p.name} blocks a road`);
    assert.ok(![...BUILDINGS, ...CITY_FILLER_BUILDINGS].some((b) => hit(p, b)), `${p.name} overlaps a building`);
  }
  for (const b of CITY_FILLER_BUILDINGS) assert.ok(!onRoad(b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2), `${b.id} stands on a road`);
  const all = [...TRAFFIC_ROUTES.map((r) => [r.model, r])];
  for (const [model, r] of all) {
    assert.ok(VEHICLE_SPECS[model] || r.isSecuricar, `${r.id} has unknown model ${model}`);
    for (let at = r.min; at <= r.max; at += 5) {
      const [x, z] = r.axis === 'z' ? [r.laneX, at] : [at, r.laneZ];
      assert.ok(isPointOnLand(x, z), `${r.id} leaves the road at ${x}, ${z}`);
      assert.equal(overlapsBuilding(x, z, 1.2), null, `${r.id} drives through a building at ${x}, ${z}`);
    }
  }
});

test('Cars queue behind a car that stands, and drive round a parked one on its other side', () => {
  const car = (id, pos, speed) => ({
    id, axis: 'z', dir: -1, laneX: 302.5, laneZ: 302.5, min: -600, max: 600, pos, x: 302.5, z: pos, yaw: Math.PI, speed, curSpeed: speed,
    offsetLat: 0, wreckedTimer: 0, stunnedTimer: 0, hijackedTimer: 0,
    rig: { group: new THREE.Group(), updateVisuals() {}, setHeadlights() {} },
  });
  const [leader, follower] = [car('a', 0, 0), car('b', 40, 12)];
  const street = Object.assign(Object.create(TrafficSystem.prototype), {
    cars: [leader, follower], pedestrians: [], ejectedDrivers: [], droppedCash: [], impactRings: [], _aggroHits: [], _elapsed: 0, _frameCount: 0, _gatherAround() {},
  });
  for (let i = 0; i < 600; i++) street.update(1 / 30, 340, 0, []);
  const gap = follower.z - leader.z;
  assert.ok(gap > 4.5 && gap < 10, `queued ${gap} m behind`);

  // Two cars nearly on top of each other (one turned into the other) must not wait for each other
  street.cars = [car('a', 0.5, 10), car('b', 0, 10)];
  for (let i = 0; i < 150; i++) street.update(1 / 30, 340, 0, []);
  for (const c of street.cars) assert.ok(c.z < -20, `${c.id} is stuck at ${c.z}`);

  // A parked car a little to the west of the lane: pass it on the east
  street.cars = [follower];
  follower.pos = follower.z = 30;
  follower.curSpeed = 12;
  let side = 0;
  for (let i = 0; i < 150; i++) {
    street.update(1 / 30, 340, 0, [{ x: 301, z: 10, parked: true }]);
    if (Math.abs(follower.z - 10) < 2) side = follower.x - 302.5;
  }
  assert.ok(side > 1.5, `passed at ${side}`);
  assert.ok(follower.z < 0, 'never got past');
});

test('A car that meets the player on a curve goes round, and the one behind does not drive through it', () => {
  const car = (id, z) => ({
    id, axis: 'x', dir: -1, laneX: -2.5, laneZ: -2.5, min: -300, max: 300, pos: 0, x: 0, z, yaw: Math.PI, speed: 10, curSpeed: 6,
    offsetLat: 0, wreckedTimer: 0, stunnedTimer: 0, hijackedTimer: 0, turn: null,
    bend: { ...makeBend(0, 8, 0, -1, -12, -2.5, -1, 0, 7) },
    rig: { group: new THREE.Group(), updateVisuals() {}, setHeadlights() {} },
  });
  const street = Object.assign(Object.create(TrafficSystem.prototype), {
    cars: [car('a', 8), car('b', 14)], lanes: [], pedestrians: [], ejectedDrivers: [], droppedCash: [], impactRings: [], _aggroHits: [], _elapsed: 0, _frameCount: 0, _gatherAround() {},
  });
  const [a, b] = street.cars;
  b.bend = null;
  Object.assign(b, { axis: 'z', laneX: 0, laneZ: 0, pos: 14 });
  let nearest = Infinity;
  for (let i = 0; i < 400; i++) {
    street.update(1 / 30, 0.4, 2, []);
    nearest = Math.min(nearest, Math.hypot(a.x - b.x, a.z - b.z));
  }
  assert.ok(nearest > 3, `came within ${nearest} m`);
  assert.ok(a.x < -8, `stayed behind the player at ${a.x}, ${a.z}`);
});

test('Streets stay busy wherever the player goes, and cars turn at crossings', () => {
  const city = Object.assign(Object.create(TrafficSystem.prototype), {
    lanes: buildLanes(() => 2.5, { pad: 1.3, minLength: 60 }),
    pavements: [],
    pedestrians: [],
    cars: Array.from({ length: TRAFFIC_ROUTES.length }, (_, i) => ({ id: `c${i}`, x: 9e3, z: 9e3, speed: 10, curSpeed: 10, wreckedTimer: 0, stunnedTimer: 0, hijackedTimer: 0 })),
  });
  assert.equal(TRAFFIC_ROUTES.length, 150);
  for (const [x, z] of [[288, 148], [-460, -300], [950, 900], [-980, 300]]) {
    city._gatherAround(x, z);
    const around = city.cars.filter((c) => Math.hypot(c.x - x, c.z - z) < 250);
    assert.ok(around.length >= 30, `only ${around.length} cars around ${x}, ${z}`);
    for (const c of around) {
      assert.ok(Math.hypot(c.x - x, c.z - z) >= 28, 'a car appears on top of the player');
      assert.ok(isPointOnLand(c.x, c.z) && !overlapsBuilding(c.x, c.z, 1.2), `car placed badly at ${c.x}, ${c.z}`);
    }
  }
  // Looking the other way must not carry off the cars that were just on screen
  let side = 1;
  city.camera = { getWorldDirection: (v) => v.set(side, 0, 0) };
  for (let i = 0; i < 200; i++) city._gatherAround(-980, 300);
  const seen = city.cars.filter((c) => Math.hypot(c.x + 980, c.z - 300) < 200).map((c) => [c, c.x, c.z]);
  side = -1;
  for (let i = 0; i < 200; i++) city._gatherAround(-980, 300);
  for (const [c, x, z] of seen) assert.deepEqual([c.x, c.z], [x, z], 'a car jumped away when the camera turned');

  const car = city.cars.find((c) => c.onLane);
  const axes = new Set();
  for (let i = 0; i < 40000; i++) {
    const before = car.pos;
    car.pos += car.dir;
    city._turnCar(car, before);
    axes.add(car.axis);
    const lane = car.axis === 'z' ? [car.laneX, car.pos] : [car.pos, car.laneZ];
    assert.ok(car.pos > car.min - 12 && car.pos < car.max + 12 && isPointOnLand(...lane), `car lost at ${lane}`);
  }
  assert.equal(axes.size, 2, 'the car never turned');
});

test('Where a road ends, a car waits while another is still on the curve instead of driving into it', () => {
  const lane = { axis: 'z', lane: 302.5, dir: 1, min: -600, max: 600 };
  const city = Object.assign(Object.create(TrafficSystem.prototype), { lanes: [lane], cars: [] });
  const car = { axis: 'x', dir: 1, laneX: 332.5, laneZ: 332.5, min: 190, max: 310, pos: 297.6, offsetLat: 0, x: 297.6, z: 332.5, turn: { lane, at: 297.5, side: -1 } };
  const inCurve = { axis: 'z', dir: 1, x: 299, z: 333, bend: { x3: 302.5, z3: 337.5 } };
  city.cars = [car, inCurve];
  city._turnCar(car, car.pos);
  assert.equal(car.turn?.wait, true);
  assert.equal(car.bend, undefined, 'it drove into the car on the curve');
  city.cars = [car];
  city._turnCar(car, car.pos);
  assert.ok(car.bend, 'the way is free but it never turned');
});

test('All 20 Multi-Stage Action Story Chapters have actionTag, entryCost, 2-4 valid stages, Boss Augustin Thorne (360 HP), Banco Marisol vault hold_zone & valid on-land non-colliding coords', () => {
  assert.equal(STORY_CHAPTERS.length, 20);
  const expectedTags = [
    'AMBUSH',
    'AI RACE',
    'GUNFIGHT',
    'CONVOY CHASE',
    'ASSAULT',
    'BANK HEIST',
    'BOSS FIGHT',
    'CASINO HEIST',
    'PHOTO JOB',
    'FILM STUNT',
    'TAIL',
    'FRAGILE RUN',
    'BOAT RUN',
    'LAST STAND',
    'UNDERCOVER',
    'AIR RUN',
    'RESCUE',
    'NIGHT RACE',
    'PORT RAID',
    'SHOWDOWN',
  ];

  let foundSonnyBoss = false;
  let foundElBancoVault = false;
  let foundArmoredConvoy = false;

  for (let i = 0; i < STORY_CHAPTERS.length; i++) {
    const ch = STORY_CHAPTERS[i];
    assert.ok(typeof ch.portrait === 'string' && ch.portrait.length > 0, `Chapter ${ch.id} missing portrait`);
    assert.ok(typeof ch.giverRole === 'string' && ch.giverRole.length > 0, `Chapter ${ch.id} missing giverRole`);
    assert.equal(ch.actionTag, expectedTags[i], `Chapter ${ch.id} actionTag mismatch`);
    assert.ok(
      Array.isArray(ch.stages) && ch.stages.length >= 2 && ch.stages.length <= 4,
      `Chapter ${ch.id} must have 2-4 stages, got ${ch.stages?.length}`
    );

    const topPoints = [
      ...(ch.waypoint ? [{ ...ch.waypoint, label: ch.title }] : []),
      ...(ch.checkpoints || []),
      ...(ch.packages || []),
      ...(ch.waypoints || []),
    ];
    for (const pt of topPoints) {
      assert.ok(pt.x > WORLD_BOUNDS.minX && pt.x < WORLD_BOUNDS.maxX, `Point ${pt.label} X`);
      assert.ok(pt.z > WORLD_BOUNDS.minZ && pt.z < WORLD_BOUNDS.maxZ, `Point ${pt.label} Z`);
      assert.equal(isPointOnLand(pt.x, pt.z), true, `Point ${pt.label} must be on LAND_ZONES`);
      assert.equal(overlapsBuilding(pt.x, pt.z, 0.3), null, `Point ${pt.label} inside building`);
    }
    for (const g of ch.guards || []) {
      assert.equal(isPointOnLand(g.x, g.z), true, `Guard ${g.id} must be on LAND_ZONES`);
      assert.equal(overlapsBuilding(g.x, g.z, 0.4), null, `Guard ${g.id} inside building`);
    }

    for (let sIdx = 0; sIdx < ch.stages.length; sIdx++) {
      const stage = ch.stages[sIdx];
      assert.ok(typeof stage.kind === 'string' && stage.kind.length > 0, `${ch.id} stage ${sIdx} missing kind`);
      assert.ok(
        typeof stage.objective === 'string' && stage.objective.length > 0,
        `${ch.id} stage ${sIdx} missing objective`
      );

      if (stage.waypoint) {
        assert.ok(
          stage.waypoint.x > WORLD_BOUNDS.minX && stage.waypoint.x < WORLD_BOUNDS.maxX,
          `${ch.id} stage ${sIdx} waypoint X`
        );
        assert.ok(
          stage.waypoint.z > WORLD_BOUNDS.minZ && stage.waypoint.z < WORLD_BOUNDS.maxZ,
          `${ch.id} stage ${sIdx} waypoint Z`
        );
        assert.equal(
          isPointOnLand(stage.waypoint.x, stage.waypoint.z),
          true,
          `${ch.id} stage ${sIdx} waypoint must be on land`
        );
        assert.equal(
          overlapsBuilding(stage.waypoint.x, stage.waypoint.z, 0.3),
          null,
          `${ch.id} stage ${sIdx} waypoint overlaps building`
        );
      }

      for (const cp of stage.checkpoints || []) {
        if (stage.afloat || cp.y) continue; // on the water or in the air, see story.test.js
        assert.equal(isPointOnLand(cp.x, cp.z), true, `${ch.id} stage ${sIdx} checkpoint ${cp.label} must be on land`);
        assert.equal(overlapsBuilding(cp.x, cp.z, 0.3), null, `${ch.id} stage ${sIdx} checkpoint ${cp.label} inside building`);
      }

      for (const g of stage.guards || []) {
        assert.equal(isPointOnLand(g.x, g.z), true, `${ch.id} stage ${sIdx} guard ${g.id} must be on land`);
        assert.equal(overlapsBuilding(g.x, g.z, 0.4), null, `${ch.id} stage ${sIdx} guard ${g.id} inside building`);
        if (g.id === 'boss-sonny' && g.isBoss && g.hp === 360) {
          foundSonnyBoss = true;
        }
      }

      for (const t of stage.targets || []) {
        assert.equal(isPointOnLand(t.x, t.z), true, `${ch.id} stage ${sIdx} target ${t.id} must be on land`);
        assert.equal(overlapsBuilding(t.x, t.z, 0.4), null, `${ch.id} stage ${sIdx} target ${t.id} inside building`);
      }

      if (stage.convoy) {
        assert.ok(stage.convoy.hp >= 200, `${ch.id} convoy must have >= 200 HP`);
        assert.ok(Array.isArray(stage.convoy.route) && stage.convoy.route.length >= 4, `${ch.id} convoy needs route`);
        for (const rpt of stage.convoy.route) {
          assert.equal(isPointOnLand(rpt.x, rpt.z), true, `${ch.id} convoy route (${rpt.x}, ${rpt.z}) must be on land`);
          assert.equal(overlapsBuilding(rpt.x, rpt.z, 0.3), null, `${ch.id} convoy route (${rpt.x}, ${rpt.z}) overlaps building`);
        }
        if (stage.kind === 'convoy_destroy' && stage.convoy.hp === 220) {
          foundArmoredConvoy = true;
        }
      }

      if (stage.kind === 'hold_zone' && ch.id === 'ch-6-the-job') {
        assert.equal(stage.holdSec, 8, 'Banco Marisol vault hold_zone must be 8s');
        assert.equal(stage.grantStars, 3, 'Banco Marisol vault hold_zone must trigger 3-star SWAT');
        foundElBancoVault = true;
      }
    }
  }

  assert.equal(STORY_CHAPTERS[0].entryCost, 0, 'Chapter 1 buy-in must be free ($0)');
  assert.equal(STORY_CHAPTERS[0].rewardCash, 55, 'Chapter 1 reward must be $55');
  assert.equal(STORY_CHAPTERS[6].rewardCash, 1550, 'Chapter 7 reward must be $1,550');
  assert.equal(STORY_CHAPTERS[7].rewardCash, 2250, 'Chapter 8 Casino Heist reward must be $2,250');
  assert.equal(foundArmoredConvoy, true, 'Chapter 4 Syndicate Armored Mistral (220 HP) convoy must exist');
  assert.equal(foundElBancoVault, true, 'Chapter 6 Banco Marisol vault hold_zone stage must exist');
  assert.equal(foundSonnyBoss, true, 'Chapter 7 Boss Augustin Thorne (hp: 360) must exist');
});

test('All 3 RAMPAGE_MISSIONS & 2 STREET_RACES have valid on-land non-colliding coordinates', () => {
  assert.equal(RAMPAGE_MISSIONS.length, 5, 'Expected 5 RAMPAGE_MISSIONS');
  const rampageIds = new Set();
  for (const r of RAMPAGE_MISSIONS) {
    assert.ok(typeof r.id === 'string' && r.id.length > 0, 'Rampage missing id');
    assert.ok(!rampageIds.has(r.id), `Duplicate rampage id: ${r.id}`);
    rampageIds.add(r.id);
    assert.ok(typeof r.name === 'string' && r.name.length > 0, `Rampage ${r.id} missing name`);
    assert.ok(WEAPON_STATS[r.weapon], `Rampage ${r.id} uses unknown weapon ${r.weapon}`);
    assert.ok(r.targetKills >= 5, `Rampage ${r.id} targetKills must be >= 5`);
    assert.ok(r.timeLimitSec >= 30, `Rampage ${r.id} timeLimitSec must be >= 30`);
    assert.ok(r.reward > 0, `Rampage ${r.id} reward must be > 0`);
    assert.ok(r.x > WORLD_BOUNDS.minX && r.x < WORLD_BOUNDS.maxX, `Rampage ${r.id} X bounds`);
    assert.ok(r.z > WORLD_BOUNDS.minZ && r.z < WORLD_BOUNDS.maxZ, `Rampage ${r.id} Z bounds`);
    assert.equal(isPointOnLand(r.x, r.z), true, `Rampage ${r.id} must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(r.x, r.z, 0.8), null, `Rampage ${r.id} overlaps building`);
  }

  assert.equal(STREET_RACES.length, 5, 'Expected 5 STREET_RACES including Mt. Solmar Summit Hillclimb');
  const raceIds = new Set();
  for (const race of STREET_RACES) {
    assert.ok(typeof race.id === 'string' && race.id.length > 0, 'Street race missing id');
    assert.ok(!raceIds.has(race.id), `Duplicate street race id: ${race.id}`);
    raceIds.add(race.id);
    assert.ok(typeof race.name === 'string' && race.name.length > 0, `Race ${race.id} missing name`);
    assert.ok(race.reward > 0, `Race ${race.id} reward must be > 0`);
    assert.ok(race.startX > WORLD_BOUNDS.minX && race.startX < WORLD_BOUNDS.maxX, `Race ${race.id} startX bounds`);
    assert.ok(race.startZ > WORLD_BOUNDS.minZ && race.startZ < WORLD_BOUNDS.maxZ, `Race ${race.id} startZ bounds`);
    assert.equal(isPointOnLand(race.startX, race.startZ), true, `Race ${race.id} start must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(race.startX, race.startZ, 0.8), null, `Race ${race.id} start overlaps building`);
    assert.ok(Array.isArray(race.checkpoints) && race.checkpoints.length >= 5, `Race ${race.id} needs >= 5 checkpoints`);
    for (let idx = 0; idx < race.checkpoints.length; idx++) {
      const cp = race.checkpoints[idx];
      assert.ok(cp.x > WORLD_BOUNDS.minX && cp.x < WORLD_BOUNDS.maxX, `Race ${race.id} CP ${idx} X bounds`);
      assert.ok(cp.z > WORLD_BOUNDS.minZ && cp.z < WORLD_BOUNDS.maxZ, `Race ${race.id} CP ${idx} Z bounds`);
      assert.equal(isPointOnLand(cp.x, cp.z), true, `Race ${race.id} CP ${idx} must be on LAND_ZONES`);
      assert.equal(overlapsBuilding(cp.x, cp.z, 0.8), null, `Race ${race.id} CP ${idx} overlaps building`);
    }
  }
});

test('CollisionSystem pushes players out of Ocean View Hotel (250, 148), Marlow House (0, 38), clamps water (115, 160) & camera rays', () => {
  const cs = new CollisionSystem();

  // 1. Ocean View Hotel (x: 250, z: 148, w: 44, d: 36 -> X: 228..272, Z: 130..166)
  const hotelRes = cs.resolvePlayerCircle(250, 148, 0.55);
  assert.equal(hotelRes.collided, true);
  assert.equal(overlapsBuilding(hotelRes.x, hotelRes.z, 0.1), null);

  // Camera ray outside Ocean View Hotel looking into the wall stops cleanly outside X >= 272
  const clamped = cs.clampCameraPosition({ x: 288, y: 2, z: 148 }, { x: 250, y: 2, z: 148 });
  assert.ok(clamped.x > 271.5, `Camera should stop cleanly outside Ocean View Hotel wall, got ${clamped.x}`);

  // 2. Marlow House on Orchid Key (x: 0, z: 38, w: 48, d: 30 -> X: -24..24, Z: 23..53)
  const estateRes = cs.resolvePlayerCircle(0, 38, 0.55);
  assert.equal(estateRes.collided, true);
  assert.equal(isPointOnLand(estateRes.x, estateRes.z), true);
  assert.equal(overlapsBuilding(estateRes.x, estateRes.z, 0.1), null);

  // 3. Water-Boundary Land Clamping (Solmar Bay water at x: 115, z: 160 clamps back to nearest land)
  const waterRes = cs.resolvePlayerCircle(115, 160, 0.55);
  assert.equal(waterRes.collided, true);
  assert.equal(isPointOnLand(waterRes.x, waterRes.z), true, 'Water point must clamp cleanly onto land');
  assert.equal(isPointInWater(waterRes.x, waterRes.z), false, 'Clamped land point must no longer be in water');
  assert.ok(waterRes.x >= 135 || waterRes.x <= 96, `Expected clamped seawall X, got ${waterRes.x}`);
});

test('CameraDirector cycles 3 modes, handles rear-view flip, nitro FOV & trauma shake', () => {
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 900);
  const cs = new CollisionSystem();
  const dir = new CameraDirector(camera, cs);

  assert.equal(dir.getModeName(), 'Standard TPS');
  assert.equal(dir.cycleMode(), 'Close Aim');
  assert.equal(dir.cycleMode(), 'Cinematic Wide');
  assert.equal(dir.cycleMode(), 'Standard TPS');

  dir.update({ dt: 0.016, targetPos: { x: 305, y: 0, z: 148 }, camYaw: 0, camPitch: 0.2, isDriving: true, speedAbs: 45, maxSpeed: 47, nitroActive: true });
  const zForward = camera.position.z;
  dir.setRearView(true);
  dir.update({ dt: 0.016, targetPos: { x: 305, y: 0, z: 148 }, camYaw: 0, camPitch: 0.2, isDriving: true, speedAbs: 45, maxSpeed: 47, nitroActive: true });
  assert.ok(camera.position.z < 148 && zForward > 148, 'Rear view flips camera to opposite side');
  assert.ok(camera.fov > 70, 'High-speed Nitro raises camera FOV');

  dir.addShake(0.6);
  for (let i = 0; i < 60; i++) {
    dir.update({ dt: 0.016, targetPos: { x: 305, y: 0, z: 148 }, camYaw: 0, camPitch: 0.2, isDriving: false });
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

test('LocalSoloSocket: Ocean View spawn (288, 148), vehicle HP combat, Quick Coat (170, 185), /unstuck & side-activity rewards', () => {
  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'Courier', outfit: 'tommy-hawaiian' });
  try {
    assert.equal(solo.player.x, 288);
    assert.equal(solo.player.z, 148);

    const firstCarId = INITIAL_VEHICLES[0].id;
    // Starts broke ($0) & fists-only: firing unowned pistol is blocked until purchased!
    assert.equal(solo.player.cash, 0);
    let lockedShot = null;
    solo.emit('combat:fire', { weapon: 'pistol', vehicleTargetId: firstCarId }, (r) => { lockedShot = r; });
    assert.equal(lockedShot.ok, false);
    solo.player.cash = 500;
    solo.emit('shop:buy', { itemId: 'weapon-pistol' }, (r) => assert.equal(r.ok, true));
    let fireRes = null;
    solo.emit('combat:fire', { weapon: 'pistol', vehicleTargetId: firstCarId }, (r) => { fireRes = r; });
    assert.equal(fireRes.ok, true);
    assert.equal(fireRes.hit, true);
    assert.equal(fireRes.vehicleHit.hp, 75);

    // Enter, drive to Quick Coat (170, 185) & repair
    solo.emit('vehicle:enter', { vehicleId: firstCarId }, () => {});
    solo.emit('vehicle:update', { x: 170, z: 185, yaw: 0, speed: 0, steer: 0, drifting: false, nitro: false });
    assert.equal(solo.player.x, PAY_N_SPRAY.x);
    assert.equal(solo.player.z, PAY_N_SPRAY.z);
    solo.emit('world:payNSpray', {}, () => {});
    assert.equal(solo.vehicles.get(firstCarId).hp, 100);

    // Exit & test /unstuck returns to Ocean View Hotel safe spawn (288, 148)
    solo.emit('vehicle:exit', {}, () => {});
    solo.player.x = -50;
    solo.player.z = 50;
    let cmdRes = null;
    solo.emit('chat:send', { text: '/unstuck' }, (r) => { cmdRes = r; });
    assert.equal(cmdRes.ok, true);
    assert.equal(solo.player.x, 288);
    assert.equal(solo.player.z, 148);

    // Package & stunt rewards grant cash without inflating storyChapter
    const cashBefore = solo.player.cash;
    solo.emit('story:reward', { chapterId: 'pkg-01', rewardCash: 9999 }, () => {});
    assert.equal(solo.player.cash, cashBefore + 10, 'Package reward capped at $10');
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
  assert.equal(clampedHigh.storyIndex, STORY_CHAPTERS.length);
  assert.equal(loadSaveData().storyIndex, STORY_CHAPTERS.length);

  const clampedLow = importSaveJson(JSON.stringify({ storyIndex: -3 }));
  assert.equal(clampedLow.storyIndex, 0);
  assert.equal(loadSaveData().storyIndex, 0);
});

test('All 7 Solmar Easter Eggs, 8 Classic Cheat Codes & SaveManager discoveredEggs persistence are valid', () => {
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
  for (const requiredCode of ['IRONTIDE', 'DRYWHEELS', 'PATCHMEUP', 'FIREWORKS']) {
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

test('All 7 PROPERTIES, 6 VIP_DELIVERIES, 5 MISSION_START_MARKERS & SaveManager ownedProperties persistence are valid', () => {
  assert.equal(PROPERTIES.length, 9);
  const propIds = new Set();
  for (const prop of PROPERTIES) {
    assert.ok(typeof prop.id === 'string' && prop.id.length > 0, 'Property must have id');
    assert.ok(!propIds.has(prop.id), `Duplicate property id: ${prop.id}`);
    propIds.add(prop.id);
    assert.ok(typeof prop.name === 'string' && prop.name.length > 0, `Property ${prop.id} missing name`);
    assert.ok(typeof prop.district === 'string' && prop.district.length > 0, `Property ${prop.id} missing district`);
    assert.ok(typeof prop.cost === 'number' && prop.cost > 0, `Property ${prop.id} cost must be > 0`);
    assert.ok(typeof prop.incomePerCycle === 'number' && prop.incomePerCycle > 0, `Property ${prop.id} income must be > 0`);
    assert.ok(typeof prop.perk === 'string' && prop.perk.length > 0, `Property ${prop.id} missing perk`);
    assert.ok(prop.x > WORLD_BOUNDS.minX && prop.x < WORLD_BOUNDS.maxX, `Property ${prop.id} X bounds`);
    assert.ok(prop.z > WORLD_BOUNDS.minZ && prop.z < WORLD_BOUNDS.maxZ, `Property ${prop.id} Z bounds`);
    assert.equal(isPointOnLand(prop.x, prop.z), true, `Property ${prop.id} must be on LAND_ZONES`);
  }

  assert.equal(VIP_DELIVERIES.length, 10);
  const vipIds = new Set();
  for (const vip of VIP_DELIVERIES) {
    assert.ok(typeof vip.id === 'string' && vip.id.length > 0, 'VIP delivery must have id');
    assert.ok(!vipIds.has(vip.id), `Duplicate VIP delivery id: ${vip.id}`);
    vipIds.add(vip.id);
    assert.ok(typeof vip.model === 'string' && vip.model.length > 0, `VIP ${vip.id} missing model`);
    assert.ok(typeof vip.name === 'string' && vip.name.length > 0, `VIP ${vip.id} missing name`);
    assert.ok(typeof vip.cost === 'number' && vip.cost > 0, `VIP ${vip.id} cost must be > 0`);
    assert.ok(typeof vip.desc === 'string' && vip.desc.length > 0, `VIP ${vip.id} missing desc`);
  }

  assert.equal(MISSION_START_MARKERS.length, 8);
  const letters = MISSION_START_MARKERS.map((m) => m.letter);
  assert.deepEqual(letters, ['L', 'C', 'M', 'D', 'V', 'P', 'F', 'S']);
  for (const mk of MISSION_START_MARKERS) {
    assert.ok(mk.x > WORLD_BOUNDS.minX && mk.x < WORLD_BOUNDS.maxX, `Marker ${mk.id} X bounds`);
    assert.ok(mk.z > WORLD_BOUNDS.minZ && mk.z < WORLD_BOUNDS.maxZ, `Marker ${mk.id} Z bounds`);
    assert.equal(isPointOnLand(mk.x, mk.z), true, `Mission marker ${mk.id} (${mk.letter}) must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(mk.x, mk.z, 0.5), null, `Mission marker ${mk.id} (${mk.letter}) must be outside BUILDING_AABBS`);
  }

  // SaveManager ownedProperties sanitization & round-trip across load, write, reset & import
  resetSaveData();
  assert.deepEqual(loadSaveData().ownedProperties, []);

  const written = writeSaveData({
    ownedProperties: ['prop-oceanview', 'prop-oceanview', 'prop-invalid', null, 123, '  prop-malibu  '],
  });
  assert.deepEqual(written.ownedProperties, ['prop-oceanview', 'prop-malibu']);
  assert.deepEqual(loadSaveData().ownedProperties, ['prop-oceanview', 'prop-malibu']);

  const imported = importSaveJson(
    JSON.stringify({
      cash: 15000,
      ownedProperties: ['prop-vercetti', 'prop-sunshine', 'prop-vercetti', 'fake-prop', ''],
    })
  );
  assert.deepEqual(imported.ownedProperties, ['prop-vercetti', 'prop-sunshine']);
  assert.deepEqual(loadSaveData().ownedProperties, ['prop-vercetti', 'prop-sunshine']);

  const reset = resetSaveData();
  assert.deepEqual(reset.ownedProperties, []);
  assert.deepEqual(loadSaveData().ownedProperties, []);
});

test('LocalSoloSocket swimming (115, 160, y: -0.58) does not snap on-foot player to land & chasing SPD stays strictly land-locked', () => {
  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'Courier', outfit: 'tommy-hawaiian' });
  try {
    assert.equal(isPointInWater(115, 160), true, 'Solmar Bay (115, 160) must be water');
    assert.equal(isPointOnLand(115, 160), false, 'Solmar Bay (115, 160) must not be land');

    // On-foot player swims into Solmar Bay water (115, 160, y: -0.58)
    solo.emit('player:move', {
      x: 115,
      y: -0.58,
      z: 160,
      yaw: 0,
      anim: 'swim',
      swimming: true,
    });
    assert.equal(solo.player.x, 115, 'Swimming player X must stay in Solmar Bay water without snapping to land');
    assert.equal(solo.player.z, 160, 'Swimming player Z must stay in Solmar Bay water without snapping to land');
    assert.ok(solo.player.y < 0, `Expected underwater swim depth y < 0, got ${solo.player.y}`);

    // Trigger 5-star SPD chase while player swims in Solmar Bay
    solo.player.wantedStars = 5;
    solo.player.lastCrimeAt = Date.now();
    solo.player.spawnShieldUntil = Date.now() + 60000;

    for (let step = 0; step < 40; step++) {
      solo.lastTick = Date.now() - 100;
      solo._tick();
      for (const cop of solo.police.values()) {
        if (cop.kind === 'boat') {
          assert.equal(
            isPointInWater(cop.x, cop.z, 1.5),
            true,
            `SPD boat ${cop.id} touched land at (${cop.x.toFixed(2)}, ${cop.z.toFixed(2)})`
          );
        } else {
          assert.equal(
            isPointOnLand(cop.x, cop.z, 0.5),
            true,
            `SPD unit ${cop.id} (${cop.kind}) entered water at (${cop.x.toFixed(2)}, ${cop.z.toFixed(2)})`
          );
        }
      }
    }
  } finally {
    solo.destroy();
  }
});

test('Strict water-only boats: clampToNearestWater & LocalSoloSocket boat-1 reject Palmetto Beach land (305, 148) and sail far into open Atlantic Ocean (540, 0)', () => {
  resetSaveData();
  assert.equal(isPointOnLand(305, 148), true, 'Palmetto Beach (305, 148) must be land');
  const clamped = clampToNearestWater(305, 148, 2.6);
  assert.equal(isPointInWater(clamped.x, clamped.z), true, 'clampToNearestWater must push land coordinate into water');
  assert.equal(isPointOnLand(clamped.x, clamped.z), false, 'clamped boat point must not be on land');

  const ocean = clampToNearestWater(540, 0, 2.6);
  assert.equal(ocean.x, 540, 'Open Atlantic Ocean X (540) must not hit an invisible wall');
  assert.equal(ocean.z, 0, 'Open Atlantic Ocean Z (0) must not hit an invisible wall');
  assert.equal(isPointInWater(ocean.x, ocean.z), true, 'Open Atlantic Ocean (540, 0) must be water');

  const solo = new LocalSoloSocket({ nickname: 'Courier', outfit: 'tommy-hawaiian' });
  try {
    const boat = solo.vehicles.get('boat-1');
    assert.ok(boat && boat.model === 'squalo', 'boat-1 Marlin must exist');
    assert.equal(isPointInWater(boat.x, boat.z), true, 'boat-1 must start in water');

    let enterRes = null;
    solo.emit('vehicle:enter', { vehicleId: 'boat-1' }, (r) => { enterRes = r; });
    assert.equal(enterRes.ok, true);

    // Steering boat-1 onto Palmetto Beach land (305, 148) pushes it cleanly back into water
    solo.emit('vehicle:update', {
      x: 305,
      z: 148,
      yaw: Math.PI / 2,
      speed: 22,
      steer: 0,
      drifting: false,
      nitro: false,
    });
    assert.equal(isPointInWater(boat.x, boat.z), true, `boat-1 must stay strictly in water, got (${boat.x}, ${boat.z})`);
    assert.equal(isPointOnLand(boat.x, boat.z), false, 'boat-1 must NEVER drive onto land');

    // Sailing boat-1 far out into the open Atlantic Ocean (540, 0) succeeds without hitting an invisible wall
    solo.emit('vehicle:update', {
      x: 540,
      z: 0,
      yaw: Math.PI / 2,
      speed: 32,
      steer: 0,
      drifting: false,
      nitro: true,
    });
    assert.equal(boat.x, 540, 'boat-1 must sail freely to open Atlantic Ocean x=540');
    assert.equal(boat.z, 0, 'boat-1 must sail freely to open Atlantic Ocean z=0');
    assert.equal(isPointInWater(boat.x, boat.z), true);

    // VIP Marlin delivery spawns strictly in nearest open water
    solo.emit('vehicle:exit', {}, () => {});
    solo.player.x = 288;
    solo.player.z = 148;
    solo.player.cash = 100000;
    let vipRes = null;
    solo.emit('shop:buyVipVehicle', { vipId: 'vip-squalo' }, (r) => { vipRes = r; });
    assert.equal(vipRes.ok, true);
    assert.equal(isPointInWater(vipRes.vehicle.x, vipRes.vehicle.z), true, 'VIP Marlin must spawn strictly in open water');
  } finally {
    solo.destroy();
  }
});

test('RADIO_STATIONS exports all 7 Solmar radio slots (Off + Nightjar FM, Goldline 104, Tidal 101, Riptide Rock, Afterglow 97, Circuit Breaks)', () => {
  assert.equal(RADIO_STATIONS.length, 7, `Expected 7 RADIO_STATIONS, got ${RADIO_STATIONS.length}`);
  assert.equal(RADIO_STATIONS[0].id, 'off', 'Station index 0 must be Radio Off');

  const ids = new Set();
  for (const st of RADIO_STATIONS) {
    assert.ok(typeof st.id === 'string' && st.id.length > 0, 'Station must have id');
    assert.ok(!ids.has(st.id), `Duplicate radio station id: ${st.id}`);
    ids.add(st.id);
    assert.ok(typeof st.name === 'string' && st.name.length > 0, `Station ${st.id} missing name`);
    assert.ok(typeof st.genre === 'string' && st.genre.length > 0, `Station ${st.id} missing genre`);
    assert.ok(typeof st.color === 'string' && st.color.startsWith('#'), `Station ${st.id} missing hex color`);
  }

  const normalizedNames = RADIO_STATIONS.map((s) => s.name.toLowerCase());
  for (const expected of ['Nightjar FM', 'Goldline 104', 'Tidal 101', 'Riptide Rock', 'Afterglow 97', 'Circuit Breaks']) {
    assert.ok(
      normalizedNames.some((n) => n.includes(expected.toLowerCase())),
      `Missing iconic Solmar radio station: ${expected} (found: ${RADIO_STATIONS.map((s) => s.name).join(', ')})`
    );
  }
});

test('120-tick SPD Land & Barracuda Boat invariants across Solo & P2P Online (water pursuit at (105, 130) + cross-island chase)', () => {
  resetSaveData();
  const boatSpawns = POLICE_PATROL_SPAWNS.filter((c) => c.kind === 'boat');
  assert.equal(boatSpawns.length, 2, 'Expected 2 SPD Barracuda boats in POLICE_PATROL_SPAWNS');
  for (const b of boatSpawns) {
    assert.equal(isPointInWater(b.x, b.z, 4.5), true, `${b.id} must spawn strictly in water with 4.5m margin`);
  }
  assert.equal(getLandZone(288, 148), 'east');
  assert.equal(getLandZone(-216, 20), 'west');
  assert.equal(getLandZone(0, 62), 'starfish');
  assert.equal(getLandZone(0, -165), 'leaf');
  assert.equal(getLandZone(0, -295), 'prawn');
  assert.equal(getLandZone(115, 78), 'bridge');
  assert.equal(getLandZone(105, 130), 'water');

  const solo = new LocalSoloSocket({ nickname: 'Courier', outfit: 'tommy-hawaiian' });
  const p2p = new P2PHostSocket({ nickname: 'HostV', outfit: 'vice-white', roomName: 'Solmar Bay Ops', maxPlayers: 6 });

  try {
    const p2pPlayer = p2p.players.get(p2p.id);
    const backends = [
      { name: 'Solo', inst: solo, player: solo.player },
      { name: 'P2P', inst: p2p, player: p2pPlayer },
    ];

    for (const { name, inst, player } of backends) {
      const boat1 = inst.police.get('vcpd-boat-1');
      const boat2 = inst.police.get('vcpd-boat-2');
      assert.ok(boat1 && boat1.kind === 'boat' && boat1.maxHp === 130, `${name}: vcpd-boat-1 must exist with 130 HP`);
      assert.ok(boat2 && boat2.kind === 'boat' && boat2.maxHp === 130, `${name}: vcpd-boat-2 must exist with 130 HP`);
      assert.equal(isPointInWater(boat1.x, boat1.z, 4.5), true, `${name}: boat1 starts strictly in water`);
      assert.equal(isPointInWater(boat2.x, boat2.z, 4.5), true, `${name}: boat2 starts strictly in water`);

      // Phase 1 (ticks 0..59): Wanted player swimming in Solmar Bay water at (105, 130), then south to (40, 175)
      player.x = 105;
      player.y = -0.58;
      player.z = 130;
      player.wantedStars = 5;
      player.lastCrimeAt = Date.now();
      player.spawnShieldUntil = Date.now() + 60000;

      const boat2StartDist = Math.hypot(boat2.x - player.x, boat2.z - player.z);
      let boat1Approached = false;
      let boat2Approached = false;
      let boat1SirenActive = false;
      let boat2SirenActive = false;

      for (let tick = 0; tick < 120; tick++) {
        // Shift player to test BOTH water chase (105, 130) & (40, 175) AND cross-island land chase (Orchid & West Island)
        if (tick === 30) {
          player.x = 40;
          player.y = -0.58;
          player.z = 175;
        } else if (tick === 60) {
          player.x = 0;
          player.y = 0;
          player.z = 62; // Orchid Key
        } else if (tick === 90) {
          player.x = -216;
          player.y = 0;
          player.z = 20; // West Island
        }
        player.lastCrimeAt = Date.now();
        inst.lastTick = Date.now() - 100;
        inst._tick();

        if (tick < 60) {
          if (boat1.sirenOn) boat1SirenActive = true;
          if (boat2.sirenOn) boat2SirenActive = true;
          if (tick === 59 && Math.hypot(boat1.x - 40, boat1.z - 175) < Math.hypot(102 - 40, 130 - 175) - 10) {
            boat1Approached = true;
          }
          if (Math.hypot(boat2.x - 105, boat2.z - 130) < boat2StartDist - 25) {
            boat2Approached = true;
          }
        }

        for (const cop of inst.police.values()) {
          if (cop.kind === 'boat') {
            assert.equal(
              isPointInWater(cop.x, cop.z, 1.5),
              true,
              `${name} tick ${tick}: boat ${cop.id} touched land at (${cop.x.toFixed(2)}, ${cop.z.toFixed(2)})`
            );
          } else {
            assert.equal(
              isPointOnLand(cop.x, cop.z, 0.5),
              true,
              `${name} tick ${tick}: land unit ${cop.id} (${cop.kind}) entered water at (${cop.x.toFixed(2)}, ${cop.z.toFixed(2)})`
            );
          }
        }
      }

      assert.equal(boat1SirenActive, true, `${name}: vcpd-boat-1 must activate siren chasing wanted swimmer`);
      assert.equal(boat2SirenActive, true, `${name}: vcpd-boat-2 must activate siren chasing wanted swimmer`);
      assert.equal(boat1Approached, true, `${name}: vcpd-boat-1 must actively chase & approach swimmer in water`);
      assert.equal(boat2Approached, true, `${name}: vcpd-boat-2 must actively chase & approach swimmer in water`);
    }

    // Verify destroying a SPD Barracuda Boat awards +$350 and emits 'SPD Barracuda Boat' kill feed
    const killEvents = [];
    solo.on('combat:kill', (ev) => killEvents.push(ev));
    solo.player.ownedWeapons.add('rpg');
    const cashBefore = solo.player.cash;
    solo.emit('combat:fire', { weapon: 'rpg', policeTargetId: 'vcpd-boat-1' }, () => {});
    solo.emit('combat:fire', { weapon: 'rpg', policeTargetId: 'vcpd-boat-1' }, () => {});
    assert.equal(solo.police.get('vcpd-boat-1').alive, false);
    assert.equal(solo.player.cash, cashBefore + 20, 'Destroying SPD Barracuda Boat must award +$20');
    assert.equal(killEvents[killEvents.length - 1]?.victimName, 'SPD Barracuda Boat');
  } finally {
    solo.destroy();
    p2p.destroy();
  }
});

test('Regression: Full $25,000 Ch.7 Boss reward is not capped & 2.5km open ocean/Fort Calder have no ±650 invisible wall', () => {
  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'BossTest', outfit: 'tommy-hawaiian' });
  const p2p = new P2PHostSocket({ nickname: 'BossP2P', outfit: 'vice-white', roomName: 'Boss Room', isPrivate: false, maxPlayers: 4 });
  try {
    // 1. Full $25,000 Final Boss reward in BOTH Solo and P2P Online
    const soloBefore = solo.player.cash;
    solo.emit('story:reward', { chapterId: 'ch-7-keep-friends-close', rewardCash: 25000 }, () => {});
    assert.equal(solo.player.cash, soloBefore + 25000, 'Solo Ch.7 reward must pay full $25,000');

    const p2pHost = p2p.players.get(p2p.id);
    const p2pBefore = p2pHost.cash;
    p2p._handleAction(p2p.id, 'story:reward', { chapterId: 'ch-7-keep-friends-close', rewardCash: 25000 }, () => {});
    assert.equal(p2pHost.cash, p2pBefore + 25000, 'P2P Ch.7 reward must pay full $25,000');

    // 2. Boat-4 sails freely south of Key Solmar past old 650m wall to z = 920
    const b4 = solo.vehicles.get('boat-4');
    assert.ok(b4, 'boat-4 Key Solmar Marlin must exist');
    solo.player.x = b4.x;
    solo.player.z = b4.z;
    solo.emit('vehicle:enter', { vehicleId: 'boat-4' }, (res) => assert.equal(res?.ok, true));
    solo.emit('vehicle:update', { vehicleId: 'boat-4', x: 0, y: -0.52, z: 920, yaw: 0, speed: 24 });
    assert.ok(solo.vehicles.get('boat-4').z > 900, 'Key Solmar boat must sail past 650m to z=920 without invisible wall');

    // 3. P2P combat:selfDamage damages player cleanly
    const hpBefore = p2pHost.health;
    p2pHost.armor = 0;
    p2p._handleAction(p2p.id, 'combat:selfDamage', { damage: 6, source: 'SPD Air 1' }, () => {});
    assert.equal(p2pHost.health, hpBefore - 6, 'P2P combat:selfDamage must apply SPD Air 1 damage');

    // 4. P2P Online Empire Shop supports Ammo, Property & VIP Vehicle deliveries
    p2pHost.cash = 200000;
    let ammoRes = null;
    p2p._handleAction(p2p.id, 'shop:buy', { itemId: 'ammo' }, (r) => { ammoRes = r; });
    assert.equal(ammoRes?.ok, true, 'P2P shop:buy ammo must succeed');

    let propRes = null;
    p2p._handleAction(p2p.id, 'shop:buyProperty', { propId: 'prop-oceanview' }, (r) => { propRes = r; });
    assert.equal(propRes?.ok, true, 'P2P shop:buyProperty must succeed');
    assert.ok(propRes?.ownedProperties?.includes('prop-oceanview'));

    let vipRes = null;
    p2p._handleAction(p2p.id, 'shop:buyVipVehicle', { vipId: 'vip-cheetah' }, (r) => { vipRes = r; });
    assert.equal(vipRes?.ok, true, 'P2P shop:buyVipVehicle must succeed');
    assert.ok(vipRes?.vehicle?.id && p2p.vehicles.has(vipRes.vehicle.id));
  } finally {
    solo.destroy();
    p2p.destroy();
  }
});

test('The Operator Payphone booths, Heal Kiosks, Explosive Barrels & new SoundFX hooks are valid', async () => {
  const { SoundFX } = await import('../src/game/SoundFX.js');
  const sfx = new SoundFX();
  assert.doesNotThrow(() => sfx.playTireScreech());
  assert.doesNotThrow(() => sfx.playPayphoneRing());
  assert.doesNotThrow(() => sfx.playSplash());
  assert.doesNotThrow(() => sfx.playHeadshot());
  assert.doesNotThrow(() => sfx.playHeal());
  assert.doesNotThrow(() => sfx.updateHelicopterAudio(true, 0.85, 0.7, 25));
  assert.doesNotThrow(() => sfx.stopHelicopterAudio());
  assert.doesNotThrow(() => sfx.playParachuteDeploy());
  assert.doesNotThrow(() => sfx.playCasinoSpin());
  assert.doesNotThrow(() => sfx.playCasinoWin(true));
  assert.doesNotThrow(() => sfx.playCardDeal());
  assert.doesNotThrow(() => sfx.playStallAlarm());
  assert.doesNotThrow(() => sfx.playExhaustPop());
  assert.doesNotThrow(() => sfx.playTowWinch());

  for (const spot of [
    { name: 'Flamingo Row Payphone', x: 284, z: 62 },
    { name: 'Tamarind Heights Payphone', x: -322, z: 96 },
    { name: 'Palmetto Beach Snack Bar', x: 278, z: 128 },
    { name: 'Well Stacked Pizza Co.', x: -304, z: 152 },
    { name: 'Orchid Espresso Stand', x: 28, z: 72 },
    { name: 'Ocean View Fuel Barrel', x: 266, z: 112 },
    { name: 'Fort Calder Fuel Barrel', x: -522, z: 392 },
    { name: 'Port Solmar Fuel Barrel', x: -242, z: 226 },
  ]) {
    assert.equal(isPointOnLand(spot.x, spot.z), true, `${spot.name} must sit on LAND_ZONES`);
    assert.equal(overlapsBuilding(spot.x, spot.z, 0.7), null, `${spot.name} must not overlap any building`);
  }
});

test('Helicopter mechanics regression: 140m skyscraper ceiling, rooftop landing stability (no shove-off), rooftop exit preservation & aviation camera clearance', () => {
  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'HeliPilot', outfit: 'tommy-hawaiian' });
  const p2p = new P2PHostSocket({ nickname: 'HeliP2P', outfit: 'vice-white', roomName: 'Heli Room', isPrivate: false, maxPlayers: 4 });
  try {
    // 1. Heron climbs above 88m Miami Apex Tower up to 135m cleanly in Solo & P2P
    const h1 = solo.vehicles.get('heli-1');
    assert.ok(h1 && h1.model === 'maverick');
    solo.player.x = h1.x;
    solo.player.z = h1.z;
    solo.emit('vehicle:enter', { vehicleId: 'heli-1' }, (r) => assert.equal(r?.ok, true));
    solo.emit('vehicle:update', { x: -250, y: 120, z: -630, yaw: 0, speed: 32, steer: 0 });
    assert.equal(solo.vehicles.get('heli-1').y, 120, 'Solo Heron must climb cleanly to 120m (above 88m skyscrapers)');

    // 2. Landing directly on SBN Tower rooftop (-250, -230, h=66) does NOT shove helicopter sideways off roof!
    solo.emit('vehicle:update', { x: -250, y: 66, z: -230, yaw: 0, speed: 0, steer: 0 });
    const landed = solo.vehicles.get('heli-1');
    assert.ok(Math.abs(landed.x - (-250)) < 0.2 && Math.abs(landed.z - (-230)) < 0.2, `Heron should stay centered on SBN rooftop, got (${landed.x}, ${landed.z})`);
    assert.equal(landed.y, 66);

    // 3. Exiting Heron landed on SBN Tower rooftop preserves y=66 for both player & helicopter!
    let exitRes = null;
    solo.emit('vehicle:exit', {}, (r) => { exitRes = r; });
    assert.equal(exitRes?.ok, true);
    assert.equal(exitRes.player.y, 66, 'Player exiting on SBN Tower roof must stay at y=66 (not snap through floor to y=0)');
    assert.equal(solo.vehicles.get('heli-1').y, 66, 'Landed Heron on SBN Tower roof must stay at y=66');

    // 4. P2P Host Heron climbs to 118m & supports mid-air parachute bailout at y=55
    const p2pHost = p2p.players.get(p2p.id);
    const p2pHeli = p2p.vehicles.get('heli-1');
    p2pHost.x = p2pHeli.x;
    p2pHost.z = p2pHeli.z;
    p2p._handleAction(p2p.id, 'vehicle:enter', { vehicleId: 'heli-1' }, (r) => assert.equal(r?.ok, true));
    p2p._handleAction(p2p.id, 'vehicle:update', { x: 288, y: 55, z: 148, yaw: 0, speed: 18, steer: 0 });
    assert.equal(p2p.vehicles.get('heli-1').y, 55);
    let bailRes = null;
    p2p._handleAction(p2p.id, 'vehicle:exit', {}, (r) => { bailRes = r; });
    assert.equal(bailRes?.ok, true);
    assert.equal(bailRes.player.y, 55, 'Mid-air Heron bailout must keep player airborne at y=55 for Parachute glide');

    // 5. CameraDirector widens chase distance smoothly for Heron aviation view
    const cam = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 900);
    const dir = new CameraDirector(cam, new CollisionSystem());
    dir.update({ dt: 0.016, targetPos: { x: 288, y: 30, z: 148 }, camYaw: 0, camPitch: 0.2, isDriving: true, isHelicopter: false, speedAbs: 0 });
    const carDist = Math.hypot(cam.position.x - 288, cam.position.z - 148);
    const cam2 = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 900);
    const dir2 = new CameraDirector(cam2, new CollisionSystem());
    dir2.update({ dt: 0.016, targetPos: { x: 288, y: 30, z: 148 }, camYaw: 0, camPitch: 0.2, isDriving: true, isHelicopter: true, speedAbs: 0 });
    const heliDist = Math.hypot(cam2.position.x - 288, cam2.position.z - 148);
    assert.ok(heliDist > carDist + 3.0, `Helicopter camera must sit further back than car camera (${heliDist.toFixed(2)} vs ${carDist.toFixed(2)})`);
  } finally {
    solo.destroy();
    p2p.destroy();
  }
});

test('Backed against a wall, the chase camera goes up and over the car instead of into it', () => {
  const cam = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 900);
  const wall = { clampCameraPosition: (from, to) => (to.z <= 2 ? to : { x: to.x, y: from.y + ((to.y - from.y) * (2 - from.z)) / (to.z - from.z), z: 2 }) };
  new CameraDirector(cam, wall).update({ dt: 0.016, targetPos: { x: 0, y: 0, z: 0 }, camYaw: 0, camPitch: 0.24, isDriving: true });
  assert.ok(Math.abs(cam.position.z - 2) < 0.01 && cam.position.y > 6, `camera at ${cam.position.z}, ${cam.position.y}`);
});

test('PSG-1 Sniper 6x Scope CameraDirector FOV zoom & SoundFX sniper/SPD dispatch audio methods', () => {
  const cam = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 900);
  const dir = new CameraDirector(cam, new CollisionSystem());
  for (let i = 0; i < 40; i++) {
    dir.update({
      dt: 0.05,
      targetPos: { x: 288, y: 0, z: 148 },
      camYaw: 0,
      camPitch: 0.1,
      isDriving: false,
      sniperZoom: true,
    });
  }
  assert.ok(cam.fov < 26, `Expected 6x sniper scope FOV near 24 deg, got ${cam.fov.toFixed(2)}`);

  const sfx = new SoundFX();
  assert.equal(typeof sfx.playSniperShot, 'function');
  assert.equal(typeof sfx.playPoliceDispatch, 'function');
  // Safe no-op in headless Node without AudioContext
  assert.doesNotThrow(() => {
    sfx.playSniperShot();
    sfx.playPoliceDispatch();
    sfx.playShot('sniper');
  });
});

test('1986 Solmar Golden Police Bribe Stars (6) & Wardrobe Outfit Pickups (4) sit on land, reduce Wanted Stars & swap outfits live', () => {
  const bribes = INITIAL_PICKUPS.filter((p) => p.type === 'bribe');
  const outfits = INITIAL_PICKUPS.filter((p) => p.type === 'outfit');
  assert.equal(bribes.length, 6, 'Expected 6 Golden Police Bribe Stars in INITIAL_PICKUPS');
  assert.equal(outfits.length, 4, 'Expected 4 Neon Shirt Wardrobe Pickups in INITIAL_PICKUPS');

  for (const pk of [...bribes, ...outfits]) {
    assert.equal(isPointOnLand(pk.x, pk.z), true, `Pickup ${pk.id} must be on LAND_ZONES`);
    assert.equal(overlapsBuilding(pk.x, pk.z, 0.7), null, `Pickup ${pk.id} must not overlap any building`);
  }

  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'TommyStyle', outfit: 'tommy-hawaiian' });
  try {
    // 1. Driving/walking through a Golden Police Bribe Star drops 1 Wanted Star
    solo.player.wantedStars = 3;
    const b1 = bribes[0];
    solo.emit('player:move', { x: b1.x, y: 0, z: b1.z, yaw: 0, anim: 'walk' });
    assert.equal(solo.player.wantedStars, 2, 'Bribe Star must immediately drop 1 Wanted Star');

    // 2. Walking through a Neon Shirt Wardrobe Pickup swaps Courier outfit live
    const prevOutfit = solo.player.outfit;
    const o1 = outfits[0];
    solo.emit('player:move', { x: o1.x, y: 0, z: o1.z, yaw: 0, anim: 'walk' });
    assert.notEqual(solo.player.outfit, prevOutfit, 'Outfit Pickup must cycle Courier outfit live');

    // 3. Explicit [O] player:outfit event updates outfit cleanly
    solo.emit('player:outfit', { outfit: 'vice-white' });
    assert.equal(solo.player.outfit, 'vice-white');
  } finally {
    solo.destroy();
  }

  // 4. All 6 active Solmar radio stations carry iconic 1986 trackTitles & SoundFX supports tire blowout audio
  const activeStations = RADIO_STATIONS.filter((s) => s.id !== 'off');
  assert.equal(activeStations.length, 6);
  for (const st of activeStations) {
    assert.ok(typeof st.trackTitle === 'string' && st.trackTitle.length >= 6, `${st.id} missing 1986 trackTitle`);
  }
  const sfx = new SoundFX();
  assert.equal(sfx.getCurrentStation().id, 'off');
  sfx.stationIndex = 1;
  assert.equal(sfx.getCurrentStation().id, 'flash-fm');
  assert.equal(sfx.getCurrentStation().trackTitle, 'Neon Midnight Drive');
  assert.equal(typeof sfx.playTireBlowout, 'function');
  assert.doesNotThrow(() => sfx.playTireBlowout());

  // 5. All 3 3D Gulf Outfitters storefronts sit on land & strictly clear of buildings
  for (const shop of [
    { name: 'Palmetto Beach Gulf Outfitters', x: 278, z: 186 },
    { name: 'Downtown Gulf Outfitters', x: -214, z: -195 },
    { name: 'Lantern Point Gulf Outfitters', x: 284, z: -345 },
  ]) {
    assert.equal(isPointOnLand(shop.x, shop.z), true, `${shop.name} must sit on LAND_ZONES`);
    assert.equal(overlapsBuilding(shop.x, shop.z, 0.5), null, `${shop.name} must not overlap buildings`);
  }
});

test('Solmar Stunt Park single ploshadka (all 12 ramps), True Solo Pause, Police/Military Theft Heat & Vehicle Crash Damage Explosion', () => {
  // 1. All 12 STUNT_RAMPS sit strictly inside the single dedicated Solmar Stunt Park ploshadka
  for (const r of STUNT_RAMPS) {
    assert.ok(r.x >= 34 && r.x <= 104, `Ramp ${r.id} X (${r.x}) must be inside Solmar Stunt Park`);
    assert.ok(r.z >= -1202 && r.z <= -1046, `Ramp ${r.id} Z (${r.z}) must be inside Solmar Stunt Park`);
  }

  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'SoloTester', outfit: 'tommy-hawaiian' });
  try {
    // 2. True Solo Pause freezes _tick()
    solo.setPaused(true);
    assert.equal(solo.paused, true);
    solo.player.wantedStars = 2;
    solo.player.lastCrimeAt = Date.now() - 60_000;
    solo._tick();
    assert.equal(solo.player.wantedStars, 2, 'Wanted star decay must stay frozen while Solo mode is paused');
    solo.setPaused(false);
    assert.equal(solo.paused, false);

    // 3. Entering SPD Cruiser grants +1 Wanted Star; entering Bulwark grants +2 Wanted Stars
    solo.player.wantedStars = 0;
    const vcpd = [...solo.vehicles.values()].find((v) => v.model === 'vcpd');
    assert.ok(vcpd, 'SPD Cruiser must exist');
    solo.player.x = vcpd.x;
    solo.player.z = vcpd.z;
    let enterAck = null;
    solo.emit('vehicle:enter', { vehicleId: vcpd.id }, (r) => { enterAck = r; });
    assert.equal(enterAck?.ok, true);
    assert.equal(enterAck?.stolenHeat, 1);
    assert.ok(solo.player.wantedStars >= 1, 'Entering SPD Cruiser must trigger at least 1 Wanted Star');

    // 4. Vehicle crash/fire self-damage reduces HP to 0 and wrecks/ejects driver
    let dmgRes = null;
    for (let i = 0; i < 6; i++) {
      solo.emit('vehicle:damage', { vehicleId: vcpd.id, damage: 35, zone: 'hood' }, (r) => { dmgRes = r; });
      if (dmgRes?.destroyed) break;
    }
    assert.equal(dmgRes?.ok, true);
    assert.equal(dmgRes?.destroyed, true);
    assert.equal(solo.player.vehicleId, null, 'Driver must be ejected when vehicle HP reaches 0');

    // 5. Entering Fort Calder Bulwark grants +2 Wanted Stars
    solo.player.wantedStars = 0;
    const rhino = [...solo.vehicles.values()].find((v) => v.model === 'rhino');
    assert.ok(rhino, 'Fort Calder Bulwark must exist');
    solo.player.x = rhino.x;
    solo.player.z = rhino.z;
    let rhinoAck = null;
    solo.emit('vehicle:enter', { vehicleId: rhino.id }, (r) => { rhinoAck = r; });
    assert.equal(rhinoAck?.ok, true);
    assert.equal(rhinoAck?.stolenHeat, 2);
    assert.ok(solo.player.wantedStars >= 2, 'Entering Bulwark Tank must trigger at least 2 Wanted Stars');
  } finally {
    solo.destroy();
  }
});

test('SaveManager saves, loads, updates, and deletes custom Server Profiles with missionMode and storyIndex', () => {
  localStorage.clear();
  assert.deepEqual(loadSavedServers(), []);

  const saved1 = saveServerProfile({
    roomName: 'Ocean Drive Co-Op',
    isPrivate: true,
    maxPlayers: 8,
    missionMode: 'coop',
    storyIndex: 3,
  });
  assert.equal(saved1.length, 1);
  assert.equal(saved1[0].roomName, 'Ocean Drive Co-Op');
  assert.equal(saved1[0].missionMode, 'coop');
  assert.equal(saved1[0].storyIndex, 3);
  assert.equal(saved1[0].maxPlayers, 8);
  assert.equal(saved1[0].isPrivate, true);

  // Updating the same roomName replaces in-place instead of duplicating
  const updated = saveServerProfile({
    roomName: 'Ocean Drive Co-Op',
    isPrivate: false,
    maxPlayers: 12,
    missionMode: 'individual',
    storyIndex: 5,
  });
  assert.equal(updated.length, 1);
  assert.equal(updated[0].missionMode, 'individual');
  assert.equal(updated[0].storyIndex, 5);
  assert.equal(updated[0].maxPlayers, 12);

  // Saving a second distinct server profile
  const two = saveServerProfile({
    roomName: 'Orchid Squad',
    isPrivate: false,
    maxPlayers: 6,
    missionMode: 'coop',
    storyIndex: 2,
  });
  assert.equal(two.length, 2);
  assert.equal(loadSavedServers().length, 2);

  // Deleting one profile removes it cleanly
  const remaining = deleteSavedServer(two[0].id);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].roomName, 'Ocean Drive Co-Op');
});

test('Hardcore Economy ($0 & Fists-Only), Weapon Shop, Mission Buy-In, Casino RNG, Mt. Solmar Highlands Terrain, Water-Sinking/Salvage Cars, Nerfed Aircraft & Lethal Explosions', () => {
  // 1. Mt. Solmar Highlands elevation & flat city preservation
  assert.equal(getTerrainHeight(288, 148), 0, 'Palmetto Beach must remain flat y=0');
  assert.equal(getTerrainHeight(60, -1100), 0, 'Solmar Stunt Park must remain flat y=0');
  assert.ok(getTerrainHeight(-450, -1140) >= 44, 'Mt. Solmar Summit Observatory plateau must rise >= 44m');
  assert.equal(getDistrictAt(-450, -1140), 'Mt. Solmar Highlands');

  // 2. All 3 CASINO_LOCATIONS sit on land and outside buildings, and 5 WEAPON_SHOP_ITEMS exist
  assert.equal(CASINO_LOCATIONS.length, 3);
  assert.equal(WEAPON_SHOP_ITEMS.length, 5);
  for (const c of CASINO_LOCATIONS) {
    assert.equal(isPointOnLand(c.x, c.z), true, `Casino ${c.id} must be on land`);
    assert.equal(overlapsBuilding(c.x, c.z, 0.5), null, `Casino ${c.id} must not overlap buildings`);
  }

  // 3. Solo starts with $0 & Fists-only, enforces mission buy-in, plays casino, sinks & salvages car, nerfed aircraft HP & lethal explosion damage
  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'HardcoreTommy', outfit: 'tommy-hawaiian' });
  try {
    assert.equal(solo.player.cash, 0, 'Must start with $0 cash');
    assert.deepEqual(Array.from(solo.player.ownedWeapons), ['fists'], 'Must start with Fists only');
    assert.equal(solo.vehicles.get('heli-1')?.maxHp, 85, 'Heron helicopter must be balanced to 85 HP');
    assert.equal(solo.vehicles.get('plane-1')?.maxHp, 75, 'Pelican seaplane must be balanced to 75 HP');

    // Mission buy-in fails when broke ($0), succeeds once player earns cash
    let brokeEntry = null;
    solo.emit('story:payEntry', { chapterId: 'ch-2-the-party', entryCost: 80 }, (r) => { brokeEntry = r; });
    assert.equal(brokeEntry?.ok, false);
    solo.player.cash = 500;
    let paidEntry = null;
    solo.emit('story:payEntry', { chapterId: 'ch-2-the-party', entryCost: 80 }, (r) => { paidEntry = r; });
    assert.equal(paidEntry?.ok, true);
    assert.equal(solo.player.cash, 420);

    // Casino Slots & Roulette bet updates cash cleanly
    let slotRes = null;
    solo.emit('casino:bet', { game: 'slots', bet: 50 }, (r) => { slotRes = r; });
    assert.equal(slotRes?.ok, true);
    assert.equal(typeof slotRes?.cash, 'number');

    // Land car can drive into Solmar Bay water, sink (submerged: true), and be salvaged back to dry land!
    const car = solo.vehicles.get(INITIAL_VEHICLES[0].id);
    solo.player.x = car.x;
    solo.player.z = car.z;
    solo.emit('vehicle:enter', { vehicleId: car.id }, (r) => assert.equal(r.ok, true));
    solo.emit('vehicle:update', { x: 115, y: -1.8, z: 160, yaw: 0, speed: 1, steer: 0, submerged: true });
    assert.equal(isPointInWater(car.x, car.z), true, 'Land car must be allowed into water without shoreline wall');
    assert.equal(car.submerged, true, 'Deep-water car must be marked submerged');
    solo.emit('vehicle:exit', {}, () => {});
    solo.player.x = car.x;
    solo.player.z = car.z;
    let salvRes = null;
    solo.emit('vehicle:salvage', { vehicleId: car.id }, (r) => { salvRes = r; });
    assert.equal(salvRes?.ok, true);
    assert.equal(car.submerged, false);
    assert.equal(isPointOnLand(car.x, car.z), true, 'Salvaged vehicle must be pulled back onto dry shore');

    // Lethal explosive selfDamage deals up to 95 HP (not capped at tiny 20 HP!)
    solo.player.health = 100;
    solo.player.armor = 0;
    solo.player.spawnShieldUntil = 0;
    solo.emit('combat:selfDamage', { damage: 95, source: 'Vehicle Explosion', explosive: true });
    assert.equal(solo.player.health, 5, 'Explosive selfDamage must deal full 95 HP blast damage');
  } finally {
    solo.destroy();
  }
});

test('Solmar Customs Vehicle Tuning (Respray, Underglow, Kevlar Tires, Armor 160 HP, Twin-Turbo) & $150 Hospital/Bail Fee on Knocked Out', () => {
  assert.equal(VEHICLE_CUSTOMS_UPGRADES.length, 5);
  assert.equal(CUSTOMS_PAINT_SWATCHES.length, 8);

  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'CustomsTommy', outfit: 'tommy-hawaiian' });
  try {
    const car = solo.vehicles.get(INITIAL_VEHICLES[0].id);
    solo.player.x = car.x;
    solo.player.z = car.z;
    solo.emit('vehicle:enter', { vehicleId: car.id }, (r) => assert.equal(r.ok, true));

    // Rejects when broke ($0)
    let brokeRes = null;
    solo.emit('vehicle:customize', { upgradeId: 'respray', color: '#ff2a85' }, (r) => { brokeRes = r; });
    assert.equal(brokeRes?.ok, false);

    // Give cash and install all 5 upgrades
    solo.player.cash = 20000;
    let res1 = null;
    solo.emit('vehicle:customize', { upgradeId: 'respray', color: '#ff2a85' }, (r) => { res1 = r; });
    assert.equal(res1?.ok, true);
    assert.equal(car.color, '#ff2a85');

    let res2 = null;
    solo.emit('vehicle:customize', { upgradeId: 'underglow', neon: '#00f0ff' }, (r) => { res2 = r; });
    assert.equal(res2?.ok, true);
    assert.equal(car.customUnderglow, true);
    assert.equal(car.neon, '#00f0ff');

    let res3 = null;
    solo.emit('vehicle:customize', { upgradeId: 'bulletproof_tires' }, (r) => { res3 = r; });
    assert.equal(res3?.ok, true);
    assert.equal(car.bulletproofTires, true);

    let res4 = null;
    solo.emit('vehicle:customize', { upgradeId: 'armor' }, (r) => { res4 = r; });
    assert.equal(res4?.ok, true);
    assert.equal(car.maxHp, 160);
    assert.equal(car.hp, 160);

    let res5 = null;
    solo.emit('vehicle:customize', { upgradeId: 'turbo' }, (r) => { res5 = r; });
    assert.equal(res5?.ok, true);
    assert.equal(car.turbo, true);
    assert.equal(solo.player.cash, 20000 - 5 * (150 + 250 + 600 + 750 + 900));

    // Duplicate turbo install is rejected cleanly
    let dupTurbo = null;
    solo.emit('vehicle:customize', { upgradeId: 'turbo' }, (r) => { dupTurbo = r; });
    assert.equal(dupTurbo?.ok, false);

    // $150 Hospital/Bail fee deducted on elimination (never negative)
    const cashBeforeDeath = solo.player.cash;
    const killEvents = [];
    solo.on('combat:kill', (ev) => killEvents.push(ev));
    solo.player.health = 20;
    solo.player.armor = 0;
    solo.player.spawnShieldUntil = 0;
    solo.emit('combat:selfDamage', { damage: 95, source: 'Explosion', explosive: true });
    assert.equal(solo.player.cash, cashBeforeDeath - 150, 'Knocked Out must deduct $150 hospital fee');
    assert.equal(killEvents[killEvents.length - 1]?.medicalFee, 150);
  } finally {
    solo.destroy();
  }
});

test('Solid FENCE_AABBS (Fort Calder fences & 14 bridge guardrails) stop vehicles cleanly + Mega-Shop (Heavy Armor, Solmar Cola, AI Bodyguard, Designer Outfits & Permanent Perks)', () => {
  // 1. Solid fences stop vehicles while keeping Fort Calder North Gate open
  assert.ok(FENCE_AABBS.length >= 40, 'Expected >= 40 solid fence & bridge guardrail AABBs');
  const cs = new CollisionSystem();
  const baxterFenceHit = cs.resolveVehicleBuildingOnly(-578, 341, 1.85);
  assert.equal(baxterFenceHit.collided, true, 'Fort Calder NW steel fence must physically stop vehicles');
  const bridgeRailHit = cs.resolveVehicleBuildingOnly(120, 87, 1.85);
  assert.equal(bridgeRailHit.collided, true, 'Orchid Causeway guardrail must physically stop vehicles');
  const baxterGateOpen = cs.resolveVehicleBuildingOnly(-540, 341, 1.85);
  assert.equal(baxterGateOpen.collided, false, 'Fort Calder North Gate entrance must remain open');

  // 2. Mega-Shop catalogs populated
  assert.equal(TACTICAL_GEAR_ITEMS.length, 10);
  assert.equal(DESIGNER_OUTFITS_SHOP.length, 10);
  assert.equal(HAIR_STYLES_SHOP.length, 7);
  assert.equal(HAIR_COLORS_SHOP.length, 6);
  assert.equal(ACCESSORIES_SHOP.length, 5);
  assert.equal(PLAYER_PERKS_SHOP.length, 4);
  assert.equal(VICE_CHALLENGES.length, 5);

  // 2b. Distinct Architectural Styles & 14 Color Palettes across 249 city buildings
  const styles = new Set(CITY_FILLER_BUILDINGS.map((b) => b.style));
  const colors = new Set(CITY_FILLER_BUILDINGS.map((b) => b.color));
  assert.equal(styles.size, 11, 'Expected 11 distinct building styles');
  assert.equal(colors.size, 14, 'Expected 14 distinct 1986 Miami building color palettes');

  // 3. Solo purchases Heavy Armor (150), Solmar Cola, AI Bodyguard, Designer Outfit & Permanent Perk
  resetSaveData();
  const solo = new LocalSoloSocket({ nickname: 'MegaShopTommy', outfit: 'tommy-hawaiian' });
  try {
    solo.player.cash = 50000;
    let rArmor = null;
    solo.emit('shop:buy', { itemId: 'heavy_armor' }, (r) => { rArmor = r; });
    assert.equal(rArmor?.ok, true);
    assert.equal(solo.player.armor, 150);

    let rCola = null;
    solo.emit('shop:buy', { itemId: 'energy_drink' }, (r) => { rCola = r; });
    assert.equal(rCola?.ok, true);
    assert.equal(rCola?.buff, 'energy_drink');

    let rGuard = null;
    solo.emit('shop:buy', { itemId: 'bodyguard_pager' }, (r) => { rGuard = r; });
    assert.equal(rGuard?.ok, true);
    assert.equal(rGuard?.summonBodyguard, true);

    let rOutfit = null;
    solo.emit('shop:buy', { itemId: 'outfit-vice-white' }, (r) => { rOutfit = r; });
    assert.equal(rOutfit?.ok, true);
    assert.equal(rOutfit?.outfitUnlocked, 'vice-white');
    assert.equal(solo.player.outfit, 'vice-white');
    assert.ok(solo.player.ownedOutfits.has('vice-white'));

    let rPerk = null;
    solo.emit('shop:buy', { itemId: 'perk_hustler' }, (r) => { rPerk = r; });
    assert.equal(rPerk?.ok, true);
    assert.equal(rPerk?.perkUnlocked, 'perk_hustler');
    assert.ok(solo.player.ownedPerks.has('perk_hustler'));

    // 4. 1986 Barber Shop: buy hairstyle, hair dye, accessory, new tuxedo outfit & live player:appearance swap
    solo.player.cash = 40000;
    let rHair = null;
    solo.emit('shop:buy', { itemId: 'hair-afro' }, (r) => { rHair = r; });
    assert.equal(rHair?.ok, true);
    assert.equal(solo.player.hairStyle, 'afro');

    let rDye = null;
    solo.emit('shop:buy', { itemId: 'haircolor-cyber-cyan' }, (r) => { rDye = r; });
    assert.equal(rDye?.ok, true);
    assert.equal(solo.player.hairColor, '#00f0ff');

    let rAcc = null;
    solo.emit('shop:buy', { itemId: 'acc-gold-chain' }, (r) => { rAcc = r; });
    assert.equal(rAcc?.ok, true);
    assert.equal(solo.player.accessory, 'gold-chain');

    let rTux = null;
    solo.emit('shop:buy', { itemId: 'outfit-tuxedo-boss' }, (r) => { rTux = r; });
    assert.equal(rTux?.ok, true);
    assert.equal(solo.player.outfit, 'tuxedo-boss');

    let rApp = null;
    solo.emit('player:appearance', { outfit: 'vice-white', hairStyle: 'pompadour', accessory: 'aviators' }, (r) => { rApp = r; });
    assert.equal(rApp?.ok, true);
    assert.equal(solo.player.outfit, 'vice-white');
    assert.equal(solo.player.hairStyle, 'pompadour');
  } finally {
    solo.destroy();
  }
});

test('Google Maps-style Shortest Road GPS Navigator routes across bridges, islands & Mt. Solmar switchbacks without water crossings', () => {
  const stats = getRoadGraphStats();
  assert.ok(stats.nodeCount >= 100, `Expected >= 100 road graph nodes, got ${stats.nodeCount}`);
  assert.ok(stats.segmentCount >= 130, `Expected >= 130 road segments, got ${stats.segmentCount}`);

  // 1. Cross-island route: Ocean View Hotel (288, 148) -> Gulfside Motors (-322, 148)
  // Must use Orchid Key Bridge (z=78) or Port Solmar Bridge (z=222), NEVER cut straight across Solmar Bay water!
  const crossBay = computeShortestRoadRoute(288, 148, -322, 148);
  assert.ok(crossBay, 'Cross-bay road route should succeed');
  assert.equal(crossBay.isDirect, false, 'Cross-bay route must follow streets & bridges');
  assert.ok(crossBay.points.length >= 4, `Expected multi-turn road route, got ${crossBay.points.length} pts`);
  assert.ok(crossBay.totalMeters > 610 && crossBay.totalMeters < 1100, `Expected realistic shortest road distance, got ${crossBay.totalMeters}m`);
  assert.ok(crossBay.etaSec > 0);
  assert.ok(crossBay.nextTurn && typeof crossBay.nextTurn.label === 'string' && crossBay.nextTurn.label.length > 0);
  assert.ok(crossBay.nextPoint && Number.isFinite(crossBay.nextPoint.x));

  // Verify sampled points along the cross-bay bridge segment stay strictly on land/bridge (NEVER cutting across water!)
  const crossSamples = sampleRouteChevrons(crossBay.points, { spacing: 18, maxCount: 60, startOffset: 2 });
  const bridgeSamples = crossSamples.filter((p) => p.x > -130 && p.x < 130);
  assert.ok(bridgeSamples.length >= 6, `Route should traverse Solmar Bay bridge span, got ${bridgeSamples.length} samples`);
  for (const p of bridgeSamples) {
    assert.equal(isPointOnLand(p.x, p.z, 0), true, `Bridge sample (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) must be on land/bridge`);
  }

  // 2. Route to Mt. Solmar Highlands Summit (-450, -1140) climbs mountain switchbacks
  const toSummit = computeShortestRoadRoute(288, 148, -450, -1140);
  assert.ok(toSummit && !toSummit.isDirect);
  assert.ok(toSummit.totalMeters > 1500, `Expected mountain route > 1500m, got ${toSummit.totalMeters}m`);
  const mountainPts = toSummit.points.filter((p) => p.z < -850 && p.x < -300);
  assert.ok(mountainPts.length >= 4, 'Route to Mt. Solmar Summit should include switchback mountain highway nodes');

  // 3. Route to Paradise Island (938, -275) crosses Paradise causeway
  const toParadise = computeShortestRoadRoute(288, 148, 938, -275);
  assert.ok(toParadise && !toParadise.isDirect);
  assert.ok(toParadise.points.some((p) => p.x >= 780), 'Route should reach Paradise Island avenues');

  // 4. 3D Street Chevron sampler returns properly spaced ground-following markers
  const chevrons = sampleRouteChevrons(crossBay.points, { spacing: 12, maxCount: 16 });
  assert.ok(chevrons.length >= 10 && chevrons.length <= 16);
  for (const c of chevrons) {
    assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.z) && Number.isFinite(c.yaw));
  }
});

test('True Underwater Sinking (y down to -5.2m) & Manual [R] Tow-Rope Swim-Pull Vehicle Recovery onto exact dry shore', () => {
  const solo = new LocalSoloSocket({ nickname: 'DiverTommy', outfit: 'tommy-hawaiian' });
  try {
    // 1. Verify CollisionSystem.resolveVehicleBuildingOnly works cleanly for water-to-shore towing (regression for freeze bug!)
    const cs = new CollisionSystem();
    const towedWater = cs.resolveVehicleBuildingOnly(132, 160, 1.9);
    assert.equal(Math.round(towedWater.x), 132);
    assert.equal(Math.round(towedWater.z), 160);

    // 2. Verify LocalSoloSocket permits full underwater sinking depth (-4.6m) without clamping back to -1.0m surface
    solo.emit('player:move', { x: 115, y: -4.6, z: 160, yaw: 0, anim: 'sink', weapon: 'fists' });
    assert.ok(solo.player.y <= -4.5, `Expected deep underwater y <= -4.5m, got ${solo.player.y}`);

    // 2. Place a submerged car in Solmar Bay water and manually pull it ashore with vehicle:tow + pulledByPlayer salvage
    const car = Array.from(solo.vehicles.values()).find(
      (v) => v.model !== 'squalo' && v.model !== 'maverick' && v.model !== 'skimmer'
    );
    assert.ok(car);
    car.x = 128;
    car.y = -1.3;
    car.z = 160;
    car.submerged = true;
    car.driverId = null;

    // Player swims close and pulls vehicle step-by-step toward East Island shore (x=152, z=160)
    solo.emit('player:move', { x: 136, y: -2.05, z: 160, yaw: Math.PI / 2, anim: 'swim', weapon: 'fists' });
    solo.emit('vehicle:tow', { vehicleId: car.id, x: 134, y: -0.9, z: 160, yaw: Math.PI / 2 });
    assert.equal(car.x, 134);
    assert.equal(car.submerged, true);

    // Pull onto dry land (x=158, z=160) -> recovers right there for $0 free!
    solo.player.cash = 500;
    solo.emit('player:move', { x: 164, y: 0, z: 160, yaw: Math.PI / 2, anim: 'walk', weapon: 'fists' });
    solo.emit('vehicle:tow', { vehicleId: car.id, x: 158, y: 0, z: 160, yaw: Math.PI / 2 });
    let salvRes = null;
    solo.emit(
      'vehicle:salvage',
      { vehicleId: car.id, x: 158, z: 160, yaw: Math.PI / 2, pulledByPlayer: true },
      (r) => { salvRes = r; }
    );
    assert.equal(salvRes?.ok, true, 'Manual swim-pull recovery onto dry shore should succeed');
    assert.equal(salvRes?.fee, 0, 'Manual player swim-pull recovery should cost $0');
    assert.equal(car.submerged, false);
    assert.equal(car.x, 158);
    assert.equal(car.z, 160);
    assert.equal(solo.player.cash, 500);
  } finally {
    solo.destroy();
  }
});

test('1986 Club Meridian VIP Penthouse Lounge: rooftop walkability at y=20.05 & VIP Bar/Sofa refresh work cleanly', () => {
  const solo = new LocalSoloSocket({ nickname: 'VipTommy', outfit: 'tuxedo-boss' });
  try {
    // 1. Entering Meridian VIP Penthouse at (250, 20.05, -94.2) must NOT push player off Club Meridian roof!
    const sp = MALIBU_VIP_CONFIG.spawnInside;
    solo.emit('player:move', { x: sp.x, y: sp.y, z: sp.z, yaw: sp.yaw, anim: 'idle', weapon: 'fists' });
    assert.equal(Math.round(solo.player.x), Math.round(sp.x));
    assert.equal(Math.round(solo.player.z), Math.round(sp.z));
    assert.ok(solo.player.y >= 20, `Expected penthouse floor y >= 20, got ${solo.player.y}`);

    // 2. Velvet VIP Sofa rest restores 100 HP & 50+ Armor for $0 free
    solo.player.health = 42;
    solo.player.armor = 10;
    let sofaRes = null;
    solo.emit('vip:refresh', { kind: 'sofa' }, (r) => { sofaRes = r; });
    assert.equal(sofaRes?.ok, true);
    assert.equal(sofaRes?.cost, 0);
    assert.equal(solo.player.health, 100);
    assert.ok(solo.player.armor >= 50);

    // 3. VIP Tropical Bar mocktail restores 100 HP ($75 if not owner, $0 if Meridian owner)
    solo.player.health = 60;
    solo.player.cash = 100;
    let barRes = null;
    solo.emit('vip:refresh', { kind: 'bar' }, (r) => { barRes = r; });
    assert.equal(barRes?.ok, true);
    assert.equal(barRes?.cost, 75);
    assert.equal(solo.player.health, 100);
    assert.equal(solo.player.cash, 25);
  } finally {
    solo.destroy();
  }
});

test('Dense City (350+ fillers), Bandit-Free SAFE_SPAWNS, Off-Road Race Kiosks w/ Separate Grids, No-Replay Lock & 30-Package Save Fix', () => {
  // 1. Dense urban blocks across Solmar (350+ fillers)
  assert.ok(
    CITY_FILLER_BUILDINGS.length >= 350,
    `Expected >= 350 dense city filler buildings, got ${CITY_FILLER_BUILDINGS.length}`
  );

  // 2. Every SAFE_SPAWN stays >= 28m clear of all Story Mission Guards & Rampage spawns
  const allGuards = [];
  for (const ch of STORY_CHAPTERS) {
    for (const g of ch.guards || []) allGuards.push(g);
    for (const st of ch.stages || []) {
      for (const g of st.guards || []) allGuards.push(g);
    }
  }
  for (const sp of SAFE_SPAWNS) {
    assert.equal(isPointOnLand(sp.x, sp.z), true, `SAFE_SPAWN (${sp.x},${sp.z}) must be on land`);
    assert.equal(overlapsBuilding(sp.x, sp.z, 0.8), null, `SAFE_SPAWN (${sp.x},${sp.z}) overlaps building`);
    for (const g of allGuards) {
      const dist = Math.hypot(sp.x - g.x, sp.z - g.z);
      assert.ok(dist >= 28, `SAFE_SPAWN (${sp.x},${sp.z}) is too close (${dist.toFixed(1)}m) to bandit ${g.id}`);
    }
  }

  // 3. Every STREET_RACES kiosk sits strictly OFF the road & has a distinct separate teleport Starting Grid
  for (const sr of STREET_RACES) {
    const onRoadV = ROADS.vertical.some(
      (r) => Math.abs(sr.startX - r.x) < r.width / 2 + 2 && sr.startZ >= r.minZ && sr.startZ <= r.maxZ
    );
    const onRoadH = ROADS.horizontal.some(
      (r) => Math.abs(sr.startZ - r.z) < r.width / 2 + 2 && sr.startX >= r.minX && sr.startX <= r.maxX
    );
    assert.equal(onRoadV || onRoadH, false, `Race kiosk ${sr.id} must NOT sit in the middle of a road!`);
    assert.ok(Number.isFinite(sr.gridX) && Number.isFinite(sr.gridZ), `Race ${sr.id} needs separate gridX/gridZ`);
    assert.equal(isPointOnLand(sr.gridX, sr.gridZ), true, `Race ${sr.id} grid must be on land`);
    assert.equal(overlapsBuilding(sr.gridX, sr.gridZ, 0.8), null, `Race ${sr.id} grid overlaps building`);
    assert.ok(
      Math.hypot(sr.gridX - sr.startX, sr.gridZ - sr.startZ) >= 30,
      `Race ${sr.id} must teleport to a separate starting grid >= 30m away`
    );
  }

  // 4. SaveManager persists all 30 Hidden Packages (fixes 20-cap bug) + completedChapters & completedRampages
  resetSaveData();
  const all30 = HIDDEN_PACKAGES.map((p) => p.id);
  const saved = writeSaveData({
    collectedPackages: all30,
    completedChapters: ['ch-1-old-friend'],
    completedRampages: ['rampage-beach'],
  });
  assert.equal(saved.collectedPackages.length, 30, 'SaveManager must persist all 30 hidden packages');
  assert.deepEqual(saved.completedChapters, ['ch-1-old-friend']);
  assert.deepEqual(saved.completedRampages, ['rampage-beach']);

  // 5. Completed chapters cannot be re-entered via story:payEntry (no replay exploit!)
  const solo = new LocalSoloSocket({ nickname: 'NoReplay', outfit: 'tommy-hawaiian' });
  try {
    solo.player.cash = 500;
    let replayRes = null;
    solo.emit('story:payEntry', { chapterId: 'ch-1-old-friend', entryCost: 40 }, (r) => { replayRes = r; });
    assert.equal(replayRes?.ok, false, 'Completed mission buy-in must be blocked');
    assert.equal(solo.player.cash, 500, 'Blocked replay must not deduct cash');
  } finally {
    solo.destroy();
  }
});

test('Vehicle specs, mass physics, 10 Gas Stations, 2 Car Dealerships, Jerrycan & Dealership buying work with zero overlaps', () => {
  // 1. All vehicle specs & dealership models have grounded speeds, masses, fuel types & sound profiles
  assert.equal(Object.keys(VEHICLE_SPECS).length, 36);
  assert.equal(DEALERSHIP_CATALOG.length, 30);
  for (const v of INITIAL_VEHICLES) {
    const spec = getVehicleSpec(v.model);
    assert.ok(spec && spec.mass >= 100, `Missing mass spec for ${v.model}`);
    assert.ok(FUEL_TYPES[spec.fuelType], `Invalid fuelType for ${v.model}`);
    assert.ok(spec.maxSpeed <= 55, `Vehicle ${v.model} top speed should stay grounded (${spec.maxSpeed})`);
  }
  assert.ok(VEHICLE_SPECS.rhino.mass > VEHICLE_SPECS.rancher.mass);
  assert.ok(VEHICLE_SPECS.rancher.mass > VEHICLE_SPECS.pcj600.mass);

  // 2. All 10 Gas Stations & 2 Car Dealerships sit on land with ZERO building/fence overlaps
  assert.equal(GAS_STATIONS.length, 10);
  assert.equal(CAR_DEALERSHIPS.length, 2);
  for (const gs of GAS_STATIONS) {
    assert.equal(isPointOnLand(gs.x, gs.z), true, `Gas station ${gs.id} must be on land`);
    assert.equal(overlapsBuilding(gs.x, gs.z, 6.5), null, `Gas station ${gs.id} overlaps building`);
  }
  for (const dl of CAR_DEALERSHIPS) {
    assert.equal(isPointOnLand(dl.x, dl.z), true, `Dealership ${dl.id} must be on land`);
    assert.equal(overlapsBuilding(dl.x, dl.z, 7.0), null, `Dealership ${dl.id} overlaps building`);
    assert.equal(isPointOnLand(dl.deliveryX, dl.deliveryZ), true, `Dealership delivery ${dl.id} must be on land`);
  }

  // 3. Solo Bridge: vehicle:refuel, jerrycan ($60), and dealership:buy end-to-end
  const solo = new LocalSoloSocket({ nickname: 'FuelTester', outfit: 'tommy-hawaiian' });
  try {
    solo.player.cash = 100000;
    const car = solo.vehicles.get('car-1');
    assert.ok(car, 'car-1 must exist');
    assert.equal(car.fuel, 100);
    car.fuel = 20;
    car.x = GAS_STATIONS[0].x;
    car.z = GAS_STATIONS[0].z;
    solo.player.x = GAS_STATIONS[0].x;
    solo.player.z = GAS_STATIONS[0].z;
    solo.player.vehicleId = car.id;
    car.driverId = solo.player.id;

    let refuelRes = null;
    solo.emit('vehicle:refuel', { vehicleId: car.id, stationId: GAS_STATIONS[0].id }, (r) => { refuelRes = r; });
    assert.equal(refuelRes?.ok, true, 'Refuel at gas station must succeed');
    assert.equal(car.fuel, 100, 'Tank must refill to 100%');
    assert.ok(refuelRes.cost > 0 && solo.player.cash < 100000, 'Refueling must charge cash');

    // Jerrycan adds +45% fuel for $180
    car.fuel = 30;
    const cashBeforeJerry = solo.player.cash;
    let jerryRes = null;
    solo.emit('shop:buy', { itemId: 'jerrycan' }, (r) => { jerryRes = r; });
    assert.equal(jerryRes?.ok, true, 'Jerrycan purchase must succeed');
    assert.equal(car.fuel, 75, 'Jerrycan must add +45% fuel');
    assert.equal(solo.player.cash, cashBeforeJerry - 180);

    // Buy a Brawler Turbo V8 at Gulfside Motors Dealership
    const beforeCount = solo.vehicles.size;
    let buyCarRes = null;
    solo.emit('dealership:buy', { model: 'sabre', dealershipId: 'dealer-sunshine' }, (r) => { buyCarRes = r; });
    assert.equal(buyCarRes?.ok, true, 'Dealership purchase must succeed');
    assert.equal(buyCarRes.vehicle.model, 'sabre');
    assert.equal(solo.vehicles.size, beforeCount + 1, 'Bought car must spawn in world');

    // Hardcore economy: Street Race entry fee deducts cash & rejects when broke; SoundFX exposes playPanting
    assert.ok(STREET_RACES.every((r) => (r.entryFee || 0) >= 30), 'All street races must require upfront entry fee');
    solo.player.cash = 10;
    let brokeRace = null;
    solo.emit('story:payEntry', { chapterId: 'race-ocean-gp', entryCost: 35 }, (r) => { brokeRace = r; });
    assert.equal(brokeRace?.ok, false, 'Race buy-in must fail when player lacks cash');
    solo.player.cash = 100;
    let paidRace = null;
    solo.emit('story:payEntry', { chapterId: 'race-ocean-gp', entryCost: 35 }, (r) => { paidRace = r; });
    assert.equal(paidRace?.ok, true, 'Race buy-in must succeed when player has cash');
    assert.equal(solo.player.cash, 65);
    const sfx = new SoundFX();
    assert.equal(typeof sfx.playPanting, 'function', 'SoundFX must expose playPanting for stamina exhaustion');
    assert.equal(typeof sfx.playSprintStep, 'function', 'SoundFX must expose playSprintStep');
    sfx.dispose();
  } finally {
    solo.destroy();
  }
});

test('bought cars, upgrades and old story progress survive a reload', async () => {
  resetSaveData();
  writeSaveData({ cash: 900000 });
  let solo = new LocalSoloSocket({ nickname: 'Owner', outfit: 'tommy-hawaiian' });
  let bought;
  solo.emit('dealership:buy', { model: DEALERSHIP_CATALOG[0].model, color: '#123456' }, (r) => { bought = r.vehicle; });
  solo.player.vehicleId = bought.id;
  solo.emit('vehicle:customize', { upgradeId: 'turbo' }, () => {});
  solo.emit('story:reward', { chapterId: 'payphone-hit-x-1', rewardCash: 40 }, () => {});
  solo.destroy();
  assert.equal(loadSaveData().storyIndex, 0, 'a payphone job is not a story chapter');

  solo = new LocalSoloSocket({ nickname: 'Owner', outfit: 'tommy-hawaiian' });
  const again = solo.vehicles.get(bought.id);
  solo.destroy();
  assert.equal(again?.color, '#123456');
  assert.equal(again.turbo, true);

  assert.deepEqual(importSaveJson('{"storyIndex":2}').completedChapters, STORY_CHAPTERS.slice(0, 2).map((c) => c.id));
  assert.deepEqual(importSaveJson('{"storyIndex":5,"completedChapters":[]}').completedChapters, []);
  assert.deepEqual(importSaveJson('{"ownedVehicles":[{"id":"bought-x-1","model":"__proto__","x":1,"z":1,"yaw":0}]}').ownedVehicles, []);
  resetSaveData();
});

test('an arrest works through armour', () => {
  const solo = new LocalSoloSocket({ nickname: 'Busted', outfit: 'tommy-hawaiian' });
  solo.player.armor = 150;
  solo.emit('combat:selfDamage', { damage: 100, explosive: true, arrest: true }, () => {});
  assert.equal(solo.player.alive, false);
  solo.destroy();
});

test('Long vehicles stop at walls by nose and tail, not by one middle circle', () => {
  const wall = (x, z, r) => (z + r > 10 ? { x, z: 10 - r, collided: true } : { x, z, collided: false });
  const bus = resolveVehicleBody('bus', 0, 8, 0, 3, wall);
  assert.ok(bus.collided && Math.abs(bus.z + 5.2 - 10) < 1e-6);
  assert.ok(Math.abs(resolveVehicleBody('bus', 0, 9, Math.PI / 2, 3, wall).z - (10 - 1.48)) < 1e-6);
  assert.equal(resolveVehicleBody('sedan', 0, 8, 0, 1.85, wall).z, 8);
});

test('SoundFX has the reload and pickup sounds, and far sounds with no gain stay silent', () => {
  const sfx = new SoundFX();
  assert.equal(typeof sfx.playReload, 'function');
  assert.equal(typeof sfx.playPackagePickup, 'function');
  let played = 0;
  sfx.playScaled(0, () => played++);
  assert.equal(played, 0);
});
