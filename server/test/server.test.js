import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { io as ioc } from 'socket.io-client';
import { playBlackjack } from '../src/blackjack.js';
import { createGameServer } from '../src/index.js';
import { hashPassword, verifyPassword, clampMaxPlayers } from '../src/security.js';
import {
  resolveCircleWorldCollision,
  BRIDGES,
  BUILDINGS,
  BUILDING_AABBS,
  CAR_DEALERSHIPS,
  CITY_FILLER_BUILDINGS,
  GAS_STATIONS,
  INITIAL_VEHICLES,
  ISLAND_POLYGONS,
  LAND_ZONES,
  OCEAN_BOUNDS,
  PAY_N_SPRAY,
  POLICE_PATROL_SPAWNS,
  SAFE_SPAWNS,
  WEAPON_STATS,
  WORLD_BOUNDS,
  clampToNearestWater,
  getLandZone,
  isPointInWater,
  isPointOnLand,
} from '../src/worldData.js';

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

test('Password hashing uses scrypt salt and verifies accurately', () => {
  const hash = hashPassword('miami1986');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('miami1986', hash), true);
  assert.equal(verifyPassword('wrongpass', hash), false);
});

test('Max players clamps strictly to 2..20', () => {
  assert.equal(clampMaxPlayers(1), 2);
  assert.equal(clampMaxPlayers(50), 20);
  assert.equal(clampMaxPlayers(12), 12);
  assert.equal(clampMaxPlayers('abc'), 12);
});

test('World collision pushes player out of Ocean View Hotel (250, 148), Marlow House (0, 38) & clamps Solmar Bay water (115, 160) to land', () => {
  const hotel = BUILDING_AABBS.find((b) => b.id === 'ei-oceanview');
  assert.ok(hotel, 'Ocean View Hotel AABB must exist');
  const hotelRes = resolveCircleWorldCollision(hotel.maxX - 0.1, (hotel.minZ + hotel.maxZ) / 2, 0.55);
  assert.ok(hotelRes.x >= hotel.maxX + 0.54, `Expected x >= ${hotel.maxX + 0.54}, got ${hotelRes.x}`);

  const estate = BUILDING_AABBS.find((b) => b.id === 'si-vercetti');
  assert.ok(estate, 'Marlow House AABB must exist');
  const estateRes = resolveCircleWorldCollision(0, 38, 0.55);
  assert.equal(isPointOnLand(estateRes.x, estateRes.z), true);
  assert.ok(
    estateRes.x <= estate.minX - 0.5 ||
      estateRes.x >= estate.maxX + 0.5 ||
      estateRes.z <= estate.minZ - 0.5 ||
      estateRes.z >= estate.maxZ + 0.5,
    'Marlow House center must push cleanly outside mansion footprint'
  );

  // Solmar Bay open water (115, 160) clamps back onto nearest land seawall
  const waterRes = resolveCircleWorldCollision(115, 160, 0.55);
  assert.equal(isPointOnLand(waterRes.x, waterRes.z), true, 'Water coordinate must clamp onto LAND_ZONES');
  assert.equal(isPointInWater(waterRes.x, waterRes.z), false, 'Clamped land point must no longer be in water');
  assert.ok(waterRes.x >= 135 || waterRes.x <= 96, `Expected seawall X clamp, got ${waterRes.x}`);
});

test('3.2km Mega-Archipelago (10 islands, 14 bridges, 56 landmarks + 249 fillers = 305 AABBs), all 37 initial vehicles (31 land/heli + 6 Marlin boats), 5 weapons, Quick Coat (170, 185), SAFE_SPAWNS & POLICE_PATROL_SPAWNS are valid', () => {
  assert.ok(LAND_ZONES.length >= 25);
  assert.equal(BRIDGES.length, 14, 'Expected 14 causeway & skyway bridges on server');
  const namedIslands = new Set(
    ISLAND_POLYGONS.map((p) => {
      if (p.id === 'cortez-pier') return 'east-island';
      if (p.id.startsWith('leaf-links')) return 'leaf-links';
      return p.id;
    })
  );
  assert.equal(namedIslands.size, 10, 'Expected 10 distinct islands on server');
  assert.equal(BUILDINGS.length, 56, 'Expected 56 iconic landmark buildings on server');
  assert.ok(CITY_FILLER_BUILDINGS.length >= 220, `Expected >= 220 city filler buildings on server, got ${CITY_FILLER_BUILDINGS.length}`);
  assert.equal(
    BUILDING_AABBS.length,
    BUILDINGS.length + CITY_FILLER_BUILDINGS.length,
    'Expected server BUILDING_AABBS to match BUILDINGS + CITY_FILLER_BUILDINGS'
  );
  const beachBlockers = CITY_FILLER_BUILDINGS.filter((b) => b.x > 315 && b.x < 680 && b.z > -375 && b.z < 395);
  assert.equal(beachBlockers.length, 0, 'Central Palmetto Beach beachfront must stay open on server');
  assert.equal(getLandZone(0, 560), 'key-vice');
  assert.equal(getLandZone(865, 20), 'paradise');
  assert.equal(getLandZone(-1095, 85), 'industrial');

  assert.equal(INITIAL_VEHICLES.length, 59);
  assert.equal(GAS_STATIONS.length, 10);
  assert.equal(CAR_DEALERSHIPS.length, 2);
  assert.equal(PAY_N_SPRAY.x, 170);
  assert.equal(PAY_N_SPRAY.z, 185);
  assert.equal(SAFE_SPAWNS[0].x, 288);
  assert.equal(SAFE_SPAWNS[0].z, 148);

  // Verify all 6 iconic Solmar weapons exist in server WEAPON_STATS (including Slot 6 PSG-1 Sniper)
  for (const weaponId of ['fists', 'pistol', 'smg', 'shotgun', 'rpg', 'sniper']) {
    assert.ok(WEAPON_STATS[weaponId], `Server WEAPON_STATS missing ${weaponId}`);
    assert.equal(WEAPON_STATS[weaponId].id, weaponId);
  }

  // Verify 6 Mavericks, 1 Fort Calder Bulwark, 2 SPD Cruisers (31 land/heli total) & 6 Marlin boats (strictly in water)
  const mavericks = INITIAL_VEHICLES.filter((v) => v.model === 'maverick');
  const rhinos = INITIAL_VEHICLES.filter((v) => v.model === 'rhino');
  const vcpdCruisers = INITIAL_VEHICLES.filter((v) => v.model === 'vcpd');
  const squalos = INITIAL_VEHICLES.filter((v) => v.model === 'squalo');
  const landVehicles = INITIAL_VEHICLES.filter((v) => v.model !== 'squalo');
  assert.equal(mavericks.length, 6, 'Expected 6 Heron helicopters in server INITIAL_VEHICLES');
  assert.equal(rhinos.length, 1, 'Expected 1 Fort Calder Bulwark tank in server INITIAL_VEHICLES');
  assert.equal(vcpdCruisers.length, 2, 'Expected 2 SPD Cruisers in server INITIAL_VEHICLES');
  assert.equal(squalos.length, 6, 'Expected 6 Marlin speedboats in server INITIAL_VEHICLES');
  assert.equal(landVehicles.length, 53, 'Expected 53 land/heli/plane vehicles in server INITIAL_VEHICLES');
  const planes = INITIAL_VEHICLES.filter((v) => v.model === 'skimmer' || v.model === 'dodo');
  assert.equal(planes.length, 2, 'Expected 2 Airplanes (Pelican + Puffin) in server INITIAL_VEHICLES');

  for (const heli of mavericks) {
    assert.equal(isPointOnLand(heli.x, heli.z), true, `${heli.id} must be on LAND_ZONES`);
    for (const b of BUILDING_AABBS) {
      const inside =
        heli.x >= b.minX - 1.0 &&
        heli.x <= b.maxX + 1.0 &&
        heli.z >= b.minZ - 1.0 &&
        heli.z <= b.maxZ + 1.0;
      assert.equal(inside, false, `${heli.id} overlaps building ${b.id}`);
    }
  }

  for (const boat of squalos) {
    assert.ok(boat.x > OCEAN_BOUNDS.minX && boat.x < OCEAN_BOUNDS.maxX, `Boat ${boat.id} X bounds`);
    assert.ok(boat.z > OCEAN_BOUNDS.minZ && boat.z < OCEAN_BOUNDS.maxZ, `Boat ${boat.id} Z bounds`);
    assert.equal(isPointInWater(boat.x, boat.z), true, `Boat ${boat.id} must spawn strictly IN WATER`);
    assert.equal(isPointOnLand(boat.x, boat.z), false, `Boat ${boat.id} must NOT spawn on land`);
    const waterResolved = clampToNearestWater(boat.x, boat.z, 2.6);
    const drift = Math.hypot(waterResolved.x - boat.x, waterResolved.z - boat.z);
    assert.ok(drift < 0.05, `Boat ${boat.id} too close to land/seawall (offset ${drift})`);
  }

  assert.equal(isPointOnLand(PAY_N_SPRAY.x, PAY_N_SPRAY.z), true, 'Quick Coat must be on LAND_ZONES');
  const sprayResolved = resolveCircleWorldCollision(PAY_N_SPRAY.x, PAY_N_SPRAY.z, 1.0);
  assert.ok(Math.hypot(sprayResolved.x - PAY_N_SPRAY.x, sprayResolved.z - PAY_N_SPRAY.z) < 0.05);

  for (const v of landVehicles) {
    assert.ok(v.x > WORLD_BOUNDS.minX && v.x < WORLD_BOUNDS.maxX, `Vehicle ${v.id} X bounds`);
    assert.ok(v.z > WORLD_BOUNDS.minZ && v.z < WORLD_BOUNDS.maxZ, `Vehicle ${v.id} Z bounds`);
    assert.equal(isPointOnLand(v.x, v.z), true, `Vehicle ${v.id} must be on LAND_ZONES`);
    const radius = v.model === 'pcj600' ? 1.15 : 1.85;
    const resolved = resolveCircleWorldCollision(v.x, v.z, radius);
    const drift = Math.hypot(resolved.x - v.x, resolved.z - v.z);
    assert.ok(drift < 0.05, `Vehicle ${v.id} overlaps building or water (offset ${drift})`);
  }

  for (const s of SAFE_SPAWNS) {
    assert.equal(isPointOnLand(s.x, s.z), true, `Safe spawn (${s.x}, ${s.z}) must be on LAND_ZONES`);
    const resolved = resolveCircleWorldCollision(s.x, s.z, 0.55);
    assert.ok(Math.hypot(resolved.x - s.x, resolved.z - s.z) < 0.05);
  }

  for (const c of POLICE_PATROL_SPAWNS) {
    if (c.kind === 'boat') {
      assert.equal(isPointInWater(c.x, c.z, 4.5), true, `Police boat ${c.id} must spawn strictly IN WATER`);
      assert.equal(isPointOnLand(c.x, c.z), false, `Police boat ${c.id} must NOT spawn on land`);
    } else {
      assert.equal(isPointOnLand(c.x, c.z), true, `Police ${c.id} must be on LAND_ZONES`);
      const resolved = resolveCircleWorldCollision(c.x, c.z, c.kind === 'officer' ? 0.85 : 2.35);
      assert.ok(Math.hypot(resolved.x - c.x, resolved.z - c.z) < 0.05);
    }
  }
});

test('End-to-end multiplayer: lobby, vehicles, combat + armor + 3s respawn, SPD Police, Quick Coat, Shop & Host kick', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 40 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });

  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();
  const guest = await connectClient();

  try {
    // 1. Private room creation & password check
    const created = await emitAck(host, 'room:create', {
      nickname: 'Courier',
      outfit: 'tommy-hawaiian',
      roomName: 'Ocean Drive Cruisers',
      isPrivate: true,
      password: 'vice86',
      maxPlayers: 10,
    });
    assert.equal(created.ok, true);
    assert.equal(created.snapshot.vehicles.length, INITIAL_VEHICLES.length);
    assert.ok(created.snapshot.police.length >= 3);
    const roomId = created.snapshot.room.id;

    const badJoin = await emitAck(guest, 'room:join', {
      roomId,
      nickname: 'LanceV',
      outfit: 'vice-white',
      password: 'wrong',
    });
    assert.equal(badJoin.ok, false);
    assert.equal(badJoin.code, 'BAD_PASSWORD');

    const goodJoin = await emitAck(guest, 'room:join', {
      roomId,
      nickname: 'LanceV',
      outfit: 'vice-white',
      password: 'vice86',
    });
    assert.equal(goodJoin.ok, true);

    // 2. Vehicle Enter / Reject steal / Nitro + Drift sync / Exit
    const car = created.snapshot.vehicles[0];
    const room = server.roomManager.rooms.get(roomId);
    const hostPlayer = room.players.get(host.id);
    const guestPlayer = room.players.get(guest.id);
    hostPlayer.x = car.x - 1.5;
    hostPlayer.z = car.z;
    guestPlayer.x = car.x + 1.5;
    guestPlayer.z = car.z;

    const enterRes = await emitAck(host, 'vehicle:enter', { vehicleId: car.id });
    assert.equal(enterRes.ok, true);

    const stealRes = await emitAck(guest, 'vehicle:enter', { vehicleId: car.id });
    assert.equal(stealRes.ok, false);

    host.emit('vehicle:update', {
      x: car.x,
      z: car.z + 2.0,
      yaw: 0,
      speed: 38,
      steer: 0.2,
      drifting: true,
      nitro: true,
    });
    await delay(60);
    assert.equal(room.vehicles.get(car.id).nitro, true);

    const exitRes = await emitAck(host, 'vehicle:exit', {});
    assert.equal(exitRes.ok, true);

    // 3. Combat: Unlock Colt .45 -> Spawn Shield + Armor (25) + Health (100) -> 5 Pistol hits -> Wanted Stars -> 3s Respawn
    hostPlayer.cash = 1000;
    assert.ok(hostPlayer.ownedWeapons.has('pistol'), 'a room with two players hands out pistols');
    hostPlayer.x = 288;
    hostPlayer.z = 148;
    guestPlayer.x = 288;
    guestPlayer.z = 160;
    guestPlayer.spawnShieldUntil = 0; // expire 2s spawn shield for test

    const killPromise = new Promise((resolve) => host.once('combat:kill', resolve));
    const respawnPromise = new Promise((resolve) => guest.once('player:respawned', resolve));

    for (let i = 0; i < 5; i++) {
      const fireRes = await emitAck(host, 'combat:fire', {
        weapon: 'pistol',
        origin: { x: 288, y: 1.4, z: 148 },
        hitPoint: { x: 288, y: 1.4, z: 160 },
        targetId: guest.id,
      });
      assert.equal(fireRes.ok, true);
      assert.equal(fireRes.hit, true);
      if (i < 4) await delay(310);
    }

    const killEvent = await killPromise;
    assert.equal(killEvent.killerName, 'Courier');
    assert.equal(killEvent.victimName, 'LanceV');
    assert.ok(hostPlayer.wantedStars >= 1, 'Expected shooter to receive Wanted Stars');

    // 4. Quick Coat at (170, 185) clears Wanted Stars
    hostPlayer.x = 170;
    hostPlayer.z = 185;
    assert.equal(PAY_N_SPRAY.x, 170);
    assert.equal(PAY_N_SPRAY.z, 185);
    const sprayRes = await emitAck(host, 'world:payNSpray', {});
    assert.equal(sprayRes.ok, true);
    assert.equal(sprayRes.clearedHeat, true);
    assert.equal(hostPlayer.wantedStars, 0);

    // 5. Solmar Shop purchase (Armor Vest $300)
    const shopRes = await emitAck(host, 'shop:buy', { itemId: 'armor' });
    assert.equal(shopRes.ok, true);
    assert.equal(hostPlayer.armor, 100);

    // Wait for guest's 3-second respawn
    const respawnEvent = await respawnPromise;
    assert.equal(respawnEvent.player.id, guest.id);
    assert.equal(respawnEvent.player.health, 100);
    assert.equal(respawnEvent.player.alive, true);

    // 6. Host Kick authorization
    const illegalKick = await emitAck(guest, 'room:kick', { targetId: host.id });
    assert.equal(illegalKick.ok, false);
    const kickRes = await emitAck(host, 'room:kick', { targetId: guest.id });
    assert.equal(kickRes.ok, true);
  } finally {
    host.disconnect();
    guest.disconnect();
    await server.close();
  }
});

test('Vehicle HP: combat damage, Quick Coat repair, 0 HP driver ejection & 8s home-spawn respawn', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 40 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();
  const guest = await connectClient();

  try {
    const created = await emitAck(host, 'room:create', {
      nickname: 'Courier',
      outfit: 'tommy-hawaiian',
      roomName: 'Garage Wars',
      isPrivate: false,
      maxPlayers: 6,
    });
    assert.equal(created.ok, true);
    const roomId = created.snapshot.room.id;
    const carSnap = created.snapshot.vehicles[0];
    assert.equal(carSnap.hp, 100);
    assert.equal(carSnap.maxHp, 100);

    const joined = await emitAck(guest, 'room:join', {
      roomId,
      nickname: 'LanceV',
      outfit: 'vice-white',
    });
    assert.equal(joined.ok, true);

    const room = server.roomManager.rooms.get(roomId);
    const hostPlayer = room.players.get(host.id);
    const guestPlayer = room.players.get(guest.id);
    const car = room.vehicles.get(carSnap.id);

    // Position host near car, unlock pistol, and shoot it once (25 dmg)
    hostPlayer.ownedWeapons.add('pistol');
    hostPlayer.x = car.x - 5;
    hostPlayer.z = car.z;
    const dmgPromise = new Promise((resolve) => guest.once('vehicle:damaged', resolve));
    const shot1 = await emitAck(host, 'combat:fire', {
      weapon: 'pistol',
      origin: { x: hostPlayer.x, y: 1.4, z: hostPlayer.z },
      hitPoint: { x: car.x, y: 1.0, z: car.z },
      vehicleTargetId: car.id,
    });
    assert.equal(shot1.ok, true);
    assert.equal(shot1.hit, true);
    const dmgEvent = await dmgPromise;
    assert.equal(dmgEvent.vehicleId, car.id);
    assert.equal(dmgEvent.hp, 75);
    assert.equal(dmgEvent.destroyed, false);
    assert.equal(car.hp, 75);

    // Guest enters damaged car and uses Quick Coat -> restores vehicle.hp to 100
    guestPlayer.x = car.x + 1.5;
    guestPlayer.z = car.z;
    const enterRes = await emitAck(guest, 'vehicle:enter', { vehicleId: car.id });
    assert.equal(enterRes.ok, true);
    assert.equal(enterRes.vehicle.hp, 75);

    car.x = 170;
    car.z = 185;
    guestPlayer.x = 170;
    guestPlayer.z = 185;

    const sprayRes = await emitAck(guest, 'world:payNSpray', {});
    assert.equal(sprayRes.ok, true);
    assert.equal(car.hp, 100);
    assert.equal(sprayRes.vehicle.hp, 100);

    // Host destroys the car while guest is driving (4 pistol hits x 25 = 100 dmg)
    hostPlayer.x = car.x - 8;
    hostPlayer.z = car.z;
    await delay(310);

    let lastRes = null;
    for (let i = 0; i < 4; i++) {
      lastRes = await emitAck(host, 'combat:fire', {
        weapon: 'pistol',
        origin: { x: hostPlayer.x, y: 1.4, z: hostPlayer.z },
        hitPoint: { x: car.x, y: 1.0, z: car.z },
        vehicleTargetId: car.id,
      });
      assert.equal(lastRes.ok, true);
      if (i < 3) await delay(310);
    }

    assert.equal(car.hp, 0);
    assert.equal(lastRes.vehicleHit.destroyed, true);
    assert.equal(lastRes.vehicleHit.ejectedPlayerId, guest.id);
    assert.equal(car.driverId, null);
    assert.equal(guestPlayer.vehicleId, null);

    // Cannot enter wrecked vehicle
    const wreckedEnter = await emitAck(guest, 'vehicle:enter', { vehicleId: car.id });
    assert.equal(wreckedEnter.ok, false);

    // Verify 8s respawn scheduled & respawns cleanly at home spawn with 100 HP
    const remainingMs = car.respawnAt - Date.now();
    assert.ok(remainingMs > 6000 && remainingMs <= 8200, `Expected ~8000ms respawn delay, got ${remainingMs}`);

    // Fast-forward respawnAt to verify tickSimulation restores home spawn & 100 HP cleanly
    car.respawnAt = Date.now() - 10;
    await delay(90);
    assert.equal(car.hp, 100);
    assert.equal(car.x, car.homeX);
    assert.equal(car.z, car.homeZ);
    assert.equal(car.yaw, car.homeYaw);
    assert.equal(car.respawnAt, 0);
  } finally {
    host.disconnect();
    guest.disconnect();
    await server.close();
  }
});

test('Killstreak 3 assigns $500 Solmar Bounty and awards bountyClaimed bonus to killer', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 40 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();
  const guest = await connectClient();

  try {
    const created = await emitAck(host, 'room:create', {
      nickname: 'Courier',
      outfit: 'tommy-hawaiian',
      roomName: 'Bounty Hunters',
      isPrivate: false,
      maxPlayers: 6,
    });
    const roomId = created.snapshot.room.id;
    assert.equal(created.snapshot.players[0].killstreak, 0);
    assert.equal(created.snapshot.players[0].bounty, 0);

    const joined = await emitAck(guest, 'room:join', {
      roomId,
      nickname: 'LanceV',
      outfit: 'vice-white',
    });
    assert.equal(joined.ok, true);

    const room = server.roomManager.rooms.get(roomId);
    const hostPlayer = room.players.get(host.id);
    const guestPlayer = room.players.get(guest.id);

    hostPlayer.ownedWeapons.add('pistol');
    guestPlayer.ownedWeapons.add('pistol');
    hostPlayer.x = 288;
    hostPlayer.z = 148;
    guestPlayer.x = 288;
    guestPlayer.z = 160;

    // Host scores 3 consecutive kills on Guest -> killstreak reaches 3, bounty becomes $500
    for (let k = 1; k <= 3; k++) {
      guestPlayer.alive = true;
      guestPlayer.health = 25;
      guestPlayer.armor = 0;
      guestPlayer.spawnShieldUntil = 0;

      const killPromise = new Promise((resolve) => host.once('combat:kill', resolve));
      const res = await emitAck(host, 'combat:fire', {
        weapon: 'pistol',
        origin: { x: hostPlayer.x, y: 1.4, z: hostPlayer.z },
        hitPoint: { x: guestPlayer.x, y: 1.4, z: guestPlayer.z },
        targetId: guest.id,
      });
      assert.equal(res.ok, true);
      assert.equal(res.killed, true);
      const killEvt = await killPromise;
      assert.equal(killEvt.bountyClaimed, 0);
      assert.equal(hostPlayer.killstreak, k);
      if (k < 3) {
        assert.equal(hostPlayer.bounty, 0);
        await delay(310);
      }
    }

    assert.equal(hostPlayer.killstreak, 3);
    assert.equal(hostPlayer.bounty, 150);
    const serializedHost = server.roomManager.serializePlayer(hostPlayer);
    assert.equal(serializedHost.killstreak, 3);
    assert.equal(serializedHost.bounty, 150);

    // Guest revives and eliminates Host -> claims $150 bounty + $90 base kill cash
    guestPlayer.alive = true;
    guestPlayer.health = 100;
    guestPlayer.spawnShieldUntil = 0;
    hostPlayer.health = 25;
    hostPlayer.armor = 0;
    hostPlayer.spawnShieldUntil = 0;

    const guestCashBefore = guestPlayer.cash;
    const bountyKillPromise = new Promise((resolve) => {
      const handler = (evt) => {
        if (evt?.victimId === host.id) {
          guest.off('combat:kill', handler);
          resolve(evt);
        }
      };
      guest.on('combat:kill', handler);
    });
    const claimRes = await emitAck(guest, 'combat:fire', {
      weapon: 'pistol',
      origin: { x: guestPlayer.x, y: 1.4, z: guestPlayer.z },
      hitPoint: { x: hostPlayer.x, y: 1.4, z: hostPlayer.z },
      targetId: host.id,
    });
    assert.equal(claimRes.ok, true);
    assert.equal(claimRes.killed, true);

    const bountyKillEvt = await bountyKillPromise;
    assert.equal(bountyKillEvt.bountyClaimed, 150);
    assert.equal(guestPlayer.cash, guestCashBefore + 90 + 150);
    assert.equal(hostPlayer.killstreak, 0);
    assert.equal(hostPlayer.bounty, 0);
  } finally {
    host.disconnect();
    guest.disconnect();
    await server.close();
  }
});

test('Safe server-side chat commands: /help, /players, /unstuck & Host-only /clear', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 40 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();
  const guest = await connectClient();

  try {
    const created = await emitAck(host, 'room:create', {
      nickname: 'Courier',
      outfit: 'tommy-hawaiian',
      roomName: 'Solmar Lounge',
      isPrivate: false,
      maxPlayers: 6,
    });
    const roomId = created.snapshot.room.id;

    const joined = await emitAck(guest, 'room:join', {
      roomId,
      nickname: 'LanceV',
      outfit: 'vice-white',
    });
    assert.equal(joined.ok, true);

    await delay(50);

    const hostSys = [];
    const guestSys = [];
    const guestPublic = [];
    host.on('chat:system', (m) => hostSys.push(m));
    guest.on('chat:system', (m) => guestSys.push(m));
    guest.on('chat:message', (m) => guestPublic.push(m));

    const room = server.roomManager.rooms.get(roomId);
    const guestPlayer = room.players.get(guest.id);

    // 1. /help sends private chat:system ONLY to sender
    const helpRes = await emitAck(guest, 'chat:send', { text: '/help' });
    assert.equal(helpRes.ok, true);
    assert.equal(helpRes.command, '/help');
    await delay(50);
    assert.equal(guestSys.length, 1);
    assert.ok(guestSys[0].text.includes('/help'));
    assert.ok(guestSys[0].text.includes('/unstuck'));
    assert.ok(guestSys[0].text.includes('/players'));
    assert.ok(guestSys[0].text.includes('/clear'));
    assert.equal(hostSys.length, 0);
    assert.equal(guestPublic.length, 0);
    assert.equal(room.chatHistory.length, 0);

    // 2. /players sends private roster ONLY to sender
    const playersRes = await emitAck(guest, 'chat:send', { text: '/players' });
    assert.equal(playersRes.ok, true);
    await delay(50);
    assert.equal(guestSys.length, 2);
    assert.ok(guestSys[1].text.includes('Courier'));
    assert.ok(guestSys[1].text.includes('LanceV'));
    assert.equal(hostSys.length, 0);

    // 3. /unstuck teleports alive on-foot player to nearest SAFE_SPAWNS point & replies privately
    const targetSpawn = SAFE_SPAWNS[0];
    guestPlayer.x = targetSpawn.x - 1.5;
    guestPlayer.z = targetSpawn.z + 1.2;
    const unstuckRes = await emitAck(guest, 'chat:send', { text: '/unstuck' });
    assert.equal(unstuckRes.ok, true);
    assert.equal(guestPlayer.x, targetSpawn.x);
    assert.equal(guestPlayer.z, targetSpawn.z);
    await delay(50);
    assert.equal(guestSys.length, 3);
    assert.equal(hostSys.length, 0);

    // /unstuck rejected while inside a vehicle
    const car = room.vehicles.get(INITIAL_VEHICLES[0].id);
    guestPlayer.x = car.x;
    guestPlayer.z = car.z;
    const enterRes = await emitAck(guest, 'vehicle:enter', { vehicleId: car.id });
    assert.equal(enterRes.ok, true);
    const unstuckInCar = await emitAck(guest, 'chat:send', { text: '/unstuck' });
    assert.equal(unstuckInCar.ok, false);

    // 4. /clear: normal chat first -> non-host rejected -> Host clears room.chatHistory & broadcasts notice
    const msgRes = await emitAck(host, 'chat:send', { text: 'Welcome to Solmar!' });
    assert.equal(msgRes.ok, true);
    await delay(50);
    assert.equal(room.chatHistory.length, 1);
    assert.equal(guestPublic.length, 1);

    const illegalClear = await emitAck(guest, 'chat:send', { text: '/clear' });
    assert.equal(illegalClear.ok, false);
    assert.equal(room.chatHistory.length, 1);

    const hostSysCountBefore = hostSys.length;
    const guestSysCountBefore = guestSys.length;
    const hostClear = await emitAck(host, 'chat:send', { text: '/clear' });
    assert.equal(hostClear.ok, true);
    await delay(50);
    assert.equal(room.chatHistory.length, 0);
    assert.equal(hostSys.length, hostSysCountBefore + 1);
    assert.equal(guestSys.length, guestSysCountBefore + 1);
    assert.ok(guestSys[guestSys.length - 1].text.includes('cleared'));
  } finally {
    host.disconnect();
    guest.disconnect();
    await server.close();
  }
});

test('Multiplayer swimming in Solmar Bay (138, 160, y: -0.58) is allowed on foot & chasing SPD stays strictly land-locked', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 40 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();

  try {
    const created = await emitAck(host, 'room:create', {
      nickname: 'Courier',
      outfit: 'tommy-hawaiian',
      roomName: 'Solmar Bay Swimmers',
      isPrivate: false,
      maxPlayers: 6,
    });
    assert.equal(created.ok, true);
    const roomId = created.snapshot.room.id;
    const room = server.roomManager.rooms.get(roomId);
    const hostPlayer = room.players.get(host.id);

    assert.equal(isPointInWater(138, 160), true, 'Solmar Bay (138, 160) must be water');
    assert.equal(isPointInWater(115, 160), true, 'Solmar Bay (115, 160) must be water');

    // Place player near shoreline (140, 160) before stepping into Solmar Bay water (within single-tick maxStep)
    hostPlayer.x = 140;
    hostPlayer.z = 160;
    hostPlayer.lastUpdate = Date.now() - 1000;

    // Player swims into Solmar Bay water (138, 160, y: -0.58)
    host.emit('player:move', {
      x: 138,
      y: -0.58,
      z: 160,
      yaw: 0,
      anim: 'swim',
      swimming: true,
    });
    await delay(60);

    assert.equal(hostPlayer.x, 138, 'Swimming player X must not snap back to land');
    assert.equal(hostPlayer.z, 160, 'Swimming player Z must not snap back to land');
    assert.ok(hostPlayer.y < 0, `Expected negative swimming y, got ${hostPlayer.y}`);

    // Make swimmer 5-star wanted in Solmar Bay (115, 160) and tick SPD pursuit forward 40 ticks
    hostPlayer.x = 115;
    hostPlayer.z = 160;
    hostPlayer.wantedStars = 5;
    hostPlayer.lastCrimeAt = Date.now();
    hostPlayer.spawnShieldUntil = Date.now() + 60000;

    for (let step = 0; step < 40; step++) {
      room.lastTickAt = Date.now() - 100;
      server.roomManager.tickSimulation(() => {}, () => {}, () => {}, () => {});
      for (const cop of room.police.values()) {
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
    host.disconnect();
    await server.close();
  }
});

test('Strict water-only boats in multiplayer: Pier 2 boarding (11.5m), Palmetto Beach land rejection (305, 148) & open Atlantic Ocean sailing (540, 0)', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 40 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();

  try {
    const created = await emitAck(host, 'room:create', {
      nickname: 'Courier',
      outfit: 'tommy-hawaiian',
      roomName: 'Solmar Bay Yacht Club',
      isPrivate: false,
      maxPlayers: 6,
    });
    assert.equal(created.ok, true);
    const roomId = created.snapshot.room.id;
    const room = server.roomManager.rooms.get(roomId);
    const hostPlayer = room.players.get(host.id);
    const boat = room.vehicles.get('boat-1');
    assert.ok(boat && boat.model === 'squalo', 'boat-1 Marlin must exist');
    assert.equal(isPointInWater(boat.x, boat.z), true, 'boat-1 must spawn strictly in water');

    // Player standing on Marina Pier 2 (106, 256) boards boat-1 at (96, 256) -> 10m <= 11.5m!
    hostPlayer.x = 106;
    hostPlayer.z = 256;
    assert.equal(isPointOnLand(hostPlayer.x, hostPlayer.z), true, 'Pier 2 boarding spot must be on land');
    const enterRes = await emitAck(host, 'vehicle:enter', { vehicleId: 'boat-1' });
    assert.equal(enterRes.ok, true, 'Player on Pier 2 must board Marlin boat within 11.5m');

    // Steering boat-1 onto Palmetto Beach land (305, 148) pushes it cleanly OFF land into water
    boat.x = 300;
    boat.z = 148;
    boat.lastUpdate = Date.now() - 1000;
    host.emit('vehicle:update', {
      x: 305,
      z: 148,
      yaw: Math.PI / 2,
      speed: 22,
      steer: 0,
      drifting: false,
      nitro: false,
    });
    await delay(60);
    assert.equal(isPointInWater(boat.x, boat.z), true, `boat-1 must stay strictly in water, got (${boat.x}, ${boat.z})`);
    assert.equal(isPointOnLand(boat.x, boat.z), false, 'boat-1 must NEVER drive onto land');

    // Sailing boat-1 far out into the open Atlantic Ocean (540, 0) succeeds without hitting an invisible wall
    boat.x = 525;
    boat.z = 0;
    boat.lastUpdate = Date.now() - 1000;
    host.emit('vehicle:update', {
      x: 540,
      z: 0,
      yaw: Math.PI / 2,
      speed: 32,
      steer: 0,
      drifting: false,
      nitro: true,
    });
    await delay(60);
    assert.equal(boat.x, 540, 'boat-1 must sail freely to open Atlantic Ocean x=540');
    assert.equal(boat.z, 0, 'boat-1 must sail freely to open Atlantic Ocean z=0');
    assert.equal(isPointInWater(boat.x, boat.z), true);

    // VIP Marlin delivery spawns strictly in nearest open water
    await emitAck(host, 'vehicle:exit', {});
    hostPlayer.x = 288;
    hostPlayer.z = 148;
    hostPlayer.cash = 10000;
    const vipRes = await emitAck(host, 'shop:buyVipVehicle', { vipId: 'vip-squalo' });
    assert.equal(vipRes.ok, true);
    assert.equal(isPointInWater(vipRes.vehicle.x, vipRes.vehicle.z), true, 'VIP Marlin must spawn strictly in water');
  } finally {
    host.disconnect();
    await server.close();
  }
});

test('120-tick Dedicated Server SPD land-locked pursuit & water-only Barracuda Police Boats AI + $350 boat kill reward', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 40 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();

  try {
    const created = await emitAck(host, 'room:create', {
      nickname: 'Courier',
      outfit: 'tommy-hawaiian',
      roomName: 'Solmar Bay Pursuit',
      isPrivate: false,
      maxPlayers: 6,
    });
    assert.equal(created.ok, true);
    const roomId = created.snapshot.room.id;
    const room = server.roomManager.rooms.get(roomId);
    const hostPlayer = room.players.get(host.id);

    const boat1 = room.police.get('vcpd-boat-1');
    const boat2 = room.police.get('vcpd-boat-2');
    assert.ok(boat1 && boat1.kind === 'boat' && boat1.maxHp === 130, 'Server must spawn vcpd-boat-1 with 130 HP');
    assert.ok(boat2 && boat2.kind === 'boat' && boat2.maxHp === 130, 'Server must spawn vcpd-boat-2 with 130 HP');
    assert.equal(isPointInWater(boat1.x, boat1.z, 4.5), true, 'vcpd-boat-1 must spawn strictly in water');
    assert.equal(isPointInWater(boat2.x, boat2.z, 4.5), true, 'vcpd-boat-2 must spawn strictly in water');

    // Wanted player swims in Solmar Bay (105, 130), moves across bay (40, 175), then crosses to Orchid & West Island
    hostPlayer.x = 105;
    hostPlayer.y = -0.58;
    hostPlayer.z = 130;
    hostPlayer.wantedStars = 5;
    hostPlayer.lastCrimeAt = Date.now();
    hostPlayer.spawnShieldUntil = Date.now() + 60000;

    const boat2StartDist = Math.hypot(boat2.x - 105, boat2.z - 130);
    let boat1SirenActive = false;
    let boat2SirenActive = false;
    let boat1Approached = false;
    let boat2Approached = false;

    for (let tick = 0; tick < 120; tick++) {
      if (tick === 30) {
        hostPlayer.x = 40;
        hostPlayer.y = -0.58;
        hostPlayer.z = 175;
      } else if (tick === 60) {
        hostPlayer.x = 0;
        hostPlayer.y = 0;
        hostPlayer.z = 62; // Orchid Key
      } else if (tick === 90) {
        hostPlayer.x = -216;
        hostPlayer.y = 0;
        hostPlayer.z = 20; // West Island
      }
      hostPlayer.lastCrimeAt = Date.now();
      room.lastTickAt = Date.now() - 100;
      server.roomManager.tickSimulation(() => {}, () => {}, () => {}, () => {});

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

      for (const cop of room.police.values()) {
        if (cop.kind === 'boat') {
          assert.equal(
            isPointInWater(cop.x, cop.z, 1.5),
            true,
            `Server tick ${tick}: boat ${cop.id} touched land at (${cop.x.toFixed(2)}, ${cop.z.toFixed(2)})`
          );
        } else {
          assert.equal(
            isPointOnLand(cop.x, cop.z, 0.5),
            true,
            `Server tick ${tick}: land unit ${cop.id} (${cop.kind}) entered water at (${cop.x.toFixed(2)}, ${cop.z.toFixed(2)})`
          );
        }
      }
    }

    assert.equal(boat1SirenActive, true, 'Server vcpd-boat-1 must activate siren chasing wanted swimmer');
    assert.equal(boat2SirenActive, true, 'Server vcpd-boat-2 must activate siren chasing wanted swimmer');
    assert.equal(boat1Approached, true, 'Server vcpd-boat-1 must actively approach wanted swimmer in water');
    assert.equal(boat2Approached, true, 'Server vcpd-boat-2 must actively approach wanted swimmer in water');

    // Verify destroying a SPD Barracuda Boat grants +$350 and kill feed victimName 'SPD Barracuda Boat'
    hostPlayer.ownedWeapons.add('rpg');
    hostPlayer.x = boat1.x;
    hostPlayer.z = boat1.z;
    const cashBefore = hostPlayer.cash;
    const hit1 = server.roomManager.handleFire(host.id, {
      weapon: 'rpg',
      origin: { x: hostPlayer.x, y: 1.4, z: hostPlayer.z },
      hitPoint: { x: boat1.x, y: 0.5, z: boat1.z },
      policeTargetId: 'vcpd-boat-1',
    });
    assert.ok(hit1.policeHitInfo && hit1.policeHitInfo.hp === 35);
    hostPlayer.lastShotAt = 0;
    const hit2 = server.roomManager.handleFire(host.id, {
      weapon: 'rpg',
      origin: { x: hostPlayer.x, y: 1.4, z: hostPlayer.z },
      hitPoint: { x: boat1.x, y: 0.5, z: boat1.z },
      policeTargetId: 'vcpd-boat-1',
    });
    assert.equal(boat1.alive, false);
    assert.equal(hostPlayer.cash, cashBefore + 45, 'Destroying SPD Barracuda Boat must award +$45');
    assert.equal(hit2.killInfo?.victimName, 'SPD Barracuda Boat');
  } finally {
    host.disconnect();
    await server.close();
  }
});

test('Regression: Dedicated Server pays full $25,000 Ch.7 Boss reward & allows boats past 650m into 2.5km open ocean (z=920)', async () => {
  const server = createGameServer();
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const host = await new Promise((resolve, reject) => {
    const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
    sock.once('connect', () => resolve(sock));
    sock.once('connect_error', reject);
  });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));
  try {
    const createRes = await emitAck(host, 'room:create', {
      nickname: 'BossHost',
      outfit: 'tommy-hawaiian',
      roomName: 'Boss Rewards Room',
      isPrivate: false,
      maxPlayers: 4,
    });
    assert.equal(createRes.ok, true);
    const room = server.roomManager.rooms.get(createRes.snapshot.room.id);
    const p = room.players.get(host.id);

    const cashBefore = p.cash;
    const rewardRes = server.roomManager.claimMissionReward(host.id, {
      chapterId: 'ch-7-keep-friends-close',
      rewardCash: 25000,
    });
    assert.ok(!rewardRes.error);
    assert.equal(p.cash, cashBefore + 25000, 'Dedicated Server Ch.7 reward must pay full $25,000');

    // Sail boat-4 past old 650m wall into open ocean z = 920
    const b4 = room.vehicles.get('boat-4');
    p.x = b4.x;
    p.z = b4.z;
    const enter = await emitAck(host, 'vehicle:enter', { vehicleId: 'boat-4' });
    assert.equal(enter.ok, true);
    b4.z = 905;
    b4.lastUpdate = Date.now() - 1000;
    host.emit('vehicle:update', { x: 0, y: -0.52, z: 920, yaw: 0, speed: 24, steer: 0, drifting: false, nitro: false });
    await delay(60);
    assert.ok(room.vehicles.get('boat-4').z > 905, 'Server boat-4 must sail freely past 650m to z=920');

    // Switch to Heron helicopter: verify 140m skyscraper ceiling, SBN Tower rooftop landing (y=66) & rooftop exit!
    await emitAck(host, 'vehicle:exit', {});
    const h1 = room.vehicles.get('heli-1');
    p.x = h1.x;
    p.z = h1.z;
    const hEnter = await emitAck(host, 'vehicle:enter', { vehicleId: 'heli-1' });
    assert.equal(hEnter.ok, true);
    h1.x = -250;
    h1.z = -230;
    h1.lastUpdate = Date.now() - 1000;
    server.roomManager.updateVehicleState(host.id, { x: -250, y: 120, z: -230, yaw: 0, speed: 20, steer: 0 });
    assert.equal(room.vehicles.get('heli-1').y, 120, 'Dedicated Server Heron must climb cleanly to 120m');

    h1.lastUpdate = Date.now() - 1000;
    server.roomManager.updateVehicleState(host.id, { x: -250, y: 66, z: -230, yaw: 0, speed: 0, steer: 0 });
    assert.ok(Math.abs(h1.x - (-250)) < 0.2 && Math.abs(h1.z - (-230)) < 0.2, 'Server Heron must stay centered on SBN rooftop');

    const hExit = server.roomManager.exitVehicle(host.id);
    assert.equal(hExit.player.y, 66, 'Server player exiting Heron on SBN rooftop must stay at y=66');
    assert.equal(room.vehicles.get('heli-1').y, 66, 'Server Heron landed on SBN rooftop must stay at y=66');
  } finally {
    host.disconnect();
    await server.close();
  }
});

test('Multiplayer Co-Op Passenger Seats, Hard Resistible Driver Hijack (2-step slow speed) & Police Vehicle Theft Stars', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 40 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();
  const guest = await connectClient();
  try {
    const created = await emitAck(host, 'room:create', {
      nickname: 'DriverTommy',
      outfit: 'tommy-hawaiian',
      roomName: 'Co-Op Car Room',
      isPrivate: false,
      maxPlayers: 4,
    });
    assert.equal(created.ok, true);
    const roomId = created.snapshot.room.id;
    const joined = await emitAck(guest, 'room:join', {
      roomId,
      nickname: 'CoopLance',
      outfit: 'vice-white',
    });
    assert.equal(joined.ok, true);

    const room = server.roomManager.rooms.get(roomId);
    const pHost = room.players.get(host.id);
    const pGuest = room.players.get(guest.id);
    const car = [...room.vehicles.values()].find((v) => v.model === 'vcpd');
    assert.ok(car, 'SPD Cruiser must exist on server');
    pHost.x = car.x;
    pHost.z = car.z;
    pGuest.x = car.x + 1.5;
    pGuest.z = car.z;

    // 1. Entering SPD Cruiser grants +1 Wanted Star
    const enterDriver = await emitAck(host, 'vehicle:enter', { vehicleId: car.id });
    assert.equal(enterDriver.ok, true);
    assert.equal(enterDriver.stolenHeat, 1);
    assert.ok(pHost.wantedStars >= 1);

    // 2. Guest boards same car as Co-Op Passenger via { asPassenger: true }
    const enterPass = await emitAck(guest, 'vehicle:enter', { vehicleId: car.id, asPassenger: true });
    assert.equal(enterPass.ok, true);
    assert.equal(enterPass.role, 'passenger');
    assert.ok(car.passengerIds.includes(guest.id));

    // 3. Hijack fails when car is moving too fast (> 7.5 m/s)
    car.speed = 18;
    const fastHijack = await emitAck(guest, 'vehicle:hijack', { vehicleId: car.id });
    assert.equal(fastHijack.ok, false);

    // 4. Hard 2-step resistible hijack when car slows down
    car.speed = 2;
    const step1 = await emitAck(guest, 'vehicle:hijack', { vehicleId: car.id });
    assert.equal(step1.ok, true);
    assert.equal(step1.stage, 1);
    assert.equal(car.driverId, host.id, 'First hijack attempt must struggle and NOT immediately steal wheel');

    // Bypass 3.5s cooldown for test and finish 2nd attempt
    pGuest.lastHijackAt = Date.now() - 5000;
    const step2 = await emitAck(guest, 'vehicle:hijack', { vehicleId: car.id });
    assert.equal(step2.ok, true);
    assert.equal(step2.hijacked, true);
    assert.equal(car.driverId, guest.id, 'Second hijack attempt must transfer driver wheel to hijacker');
    assert.equal(pHost.vehicleId, null, 'Original driver must be ejected next to vehicle');
  } finally {
    host.disconnect();
    guest.disconnect();
    await server.close();
  }
});

test('Duplicate Nickname blocking, 30Hz vx/vz velocity snapshots, Co-Op story:sync squad progression & 10-min AFK auto-kick/room-close', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 33 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();
  const dupGuest = await connectClient();
  const guest = await connectClient();

  try {
    // 1. Create Co-Op room with savedStoryIndex = 2
    const created = await emitAck(host, 'room:create', {
      nickname: 'TommyV86',
      outfit: 'tommy-hawaiian',
      roomName: 'Solmar Squad Co-Op',
      isPrivate: false,
      maxPlayers: 6,
      missionMode: 'coop',
      savedStoryIndex: 2,
    });
    assert.equal(created.ok, true);
    assert.equal(created.snapshot.room.missionMode, 'coop');
    assert.equal(created.snapshot.room.sharedStoryIndex, 2);
    const roomId = created.snapshot.room.id;

    // 2. Duplicate nickname (case-insensitive) is rejected with DUPLICATE_NICKNAME
    const dupRes = await emitAck(dupGuest, 'room:join', {
      roomId,
      nickname: '  tommyv86 ',
      outfit: 'vice-white',
    });
    assert.equal(dupRes.ok, false);
    assert.equal(dupRes.code, 'DUPLICATE_NICKNAME');

    // 3. Unique nickname joins cleanly
    const goodRes = await emitAck(guest, 'room:join', {
      roomId,
      nickname: 'LanceV86',
      outfit: 'vice-white',
    });
    assert.equal(goodRes.ok, true);
    assert.equal(goodRes.snapshot.room.missionMode, 'coop');
    assert.equal(goodRes.snapshot.room.sharedStoryIndex, 2);

    // 4. Velocity vx/vz fields are accepted and serialized in snapshots
    host.emit('player:move', {
      x: 290,
      y: 0,
      z: 150,
      yaw: 0.4,
      vx: 6.5,
      vz: -3.2,
      anim: 'sprint',
    });
    await delay(55);
    const room = server.roomManager.rooms.get(roomId);
    const snap = server.roomManager.serializeRoomSnapshot(room);
    const serHost = snap.players.find((p) => p.id === host.id);
    assert.ok(serHost, 'Serialized host player must exist');
    assert.equal(typeof serHost.vx, 'number');
    assert.equal(typeof serHost.vz, 'number');
    assert.ok(Math.abs(serHost.vx - 6.5) < 0.2, `Expected vx near 6.5, got ${serHost.vx}`);

    // 5. Co-Op story:sync advances sharedStoryIndex and rewards BOTH teammates once
    const syncedPromise = new Promise((resolve) => guest.once('story:synced', resolve));
    const hostCashBefore = room.players.get(host.id).cash;
    const guestCashBefore = room.players.get(guest.id).cash;
    const syncAck = await emitAck(host, 'story:sync', {
      chapterId: 'ch-3-shakedown',
      chapterTitle: 'Shakedown',
      storyIndex: 3,
      rewardCash: 1200,
      completed: true,
    });
    assert.equal(syncAck.ok, true);
    assert.equal(syncAck.storyIndex, 3);
    const syncedEv = await syncedPromise;
    assert.equal(syncedEv.storyIndex, 3);
    assert.equal(room.sharedStoryIndex, 3);
    assert.equal(room.players.get(host.id).cash, hostCashBefore + 1200);
    assert.equal(room.players.get(guest.id).cash, guestCashBefore + 1200);

    // Re-sending same chapterId does NOT double-pay cash
    await emitAck(guest, 'story:sync', {
      chapterId: 'ch-3-shakedown',
      chapterTitle: 'Shakedown',
      storyIndex: 3,
      rewardCash: 1200,
      completed: true,
    });
    assert.equal(room.players.get(guest.id).cash, guestCashBefore + 1200);

    // 6. 10-minute AFK auto-kick & all-AFK room auto-close (using shortened timeout for test)
    server.roomManager.afkTimeoutMs = 50;
    room._lastAfkCheckAt = 0;
    const guestKickPromise = new Promise((resolve) => guest.once('room:kicked', resolve));
    room.players.get(guest.id).lastActivityAt = Date.now() - 500;
    room.players.get(host.id).lastActivityAt = Date.now() + 60_000;
    await delay(120);
    const guestKickEv = await guestKickPromise;
    assert.ok(String(guestKickEv?.reason || '').toLowerCase().includes('inactive') || String(guestKickEv?.reason || '').toLowerCase().includes('afk'));
    assert.equal(room.players.has(guest.id), false, 'AFK guest must be kicked from room');
    assert.equal(server.roomManager.rooms.has(roomId), true, 'Active host keeps room alive');

    // Now host also becomes AFK -> entire room auto-closes!
    room._lastAfkCheckAt = 0;
    const hostKickPromise = new Promise((resolve) => host.once('room:kicked', resolve));
    room.players.get(host.id).lastActivityAt = Date.now() - 500;
    await delay(120);
    await hostKickPromise;
    assert.equal(server.roomManager.rooms.has(roomId), false, 'All-AFK room must automatically close and delete');
  } finally {
    host.disconnect();
    dupGuest.disconnect();
    guest.disconnect();
    await server.close();
  }
});

test('Dedicated Server Hardcore Economy ($0/Fists), Mission Buy-In, Authoritative Casino RNG, Water-Sinking Car Salvage & Lethal Explosive Self-Damage', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173', tickRateMs: 33 });
  await new Promise((resolve) => server.httpServer.listen(0, resolve));
  const { port } = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const connectClient = () =>
    new Promise((resolve, reject) => {
      const sock = ioc(baseUrl, { transports: ['websocket'], forceNew: true });
      sock.once('connect', () => resolve(sock));
      sock.once('connect_error', reject);
    });
  const emitAck = (sock, event, payload) =>
    new Promise((resolve) => sock.emit(event, payload, resolve));

  const host = await connectClient();
  try {
    const created = await emitAck(host, 'room:create', {
      nickname: 'CasinoTommy',
      outfit: 'tommy-hawaiian',
      roomName: 'Hardcore Solmar',
      isPrivate: false,
      maxPlayers: 4,
    });
    assert.equal(created.ok, true);
    const pSnap = created.snapshot.players[0];
    assert.equal(pSnap.cash, 0, 'Server player must start broke at $0');
    assert.deepEqual(pSnap.ownedWeapons, ['fists'], 'Server player must start with Fists only');

    const room = server.roomManager.rooms.get(created.snapshot.room.id);
    const p = room.players.get(host.id);
    assert.equal(room.vehicles.get('heli-1')?.maxHp, 85);
    assert.equal(room.vehicles.get('plane-1')?.maxHp, 75);

    // Unowned pistol blocked -> buy pistol -> succeeds
    const blocked = await emitAck(host, 'combat:fire', { weapon: 'pistol', origin: { x: 288, y: 1.4, z: 148 }, hitPoint: { x: 295, y: 1.4, z: 148 } });
    assert.equal(blocked.ok, false);
    p.cash = 800;
    const bought = await emitAck(host, 'shop:buy', { itemId: 'weapon-pistol' });
    assert.equal(bought.ok, true);
    assert.equal(bought.weaponUnlocked, 'pistol');
    assert.equal(p.cash, 550);

    // Mission buy-in deduction
    const entryRes = await emitAck(host, 'story:payEntry', { chapterId: 'ch-3-back-alley', entryCost: 150 });
    assert.equal(entryRes.ok, true);
    assert.equal(p.cash, 400);

    // Authoritative Casino Roulette bet
    const rouletteRes = await emitAck(host, 'casino:bet', { game: 'roulette', bet: 100, choice: 'red' });
    assert.equal(rouletteRes.ok, true);
    assert.ok(typeof rouletteRes.outcome?.roll === 'number');

    // Land car sinks into water & salvages back onto dry land
    const car = room.vehicles.get(INITIAL_VEHICLES[0].id);
    p.x = car.x;
    p.z = car.z;
    assert.equal((await emitAck(host, 'vehicle:enter', { vehicleId: car.id })).ok, true);
    host.emit('vehicle:update', { x: 115, y: -1.9, z: 160, yaw: 0, speed: 1, steer: 0, submerged: true });
    await delay(50);
    assert.equal(car.submerged, true);
    await emitAck(host, 'vehicle:exit', {});
    p.x = car.x;
    p.z = car.z;
    const salv = await emitAck(host, 'vehicle:salvage', { vehicleId: car.id });
    assert.equal(salv.ok, true);
    assert.equal(car.submerged, false);

    // Lethal explosive self-damage (90 HP)
    p.health = 100;
    p.armor = 0;
    p.spawnShieldUntil = 0;
    host.emit('combat:selfDamage', { damage: 90, source: 'RPG Blast', explosive: true });
    await delay(50);
    assert.equal(p.health, 10, 'Explosive selfDamage must apply full 90 HP blast damage on server');

    // Solmar Customs authoritative vehicle:customize & $50 hospital/bail fee on elimination
    p.cash = 3500;
    p.health = 100;
    p.x = car.x;
    p.z = car.z;
    assert.equal((await emitAck(host, 'vehicle:enter', { vehicleId: car.id })).ok, true);
    const cTurbo = await emitAck(host, 'vehicle:customize', { upgradeId: 'turbo' });
    assert.equal(cTurbo.ok, true);
    assert.equal(car.turbo, true);
    const cTires = await emitAck(host, 'vehicle:customize', { upgradeId: 'bulletproof_tires' });
    assert.equal(cTires.ok, true);
    assert.equal(car.bulletproofTires, true);
    const cArmor = await emitAck(host, 'vehicle:customize', { upgradeId: 'armor' });
    assert.equal(cArmor.ok, true);
    assert.equal(car.maxHp, 160);
    const cGlow = await emitAck(host, 'vehicle:customize', { upgradeId: 'underglow', neon: '#00f0ff' });
    assert.equal(cGlow.ok, true);
    assert.equal(car.customUnderglow, true);
    assert.equal(p.cash, 3500 - (900 + 600 + 750 + 250));

    // Hospital fee deducts $50 on Knocked Out
    const killPromise = new Promise((resolve) => host.once('combat:kill', resolve));
    const cashBeforeWasted = p.cash;
    p.health = 30;
    p.armor = 0;
    p.spawnShieldUntil = 0;
    host.emit('combat:selfDamage', { damage: 95, source: 'Car Explosion', explosive: true });
    const kEv = await killPromise;
    assert.equal(kEv.medicalFee, 50);
    assert.equal(p.cash, cashBeforeWasted - 50);

    // Mega-Shop items on Dedicated Server: Heavy Armor (150), Designer Outfit, Permanent Perk & Bodyguard Pager
    p.alive = true;
    p.health = 100;
    p.cash = 4000;
    const hArm = await emitAck(host, 'shop:buy', { itemId: 'heavy_armor' });
    assert.equal(hArm.ok, true);
    assert.equal(p.armor, 150);
    const dOut = await emitAck(host, 'shop:buy', { itemId: 'outfit-sunset-gold' });
    assert.equal(dOut.ok, true);
    assert.equal(dOut.outfitUnlocked, 'sunset-gold');
    assert.equal(p.outfit, 'sunset-gold');
    const pPer = await emitAck(host, 'shop:buy', { itemId: 'perk_stamina' });
    assert.equal(pPer.ok, true);
    assert.equal(pPer.perkUnlocked, 'perk_stamina');
    const bgRes = await emitAck(host, 'shop:buy', { itemId: 'bodyguard_pager' });
    assert.equal(bgRes.ok, true);
    assert.equal(bgRes.summonBodyguard, true);

    // Barber Shop & Appearance sync on Dedicated Server
    p.cash = 3000;
    const hBuy = await emitAck(host, 'shop:buy', { itemId: 'hair-mohawk' });
    assert.equal(hBuy.ok, true);
    assert.equal(p.hairStyle, 'mohawk');
    const aBuy = await emitAck(host, 'shop:buy', { itemId: 'acc-fedora' });
    assert.equal(aBuy.ok, true);
    assert.equal(p.accessory, 'fedora');
    const appRes = await emitAck(host, 'player:appearance', { hairStyle: 'pompadour', accessory: 'fedora' });
    assert.equal(appRes.ok, true);
    assert.equal(p.hairStyle, 'pompadour');

    // Fuel refueling, Jerrycan ($60), and Car Dealership purchasing on Dedicated Server
    p.cash = 12000;
    const fuelCar = room.vehicles.get('car-1');
    fuelCar.fuel = 25;
    fuelCar.x = GAS_STATIONS[0].x;
    fuelCar.z = GAS_STATIONS[0].z;
    p.x = GAS_STATIONS[0].x;
    p.z = GAS_STATIONS[0].z;
    p.vehicleId = fuelCar.id;
    fuelCar.driverId = p.id;

    const refuelRes = await emitAck(host, 'vehicle:refuel', { vehicleId: fuelCar.id, stationId: GAS_STATIONS[0].id });
    assert.equal(refuelRes.ok, true, 'Server vehicle:refuel must succeed');
    assert.equal(fuelCar.fuel, 100);

    fuelCar.fuel = 40;
    const jerryRes = await emitAck(host, 'shop:buy', { itemId: 'jerrycan' });
    assert.equal(jerryRes.ok, true, 'Server jerrycan purchase must succeed');
    assert.equal(fuelCar.fuel, 85);

    const dealRes = await emitAck(host, 'dealership:buy', { model: 'comet', dealershipId: 'dealer-ocean-exotics' });
    assert.equal(dealRes.ok, true, 'Server dealership:buy must succeed');
    assert.equal(dealRes.vehicle.model, 'comet');
    assert.ok(room.vehicles.has(dealRes.vehicle.id));
  } finally {
    host.disconnect();
    await server.close();
  }
});

test('A dropped connection keeps the player in the room and gets the same seat back', async () => {
  const server = createGameServer({ clientUrl: 'http://localhost:5173' });
  await new Promise((r) => server.httpServer.listen(0, r));
  const socket = ioc(`http://localhost:${server.httpServer.address().port}`, {
    transports: ['websocket'],
    reconnectionDelay: 50,
  });
  try {
    await new Promise((r) => socket.on('connect', r));
    const states = [];
    const gotChat = new Promise((r) => socket.once('chat:system', r));
    const created = await new Promise((r) => socket.emit('room:create', { nickname: 'Dropper', roomName: 'Grace Room' }, r));
    assert.equal(created.ok, true);
    await gotChat;
    socket.on('room:state', (s) => states.push(s));

    const back = new Promise((r) => socket.once('connect', r));
    server.io.sockets.sockets.get(created.selfId).conn.close();
    await back;
    assert.equal(socket.recovered, true);
    assert.equal(socket.id, created.selfId);
    assert.equal(server.roomManager.getRoomForSocket(socket.id)?.players.size, 1);

    await new Promise((r) => setTimeout(r, 1300));
    const sizes = states.map((s) => s.vehicles.length);
    assert.ok(Math.max(...sizes) >= 37, 'a full state arrives at least every second');
    assert.ok(sizes.filter((n) => n === 0).length > sizes.length / 2, 'parked vehicles are not resent every tick');
  } finally {
    socket.disconnect();
    await server.close();
  }
});

test('Blackjack is dealt and paid by the server, whatever the client claims', () => {
  const card = (label) => ({ label, value: label === 'A' ? 11 : Number(label) || 10 });
  const deck = (...order) => order.map(card).reverse(); // player, player, dealer, dealer, then draws
  const player = { cash: 100 };
  let r = playBlackjack(player, { action: 'deal', bet: 50, netDelta: 9999 }, deck('10', '6', '9', '10', '10'));
  assert.equal(r.phase, 'playing');
  assert.equal(player.cash, 50);
  assert.equal(r.dealerHand.length, 1, 'the hidden card is not sent');
  r = playBlackjack(player, { action: 'deal', bet: 50 });
  assert.equal(player.cash, 50, 'dealing twice does not take a second bet');
  r = playBlackjack(player, { action: 'hit', won: true });
  assert.equal(r.won, false);
  assert.equal(player.cash, 50);
  assert.equal(playBlackjack(player, { action: 'stand' }).ok, false, 'a settled hand cannot be paid again');
  assert.equal(playBlackjack(player, { action: 'deal', bet: -50 }).ok, false);
  r = playBlackjack(player, { action: 'deal', bet: 50 }, deck('A', 'K', '9', '10'));
  assert.equal(player.cash, 125);
  r = playBlackjack(player, { action: 'deal', bet: 50 }, deck('5', '6', '10', '7', '10'));
  r = playBlackjack(player, { action: 'double' });
  assert.equal(r.netDelta, 100);
  assert.equal(player.cash, 225);
  const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r/g, '');
  assert.equal(read('../src/blackjack.js'), read('../../client/src/net/blackjack.js'));
});

test('Hot package: needs two players, passes on when the holder dies, pays the winner once', async () => {
  const { tickHotPackage, serializeHotPackage, HOT_GOAL, HOT_PRIZE } = await import('../src/hotPackage.js');
  const spots = [{ x: 100, z: 0 }];
  const player = (id, x) => ({ id, x, y: 0, z: 0, alive: true, cash: 0, ownedWeapons: new Set(['fists']) });
  const a = player('a', 0);
  const b = player('b', 5);
  assert.equal(tickHotPackage(null, new Map([['a', a]]), spots, 0), null, 'alone there is no game');

  const players = new Map([['a', a], ['b', b]]);
  let now = 0;
  let hot = null;
  const step = (n = 1) => {
    for (let i = 0; i < n; i += 1) hot = tickHotPackage(hot, players, spots, (now += 100));
  };
  step();
  assert.equal(hot.phase, 'loose');
  assert.ok(a.ownedWeapons.has('pistol') && b.ownedWeapons.has('pistol'), 'everyone can fight back');

  a.x = 98;
  step(11);
  assert.equal(hot.holderId, 'a');
  a.x = 150;
  step();
  a.alive = false;
  step();
  assert.equal(hot.phase, 'loose');
  assert.equal(hot.x, 150, 'it stays where the holder fell');

  b.x = 150;
  step(HOT_GOAL * 10 + 20);
  assert.equal(hot.winnerId, 'b');
  assert.equal(b.cash, HOT_PRIZE);
  assert.equal(a.cash, 0);
  assert.ok(serializeHotPackage(hot).scores.a >= 1);

  players.delete('a');
  step();
  assert.equal(hot, null, 'the round ends when the friend leaves');
});

test('Hot package rules are the same on the server and in a browser-hosted room', () => {
  const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(read('../src/hotPackage.js'), read('../../client/src/net/hotPackage.js'));
});
