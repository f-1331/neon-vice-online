import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VEHICLE_SPECS } from '../config/vehicleSpecs.js';
import { GlowMaterial, ShineMaterial, ball, buildArm, buildHead, buildLeg, buildTorso, cyl, lookOf, pipe, rbox, rod, toolsFor, wheelGeometry, wheelMesh } from './VehicleParts.js';
import { addHalos, arm, leg, shell, torso, wakeGeometry, wakeMaterial } from './CraftShapes.js';

// Every road vehicle of Solmar is one smooth lofted shell described by a few numbers. All shapes are our own designs.
// z: front/rear end, w: half width, belt: roof line of the lower body as [z, height] points,
// axles: [front, rear], cab: [baseRear, baseFront, roofRear, roofFront, roofHeight] (glass house of a normal car).
const CARS = {
  infernus: { flake: 1, z: [2.2, -2.15], w: 0.98, belt: [[-2.15, 0.86], [-1.3, 0.93], [-0.5, 0.86], [0.8, 0.85], [1.55, 0.8], [2.2, 0.5]], axles: [1.36, -1.3], cab: [-1.35, 1.0, -0.5, 0.1, 1.2], wheel: 0.36, rim: 'star', flare: 0.05, lamps: 'slim', tail: 'bar', wing: 1.12, vents: true, seat: -0.07 },
  cheetah: { flake: 0.6, pin: '#f2d27a', z: [2.18, -2.18], w: 1.0, belt: [[-2.18, 0.88], [-1.2, 0.95], [-0.4, 0.86], [0.9, 0.86], [1.6, 0.79], [2.18, 0.56]], axles: [1.34, -1.32], cab: [-1.75, 0.95, -0.62, 0.12, 1.22], wheel: 0.36, rim: 'star', flare: 0.07, lamps: 'round2', tail: 'round', duck: true, vents: true, seat: -0.05 },
  banshee: { flake: 0.8, z: [2.25, -2.0], w: 0.96, belt: [[-2.0, 0.82], [-1.2, 0.92], [-0.6, 0.87], [0.5, 0.88], [1.5, 0.84], [2.25, 0.6]], axles: [1.42, -1.22], cab: [-1.7, 0.45, -0.85, -0.2, 1.24], wheel: 0.36, rim: 'five', flare: 0.06, lamps: 'round', tail: 'round', stripe: '#f8fafc', scoop: true, seat: -0.04, seatZ: -0.45 },
  comet: { flake: 0.4, pin: '#f8fafc', z: [2.05, -2.0], w: 0.92, belt: [[-2.0, 0.72], [-1.3, 0.92], [-0.5, 0.88], [0.8, 0.85], [1.5, 0.78], [2.05, 0.58]], axles: [1.26, -1.2], cab: [-1.6, 0.85, -0.55, 0.15, 1.27], wheel: 0.35, rim: 'five', flare: 0.05, lamps: 'round', tail: 'bar', duck: true, seat: -0.02 },
  deluxo: { flake: 0.5, z: [2.2, -2.15], w: 0.94, belt: [[-2.15, 0.92], [-1.2, 0.93], [-0.4, 0.88], [0.9, 0.85], [2.2, 0.66]], axles: [1.34, -1.3], cab: [-1.9, 0.9, -0.55, 0.15, 1.24], wheel: 0.36, rim: 'dish', lamps: 'square2', tail: 'grid', trim: true, seat: -0.03 },
  stinger: { pin: '#f8fafc', z: [2.15, -2.05], w: 0.93, belt: [[-2.05, 0.8], [-1.2, 0.9], [-0.7, 0.85], [0.3, 0.84], [1.4, 0.85], [2.15, 0.6]], axles: [1.36, -1.24], cab: [-0.75, 0.68, -0.5, 0.2, 1.24], open: true, wheel: 0.35, rim: 'wire', flare: 0.03, lamps: 'round', tail: 'round', seat: -0.02 },
  sabre: { flake: 0.7, z: [2.4, -2.3], w: 0.98, belt: [[-2.3, 0.88], [-1.4, 0.96], [-0.6, 0.91], [0.6, 0.94], [2.2, 0.9], [2.4, 0.84]], axles: [1.48, -1.42], cab: [-1.75, 0.62, -0.85, -0.05, 1.33], wheel: 0.39, rim: 'five', flare: 0.03, lamps: 'round2', tail: 'bar', stripe: '#15151b', scoop: true, chrome: true, seat: 0.04, seatZ: -0.3 },
  oceanic: { pin: '#c8a24a', z: [2.55, -2.65], w: 1.0, belt: [[-2.65, 0.94], [-1.8, 0.97], [-0.7, 0.93], [0.8, 0.96], [2.3, 0.92], [2.55, 0.84]], axles: [1.55, -1.55], cab: [-1.5, 0.85, -0.95, 0.3, 1.45], wheel: 0.38, rim: 'white', lamps: 'round2', tail: 'round', chrome: true, two: '#f6f1e3', fins: true, seat: 0.12 },
  admiral: { vinyl: '#2c2227', pin: '#c8a24a', z: [2.4, -2.4], w: 0.94, belt: [[-2.4, 0.9], [-1.5, 0.95], [-0.5, 0.93], [0.9, 0.94], [2.2, 0.88], [2.4, 0.82]], axles: [1.46, -1.42], cab: [-1.55, 0.92, -0.95, 0.3, 1.42], doors: 4, wheel: 0.36, rim: 'dish', lamps: 'square2', tail: 'bar', chrome: true, seat: 0.1 },
  taxi: { like: 'admiral', vinyl: null, pin: null, chrome: false, rim: 'steel', lamps: 'square', checker: true, sign: 'TAXI' },
  vcpd: { like: 'admiral', vinyl: null, pin: null, chrome: false, rim: 'steel', lamps: 'square', police: true, letters: ['SOLMAR PD', '#f8fafc', -0.75, 0.75, 0.42, 0.59] },
  rancher: { fade: 0.8, z: [2.2, -2.2], w: 1.0, sill: 0.5, belt: [[-2.2, 1.18], [0.7, 1.18], [0.95, 1.18], [2.05, 1.13], [2.2, 1.07]], axles: [1.38, -1.34], cab: [-2.12, 0.92, -2.0, 0.42, 1.82], doors: 4, wheel: 0.46, rim: 'steel', flare: 0.08, lamps: 'round', tail: 'tall', rack: true, bull: true, spare: true, seat: 0.42, boxy: true },
  hatch: { fade: 0.35, z: [1.72, -1.72], w: 0.83, belt: [[-1.72, 0.9], [-0.6, 0.93], [0.6, 0.92], [1.3, 0.85], [1.72, 0.72]], axles: [1.12, -1.12], cab: [-1.62, 0.85, -1.15, 0.25, 1.42], wheel: 0.31, rim: 'steel', lamps: 'round', tail: 'tall', seat: 0.09, seatZ: -0.15 },
  wagon: { fade: 0.45, z: [2.3, -2.4], w: 0.94, belt: [[-2.4, 0.94], [-0.5, 0.95], [0.9, 0.95], [2.1, 0.89], [2.3, 0.82]], axles: [1.42, -1.36], cab: [-2.3, 0.92, -2.05, 0.3, 1.45], doors: 4, wheel: 0.36, rim: 'dish', lamps: 'square', tail: 'tall', wood: true, rack: true, seat: 0.12 },
  limo: { flake: 0.5, pin: '#dfe6ee', z: [3.7, -3.6], w: 0.97, belt: [[-3.6, 0.92], [-2.7, 0.96], [0, 0.95], [2.1, 0.96], [3.5, 0.9], [3.7, 0.84]], axles: [2.72, -2.6], cab: [-2.75, 2.1, -2.15, 1.48, 1.45], doors: 6, wheel: 0.37, rim: 'dish', lamps: 'square2', tail: 'bar', chrome: true, seat: 0.12, seatZ: 0.98 },
  pickup: { fade: 0.9, z: [2.4, -2.5], w: 0.98, sill: 0.42, belt: [[-2.5, 1.06], [0.6, 1.06], [0.95, 1.08], [2.2, 1.02], [2.4, 0.95]], axles: [1.5, -1.5], cab: [-0.62, 0.92, -0.45, 0.35, 1.68], bed: [-2.38, -0.75], wheel: 0.42, rim: 'steel', flare: 0.05, lamps: 'square', tail: 'tall', chrome: true, seat: 0.3, seatZ: -0.12 },
  buggy: { fade: 0.6, z: [1.65, -1.6], w: 0.78, sill: 0.42, belt: [[-1.6, 0.86], [-0.7, 0.82], [0.3, 0.8], [1.1, 0.84], [1.65, 0.62]], axles: [1.2, -1.15], cab: [-0.7, 0.55, -0.5, 0.2, 1.42], open: true, cage: true, wheel: 0.44, track: 0.95, rim: 'steel', lamps: 'round', tail: 'round', seat: 0.04, noArch: true },
  hotrod: { flake: 0.9, z: [1.95, -1.8], w: 0.72, belt: [[-1.8, 0.9], [-1.0, 1.02], [-0.2, 1.0], [0.5, 1.0], [1.6, 0.98], [1.95, 0.92]], axles: [1.62, -1.2], cab: [-1.1, 0.42, -0.9, 0.15, 1.52], wheel: 0.41, track: 0.93, rim: 'five', lamps: 'round', tail: 'round', chrome: true, seat: 0.16, seatZ: -0.4, noArch: true, engine: true },
  // Tall vehicles: the whole body is the shell and its windows are glass panels laid on it.
  van: { fade: 0.55, tall: true, z: [2.35, -2.5], w: 1.02, sill: 0.38, belt: [[-2.5, 2.12], [1.0, 2.14], [1.85, 1.2], [2.3, 1.05], [2.35, 0.8]], axles: [1.6, -1.55], wheel: 0.38, rim: 'steel', lamps: 'square', tail: 'tall', wind: [1.02, 1.8], side: [[0.35, 1.25]] },
  camper: { like: 'van', two: '#fff7e6', side: [[0.35, 1.25], [-1.0, 0.1], [-2.3, -1.2]], pop: true, surf: true },
  icecream: { like: 'van', fade: 0.15, two: '#ffd6e7', side: [[0.35, 1.25]], hatch: [-1.6, 0.05], cone: true, letters: ['FROSTY CONE', '#b0214f', -1.3, 0.3, 0.72, 0.96] },
  ambulance: { like: 'van', fade: 0, coat: '#f4f6f8', z: [2.45, -2.9], belt: [[-2.9, 2.38], [0.7, 2.4], [0.95, 2.14], [1.1, 2.1], [1.95, 1.2], [2.4, 1.05], [2.45, 0.8]], axles: [1.7, -1.75], wind: [1.14, 1.9], side: [[0.5, 1.35]], band: '#dc2626', cross: true, bar: '#ef4444', letters: ['AMBULANCE', '#dc2626', -2.4, -0.1, 2.05, 2.3] },
  bus: { tall: true, z: [5.2, -5.2], w: 1.28, sill: 0.42, belt: [[-5.2, 2.9], [4.85, 2.92], [5.12, 1.5], [5.2, 0.9]], axles: [3.3, -3.0], wheel: 0.5, rim: 'steel', lamps: 'square', tail: 'tall', wind: [4.88, 5.1], side: [[3.95, 4.8], [2.75, 3.8], [1.55, 2.6], [0.35, 1.4], [-0.85, 0.2], [-2.05, -1.0], [-3.25, -2.2], [-4.45, -3.4]], winY: [1.5, 2.45], doorsAt: [0, 4], band: '#0ea5e9', roofPod: true, sign: 'SOLMAR 7' },
  boxtruck: { fade: 0.8, tall: true, z: [3.4, -0.0], w: 1.12, sill: 0.5, belt: [[-0.0, 2.25], [2.3, 2.28], [2.95, 1.4], [3.35, 1.25], [3.4, 0.9]], axles: [2.45, -2.3], wheel: 0.48, rim: 'steel', lamps: 'square', tail: 'tall', wind: [2.34, 2.9], side: [[1.2, 2.4]], box: [-3.7, 0.55, 3.3, 1.24], archs: 1 },
  // The AI police units of PoliceMesh.js, which adds their light bars
  cruiser: { like: 'admiral', vinyl: null, pin: null, chrome: false, rim: 'steel', lamps: 'square', two: '#f4f6f8', livery: true, bull: true, letters: ['SOLMAR POLICE', '#14603f', -0.86, 0.78, 0.59, 0.74] },
  swat: { tall: true, z: [2.5, -2.55], w: 1.08, sill: 0.44, belt: [[-2.55, 2.12], [1.05, 2.14], [1.75, 1.45], [2.4, 1.24], [2.5, 0.9]], axles: [1.56, -1.52], wheel: 0.44, rim: 'steel', lamps: 'square', tail: 'tall', wind: [1.12, 1.68], side: [[0.5, 1.12]], winY: [1.45, 1.88], armored: true, bull: true, letters: ['SPD SWAT', '#f8fafc', -1.9, 0.1, 1.5, 1.92] },
  firetruck: { tall: true, coat: '#c8201f', z: [4.4, 1.6], w: 1.2, sill: 0.5, belt: [[1.6, 2.4], [4.0, 2.42], [4.3, 1.45], [4.4, 0.9]], axles: [3.2, -2.5], wheel: 0.52, rim: 'steel', lamps: 'square', tail: 'tall', wind: [4.02, 4.28], side: [[2.9, 3.85], [1.8, 2.7]], box: [-4.2, 1.5, 2.35, 1.2], painted: true, ladder: true, bar: '#ef4444', band: '#f8fafc', archs: 1, letters: ['ENGINE 9', '#ffd84d', 1.72, 2.62, 0.8, 1.04] },
};

export const isLandVehicle = (model) => model in CARS;
const specOf = (model) => (CARS[model].like ? { ...CARS[CARS[model].like], ...CARS[model] } : CARS[model]);
export const landWheelRadius = (model) => (model in CARS ? specOf(model).wheel : 0.37);

const smooth = (t) => t * t * (3 - 2 * t);
const CREASE = 0.66; // how far up the flank of a car the shoulder line runs
const swell = (t) => 0.95 + 0.05 * Math.sin(Math.PI * (0.12 + 0.72 * t));

// A shell answers "how wide / how high is the body here", so seams, glass and trim can be laid exactly on it.
function makeShell(s) {
  const [zF, zR] = s.z;
  const sill = s.sill ?? 0.3;
  const arch = s.wheel + 0.07;
  const top = (z) => {
    const b = s.belt;
    if (z <= b[0][0]) return b[0][1];
    for (let i = 1; i < b.length; i++) {
      if (z <= b[i][0]) {
        const t = (z - b[i - 1][0]) / (b[i][0] - b[i - 1][0]);
        return b[i - 1][1] + (b[i][1] - b[i - 1][1]) * (s.tall ? t : smooth(t));
      }
    }
    return b[b.length - 1][1];
  };
  const bottom = (z) => {
    let y = sill;
    if (s.noArch) return y;
    for (const az of s.archs ? s.axles.slice(0, s.archs) : s.axles) {
      const d = Math.abs(z - az);
      if (d < arch) y = Math.max(y, s.wheel + Math.sqrt(arch * arch - d * d));
    }
    return Math.min(y, top(z) - 0.12);
  };
  const plan = (z) => {
    const nose = Math.max(0, 1 - (zF - z) / (s.tall ? 0.35 : 0.75));
    const tail = Math.max(0, 1 - (z - zR) / (s.tall ? 0.18 : 0.5));
    let w = s.w * (1 - (s.tall ? 0.07 : 0.13) * nose ** 2.4 - 0.07 * tail ** 2.4);
    for (const az of s.axles) w += (s.flare || 0) * Math.exp(-(((z - az) / (arch * 0.95)) ** 2));
    return w;
  };
  const sideX = (z, y) => {
    const lo = sill;
    const hi = top(z);
    const t = THREE.MathUtils.clamp((y - lo) / (hi - lo), 0, 1);
    // Above the shoulder line a car's flank turns in at once, so that edge catches the light
    const lean = s.tall ? 0.985 + 0.015 * Math.sin(Math.PI * t) - 0.05 * Math.max(0, t - 0.55) : t < CREASE ? swell(t) : swell(CREASE) - (t - CREASE) * 0.16;
    return plan(z) * lean;
  };
  const crease = s.tall ? null : (z) => sill + CREASE * (top(z) - sill);
  return { zF, zR, sill, arch, top, bottom, plan, sideX, crease };
}

const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];

function gridGeometry(rows, flip = false) {
  const pos = [];
  const uv = [];
  const idx = [];
  const n = rows[0].length;
  rows.forEach((r, i) => r.forEach((p, j) => { pos.push(...p); uv.push(j / (n - 1), i / (rows.length - 1)); }));
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      if (same(rows[i][j], rows[i][j + 1]) && same(rows[i + 1][j], rows[i + 1][j + 1])) continue;
      idx.push(...(flip ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function shellGeometry(s, sh) {
  const zs = [];
  const steps = s.tall ? 20 : 28;
  for (let i = 0; i <= steps; i++) zs.push(sh.zR + ((sh.zF - sh.zR) * i) / steps);
  for (const [z] of s.belt) zs.push(z);
  if (!s.noArch) {
    for (const az of s.axles) {
      for (let k = 0; k <= 10; k++) zs.push(az + sh.arch * Math.cos((Math.PI * k) / 10));
      zs.push(az + sh.arch + 0.004, az - sh.arch - 0.004);
    }
  }
  for (const d of [0.02, 0.05, 0.1]) zs.push(sh.zF - d, sh.zR + d);
  const list = [...new Set(zs.filter((z) => z >= sh.zR && z <= sh.zF).map((z) => +z.toFixed(4)))].sort((a, b) => a - b);
  const rows = list.map((z) => {
    const endD = Math.min(sh.zF - z, z - sh.zR);
    const pinch = endD < 0.1 ? 0.07 * (1 - Math.sqrt(1 - (1 - endD / 0.1) ** 2)) : 0;
    const yb = sh.bottom(z) + pinch * 0.6;
    const yt = sh.top(z) - pinch;
    const r = Math.min(s.tall ? 0.14 : 0.075, (yt - yb) * 0.4);
    // A car's shoulder line is one point given twice, which leaves the two faces their own normals
    const yc = sh.crease && THREE.MathUtils.clamp(sh.crease(z), yb + 0.02, yt - r - 0.015);
    const levels = sh.crease
      ? [0, 1, 2, 3, 4, 5].map((k) => yb + ((yc - yb) * k) / 5).concat(yc, yt - r)
      : [0, 1, 2, 3, 4, 5, 6, 7].map((k) => yb + ((yt - r - yb) * k) / 7);
    const half = levels.map((y) => [sh.sideX(z, y) - pinch, y]);
    const ex = half[7][0];
    for (let k = 1; k <= 4; k++) {
      const a = (Math.PI / 2) * (k / 4);
      half.push([ex - r * (1 - Math.cos(a)), yt - r + r * Math.sin(a)]);
    }
    const tx = ex - r;
    for (const f of [0.66, 0.33, 0]) half.push([tx * f, yt + (1 - f * f) * 0.03]);
    return [...half.map(([x, y]) => [-x, y, z]), ...half.slice(0, -1).reverse().map(([x, y]) => [x, y, z])];
  });
  const body = gridGeometry(rows);
  const cap = (row, front) => {
    const cy = (row[0][1] + row[14][1]) / 2;
    const ring = [...row, row[0]].map((p) => [...p]);
    return gridGeometry([ring, ring.map((p) => [p[0] * 0.02, cy, p[2] + (front ? 0.012 : -0.012)])]);
  };
  // Shade that the body casts on itself: low on the sills and round the wheel openings
  shade(body, (x, y, z) => {
    let k = 0.8 + 0.2 * Math.min(1, (y - sh.sill) / 0.22);
    if (!s.noArch && Math.abs(x) > s.w * 0.55) for (const az of s.axles) k *= 0.6 + 0.4 * Math.min(1, Math.max(0, Math.hypot(z - az, y - s.wheel) - sh.arch) / 0.09);
    return k;
  });
  return mergeGeometries([body, shade(cap(rows[rows.length - 1], true), 1), shade(flipFaces(cap(rows[0], false)), 1)]);
}

// Vertex shade on a painted part: below 1 a gap or a shadow, above 1 an edge that catches the light
function shade(g, k) {
  const p = g.attributes.position;
  const color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) color.fill(typeof k === 'function' ? k(p.getX(i), p.getY(i), p.getZ(i)) : k, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return g;
}

function flipFaces(g) {
  const a = g.index.array;
  for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]];
  g.computeVertexNormals();
  return g;
}

// Panel on the flank between two z positions and two heights, lying `off` metres above the paint.
function sidePanel(sh, side, z0, z1, y0, y1, off, slant = 0) {
  const nz = Math.max(1, Math.ceil(Math.abs(z1 - z0) / 0.3));
  const ny = Math.max(1, Math.ceil(Math.abs(y1 - y0) / 0.25));
  const rows = [];
  for (let i = 0; i <= nz; i++) {
    const ys = Array.from({ length: ny + 1 }, (_, j) => y0 + ((y1 - y0) * j) / ny);
    if (sh.crease) ys.push(THREE.MathUtils.clamp(sh.crease(z0 + ((z1 - z0) * i) / nz), y0, y1));
    rows.push(ys.sort((a, b) => a - b).map((y) => {
      const z = z0 + ((z1 - z0) * i) / nz - slant * ((y - y0) / (y1 - y0)) * (i / nz);
      return [side * (sh.sideX(z, y) + off), y, z];
    }));
  }
  const g = gridGeometry(rows, side > 0);
  const uv = g.attributes.uv;
  const p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, side > 0 ? 1 - uv.getY(i) : uv.getY(i), (p.getY(i) - y0) / (y1 - y0)); // text reads left to right on both flanks
  return g;
}

function topPanel(sh, z0, z1, x0, x1, off, across = 6) {
  const rows = [];
  const n = Math.max(2, Math.ceil(Math.abs(z1 - z0) / 0.14));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    const w = sh.sideX(z, sh.top(z)) - 0.1;
    const slope = (sh.top(z + 0.02) - sh.top(z - 0.02)) / 0.04;
    const len = Math.hypot(1, slope);
    const row = [];
    for (let j = 0; j <= across; j++) {
      const f = x0 + ((x1 - x0) * j) / across;
      const x = f * w;
      row.push([x, sh.top(z) + (1 - Math.min(1, f * f)) * 0.03 + off / len, z - (slope * off) / len]);
    }
    rows.push(row);
  }
  return gridGeometry(rows);
}

// The glass house of a car: point(angle round it, height 0..1, distance outwards). Angle 0 is the right side, PI/2 the front
function glassHouse(s, sh) {
  const [b0, b1, r0, r1, roofY] = s.cab;
  const cy = Math.min(sh.top(b0 + 0.25), sh.top(b1 - 0.1)) - 0.02;
  const pow = s.boxy ? 12 : 7;
  const hw = s.w * (s.boxy ? 0.93 : 0.9);
  const rw = s.w * (s.boxy ? 0.84 : 0.7);
  const at = (v) => {
    const bend = v * (1 - 0.1 * Math.sin(Math.PI * v));
    const lo = b0 + (r0 - b0) * bend;
    const hi = b1 + (r1 - b1) * bend;
    return { y: cy + (roofY - cy) * v, c: (lo + hi) / 2, l: (hi - lo) / 2, w: hw + (rw - hw) * bend };
  };
  const point = (a, v, off = 0) => {
    const k = at(v);
    const q = (t) => Math.sign(t) * Math.abs(t) ** (2 / pow);
    return [q(Math.cos(a)) * (k.w + off), k.y, k.c + q(Math.sin(a)) * (k.l + off)];
  };
  const arc = (a0, a1, v0, v1, off, n = 56, down = 4) => {
    const rows = [];
    for (let j = 0; j <= down; j++) {
      const row = [];
      for (let i = 0; i <= n; i++) row.push(point(a0 + ((a1 - a0) * i) / n, v0 + ((v1 - v0) * j) / down, off));
      rows.push(row);
    }
    return gridGeometry(rows, false);
  };
  return { cy, pow, hw, rw, roofY, at, point, arc };
}

// Upholstery and dust differ from model to model
const SEATS = { infernus: '#d9b48a', cheetah: '#3a2430', stinger: '#c8824f', oceanic: '#e5d8c0', admiral: '#8c6b48', limo: '#d9c7a3', wagon: '#9a6f4c', sabre: '#7a1f24', rancher: '#6b5843', taxi: '#5a4a32', cruiser: '#2b251e' };
const GRIMY = { rancher: 0.75, pickup: 0.8, buggy: 0.9, boxtruck: 0.7, van: 0.55, taxi: 0.45, bus: 0.45, camper: 0.45, hotrod: 0.2 };

const seeded = (name) => {
  let a = 11;
  for (const c of name) a = (a * 37 + c.charCodeAt(0)) >>> 0;
  return () => (a = (a * 48271) % 2147483647) / 2147483647;
};

const textCache = new Map();
function textTexture(text, fg, bg, w = 256, hgt = 64) {
  const key = text + fg + bg;
  if (textCache.has(key)) return textCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = hgt;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = bg;
  x.fillRect(0, 0, w, hgt);
  x.fillStyle = fg;
  x.font = `bold ${hgt * 0.72}px Arial, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, w / 2, hgt * 0.54, w * 0.92);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  textCache.set(key, t);
  return t;
}

// All the writing on one vehicle goes onto one sheet, so it costs one draw call
export function letterSheet(labels) {
  const rows = [...new Map(labels.map((l) => [l.text + l.color, l])).values()];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 80 * rows.length;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'bold 58px Arial, sans-serif';
  rows.forEach((row, i) => {
    x.fillStyle = row.color;
    x.fillText(row.text, 256, i * 80 + 43, 490);
  });
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const geometries = labels.map(({ text, color, geo }) => {
    const i = rows.findIndex((r) => r.text === text && r.color === color);
    const g = geo.toNonIndexed();
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / rows.length);
    return g;
  });
  return { texture, geometry: mergeGeometries(geometries) };
}

// Dashboard, wheel, gear stick, seats and the person at the wheel
function fitCabin(rig, m, { seatY, seatZ, dashY, dashZ, off, rvY, rvZ, kx, rear, open }) {
  const { track } = m;
  const interior = new THREE.Group();
  rig.chassisGroup.add(interior);
  interior.scale.x = kx;
  const { add, flat } = toolsFor(track, interior);
  const leather = flat(SEATS[rig.model] || '#3a2f3c', { roughness: 0.72 });
  const stitch = flat('#16121a', { roughness: 0.8 });
  const hard = flat('#211d27', { roughness: 0.6 });

  add(rbox(1.46, 0.2, 0.3, 0.08), hard, 0, dashY, dashZ);
  add(rbox(1.42, 0.035, 0.24, 0.015), leather, 0, dashY + 0.11, dashZ + 0.01);
  add(rbox(0.44, 0.09, 0.18, 0.04), hard, -0.42, dashY + 0.14, dashZ - 0.04);
  for (const x of [-0.51, -0.33]) {
    add(new THREE.CircleGeometry(0.048, 10).rotateY(Math.PI), m.gaugeMat, x, dashY + 0.13, dashZ - 0.132);
    add(new THREE.BoxGeometry(0.006, 0.04, 0.006), '#e2402f', x, dashY + 0.138, dashZ - 0.136).rotation.z = x * 3;
  }
  add(rbox(0.3, 0.09, 0.03, 0.01), m.chromeMat, 0.02, dashY + 0.01, dashZ - 0.152); // radio
  for (const x of [-0.09, 0.13]) add(cyl(0.022, 0.022, 0.03, 7).rotateX(Math.PI / 2), hard, x, dashY + 0.01, dashZ - 0.17);
  for (const x of [-0.68, 0.34, 0.62]) add(rbox(0.13, 0.05, 0.015, 0.006), stitch, x, dashY + 0.035, dashZ - 0.152); // vents and glovebox
  add(rbox(0.24, 0.16, 0.72, 0.05), hard, 0, seatY - 0.07, seatZ + 0.34);
  add(rod([0, seatY, seatZ + 0.42], [0, seatY + 0.17, seatZ + 0.38], 0.014), m.chromeMat);
  add(ball(0.036, 1, 1, 1, 9), stitch, 0, seatY + 0.19, seatZ + 0.377);
  add(rod([0.07, seatY + 0.02, seatZ + 0.12], [0.07, seatY + 0.09, seatZ + 0.3], 0.016), stitch);

  const seat = (x, y, z, w) => {
    add(rbox(w, 0.14, 0.46, 0.055), leather, x, y - 0.1, z + 0.04);
    add(rbox(w - 0.02, 0.5, 0.13, 0.06), leather, x, y + 0.15, z - 0.23).rotation.x = -0.2;
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.07, 0.42, 0.16), leather, x + sx * (w / 2 - 0.03), y + 0.12, z - 0.21).rotation.x = -0.2;
    for (const dx of [-0.09, 0, 0.09]) add(new THREE.BoxGeometry(0.008, 0.36, 0.008), stitch, x + dx, y + 0.17, z - 0.158).rotation.x = -0.2;
  };
  for (const x of [-0.43, 0.43]) {
    seat(x, seatY, seatZ, 0.46);
    for (const dx of [-0.05, 0.05]) add(cyl(0.009, 0.009, 0.1, 5), m.chromeMat, x + dx, seatY + 0.42, seatZ - 0.29);
    add(ball(0.1, 1.15, 0.75, 0.5, 10), leather, x, seatY + 0.5, seatZ - 0.3);
  }
  if (rear) seat(0, seatY, seatZ - 0.8, 1.26);
  add(rod([0, rvY + 0.07, rvZ + 0.01], [0, rvY, rvZ], 0.012), hard);
  add(rbox(0.25, 0.07, 0.035, 0.015), hard, 0, rvY, rvZ);
  add(new THREE.PlaneGeometry(0.22, 0.048).rotateY(Math.PI), m.mirrorGlassMat, 0, rvY, rvZ - 0.019);

  // Steering wheel
  const wheelZ = dashZ - 0.3;
  rig.steeringWheelPivot = new THREE.Group();
  rig.steeringWheelPivot.position.set(-0.42, dashY + 0.04, wheelZ);
  rig.steeringWheelPivot.rotation.x = -0.32;
  interior.add(rig.steeringWheelPivot);
  const onWheel = (g, mat, x = 0, y = 0, z = 0) => add(g, mat, x, y, z, rig.steeringWheelPivot);
  onWheel(new THREE.TorusGeometry(0.152, 0.021, 6, 20), stitch);
  for (const a of [0, Math.PI, -Math.PI / 2]) onWheel(rod([0, 0, 0.005], [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0], 0.014), m.chromeMat);
  onWheel(cyl(0.048, 0.055, 0.035, 10).rotateX(Math.PI / 2), hard);
  add(rod([-0.42, dashY + 0.02, wheelZ + 0.02], [-0.42, dashY - 0.05, dashZ], 0.028), hard);

  // The driver
  const look = rig.driverStyle?.look || lookOf(rig.model);
  const who = (rig.seatedDriver = new THREE.Group());
  who.visible = false;
  who.scale.x = kx;
  rig.chassisGroup.add(who);
  const person = toolsFor(track, who).add;
  const waist = seatY - 0.13;
  buildTorso(person, who, look, -0.42, waist, seatZ - 0.04, -0.11);
  person(rod([-0.57, waist + 0.38, seatZ - 0.05], [-0.31, waist + 0.04, seatZ + 0.07], 0.016, 4), '#15151a'); // belt
  rig.driverHeadGroup = new THREE.Group();
  rig.driverHeadGroup.position.set(-0.42, waist + 0.58, seatZ - 0.09);
  who.add(rig.driverHeadGroup);
  buildHead(person, rig.driverHeadGroup, look, rig.driverStyle?.hat);
  const arms = (rig.driverArmsGroup = new THREE.Group());
  arms.position.set(-0.42, dashY + 0.04, wheelZ);
  who.add(arms);
  for (const side of [-1, 1]) {
    const shoulder = [side * 0.19, waist + 0.34 - arms.position.y, seatZ - 0.08 - wheelZ];
    buildArm(person, arms, look, shoulder, [side * 0.14, 0.035, -0.015], side);
  }
  if (open) for (const side of [-1, 1]) {
    const x = -0.42 + side * 0.11;
    buildLeg(person, who, [x, waist + 0.04, seatZ], [x, waist + 0.14, seatZ + 0.42], [x, waist - 0.12, seatZ + 0.7], '#33415e');
  }
}

// The finishes a road vehicle swaps in for the rig's plain ones: lacquer that mirrors the street, glass you see into,
// lamps with a lens, and soft light round them and on the road
function finishes(rig, m, tex, s) {
  const { track } = m;
  const paint = (color, look) => track(new ShineMaterial({ color, roughness: 0.3, metalness: 0.36, envMapIntensity: 1.0 }, 'paint', look));
  // an ambulance and a fire engine wear their own coat whatever colour the street hands them
  rig.paintMat = paint(s.coat || rig.color, { flake: s.flake || 0, fade: s.fade || 0, coat: s.coat });
  rig._basePaintRoughness = 0.3;
  rig._basePaintClearcoat = 0;
  const lamp = (color, emissive, emissiveIntensity) => track(new ShineMaterial({ color, emissive, emissiveIntensity, roughness: 0.15, metalness: 0.1 }, 'lamp'));
  rig.headlightMat = lamp('#fffce8', '#fff2b0', 1.8);
  rig.headlightMats = [rig.headlightMat];
  rig.taillightMat = lamp('#e0142f', '#ff1238', 0.85);
  rig.taillightMats = [rig.taillightMat];
  rig.brakeLightMats = [rig.taillightMat];
  rig.taillightGlowMat = track(new GlowMaterial({ map: tex.glow, vertexColors: true, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  return {
    ...m,
    paintMat: rig.paintMat,
    paint: (color) => paint(color, { flake: s.flake || 0 }),
    glassMat: track(new ShineMaterial({ color: '#16303f', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.3, envMapIntensity: 0.6 }, 'glass')),
    plateMat: track(new ShineMaterial({ map: tex.plate, roughness: 0.45 }, 'plate')),
  };
}

export function buildLandVehicle(rig, plainMats, tex) {
  const { track } = plainMats;
  const s = specOf(rig.model);
  const m = finishes(rig, plainMats, tex, s);
  const sh = makeShell(s);
  const body = rig.chassisGroup;
  const { add, flat } = toolsFor(track, body);
  const both = (fn) => { fn(-1); fn(1); };
  const labels = [];
  const label = (text, color, geo) => labels.push({ text, color, geo });
  const box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const rand = seeded(rig.model);
  const shine = s.chrome ? m.chromeMat : m.darkTrimMat;
  const rubber = flat('#101015', { roughness: 0.85 });
  // Van, bus and truck windows. Bus passengers ride with the lights on; the driver is a second pane over the first
  const [w0, w1] = s.winY || [1.28, 1.86];
  const bus = rig.model === 'bus';
  const driverZ = s.tall ? (s.side[0][0] + s.side[0][1]) / 2 - 0.05 : 0;
  const pane = (driver) => track(new ShineMaterial({ color: '#27465c', roughness: 0.06, metalness: 0.4 }, 'window', {
    cab: [w0, w1, bus ? 0.92 : 1.1, s.w - 0.08],
    sit: [bus ? 0.55 : 0, driver, driverZ, rig.model.length * 7],
    seat: bus ? '#2f5f9e' : '#3a2a22',
    lit: { bus: 0.85, ambulance: 0.45, icecream: 0.4, camper: 0.5 }[rig.model] || 0.05,
  }));
  // Armoured slits are only a dark mirror, so they cost no draw of their own
  const wind = s.tall && (s.armored ? flat('#2c4254', { roughness: 0.06, metalness: 0.82, envMapIntensity: 2.1 }) : pane(0));
  // A second lacquer is a draw of its own: cars can spare it, tall vehicles bake theirs in with the other colours
  const second = !s.two ? m.paintMat : s.tall ? flat(s.two, { roughness: 0.28, metalness: 0.2 }) : m.paint(s.two);
  const seam = flat('#0c0c12', { roughness: 0.9 });
  // A shut line: a shadow in the paint with a lit edge beside it
  const gap = (sd, z, y0, y1) => {
    add(shade(sidePanel(sh, sd, z - 0.004, z + 0.004, y0, y1, 0.004), 0.12), m.paintMat);
    add(shade(sidePanel(sh, sd, z + 0.005, z + 0.011, y0, y1, 0.005), 1.45), m.paintMat);
  };
  rig.dirt = { y: sh.sill + (s.tall ? 0.55 : 0.4), amount: GRIMY[rig.model] ?? 0.22 };

  add(shellGeometry(s, sh), m.paintMat);
  const [aF, aR] = s.axles;
  rig.applyZoneDamage = landZoneDamage; // dents laid on this body, in place of the rig's plain slabs
  const trackX = s.track || s.w - 0.12;
  const tireW = s.tall ? 0.28 : s.flare > 0.04 ? 0.29 : 0.23;
  const floorR = s.box ? s.box[0] + 0.1 : sh.zR + 0.12;
  add(new THREE.BoxGeometry(s.w * 1.3, 0.16, sh.zF - 0.15 - floorR), m.wheelWellMat, 0, sh.sill + 0.1, (sh.zF - 0.15 + floorR) / 2);
  if (!s.noArch) {
    const lining = flat('#08080c', { roughness: 1, side: THREE.BackSide });
    for (const az of s.archs ? s.axles.slice(0, s.archs) : s.axles) {
      const liner = new THREE.CylinderGeometry(sh.arch, sh.arch, s.w * 1.9, 16, 1, true, -Math.PI / 2 - 0.1, Math.PI + 0.2);
      liner.rotateZ(Math.PI / 2);
      liner.rotateX(-Math.PI / 2);
      add(liner, lining, 0, s.wheel, az).castShadow = false;
    }
  }

  const sporty = !s.tall && !s.chrome && !['steel', 'white'].includes(s.rim);
  // Lip around every wheel arch
  const boxW = s.box ? s.box[3] : 0;
  const lip = (sd, az, xAt) => {
    const rows = [];
    for (let i = 0; i <= 14; i++) {
      const t = Math.PI * (1 - i / 14);
      rows.push([[sh.arch - 0.01, 0.006], [sh.arch + 0.02, 0.028], [sh.arch + 0.055, 0.006]].map(([r, out]) => {
        const z = az + r * Math.cos(t);
        const y = Math.min(s.wheel + r * Math.sin(t), xAt ? Infinity : sh.top(z) - 0.07);
        return [sd * ((xAt || sh.sideX(z, y)) + out), y, z];
      }));
    }
    add(gridGeometry(rows, sd > 0), sporty ? m.paintMat : shine);
  };
  if (!s.noArch) both((sd) => s.axles.forEach((az, i) => {
    if (i < (s.archs ?? 2)) lip(sd, az);
    else if (boxW) lip(sd, az, boxW + 0.006);
  }));

  const zN = sh.zF;
  const zT = s.box ? s.box[0] : sh.zR;
  const noseW = sh.plan(zN);
  const tailW = s.box ? s.box[3] : sh.plan(zT);
  const bumpY = sh.sill + (s.tall ? 0.12 : 0.13);

  // Bumpers, grille, lamps and plates
  const bumper = sporty ? m.paintMat : shine;
  const bumpH = s.tall ? 0.24 : 0.16;
  add(rbox(noseW * 2 + 0.1, bumpH, 0.2, 0.07), bumper, 0, bumpY, zN + 0.02);
  add(rbox(tailW * 2 + 0.06, bumpH - 0.01, 0.2, 0.07), bumper, 0, bumpY, zT - 0.02);
  for (const [w, z] of [[noseW, zN + 0.122], [tailW, zT - 0.122]]) box(w * 2 - 0.04, 0.035, 0.012, sporty ? m.darkTrimMat : rubber, 0, bumpY + 0.025, z);
  if (s.chrome) both((sd) => {
    add(rbox(0.08, 0.24, 0.08, 0.03), m.chromeMat, sd * noseW * 0.5, bumpY + 0.02, zN + 0.13);
    add(rbox(0.08, 0.24, 0.08, 0.03), m.chromeMat, sd * tailW * 0.5, bumpY + 0.02, zT - 0.13);
  });
  if (sporty) {
    box(noseW * 1.1, 0.06, 0.02, m.wheelWellMat, 0, bumpY - 0.035, zN + 0.116);
    add(rbox(noseW * 1.75, 0.035, 0.16, 0.012), m.darkTrimMat, 0, bumpY - 0.09, zN);
    both((sd) => add(cyl(0.045, 0.045, 0.02, 10).rotateX(Math.PI / 2), m.chromeMat, sd * noseW * 0.72, bumpY - 0.035, zN + 0.118)); // fog lamps
  }
  if (s.tail === 'bar' && !s.box) box(tailW * 1.9, 0.17, 0.02, m.darkTrimMat, 0, Math.min(sh.top(zT) - 0.15, bumpY + 0.32), zT - 0.006);
  const hN = sh.top(zN);
  const lampY = Math.min(hN - 0.12, bumpY + (s.tall ? 0.33 : 0.22));
  const lampH = Math.min(0.17, hN - bumpY - 0.14);
  const low = lampH < 0.09;
  if (!low) {
    const gw = noseW * (s.lamps.endsWith('2') ? 0.9 : 1.1);
    add(rbox(gw, lampH, 0.05, 0.02), m.wheelWellMat, 0, lampY, zN + 0.01);
    for (let i = 0; i < 4; i++) box(gw * 0.96, 0.011, 0.02, m.chromeMat, 0, lampY - lampH * 0.36 + (i * lampH * 0.72) / 3, zN + 0.036);
    for (let i = -3; i <= 3; i++) box(0.01, lampH * 0.92, 0.012, m.darkTrimMat, (i * gw) / 7.4, lampY, zN + 0.047);
    for (const [w, h, x, y] of [[gw + 0.03, 0.018, 0, lampH / 2], [gw + 0.03, 0.018, 0, -lampH / 2], [0.018, lampH, gw / 2, 0], [0.018, lampH, -gw / 2, 0]]) box(w, h, 0.03, m.chromeMat, x, lampY + y, zN + 0.04);
  }
  // Maker's emblem: a ring with a sun-dot, on the nose
  const badgeY = low ? hN - 0.05 : lampY;
  add(new THREE.TorusGeometry(0.038, 0.008, 5, 12), m.chromeMat, 0, badgeY, zN + 0.058);
  add(ball(0.014, 1, 1, 0.6, 7), '#e0a53a', 0, badgeY, zN + 0.058);
  both((sd) => {
    const lx = noseW - 0.18;
    const mount = (geo, x, y, z) => add(geo, rig.headlightMat, sd * x, y, z);
    if (s.lamps === 'slim' || low) {
      const y = Math.max(hN - 0.09, bumpY + 0.105);
      box(0.39, 0.085, 0.04, m.chromeMat, sd * (lx - 0.06), y, zN + 0.012);
      mount(rbox(0.36, 0.06, 0.06, 0.02), lx - 0.06, y, zN + 0.02);
      for (const dx of [-0.09, 0, 0.09]) box(0.008, 0.062, 0.006, m.darkTrimMat, sd * (lx - 0.06 + dx), y, zN + 0.051);
    }
    else if (s.lamps.startsWith('round')) {
      const r = Math.min(0.088, lampH * 0.62);
      for (const dx of s.lamps === 'round2' ? [0, 0.2] : [0]) {
        add(cyl(r + 0.012, r + 0.004, 0.05, 14).rotateX(Math.PI / 2), m.chromeMat, sd * (lx - dx), lampY, zN + 0.012);
        add(new THREE.TorusGeometry(r, 0.013, 5, 16), m.chromeMat, sd * (lx - dx), lampY, zN + 0.04);
        mount(new THREE.SphereGeometry(r * 0.92, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1).rotateX(Math.PI / 2), lx - dx, lampY, zN + 0.035);
      }
    } else {
      for (const dx of s.lamps === 'square2' ? [0, 0.21] : [0]) {
        box(0.215, lampH * 0.85 + 0.03, 0.04, m.chromeMat, sd * (lx - dx), lampY, zN + 0.014);
        mount(rbox(0.19, lampH * 0.85, 0.06, 0.025), lx - dx, lampY, zN + 0.022);
        for (const gx of [-0.045, 0, 0.045]) box(0.007, lampH * 0.75, 0.006, m.chromeMat, sd * (lx - dx) + gx, lampY, zN + 0.054);
      }
    }
    add(rbox(0.08, 0.055, 0.05, 0.015), m.amberMat, sd * (noseW - 0.06), bumpY + (low ? 0.02 : 0), zN + 0.11);

    // Tail lamps, each in its own frame and split by ribs
    const ty = Math.min((s.box ? 1.05 : sh.top(zT)) - 0.15, bumpY + 0.32);
    const tx = tailW - 0.17;
    if (s.tail === 'tall') {
      const x = sd * (tailW - 0.12);
      const y = ty + (s.tall ? 0.1 : -0.02);
      box(0.16, 0.335, 0.02, m.chromeMat, x, y, zT - 0.008);
      add(rbox(0.13, 0.3, 0.05, 0.02), rig.taillightMat, x, y, zT - 0.02);
      for (const dy of [-0.05, 0.05]) box(0.132, 0.012, 0.008, m.darkTrimMat, x, y + dy, zT - 0.046);
      box(0.1, 0.06, 0.012, m.amberMat, x, y + 0.1, zT - 0.044);
    } else if (s.tail === 'round') {
      for (const dx of [0, 0.19]) {
        add(cyl(0.072, 0.072, 0.05, 14).rotateX(Math.PI / 2), rig.taillightMat, sd * (tx - dx), ty, zT - 0.02);
        add(new THREE.TorusGeometry(0.078, 0.012, 4, 14), m.chromeMat, sd * (tx - dx), ty, zT - 0.042);
        add(cyl(0.024, 0.024, 0.02, 8).rotateX(Math.PI / 2), m.darkTrimMat, sd * (tx - dx), ty, zT - 0.042);
      }
    } else {
      const w = tailW * 0.62;
      const h = s.tail === 'grid' ? 0.16 : 0.12;
      add(rbox(w, h, 0.05, 0.02), rig.taillightMat, sd * tailW * 0.6, ty, zT - 0.02);
      for (let i = 1; i < (s.tail === 'grid' ? 7 : 4); i++) box(0.011, h + 0.008, 0.008, m.darkTrimMat, sd * (tailW * 0.6 - w / 2 + (w * i) / (s.tail === 'grid' ? 7 : 4)), ty, zT - 0.047);
      if (s.tail === 'grid') for (const dy of [-0.035, 0.035]) box(w + 0.008, 0.011, 0.008, m.darkTrimMat, sd * tailW * 0.6, ty + dy, zT - 0.047);
      box(w + 0.03, 0.014, 0.012, m.chromeMat, sd * tailW * 0.6, ty + h / 2 + 0.008, zT - 0.04);
      box(w * 0.22, h * 0.7, 0.012, m.amberMat, sd * (tailW * 0.6 + w * 0.36), ty, zT - 0.045);
    }
    add(rbox(0.09, 0.05, 0.05, 0.015), m.reverseLightMat, sd * tailW * 0.34, bumpY + 0.13, zT - 0.015);
  });
  const glow = (w, h, color, x, y, z, turn) => {
    const g = new THREE.PlaneGeometry(w, h);
    if (turn === 'road') g.rotateX(-Math.PI / 2);
    else if (turn) g.rotateY(Math.PI);
    const c = new THREE.Color(color);
    const colors = new Float32Array(12);
    for (let i = 0; i < 4; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g.translate(x, y, z);
  };
  const tailY = Math.min((s.box ? 1.05 : sh.top(zT)) - 0.15, bumpY + 0.32);
  const glows = mergeGeometries([
    ...[-1, 1].map((sd) => glow(0.55, 0.32, '#ff1a3c', sd * (tailW - 0.17), tailY, zT - 0.075, true)),
    ...[-1, 1].map((sd) => glow(0.85, 0.6, '#ffe2a6', sd * (noseW - 0.2), lampY, zN + 0.14)),
    glow(tailW * 2.3, 2.0, '#8a0d22', 0, 0.055, zT - 0.85, 'road'),
    glow(noseW * 2.6, 3.2, '#c79d57', 0, 0.06, zN + 1.5, 'road'),
  ]);
  const halo = add(glows, rig.taillightGlowMat);
  halo.castShadow = false;
  rig.group.add(halo); // the light stays on the road while the body pitches and rolls
  for (const [z, turn] of [[zN + 0.121, 0], [zT - 0.121, Math.PI]]) {
    box(0.49, 0.175, 0.012, m.chromeMat, 0, bumpY, z);
    add(new THREE.PlaneGeometry(0.43, 0.125), m.plateMat, 0, bumpY, z + (turn ? -0.008 : 0.008)).rotation.y = turn;
    for (const x of [-0.19, 0.19]) box(0.018, 0.018, 0.008, m.darkTrimMat, x, bumpY + 0.064, z + (turn ? -0.01 : 0.01));
  }
  both((sd) => {
    const x = sd * tailW * 0.55;
    add(cyl(0.048, 0.048, 0.2, 10, true).rotateX(Math.PI / 2), m.chromeMat, x, sh.sill + 0.02, zT - 0.04);
    add(new THREE.TorusGeometry(0.048, 0.008, 4, 10), m.chromeMat, x, sh.sill + 0.02, zT - 0.14);
    add(new THREE.CircleGeometry(0.046, 10).rotateY(Math.PI), m.wheelWellMat, x, sh.sill + 0.02, zT - 0.125);
  });
  // Under the floor: chassis rails, axles, silencer and the exhaust run
  const low0 = sh.sill - 0.03;
  both((sd) => box(0.09, 0.09, sh.zF - floorR - 0.5, m.wheelWellMat, sd * 0.42, low0 + 0.03, (sh.zF + floorR) / 2));
  for (const az of s.axles) add(cyl(0.04, 0.04, trackX * 2, 6).rotateZ(Math.PI / 2), m.darkTrimMat, 0, s.wheel, az);
  add(ball(0.14, 1.2, 0.9, 1, 8), m.darkTrimMat, 0, s.wheel, aR);
  add(cyl(0.11, 0.11, 0.6, 8).rotateX(Math.PI / 2), m.darkTrimMat, 0.3, low0, aR + 0.75);
  add(rod([0.3, low0, aR + 1.05], [0.25, low0, aF - 0.5], 0.035), m.darkTrimMat);
  add(rod([0.3, low0, aR + 0.45], [tailW * 0.55, sh.sill + 0.02, zT + 0.05], 0.035), m.darkTrimMat);

  // Glass house
  const seatZ = s.seatZ ?? -0.2;
  if (s.cab) {
    const [b0, b1, , r1, roofY] = s.cab;
    const { cy, pow, hw, at, point, arc } = glassHouse(s, sh);
    // The angle at which the glass ring passes a share of the half width or length
    const zAngle = (f) => { const t = Math.sign(f) * Math.abs(f) ** (pow / 2); return Math.asin(THREE.MathUtils.clamp(t, -1, 1)); };
    // Dark cabin floor so the paint never shows through the windows
    // It dips with a falling boot lid, or its corners poke out through the paint behind the cab
    const cuts = s.boxy ? 1 : 8; // a flat belt needs no steps
    const floor = Array.from({ length: cuts + 1 }, (_, i) => {
      const z = b0 + 0.05 + ((b1 - b0 - 0.1) * i) / cuts;
      return [-1, -0.5, 0, 0.5, 1].map((f) => [f * hw * 0.9, Math.min(cy + 0.055, sh.top(z) + 0.03 * (1 - f * f) + 0.007), z]);
    });
    add(gridGeometry(floor), m.wheelWellMat);
    // Wipers parked at the foot of the windscreen
    for (const [a0, a1] of [[Math.PI * 0.66, Math.PI * 0.54], [Math.PI * 0.49, Math.PI * 0.36]]) {
      const foot = point(a0, 0.03, 0.03);
      const tip = point(a1, 0.17, 0.03);
      add(rod(foot, tip, 0.008, 4), seam);
      add(rod(point(a0 - 0.05, 0.07, 0.022), point(a1 - 0.03, 0.2, 0.022), 0.011, 4), rubber);
      add(ball(0.02, 1, 1, 1, 6), m.darkTrimMat, ...foot);
    }
    if (s.open) {
      add(arc(Math.PI * 0.2, Math.PI * 0.8, 0, 0.92, 0, 20), m.glassMat).castShadow = false;
      add(arc(Math.PI * 0.19, Math.PI * 0.81, 0.9, 0.98, 0.012, 20, 1), shine);
      add(arc(Math.PI * 0.19, Math.PI * 0.81, 0, 0.05, 0.014, 20, 1), shine);
      both((sd) => add(arc(sd > 0 ? Math.PI * 0.17 : Math.PI * 0.8, sd > 0 ? Math.PI * 0.2 : Math.PI * 0.83, 0, 0.98, 0.014, 3), shine));
      if (s.cage) {
        const bar = (pts) => add(pipe(pts, 0.035, 20), m.chromeMat);
        bar([[-0.66, 0.8, -0.72], [-0.62, 1.5, -0.62], [0.62, 1.5, -0.62], [0.66, 0.8, -0.72]]);
        both((sd) => { bar([[sd * 0.6, 1.5, -0.62], [sd * 0.58, 1.48, 0.1], [sd * 0.66, 0.84, 0.66]]); bar([[sd * 0.6, 1.48, -0.62], [sd * 0.55, 0.85, -1.4]]); });
        for (const x of [-0.36, -0.12, 0.12, 0.36]) {
          add(cyl(0.075, 0.06, 0.08, 10).rotateX(Math.PI / 2), m.chromeMat, x, 1.62, -0.6);
          add(new THREE.CircleGeometry(0.062, 10), rig.headlightMat, x, 1.62, -0.556);
        }
      } else {
        // Folded hood behind the seats
        add(rbox(hw * 1.75, 0.13, 0.32, 0.06), flat('#20181c', { roughness: 0.9 }), 0, cy + 0.08, b0 + 0.18);
      }
    } else {
      add(arc(0, Math.PI * 2, 0, 0.93, 0, 56), m.glassMat).castShadow = false;
      // Roof skin with a soft crown
      const rows = [];
      for (const [v, k, lift] of [[0.86, 1, 0], [0.95, 1, 0], [1, 0.97, 0], [1, 0.9, 0.025], [1, 0.6, 0.045], [1, 0.02, 0.052]]) {
        const row = [];
        const c = at(v).c;
        for (let i = 0; i <= 56; i++) {
          const p = point((i / 56) * Math.PI * 2, v, 0.014);
          row.push([p[0] * k, p[1] + lift, c + (p[2] - c) * k]);
        }
        rows.push(row);
      }
      add(gridGeometry(rows, false), s.vinyl ? flat(s.vinyl, { roughness: 0.8 }) : s.two ? second : m.paintMat);
      // Pillars are strips of the same surface, so they always follow the glass
      const pillars = s.boxy ? [[0.93, 0.965], [-0.98, -0.95]] : [[0.925, 0.96], [-0.955, -0.84]];
      const doors = s.doors || 2;
      if (doors === 4) pillars.push([-0.06, 0.02]);
      if (doors === 6) pillars.push([0.36, 0.42], [-0.1, -0.05], [-0.55, -0.49]);
      if (doors === 2 && b1 - b0 > 2) pillars.push([-0.34, -0.26]);
      for (const [f0, f1] of pillars) {
        const a0 = zAngle(f0);
        const a1 = zAngle(f1);
        add(arc(a0, a1, 0, 0.9, 0.012, 3), m.paintMat);
        add(flipFaces(arc(Math.PI - a0, Math.PI - a1, 0, 0.9, 0.012, 3)), m.paintMat);
      }
      // Window surrounds, drip rail and the split in front of the door mirrors
      add(arc(0, Math.PI * 2, 0, 0.045, 0.016, 56, 1), shine);
      add(arc(0, Math.PI * 2, 0.85, 0.872, 0.02, 56, 1), shine);
      both((sd) => add(rod(point(sd > 0 ? zAngle(0.66) : Math.PI - zAngle(0.66), 0.03, 0.018), point(sd > 0 ? zAngle(0.6) : Math.PI - zAngle(0.6), 0.87, 0.018), 0.009, 4), shine));
      if (b0 < sh.zR + 0.5) add(rod(point(-Math.PI * 0.62, 0.08, 0.02), point(-Math.PI * 0.45, 0.28, 0.02), 0.009, 4), seam); // rear wiper
    }
    const sy = s.seat || 0;
    fitCabin(rig, m, { seatY: 0.72 + sy, seatZ, dashY: Math.max(cy + 0.02, 0.92 + sy * 0.8), dashZ: Math.min(b1 - 0.42, seatZ + 0.72), off: sy, rvY: roofY - 0.12, rvZ: r1 + 0.02, kx: Math.min(1, s.w / 0.92), rear: !s.open && (s.doors || 2) >= 4 && seatZ - 0.95 > b0 + 0.1, open: s.open });
    // Aerial on the rear wing
    if (!s.cage && !s.engine) {
      const z = Math.max(sh.zR + 0.4, b0 - 0.25);
      const x = -(sh.sideX(z, sh.top(z)) - 0.12);
      add(cyl(0.02, 0.03, 0.04, 8), m.darkTrimMat, x, sh.top(z) + 0.03, z);
      add(rod([x, sh.top(z) + 0.03, z], [x, sh.top(z) + 0.72, z - 0.16], 0.008, 4, 0.004), m.chromeMat);
      add(ball(0.014, 1, 1, 1, 6), m.chromeMat, x, sh.top(z) + 0.72, z - 0.16);
    }
    // Shut lines of bonnet and boot lid
    const lid = (z0, z1) => {
      if (z1 - z0 < 0.25) return;
      both((sd) => {
        add(shade(topPanel(sh, z0, z1, sd * 0.792, sd * 0.803, 0.008, 1), 0.12), m.paintMat);
        add(shade(topPanel(sh, z0, z1, sd * 0.772, sd * 0.788, 0.009, 1), 1.4), m.paintMat);
      });
      add(shade(topPanel(sh, z1 - 0.012, z1, -0.8, 0.8, 0.008), 0.12), m.paintMat);
    };
    if (!s.engine) lid(b1 + 0.06, zN - 0.1);
    if (!s.box && !s.bed && !s.engine) lid(sh.zR + (s.duck ? 0.42 : 0.08), b0 - 0.05);
    // Bonnet creases lie on the curve of the lid: straight rods dipped into it and showed as a row of slits
    if (!s.stripe && !s.engine) both((sd) => add(shade(topPanel(sh, b1 + 0.12, zN - 0.18, sd * 0.29, sd * 0.31, 0.008, 1), 1.35), m.paintMat));
  }

  // Shut lines, handles, mirrors, sill trim
  const seamsAt = s.cab && !s.open && !s.engine
    ? { 2: [s.cab[1] - 0.12, Math.max(s.cab[0] + 0.7, aR + sh.arch + 0.1)], 4: [s.cab[1] - 0.12, (s.cab[0] + s.cab[1]) / 2 - 0.03, Math.max(s.cab[0] + 0.35, aR + sh.arch + 0.06)], 6: [s.cab[1] - 0.12, 1.1, -0.2, -1.4] }[s.doors || 2]
    : s.tall ? [s.side[0][1] - 0.02, s.side[0][0] - 0.06] : s.open ? [0.55, -0.6] : [];
  // The flank between the wheel arches and past them
  const flanks = [[sh.zR + 0.1, aR - sh.arch - 0.05], [aR + sh.arch + 0.05, aF - sh.arch - 0.05], [aF + sh.arch + 0.05, zN - 0.14]].map(([a, b]) => [Math.max(a, sh.zR + 0.1), b]).filter(([a, b]) => b - a > 0.3); // a short stub over a lamp reads as a sleepy eyelid
  both((sd) => {
    seamsAt.forEach((z, i) => {
      if (Math.abs(z - aF) < sh.arch) z = aF - sh.arch - 0.05;
      const y1 = s.tall ? sh.top(z) - 0.3 : sh.top(z) - 0.09;
      gap(sd, z, sh.sill + 0.07, y1);
      if (i === 0) return;
      const hy = s.tall ? 1.12 : sh.top(z) - (s.livery ? 0.12 : 0.2);
      const hx = sh.sideX(z + 0.16, hy);
      add(rbox(0.012, 0.07, 0.21, 0.005), m.darkTrimMat, sd * (hx + 0.006), hy, z + 0.16);
      add(rbox(0.03, 0.03, 0.16, 0.012), m.chromeMat, sd * (hx + 0.026), hy, z + 0.16);
      add(cyl(0.012, 0.012, 0.012, 7).rotateZ(Math.PI / 2), m.chromeMat, sd * (sh.sideX(z + 0.29, hy) + 0.007), hy - 0.005, z + 0.29); // lock
    });
    const z0 = Math.max(aR + sh.arch + 0.04, sh.zR + 0.1);
    const z1 = aF - sh.arch - 0.04;
    if (!s.noArch) {
      add(sidePanel(sh, sd, z0, z1, sh.sill + 0.005, sh.sill + 0.08, 0.012), m.darkTrimMat);
      add(sidePanel(sh, sd, z0, z1, sh.sill + 0.078, sh.sill + 0.09, 0.016), m.chromeMat);
      if (!s.tall && !s.checker && !s.police && !s.livery && !s.wood) for (const [a, b] of flanks) {
        add(sidePanel(sh, sd, a, b, sh.sill + 0.34, sh.sill + 0.366, 0.01), s.chrome || s.trim ? m.chromeMat : m.darkTrimMat);
      }
    }
    if (s.two && !s.tall && !s.livery) add(sidePanel(sh, sd, sh.zR + 0.08, aF - 0.2, 0.74, 0.86, 0.006), second);
    if (s.pin) for (const [a, b] of flanks) add(sidePanel(sh, sd, a, b, sh.sill + 0.42, sh.sill + 0.437, 0.012), s.pin);
    if (s.wood) {
      add(sidePanel(sh, sd, z0, z1, sh.sill + 0.1, 0.78, 0.006), flat('#8a5a33', { roughness: 0.7 }));
      for (const y of [sh.sill + 0.1, sh.sill + 0.27, 0.78]) add(sidePanel(sh, sd, z0, z1, y - 0.012, y + 0.012, 0.012), flat('#d9b98a', { roughness: 0.6 }));
    }
    if (s.vents) for (let i = 0; i < 4; i++) add(sidePanel(sh, sd, aR + sh.arch + 0.05, aR + sh.arch + 0.42, 0.5 + i * 0.065, 0.525 + i * 0.065, 0.008), m.wheelWellMat);
    if (s.band) add(sidePanel(sh, sd, sh.zR + 0.03, sh.zF - 0.2, 1.08, s.tall && s.winY ? 1.36 : 1.2, 0.006), flat(s.band));
    if (s.checker) add(sidePanel(sh, sd, z0, z1, 0.45, 0.83, 0.008), flat('#ffffff', { map: tex.checker, roughness: 0.5 }));
    if (s.police) {
      add(sidePanel(sh, sd, z0, z1, sh.sill + 0.08, 0.84, 0.006), flat('#14284f'));
      add(sidePanel(sh, sd, z0, z1, 0.62, 0.65, 0.011), flat('#f5b83d'));
    }
    if (s.livery) {
      add(sidePanel(sh, sd, z0, z1, sh.sill + 0.12, 0.84, 0.007), second);
      add(sidePanel(sh, sd, z0, z1, 0.545, 0.575, 0.012), flat('#f5b83d'));
      add(sidePanel(sh, sd, z0, z1, 0.505, 0.54, 0.012), flat('#14603f'));
      for (const [a, b] of flanks) if (b < z0 + 0.1 || a > z1 - 0.1) add(sidePanel(sh, sd, a, b, 0.6, 0.64, 0.008), second);
    }
    // Side markers and the fuel flap
    // (short noses and tails have no flank left past the wheel to carry them)
    if (aF + sh.arch + 0.2 < sh.zF - 0.03) add(sidePanel(sh, sd, aF + sh.arch + 0.08, aF + sh.arch + 0.2, s.tall ? 0.78 : 0.6, s.tall ? 0.84 : 0.645, 0.012), m.amberMat);
    if (sh.zR + 0.27 < aR - sh.arch) add(sidePanel(sh, sd, sh.zR + 0.16, sh.zR + 0.27, s.tall ? 0.78 : 0.6, s.tall ? 0.84 : 0.645, 0.012), rig.taillightMat);
    if (sd < 0 && !s.box) {
      const z = s.tall ? aR - sh.arch - 0.2 : aR - 0.08;
      const y = s.tall ? 1.02 : sh.top(z) - 0.13;
      add(cyl(0.062, 0.062, 0.014, 14).rotateZ(Math.PI / 2), m.chromeMat, -(sh.sideX(z, y) + 0.004), y, z);
      add(cyl(0.044, 0.044, 0.014, 12).rotateZ(Math.PI / 2), m.paintMat, -(sh.sideX(z, y) + 0.008), y, z);
    }
    // A few scratches, never the same on two models
    if (rig.dirt.amount > 0.3 && !s.livery) for (let i = 0; i < 3; i++) {
      const [a, b] = flanks[Math.floor(rand() * flanks.length)];
      const len = Math.min(b - a, 0.05 + rand() * 0.12);
      const z = a + rand() * (b - a - len);
      const y = sh.sill + 0.12 + rand() * 0.22;
      const rows = [z, z + len].map((pz, k) => [y, y + 0.006].map((py) => [sd * (sh.sideX(pz, py) + 0.02), py + k * 0.03, pz]));
      add(gridGeometry(rows, sd > 0), '#cfc6bd');
    }
    if (!s.cage && !s.engine) {
      const mz = s.tall ? s.side[0][1] + 0.08 : s.cab[1] - 0.32;
      const my = s.tall ? 1.55 : sh.top(mz) + 0.11;
      const mx = sh.sideX(mz, my) + (s.tall ? 0.18 : 0.08);
      add(s.tall ? rbox(0.14, 0.36, 0.11, 0.05) : ball(0.062, 1.6, 1.02, 0.95, 10), s.tall ? m.darkTrimMat : m.paintMat, sd * mx, my, mz);
      add(new THREE.PlaneGeometry(s.tall ? 0.11 : 0.145, s.tall ? 0.3 : 0.082).rotateY(Math.PI), m.mirrorGlassMat, sd * mx, my, mz - 0.058);
      const foot = sh.sideX(mz, Math.min(my - 0.07, sh.top(mz) - 0.02)) - 0.02;
      add(rod([sd * foot, s.tall ? my - 0.2 : sh.top(mz) - 0.02, mz], [sd * mx, my - 0.04, mz], 0.022, 6), m.darkTrimMat);
      if (s.tall) add(rod([sd * foot, my + 0.26, mz], [sd * mx, my + 0.16, mz], 0.016, 5), m.darkTrimMat);
    }
    // Mud flaps behind the working vehicles' wheels
    if (s.tall || s.bed || s.boxy) for (const az of s.axles) {
      const z = az - s.wheel - 0.13;
      if (z > sh.zR + 0.1 && !s.box) box(0.3, 0.3, 0.025, rubber, sd * (trackX - 0.02), sh.sill - 0.03, z);
    }
  });

  if (s.tall) {
    add(topPanel(sh, s.wind[0] - 0.05, s.wind[1] + 0.04, -1, 1, 0.007), m.darkTrimMat);
    add(topPanel(sh, s.wind[0], s.wind[1], -0.97, 0.97, 0.012), wind);
    // Windscreen: split and wipers
    const screen = (x, z, lift = 0.03) => [x, sh.top(z) + lift, z + lift * 0.6];
    const wl = s.wind[1] - s.wind[0];
    add(rod(screen(0, s.wind[0], 0.02), screen(0, s.wind[1], 0.02), 0.02, 5), m.darkTrimMat);
    for (const x of [-0.45, 0.38]) add(rod(screen(x * s.w, s.wind[1] - 0.02, 0.04), screen((x + 0.4) * s.w, s.wind[1] - wl * 0.13, 0.04), 0.012, 4), seam); // parked at the foot of the glass
    // The man at the wheel shows on his own side window and through the screen
    if (!rig.seatedDriver) { rig.seatedDriver = new THREE.Group(); rig.seatedDriver.visible = false; body.add(rig.seatedDriver); }
    const driverPane = !s.armored && pane(1);
    if (driverPane) {
      add(topPanel(sh, s.wind[0], s.wind[1], -0.97, -0.06, 0.0135), driverPane, 0, 0, 0, rig.seatedDriver);
      add(sidePanel(sh, -1, ...s.side[0], w0, w1, 0.0135), driverPane, 0, 0, 0, rig.seatedDriver);
    }
    both((sd) => {
      const doors = sd > 0 ? s.doorsAt || [] : [];
      s.side.forEach(([z0, z1], i) => {
        if (doors.includes(i)) {
          const mid = (z0 + z1) / 2;
          add(sidePanel(sh, sd, z0 - 0.05, z1 + 0.05, sh.sill + 0.06, w1 + 0.05, 0.008), m.darkTrimMat);
          add(sidePanel(sh, sd, z0, mid - 0.025, 0.74, w1, 0.015), wind);
          add(sidePanel(sh, sd, mid + 0.025, z1, 0.74, w1, 0.015), wind);
          for (const z of [mid - 0.09, mid + 0.09]) add(rod([sd * (sh.sideX(z, 1) + 0.04), 0.85, z], [sd * (sh.sideX(z, 1.5) + 0.04), 1.5, z], 0.016, 5), m.chromeMat);
          add(sidePanel(sh, sd, z0 - 0.05, z1 + 0.05, sh.sill + 0.02, sh.sill + 0.1, 0.03), m.chromeMat); // step
          return;
        }
        add(sidePanel(sh, sd, z0 - 0.035, z1 + 0.035, w0 - 0.035, w1 + 0.035, 0.006), m.darkTrimMat);
        add(sidePanel(sh, sd, z0, z1, w0, w1, 0.012), wind);
        if (s.armored || i || sd > 0) add(sidePanel(sh, sd, z0, z1, w1 - 0.2, w1 - 0.185, 0.022), m.chromeMat); // sliding pane
      });
      add(sidePanel(sh, sd, sh.zR + 0.1, s.wind[0] - 0.7, sh.top(0) - 0.165, sh.top(0) - 0.14, 0.01), m.darkTrimMat);
      if (s.two) add(sidePanel(sh, sd, sh.zR + 0.03, sh.zF - 0.32, 1.02, 1.1, 0.008), m.chromeMat);
    });
    if (s.two) both((sd) => add(sidePanel(sh, sd, sh.zR + 0.05, 1.0, w1 + 0.04, sh.top(0) - 0.13, 0.007), second));
    if (!s.box) {
      const coach = !!s.doorsAt;
      add(new THREE.PlaneGeometry(tailW * 1.5 + 0.09, 0.64).rotateY(Math.PI), m.darkTrimMat, 0, (w0 + w1) / 2, zT - 0.016);
      if (!coach) for (const sd of [-1, 1]) {
        box(0.14, 0.035, 0.03, m.chromeMat, sd * 0.13, 1.05, zT - 0.02);
        for (const y of [0.75, 1.75]) box(0.05, 0.12, 0.04, m.darkTrimMat, sd * tailW * 0.86, y, zT - 0.02); // hinges
      }
      add(new THREE.PlaneGeometry(tailW * 1.5, 0.55).rotateY(Math.PI), wind, 0, (w0 + w1) / 2, zT - 0.02);
      if (!coach) {
        box(0.02, sh.top(zT) - sh.sill - 0.4, 0.02, seam, 0, (sh.top(zT) + sh.sill) / 2, zT - 0.012);
        add(rod([0.1, (w0 + w1) / 2 - 0.2, zT - 0.04], [0.5, (w0 + w1) / 2 + 0.05, zT - 0.04], 0.01, 4), seam);
      } else {
        box(0.9, 0.3, 0.03, m.darkTrimMat, 0, w1 + 0.24, zT - 0.012);
        label('7  CENTRAL', '#ffb020', new THREE.PlaneGeometry(0.8, 0.2).rotateY(Math.PI).translate(0, w1 + 0.24, zT - 0.03));
        both((sd) => add(rbox(0.55, 0.24, 0.02, 0.01), '#e9eef2', sd * 0.62, 1.34, zT - 0.012)); // engine access hatches
        box(tailW * 1.8, 0.1, 0.012, flat(s.band), 0, 1.6, zT - 0.012);
      }
    }
    // Roof drip rails and marker lamps
    const top0 = Math.min(s.wind[0] - 0.1, sh.zF - 0.5);
    both((sd) => add(rod([sd * (sh.sideX(sh.zR + 0.2, sh.top(0) - 0.12) - 0.02), sh.top(0) - 0.09, sh.zR + 0.2], [sd * (sh.sideX(top0, sh.top(0) - 0.12) - 0.02), sh.top(0) - 0.09, top0], 0.02, 5), m.chromeMat));
    for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) add(rbox(0.09, 0.05, 0.06, 0.015), m.amberMat, x * s.w, sh.top(top0) + 0.035, top0 - 0.02);
  }

  // Extras that give each vehicle its character
  if (s.box) {
    const [z0, z1, h, w] = s.box;
    const skin = s.painted ? m.paintMat : flat('#eef1f4', { roughness: 0.42, metalness: 0.25 });
    const half = Math.acos(THREE.MathUtils.clamp((0.75 - s.wheel) / sh.arch, -1, 1));
    const side = new THREE.Shape();
    side.moveTo(z0, 0.75);
    side.lineTo(aR - sh.arch * Math.sin(half), 0.75); // absarc joins on only after a first line
    side.absarc(aR, s.wheel, sh.arch, Math.PI / 2 + half, Math.PI / 2 - half, true);
    side.lineTo(z1, 0.75);
    side.lineTo(z1, h);
    side.lineTo(z0, h);
    const body3 = new THREE.ExtrudeGeometry(side, { depth: w * 2, curveSegments: 14, bevelEnabled: false });
    add(body3.rotateY(-Math.PI / 2).translate(w, 0, 0), skin);
    // Corner posts and roof edges
    both((sd) => {
      for (const z of [z0, z1]) add(rbox(0.08, h - 0.75, 0.08, 0.025), m.alloyMat, sd * w, (h + 0.75) / 2, z);
      add(rbox(0.07, 0.07, z1 - z0, 0.02), m.alloyMat, sd * w, h, (z0 + z1) / 2);
    });
    both((sd) => {
      if (s.painted) {
        for (let i = 0; i < 4; i++) {
          const z = z0 + 0.8 + i * 1.3;
          add(rbox(0.03, 0.95, 1.12, 0.012), m.alloyMat, sd * (w + 0.005), 1.73, z);
          for (let k = 0; k < 5; k++) box(0.008, 0.012, 1.02, m.darkTrimMat, sd * (w + 0.022), 1.5 + k * 0.15, z);
          box(0.03, 0.04, 0.24, m.chromeMat, sd * (w + 0.028), 1.34, z);
        }
        box(0.02, 0.1, z1 - z0 - 0.1, flat(s.band), sd * (w + 0.008), 1.18, (z0 + z1) / 2);
        add(rod([sd * (w + 0.09), h - 0.12, z0 + 0.15], [sd * (w + 0.09), h - 0.12, z1 - 0.15], 0.025, 6), m.chromeMat);
        for (const z of [z0 + 0.2, (z0 + z1) / 2, z1 - 0.2]) box(0.1, 0.04, 0.04, m.chromeMat, sd * (w + 0.045), h - 0.12, z);
        add(new THREE.TorusGeometry(0.3, 0.07, 6, 16).rotateY(Math.PI / 2), flat('#c9b489', { roughness: 0.9 }), sd * (w + 0.06), 1.0, z1 - 0.55); // hose reel
        for (const dz of [-0.14, 0, 0.14]) add(cyl(0.05, 0.05, 0.03, 10).rotateZ(Math.PI / 2), m.chromeMat, sd * (w + 0.02), 1.02, z1 - 1.35 + dz);
      } else {
        for (let z = z0 + 0.45; z < z1 - 0.2; z += 0.55) box(0.015, h - 1.02, 0.035, m.alloyMat, sd * (w + 0.008), (h + 0.8) / 2, z);
        label('MULE & SONS', '#e0326e', new THREE.PlaneGeometry(3.0, 0.5).rotateY((sd * Math.PI) / 2).translate(sd * (w + 0.022), 2.15, (z0 + z1) / 2));
        label('HAULAGE  •  555-0137', '#27324a', new THREE.PlaneGeometry(2.4, 0.22).rotateY((sd * Math.PI) / 2).translate(sd * (w + 0.022), 1.68, (z0 + z1) / 2));
        add(new THREE.BoxGeometry(0.02, 0.09, z1 - z0 - 0.2), flat('#e0326e'), sd * (w + 0.012), 1.35, (z0 + z1) / 2);
      }
      const front = aR + sh.arch + 0.08;
      add(rbox(0.06, 0.16, z1 - front - 0.1, 0.02), m.darkTrimMat, sd * (w - 0.04), 0.62, (front + z1 - 0.1) / 2);
      // Fuel tank and mud flaps
      add(cyl(0.24, 0.24, 0.9, 14).rotateX(Math.PI / 2), m.alloyMat, sd * (w - 0.28), 0.48, aR + sh.arch + 0.8);
      for (const dz of [-0.25, 0.25]) add(new THREE.TorusGeometry(0.245, 0.018, 4, 14), m.darkTrimMat, sd * (w - 0.28), 0.48, aR + sh.arch + 0.8 + dz);
      box(0.34, 0.5, 0.025, rubber, sd * (trackX - 0.02), 0.58, aR - s.wheel - 0.16);
    });
    // Rear doors or roller shutter, bar and lamps
    box(w * 1.8, h - 1.0, 0.02, m.alloyMat, 0, (h + 0.8) / 2, z0 - 0.012);
    for (let y = 1.05; y < h - 0.2; y += 0.17) box(w * 1.76, 0.014, 0.012, m.darkTrimMat, 0, y, z0 - 0.026);
    box(0.24, 0.05, 0.05, m.chromeMat, 0, 1.0, z0 - 0.04);
    add(rod([-w * 0.9, 0.42, z0 + 0.02], [w * 0.9, 0.42, z0 + 0.02], 0.05, 8), m.darkTrimMat);
    both((sd) => add(rod([sd * w * 0.6, 0.42, z0 + 0.02], [sd * w * 0.6, 0.76, z0 + 0.1], 0.035), m.darkTrimMat));
    for (const x of [-w * 0.85, 0, w * 0.85]) add(rbox(0.09, 0.06, 0.04, 0.015), rig.taillightMat, x, h - 0.08, z0 - 0.02);
  }
  if (s.ladder) {
    const parts = [];
    for (const sx of [-0.35, 0.35]) parts.push(new THREE.BoxGeometry(0.07, 0.12, 6.2).translate(sx, 0, 0));
    for (let i = 0; i < 18; i++) parts.push(cyl(0.025, 0.025, 0.7, 6).rotateZ(Math.PI / 2).translate(0, 0, -2.95 + i * 0.35));
    const l = add(mergeGeometries(parts), m.alloyMat, 0, 2.72, -0.6);
    l.rotation.x = -0.035;
    add(cyl(0.5, 0.6, 0.3, 18), m.darkTrimMat, 0, 2.48, -2.9);
    box(0.84, 0.42, 0.1, m.darkTrimMat, 0, 2.59, 2.2); // the cradle its head rests in
  }
  if (s.bed) {
    const [z0, z1] = s.bed;
    const y = sh.top(-1.5);
    add(new THREE.BoxGeometry(s.w * 1.66, 0.02, z1 - z0), m.wheelWellMat, 0, y + 0.035, (z0 + z1) / 2);
    for (let x = -0.66; x <= 0.67; x += 0.22) box(0.05, 0.014, z1 - z0 - 0.1, m.darkTrimMat, x, y + 0.052, (z0 + z1) / 2);
    both((sd) => add(rbox(0.09, 0.09, z1 - z0 + 0.1, 0.03), m.paintMat, sd * s.w * 0.86, y + 0.06, (z0 + z1) / 2));
    add(rbox(s.w * 1.75, 0.09, 0.09, 0.03), m.paintMat, 0, y + 0.06, z0);
    // Load: a crate with battens, a spare can, a coil of rope and a roll bar
    add(rbox(0.7, 0.34, 0.6, 0.03), flat('#9a6b3f', { roughness: 0.85 }), 0.3, y + 0.22, -1.95);
    for (const dx of [-0.3, 0, 0.3]) box(0.06, 0.36, 0.63, flat('#6f4a28', { roughness: 0.9 }), 0.3 + dx, y + 0.22, -1.95);
    add(rbox(0.26, 0.36, 0.14, 0.05), flat('#b3332b'), -0.55, y + 0.23, -2.05);
    add(rbox(0.09, 0.05, 0.05, 0.02), m.darkTrimMat, -0.55, y + 0.43, -2.05);
    for (const dy of [0.07, 0.12]) add(new THREE.TorusGeometry(0.19, 0.03, 5, 14).rotateX(Math.PI / 2), flat('#c9b489', { roughness: 0.95 }), -0.38, y + dy, -1.3);
    add(pipe([[-s.w * 0.82, y, z1 - 0.05], [-s.w * 0.76, y + 0.55, z1 - 0.08], [s.w * 0.76, y + 0.55, z1 - 0.08], [s.w * 0.82, y, z1 - 0.05]], 0.04, 20), m.chromeMat);
  }
  if (s.stripe) both((sd) => {
    const mat = flat(s.stripe, { roughness: 0.3 });
    add(topPanel(sh, s.cab[1] + 0.05, sh.zF - 0.04, sd * 0.1, sd * 0.38, 0.007, 2), mat).material.side = THREE.DoubleSide;
    add(topPanel(sh, sh.zR + 0.06, s.cab[0] - 0.05, sd * 0.1, sd * 0.38, 0.007, 2), mat);
  });
  if (s.scoop) {
    add(rbox(0.5, 0.13, 0.62, 0.06), m.paintMat, 0, sh.top(1.1) + 0.05, 1.1);
    add(rbox(0.4, 0.06, 0.05, 0.02), m.wheelWellMat, 0, sh.top(1.1) + 0.06, 1.4);
    for (const x of [-0.1, 0.1]) box(0.012, 0.07, 0.02, m.chromeMat, x, sh.top(1.1) + 0.06, 1.425);
  }
  if (s.wing) {
    add(rbox(s.w * 1.9, 0.045, 0.34, 0.02), m.paintMat, 0, s.wing, sh.zR + 0.2);
    box(s.w * 1.86, 0.02, 0.05, m.darkTrimMat, 0, s.wing + 0.03, sh.zR + 0.05);
    both((sd) => {
      add(rbox(0.05, s.wing - 0.86, 0.2, 0.018), m.darkTrimMat, sd * 0.62, (s.wing + 0.86) / 2, sh.zR + 0.22);
      add(rbox(0.035, 0.15, 0.4, 0.015), m.paintMat, sd * s.w * 0.95, s.wing, sh.zR + 0.2);
    });
  }
  if (s.duck) {
    // A ramp rising from the boot lid to a lip, then back down into it
    const z0 = sh.zR + 0.4;
    const z1 = sh.zR + 0.08;
    const profile = [[z0, sh.top(z0) + 0.022], [z1, sh.top(z1) + 0.11], [z1 - 0.01, sh.top(z1) - 0.01]];
    const half = profile.map(([z]) => sh.sideX(z, sh.top(z)) - 0.09);
    add(gridGeometry(profile.map(([z, y], i) => [-1, -0.5, 0, 0.5, 1].map((f) => [f * half[i], y, z])), true), m.paintMat);
    both((sd) => {
      const [a, b, c] = profile.map(([z, y], i) => [sd * half[i], y, z]);
      add(gridGeometry([[a, sd > 0 ? c : b], [a, sd > 0 ? b : c]]), m.paintMat);
    });
  }
  if (s.fins) both((sd) => {
    const f = new THREE.Shape();
    f.moveTo(0, 0); f.quadraticCurveTo(0.9, 0.02, 1.55, 0.26); f.lineTo(1.5, -0.12); f.lineTo(0, -0.12);
    const g = new THREE.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 8 });
    g.rotateY(Math.PI / 2);
    const x = sd * (s.w - 0.13);
    add(g, m.paintMat, x - 0.025, sh.top(-2) - 0.02, -1.05);
    add(rod([x, sh.top(-2) + 0.01, -1.05], [x, sh.top(-2) + 0.26, -2.57], 0.017, 5), m.chromeMat);
    add(cyl(0.055, 0.04, 0.06, 10).rotateX(Math.PI / 2), rig.taillightMat, x, sh.top(-2) + 0.08, -2.57);
  });
  // Luggage strapped on a roof rack
  const load = (y, z, list) => list.forEach(([x, dz, w, h, d, color]) => {
    add(rbox(w, h, d, 0.05), flat(color, { roughness: 0.75 }), x, y + h / 2, z + dz);
    for (const k of [-0.28, 0.28]) add(rbox(w + 0.02, h + 0.02, 0.05, 0.012), flat('#2a1c14', { roughness: 0.8 }), x, y + h / 2, z + dz + k * d);
    add(new THREE.TorusGeometry(0.055, 0.012, 4, 8, Math.PI), m.darkTrimMat, x, y + h + 0.005, z + dz);
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) box(0.05, 0.05, 0.05, m.chromeMat, x + cx * (w / 2 - 0.02), y + h - 0.02, z + dz + cz * (d / 2 - 0.02));
  });
  if (s.rack) {
    const ry = s.cab[4] + 0.13;
    const rz = (s.cab[2] + s.cab[3]) / 2;
    const rl = (s.cab[3] - s.cab[2]) * 0.8;
    both((sd) => {
      add(rod([sd * s.w * 0.6, ry, rz - rl / 2], [sd * s.w * 0.6, ry, rz + rl / 2], 0.022, 6), m.chromeMat);
      for (const k of [-0.5, 0, 0.5]) add(rod([sd * s.w * 0.6, ry, rz + k * rl], [sd * s.w * 0.6, ry - 0.11, rz + k * rl], 0.018, 5), m.darkTrimMat);
    });
    for (let i = 0; i < 5; i++) add(rod([-s.w * 0.6, ry, rz - rl / 2 + (rl * i) / 4], [s.w * 0.6, ry, rz - rl / 2 + (rl * i) / 4], 0.015, 5), m.chromeMat);
    load(ry, rz, [[-0.22, -rl * 0.22, 0.6, 0.2, 0.46, '#7a4a2b'], [0.3, rl * 0.14, 0.42, 0.16, 0.6, '#2f5d6b'], [-0.26, rl * 0.26, 0.4, 0.13, 0.34, '#b04a3a']]);
    add(new THREE.CapsuleGeometry(0.11, 0.42, 3, 10).rotateZ(Math.PI / 2), flat('#4f6b3a', { roughness: 0.85 }), 0.14, ry + 0.12, rz - rl * 0.3);
  }
  if (s.bull) {
    const z = zN + 0.17;
    const hw = noseW * 0.66;
    add(pipe([[-hw, 0.45, z - 0.03], [-hw * 0.9, 0.98, z], [hw * 0.9, 0.98, z], [hw, 0.45, z - 0.03]], 0.038, 24), m.chromeMat);
    add(rod([-hw * 0.95, 0.7, z], [hw * 0.95, 0.7, z], 0.028, 7), m.chromeMat);
    both((sd) => add(rod([sd * hw * 0.42, 0.45, z - 0.01], [sd * hw * 0.42, 0.98, z], 0.03, 7), m.chromeMat));
  }
  if (s.engine) {
    add(rbox(0.5, 0.26, 0.6, 0.05), m.alloyMat, 0, 1.12, 1.05);
    add(rbox(0.3, 0.1, 0.34, 0.04), m.chromeMat, 0, 1.3, 1.02);
    add(cyl(0.15, 0.15, 0.09, 16), m.chromeMat, 0, 1.39, 1.02);
    add(new THREE.TorusGeometry(0.11, 0.022, 5, 14).rotateY(Math.PI / 2), m.darkTrimMat, 0, 1.1, 1.38); // fan belt
    both((sd) => {
      for (let i = 0; i < 4; i++) {
        add(cyl(0.035, 0.045, 0.2, 10), m.chromeMat, sd * 0.14, 1.32, 0.85 + i * 0.13);
        add(pipe([[sd * 0.25, 1.12, 0.85 + i * 0.13], [sd * 0.5, 1.05, 0.8 + i * 0.12], [sd * 0.76, 0.66, 0.62 + i * 0.08]], 0.035, 10, 6), m.chromeMat);
      }
      const p = add(cyl(0.06, 0.06, 1.55, 12), m.chromeMat, sd * 0.76, 0.62, 0.12);
      p.rotation.x = Math.PI / 2;
      for (const dz of [-0.4, 0.1]) add(new THREE.TorusGeometry(0.063, 0.012, 4, 10), m.darkTrimMat, sd * 0.76, 0.62, dz);
      const f = new THREE.TorusGeometry(s.wheel + 0.06, 0.09, 6, 16, Math.PI * 0.8);
      f.rotateY(Math.PI / 2);
      f.scale(1.6, 1, 1);
      add(f, m.paintMat, sd * trackX, s.wheel, aR);
    });
    // Painted flames down the bonnet sides
    both((sd) => [[0.62, 0.7, '#ffb020'], [0.72, 0.5, '#ff6a2a'], [0.55, 0.45, '#ffd84d']].forEach(([y, len, color], i) => {
      const rows = [[aF - 0.45 - len, y], [aF - 0.45, y - 0.05 + i * 0.01]].map(([z, py], k) => [py - (k ? 0.06 : 0.002), py + (k ? 0.06 : 0.002)].map((h) => [sd * (sh.sideX(z, h) + 0.012 + i * 0.002), h, z]));
      add(gridGeometry(rows, sd > 0), color);
    }));
  }
  if (s.sign && !s.tall) {
    const signMat = flat('#ffffff', { map: textTexture(s.sign, '#1b1b1b', '#ffe27a'), emissive: '#ffd84d', emissiveIntensity: 0.35 });
    add(rbox(0.66, 0.2, 0.22, 0.06), signMat, 0, s.cab[4] + 0.19, -0.3);
    box(0.7, 0.03, 0.26, m.darkTrimMat, 0, s.cab[4] + 0.075, -0.3);
    both((sd) => add(rod([sd * 0.3, s.cab[4] + 0.07, -0.3], [sd * 0.5, s.cab[4] + 0.02, -0.3], 0.012, 4), m.chromeMat));
  } else if (s.sign) {
    add(new THREE.PlaneGeometry(1.7, 0.3), flat('#ffffff', { map: textTexture(s.sign, '#ffb020', '#101014'), emissive: '#ffffff', emissiveMap: textTexture(s.sign, '#ffb020', '#101014'), emissiveIntensity: 0.8 }), 0, 2.68, zN - 0.27).rotation.x = -0.1;
  }
  if (s.police || s.bar) {
    const y = s.cab ? s.cab[4] + 0.14 : sh.top(s.wind[0] - 0.4) + 0.12;
    const z = s.cab ? -0.3 : s.wind[0] - 0.35;
    add(rbox(1.18, 0.05, 0.26, 0.02), m.darkTrimMat, 0, y - 0.06, z);
    add(rbox(0.14, 0.11, 0.2, 0.03), m.chromeMat, 0, y, z);
    both((sd) => add(rbox(0.04, 0.13, 0.22, 0.015), m.chromeMat, sd * 0.57, y, z));
    const beacon = (c) => track(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, roughness: 0.25 }));
    rig.policeBeaconLMat = beacon('#ef4444');
    rig.policeBeaconRMat = beacon(s.police ? '#3b82f6' : s.bar);
    add(rbox(0.46, 0.12, 0.2, 0.05), rig.policeBeaconLMat, -0.31, y, z);
    add(rbox(0.46, 0.12, 0.2, 0.05), rig.policeBeaconRMat, 0.31, y, z);
  }
  if (s.police) {
    // Push bar, searchlight and hood number
    add(pipe([[-0.45, 0.42, zN + 0.15], [-0.42, 0.8, zN + 0.19], [0.42, 0.8, zN + 0.19], [0.45, 0.42, zN + 0.15]], 0.032, 20), m.darkTrimMat);
    add(cyl(0.075, 0.06, 0.13, 12).rotateX(Math.PI / 2), m.chromeMat, -(s.w - 0.02), 1.16, s.cab[1] - 0.42);
    add(new THREE.CircleGeometry(0.062, 12), rig.headlightMat, -(s.w - 0.02), 1.16, s.cab[1] - 0.35);
    add(rod([-(s.w - 0.02), 1.16, s.cab[1] - 0.45], [-(s.w - 0.14), 1.02, s.cab[1] - 0.45], 0.018), m.chromeMat);
    label('SPD 86', '#f8fafc', new THREE.PlaneGeometry(0.7, 0.16).rotateX(-Math.PI / 2).translate(0, sh.top(1.6) + 0.045, 1.6));
  }
  if (s.livery) {
    label('SOLMAR POLICE', '#f8fafc', new THREE.PlaneGeometry(1.25, 0.24).rotateX(-Math.PI / 2).translate(0, sh.top(1.5) + 0.045, 1.55));
    label('SPD • 86', '#f8fafc', new THREE.PlaneGeometry(0.9, 0.24).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, sh.top(-1.9) + 0.045, -1.9));
  }
  if (s.letters) {
    const [text, color, z0, z1, y0, y1] = s.letters;
    for (const sd of [-1, 1]) label(text, color, sidePanel(sh, sd, z0, z1, y0, y1, 0.022));
  }
  if (rig.model === 'taxi') {
    label('BLUEBIRD CABS', '#f8fafc', new THREE.PlaneGeometry(0.66, 0.11).rotateY(Math.PI).translate(0, sh.top(zT) - 0.1, zT - 0.05));
    for (let i = 0; i < 12; i++) box(0.1, 0.055, 0.008, i % 2 ? '#111827' : '#f8fafc', -0.55 + i * 0.1, sh.top(zT) - 0.02, zT - 0.012);
  } else if (VEHICLE_SPECS[rig.model]) {
    // The model's name in chrome script on the back
    const name = VEHICLE_SPECS[rig.model].name.split(' ')[0].toUpperCase();
    const y = s.tall ? 0.9 : Math.max(bumpY + 0.2, sh.top(zT) - 0.07);
    label(name, '#dfe6ee', new THREE.PlaneGeometry(0.46, 0.07).rotateY(Math.PI).translate(s.tail === 'bar' || s.tall ? 0 : 0.02, y, zT - (s.box ? 0.05 : 0.045)));
  }
  if (rig.model === 'van') {
    // Delivery firm's colours: a swoosh, the name and the number
    both((sd) => {
      add(sidePanel(sh, sd, sh.zR + 0.05, -0.2, 0.86, 1.02, 0.009, 0.7), '#f4f6f8');
      add(sidePanel(sh, sd, sh.zR + 0.05, -0.45, 1.06, 1.12, 0.009, 0.5), '#1e4e8c');
      add(sidePanel(sh, sd, -2.14, 0.09, 1.52, 1.87, 0.012), '#1e4e8c'); // the name's own board, so it reads on any coat
      label('PELICAN PARCEL', '#ffffff', sidePanel(sh, sd, -2.05, 0.0, 1.55, 1.83, 0.02));
      label('SAME DAY  •  555-0162', '#1b1b24', sidePanel(sh, sd, -1.8, -0.25, 1.33, 1.48, 0.02));
    });
    // Roof bars with a ladder and parcels
    for (const z of [-1.9, -0.9, 0.1]) {
      add(rod([-0.8, 2.25, z], [0.8, 2.25, z], 0.025, 6), m.darkTrimMat);
      both((sd) => box(0.06, 0.13, 0.08, m.darkTrimMat, sd * 0.74, sh.top(z) + 0.05, z)); // feet
    }
    both((sd) => add(rod([sd * 0.55 - 0.3, 2.3, -2.1], [sd * 0.55 - 0.3, 2.3, 0.4], 0.022, 6), m.alloyMat));
    for (let z = -1.95; z < 0.35; z += 0.26) add(rod([-0.85, 2.3, z], [0.25, 2.3, z], 0.014, 4), m.alloyMat);
    load(2.26, -1.2, [[0.55, 0, 0.42, 0.24, 0.55, '#b08a5a'], [0.52, 1.3, 0.36, 0.18, 0.4, '#8a6a45']]);
  }
  if (s.tall && !s.box && !s.armored) both((sd) => {
    // Pressed ribs along the rear panels, and the rail of the sliding door
    const end = s.side.at(-1)[0] - 0.2;
    if (s.side.length < 4 && end - sh.zR > 1) for (const y of [0.66, 0.78]) add(sidePanel(sh, sd, sh.zR + 0.1, Math.min(end, aR - sh.arch), y, y + 0.035, 0.014), m.paintMat);
    if (s.side.length === 1) add(sidePanel(sh, sd, sh.zR + 0.25, s.side[0][0] - 0.1, 1.2, 1.23, 0.014), m.darkTrimMat);
  });
  if (s.tall && !s.box) for (let x = -0.6; x <= 0.61; x += 0.3) box(0.07, 0.02, (s.wind[0] - sh.zR) * 0.7, m.paintMat, x * s.w, sh.top(0) + 0.035, (s.wind[0] + sh.zR) / 2);
  if (rig.model === 'bus') {
    // Engine grille at the back, fleet number and roof hatches
    for (let y = 0.75; y < 1.3; y += 0.09) box(1.7, 0.035, 0.02, m.darkTrimMat, 0, y, zT - 0.03);
    both((sd) => label('SOLMAR TRANSIT  707', '#ffffff', sidePanel(sh, sd, -1.9, 0.9, 1.12, 1.32, 0.02)));
    for (const z of [-4, 0, 3.6]) add(rbox(0.8, 0.07, 0.8, 0.03), m.darkTrimMat, 0, sh.top(0) + 0.05, z);
  }
  if (s.cross) both((sd) => {
    for (const [a, b] of [[0.62, 0.2], [0.2, 0.62]]) add(sidePanel(sh, sd, -1.1 - a / 2, -1.1 + a / 2, 1.72 - b / 2, 1.72 + b / 2, 0.01), flat('#16a3a3'));
  });
  if (s.roofPod) for (const z of [-2.6, 1.6]) {
    add(rbox(1.5, 0.26, 1.5, 0.08), m.alloyMat, 0, 3.02, z);
    for (let k = -0.5; k <= 0.51; k += 0.25) box(1.3, 0.02, 0.06, m.darkTrimMat, 0, 3.155, z + k);
  }
  if (s.pop) {
    add(rbox(1.5, 0.26, 2.1, 0.1), second, 0, 2.26, -0.8);
    both((sd) => {
      for (const z of [-1.35, -0.35]) add(rbox(0.02, 0.11, 0.6, 0.008), wind, sd * 0.755, 2.27, z);
      // Curtains behind the side windows
      for (const [z0] of s.side.slice(1)) for (const k of [0.03, 0.09]) add(sidePanel(sh, sd, z0 + k, z0 + k + 0.05, 1.3, 1.84, 0.02), '#d8735a');
    });
    label('SOLMAR WANDERER', '#c2571c', new THREE.PlaneGeometry(1.3, 0.16).rotateY(Math.PI / 2).translate(0.765, 2.19, -0.85));
    load(2.4, -0.9, [[-0.35, 0, 0.55, 0.18, 0.5, '#2f5d6b'], [-0.3, 0.7, 0.5, 0.14, 0.36, '#7a4a2b']]);
  }
  if (s.surf) {
    add(ball(1, 0.27, 0.05, 1.15, 16), flat('#ff5f8d'), 0.35, 2.47, -0.75);
    add(ball(1, 0.05, 0.052, 1.14, 10), flat('#fff6e0'), 0.35, 2.475, -0.75);
    for (const z of [-1.3, -0.2]) {
      add(rbox(0.62, 0.03, 0.06, 0.01), m.darkTrimMat, 0.35, 2.5, z);
      for (const x of [0.12, 0.58]) box(0.04, 0.12, 0.05, m.darkTrimMat, x, 2.44, z); // feet on the pop top
    }
  }
  if (s.hatch) {
    const mid = (s.hatch[0] + s.hatch[1]) / 2;
    add(sidePanel(sh, 1, s.hatch[0], s.hatch[1], 1.25, 1.85, 0.012), flat('#3a2230'));
    add(sidePanel(sh, 1, s.hatch[0] - 0.05, s.hatch[1] + 0.05, 1.85, 1.9, 0.018), m.chromeMat);
    // Striped awning with a scalloped edge, counter with tubs and cones
    for (let i = 0; i < 7; i++) {
      const z = s.hatch[0] + 0.1 + i * 0.25;
      const color = i % 2 ? '#fff6e0' : '#ff7fb0';
      add(rbox(0.62, 0.045, 0.25, 0.015), flat(color), s.w + 0.26, 1.9, z).rotation.z = -0.28;
      add(new THREE.CircleGeometry(0.12, 8, Math.PI, Math.PI).rotateY(Math.PI / 2), flat(color, { side: THREE.DoubleSide }), s.w + 0.56, 1.815, z);
    }
    add(rbox(0.22, 0.05, 1.7, 0.02), m.alloyMat, s.w + 0.08, 1.2, mid);
    ['#ffb3c7', '#a7f3d0', '#8a5a3b', '#ffe27a'].forEach((color, i) => {
      add(cyl(0.08, 0.065, 0.11, 10), m.chromeMat, s.w + 0.09, 1.28, s.hatch[0] + 0.3 + i * 0.36);
      add(ball(0.068, 1, 0.75, 1, 8), color, s.w + 0.09, 1.34, s.hatch[0] + 0.3 + i * 0.36);
    });
    // Menu board and painted scoops on the other side
    add(sidePanel(sh, -1, -1.9, -0.9, 1.15, 1.8, 0.012), '#2b3a55');
    ['#ffb3c7', '#a7f3d0', '#ffe27a'].forEach((color, i) => {
      const y = 1.66 - i * 0.18;
      add(cyl(0.06, 0.06, 0.012, 12).rotateZ(Math.PI / 2), color, -(sh.sideX(-1.1, y) + 0.02), y, -1.1);
      add(sidePanel(sh, -1, -1.75, -1.3, y - 0.012, y + 0.012, 0.018), '#f8fafc');
    });
    label('ICES  •  SHAKES  •  SODAS', '#b0214f', new THREE.PlaneGeometry(1.6, 0.14).rotateY(Math.PI).translate(0, 1.95, zT - 0.02));
  }
  if (s.cone) {
    add(new THREE.ConeGeometry(0.26, 0.75, 16).rotateX(Math.PI), flat('#d99a4e', { roughness: 0.8 }), 0, 2.62, 0.2);
    add(cyl(0.1, 0.24, 0.18, 12), m.chromeMat, 0, 2.2, 0.2); // it stands in a collar, not on its point in the air
    for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(0.07 + i * 0.033, 0.009, 4, 16).rotateX(Math.PI / 2), flat('#b87a34'), 0, 2.45 + i * 0.1, 0.2);
    [[second, 0.3, 3.05], [flat('#fff6e0'), 0.24, 3.3], [flat('#a7f3d0'), 0.17, 3.52]].forEach(([mat, r, y]) => add(ball(r, 1, 1, 1, 16), mat, 0, y, 0.2));
    add(ball(0.06, 1, 1, 1, 8), '#d8243c', 0.03, 3.7, 0.2);
  }
  if (s.armored) {
    // Rivets, side steps, gun ports, rear windows bars and a roof hatch
    both((sd) => {
      for (let z = sh.zR + 0.2; z < 1.0; z += 0.3) for (const y of [1.1, 2.0]) add(ball(0.025, 1, 1, 1, 5), m.alloyMat, sd * (sh.sideX(z, y) + 0.008), y, z);
      add(rbox(0.24, 0.07, 1.9, 0.02), m.darkTrimMat, sd * (s.w + 0.04), sh.sill - 0.02, 0);
      for (const z of [-1.6, -0.9, -0.2]) add(cyl(0.07, 0.07, 0.03, 12).rotateZ(Math.PI / 2), m.darkTrimMat, sd * (sh.sideX(z, 1.3) + 0.01), 1.3, z);
      for (const x of [0.14, 0.34, 0.54, 0.74]) box(0.022, 0.55, 0.02, m.alloyMat, sd * x, (s.winY[0] + s.winY[1]) / 2, zT - 0.04);
      for (const y of s.winY) box(0.7, 0.028, 0.025, m.alloyMat, sd * 0.44, y, zT - 0.042);
    });
    add(rbox(0.95, 0.12, 0.95, 0.05), m.darkTrimMat, 0, 2.18, -0.85);
    add(cyl(0.2, 0.22, 0.09, 12), m.paintMat, 0, 2.26, -0.85);
    for (let x = -0.7; x <= 0.71; x += 0.35) add(rod([x, sh.top(1.2) + 0.09, 1.18], [x, sh.top(1.66) + 0.09, 1.72], 0.017, 5), m.darkTrimMat);
  }

  // Wheels
  const wg = wheelGeometry(s.wheel, tireW, s.rim, rig.model === 'buggy' || rig.model === 'rancher' || rig.model === 'pickup');
  const wheelAt = (sd, z, front) => {
    const pivot = new THREE.Group();
    pivot.position.set(sd * trackX, s.wheel, z);
    const w = new THREE.Group();
    w.add(wheelMesh(wg, sd));
    pivot.add(w);
    rig.group.add(pivot);
    rig.wheelMeshes.push(w);
    if (front) rig.frontWheelPivots.push(pivot);
    // The brake caliper stays put while the wheel turns
    add(new THREE.BoxGeometry(0.035, s.wheel * 0.3, s.wheel * 0.17), m.caliperMat, sd * (trackX + tireW * 0.02), s.wheel + s.wheel * 0.08, z - s.wheel * 0.34).castShadow = false;
  };
  both((sd) => { wheelAt(sd, aF, true); wheelAt(sd, aR, false); });
  if (s.cage) both((sd) => {
    for (const az of s.axles) {
      const g = new THREE.TorusGeometry(s.wheel + 0.06, 0.07, 5, 16, Math.PI * 0.6).rotateZ(Math.PI * 0.2).rotateY(Math.PI / 2).scale(2, 1, 1);
      add(g, m.paintMat, sd * trackX, s.wheel, az);
      box(trackX - s.w * 0.7, 0.04, 0.05, shine, sd * (trackX + s.w * 0.7) / 2, s.wheel + 0.22, az);
      // Spring and damper
      add(rod([sd * (trackX - 0.14), s.wheel, az], [sd * s.w * 0.6, s.wheel + 0.42, az], 0.025), m.chromeMat);
      for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.055, 0.012, 4, 8).rotateX(Math.PI / 2).rotateZ(sd * 0.6), m.caliperMat, sd * (trackX - 0.2 - i * 0.05), s.wheel + 0.08 + i * 0.08, az);
    }
  });
  if (s.spare) {
    const spare = wheelMesh(wheelGeometry(s.wheel, tireW, 'dish'), 1);
    spare.rotation.y = Math.PI / 2;
    spare.scale.setScalar(0.82);
    spare.position.set(0, 1.1, sh.zR - 0.18);
    // Held still on the tailgate, so it is not one of the turning wheels
    const hold = new THREE.Group();
    hold.add(spare);
    body.add(hold);
    rig.spareWheel = hold;
    add(rod([0, 1.1, sh.zR - 0.05], [0, 1.1, sh.zR - 0.14], 0.06), m.darkTrimMat);
  }

  if (labels.length) {
    const sheet = letterSheet(labels);
    const mat = track(new THREE.MeshStandardMaterial({ map: track(sheet.texture), transparent: true, alphaTest: 0.4, roughness: 0.45 }));
    add(sheet.geometry, mat).castShadow = false;
  }

  addGroundEffects(rig, m, tex, { width: s.w * 2 + 0.5, front: zN, rear: zT, lampX: noseW - 0.2, lampY });
}

// Damage: pictures of scratches, dents, soot and cracked glass, laid on the body where it was hit.
// One sheet of four: scratches, dent, soot, crack
let damageMat = null;
function damageMaterial() {
  if (damageMat) return damageMat;
  let map = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d', { willReadFrequently: true });
    const rand = seeded('damage');
    const line = (color, width, points) => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    };
    const soft = (x, y, r, color) => {
      const f = g.createRadialGradient(x, y, 1, x, y, r);
      f.addColorStop(0, color);
      f.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = f;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    g.lineCap = 'round';
    // Scratches: bright metal with a dark lip under it, and a few chips
    for (let i = 0; i < 16; i++) {
      const x = 30 + rand() * 170;
      const y = 50 + rand() * 150;
      const dx = 20 + rand() * 80;
      const dy = (rand() - 0.35) * 26;
      line('rgba(20,16,18,0.45)', 2.6, [[x, y + 3], [x + dx, y + dy + 3]]);
      line('rgba(226,230,235,0.7)', 0.8 + rand() * 1.4, [[x, y], [x + dx / 2, y + dy / 2 + (rand() - 0.5) * 5], [x + dx, y + dy]]);
    }
    for (let i = 0; i < 12; i++) {
      const x = 40 + rand() * 180;
      const y = 40 + rand() * 170;
      g.fillStyle = 'rgba(60,44,36,0.9)';
      g.beginPath();
      g.arc(x, y, 2 + rand() * 4, 0, Math.PI * 2);
      g.fill();
    }
    // A dent: a long shallow hollow, its upper wall in shadow and the lower lip catching the sky, folded by creases
    const oval = (x, y, r, color) => {
      g.save();
      g.translate(x, y);
      g.scale(1, 0.5);
      soft(0, 0, r, color);
      g.restore();
    };
    oval(384, 112, 104, 'rgba(6,6,14,0.62)');
    oval(390, 156, 88, 'rgba(255,255,255,0.55)');
    for (const [x, y, dx, dy] of [[300, 132, 78, -14], [366, 124, 92, 10], [330, 150, 56, 8]]) {
      const pts = [[x, y], [x + dx * 0.55, y + dy * 0.3 - 5], [x + dx, y + dy]];
      line('rgba(12,10,16,0.65)', 3, pts);
      line('rgba(255,255,255,0.7)', 1.8, pts.map(([px, py]) => [px, py + 3]));
    }
    // bare primer where the fold cracked the paint off
    g.fillStyle = 'rgba(150,154,160,0.92)';
    g.beginPath();
    [[364, 130], [380, 122], [392, 127], [412, 126], [396, 134], [378, 136]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
    // Soot: thin streaks of smoke licked back from the seam, the paint still showing through
    for (let i = 0; i < 90; i++) {
      const x = 128 + (rand() - 0.5) * 170;
      const y = 410 - rand() * rand() * 170;
      g.save();
      g.translate(x, y);
      g.scale(0.35 + rand() * 0.3, 1);
      soft(0, 0, 14 + rand() * 40, `rgba(22,17,16,${0.07 + rand() * 0.11})`);
      g.restore();
    }
    // Cracked glass: rays from the blow, joined by rings
    const rays = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * Math.PI * 2 + rand() * 0.3, r: 70 + rand() * 55 }));
    const at = (ray, k) => [384 + Math.cos(ray.a) * ray.r * k, 384 + Math.sin(ray.a) * ray.r * k];
    soft(384, 384, 34, 'rgba(235,245,255,0.85)');
    for (const ray of rays) line('rgba(232,242,252,0.9)', 2, [[384, 384], at({ a: ray.a + 0.12, r: ray.r }, 0.5), at(ray, 1)]);
    for (const k of [0.2, 0.42, 0.68]) rays.forEach((ray, i) => line('rgba(232,242,252,0.7)', 1.4, [at(ray, k), at(rays[(i + 1) % rays.length], k * (0.85 + rand() * 0.3))]));
    map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
  }
  damageMat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return damageMat;
}

// Puts a patch onto one quarter of the damage sheet
function onSheet(g, cell) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.min(1, Math.max(0, uv.getX(i))) + (cell % 2)) / 2, (Math.min(1, Math.max(0, uv.getY(i))) + (cell < 2 ? 1 : 0)) / 2);
  return g;
}
const SCRATCH = 0;
const DENT = 1;
const SOOT = 2;
const CRACK = 3;

const damageShapes = new Map();
function damageGeometry(model, zone, level) {
  const key = `${model}|${zone}|${level}`;
  if (damageShapes.has(key)) return damageShapes.get(key);
  const s = specOf(model);
  const sh = makeShell(s);
  const parts = [];
  const lay = (cell, g) => parts.push(onSheet(g, cell));
  const flat = (cell, w, h, x, y, z, turn = 0) => lay(cell, new THREE.PlaneGeometry(w, h).rotateY(turn).translate(x, y, z));
  if (zone === 'hood' || zone === 'trunk') {
    const front = zone === 'hood';
    // The lid between glass and nose or tail; a tall vehicle or a truck has only its end face
    const [z0, z1] = !s.cab ? [0, 0] : front ? [s.cab[1] + 0.08, sh.zF - 0.12] : [sh.zR + 0.12, s.cab[0] - 0.06];
    if (z1 - z0 > 0.4) {
      const span = (a, b) => [z0 + (z1 - z0) * a, z0 + (z1 - z0) * b];
      lay(SCRATCH, topPanel(sh, ...span(0.05, 0.95), -0.75, 0.35, 0.012));
      if (level > 1) lay(DENT, topPanel(sh, ...span(0.15, 0.85), -0.1, 0.8, 0.016));
      if (level > 2) lay(SOOT, topPanel(sh, ...span(0, 1), -0.95, 0.95, 0.02));
    } else {
      const zz = front ? sh.zF + 0.135 : (s.box ? s.box[0] : sh.zR) - 0.06;
      const turn = front ? 0 : Math.PI;
      const y = sh.sill + 0.55;
      flat(SCRATCH, s.w * 1.2, 0.6, -0.2, y, zz, turn);
      if (level > 1) flat(DENT, 0.9, 0.7, 0.4, y + 0.1, zz + (front ? 0.004 : -0.004), turn);
      if (level > 2) flat(SOOT, s.w * 1.8, 1.1, 0, y + 0.3, zz + (front ? 0.008 : -0.008), turn);
    }
    if (level > 2 && front) {
      if (s.cab && !s.open) lay(CRACK, glassHouse(s, sh).arc(Math.PI * 0.53, Math.PI * 0.73, 0.1, 0.8, 0.02, 8, 4));
      else if (s.tall) lay(CRACK, topPanel(sh, s.wind[0] + 0.02, s.wind[1] - 0.02, -0.85, -0.1, 0.022));
    }
  } else {
    const sd = zone === 'left' ? -1 : 1;
    const [aF, aR] = s.axles;
    const z0 = Math.max(aR + sh.arch * 0.7, sh.zR + 0.2);
    const z1 = Math.min(aF - sh.arch * 0.7, sh.zF - 0.2);
    const mid = (z0 + z1) / 2;
    const len = Math.min(1.5, z1 - z0);
    const top = sh.top(mid) - 0.1;
    const y0 = sh.sill + 0.12;
    lay(SCRATCH, sidePanel(sh, sd, mid - len * 0.55, mid + len * 0.45, y0, Math.min(top, y0 + 0.6), 0.016));
    if (level > 1) lay(DENT, sidePanel(sh, sd, mid - len * 0.25, mid + len * 0.45, y0, Math.min(top, y0 + 0.55), 0.022));
    if (level > 2) {
      if (s.cab && !s.open) lay(CRACK, glassHouse(s, sh).arc(sd > 0 ? -0.55 : Math.PI - 0.1, sd > 0 ? 0.1 : Math.PI + 0.55, 0.12, 0.75, 0.03, 8, 4));
      else if (s.tall) lay(CRACK, sidePanel(sh, sd, ...s.side[0], ...(s.winY || [1.28, 1.86]), 0.02));
    }
  }
  const geometry = mergeGeometries(parts.map((g) => {
    g.deleteAttribute('color');
    return g.index ? g.toNonIndexed() : g;
  }));
  damageShapes.set(key, geometry);
  return geometry;
}

// Takes over from the rig's own applyZoneDamage (same zones, levels and tyre lean)
function landZoneDamage(zone, level = 1) {
  if (!Object.prototype.hasOwnProperty.call(this.zoneDamage, zone)) return;
  // A blow on a hurt panel takes it a step further: the game only deals 1 and 2, and glass and smoke wait at 3
  const had = this.zoneDamage[zone] || 0;
  const hit = THREE.MathUtils.clamp(Number(level) || 1, 1, 3);
  const next = Math.min(3, Math.max(hit, had && zone !== 'tires' ? had + 1 : had));
  this.zoneDamage[zone] = next;
  if (zone === 'tires') {
    this.wheelMeshes.forEach((w, i) => { w.rotation.z = (i % 2 === 0 ? 1 : -1) * (0.18 + (next - 1) * 0.04); });
    return;
  }
  let mesh = this._damageOverlays.get(zone);
  if (!mesh) this._damageOverlays.set(zone, (mesh = new THREE.Mesh(undefined, damageMaterial())));
  mesh.geometry = damageGeometry(this.model, zone, Math.round(next));
  if (mesh.parent !== this.chassisGroup) this.chassisGroup.add(mesh);
  mesh.visible = true;
}

function addGroundEffects(rig, m, tex, { width, front, rear, lampX, lampY }) {
  const { track } = m;
  const len = front - rear;
  const mid = (front + rear) / 2;
  const ground = (w, l, mat, y) => {
    const p = new THREE.Mesh(track(new THREE.PlaneGeometry(w, l)), mat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(0, y, mid);
    rig.group.add(p);
    return p;
  };
  rig.contactShadow = ground(width + 0.25, len + 0.5, m.contactShadowMat, 0.03);
  rig.underglowPlane = ground(width + 0.7, len + 0.6, rig.underglowMat, 0.038);
  rig.underglowPlane.visible = false;

  const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const beam = track(new THREE.MeshBasicMaterial({ ...additive, color: '#fff9db', map: tex.beam, opacity: 0.42, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  const flare = track(new THREE.MeshBasicMaterial({ ...additive, color: '#fff9d6', map: tex.glow, opacity: 0.52 }));
  const sides = lampX ? [-lampX, lampX] : [0];
  rig.headlightBeams = new THREE.Group();
  rig.headlightBeams.add(
    new THREE.Mesh(track(mergeGeometries(sides.map((x) => new THREE.PlaneGeometry(2.35, 7.6).rotateX(-Math.PI / 2).translate(x, 0.068, front + 3.6)))), beam),
    new THREE.Mesh(track(mergeGeometries(sides.map((x) => new THREE.PlaneGeometry(0.46, 0.34).translate(x, lampY, front + 0.12)))), flare),
  );
  rig.headlightBeams.visible = false;
  rig.group.add(rig.headlightBeams);

  rig.nitroFlames = new THREE.Group();
  const cones = mergeGeometries([-1, 1].map((sd) => new THREE.ConeGeometry(0.1, 0.95, 10).rotateX(-Math.PI / 2).translate(sd * (width / 2 - 0.25) * 0.55, 0.34, rear - 0.55)));
  const hot = track(new THREE.MeshBasicMaterial({ ...additive, color: '#35d6ff', opacity: 0.88 }));
  rig.nitroFlames.add(new THREE.Mesh(track(cones), hot));
  rig.nitroFlames.visible = false;
  rig.chassisGroup.add(rig.nitroFlames);
}

// Scooter, long cruiser, water scooter and fishing boat: small open craft with a visible rider.
export const SMALL_CRAFT = ['pcj600', 'scooter', 'chopper', 'jetski', 'trawler'];

const RIDERS = {
  pcj600: { shirt: '#262a40', trim: '#ff5a93', trousers: '#1c1d28', boots: '#14141a' },
  chopper: { shirt: '#5a3522', trim: '#d9b46a', trousers: '#3a3430', boots: '#2a1a10' },
  scooter: { trousers: '#7a6c52', boots: '#e9e4d8' },
  jetski: { shirt: '#1d3853', trousers: '#1d2b44', boots: '#2a2a33', vest: '#ff6a2c' },
};

export function buildSmallCraft(rig, plainMats, tex) {
  const m = finishes(rig, plainMats, tex, { flake: rig.model === 'trawler' ? 0 : 0.35 });
  const { track } = m;
  const body = rig.chassisGroup;
  const { add, flat } = toolsFor(track, body);
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = body) => add(geo, mat, x, y, z, parent);
  const tube = (pts, r, mat, parent = body, sides = 6, seg = 14) => mesh(pipe(pts, r, seg, sides), mat, 0, 0, 0, parent);
  const bar = (a, b, r, mat, parent = body) => mesh(rod(a, b, r), mat, 0, 0, 0, parent);
  const both = (fn) => { fn(-1); fn(1); };
  const seatMat = flat('#2a1d1a', { roughness: 0.7 });
  const stitch = flat('#8a6e52', { roughness: 0.7 });
  const rubber = flat('#101015', { roughness: 0.85 });
  const halo = [];

  // Rider sitting with the waist at (y, z), leaning forward, hands on (±reachX, reachY, reachZ)
  const rider = (y, z, lean, [reachX, reachY, reachZ], knee, foot) => {
    const look = { ...lookOf(rig.model), ...RIDERS[rig.model] };
    const who = (rig.seatedDriver = new THREE.Group());
    who.visible = false;
    body.add(who);
    const person = toolsFor(track, who).add;
    const shoulder = torso(person, who, look, [0, y, z], lean);
    const head = (rig.driverHeadGroup = new THREE.Group());
    head.position.set(0, y + 0.6 * Math.cos(lean), z + 0.6 * Math.sin(lean));
    who.add(head);
    buildHead(person, head, look);
    // Open-face helmet with a stripe and a raised visor
    const helmet = lookOf(`${rig.model}helmet`).shirt;
    person(new THREE.SphereGeometry(0.148, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).rotateX(-0.3), helmet, 0, 0.022, -0.01, head);
    person(new THREE.TorusGeometry(0.146, 0.012, 5, 18, Math.PI).rotateY(Math.PI / 2), '#f4f1e8', 0, 0.024, -0.01, head);
    person(new THREE.SphereGeometry(0.153, 10, 2, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.2, Math.PI * 0.13).rotateX(-0.12), '#1b2b3d', 0, 0.022, -0.01, head);
    both((sd) => person(rod([sd * 0.12, 0, 0.015], [sd * 0.035, -0.105, 0.055], 0.007, 4), '#17171c', 0, 0, 0, head));
    const arms = (rig.driverArmsGroup = new THREE.Group());
    arms.position.set(0, reachY, reachZ);
    arms.updateMatrix();
    arms.matrixAutoUpdate = false;
    arms.userData.shoulder = shoulder(1)[2] - reachZ;
    who.add(arms);
    both((sd) => {
      const [sx, sy, sz] = shoulder(sd);
      arm(person, arms, look, [sx, sy - reachY, sz - reachZ], [sd * reachX, 0, 0], sd, '#1d1a1c');
      leg(person, who, [sd * 0.095, y + 0.02, z], [sd * knee[0], knee[1], knee[2]], [sd * foot[0], foot[1], foot[2]], look.trousers, look.boots);
    });
  };
  const lamp = (y, z, r = 0.09, parent = body) => {
    const l = new THREE.SphereGeometry(r, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    l.scale(1, 0.6, 1);
    l.rotateX(Math.PI / 2);
    mesh(l, rig.headlightMat, 0, y, z, parent);
    mesh(new THREE.TorusGeometry(r, 0.012, 5, 16), m.chromeMat, 0, y, z + 0.004, parent);
  };

  if (rig.model === 'scooter' || rig.model === 'chopper' || rig.model === 'pcj600') {
    const big = rig.model === 'chopper';
    const sport = rig.model === 'pcj600';
    const r = big ? 0.35 : sport ? 0.34 : 0.24;
    const zf = big ? 1.12 : sport ? 0.74 : 0.68;
    const zb = big ? -0.72 : sport ? -0.72 : -0.6;
    const wg = wheelGeometry(r, big ? 0.15 : sport ? 0.17 : 0.11, big ? 'wire' : sport ? 'five' : 'steel');
    const wheel = (parent) => {
      const w = new THREE.Group();
      w.add(wheelMesh(wg, 0));
      parent.add(w);
      rig.wheelMeshes.push(w);
    };
    const steer = new THREE.Group();
    steer.position.set(0, r, zf);
    rig.group.add(steer);
    rig.frontWheelPivots.push(steer);
    wheel(steer);
    const back = new THREE.Group();
    back.position.set(0, r, zb);
    rig.group.add(back);
    wheel(back);
    rig.rearWheelPivot = back;
    const bz = big ? -0.72 : -0.32;
    const by = big ? 0.86 : sport ? 0.6 : 0.8;
    // Toothed sprocket standing across the bike, and the chain round two of them
    const sprocket = (x, y, z, rad, teeth) => {
      const s = new THREE.Shape(Array.from({ length: teeth * 2 }, (_, i) => new THREE.Vector2(Math.cos((i / teeth) * Math.PI), Math.sin((i / teeth) * Math.PI)).multiplyScalar(i % 2 ? rad * 1.16 : rad)));
      s.holes.push(new THREE.Path().absarc(0, 0, rad * 0.45, 0, Math.PI * 2, true));
      mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 6 }).rotateY(Math.PI / 2), m.alloyMat, x - 0.006, y, z);
    };
    const chain = (x, [y0, z0, r0], [y1, z1, r1]) => {
      const loop = [];
      for (const [yc, zc, rad, a0] of [[y0, z0, r0, -Math.PI / 2], [y1, z1, r1, Math.PI / 2]]) {
        for (let i = 0; i <= 6; i++) loop.push(new THREE.Vector3(x, yc + rad * Math.sin(a0 + (Math.PI * i) / 6), zc + rad * Math.cos(a0 + (Math.PI * i) / 6)));
      }
      const path = new THREE.CurvePath();
      for (let i = 0; i < loop.length; i++) path.add(new THREE.LineCurve3(loop[i], loop[(i + 1) % loop.length]));
      const n = Math.round(path.getLength() / 0.044);
      for (let i = 0; i < n; i++) {
        const p = path.getPointAt(i / n);
        const t = path.getTangentAt(i / n);
        mesh(new THREE.BoxGeometry(i % 2 ? 0.02 : 0.012, 0.018, 0.038), m.darkTrimMat, x, p.y, p.z).rotation.x = -Math.atan2(t.y, t.z);
      }
      sprocket(x, y0, z0, r0 * 0.9, 9);
      sprocket(x, y1, z1, r1 * 0.9, 18);
    };
    both((sd) => {
      // Forks with their sliders, handlebar, grips, levers and mirrors
      tube([[sd * 0.09, 0, 0], [sd * 0.08, by * 0.6, bz * 0.55], [sd * 0.07, by, bz * 0.9]], 0.022, m.chromeMat, steer);
      bar([sd * 0.09, 0, 0], [sd * 0.084, by * 0.33, bz * 0.3], 0.033, m.darkTrimMat, steer);
      tube([[0, by, bz * 0.92], [sd * 0.2, by + (sport ? 0.02 : 0.12), bz - 0.05], [sd * 0.34, by + (sport ? 0 : 0.06), bz - 0.2]], 0.017, m.chromeMat, steer);
      const hy = by + (sport ? 0 : 0.055);
      mesh(new THREE.CapsuleGeometry(0.026, 0.1, 3, 8).rotateZ(Math.PI / 2), rubber, sd * 0.36, hy, bz - 0.21, steer);
      bar([sd * 0.25, hy + 0.012, bz - 0.11], [sd * 0.37, hy - 0.004, bz - 0.14], 0.007, m.chromeMat, steer);
      bar([sd * 0.25, hy + 0.02, bz - 0.12], [sd * 0.33, hy + 0.21, bz - 0.09], 0.008, m.chromeMat, steer);
      mesh(ball(0.048, 1.35, 0.85, 0.55, 10), m.chromeMat, sd * 0.34, hy + 0.23, bz - 0.08, steer);
      mesh(new THREE.CircleGeometry(0.042, 10).rotateY(Math.PI).scale(1.3, 0.8, 1), m.mirrorGlassMat, sd * 0.34, hy + 0.23, bz - 0.108, steer);
      // Indicators front and back
      bar([sd * 0.06, by - 0.12, bz * 0.72], [sd * 0.16, by - 0.12, bz * 0.72], 0.01, m.darkTrimMat, steer);
      mesh(ball(0.03, 1, 0.85, 1.2, 8), m.amberMat, sd * 0.18, by - 0.12, bz * 0.72, steer);
      const tz = zb - (sport ? 0.3 : 0.22);
      bar([0, r + (big ? 0.34 : 0.4), tz + 0.08], [sd * 0.14, r + (big ? 0.34 : 0.4), tz], 0.009, m.darkTrimMat);
      mesh(ball(0.028, 1, 0.85, 1.2, 8), m.amberMat, sd * 0.16, r + (big ? 0.34 : 0.4), tz);
      // Foot pegs
      const peg = big ? [0.42, 0.34] : sport ? [0.34, -0.26] : null;
      if (peg) bar([sd * 0.1, peg[0], peg[1]], [sd * 0.27, peg[0], peg[1]], 0.022, rubber);
      // Swing arm and rear springs
      bar([sd * 0.1, r, zb], [sd * 0.09, r + 0.06, zb + 0.42], 0.024, m.darkTrimMat);
      bar([sd * 0.13, r + 0.04, zb + 0.03], [sd * 0.14, r + 0.34, zb + 0.16], 0.018, m.chromeMat);
      for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(0.03, 0.008, 4, 8).rotateX(Math.PI / 2 - 0.4), m.caliperMat, sd * (0.131 + i * 0.002), r + 0.11 + i * 0.05, zb + 0.06 + i * 0.022);
      // Brake and clutch cables, looping from the levers down past the yoke
      // They hug the forks: looped out ahead of them they read as a wire frame round the bike
      tube([[sd * 0.25, hy + 0.012, bz - 0.11], [sd * 0.13, hy - 0.02, bz * 0.9], [sd * 0.115, by * 0.7, bz * 0.63 + 0.04], sd < 0 ? [-0.11, r * 0.45, -0.02] : [0.06, by * 0.58, bz * 0.82]], 0.007, rubber, steer, 4, 20);
    });
    // Yoke clamps across the forks
    for (const k of [0.62, 0.86]) mesh(rbox(0.22, 0.035, 0.07, 0.012), m.alloyMat, 0, by * k, bz * k * 0.92, steer);
    if (sport || big) {
      // Front brake disc and its caliper
      mesh(new THREE.TorusGeometry(r * 0.4, 0.016, 4, 24).rotateY(Math.PI / 2), m.alloyMat, -0.092, 0, 0, steer);
      for (let i = 0; i < 6; i++) bar([-0.092, 0, 0], [-0.092, Math.sin((i * Math.PI) / 3) * r * 0.38, Math.cos((i * Math.PI) / 3) * r * 0.38], 0.007, m.alloyMat, steer);
      mesh(rbox(0.05, 0.11, 0.07, 0.02), m.alloyMat, -0.1, r * 0.4 * 0.7, -r * 0.4 * 0.72, steer).rotation.x = -0.75;
      chain(-0.13, [r + 0.06, -0.12, 0.05], [r, zb, r * 0.3]);
    }
    // Speedometer, kickstand, rear plate
    mesh(cyl(0.05, 0.04, 0.04, 12).rotateX(-0.6), m.chromeMat, 0, by + 0.03, bz * 0.92, steer);
    mesh(new THREE.CircleGeometry(0.038, 12).rotateX(-Math.PI / 2 - 0.6), m.gaugeMat, 0, by + 0.052, bz * 0.92 - 0.015, steer);
    bar([-0.1, r + 0.02, -0.05], [-0.14, r - 0.04, -0.38], 0.018, m.darkTrimMat);
    const plate = m.plateMat; // shared; flat() would serialise the plate picture for its key
    mesh(new THREE.PlaneGeometry(0.22, 0.07).rotateY(Math.PI), plate, 0, r + (big ? 0.22 : 0.3), zb - (big ? 0.46 : sport ? 0.37 : 0.27));
    if (!sport) lamp(by - 0.02, bz + 0.12, big ? 0.1 : 0.075, steer);
    const guard = new THREE.TorusGeometry(r + 0.05, sport ? 0.04 : 0.05, 6, 16, Math.PI * (sport ? 0.55 : 0.75));
    if (sport) guard.rotateZ(Math.PI * 0.14);
    guard.rotateY(Math.PI / 2);
    guard.scale(1.6, 1, 1);
    mesh(guard, m.paintMat, 0, r, zb);
    const guardF = mesh(guard.clone(), m.paintMat, 0, 0, 0, steer);
    guardF.scale.setScalar(0.97);
    // A seat with a welted edge and stitched ribs
    const saddle = (rows, ribs) => {
      const s = shell(rows, { top: 2.8, bottom: 3 });
      mesh(s.geo(10, 14), seatMat);
      for (const z of ribs) tube(s.hoop(z, -1.5, 1.5, 0.002), 0.005, stitch, body, 3, 12);
      both((sd) => tube(s.run(sd * 1.15, rows[0][0] + 0.02, rows.at(-1)[0] - 0.02, 0.004), 0.008, stitch, body, 4));
    };
    if (big) {
      tube([[0, 0.95, 0.66], [0, 0.5, 0.42], [0, 0.32, -0.1], [0, 0.4, -0.55]], 0.035, m.darkTrimMat);
      tube([[0, 0.95, 0.66], [0, 0.82, 0.05], [0, 0.55, -0.6]], 0.035, m.darkTrimMat);
      both((sd) => tube([[0, 0.36, -0.12], [sd * 0.13, 0.3, 0.1], [sd * 0.11, 0.36, 0.36], [0, 0.56, 0.45]], 0.022, m.darkTrimMat));
      // Teardrop tank with gold coach lines
      const tank = shell([[-0.2, 0.06, 0.8, 0.9], [-0.02, 0.15, 0.76, 0.99], [0.22, 0.19, 0.76, 1.055], [0.42, 0.14, 0.82, 1.04], [0.56, 0.03, 0.9, 0.98]], { top: 2.3, bottom: 2.6 });
      mesh(tank.geo(14, 20), m.paintMat);
      const gold = flat('#e0a53a', { metalness: 0.6, roughness: 0.3 });
      both((sd) => {
        tube(tank.run(sd * 1.05, -0.14, 0.5, 0.004), 0.009, gold, body, 4);
        tube(tank.run(sd * 1.75, -0.1, 0.46, 0.004), 0.006, gold, body, 4);
      });
      mesh(cyl(0.04, 0.045, 0.025, 10), m.chromeMat, 0, 1.06, 0.2);
      mesh(rbox(0.05, 0.02, 0.2, 0.008), m.chromeMat, 0, 1.055, 0.02);
      saddle([[-0.68, 0.11, 0.68, 0.8], [-0.52, 0.17, 0.66, 0.8], [-0.34, 0.15, 0.66, 0.76], [-0.18, 0.09, 0.7, 0.84]], [-0.56, -0.44, -0.32]);
      mesh(rbox(0.22, 0.3, 0.06, 0.03), seatMat, 0, 0.92, -0.72);
      for (const y of [0.86, 0.94, 1.02]) mesh(new THREE.BoxGeometry(0.18, 0.008, 0.012), stitch, 0, y, -0.686);
      tube([[-0.11, 0.86, -0.74], [-0.09, 1.16, -0.76], [0.09, 1.16, -0.76], [0.11, 0.86, -0.74]], 0.018, m.chromeMat);
      mesh(rbox(0.3, 0.26, 0.4, 0.05), m.alloyMat, 0, 0.42, 0.08);
      // Fork gaiters
      both((sd) => {
        for (let i = 0; i < 5; i++) mesh(new THREE.TorusGeometry(0.031, 0.01, 3, 8).rotateX(Math.PI / 2 - 0.85), rubber, sd * 0.082, 0.3 + i * 0.036, -0.25 - i * 0.031, steer);
      });
      // Two finned cylinders with rocker boxes, push rods and plug leads; air filter and case covers
      for (const a of [-0.4, 0.4]) {
        const jug = new THREE.Group();
        jug.position.set(0, 0.62, 0.08 + a * 0.3);
        jug.rotation.x = a;
        body.add(jug);
        mesh(cyl(0.07, 0.075, 0.28, 12), m.alloyMat, 0, 0, 0, jug);
        for (let i = 0; i < 6; i++) mesh(cyl(0.108, 0.108, 0.012, 14), m.chromeMat, 0, -0.11 + i * 0.043, 0, jug);
        mesh(rbox(0.19, 0.06, 0.14, 0.02), m.chromeMat, 0, 0.175, 0, jug);
        for (const x of [0.11, 0.135]) bar([x, -0.15, -0.02 + (x - 0.12)], [x - 0.02, 0.15, 0.02], 0.009, m.chromeMat, jug);
        tube([[-0.09, 0.13, 0], [-0.17, 0.08, 0.02], [-0.13, -0.08, -a * 0.2], [-0.08, -0.14, -a * 0.3]], 0.008, m.caliperMat, jug, 4);
      }
      mesh(cyl(0.1, 0.1, 0.07, 16).rotateZ(Math.PI / 2), m.chromeMat, 0.18, 0.62, 0.08);
      for (let i = 0; i < 6; i++) mesh(ball(0.011, 1, 1, 1, 6), m.darkTrimMat, 0.217, 0.62 + Math.sin(i * 1.05) * 0.065, 0.08 + Math.cos(i * 1.05) * 0.065);
      both((sd) => {
        mesh(cyl(0.12, 0.13, 0.04, 16).rotateZ(Math.PI / 2), m.chromeMat, sd * 0.17, 0.4, 0.02);
        mesh(ball(0.05, 0.5, 1, 1, 10), m.alloyMat, sd * 0.19, 0.4, 0.02);
      });
      for (const y of [0.3, 0.4]) {
        tube([[0.07, 0.6, y > 0.35 ? 0.03 : 0.22], [0.16, 0.52, y > 0.35 ? 0.14 : 0.3], [0.2, y, y > 0.35 ? 0 : 0.14], [0.2, y, -1.0]], 0.035, m.chromeMat, body, 7, 18);
        mesh(cyl(0.052, 0.038, 0.3, 12).rotateX(Math.PI / 2), m.chromeMat, 0.2, y, -0.93);
        mesh(new THREE.CircleGeometry(0.036, 10).rotateY(Math.PI), rubber, 0.2, y, -1.081);
        for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(0.004, 0.018, 0.05), rubber, 0.235, y + 0.008, -0.2 - i * 0.09);
      }
      both((sd) => {
        mesh(rbox(0.16, 0.28, 0.44, 0.06), seatMat, sd * 0.24, 0.52, -0.72);
        mesh(rbox(0.17, 0.11, 0.46, 0.04), seatMat, sd * 0.245, 0.64, -0.72);
        for (const dz of [-0.11, 0.11]) {
          mesh(rbox(0.02, 0.16, 0.04, 0.008), stitch, sd * 0.33, 0.58, -0.72 + dz);
          mesh(ball(0.016, 1, 1, 1, 6), m.chromeMat, sd * 0.342, 0.54, -0.72 + dz);
        }
      });
      mesh(rbox(0.12, 0.08, 0.05), rig.taillightMat, 0, 0.72, -1.08);
      halo.push([0, 0.72, -1.12, '#ff2038', 0.48, 1.6]);
      rider(0.82, -0.36, 0.04, [0.34, 1.265, 0.18], [0.21, 0.86, 0.06], [0.22, 0.42, 0.42]);
    } else if (sport) {
      const pale = flat('#f4f6f8', { roughness: 0.3 });
      const tank = shell([[-0.14, 0.1, 0.8, 0.92], [0, 0.165, 0.74, 1.02], [0.17, 0.2, 0.72, 1.075], [0.3, 0.17, 0.74, 1.02], [0.39, 0.07, 0.8, 0.93]], { top: 2.6, bottom: 3 });
      // One fairing from the belly pan up round the headlamps
      const nose = shell([[-0.12, 0.08, 0.34, 0.54], [0.08, 0.19, 0.27, 0.64], [0.27, 0.215, 0.29, 0.86], [0.43, 0.21, 0.4, 1.04], [0.6, 0.19, 0.6, 1.01], [0.73, 0.135, 0.72, 0.95], [0.82, 0.05, 0.79, 0.89]], { top: 3, bottom: 2.4 });
      const tail = shell([[-1.08, 0.02, 0.915, 0.945], [-0.92, 0.095, 0.84, 0.985], [-0.68, 0.145, 0.77, 0.945], [-0.46, 0.125, 0.76, 0.86], [-0.34, 0.05, 0.78, 0.82]]);
      for (const [part, along] of [[tank, 12], [nose, 22], [tail, 12]]) mesh(part.geo(along, 18), m.paintMat);
      const screen = shell([[0.36, 0.11, 1.0, 1.08], [0.49, 0.145, 1.01, 1.21], [0.62, 0.11, 0.99, 1.09], [0.69, 0.03, 0.96, 0.99]], { half: true, top: 2.2 });
      mesh(screen.geo(10, 16), m.glassMat);
      tube([screen.at(0.42, -0.9, 0.003), screen.at(0.5, -0.45, 0.003), screen.at(0.56, -0.15, 0.003)], 0.006, pale, body, 3, 6);
      both((sd) => {
        // Livery, panel gaps, vents, mirrored lamps
        tube(nose.run(sd * 1.5, -0.06, 0.74, 0.003), 0.014, pale, body, 4);
        tube(nose.run(sd * 1.95, -0.02, 0.5, 0.003), 0.007, pale, body, 4);
        tube(tail.run(sd * 1.45, -1.0, -0.42, 0.003), 0.011, pale, body, 4);
        tube(tank.hoop(0.0, sd * 0.3, sd * 2.2, 0.002), 0.004, rubber, body, 3);
        for (let i = 0; i < 3; i++) tube(nose.run(sd * (1.75 + i * 0.15), 0.12, 0.36, 0.003), 0.007, rubber, body, 3, 6);
        mesh(ball(1, 0.055, 0.026, 0.022, 10), rig.headlightMat, sd * 0.06, 0.858, 0.797).rotation.set(0, sd * 0.35, sd * 0.22);
        // Aluminium frame spars and seat rails
        tube([[sd * 0.05, 0.98, 0.4], [sd * 0.19, 0.82, 0.22], [sd * 0.19, 0.64, -0.06], [sd * 0.13, 0.47, -0.2]], 0.03, m.alloyMat);
        tube([[sd * 0.11, 0.62, -0.18], [sd * 0.11, 0.8, -0.55], [sd * 0.09, 0.86, -0.82]], 0.018, m.alloyMat);
        tube([[sd * 0.1, 0.42, -0.1], [sd * 0.13, 0.36, -0.72]], 0.035, m.alloyMat);
        tube([[sd * 0.08, 0.58, 0.4], [sd * 0.14, 0.34, 0.46], [sd * 0.14, 0.28, 0.2], [sd * 0.17, 0.27, -0.3], [sd * 0.2, 0.42, -0.72]], 0.03, m.chromeMat, body, 6, 20);
        const can = mesh(cyl(0.062, 0.05, 0.42, 14).rotateX(Math.PI / 2), m.chromeMat, sd * 0.21, 0.47, -0.85);
        can.rotation.x = 0.25;
        mesh(new THREE.CircleGeometry(0.038, 10).rotateY(Math.PI), rubber, sd * 0.21, 0.524, -1.062).rotation.x = 0.25; // open end
        mesh(cyl(0.11, 0.11, 0.04, 14).rotateZ(Math.PI / 2), m.alloyMat, sd * 0.14, 0.4, -0.06);
      });
      mesh(ball(1, 0.13, 0.042, 0.02, 12), m.darkTrimMat, 0, 0.858, 0.783); // lamp surround
      mesh(cyl(0.035, 0.04, 0.02, 10), m.chromeMat, 0, 1.078, 0.14);
      saddle([[-0.64, 0.09, 0.84, 0.95], [-0.52, 0.125, 0.82, 0.915], [-0.3, 0.11, 0.8, 0.895], [-0.12, 0.08, 0.82, 0.95]], [-0.5, -0.32]);
      // Engine: block, finned head tipped forward, plug leads, radiator
      mesh(rbox(0.26, 0.24, 0.4, 0.05), m.darkTrimMat, 0, 0.42, -0.02);
      for (let i = 0; i < 5; i++) mesh(rbox(0.32, 0.018, 0.2, 0.006), m.alloyMat, 0, 0.55 + i * 0.033, 0.1 + i * 0.016);
      both((sd) => tube([[sd * 0.08, 0.7, 0.18], [sd * 0.19, 0.66, 0.05], [sd * 0.1, 0.56, -0.12]], 0.008, rubber, body, 4));
      mesh(rbox(0.28, 0.2, 0.05, 0.015), rubber, 0, 0.45, 0.44).rotation.x = 0.3;
      mesh(rbox(0.17, 0.07, 0.05, 0.025), rig.taillightMat, 0, 0.93, -1.07);
      halo.push([0, 0.93, -1.11, '#ff2038', 0.5, 1.6]); // the lamp you follow all night
      rider(0.9, -0.37, 0.52, [0.34, 0.94, 0.21], [0.23, 0.78, 0.06], [0.22, 0.4, -0.24]);
    } else {
      const shield = new THREE.SphereGeometry(0.34, 18, 14, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.22, Math.PI * 0.6);
      shield.scale(0.8, 1.15, 0.45);
      mesh(shield, m.paintMat, 0, 0.62, 0.28);
      mesh(rbox(0.36, 0.07, 0.55, 0.03), m.darkTrimMat, 0, 0.28, 0.14);
      for (const x of [-0.12, -0.04, 0.04, 0.12]) mesh(new THREE.BoxGeometry(0.022, 0.012, 0.46), rubber, x, 0.32, 0.14);
      mesh(rbox(0.4, 0.55, 0.05, 0.02), m.paintMat, 0, 0.56, 0.39);
      for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(0.14 - i * 0.02, 0.014, 0.012), m.chromeMat, 0, 0.62 - i * 0.04, 0.438);
      tube([[-0.2, 0.31, 0.415], [-0.2, 0.8, 0.415], [0, 0.88, 0.4], [0.2, 0.8, 0.415], [0.2, 0.31, 0.415]], 0.012, m.chromeMat, body, 5, 30);
      mesh(ball(0.026, 1, 1, 0.6, 8), flat('#e0a53a'), 0, 0.72, 0.432);
      const haunch = shell([[-0.86, 0.06, 0.47, 0.65], [-0.74, 0.19, 0.35, 0.71], [-0.48, 0.235, 0.3, 0.72], [-0.24, 0.205, 0.32, 0.7], [-0.1, 0.11, 0.42, 0.64]], { top: 2.4, bottom: 2.6 });
      mesh(haunch.geo(22, 26), m.paintMat);
      both((sd) => {
        tube(haunch.run(sd * 1.5, -0.8, -0.16, 0.004), 0.012, m.chromeMat, body, 5);
        tube(haunch.hoop(-0.62, sd * 0.7, sd * 2.6, 0.002), 0.004, rubber, body, 3);
        for (let i = 0; i < 3; i++) tube(haunch.run(sd * (1.9 + i * 0.14), -0.66, -0.44, 0.003), 0.006, rubber, body, 3, 5);
      });
      saddle([[-0.68, 0.09, 0.7, 0.78], [-0.54, 0.155, 0.68, 0.8], [-0.3, 0.14, 0.68, 0.8], [-0.07, 0.07, 0.72, 0.82]], [-0.52, -0.38, -0.22]);
      // Belt-drive case, silencer and horn
      mesh(cyl(0.11, 0.09, 0.07, 16).rotateZ(Math.PI / 2), m.alloyMat, -0.13, 0.27, -0.46);
      mesh(rbox(0.06, 0.1, 0.36, 0.03), m.alloyMat, -0.13, 0.28, -0.3);
      tube([[0.1, 0.3, -0.2], [0.16, 0.24, -0.4], [0.17, 0.27, -0.62]], 0.028, m.darkTrimMat);
      mesh(cyl(0.055, 0.05, 0.24, 12).rotateX(Math.PI / 2), m.chromeMat, 0.17, 0.28, -0.72);
      mesh(rbox(0.12, 0.07, 0.05), rig.taillightMat, 0, 0.56, -0.86);
      halo.push([0, 0.56, -0.9, '#ff2038', 0.46, 1.6]);
      // Delivery case on its rack
      tube([[-0.14, 0.62, -0.62], [-0.14, 0.73, -0.9], [0.14, 0.73, -0.9], [0.14, 0.62, -0.62]], 0.012, m.chromeMat);
      mesh(rbox(0.32, 0.26, 0.28, 0.05), flat('#f6efe0'), 0, 0.88, -0.8);
      mesh(rbox(0.33, 0.035, 0.29, 0.012), flat('#c8503c'), 0, 0.93, -0.8);
      mesh(rbox(0.07, 0.04, 0.012, 0.004), m.chromeMat, 0, 0.9, -0.945);
      rider(0.84, -0.31, 0.06, [0.34, 1.095, 0.15], [0.17, 0.84, 0.1], [0.14, 0.4, 0.2]);
    }
    addGroundEffects(rig, m, tex, { width: 0.5, front: zf + 0.3, rear: zb - 0.35, lampX: 0, lampY: sport ? 0.84 : r + by });
    addHalos(rig, track, halo);
    return;
  }

  const labels = [];
  const big = rig.model === 'trawler';
  if (!big) {
    const hull = shell([[-1.45, 0.47, 0.07, 0.47], [-0.8, 0.56, 0.035, 0.5], [0, 0.575, 0.02, 0.52], [0.6, 0.53, 0.05, 0.55], [1.1, 0.37, 0.14, 0.57], [1.36, 0.19, 0.27, 0.56], [1.49, 0.02, 0.43, 0.52]], { top: 5, bottom: 1.5 });
    mesh(hull.geo(36, 32), m.paintMat);
    const white = flat('#f4f6f8', { roughness: 0.35 });
    const deck = shell([[-1.42, 0.4, 0.45, 0.482], [-0.8, 0.47, 0.48, 0.512], [0, 0.48, 0.5, 0.532], [0.6, 0.42, 0.53, 0.562], [1.05, 0.25, 0.545, 0.58]], { half: true, top: 5 });
    mesh(deck.geo(18, 16), white);
    const cowl = shell([[0.02, 0.2, 0.46, 0.64], [0.26, 0.29, 0.46, 0.89], [0.62, 0.27, 0.46, 0.86], [0.96, 0.18, 0.48, 0.74], [1.26, 0.04, 0.5, 0.6]], { half: true, top: 2.4 });
    mesh(cowl.geo(18, 22), m.paintMat);
    const seat = shell([[-1.2, 0.12, 0.5, 0.74], [-0.95, 0.185, 0.5, 0.85], [-0.45, 0.15, 0.5, 0.83], [-0.14, 0.14, 0.5, 0.89], [0.14, 0.09, 0.5, 0.86]], { half: true, top: 3 });
    mesh(seat.geo(20, 16), seatMat);
    for (const z of [-0.98, -0.74, -0.5, -0.26]) tube(seat.hoop(z, -1.35, 1.35, 0.003), 0.005, stitch, body, 3, 12);
    const screen = shell([[0.34, 0.19, 0.85, 0.9], [0.46, 0.165, 0.85, 1.0], [0.6, 0.07, 0.82, 0.87]], { top: 2.2, bottom: 2.2 });
    mesh(screen.geo(8, 14), flat('#1d3853', { roughness: 0.08, metalness: 0.4 }));
    tube([[-0.4, 1.02, 0.1], [0, 0.98, 0.24], [0.4, 1.02, 0.1]], 0.025, m.darkTrimMat);
    tube([[0, 0.75, 0.42], [0, 0.99, 0.24]], 0.05, m.darkTrimMat);
    mesh(rbox(0.16, 0.04, 0.09, 0.012), flat('#14484f'), 0, 1.0, 0.27).rotation.x = -0.6;
    mesh(new THREE.CircleGeometry(0.035, 10).rotateX(-Math.PI / 2 - 0.55), flat('#7fe8ff'), 0, 1.028, 0.262);
    lamp(0.66, 1.08, 0.075);
    both((sd) => {
      tube(seat.run(sd * 0.75, -1.15, 0.05, 0.004), 0.007, stitch, body, 3);
      tube(seat.run(sd * 1.45, -1.18, 0.1, 0.004), 0.011, white, body, 4);
      mesh(new THREE.CapsuleGeometry(0.03, 0.1, 3, 8).rotateZ(Math.PI / 2), rubber, sd * 0.38, 1.015, 0.11);
      bar([sd * 0.27, 1.0, 0.17], [sd * 0.36, 0.985, 0.19], 0.008, m.chromeMat);
      mesh(rbox(0.17, 0.02, 1.0, 0.008), rubber, sd * 0.33, 0.535, -0.62); // footwell mats
      for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(0.17, 0.008, 0.022), seatMat, sd * 0.33, 0.548, -1.05 + i * 0.17);
      // Rubbing strake, speed stripes and vents
      tube(hull.run(sd * 0.98, -1.44, 1.48, 0.012, 26), 0.028, seatMat, body, 6, 30);
      tube(hull.run(sd * 1.42, -1.42, 1.34, 0.004, 24), 0.018, white, body, 4, 26);
      tube(hull.run(sd * 1.72, -1.42, 0.7, 0.004), 0.009, white, body, 4);
      for (let i = 0; i < 3; i++) tube(cowl.run(sd * (1.0 + i * 0.13), 0.44, 0.66, 0.004), 0.008, rubber, body, 3, 5);
      mesh(ball(0.04, 1.4, 0.8, 0.6, 8), m.darkTrimMat, sd * 0.3, 0.9, 0.42);
      mesh(new THREE.CircleGeometry(0.035, 8).rotateY(Math.PI).scale(1.4, 0.8, 1), m.mirrorGlassMat, sd * 0.3, 0.9, 0.393);
     halo.push([sd * 0.12, 0.66, 1.1, '#fff2c0', 0.16, 0.7]);
    });
    tube([[-0.16, 0.74, -1.16], [-0.12, 0.84, -1.3], [0.12, 0.84, -1.3], [0.16, 0.74, -1.16]], 0.018, m.chromeMat); // grab handle
    mesh(cyl(0.09, 0.11, 0.2, 12).rotateX(Math.PI / 2), m.darkTrimMat, 0, 0.17, -1.52); // jet nozzle
    mesh(new THREE.TorusGeometry(0.09, 0.016, 5, 14), m.chromeMat, 0, 0.17, -1.62);
    mesh(rbox(0.3, 0.03, 0.16, 0.01), rubber, 0, 0.3, -1.52); // reboarding step
    mesh(rbox(0.12, 0.05, 0.03), flat('#c8102e'), 0, 0.42, -1.465); // stern reflector
    rider(0.9, -0.45, 0.2, [0.37, 1.015, 0.11], [0.24, 0.84, -0.04], [0.33, 0.63, 0.02]);
  } else {
    // Hull: a boat shell with a pointed bow and a shallow V
    const hull = (len, w, y0, y1, dead) => {
      const rows = [];
      for (let i = 0; i <= 36; i++) {
        const t = i / 36;
        const z = -len / 2 + len * t;
        const k = t < 0.45 ? 1 : Math.max(0.02, Math.sqrt(1 - ((t - 0.45) / 0.55) ** 2.3));
        const up = Math.max(0, t - 0.5) ** 2 * 1.3 * (y1 - y0);
        const half = [[1, 1], [1.02, 0.8], [0.99, 0.62], [0.9, 0.42], [0.72, 0.27], [0.45, 0.15], [0, 0]];
        rows.push([...half, ...half.slice(0, -1).reverse().map(([f, h]) => [-f, h])].map(([f, h]) => {
          const y = f === 0 || Math.abs(f) < 0.5 ? y0 - dead * (1 - Math.abs(f)) * k + up : y0;
          return [f * w * k, y + (y1 - y0) * h + up * h * 0.7, z];
        }));
      }
      const deck = rows.map((r) => [r.at(-1), [0, r[0][1] + 0.03, r[0][2]], r[0]]);
      const stern = [...rows[0], rows[0][0]]; // closed, or the transom is open under the deck
      return { shell: mergeGeometries([gridGeometry(rows, true), gridGeometry([stern, stern.map((p) => [0, (y0 + y1) / 2, p[2]])], true)]), deck: gridGeometry(deck, true) };
    };
    const h = hull(9.4, 1.65, 0.0, 1.35, 0.45);
    mesh(h.shell, m.paintMat).material.side = THREE.DoubleSide;
    mesh(h.deck, flat('#b98a5a', { roughness: 0.85, side: THREE.DoubleSide }), 0, -0.1, 0);
    // Planked wooden deck, three tones of timber
    const timber = ['#a9794a', '#8f6238', '#bd9162'].map((c) => new THREE.Color(c));
    const planks = Array.from({ length: 14 }, (_, i) => {
      const x = -1.43 + i * 0.22;
      const g = new THREE.BoxGeometry(0.19, 0.02, 4.0).translate(x, 1.29 + 0.03 * (1 - Math.abs(x) / 1.65), -2.55);
      const { r, g: green, b } = timber[(i * 5) % 3];
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [r, green, b]).flat(), 3));
      return g;
    });
    mesh(mergeGeometries(planks), flat('#ffffff', { roughness: 0.85, vertexColors: true }));
    for (const g of planks) g.dispose();
    const white = flat('#f7f3ea', { roughness: 0.5 });
    const red = flat('#c8503c');
    const wood = flat('#7a5232', { roughness: 0.8 });
    const rope = flat('#c9b489', { roughness: 0.95 });
    // Wheelhouse with framed windows, a door and a roof rail
    mesh(rbox(1.9, 1.9, 2.3, 0.12), white, 0, 2.2, 0.5);
    mesh(rbox(2.2, 0.14, 2.7, 0.06), red, 0, 3.2, 0.5);
    mesh(rbox(1.96, 0.14, 2.36, 0.05), red, 0, 1.36, 0.5);
    for (let y = 1.66; y < 2.2; y += 0.17) mesh(new THREE.BoxGeometry(1.92, 0.008, 2.32), wood, 0, y, 0.5); // plank seams
    const glass = flat('#16293a', { roughness: 0.08, metalness: 0.7 });
    for (const x of [-0.53, 0, 0.53]) {
      mesh(rbox(0.5, 0.66, 0.04, 0.012), wood, x, 2.62, 1.655);
      mesh(rbox(0.43, 0.58, 0.03, 0.01), glass, x, 2.62, 1.675);
      bar([x - 0.13, 2.46, 1.694], [x + 0.02, 2.82, 1.694], 0.006, white); // glint
      halo.push([x, 2.62, 1.73, '#ffb45e', 0.75, 0.75]);
    }
    bar([-0.6, 2.4, 1.71], [-0.3, 2.75, 1.71], 0.012, rubber);
    both((sd) => {
      for (const z of [0.05, 0.95]) {
        mesh(rbox(0.04, 0.66, 0.74, 0.012), wood, sd * 0.955, 2.62, z);
        mesh(rbox(0.03, 0.58, 0.66, 0.01), glass, sd * 0.975, 2.62, z);
        bar([sd * 0.994, 2.46, z - 0.18], [sd * 0.994, 2.8, z + 0.05], 0.006, white);
        halo.push([sd * 1.02, 2.62, z, '#ffb45e', 0.75, 0.6]);
      }
      tube([[sd * 0.98, 3.27, -0.7], [sd * 0.98, 3.42, -0.55], [sd * 0.98, 3.42, 1.55], [sd * 0.98, 3.27, 1.7]], 0.025, m.chromeMat);
    });
    mesh(rbox(0.7, 1.5, 0.04, 0.012), wood, 0.15, 2.05, -0.665);
    mesh(new THREE.CircleGeometry(0.17, 14).rotateY(Math.PI), glass, 0.15, 2.45, -0.69);
    mesh(ball(0.035, 1, 1, 1, 8), m.chromeMat, -0.1, 2.0, -0.7);
    // A cushioned bench against the after wall, with seams
    mesh(rbox(1.18, 0.16, 0.42, 0.06), flat('#31678a', { roughness: 0.8 }), 0.15, 1.56, -1.6);
    for (const x of [-0.29, 0.15, 0.59]) mesh(new THREE.BoxGeometry(0.014, 0.008, 0.4), white, x, 1.644, -1.6);
    mesh(rbox(1.3, 0.1, 0.42, 0.03), wood, 0.15, 1.43, -1.6);
    // Funnel, radar, aerials and navigation lamps
    mesh(cyl(0.16, 0.18, 0.7, 14), red, -0.55, 3.6, -0.3);
    mesh(cyl(0.175, 0.175, 0.12, 14), rubber, -0.55, 3.98, -0.3);
    mesh(rbox(0.7, 0.07, 0.14, 0.03), m.chromeMat, 0.35, 3.55, 0.9);
    bar([0.35, 3.27, 0.9], [0.35, 3.55, 0.9], 0.04, white);
    bar([0.8, 3.27, -0.5], [0.95, 4.6, -0.7], 0.012, m.darkTrimMat);
    mesh(ball(0.06, 1, 1, 1, 8), flat('#d8362c'), -1.06, 3.3, 1.7);
    mesh(ball(0.06, 1, 1, 1, 8), flat('#2e9a5c'), 1.06, 3.3, 1.7);
    halo.push([-1.08, 3.3, 1.72, '#ff2a3a', 0.55], [1.08, 3.3, 1.72, '#2ee06a', 0.55], [0, 5.9, -1.0, '#ffffff', 0.7]);
    both((sd) => {
      const rail = [[sd * 1.55, 1.9, -4.3], [sd * 1.6, 1.95, 0], [sd * 0.9, 2.35, 3.6], [0, 2.6, 4.5]];
      tube(rail, 0.03, m.chromeMat);
      for (const z of [-4.2, -2.6, -1, 0.6, 2.2]) bar([sd * (z > 2 ? 1.3 : 1.56), 1.3, z], [sd * (z > 2 ? 1.3 : 1.56), z > 2 ? 2.14 : 1.93, z], 0.022, m.chromeMat);
      // Rope swung in loops between the stanchions
      for (const z of [-4.2, -2.6, -1]) for (const [from, to] of [[0, 1], [1, 0]]) { // two halves, so the rope bakes with the small parts
        tube([[sd * 1.57, 1.72 - from * 0.2, z + from * 0.8], [sd * 1.585, 1.57, z + 0.4 + from * 0.8], [sd * 1.59, 1.72 - to * 0.2, z + 0.8 + from * 0.8]], 0.018, rope, body, 4, 5);
      }
      for (const z of [-3, -1.2]) {
        mesh(new THREE.TorusGeometry(0.26, 0.09, 8, 16).rotateY(Math.PI / 2), rubber, sd * 1.72, 1.0, z);
        bar([sd * 1.72, 1.2, z], [sd * 1.6, 1.92, z], 0.015, rope);
      }
      // Life ring on the wheelhouse, in red and white quarters
      for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(0.25, 0.065, 7, 7, Math.PI / 2).rotateZ((i * Math.PI) / 2).rotateY(Math.PI / 2), i % 2 ? white : red, sd * 1.02, 1.95, -0.3);
      // Cleats along the gunwale
      for (const z of [-3.8, 1.9]) {
        const x = sd * (z > 1 ? 1.28 : 1.47);
        bar([x, 1.42, z - 0.14], [x, 1.42, z + 0.14], 0.035, m.darkTrimMat);
        bar([x, 1.28, z], [x, 1.42, z], 0.03, m.darkTrimMat);
      }
    });
    mesh(cyl(0.06, 0.09, 4.2, 10), white, 0, 3.8, -1.0);
    const boom = mesh(cyl(0.05, 0.05, 3.4, 8), white, 0, 3.5, -2.4);
    boom.rotation.x = 1.0;
    for (const end of [[0, 1.45, -4.55], [0, 2.6, 4.45], [-1.5, 1.9, -1], [1.5, 1.9, -1]]) bar([0, 5.85, -1.0], end, 0.008, m.darkTrimMat);
    mesh(new THREE.ConeGeometry(0.16, 0.55, 3).rotateX(-Math.PI / 2).scale(0.1, 1, 1), flat('#ffb020'), 0, 5.72, -1.3);
    // Working deck: fish boxes, net heap with floats, rope coils, barrel, winch and anchor
    for (const [x, z, y] of [[-0.85, -2.2, 1.43], [-0.85, -2.9, 1.43], [-0.85, -2.55, 1.72]]) {
      mesh(rbox(0.66, 0.28, 0.6, 0.04), flat('#3f7f8f', { roughness: 0.7 }), x, y, z);
      for (let i = 0; i < 4; i++) mesh(ball(0.07, 0.55, 0.45, 2.4, 8), flat('#b9c6cf', { metalness: 0.6, roughness: 0.3 }), x - 0.2 + i * 0.13, y + 0.15, z + (i % 2 ? 0.05 : -0.05)).rotation.y = (i - 1.5) * 0.25;
    }
    for (let i = 0; i < 7; i++) mesh(new THREE.TorusGeometry(0.5 - i * 0.055, 0.025, 4, 14).rotateX(Math.PI / 2 + Math.sin(i * 2) * 0.2), flat('#5a7a58', { roughness: 0.95 }), 0.75, 1.35 + i * 0.055, -2.7);
    for (let i = 0; i < 6; i++) mesh(ball(0.085, 1, 1, 1, 8), flat(i % 2 ? '#ff7a3d' : '#f4f1e8'), 0.75 + Math.cos(i * 1.05) * 0.5, 1.4, -2.7 + Math.sin(i * 1.05) * 0.5);
    for (const [x, z] of [[1.1, -1.2], [-0.5, 2.6]]) for (let i = 0; i < 3; i++) mesh(new THREE.TorusGeometry(0.24 - i * 0.02, 0.03, 5, 14).rotateX(Math.PI / 2), rope, x, 1.36 + i * 0.05, z);
    mesh(cyl(0.3, 0.3, 0.75, 14), flat('#31678a'), -1.1, 1.66, -1.2);
    for (const dy of [-0.22, 0.22]) mesh(new THREE.TorusGeometry(0.305, 0.018, 4, 16).rotateX(Math.PI / 2), m.darkTrimMat, -1.1, 1.66 + dy, -1.2);
    mesh(cyl(0.22, 0.22, 0.8, 12).rotateZ(Math.PI / 2), m.darkTrimMat, 0, 1.6, -3.8);
    both((sd) => mesh(cyl(0.32, 0.32, 0.06, 14).rotateZ(Math.PI / 2), m.alloyMat, sd * 0.42, 1.6, -3.8));
    bar([0, 1.55, 3.3], [0, 2.2, 3.55], 0.04, m.darkTrimMat);
    mesh(new THREE.TorusGeometry(0.28, 0.04, 5, 14, Math.PI).rotateZ(Math.PI), m.darkTrimMat, 0, 1.85, 3.42);
    both((sd) => {
      // Follows the hull's own curve, just outside the planking
      const at = (t, side, y, out) => {
        const k = t < 0.45 ? 1 : Math.max(0.02, Math.sqrt(1 - ((t - 0.45) / 0.55) ** 2.3));
        return [side * (1.02 * 1.65 * k + out), y + Math.max(0, t - 0.5) ** 2 * 0.983, -4.7 + 9.4 * t];
      };
      const strake = [0, 0.3, 0.5, 0.65, 0.78, 0.88, 0.95, 1];
      tube(strake.map((t) => at(t, sd, 1.08, 0.03)), 0.05, white, body, 5);
      tube(strake.map((t) => at(t, sd, 0.72, -0.02)), 0.03, rubber, body, 4);
      for (let t = 0.04; t < 0.93; t += 0.035) mesh(new THREE.OctahedronGeometry(0.022), m.alloyMat, ...at(t, sd, 1.2, 0.012));
      labels.push({ text: 'PELICAN BAY II', color: '#f7f3ea', geo: gridGeometry([0.56, 0.62, 0.68, 0.74].map((t) => [at(t, sd, 0.78, 0.06), at(t, sd, 1.02, 0.06)]), sd > 0) });
    });
    lamp(3.45, 1.86, 0.12);
    rig.seatedDriver = new THREE.Group();
    rig.seatedDriver.visible = false;
    body.add(rig.seatedDriver);
  }
  const sheet = labels.length && letterSheet(labels);
  if (sheet) mesh(sheet.geometry, track(new THREE.MeshStandardMaterial({ map: track(sheet.texture), transparent: true, alphaTest: 0.4, roughness: 0.45, side: THREE.DoubleSide }))).castShadow = false;
  // The wake lies on the water and does not roll with the hull
  const wake = new THREE.Mesh(track(wakeGeometry(big ? { length: 10, from: 2.8, to: 7 } : { length: 6, from: 0.8, to: 3.2, tail: 0.85 })), track(wakeMaterial()));
  wake.position.z = big ? -4.6 : -1.45;
  wake.visible = false;
  rig.waterJetFoam = wake;
  rig.group.add(wake);
  addGroundEffects(rig, m, tex, { width: big ? 3.2 : 1.1, front: big ? 4.6 : 1.4, rear: big ? -4.6 : -1.4, lampX: 0, lampY: big ? 3.4 : 0.6 });
  addHalos(rig, track, halo);
}
