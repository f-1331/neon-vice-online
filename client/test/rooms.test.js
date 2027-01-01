import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { P2PClientSocket, P2PHostSocket } from '../src/net/PeerMultiplayerBridge.js';
import { LocalSoloSocket } from '../src/net/LocalGameBridge.js';
import { STORY_CHAPTERS } from '../src/config/storyMissions.js';
import { BUILDING_AABBS } from '../src/config/worldData.js';

globalThis.fetch = async () => ({ ok: true });

const fakeConn = (peer) => {
  const handlers = {};
  return {
    peer,
    open: true,
    sent: [],
    send(m) { this.sent.push(m); },
    on(e, fn) { (handlers[e] ||= []).push(fn); },
    fire(e, x) { handlers[e]?.forEach((fn) => fn(x)); },
    close() { this.open = false; },
  };
};

const room = (t, options = {}) => {
  const host = new P2PHostSocket({ nickname: 'Alfa', roomName: 'Test city', ...options });
  t.after(() => host.destroy());
  return host;
};
const join = (host, id, hello = {}) => {
  const conn = fakeConn(id);
  host._handleIncomingConnection(conn, { nickname: id, ...hello });
  return conn;
};
const act = (host, id, event, payload) => {
  let res;
  host._handleAction(id, event, payload, (r) => { res = r; });
  return res;
};

test('A friend is paid for every real reward, with bonuses, and nothing for made-up ones', (t) => {
  const host = room(t);
  join(host, 'beta');
  const beta = host.players.get('beta');
  const pay = (chapterId, rewardCash) => {
    const before = beta.cash;
    act(host, 'beta', 'story:reward', { chapterId, rewardCash });
    return beta.cash - before;
  };
  for (const c of STORY_CHAPTERS) {
    const full = Math.round(c.rewardCash * 1.5 * 1.25);
    assert.equal(pay(c.id, full), full, c.id);
  }
  for (const [id, cash] of [
    ['payphone-hit-a-1', 75], ['sidejob-vigilante-a-6', 60], ['sidejob-courier-a-9', 24], ['sidejob-taxi-a-9', 47],
    ['egg-chocolate', 200], ['rampage-rampage-south-keys-a', 128], ['race-x-a', 175], ['combo-ko-a', 9],
    ['stunt-a-1', 15], ['pkg-01', 10], ['stunt-ped-a-1', 15], ['empire-income-a', 590], ['combo-3-1', 9],
    ['vcpd-air1-1', 250], ['combo-challenge-ch_climb-a', 41],
  ]) {
    assert.equal(pay(id, cash), cash, id);
  }
  for (const id of ['a1', 'ch-99-fake', 'egg-fake', 'pkg-999']) assert.equal(pay(id, 25000), 0, id);
  assert.ok(pay('egg-shark', 25000) <= 200);
  let flood = 0;
  for (let i = 0; i < 100; i += 1) flood += pay(`race-flood-${i}`, 600);
  assert.ok(flood <= 4000, `flood paid ${flood}`);
});

test('A friend finishes only the mission the room is on', (t) => {
  const host = room(t);
  join(host, 'beta');
  const sync = (chapterId, storyIndex) =>
    act(host, 'beta', 'story:sync', { chapterId, storyIndex, completed: true, rewardCash: 25000 });
  assert.equal(sync('junk', 8).ok, false);
  assert.equal(sync(STORY_CHAPTERS[3].id, 8).ok, false);
  assert.equal(host.roomMeta.sharedStoryIndex, 0);

  assert.equal(sync(STORY_CHAPTERS[0].id, 8).storyIndex, 1, 'the claimed index is ignored');
  assert.equal(host.players.get(host.id).cash, Math.round(STORY_CHAPTERS[0].rewardCash * 1.875));
  assert.equal(sync(STORY_CHAPTERS[1].id, 2).ok, false, 'not two missions within seconds');
  host.lastGuestChapterAt = 0;
  assert.equal(sync(STORY_CHAPTERS[1].id, 2).storyIndex, 2);
});

test('Friends who share the host\'s saved progress still move the room on', (t) => {
  globalThis.localStorage = {
    getItem: () => JSON.stringify({ completedChapters: STORY_CHAPTERS.slice(0, 3).map((c) => c.id) }),
    setItem() {},
  };
  t.after(() => delete globalThis.localStorage);
  const host = room(t);
  join(host, 'beta');
  const sync = (i) => act(host, 'beta', 'story:sync', { chapterId: STORY_CHAPTERS[i].id, completed: true, rewardCash: 100 });
  assert.equal(sync(5).ok, false);
  assert.equal(sync(3).storyIndex, 4);
});

test('A friend\'s shots need a real distance and a real rate; headshots count double', (t) => {
  const host = room(t);
  join(host, 'beta');
  join(host, 'gama');
  const beta = host.players.get('beta');
  const gama = host.players.get('gama');
  Object.assign(beta, { x: 0, z: 0 });
  Object.assign(gama, { x: 500, z: 0, armor: 0, spawnShieldUntil: 0 });
  assert.equal(act(host, 'beta', 'combat:fire', { weapon: 'fists', targetId: 'gama' }).hit, false);
  assert.equal(gama.health, 100);

  gama.x = 2;
  beta.ownedWeapons.add('pistol');
  act(host, 'beta', 'combat:fire', { weapon: 'pistol', targetId: 'gama', headshot: true });
  assert.equal(gama.health, 50);

  gama.health = 100000;
  let hits = 0;
  for (let i = 0; i < 100; i += 1) hits += act(host, 'beta', 'combat:fire', { weapon: 'pistol', targetId: 'gama' }).hit ? 1 : 0;
  assert.ok(hits >= 5 && hits <= 10, `${hits} instant hits`);
});

test('Password guessing is slowed, friends still get in, chat flood is ignored', (t) => {
  const host = room(t, { isPrivate: true, password: 'open sesame' });
  const first = join(host, 'beta', { password: 'open sesame' });
  assert.equal(first.sent[0].ok, true);
  for (let i = 0; i < 10; i += 1) join(host, `x${i}`, { password: `guess${i}` });
  assert.equal(join(host, 'late', { password: 'open sesame' }).sent[0].ok, false);
  host.badPasswordTimes = [];
  assert.equal(join(host, 'late2', { password: 'open sesame' }).sent[0].ok, true);

  let said = 0;
  host.on('chat:message', () => { said += 1; });
  for (let i = 0; i < 50; i += 1) first.fire('data', { type: 'p2p:event', event: 'chat:send', payload: { text: 'hi' } });
  assert.equal(said, 10);
});

test('Police do not shoot through buildings', (t) => {
  const solo = new LocalSoloSocket({ nickname: 'Cover', outfit: 'tommy-hawaiian' });
  t.after(() => solo.destroy());
  const host = room(t);
  const b = BUILDING_AABBS.find((x) => x.maxY > 10 && x.maxX - x.minX < 20 && x.maxZ - x.minZ < 20);
  const z = (b.minZ + b.maxZ) / 2;
  for (const [bridge, player] of [[solo, solo.player], [host, host.players.get(host.id)]]) {
    let shots = 0;
    bridge.on('combat:shot', () => { shots += 1; });
    const cop = [...bridge.police.values()].find((c) => c.kind === 'officer');
    for (const other of bridge.police.values()) if (other !== cop) Object.assign(other, { alive: false, respawnAt: Infinity });
    const run = (x) => {
      shots = 0;
      Object.assign(cop, { x: b.minX - 2, z, lastAttackAt: 0 });
      Object.assign(player, { x, y: 0, z, wantedStars: 3, lastCrimeAt: Date.now(), spawnShieldUntil: 0 });
      bridge._tick();
      return shots;
    };
    assert.equal(run(b.maxX + 2), 0, 'behind the building');
    assert.equal(run(b.minX - 8), 1, 'in the open');
  }
});

test('Only the host\'s own /clear wipes the chat', (t) => {
  const host = room(t);
  const beta = join(host, 'beta', { nickname: 'cleared the chat' });
  const events = [];
  host.on('chat:system', (e) => events.push(e));
  host.on('chat:message', (e) => events.push(e));
  act(host, 'beta', 'chat:send', { text: '/clear', clear: true });
  act(host, 'beta', 'chat:send', { text: 'cleared the chat', clear: true });
  assert.equal([...events, ...beta.sent.map((m) => m.payload)].some((e) => e?.clear), false);
  act(host, host.id, 'chat:send', { text: '/clear' });
  assert.equal(events.at(-1).clear, true);
});

const hmac = (key, text) => createHmac('sha256', key).update(text).digest('hex');
const until = async (done) => {
  for (let i = 0; i < 100 && !done(); i += 1) await new Promise((r) => setTimeout(r, 20));
};
// A friend coming back the way the client does it
const comeBack = async (host, id, seat, key = host.roomKey) => {
  const conn = fakeConn(id);
  host._handleIncomingConnection(conn);
  conn.fire('data', { type: 'p2p:hello', nickname: id, nonce: 'n' });
  await until(() => conn.sent.length);
  conn.fire('data', { type: 'p2p:proof', proof: hmac(key, `guest|${id}|${conn.sent[0].nonce}`), seat });
  await until(() => conn.sent.length > 1);
  return conn.sent[1];
};

test('A leaver\'s progress needs that friend\'s own secret, keeps names unique and expires', async (t) => {
  const host = room(t);
  const first = join(host, 'beta');
  const { seat } = first.sent[0].secrets;
  await until(() => host.seats.has('beta'));
  const other = join(host, 'gama');
  assert.notEqual(other.sent[0].secrets.seat, seat);
  assert.equal(JSON.stringify([other.sent, host.getSnapshot(true), host._secrets()]).includes(seat), false);
  host.players.get('beta').cash = 900;
  first.fire('close');

  assert.equal(join(host, 'beta').sent[0].ok, false, 'a stranger cannot take the id');
  join(host, 'delta', { nickname: 'BETA' });
  assert.equal((await comeBack(host, 'beta', 'guess')).ok, false);
  assert.equal((await comeBack(host, 'beta', seat)).ok, true);
  assert.equal(host.players.get('beta').cash, 900);
  assert.equal(host.players.get('beta').nickname, 'beta 2');

  host._dropPlayer('delta');
  host._dropPlayer('beta');
  host.leftPlayers.get('beta').leftAt -= 11 * 60 * 1000;
  assert.equal((await comeBack(host, 'beta', seat)).ok, true);
  assert.equal(host.players.get('beta').cash, 0, 'too late: a fresh start');
});

test('A leaver keeps the money though the host changed a setting meanwhile', async (t) => {
  const host = room(t);
  const first = join(host, 'beta');
  const { seat } = first.sent[0].secrets;
  await until(() => host.seats.has('beta'));
  host.players.get('beta').cash = 900;
  const oldKey = host.roomKey;
  first.fire('close');
  host.emit('room:updateSettings', { maxPlayers: 6 });
  assert.notEqual(host.roomKey, oldKey);
  assert.equal((await comeBack(host, 'beta', 'guess', oldKey)).ok, false);
  assert.equal((await comeBack(host, 'beta', seat, oldKey)).ok, true);
  assert.equal(host.players.get('beta').cash, 900);
});

test('The invite link gets friends in while strangers have the password locked', (t) => {
  const host = room(t, { isPrivate: true, password: 'open sesame' });
  for (let i = 0; i < 10; i += 1) join(host, `x${i}`, { password: `guess${i}` });
  const client = new P2PClientSocket({ roomCode: host.roomMeta.code.toLowerCase() });
  assert.ok(client.invite.length >= 16);
  assert.equal(client.roomCode, host.roomCode);
  assert.ok(host.roomMeta.code.length <= 24);
  assert.equal(join(host, 'beta', { invite: client.invite }).sent[0].ok, true);
  assert.equal(join(host, 'gama', { invite: 'WRONG' }).sent[0].ok, false);
  assert.equal(host.badPasswordTimes.length, 10);
  assert.equal(new P2PClientSocket({ roomCode: 'abc123' }).roomCode, 'ABC123');

  act(host, host.id, 'room:kick', { targetId: 'beta' });
  assert.equal(join(host, 'beta', { invite: client.invite }).sent[0].ok, false, 'a kick ends the old link');

  // a public room's link stays the plain code, which the server list also knows
  act(host, host.id, 'room:updateSettings', { isPrivate: false });
  assert.equal(host.roomMeta.code, host.roomCode);
  act(host, host.id, 'room:updateSettings', { isPrivate: true });
  assert.ok(host.roomMeta.code.startsWith(`${host.roomCode}-`));
  assert.equal(room(t).roomMeta.code.length, 6);
});

test('A friend cannot jump next to someone and shoot, and honest play is never held back', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const host = room(t);
  join(host, 'beta');
  join(host, 'gama');
  const beta = host.players.get('beta');
  const gama = host.players.get('gama');
  beta.ownedWeapons.add('pistol');
  // open ground well away from the city, so collision leaves positions alone
  Object.assign(beta, { x: 1200, z: 0 });
  let x = beta.x;
  const move = (to, ms = 33) => {
    t.mock.timers.tick(ms);
    act(host, 'beta', 'player:move', { x: (x = to), z: beta.z, yaw: 0 });
    // the guest reads this back when it leaves a vehicle, so it must be where the guest really is
    assert.ok(Math.abs(beta.x - to) < 0.01, `stored ${beta.x}, claimed ${to}`);
  };
  const hits = () => {
    Object.assign(gama, { x: beta.x + 3, z: beta.z, health: 100, armor: 0, spawnShieldUntil: 0 });
    return act(host, 'beta', 'combat:fire', { weapon: 'pistol', targetId: 'gama' }).hit;
  };
  const pause = (ms) => t.mock.timers.tick(ms);
  const jump = () => move(x > 1500 ? x - 400 : x + 400);

  for (let i = 0; i < 60; i += 1) move(x + 2.2);
  assert.equal(hits(), true, 'a plane at full speed');
  pause(2000);
  for (let i = 0; i < 60; i += 1) move(x + 2.2, i ? 0 : 33);
  assert.equal(hits(), true, 'two seconds of it arriving at once after a hiccup');

  jump();
  assert.equal(hits(), false, 'no shooting on arrival');
  pause(2100);
  assert.equal(hits(), true);
  jump();
  jump();
  pause(2100);
  assert.equal(hits(), false, 'a third jump in a row waits longer');
  pause(8000);
  assert.equal(hits(), true);

  pause(60000);
  for (let i = 0, step = x > 1500 ? -10 : 10; i < 40; i += 1) move(x + step, 1);
  assert.equal(hits(), false, 'small steps cannot outrun top speed');

  // a pickup is not taken from the far side of a jump until the pause is over
  pause(60000);
  const pickup = [...host.pickups.values()].find((p) => p.type === 'armor');
  beta.armor = 0;
  Object.assign(beta, { x: pickup.x + 400, z: pickup.z });
  act(host, 'beta', 'player:move', { x: pickup.x, z: pickup.z, yaw: 0 });
  assert.equal(beta.armor, 0);
  pause(2100);
  act(host, 'beta', 'player:move', { x: pickup.x, z: pickup.z, yaw: 0 });
  assert.ok(beta.armor > 0);

  // boarding a far vehicle is a jump too, and driving it is held to the same limit
  pause(60000);
  Object.assign(beta, { x: 1200, z: 0 });
  const boat = host.vehicles.values().next().value;
  Object.assign(boat, { model: 'jetski', x: 1700, z: 300, driverId: null }); // open sea
  assert.equal(act(host, 'beta', 'vehicle:enter', { vehicleId: boat.id }).ok, true);
  assert.equal(hits(), false);
  pause(2100);
  assert.equal(hits(), true);
  const drive = (z) => {
    pause(33);
    act(host, 'beta', 'vehicle:update', { x: boat.x, z, yaw: 0 });
    assert.ok(Math.abs(boat.z - z) < 0.01);
  };
  drive(302);
  assert.equal(hits(), true);
  for (const z of [-200, 300, -300]) drive(z);
  assert.equal(hits(), false);
  const out = act(host, 'beta', 'vehicle:exit', {});
  assert.ok(Math.abs(out.player.z - -300) < 5, `thrown to ${out.player.z}`);
});
