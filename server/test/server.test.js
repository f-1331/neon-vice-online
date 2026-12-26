import test from 'node:test';
import assert from 'node:assert/strict';
import { io as ioc } from 'socket.io-client';
import { createGameServer } from '../src/index.js';
import { hashPassword, verifyPassword, clampMaxPlayers } from '../src/security.js';
import { resolveCircleWorldCollision, BUILDING_AABBS, INITIAL_VEHICLES, PAY_N_SPRAY, SAFE_SPAWNS } from '../src/worldData.js';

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

test('World collision pushes player out of Ocean View Hotel AABB', () => {
  const hotel = BUILDING_AABBS.find((b) => b.id === 'od-3');
  assert.ok(hotel);
  const res = resolveCircleWorldCollision(hotel.maxX - 0.1, (hotel.minZ + hotel.maxZ) / 2, 0.55);
  assert.ok(res.x >= hotel.maxX + 0.54, `Expected x >= ${hotel.maxX + 0.54}, got ${res.x}`);
});

test('Initial vehicles spawn cleanly outside building AABBs', () => {
  assert.ok(INITIAL_VEHICLES.length >= 8 && INITIAL_VEHICLES.length <= 12);
  for (const v of INITIAL_VEHICLES) {
    const resolved = resolveCircleWorldCollision(v.x, v.z, 1.85);
    const drift = Math.hypot(resolved.x - v.x, resolved.z - v.z);
    assert.ok(drift < 0.05, `Vehicle ${v.id} overlaps a building (offset ${drift})`);
  }
});

test('End-to-end multiplayer: lobby, vehicles, combat + armor + 3s respawn, VCPD Police, Pay n Spray, Shop & Host kick', async () => {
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
      nickname: 'TommyV',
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

    // 3. Combat: Spawn Shield + Armor (25) + Health (100) -> 5 Pistol hits -> Wanted Stars -> 3s Respawn
    hostPlayer.x = 30;
    hostPlayer.z = -10;
    guestPlayer.x = 30;
    guestPlayer.z = 5;
    guestPlayer.spawnShieldUntil = 0; // expire 2s spawn shield for test

    const killPromise = new Promise((resolve) => host.once('combat:kill', resolve));
    const respawnPromise = new Promise((resolve) => guest.once('player:respawned', resolve));

    for (let i = 0; i < 5; i++) {
      const fireRes = await emitAck(host, 'combat:fire', {
        weapon: 'pistol',
        origin: { x: 30, y: 1.4, z: -10 },
        hitPoint: { x: 30, y: 1.4, z: 5 },
        targetId: guest.id,
      });
      assert.equal(fireRes.ok, true);
      assert.equal(fireRes.hit, true);
      if (i < 4) await delay(310);
    }

    const killEvent = await killPromise;
    assert.equal(killEvent.killerName, 'TommyV');
    assert.equal(killEvent.victimName, 'LanceV');
    assert.ok(hostPlayer.wantedStars >= 1, 'Expected shooter to receive Wanted Stars');

    // 4. Pay 'n' Spray clears Wanted Stars
    hostPlayer.x = PAY_N_SPRAY.x;
    hostPlayer.z = PAY_N_SPRAY.z;
    const sprayRes = await emitAck(host, 'world:payNSpray', {});
    assert.equal(sprayRes.ok, true);
    assert.equal(sprayRes.clearedHeat, true);
    assert.equal(hostPlayer.wantedStars, 0);

    // 5. Vice Shop purchase (Armor Vest $300)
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

test('Vehicle HP: combat damage, Pay n Spray repair, 0 HP driver ejection & 8s home-spawn respawn', async () => {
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
      nickname: 'TommyV',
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

    // Position host near car and shoot it once with pistol (25 dmg)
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

    // Guest enters damaged car and uses Pay 'n' Spray -> restores vehicle.hp to 100
    guestPlayer.x = car.x + 1.5;
    guestPlayer.z = car.z;
    const enterRes = await emitAck(guest, 'vehicle:enter', { vehicleId: car.id });
    assert.equal(enterRes.ok, true);
    assert.equal(enterRes.vehicle.hp, 75);

    car.x = PAY_N_SPRAY.x;
    car.z = PAY_N_SPRAY.z;
    guestPlayer.x = PAY_N_SPRAY.x;
    guestPlayer.z = PAY_N_SPRAY.z;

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

test('Killstreak 3 assigns $500 Vice Bounty and awards bountyClaimed bonus to killer', async () => {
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
      nickname: 'TommyV',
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

    hostPlayer.x = 30;
    hostPlayer.z = -10;
    guestPlayer.x = 30;
    guestPlayer.z = 2;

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
    assert.equal(hostPlayer.bounty, 500);
    const serializedHost = server.roomManager.serializePlayer(hostPlayer);
    assert.equal(serializedHost.killstreak, 3);
    assert.equal(serializedHost.bounty, 500);

    // Guest revives and eliminates Host -> claims $500 bounty + $350 base kill cash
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
    assert.equal(bountyKillEvt.bountyClaimed, 500);
    assert.equal(guestPlayer.cash, guestCashBefore + 350 + 500);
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
      nickname: 'TommyV',
      outfit: 'tommy-hawaiian',
      roomName: 'Vice Lounge',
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
    assert.ok(guestSys[1].text.includes('TommyV'));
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
    const msgRes = await emitAck(host, 'chat:send', { text: 'Welcome to Vice City!' });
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
