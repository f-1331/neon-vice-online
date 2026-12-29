import test from 'node:test';
import assert from 'node:assert/strict';
import { P2PClientSocket } from '../src/net/PeerMultiplayerBridge.js';

test('A guest is told once when the host goes silent, and never while data still arrives', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const guest = new P2PClientSocket({ roomCode: 'ABC123' });
  const kicks = [];
  guest.on('room:kicked', (e) => kicks.push(e.reason));
  guest._watchHost();

  for (let i = 0; i < 20; i += 1) {
    t.mock.timers.tick(2000);
    guest._silentChecks = 0; // what every message from the host does
  }
  assert.equal(kicks.length, 0);

  t.mock.timers.tick(8000);
  assert.equal(kicks.length, 0);
  t.mock.timers.tick(30000);
  assert.equal(kicks.length, 1);
  assert.match(kicks[0], /host lost connection/);
});
