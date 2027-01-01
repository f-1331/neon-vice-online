import test from 'node:test';
import assert from 'node:assert/strict';

// Vehicles paint their little textures on a canvas; here nothing needs to be seen
const ctx = new Proxy({}, { get: (t, k) => t[k] ?? (() => ctx), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };

test('a parked car comes to rest, and wakes the moment something changes', async () => {
  const { VehicleRig } = await import('../src/game/VehicleMesh.js');
  const rig = new VehicleRig({ model: 'hatch' });
  const parked = { occupied: false, headlightsOn: false, dt: 0.05 };
  for (let i = 0; i < 60; i++) rig.updateVisuals(parked);
  const lamp = rig.headlightMats[0];
  const dark = lamp.color.getHex();

  rig.seatedDriver.visible = true; // poked by hand: a sleeping rig does not look
  rig.updateVisuals(parked);
  assert.equal(rig.seatedDriver.visible, true);

  rig.updateVisuals({ ...parked, headlightsOn: true }); // dusk
  assert.equal(rig.seatedDriver.visible, false);
  assert.notEqual(lamp.color.getHex(), dark);

  rig.setHeadlights(false); // switched from outside
  rig.updateVisuals(parked);
  assert.equal(lamp.color.getHex(), dark);

  rig.updateVisuals({ ...parked, occupied: true }); // someone gets in
  assert.equal(rig.seatedDriver.visible, true);
  rig.updateVisuals(parked);
  assert.equal(rig.seatedDriver.visible, false);
});
