import test from 'node:test';
import assert from 'node:assert/strict';
import { P2PHostSocket } from '../src/net/PeerMultiplayerBridge.js';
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
