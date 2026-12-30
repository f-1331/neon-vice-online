import test from 'node:test';
import assert from 'node:assert/strict';
import { P2PClientSocket, P2PHostSocket } from '../src/net/PeerMultiplayerBridge.js';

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
    close() { this.open = false; this.fire('close'); },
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
  next.resume(state, { selfId: 'beta', roomCode: 'ABC123', password: 'pw', listeners: new Map() });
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

test('A returning friend keeps the same player; a stranger still needs the password', (t) => {
  const { state } = roomState();
  state.room.isPrivate = true;
  state.players[2].cash = 55;
  const next = takeOver(t, state);

  const back = fakeConn('gama');
  next._handleIncomingConnection(back, { nickname: 'Gama' });
  assert.equal(back.sent[0].ok, true);
  assert.equal(next.players.get('gama').cash, 55);

  const again = fakeConn('gama'); // reconnects before the old line is noticed as dead
  next._handleIncomingConnection(again, { nickname: 'Gama' });
  assert.ok(next.players.has('gama') && next.connections.get('gama') === again);

  const stranger = fakeConn('x');
  next._handleIncomingConnection(stranger, { nickname: 'Eve', password: 'no' });
  assert.equal(stranger.sent[0].code, 'BAD_PASSWORD');

  const imposter = fakeConn('beta');
  next._handleIncomingConnection(imposter, { nickname: 'Beta', password: 'pw' });
  assert.equal(imposter.sent[0].ok, false);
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
});
