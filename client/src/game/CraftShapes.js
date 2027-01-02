import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, cyl, rbox } from './VehicleParts.js';

// Shapes for bikes, boats and aircraft: smooth bodies, riders with joined limbs, water and lights.

// A smooth line through (x, y) points that never overshoots them, so steps in a table stay clean
export function curve(xs, ys) {
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = ys.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = THREE.MathUtils.clamp((x - xs[i]) / h, 0, 1);
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// A body from rows of [z, halfWidth, bottom, top] with a rounded-square cross-section: `top` and
// `bottom` say how square each half is (2 = oval, 1.3 = a V keel). Angle 0 is the top, +PI/2 the +X
// side. `half` keeps only the dome above `bottom` (a canopy sitting on a hull).
export function shell(rows, { top = 2.5, bottom = 2.5, half = false } = {}) {
  const zs = rows.map((r) => r[0]);
  const [wide, low, high] = [1, 2, 3].map((k) => curve(zs, rows.map((r) => r[k])));
  const at = (z, a, off = 0) => {
    const s = Math.sin(a);
    const c = Math.cos(a);
    const n = c >= 0 ? top : bottom;
    const lo = low(z);
    const hi = high(z);
    const mid = half ? lo : (lo + hi) / 2;
    return [
      wide(z) * Math.sign(s) * Math.abs(s) ** (2 / n) + off * s,
      mid + (hi - mid) * Math.sign(c) * Math.abs(c) ** (2 / n) + off * c,
      z,
    ];
  };
  const geo = (along = 32, around = 28) => {
    const length = zs.at(-1) - zs[0];
    const slices = [zs[0]];
    for (let i = 1; i < zs.length; i++) {
      const k = Math.max(1, Math.round((along * (zs[i] - zs[i - 1])) / length));
      for (let j = 1; j <= k; j++) slices.push(zs[i - 1] + ((zs[i] - zs[i - 1]) * j) / k);
    }
    const ring = half ? around + 1 : around;
    const a0 = half ? -Math.PI / 2 : -Math.PI;
    const span = half ? Math.PI : Math.PI * 2;
    const pos = [];
    const index = [];
    for (const z of slices) for (let j = 0; j < ring; j++) pos.push(...at(z, a0 + (span * j) / around));
    for (let i = 0; i < slices.length - 1; i++) {
      for (let j = 0; j < (half ? around : ring); j++) {
        const a = i * ring + j;
        const b = i * ring + ((j + 1) % ring);
        index.push(a, a + ring, b, b, a + ring, b + ring);
      }
    }
    // Flat end caps with corners of their own, so the rim stays crisp
    for (const end of [0, slices.length - 1]) {
      const z = slices[end];
      const centre = pos.length / 3;
      pos.push(0, (low(z) + high(z)) / 2, z);
      for (let j = 0; j < ring; j++) pos.push(...at(z, a0 + (span * j) / around));
      for (let j = 0; j < (half ? around : ring); j++) {
        const a = centre + 1 + j;
        const b = centre + 1 + ((j + 1) % ring);
        if (end) index.push(centre, b, a);
        else index.push(centre, a, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  // Points along the surface: round it at one z, or along it at one angle (seams, frames, stripes)
  const hoop = (z, from, to, off = 0.008, n = 14) => Array.from({ length: n + 1 }, (_, i) => at(z, from + ((to - from) * i) / n, off));
  const run = (a, from, to, off = 0.008, n = 18) => Array.from({ length: n + 1 }, (_, i) => at(from + ((to - from) * i) / n, a, off));
  // The same along a fixed height y, on the side `sd`
  const level = (y, sd, from, to, off = 0.008, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
    const z = from + ((to - from) * i) / n;
    const mid = half ? low(z) : (low(z) + high(z)) / 2;
    const d = THREE.MathUtils.clamp((y - mid) / (high(z) - mid), -1, 1);
    return at(z, sd * Math.acos(Math.sign(d) * Math.abs(d) ** ((d >= 0 ? top : bottom) / 2)), off);
  });
  return { at, geo, hoop, level, run };
}

// One smooth tube through the points, thick and thin as `radii` says, with rounded ends
export function limb(points, radii, seg = 12, sides = 9) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const width = curve(radii.map((_, i) => i / (radii.length - 1)), radii);
  const frames = path.computeFrenetFrames(seg, false);
  const rings = [];
  const cap = (t, i, dir) => [1.35, 0.75].map((phi) => ({ c: path.getPointAt(t).addScaledVector(frames.tangents[i], dir * width(t) * Math.sin(phi)), r: width(t) * Math.cos(phi), i }));
  rings.push(...cap(0, 0, -1));
  for (let i = 0; i <= seg; i++) rings.push({ c: path.getPointAt(i / seg), r: width(i / seg), i });
  rings.push(...cap(1, seg, 1).reverse());
  const pos = [];
  const index = [];
  const p = new THREE.Vector3();
  for (const { c, r, i } of rings) {
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      p.copy(c).addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------------------------------------------------------------------------------------------
// People. `add(geo, colour, x, y, z, into)` is the one from toolsFor.
const CHEST = shell([[0, 0.128, -0.086, 0.09], [0.09, 0.117, -0.08, 0.082], [0.22, 0.142, -0.1, 0.092], [0.32, 0.172, -0.115, 0.096], [0.4, 0.178, -0.098, 0.09], [0.45, 0.118, -0.068, 0.068], [0.485, 0.05, -0.045, 0.045]], { top: 2.4, bottom: 2.4 });

const VEST = shell([[0.1, 0.132, -0.095, 0.097], [0.22, 0.155, -0.112, 0.103], [0.32, 0.184, -0.128, 0.108], [0.41, 0.172, -0.106, 0.098]], { top: 3, bottom: 3 });

// Upper body from the waist, leaning `lean` radians forwards; returns where the shoulders end up
export function torso(add, group, look, [x, y, z], lean = 0) {
  const body = new THREE.Group();
  body.position.set(x, y, z);
  body.rotation.x = lean;
  group.add(body);
  const put = (g, c, px = 0, py = 0, pz = 0) => add(g, c, px, py, pz, body);
  put(CHEST.geo(11, 16).rotateX(-Math.PI / 2), look.shirt);
  if (look.vest) put(VEST.geo(5, 16).rotateX(-Math.PI / 2), look.vest);
  for (const s of [-1, 1]) put(ball(0.066, 1, 0.95, 1, 10), look.shirt, s * 0.162, 0.375, -0.004); // the arm joins here
  put(ball(0.124, 1.1, 0.72, 0.9, 12), look.trousers || '#33415e', 0, 0.012, 0);
  put(cyl(0.133, 0.131, 0.042, 16).scale(1, 1, 0.72), '#1c1a20', 0, 0.05, 0); // belt
  put(new THREE.BoxGeometry(0.042, 0.032, 0.014), '#c8a24a', 0, 0.05, 0.097);
  put(cyl(0.046, 0.055, 0.1, 10), look.skin, 0, 0.5, 0.004);
  put(new THREE.TorusGeometry(0.06, 0.016, 5, 14).rotateX(Math.PI / 2 - 0.25), look.trim || '#e9e4d8', 0, 0.468, 0.004);
  // Zip down the front, lying on the cloth
  const zip = [0.09, 0.18, 0.27, 0.36, 0.43].map((h) => CHEST.at(h, Math.PI, 0.003)).map(([px, py, h]) => [px, h, -py]);
  put(limb(zip, [0.006, 0.006], 5, 4), look.trim || '#d8d2c4');
  return (side) => [x + side * 0.165, y + 0.372 * Math.cos(lean), z + 0.372 * Math.sin(lean)];
}

// One sleeve from shoulder to wrist with a soft elbow, then a gloved or bare fist closed on a grip
export function arm(add, group, look, shoulder, hand, side, glove) {
  const elbow = mix(shoulder, hand, 0.5);
  elbow[0] += side * 0.055;
  elbow[1] -= 0.075;
  const wrist = mix(hand, elbow, 0.14);
  add(limb([shoulder, mix(shoulder, elbow, 0.76), mix(elbow, hand, 0.24), wrist], [0.064, 0.052, 0.043, 0.03], 9, 8), look.shirt, 0, 0, 0, group);
  if (look.trim) add(limb([mix(shoulder, elbow, 0.42), mix(shoulder, elbow, 0.58)], [0.058, 0.056], 1, 8), look.trim, 0, 0, 0, group);
  add(limb([mix(hand, elbow, 0.2), wrist], [0.036, 0.034], 1, 8), glove || look.trim || '#2a2a33', 0, 0, 0, group); // cuff
  const skin = glove || look.skin;
  add(ball(0.033, 1.1, 0.9, 1.15, 10), skin, ...hand, group);
  for (const dx of [-0.022, 0, 0.022]) add(new THREE.TorusGeometry(0.028, 0.0105, 3, 6, Math.PI * 1.25).rotateY(-Math.PI / 2), skin, hand[0] + dx, hand[1], hand[2] + 0.008, group);
  add(limb([[hand[0] - side * 0.026, hand[1], hand[2] - 0.012], [hand[0] - side * 0.042, hand[1] - 0.012, hand[2] + 0.022]], [0.014, 0.012], 3, 6), skin, 0, 0, 0, group);
}

// A trouser leg with a soft knee, ending in a boot with a sole
export function leg(add, group, hip, knee, foot, cloth, boot = '#3a261c') {
  const ankle = [foot[0], foot[1] + 0.035, foot[2]];
  // Through the knee itself: a curve that only cuts the corner reads as a rubber hose
  add(limb([hip, mix(hip, knee, 0.86), knee, mix(knee, ankle, 0.14), ankle], [0.09, 0.062, 0.069, 0.056, 0.045], 12, 8), cloth, 0, 0, 0, group);
  add(cyl(0.053, 0.056, 0.07, 10), boot, foot[0], foot[1] + 0.045, foot[2], group);
  add(shell([[-0.06, 0.045, -0.055, 0.025], [0, 0.056, -0.055, 0.035], [0.09, 0.058, -0.055, 0.012], [0.16, 0.035, -0.055, -0.018]], { bottom: 4 }).geo(4, 10), boot, ...foot, group);
  add(rbox(0.108, 0.02, 0.215, 0.008), '#100d0c', foot[0], foot[1] - 0.062, foot[2] + 0.05, group);
}

// ---------------------------------------------------------------------------------------------
// Water behind a boat: churned foam spreading in a V, and a rooster tail thrown up at the stern
let foam = null;
export function foamTexture() {
  if (foam) return foam;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.clearRect(0, 0, 128, 256);
  // Soft overlapping streaks on a thin wash: small crisp ones read as confetti from the driving camera
  ctx.filter = 'blur(2.5px)';
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(-8, -8, 144, 272);
  for (let i = 0; i < 380; i++) {
    const x = rnd() * 128;
    const y = rnd() * 256;
    const r = 2.5 + rnd() ** 2 * 6;
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.5})`;
    for (const dx of [-128, 0, 128]) for (const dy of [-256, 0, 256]) { // so it tiles when it scrolls
      ctx.beginPath();
      ctx.ellipse?.(x + dx, y + dy, r * 0.7, r * 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  foam = new THREE.CanvasTexture(c);
  foam.colorSpace = THREE.SRGBColorSpace;
  foam.wrapS = foam.wrapT = THREE.RepeatWrapping;
  return foam;
}

// A sheet of rows × cols with point(u, v) -> [x, y, z, alpha]
function sheet(rows, cols, point, repeat) {
  const pos = [];
  const uv = [];
  const color = [];
  const normal = [];
  const index = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const [x, y, z, a] = point(j / cols, i / rows);
      pos.push(x, y, z);
      normal.push(0, 1, 0); // lit like flat water; lit by its own slopes the spray looked like rock
      uv.push(j / cols, (i / rows) * repeat);
      color.push(0.9, 0.97, 1, a);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + cols + 1;
      // Both windings: a back face of a two-sided material would be lit from underneath
      index.push(a, a + 1, b, a + 1, b + 1, b, a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

// Thin jets with gaps between them, so the rooster tail is not a solid cone
const STREAKS = [0, 0.75, 0.15, 0.9, 0.15, 0.7, 0];

// Starts at the stern (z = 0) and trails towards -Z, so scaling z stretches the wake behind
export function wakeGeometry({ length, from, to, tail = 0 }) {
  const parts = [];
  // Churned water, brightest along its two edges
  parts.push(sheet(14, 8, (u, v) => {
    const side = u * 2 - 1;
    const half = (from + (to - from) * v ** 0.7) / 2;
    const crest = Math.max(0, 1 - Math.abs(Math.abs(side) - 0.8) / 0.2);
    return [side * half, 0.07 + crest * 0.14 * (1 - v), -v * length, (1 - v) ** 1.3 * (0.75 + crest * 0.9) * Math.min(1, (1 - Math.abs(side)) * 6)];
  }, length / 3));
  if (tail) {
    for (const [s, h, reach] of [[-0.45, 1, 1], [0.45, 0.92, 0.9], [0, 0.6, 1.25]]) {
      parts.push(sheet(10, 6, (u, v) => {
        const across = (u - 0.5) * from * (0.25 + v * 0.75);
        const arc = 4 * v * (1 - v * 0.82);
        return [s * from * (0.4 + v * 0.6) + across, 0.12 + tail * h * arc * (1 - Math.abs(u - 0.5) * 0.7), -v * length * 0.42 * reach, (1 - v) ** 1.5 * STREAKS[Math.round(u * 6)]];
      }, 2));
    }
  }
  const out = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return out;
}

export const wakeMaterial = () => new THREE.MeshLambertMaterial({ map: foamTexture(), vertexColors: true, transparent: true, depthWrite: false, emissive: '#1c333c' });

// A spinning rotor seen by eye: faint disc, a comet tail behind each blade and a yellow tip ring
export function bladeDisc(radius, blades) {
  const rings = [[0.1, 0.25], [0.45, 0.6], [0.86, 1], [0.9, 1.1], [0.905, 2.3], [0.95, 2.3], [0.955, 1], [1, 0.3]];
  const steps = 16 * blades;
  const grey = new THREE.Color('#aab4c0');
  const tip = new THREE.Color('#ffd23a');
  const pos = [];
  const color = [];
  const index = [];
  for (const [i, [r, alpha]] of rings.entries()) {
    for (let j = 0; j <= steps; j++) {
      const a = (j / steps) * Math.PI * 2;
      pos.push(Math.sin(a) * r * radius, 0, Math.cos(a) * r * radius);
      const trail = ((j % 16) / 16) ** 4;
      const c = i === 4 || i === 5 ? tip : grey;
      color.push(c.r, c.g, c.b, alpha * (0.45 + 1.9 * trail));
      if (i && j) {
        const d = i * (steps + 1) + j;
        const b = d - (steps + 1);
        index.push(b - 1, d - 1, b, b, d - 1, d);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Soft glows round lamps, seen from any side: [x, y, z, colour, size, strength]
export function halos(list) {
  const parts = list.map(([x, y, z, color, size, strength = 1]) => {
    const planes = [new THREE.PlaneGeometry(size, size), new THREE.PlaneGeometry(size, size).rotateY(Math.PI / 2), new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2)];
    const g = mergeGeometries(planes).translate(x, y, z);
    const c = new THREE.Color(color).multiplyScalar(strength * 2.5); // the flare material is faint
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    for (const p of planes) p.dispose();
    return g;
  });
  const out = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return out;
}

// Night glows join the headlamp flares (shown only while driven with the lights on), at no extra draw call
export function addHalos(rig, track, list) {
  if (!list.length) return;
  const flare = rig.headlightBeams.children.at(-1);
  const same = rig.headlightBeams.children.filter((c) => c.material === flare.material);
  const parts = same.map((c) => {
    c.updateMatrix();
    const g = c.geometry.clone().applyMatrix4(c.matrix);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    return g;
  });
  parts.push(halos(list));
  const merged = new THREE.Mesh(track(mergeGeometries(parts)), flare.material);
  for (const g of parts) g.dispose();
  flare.material.vertexColors = true;
  flare.material.side = THREE.DoubleSide;
  rig.headlightBeams.remove(...same);
  rig.headlightBeams.add(merged);
}
