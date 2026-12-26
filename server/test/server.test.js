import test from 'node:test';
import assert from 'node:assert/strict';
import { io as ioc } from 'socket.io-client';
import { createGameServer } from '../src/index.js';
import { hashPassword, verifyPassword, clampMaxPlayers } from '../src/security.js';
import { resolveCircleWorldCollision, BUILDING_AABBS, INITIAL_VEHICLES } from '../src/worldData.js';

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

test('End-to-end multiplayer: lobby, vehicles enter/drive/exit, combat kill & 3s respawn, Host kick', async () => {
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
    // 1. Private room creation & password verification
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

    // 2. Vehicle Enter / Sync / Reject occupied / Exit
    const car = created.snapshot.vehicles[0];
    // Move host next to car-1
    const room = server.roomManager.rooms.get(roomId);
    const hostPlayer = room.players.get(host.id);
    const guestPlayer = room.players.get(guest.id);
    hostPlayer.x = car.x - 1.5;
    hostPlayer.z = car.z;
    guestPlayer.x = car.x + 1.5;
    guestPlayer.z = car.z;

    const enterRes = await emitAck(host, 'vehicle:enter', { vehicleId: car.id });
    assert.equal(enterRes.ok, true);
    assert.equal(enterRes.vehicle.driverId, host.id);

    // Guest cannot steal occupied car
    const stealRes = await emitAck(guest, 'vehicle:enter', { vehicleId: car.id });
    assert.equal(stealRes.ok, false);

    // Host drives slightly forward
    host.emit('vehicle:update', {
      x: car.x,
      z: car.z + 2.0,
      yaw: 0,
      speed: 18,
      steer: 0.2,
      drifting: true,
    });
    await delay(60);
    assert.equal(room.vehicles.get(car.id).drifting, true);

    // Host exits car
    const exitRes = await emitAck(host, 'vehicle:exit', {});
    assert.equal(exitRes.ok, true);
    assert.equal(room.vehicles.get(car.id).driverId, null);

    // 3. Combat: Pistol 25 DMG x 4 hits -> Kill Feed -> 3s automatic respawn
    hostPlayer.x = 30;
    hostPlayer.z = -10;
    guestPlayer.x = 30;
    guestPlayer.z = 5; // 15m away, well within Pistol 70m range

    const killPromise = new Promise((resolve) => host.once('combat:kill', resolve));
    const respawnPromise = new Promise((resolve) => guest.once('player:respawned', resolve));

    for (let i = 0; i < 4; i++) {
      const fireRes = await emitAck(host, 'combat:fire', {
        weapon: 'pistol',
        origin: { x: 30, y: 1.4, z: -10 },
        hitPoint: { x: 30, y: 1.4, z: 5 },
        targetId: guest.id,
      });
      assert.equal(fireRes.ok, true);
      assert.equal(fireRes.hit, true);
      if (i < 3) await delay(310); // respect pistol cooldown
    }

    const killEvent = await killPromise;
    assert.equal(killEvent.killerName, 'TommyV');
    assert.equal(killEvent.victimName, 'LanceV');
    assert.equal(hostPlayer.kills, 1);
    assert.equal(guestPlayer.deaths, 1);
    assert.equal(guestPlayer.alive, false);

    // Wait for 3-second automatic respawn
    const respawnEvent = await respawnPromise;
    assert.equal(respawnEvent.player.id, guest.id);
    assert.equal(respawnEvent.player.health, 100);
    assert.equal(respawnEvent.player.alive, true);

    // 4. Host Kick authorization
    const illegalKick = await emitAck(guest, 'room:kick', { targetId: host.id });
    assert.equal(illegalKick.ok, false);

    const kickedPromise = new Promise((resolve) => guest.once('room:kicked', resolve));
    const kickRes = await emitAck(host, 'room:kick', { targetId: guest.id });
    assert.equal(kickRes.ok, true);
    await kickedPromise;

    // 5. Health check
    const healthRes = await fetch(`${baseUrl}/health`);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.rooms, 1);
  } finally {
    host.disconnect();
    guest.disconnect();
    await server.close();
  }
});
