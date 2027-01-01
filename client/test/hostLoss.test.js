import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { P2PClientSocket, P2PHostSocket } from '../src/net/PeerMultiplayerBridge.js';

globalThis.fetch = async () => ({ ok: true });

const prove = (text, key = 'key') => createHmac('sha256', key).update(text).digest('hex');
const settle = () => new Promise((r) => setTimeout(r, 200));
// A busy computer can need longer than that for the proof
const answered = async (conn) => {
  for (let i = 0; i < 50 && !conn.sent.length; i++) await new Promise((r) => setTimeout(r, 100));
};

const fakeConn = (peer) => {
  const handlers = {};
  return {
    peer,
    open: true,
    sent: [],
    send(m) { this.sent.push(m); },
    on(e, fn) { (handlers[e] ||= []).push(fn); },
    fire(e, x) { handlers[e]?.forEach((fn) => fn(x)); },
    close() { if (!this.open) return; this.open = false; this.fire('close'); },
  };
};

// A room with a host and two guests, as the first guest last saw it
const roomState = () => {
  const host = new P2PHostSocket({ nickname: 'Alfa', roomName: 'Test city' });
  host._handleIncomingConnection(fakeConn('beta'), { nickname: 'Beta' });
  host._handleIncomingConnection(fakeConn('gama'), { nickname: 'Gama' });
  const beta = host.players.get('beta');
  beta.cash = 777;
  beta.ownedWeapons.add('uzi');
  beta.completedChapters.add('ch-1');
  const car = [...host.vehicles.values()][0];
  car.driverId = host.id;
  Object.assign(host.players.get(host.id), { vehicleId: car.id, seatRole: 'driver' });
  host.pickups.values().next().value.active = false;
  const state = structuredClone(host.getSnapshot(true));
  state.t -= 3600000; // the old host's clock was an hour behind
  state.players[1].lastActivityAt -= 3600000;
  return { state, carId: car.id };
};

const takeOver = (t, state) => {
  t.mock.method(P2PHostSocket.prototype, '_claimRoomCode', () => {});
  const next = new P2PHostSocket({ nickname: 'Beta', roomName: 'Test city' });
  const seats = { gama: prove('seat', 'gama-seat'), beta: prove('seat', 'beta-seat') };
  next.resume(state, { selfId: 'beta', roomCode: 'ABC123', secrets: { roomKey: 'key', password: 'pw', invite: 'OLDTOKEN', seats }, listeners: new Map() });
  t.after(() => next.destroy());
  return next;
};

test('A guest looks for a new host once when the host goes silent, never while data still arrives', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const guest = new P2PClientSocket({ roomCode: 'ABC123' });
  let recoveries = 0;
  guest._recover = () => { recoveries += 1; };
  guest._watchHost();

  for (let i = 0; i < 20; i += 1) {
    t.mock.timers.tick(2000);
    guest._silentChecks = 0; // what every message from the host does
  }
  t.mock.timers.tick(8000);
  assert.equal(recoveries, 0);
  t.mock.timers.tick(30000);
  assert.equal(recoveries, 1);
});

test('A guest who takes the room over keeps everyone\'s progress and frees the old host\'s car', (t) => {
  const { state, carId } = roomState();
  const next = takeOver(t, state);

  assert.deepEqual([...next.players.keys()], ['beta', 'gama']);
  assert.equal(next.getSnapshot().room.hostId, 'beta');
  const beta = next.players.get('beta');
  assert.equal(beta.cash, 777);
  assert.ok(beta.ownedWeapons.has('uzi') && beta.completedChapters.has('ch-1'));
  assert.ok(Math.abs(Date.now() - beta.lastActivityAt) < 5000, 'times follow the new clock');
  assert.equal(next.vehicles.get(carId).driverId, null);
  assert.equal([...next.pickups.values()].filter((p) => !p.active).length, 1);
  next._tick();
});

test('A returning friend proves membership; strangers and kicked players do not get in', async (t) => {
  const { state } = roomState();
  state.room.isPrivate = true;
  state.players[2].cash = 55;
  const next = takeOver(t, state);
  assert.equal(next.roomMeta.code, 'ABC123-OLDTOKEN', 'links already sent keep working');
  const come = async (peer, hello, key, seat = `${peer}-seat`) => {
    const conn = fakeConn(peer);
    next._handleIncomingConnection(conn);
    conn.fire('data', { type: 'p2p:hello', nickname: 'Gama', ...hello, ...(key && { nonce: 'n' }) });
    await answered(conn);
    if (key) {
      const challenge = conn.sent.shift();
      if (key === next.roomKey) assert.equal(challenge.proof, prove(`host|${peer}|n`, key));
      conn.fire('data', { type: 'p2p:proof', proof: prove(`guest|${peer}|${challenge.nonce}`, key), seat });
      await answered(conn);
    }
    return conn;
  };

  const fake = await come('gama', {}, 'guess');
  assert.equal(fake.sent[0].ok, false);
  assert.equal(JSON.stringify(fake.sent).includes('roomKey'), false);

  // the room key alone does not give another friend's place
  assert.equal((await come('gama', {}, 'key', 'beta-seat')).sent[0].ok, false);
  assert.equal((await come('gama', {}, 'key', null)).sent[0].ok, false);

  const back = await come('gama', {}, 'key');
  assert.equal(back.sent[0].ok, true);
  assert.equal(next.players.get('gama').cash, 55);
  assert.equal(JSON.stringify([back.sent, next.getSnapshot(true)]).includes('gama-seat'), false);

  // reconnects before the old line is noticed as dead
  let again = await come('gama', {}, 'key');
  assert.ok(next.players.has('gama') && next.connections.get('gama') === again);

  // the line was noticed as dead: the same money is waiting on return, for its owner only
  again.close();
  assert.equal(next.players.has('gama'), false);
  assert.equal((await come('gama', {}, 'key', 'guess')).sent[0].ok, false);
  again = await come('gama', {}, 'key');
  assert.equal(next.players.get('gama').cash, 55);

  // a changed password reaches the friends already inside
  next.emit('room:updateSettings', { password: 'new' });
  assert.ok(again.sent.some((m) => m.type === 'p2p:secrets' && m.secrets.password === 'new'));

  next.emit('room:kick', { targetId: 'gama' });
  assert.equal(next.players.has('gama'), false);
  const kicked = await come('gama', {}, 'key');
  assert.equal(kicked.sent[0].code, 'BAD_PASSWORD');

  // someone choosing the host's own id must not get the host's rights
  const asHost = await come('beta', { nickname: 'Eve', password: 'new' });
  assert.equal(asHost.sent[0].ok, false);
  asHost.fire('data', { type: 'p2p:event', event: 'room:updateSettings', payload: { roomName: 'Hacked' } });
  assert.equal(next.roomMeta.name, 'Test city');

  next.password = '';
  const empty = await come('x', { nickname: 'Eve', password: '' });
  assert.equal(empty.sent[0].code, 'BAD_PASSWORD');
});

test('A guest never gives the password to whoever answers, nor accepts a host without the room key', async () => {
  const guest = new P2PClientSocket({ roomCode: 'ABC123', nickname: 'Gama', password: 'pw' });
  guest.id = 'gama';
  guest._secrets = { roomKey: 'key', password: 'pw', seat: 'mine' };
  const lines = [];
  const { state } = roomState();
  let answer;
  guest.peer = {
    on() {},
    off() {},
    connect: (id) => {
      const conn = fakeConn(id);
      lines.push(conn);
      setTimeout(() => {
        conn.fire('open');
        assert.equal('password' in conn.sent[0], false);
        conn.fire('data', { type: 'p2p:challenge', nonce: 'h', proof: answer(conn.sent[0]) });
        conn.fire('data', { type: 'p2p:welcome', ok: true, selfId: 'gama', snapshot: state, secrets: {} });
      });
      return conn;
    },
  };
  answer = () => 'made up';
  assert.equal(await guest._askHost('squatter'), 'gone');
  assert.equal(guest.conn, null);
  answer = (hello) => prove(`host|gama|${hello.nonce}`);
  assert.equal(await guest._askHost('beta'), 'joined');
  assert.equal(JSON.stringify(lines[0].sent).includes('mine'), false);
  await settle();
  assert.equal(lines[1].sent.find((m) => m.type === 'p2p:proof').seat, 'mine');
  clearInterval(guest._hostWatch);
});

test('A guest waits for the one ahead, and takes over only when nobody ahead answers', async (t) => {
  const { state } = roomState();
  const guest = new P2PClientSocket({ roomCode: 'ABC123', nickname: 'Gama' });
  guest.id = 'gama';
  guest.peer = { destroy() {} };
  guest._state = state;
  const asked = [];
  const answers = ['gone', 'wait', 'gone', 'gone'];
  guest._askHost = async (id) => { asked.push(id); return answers.shift(); };
  guest._promote = () => { asked.push('ME'); };
  assert.equal(await guest._findHost(), true);
  assert.deepEqual(asked, ['neonvice86-room-ABC123', 'beta', 'neonvice86-room-ABC123', 'beta', 'ME']);

  // Without internet of its own it must not start a copy of the room
  asked.length = 0;
  answers.push('gone', 'gone', 'joined');
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  assert.equal(await guest._findHost(), true);
  assert.equal(asked.includes('ME'), false);
});
