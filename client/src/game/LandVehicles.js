import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Every road vehicle of Solmar is one smooth lofted shell described by a few numbers. All shapes are our own designs.
// z: front/rear end, w: half width, belt: roof line of the lower body as [z, height] points,
// axles: [front, rear], cab: [baseRear, baseFront, roofRear, roofFront, roofHeight] (glass house of a normal car).
const CARS = {
  infernus: { z: [2.2, -2.15], w: 0.98, belt: [[-2.15, 0.86], [-1.3, 0.93], [-0.5, 0.86], [0.8, 0.85], [1.55, 0.8], [2.2, 0.5]], axles: [1.36, -1.3], cab: [-1.35, 1.0, -0.5, 0.1, 1.2], wheel: 0.36, rim: 'star', flare: 0.05, lamps: 'slim', tail: 'bar', wing: 1.12, vents: true, seat: -0.07 },
  cheetah: { z: [2.18, -2.18], w: 1.0, belt: [[-2.18, 0.88], [-1.2, 0.95], [-0.4, 0.86], [0.9, 0.86], [1.6, 0.79], [2.18, 0.56]], axles: [1.34, -1.32], cab: [-1.75, 0.95, -0.62, 0.12, 1.22], wheel: 0.36, rim: 'star', flare: 0.07, lamps: 'round2', tail: 'round', duck: true, vents: true, seat: -0.05 },
  banshee: { z: [2.25, -2.0], w: 0.96, belt: [[-2.0, 0.82], [-1.2, 0.92], [-0.6, 0.87], [0.5, 0.88], [1.5, 0.84], [2.25, 0.6]], axles: [1.42, -1.22], cab: [-1.7, 0.45, -0.85, -0.2, 1.24], wheel: 0.36, rim: 'five', flare: 0.06, lamps: 'round', tail: 'round', stripe: '#f8fafc', scoop: true, seat: -0.04, seatZ: -0.45 },
  comet: { z: [2.05, -2.0], w: 0.92, belt: [[-2.0, 0.72], [-1.3, 0.92], [-0.5, 0.88], [0.8, 0.85], [1.5, 0.78], [2.05, 0.58]], axles: [1.26, -1.2], cab: [-1.6, 0.85, -0.55, 0.15, 1.27], wheel: 0.35, rim: 'five', flare: 0.05, lamps: 'round', tail: 'bar', duck: true, seat: -0.02 },
  deluxo: { z: [2.2, -2.15], w: 0.94, belt: [[-2.15, 0.92], [-1.2, 0.93], [-0.4, 0.88], [0.9, 0.85], [2.2, 0.66]], axles: [1.34, -1.3], cab: [-1.9, 0.9, -0.55, 0.15, 1.24], wheel: 0.36, rim: 'dish', lamps: 'square2', tail: 'grid', trim: true, seat: -0.03 },
  stinger: { z: [2.15, -2.05], w: 0.93, belt: [[-2.05, 0.8], [-1.2, 0.9], [-0.7, 0.85], [0.3, 0.84], [1.4, 0.85], [2.15, 0.6]], axles: [1.36, -1.24], cab: [-0.75, 0.68, -0.5, 0.2, 1.24], open: true, wheel: 0.35, rim: 'wire', flare: 0.03, lamps: 'round', tail: 'round', seat: -0.02 },
  sabre: { z: [2.4, -2.3], w: 0.98, belt: [[-2.3, 0.88], [-1.4, 0.96], [-0.6, 0.91], [0.6, 0.94], [2.2, 0.9], [2.4, 0.84]], axles: [1.48, -1.42], cab: [-1.75, 0.62, -0.85, -0.05, 1.33], wheel: 0.39, rim: 'five', flare: 0.03, lamps: 'round2', tail: 'bar', stripe: '#15151b', scoop: true, chrome: true, seat: 0.04, seatZ: -0.3 },
  oceanic: { z: [2.55, -2.65], w: 1.0, belt: [[-2.65, 0.94], [-1.8, 0.97], [-0.7, 0.93], [0.8, 0.96], [2.3, 0.92], [2.55, 0.84]], axles: [1.55, -1.55], cab: [-1.5, 0.85, -0.95, 0.3, 1.45], wheel: 0.38, rim: 'white', lamps: 'round2', tail: 'round', chrome: true, two: '#f6f1e3', fins: true, seat: 0.12 },
  admiral: { z: [2.4, -2.4], w: 0.94, belt: [[-2.4, 0.9], [-1.5, 0.95], [-0.5, 0.93], [0.9, 0.94], [2.2, 0.88], [2.4, 0.82]], axles: [1.46, -1.42], cab: [-1.55, 0.92, -0.95, 0.3, 1.42], doors: 4, wheel: 0.36, rim: 'dish', lamps: 'square2', tail: 'bar', chrome: true, seat: 0.1 },
  taxi: { like: 'admiral', chrome: false, rim: 'steel', lamps: 'square', checker: true, sign: 'TAXI' },
  vcpd: { like: 'admiral', chrome: false, rim: 'steel', lamps: 'square', police: true, letters: ['SOLMAR PD', '#f8fafc', -0.75, 0.75, 0.42, 0.59] },
  rancher: { z: [2.2, -2.2], w: 1.0, sill: 0.5, belt: [[-2.2, 1.18], [0.7, 1.18], [0.95, 1.18], [2.05, 1.13], [2.2, 1.07]], axles: [1.38, -1.34], cab: [-2.12, 0.92, -2.0, 0.42, 1.82], doors: 4, wheel: 0.46, rim: 'steel', flare: 0.08, lamps: 'round', tail: 'tall', rack: true, bull: true, spare: true, seat: 0.42, boxy: true },
  hatch: { z: [1.72, -1.72], w: 0.83, belt: [[-1.72, 0.9], [-0.6, 0.93], [0.6, 0.92], [1.3, 0.85], [1.72, 0.72]], axles: [1.12, -1.12], cab: [-1.62, 0.85, -1.15, 0.25, 1.42], wheel: 0.31, rim: 'steel', lamps: 'round', tail: 'tall', seat: 0.09, seatZ: -0.15 },
  wagon: { z: [2.3, -2.4], w: 0.94, belt: [[-2.4, 0.94], [-0.5, 0.95], [0.9, 0.95], [2.1, 0.89], [2.3, 0.82]], axles: [1.42, -1.36], cab: [-2.3, 0.92, -2.05, 0.3, 1.45], doors: 4, wheel: 0.36, rim: 'dish', lamps: 'square', tail: 'tall', wood: true, rack: true, seat: 0.12 },
  limo: { z: [3.7, -3.6], w: 0.97, belt: [[-3.6, 0.92], [-2.7, 0.96], [0, 0.95], [2.1, 0.96], [3.5, 0.9], [3.7, 0.84]], axles: [2.72, -2.6], cab: [-2.75, 2.1, -2.15, 1.48, 1.45], doors: 6, wheel: 0.37, rim: 'dish', lamps: 'square2', tail: 'bar', chrome: true, seat: 0.12, seatZ: 0.98 },
  pickup: { z: [2.4, -2.5], w: 0.98, sill: 0.42, belt: [[-2.5, 1.06], [0.6, 1.06], [0.95, 1.08], [2.2, 1.02], [2.4, 0.95]], axles: [1.5, -1.5], cab: [-0.62, 0.92, -0.45, 0.35, 1.68], bed: [-2.38, -0.75], wheel: 0.42, rim: 'steel', flare: 0.05, lamps: 'square', tail: 'tall', chrome: true, seat: 0.3, seatZ: -0.12 },
  buggy: { z: [1.65, -1.6], w: 0.78, sill: 0.42, belt: [[-1.6, 0.86], [-0.7, 0.82], [0.3, 0.8], [1.1, 0.84], [1.65, 0.62]], axles: [1.2, -1.15], cab: [-0.7, 0.55, -0.5, 0.2, 1.42], open: true, cage: true, wheel: 0.44, track: 0.95, rim: 'steel', lamps: 'round', tail: 'round', seat: 0.04, noArch: true },
  hotrod: { z: [1.95, -1.8], w: 0.72, belt: [[-1.8, 0.9], [-1.0, 1.02], [-0.2, 1.0], [0.5, 1.0], [1.6, 0.98], [1.95, 0.92]], axles: [1.62, -1.2], cab: [-1.1, 0.42, -0.9, 0.15, 1.52], wheel: 0.41, track: 0.93, rim: 'five', lamps: 'round', tail: 'round', chrome: true, seat: 0.16, seatZ: -0.4, noArch: true, engine: true },
  // Tall vehicles: the whole body is the shell and its windows are glass panels laid on it.
  van: { tall: true, z: [2.35, -2.5], w: 1.02, sill: 0.38, belt: [[-2.5, 2.12], [1.0, 2.14], [1.85, 1.2], [2.3, 1.05], [2.35, 0.8]], axles: [1.6, -1.55], wheel: 0.38, rim: 'steel', lamps: 'square', tail: 'tall', wind: [1.02, 1.8], side: [[0.35, 1.25]] },
  camper: { like: 'van', two: '#fff7e6', side: [[0.35, 1.25], [-1.0, 0.1], [-2.3, -1.2]], pop: true, surf: true },
  icecream: { like: 'van', two: '#ffd6e7', side: [[0.35, 1.25]], hatch: [-1.6, 0.05], cone: true, letters: ['FROSTY CONE', '#b0214f', -1.3, 0.3, 0.72, 0.96] },
  ambulance: { like: 'van', z: [2.45, -2.9], belt: [[-2.9, 2.38], [0.7, 2.4], [0.95, 2.14], [1.1, 2.1], [1.95, 1.2], [2.4, 1.05], [2.45, 0.8]], axles: [1.7, -1.75], wind: [1.14, 1.9], side: [[0.5, 1.35]], band: '#dc2626', cross: true, bar: '#ef4444', letters: ['AMBULANCE', '#dc2626', -2.4, -0.1, 2.05, 2.3] },
  bus: { tall: true, z: [5.2, -5.2], w: 1.28, sill: 0.42, belt: [[-5.2, 2.9], [4.85, 2.92], [5.12, 1.5], [5.2, 0.9]], axles: [3.3, -3.0], wheel: 0.5, rim: 'steel', lamps: 'square', tail: 'tall', wind: [4.88, 5.1], side: [[3.95, 4.8], [2.75, 3.8], [1.55, 2.6], [0.35, 1.4], [-0.85, 0.2], [-2.05, -1.0], [-3.25, -2.2], [-4.45, -3.4]], winY: [1.5, 2.45], doorsAt: [0, 4], band: '#0ea5e9', roofPod: true, sign: 'SOLMAR 7' },
  boxtruck: { tall: true, z: [3.4, -0.0], w: 1.12, sill: 0.5, belt: [[-0.0, 2.25], [2.3, 2.28], [2.95, 1.4], [3.35, 1.25], [3.4, 0.9]], axles: [2.45, -2.3], wheel: 0.48, rim: 'steel', lamps: 'square', tail: 'tall', wind: [2.34, 2.9], side: [[1.2, 2.4]], box: [-3.7, 0.55, 3.3, 1.24], archs: 1 },
  firetruck: { tall: true, z: [4.4, 1.6], w: 1.2, sill: 0.5, belt: [[1.6, 2.4], [4.0, 2.42], [4.3, 1.45], [4.4, 0.9]], axles: [3.2, -2.5], wheel: 0.52, rim: 'steel', lamps: 'square', tail: 'tall', wind: [4.02, 4.28], side: [[2.9, 3.85], [1.8, 2.7]], box: [-4.2, 1.5, 2.35, 1.2], painted: true, ladder: true, bar: '#ef4444', band: '#f8fafc', archs: 1, letters: ['ENGINE 9', '#ffd84d', 1.72, 2.62, 0.8, 1.04] },
};

export const isLandVehicle = (model) => model in CARS;
const specOf = (model) => (CARS[model].like ? { ...CARS[CARS[model].like], ...CARS[model] } : CARS[model]);
export const landWheelRadius = (model) => (model in CARS ? specOf(model).wheel : 0.37);

const smooth = (t) => t * t * (3 - 2 * t);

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
    const lean = s.tall ? 0.985 + 0.015 * Math.sin(Math.PI * t) - 0.05 * Math.max(0, t - 0.55) : 0.95 + 0.05 * Math.sin(Math.PI * (0.12 + 0.72 * t));
    return plan(z) * lean;
  };
  return { zF, zR, sill, arch, top, bottom, plan, sideX };
}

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
  const steps = s.tall ? 26 : 44;
  for (let i = 0; i <= steps; i++) zs.push(sh.zR + ((sh.zF - sh.zR) * i) / steps);
  for (const [z] of s.belt) zs.push(z);
  if (!s.noArch) {
    for (const az of s.axles) {
      for (let k = 0; k <= 14; k++) zs.push(az + sh.arch * Math.cos((Math.PI * k) / 14));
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
    const r = Math.min(s.tall ? 0.14 : 0.1, (yt - yb) * 0.4);
    const half = [];
    for (let k = 0; k <= 7; k++) {
      const y = yb + ((yt - r - yb) * k) / 7;
      half.push([sh.sideX(z, y) - pinch, y]);
    }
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
  return mergeGeometries([body, cap(rows[rows.length - 1], true), flipFaces(cap(rows[0], false))]);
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
    const row = [];
    for (let j = 0; j <= ny; j++) {
      const y = y0 + ((y1 - y0) * j) / ny;
      const z = z0 + ((z1 - z0) * i) / nz - slant * (j / ny) * (i / nz);
      row.push([side * (sh.sideX(z, y) + off), y, z]);
    }
    rows.push(row);
  }
  const g = gridGeometry(rows, side > 0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, side > 0 ? 1 - uv.getY(i) : uv.getY(i), uv.getX(i)); // text reads left to right on both flanks
  return g;
}

function topPanel(sh, z0, z1, x0, x1, off) {
  const rows = [];
  const n = Math.max(2, Math.ceil(Math.abs(z1 - z0) / 0.12));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    const w = sh.sideX(z, sh.top(z)) - 0.1;
    const slope = (sh.top(z + 0.02) - sh.top(z - 0.02)) / 0.04;
    const len = Math.hypot(1, slope);
    const row = [];
    for (let j = 0; j <= 6; j++) {
      const f = x0 + ((x1 - x0) * j) / 6;
      const x = f * w;
      row.push([x, sh.top(z) + (1 - Math.min(1, f * f)) * 0.03 + off / len, z - (slope * off) / len]);
    }
    rows.push(row);
  }
  return gridGeometry(rows);
}

function lathe(points, seg = 28) {
  const g = new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), seg);
  g.rotateZ(-Math.PI / 2);
  return g;
}

const wheelCache = new Map();
function wheelGeometries(r, width, rim) {
  const key = `${r}|${width}|${rim}`;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const h = width / 2;
  const ri = r * (rim === 'white' || rim === 'steel' ? 0.6 : 0.67);
  const tire = lathe([[ri, -h * 0.86], [r * 0.9, -h], [r * 0.97, -h * 0.82], [r, -h * 0.45], [r, h * 0.45], [r * 0.97, h * 0.82], [r * 0.9, h], [ri, h * 0.86]]);
  const metal = [lathe([[ri, h * 0.88], [ri * 0.94, h * 0.84], [ri * 0.9, h * 0.35], [ri * 0.9, -h * 0.8]])];
  const dark = [lathe([[0.001, h * 0.2], [ri * 0.92, h * 0.2]])];
  const spoke = (n, w, depth) => {
    for (let i = 0; i < n; i++) {
      const g = new THREE.BoxGeometry(depth, ri * 0.92, w);
      g.translate(h * 0.56, ri * 0.48, 0);
      g.rotateX((i * Math.PI * 2) / n);
      metal.push(g);
    }
  };
  if (rim === 'five') spoke(5, ri * 0.32, 0.05);
  else if (rim === 'star') spoke(10, ri * 0.13, 0.045);
  else if (rim === 'wire') spoke(18, 0.012, 0.03);
  else metal.push(lathe([[0.001, h * 0.7], [ri * 0.45, h * 0.68], [ri * 0.62, h * 0.42], [ri * 0.92, h * 0.5]]));
  metal.push(lathe([[0.001, h * 0.92], [ri * 0.2, h * 0.88], [ri * 0.24, h * 0.5]], 16));
  const holes = rim === 'steel' ? 8 : rim === 'dish' ? 12 : 0;
  for (let i = 0; i < holes; i++) {
    const a = (i * Math.PI * 2) / holes;
    dark.push(new THREE.CircleGeometry(ri * (rim === 'dish' ? 0.07 : 0.1), 8).rotateY(Math.PI / 2).translate(h * 0.5, ri * 0.75 * Math.cos(a), ri * 0.75 * Math.sin(a)));
  }
  const out = { tire, metal: mergeGeometries(metal.map((g) => g.toNonIndexed())), dark: mergeGeometries(dark), white: rim === 'white' ? lathe([[ri * 1.02, h * 0.93], [r * 0.84, h * 1.02]]) : null };
  wheelCache.set(key, out);
  return out;
}

const textCache = new Map();
function textTexture(text, fg, bg, w = 256, hgt = 64) {
  const key = text + fg + bg;
  if (textCache.has(key)) return textCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = hgt;
  const x = c.getContext('2d');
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

export function buildLandVehicle(rig, m, tex) {
  const { track } = m;
  const s = specOf(rig.model);
  const sh = makeShell(s);
  const body = rig.chassisGroup;
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(track(geo), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    body.add(mesh);
    return mesh;
  };
  const both = (fn) => { fn(-1); fn(1); };
  const rbox = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
  const mats = new Map();
  const flat = (color, extra) => {
    const key = color + JSON.stringify(extra || {});
    if (!mats.has(key)) mats.set(key, track(new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...extra })));
    return mats.get(key);
  };
  const lettering = (text, color) => {
    if (!mats.has(text)) mats.set(text, track(new THREE.MeshStandardMaterial({ map: textTexture(text, color, 'rgba(0,0,0,0)', 512, 80), transparent: true, alphaTest: 0.4, roughness: 0.5 })));
    return mats.get(text);
  };
  const box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const shine = s.chrome ? m.chromeMat : m.darkTrimMat;
  const wind = track(new THREE.MeshStandardMaterial({ color: '#16293a', roughness: 0.08, metalness: 0.75, envMapIntensity: 1.7 }));
  const second = s.two ? flat(s.two, { roughness: 0.28, metalness: 0.2 }) : m.paintMat;

  add(shellGeometry(s, sh), m.paintMat);
  const [aF, aR] = s.axles;
  const trackX = s.track || s.w - 0.12;
  const tireW = s.tall ? 0.28 : s.flare > 0.04 ? 0.29 : 0.23;
  const floorR = s.box ? s.box[0] + 0.1 : sh.zR + 0.12;
  add(new THREE.BoxGeometry(s.w * 1.3, 0.16, sh.zF - 0.15 - floorR), m.wheelWellMat, 0, sh.sill + 0.1, (sh.zF - 0.15 + floorR) / 2);
  if (!s.noArch) {
    for (const az of s.archs ? s.axles.slice(0, s.archs) : s.axles) {
      const liner = new THREE.CylinderGeometry(sh.arch, sh.arch, s.w * 1.9, 18, 1, true, -Math.PI / 2 - 0.1, Math.PI + 0.2);
      liner.rotateZ(Math.PI / 2);
      liner.rotateX(-Math.PI / 2);
      const l = add(liner, track(new THREE.MeshStandardMaterial({ color: '#08080c', roughness: 1, side: THREE.BackSide })), 0, s.wheel, az);
      l.castShadow = false;
    }
  }

  const sporty = !s.tall && !s.chrome && !['steel', 'white'].includes(s.rim);
  // Lip around every wheel arch
  const boxW = s.box ? s.box[3] : 0;
  const lip = (sd, az, xAt) => {
    const rows = [];
    for (let i = 0; i <= 16; i++) {
      const t = Math.PI * (1 - i / 16);
      rows.push([sh.arch - 0.01, sh.arch + 0.05].map((r) => {
        const z = az + r * Math.cos(t);
        const y = Math.min(s.wheel + r * Math.sin(t), xAt ? Infinity : sh.top(z) - 0.07);
        return [sd * (xAt || sh.sideX(z, y) + 0.014), y, z];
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
  add(rbox(noseW * 2 + 0.1, s.tall ? 0.24 : 0.15, 0.2, 0.06), bumper, 0, bumpY, zN + 0.02);
  add(rbox(tailW * 2 + 0.06, s.tall ? 0.22 : 0.15, 0.2, 0.06), bumper, 0, bumpY, zT - 0.02);
  if (sporty) {
    box(noseW * 2 + 0.12, 0.025, 0.012, m.darkTrimMat, 0, bumpY + 0.02, zN + 0.121);
    box(tailW * 2 + 0.08, 0.025, 0.012, m.darkTrimMat, 0, bumpY + 0.02, zT - 0.121);
    box(noseW * 1.1, 0.05, 0.02, m.wheelWellMat, 0, bumpY - 0.035, zN + 0.115);
    box(noseW * 1.7, 0.03, 0.12, m.darkTrimMat, 0, bumpY - 0.085, zN);
  }
  if (s.tail === 'bar' && !s.box) box(tailW * 1.9, 0.15, 0.02, m.darkTrimMat, 0, Math.min(sh.top(zT) - 0.15, bumpY + 0.32), zT - 0.006);
  const hN = sh.top(zN);
  const lampY = Math.min(hN - 0.12, bumpY + (s.tall ? 0.33 : 0.22));
  const lampH = Math.min(0.17, hN - bumpY - 0.14);
  const low = lampH < 0.09;
  if (!low) {
    const gw = noseW * (s.lamps.endsWith('2') ? 0.9 : 1.1);
    add(rbox(gw, lampH, 0.05, 0.02), m.wheelWellMat, 0, lampY, zN + 0.01);
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(gw * 0.96, 0.012, 0.03), shine, 0, lampY - lampH * 0.36 + (i * lampH * 0.72) / 3, zN + 0.035);
  }
  both((sd) => {
    const lx = noseW - 0.18;
    const mount = (geo, x, y, z) => {
      add(geo, rig.headlightMat, sd * x, y, z);
    };
    if (s.lamps === 'slim' || low) {
      const y = Math.max(hN - 0.09, bumpY + 0.105);
      box(0.39, 0.078, 0.04, m.chromeMat, sd * (lx - 0.06), y, zN + 0.012);
      mount(rbox(0.36, 0.055, 0.06, 0.02), lx - 0.06, y, zN + 0.02);
    }
    else if (s.lamps.startsWith('round')) {
      const r = Math.min(0.085, lampH * 0.62);
      for (const dx of s.lamps === 'round2' ? [0, 0.2] : [0]) {
        const ring = new THREE.TorusGeometry(r, 0.016, 8, 20);
        add(ring, m.chromeMat, sd * (lx - dx), lampY, zN + 0.035);
        const lens = new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
        lens.scale(1, 0.4, 1);
        lens.rotateX(Math.PI / 2);
        mount(lens, lx - dx, lampY, zN + 0.02);
      }
    } else {
      for (const dx of s.lamps === 'square2' ? [0, 0.21] : [0]) {
        box(0.215, lampH * 0.85 + 0.028, 0.04, m.chromeMat, sd * (lx - dx), lampY, zN + 0.014);
        mount(rbox(0.19, lampH * 0.85, 0.06, 0.025), lx - dx, lampY, zN + 0.022);
      }
    }
    add(rbox(0.07, 0.05, 0.05, 0.015), m.amberMat, sd * (noseW - 0.06), bumpY + (low ? 0.02 : 0), zN + 0.11);
    const ty = Math.min((s.box ? 1.05 : sh.top(zT)) - 0.15, bumpY + 0.32);
    const tx = tailW - 0.17;
    if (s.tail === 'tall') add(rbox(0.13, 0.3, 0.05, 0.02), rig.taillightMat, sd * (tailW - 0.12), ty + (s.tall ? 0.1 : -0.02), zT - 0.02);
    else if (s.tail === 'round') {
      for (const dx of [0, 0.19]) {
        const d = new THREE.CylinderGeometry(0.075, 0.075, 0.05, 18);
        d.rotateX(Math.PI / 2);
        add(d, rig.taillightMat, sd * (tx - dx), ty, zT - 0.02);
      }
    } else add(rbox(tailW * 0.62, s.tail === 'grid' ? 0.16 : 0.11, 0.05, 0.02), rig.taillightMat, sd * tailW * 0.6, ty, zT - 0.02);
    add(rbox(0.09, 0.05, 0.05, 0.015), m.reverseLightMat, sd * tailW * 0.34, bumpY + 0.13, zT - 0.015);
    const glow = add(new THREE.PlaneGeometry(0.55, 0.32), rig.taillightGlowMat, sd * tx, ty, zT - 0.07);
    glow.rotation.y = Math.PI;
    glow.castShadow = false;
  });
  const plate = track(new THREE.MeshStandardMaterial({ map: tex.plate, roughness: 0.5 }));
  box(0.47, 0.155, 0.012, shine, 0, bumpY, zN + 0.121);
  box(0.47, 0.155, 0.012, shine, 0, bumpY, zT - 0.121);
  add(new THREE.PlaneGeometry(0.43, 0.125), plate, 0, bumpY, zN + 0.129);
  add(new THREE.PlaneGeometry(0.43, 0.125), plate, 0, bumpY, zT - 0.129).rotation.y = Math.PI;
  both((sd) => {
    const pipe = new THREE.CylinderGeometry(0.04, 0.04, 0.24, 12);
    pipe.rotateX(Math.PI / 2);
    add(pipe, m.chromeMat, sd * tailW * 0.55, sh.sill - 0.02, zT - 0.04);
    add(new THREE.CircleGeometry(0.028, 10), m.wheelWellMat, sd * tailW * 0.55, sh.sill - 0.02, zT - 0.162).rotation.y = Math.PI;
  });

  // Glass house
  let seatZ = s.seatZ ?? -0.2;
  if (s.cab) {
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
    const arc = (a0, a1, v0, v1, off, n = 48) => {
      const rows = [];
      for (let j = 0; j <= 6; j++) {
        const row = [];
        for (let i = 0; i <= n; i++) row.push(point(a0 + ((a1 - a0) * i) / n, v0 + ((v1 - v0) * j) / 6, off));
        rows.push(row);
      }
      return gridGeometry(rows, false);
    };
    // Dark cabin floor so the paint never shows through the windows
    add(rbox(hw * 1.86, 0.05, b1 - b0 - 0.1, 0.02), m.wheelWellMat, 0, cy + 0.03, (b0 + b1) / 2);
    if (s.open) {
      const g = add(arc(Math.PI * 0.2, Math.PI * 0.8, 0, 0.92, 0, 20), m.glassMat);
      g.castShadow = false;
      add(arc(Math.PI * 0.19, Math.PI * 0.81, 0.9, 0.98, 0.012, 20), shine);
      both((sd) => add(arc(sd > 0 ? Math.PI * 0.17 : Math.PI * 0.8, sd > 0 ? Math.PI * 0.2 : Math.PI * 0.83, 0, 0.98, 0.014, 3), shine));
      if (s.cage) {
        const bar = (pts) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.1), 24, 0.035, 8), m.chromeMat);
        bar([[-0.66, 0.8, -0.72], [-0.62, 1.5, -0.62], [0.62, 1.5, -0.62], [0.66, 0.8, -0.72]]);
        both((sd) => { bar([[sd * 0.6, 1.5, -0.62], [sd * 0.58, 1.48, 0.1], [sd * 0.66, 0.84, 0.66]]); bar([[sd * 0.6, 1.48, -0.62], [sd * 0.55, 0.85, -1.4]]); });
      }
    } else {
      const g = add(arc(0, Math.PI * 2, 0, 0.93, 0, 72), m.glassMat);
      g.castShadow = false;
      // Roof skin with a soft crown
      const rows = [];
      for (const [v, k, lift] of [[0.86, 1, 0], [0.95, 1, 0], [1, 0.97, 0], [1, 0.9, 0.025], [1, 0.6, 0.045], [1, 0.02, 0.052]]) {
        const row = [];
        const c = at(v).c;
        for (let i = 0; i <= 72; i++) {
          const p = point((i / 72) * Math.PI * 2, v, 0.014);
          row.push([p[0] * k, p[1] + lift, c + (p[2] - c) * k]);
        }
        rows.push(row);
      }
      add(gridGeometry(rows, false), s.two ? second : m.paintMat);
      // Pillars are strips of the same surface, so they always follow the glass
      const zAngle = (f) => { const t = Math.sign(f) * Math.abs(f) ** (pow / 2); return Math.asin(THREE.MathUtils.clamp(t, -1, 1)); };
      const pillars = s.boxy ? [[0.93, 0.965], [-0.98, -0.95]] : [[0.925, 0.96], [-0.955, -0.84]];
      const doors = s.doors || 2;
      if (doors === 4) pillars.push([-0.06, 0.02]);
      if (doors === 6) pillars.push([0.36, 0.42], [-0.1, -0.05], [-0.55, -0.49]);
      if (doors === 2 && b1 - b0 > 2) pillars.push([-0.34, -0.26]);
      for (const [f0, f1] of pillars) {
        const a0 = zAngle(f0);
        const a1 = zAngle(f1);
        add(arc(a0, a1, 0, 0.9, 0.012, 6), m.paintMat);
        add(flipFaces(arc(Math.PI - a0, Math.PI - a1, 0, 0.9, 0.012, 6)), m.paintMat);
      }
      add(arc(0, Math.PI * 2, 0, 0.045, 0.016, 72), shine);
    }
    const sy = s.seat || 0;
    rig._registerLightMeshes = () => {}; // the caller registers once, when every part is on
    rig._addSeatedCarInteriorAndDriver({ ...m, seatY: 0.72 + sy, seatZ, dashY: Math.max(cy + 0.02, 0.92 + sy * 0.8), dashZ: Math.min(b1 - 0.42, seatZ + 0.72), driverYOffset: sy, rvY: roofY - 0.12, rvZ: r1 + 0.02, kx: Math.min(1, s.w / 0.92) });
    delete rig._registerLightMeshes;
  }

  // Shut lines, handles, mirrors, sill trim
  const seam = track(new THREE.MeshStandardMaterial({ color: '#0c0c12', roughness: 0.9 }));
  const seamsAt = s.cab && !s.open && !s.engine
    ? { 2: [s.cab[1] - 0.12, Math.max(s.cab[0] + 0.7, aR + sh.arch + 0.1)], 4: [s.cab[1] - 0.12, (s.cab[0] + s.cab[1]) / 2 - 0.03, Math.max(s.cab[0] + 0.35, aR + sh.arch + 0.06)], 6: [s.cab[1] - 0.12, 1.1, -0.2, -1.4] }[s.doors || 2]
    : s.tall ? [s.side[0][1] - 0.02, s.side[0][0] - 0.06] : [];
  both((sd) => {
    seamsAt.forEach((z, i) => {
      if (Math.abs(z - aF) < sh.arch) z = aF - sh.arch - 0.05;
      const y1 = s.tall ? sh.top(z) - 0.3 : sh.top(z) - 0.09;
      add(sidePanel(sh, sd, z - 0.007, z + 0.007, sh.sill + 0.07, y1, 0.004), seam);
      if (i > 0) add(rbox(0.035, 0.035, 0.17, 0.012), shine, sd * (sh.sideX(z, 0.8) + 0.02), s.tall ? 1.12 : sh.top(z) - 0.2, z + 0.16);
    });
    const z0 = Math.max(aR + sh.arch + 0.04, sh.zR + 0.1);
    const z1 = aF - sh.arch - 0.04;
    if (!s.noArch) {
      add(sidePanel(sh, sd, z0, z1, sh.sill + 0.005, sh.sill + 0.07, 0.012), m.darkTrimMat);
      if (s.chrome || s.trim) add(sidePanel(sh, sd, z0, z1, sh.sill + 0.27, sh.sill + 0.3, 0.01), m.chromeMat);
    }
    if (s.two && !s.tall) add(sidePanel(sh, sd, sh.zR + 0.08, aF - 0.2, 0.74, 0.86, 0.006), second);
    if (s.wood) add(sidePanel(sh, sd, z0, z1, sh.sill + 0.1, 0.78, 0.006), flat('#8a5a33', { roughness: 0.7 }));
    if (s.vents) for (let i = 0; i < 4; i++) add(sidePanel(sh, sd, aR + sh.arch + 0.05, aR + sh.arch + 0.42, 0.5 + i * 0.065, 0.525 + i * 0.065, 0.008), m.wheelWellMat);
    if (s.band) add(sidePanel(sh, sd, sh.zR + 0.03, sh.zF - 0.2, 1.08, s.tall && s.winY ? 1.36 : 1.2, 0.006), flat(s.band));
    if (s.checker) {
      if (!mats.has('checker')) mats.set('checker', track(new THREE.MeshStandardMaterial({ map: tex.checker, roughness: 0.5 })));
      const ck = mats.get('checker');
      add(sidePanel(sh, sd, z0, z1, 0.45, 0.83, 0.008), ck);
    }
    if (s.police) {
      add(sidePanel(sh, sd, z0, z1, sh.sill + 0.08, 0.84, 0.006), flat('#14284f'));
      add(sidePanel(sh, sd, z0, z1, 0.62, 0.65, 0.011), flat('#f5b83d'));
    }
    if (!s.cage && !s.engine) {
      const mz = s.tall ? s.side[0][1] + 0.08 : s.cab[1] - 0.32;
      const my = s.tall ? 1.55 : sh.top(mz) + 0.1;
      const mx = sh.sideX(mz, my) + (s.tall ? 0.16 : 0.08);
      add(rbox(s.tall ? 0.12 : 0.19, s.tall ? 0.34 : 0.12, 0.09, 0.03), s.tall ? m.darkTrimMat : m.paintMat, sd * mx, my, mz);
      add(new THREE.PlaneGeometry(s.tall ? 0.09 : 0.15, s.tall ? 0.28 : 0.09), m.mirrorGlassMat, sd * mx, my, mz - 0.048).rotation.y = Math.PI;
      add(rbox(0.16, 0.03, 0.04, 0.01), m.darkTrimMat, sd * (mx - 0.1), my - 0.05, mz);
    }
  });

  if (s.tall) {
    const glass = (g) => add(g, wind);
    add(topPanel(sh, s.wind[0] - 0.05, s.wind[1] + 0.04, -1, 1, 0.007), m.darkTrimMat);
    glass(topPanel(sh, s.wind[0], s.wind[1], -0.97, 0.97, 0.012));
    const [w0, w1] = s.winY || [1.28, 1.86];
    both((sd) => {
      const doors = sd > 0 ? s.doorsAt || [] : [];
      s.side.forEach(([z0, z1], i) => {
        if (doors.includes(i)) {
          const mid = (z0 + z1) / 2;
          add(sidePanel(sh, sd, z0 - 0.05, z1 + 0.05, sh.sill + 0.06, w1 + 0.05, 0.008), m.darkTrimMat);
          glass(sidePanel(sh, sd, z0, mid - 0.025, 0.74, w1, 0.015));
          glass(sidePanel(sh, sd, mid + 0.025, z1, 0.74, w1, 0.015));
          return;
        }
        add(sidePanel(sh, sd, z0 - 0.03, z1 + 0.03, w0 - 0.03, w1 + 0.03, 0.006), m.darkTrimMat);
        glass(sidePanel(sh, sd, z0, z1, w0, w1, 0.012));
      });
      add(sidePanel(sh, sd, sh.zR + 0.1, s.wind[0] - 0.7, sh.top(0) - 0.165, sh.top(0) - 0.14, 0.01), m.darkTrimMat);
      box(0.3, 0.3, 0.025, m.darkTrimMat, sd * (trackX - 0.02), sh.sill - 0.01, s.axles[1] - s.wheel - 0.11);
      const wiper = add(new THREE.BoxGeometry(0.02, 0.02, 0.5), seam, sd * 0.4, sh.top(s.wind[1]) + 0.05, s.wind[1] - 0.1);
      wiper.rotation.y = sd * 1.1;
      if (s.two) add(sidePanel(sh, sd, sh.zR + 0.03, sh.zF - 0.32, 1.02, 1.1, 0.008), m.chromeMat);
    });
    if (s.two) both((sd) => add(sidePanel(sh, sd, sh.zR + 0.05, 1.0, w1 + 0.04, sh.top(0) - 0.13, 0.007), second));
    if (!s.box) {
      add(new THREE.PlaneGeometry(tailW * 1.5 + 0.09, 0.64), m.darkTrimMat, 0, (w0 + w1) / 2, zT - 0.016).rotation.y = Math.PI;
      for (const sd of [-1, 1]) box(0.14, 0.035, 0.03, shine, sd * 0.13, 1.05, zT - 0.02);
      const back = new THREE.PlaneGeometry(tailW * 1.5, 0.55);
      add(back, wind, 0, (w0 + w1) / 2, zT - 0.02).rotation.y = Math.PI;
      add(new THREE.BoxGeometry(0.02, sh.top(zT) - sh.sill - 0.4, 0.02), seam, 0, (sh.top(zT) + sh.sill) / 2, zT - 0.012);
    }
    rig.seatedDriver = new THREE.Group();
    rig.seatedDriver.visible = false;
    body.add(rig.seatedDriver);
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
    both((sd) => {
      if (s.painted) {
        for (let i = 0; i < 4; i++) {
          const z = z0 + 0.8 + i * 1.3;
          add(rbox(0.03, 0.95, 1.12, 0.012), m.alloyMat, sd * (w + 0.005), 1.73, z);
          for (let k = 0; k < 5; k++) box(0.008, 0.012, 1.02, m.darkTrimMat, sd * (w + 0.022), 1.5 + k * 0.15, z);
          box(0.03, 0.04, 0.24, m.chromeMat, sd * (w + 0.028), 1.34, z);
        }
        box(0.02, 0.1, z1 - z0 - 0.1, flat(s.band), sd * (w + 0.008), 1.18, (z0 + z1) / 2);
      } else {
        const sign = add(new THREE.PlaneGeometry(3.4, 0.85), track(new THREE.MeshStandardMaterial({ map: textTexture('MULE & SONS', '#ff5f8d', '#eef1f4'), roughness: 0.5 })), sd * (w + 0.012), 2.05, (z0 + z1) / 2);
        sign.rotation.y = (sd * Math.PI) / 2;
      }
      const front = aR + sh.arch + 0.08;
      add(rbox(0.06, 0.16, z1 - front - 0.1, 0.02), m.darkTrimMat, sd * (w - 0.04), 0.62, (front + z1 - 0.1) / 2);
    });
    box(w * 1.8, h - 1.0, 0.02, m.alloyMat, 0, (h + 0.8) / 2, z0 - 0.012);
    box(0.02, h - 1.0, 0.012, m.darkTrimMat, 0, (h + 0.8) / 2, z0 - 0.026);
    for (const x of [-0.14, 0.14]) box(0.035, 0.5, 0.03, m.chromeMat, x, 1.35, z0 - 0.034);
  }
  if (s.ladder) {
    const parts = [];
    for (const sx of [-0.35, 0.35]) parts.push(new THREE.BoxGeometry(0.07, 0.12, 6.2).translate(sx, 0, 0));
    for (let i = 0; i < 14; i++) parts.push(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6).rotateZ(Math.PI / 2).translate(0, 0, -2.9 + i * 0.45));
    const l = add(mergeGeometries(parts), m.alloyMat, 0, 2.72, -0.6);
    l.rotation.x = -0.035;
    add(new THREE.CylinderGeometry(0.5, 0.6, 0.3, 18), m.darkTrimMat, 0, 2.48, -2.9);
  }
  if (s.bed) {
    const [z0, z1] = s.bed;
    add(new THREE.BoxGeometry(s.w * 1.66, 0.02, z1 - z0), m.wheelWellMat, 0, sh.top(-1.5) + 0.035, (z0 + z1) / 2);
    both((sd) => add(rbox(0.09, 0.09, z1 - z0 + 0.1, 0.03), m.paintMat, sd * s.w * 0.86, sh.top(-1.5) + 0.06, (z0 + z1) / 2));
    add(rbox(s.w * 1.75, 0.09, 0.09, 0.03), m.paintMat, 0, sh.top(-1.5) + 0.06, z0);
    add(rbox(0.8, 0.34, 0.6, 0.04), flat('#9a6b3f', { roughness: 0.85 }), 0.25, sh.top(-1.5) + 0.2, -1.9);
  }
  if (s.stripe) both((sd) => {
    const mat = flat(s.stripe, { roughness: 0.3 });
    add(topPanel(sh, s.cab[1] + 0.05, sh.zF - 0.04, sd * 0.1, sd * 0.38, 0.006), mat).material.side = THREE.DoubleSide;
  });
  if (s.scoop) add(rbox(0.5, 0.12, 0.62, 0.05), m.paintMat, 0, sh.top(1.1) + 0.05, 1.1);
  if (s.wing) {
    add(rbox(s.w * 1.9, 0.04, 0.34, 0.018), m.paintMat, 0, s.wing, sh.zR + 0.2);
    both((sd) => add(rbox(0.04, s.wing - 0.86, 0.2, 0.015), m.darkTrimMat, sd * 0.62, (s.wing + 0.86) / 2, sh.zR + 0.22));
  }
  if (s.duck) add(rbox(s.w * 1.6, 0.06, 0.3, 0.025), m.paintMat, 0, sh.top(sh.zR + 0.25) + 0.05, sh.zR + 0.2).rotation.x = 0.22;
  if (s.fins) both((sd) => {
    const f = new THREE.Shape();
    f.moveTo(0, 0); f.quadraticCurveTo(0.9, 0.02, 1.55, 0.26); f.lineTo(1.5, -0.12); f.lineTo(0, -0.12);
    const g = new THREE.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    g.rotateY(Math.PI / 2);
    add(g, m.paintMat, sd * (s.w - 0.13) - 0.025, sh.top(-2) - 0.02, -1.05);
  });
  if (s.rack) {
    const ry = s.cab[4] + 0.13;
    const rz = (s.cab[2] + s.cab[3]) / 2;
    const rl = (s.cab[3] - s.cab[2]) * 0.8;
    both((sd) => add(rbox(0.04, 0.04, rl, 0.015), m.chromeMat, sd * s.w * 0.58, ry, rz));
    for (let i = 0; i < 4; i++) add(rbox(s.w * 1.2, 0.025, 0.04, 0.01), m.chromeMat, 0, ry, rz - rl / 2 + (rl * i) / 3);
  }
  if (s.bull) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.6, 0.6, 2.36], [-0.5, 1.06, 2.36], [0.5, 1.06, 2.36], [0.6, 0.6, 2.36]].map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), 24, 0.035, 8), m.chromeMat);
  if (s.engine) {
    add(rbox(0.5, 0.26, 0.6, 0.05), m.alloyMat, 0, 1.12, 1.05);
    both((sd) => {
      for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.035, 0.045, 0.2, 10), m.chromeMat, sd * 0.14, 1.32, 0.85 + i * 0.13);
      const p = add(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 12), m.chromeMat, sd * 0.76, 0.62, 0.15);
      p.rotation.x = Math.PI / 2;
      const f = new THREE.TorusGeometry(s.wheel + 0.06, 0.09, 8, 18, Math.PI * 0.8);
      f.rotateY(Math.PI / 2);
      f.scale(1.6, 1, 1);
      add(f, m.paintMat, sd * trackX, s.wheel, aR);
    });
  }
  if (s.sign && !s.tall) {
    const signMat = track(new THREE.MeshStandardMaterial({ map: textTexture(s.sign, '#1b1b1b', '#ffe27a'), emissive: '#ffd84d', emissiveIntensity: 0.35 }));
    add(rbox(0.62, 0.17, 0.2, 0.04), signMat, 0, s.cab[4] + 0.16, -0.3);
  } else if (s.sign) {
    add(new THREE.PlaneGeometry(1.7, 0.3), track(new THREE.MeshStandardMaterial({ map: textTexture(s.sign, '#ffb020', '#101014'), emissive: '#ffffff', emissiveMap: textTexture(s.sign, '#ffb020', '#101014'), emissiveIntensity: 0.8 })), 0, 2.68, zN - 0.27).rotation.x = -0.1;
  }
  if (s.police || s.bar) {
    const y = s.cab ? s.cab[4] + 0.14 : sh.top(s.wind[0] - 0.4) + 0.12;
    const z = s.cab ? -0.3 : s.wind[0] - 0.35;
    add(rbox(1.15, 0.05, 0.24, 0.02), m.darkTrimMat, 0, y - 0.06, z);
    const beacon = (c) => track(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, roughness: 0.25 }));
    rig.policeBeaconLMat = beacon('#ef4444');
    rig.policeBeaconRMat = beacon(s.police ? '#3b82f6' : s.bar);
    add(rbox(0.5, 0.12, 0.2, 0.04), rig.policeBeaconLMat, -0.3, y, z);
    add(rbox(0.5, 0.12, 0.2, 0.04), rig.policeBeaconRMat, 0.3, y, z);
  }
  if (s.letters) {
    const [text, color, z0, z1, y0, y1] = s.letters;
    // Both sides in one mesh, and transparent so that FarCars leaves it out instead of painting it black
    add(mergeGeometries([-1, 1].map((sd) => sidePanel(sh, sd, z0, z1, y0, y1, 0.016))), lettering(text, color)).castShadow = false;
  }
  if (s.cross) both((sd) => {
    for (const [a, b] of [[0.62, 0.2], [0.2, 0.62]]) add(sidePanel(sh, sd, -1.1 - a / 2, -1.1 + a / 2, 1.72 - b / 2, 1.72 + b / 2, 0.01), flat('#16a3a3'));
  });
  if (s.roofPod) for (const z of [-2.6, 1.6]) add(rbox(1.5, 0.26, 1.5, 0.08), m.alloyMat, 0, 3.02, z);
  if (s.pop) add(rbox(1.5, 0.26, 2.1, 0.1), second, 0, 2.26, -0.8);
  if (s.surf) {
    const b = new THREE.SphereGeometry(1, 20, 10);
    b.scale(0.27, 0.05, 1.15);
    add(b, flat('#ff5f8d'), 0.35, 2.47, -0.75);
  }
  if (s.hatch) {
    add(sidePanel(sh, 1, s.hatch[0], s.hatch[1], 1.25, 1.85, 0.012), flat('#3a2230'));
    const aw = add(rbox(0.62, 0.05, 1.75, 0.02), flat('#ff7fb0'), s.w + 0.26, 1.9, (s.hatch[0] + s.hatch[1]) / 2);
    aw.rotation.z = -0.28;
    add(rbox(0.22, 0.05, 1.7, 0.02), m.alloyMat, s.w + 0.08, 1.2, (s.hatch[0] + s.hatch[1]) / 2);
  }
  if (s.cone) {
    const c = new THREE.ConeGeometry(0.26, 0.75, 16);
    c.rotateX(Math.PI);
    add(c, flat('#d99a4e', { roughness: 0.8 }), 0, 2.62, 0.2);
    [[second, 0.3, 3.05], [flat('#fff6e0'), 0.24, 3.3], [flat('#a7f3d0'), 0.17, 3.52]].forEach(([mat, r, y]) => add(new THREE.SphereGeometry(r, 16, 12), mat, 0, y, 0.2));
  }

  // Wheels
  const wg = wheelGeometries(s.wheel, tireW, s.rim);
  const tireMat = track(new THREE.MeshStandardMaterial({ color: '#1b1b20', roughness: 0.88, metalness: 0.02 }));
  const rimMat = s.rim === 'steel' ? flat('#b9bec6', { metalness: 0.55, roughness: 0.38 }) : m.alloyMat;
  const wheelAt = (sd, z, front) => {
    const pivot = new THREE.Group();
    pivot.position.set(sd * trackX, s.wheel, z);
    const w = new THREE.Group();
    const inner = new THREE.Group();
    inner.scale.x = sd;
    const put = (g, mat) => { const me = new THREE.Mesh(g, mat); me.castShadow = true; inner.add(me); };
    put(wg.tire, tireMat);
    put(wg.metal, rimMat);
    put(wg.dark, m.wheelWellMat);
    if (wg.white) put(wg.white, flat('#f4f1ea', { roughness: 0.8, side: THREE.DoubleSide }));
    w.add(inner);
    pivot.add(w);
    rig.group.add(pivot);
    rig.wheelMeshes.push(w);
    if (front) rig.frontWheelPivots.push(pivot);
  };
  both((sd) => { wheelAt(sd, aF, true); wheelAt(sd, aR, false); });
  if (s.noArch) for (const az of s.axles) add(new THREE.CylinderGeometry(0.045, 0.045, trackX * 2, 8).rotateZ(Math.PI / 2), shine, 0, s.wheel, az);
  if (s.cage) both((sd) => {
    for (const az of s.axles) {
      const g = new THREE.TorusGeometry(s.wheel + 0.06, 0.07, 5, 16, Math.PI * 0.6).rotateZ(Math.PI * 0.2).rotateY(Math.PI / 2).scale(2, 1, 1);
      add(g, m.paintMat, sd * trackX, s.wheel, az);
      box(trackX - s.w * 0.7, 0.04, 0.05, shine, sd * (trackX + s.w * 0.7) / 2, s.wheel + 0.22, az);
    }
  });
  if (s.spare) {
    const g = add(wg.tire.clone(), tireMat, 0, 1.1, sh.zR - 0.16);
    g.rotation.y = Math.PI / 2;
    g.scale.set(0.8, 0.8, 0.8);
    const hubcap = add(wg.metal.clone(), m.chromeMat, 0, 1.1, sh.zR - 0.16);
    hubcap.rotation.y = Math.PI / 2;
    hubcap.scale.set(0.8, 0.8, 0.8);
  }

  addGroundEffects(rig, m, tex, { width: s.w * 2 + 0.5, front: zN, rear: zT, lampX: noseW - 0.2, lampY });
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
  const beam = track(new THREE.MeshBasicMaterial({ ...additive, color: '#fff9db', map: tex.beam, opacity: 0.22, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  const flare = track(new THREE.MeshBasicMaterial({ ...additive, color: '#fff9d6', map: tex.glow, opacity: 0.52 }));
  const beamGeo = track(new THREE.PlaneGeometry(2.35, 7.6));
  const flareGeo = track(new THREE.PlaneGeometry(0.46, 0.34));
  rig.headlightBeams = new THREE.Group();
  for (const sd of lampX ? [-1, 1] : [0]) {
    const b = new THREE.Mesh(beamGeo, beam);
    b.rotation.x = -Math.PI / 2;
    b.position.set(sd * lampX, 0.068, front + 3.6);
    const f = new THREE.Mesh(flareGeo, flare);
    f.position.set(sd * lampX, lampY, front + 0.12);
    rig.headlightBeams.add(b, f);
  }
  rig.headlightBeams.visible = false;
  rig.group.add(rig.headlightBeams);

  rig.nitroFlames = new THREE.Group();
  const cone = track(new THREE.ConeGeometry(0.1, 0.95, 10).rotateX(-Math.PI / 2));
  const hot = track(new THREE.MeshBasicMaterial({ ...additive, color: '#35d6ff', opacity: 0.88 }));
  for (const sd of [-1, 1]) {
    const f = new THREE.Mesh(cone, hot);
    f.position.set(sd * (width / 2 - 0.25) * 0.55, 0.34, rear - 0.55);
    rig.nitroFlames.add(f);
  }
  rig.nitroFlames.visible = false;
  rig.chassisGroup.add(rig.nitroFlames);
}

// Scooter, long cruiser, water scooter and fishing boat: small open craft with a visible rider.
export const SMALL_CRAFT = ['pcj600', 'scooter', 'chopper', 'jetski', 'trawler'];

export function buildSmallCraft(rig, m, tex) {
  const { track } = m;
  const body = rig.chassisGroup;
  const mesh = (geo, mat, x, y, z, parent = body) => {
    const o = new THREE.Mesh(track(geo), mat);
    o.position.set(x, y, z);
    o.castShadow = true;
    parent.add(o);
    return o;
  };
  const rbox = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
  const tube = (pts, r, mat, parent = body) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 20, r, 8), mat, 0, 0, 0, parent);
  const flat = (color, extra) => track(new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra }));
  const seatMat = flat('#2a1d1a', { roughness: 0.7 });
  // Hull: a boat shell with a pointed bow, `dead` is how deep the V is
  const hull = (len, w, y0, y1, dead) => {
    const rows = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const z = -len / 2 + len * t;
      const k = t < 0.45 ? 1 : Math.max(0.02, Math.sqrt(1 - ((t - 0.45) / 0.55) ** 2.3));
      const up = Math.max(0, t - 0.5) ** 2 * 1.3 * (y1 - y0);
      const row = [];
      for (const [f, h] of [[1, 1], [1.02, 0.8], [0.9, 0.42], [0.45, 0.15], [0, 0], [-0.45, 0.15], [-0.9, 0.42], [-1.02, 0.8], [-1, 1]]) {
        const y = f === 0 || Math.abs(f) < 0.5 ? y0 - dead * (1 - Math.abs(f)) * k + up : y0;
        row.push([f * w * k, y + (y1 - y0) * h + up * h * 0.7, z]);
      }
      rows.push(row);
    }
    const deck = rows.map((r) => [r[8], [0, r[0][1] + 0.03, r[0][2]], r[0]]);
    const stern = [...rows[0], rows[0][0]]; // closed, or the transom is open under the deck
    return { shell: mergeGeometries([gridGeometry(rows, true), gridGeometry([stern, stern.map((p) => [0, (y0 + y1) / 2, p[2]])], true)]), deck: gridGeometry(deck, true) };
  };

  // Rider
  const rider = (y, z, lean, reachY, reachZ) => {
    const g = (rig.seatedDriver = new THREE.Group());
    const shirt = flat('#26384a');
    const skin = flat('#d8a079');
    const jeans = flat('#3b4c6b');
    const torso = mesh(new THREE.CapsuleGeometry(0.17, 0.34, 6, 12), shirt, 0, y + 0.34, z + lean * 0.2, g);
    torso.scale.z = 0.72;
    torso.rotation.x = lean;
    rig.driverHeadGroup = new THREE.Group();
    rig.driverHeadGroup.position.set(0, y + 0.8, z + lean * 0.5);
    mesh(new THREE.SphereGeometry(0.125, 14, 12), skin, 0, 0, 0, rig.driverHeadGroup);
    mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), m.paintMat, 0, 0.025, -0.01, rig.driverHeadGroup);
    rig.driverArmsGroup = new THREE.Group();
    for (const sd of [-1, 1]) {
      tube([[sd * 0.19, y + 0.5, z + lean * 0.35], [sd * 0.3, (y + 0.5 + reachY) / 2 - 0.05, (z + reachZ) / 2], [sd * 0.31, reachY, reachZ]], 0.045, skin, rig.driverArmsGroup);
      tube([[sd * 0.1, y + 0.06, z], [sd * 0.2, y + 0.02, z + 0.42], [sd * 0.2, y - 0.38, z + 0.34]], 0.07, jeans, g);
      mesh(new THREE.SphereGeometry(0.075, 6, 4).scale(1, 0.75, 1.7), jeans, sd * 0.2, y - 0.4, z + 0.38, g);
      mesh(new THREE.SphereGeometry(0.052, 6, 5), skin, sd * 0.31, reachY, reachZ, rig.driverArmsGroup);
    }
    g.add(rig.driverHeadGroup, rig.driverArmsGroup);
    g.visible = false;
    body.add(g);
  };
  const lamp = (y, z, r = 0.09, parent = body) => {
    const l = new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    l.scale(1, 0.6, 1);
    l.rotateX(Math.PI / 2);
    mesh(l, rig.headlightMat, 0, y, z, parent);
  };

  if (rig.model === 'scooter' || rig.model === 'chopper' || rig.model === 'pcj600') {
    const big = rig.model === 'chopper';
    const sport = rig.model === 'pcj600';
    const r = big ? 0.35 : sport ? 0.34 : 0.24;
    const zf = big ? 1.12 : sport ? 0.74 : 0.68;
    const zb = big ? -0.72 : sport ? -0.72 : -0.6;
    const wheels = wheelGeometries(r, big ? 0.15 : sport ? 0.17 : 0.11, big ? 'wire' : sport ? 'five' : 'steel');
    const tireMat = flat('#1b1b20', { roughness: 0.9 });
    const wheel = (parent) => {
      const w = new THREE.Group();
      for (const sx of [1, -1]) {
        const half = new THREE.Group();
        half.scale.x = sx;
        half.add(new THREE.Mesh(wheels.metal, m.alloyMat), new THREE.Mesh(wheels.dark, m.darkTrimMat));
        w.add(half);
      }
      w.add(new THREE.Mesh(wheels.tire, tireMat));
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
    for (const sd of [-1, 1]) {
      tube([[sd * 0.09, 0, 0], [sd * 0.08, by * 0.6, bz * 0.55], [sd * 0.07, by, bz * 0.9]], 0.022, m.chromeMat, steer);
      tube([[0, by, bz * 0.92], [sd * 0.2, by + (sport ? 0.02 : 0.12), bz - 0.05], [sd * 0.34, by + (sport ? 0 : 0.06), bz - 0.2]], 0.017, m.chromeMat, steer);
      mesh(new THREE.CapsuleGeometry(0.024, 0.1, 4, 8).rotateZ(Math.PI / 2), m.darkTrimMat, sd * 0.36, by + (sport ? 0 : 0.055), bz - 0.21, steer);
      mesh(new THREE.BoxGeometry(0.014, 0.21, 0.014), m.chromeMat, sd * 0.28, by + 0.11, bz - 0.09, steer).rotation.z = -sd * 0.39;
      mesh(new THREE.SphereGeometry(0.045, 10, 6).scale(1.3, 0.8, 0.5), m.chromeMat, sd * 0.33, by + 0.22, bz - 0.08, steer);
    }
    if (!sport) lamp(by - 0.02, bz + 0.12, big ? 0.1 : 0.075, steer);
    const guard = new THREE.TorusGeometry(r + 0.05, 0.05, 8, 20, Math.PI * 0.75);
    guard.rotateY(Math.PI / 2);
    guard.scale(1.6, 1, 1);
    mesh(guard, m.paintMat, 0, r, zb);
    const guardF = mesh(guard.clone(), m.paintMat, 0, 0, 0, steer);
    guardF.scale.setScalar(0.97);
    if (big) {
      tube([[0, 0.95, 0.66], [0, 0.5, 0.42], [0, 0.32, -0.1], [0, 0.4, -0.55]], 0.035, m.darkTrimMat);
      tube([[0, 0.95, 0.66], [0, 0.82, 0.05], [0, 0.55, -0.6]], 0.035, m.darkTrimMat);
      const tank = new THREE.SphereGeometry(0.2, 20, 14);
      tank.scale(0.85, 0.75, 1.5);
      mesh(tank, m.paintMat, 0, 0.88, 0.14);
      mesh(rbox(0.34, 0.12, 0.5, 0.06), seatMat, 0, 0.72, -0.38);
      mesh(rbox(0.22, 0.3, 0.06, 0.03), seatMat, 0, 0.92, -0.72);
      mesh(rbox(0.3, 0.26, 0.4, 0.05), m.alloyMat, 0, 0.42, 0.08);
      for (const a of [-0.4, 0.4]) {
        const cyl = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.28, 14), m.chromeMat, 0, 0.62, 0.08 + a * 0.3);
        cyl.rotation.x = a;
      }
      for (const y of [0.3, 0.4]) tube([[0.16, 0.5, 0.12], [0.2, y, 0], [0.2, y, -1.0]], 0.035, m.chromeMat);
      for (const sd of [-1, 1]) mesh(rbox(0.16, 0.28, 0.44, 0.06), seatMat, sd * 0.24, 0.52, -0.72);
      mesh(rbox(0.12, 0.08, 0.05), rig.taillightMat, 0, 0.72, -1.08);
      rider(0.78, -0.35, 0.02, 1.26, 0.19);
    } else if (sport) {
      const blob = (sx, sy, sz, x, y, z, mat, tilt = 0) => { mesh(new THREE.SphereGeometry(1, 24, 16).scale(sx, sy, sz), mat, x, y, z).rotation.x = tilt; };
      const pale = flat('#f4f6f8', { roughness: 0.3 });
      blob(0.21, 0.24, 0.36, 0, 0.86, 0.44, m.paintMat, 0.25);
      blob(0.15, 0.17, 0.2, 0, 1.05, 0.42, m.glassMat, -0.5);
      blob(0.23, 0.32, 0.46, 0, 0.55, 0.14, m.paintMat, 0.3);
      blob(0.235, 0.09, 0.42, 0, 0.6, 0.14, pale, 0.3);
      blob(0.18, 0.17, 0.33, 0, 0.88, 0.02, m.paintMat, 0.12);
      blob(0.14, 0.09, 0.36, 0, 0.87, -0.72, m.paintMat, 0.3);
      mesh(rbox(0.27, 0.09, 0.46, 0.04), seatMat, 0, 0.82, -0.4).rotation.x = 0.08;
      for (const sd of [-1, 1]) {
        mesh(rbox(0.1, 0.055, 0.05, 0.02), rig.headlightMat, sd * 0.08, 0.84, 0.765);
        tube([[sd * 0.1, 0.42, -0.1], [sd * 0.13, 0.36, -0.72]], 0.035, m.alloyMat);
        tube([[sd * 0.14, 0.3, 0.2], [sd * 0.17, 0.27, -0.3], [sd * 0.2, 0.42, -0.72]], 0.035, m.chromeMat);
        const can = mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.42, 16).rotateX(Math.PI / 2), m.chromeMat, sd * 0.21, 0.47, -0.85);
        can.rotation.x = 0.25;
      }
      mesh(rbox(0.24, 0.24, 0.42, 0.05), m.darkTrimMat, 0, 0.42, -0.12);
      mesh(rbox(0.16, 0.05, 0.05, 0.02), rig.taillightMat, 0, 0.92, -1.06);
      rider(0.86, -0.34, 0.5, 0.95, 0.26);
    } else {
      const shield = new THREE.SphereGeometry(0.34, 20, 16, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.22, Math.PI * 0.6);
      shield.scale(0.8, 1.15, 0.45);
      mesh(shield, m.paintMat, 0, 0.62, 0.28);
      mesh(rbox(0.36, 0.07, 0.55, 0.03), m.darkTrimMat, 0, 0.28, 0.14);
      mesh(rbox(0.4, 0.55, 0.05, 0.02), m.paintMat, 0, 0.56, 0.39);
      const tail = new THREE.SphereGeometry(0.3, 20, 16);
      tail.scale(0.7, 0.75, 1.35);
      mesh(tail, m.paintMat, 0, 0.5, -0.42);
      mesh(rbox(0.3, 0.12, 0.62, 0.06), seatMat, 0, 0.74, -0.36);
      mesh(rbox(0.12, 0.07, 0.05), rig.taillightMat, 0, 0.56, -0.82);
      mesh(rbox(0.3, 0.26, 0.26, 0.05), flat('#f6efe0'), 0, 0.86, -0.78);
      rider(0.8, -0.3, 0.05, 1.09, 0.16);
    }
    addGroundEffects(rig, m, tex, { width: 0.5, front: zf + 0.3, rear: zb - 0.35, lampX: 0, lampY: sport ? 0.84 : r + by });
    return;
  }

  if (rig.model === 'jetski') {
    const h = hull(2.9, 0.55, 0.05, 0.5, 0.18);
    mesh(h.shell, m.paintMat, 0, 0, 0).material.side = THREE.DoubleSide;
    mesh(h.deck, flat('#eef2f5', { side: THREE.DoubleSide }), 0, 0, 0);
    const cowl = new THREE.SphereGeometry(0.42, 22, 14);
    cowl.scale(0.8, 0.75, 1.55);
    mesh(cowl, m.paintMat, 0, 0.55, 0.48);
    mesh(rbox(0.38, 0.32, 1.15, 0.1), seatMat, 0, 0.7, -0.5);
    tube([[-0.4, 1.02, 0.1], [0, 0.98, 0.24], [0.4, 1.02, 0.1]], 0.025, m.darkTrimMat);
    tube([[0, 0.75, 0.42], [0, 0.99, 0.24]], 0.05, m.darkTrimMat);
    lamp(0.6, 1.08, 0.08);
    const rail = (pts, r, mat) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 10, r, 4), mat, 0, 0, 0);
    for (const sd of [-1, 1]) rail([[sd * 0.57, 0.43, -1.45], [sd * 0.58, 0.44, -0.2], [sd * 0.45, 0.5, 0.75], [0, 0.66, 1.46]], 0.035, seatMat);
    rider(0.86, -0.42, 0.18, 1.02, 0.1);
  } else {
    const h = hull(9.4, 1.65, 0.0, 1.35, 0.45);
    mesh(h.shell, m.paintMat, 0, 0, 0).material.side = THREE.DoubleSide;
    mesh(h.deck, flat('#b98a5a', { roughness: 0.85, side: THREE.DoubleSide }), 0, -0.1, 0);
    const white = flat('#f7f3ea', { roughness: 0.5 });
    mesh(rbox(1.9, 1.9, 2.3, 0.12), white, 0, 2.2, 0.5);
    mesh(rbox(2.2, 0.14, 2.7, 0.06), flat('#c8503c'), 0, 3.2, 0.5);
    const glass = flat('#16293a', { roughness: 0.08, metalness: 0.7 });
    mesh(rbox(1.6, 0.6, 0.05, 0.02), glass, 0, 2.6, 1.66);
    for (const sd of [-1, 1]) {
      mesh(rbox(0.05, 0.6, 1.5, 0.02), glass, sd * 0.95, 2.6, 0.5);
      tube([[sd * 1.55, 1.9, -4.3], [sd * 1.6, 1.95, 0], [sd * 0.9, 2.35, 3.6], [0, 2.6, 4.5]], 0.03, m.chromeMat);
      for (const z of [-4.2, -2.6, -1, 0.6, 2.2]) mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 6), m.chromeMat, sd * (z > 2 ? 1.3 : 1.56), 1.62, z);
      for (const z of [-3, -1.2]) mesh(new THREE.TorusGeometry(0.26, 0.09, 8, 18).rotateY(Math.PI / 2), flat('#ff7a3d'), sd * 1.72, 1.0, z);
    }
    mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.2, 10), white, 0, 3.8, -1.0);
    const boom = mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 8), white, 0, 3.5, -2.4);
    boom.rotation.x = 1.0;
    mesh(rbox(1.3, 0.5, 0.9, 0.05), flat('#7fb7c4'), 0, 1.6, -2.8);
    for (const sd of [-1, 1]) {
      // Follows the hull's own curve, just outside the planking
      const strake = [0, 0.3, 0.5, 0.65, 0.78, 0.88, 0.95, 1].map((t) => {
        const k = t < 0.45 ? 1 : Math.max(0.02, Math.sqrt(1 - ((t - 0.45) / 0.55) ** 2.3));
        return new THREE.Vector3(sd * (1.02 * 1.65 * k + 0.03), 1.08 + Math.max(0, t - 0.5) ** 2 * 0.983, -4.7 + 9.4 * t);
      });
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strake), 16, 0.05, 4), white, 0, 0, 0);
      mesh(new THREE.TorusGeometry(0.14, 0.028, 5, 12).rotateY(Math.PI / 2), m.chromeMat, sd * 0.985, 1.95, 0.5);
      mesh(new THREE.CircleGeometry(0.13, 12).rotateY((sd * Math.PI) / 2), glass, sd * 0.962, 1.95, 0.5);
    }
    lamp(3.4, 1.86, 0.12);
    rig.seatedDriver = new THREE.Group();
    rig.seatedDriver.visible = false;
    body.add(rig.seatedDriver);
  }
  const water = track(new THREE.MeshBasicMaterial({ color: '#ffffff', map: tex.glow, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  const big = rig.model === 'trawler';
  rig.waterJetFoam = new THREE.Group();
  const foam = new THREE.Mesh(track(new THREE.PlaneGeometry(big ? 3.4 : 1.2, big ? 6 : 4).rotateX(-Math.PI / 2).translate(0, 0.08, big ? -3 : -2)), water);
  rig.waterJetFoam.add(foam);
  rig.waterJetFoam.position.z = big ? -4.6 : -1.4;
  rig.waterJetFoam.visible = false;
  rig.group.add(rig.waterJetFoam);
  addGroundEffects(rig, m, tex, { width: big ? 3.2 : 1.1, front: big ? 4.6 : 1.4, rear: big ? -4.6 : -1.4, lampX: 0, lampY: big ? 3.4 : 0.6 });
}
