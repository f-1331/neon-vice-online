import * as THREE from 'three';
import './NightLight.js';

// One person's body and clothes as a single skinned mesh: every part is a grid of points lofted from
// cross-sections, each vertex naming a colour slot. Shapes are cached per kind of body and clothes;
// colours live in each person's material, so two people never need two shapes for two colours.

export const SLOT = { top: 0, legs: 1, skin: 2, shirt: 3, accent: 4, shoe: 5, sole: 6, leather: 7, metal: 8, dark: 9, light: 10, extra: 11 };
const S = SLOT;
const SLOTS = 12;

export const BONE_NAMES = ['root', 'hips', 'spine', 'chest', 'head',
  'armL', 'foreL', 'palmL', 'curlL', 'tipL', 'thumbL', 'armR', 'foreR', 'palmR', 'curlR', 'tipR', 'thumbR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const B = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));
const SIDES = [['L', -1], ['R', 1]];

// tone is how much the muscles show
const BUILDS = {
  average: { w: 1, d: 1, limb: 1, belly: 0, shoulder: 0.183, tone: 1 },
  slim: { w: 0.81, d: 0.81, limb: 0.78, belly: 0, shoulder: 0.157, waist: 0.93, tone: 0.5 },
  broad: { w: 1.18, d: 1.13, limb: 1.16, belly: 0, shoulder: 0.23, waist: 0.84, tone: 2 },
  heavy: { w: 1.24, d: 1.34, limb: 1.31, belly: 0.074, shoulder: 0.216, waist: 1.27, tone: 0.2 },
  older: { w: 0.96, d: 1.03, limb: 0.87, belly: 0.034, shoulder: 0.17, waist: 1.1, stoop: 0.09, tone: 0.1 },
  teen: { w: 0.81, d: 0.78, limb: 0.75, belly: 0, shoulder: 0.148, waist: 0.96, tone: 0.15 },
};

export function bodyDims(female, build) {
  const b = BUILDS[build] || BUILDS.average;
  return { stoop: 0, waist: 1, ...b, female: !!female, armX: b.shoulder * (female ? 0.88 : 1), hipX: female ? 0.092 : 0.096, limb: b.limb * (female ? 0.87 : 1) };
}

// Where every bone sits while the shape is being made (arms hanging straight)
export function restPose(dims) {
  const p = { root: [0, 0, 0], hips: [0, 0.95, 0], spine: [0, 1.12, 0], chest: [0, 1.28, 0], head: [0, 1.695, 0.008 + dims.stoop * 0.8] };
  for (const [n, s] of SIDES) {
    const x = s * dims.armX;
    p[`arm${n}`] = [x, 1.462, 0];
    p[`fore${n}`] = [x, 1.19, 0];
    p[`palm${n}`] = [x, 0.925, 0];
    p[`curl${n}`] = [x, 0.868, 0];
    p[`tip${n}`] = [x - s * 0.006, 0.836, 0];
    p[`thumb${n}`] = [x - s * 0.006, 0.912, 0.026];
    p[`thigh${n}`] = [s * dims.hipX, 0.925, 0];
    p[`shin${n}`] = [s * dims.hipX, 0.5, 0];
    p[`foot${n}`] = [s * dims.hipX, 0.085, 0];
  }
  return p;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const se = (v, p) => Math.sign(v) * Math.abs(v) ** p;
const bump = (v, at, width) => Math.max(0, 1 - ((v - at) / width) ** 2);

// A table of [y, a, b, ...] rows, highest first, read at any height
function read(table, y) {
  let i = 0;
  while (i < table.length - 2 && table[i + 1][0] > y) i++;
  const hi = table[i];
  const lo = table[i + 1];
  const t = clamp01((hi[0] - y) / (hi[0] - lo[0]));
  return hi.map((v, k) => v + (lo[k] - v) * t);
}

const heights = (table, from, to, extra = []) =>
  [...new Set([...table.map((r) => r[0]), ...extra, from, to].filter((y) => y <= from && y >= to))].sort((a, b) => b - a);

class Shape {
  constructor() {
    this.pos = []; this.nor = []; this.paint = []; this.uv = []; this.si = []; this.sw = []; this.idx = [];
  }

  // point(i, j) places the vertices; slot(i, j) colours the quad below and after it (below 0 leaves a hole)
  grid(rows, cols, point, { slot = 0, shade = 1, skin = B.root, closed = false, uv = null } = {}) {
    const P = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) P.push(point(i, j));
    const N = new Float32Array(P.length * 3);
    const quads = closed ? cols : cols - 1;
    const face = (a, b, c) => {
      const [p, q, r] = [P[a], P[b], P[c]];
      const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
      const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (const k of [a, b, c]) for (let m = 0; m < 3; m++) N[k * 3 + m] += n[m];
    };
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < quads; j++) {
        const a = i * cols + j;
        const b = i * cols + ((j + 1) % cols);
        face(a, b, a + cols);
        face(b, b + cols, a + cols);
      }
    }
    const made = new Map();
    const vert = (i, jj, s) => {
      const key = (i * (cols + 1) + jj) * SLOTS + s;
      let v = made.get(key);
      if (v !== undefined) return v;
      v = this.pos.length / 3;
      made.set(key, v);
      const j = jj % cols;
      const at = i * cols + j;
      const p = P[at];
      const len = Math.hypot(N[at * 3], N[at * 3 + 1], N[at * 3 + 2]) || 1;
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(Math.round((N[at * 3] / len) * 127), Math.round((N[at * 3 + 1] / len) * 127), Math.round((N[at * 3 + 2] / len) * 127));
      this.paint.push(s, Math.round(clamp01(typeof shade === 'function' ? shade(i, j, p) : shade) * 255));
      this.uv.push(...(uv ? uv(i, jj, p) : [0, 0]));
      const w = typeof skin === 'function' ? skin(p[0], p[1], p[2], i, j) : skin;
      const [b0, b1, t] = Array.isArray(w) ? w : [w, 0, 0];
      this.si.push(b0, b1, 0, 0);
      const second = Math.round(clamp01(t) * 255);
      this.sw.push(255 - second, second, 0, 0);
      return v;
    };
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < quads; j++) {
        const s = typeof slot === 'function' ? slot(i, j) : slot;
        if (s < 0) continue;
        const a = vert(i, j, s), b = vert(i, j + 1, s), c = vert(i + 1, j, s), d = vert(i + 1, j + 1, s);
        this.idx.push(a, b, c, b, d, c);
      }
    }
  }

  // A round cord or strap along points
  tube(points, radius, cols, opts) {
    const at = points.map((p) => new THREE.Vector3(...p));
    const frames = at.map((p, i) => {
      const t = at[Math.min(i + 1, at.length - 1)].clone().sub(at[Math.max(i - 1, 0)]).normalize();
      const a = new THREE.Vector3(Math.abs(t.y) > 0.9 ? 1 : 0, Math.abs(t.y) > 0.9 ? 0 : 1, 0).cross(t).normalize();
      return [p, a, t.clone().cross(a)];
    });
    this.grid(points.length, cols, (i, j) => {
      const [p, a, b] = frames[i];
      const q = (j / cols) * Math.PI * 2;
      const r = typeof radius === 'function' ? radius(i) : radius;
      return [p.x + (a.x * Math.cos(q) + b.x * Math.sin(q)) * r, p.y + (a.y * Math.cos(q) + b.y * Math.sin(q)) * r, p.z + (a.z * Math.cos(q) + b.z * Math.sin(q)) * r];
    }, { ...opts, closed: true });
  }

  // A rounded box, for pouches, bags, radios and the like
  block(c, [w, h, d], opts, { rot = null, cols = 12, round = 0.4 } = {}) {
    const rows = [[0.5, 0], [0.5, 0.82], [0.36, 1], [-0.36, 1], [-0.5, 0.82], [-0.5, 0]];
    const q = rot && new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
    const v = new THREE.Vector3();
    this.grid(rows.length, cols, (i, j) => {
      const a = ((j + 0.5) / cols) * Math.PI * 2;
      v.set(se(Math.cos(a), round) * (w / 2) * rows[i][1], rows[i][0] * h, se(Math.sin(a), round) * (d / 2) * rows[i][1]);
      if (q) v.applyQuaternion(q);
      return [c[0] + v.x, c[1] + v.y, c[2] + v.z];
    }, { ...opts, closed: true });
  }

  // The finished piece as typed arrays, ready to be copied into anyone who wears it
  pack() {
    return {
      position: new Float32Array(this.pos),
      normal: new Int8Array(this.nor),
      paint: new Uint8Array(this.paint),
      patUv: new Float32Array(this.uv),
      skinIndex: new Uint8Array(this.si),
      skinWeight: new Uint8Array(this.sw),
      index: this.idx,
    };
  }
}

// name -> [values per vertex, bytes read as 0..1]
const ATTRIBUTES = { position: [3], normal: [3, true], paint: [2], patUv: [2], skinIndex: [4], skinWeight: [4, true] };

function join(near, far) {
  const pieces = [...near, ...far];
  const count = pieces.reduce((n, p) => n + p.position.length / 3, 0);
  const g = new THREE.BufferGeometry();
  for (const [name, [size, normalized]] of Object.entries(ATTRIBUTES)) {
    const array = new pieces[0][name].constructor(count * size);
    let at = 0;
    for (const p of pieces) {
      array.set(p[name], at);
      at += p[name].length;
    }
    g.setAttribute(name, new THREE.BufferAttribute(array, size, normalized));
  }
  const index = new Uint16Array(pieces.reduce((n, p) => n + p.index.length, 0));
  let at = 0;
  let base = 0;
  for (const p of pieces) {
    for (let i = 0; i < p.index.length; i++) index[at + i] = base + p.index[i];
    at += p.index.length;
    base += p.position.length / 3;
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  const nearCount = near.reduce((n, p) => n + p.index.length, 0);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.15);
  g.userData = { nearCount, farCount: at - nearCount };
  g.setDrawRange(0, nearCount);
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// Cross-sections: [height, half width, depth in front, depth behind]
const TORSO_M = [[1.578, 0.05, 0.044, 0.052], [1.556, 0.07, 0.054, 0.066], [1.532, 0.103, 0.064, 0.079], [1.508, 0.138, 0.076, 0.09], [1.482, 0.163, 0.09, 0.099], [1.44, 0.171, 0.105, 0.106], [1.37, 0.168, 0.119, 0.108], [1.29, 0.162, 0.116, 0.1], [1.2, 0.153, 0.105, 0.091], [1.12, 0.15, 0.099, 0.089], [1.045, 0.15, 0.098, 0.093], [1.0, 0.154, 0.098, 0.105], [0.95, 0.158, 0.096, 0.115], [0.9, 0.148, 0.088, 0.107], [0.862, 0.09, 0.052, 0.066], [0.848, 0.008, 0.008, 0.008]];
const TORSO_F = [[1.572, 0.044, 0.039, 0.046], [1.55, 0.06, 0.047, 0.058], [1.527, 0.09, 0.055, 0.069], [1.505, 0.117, 0.065, 0.077], [1.482, 0.138, 0.076, 0.085], [1.44, 0.144, 0.092, 0.092], [1.37, 0.147, 0.108, 0.093], [1.31, 0.14, 0.115, 0.089], [1.25, 0.128, 0.097, 0.082], [1.18, 0.117, 0.085, 0.076], [1.1, 0.114, 0.082, 0.078], [1.045, 0.126, 0.087, 0.09], [1.0, 0.148, 0.092, 0.11], [0.95, 0.166, 0.095, 0.125], [0.9, 0.152, 0.086, 0.112], [0.862, 0.09, 0.052, 0.066], [0.848, 0.008, 0.008, 0.008]];
const TP = 0.82; // boxier than an ellipse

function torsoAt(dims, y) {
  const [, rx, zf, zb] = read(dims.female ? TORSO_F : TORSO_M, y);
  const w = (y > 0.99 ? dims.w : 1 + (dims.w - 1) * 0.75) * (1 + (dims.waist - 1) * bump(y, 1.1, 0.24));
  const belly = dims.belly * bump(y, 1.1, 0.27);
  // shoulders sit a little forward
  const out = { y, rx: rx * w + belly * 0.3, zf: zf * dims.d + belly, zb: zb * dims.d, cz: dims.stoop * ease((y - 1.1) / 0.45) + 0.008 * bump(y, 1.47, 0.14) };
  // a loose top hangs from the chest and shoulder blades instead of following the waist in
  if (dims.loose && y >= dims.hem - 0.001 && y < 1.34) {
    const chest = torsoAt(dims, 1.34);
    const t = dims.loose * ease((1.34 - y) / 0.12);
    for (const [key, keep] of [['rx', 0.97], ['zf', 0.88], ['zb', 0.93]]) out[key] += Math.max(0, chest[key] * keep - out[key]) * t;
  }
  return out;
}

// A point on the chest (side 1) or back (side -1), x across, lifted off the body
function onTorso(dims, y, x, side = 1, lift = 0) {
  const r = torsoAt(dims, Math.max(y, 0.9)); // lower down the trousers keep this section
  const c = Math.min(1, Math.abs(x) / r.rx) ** (1 / TP);
  const s = Math.sqrt(1 - c * c) ** TP;
  return [x, y, r.cz + side * ((side > 0 ? r.zf : r.zb) * s + lift)];
}

// Near the shoulders cloth goes partly with the arm, so the armhole stretches instead of tearing
const torsoSkin = (x, y) => {
  if (y < 1.2) return [B.hips, B.spine, ease((y - 0.99) / 0.13)];
  const share = 0.45 * ease((Math.abs(x) - 0.09) / 0.08) * ease((y - 1.3) / 0.16);
  return share ? [B.chest, x < 0 ? B.armL : B.armR, share] : [B.spine, B.chest, ease((y - 1.2) / 0.13)];
};

// The seat goes with the hips down the middle and with each thigh towards its side, so a stance never splits it
const seatSkin = (x, y, thigh = x < 0 ? B.thighL : B.thighR) => [thigh, B.hips, Math.max(ease((y - 0.855) / 0.12), ease((0.07 - Math.abs(x)) / 0.05) * ease((y - 0.8) / 0.06))];

// A raised piece of cloth lying on the chest or back: rows of [height, from x, to x], top first
function patch(sh, dims, rows, { side = 1, lift = 0.006, slot = S.top, cols = 3, shade = 1, edge = 0.66, skin = torsoSkin } = {}) {
  const R = rows.length;
  const rim = (i, j) => i === 0 || i === R + 1 || j === 0 || j === cols + 2;
  sh.grid(R + 2, cols + 3, (i, j) => {
    const [y, x0, x1] = rows[Math.min(R - 1, Math.max(0, i - 1))];
    const t = Math.min(cols, Math.max(0, j - 1)) / cols;
    return onTorso(dims, y, side > 0 ? x1 - (x1 - x0) * t : x0 + (x1 - x0) * t, side, rim(i, j) ? 0.0005 : lift);
  }, { slot, skin, shade: (i, j) => (rim(i, j) ? shade * edge : shade), uv: (i, j, p) => [p[0] * 3.3, p[1] * 3.3] });
}

// A band right around the body at one height: belts, ribbing, waistbands, reflective strips
function band(sh, dims, y, height, { lift = 0.006, slot = S.leather, shade = 1, cols = 28 } = {}) {
  const rows = [[y + height / 2, 0.001], [y + height / 2, lift], [y - height / 2, lift], [y - height / 2, 0.001]];
  sh.grid(4, cols, (i, j) => {
    const r = torsoAt(dims, rows[i][0]);
    const a = (j / cols) * Math.PI * 2;
    const s = Math.sin(a);
    return [se(Math.cos(a), TP) * (r.rx + rows[i][1]), rows[i][0], r.cz + se(s, TP) * ((s > 0 ? r.zf : r.zb) + rows[i][1])];
  }, { closed: true, slot, shade: (i) => (i === 0 || i === 3 ? shade * 0.7 : shade), skin: torsoSkin });
}

function neckline(sh, dims, rows, slot, shade, side = 1) {
  patch(sh, dims, rows.map(([y, w]) => [y, -w, w]), { side, slot: S.skin, lift: 0.0025, cols: 4, shade: 0.97, edge: 1 });
  const edge = [...rows.map(([y, w]) => [-w, y]), ...rows.map(([y, w]) => [w, y]).reverse()];
  sh.tube(run(dims, edge.map(([x, y]) => [x, y, side]), 0.0035), 0.0045, 4, { slot, shade, skin: torsoSkin });
}

function button(sh, dims, y, x, radius = 0.005, slot = S.light, lift = 0.012, side = 1) {
  const [, , z] = onTorso(dims, y, x, side, lift);
  sh.grid(3, 7, (i, j) => {
    const a = (-side * j * Math.PI * 2) / 7;
    const r = [0, radius, radius * 1.2][i];
    return [x + Math.cos(a) * r, y + Math.sin(a) * r, z - side * (i === 2 ? 0.006 : i === 1 ? 0.001 : 0)];
  }, { closed: true, slot, shade: (i) => (i === 2 ? 0.55 : 1), skin: torsoSkin });
}

// ---------------------------------------------------------------------------------------------------------------
// Half width of the opening down the front that shows the shirt (or skin) underneath
function opening(recipe, y) {
  const top = 1.562;
  const to = { v: 1.435, deep: 1.16, slim: 1.22 }[recipe.open];
  if (!to || y < to || y > top) return 0;
  const max = { v: 0.033, deep: 0.052, slim: 0.038 }[recipe.open];
  return 0.004 + max * ease((y - to) / (top - to)) ** 0.7;
}

// Heights of the body's rows that the armhole runs between: the sleeve starts on these very points
const ARMHOLE = [1.482, 1.452, 1.416, 1.38, 1.345];
// Open necklines, as [height, half width] from the top down: a patch of skin with a bound edge
const NECKLINES = {
  jacket: [[1.545, 0.037], [1.518, 0.033], [1.498, 0.022], [1.488, 0.005]], // the tee under an open jacket
  scoop: [[1.552, 0.046], [1.53, 0.064], [1.505, 0.06], [1.484, 0.042], [1.47, 0.012]],
  tank: [[1.55, 0.036], [1.525, 0.046], [1.49, 0.048], [1.46, 0.036], [1.444, 0.012]],
  tankBack: [[1.55, 0.036], [1.525, 0.044], [1.505, 0.038], [1.49, 0.012]],
};

// Body and sleeves are one surface: the body leaves a hole each side and the sleeve grows out of its rim
function upper(sh, dims, recipe, far) {
  const cols = far ? 12 : 28;
  const q = cols / 4; // the column that faces front
  const k = far ? 1 : 2; // columns the armhole takes each way from the side
  const hole = far ? ARMHOLE.filter((_, i) => i % 2 === 0) : ARMHOLE;
  const table = dims.female ? TORSO_F : TORSO_M;
  const hem = recipe.hem;
  const tank = recipe.kind === 'tank';
  const extra = [hem, hem - 0.004, hem + 0.03, 1.16, 1.22, 1.33];
  if (!far) extra.push(1.07, 1.085, 1.155, 1.245, 1.29, 1.51);
  const bottom = recipe.legs === 'skirt' ? table[table.length - 1][0] : tuck(recipe) - 0.006;
  const top = hole[0], under = hole[hole.length - 1];
  const ys = [...new Set([...heights(table, table[0][0], bottom, [...extra, bottom]).filter((y) => y > top || y < under), ...hole])].sort((a, b) => b - a);
  const i0 = ys.indexOf(top), i1 = ys.indexOf(under);
  const untucked = hem < 1.04;
  const rings = ys.map((y) => torsoAt(dims, y));
  const angle = (i, j) => {
    const a = (j / cols) * Math.PI * 2;
    const d = j - q;
    const v = opening(recipe, ys[i]);
    if (!v || Math.abs(d) > 2) return a;
    const edge = Math.acos(Math.min(0.98, (v / rings[i].rx) ** (1 / TP)));
    return d === 0 ? Math.PI / 2 : Math.abs(d) === 2 ? (d < 0 ? edge : Math.PI - edge) : d < 0 ? (edge + Math.PI / 2) / 2 : Math.PI - (edge + Math.PI / 2) / 2;
  };
  const point = (i, j) => {
    const r = rings[i];
    const a = angle(i, j);
    const s = Math.sin(a);
    const y = ys[i];
    // untucked cloth hangs a little off the hips, tucked cloth blouses over the belt, and both crease at the waist
    let out = 0;
    if (y >= hem - 0.001 && y < 1.33) out += 0.0025 * Math.sin(a * 3 + y * 30) * bump(y, hem + 0.08, 0.15);
    if (untucked && y >= hem - 0.001 && y < hem + 0.08) out += 0.008 * (1 - (y - hem) / 0.08) + 0.002; // hangs free of the hips
    else if (!untucked && recipe.kind !== 'overalls' && !recipe.sash && y >= hem && y < 1.13) out += 0.008 * bump(y, 1.08, 0.05) * (1 + 0.4 * Math.sin(a * 7));
    if (y < hem - 0.001 && y > hem - 0.03) out -= 0.003;
    const hips = hem < 0.94 ? Math.max(0, dims.hipX + 0.082 * (1 + (dims.limb - 1) * 0.85) - r.rx) * ease((hem + 0.09 - y) / 0.08) : 0;
    return [se(Math.cos(a), TP) * (r.rx + out + hips), y, r.cz + se(s, TP) * ((s > 0 ? r.zf : r.zb) + out)];
  };
  const inside = recipe.under === 'skin' ? S.skin : S.shirt;
  const shade = (j, p) => {
    const [x, y, z] = p;
    let v = 1;
    v -= 0.18 * bump(y, 1.34, 0.07) * bump(Math.abs(x), dims.armX - 0.025, 0.05); // armpits
    v -= 0.08 * bump(y, 1.262, 0.04) * (z > 0 ? 1 : 0) * bump(Math.abs(x), 0.07, 0.08); // under the chest
    v -= 0.11 * bump(x, 0, 0.022) * (z < 0 ? 1 : 0) * bump(y, 1.28, 0.2); // spine
    v -= 0.09 * bump(y, 1.135 + Math.abs(x) * 0.25, 0.022) * (z < 0 ? 1 : 0); // the small of the back
    v -= 0.07 * bump(Math.abs(x), 0.1, 0.035) * bump(y, 1.33, 0.09) * (z < 0 ? 1 : 0); // under the shoulder blades
    v -= 0.04 * Math.max(0, Math.sin(j * 1.9 + y * 30)) * bump(y, hem + 0.09, 0.13); // waist creases
    if (y < hem - 0.001 && y > hem - 0.03) v -= hem < 0.93 ? 0.08 : 0.18; // shadow under the hem
    if (y >= hem - 0.001 && y < hem + 0.012) v -= 0.1; // the stitched hem itself
    if (y > 1.535) v -= 0.1; // under the chin
    if (y < 0.93) v -= 0.16 * bump(x, 0, 0.05); // fly and crotch
    if (recipe.open && z > 0) v -= 0.2 * bump(Math.abs(x), opening(recipe, y), 0.014) * (opening(recipe, y) ? 1 : 0);
    return v;
  };
  const from = sh.pos.length / 3;
  sh.grid(ys.length, cols, point, {
    closed: true,
    skin: (x, y) => torsoSkin(x, y),
    slot: (i, j) => {
      const side = (j + k) % (cols / 2); // columns counted from the back edge of either armhole
      if (i >= i0 && i < i1 && side < 2 * k) return -1;
      if (ys[i + 1] < hem - 0.001) return recipe.kind === 'dress' ? S.top : S.legs;
      const y = (ys[i] + ys[i + 1]) / 2;
      const front = j >= q - 2 && j < q + 2;
      if (front && opening(recipe, y)) return inside;
      const x = Math.abs(Math.cos(((j + 0.5) / cols) * Math.PI * 2)) * rings[i].rx;
      const s = Math.sin(((j + 0.5) / cols) * Math.PI * 2); // below 0 on the back
      // the top ring is skin, or it cuts into the neck in a jagged line; a stand collar hides that itself
      if (recipe.neck !== 'stand' && ys[i] > table[0][0] - 0.01) return S.skin;
      // the straps are whole columns of the body's own surface, so their edges are straight and the print carries on
      if (tank && y > 1.462 && Math.abs((((j + 0.5) % (cols / 2)) / cols) * 360 - 90) > 52) return S.skin;
      const open = tank ? 0.05 : recipe.neck === 'scoop' ? 0.058 : recipe.neck === 'lapels' && !recipe.tie && !recipe.bow && s > 0 ? 0.036 : 0;
      if (y > 1.53 && x < open) return S.skin;
      if (recipe.panels && side < 2 * k && y < 1.345) return S.accent;
      if (recipe.yoke && y > 1.415 && y < 1.455 && (x > 0.05 || s < 0)) return recipe.yoke;
      return S.top;
    },
    shade: (i, j, p) => shade(j, p),
    uv: (i, jj, p) => [(jj / cols) * 3, p[1] * 3.3],
  });
  for (const [n, s] of SIDES) {
    arm(sh, dims, recipe, far, n, s, rim(point, s > 0 ? 0 : cols / 2, s, i0, i1, k, cols), shade);
  }
  weld(sh);
  level(sh, from, ys[1] - 1e-4);
}

// The rim of an armhole, walked the same way round as the sleeve: from +x towards the front
function rim(point, mid, s, i0, i1, k, cols) {
  const at = (i, j) => point(i, (mid + j + cols) % cols);
  const out = [];
  if (s > 0) {
    for (let j = 0; j < k; j++) out.push(at(i0, j));
    for (let i = i0; i < i1; i++) out.push(at(i, k));
    for (let j = k; j > -k; j--) out.push(at(i1, j));
    for (let i = i1; i > i0; i--) out.push(at(i, -k));
    for (let j = -k; j < 0; j++) out.push(at(i0, j));
  } else {
    for (let j = 0; j > -k; j--) out.push(at(i1, j));
    for (let i = i1; i > i0; i--) out.push(at(i, -k));
    for (let j = -k; j < k; j++) out.push(at(i0, j));
    for (let i = i0; i < i1; i++) out.push(at(i, k));
    for (let j = k; j > 0; j--) out.push(at(i1, j));
  }
  return out;
}

// Light the whole surface by position, so no seam shows where two grids meet
function weld(sh) {
  const key = (v) => `${Math.round(sh.pos[v * 3] * 4000)},${Math.round(sh.pos[v * 3 + 1] * 4000)},${Math.round(sh.pos[v * 3 + 2] * 4000)}`;
  const sum = new Map();
  const at = (v) => {
    const name = key(v);
    let n = sum.get(name);
    if (!n) sum.set(name, (n = [0, 0, 0]));
    return n;
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < sh.idx.length; i += 3) {
    const tri = sh.idx.slice(i, i + 3);
    a.fromArray(sh.pos, tri[0] * 3);
    b.fromArray(sh.pos, tri[1] * 3).sub(a);
    c.fromArray(sh.pos, tri[2] * 3).sub(a);
    b.cross(c);
    for (const v of tri) { const n = at(v); n[0] += b.x; n[1] += b.y; n[2] += b.z; }
  }
  for (let v = 0; v < sh.pos.length / 3; v++) {
    o.fromArray(at(v)).normalize().multiplyScalar(127).round().toArray(sh.nor, v * 3);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Neck and the skin ring at the top of the torso cross each other: lit alike, the ragged crossing does not show
function level(sh, from, above = -Infinity) {
  for (let v = from; v < sh.pos.length / 3; v++) {
    if (sh.pos[v * 3 + 1] < above) continue;
    const n = v * 3;
    const len = Math.hypot(sh.nor[n], sh.nor[n + 2]) || 1;
    [sh.nor[n], sh.nor[n + 1], sh.nor[n + 2]] = [Math.round((sh.nor[n] / len) * 127), 0, Math.round((sh.nor[n + 2] / len) * 127)];
  }
}

// The neck ends inside the head, which hangs from headGroup
function neck(sh, dims, far) {
  const from = sh.pos.length / 3;
  const k = dims.limb ** 0.6 * (dims.female ? 1 : 1.13); // a man's neck is nearly as wide as his jaw
  const table = [[1.705, 0.042, 0.042, 0.046], [1.655, 0.043, 0.043, 0.047], [1.605, 0.045, 0.045, 0.05], [1.575, 0.049, 0.047, 0.045], [1.545, 0.062, 0.05, 0.06]];
  const cols = far ? 8 : 16;
  sh.grid(table.length, cols, (i, j) => {
    const [y, rx, zf, zb] = table[i];
    const a = (j / cols) * Math.PI * 2;
    const s = Math.sin(a);
    return [Math.cos(a) * rx * k, y, 0.002 + dims.stoop * ease((y - 1.1) / 0.45) * (y > 1.62 ? 0.8 : 1) + s * (s > 0 ? zf : zb) * k];
  }, {
    closed: true,
    slot: S.skin,
    skin: (x, y) => [B.chest, B.head, ease((y - 1.55) / 0.11)],
    // the same 0.9 as the torso where they cross, darker up under the chin
    shade: (i, j, p) => 0.9 - (p[2] > 0 ? 0.07 * ease((p[1] - 1.575) / 0.04) : 0),
  });
  level(sh, from);
}

// [height, out from the body, in towards it, front, back] from below the shoulder to the knuckles
const ARM = [[1.4, 0.043, 0.035, 0.047, 0.047], [1.352, 0.048, 0.034, 0.047, 0.046], [1.31, 0.039, 0.036, 0.045, 0.045], [1.262, 0.035, 0.035, 0.052, 0.045], [1.218, 0.032, 0.032, 0.038, 0.039], [1.19, 0.031, 0.031, 0.032, 0.043], [1.168, 0.035, 0.032, 0.034, 0.036], [1.128, 0.044, 0.036, 0.042, 0.035], [1.07, 0.037, 0.03, 0.037, 0.032], [1.0, 0.024, 0.022, 0.031, 0.029], [0.948, 0.017, 0.017, 0.027, 0.025], [0.926, 0.0175, 0.0175, 0.026, 0.026], [0.908, 0.019, 0.021, 0.039, 0.035], [0.888, 0.0135, 0.0155, 0.036, 0.035], [0.874, 0.01, 0.0105, 0.035, 0.035], [0.865, 0.008, 0.008, 0.031, 0.031], [0.86, 0.001, 0.001, 0.01, 0.01]];
const WRIST = 0.926;

function arm(sh, dims, recipe, far, n, s, loop, bodyShade) {
  const cols = loop.length;
  const sleeveTo = { none: 1.6, cap: 1.38, short: 1.3, rolled: 1.14, long: 0.945 }[recipe.sleeve];
  const long = recipe.sleeve === 'long';
  const hands = recipe.gloves ? S.dark : S.skin;
  const cx = s * dims.armX;
  const slim = dims.female ? 0.9 : 1;
  const cz = dims.stoop + 0.006;
  const angle = (j) => (j / cols) * Math.PI * 2;
  const k = 1 + (dims.limb - 1) * 0.8;

  // a plain ring round the arm; `tilt` lifts its outer side, as the top of a sleeve rides up over the shoulder
  const ring = (y, j, tilt = 0) => {
    const a = angle(j);
    const [, out, inner, front, back] = read(ARM, y);
    const big = y < WRIST - 0.001 ? slim : y > 1.0 ? k : 1 + (k - 1) * 0.5;
    const muscle = 1 + (dims.tone - 1) * 0.085 * (bump(y, 1.352, 0.07) + bump(y, 1.262, 0.06) + bump(y, 1.128, 0.06));
    let rx = (Math.cos(a) * s > 0 ? out : inner) * big * muscle;
    let rz = (Math.sin(a) > 0 ? front : back) * big * muscle;
    if (y >= sleeveTo - 0.001) {
      // cloth stands off the arm, bunches inside the elbow and above the cuff
      const ease0 = !long || y > 1.3 ? 0.004 : 0.008;
      const fold = long ? 0.003 * Math.sin(y * 150 + j * (16 / cols) * 1.7) * (bump(y, 1.19, 0.08) + 0.7 * bump(y, 0.99, 0.045) + 0.45 * bump(y, 1.32, 0.06)) : 0;
      rx = Math.max(rx + ease0 + fold, long && y < 1.1 ? 0.026 : 0);
      rz = Math.max(rz + ease0 + fold, long && y < 1.1 ? 0.031 : 0);
      if (recipe.sleeve === 'rolled' && y < sleeveTo + 0.045) { rx += 0.006; rz += 0.006; }
      if (recipe.sleeve !== 'long' && recipe.sleeve !== 'rolled' && y < sleeveTo + 0.02) { rx += 0.0015; rz += 0.0015; }
    }
    return [cx + Math.cos(a) * rx, y + tilt * Math.cos(a) * s, cz * clamp01((y - 1.0) / 0.4) + Math.sin(a) * rz];
  };
  const mix = (p, q, t, out = 0, up = 0) => [p[0] + (q[0] - p[0]) * t + s * out, p[1] + (q[1] - p[1]) * t + up, p[2] + (q[2] - p[2]) * t];

  // rows from the armhole down: [nominal height, points, how much of the weight the arm takes]
  const cap = (j) => ring(1.372, j, 0.019);
  const outer = (j) => Math.max(0, Math.cos(angle(j)) * s);
  // on the outside the way from the armhole to the arm is a quarter round, so the shoulder has no corner
  const over = (j, t) => {
    const p = loop[j], q = cap(j), w = outer(j);
    const tx = t + (Math.sin((t * Math.PI) / 2) - t) * w;
    const ty = t + (1 - Math.cos((t * Math.PI) / 2) - t) * w * 0.35;
    return [p[0] + (q[0] - p[0]) * tx, p[1] + (q[1] - p[1]) * ty, p[2] + (q[2] - p[2]) * t];
  };
  const rows = [
    [1.452, (j) => loop[j], 0],
    [1.447, (j) => over(j, 0.1), 0.1],
    [1.442, (j) => over(j, 0.28), 0.28],
    [1.425, (j) => over(j, 0.6), 0.65],
    [1.39, cap, 0.9],
  ];
  if (far) rows.splice(1, 2);
  const extra = [sleeveTo, sleeveTo - 0.002, sleeveTo + 0.022];
  if (!far && long) extra.push(0.97);
  const down = far ? [1.28, 1.19, 1.128, 0.95, WRIST, 0.888, 0.86, ...extra.slice(0, 2)].filter((y) => y < 1.33) : heights(ARM, 1.34, 0.86, extra.filter((y) => y < 1.34));
  for (const y of [...new Set(down)].sort((a, b) => b - a)) rows.push([y, (j) => ring(y, j), 1]);

  const P = rows.map(([, at]) => loop.map((_, j) => at(j)));
  const covered = (y) => y >= sleeveTo - 0.001;
  const outside = [0, cols - 1, ...(s > 0 ? [] : [cols / 2, cols / 2 - 1])];
  const piping = s > 0 ? [0, cols - 1] : [cols / 2, cols / 2 - 1];
  sh.grid(rows.length, cols, (i, j) => P[i][j], {
    closed: true,
    skin: (x, y, z, i) => {
      const [nominal, , share] = rows[i];
      if (share < 1) {
        const from = torsoSkin(x, y);
        const w0 = from[1] === B[`arm${n}`] ? from[2] : 0;
        return [B.chest, B[`arm${n}`], i ? w0 + (1 - w0) * share : w0];
      }
      return nominal > 1.0 ? [B[`arm${n}`], B[`fore${n}`], ease((1.228 - y) / 0.076)] : nominal > 0.92 ? [B[`fore${n}`], B[`palm${n}`], ease((0.945 - y) / 0.028)] : [B[`palm${n}`], B[`curl${n}`], ease((0.874 - y) / 0.02) * 0.5];
    },
    slot: (i, j) => {
      const y = (rows[i][0] + rows[i + 1][0]) / 2;
      if (!covered(rows[i + 1][0])) return rows[i + 1][0] < 0.95 ? hands : S.skin;
      if (recipe.piping && piping.includes(j) && y < 1.42) return S.accent;
      if (recipe.sleeveStripe && y > 1.3 && y < 1.345) return recipe.sleeveStripe;
      if (recipe.cuff && y < sleeveTo + 0.022) return recipe.cuff;
      return recipe.sleeveSlot ?? S.top;
    },
    shade: (i, j, p) => {
      const nominal = rows[i][0];
      const inner = Math.max(0, -Math.cos(angle(j)) * s);
      let v = 1 - 0.16 * inner * bump(nominal, 1.36, 0.12);
      if (i === 0) return bodyShade(j, p);
      if (!far && i === 1 && covered(nominal)) v -= 0.2; // the armhole seam
      if (long) v -= 0.08 * Math.max(0, Math.sin(p[1] * 150 + j * (16 / cols) * 1.7)) * (bump(p[1], 1.19, 0.08) + bump(p[1], 0.99, 0.045));
      else v -= 0.09 * bump(p[1], 1.19, 0.03) * (p[2] > 0 ? 1 : 0);
      if (covered(nominal) && nominal < sleeveTo + 0.021) v -= 0.12;
      if (!covered(nominal) && nominal > sleeveTo - 0.04) v -= 0.18;
      return v;
    },
    uv: (i, jj, p) => [(jj / cols) * 1.1 + 0.37, p[1] * 3.3 + 0.21],
  });
  fingers(sh, dims, n, s, hands, far);
  if (recipe.flaps && !far) for (const y of [0.972, 0.99]) sh.block([cx + s * (0.027 * k + 0.006), y, -0.012], [0.006, 0.011, 0.011], { slot: recipe.satin ? S.dark : S.metal, skin: B[`fore${n}`] }, { round: 1, cols: 6 });
}

// Across the hand from the forefinger's edge to the little finger's: [z, length, curl, fullness]
const FINGERS = [[0.032, 0.057, 0.55, 0.6], [0.0228, 0.064, 0.56, 1], [0.015, 0.064, 0.6, 0.66], [0.0072, 0.07, 0.65, 1], [-0.0008, 0.067, 0.69, 0.66], [-0.0086, 0.068, 0.74, 1], [-0.0162, 0.058, 0.8, 0.66], [-0.0232, 0.056, 0.86, 0.92], [-0.031, 0.048, 0.88, 0.55]];

// The four fingers are one soft shape with grooves between them, in a relaxed curl towards the thigh, and the
// thumb. Bending the two bones closes them round a grip.
function fingers(sh, dims, n, s, slot, far) {
  const cx = s * dims.armX;
  const k = dims.female ? 0.97 : 1.09;
  const skin = (px, py) => (py > 0.864 ? [B[`palm${n}`], B[`curl${n}`], 0.6] : [B[`curl${n}`], B[`tip${n}`], ease((0.85 - py) / 0.022)]);
  // where a line down the hand has got to after the share `t` of its length
  const along = (length, curl, t) => {
    let x = cx, y = 0.868;
    for (let i = 0; i < 6; i++) {
      const bend = curl * (0.1 + ((i + 0.5) / 6) * t * 0.55);
      x -= s * Math.sin(bend) * ((t * length) / 6);
      y -= Math.cos(bend) * ((t * length) / 6);
    }
    return [x, y];
  };
  if (far) {
    sh.tube([0, 0.5, 1].map((t) => [...along(0.06 * k, 1, t), 0.002]), (i) => [0.016, 0.014, 0.006][i] * k, 4, { slot, skin });
  } else {
    const T = [0, 0.28, 0.55, 0.8, 0.95, 1];
    const THICK = [0.0112, 0.0103, 0.0096, 0.0092, 0.0078, 0.0042];
    const across = FINGERS.length;
    // round the hand: along the back of the fingers and home along their palm side. The right hand is its
    // mirror, so it is walked the other way round or it would be inside out
    const ring = (j) => {
      const n = s > 0 ? across * 2 - 1 - j : j;
      return [n < across, FINGERS[n < across ? n : across * 2 - 1 - n]];
    };
    sh.grid(T.length, across * 2, (i, j) => {
      const [back, [z, length, curl, full]] = ring(j);
      const [x, y] = along(length * k, curl, T[i]);
      // drawn in at the top, so its corners stay inside the rounded palm
      return [x + s * (back ? 1 : -1) * THICK[i] * (i ? full : Math.max(full, 0.92)) * k, y, z * k * (i ? 1 : 0.94)];
    }, {
      closed: true,
      slot,
      skin,
      shade: (i, j) => (ring(j)[1][3] === 0.66 ? 0.84 : i === 2 ? 0.95 : 1),
    });
  }

  const root = [cx - s * 0.002, 0.918, 0.014 * k];
  sh.tube([root, [cx - s * 0.005, 0.897, 0.031 * k], [cx - s * 0.007, 0.877, 0.038 * k], [cx - s * 0.008, 0.861, 0.039 * k], [cx - s * 0.009, 0.853, 0.039 * k]], (i) => [0.003, 0.0145, 0.0115, 0.01, 0.005][i] * k, far ? 4 : 7, {
    slot,
    skin: (x, y) => [B[`palm${n}`], B[`thumb${n}`], ease((0.916 - y) / 0.022)],
  });
}

// [height, out, in, depth in front, depth behind, shift outwards]
const LEG = [[0.978, 0.058, 0.058, 0.06, 0.062, -0.012], [0.932, 0.073, 0.073, 0.074, 0.088, -0.006], [0.86, 0.087, 0.083, 0.086, 0.09, 0], [0.76, 0.083, 0.074, 0.085, 0.079, 0], [0.66, 0.07, 0.061, 0.075, 0.065, 0], [0.575, 0.054, 0.058, 0.057, 0.051, -0.002], [0.505, 0.052, 0.055, 0.065, 0.047, -0.004], [0.455, 0.049, 0.048, 0.049, 0.053, -0.003], [0.37, 0.065, 0.061, 0.048, 0.079, 0], [0.285, 0.049, 0.05, 0.042, 0.062, 0], [0.19, 0.031, 0.031, 0.035, 0.035, 0], [0.125, 0.027, 0.027, 0.03, 0.031, 0], [0.095, 0.032, 0.031, 0.033, 0.035, 0], [0.065, 0.03, 0.03, 0.035, 0.037, 0]];

// Uniform trousers go into the boots; other long trousers hang over them
const tuckedIn = (recipe) => recipe.legs === 'long' && recipe.shoes === 'boots' && (recipe.kind === 'police' || recipe.kind === 'swat');

// Above this height the legs hide inside the body
const tuck = (recipe) => Math.min(0.955, recipe.hem - 0.008);

function legs(sh, dims, recipe, far) {
  const cols = far ? 8 : 16;
  const bare = recipe.legs === 'skirt';
  const to = recipe.legs === 'shorts' ? (recipe.kind === 'sport' ? 0.66 : 0.555) : tuckedIn(recipe) ? 0.17 : recipe.legs === 'long' ? 0.068 : 2;
  const sock = recipe.socks ? (recipe.kind === 'sport' ? 0.3 : 0.14) : 0;
  const long = recipe.legs === 'long';
  const straight = (recipe.jeans ? 0.053 : 0.058) * (dims.female ? 0.91 : 1) * dims.limb ** 0.5;
  const tucked = tuckedIn(recipe);
  for (const [n, s] of SIDES) {
    const extra = [sock, sock + 0.002, 0.52, 0.48];
    if (to < 1) extra.push(to, to - 0.002, to + 0.028);
    if (long && !far) extra.push(0.088, 0.108, 0.152, 0.175);
    const top = tuck(recipe);
    if (!bare) extra.push(top, top - 0.012, 0.9, 0.875, 0.835);
    const ys = heights(LEG, LEG[0][0], LEG[LEG.length - 1][0], extra);
    const covered = (y) => y >= to - 0.001;
    const front = cols / 4;
    sh.grid(ys.length, cols, (i, j) => {
      const y = ys[i];
      const [, out, inner, front0, back, dx] = read(LEG, y);
      const a = (j / cols) * Math.PI * 2;
      const sin = Math.sin(a);
      const muscle = 1 + (dims.tone - 1) * 0.09 * (bump(y, 0.76, 0.13) + bump(y, 0.37, 0.09));
      const k = (1 + (dims.limb - 1) * 0.85) * muscle;
      let rx = (Math.cos(a) * s > 0 ? out : inner) * k + (dims.female ? 0.003 : -0.006) * bump(y, 0.87, 0.22);
      let zf = front0 * k;
      let zb = back * k;
      if (covered(y)) {
        const fold = long ? 0.0032 * Math.sin(y * 150 + j * 2.1) * (bump(y, 0.125, 0.065) + 0.75 * bump(y, 0.5, 0.085)) : 0;
        const ease0 = long ? 0.009 : 0.007;
        rx = Math.max(rx + ease0, y < 0.5 && long ? straight : 0) + fold;
        zf = Math.max(zf + ease0, y < 0.5 && long ? straight : 0) + fold;
        zb = Math.max(zb + ease0, y < 0.5 && long ? straight : 0) + fold;
        // trouser cloth hangs past the knee and calf rather than clinging to them
        if (long && y < 0.6) [rx, zf, zb] = [rx, zf, zb].map((r) => Math.min(r, straight * (y > 0.3 ? 1.18 : 1.1)));
        if (recipe.crease && j === front && y < 0.8) zf += 0.006;
        if (to > 0.3 && y < to + 0.029) { rx += 0.004; zf += 0.004; zb += 0.004; }
        if (long && y < 0.07) { rx += 0.0015; zf += 0.0015; zb += 0.0015; }
        // the front of the trouser leg rests on the shoe and breaks there
        if (long) zf += 0.009 * bump(y, 0.118, 0.028);
        // tucked in: narrow enough to go down inside the boot, or the cloth comes through its sides
        if (tucked) [rx, zf, zb] = [rx, zf, zb].map((r) => r + (0.047 * dims.limb ** 0.5 - r) * ease((0.26 - y) / 0.045));
      } else if (y < sock) {
        rx += 0.002;
        zf += 0.002;
        zb += 0.002;
      }
      let px = s * (dims.hipX + dx) + Math.cos(a) * rx;
      let pz = sin * (sin > 0 ? zf : zb);
      // the inner thighs of trousers meet up to the crotch, or daylight shows between the legs
      if (!bare && covered(y)) px -= px * ease((y - 0.785) / 0.065) * ease(-Math.cos(a) * s * 1.5);
      // Trousers and shorts: near the top each leg takes one half of the body's own cross-section and meets
      // the other down the middle
      const seat = bare ? 0 : ease((y - 0.8) / 0.085);
      if (seat) {
        const r = torsoAt(dims, Math.max(y, 0.9));
        const lift = y > top - 0.001 ? -0.006 : 0.0015;
        const outer = Math.max(0, Math.cos(a) * s);
        let x = s * se(outer < 0.01 ? 0 : outer, TP) * (r.rx + lift);
        if (y < top - 0.001 && outer > 0.5) x = s * Math.max(s * x, s * px);
        px += (x - px) * seat;
        pz += (r.cz + se(Math.abs(sin) < 0.01 ? 0 : sin, TP) * ((sin > 0 ? r.zf : r.zb) + lift) - pz) * seat;
      }
      // and its hem rides higher in front than at the heel
      return [px, long && y < 0.07 ? y + 0.024 * Math.max(0, sin) : y, pz];
    }, {
      closed: true,
      skin: (x, y) => (y > 0.7 ? seatSkin(x, y, B[`thigh${n}`]) : y > 0.3 ? [B[`thigh${n}`], B[`shin${n}`], ease((0.55 - y) / 0.1)] : [B[`shin${n}`], B[`foot${n}`], ease((0.115 - y) / 0.045)]),
      slot: (i, j) => {
        const y = (ys[i] + ys[i + 1]) / 2;
        if (!covered(ys[i + 1]) || bare) return y < sock ? S.light : S.skin;
        const side = s > 0 ? j === 0 || j === cols - 1 : j === cols / 2 || j === cols / 2 - 1;
        return recipe.legStripe && side && y < 0.9 ? recipe.legStripe : S.legs;
      },
      shade: (i, j, p) => {
        const a = (j / cols) * Math.PI * 2;
        const inner = Math.max(0, -Math.cos(a) * s);
        let v = 1 - 0.2 * inner * bump(p[1], 0.86, 0.16);
        if (covered(p[1])) {
          if (long) v -= 0.08 * Math.max(0, Math.sin(p[1] * 150 + j * 2.1)) * (bump(p[1], 0.125, 0.065) + bump(p[1], 0.49, 0.08));
          // creases fanning from the crotch, and behind the knees
          v -= 0.07 * Math.max(0, Math.sin((p[1] - Math.abs(p[0]) * 0.7) * 170)) * bump(p[1], 0.865, 0.06) * (Math.sin(a) > 0 ? 1 : 0.4);
          v -= 0.1 * bump(p[1], 0.5, 0.03) * (Math.sin(a) < 0 ? 1 : 0);
          if (long && p[1] < 0.075) v -= 0.12;
          if (j === (s > 0 ? 0 : cols / 2)) v -= recipe.jeans ? 0.2 : 0.09; // outer seam
          if (!bare && (j === front || j === front * 3)) v -= 0.14 * bump(p[1], 0.9, 0.08); // fly and seat seam
          v -= 0.07 * bump(p[1], 0.455, 0.03) * Math.max(0, Math.sin(a)); // under the knee cap
          // faded thighs, fading out above so the legs meet the seat in one colour
          if (recipe.jeans) v -= 0.16 * (1 - bump(p[1], 0.68, 0.3) * Math.max(0, Math.sin(a))) * ease((0.94 - p[1]) / 0.1);
          if (recipe.crease && j === front && p[1] < 0.8) v += 0.12;
          else if (recipe.crease) v -= 0.06;
        } else {
          v -= 0.12 * bump(p[1], 0.505, 0.025) * (Math.sin(a) < 0 ? 1 : 0) + 0.09 * bump(p[1], 0.462, 0.024) * Math.max(0, Math.sin(a));
          if (p[1] > to - 0.05) v -= 0.18;
        }
        return v;
      },
      uv: (i, jj, p) => [(jj / cols) * 1.5 + (s > 0 ? 0.5 : 0), p[1] * 3.3],
    });
  }
  // where the two legs meet, light them as one surface instead of as two edges
  if (!bare) for (let v = 0; v < sh.pos.length; v += 3) {
    if (Math.abs(sh.pos[v]) > 0.001 || sh.pos[v + 1] < 0.86) continue;
    const len = Math.hypot(sh.nor[v + 1], sh.nor[v + 2]) || 1;
    [sh.nor[v], sh.nor[v + 1], sh.nor[v + 2]] = [0, Math.round((sh.nor[v + 1] / len) * 127), Math.round((sh.nor[v + 2] / len) * 127)];
  }
}

// A skirt or the lower half of a dress, following the legs as they move
function skirt(sh, dims, recipe, far) {
  const cols = far ? 14 : 36;
  const slot = recipe.kind === 'dress' ? S.top : S.legs;
  const k = Math.max(0.96, 1 + (dims.w - 1) * 0.8); // never narrower than the thighs
  const waist = torsoAt(dims, 1.05);
  const table = [[1.05, waist.rx + 0.005, waist.zf + 0.005, waist.zb + 0.005], [1.0, 0.158 * k, 0.104 * dims.d, 0.124 * dims.d], [0.94, 0.172 * k, 0.11 * dims.d, 0.138 * dims.d], [0.84, 0.174 * k, 0.116 * dims.d, 0.138 * dims.d], [0.68, 0.19 * k, 0.136, 0.148], [0.54, 0.212 * k, 0.153, 0.162], [0.525, 0.203 * k, 0.145, 0.154]];
  if (recipe.hem < 1) {
    const thighs = dims.hipX + 0.078 * (1 + (dims.limb - 1) * 0.85); // the legs must stay inside
    const under = (y) => { const r = torsoAt(dims, y); return [y, Math.max(r.rx - 0.006, y < 0.95 ? thighs : 0), r.zf - 0.006, r.zb - 0.006]; };
    table.splice(0, 3, under(1.05), under(0.98), under(recipe.hem - 0.005));
  }
  if (recipe.hem >= 1) for (const row of table.slice(0, 4)) {
    const r = torsoAt(dims, row[0]);
    [row[1], row[2], row[3]] = [Math.max(row[1], r.rx + 0.005), Math.max(row[2], r.zf + 0.005), Math.max(row[3], r.zb + 0.005)];
  }
  sh.grid(table.length, cols, (i, j) => {
    const [y, rx, zf, zb] = table[i];
    const a = (j / cols) * Math.PI * 2;
    const s = Math.sin(a);
    const pleat = (j % 2 ? 0.008 : -0.002) * ease((recipe.hem < 1 ? recipe.hem - y : 1.02 - y) / 0.35) * (recipe.pleats ? 1.6 : 0.8);
    const box = i < 4 ? TP : 0.92;
    return [se(Math.cos(a), box) * (rx + pleat), y, se(s, box) * ((s > 0 ? zf : zb) + pleat)];
  }, {
    closed: true,
    slot,
    skin: (x, y) => {
      const leg = ease((0.97 - y) / 0.36) * 0.9 * clamp01(Math.abs(x) / 0.09 + 0.35);
      return [B.hips, x < 0 ? B.thighL : B.thighR, leg];
    },
    shade: (i, j) => (i >= table.length - 2 ? 0.8 : j % 2 ? 1 : 1 - 0.13 * ease(i / 4)),
    uv: (i, jj, p) => [(jj / cols) * 3, p[1] * 3.3],
  });
}

// ---------------------------------------------------------------------------------------------------------------
// [along the foot, half width, height of the upper]
const FOOT = [[-0.076, 0.022, 0.078], [-0.064, 0.043, 0.116], [-0.026, 0.051, 0.122], [0.022, 0.052, 0.112], [0.064, 0.056, 0.088], [0.11, 0.058, 0.072], [0.14, 0.056, 0.068], [0.164, 0.046, 0.06], [0.177, 0.028, 0.051], [0.182, 0.004, 0.04]];

function shoes(sh, dims, recipe, far) {
  const type = recipe.shoes;
  const k = dims.female ? 0.96 : 1.1;
  const sole = { trainers: 0.042, boots: 0.04, loafers: 0.024, sandals: 0.026, heels: 0.014 }[type];
  const low = { trainers: 1, boots: 1.06, loafers: 0.9, sandals: 0.62, heels: 0.66 }[type];
  const lift = type === 'heels' ? 0.032 : 0; // the heel stands on its own block
  for (const [n, s] of SIDES) {
    const cx = s * dims.hipX;
    const skin = B[`foot${n}`];
    const base = (z) => sole + lift * clamp01((0.06 - z) / 0.09);
    const height = (z, h) => base(z) + (h - 0.03) * low * (type === 'sandals' || type === 'heels' ? 0.72 : 1) * k;
    // the upper (in sandals and heels, the foot itself)
    const rows = far ? FOOT.filter((_, i) => i % 2 === 0) : FOOT;
    // only the part above the sole: the rest would never be seen
    const arc = far ? 6 : 11;
    const angle = (j) => -0.16 + (j / (arc - 1)) * (Math.PI + 0.32);
    sh.grid(rows.length, arc, (i, j) => {
      const [z, w, h] = rows[i];
      const a = angle(j);
      const up = Math.sin(a);
      const y0 = base(z) - 0.004;
      return [cx + se(Math.cos(a), 0.72) * w * k * (type === 'trainers' || type === 'boots' ? 1 : 0.9), up > 0 ? y0 + (height(z, h) - y0) * up ** 0.65 : y0 + up * 0.006, z * k];
    }, {
      skin,
      slot: (i, j) => {
        const z = (rows[i][0] + rows[i + 1][0]) / 2;
        const side = Math.abs(Math.cos(angle(j + 0.5)));
        if (type === 'sandals') return S.skin;
        if (type === 'heels') return z > 0.09 || z < -0.035 ? S.shoe : S.skin;
        if (type === 'trainers' && (z > 0.138 || z < -0.066)) return S.sole; // toe cap and heel counter
        if (type === 'trainers' && side > 0.75 && z > -0.04 && z < 0.07) return S.accent;
        if (type === 'boots' && z > 0.135) return S.leather;
        return S.shoe;
      },
      // dark where the upper meets the sole, a stitched line behind the toe, the mouth of the shoe
      shade: (i, j, p) => (type === 'sandals' && p[2] > 0.14 * k && j % 2 ? 0.8 : 1 - 0.2 * bump(p[2], 0.102 * k, 0.016) - 0.22 * (p[1] < base(p[2] / k) + 0.008 ? 1 : 0) - (i === 2 ? 0.25 : 0) * (p[1] > base(p[2] / k) + 0.06 ? 1 : 0)),
    });
    // sole, with a flared rim and its own dark tread
    const edge = [[-0.086, 0], [-0.084, 0.02], [-0.07, 0.05], [-0.022, 0.056], [0.04, 0.056], [0.1, 0.064], [0.152, 0.058], [0.177, 0.042], [0.188, 0.016], [0.19, 0]];
    const half = edge.map(([z, w]) => [z, w * (type === 'trainers' || type === 'boots' ? 1 : 0.9) * k]);
    const rubber = type === 'trainers' ? S.sole : S.leather;
    sh.grid(half.length, 8, (i, j) => {
      const [z, w] = half[i];
      const top = base(z) + 0.002;
      // a heeled shoe stands clear under the arch, loafers and boots have a low heel step; toes turn up
      const arch = type === 'heels' ? z < 0.06 && z >= -0.02 : (type === 'loafers' || type === 'boots') && z > -0.03 && z < 0.03;
      const bottom = arch ? Math.max(0.001, type === 'heels' ? top - 0.012 : 0.011) : 0.001 + (z > 0.15 ? 0.009 : z > 0.095 ? 0.002 : 0);
      return [cx + [1, 0.86, -0.86, -1, -1.02, -0.86, 0.86, 1.02][j] * w, [top - 0.006, top, top, top - 0.006, bottom + 0.012, bottom, bottom, bottom + 0.012][j], z * k];
    }, { closed: true, skin, slot: (i, j) => (type === 'trainers' && j >= 4 && j < 7 ? S.dark : rubber), shade: (i, j) => (j === 5 || j === 6 ? 0.4 : j === 4 || j === 7 ? 0.68 : 1) });
    if (far) continue;
    const across = (z, y, w, radius, slot) => sh.tube([-1, -0.55, 0, 0.55, 1].map((t) => [cx - t * w * k, y - 0.02 * t * t, z * k]), radius, 4, { skin, slot });
    if (type === 'trainers' || type === 'boots') {
      // a padded tongue, laces climbing it, and a bow
      sh.block([cx, height(0.01, 0.116) + 0.004, 0.006 * k], [0.04 * k, 0.014, 0.05], { skin, slot: type === 'boots' ? S.leather : S.shoe, shade: 0.9 }, { cols: 8, rot: [-0.35, 0, 0] });
      for (const [z, h] of [[0.09, 0.08], [0.064, 0.09], [0.04, 0.104]]) across(z, height(z, h) + 0.006, 0.028, 0.0034, S.light);
      sh.tube([[cx - 0.022, height(0.028, 0.104), 0.034 * k], [cx, height(0.022, 0.11) + 0.01, 0.024 * k], [cx + 0.022, height(0.028, 0.104), 0.034 * k]], 0.0032, 4, { skin, slot: S.light });
    }
    if (type === 'trainers') for (const side of [-1, 1]) sh.tube([[-0.04, 0.058], [0.002, 0.078], [0.045, 0.062], [0.095, 0.056]].map(([z, y]) => [cx + side * 0.055 * k, y, z * k]), 0.005, 4, { skin, slot: S.accent });
    if (type === 'trainers' || type === 'loafers') {
      // the padded rim round the ankle, or a loafer's stitched apron over the toes
      const rim = type === 'trainers'
        ? Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [cx + Math.cos(a) * 0.037 * k, height(-0.03, 0.118) - 0.004 - 0.012 * Math.sin(a), (-0.028 + Math.sin(a) * 0.04) * k]; })
        : [[-0.03, 0.04, 0.1], [-0.034, 0.078, 0.082], [-0.02, 0.118, 0.07], [0, 0.132, 0.069], [0.02, 0.118, 0.07], [0.034, 0.078, 0.082], [0.03, 0.04, 0.1]].map(([x, z, h]) => [cx + x * k, height(z, h) - 0.001, z * k]);
      sh.tube(rim, type === 'trainers' ? 0.0085 : 0.0028, 4, { skin, slot: type === 'trainers' ? S.shoe : S.leather, shade: 0.8 });
    }
    if (type === 'loafers') {
      across(0.056, height(0.056, 0.092) + 0.003, 0.046, 0.009, S.leather);
      sh.block([cx, height(0.056, 0.092) + 0.013, 0.056 * k], [0.018, 0.006, 0.012], { skin, slot: S.metal });
    }
    if (type === 'sandals') {
      across(0.104, height(0.104, 0.074) + 0.003, 0.054, 0.0075, S.leather);
      across(0.03, height(0.03, 0.112) + 0.002, 0.05, 0.0075, S.leather);
    }
    if (type === 'heels') across(0.02, height(0.02, 0.112) + 0.003, 0.046, 0.004, S.shoe);
    // under trousers that hang over it a boot's shaft is never seen, and only showed as flecks through the cloth
    if (type === 'boots' && (recipe.legs !== 'long' || tuckedIn(recipe))) {
      sh.grid(5, 14, (i, j) => {
        const a = (j / 14) * Math.PI * 2;
        const r = [0.056, 0.059, 0.052, 0.052, 0.054][i] * (dims.female ? 0.88 : 1) * dims.limb ** 0.5;
        const long = tuckedIn(recipe) ? 1.14 : 0.86;
        return [cx + Math.cos(a) * r * long, [0.22, 0.205, 0.14, 0.095, 0.075][i], Math.sin(a) * r * long * 1.05];
      }, { closed: true, slot: S.shoe, shade: (i) => (i === 0 ? 0.6 : i === 3 ? 0.8 : 1), skin: (x, y) => [B[`shin${n}`], skin, ease((0.13 - y) / 0.06)] });
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Collars are bands of the body's own surface, so they lie on the neck and shoulders whatever the build.
// Rows are [height against the top of the body, lift off it]; `drop` lets the outer edge fall at the front
const COLLARS = {
  crew: { gap: 0, drop: 0.008, rows: [[-0.022, 0.001], [-0.017, 0.007], [-0.032, 0.008], [-0.036, 0.001]] },
  point: { gap: 0.5, drop: 0.012, rows: [[0, 0.002], [0.022, 0.005], [0.014, 0.014], [-0.022, 0.009]] },
  camp: { gap: 0.6, drop: 0.012, rows: [[-0.004, 0.002], [0.014, 0.006], [0.004, 0.016], [-0.034, 0.008]] },
  polo: { gap: 0.5, drop: 0.01, rows: [[0, 0.002], [0.02, 0.005], [0.012, 0.014], [-0.018, 0.009]] },
  stand: { gap: 0.12, drop: 0, rows: [[-0.024, 0.004], [0.026, 0.004], [0.028, 0.008], [-0.022, 0.012]] },
  lapels: { gap: 0.75, drop: 0.012, rows: [[-0.006, 0.001], [0.01, 0.002], [0.002, 0.01], [-0.034, 0.007]] },
};

function collar(sh, dims, style, far) {
  const cfg = COLLARS[style];
  if (!cfg) return;
  const cols = far ? 10 : 22;
  const top = (dims.female ? TORSO_F : TORSO_M)[0][0];
  const slot = style === 'polo' ? (i) => (i === 1 ? S.shirt : S.top) : S.top; // a polo has a tipped edge
  sh.grid(cfg.rows.length, cols + 1, (i, j) => {
    const a = Math.PI / 2 + cfg.gap + (j / cols) * (Math.PI * 2 - cfg.gap * 2);
    const sin = Math.sin(a);
    const [dy, lift] = cfg.rows[i];
    const front = Math.max(0, sin) ** 2;
    const y = top + dy - cfg.drop * front * (i / (cfg.rows.length - 1));
    const r = torsoAt(dims, y);
    return [se(Math.cos(a), TP) * (r.rx + lift), y, r.cz + se(sin, TP) * ((sin > 0 ? r.zf : r.zb) + lift)];
  }, { slot, shade: (i) => [0.7, 1, 1.0, 0.8][i], skin: torsoSkin, uv: (i, j, p) => [p[0] * 3.3, p[1] * 3.3] });
}

// The two points of a turned-down collar, lying on the chest beside the opening: [height, from, to] out from its edge
const LEAVES = {
  point: [[1.562, 0, 0.014], [1.535, 0, 0.036], [1.51, 0.002, 0.05], [1.488, 0.03, 0.038]],
  camp: [[1.558, 0, 0.016], [1.528, 0, 0.044], [1.494, 0.003, 0.062], [1.474, 0.042, 0.052]],
  polo: [[1.566, 0.002, 0.03], [1.548, 0.004, 0.048], [1.53, 0.012, 0.055], [1.516, 0.034, 0.052]],
  shirt: [[1.564, 0.002, 0.018], [1.546, 0.005, 0.034], [1.53, 0.018, 0.03]], // above a tie or bow
};

function leaves(sh, dims, recipe, style) {
  const slot = style === 'shirt' ? S.shirt : S.top;
  for (const s of [-1, 1]) {
    const rows = LEAVES[style].map(([y, a, b]) => {
      const v = style === 'shirt' ? 0 : Math.max(0.003, opening(recipe, y) - 0.003);
      return s > 0 ? [y, v + a, v + b] : [y, -v - b, -v - a];
    });
    patch(sh, dims, rows, { slot, lift: 0.009, cols: 2, shade: 1.02, edge: 0.6 });
  }
}

function lapels(sh, dims, recipe, far) {
  const low = recipe.open === 'deep' ? 1.165 : 1.23;
  const wide = recipe.kind === 'leather' ? 0.034 : 0.05;
  for (const s of [-1, 1]) {
    const rows = [[1.548, 0.014], [1.51, 0.032], [1.468, wide], [1.452, wide * 0.5], [1.436, wide + 0.01], [1.36, wide], [1.28, wide * 0.62], [low, 0.004]].map(([y, w]) => {
      const v = opening(recipe, y) - 0.004;
      return s > 0 ? [y, v, v + w] : [y, -v - w, -v];
    });
    patch(sh, dims, far ? rows.filter((_, i) => i !== 1 && i !== 3) : rows, { slot: recipe.satin ? S.dark : S.top, lift: 0.013, cols: 2, shade: 0.97, edge: 0.5 });
  }
}

function tie(sh, dims, slot, far) {
  patch(sh, dims, [[1.562, -0.015, 0.015], [1.532, -0.012, 0.012], [1.482, -0.014, 0.014], [1.44, -0.015, 0.015], [1.37, -0.018, 0.018], [1.29, -0.021, 0.021], [1.22, -0.024, 0.024], [1.17, -0.002, 0.002]], { slot, lift: 0.01, cols: 2 });
  if (!far) sh.block(onTorso(dims, 1.556, 0, 1, 0.012), [0.032, 0.03, 0.018], { slot, skin: torsoSkin });
}

// The back is what a player looks at most: yoke and centre seams, darts, the vent and the courier's emblem
function tailoring(sh, dims, recipe) {
  const { hem, kind } = recipe;
  if (kind === 'tank') return;
  const seam = (points) => sh.tube(run(dims, points.map(([x, y]) => [x, y, -1]), 0.0022), 0.0019, 4, { slot: S.top, shade: 0.86, skin: torsoSkin });
  const jacket = recipe.neck === 'lapels';
  const woven = jacket || recipe.placket === true || recipe.placket === 'metal' || recipe.zip;
  if (woven) seam([-0.135, -0.07, 0, 0.07, 0.135].map((x) => [x, recipe.yoke ? 1.414 : 1.43 + (x ? 0.012 : 0)]));
  if (kind === 'denim') for (const s of [-1, 1]) sh.tube(run(dims, [0.022, 0.07, 0.135].map((x) => [s * x, 1.418, 1]), 0.007), 0.0028, 4, { slot: S.top, shade: 0.55, skin: torsoSkin });
  if (jacket) seam([1.415, 1.34, 1.24, 1.14, 1.04, hem + 0.09].map((y) => [0, y]));
  if (jacket || kind === 'dress' || kind === 'blouse' || kind === 'cook') for (const s of [-1, 1]) seam([1.33, 1.25, 1.16, 1.08, hem + 0.035].map((y, i) => [s * [0.092, 0.075, 0.062, 0.07, 0.082][i], y]));
  if (recipe.flaps) patch(sh, dims, [[hem + 0.075, -0.001, 0.001], [hem + 0.004, -0.004, 0.004]], { side: -1, lift: 0.017, shade: 0.6, edge: 1, cols: 1 });
  if (kind === 'courier') {
    // a half sun over two stripes, the courier firm's mark
    patch(sh, dims, [[1.372, -0.022, 0.022], [1.36, -0.052, 0.052], [1.338, -0.07, 0.07], [1.31, -0.075, 0.075]], { side: -1, lift: 0.008, slot: S.accent, cols: 6, edge: 1 });
    for (const [y, w] of [[1.296, 0.075], [1.274, 0.056]]) patch(sh, dims, [[y, -w, w], [y - 0.011, -w, w]], { side: -1, lift: 0.008, slot: S.light, cols: 6, edge: 1 });
  }
}

// Everything sewn onto the top: plackets, pockets, buttons, zips, belts and the like
function trimmings(sh, dims, recipe, far) {
  const hem = recipe.hem;
  if (recipe.kind === 'tank') {
    neckline(sh, dims, NECKLINES.tank, S.top, 0.82);
    neckline(sh, dims, NECKLINES.tankBack, S.top, 0.82, -1);
  }
  if (recipe.neck === 'scoop') neckline(sh, dims, NECKLINES.scoop, S.top, 0.82);
  if (recipe.neck === 'lapels') lapels(sh, dims, recipe, far);
  collar(sh, dims, recipe.neck, far);
  const points = recipe.tie || recipe.bow ? 'shirt' : LEAVES[recipe.neck] && recipe.neck;
  if (points && !far) leaves(sh, dims, recipe, points);
  if (recipe.neck === 'lapels' && !recipe.tie && !recipe.bow) {
    neckline(sh, dims, NECKLINES.jacket, S.shirt, 0.85);
  }
  if (recipe.tie) tie(sh, dims, recipe.tie, far);
  if (recipe.belt) band(sh, dims, Math.max(hem, 1.035), 0.036, { slot: recipe.belt === true ? S.leather : recipe.belt, cols: far ? 12 : 28, lift: 0.014 });
  if (recipe.ribs) band(sh, dims, hem + 0.022, 0.045, { slot: recipe.cuff ?? S.top, shade: 0.82, cols: far ? 12 : 28, lift: hem < 1.04 ? 0.012 : 0.006 });
  if (recipe.sash) band(sh, dims, 1.058, 0.05, { slot: S.accent, cols: far ? 12 : 28, lift: 0.012 });
  if (recipe.zip) {
    const rows = recipe.open ? [1.2, 1.12, hem + 0.01] : [1.54, 1.5, 1.43, 1.36, 1.28, 1.2, 1.12, hem + 0.01];
    const half = recipe.open ? 0.006 : 0.011;
    patch(sh, dims, rows.map((y) => [y, -half, half]), { slot: recipe.zip, lift: 0.009, cols: 2 });
    sh.block(onTorso(dims, recipe.open ? 1.19 : 1.46, 0, 1, 0.018), [0.012, 0.03, 0.006], { slot: S.metal, skin: torsoSkin }, { cols: 6 });
  }
  if (far) return;
  tailoring(sh, dims, recipe);
  if (recipe.belt) {
    const y = Math.max(hem, 1.035);
    sh.block(onTorso(dims, y, 0, 1, 0.019), [0.046, 0.034, 0.01], { slot: S.metal, skin: torsoSkin });
    for (const [x, side] of [[-0.085, 1], [0.085, 1], [-0.07, -1], [0.07, -1]]) patch(sh, dims, [[y + 0.02, x - 0.005, x + 0.005], [y - 0.02, x - 0.005, x + 0.005]], { side, lift: 0.017, slot: S.legs, cols: 1 });
  }
  if (recipe.placket) {
    const rows = recipe.placket === 'short' ? [1.55, 1.49, 1.43, 1.39] : [recipe.open === 'v' ? 1.43 : 1.545, 1.36, 1.28, 1.2, 1.12, Math.max(hem + 0.005, 0.95)];
    patch(sh, dims, rows.map((y) => [y, -0.014, 0.014]), { lift: 0.005, cols: 2, shade: 0.95, edge: 0.68, slot: recipe.placketSlot ?? S.top });
    for (let y = rows[0] - 0.028; y > rows[rows.length - 1] + 0.01; y -= recipe.placket === 'short' ? 0.04 : 0.078) button(sh, dims, y, 0, 0.0048, recipe.placket === 'metal' ? S.metal : S.light, 0.01);
  }
  if (recipe.pocket) {
    for (const s of recipe.pocket === 2 ? [-1, 1] : [-1]) {
      const at = (y, a, b) => (s > 0 ? [y, a, b] : [y, -b, -a]);
      patch(sh, dims, [at(1.4, 0.045, 0.122), at(1.36, 0.045, 0.122), at(1.305, 0.048, 0.119), at(1.29, 0.083, 0.085)], { lift: 0.006, shade: 0.95, edge: 0.6, slot: recipe.pocketSlot ?? S.top });
      patch(sh, dims, [at(1.415, 0.042, 0.125), at(1.395, 0.042, 0.125), at(1.38, 0.08, 0.087)], { lift: 0.012, shade: 0.98, edge: 0.55, slot: recipe.pocketSlot ?? S.top });
      button(sh, dims, 1.39, s * 0.0835, 0.0045, recipe.placket === 'metal' ? S.metal : S.light, 0.018);
    }
  }
  if (recipe.flaps) {
    for (const [a, b] of [[-0.125, -0.052], [0.052, 0.125]]) patch(sh, dims, [[1.08, a, b], [1.052, a, b], [1.042, a + 0.012, b - 0.012]], { lift: 0.012, shade: 0.94, edge: 0.5 });
    patch(sh, dims, [[1.4, -0.115, -0.063], [1.388, -0.115, -0.063]], { lift: 0.006, slot: S.accent });
    for (const y of [1.14, 1.075].slice(0, recipe.open === 'deep' ? 1 : 2)) button(sh, dims, y, 0.004, 0.0085, recipe.satin ? S.dark : S.metal, 0.012);
  }
  if (recipe.double) {
    patch(sh, dims, [1.51, 1.4, 1.28, 1.16, 1.06].map((y) => [y, -0.076, 0.076]), { lift: 0.006, shade: 0.98, edge: 0.7, cols: 4 });
    for (const x of [-0.052, 0.052]) for (const y of [1.45, 1.37, 1.29, 1.21, 1.13]) button(sh, dims, y, x, 0.007, S.dark, 0.012);
  }
  if (recipe.bow) {
    for (const s of [-1, 1]) sh.tube([[0, 1.557, 0.065], [s * 0.016, 1.557, 0.066], [s * 0.032, 1.557, 0.062]], (i) => [0.005, 0.01, 0.012][i], 5, { slot: S.dark, skin: torsoSkin });
    sh.block([0, 1.557, 0.069], [0.012, 0.014, 0.012], { slot: S.dark, skin: torsoSkin }, { cols: 6 });
  }
  if (recipe.legs !== 'skirt' && hem >= 0.94) {
    // back pockets and the curve of the front ones, only where the top does not hang over them
    const high = Math.min(0.975, hem - 0.012);
    for (const s of [-1, 1]) {
      const at = (y, a, b) => (s > 0 ? [y, a, b] : [y, -b, -a]);
      patch(sh, dims, [at(high, 0.03, 0.105), at(high - 0.045, 0.033, 0.103), at(high - 0.07, 0.062, 0.076)], { side: -1, lift: 0.004, slot: S.legs, shade: 0.93, edge: 0.6, skin: seatSkin });
      sh.tube(run(dims, [[0.03, high], [0.033, high - 0.045], [0.069, high - 0.07], [0.103, high - 0.045], [0.105, high], [0.03, high]].map(([x, y]) => [s * x, y, -1]), 0.006), 0.0022, 4, { slot: recipe.jeans ? S.light : S.legs, shade: 0.55, skin: seatSkin });
      if (hem >= 1.0) sh.tube([[s * 0.055, 1.02], [s * 0.098, 1.005], [s * 0.132, 0.965]].map(([x, y]) => onTorso(dims, y, x, 1, 0.0005)), 0.0018, 4, { slot: S.legs, shade: 0.74, skin: torsoSkin });
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// A cord or strap that runs over the chest and back
const run = (dims, points, lift = 0.02) => points.map(([x, y, side]) => onTorso(dims, y, x, side, lift));

// A flat webbing strap along [x, y, side] points, listed from the top down
function strap(sh, dims, points, width, slot, shade = 1, over = 0) {
  const last = points.length - 1;
  sh.grid(points.length, 4, (i, j) => {
    const [x, y, side] = points[i];
    const [x0, y0] = points[Math.max(i - 1, 0)];
    const [x1, y1] = points[Math.min(i + 1, last)];
    const t = ((0.5 - j / 3) * width * side) / (Math.hypot(x1 - x0, y1 - y0) || 1);
    return onTorso(dims, y + (x1 - x0) * t, x - (y1 - y0) * t, side, (j % 3 ? 0.015 : 0.006) + over);
  }, { slot, skin: torsoSkin, shade: (i, j) => (j % 3 ? shade : shade * 0.65) });
}

// The shoulder bag rides behind the hip, where the swinging hand misses it; points are across, height, along the bag
const BAG_TURN = 0.95;
const bagPlace = (dims) => {
  const r = torsoAt(dims, 0.97);
  const [c, s] = [Math.cos(BAG_TURN), Math.sin(BAG_TURN)];
  return (x, y, z) => [-r.rx * 0.72 - 0.012 + x * c + z * s, y, -r.zb * 0.78 - 0.02 - x * s + z * c];
};

// Lapels and a tie stand off the shirt, so a strap across them rides higher
const overJacket = (recipe) => (recipe.neck === 'lapels' ? 0.012 : 0);

const EXTRAS = {
  bag(sh, dims, recipe) {
    const front = [[0.11, 1.5, 1], [0.06, 1.42, 1], [-0.02, 1.3, 1], [-0.09, 1.16, 1], [-0.14, 1.02, 1]];
    strap(sh, dims, front, 0.026, S.leather, 1, overJacket(recipe));
    strap(sh, dims, front.map(([x, y]) => [x, y, -1]), 0.026, S.leather);
    sh.tube([onTorso(dims, 1.5, 0.11, 1, 0.02), [0.112, 1.527, 0], onTorso(dims, 1.5, 0.11, -1, 0.02)], 0.009, 5, { slot: S.leather, skin: B.chest });
    const at = bagPlace(dims);
    const rot = [0, BAG_TURN, 0];
    sh.block(at(0, 0.955, 0), [0.075, 0.19, 0.21], { slot: S.extra, skin: B.hips }, { round: 0.3, cols: 16, rot });
    sh.block(at(-0.006, 1.02, 0), [0.085, 0.07, 0.22], { slot: S.leather, skin: B.hips }, { round: 0.3, cols: 16, rot });
    sh.block(at(-0.049, 0.99, 0), [0.008, 0.022, 0.026], { slot: S.metal, skin: B.hips }, { cols: 6, rot });
  },
  backpack(sh, dims, recipe) {
    const z = -(torsoAt(dims, 1.28).zb + 0.062) + torsoAt(dims, 1.28).cz;
    sh.block([0, 1.27, z], [0.26, 0.34, 0.13], { slot: S.extra, skin: torsoSkin }, { round: 0.45, cols: 18 });
    sh.block([0, 1.2, z - 0.062], [0.18, 0.15, 0.05], { slot: S.extra, shade: 0.82, skin: torsoSkin }, { round: 0.45, cols: 14 });
    sh.tube([[-0.07, 1.275, z - 0.09], [0, 1.28, z - 0.094], [0.07, 1.275, z - 0.09]], 0.004, 4, { slot: S.metal, skin: torsoSkin });
    sh.tube([[-0.035, 1.43, z], [0, 1.47, z], [0.035, 1.43, z]], 0.008, 5, { slot: S.leather, skin: B.chest });
    for (const s of [-1, 1]) {
      sh.tube([[s * 0.09, 1.42, z + 0.04], [s * 0.096, 1.52, -0.075], [s * 0.096, 1.536, 0], onTorso(dims, 1.5, s * 0.096, 1, 0.012)], 0.008, 5, { slot: S.extra, shade: 0.75, skin: torsoSkin });
      const side = torsoAt(dims, 1.18).rx;
      // more points where it turns round the ribs, or it cuts inside them and vanishes
      strap(sh, dims, [[1.505, 0.096], [1.44, 0.101], [1.36, 0.109], [1.29, 0.121], [1.245, side * 0.8], [1.21, side * 0.92], [1.19, side * 0.98], [1.18, side]].map(([y, x]) => [s * x, y, 1]), 0.028, S.extra, 0.78, overJacket(recipe));
      sh.tube([onTorso(dims, 1.18, s * side, 1, 0.006), [s * 0.11, 1.15, z + 0.04]], 0.006, 4, { slot: S.extra, shade: 0.75, skin: torsoSkin });
    }
  },
  beltbag(sh, dims) {
    band(sh, dims, 0.99, 0.02, { lift: 0.014, slot: S.leather });
    const p = onTorso(dims, 0.985, 0.07, 1, 0.036);
    sh.block(p, [0.13, 0.072, 0.052], { slot: S.extra, skin: B.hips }, { round: 0.55, cols: 14, rot: [0, 0.25, 0] });
    sh.tube([[p[0] - 0.052, 0.998, p[2] + 0.022], [p[0], 1.0, p[2] + 0.028], [p[0] + 0.052, 0.998, p[2] + 0.012]], 0.0035, 4, { slot: S.metal, skin: B.hips });
  },
  camera(sh, dims, recipe) {
    for (const s of [-1, 1]) sh.tube([[s * 0.05, 1.55, -0.035], [s * 0.062, 1.55, 0.025], ...run(dims, [[s * 0.07, 1.48, 1], [s * 0.06, 1.38, 1], [s * 0.05, 1.3, 1]], 0.015 + overJacket(recipe))], 0.0055, 4, { slot: S.dark, skin: torsoSkin });
    const [, , z] = onTorso(dims, 1.27, 0, 1, 0.038);
    sh.block([0, 1.265, z], [0.118, 0.076, 0.05], { slot: S.dark, skin: torsoSkin }, { round: 0.3, cols: 14 });
    sh.block([0, 1.308, z], [0.052, 0.018, 0.042], { slot: S.metal, skin: torsoSkin }, { cols: 8 });
    sh.block([0.036, 1.282, z + 0.028], [0.022, 0.014, 0.006], { slot: S.light, skin: torsoSkin }, { cols: 8 });
    sh.tube([[-0.012, 1.262, z + 0.02], [-0.012, 1.262, z + 0.05], [-0.012, 1.262, z + 0.058], [-0.012, 1.262, z + 0.059]], (i) => [0.03, 0.028, 0.022, 0.001][i], 12, { slot: (i) => (i > 1 ? S.accent : S.metal), skin: torsoSkin, shade: 0.8 });
  },
  headphones(sh, dims) {
    const k = dims.limb ** 0.5;
    sh.tube(Array.from({ length: 11 }, (_, i) => {
      const a = Math.PI / 2 + 0.75 + (i / 10) * (Math.PI * 2 - 1.5);
      return [Math.cos(a) * 0.082 * k, 1.565 - Math.max(0, Math.sin(a)) * 0.03, Math.sin(a) * 0.08 * k + 0.008];
    }), 0.008, 6, { slot: S.dark, skin: B.chest });
    for (const s of [-1, 1]) {
      sh.block([s * 0.064 * k, 1.52, 0.078], [0.046, 0.06, 0.03], { slot: S.extra, skin: B.chest }, { round: 0.8, rot: [-0.45, s * 0.5, 0] });
      sh.block([s * 0.064 * k, 1.522, 0.094], [0.022, 0.03, 0.008], { slot: S.metal, skin: B.chest }, { round: 0.9, rot: [-0.45, s * 0.5, 0], cols: 8 });
    }
  },
  necklace(sh, dims, recipe) {
    const chain = [[-0.055, 1.532, 1], [-0.04, 1.487, 1], [-0.02, 1.455, 1], [0, 1.442, 1], [0.02, 1.455, 1], [0.04, 1.487, 1], [0.055, 1.532, 1]];
    sh.tube(run(dims, chain, recipe.neck === 'camp' || recipe.open ? 0.008 : 0.012), 0.0045, 5, { slot: S.metal, skin: torsoSkin, shade: (i) => (i % 2 ? 0.75 : 1) });
    sh.block(onTorso(dims, 1.422, 0, 1, 0.014), [0.026, 0.036, 0.01], { slot: S.metal, skin: torsoSkin }, { round: 1.6, cols: 8 });
  },
  whistle(sh, dims) {
    const cord = [[-0.055, 1.532, 1], [-0.03, 1.42, 1], [0, 1.33, 1], [0.03, 1.42, 1], [0.055, 1.532, 1]];
    sh.tube(run(dims, cord, 0.01), 0.004, 4, { slot: S.accent, skin: torsoSkin });
    sh.block(onTorso(dims, 1.31, 0, 1, 0.022), [0.048, 0.024, 0.026], { slot: S.metal, skin: torsoSkin }, { round: 0.8, cols: 10 });
  },
  watch(sh, dims) {
    const x = -dims.armX;
    const ring = (r, y) => Array.from({ length: 11 }, (_, i) => [x + Math.cos((i / 10) * Math.PI * 2) * (0.021 * dims.limb + r), y, Math.sin((i / 10) * Math.PI * 2) * (0.028 * dims.limb + r)]);
    sh.tube(ring(0.003, 0.958), 0.006, 5, { slot: S.leather, skin: B.foreL });
    sh.block([x - 0.022 * dims.limb - 0.005, 0.958, 0], [0.008, 0.028, 0.028], { slot: S.metal, skin: B.foreL }, { round: 0.9, cols: 10 });
    sh.block([x - 0.022 * dims.limb - 0.01, 0.958, 0], [0.003, 0.02, 0.02], { slot: S.dark, skin: B.foreL }, { round: 1, cols: 10 });
  },
  radio(sh, dims) {
    const p = onTorso(dims, 1.415, 0.108, 1, 0.026);
    sh.block(p, [0.048, 0.09, 0.032], { slot: S.dark, skin: B.chest });
    sh.tube([[p[0] + 0.012, 1.45, p[2]], [p[0] + 0.012, 1.52, p[2] - 0.004]], 0.0045, 5, { slot: S.dark, skin: B.chest });
    sh.block([p[0], 1.44, p[2] + 0.018], [0.02, 0.008, 0.004], { slot: S.accent, skin: B.chest }, { cols: 6 });
  },
  // Police uniform: badge, name plate, shoulder straps and patches, and a full duty belt
  police(sh, dims, recipe) {
    const badge = onTorso(dims, 1.445, -0.086, 1, 0.018);
    sh.block(badge, [0.05, 0.058, 0.01], { slot: S.metal, skin: B.chest }, { round: 1.5, cols: 12 });
    sh.block([badge[0], badge[1], badge[2] + 0.006], [0.022, 0.022, 0.006], { slot: S.accent, skin: B.chest }, { round: 1, cols: 10 });
    patch(sh, dims, [[1.45, 0.056, 0.115], [1.434, 0.056, 0.115]], { slot: S.metal, lift: 0.014, cols: 2 });
    for (const s of [-1, 1]) {
      sh.tube([[s * 0.065, 1.546, -0.002], [s * 0.11, 1.534, -0.002], [s * 0.152, 1.518, -0.002]], 0.012, 5, { slot: S.legs, skin: B.chest });
      sh.block([s * 0.15, 1.53, -0.002], [0.012, 0.012, 0.012], { slot: S.metal, skin: B.chest }, { cols: 6 });
      const x = s * (dims.armX + 0.05 * dims.limb);
      sh.block([x, 1.39, 0], [0.008, 0.07, 0.058], { slot: S.accent, skin: B[s < 0 ? 'armL' : 'armR'] }, { round: 0.8 });
      sh.block([x + s * 0.003, 1.39, 0], [0.008, 0.038, 0.032], { slot: S.metal, skin: B[s < 0 ? 'armL' : 'armR'] }, { round: 1 });
    }
    gear(sh, dims);
    const holster = torsoAt(dims, 0.97).rx + 0.022;
    sh.block([holster, 0.945, 0.0], [0.04, 0.14, 0.072], { slot: S.dark, skin: B.hips }, { rot: [0.1, 0, 0.04] });
    sh.block([holster, 1.02, -0.012], [0.034, 0.045, 0.034], { slot: S.dark, skin: B.hips });
  },
  // Plate carrier with its pouches, throat guard, knee and elbow pads
  swat(sh, dims, recipe, far) {
    const cols = far ? 12 : 28;
    const rows = [[1.47, 0.008], [1.44, 0.026], [1.36, 0.03], [1.24, 0.028], [1.13, 0.024], [1.085, 0.022], [1.075, 0.002]];
    sh.grid(rows.length, cols, (i, j) => {
      const r = torsoAt(dims, rows[i][0]);
      const a = (j / cols) * Math.PI * 2;
      const s = Math.sin(a);
      const width = Math.min(r.rx + 0.006, 0.172 * dims.w);
      return [se(Math.cos(a), 0.6) * width, rows[i][0], r.cz + se(s, 0.6) * ((s > 0 ? r.zf : r.zb) + rows[i][1])];
    }, { closed: true, slot: S.dark, skin: torsoSkin, shade: (i, j) => (i === 0 || i === rows.length - 2 ? 0.6 : i === 2 && !far && j % 2 ? 0.82 : 1) });
    for (const s of [-1, 1]) sh.tube([...run(dims, [[s * 0.1, 1.44, 1]], 0.03), [s * 0.105, 1.54, 0.03], [s * 0.105, 1.545, -0.035], ...run(dims, [[s * 0.1, 1.44, -1]], 0.03)], 0.02, 6, { slot: S.dark, skin: torsoSkin });
    for (const x of [-0.085, 0, 0.085]) {
      const p = onTorso(dims, 1.17, x, 1, 0.05);
      sh.block(p, [0.07, 0.11, 0.042], { slot: S.legs, skin: torsoSkin }, { round: 0.3 });
      sh.block([p[0], p[1] + 0.052, p[2] + 0.004], [0.074, 0.03, 0.046], { slot: S.dark, skin: torsoSkin }, { round: 0.3 });
    }
    patch(sh, dims, [[1.4, -0.085, 0.085], [1.34, -0.085, 0.085]], { slot: S.light, lift: 0.036, cols: 4 });
    patch(sh, dims, [[1.42, -0.1, 0.1], [1.33, -0.1, 0.1]], { side: -1, slot: S.light, lift: 0.036, cols: 4 });
    gear(sh, dims);
    for (const [n, s] of SIDES) {
      sh.block([s * dims.hipX, 0.505, 0.07 * dims.limb], [0.092, 0.11, 0.042], { slot: S.dark, skin: B[`shin${n}`] }, { round: 0.7 });
      sh.block([s * dims.armX, 1.185, -0.042 * dims.limb], [0.07, 0.085, 0.036], { slot: S.dark, skin: B[`fore${n}`] }, { round: 0.7 });
    }
    sh.block([dims.hipX + 0.082 * dims.limb, 0.78, 0], [0.034, 0.17, 0.082], { slot: S.dark, skin: B.thighR });
  },
  // Hi-vis vest with reflective bands, and a tool belt
  vest(sh, dims, recipe, far) {
    const cols = far ? 12 : 28;
    const ys = [1.5, 1.455, 1.37, 1.29, 1.265, 1.2, 1.155, 1.13, 1.06, 1.0];
    sh.grid(ys.length, cols, (i, j) => {
      const r = torsoAt(dims, ys[i]);
      const a = (j / cols) * Math.PI * 2;
      const s = Math.sin(a);
      return [se(Math.cos(a), TP) * (r.rx + 0.013), ys[i], r.cz + se(s, TP) * ((s > 0 ? r.zf : r.zb) + 0.013)];
    }, {
      closed: true, skin: torsoSkin,
      slot: (i, j) => {
        const front = j === cols / 4 - 1 || j === cols / 4;
        if (front && i < 3) return -1;
        return i === 3 || i === 6 ? S.light : S.top;
      },
      shade: (i, j) => (j === cols / 4 || i === ys.length - 2 ? 0.85 : 1),
    });
    band(sh, dims, 0.99, 0.042, { lift: 0.018, slot: S.leather, cols });
    if (far) return;
    for (const [x, side, h] of [[-0.15, 1, 0.1], [0.15, 1, 0.1], [0.08, -1, 0.11], [-0.08, -1, 0.09]]) {
      const p = onTorso(dims, 0.94, x, side, 0.035);
      sh.block(p, [0.07, h, 0.042], { slot: S.leather, shade: 0.8, skin: B.hips });
      sh.tube([[p[0], 0.99, p[2]], [p[0] + 0.008, 1.045, p[2]]], 0.007, 5, { slot: S.metal, skin: B.hips });
    }
  },
  apron(sh, dims) {
    const rows = [[1.4, 0.075], [1.3, 0.085], [1.16, 0.09], [1.05, 0.14], [0.94, 0.15], [0.8, 0.152], [0.64, 0.155]];
    const waist = torsoAt(dims, 0.95);
    const front = (x, y, lift) => (y >= 0.94 ? onTorso(dims, y, x, 1, lift)[2] : waist.zf * Math.sqrt(Math.max(0.2, 1 - (x / 0.24) ** 2)) + lift);
    sh.grid(rows.length, 7, (i, j) => {
      const [y, w] = rows[i];
      const x = w * (1 - j / 3) * dims.w;
      return [x, y, front(x, y, 0.018)];
    }, { slot: S.light, skin: (x, y) => (y > 0.9 ? torsoSkin(x, y) : [B.hips, x < 0 ? B.thighL : B.thighR, ease((0.95 - y) / 0.3) * 0.7]), shade: (i, j) => (i === rows.length - 1 || j === 0 || j === 6 ? 0.85 : j % 2 && i > 3 ? 0.9 : 1) });
    band(sh, dims, 1.045, 0.028, { lift: 0.015, slot: S.light, shade: 0.85 });
    for (const s of [-1, 1]) sh.tube(run(dims, [[s * 0.07, 1.4, 1], [s * 0.062, 1.49, 1], [s * 0.052, 1.535, 1]], 0.018), 0.006, 4, { slot: S.light, skin: torsoSkin });
  },
  bib(sh, dims, recipe, far) {
    const k = Math.min(1, torsoAt(dims, 1.1).rx / 0.14); // no wider than a narrow waist
    patch(sh, dims, [[1.36, 0.085], [1.3, 0.09], [1.2, 0.094], [1.12, 0.1], [1.05, 0.125]].map(([y, w]) => [y, -w * k, w * k]), { slot: S.legs, lift: 0.016, cols: 6 });
    band(sh, dims, 1.05, 0.045, { lift: 0.012, slot: S.legs, shade: 0.9, cols: far ? 12 : 28 });
    for (const s of [-1, 1]) {
      strap(sh, dims, [[s * 0.1, 1.51, 1], [s * 0.092, 1.44, 1], [s * 0.07, 1.35, 1]], 0.03, S.legs);
      sh.tube([onTorso(dims, 1.51, s * 0.1, 1, 0.012), [s * 0.1, 1.537, 0], ...run(dims, [[s * 0.085, 1.47, -1], [0, 1.3, -1], [-s * 0.07, 1.07, -1]], 0.012)], 0.011, 5, { slot: S.legs, skin: torsoSkin });
      button(sh, dims, 1.345, s * 0.066, 0.014, S.metal, 0.032);
    }
    if (far) return;
    patch(sh, dims, [[1.28, -0.055, 0.055], [1.19, -0.055, 0.055], [1.175, -0.03, 0.03]], { slot: S.legs, lift: 0.02, shade: 0.9, edge: 0.55, cols: 4 });
  },
  satchel(sh, dims, recipe) {
    EXTRAS.bag(sh, dims, recipe);
    const at = bagPlace(dims);
    for (const [y, z, a] of [[1.07, 0.04, 0.2], [1.082, -0.04, -0.1]]) sh.block(at(0, y, z), [0.012, 0.07, 0.085], { slot: S.light, skin: B.hips }, { rot: [a, BAG_TURN, 0.1], round: 0.15, cols: 8 });
  },

};

function gear(sh, dims) {
  for (const [x, side, w, h, d] of [[-0.14, 1, 0.052, 0.078, 0.036], [-0.075, -1, 0.07, 0.07, 0.034], [0.085, -1, 0.05, 0.085, 0.036], [0.11, 1, 0.04, 0.07, 0.03]]) {
    sh.block(onTorso(dims, 1.03, x, side, 0.03), [w, h, d], { slot: S.dark, skin: B.hips }, { round: 0.3 });
    sh.block(onTorso(dims, 1.06, x, side, 0.048), [0.012, 0.012, 0.006], { slot: S.metal, skin: B.hips }, { cols: 6, round: 1 });
  }
}

// ---------------------------------------------------------------------------------------------------------------
const pieces = new Map();

// The body is put together from pieces, so two people who differ only in shoes or a bag share the rest
function build(recipe, far) {
  const { female, build: kindOfBuild, kind, sleeve, legs: cut, jeans, socks, shoes: type, extras } = recipe;
  const dims = { ...bodyDims(female, kindOfBuild), loose: recipe.loose || 0, hem: recipe.hem };
  const body = `${female}|${kindOfBuild}|${far}`;
  const piece = (name, make) => {
    const key = `${name}|${body}`;
    let p = pieces.get(key);
    if (!p) {
      const sh = new Shape();
      make(sh);
      pieces.set(key, (p = sh.pack()));
    }
    return p;
  };
  const list = [
    piece(`upper|${kind}|${cut}|${sleeve}`, (sh) => upper(sh, dims, recipe, far)),
    piece('neck', (sh) => neck(sh, dims, far)),
    piece(`legs|${kind}|${cut}|${jeans}|${socks}`, (sh) => legs(sh, dims, recipe, far)),
    piece(`shoes|${type}|${cut === 'long'}|${kind === 'police' || kind === 'swat'}`, (sh) => shoes(sh, dims, recipe, far)),
    piece(`trim|${kind}|${cut}|${jeans}`, (sh) => trimmings(sh, dims, recipe, far)),
  ];
  if (cut === 'skirt') list.push(piece(`skirt|${kind}`, (sh) => skirt(sh, dims, recipe, far)));
  for (const name of extras) {
    if (far && ['watch', 'whistle', 'necklace', 'radio'].includes(name)) continue;
    list.push(piece(`${name}|${kind}|${cut}`, (sh) => EXTRAS[name](sh, dims, recipe, far)));
  }
  return list.filter((p) => p.index.length);
}

const cache = new Map();
const CACHED = 128; // room for the street's whole cast and every outfit

// The near shape and a lighter one for people some way off, in one buffer
export function bodyGeometry(recipe) {
  const key = Object.values(recipe).join('|');
  let geometry = cache.get(key);
  if (geometry) cache.delete(key);
  else geometry = join(build(recipe, false), build(recipe, true));
  cache.set(key, geometry);
  if (cache.size > CACHED) {
    // Anyone still wearing the oldest shape simply uploads it again
    const [oldest, old] = cache.entries().next().value;
    cache.delete(oldest);
    old.dispose();
  }
  return geometry;
}

// ---------------------------------------------------------------------------------------------------------------
// Printed cloth: one small mask texture, a different print in each channel
let pattern = null;
export function patternTexture() {
  if (pattern) return pattern;
  const N = 128;
  const data = new Uint8Array(N * N * 4);
  const wrap = (d) => d - Math.round(d);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      let flower = 0;
      for (const [cu, cv, size] of [[0.2, 0.22, 0.17], [0.7, 0.62, 0.19], [0.74, 0.1, 0.1], [0.22, 0.72, 0.11]]) {
        const dx = wrap(u - cu);
        const dy = wrap(v - cv);
        const r = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx);
        if (r < size * (0.55 + 0.45 * Math.abs(Math.cos(a * 2.5))) && r > size * 0.2) flower = 255;
        if (r < size * 0.09) flower = 180;
      }
      let palm = 0;
      for (const [cu, cv, size, turn] of [[0.3, 0.3, 0.27, 0], [0.8, 0.78, 0.24, 2.2]]) {
        const dx = wrap(u - cu);
        const dy = wrap(v - cv);
        for (let leaf = 0; leaf < 5; leaf++) {
          const a = turn + (leaf / 5) * Math.PI * 2;
          const along = (dx * Math.cos(a) + dy * Math.sin(a)) / size;
          const off = (-dx * Math.sin(a) + dy * Math.cos(a)) / size + 0.22 * along * along;
          if (along > 0 && along < 1 && Math.abs(off) < 0.17 * Math.sin(along * Math.PI) && (Math.abs(off) < 0.03 || (along * 11) % 1 > 0.3)) palm = 255;
        }
      }
      const check = ((u * 4) % 1 < 0.42 ? 95 : 0) + ((v * 4) % 1 < 0.42 ? 95 : 0) + ((u * 4 + 0.7) % 1 < 0.08 || (v * 4 + 0.7) % 1 < 0.08 ? 60 : 0);
      const stripe = (v * 6) % 1 < 0.42 ? 255 : 0;
      data.set([flower, palm, check, stripe], (y * N + x) * 4);
    }
  }
  pattern = new THREE.DataTexture(data, N, N);
  pattern.wrapS = pattern.wrapT = THREE.RepeatWrapping;
  pattern.magFilter = THREE.LinearFilter;
  pattern.minFilter = THREE.LinearMipmapLinearFilter;
  pattern.generateMipmaps = true;
  pattern.needsUpdate = true;
  return pattern;
}

// One tiling texture of cloth heights: knit in red, twill in green, leather grain in blue, soft creases in alpha
let weave = null;
export function weaveTexture() {
  if (weave) return weave;
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  const rand = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  // value noise on a lattice of nx by ny cells that wraps
  const noise = (u, v, nx, ny) => {
    const x = u * nx, y = v * ny;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = ease(x - x0), fy = ease(y - y0);
    const at = (i, j) => rand((i % nx) + nx, (j % ny) + ny * 7);
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const rib = Math.abs(Math.sin(Math.PI * u * 40));
      const knit = 0.7 * rib + 0.3 * Math.abs(Math.sin(Math.PI * (v * 56 + Math.abs(((u * 40) % 1) - 0.5) * 1.4)));
      const twill = 0.65 * (0.5 + 0.5 * Math.sin(Math.PI * 2 * (u + v) * 44)) + 0.35 * noise(u, v, 128, 24);
      const grain = 0.65 * noise(u, v, 40, 40) + 0.35 * noise(u, v, 96, 96);
      // creases: long, mostly level ridges, only here and there
      const ridge = (n) => (1 - Math.abs(2 * n - 1)) ** 2;
      const fold = ridge(noise(u + 0.08 * noise(u, v, 3, 3), v + 0.07 * noise(u, v, 4, 4), 3, 8)) * ease((noise(u, v, 3, 4) - 0.42) * 2.6);
      data.set([knit, twill, grain, fold].map((t) => Math.round(clamp01(t) * 255)), (y * N + x) * 4);
    }
  }
  weave = new THREE.DataTexture(data, N, N);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.magFilter = THREE.LinearFilter;
  weave.minFilter = THREE.LinearMipmapLinearFilter;
  weave.generateMipmaps = true;
  weave.anisotropy = 4;
  weave.needsUpdate = true;
  return weave;
}

export const PRINTS = { flowers: [1, 0, 0, 0], palms: [0, 1, 0, 0], checks: [0, 0, 1, 0], stripes: [0, 0, 0, 1] };

// People keep a little light of their own after dark, or dark skin, hair and clothes turn into black cut-outs.
// (uCityNight is declared by NightLight.js)
// A person lights their own night: a warm neon side and a cool sky side. The scene's violet fill and moonlight
// (CITY_PERSON skips the latter) washed skin and cloth into ghosts. Both lights are set from the eye, not the
// map: a fixed direction left everybody looking west as a black cut-out
export const NIGHT_FILL = `#define CITY_PERSON
      if (uCityNight[ 0 ] > 0.3) {
        float lamp = saturate(dot(normal, vec3(0.62, 0.22, 0.75)) * 0.7 + 0.3);
        float sky = saturate(dot(normal, vec3(-0.7, 0.57, 0.43)) * 0.6 + 0.4);
        float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        vec3 neon = vec3(1.08, 0.76, 0.52) * (lamp * lamp) + vec3(0.1, 0.18, 0.44) * sky + 0.05;
        vec3 surface = max(outgoingLight - totalEmissiveRadiance, 0.0); // max also drops a NaN before bloom can spread it
        // the 0.012 and the thin cool edge keep black cloth and dark skin apart from a dark street
        vec3 lit = (diffuseColor.rgb + 0.012) * neon + vec3(0.012, 0.022, 0.055) * (edge * edge * sky) + surface * 0.12;
        lit *= 1.0 - 0.24 * dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); // white cloth under a lamp, not a lamp itself
        outgoingLight = mix(totalEmissiveRadiance + surface, totalEmissiveRadiance + lit, smoothstep(0.3, 1.0, uCityNight[ 0 ]));
      }
      #include <opaque_fragment>`;

// The one material a person's body wears: a small table of colours and surfaces, picked per vertex.
// A surface is [roughness, metalness, weave (0 none, 1 knit, 2 twill, 3 linen, 4 grain), depth of creases]
export class ClothMaterial extends THREE.MeshStandardMaterial {
  constructor() {
    super({ envMapIntensity: 0.55 });
    this.palette = Array.from({ length: SLOTS }, () => new THREE.Color());
    this.surface = Array.from({ length: SLOTS }, () => new THREE.Vector4(0.9, 0, 0, 0));
    this.print = new THREE.Vector4(0, 0, 0, 0);
  }

  copy(source) {
    super.copy(source);
    this.palette.forEach((c, i) => c.copy(source.palette[i]));
    this.surface.forEach((v, i) => v.copy(source.surface[i]));
    this.print.copy(source.print);
    return this;
  }

  customProgramCacheKey() {
    return 'cloth';
  }

  onBeforeCompile(shader) {
    Object.assign(shader.uniforms, { uPal: { value: this.palette }, uSurf: { value: this.surface }, uPrint: { value: this.print }, uPattern: { value: patternTexture() }, uWeave: { value: weaveTexture() } });
    const varyings = 'varying float vArm;\nvarying vec3 vRest;\nvarying vec3 vCloth;\nvarying vec3 vInk;\nvarying vec4 vSurf;\nvarying vec2 vPatUv;\nvarying vec4 vMask;\nvarying vec4 vWeave;\n';
    shader.vertexShader = `attribute vec2 paint;\nattribute vec2 patUv;\nuniform vec3 uPal[${SLOTS}];\nuniform vec4 uSurf[${SLOTS}];\nuniform vec4 uPrint;\n${varyings}${shader.vertexShader.replace(
      '#include <color_vertex>',
      `#include <color_vertex>
      vRest = position;
      #ifdef USE_SKINNING
      vArm = step(${B.armL - 0.5}, skinIndex.x) * step(skinIndex.x, ${B.thumbR + 0.5});
      #endif
      int cloth = int(paint.x + 0.5);
      vCloth = uPal[cloth] * (paint.y / 255.0);
      vInk = uPal[${S.accent}] * (paint.y / 255.0);
      vMask = cloth == ${S.top} ? uPrint : vec4(0.0);
      vSurf = uSurf[cloth];
      vWeave = step(abs(vec4(vSurf.z) - vec4(1.0, 2.0, 3.0, 4.0)), vec4(0.5));
      vPatUv = patUv;`
    )}`;
    shader.fragmentShader = `uniform sampler2D uPattern;\nuniform sampler2D uWeave;\n${varyings}${shader.fragmentShader
      .replace('#include <color_fragment>', `diffuseColor.rgb *= mix(vCloth, vInk, clamp(dot(texture2D(uPattern, vPatUv * 1.4), vMask), 0.0, 1.0));
      vec4 cloth = texture2D(uWeave, vPatUv);
      vec4 slub = texture2D(uWeave, vPatUv * vec2(1.3, 0.8));
      float thread = dot(vWeave, vec4(cloth.r, cloth.g, 0.5 * (slub.r + slub.g), cloth.b));
      float woven = dot(vWeave, vec4(1.0));
      // where garments bunch: elbows, knees, ankles, the waist, the crotch and under the arms
      vec3 q = vRest;
      float ax = abs(q.x);
      #define NEAR(v, at, w) max(0.0, 1.0 - pow(((v) - (at)) / (w), 2.0))
      float level = max(max(NEAR(q.y, 1.19, 0.085) * vArm, NEAR(q.y, 0.49, 0.075)), max(NEAR(q.y, 0.14, 0.065), 0.55 * NEAR(q.y, 1.08, 0.06) * (1.0 - vArm)));
      float slant = max(NEAR(q.y, 0.85, 0.065) * NEAR(q.x, 0.0, 0.12) * step(0.0, q.z), 0.7 * NEAR(q.y, 1.36, 0.08) * NEAR(ax, 0.14, 0.06));
      // bent round the limb so they never run as even rings, and gone before they can shimmer
      float wander = 2.2 * sin(q.x * 29.0 + q.z * 37.0) + 1.3 * sin(q.z * 53.0 - q.x * 17.0);
      float ridge = level * sin(q.y * 105.0 + wander) + slant * sin((q.y - ax * 0.8) * 130.0 + wander);
      ridge *= vSurf.w * (0.65 + 0.35 * sin(q.x * 41.0 - q.z * 23.0 + q.y * 19.0)) * (1.0 - smoothstep(6.0, 11.0, length(vViewPosition)));
      // height in metres: threads, then creases
      // threads stand up only from close by: further off their slope breaks into blocks
      float relief = (thread - 0.5) * dot(vWeave, vec4(0.00022, 0.0003, 0.00035, 0.0008)) * (1.0 - smoothstep(1.8, 3.6, length(vViewPosition))) + vSurf.w * cloth.a * 0.0018 + ridge * 0.0022;
      diffuseColor.rgb *= 1.0 + 0.14 * clamp(ridge, -0.8, 0.25);
      diffuseColor.rgb *= 1.0 + woven * (thread - 0.55) * dot(vWeave, vec4(0.045, 0.08, 0.11, 0.16));
      diffuseColor.rgb *= 1.0 + vWeave.y * (texture2D(uWeave, vPatUv * 0.23).b - 0.5) * 0.24;
      diffuseColor.rgb *= 1.0 - vSurf.w * (cloth.a - 0.12) * 0.16;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 across = dFdx(-vViewPosition), down = dFdy(-vViewPosition);
      vec3 r1 = cross(down, normal), r2 = cross(normal, across);
      float det = dot(across, r1);
      if ((woven > 0.5 || vSurf.w > 0.0) && det != 0.0) normal = normalize(abs(det) * normal - sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2));`)
      // cloth has a soft fuzz that catches the light at its edges instead of a hard shine
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * woven * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * 0.22;
      ${NIGHT_FILL}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')}`;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// What each kind of clothing is made of
export const KINDS = {
  tee: { loose: 0.75, sleeve: 'short', neck: 'crew', hem: 0.962 },
  shirt: { loose: 0.9, sleeve: 'short', neck: 'camp', hem: 0.952, placket: true, pocket: 1, open: 'v', under: 'skin' },
  polo: { sleeve: 'short', neck: 'polo', hem: 1.045, belt: true, placket: 'short', cuff: S.shirt },
  blazer: { loose: 0.5, sleeve: 'long', neck: 'lapels', hem: 0.915, open: 'deep', flaps: true },
  denim: { loose: 0.7, sleeve: 'long', neck: 'point', hem: 1.0, placket: 'metal', pocket: 2, open: 'v', ribs: true },
  bomber: { loose: 1, sleeve: 'long', neck: 'stand', hem: 0.995, zip: S.dark, ribs: true, cuff: S.shirt },
  track: { loose: 0.8, sleeve: 'long', neck: 'stand', hem: 0.985, zip: S.light, ribs: true, cuff: S.accent, piping: true, legStripe: S.accent },
  courier: { loose: 0.7, sleeve: 'long', neck: 'stand', hem: 0.975, zip: S.accent, ribs: true, cuff: S.dark, yoke: S.shirt, sleeveStripe: S.accent, belt: true },
  leather: { sleeve: 'long', neck: 'lapels', hem: 0.985, open: 'slim', zip: S.metal, belt: S.dark },
  dress: { sleeve: 'cap', neck: 'scoop', hem: 1.04, sash: true },
  skirttop: { sleeve: 'short', neck: 'crew', hem: 1.045, belt: true },
  blouse: { sleeve: 'long', neck: 'point', hem: 1.045, placket: true, open: 'v', under: 'skin', belt: true, cuff: S.top },
  tank: { sleeve: 'none', neck: 'none', hem: 0.965 },
  overalls: { sleeve: 'short', neck: 'crew', hem: 1.045 },
  suit: { loose: 0.4, sleeve: 'long', neck: 'lapels', hem: 0.915, open: 'slim', tie: S.accent, flaps: true, cuff: S.shirt },
  tuxedo: { loose: 0.35, sleeve: 'long', neck: 'lapels', hem: 0.915, open: 'deep', bow: true, satin: true, flaps: true, cuff: S.shirt },
  sport: { loose: 0.6, sleeve: 'short', neck: 'crew', hem: 0.978, panels: true, legStripe: S.accent, sleeveStripe: S.accent, socks: true },
  cook: { loose: 0.8, sleeve: 'rolled', neck: 'stand', hem: 0.96, double: true },
  postman: { sleeve: 'short', neck: 'point', hem: 1.045, placket: true, pocket: 2, belt: true, legStripe: S.accent },
  builder: { sleeve: 'short', neck: 'none', hem: 1.045, sleeveSlot: S.shirt },
  police: { sleeve: 'short', neck: 'point', hem: 1.045, placket: true, pocket: 2, tie: S.legs, belt: S.dark, pocketSlot: S.top, legStripe: S.dark },
  swat: { sleeve: 'long', neck: 'stand', hem: 1.045, belt: S.dark, gloves: true, cuff: S.dark },
};

// Things a kind of clothing always comes with
const COMES_WITH = { overalls: ['bib'], builder: ['vest'], cook: ['apron'], postman: ['satchel'], police: ['police', 'radio'], swat: ['swat'], courier: ['radio'] };

export function recipeFor(kind, { female = false, build = 'average', legs = 'long', shoes: type = 'trainers', extras = [], jeans = false, sleeve } = {}) {
  const k = KINDS[kind] || KINDS.tee;
  const skirted = kind === 'dress' || legs === 'skirt';
  return {
    ...k,
    kind,
    female,
    build,
    legs: skirted ? 'skirt' : legs,
    shoes: type,
    jeans: jeans && legs === 'long',
    sleeve: sleeve || k.sleeve,
    socks: !!k.socks || (legs === 'shorts' && type !== 'sandals'),
    crease: kind === 'suit' || kind === 'tuxedo' || (kind === 'blazer' && !jeans),
    extras: [...new Set([...(COMES_WITH[kind] || []), ...extras])].sort(),
  };
}
