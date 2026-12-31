import test from 'node:test';
import assert from 'node:assert/strict';
import { getDistrictAt } from '../src/config/worldData.js';
import { SoundFX } from '../src/game/SoundFX.js';

test('the outer bridges are not named after Paradise Island', () => {
  assert.equal(getDistrictAt(950, 560), 'Lagoon Bridge');
  assert.equal(getDistrictAt(950, -560), 'Trade Wind Bridge');
});

test('one volume setting covers every sound, before and after audio starts', () => {
  const speakers = {};
  class FakeContext {
    state = 'running';
    get destination() {
      return speakers;
    }
    createGain() {
      return { gain: { value: 1 }, connect(to) { this.to = to; } };
    }
  }
  globalThis.window = { AudioContext: FakeContext };
  try {
    const sfx = new SoundFX();
    sfx.setVolume(0.4);
    const ctx = sfx._ensureContext();
    assert.equal(ctx.destination.to, speakers);
    assert.equal(ctx.destination.gain.value, 0.4);
    sfx.setVolume(7);
    assert.equal(ctx.destination.gain.value, 1);
  } finally {
    delete globalThis.window;
  }
});
