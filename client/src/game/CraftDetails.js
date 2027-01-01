import * as THREE from 'three';
import { letterSheet } from './LandVehicles.js';
import { ball, buildHead, cyl, lookOf, pipe, rbox, rod, toolsFor } from './VehicleParts.js';
import { arm, leg, torso } from './CraftShapes.js';

// Fine work for the tank, the aircraft and the speedboat, added to their hulls before baking.

// Puts the same kind of person the cars carry at the controls
function seatPilot(rig, track) {
  const { seatedDriver: who, driverHeadGroup: head, driverArmsGroup: arms } = rig;
  if (!who || !head) return;
  const look = lookOf(rig.model);
  const army = rig.model === 'rhino' || rig.model === 'hunter';
  // The helmsman wears a life vest: a plain yellow shirt on a tan figure read as a shop dummy
  Object.assign(look, army ? { shirt: '#5d6b45', trousers: '#4b5b3c', long: false } : rig.model === 'squalo' ? { shirt: '#e9edf2', vest: '#e8622c', trim: '#1c2b4a', trousers: '#1c2b4a', hair: '#3a2416' } : { trousers: '#33415e' });
  const { add } = toolsFor(track, who);
  const { x, y, z } = head.position;
  const waist = y - 0.58;
  const shoulder = torso(add, who, look, [x, waist, z - 0.03], 0.03);
  const flying = ['maverick', 'hunter', 'skimmer', 'dodo'].includes(rig.model);
  buildHead(add, head, look, rig.model === 'rhino' ? '#4b5b3c' : undefined);
  if (flying) {
    add(new THREE.TorusGeometry(0.13, 0.012, 4, 12, Math.PI), '#17171c', 0, 0.02, -0.005, head);
    for (const s of [-1, 1]) add(rbox(0.05, 0.09, 0.075), '#17171c', s * 0.128, 0.005, -0.005, head);
    add(rod([-0.128, -0.01, 0.01], [-0.02, -0.07, 0.12], 0.006, 4), '#17171c', 0, 0, 0, head);
  }
  if (!arms) return;
  const a = arms.position;
  for (const side of [-1, 1]) {
    const [sx, sy, sz] = shoulder(side);
    arm(add, arms, look, [sx - a.x, sy - a.y, sz - a.z], [side * 0.1, 0.02, -0.01], side);
    const lx = x + side * 0.11;
    // The boat's floor is higher than a cockpit's: the boots stand on it
    const drop = rig.model === 'squalo' ? 0.02 : 0.24;
    leg(add, who, [lx, waist + 0.03, z], [lx, waist + 0.12, z + 0.38], [lx, waist - drop, z + 0.56], look.trousers);
  }
}

// Where the side of a hull is, so lines and fittings can lie on it
function hullOf(rig) {
  let best = null;
  let size = 0;
  rig.group.updateMatrixWorld(true);
  rig.chassisGroup.traverse((o) => {
    if (!o.isMesh || o.material !== rig.paintMat) return;
    const s = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    if (s.x < 2.4 && s.z * s.y > size) { size = s.z * s.y; best = o; }
  });
  const ray = new THREE.Raycaster();
  const hit = (origin, dir) => {
    ray.set(new THREE.Vector3(...origin), new THREE.Vector3(...dir));
    return best && ray.intersectObject(best, false)[0]?.point;
  };
  return {
    side: (sd, y, z, off = 0.006) => { const p = hit([sd * 8, y, z], [-sd, 0, 0]); return p ? [p.x + sd * off, y, z] : null; },
    top: (x, z, off = 0.006) => { const p = hit([x, 9, z], [0, -1, 0]); return p ? [x, p.y + off, z] : null; },
  };
}

// A dark seam through a list of [y, z] on one side of the hull
function seamOn(add, hull, sd, pts, color = '#2a2a33', r = 0.008) {
  const fine = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 5; k++) {
    const t = k / 5;
    fine.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]);
  }
  fine.push(pts.at(-1));
  const on = fine.map(([y, z]) => hull.side(sd, y, z, 0.004)).filter(Boolean);
  if (on.length > 1) add(pipe(on, r, on.length, 4), color);
}

const rivets = (add, hull, sd, y, z0, z1, n, color) => {
  for (let i = 0; i <= n; i++) {
    const p = hull.side(sd, y, z0 + ((z1 - z0) * i) / n, 0.004);
    if (p) add(new THREE.OctahedronGeometry(0.014), color, ...p);
  }
};

const both = (fn) => { fn(-1); fn(1); };

// Worn two-tone paint: sand patches and flecks of wear over the olive, drawn by the shader so the
// hull needs no extra triangles. A class, so every copy of the rig keeps the pattern.
class CamoMaterial extends THREE.MeshStandardMaterial {
  customProgramCacheKey() {
    return 'camo';
  }

  onBeforeCompile(shader) {
    shader.vertexShader = `varying vec3 vCamo;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCamo = position;')}`;
    shader.fragmentShader = `varying vec3 vCamo;\n${shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float patchy = sin( vCamo.x * 2.1 + vCamo.z * 1.3 ) + sin( vCamo.z * 2.7 - vCamo.y * 3.1 ) + sin( vCamo.x * 3.7 + vCamo.y * 2.2 - vCamo.z * 0.9 );
      float wear = 0.14 * sin( vCamo.x * 11.0 + vCamo.y * 7.0 ) * sin( vCamo.z * 9.0 - vCamo.y * 13.0 );
      diffuseColor.rgb = mix( diffuseColor.rgb * 1.15, vec3( 0.3, 0.22, 0.1 ), smoothstep( 0.65, 0.8, patchy ) ) * ( 1.0 + wear );`
    )}`;
  }
}

// Army paint, with a little light of its own so it does not turn into a black lump at night
function camouflage(rig, track) {
  const old = rig.paintMat;
  const paint = track(new CamoMaterial({ color: old.color.clone(), roughness: 0.68, metalness: 0.05, envMapIntensity: 1.1 }));
  paint.emissive.copy(paint.color).multiplyScalar(0.55);
  rig.group.traverse((o) => { if (o.material === old) o.material = paint; });
  rig.paintMat = paint;
  rig._basePaintRoughness = paint.roughness;
}

function tank(rig, m) {
  camouflage(rig, m.track);
  rig.dirt = { y: 1.1, amount: 0.7 }; // road dust on the skirts
  const hull = toolsFor(m.track, rig.chassisGroup);
  const top = toolsFor(m.track, rig.turretPivot);
  const olive = hull.flat('#6e7a4c', { roughness: 0.75 });
  const dark = hull.flat('#1b1d18', { roughness: 0.85 });
  const steel = hull.flat('#4a4f4a', { roughness: 0.45, metalness: 0.7 });
  const wood = hull.flat('#8a6035', { roughness: 0.85 });
  const canvas = hull.flat('#8a8358', { roughness: 0.95 });
  const add = hull.add;
  both((sd) => {
    const x = sd * 1.28;
    // Track shoes between the cleats, with their guide teeth
    for (let z = -1.925; z <= 1.93; z += 0.175) for (const y of [0.005, 1.085]) add(new THREE.BoxGeometry(0.6, 0.025, 0.06), dark, x, y, z);
    for (const end of [-1, 1]) for (let i = 0; i < 4; i++) {
      add(new THREE.BoxGeometry(0.6, 0.035, 0.08), dark, x, 0.11 + i * 0.15, end * (1.78 + i * 0.16)).rotation.x = -end * 0.75;
    }
    for (let z = -2.2; z <= 2.21; z += 0.4) add(new THREE.OctahedronGeometry(0.035), steel, sd * 1.625, 1.11, z);
    for (const z of [-2.3, -1.85, 1.85, 2.3]) add(new THREE.BoxGeometry(0.03, 0.56, 0.04), dark, sd * 1.63, 0.88, z);
    // Stowage boxes with latches
    for (const [z, len] of [[-1.35, 0.85], [0.35, 0.65]]) {
      add(rbox(0.46, 0.2, len, 0.04), olive, x, 1.31, z);
      add(new THREE.BoxGeometry(0.48, 0.015, len + 0.02), dark, x, 1.37, z);
      for (const dz of [-0.2, 0.2]) add(new THREE.BoxGeometry(0.025, 0.08, 0.06), steel, sd * 1.52, 1.34, z + dz);
    }
    // Jerry cans behind, guards over the headlamps, periscopes on the glacis
    for (const dz of [0, 0.22]) {
      add(rbox(0.3, 0.38, 0.16, 0.04), olive, x, 1.4, -2.15 + dz);
      add(new THREE.BoxGeometry(0.12, 0.05, 0.04), dark, x, 1.62, -2.15 + dz);
      add(new THREE.BoxGeometry(0.2, 0.015, 0.165), dark, x, 1.42, -2.15 + dz);
    }
    add(pipe([[sd * 1.0, 1.21, 2.42], [sd * 1.0, 1.52, 2.52], [sd * 1.36, 1.52, 2.52], [sd * 1.36, 1.21, 2.42]], 0.022, 14, 5), steel);
    add(rbox(0.16, 0.09, 0.09), dark, sd * 0.2, 1.52, 1.45);
    add(new THREE.BoxGeometry(0.12, 0.04, 0.01), '#6fa7c9', sd * 0.2, 1.53, 1.5);
  });
  add(cyl(0.3, 0.32, 0.06, 14), olive, 0, 1.49, 1.22); // driver's hatch
  add(pipe([[-0.14, 1.53, 1.14], [-0.1, 1.58, 1.22], [0.1, 1.58, 1.22], [0.14, 1.53, 1.14]], 0.016, 8, 5), steel);
  // Spare links across the nose, shovel and pick on the left fender, tow cable on the right
  for (const x of [-0.56, -0.28, 0, 0.28, 0.56]) add(new THREE.BoxGeometry(0.22, 0.1, 0.16), dark, x, 1.22, 2.24).rotation.x = 0.52;
  add(rod([-1.3, 1.25, -0.6], [-1.3, 1.25, 0.72], 0.024), wood);
  add(rbox(0.19, 0.03, 0.26), steel, -1.3, 1.25, 0.86);
  add(rod([-1.1, 1.25, -0.55], [-1.1, 1.25, 0.45], 0.022), wood);
  add(pipe([[-1.28, 1.26, 0.45], [-1.1, 1.27, 0.52], [-0.92, 1.26, 0.45]], 0.022, 8, 5), steel);
  add(pipe([[1.12, 1.24, 2.1], [1.45, 1.25, 1.4], [1.1, 1.25, 0.95], [1.05, 1.24, -0.55], [1.45, 1.25, -0.8], [1.3, 1.25, -1.85]], 0.028, 36, 5), steel);
  for (const [x, z] of [[1.12, 2.1], [1.3, -1.85]]) add(new THREE.TorusGeometry(0.07, 0.022, 5, 10).rotateX(Math.PI / 2), steel, x, 1.25, z);
  for (let i = -3; i <= 3; i++) add(new THREE.BoxGeometry(0.03, 0.3, 0.02), dark, i * 0.16, 1.14, -2.6);

  const t = top.add;
  both((sd) => {
    t(pipe([[sd * 0.9, 0.62, 0.3], [sd * 0.97, 0.7, 0.12], [sd * 0.95, 0.7, -0.55], [sd * 0.86, 0.62, -0.72]], 0.018, 12, 5), steel);
    for (let z = -0.7; z <= 0.31; z += 0.25) t(new THREE.OctahedronGeometry(0.022), steel, sd * 0.93, 0.24, z);
    t(cyl(0.02, 0.02, 0.07, 6), dark, sd * 0.55, 0.93, 0.55);
    t(rbox(0.14, 0.07, 0.09), dark, sd * 0.55, 0.99, 0.55);
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    t(new THREE.BoxGeometry(0.09, 0.06, 0.05), dark, -0.34 + Math.cos(a) * 0.39, 1.02, -0.22 + Math.sin(a) * 0.39).rotation.y = -a + Math.PI / 2;
  }
  t(new THREE.CapsuleGeometry(0.15, 1.0, 3, 10).rotateZ(Math.PI / 2), canvas, 0, 0.82, -1.46);
  for (const x of [-0.34, 0.34]) t(new THREE.TorusGeometry(0.156, 0.014, 4, 12).rotateY(Math.PI / 2), dark, x, 0.82, -1.46);
  for (const x of [-0.6, -0.2, 0.2, 0.6]) t(rod([x, 0.3, -1.66], [x, 0.7, -1.66], 0.014, 5), steel);
  t(rod([-0.66, 0.68, -1.67], [0.66, 0.68, -1.67], 0.016, 5), steel);
  t(rbox(0.6, 0.34, 0.2, 0.08), canvas, 0, 0.48, 1.34); // canvas cover over the gun mount
  t(new THREE.BoxGeometry(0.16, 0.14, 0.22), olive, 0.47, 1.12, 0.06); // ammunition box
  t(rod([0.62, 0.86, -0.95], [0.66, 1.75, -1.02], 0.008, 4), dark);
  t(cyl(0.16, 0.16, 0.05, 12), olive, 0.36, 0.96, -0.26);
}

function chopper(rig, m, labels) {
  const hull = hullOf(rig);
  const { add, flat } = toolsFor(m.track, rig.chassisGroup);
  const steel = flat('#8b929c', { metalness: 0.75, roughness: 0.35 });
  const dark = flat('#1b1d22', { roughness: 0.7 });
  const army = rig.model === 'hunter';
  if (army) camouflage(rig, m.track);
  both((sd) => {
    if (army) {
      seamOn(add, hull, sd, [[0.95, -1.6], [0.95, 1.9]]);
      seamOn(add, hull, sd, [[0.95, -0.4], [1.4, -0.4]]);
      seamOn(add, hull, sd, [[0.95, 0.9], [1.26, 0.9]]);
      rivets(add, hull, sd, 1.02, -1.5, 1.8, 20, '#8a9468');
      rivets(add, hull, sd, 1.62, -1.7, -0.6, 8, '#8a9468');
      for (let i = 0; i < 4; i++) seamOn(add, hull, sd, [[1.55 + i * 0.075, -1.45], [1.55 + i * 0.075, -0.85]], '#12130f', 0.015);
      labels.push({ text: 'FORT CALDER 86', color: '#e8ead8', geo: new THREE.PlaneGeometry(1.5, 0.16).rotateY((sd * Math.PI) / 2).translate(sd * 0.09, 1.54, -3.5) });
    } else {
      // Front and rear door outlines, handles, window posts and vents
      seamOn(add, hull, sd, [[1.12, 1.55], [0.74, 1.45], [0.72, 0.45], [1.12, 0.4], [1.12, 1.55]]);
      seamOn(add, hull, sd, [[0.72, 0.36], [0.72, -0.45], [1.9, -0.45], [1.12, 0.36]]);
      for (const [y, z] of [[1.02, 0.55], [1.02, -0.3]]) {
        const p = hull.side(sd, y, z, 0.022);
        if (p) add(new THREE.BoxGeometry(0.03, 0.035, 0.13), steel, ...p);
      }
      rivets(add, hull, sd, 0.68, -1.2, 1.7, 18, '#9aa3ad');
      for (let i = 0; i < 4; i++) seamOn(add, hull, sd, [[1.45 + i * 0.085, -1.45], [1.45 + i * 0.085, -0.95]], '#1b1d22', 0.016);
      labels.push({ text: 'N86-SM', color: '#14285a', geo: new THREE.PlaneGeometry(0.9, 0.17).rotateY((sd * Math.PI) / 2).translate(sd * 0.215, 1.57, -3.05) });
      labels.push({ text: 'HERON AIR TOURS', color: '#e0326e', geo: new THREE.PlaneGeometry(1.0, 0.11).rotateY((sd * Math.PI) / 2).translate(sd * 0.95, 0.82, -0.05) });
    }
    // Position lamps, on the tail plane's end plates (the gunship's on its flanks)
    add(ball(0.04, 1, 1, 1, 8), sd < 0 ? '#ff2a3a' : '#2ee06a', sd * (army ? 0.72 : 0.995), army ? 1.2 : 1.62, army ? 1.5 : -4.22);
  });
  const mastY = army ? 2.4 : 2.62;
  // Swashplate, pitch links and blade grips at the head of the mast
  add(cyl(0.19, 0.19, 0.035, 12), steel, 0, mastY, army ? -0.45 : -0.1);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.5;
    const z = army ? -0.45 : -0.1;
    add(rod([Math.cos(a) * 0.16, mastY, z + Math.sin(a) * 0.16], [Math.cos(a) * 0.1, mastY + 0.27, z + Math.sin(a) * 0.1], 0.012, 5), steel);
  }
  // Intake screens, exhaust stubs, aerials and pitot
  const zt = army ? -1.0 : -0.75;
  const yt = army ? 2.12 : 2.42;
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.5, 0.012, 0.03), dark, 0, yt + 0.006, zt - 0.2 + i * 0.1);
  add(rod([0, yt - 0.1, -1.5], [0, yt + 0.35, -1.75], 0.012, 5, 0.006), dark);
  add(rod([0.25, army ? 1.12 : 0.92, army ? 2.6 : 2.4], [0.25, army ? 1.1 : 0.9, army ? 3.0 : 2.72], 0.012, 5), steel);
}

function boat(rig, m) {
  const { add, flat } = toolsFor(m.track, rig.chassisGroup);
  const chrome = m.chromeMat;
  const rubber = flat('#15161c', { roughness: 0.85 });
  const white = flat('#f4f6f8', { roughness: 0.4 });
  const pink = flat('#ff5f8d', { roughness: 0.4 });
  const hull = hullOf(rig);
  const seam = '#8b93a3';
  // Hatches on the foredeck and engine cover, and the planking of the teak sole
  const hatch = (x, z, w, l) => {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]];
    const pts = corners.slice(1).flatMap(([bx, bz], k) => [0, 0.33, 0.66].map((t) => {
      const [ax, az] = corners[k];
      return hull.top(x + (w / 2) * (ax + (bx - ax) * t), z + (l / 2) * (az + (bz - az) * t), 0.004);
    })).filter(Boolean);
    if (pts.length > 3) add(pipe([...pts, pts[0]], 0.007, pts.length * 3, 4), seam);
  };
  hatch(0, 2.1, 0.5, 0.55);
  hatch(0, -2.95, 1.1, 0.24);
  for (let i = -4; i <= 4; i++) add(new THREE.BoxGeometry(0.012, 0.006, 1.86), '#4a2f1a', i * 0.155, 0.582, -0.66);
  both((sd) => {
    seamOn(add, hull, sd, [[0.56, -3.0], [0.57, -1.5], [0.6, 0], [0.66, 1.2], [0.75, 2.2]], seam);
    rivets(add, hull, sd, 0.79, -3.0, 2.6, 30, '#aab2bd');
    for (const [x, y, z] of [[0.99, 1.0, -2.7], [1.04, 1.02, -0.9], [0.72, 0.99, 2.15]]) {
      add(rod([sd * x, y + 0.04, z - 0.11], [sd * x, y + 0.04, z + 0.11], 0.02), chrome);
      add(rod([sd * x, y - 0.04, z], [sd * x, y + 0.04, z], 0.016), chrome);
    }
    // Grab rail round the bow
    add(pipe([[sd * 0.86, 1.02, 1.0], [sd * 0.82, 1.2, 1.3], [sd * 0.52, 1.2, 2.5], [sd * 0.12, 1.14, 3.3]], 0.018, 20, 5), chrome);
    for (const [x, z] of [[0.74, 1.65], [0.54, 2.45]]) add(rod([sd * x, 1.0, z], [sd * x, 1.2, z], 0.014, 5), chrome);
    for (const [z, x] of [[-2.4, 1.15], [0.8, 1.08]]) { // fenders fore and aft of the name, not across it
      add(new THREE.CapsuleGeometry(0.075, 0.26, 3, 8), white, sd * x, 0.5, z);
      add(new THREE.TorusGeometry(0.078, 0.011, 4, 10).rotateX(Math.PI / 2), rubber, sd * x, 0.5, z);
      add(rod([sd * x, 0.68, z], [sd * (x - 0.13), 0.97, z], 0.008, 4), '#d9c79a');
    }
    // Stitched seat backs and grab handles
    for (const x of [0.34, 0.46, 0.58]) add(new THREE.BoxGeometry(0.008, 0.27, 0.008), pink, sd * x, 0.89, -1.486).rotation.x = -0.16; // lies on the tilted back
    add(rod([sd * 0.8, 1.04, -0.55], [sd * 0.8, 1.16, -0.8], 0.016, 5), chrome);
    add(ball(0.035, 1, 0.8, 1.3, 8), sd < 0 ? '#ff2a3a' : '#2ee06a', sd * 0.16, 1.08, 3.38);
  });
  add(new THREE.TorusGeometry(0.19, 0.05, 6, 16).rotateX(Math.PI / 2), flat('#ff7a3d'), 0.55, 1.09, -2.3);
  for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.17 - i * 0.02, 0.022, 4, 12).rotateX(Math.PI / 2), '#d9c79a', -0.55, 1.05 + i * 0.035, -2.3);
  // Swim ladder, flag staff and pennant
  for (const x of [-0.13, 0.13]) add(pipe([[x, 1.04, -3.05], [x, 0.98, -3.3], [x, 0.3, -3.34]], 0.018, 10, 5), chrome);
  for (const y of [0.4, 0.58, 0.76]) add(rod([-0.13, y, -3.34], [0.13, y, -3.34], 0.015, 5), chrome);
  add(rod([-0.85, 1.0, -2.95], [-0.9, 1.75, -3.05], 0.012, 5), chrome);
  add(new THREE.ConeGeometry(0.13, 0.42, 3).rotateX(-Math.PI / 2).scale(0.08, 1, 1), pink, -0.9, 1.66, -3.25);
}

function plane(rig, m, labels) {
  const hull = hullOf(rig);
  const { add, flat } = toolsFor(m.track, rig.chassisGroup);
  const steel = flat('#8b929c', { metalness: 0.75, roughness: 0.35 });
  const dark = flat('#20222a', { roughness: 0.7 });
  const line = '#8b93a3';
  const lift = rig.model === 'dodo' ? -0.07 : 0;
  const wingY = 2.3 + lift;
  both((sd) => {
    // Cabin door, baggage hatch and cowling lines
    seamOn(add, hull, sd, [[1.55, 1.02], [1.02 + lift, 1.0], [1.0 + lift, -0.38], [1.55, -0.4]], '#3a3f4c');
    seamOn(add, hull, sd, [[1.02 + lift, -0.65], [1.02 + lift, -1.35], [1.5 + lift, -1.3], [1.45 + lift, -0.7], [1.02 + lift, -0.65]], line);
    seamOn(add, hull, sd, [[1.02 + lift, 1.72], [1.62 + lift, 1.72]], line);
    seamOn(add, hull, sd, [[1.02 + lift, 2.55], [1.6 + lift, 2.55]], line);
    const handle = hull.side(sd, 1.4 + lift, 0.05, 0.02);
    if (handle) add(new THREE.BoxGeometry(0.03, 0.035, 0.12), steel, ...handle);
    rivets(add, hull, sd, 1.1 + lift, -2.3, 2.6, 26, '#aab2bd');
    for (let i = 0; i < 3; i++) seamOn(add, hull, sd, [[1.2 + lift + i * 0.08, 2.0], [1.2 + lift + i * 0.08, 2.35]], '#3a3f4c', 0.014);
    add(rod([sd * 0.36, 1.0 + lift, 2.6], [sd * 0.4, 0.86 + lift, 2.42], 0.045, 8), dark); // exhaust stubs
    // Wing: rib lines, flap and aileron gaps, registration, tip lamps, fuel caps
    for (let x = 0.75; x <= 4.0; x += 0.54) add(new THREE.BoxGeometry(0.014, 0.008, 1.2), line, sd * x, wingY, 0.27);
    add(new THREE.BoxGeometry(3.6, 0.008, 0.022), dark, sd * 2.35, wingY, -0.14);
    for (const x of [0.6, 2.5, 4.15]) add(new THREE.BoxGeometry(0.022, 0.009, 0.3), dark, sd * x, wingY, -0.29);
    add(cyl(0.07, 0.07, 0.02, 10), steel, sd * 1.15, wingY + 0.005, 0.45);
    add(ball(0.05, 1, 1, 1.3, 8), sd < 0 ? '#ff2a3a' : '#2ee06a', sd * 4.82, 2.17 + lift, 0.5);
    add(rod([sd * 1.3, 2.04 + lift, -0.36], [sd * 1.3, 2.02 + lift, -0.66], 0.008, 4), dark); // static wick
    labels.push({ text: 'SM-414', color: '#14285a', geo: new THREE.PlaneGeometry(1.5, 0.42).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(sd * 2.6, wingY + 0.012, 0.3) });
    const name = hull.side(sd, 1.36 + lift, -1.75, 0.03);
    if (name) labels.push({ text: rig.model === 'dodo' ? 'PUFFIN SM-414' : 'PELICAN SM-414', color: '#14285a', geo: new THREE.PlaneGeometry(0.95, 0.14).rotateY((sd * Math.PI) / 2).translate(name[0] + sd * 0.07, name[1], name[2]) });
  });
  add(rod([1.6, 2.08 + lift, 0.95], [1.6, 2.06 + lift, 1.3], 0.012, 5), steel); // pitot tube
  add(rod([0, wingY - 0.04, -0.3], [0, wingY + 0.32, -0.45], 0.012, 5, 0.006), dark);
  add(ball(0.06, 0.8, 0.6, 1.4, 8), '#e0322f', 0, 2.64 + lift, -3.25);
}

export function detailCraft(rig) {
  const track = (d) => { rig.disposables.push(d); return d; };
  const labels = [];
  const kind = { rhino: tank, maverick: chopper, hunter: chopper, squalo: boat, skimmer: plane, dodo: plane }[rig.model];
  if (!kind) return;
  const m = { track, chromeMat: track(new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.9, roughness: 0.16 })) };
  kind(rig, m, labels);
  seatPilot(rig, track);
  if (labels.length) {
    const sheet = letterSheet(labels);
    const mat = track(new THREE.MeshStandardMaterial({ map: track(sheet.texture), transparent: true, alphaTest: 0.4, roughness: 0.45, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(track(sheet.geometry), mat);
    rig.chassisGroup.add(mesh);
  }
}
