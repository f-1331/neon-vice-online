import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Color, Group, Texture, Vector3 } from 'three';
import { VEHICLE_SPECS } from '../src/config/vehicleSpecs.js';

const data = (a, b, c, d) => ({ data: new Uint8ClampedArray((c ?? a) * (d ?? b) * 4) });
const ctx = new Proxy({}, { get: (t, k) => (/ImageData/.test(k) ? data : () => ({ addColorStop() {}, measureText: () => ({ width: 1 }) })) });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };

test('every detailed vehicle stays inside the draw call and triangle budget', async () => {
  const { VehicleRig } = await import('../src/game/VehicleMesh.js');
  for (const model of Object.keys(VEHICLE_SPECS)) {
    const rig = new VehicleRig({ model });
    let draws = 0;
    let tris = 0;
    rig.updateVisuals({ occupied: true, dt: 0.05 }); // with someone at the wheel, the dearest state
    rig.group.traverseVisible((o) => {
      if (!o.isMesh) return;
      draws++;
      tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    });
    assert.ok(draws <= 36, `${model}: ${draws} draw calls`);
    assert.ok(tris <= 22000, `${model}: ${tris} triangles`);
    // Nothing may be laid out past the body (marks on a flank that is not there once flew 15 m off a truck)
    if (!['heli', 'plane'].includes(VEHICLE_SPECS[model].category)) {
      const box = new Box3().setFromObject(rig.group);
      assert.ok(box.max.x < 2.6 && box.min.x > -2.6, `${model}: a part lies ${Math.max(box.max.x, -box.min.x)} m off the middle`);
    }
    // Baking must not swallow the parts the game moves
    for (const wheel of rig.wheelMeshes) assert.ok(wheel.parent, `${model}: a wheel was baked away`);
    if (rig.driverHeadGroup) assert.ok(rig.driverHeadGroup.children.length, `${model}: driver without a head`);
  }
});

test('a patrol car keeps the parts that police code and damage rely on', async () => {
  const { PoliceUnitRig } = await import('../src/game/PoliceMesh.js');
  for (const kind of ['cruiser', 'swat']) {
    const rig = new PoliceUnitRig({ id: 'c', kind });
    assert.ok(rig.getHitMeshes().length, kind);
    assert.equal(rig.wheelMeshes.length, 4, kind);
    assert.equal(rig.beaconRotors.length, 2, kind);
  }
});

test('a turning bike keeps the rider hands on the grips and the shoulders in place', async () => {
  const { VehicleRig } = await import('../src/game/VehicleMesh.js');
  for (const model of ['pcj600', 'scooter', 'chopper']) {
    const rig = new VehicleRig({ model });
    for (let i = 0; i < 40; i++) rig.updateVisuals({ occupied: true, steer: 1, dt: 0.05 });
    const arms = rig.driverArmsGroup;
    const fork = rig.frontWheelPivots[0];
    const at = (x, z) => new Vector3(x, 0, z).applyMatrix4(arms.matrix);
    const shoulder = at(0.19, arms.userData.shoulder);
    assert.ok(Math.abs(shoulder.x - 0.19) < 0.001, `${model}: shoulder moved sideways`);
    const reach = arms.position.z - fork.position.z;
    const grip = new Vector3(0.33, 0, reach).applyAxisAngle(new Vector3(0, 1, 0), fork.rotation.y);
    const hand = at(0.33, 0);
    assert.ok(Math.hypot(hand.x - grip.x, hand.z - fork.position.z - grip.z) < 0.05, `${model}: hand left the grip`);
  }
});

test('a copy of a road vehicle keeps its finishes and takes damage as laid-on dents', async () => {
  const { VehicleRig } = await import('../src/game/VehicleMesh.js');
  const { copyRig } = await import('../src/game/renderCost.js');
  for (const model of ['admiral', 'bus', 'pickup']) {
    const source = new VehicleRig({ model });
    const rig = Object.create(VehicleRig.prototype);
    copyRig(source, rig);
    assert.notEqual(rig.paintMat, source.paintMat);
    assert.ok(rig.paintMat.isShine && rig.paintMat.userData.kind === 'paint' && rig.headlightMats[0].userData.kind === 'lamp', model);
    for (const zone of ['hood', 'trunk', 'left', 'right']) rig.applyZoneDamage(zone, 3);
    for (const [zone, mark] of rig._damageOverlays) {
      assert.equal(mark.parent, rig.chassisGroup, `${model} ${zone}`);
      assert.ok(mark.geometry.attributes.position.count > 3 && mark.material.transparent, `${model} ${zone}`);
      assert.ok(mark.geometry.attributes.position.array.every(Number.isFinite), `${model} ${zone}`);
    }
    assert.equal(rig._damageOverlays.size, 4);
    rig.resetDamageVisuals();
    assert.ok([...rig._damageOverlays.values()].every((mark) => !mark.parent), model);
    // the game deals only 1 and 2: a second blow is what reaches the cracked glass and the smoke
    rig.applyZoneDamage('hood', 2);
    assert.equal(rig.zoneDamage.hood, 2, model);
    rig.applyZoneDamage('hood', 1);
    assert.equal(rig.zoneDamage.hood, 3, model);
  }
  // a slab would hang in the air beside a two-wheeler
  for (const model of ['pcj600', 'jetski']) {
    const rig = new VehicleRig({ model });
    rig.applyZoneDamage('hood', 3);
    assert.equal(rig._damageOverlays.size, 0, model);
  }
});

test('a far copy keeps the glass house, or its roof floats over the body', async () => {
  const { farShape } = await import('../src/game/FarCars.js');
  const { Color } = await import('three');
  const dark = new Color('#1d2c3c');
  const { color } = farShape('admiral').shape.attributes;
  let found = 0;
  for (let i = 0; i < color.count; i++) if (Math.abs(color.getX(i) - dark.r) + Math.abs(color.getY(i) - dark.g) + Math.abs(color.getZ(i) - dark.b) < 1e-5) found++;
  assert.ok(found >= 36, `${found} glass corners`);
});

test('Materials are shared by what they are made of, without packing their pictures into files', async () => {
  const { toolsFor } = await import('../src/game/VehicleParts.js');
  const { flat } = toolsFor((o) => o, new Group());
  const [one, two] = [new Texture(), new Texture()];
  for (const t of [one, two]) t.toJSON = () => assert.fail('the picture was written out');
  assert.equal(flat('#fff', { map: one, roughness: 0.2 }), flat('#fff', { map: one, roughness: 0.2 }));
  assert.notEqual(flat('#fff', { map: one }), flat('#fff', { map: two }));
  assert.notEqual(flat('#fff', { emissive: new Color('red') }), flat('#fff', { emissive: new Color('blue') }));
});
