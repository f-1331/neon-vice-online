import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/turn.js';
import { loadRelay, rtcConfig } from '../src/net/relay.js';

const call = async (ip, method = 'GET') => {
  const res = {
    setHeader() {},
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await handler({ method, headers: { 'x-forwarded-for': ip } }, res);
  return res;
};

test('relay credentials are handed out without the key, and only so often', async () => {
  assert.deepEqual((await call('1.1.1.1')).body, { ok: true, iceServers: [] });
  assert.equal((await call('1.1.1.1', 'POST')).code, 405);

  process.env.TURN_KEY_ID = 'id';
  process.env.TURN_KEY_API_TOKEN = 'secret-key';
  const iceServers = [{ urls: ['turn:x'], username: 'u', credential: 'c' }];
  globalThis.fetch = async (url, opts) => {
    assert.match(url, /\/keys\/id\/credentials\/generate-ice-servers$/);
    assert.equal(opts.headers.Authorization, 'Bearer secret-key');
    return { ok: true, json: async () => ({ iceServers }) };
  };
  const good = await call('2.2.2.2');
  assert.deepEqual(good.body, { ok: true, iceServers });

  globalThis.fetch = async () => ({ ok: false, status: 401 });
  const bad = await call('2.2.2.2');
  assert.equal(bad.code, 502);
  assert.ok(!JSON.stringify(bad.body).includes('secret-key'));

  for (let i = 0; i < 8; i++) await call('2.2.2.2');
  assert.equal((await call('2.2.2.2')).code, 429);
  assert.equal((await call('3.3.3.3')).code, 502, 'others are not slowed down');
});

test('the game connects without a relay, and picks one up when it is there', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.fetch = async () => { throw new Error('offline'); };
  await loadRelay();
  assert.equal(rtcConfig.iceServers.length, 1);

  const shared = rtcConfig;
  globalThis.fetch = async () => ({ json: async () => ({ iceServers: [{ urls: ['turn:x'] }] }) });
  await loadRelay();
  assert.equal(shared.iceServers[1].urls[0], 'turn:x');
});
