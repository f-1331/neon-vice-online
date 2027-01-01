import * as THREE from 'three';
import { CITY_PLACES, CONTAINERS, COTTAGES, FAIR_STALLS, STALLS, TENTS, TURBINES } from '../config/cityPlaces.js';
import { buildPalm, buildTree, rnd } from './CityHouses.js';
import { Sculptor } from './Sculptor.js';

const WHITE = '#f4eee2';
const WOOD = '#8a6444';
const DARK = '#4a3a2c';
const STEEL = '#8d989e';
const BRIGHT = ['#e4572e', '#2e9cca', '#f6ae2d', '#7cb518', '#d65db1', '#2a9d8f'];
const TAU = Math.PI * 2;

const ground = (s, w, d, color, y = 0.05, x = 0, z = 0) => s.add('box', x, y / 2, z, w, y, d, color);
const water = (s, shape, x, z, w, d, y = 0.12) => s.add(shape, x, y, z, w, 1, d, '#2fb1c6', { kind: 'glass', lit: 0.05 });
const lights = (s, x0, z0, x1, z1, y, n) => {
  const at = (i) => [x0 + ((x1 - x0) * i) / n, y - Math.sin((i / n) * Math.PI) * 0.8, z0 + ((z1 - z0) * i) / n];
  const span = Math.hypot(x1 - x0, z1 - z0) / n;
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  for (let i = 0; i <= n; i++) {
    const [x, h, z] = at(i);
    s.add('ball', x, h, z, 0.26, 0.26, 0.26, ['#ffd98a', '#ff8ab0', '#8ae6ff'][i % 3], { kind: 'glow' });
    if (i === n) break;
    const [nx, nh, nz] = at(i + 1);
    s.add('slab', (x + nx) / 2, (h + nh) / 2 + 0.12, (z + nz) / 2, Math.hypot(span, nh - h), 0.03, 0.03, '#2b2b33', { ry, rz: Math.atan2(nh - h, span), near: true });
  }
};
const fence = (s, x0, z0, x1, z1, color = WHITE, h = 1.1) => {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  for (const y of [0.45, 0.85]) s.add('slab', (x0 + x1) / 2, h * y, (z0 + z1) / 2, len, 0.12, 0.08, color, { ry });
  const n = Math.round(len / 3);
  for (let i = 0; i <= n; i++) s.add('box', x0 + ((x1 - x0) * i) / n, h / 2, z0 + ((z1 - z0) * i) / n, 0.14, h, 0.14, color);
};
const bench = (s, x, z, ry = 0) => {
  s.add('slab', x, 0.5, z, 2, 0.1, 0.55, WOOD, { ry });
  s.add('slab', x - Math.sin(ry) * 0.26, 0.85, z - Math.cos(ry) * 0.26, 2, 0.5, 0.08, WOOD, { ry });
  s.add('box', x, 0.24, z, 1.6, 0.46, 0.3, '#444a4e', { ry });
};
const stall = (s, x, z, i, goods = BRIGHT) => {
  const c = BRIGHT[i % 6];
  s.add('box', x, 0.55, z, 5, 1.1, 1.6, WOOD);
  for (const [a, b] of [[-2.4, -1.4], [2.4, -1.4], [-2.4, 1.4], [2.4, 1.4]]) s.add('post', x + a, 1.5, z + b, 0.12, 3, 0.12, '#e9e2d4');
  for (let j = 0; j < 8; j++) s.add('slab', x - 2.45 + j * 0.7, 3.1, z, 0.7, 0.1, 3.8, j % 2 ? '#fbf6ea' : c);
  for (let j = 0; j < 7; j++) s.add('blob', x - 2 + j * 0.66, 1.25, z + (j % 2) * 0.4 - 0.2, 0.55, 0.42, 0.55, goods[(i + j) % goods.length]);
  s.add('slab', x, 1.11, z, 5.16, 0.06, 1.74, '#9a7450', N);
  for (const e of [-1, 1]) {
    for (let j = 0; j < 8; j++) s.add('nut', x - 2.45 + j * 0.7, 2.99, z + e * 1.88, 0.66, 0.3, 0.05, j % 2 ? '#fbf6ea' : c, N);
    for (let j = -2; j <= 2; j++) s.add('pane', x + j, 0.54, z + e * 0.806, 0.04, 1.08, 1, '#6b4a30', N);
  }
  s.add('pane', x + 1.5, 0.7, z + 0.812, 0.8, 0.44, 1, '#fbf6ea', N);
  for (const y of [0.78, 0.66]) s.add('pane', x + 1.5, y, z + 0.818, 0.56, 0.05, 1, '#4b5458', N);
};
const hut = (s, x, z, w, d, h, wall, roof, ry = 0) => {
  s.add('box', x, h / 2, z, w, h, d, wall, { ry });
  s.add('gable', x, h + w * 0.13, z, w + 1, w * 0.26, d + 1, roof, { ry });
  const f = (u, y, sw, sh, c, opt, out = 0.12) => s.add('pane', x + Math.sin(ry) * (d / 2 + out) + Math.cos(ry) * u, y, z + Math.cos(ry) * (d / 2 + out) - Math.sin(ry) * u, sw, sh, 1, c, { ry, ...opt });
  f(0, 1.2, 1.3, 2.3, DARK);
  for (const u of [-w * 0.3, w * 0.3]) {
    f(u, h * 0.55, 1.7, 1.5, WHITE);
    f(u, h * 0.55, 1.4, 1.2, '#2f5870', { kind: 'glass', lit: 0.8 }, 0.2);
  }
};

// ---- small furniture shared by the places; 'near' things are only drawn from close by ----
const N = { near: true };
const GLOW = { kind: 'glow', near: true };

// Adds shapes in the frame of one object standing at (x, z) and turned by ry
const frame = (s, x, z, ry = 0) => {
  const c = Math.cos(ry);
  const n = Math.sin(ry);
  return (shape, u, y, v, w, h, d, color, o = {}) =>
    s.add(shape, x + u * c + v * n, y, z - u * n + v * c, w, h, d, color, { ...o, ry: ry + (o.ry || 0) });
};
// Sign writing: a 5-row letter font, one flat strip per run of dots, readable from both sides
const FONT = {
  A: '75755', B: '65656', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755', I: '72227', K: '55655', L: '44447',
  O: '75557', P: '75744', R: '75765', S: '74717', T: '72222', U: '55557', V: '55552', X: '55255', Y: '55222',
};
// Three dots cannot tell these from an H, so they get five
const WIDE = { M: [17, 27, 21, 17, 17], N: [17, 25, 21, 19, 17], W: [17, 17, 21, 27, 17] };
const glyph = (ch) => (WIDE[ch] ? [5, WIDE[ch]] : [3, [...(FONT[ch] || '00000')].map(Number)]);
const write = (f, text, y, v, width, h = 0.6, color = '#fff3cf') => {
  const glyphs = [...text].map(glyph);
  const dots = glyphs.reduce((n, [w]) => n + w + 1, -1);
  const c = Math.min(h / 5, width / dots);
  for (const side of [-1, 1]) {
    let left = -dots / 2;
    for (const [w, rows] of glyphs) {
      rows.forEach((bits, row) => {
        for (let at = 0, len = 0; at <= w; at++) {
          if (at < w && bits & (1 << (w - 1 - at))) len++;
          else if (len) {
            f('pane', (left + at - len / 2) * c * side, y + (2 - row) * c, side * v, len * c, c, 1, color, { ry: side > 0 ? 0 : Math.PI, ...GLOW });
            len = 0;
          }
        }
      });
      left += w + 1;
    }
  }
};
// A name board that stands by itself above a roof or an awning
const board = (s, x, y, z, text, w, color, h = 0.45) => {
  s.add('slab', x, y, z, w, h + 0.3, 0.12, color, N);
  write(frame(s, x, z), text, y, 0.08, w - 0.3, h);
};
// Entrance arch; the way through is left clear
const gates = [];
const gate = (s, x, z, ry, span, text, color, trim = WHITE) => {
  gates.push([s.x + x, s.z + z]);
  const f = frame(s, x, z, ry);
  for (const e of [-1, 1]) {
    const u = (e * span) / 2;
    f('box', u, 0.4, 0, 1.2, 0.8, 1.2, STEEL);
    f('box', u, 2.9, 0, 0.7, 5.8, 0.7, color);
    f('cone', u, 6.4, 0, 1.2, 1.2, 1.2, trim, N);
    f('post', u, 7.7, 0, 0.1, 1.6, 0.1, STEEL, N);
    f('slab', u + 0.55, 8.2, 0, 1, 0.6, 0.06, BRIGHT[e > 0 ? 0 : 2], N);
  }
  f('slab', 0, 4.5, 0, span - 0.7, 0.3, 0.4, trim);
  f('slab', 0, 5.35, 0, span - 0.7, 1.3, 0.3, color);
  f('slab', 0, 6.08, 0, span - 0.7, 0.16, 0.44, trim);
  write(f, text, 5.35, 0.19, span - 1.2, 0.95);
  for (let i = 1; i < 8; i++) f('box', -span / 2 + (i * span) / 8, 4.26, 0, 0.18, 0.18, 0.18, '#ffd98a', GLOW);
};
const lamp = (s, x, z, h = 3.6) => {
  s.add('post', x, h / 2, z, 0.14, h, 0.14, '#3d4a52', N);
  s.add('box', x, h + 0.2, z, 0.34, 0.4, 0.34, '#ffe2a6', GLOW);
  s.add('cone', x, h + 0.55, z, 0.6, 0.35, 0.6, '#3d4a52', N);
};
const sign = (s, x, z, ry, color = '#2a6f6a', w = 2.6, text = 'INFO') => {
  const f = frame(s, x, z, ry);
  for (const e of [-1, 1]) f('post', e * (w / 2 - 0.15), 1, 0, 0.1, 2, 0.1, DARK, N);
  f('slab', 0, 1.8, 0, w, 0.9, 0.12, color, N);
  write(f, text, 1.8, 0.09, w - 0.3, 0.5);
};
const flowers = (s, x, z, w, d, seed = 1) => {
  s.add('box', x, 0.14, z, w, 0.28, d, '#b9ad9a', N);
  s.add('box', x, 0.2, z, w - 0.3, 0.3, d - 0.3, '#5f9a3e', { near: true, leaf: true });
  const n = Math.min(24, Math.round(w * d * 0.9));
  for (let i = 0; i < n; i++) {
    const u = (rnd(i, seed) - 0.5) * (w - 0.8);
    const v = (rnd(i, seed + 7) - 0.5) * (d - 0.8);
    s.add('bloom', x + u, 0.4 + rnd(i, seed + 13) * 0.1, z + v, 0.34, 0.3, 0.34, BRIGHT[(Math.floor(i / 3) + seed) % 5], { near: true, rx: 0.35, ry: i * 2.4 });
    if (i % 3 === 0) s.add('tuft', x + u, 0.36, z + v, 0.6, 0.4, 0.6, '#4c9446', { near: true, ry: i });
  }
};
const hedge = (s, x, z, w, d, h = 0.9) => s.hedge(x, z, w, d, h, '#56a24c', { near: true });
const palm = (s, x, z, h = 6, seed = 1) => buildPalm(s, x, z, h, rnd(seed) * TAU);
const table = (s, x, z, i = 0) => {
  s.add('post', x, 1.3, z, 0.09, 2.6, 0.09, WHITE, N);
  s.add('cone', x, 2.75, z, 2.6, 0.7, 2.6, BRIGHT[i % 6], N);
  s.add('cyl', x, 0.75, z, 1.3, 0.08, 1.3, WOOD, N);
  // foot, parasol finial and ribs, then chairs with legs and a slatted back
  s.add('cyl', x, 0.05, z, 0.7, 0.1, 0.7, STEEL, N);
  s.add('nut', x, 3.16, z, 0.16, 0.24, 0.16, '#d8b45a', N);
  for (let k = 0; k < 4; k++) s.add('slab', x, 2.42, z, 2.5, 0.03, 0.04, WHITE, { near: true, ry: k * 0.785 });
  for (const e of [-1, 1]) {
    for (const a of [-0.19, 0.19]) for (const b of [-0.19, 0.19]) s.add('slab', x + e + a, 0.22, z + b, 0.05, 0.44, 0.05, DARK, N);
    s.add('slab', x + e, 0.47, z, 0.47, 0.06, 0.47, WOOD, N);
    for (const b of [-0.2, 0.2]) s.add('slab', x + e * 1.22, 0.76, z + b, 0.05, 0.54, 0.05, DARK, N);
    for (const y of [0.76, 0.96]) s.add('slab', x + e * 1.22, y, z, 0.04, 0.12, 0.45, WOOD, N);
    s.add('stick', x + e * 0.28, 0.87, z + e * 0.15, 0.11, 0.16, 0.11, BRIGHT[(i + 2) % 6], N);
  }
};
const picnic = (s, x, z, ry = 0) => {
  const f = frame(s, x, z, ry);
  // planks with gaps, A-shaped legs and bolt heads
  for (const v of [-0.33, 0, 0.33]) f('slab', 0, 0.78, v, 2.2, 0.08, 0.3, v ? WOOD : '#9a7450', N);
  for (const e of [-1, 1]) {
    for (const v of [-0.09, 0.09]) f('slab', 0, 0.45, e * (0.85 + v), 2.2, 0.06, 0.16, WOOD, N);
    for (const v of [-1, 1]) f('slab', e * 0.8, 0.37, v * 0.5, 0.11, 0.84, 0.12, DARK, { rx: -v * 0.42, near: true });
    f('slab', e * 0.8, 0.4, 0, 0.11, 0.09, 1.9, DARK, N);
    for (const v of [-0.33, 0.33]) f('nut', e * 0.8, 0.825, v, 0.05, 0.03, 0.05, STEEL, N);
  }
};
const crate = (s, x, z, i = 0, y = 0, fruit = BRIGHT[i % 6]) => {
  s.add('box', x, y + 0.3, z, 0.8, 0.6, 0.8, i % 2 ? '#a9835c' : WOOD, { near: true, ry: rnd(i, 81) * 0.5 });
  for (const e of [-1, 1]) s.add('blob', x + e * 0.17, y + 0.66, z + e * 0.08, 0.38, 0.3, 0.38, fruit, { near: true, leaf: false });
};
const barrel = (s, x, z, color = WOOD) => {
  s.add('cyl', x, 0.55, z, 0.8, 1.1, 0.8, color, N);
  for (const y of [0.3, 0.85]) s.add('cyl', x, y, z, 0.85, 0.08, 0.85, '#444a4e', N);
};
const bin = (s, x, z) => {
  s.add('cyl', x, 0.5, z, 0.6, 1, 0.6, '#2a6f6a', N);
  s.add('dome', x, 1, z, 0.68, 0.35, 0.68, '#444a4e', N);
  for (const y of [0.12, 0.92]) s.add('cyl', x, y, z, 0.64, 0.07, 0.64, '#444a4e', N);
  s.add('pane', x, 0.62, z + 0.31, 0.24, 0.24, 1, WHITE, N);
  s.add('nut', x, 1.22, z, 0.12, 0.1, 0.12, STEEL, N);
};
const bike = (s, x, z, ry, color) => {
  const f = frame(s, x, z, ry);
  for (const u of [-0.55, 0.55]) f('tyre', u, 0.34, 0, 0.66, 0.66, 0.66, '#2b2b33', N);
  f('slab', 0, 0.55, 0.06, 1, 0.07, 0.05, color, N);
  f('slab', -0.3, 0.68, 0.06, 0.07, 0.5, 0.05, color, { rz: -0.4, near: true });
  f('slab', 0.42, 0.72, 0.06, 0.07, 0.6, 0.05, color, { rz: 0.35, near: true });
  f('slab', -0.42, 0.93, 0.02, 0.3, 0.08, 0.14, '#2b2b33', N);
  for (const u of [-0.55, 0.55]) for (const rz of [0.35, -0.95, 1.9]) f('pane', u, 0.34, 0.035, 0.6, 0.018, 1, '#d9dee0', { rz, near: true });
  f('cyl', -0.02, 0.4, 0.06, 0.2, 0.05, 0.2, STEEL, { rx: Math.PI / 2, near: true });
  f('slab', -0.02, 0.3, 0.12, 0.12, 0.04, 0.09, '#2b2b33', N);
  f('slab', 0.32, 1.02, 0, 0.07, 0.07, 0.5, '#2b2b33', N);
};
const bikes = (s, x, z, n, ry = 0) => {
  const f = frame(s, x, z, ry);
  f('slab', 0, 0.5, -0.5, n * 0.7, 0.08, 0.08, STEEL, N);
  for (let i = 0; i < n; i++) bike(s, x + Math.cos(ry) * (i - (n - 1) / 2) * 0.7, z - Math.sin(ry) * (i - (n - 1) / 2) * 0.7, ry + Math.PI / 2, BRIGHT[i % 6]);
};
const booth = (s, x, z, ry, color) => {
  const f = frame(s, x, z, ry);
  f('box', 0, 1.3, 0, 2.2, 2.6, 1.8, color);
  f('hip', 0, 3.1, 0, 2.8, 1, 2.4, '#d9483b');
  f('pane', 0, 1.65, 0.93, 1.3, 0.9, 1, '#2f5870', { kind: 'glass', lit: 0.9, near: true });
  f('slab', 0, 1.15, 1.02, 1.6, 0.1, 0.25, WHITE, N);
  write(f, 'TICKETS', 2.3, 0.95, 1.9, 0.4);
  // eaves board, window frame and mullion, a side door with its knob, a finial
  f('slab', 0, 2.62, 0, 2.34, 0.1, 1.94, WHITE, N);
  for (const u of [-0.69, 0, 0.69]) f('slab', u, 1.65, 0.945, 0.06, 0.98, 0.04, WHITE, N);
  f('slab', 0, 2.13, 0.945, 1.44, 0.07, 0.04, WHITE, N);
  f('pane', -1.11, 1.02, -0.1, 0.8, 1.94, 1, '#4b3a2c', { ry: -Math.PI / 2, near: true });
  f('nut', -1.13, 1.05, 0.18, 0.08, 0.08, 0.08, '#d8b45a', N);
  f('nut', 0, 3.72, 0, 0.2, 0.36, 0.2, '#e6b72e', N);
};
const car = (s, x, z, ry, color) => {
  const f = frame(s, x, z, ry);
  f('slab', 0, 0.7, 0, 1.9, 0.6, 4, color);
  f('slab', 0, 1.25, -0.25, 1.7, 0.55, 1.9, color);
  for (const e of [-1, 1]) {
    f('pane', e * 0.87, 1.27, -0.25, 1.6, 0.38, 1, '#27333c', { ry: (e * Math.PI) / 2, near: true });
    f('slab', e * 0.6, 0.75, 2.02, 0.35, 0.18, 0.06, '#fff3cf', GLOW);
    f('slab', e * 0.6, 0.75, -2.02, 0.35, 0.18, 0.06, '#ff4a4a', GLOW);
    for (const v of [-1.3, 1.3]) f('cyl', e * 0.92, 0.38, v, 0.76, 0.3, 0.76, '#23233a', { rz: Math.PI / 2, near: true });
  }
  f('pane', 0, 1.27, 0.72, 1.5, 0.38, 1, '#27333c', N);
};
const boat = (s, x, z, ry, color, y = 0.35) => {
  const f = frame(s, x, z, ry);
  f('slab', 0, y, 0, 1.5, 0.35, 3, color);
  f('gable', 0, y, 2, 0.35, 1.5, 1, color, { rz: Math.PI / 2 });
  for (const e of [-1, 1]) f('slab', e * 0.74, y + 0.25, 0, 0.14, 0.2, 3, WHITE, N);
  for (const v of [-0.6, 0.6]) f('slab', 0, y + 0.22, v, 1.4, 0.08, 0.3, WOOD, N);
};
// Farm animals and birds; 'u' is across the body, 'v' towards the head
export const beast = (s, x, z, ry, body, head, size = 1) => {
  const at = frame(s, x, z, ry);
  const f = (shape, u, y, v, w, h, d, color, o) => at(shape, u * size, y * size, v * size, w * size, h * size, d * size, color, { leaf: false, near: true, ...o });
  const sheep = size < 1;
  const wool = { leaf: sheep }; // the leaf speckle reads as curls on a fleece
  f('egg', 0, 0.95, -0.08, 0.86, 0.82, 1.52, body, wool);
  f('egg', 0, 1, 0.4, 0.74, 0.76, 0.82, body, wool);
  if (sheep) for (const [u, y, v] of [[0, 1.32, -0.3], [0.26, 1.1, -0.58], [-0.26, 1.1, 0], [0, 1.58, 0.93]]) f('egg', u, y, v, 0.44, 0.36, 0.46, body, wool);
  // neck, a long face narrowing to the muzzle, eyes and ears
  f('trunk', 0, 1.2, 0.8, sheep ? 0.36 : 0.44, 0.52, sheep ? 0.38 : 0.48, body, { rx: 0.8 });
  f('egg', 0, 1.39, 1.02, 0.34, 0.36, 0.4, head, { rx: 0.45 });
  f('taper', 0, 1.29, 1.17, 0.3, 0.3, 0.28, head, { rx: Math.PI / 2 + 0.5 });
  f('egg', 0, 1.22, 1.28, 0.24, 0.18, 0.18, sheep ? head : '#d9a58f');
  if (!sheep) f('drop', 0, 1.43, 1.2, 0.26, 0.09, 0.05, body, { ry: -Math.PI / 2, rz: -0.75 }); // blaze
  for (const e of [-1, 1]) {
    f('nut', e * 0.155, 1.43, 1.12, 0.05, 0.06, 0.06, '#d9cdb8');
    f('drop', e * 0.24, 1.46, 0.95, 0.26, 0.07, 0.13, head, { ry: e > 0 ? Math.PI : 0, rz: -0.25 });
    f('nut', e * 0.055, 1.23, 1.37, 0.04, 0.04, 0.03, '#3a2a26');
    if (!sheep) f('cone', e * 0.13, 1.61, 0.96, 0.08, 0.2, 0.08, '#e8ddc4', { rz: -e * 0.6 });
  }
  for (const [a, b] of [[-0.25, -0.5], [0.25, -0.5], [-0.25, 0.46], [0.25, 0.46]]) {
    f('trunk', a, 0.52, b, sheep ? 0.19 : 0.25, 0.52, sheep ? 0.19 : 0.27, sheep ? head : body, { rx: Math.PI }); // thick at the top
    f('stick', a, 0.19, b + 0.01, 0.12, 0.3, 0.12, sheep ? head : body);
    f('slab', a, 0.045, b + 0.03, 0.14, 0.09, 0.17, '#2b2420');
  }
  f('stick', 0, sheep ? 1 : 0.9, -0.83, 0.07, sheep ? 0.25 : 0.6, 0.07, body, { rx: 0.2 });
  if (sheep) return;
  f('tuft', 0, 0.55, -0.9, 0.24, 0.3, 0.24, head, { rx: Math.PI });
  f('egg', 0, 0.56, -0.3, 0.42, 0.26, 0.44, '#e8a39a'); // udder
  // patches: smooth balls sunk into the hide so that only an uneven cap shows
  const patches = [[0.37, 1.04, -0.3, 0.16, 0.42, 0.52], [0.38, 0.86, -0.08, 0.14, 0.26, 0.36], [-0.37, 0.95, 0.04, 0.16, 0.52, 0.6], [0.3, 1.06, 0.45, 0.16, 0.36, 0.34], [0.08, 1.31, -0.34, 0.46, 0.12, 0.46]];
  patches.forEach(([u, y, v, w, h, d], i) => f('egg', u, y, v, w, h, d, head, { rx: w < h ? i * 1.3 : 0 })); // tilted, the flat one on the back would stick up like a fin
};
// Hens by the coop and ducks on the water
export const duck = (s, x, z, ry, color = WHITE, y = 0.3, hen = false) => {
  const at = frame(s, x, z, ry);
  const f = (shape, u, h, v, w, t, d, c, o) => at(shape, u, h, v, w, t, d, c, { leaf: false, near: true, ...o });
  const back = -Math.PI / 2; // a drop's round end forward, its point back
  f('egg', 0, y, 0, 0.42, 0.36, 0.58, color);
  f('trunk', 0, y + 0.19, 0.2, 0.16, 0.24, 0.16, color, { rx: 0.35 });
  f('egg', 0, y + 0.34, 0.27, 0.2, 0.2, 0.22, color);
  f('nut', 0, y + 0.32, 0.43, hen ? 0.07 : 0.14, 0.05, 0.16, '#f08a24');
  for (const e of [-1, 1]) {
    f('slab', e * 0.092, y + 0.37, 0.31, 0.015, 0.035, 0.035, '#14161a');
    f('drop', e * 0.18, y + 0.04, -0.07, 0.46, 0.22, 0.09, hen ? '#c9a06a' : '#cfc7b4', { ry: back, rz: 0.08 });
  }
  if (hen) for (let i = -1; i <= 1; i++) f('drop', i * 0.05, y + 0.18, -0.29, 0.34, 0.11, 0.05, color, { ry: back + i * 0.3, rz: -0.95 });
  else f('drop', 0, y + 0.07, -0.31, 0.24, 0.09, 0.2, color, { ry: back, rz: -0.45 });
  if (!hen) return;
  for (let i = 0; i < 3; i++) f('nut', 0, y + 0.46 - Math.abs(i - 1) * 0.012, 0.22 + i * 0.055, 0.04, 0.09, 0.06, '#d8362f');
  f('nut', 0, y + 0.25, 0.37, 0.035, 0.09, 0.04, '#d8362f');
  for (const e of [-0.09, 0.09]) {
    f('stick', e, y - 0.22, 0.02, 0.035, 0.18, 0.035, '#d99a2b');
    f('nut', e, y - 0.3, 0.07, 0.08, 0.025, 0.16, '#d99a2b');
  }
};
// Long legs: flamingos and herons
export const wader = (s, x, z, ry, color) => {
  const at = frame(s, x, z, ry);
  const f = (shape, u, h, v, w, t, d, c, o) => at(shape, u, h, v, w, t, d, c, { leaf: false, near: true, ...o });
  for (const [u, v] of [[-0.12, 0], [0.12, 0.08]]) {
    f('stick', u, 0.74, v - 0.04, 0.055, 0.56, 0.055, '#c9783a', { rx: -0.14 });
    f('stick', u, 0.24, v - 0.04, 0.045, 0.5, 0.045, '#c9783a', { rx: 0.16 });
    f('nut', u, 0.48, v - 0.08, 0.09, 0.09, 0.09, '#b8662e');
    f('nut', u, 0.03, v + 0.04, 0.16, 0.035, 0.24, '#b8662e');
  }
  f('egg', 0, 1.18, 0, 0.46, 0.44, 0.78, color);
  for (const e of [-1, 1]) f('drop', e * 0.2, 1.23, -0.12, 0.68, 0.28, 0.1, color, { ry: -Math.PI / 2, rz: 0.12 });
  f('drop', 0, 1.17, -0.46, 0.34, 0.12, 0.2, '#c9566f', { ry: -Math.PI / 2, rz: 0.2 });
  // the neck in two bends
  f('stick', 0, 1.47, 0.42, 0.13, 0.42, 0.13, color, { rx: 0.75 });
  f('stick', 0, 1.79, 0.48, 0.1, 0.36, 0.1, color, { rx: -0.35 });
  f('egg', 0, 2, 0.47, 0.19, 0.18, 0.25, color);
  for (const e of [-1, 1]) f('slab', e * 0.09, 2.03, 0.52, 0.012, 0.03, 0.03, '#14161a');
  f('slab', 0, 1.97, 0.65, 0.07, 0.08, 0.16, '#f4eee2', { rx: 0.25 });
  f('nut', 0, 1.91, 0.76, 0.07, 0.07, 0.2, '#2b2b33', { rx: 0.7 });
};
// A pelican resting on a post or a rail at height y
export const pelican = (s, x, z, ry, y = 0) => {
  const at = frame(s, x, z, ry);
  const f = (shape, u, h, v, w, t, d, c, o) => at(shape, u, y + h, v, w, t, d, c, { leaf: false, near: true, ...o });
  f('egg', 0, 0.34, 0, 0.44, 0.44, 0.66, '#d9d2c4');
  for (const e of [-1, 1]) {
    f('drop', e * 0.19, 0.39, -0.1, 0.66, 0.26, 0.1, '#8f8578', { ry: -Math.PI / 2, rz: 0.1 });
    f('nut', e * 0.1, 0.05, 0.08, 0.14, 0.08, 0.24, '#d99a2b');
    f('slab', e * 0.085, 0.84, 0.3, 0.012, 0.03, 0.03, '#14161a');
  }
  f('stick', 0, 0.6, 0.24, 0.13, 0.36, 0.13, '#efe8da', { rx: -0.15 });
  f('egg', 0, 0.82, 0.25, 0.2, 0.19, 0.23, '#efe8da');
  f('drop', 0, 0.34, -0.4, 0.26, 0.08, 0.2, '#6f675c', { ry: -Math.PI / 2, rz: -0.2 });
  f('nut', 0, 0.75, 0.48, 0.09, 0.08, 0.52, '#e8b23a', { rx: 0.32 });
  f('nut', 0, 0.68, 0.43, 0.08, 0.14, 0.38, '#f08a24', { rx: 0.45 });
};
const reeds = (s, x, z, seed) => {
  for (let i = 0; i < 5; i++) {
    const a = rnd(seed, i) * 0.9 - 0.45;
    const u = x + rnd(seed, i + 9) - 0.5;
    const v = z + rnd(seed, i + 19) - 0.5;
    s.add('post', u, 0.75, v, 0.07, 1.5, 0.07, '#6f9a3e', { rz: a * 0.3, near: true });
    if (i % 2) s.add('box', u - a * 0.22, 1.6, v, 0.13, 0.36, 0.13, '#7a4a2a', N);
  }
};
// A low fence round the whole place with a way through the middle of every side
const border = (s, w, d, color, h = 1, gap = 9) => {
  const [x, z] = [w / 2, d / 2];
  for (const e of [-1, 1]) {
    for (const k of [-1, 1]) {
      paling(s, (k * gap) / 2, e * z, k * x, e * z, color, h);
      paling(s, e * x, (k * gap) / 2, e * x, k * z, color, h);
    }
  }
};
const paling = (s, x0, z0, x1, z1, color, h) => {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  s.add('slab', (x0 + x1) / 2, h * 0.78, (z0 + z1) / 2, len, 0.12, 0.08, color, { ry });
  const n = Math.round(len / 2.6);
  for (let i = 0; i <= n; i++) s.add('box', x0 + ((x1 - x0) * i) / n, h / 2, z0 + ((z1 - z0) * i) / n, 0.14, h, 0.14, color, N);
};
const flag = (s, x, z, color, h = 6) => {
  s.add('post', x, h / 2, z, 0.14, h, 0.14, WHITE);
  s.add('slab', x + 0.8, h - 0.5, z, 1.5, 0.9, 0.06, color);
  s.add('ball', x, h + 0.1, z, 0.3, 0.3, 0.3, '#f3c659', N);
};
const bunting = (s, x0, z0, x1, z1, y, n) => {
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    s.add('gable', x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * 0.8 - 0.3, z0 + (z1 - z0) * t, 0.04, 0.55, 0.5, BRIGHT[i % 6], { ry: ry + Math.PI / 2, rz: Math.PI, near: true });
  }
};

const SCENES = {
  windfarm(s, p, spin) {
    ground(s, 5, 190, '#c9b48f', 0.06, -20, 0);
    ground(s, 150, 4, '#c9b48f', 0.06, 0, 30);
    TURBINES.forEach(([x, z], i) => {
      s.add('cyl', x, 0.3, z, 6, 0.6, 6, '#b8b4a8');
      s.add('taper', x, 17, z, 2.2, 34, 2.2, '#f2f4f3', { shade: 0.95 });
      s.add('slab', x, 34.4, z + 0.6, 1.6, 1.7, 4.4, '#e6eae9');
      spin({ x, y: 34.4, z: z + 3, axis: 'z', speed: 0.9 + rnd(i) * 0.5, phase: i, far: 700 }, (r) => {
        r.add('ball', 0, 0, 0, 1.6, 1.6, 1.6, '#d8dedd');
        for (let b = 0; b < 3; b++) {
          const a = (b / 3) * TAU;
          r.add('slab', -Math.sin(a) * 6.8, Math.cos(a) * 6.8, 0, 0.95, 12.4, 0.2, '#f7f9f8', { rz: a });
          r.add('slab', -Math.sin(a) * 12.4, Math.cos(a) * 12.4, 0.02, 0.8, 1.2, 0.22, '#d9483b', { rz: a });
        }
      });
    });
    for (let i = 0; i < 40; i++) s.add('blob', (rnd(i, 1) - 0.5) * 170, 0.3, (rnd(i, 2) - 0.5) * 200, 1.6, 0.9, 1.4, i % 3 ? '#7aa04a' : '#d9c35a');
    TURBINES.forEach(([x, z], i) => {
      ground(s, Math.abs(x + 20), 2, '#bfa882', 0.055, (x - 20) / 2, z);
      s.add('pane', x, 1.7, z + 1.16, 0.9, 2, 1, '#31506e', { rx: -0.018, near: true });
      for (let k = 0; k < 8; k++) s.add('box', x + Math.cos(k * 0.785) * 3.4, 0.3, z + Math.sin(k * 0.785) * 3.4, 0.3, 0.6, 0.3, k % 2 ? '#f6ae2d' : '#23233a', N);
    });
    gate(s, -20, 96, 0, 9, 'WIND FARM', '#2e9cca');
    sign(s, -25, 37, 0.5, '#2a6f6a', 3, 'WINDWARD');
    // Substation
    ground(s, 22, 16, '#a7a39a', 0.08, 40, 55);
    for (const e of [-1, 1]) {
      paling(s, 29, 55 + e * 8, 51, 55 + e * 8, STEEL, 1.8);
      paling(s, 40 + e * 11, 47, 40 + e * 11, 63, STEEL, 1.8);
    }
    for (let i = 0; i < 3; i++) {
      const x = 33 + i * 7;
      s.add('box', x, 1.3, 55, 3.4, 2.6, 4, '#7f8c8d');
      for (let j = 0; j < 5; j++) s.add('slab', x, 1.3, 57.2 + j * 0.001, 3 - j * 0.6, 2 - j * 0.3, 0.1 + j * 0.08, '#667276', N);
      for (const u of [-1, 0, 1]) {
        s.add('post', x + u, 3.3, 55, 0.22, 1.4, 0.22, '#d9dee0', N);
        s.add('cyl', x + u, 3.6, 55, 0.5, 0.12, 0.5, '#b5452f', N);
      }
    }
    // Power line along the cross road
    for (let i = 0; i < 7; i++) {
      const x = -66 + i * 22;
      s.add('post', x, 4, 26, 0.3, 8, 0.3, WOOD);
      s.add('slab', x, 7.7, 26, 0.14, 0.14, 2.4, WOOD, N);
      for (const e of [-1, 1]) if (i < 6) s.add('slab', x + 11, 7.8, 26 + e, 22, 0.04, 0.04, '#2b2b33', N);
    }
    // A spare blade on its cradles, the service truck and the flock that keeps the grass short
    for (const x of [22, 34, 46]) s.add('box', x, 0.6, -52, 1, 1.2, 2.4, '#d99a2b', N);
    s.add('taper', 36, 1.9, -52, 1.6, 30, 0.7, '#f7f9f8', { rz: Math.PI / 2 });
    s.add('slab', 22.6, 1.9, -52, 2.4, 1.3, 0.8, '#d9483b', N);
    car(s, -20.8, -30, 0, '#f6ae2d');
    for (let i = 0; i < 16; i++) beast(s, -8 + rnd(i, 41) * 44, -10 - rnd(i, 42) * 40 + (i % 2) * 4, rnd(i, 43) * TAU, WHITE, '#3a3330', 0.8);
    picnic(s, -30, 40);
    picnic(s, -30, 46);
    bikes(s, -26, 88, 4);
    bin(s, -25, 90);
  },

  telescope(s, p, spin) {
    s.add('cyl', 0, 0.06, -30, 44, 0.12, 44, '#b8ad9c');
    ground(s, 6, 130, '#b8ad9c', 0.06, 0, 30);
    s.add('cyl', 0, 4, -30, 17, 8, 17, WHITE);
    s.add('cyl', 0, 8.2, -30, 18, 0.5, 18, '#c9ced1');
    s.add('dome', 0, 8.4, -30, 17, 17, 17, '#dfe5e8');
    s.add('slab', 0, 13.5, -22.4, 3, 7, 0.6, '#27333c', { rx: -0.5 });
    s.add('cyl', 0, 14.2, -23, 1.8, 6, 1.8, '#f0b93a', { rx: 0.9 });
    s.add('pane', 0, 1.5, -21.3, 3, 3, 1, '#2f5870', { kind: 'glass', lit: 0.9 });
    hut(s, -40, 50, 22, 12, 5, '#e4ddcf', '#5d6470');
    for (const [x, z, o] of [[40, 40, 0], [40, 70, 2]]) {
      s.add('taper', x, 3, z, 5, 6, 5, '#d9dee0');
      spin({ x, y: 7, z, axis: 'y', speed: 0.12, phase: o, far: 500 }, (r) => {
        r.add('dome', 0, 3.2, 1.2, 13, 5, 13, '#f3f6f6', { rx: -2.1 });
        r.add('dome', 0, 3.4, 1.6, 12.4, 4.4, 12.4, '#c9d2d6', { rx: -2.1 });
        r.add('post', 0, 5, 4.4, 0.24, 7, 0.24, STEEL, { rx: 1.05 });
        r.add('ball', 0, 6.6, 7.2, 1, 1, 1, '#d9483b');
      });
    }
    bench(s, 14, -12, 2.6);
    bench(s, -14, -12, -2.6);
    gate(s, 0, 96, 0, 9, 'SKYWATCH', '#3f4f8a', '#f3c659');
    for (let z = -4; z < 92; z += 12) for (const e of [-1, 1]) {
      lamp(s, e * 4.4, z);
      flowers(s, e * 5, z + 6, 1.8, 5, z + 40);
    }
    // Porch of the observatory and its ring of little windows
    for (const e of [-1, 1]) s.add('post', e * 2.4, 1.8, -20.6, 0.4, 3.6, 0.4, '#c9ced1');
    s.add('slab', 0, 3.7, -21, 6, 0.3, 2, '#3f4f8a');
    board(s, 0, 4.3, -20.06, 'SKYWATCH', 4.6, '#3f4f8a');
    for (let i = 1; i < 14; i++) {
      const a = (i / 14) * TAU;
      s.add('pane', Math.sin(a) * 8.6, 5.4, -30 + Math.cos(a) * 8.6, 1.1, 1.5, 1, '#2f5870', { ry: a, kind: 'glass', lit: 0.9 });
    }
    // Planet garden
    s.add('cyl', -24, 0.16, 14, 18, 0.32, 18, '#2f3557');
    s.add('post', -24, 1.4, 14, 0.3, 2.8, 0.3, STEEL);
    s.add('ball', -24, 3.4, 14, 2.4, 2.4, 2.4, '#ffd35a', { kind: 'glow' });
    ['#c9a06a', '#e07b4f', '#3f8fd0', '#c9543f', '#d9b98a', '#8fc9d6'].forEach((c, i) => {
      const a = i * 2.2;
      const [x, z, d] = [-24 + Math.cos(a) * (3 + i), 14 + Math.sin(a) * (3 + i), 0.6 + (i % 3) * 0.35];
      s.add('ring', -24, 0.34, 14, (3 + i) * 2, (3 + i) * 2, 1.5, c, { rx: Math.PI / 2, near: true });
      s.add('post', x, 0.9, z, 0.08, 1.8, 0.08, STEEL, N);
      s.add('ball', x, 2, z, d, d, d, c, N);
    });
    board(s, -24, 0.9, 23.6, 'PLANETS', 4.4, '#3f4f8a');
    for (const x of [-25.8, -22.2]) s.add('post', x, 0.4, 23.6, 0.1, 0.8, 0.1, STEEL, N);
    s.add('ring', -22, 2, 17, 2, 2, 2, '#f3c659', { rx: 1.2, near: true });
    // Telescopes to look through
    for (const [x, z] of [[-10, -8], [-14, -15], [10, -8], [14, -15], [-9, -18], [9, -18]]) {
      for (const k of [0, 2.1, 4.2]) s.add('post', x + Math.cos(k) * 0.3, 0.6, z + Math.sin(k) * 0.3, 0.07, 1.3, 0.07, DARK, { rz: Math.cos(k) * 0.3, rx: -Math.sin(k) * 0.3, near: true });
      s.add('taper', x, 1.45, z, 0.36, 1.5, 0.36, '#e4577e', { rx: 0.9, near: true });
    }
    for (const z of [40, 70]) {
      paling(s, 31, z - 9, 49, z - 9, STEEL, 1.2);
      paling(s, 31, z + 9, 49, z + 9, STEEL, 1.2);
      paling(s, 49, z - 9, 49, z + 9, STEEL, 1.2);
      s.add('box', 46, 0.7, z, 1.2, 1.4, 2.4, '#8d989e', N);
      sign(s, 29, z, -Math.PI / 2, '#3f4f8a');
    }
    sign(s, -8, 40, 0.4, '#3f4f8a');
    sign(s, -15, 8, 1.2, '#3f4f8a');
    bikes(s, 9, 88, 5);
    for (const [x, z] of [[20, -30], [-20, -30], [17, -44], [-17, -44]]) flowers(s, x, z, 3, 3, x + 60);
    picnic(s, 16, 20);
    picnic(s, 16, 27);
    bin(s, 4.4, 2);
  },

  camp(s) {
    ground(s, 160, 4, '#c9b48f');
    TENTS.forEach(([x, z], i) => {
      s.add('gable', x, 1.4, z, 5, 2.8, 5.4, BRIGHT[i % 6], { ry: Math.PI / 2 });
      s.add('gable', x, 1.1, z + 0.25, 3, 2.2, 5.1, '#2b2b33', { ry: Math.PI / 2 });
    });
    s.add('cyl', -5, 0.15, 0, 3.4, 0.3, 3.4, '#8a8580');
    for (let i = 0; i < 4; i++) s.add('post', -5, 0.5, 0, 0.3, 2.2, 0.3, DARK, { rx: 1.2, ry: i * 0.8 });
    s.add('cone', -5, 1.1, 0, 1.1, 1.7, 1.1, '#ff9b38', { kind: 'glow' });
    for (let i = 0; i < 5; i++) s.add('cyl', -5 + Math.cos(i * 1.25) * 5, 0.35, Math.sin(i * 1.25) * 5, 0.7, 2.6, 0.7, WOOD, { rz: Math.PI / 2, ry: i * 1.25 + 1.57 });
    hut(s, 0, 30, 14, 10, 4.2, '#8f6a48', '#4d6b45', Math.PI);
    for (let i = 0; i < 26; i++) {
      const x = (rnd(i, 5) - 0.5) * 168;
      const z = (i % 2 ? 1 : -1) * (48 + rnd(i, 6) * 10);
      s.add('post', x, 1.4, z, 0.5, 2.8, 0.5, DARK);
      for (let j = 0; j < 3; j++) s.add('cone', x, 3.4 + j * 2, z, 5 - j * 1.3, 3.2, 5 - j * 1.3, '#2f6238', { shade: 0.7 });
    }
    for (const e of [-1, 1]) gate(s, e * 84, 0, Math.PI / 2, 8, 'PINE CAMP', '#6b4a2f', '#4d6b45');
    TENTS.forEach(([x, z], i) => {
      const e = z > 0 ? -1 : 1;
      ground(s, 8, 8, '#b9a27a', 0.04, x, z);
      for (const u of [-3.4, 3.4]) s.add('box', x + u, 0.2, z, 0.12, 0.4, 0.12, DARK, N);
      s.add('slab', x + 1.2, 0.18, z + e * 3.8, 0.8, 0.16, 1.9, BRIGHT[(i + 3) % 6], N);
      s.add('box', x - 1.6, 0.45, z + e * 3.6, 0.3, 0.5, 0.3, '#ffd98a', GLOW);
      s.add('box', x - 1.6, 0.1, z + e * 3.6, 0.5, 0.2, 0.5, DARK, N);
      if (i % 2) picnic(s, x + 6.5, z, Math.PI / 2);
      else bike(s, x - 4.6, z, 0.4, BRIGHT[i % 6]);
      lamp(s, x, e * -3.4, 3);
    });
    for (let i = 0; i < 9; i++) s.add('blob', -5 + Math.cos(i * 0.7) * 2, 0.25, Math.sin(i * 0.7) * 2, 0.7, 0.5, 0.7, '#8a8580', { leaf: false, near: true });
    s.add('cone', -5, 1.5, 0, 0.6, 1.2, 0.6, '#ffd35a', { kind: 'glow' });
    // Lodge porch
    for (const x of [-6, -2.4, 2.4, 6]) s.add('post', x, 1.5, 23.2, 0.25, 3, 0.25, DARK);
    s.add('slab', 0, 3.1, 23.9, 14, 0.2, 2.4, '#4d6b45', { rx: -0.16 });
    board(s, 0, 3.6, 22.75, 'PINE LODGE', 6, '#4d6b45');
    for (const x of [-4.4, 4.4]) bench(s, x, 23.8, Math.PI);
    ground(s, 3, 20, '#c9b48f', 0.045, 0, 12);
    flag(s, 11, 19, '#e4572e', 9);
    // Woodpile, washing line, canoe rack and archery
    for (let i = 0; i < 12; i++) s.add('cyl', 9.5 + (i % 4) * 0.5 + (i > 7 ? 0.5 : i > 3 ? 0.25 : 0), 0.26 + Math.floor(i / 4) * 0.45, 33, 0.48, 1.6, 0.48, i % 2 ? WOOD : DARK, { rx: Math.PI / 2, near: true });
    for (const x of [-22, -13]) s.add('post', x, 1.2, 24, 0.12, 2.4, 0.12, DARK, N);
    s.add('slab', -17.5, 2.3, 24, 9, 0.04, 0.04, WHITE, N);
    for (let i = 0; i < 6; i++) s.add('slab', -20.8 + i * 1.35, 1.75 - (i % 2) * 0.15, 24, 0.9, 1.05 + (i % 2) * 0.3, 0.05, BRIGHT[i], N);
    for (const x of [20, 25]) s.add('post', x, 0.9, 27, 0.2, 1.8, 0.2, DARK, N);
    for (let i = 0; i < 3; i++) s.add('blob', 22.5, 0.45 + i * 0.6, 27, 6.4, 0.5, 0.9, BRIGHT[i * 2], { leaf: false });
    for (let i = 0; i < 3; i++) {
      const z = 14 + i * 4;
      s.add('cyl', -40, 1.2, z, 1.6, 0.3, 1.6, '#e0c27a', { rz: Math.PI / 2, near: true });
      for (const [r, c] of [[1.1, '#d9483b'], [0.55, '#f3d03a']]) s.add('cyl', -39.82 + (1.1 - r) * 0.04, 1.2, z, r, 0.04, r, c, { rz: Math.PI / 2, near: true });
      for (const u of [-0.5, 0.5]) s.add('post', -40.3, 0.7, z + u, 0.1, 1.5, 0.1, DARK, { rz: -0.2, near: true });
    }
    car(s, 34, 22, 1.4, '#2a9d8f');
    table(s, 30, 16, 2);
    sign(s, -76, 4.5, Math.PI / 2, '#4d6b45');
    sign(s, 76, -4.5, -Math.PI / 2, '#4d6b45');
    barrel(s, 8, 24);
    barrel(s, -8, 24, '#2a6f6a');
  },

  lookout(s) {
    s.add('cyl', 0, 0.06, 0, 34, 0.12, 34, '#b8ad9c');
    s.add('taper', 0, 10, 0, 8, 20, 8, WHITE);
    for (const y of [5, 11, 16]) s.add('cyl', 0, y, 0, 6.8 - y * 0.13, 1.6, 6.8 - y * 0.13, '#d9483b');
    s.add('cyl', 0, 20.3, 0, 9, 0.6, 9, '#3d5558');
    s.add('ring', 0, 21.6, 0, 8.6, 8.6, 8.6, '#3d5558', { rx: Math.PI / 2 });
    s.add('cyl', 0, 22.4, 0, 5, 3.6, 5, '#9fd8e4', { kind: 'glass', lit: 1 });
    s.add('cone', 0, 25.3, 0, 6.6, 2.4, 6.6, '#d9483b');
    hut(s, -36, 28, 14, 10, 4, '#d8cbb4', '#7a4a3a', Math.PI);
    for (let i = 0; i < 6; i++) bench(s, Math.cos(i) * 14, Math.sin(i) * 14, -i + Math.PI / 2);
    fence(s, -60, -54, 60, -54, '#e9e2d4');
    gate(s, 0, 56, 0, 8, 'LOOKOUT', '#d9483b');
    ground(s, 5, 42, '#b8ad9c', 0.05, 0, 36);
    for (let z = 22; z < 52; z += 9) for (const e of [-1, 1]) {
      lamp(s, e * 3.4, z);
      flowers(s, e * 6, z, 3, 3, z);
    }
    // Door, steps and windows of the light
    s.add('slab', 0, 1.5, 3.86, 1.6, 2.8, 0.3, '#31506e', { rx: -0.11 });
    s.add('slab', 0, 3.05, 3.9, 2.2, 0.22, 0.7, '#3d5558');
    s.add('box', 0, 0.16, 4.8, 2.6, 0.32, 1.4, '#a59a8a', N);
    for (const [y, a] of [[8, 0], [13.5, 2], [8, 3.14], [13.5, 5]]) s.add('pane', Math.sin(a) * (4.06 - y * 0.144), y, Math.cos(a) * (4.06 - y * 0.144), 0.9, 1.3, 1, '#2f5870', { ry: a, rx: -0.14, kind: 'glass', lit: 1 });
    for (let i = 0; i < 12; i++) s.add('post', Math.cos(i * 0.5236) * 4.3, 21.1, Math.sin(i * 0.5236) * 4.3, 0.1, 1.2, 0.1, '#3d5558', N);
    s.add('post', 0, 27.2, 0, 0.12, 1.8, 0.12, STEEL);
    // Railing round the plaza, open to the south
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      if (Math.abs(a - Math.PI / 2) < 0.4) continue;
      s.add('box', Math.cos(a) * 16.4, 0.55, Math.sin(a) * 16.4, 0.14, 1.1, 0.14, DARK, N);
      s.add('slab', Math.cos(a + 0.0785) * 16.35, 1.05, Math.sin(a + 0.0785) * 16.35, 0.08, 0.1, 2.58, DARK, { ry: -a - 0.0785 });
    }
    // Coin viewers
    for (const a of [3.5, 4.2, 5, 5.8]) {
      const [x, z] = [Math.cos(a) * 14.8, Math.sin(a) * 14.8];
      s.add('post', x, 0.7, z, 0.22, 1.4, 0.22, STEEL, N);
      s.add('slab', x, 1.55, z, 0.5, 0.34, 0.7, '#2e9cca', { ry: Math.PI / 2 - a, near: true });
    }
    for (const x of [-9, 9]) flag(s, x, 19, x < 0 ? '#2e9cca' : '#f6ae2d', 8);
    // Old anchor, rocks of the headland, and the keeper's yard
    s.add('box', 22, 0.3, 10, 3, 0.6, 3, '#a59a8a', N);
    s.add('post', 22, 2, 10, 0.34, 3, 0.34, '#3d4448', N);
    s.add('slab', 22, 3, 10, 1.6, 0.24, 0.24, '#3d4448', N);
    for (const e of [-1, 1]) s.add('slab', 22 + e * 0.75, 1.1, 10, 1.8, 0.3, 0.3, '#3d4448', { rz: e * 0.55, near: true });
    for (let i = 0; i < 24; i++) s.add('blob', -56 + i * 4.8, 0.5, -49 + rnd(i, 51) * 3, 3 + rnd(i, 52) * 2, 1.4 + rnd(i, 53) * 1.4, 3, i % 2 ? '#8f8a82' : '#a59e92', { leaf: false });
    for (let z = -40; z < 50; z += 15) lamp(s, -20, z);
    picnic(s, 30, -20);
    picnic(s, 36, -14, 0.6);
    picnic(s, 28, 28, -0.4);
    sign(s, 5, 20, -0.3);
    barrel(s, -30, 21);
    barrel(s, -31, 22, '#d9483b');
    boat(s, -44, 16, 1.2, '#2e9cca');
    bin(s, 4, 17);
    bikes(s, -8, 48, 4);
  },

  fair(s, p, spin) {
    ground(s, 172, 200, '#cdb591');
    ground(s, 12, 200, '#b98f6a', 0.07);
    // Big wheel
    for (const z of [-4.5, 4.5]) for (const e of [-1, 1]) s.add('post', e * 6, 14, -60 + z, 0.9, 30, 0.9, WHITE, { rz: e * 0.42 });
    s.add('cyl', 0, 27, -60, 1.6, 10, 1.6, '#d9483b', { rx: Math.PI / 2 });
    spin({ x: 0, y: 27, z: -60, axis: 'z', speed: 0.13, far: 800, cabins: 14, radius: 23 }, (r) => {
      for (const z of [-2.4, 2.4]) {
        r.add('ring', 0, 0, z, 46, 46, 20, '#e9f0f2');
        r.add('ring', 0, 0, z, 43, 43, 10, '#ff5fa2', { kind: 'glow' });
        for (let i = 0; i < 14; i++) r.add('slab', 0, 0, z, 0.22, 46, 0.22, i % 2 ? '#58c4c4' : '#f3c659', { rz: (i / 14) * Math.PI });
      }
    }, (c) => {
      c.add('slab', 0, -2.6, 0, 2.6, 0.9, 3, '#f3c659');
      c.add('slab', 0, -0.9, 0, 2.8, 0.2, 3.2, '#d9483b');
      for (const e of [-1, 1]) c.add('post', e * 1.1, -1.5, 0, 0.12, 2, 0.12, WHITE);
    });
    // Carousel
    s.add('cyl', 52, 0.3, 10, 13, 0.6, 13, '#d9a441');
    spin({ x: 52, y: 0.6, z: 10, axis: 'y', speed: 0.5, far: 400 }, (r) => {
      r.add('cyl', 0, 2.4, 0, 2.4, 4.8, 2.4, '#f08aa8');
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        r.add('post', Math.cos(a) * 5, 2.4, Math.sin(a) * 5, 0.12, 4.8, 0.12, '#f3c659');
        r.add('blob', Math.cos(a) * 5, 1.5 + (i % 2) * 0.5, Math.sin(a) * 5, 0.8, 0.9, 1.7, i % 3 ? WHITE : '#7a4a3a', { ry: -a, leaf: false });
      }
      r.add('cone', 0, 6.2, 0, 14, 3, 14, '#d9483b');
      r.add('cyl', 0, 4.8, 0, 13.6, 0.5, 13.6, '#ffe2a6', { kind: 'glow' });
    });
    // Drop tower
    s.add('box', -60, 13, -10, 2.6, 26, 2.6, '#2e9cca');
    s.add('cyl', -60, 14, -10, 9, 1.4, 9, '#f6ae2d');
    s.add('cyl', -60, 0.5, -10, 12, 1, 12, '#b8ad9c');
    s.add('ball', -60, 26.8, -10, 2.4, 2.4, 2.4, '#ff5fa2', { kind: 'glow' });
    // Circus tent
    s.add('cyl', 48, 2, 70, 15, 4, 11, WHITE);
    s.add('cone', 48, 6.4, 70, 18, 5, 14, '#d9483b');
    for (let i = 0; i < 6; i++) s.add('post', 48 + Math.cos(i) * 7.6, 2, 70 + Math.sin(i) * 5.6, 0.3, 4, 0.3, '#d9483b');
    FAIR_STALLS.forEach(([x, z], i) => stall(s, x, z, i));
    for (let i = 0; i < 10; i++) for (const e of [-1, 1]) {
      const z = -34 + i * 11;
      s.add('box', e * 10, 0.35, z, 2, 0.7, 2, WHITE);
      s.add(i % 2 ? 'shrub' : 'bracts', e * 10, 1.2, z, 1.9, 1.5, 1.9, i % 2 ? '#62b05a' : BRIGHT[i % 6]);
      s.add('post', e * 13, 3, z + 5, 0.14, 6, 0.14, WHITE);
      for (const ry of [0, Math.PI]) s.add('pane', e * 13 + 0.9, 5.2, z + 5, 1.7, 1.2, 1, BRIGHT[(i + 2) % 6], { ry });
      bench(s, e * 17, z, (e * Math.PI) / -2);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const x = -46 + Math.cos(a) * 14;
      const z = 44 + Math.sin(a) * 14;
      s.add('cone', x, 3.4, z, 5, 1.8, 5, BRIGHT[i % 6]);
      s.add('post', x, 1.7, z, 0.14, 3.4, 0.14, WHITE);
      s.add('cyl', x, 0.75, z, 1.8, 0.1, 1.8, WOOD);
    }
    ground(s, 50, 44, '#6aa552', 0.08, 52, -52);
    for (let i = 0; i < 16; i++) s.add(i % 3 ? 'shrub' : 'bracts', 32 + (i % 4) * 13, 1.2, -68 + Math.floor(i / 4) * 11, 3.4, 2.6, 3.4, i % 3 ? '#62b05a' : '#ff6aa8', { shade: 0.75 });
    for (let z = -80; z < 90; z += 34) lights(s, -7, z, 7, z, 6, 9);
    for (let z = -80; z < 90; z += 34) for (const e of [-7, 7]) s.add('post', e, 3, z, 0.16, 6, 0.16, STEEL);
    gate(s, 0, 100, 0, 14, 'STARWHEEL FAIR', '#d65db1', '#f3c659');
    for (const e of [-1, 1]) booth(s, e * 11, 98, 0, e > 0 ? '#58c4c4' : '#f6ae2d');
    border(s, 176, 204, '#e4577e', 1, 16);
    for (const e of [-1, 1]) for (let z = -90; z < 100; z += 36) flag(s, e * 85, z, BRIGHT[(z + 90) % 6]);
    // Wheel deck, its queue rails and pennants on the legs
    s.add('box', 0, 0.3, -60, 16, 0.5, 8, WOOD);
    for (let i = 0; i < 4; i++) paling(s, -9, -50 + i * 2, 7 - (i % 2) * 2, -50 + i * 2, STEEL, 1);
    booth(s, 12, -46, -0.6, '#d65db1');
    // Little coaster
    const track = (i) => {
      const a = (i / 44) * TAU;
      return [-46 + Math.cos(a) * 26, 4.6 + Math.sin(a * 3) * 2.6 + Math.sin(a) * 2, -58 + Math.sin(a) * 24];
    };
    for (let i = 0; i < 44; i++) {
      const [x0, y0, z0] = track(i);
      const [x1, y1, z1] = track(i + 1);
      const flat = Math.hypot(x1 - x0, z1 - z0);
      const ry = Math.atan2(x1 - x0, z1 - z0);
      for (const e of [-0.6, 0.6]) s.add('slab', (x0 + x1) / 2 + Math.cos(ry) * e, (y0 + y1) / 2, (z0 + z1) / 2 - Math.sin(ry) * e, 0.22, 0.22, Math.hypot(flat, y1 - y0) + 0.1, '#e4572e', { ry, rx: -Math.atan2(y1 - y0, flat) });
      s.add('slab', x0, y0 - 0.22, z0, 1.6, 0.14, 0.4, '#f6ae2d', { ry, near: true });
      if (i % 2 === 0) s.add('post', x0, (y0 - 0.3) / 2, z0, 0.3, y0 - 0.3, 0.3, WHITE);
    }
    for (let i = 0; i < 4; i++) {
      const [x, y, z] = track(i * 0.9 + 10);
      s.add('slab', x, y + 0.6, z, 1.5, 0.8, 1.7, BRIGHT[i + 1], { ry: -((i * 0.9 + 10.4) / 44) * TAU });
    }
    sign(s, -18, -40, 0.7, '#e4572e', 3.4, 'COASTER');
    // Queue rails at the rides
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU;
      if (i % 13 === 0) continue;
      s.add('box', 52 + Math.cos(a) * 8.4, 0.5, 10 + Math.sin(a) * 8.4, 0.12, 1, 0.12, '#f3c659', N);
      s.add('slab', 52 + Math.cos(a + 0.12) * 8.38, 0.95, 10 + Math.sin(a + 0.12) * 8.38, 0.08, 0.08, 1.9, '#d9483b', { ry: -a - 0.12, near: true });
      s.add('box', -60 + Math.cos(a) * 7.4, 0.5, -10 + Math.sin(a) * 7.4, 0.12, 1, 0.12, STEEL, N);
    }
    for (let i = 0; i < 4; i++) for (const e of [-1, 1]) s.add('slab', -60 + Math.cos(i * 1.5708) * 4.8, 15.6, -10 + Math.sin(i * 1.5708) * 4.8, 0.9, 1.2, 0.9, e > 0 ? '#2b2b33' : '#d9483b', N);
    for (let y = 2; y < 26; y += 2.4) s.add('slab', -60, y, -10, 2.8, 0.2, 2.8, y % 4.8 > 2 ? '#8ae6ff' : '#ff5fa2', { kind: 'glow' });
    // Circus tent door, flags and bunting
    s.add('gable', 48, 1.5, 75.6, 3.6, 3, 0.4, '#3a2038');
    for (const e of [-1, 1]) s.add('slab', 48 + e * 1.7, 1.6, 75.95, 0.9, 3.2, 0.2, '#d9483b', { rz: e * 0.22 });
    for (let i = 0; i < 9; i++) s.add('slab', 48 + Math.cos(i * 0.7) * 7.6, 2, 70 + Math.sin(i * 0.7) * 5.6, 1.2, 4, 0.14, '#d9483b', { ry: Math.PI / 2 - i * 0.7, near: true });
    s.add('post', 48, 9.8, 70, 0.14, 2, 0.14, WHITE);
    s.add('slab', 48.8, 10.4, 70, 1.5, 0.8, 0.06, '#f3c659');
    bunting(s, 37, 79, 59, 79, 5, 22);
    for (const e of [37, 59]) s.add('post', e, 2.5, 79, 0.14, 5, 0.14, WHITE, N);
    // Bumper cars
    ground(s, 30, 20, '#6d6f8c', 0.09, 46, 40);
    paling(s, 31, 30, 61, 30, '#f6ae2d', 0.9);
    paling(s, 31, 50, 61, 50, '#f6ae2d', 0.9);
    paling(s, 61, 30, 61, 50, '#f6ae2d', 0.9);
    for (const x of [31, 61]) for (const z of [30, 50]) s.add('post', x, 2.4, z, 0.3, 4.8, 0.3, STEEL);
    s.add('hip', 46, 5.6, 40, 32, 1.8, 22, '#2e9cca');
    for (let i = 0; i < 8; i++) {
      const [x, z, ry] = [35 + (i % 4) * 7 + rnd(i, 61) * 2, 35 + Math.floor(i / 4) * 9 + rnd(i, 62) * 2, rnd(i, 63) * TAU];
      s.add('blob', x, 0.55, z, 1.7, 0.8, 2.4, BRIGHT[i % 6], { ry, leaf: false });
      s.add('slab', x - Math.sin(ry) * 0.5, 1.05, z - Math.cos(ry) * 0.5, 1, 0.6, 0.24, DARK, { ry, near: true });
      s.add('post', x, 2.2, z, 0.07, 3, 0.07, DARK, N);
    }
    // Balloons, carts, the strength tester and seats to rest on
    for (const [x, z] of [[-11, 62], [11, 34], [-11, 10], [11, -20], [-30, 76]]) {
      for (let i = 0; i < 6; i++) {
        const [u, y, v] = [(rnd(i, x) - 0.5) * 1.4, 3 + rnd(i, z) * 1.1, (rnd(i, x + z) - 0.5) * 1.4];
        s.add('blob', x + u, y, z + v, 0.6, 0.75, 0.6, BRIGHT[i], { leaf: false, near: true });
        s.add('post', x + u / 2, (y + 1) / 2, z + v / 2, 0.03, y - 1, 0.03, WHITE, { rz: -u * 0.25, rx: v * 0.25, near: true });
      }
      barrel(s, x, z, '#d9483b');
    }
    s.add('box', -20, 0.3, 30, 3, 0.6, 3, '#d9483b', N);
    s.add('slab', -20, 4.5, 30, 0.8, 8, 0.4, '#f3c659');
    for (let i = 0; i < 7; i++) s.add('slab', -20, 1.4 + i, 30.24, 0.7, 0.5, 0.06, BRIGHT[i % 6], GLOW);
    s.add('dome', -20, 8.5, 30, 1.4, 1, 1.4, '#d9483b');
    for (const [x, z] of [[-30, 66], [-44, 72], [24, 60], [24, 84], [-24, 0], [28, -20]]) picnic(s, x, z, x);
    for (let z = -30; z < 90; z += 22) for (const e of [-1, 1]) bin(s, e * 7.4, z);
    bikes(s, -20, 97, 8);
    bikes(s, 20, 97, 8);
    FAIR_STALLS.forEach(([x, z], i) => board(s, x, 3.5, z + 1.95, ['SWEETS', 'PRIZES', 'CORN', 'TOYS', 'FLOSS', 'DRINKS'][i], 3.6, BRIGHT[(i + 2) % 6]));
  },

  boardwalk(s) {
    water(s, 'disc', -30, -30, 70, 110);
    water(s, 'disc', 34, -50, 50, 80, 0.13);
    const path = [[-60, -90, -60, -20], [-60, -20, 10, -20], [10, -20, 10, 40], [10, 40, 60, 40], [10, -20, 58, -70]];
    for (const [x0, z0, x1, z1] of path) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ry = -Math.atan2(z1 - z0, x1 - x0);
      s.add('box', (x0 + x1) / 2, 0.16, (z0 + z1) / 2, len + 4, 0.32, 4, '#a9835c', { ry });
      for (let i = 0; i < len; i += 5) {
        for (const e of [-1.9, 1.9]) s.add('box', x0 + ((x1 - x0) * i) / len + Math.sin(ry) * e, 0.7, z0 + ((z1 - z0) * i) / len + Math.cos(ry) * e, 0.16, 1.4, 0.16, WOOD);
      }
    }
    for (let i = 0; i < 34; i++) {
      const x = (rnd(i, 11) - 0.5) * 124;
      const z = (rnd(i, 12) - 0.6) * 150;
      const onWalk = path.some(([x0, z0, x1, z1]) => {
        const [dx, dz] = [x1 - x0, z1 - z0];
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - x0 - dx * t, z - z0 - dz * t) < 4.8;
      });
      if (onWalk || Math.hypot(x + 60, z + 90) < 9) continue;
      for (let j = 0; j < 4; j++) s.add('post', x + Math.cos(j * 1.6) * 0.7, 0.9, z + Math.sin(j * 1.6) * 0.7, 0.16, 2.2, 0.16, DARK, { rz: Math.cos(j * 1.6) * 0.45, rx: -Math.sin(j * 1.6) * 0.45 });
      s.add('blob', x, 3, z, 4.6, 3, 4.6, i % 2 ? '#3c7a45' : '#4f8d49', { shade: 0.6 });
    }
    hut(s, 0, 70, 12, 9, 3.8, '#b98f6a', '#4d6b45');
    gate(s, 64, 40, Math.PI / 2, 6, 'MANGROVE', '#a9835c', '#4f8d49');
    ground(s, 3, 26, '#c9b48f', 0.05, 5, 53);
    for (const [x0, z0, x1, z1] of path) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ry = -Math.atan2(z1 - z0, x1 - x0);
      for (const e of [-1.9, 1.9]) s.add('slab', (x0 + x1) / 2 + Math.sin(ry) * e, 1.38, (z0 + z1) / 2 + Math.cos(ry) * e, len - 5, 0.1, 0.12, DARK, { ry, near: true });
      for (let i = 6; i < len; i += 14) lamp(s, x0 + ((x1 - x0) * i) / len + Math.sin(ry) * 1.7, z0 + ((z1 - z0) * i) / len + Math.cos(ry) * 1.7, 2.8);
    }
    // Viewing deck with a roof at the far turn
    s.add('box', -60, 0.2, -90, 9, 0.4, 9, WOOD);
    for (const u of [-3.8, 3.8]) for (const v of [-3.8, 3.8]) s.add('post', -60 + u, 1.9, -90 + v, 0.22, 3.4, 0.22, DARK);
    s.add('hip', -60, 4.3, -90, 10, 1.6, 10, '#4d6b45');
    bench(s, -60, -93);
    for (let i = 0; i < 70; i++) {
      const a = rnd(i, 91) * TAU;
      const [x, z, w, d] = i % 2 ? [-30, -30, 35, 55] : [34, -50, 25, 40];
      reeds(s, x + Math.cos(a) * w * 1.03, z + Math.sin(a) * d * 1.03, i);
    }
    for (let i = 0; i < 40; i++) s.add('disc', -30 + (rnd(i, 92) - 0.5) * 48, 0.17 + (i % 3) * 0.004, -30 + (rnd(i, 93) - 0.5) * 75, 1.6, 1, 1.6, '#4f9a4a', N);
    for (let i = 0; i < 9; i++) wader(s, 34 + (rnd(i, 94) - 0.5) * 34, -50 + (rnd(i, 95) - 0.5) * 56, rnd(i, 96) * TAU, i % 3 ? WHITE : '#f08aa8');
    for (let i = 0; i < 8; i++) duck(s, -30 + (rnd(i, 97) - 0.5) * 36, -36 + (rnd(i, 98) - 0.5) * 20, rnd(i, 99) * TAU, i % 2 ? '#8a6444' : WHITE);
    boat(s, -51, -48, 0.3, '#e4572e');
    boat(s, -4, -28, 1.4, '#2e9cca');
    boat(s, 30, -66, -0.7, '#f6ae2d');
    for (const [x, z, ry] of [[-46.5, -47, 0.8], [0.5, -29, -1.9], [27, -62, 2.6]]) {
      s.add('trunk', x, 0.7, z, 0.45, 1.4, 0.45, DARK);
      pelican(s, x, z, ry, 1.4);
    }
    for (const [x, z] of [[-56, -15], [6, -15], [14, 36]]) sign(s, x, z, 0.4, '#3c7a45', 2);
    picnic(s, -20, 60);
    picnic(s, -28, 66, 0.5);
    bikes(s, 12, 62, 4, Math.PI / 2);
    for (const x of [-5, 5]) flowers(s, x, 77, 3, 2, x + 30);
  },

  stilts(s) {
    water(s, 'floor', 0, 0, 160, 92, 0.1);
    s.add('box', 0, 0.3, 0, 164, 0.6, 5, '#a9835c');
    COTTAGES.forEach(([x, z], i) => {
      const c = ['#f3c0a8', '#a9d8dc', '#f6e0a0', '#c5dcae', '#e7b7cf'][i % 5];
      for (const a of [-4, 0, 4]) for (const b of [-3, 3]) s.add('post', x + a, 1.2, z + b, 0.4, 2.4, 0.4, DARK);
      s.add('slab', x, 2.4, z, 12, 0.3, 10, '#a9835c');
      s.add('box', x, 4.2, z, 8.4, 3.4, 6.4, c);
      s.add('gable', x, 6.9, z, 10, 2.2, 8, ['#b4532f', '#5d6470', '#7a4a3a'][i % 3]);
      const e = z > 0 ? -1 : 1;
      s.add('pane', x, 3.8, z + e * 3.32, 1.2, 2.3, 1, '#31506e', { ry: e > 0 ? 0 : Math.PI });
      for (const u of [-2.6, 2.6]) s.add('pane', x + u, 4.4, z + e * 3.34, 1.4, 1.3, 1, '#2f5870', { ry: e > 0 ? 0 : Math.PI, kind: 'glass', lit: 0.9 });
      s.add('slab', x, 1.4, z + (e * (Math.abs(z) + 2)) / 2, 2.2, 0.2, Math.abs(z) - 5, '#a9835c', { rx: e * 0.1 });
      s.add('blob', x + 7.6, 0.4, z + 2, 1.5, 0.8, 4, BRIGHT[i % 6]);
    });
    for (const e of [-1, 1]) gate(s, e * 82, 0, Math.PI / 2, 6, 'STILTS', '#31506e', '#f6e0a0');
    for (let x = -76; x <= 76; x += 8) for (const e of [-1, 1]) if (x % 16 === (e > 0 ? 4 : -4)) lamp(s, x, e * 2.3, 2.8);
    COTTAGES.forEach(([x, z], i) => {
      const e = z > 0 ? -1 : 1;
      for (const u of [-5.8, 5.8]) {
        s.add('slab', x + u, 3.4, z, 0.1, 0.1, 9.8, WHITE, N);
        for (let k = -2; k <= 2; k++) s.add('box', x + u, 2.95, z + k * 2.4, 0.12, 0.9, 0.12, WHITE, N);
      }
      for (const u of [-3.6, 3.6]) {
        s.add('slab', x + u, 3.4, z + e * 4.85, 4.4, 0.1, 0.1, WHITE, N);
        for (const k of [-2.2, 0, 2.2]) s.add('box', x + u + k, 2.95, z + e * 4.85, 0.12, 0.9, 0.12, WHITE, N);
      }
      for (const u of [-2.6, 2.6]) {
        s.add('slab', x + u, 3.55, z + e * 3.4, 1.7, 0.25, 0.3, WOOD, N);
        for (let k = -1; k <= 1; k++) s.add('blob', x + u + k * 0.5, 3.78, z + e * 3.45, 0.45, 0.35, 0.4, BRIGHT[(i + k + 2) % 6], { leaf: false, near: true });
      }
      s.add('box', x + 0.95, 4.2, z + e * 3.4, 0.22, 0.34, 0.22, '#ffd98a', GLOW);
      s.add('box', x - 2.6, 7.7, z, 0.7, 1.6, 0.7, '#8a5a44');
      barrel(s, x + 30 > 0 ? x - 4.9 : x + 4.9, z + e * 3.9);
      for (let k = 0; k < 2; k++) s.add('box', x + 4.9, 2.9 + k * 0.6, z - e * (3 - k * 0.3), 0.8, 0.55, 0.8, k ? WOOD : '#a9835c', N);
      boat(s, x - 8.4, z + 1, 0.2 * e, BRIGHT[(i + 2) % 6], 0.2);
      // Washing or nets out to dry behind the house
      for (let k = 0; k < 5; k++) s.add('slab', x - 2.4 + k * 1.2, 3.5, z - e * 4.3, 0.8, 0.9, 0.05, BRIGHT[(i + k) % 6], N);
      s.add('slab', x, 3.98, z - e * 4.3, 6.4, 0.04, 0.04, WHITE, N);
    });
    for (const [x, z] of [[-42, 12], [12, -14], [68, 8], [-72, 26]]) {
      for (const u of [-2, 2]) s.add('post', x + u, 1.1, z, 0.16, 2.6, 0.16, DARK);
      s.add('slab', x, 2.35, z, 4.3, 0.1, 0.1, DARK);
      for (let k = 0; k < 7; k++) s.add('slab', x - 1.8 + k * 0.6, 1.55, z, 0.05, 1.5, 0.05, '#c9b48f', N);
      for (let k = 0; k < 3; k++) s.add('slab', x, 1.1 + k * 0.5, z, 3.8, 0.05, 0.06, '#c9b48f', N);
    }
    for (let i = 0; i < 46; i++) reeds(s, -78 + i * 3.45, (i % 2 ? 1 : -1) * (43 + rnd(i, 101) * 2), i);
    for (let i = 0; i < 10; i++) duck(s, -70 + i * 15, (i % 2 ? 1 : -1) * (12 + rnd(i, 102) * 7), rnd(i, 103) * TAU);
    for (let i = 0; i < 8; i++) {
      const [x, z] = [-68 + i * 19, (i % 2 ? 1 : -1) * 16];
      s.add('cone', x, 0.55, z, 0.8, 0.8, 0.8, i % 2 ? '#d9483b' : '#f6ae2d');
      s.add('post', x, 1.2, z, 0.08, 0.6, 0.08, WHITE, N);
    }
  },

  waterpark(s) {
    ground(s, 134, 108, '#e6d8b8');
    for (const [x, z, w, d] of [[0, 10, 56, 30], [38, -8, 22, 22], [-44, 26, 24, 26]]) {
      s.add('cyl', x, 0.14, z, w + 3, 0.28, d + 3, WHITE);
      water(s, 'disc', x, z, w, d, 0.32);
    }
    const tower = (x, z, h, c) => {
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) s.add('post', x + a, h / 2, z + b, 0.5, h, 0.5, WHITE);
      s.add('slab', x, h, z, 8, 0.4, 8, WOOD);
      s.add('cone', x, h + 4, z, 9, 2.6, 9, c);
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) s.add('post', x + a, h + 1.4, z + b, 0.2, 2.8, 0.2, WHITE);
    };
    const slide = (x, z, h, turns, dir, c) => {
      const n = 18 * turns;
      const at = (i) => {
        if (i < 0) return [x + 3.6, h + 0.3, z + 2];
        const a = (i / 18) * TAU * dir;
        return [x + Math.cos(a) * 6, h * (1 - i / n) + 0.45, z + 5 + Math.sin(a) * 6 + (i / n) * 14];
      };
      for (let i = -1; i < n; i++) {
        const [x0, y0, z0] = at(i);
        const [x1, y1, z1] = at(i + 1);
        const flat = Math.hypot(x1 - x0, z1 - z0);
        const ry = Math.atan2(x1 - x0, z1 - z0);
        const len = Math.hypot(flat, y1 - y0) + 0.35;
        const rx = -Math.atan2(y1 - y0, flat);
        const [mx, my, mz] = [(x0 + x1) / 2, (y0 + y1) / 2 + (i % 2) * 0.012, (z0 + z1) / 2];
        s.add('slab', mx, my, mz, 2.4, 0.24, len, c, { ry, rx });
        for (const e of [-1.2, 1.2]) s.add('slab', mx + Math.cos(ry) * e, my + 0.4, mz - Math.sin(ry) * e, 0.2, 0.8, len, c, { ry, rx });
        if (i % 6 === 3 && y0 > 2) s.add('post', x0, (y0 - 0.2) / 2, z0, 0.3, y0 - 0.2, 0.3, WHITE);
      }
    };
    tower(-30, -24, 11, '#e4572e');
    tower(34, -30, 7, '#2e9cca');
    slide(-30, -24, 11, 2, 1, '#f6ae2d');
    slide(34, -30, 7, 1, -1, '#d65db1');
    for (let i = 0; i < 14; i++) {
      const x = -60 + i * 9;
      s.add('post', x, 1.3, 46, 0.12, 2.6, 0.12, WHITE);
      s.add('cone', x, 2.8, 46, 3.4, 0.9, 3.4, BRIGHT[i % 6]);
      s.add('slab', x + 1.4, 0.4, 45, 0.8, 0.14, 2, WHITE, { rx: -0.12 });
    }
    hut(s, 44, 36, 16, 9, 3.8, '#58c4c4', '#d9483b', Math.PI);
    gate(s, 7.5, 53, 0, 6, 'SPLASH', '#2e9cca', '#f6ae2d');
    border(s, 134, 108, '#58c4c4', 1.1, 26);
    booth(s, 16, 52, 0, '#f6ae2d');
    for (const [x, z] of [[-62, -46], [-52, -48], [58, 20], [60, 46], [-62, 44], [20, -46], [-12, -46], [4, -46]]) palm(s, x, z, 6 + rnd(x) * 2, x);
    // Changing huts
    for (let i = 0; i < 6; i++) {
      const x = -16 + i * 3.6;
      s.add('box', x, 1.25, -38, 3, 2.5, 2.4, BRIGHT[i]);
      s.add('gable', x, 2.95, -38, 3.4, 0.9, 2.8, WHITE);
      s.add('pane', x, 1.05, -36.77, 1.1, 2, 1, WHITE, N);
    }
    // Ladders up the slide towers
    for (const [x, z, h] of [[-30, -24, 11], [34, -30, 7]]) {
      for (const u of [-0.6, 0.6]) s.add('slab', x + u, h / 2, z - 3.9, 0.14, h + 1, 0.14, WHITE);
      for (let y = 0.6; y < h; y += 0.6) s.add('slab', x, y, z - 3.9, 1.2, 0.08, 0.08, STEEL, N);
      flag(s, x + 3.6, z - 3.6, '#f6ae2d', h + 7);
    }
    // Floating things
    for (let i = 0; i < 12; i++) {
      const [x, z] = [(rnd(i, 111) - 0.5) * 36, 10 + (rnd(i, 112) - 0.5) * 18];
      if (i % 3) s.add('ring', x, 0.45, z, 1.6, 1.6, 6, BRIGHT[i % 6], { rx: Math.PI / 2, near: true });
      else s.add('ball', x, 0.65, z, 0.9, 0.9, 0.9, BRIGHT[i % 6], N);
    }
    for (let x = -26; x <= 26; x += 1.3) s.add('box', x, 0.4, 10, 0.45, 0.2, 0.3, x % 2.6 > 1 ? '#d9483b' : WHITE, N);
    // Mushroom fountain
    s.add('taper', 36, 1.6, -1, 1.2, 3.2, 1.2, WHITE);
    s.add('dome', 36, 3, -1, 7, 2.4, 7, '#e4572e');
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      s.add('post', 36 + Math.cos(a) * 3.5, 1.65, -1 + Math.sin(a) * 3.5, 0.12, 2.6, 0.12, '#bfeef5', { kind: 'glow', near: true });
    }
    // Lifeguard chairs
    for (const [x, z] of [[-31, 8], [31, 16]]) {
      for (const u of [-0.6, 0.6]) for (const v of [-0.6, 0.6]) s.add('post', x + u, 1.2, z + v, 0.16, 2.4, 0.16, WHITE, N);
      s.add('slab', x, 2.4, z, 1.6, 0.14, 1.6, '#d9483b');
      s.add('slab', x, 3, z - 0.7, 1.4, 1, 0.12, WHITE, N);
      s.add('cone', x, 4.6, z, 2.6, 0.7, 2.6, '#f6ae2d');
      s.add('post', x, 3.6, z - 0.6, 0.08, 1.8, 0.08, WHITE, N);
    }
    for (const [x, z, i] of [[-6, -30, 0], [6, -28, 1], [56, 4, 2], [56, -22, 3], [-52, -4, 4], [-60, 8, 5], [24, 32, 0], [-20, 36, 2]]) table(s, x, z, i);
    for (let i = 0; i < 9; i++) {
      const z = -30 + i * 7;
      s.add('slab', 62, 0.4, z, 2, 0.14, 0.8, WHITE, N);
      s.add('slab', 62, 0.45, z, 1.2, 0.08, 0.82, BRIGHT[i % 6], N);
    }
    bin(s, 2, 50);
    sign(s, -2, 49, 0, '#2e9cca');
  },

  farm(s) {
    ground(s, 160, 5, '#b99a6b', 0.06, 0, 0);
    // Red barn
    s.add('box', -20, 4.5, -40, 24, 9, 34, '#a8362c');
    s.add('gable', -20, 12, -40, 34.8, 6, 25.4, '#5d6470', { ry: Math.PI / 2 });
    s.add('pane', -20, 3.2, -22.8, 8, 6.4, 1, WHITE);
    s.add('pane', -20, 3.2, -22.7, 7.2, 5.8, 1, '#7e2a22');
    for (const e of [-1, 1]) s.add('slab', -20, 3.2, -22.6, 0.4, 9, 0.12, WHITE, { rz: e * 0.89 });
    for (const x of [16, 27]) {
      s.add('cyl', x, 9, -46, 8, 18, 8, '#c9ced1');
      for (let y = 3; y < 18; y += 3) s.add('cyl', x, y, -46, 8.2, 0.2, 8.2, STEEL);
      s.add('dome', x, 18, -46, 8.2, 6, 8.2, '#d9483b');
    }
    hut(s, -50, 40, 16, 12, 5, WHITE, '#7a4a3a', Math.PI);
    for (let i = 0; i < 16; i++) {
      const x = 4 + (i % 4) * 3.4;
      s.add('cyl', x, 0.9, -8 - Math.floor(i / 4) * 3, 1.8, 2.4, 1.8, '#d9b34a', { rz: Math.PI / 2 });
    }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 22; j++) s.add('blob', 6 + i * 8, 0.35, 16 + j * 3.2, 1.6, 0.8, 2.6, i % 2 ? '#5f9a3e' : '#7fae4c');
    for (let i = 0; i < 9; i++) s.add('box', 6 + i * 8, 0.08, 50, 3.6, 0.16, 72, '#7b5a3c');
    fence(s, -80, -80, 80, -80);
    fence(s, -80, 84, 80, 84);
    for (const e of [-1, 1]) gate(s, e * 82, 0, Math.PI / 2, 8, 'RED BARN', '#a8362c');
    // Barn trimmings
    s.add('pane', -20, 9.2, -22.76, 3, 2.4, 1, WHITE);
    s.add('pane', -20, 9.2, -22.66, 2.4, 1.9, 1, '#5a3a20');
    for (const x of [-25.2, -14.8]) s.add('box', x, 3.4, -22.8, 0.5, 0.7, 0.3, '#ffe2a6', GLOW);
    for (const x of [-29, -11]) for (const z of [-32, -46]) s.add('pane', x < -20 ? -32.1 : -7.9, 4, z, 2.4, 2, 1, '#2f5870', { ry: x < -20 ? -Math.PI / 2 : Math.PI / 2, kind: 'glass', lit: 0.8 });
    s.add('post', -20, 16.2, -40, 0.16, 2.6, 0.16, DARK);
    s.add('slab', -19.4, 17, -40, 1.6, 0.5, 0.1, '#23233a');
    for (const x of [16, 27]) for (let y = 0.5; y < 18; y += 0.7) s.add('slab', x, y, -41.85, 0.9, 0.08, 0.14, DARK, N);
    // Paddock with cows and sheep
    for (const z of [8, 28]) paling(s, -44, z, -10, z, WHITE, 1.2);
    for (const x of [-44, -10]) paling(s, x, 8, x, 28, WHITE, 1.2);
    for (let i = 0; i < 6; i++) beast(s, -40 + i * 5.6, 12 + rnd(i, 121) * 12, rnd(i, 122) * TAU, i % 2 ? WHITE : '#7a4a3a', i % 2 ? '#2b2b33' : '#5a3a2a', 1.4);
    for (let i = 0; i < 5; i++) beast(s, -34 + i * 5, 24 - rnd(i, 123) * 8, rnd(i, 124) * TAU, '#efe8da', '#3a3330', 0.8);
    s.add('box', -27, 0.45, 9.6, 4, 0.7, 1, '#7f8c8d', N);
    // Chickens and their coop
    hut(s, -70, -20, 4, 3, 2, '#b98f6a', '#a8362c');
    for (let i = 0; i < 14; i++) duck(s, -68 + rnd(i, 125) * 12, -16 + rnd(i, 126) * 9, rnd(i, 127) * TAU, i % 3 ? WHITE : '#c2703d', 0.32, true);
    // Tractor and a trailer of pumpkins
    const t = frame(s, -2, -15, 0.7);
    t('slab', 0, 1.3, 0.4, 1.4, 0.9, 2.6, '#3f7a4d');
    t('slab', 0, 2.3, -0.7, 1.4, 1.1, 1.2, '#27333c');
    t('slab', 0, 2.95, -0.7, 1.7, 0.16, 1.6, '#3f7a4d');
    t('post', 0.4, 2.3, 1.2, 0.18, 1.2, 0.18, DARK, N);
    for (const e of [-1, 1]) {
      t('cyl', e * 1, 1, -0.9, 2, 0.5, 2, '#23233a', { rz: Math.PI / 2 });
      t('cyl', e * 1.28, 1, -0.9, 0.9, 0.1, 0.9, '#f3c659', { rz: Math.PI / 2, near: true });
      t('cyl', e * 0.9, 0.55, 1.4, 1.1, 0.35, 1.1, '#23233a', { rz: Math.PI / 2 });
    }
    t('slab', 0, 0.9, -3.6, 2, 0.6, 2.8, WOOD);
    for (const e of [-1, 1]) t('cyl', e * 1.1, 0.5, -3.6, 1, 0.25, 1, '#23233a', { rz: Math.PI / 2, near: true });
    for (let i = 0; i < 9; i++) t('blob', (i % 3) * 0.6 - 0.6, 1.4, -4.4 + Math.floor(i / 3) * 0.8, 0.7, 0.55, 0.7, '#f08a24', { leaf: false, near: true });
    // Pumpkin patch, scarecrows, wind pump and the farm stall by the road
    ground(s, 24, 16, '#7b5a3c', 0.09, 46, -18);
    for (let i = 0; i < 24; i++) {
      const [x, z] = [36 + (i % 6) * 4 + rnd(i, 128), -23 + Math.floor(i / 6) * 3.4];
      s.add('blob', x, 0.45, z, 1.1, 0.75, 1.1, '#f08a24', { leaf: false, near: true });
      s.add('blob', x + 0.7, 0.25, z + 0.5, 1, 0.3, 1, '#5f9a3e', N);
    }
    for (const [x, z] of [[26, 30], [58, 62]]) {
      s.add('post', x, 1.2, z, 0.18, 2.4, 0.18, DARK);
      s.add('slab', x, 1.8, z, 2, 0.16, 0.16, DARK);
      s.add('slab', x, 1.55, z, 0.9, 0.8, 0.3, '#3f7fbf', N);
      s.add('ball', x, 2.55, z, 0.55, 0.55, 0.55, '#e0c27a', N);
      s.add('cone', x, 2.95, z, 0.9, 0.5, 0.9, '#7a4a3a', N);
    }
    for (const u of [-1.4, 1.4]) for (const v of [-1.4, 1.4]) s.add('post', 66 + u * 0.55, 5, -30 + v * 0.55, 0.18, 10.2, 0.18, STEEL, { rz: u * 0.07, rx: -v * 0.07 });
    for (let i = 0; i < 6; i++) s.add('slab', 66, 10.4, -29.2, 0.5, 3.6, 0.08, '#d9dee0', { rz: (i / 6) * Math.PI });
    s.add('cyl', 66, 0.5, -30, 3.4, 1, 3.4, '#8a8580', N);
    stall(s, -66, 6.5, 2);
    board(s, -66, 3.5, 8.45, 'FARM STALL', 4.4, '#a8362c');
    for (let i = 0; i < 6; i++) crate(s, -71 + (i % 3) * 0.9, 6 + Math.floor(i / 3) * 1.2, i);
    // Hay stacked by the barn, milk churns and the yard lamps
    for (let i = 0; i < 6; i++) s.add('slab', -2 + (i % 3) * 2.1 + (i > 2 ? 1 : 0), 0.6 + Math.floor(i / 3) * 1.15, -36, 2, 1.1, 1.3, '#d9b34a');
    for (let i = 0; i < 5; i++) {
      s.add('cyl', -40 + i * 0.9, 0.55, 33.4, 0.65, 1.1, 0.65, '#c9ced1', N);
      s.add('cone', -40 + i * 0.9, 1.3, 33.4, 0.65, 0.4, 0.65, STEEL, N);
    }
    for (let x = -60; x <= 60; x += 24) lamp(s, x, 3.6);
    flowers(s, -57, 32, 4, 2, 5);
    flowers(s, -43, 32, 4, 2, 6);
  },

  sunflowers(s, p, spin) {
    for (let i = 0; i < 20; i++) {
      const x = -94 + i * 8;
      s.add('box', x, 0.08, 0, 5.6, 0.16, 160, '#7b5a3c');
      for (let j = 0; j < 26; j++) {
        if (Math.abs(j - 13) < 2) continue;
        const z = -78 + j * 6;
        s.add('blob', x, 0.9, z, 4.4, 1.9, 5, '#4f8a38', { shade: 0.6 });
        for (const [a, b] of [[-1.2, -1.2], [1, 0.4], [-0.6, 1.7]]) {
          s.add('disc', x + a, 2.05, z + b, 1.3, 1, 1.3, '#f2c230', { rx: 0.5 });
          s.add('disc', x + a, 2.1, z + b + 0.03, 0.55, 1, 0.55, '#5a3a20', { rx: 0.5 });
        }
      }
    }
    s.add('taper', 80, 7, 70, 10, 14, 10, WHITE);
    s.add('cone', 80, 15.4, 70, 7, 4, 7, '#7a4a3a');
    s.add('pane', 80, 1.4, 65.1, 1.6, 2.8, 1, '#31506e', { ry: Math.PI });
    spin({ x: 80, y: 13, z: 65.6, axis: 'z', speed: 0.5, far: 500 }, (r) => {
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * TAU;
        r.add('slab', -Math.sin(a) * 4.6, Math.cos(a) * 4.6, 0, 0.24, 9.2, 0.2, DARK, { rz: a });
        r.add('slab', -Math.sin(a + 0.13) * 5.4, Math.cos(a + 0.13) * 5.4, 0, 1.5, 7, 0.06, '#f4eee2', { rz: a });
      }
    });
    ground(s, 160, 5, '#c9a878', 0.2, -17, 0);
    for (const x of [-100, 66]) gate(s, x, 0, Math.PI / 2, 8, 'SUNFLOWERS', '#f2a93a', '#7a4a3a');
    // Photo frame in the middle of the walk
    for (const e of [-1, 1]) s.add('box', -18 + e * 2.6, 2.2, -4.5, 0.4, 4.4, 0.4, '#e4572e');
    for (const y of [1, 4.4]) s.add('slab', -18, y, -4.5, 5.6, 0.4, 0.3, '#e4572e');
    for (let i = 0; i < 12; i++) s.add('disc', -20.6 + i * 0.47, 4.75, -4.5, 0.55, 1, 0.55, '#f2c230', { rx: Math.PI / 2, near: true });
    for (let x = -90; x <= 54; x += 16) {
      lamp(s, x, 3, 3);
      bench(s, x + 8, -3.6);
    }
    for (const [x, z] of [[-66, 33], [-10, -45], [30, 51]]) {
      s.add('post', x, 1.9, z, 0.2, 3.8, 0.2, DARK);
      s.add('slab', x, 2.9, z, 2.6, 0.2, 0.2, DARK);
      s.add('slab', x, 2.5, z, 1.2, 1.1, 0.4, '#3f7fbf');
      s.add('ball', x, 3.6, z, 0.8, 0.8, 0.8, '#e0c27a');
      s.add('cone', x, 4.2, z, 1.4, 0.7, 1.4, '#a8362c');
    }
    // Yard of the old mill: path, flower cart, hives and tables
    ground(s, 4, 62, '#c9a878', 0.06, 74, 31);
    ground(s, 9, 4, '#c9a878', 0.07, 76.5, 62);
    ground(s, 14, 4, '#c9a878', 0.08, 67, 0);
    s.add('slab', 68, 1, 52, 3, 0.7, 1.6, WOOD, N);
    for (const e of [-1, 1]) s.add('cyl', 68 + e * 1, 0.55, 52.9, 1.1, 0.14, 1.1, DARK, { rx: Math.PI / 2, near: true });
    for (let i = 0; i < 12; i++) s.add('disc', 66.8 + (i % 4) * 0.8, 1.55 + (i % 3) * 0.1, 51.5 + Math.floor(i / 4) * 0.5, 0.7, 1, 0.7, '#f2c230', { rx: 0.4, near: true });
    for (let i = 0; i < 6; i++) {
      const [x, z] = [88 + (i % 2) * 3, 20 + i * 3];
      s.add('box', x, 0.3, z, 1, 0.6, 1, DARK, N);
      s.add('box', x, 1, z, 1.2, 0.8, 1.2, i % 2 ? '#f6e0a0' : WHITE, N);
      s.add('hip', x, 1.6, z, 1.5, 0.4, 1.5, '#7a4a3a', N);
    }
    for (const [x, z, i] of [[86, 56, 2], [92, 62, 4], [68, 66, 0]]) table(s, x, z, i);
    sign(s, -92, 5, Math.PI / 2, '#7a4a3a');
    sign(s, 70, 40, -Math.PI / 2, '#7a4a3a');
    paling(s, 64, 80, 100, 80, WHITE, 1.1);
    paling(s, 100, 6, 100, 80, WHITE, 1.1);
    bikes(s, 70, 8, 5);
  },

  millpond(s, p, spin) {
    s.add('cyl', 14, 0.06, 0, 92, 0.12, 78, '#b9a98c');
    water(s, 'disc', 14, 0, 88, 74, 0.14);
    s.add('box', -46, 4, 0, 11, 8, 13, '#b9ad9a');
    s.add('gable', -46, 9.8, 0, 14, 3.6, 13, '#7a4a3a', { ry: Math.PI / 2 });
    for (const z of [-3.4, 3.4]) s.add('pane', -40.3, 5, z, 1.6, 1.6, 1, '#2f5870', { ry: Math.PI / 2, kind: 'glass', lit: 0.9 });
    spin({ x: -39, y: 3.4, z: 0, axis: 'x', speed: 0.5, far: 350 }, (r) => {
      for (const x of [-0.8, 0.8]) r.add('ring', x, 0, 0, 7, 7, 14, WOOD, { ry: Math.PI / 2 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        r.add('slab', 0, Math.cos(a) * 3.3, Math.sin(a) * 3.3, 1.8, 1.1, 0.12, WOOD, { rx: a });
        r.add('slab', 0, Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0.16, 3.4, 0.16, DARK, { rx: a });
      }
    });
    s.add('box', 40, 0.3, 30, 4, 0.6, 26, '#a9835c');
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      s.add('blob', 14 + Math.cos(a) * 46, 0.7, Math.sin(a) * 39, 2.2, 1.8, 2, i % 3 ? '#4f8a38' : '#8aa84a');
    }
    for (let i = 0; i < 16; i++) s.add('disc', 14 + (rnd(i, 21) - 0.5) * 60, 0.2, (rnd(i, 22) - 0.5) * 50, 2, 1, 2, '#4f9a4a');
    fence(s, -78, -52, 78, -52);
    gate(s, 75, 0, Math.PI / 2, 7, 'MILLPOND', '#7a4a3a', '#8aa84a');
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU;
      if (i % 3) reeds(s, 14 + Math.cos(a) * 43, Math.sin(a) * 36, i);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.35;
      const [x, z] = [14 + Math.cos(a) * 49.5, Math.sin(a) * 43];
      bench(s, x, z, Math.atan2(14 - x, -z));
      lamp(s, x + Math.sin(a) * 2.4, z - Math.cos(a) * 2.4);
    }
    for (let i = 0; i < 12; i++) duck(s, 14 + (rnd(i, 131) - 0.5) * 56, (rnd(i, 132) - 0.5) * 44, rnd(i, 133) * TAU, i % 4 ? WHITE : '#6b5a3c', 0.34);
    boat(s, 36.6, 24, 0, '#e4572e');
    boat(s, 43.4, 32, 0.1, '#2e9cca');
    boat(s, 4, -8, 1.1, '#f6ae2d');
    for (const [x, z, ry] of [[34, 20, -0.6], [1, -6, 2.2]]) {
      s.add('trunk', x, 0.6, z, 0.45, 1.2, 0.45, DARK);
      pelican(s, x, z, ry, 1.2);
    }
    for (let z = 18; z <= 42; z += 6) for (const x of [38.2, 41.8]) s.add('box', x, 0.8, z, 0.24, 1.6, 0.24, DARK, N);
    for (const e of [-1, 1]) s.add('slab', 40 + e * 1.8, 1.45, 30, 0.1, 0.1, 24, WOOD, N);
    for (let i = 0; i < 3; i++) s.add('slab', 40.6, 1.9, 19 + i * 4, 3, 0.05, 0.05, DARK, { rz: 0.4, ry: 0.3, near: true });
    // Mill door, sacks, cart and sign
    s.add('pane', -40.4, 1.4, 0, 1.6, 2.8, 1, '#5a3a20', { ry: Math.PI / 2 });
    for (let i = 0; i < 7; i++) s.add('blob', -44 + (i % 4) * 0.9, 0.45 + Math.floor(i / 4) * 0.6, 8 + (i % 2) * 0.3, 0.9, 0.9, 0.7, '#e6dcc2', { leaf: false, near: true });
    s.add('slab', -52, 0.9, 10, 3, 0.6, 1.8, WOOD, N);
    for (const e of [-1, 1]) s.add('cyl', -52, 0.65, 10 + e * 1.05, 1.3, 0.16, 1.3, DARK, { rx: Math.PI / 2, near: true });
    for (let i = 0; i < 3; i++) barrel(s, -45 + i, -8.5);
    sign(s, -54, -10, 0, '#7a4a3a', 2.6, 'OLD MILL');
    ground(s, 30, 4, '#c9b48f', 0.16, -62, 12);
    for (const [x, z] of [[-70, 36], [-58, 46], [66, -40], [72, 34]]) {
      s.add('taper', x, 2, z, 1, 4, 1, DARK);
      s.add('blob', x, 5, z, 7, 4.5, 7, '#7fae4c');
      for (let i = 0; i < 9; i++) s.add('blob', x + Math.cos(i * 0.7) * 3.2, 3.6, z + Math.sin(i * 0.7) * 3.2, 1.3, 3, 1.3, '#8aa84a', N);
    }
    for (const [x, z] of [[-62, -30], [-54, -38], [64, 44]]) picnic(s, x, z, x);
    for (const [x, z] of [[-50, 18], [-56, 20], [70, 8], [70, -8]]) flowers(s, x, z, 4, 3, x + 90);
  },

  orchard(s) {
    for (let i = 0; i < 17; i++) for (let j = 0; j < 9; j++) {
      const x = -92 + i * 10;
      const z = -48 + j * 12;
      s.add('post', x, 0.8, z, 0.4, 1.6, 0.4, DARK);
      s.add('blob', x, 2.7, z, 4.2, 3.4, 4.2, '#3f7f3a', { shade: 0.6 });
      for (let f = 0; f < 5; f++) s.add('blob', x + Math.cos(f * 1.3 + i) * 1.9, 2.3 + (f % 3) * 0.6, z + Math.sin(f * 1.3 + i) * 1.9, 0.5, 0.5, 0.5, j % 2 ? '#f08a24' : '#f3d03a');
    }
    hut(s, 88, -40, 14, 10, 4.2, '#d8cbb4', '#4d6b45');
    gate(s, -100, 6, Math.PI / 2, 7, 'CITRUS', '#f08a24', '#4d6b45');
    ground(s, 200, 4, '#c9b48f', 0.05, -3, 6);
    for (const z of [-54, 54]) paling(s, -98, z, 70, z, WHITE, 1.1);
    for (let i = 0; i < 16; i++) {
      const [x, z] = [-87 + i * 10, i % 2 ? 9.6 : 2.4];
      for (let k = 0; k < 3; k++) crate(s, x + (k % 2) * 0.85, z, i + k, k === 2 ? 0.66 : 0, i % 3 ? '#f08a24' : '#f3d03a');
    }
    // Picking ladders against the trunks
    for (let i = 0; i < 9; i++) {
      const [x, z] = [-90 + i * 18, i % 2 ? 12 : 0];
      for (const u of [-0.45, 0.45]) s.add('slab', x + u, 1.6, z + 2.2, 0.1, 3.4, 0.1, '#e0c27a', { rx: -0.3, near: true });
      for (let k = 0; k < 6; k++) s.add('slab', x, 0.4 + k * 0.5, z + 2.67 - k * 0.15, 0.9, 0.07, 0.14, '#e0c27a', N);
    }
    for (let x = -90; x <= 60; x += 25) lamp(s, x, 4, 3);
    // Selling yard beside the house
    ground(s, 24, 30, '#c9b48f', 0.06, 84, -12);
    stall(s, 78, -14, 2, ['#f08a24', '#f3d03a']);
    stall(s, 88, -8, 1, ['#f3d03a', '#f08a24', '#8ab83a']);
    for (const [x, z] of [[78, -14], [88, -8]]) for (let i = 0; i < 9; i++) s.add('blob', x - 2 + i * 0.5, 1.5, z + ((i % 3) - 1) * 0.3, 0.42, 0.4, 0.42, i % 2 ? '#f08a24' : '#f3d03a', { leaf: false, near: true });
    for (let i = 0; i < 12; i++) crate(s, 92 + (i % 3) * 0.9, -22 + Math.floor(i / 3), i, 0, i % 3 ? '#f08a24' : '#f3d03a');
    // A big orange to be seen from the road
    s.add('post', 74, 2.5, 6, 0.5, 5, 0.5, WHITE);
    s.add('ball', 74, 7, 6, 4.4, 4.4, 4.4, '#f08a24');
    s.add('blob', 74.9, 9.3, 6, 1.8, 0.4, 0.9, '#3f7f3a', { rz: 0.4 });
    car(s, 80, 16, 1.57, '#e4572e');
    car(s, 80, 20, 1.57, '#f4eee2');
    sign(s, -94, 12, Math.PI / 2, '#4d6b45', 3, 'ORCHARD');
    barrel(s, 84, -34);
    barrel(s, 85.2, -34, '#2a6f6a');
  },

  market(s) {
    ground(s, 54, 50, '#d2b48c');
    STALLS.forEach(([x, z], i) => stall(s, x, z, i));
    for (const x of [-26, 26]) s.add('post', x, 3, -1, 0.2, 6, 0.2, STEEL);
    lights(s, -26, -1, 26, -1, 6, 26);
    s.add('cyl', 0, 0.4, -1, 5, 0.8, 5, WHITE);
    water(s, 'disc', 0, -1, 4.2, 4.2, 0.82);
    s.add('taper', 0, 1.4, -1, 1, 1.6, 1, WHITE);
    for (const e of [-1, 1]) {
      gate(s, 0, e * 25, 0, 8, 'MARKET', e > 0 ? '#e4572e' : '#2a9d8f');
      for (const x of [-24, 24]) palm(s, x, e * 22, 6, x + e);
      bunting(s, -26, e * 9, 26, e * 9, 5, 36);
      for (const x of [-26, 26]) s.add('post', x, 2.5, e * 9, 0.14, 5, 0.14, STEEL, N);
    }
    STALLS.forEach(([x, z], i) => {
      const e = z > 0 ? 1 : -1;
      board(s, x, 3.5, z + 1.95, ['FRUIT', 'FLOWERS', 'FISH', 'POTS', 'BREAD', 'HERBS', 'CHEESE', 'CLOTH'][i], 3.6, BRIGHT[(i + 2) % 6]);
      for (let k = 0; k < 3; k++) crate(s, x - 1.6 + k * 1.2, z + e * 2.4, i + k);
      if (i % 4 === 0) for (let k = 0; k < 7; k++) s.add('slab', x - 1.8 + k * 0.6, 2.45 - (k % 2) * 0.2, z, 0.34, 0.6, 0.3, BRIGHT[k % 6], N);
      else if (i % 4 === 1) for (let k = 0; k < 5; k++) s.add('cone', x - 2 + k, 1.55, z + 0.5, 0.45, 0.5, 0.45, '#e79ab5', { rx: Math.PI, near: true });
      else if (i % 4 === 2) for (let k = 0; k < 6; k++) s.add('blob', x - 2 + k * 0.8, 1.3, z + 0.55, 0.3, 0.22, 0.75, k % 2 ? '#c9ced1' : '#e07b4f', { leaf: false, near: true });
      else for (let k = 0; k < 4; k++) s.add('taper', x - 1.8 + k * 1.2, 1.5, z + 0.5, 0.6, 0.8, 0.6, '#b5652f', N);
    });
    for (const [x, z, i] of [[-16, -1, 0], [-9, -2, 3], [10, 0, 1], [17, -1, 4]]) table(s, x, z, i);
    for (const x of [-4.5, 4.5]) flowers(s, x, -6, 3, 1.6, x + 20);
    for (const x of [-4.5, 4.5]) flowers(s, x, 4, 3, 1.6, x + 30);
    for (const [x, z] of [[-24, -6], [24, 4], [-12, -22], [13, 21]]) {
      barrel(s, x, z);
      bin(s, x + 1.2, z);
    }
    bikes(s, 17, 22, 5);
    bikes(s, -17, -22, 5);
    for (let i = 0; i < 16; i++) s.add('floor', -21 + (i % 8) * 6, 0.07, i < 8 ? -5 : 3, 3, 1, 3, '#c29a72', N);
    s.add('ball', 0, 2.4, -1, 0.7, 0.7, 0.7, '#f3c659');
  },

  palmhouse(s) {
    ground(s, 54, 50, '#6aa552');
    ground(s, 4, 50, '#d9cbb2', 0.07);
    s.add('box', 0, 0.5, 0, 26, 1, 18, WHITE);
    s.add('box', 0, 4, 0, 25, 6, 17, '#a9d8cf', { kind: 'glass', lit: 0.35 });
    s.add('dome', 0, 7, 0, 25, 11, 17, '#a9d8cf', { kind: 'glass', lit: 0.35 });
    for (let i = 0; i <= 8; i++) for (const e of [-1, 1]) s.add('box', -12.5 + i * 3.125, 4, e * 8.55, 0.22, 6, 0.22, WHITE);
    s.add('slab', 0, 7, 0, 25.6, 0.36, 17.6, WHITE);
    s.add('ring', 0, 7.1, 0, 25.2, 11, 25.2, WHITE);
    s.add('ball', 0, 12.9, 0, 0.9, 0.9, 0.9, '#f3c659');
    for (let i = 0; i < 28; i++) s.add('blob', (i % 2 ? 1 : -1) * (6 + (i % 7) * 2.8), 0.5, (i < 14 ? 1 : -1) * (13 + (i % 4) * 2.6), 1.8, 1.1, 1.8, ['#62b05a', '#ff8ec0', '#72b848', '#ff6aa8', '#52984a', '#ffc050'][i % 6]);
    gate(s, 0, 25, 0, 7, 'PALM HOUSE', '#2a6f6a', '#f3c659');
    border(s, 52, 50, '#2a6f6a', 1, 8);
    // Porch, doors and steps
    s.add('box', 0, 0.3, 9.9, 7, 0.6, 2.2, '#c9bfae');
    for (const x of [-3, 3]) s.add('post', x, 2.5, 10.4, 0.45, 5, 0.45, WHITE);
    s.add('slab', 0, 5.1, 9.6, 7.4, 0.3, 2.4, WHITE);
    s.add('gable', 0, 5.95, 9.7, 7.4, 1.4, 2.2, '#2a6f6a', { ry: Math.PI / 2 });
    s.add('pane', 0, 2.5, 8.72, 3.4, 3.8, 1, '#31506e', { kind: 'glass', lit: 0.9 });
    s.add('pane', 0, 2.5, 8.78, 0.14, 3.8, 1, WHITE);
    s.add('box', 0, 0.15, 11.4, 6, 0.3, 0.8, '#c9bfae', N);
    for (let x = -10.9; x < 12; x += 3.125) if (Math.abs(x) > 3) for (const y of [2.5, 4.8]) s.add('slab', x, y, 8.6, 3, 0.1, 0.06, WHITE, N);
    for (const [x, z] of [[-18, 12], [18, 12], [-19, -12], [19, -12], [-9, -19], [9, -19], [0, -21]]) palm(s, x, z, 7 + rnd(x, z) * 2.5, x);
    for (const e of [-1, 1]) {
      flowers(s, e * 8, 13, 9, 3, e + 3);
      flowers(s, e * 8, 20, 9, 2.4, e + 9);
      flowers(s, e * 16, 0, 2.4, 11, e + 15);
      hedge(s, e * 3, 16.5, 0.8, 9);
      for (const z of [15, 21]) lamp(s, e * 4.2, z, 3);
      bench(s, e * 9, 16.6, Math.PI);
    }
    // Fountain behind the path side
    s.add('cyl', -15, 0.3, 17, 6, 0.6, 6, WHITE);
    water(s, 'disc', -15, 17, 5.2, 5.2, 0.62);
    s.add('taper', -15, 1.3, 17, 0.8, 1.6, 0.8, WHITE, N);
    s.add('cyl', -15, 2.1, 17, 2.2, 0.16, 2.2, WHITE, N);
    s.add('post', -15, 2.7, 17, 0.14, 1.2, 0.14, '#bfeef5', { kind: 'glow', near: true });
    wader(s, 16, 18, -0.8, '#f08aa8');
    wader(s, 17.6, 19, -0.3, '#f08aa8');
    sign(s, 6, 22, -0.4);
    bikes(s, -13, 23, 5);
    bin(s, 4, 23);
  },

  drivein(s) {
    ground(s, 46, 46, '#4d5054');
    s.add('box', 0, 8, -21, 30, 13, 1.4, WHITE);
    s.add('pane', 0, 8.3, -20.2, 27, 11, 1, '#cfe6ff', { kind: 'glow' });
    s.add('disc', 5, 9.6, -20.1, 5, 1, 5, '#ff9b6a', { rx: Math.PI / 2, kind: 'glow' });
    s.add('pane', 0, 4.4, -20.05, 27, 3.2, 1, '#3a5f9a', { kind: 'glow' });
    s.add('box', 0, 1.8, 14, 8, 3.6, 6, '#d9483b');
    s.add('slab', 0, 3.8, 14, 9.4, 0.4, 7.4, WHITE);
    for (let i = 0; i < 12; i++) s.add('post', -19 + (i % 6) * 7.6, 0.7, i < 6 ? -8 : 2, 0.16, 1.4, 0.16, '#f3c659');
    // Lit frame round the screen and a picture on it
    for (let x = -14.4; x <= 14.4; x += 1.8) for (const y of [1.75, 14.3]) s.add('box', x, y, -20.2, 0.3, 0.3, 0.3, '#ffd98a', GLOW);
    for (let y = 3.5; y < 14; y += 1.8) for (const x of [-14.4, 14.4]) s.add('box', x, y, -20.2, 0.3, 0.3, 0.3, '#ffd98a', GLOW);
    s.add('pane', -8, 8.4, -19.98, 0.7, 5, 1, '#23233a', { rz: -0.12, kind: 'glow' });
    for (let i = 0; i < 5; i++) s.add('pane', -7.7 + Math.cos(i * 1.25) * 1.7, 10.9 + Math.sin(i * 1.25) * 0.8, -19.96 + i * 0.004, 3.6, 0.55, 1, '#23233a', { rz: Math.sin(i * 1.25) * 0.5, kind: 'glow' });
    s.add('gable', 6, 6.8, -20, 0.02, 2.6, 2.4, '#fff3cf', { ry: Math.PI / 2, kind: 'glow' });
    s.add('pane', 6, 5.35, -19.94, 4, 0.5, 1, '#d9483b', { kind: 'glow' });
    for (const x of [-12, 12]) s.add('slab', x, 7, -21.9, 0.5, 15, 0.5, '#8d989e', { rx: 0.14 });
    // Parked cars facing the screen
    for (let i = 0; i < 12; i++) {
      if (i === 8) continue;
      car(s, -16.4 + (i % 6) * 7.6, i < 6 ? -8 : 2, Math.PI, BRIGHT[(i * 5) % 6]);
    }
    for (let i = 0; i < 12; i++) s.add('box', -19 + (i % 6) * 7.6, 1.45, i < 6 ? -8 : 2, 0.4, 0.3, 0.3, '#444a4e', N);
    // Snack bar front
    s.add('pane', 0, 1.9, 10.96, 5, 1.6, 1, '#ffd98a', { kind: 'glass', lit: 1 });
    s.add('slab', 0, 1.05, 10.8, 5.6, 0.14, 0.5, WHITE);
    for (let i = 0; i < 9; i++) s.add('slab', -3.56 + i * 0.89, 3.05, 10.3, 0.89, 0.09, 1.6, i % 2 ? '#d9483b' : WHITE, { rx: -0.4 });
    for (const x of [-3, 3]) s.add('pane', x, 1.6, 17.04, 1.4, 2.6, 1, '#31506e', N);
    s.add('slab', 0, 5, 14, 6, 1.6, 0.3, '#31506e');
    write(frame(s, 0, 14), 'SNACKS', 5, 0.2, 5.4, 1, '#ffd98a');
    s.add('cyl', 4.2, 4.6, 12.6, 1.2, 1.2, 1.2, '#f4eee2', N);
    for (let i = 0; i < 9; i++) s.add('blob', 4.2 + Math.cos(i * 2.3) * 0.4, 5.35 + (i % 3) * 0.14, 12.6 + Math.sin(i * 2.3) * 0.4, 0.45, 0.45, 0.45, '#ffe2a6', { leaf: false, near: true });
    s.add('box', 0, 4.4, 11.6, 1.2, 0.8, 0.8, '#23233a', N);
    // Entrance from the road
    gate(s, -13, 22, 0, 8, 'DRIVE IN', '#31506e', '#ff5fa2');
    booth(s, -7, 21, 0, '#f6ae2d');
    s.add('box', 18, 3.5, 20, 0.6, 7, 0.6, STEEL);
    s.add('slab', 18, 8.4, 20, 6, 3, 0.4, '#d65db1');
    write(frame(s, 18, 20), 'SUNDOWN', 8.9, 0.24, 5.4, 0.9);
    write(frame(s, 18, 20), 'DRIVE IN', 7.7, 0.24, 5, 0.8, '#8ae6ff');
    for (let x = 15.2; x < 21; x += 0.8) s.add('box', x, 10.05, 20, 0.24, 0.24, 0.24, '#ffd98a', GLOW);
    for (let x = -20; x <= 20; x += 8) lamp(s, x, 9, 3);
    table(s, 9, 16, 4);
    table(s, 13, 13, 1);
    bin(s, 5, 17);
    bikes(s, 9, 21, 4);
  },

  skatepark(s) {
    ground(s, 44, 44, '#b9bcbd');
    for (const e of [-1, 1]) {
      for (let i = 0; i < 6; i++) s.add('slab', e * (20.6 - i * 1.1), 0.15 + (5 - i) ** 2 * 0.09, 0, 1.4, 0.16, 30, '#a8763f', { rz: e * (5 - i) * 0.17 });
      s.add('slab', e * 21.6, 2.4, 0, 0.3, 0.2, 30, STEEL);
    }
    s.add('gable', 0, 0.5, -8, 9, 1, 6, '#d65db1');
    s.add('box', 0, 0.35, 8, 10, 0.7, 2.4, '#2e9cca');
    s.add('slab', 0, 0.9, 15, 9, 0.12, 0.12, '#f6ae2d');
    for (const x of [-4, 4]) s.add('box', x, 0.45, 15, 0.12, 0.9, 0.12, '#f6ae2d');
    for (const [x, c] of [[-12, '#e4572e'], [0, '#f6ae2d'], [12, '#2a9d8f']]) s.add('floor', x, 0.07, 0, 5, 1, 5, c);
    border(s, 45, 45, STEEL, 1.1, 10);
    gate(s, 0, 22.5, 0, 8, 'SKATE', '#2b2b33', '#f6ae2d');
    // Painted wall with bright shapes
    s.add('box', 0, 1.6, -20.5, 26, 3.2, 0.5, '#4d5054');
    for (let i = 0; i < 22; i++) {
      const x = -11.5 + i * 1.1;
      s.add('pane', x, 0.9 + rnd(i, 141) * 1.3, -20.22 + (i % 5) * 0.012, 1.2 + rnd(i, 142) * 1.4, 0.4 + rnd(i, 143), 1, BRIGHT[i % 6], { rz: rnd(i, 144) * 2 - 1 });
      s.add('disc', x + 0.4, 0.8 + rnd(i, 145) * 1.6, -20.15 + (i % 3) * 0.004, 0.5, 1, 0.5, i % 2 ? WHITE : '#23233a', { rx: Math.PI / 2, near: true });
    }
    // Stairs and hand rail up to a deck
    for (let i = 0; i < 4; i++) s.add('box', 13, 0.15 + i * 0.15, -11 - i * 0.8, 6, 0.3 + i * 0.3, 0.8, i % 2 ? '#a7abad' : '#989da0');
    s.add('box', 13, 0.6, -15.9, 6, 1.2, 4, '#a7abad');
    s.add('slab', 13, 1.5, -11.9, 0.12, 0.12, 3.4, '#e4572e', { rx: 0.36 });
    for (const [z, h] of [[-10.6, 1], [-13.2, 1.8]]) s.add('post', 13, h / 2, z, 0.12, h, 0.12, '#e4572e', N);
    for (const e of [-1, 1]) {
      for (let z = -14; z <= 14; z += 7) s.add('post', e * 21.6, 1.2, z, 0.16, 2.4, 0.16, STEEL);
      for (const z of [-19, 19]) {
        s.add('post', e * 20, 4, z, 0.25, 8, 0.25, '#3d4a52');
        s.add('slab', e * 20, 8.1, z, 1.6, 0.6, 0.4, '#fff3cf', { kind: 'glow', ry: e * 0.7 });
      }
      bench(s, e * 10, 19, Math.PI);
    }
    // Boards, drinks cart, bikes and bins
    [[-7, 4], [6, -3], [3, 12], [-13, 13]].forEach(([x, z], i) => {
      s.add('slab', x, 0.18, z, 0.3, 0.06, 1, BRIGHT[i], { ry: i, near: true });
      for (const e of [-0.35, 0.35]) s.add('box', x + Math.sin(i) * e, 0.11, z + Math.cos(i) * e, 0.3, 0.1, 0.12, '#23233a', { ry: i, near: true });
    });
    s.add('box', -14, 0.8, 17, 2.4, 1.4, 1.2, '#2a9d8f');
    s.add('cone', -14, 2.9, 17, 3, 0.8, 3, '#f6ae2d');
    s.add('post', -14, 2.1, 17, 0.1, 1.2, 0.1, WHITE, N);
    bikes(s, 14, 18, 6);
    bin(s, -18, 8);
    bin(s, 18, -3);
    for (const z of [-4, 4]) s.add('floor', 0, 0.09, z, 30, 1, 0.14, WHITE, N);
  },

  slides(s) {
    ground(s, 50, 50, '#f0dfb6');
    s.add('cyl', 0, 0.14, 10, 30, 0.28, 24, WHITE);
    water(s, 'disc', 0, 10, 27, 21, 0.32);
    s.add('box', 0, 6, -14, 7, 12, 7, '#f7a8bf');
    s.add('cone', 0, 14, -14, 9, 4, 9, '#e4577e');
    [['#58c4c4', -5], ['#f6ae2d', 0], ['#e4577e', 5]].forEach(([c, x]) => {
      s.add('slab', x, 6.2, -1.6, 2.4, 0.3, 21, c, { rx: 0.56 });
      for (const e of [-1.2, 1.2]) s.add('slab', x + e, 6.6, -1.6, 0.16, 0.8, 21, c, { rx: 0.56 });
    });
    s.add('box', 18, 1.6, 18, 8, 3.2, 6, '#58c4c4');
    s.add('slab', 18, 3.4, 18, 9.4, 0.36, 7.4, WHITE);
    border(s, 52, 52, '#f08aa8', 1, 9);
    gate(s, 0, 26, 0, 8, 'FLAMINGO', '#e4577e', '#58c4c4');
    // Tower: windows, ladder at the back, deck rail and flag
    for (const y of [3.5, 7.5]) for (const e of [-1, 1]) s.add('pane', e * 3.53, y, -14, 1.4, 1.6, 1, '#2f5870', { ry: (e * Math.PI) / 2, kind: 'glass', lit: 0.9 });
    s.add('pane', 0, 1.3, -17.53, 1.6, 2.6, 1, '#31506e', { ry: Math.PI });
    for (const u of [-1.9, 1.9]) s.add('slab', u, 6, -17.7, 0.16, 12.6, 0.16, WHITE);
    for (let y = 3.2; y < 12; y += 0.6) s.add('slab', 0, y, -17.7, 3.8, 0.08, 0.08, WHITE, N);
    s.add('slab', 0, 12.1, -14, 8.6, 0.3, 8.6, WHITE);
    for (let i = -4; i <= 4; i += 2) for (const e of [-4.1, 4.1]) {
      s.add('box', i, 12.7, -14 + e, 0.14, 1, 0.14, '#e4577e', N);
      s.add('box', e, 12.7, -14 + i, 0.14, 1, 0.14, '#e4577e', N);
    }
    s.add('post', 0, 17, -14, 0.14, 2.4, 0.14, WHITE);
    s.add('slab', 0.8, 17.7, -14, 1.5, 0.8, 0.06, '#f6ae2d');
    // The big pink bird that names the place
    s.add('box', -18, 0.4, 19, 3, 0.8, 3, '#b9b4a6');
    for (const u of [-0.4, 0.4]) s.add('post', -18 + u, 2.2, 19, 0.2, 2.8, 0.2, '#e07b4f');
    s.add('blob', -18, 4.2, 19, 2, 1.8, 3.4, '#f08aa8', { leaf: false });
    s.add('post', -18, 5.6, 20.3, 0.5, 2.8, 0.5, '#f08aa8', { rx: 0.35 });
    s.add('blob', -18, 7, 21, 0.9, 0.9, 1.3, '#f08aa8', { leaf: false });
    s.add('slab', -18, 6.8, 21.9, 0.3, 0.3, 0.9, '#2b2b33', { rx: 0.4 });
    for (let i = 0; i < 4; i++) wader(s, -8 + i * 5.2, 9 + (i % 2) * 6, i * 1.9, '#f08aa8');
    for (let i = 0; i < 6; i++) s.add('ring', -9 + i * 3.6, 0.45, 16 - (i % 3) * 3, 1.6, 1.6, 6, BRIGHT[i], { rx: Math.PI / 2, near: true });
    for (let i = 0; i < 5; i++) {
      const z = -8 + i * 6;
      s.add('slab', 20, 0.4, z, 2.2, 0.14, 0.9, WHITE, N);
      s.add('slab', 20, 0.45, z, 1.4, 0.08, 0.92, BRIGHT[i], N);
      if (i % 2 === 0) table(s, 22.8, z + 2.6, i);
    }
    for (let i = 0; i < 4; i++) {
      s.add('box', -21, 1.2, -12 + i * 4, 3, 2.4, 3.2, BRIGHT[(i + 1) % 6]);
      s.add('gable', -21, 2.85, -12 + i * 4, 3.6, 0.9, 3.6, WHITE, { ry: Math.PI / 2 });
      s.add('pane', -19.47, 1.05, -12 + i * 4, 1.1, 2, 1, WHITE, { ry: Math.PI / 2, near: true });
    }
    for (const [x, z] of [[-22, -22], [22, -22], [22, 23], [-23, 9], [13, -20], [-13, -20]]) palm(s, x, z, 6 + rnd(x, z) * 2, x + 1);
    board(s, 18, 4, 21.3, 'ICE POPS', 5, '#e4577e', 0.55);
    flowers(s, 9, 23.5, 5, 2, 7);
    flowers(s, -9, 23.5, 5, 2, 8);
  },

  containers(s) {
    ground(s, 50, 54, '#8d8b87');
    CONTAINERS.forEach(([x, z, level], i) => {
      const y = 1.35 + level * 2.7;
      s.add('slab', x, y, z, 12, 2.6, 2.5, ['#b5452f', '#2d6d8f', '#d99a2b', '#3f7a4d', '#7d4a86'][i % 5]);
      for (let j = 0; j < 11; j++) for (const e of [-1, 1]) s.add('slab', x - 5.5 + j * 1.1, y, z + e * 1.27, 0.3, 2.3, 0.12, ['#93361f', '#205573', '#b37d1e', '#30613c', '#63386b'][i % 5]);
      s.add('pane', x - 2.4, y + 0.1, z + 1.4, 2, 1.1, 1, '#2f5870', { kind: 'glass', lit: i % 2 ? 0.9 : 0.1 });
      s.add('pane', x + 2.6, y - 0.2, z + 1.4, 1, 2, 1, WHITE);
    });
    lights(s, -16, 3, 16, 3, 5, 18);
    for (const x of [-16, 16]) s.add('post', x, 2.6, 3, 0.14, 5.2, 0.14, STEEL);
    gate(s, 0, 28, 0, 8, 'BOX ROW', '#d99a2b', '#23233a');
    CONTAINERS.forEach(([x, z, level], i) => {
      const y = 1.35 + level * 2.7;
      const c = BRIGHT[(i + 2) % 6];
      for (let k = 0; k < 4; k++) s.add('slab', x - 3.4 + k * 0.66, y + 0.82, z + 1.75, 0.66, 0.07, 0.9, k % 2 ? WHITE : c, { rx: 0.4 });
      s.add('slab', x - 2.4, y - 0.55, z + 1.5, 2.3, 0.1, 0.4, WOOD, N);
      s.add('slab', x + 2.6, y + 1.05, z + 1.44, 0.3, 0.2, 0.1, '#ffd98a', GLOW);
      write(frame(s, x + 0.4, z + 1.4), ['CAFE', 'BOOKS', 'SHOES', 'PLANTS', 'TACOS'][i % 5], y + 0.45, 0.06, 2.4, 0.45);
      if (level) {
        for (let k = -5; k <= 5; k += 2.5) s.add('box', x + k, y + 1.8, z + 1.1, 0.1, 1, 0.1, STEEL, N);
        s.add('slab', x, y + 2.3, z + 1.1, 11.6, 0.1, 0.1, STEEL);
      } else for (const u of [-5.4, 5]) {
        s.add('box', x + u, 0.35, z + 1.8, 0.8, 0.7, 0.8, '#b5652f', N);
        s.add('blob', x + u, 1.05, z + 1.8, 0.9, 1, 0.9, '#4c9446', N);
      }
    });
    // Courtyard: food cart, tables, stage crates, bikes
    ground(s, 14, 14, '#a9835c', 0.08, 0, -3);
    for (const [x, z, i] of [[-6, -7, 0], [6, -7, 1], [-7, 8, 3], [7, 8, 4], [0, 9, 5]]) table(s, x, z, i);
    s.add('box', 0, 1, -5, 3.4, 1.5, 1.8, '#e4572e');
    s.add('slab', 0, 2.7, -5, 4.2, 0.16, 2.6, WHITE);
    for (const u of [-1.6, 1.6]) {
      s.add('post', u, 2.2, -5, 0.1, 1, 0.1, STEEL, N);
      s.add('cyl', u, 0.35, -4.05, 0.7, 0.14, 0.7, '#23233a', { rx: Math.PI / 2, near: true });
    }
    board(s, 0, 3.05, -3.75, 'TACOS', 3, '#2a9d8f', 0.36);
    bunting(s, -16, -8, 16, -8, 5, 24);
    for (const x of [-16, 16]) s.add('post', x, 2.5, -8, 0.14, 5, 0.14, STEEL, N);
    for (const [x, z] of [[-9, -2], [9, 1], [-24, 4], [24, -4]]) {
      barrel(s, x, z, BRIGHT[Math.abs(x) % 6]);
      crate(s, x + 1.2, z, Math.abs(x));
    }
    bikes(s, -12, 26, 5);
    bin(s, 6, 25);
    car(s, 24, 4, 0, '#2e9cca');
    palm(s, -23, -25, 6, 3);
    palm(s, 23, -25, 7, 4);
    palm(s, -23, 25, 6.4, 5);
    palm(s, 23, 26, 6.8, 6);
  },

  solar(s) {
    for (let i = 0; i < 5; i++) {
      const z = -18 + i * 9;
      for (let j = 0; j < 9; j++) {
        s.add('slab', -16 + j * 4, 1.5, z, 3.8, 0.12, 3, '#1f3a5f', { rx: 0.45, kind: 'glass', lit: 0 });
        s.add('box', -16 + j * 4, 0.7, z, 0.2, 1.4, 0.2, STEEL);
      }
    }
    for (let i = 0; i < 5; i++) {
      const z = -18 + i * 9;
      for (let j = 0; j < 9; j++) {
        const x = -16 + j * 4;
        for (const u of [-1.28, 0, 1.28]) s.add('slab', x + u, 1.53, z + 0.066, 0.05, 0.12, 2.9, '#8fb6d8', { rx: 0.45, near: true });
        s.add('slab', x, 1.5 + 0.066, z + 0.03, 3.7, 0.12, 0.05, '#c9ced1', { rx: 0.45, near: true });
        for (const e of [-1, 1]) s.add('slab', x, 1.5 - e * 0.652 + 0.03, z + e * 1.35, 3.86, 0.14, 0.1, '#c9ced1', { rx: 0.45, near: true });
      }
      ground(s, 38, 1.4, '#c9b48f', 0.06, 0, z + 3.4);
      s.add('box', 19, 0.7, z, 0.8, 1.4, 1.2, '#d9dee0', N);
      s.add('box', 19.42, 1.1, z, 0.04, 0.16, 0.16, '#7cff8a', GLOW);
    }
    border(s, 44, 48, STEEL, 1.6, 7);
    gate(s, 0, 24, 0, 6, 'SALTBOX', '#2e9cca', '#f3c659');
    for (const e of [-1, 1]) sign(s, e * 9, 25, 0, '#d99a2b', 2.4, 'DANGER');
    for (const x of [-20, 20]) for (const z of [-22, 22]) lamp(s, x, z, 4);
    s.add('box', -20, 1.2, 0, 2.4, 2.4, 4, '#e4e2da');
    s.add('slab', -20, 2.5, 0, 2.8, 0.2, 4.4, '#2e9cca');
    s.add('pane', -18.78, 1.1, 0, 1.1, 2, 1, '#31506e', { ry: Math.PI / 2 });
    for (const z of [-7, 7]) {
      s.add('box', -20, 0.8, z, 1.8, 1.6, 2.2, '#7f8c8d');
      for (const u of [-0.6, 0, 0.6]) s.add('post', -20, 2, z + u, 0.18, 0.8, 0.18, '#d9dee0', N);
    }
    for (let i = 0; i < 7; i++) beast(s, -14 + i * 4.6, -13.5 + (i % 4) * 9, i * 2.3, WHITE, '#3a3330', 0.7);
  },

  courts(s) {
    ground(s, 54, 54, '#4d8f7a');
    for (const [x, z, c] of [[-13, -13, '#c96a3f'], [13, -13, '#3f7fbf'], [-13, 13, '#3f7fbf'], [13, 13, '#c96a3f']]) {
      s.add('floor', x, 0.07, z, 22, 1, 13, c);
      for (const e of [-1, 1]) {
        s.add('floor', x, 0.09, z + e * 6.3, 22, 1, 0.14, WHITE);
        s.add('floor', x + e * 10.9, 0.09, z, 0.14, 1, 12.6, WHITE);
        s.add('post', x + e * 11.6, 1.6, z, 0.18, 3.2, 0.18, STEEL);
        s.add('slab', x + e * 11.2, 3.4, z, 0.1, 1.3, 2, WHITE);
        s.add('ring', x + e * 10.7, 3, z, 0.9, 0.9, 0.9, '#e4572e', { rx: Math.PI / 2 });
      }
      s.add('floor', x, 0.09, z, 0.14, 1, 12.6, WHITE);
    }
    border(s, 56, 56, STEEL, 1.4, 8);
    gate(s, 0, 28, 0, 7, 'COURT NINE', '#3f7fbf', '#c96a3f');
    for (const [x, z] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) {
      for (const e of [-1, 1]) {
        for (const v of [-2.2, 2.2]) s.add('floor', x + e * 8.1, 0.11, z + v, 5.5, 1, 0.12, WHITE, N);
        s.add('floor', x + e * 5.4, 0.11, z, 0.12, 1, 4.52, WHITE, N);
        s.add('slab', x + e * 11.14, 3.3, z, 0.03, 0.5, 0.7, '#e4572e', N);
      }
      s.add('disc', x, 0.11, z, 3.6, 1, 3.6, WHITE, N);
      s.add('disc', x, 0.125, z, 3.3, 1, 3.3, x * z > 0 ? '#c96a3f' : '#3f7fbf', N);
      s.add('blob', x + 3 + (z % 5), 0.3, z + 3, 0.5, 0.5, 0.5, '#e4722e', { leaf: false, near: true });
    }
    // Stepped seats along both sides
    for (const e of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        s.add('box', e * (25.4 + r * 0.8), 0.25 + r * 0.25, -13, 0.8, 0.5 + r * 0.5, 16, r % 2 ? '#d9dee0' : STEEL);
        for (let k = 0; k < 8; k++) s.add('slab', e * (25.4 + r * 0.8), 0.56 + r * 0.5, -20 + k * 2, 0.6, 0.1, 1.5, BRIGHT[(k + r) % 6], N);
      }
      for (const z of [-27, 0, 27]) {
        s.add('post', e * 26, 4.5, z, 0.3, 9, 0.3, '#3d4a52');
        s.add('slab', e * 26, 9.1, z, 0.5, 0.7, 2, '#fff3cf', { kind: 'glow' });
      }
      bench(s, e * 25.6, 13, (e * Math.PI) / -2);
    }
    // Scoreboard, ball rack and drinks
    for (const x of [-3, 3]) s.add('post', x, 2, -27, 0.3, 4, 0.3, STEEL);
    s.add('slab', 0, 4.6, -27, 8, 2.4, 0.4, '#23233a');
    write(frame(s, 0, -26.75), 'HOME AWAY', 5.2, 0, 6.6, 0.7, '#ffd98a');
    // Scores as two rows of lit dots
    for (let i = 0; i < 7; i++) for (const x of [-3, 1]) s.add('pane', x + i * 0.32, 4.1 + (i % 2) * 0.25, -26.78, 0.22, 0.22, 1, '#8aff9a', GLOW);
    s.add('slab', -2, 0.8, 0, 3, 0.1, 0.6, STEEL, N);
    for (let i = 0; i < 5; i++) s.add('ball', -3.2 + i * 0.6, 1.1, 0, 0.5, 0.5, 0.5, '#e4722e', N);
    for (const x of [-3.4, -0.6]) s.add('box', x, 0.38, 0, 0.1, 0.76, 0.6, STEEL, N);
    barrel(s, 3, 0, '#2e9cca');
    table(s, 8, 25, 1);
    bikes(s, -12, 26, 6);
    bin(s, 5, 26);
  },

  clock(s) {
    ground(s, 34, 34, '#cdbca2');
    s.add('box', 0, 1, 0, 6.4, 2, 6.4, '#a59a8a');
    s.add('box', 0, 10, 0, 4.6, 20, 4.6, '#d8b98f');
    s.add('slab', 0, 16, 0, 5.4, 0.4, 5.4, WHITE);
    s.add('slab', 0, 20.6, 0, 5.8, 0.6, 5.8, WHITE);
    s.add('hip', 0, 22.6, 0, 5.6, 3.6, 5.6, '#3f7f78');
    for (let i = 0; i < 4; i++) {
      const ry = (i * Math.PI) / 2;
      const [x, z] = [Math.sin(ry), Math.cos(ry)];
      s.add('cyl', x * 2.36, 18.3, z * 2.36, 3.2, 0.12, 3.2, '#fff3cf', { rx: Math.PI / 2, ry, kind: 'glow' });
      s.add('slab', x * 2.5, 18.8, z * 2.5, 0.16, 1.2, 0.1, '#23233a', { ry });
      s.add('slab', x * 2.5 + Math.cos(ry) * 0.4, 18.3, z * 2.5 - Math.sin(ry) * 0.4, 0.9, 0.16, 0.1, '#23233a', { ry });
      bench(s, x * 10, z * 10, ry);
      s.add('box', x * 12 + z * 6, 0.4, z * 12 + x * 6, 2, 0.8, 2, '#a59a8a');
      s.add('blob', x * 12 + z * 6, 1.4, z * 12 + x * 6, 2, 1.8, 2, '#3f7f3a');
    }
    s.add('slab', 0, 3.1, 2.62, 3, 0.3, 0.7, '#3f7f78');
    s.add('pane', 0, 1.5, 3.24, 1.8, 2.9, 1, '#5a3a20', N);
    for (const y of [5.5, 9.5, 13.5]) for (let i = 0; i < 4; i++) {
      const ry = (i * Math.PI) / 2;
      s.add('pane', Math.sin(ry) * 2.34, y, Math.cos(ry) * 2.34, 1.1, 2, 1, '#2f5870', { ry, kind: 'glass', lit: 0.9 });
      s.add('slab', Math.sin(ry) * 2.42, y - 1.15, Math.cos(ry) * 2.42, 1.5, 0.2, 0.3, WHITE, { ry, near: true });
    }
    s.add('post', 0, 25.6, 0, 0.14, 2.6, 0.14, '#f3c659');
    s.add('ball', 0, 27, 0, 0.7, 0.7, 0.7, '#f3c659');
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      s.add('floor', Math.cos(a) * 8, 0.07, Math.sin(a) * 8, 1.2, 1, 2, i % 2 ? '#b5654f' : '#e6d8b8', { ry: -a, near: true });
    }
    for (const x of [-13, 13]) for (const z of [-13, 13]) {
      lamp(s, x, z, 4);
      flowers(s, x * 0.72, z * 1.15, 4, 2, x + z + 40);
    }
    for (let i = -14; i <= 14; i += 4) for (const e of [-1, 1]) if (Math.abs(i) > 3) {
      s.add('post', i, 0.5, e * 16.4, 0.3, 1, 0.3, '#3d4a52', N);
      s.add('post', e * 16.4, 0.5, i, 0.3, 1, 0.3, '#3d4a52', N);
    }
    for (const e of [-1, 1]) {
      bunting(s, e * 13, -13, e * 13, 13, 4, 20);
      table(s, e * 8, -13, e + 2);
    }
    booth(s, -13, 6, Math.PI / 2, '#d65db1');
    bikes(s, 13, -5, 4, Math.PI / 2);
    bin(s, 4.6, 4.6);
    sign(s, 6, 14.5, -0.3, '#3f7f78', 3, 'OLD TOWN');
  },

  koi(s) {
    ground(s, 50, 54, '#6aa552');
    for (const [x, z, w, d] of [[4, 6, 32, 26], [12, -14, 16, 14]]) {
      s.add('cyl', x, 0.08, z, w + 2.4, 0.16, d + 2.4, '#b9b4a6');
      water(s, 'disc', x, z, w, d, 0.2);
    }
    for (let i = 0; i < 9; i++) s.add('slab', 4, 0.5 + Math.sin(((i + 0.5) / 9) * Math.PI) * 1.4, -7 + i * 3, 2.6, 0.2, 3.1, '#b5452f', { rx: -Math.cos(((i + 0.5) / 9) * Math.PI) * 0.161 });
    for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) s.add('post', -14 + a, 2, -16 + b, 0.36, 4, 0.36, '#7e2a22');
    s.add('hip', -14, 5, -16, 12, 2.6, 12, '#3a5560');
    s.add('hip', -14, 6.8, -16, 6, 1.8, 6, '#3a5560');
    s.add('slab', -14, 0.2, -16, 9, 0.4, 9, WOOD);
    for (let i = 0; i < 12; i++) s.add('blob', 4 + (rnd(i, 31) - 0.5) * 22, 0.21, 6 + (rnd(i, 32) - 0.5) * 16, 0.9, 0.12, 0.35, i % 2 ? '#f08a24' : WHITE, { ry: i, leaf: false });
    for (let i = 0; i < 8; i++) s.add(i % 2 ? 'bracts' : 'shrub', -20 + i * 5.6, 1.4, 23, 3.6, 2.4, 3, i % 2 ? '#ff8ec0' : '#52984a');
    border(s, 52, 56, '#7e2a22', 1, 7);
    // Roofed garden gate
    for (const x of [-3, 3]) s.add('box', x, 1.8, 27.5, 0.5, 3.6, 0.5, '#7e2a22');
    s.add('hip', 0, 4.3, 27.5, 8.6, 1.4, 2.6, '#3a5560');
    s.add('slab', 0, 3.4, 27.5, 6.4, 0.5, 0.3, '#b5452f');
    write(frame(s, 0, 27.5), 'KOI GARDEN', 3.4, 0.18, 5.4, 0.36);
    // Bridge rails
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      const y = 0.5 + Math.sin(t * Math.PI) * 1.4;
      for (const x of [2.8, 5.2]) {
        s.add('box', x, y + 0.55, -8.5 + i * 3, 0.16, 1.1, 0.16, '#7e2a22');
        if (i < 9) {
          const up = Math.sin(((i + 1) / 9) * Math.PI) * 1.4 - (y - 0.5);
          s.add('slab', x, y + 1.05 + up / 2, -7 + i * 3, 0.12, 0.12, Math.hypot(3, up), '#b5452f', { rx: -Math.atan2(up, 3) });
        }
      }
    }
    // Pavilion seats, rails and lanterns
    for (const u of [-3.9, 3.9]) {
      s.add('slab', -14 + u, 1.2, -16, 0.16, 0.16, 8, '#7e2a22', N);
      s.add('slab', -14, 1.2, -16 + (u < 0 ? u : -u), 8, 0.16, 0.16, '#7e2a22', N);
      for (const v of [-3.5, 3.5]) s.add('box', -14 + u, 3, -16 + v, 0.36, 0.5, 0.36, '#ff8a5a', GLOW);
    }
    bench(s, -14, -18.6);
    s.add('ball', -14, 7.9, -16, 0.8, 0.8, 0.8, '#f3c659');
    // Cherry trees
    for (const [x, z] of [[-21, 4], [-21, 14], [22, 18], [22, -2], [-6, -24], [2, -25]]) {
      s.add('taper', x, 1.4, z, 0.55, 2.8, 0.55, DARK);
      s.add('flowering', x, 3.5, z, 4, 2.4, 4, '#ffb6d0', { shade: 0.85 });
      s.add('flowering', x + 1.4, 3, z + 0.8, 2.4, 1.6, 2.4, '#ffd2e0', N);
      for (let i = 0; i < 6; i++) s.add('disc', x + (rnd(i, x) - 0.5) * 5, 0.09 + i * 0.002, z + (rnd(i, z) - 0.5) * 5, 0.3, 1, 0.3, '#f7c4d4', N);
    }
    // Stone lanterns, rocks, bamboo and fish
    for (const [x, z] of [[-13.6, 4], [23, 7], [0, 21.4], [-4, -13]]) {
      s.add('box', x, 0.4, z, 0.8, 0.8, 0.8, '#9a968c', N);
      s.add('box', x, 1.05, z, 0.45, 0.5, 0.45, '#ffe2a6', GLOW);
      s.add('hip', x, 1.55, z, 1.3, 0.5, 1.3, '#8a867c', N);
    }
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU;
      s.add('blob', 4 + Math.cos(a) * 17.2, 0.35, 6 + Math.sin(a) * 14.2, 1 + rnd(i, 151), 0.6 + rnd(i, 152) * 0.5, 1.1, '#8f8a82', { leaf: false, near: true });
    }
    for (let i = 0; i < 26; i++) {
      const [x, z] = [19 + rnd(i, 153) * 5, -26 + rnd(i, 154) * 6];
      s.add('post', x, 2, z, 0.16, 4 + rnd(i, 155), 0.16, '#7aa83a', N);
      s.add('blob', x, 4.1, z, 1, 0.6, 1, '#5f9a3e', N);
    }
    for (let i = 0; i < 14; i++) {
      const [x, z] = [4 + (rnd(i, 156) - 0.5) * 24, 6 + (rnd(i, 157) - 0.5) * 18];
      if (i % 2) s.add('disc', x, 0.23 + i * 0.001, z, 1.2, 1, 1.2, '#4f9a4a', N);
      else s.add('blob', x, 0.22, z, 0.5, 0.1, 1.2, '#e4572e', { ry: i, leaf: false, near: true });
    }
    for (let i = 0; i < 6; i++) s.add('cyl', -11 + i * 0.4, 0.07, 1 - i * 2.4, 1.3, 0.12, 1.3, '#b9b4a6', N);
    bench(s, 18, 24, Math.PI);
    bench(s, -20, -4, Math.PI / 2);
    for (const x of [-5.5, 5.5]) lamp(s, x, 25, 2.8);
  },

  kart(s) {
    ground(s, 54, 56, '#6aa552');
    const at = (a) => [Math.cos(a) * 19, Math.sin(a) * 20];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const [x, z] = at(a);
      s.add('box', x, 0.05, z, 7.4, 0.1, 3.7, '#4d5054', { ry: -a });
      for (const e of [-3.9, 3.9]) s.add('box', x + Math.cos(a) * e, 0.18, z + Math.sin(a) * e, 0.5, 0.36, e > 0 ? 3.8 : 2.6, i % 2 ? WHITE : '#d9483b', { ry: -a });
    }
    s.add('box', 0, 1.8, 0, 12, 3.6, 6, WHITE);
    s.add('slab', 0, 3.8, 0, 13, 0.4, 7, '#d9483b');
    for (const x of [15, 23]) s.add('post', x, 2.6, 0, 0.3, 5.2, 0.3, STEEL);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) s.add('slab', 15.5 + i, 5 - j * 0.6, 0, 1, 0.6, 0.2, (i + j) % 2 ? '#23233a' : WHITE);
    for (let i = 0; i < 4; i++) {
      s.add('slab', -8 + i * 3, 0.4, 6.5, 1.1, 0.4, 2, BRIGHT[i]);
      s.add('slab', -8 + i * 3, 0.75, 6, 0.8, 0.6, 0.3, '#23233a');
    }
    border(s, 54, 56, '#e4572e', 1, 9);
    gate(s, 0, 28, 0, 8, 'KARTS', '#e4572e', '#23233a');
    // Kart wheels, numbers and drivers' helmets
    for (let i = 0; i < 4; i++) {
      const x = -8 + i * 3;
      for (const u of [-0.7, 0.7]) for (const v of [-0.7, 0.7]) s.add('cyl', x + u, 0.32, 6.5 + v, 0.56, 0.3, 0.56, '#23233a', { rz: Math.PI / 2, near: true });
      s.add('slab', x, 0.35, 7.75, 1.4, 0.16, 0.16, STEEL, N);
      s.add('ball', x, 1.25, 6.2, 0.5, 0.5, 0.5, BRIGHT[(i + 3) % 6], N);
    }
    // Tyre stacks and corner flags
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.13;
      const [x, z] = [Math.cos(a) * 24.6, Math.sin(a) * 25.6];
      for (let k = 0; k < 3; k++) s.add('cyl', x, 0.2 + k * 0.36, z, 1, 0.32, 1, k % 2 ? '#d9483b' : '#2b2b33', N);
    }
    for (const x of [-25, 25]) for (const z of [-26, 26]) flag(s, x, z, x * z > 0 ? '#f6ae2d' : '#2e9cca');
    // Start lights, podium and timing board
    s.add('slab', 19, 4.1, 0.2, 8.6, 0.2, 0.2, STEEL);
    for (let i = 0; i < 5; i++) s.add('box', 17 + i, 3.85, 0.25, 0.4, 0.4, 0.3, i < 3 ? '#ff4a4a' : '#4aff7a', GLOW);
    ['#c9ced1', '#f3c659', '#c2703d'].forEach((c, i) => {
      const h = i === 1 ? 1.4 : i ? 0.6 : 1;
      s.add('box', -2 + i * 2, h / 2, -6.5, 2, h, 1.6, c);
      s.add('pane', -2 + i * 2, h / 2, -7.32, 0.3, h * 0.6, 1, '#23233a', { ry: Math.PI, near: true });
    });
    s.add('slab', 0, 5.3, 0, 7, 2, 0.3, '#23233a');
    for (const x of [-3, 3]) s.add('post', x, 4.2, 0, 0.16, 0.8, 0.16, STEEL, N);
    write(frame(s, 0, 0), 'TROPICANA', 5.7, 0.18, 6.4, 0.7, '#ffd98a');
    write(frame(s, 0, 0), 'KARTS', 4.8, 0.18, 4, 0.55, '#8ae6ff');
    s.add('pane', -3.6, 1.2, 3.04, 1.4, 2.4, 1, '#31506e');
    s.add('pane', 2.4, 1.9, 3.04, 4, 1.3, 1, '#2f5870', { kind: 'glass', lit: 0.9 });
    for (let i = 0; i < 6; i++) {
      s.add('slab', -6.02, 2.8, -2.5 + i, 0.05, 0.9, 1, BRIGHT[i], N);
      s.add('slab', 6.02, 2.8, -2.5 + i, 0.05, 0.9, 1, BRIGHT[5 - i], N);
    }
    for (let i = 0; i < 5; i++) barrel(s, 7.6 + (i % 2) * 0.3, -3 + i * 1.3, BRIGHT[i]);
    for (const x of [-10, 10]) lamp(s, x, -10, 5);
    table(s, -10, 0, 0);
    table(s, 9.5, 8, 3);
    bin(s, -7, -3);
  },

  bandshell(s) {
    ground(s, 54, 54, '#6aa552');
    ground(s, 5, 34, '#d9cbb2', 0.07, 0, 9);
    s.add('box', 0, 0.6, -16, 24, 1.2, 12, '#a9835c');
    for (let i = 0; i < 4; i++) s.add('ring', 0, 1, -21 + i * 3, 22 - i * 0.6 + i * 1.6, 18 + i * 1.4, 60, i % 2 ? '#58c4c4' : WHITE);
    s.add('dome', 0, 0.8, -21, 22, 18, 5, '#f7a8bf');
    lights(s, -10, -13, 10, -13, 9, 14);
    for (let r = 0; r < 4; r++) for (const x of [-11, -5.5, 5.5, 11]) bench(s, x, 2 + r * 5, Math.PI);
    gate(s, 0, 28, 0, 7, 'BANDSHELL', '#58c4c4', '#f7a8bf');
    border(s, 55, 55, WHITE, 0.9, 9);
    // Stage: steps, drums, microphones, speakers and a keyboard
    s.add('box', 0, 0.3, -9.4, 6, 0.6, 1.2, '#8a6444');
    for (const [x, z, d, h] of [[0, -18, 2, 1.2], [-1.8, -16.8, 1.2, 0.8], [1.8, -16.8, 1.3, 0.9]]) {
      s.add('cyl', x, 1.2 + h / 2, z, d, h, d, '#d9483b', N);
      s.add('cyl', x, 1.24 + h, z, d * 0.9, 0.06, d * 0.9, WHITE, N);
    }
    for (const x of [-2.8, 2.8]) s.add('cyl', x, 2.6, -17.4, 1, 0.06, 1, '#f3c659', N);
    for (const x of [-5, 0, 5]) {
      s.add('post', x, 1.95, -12.6, 0.08, 1.5, 0.08, STEEL, N);
      s.add('box', x, 2.8, -12.6, 0.2, 0.3, 0.2, '#23233a', N);
    }
    for (const x of [-9.5, 9.5]) {
      s.add('box', x, 2.6, -12.4, 1.8, 2.8, 1.4, '#2b2b33');
      for (const y of [2, 3.2]) s.add('disc', x, y, -11.67, 1, 1, 1, '#8d989e', { rx: Math.PI / 2, near: true });
    }
    s.add('slab', -6.4, 2.2, -16, 2.6, 0.2, 0.8, '#23233a', N);
    s.add('slab', -6.4, 2.32, -15.8, 2.4, 0.06, 0.3, WHITE, N);
    for (const x of [-10.5, 10.5]) s.add('post', x, 5, -12.6, 0.2, 8, 0.2, STEEL);
    for (let i = 0; i < 9; i++) s.add('box', -8 + i * 2, 1.35, -10.4, 0.5, 0.3, 0.4, BRIGHT[i % 6], GLOW);
    for (let z = -2; z < 26; z += 7) for (const e of [-1, 1]) lamp(s, e * 3, z);
    for (const e of [-1, 1]) {
      bunting(s, e * 15, -6, e * 15, 22, 5, 24);
      for (const z of [-6, 22]) s.add('post', e * 15, 2.5, z, 0.14, 5, 0.14, WHITE, N);
      for (let z = -18; z <= 18; z += 9) palm(s, e * 24, z, 6 + rnd(z, e) * 2, z + e);
      for (let i = 0; i < 4; i++) {
        const [x, z] = [e * (17.5 + (i % 2) * 3), -2 + i * 6];
        s.add('floor', x, 0.09 + i * 0.002, z, 2.6, 1, 2, BRIGHT[(i + (e > 0 ? 3 : 0)) % 6], { ry: i * 0.6, near: true });
        crate(s, x + 0.6, z + 0.3, i);
      }
      flowers(s, e * 15.5, -17, 3, 8, e + 50);
    }
    stall(s, -18, 23, 3);
    stall(s, 18, 23, 0);
    bikes(s, -9, 25, 5);
    bin(s, 4.5, 24);
  },
};

// Builds every named place into the shared city meshes; returns the parts that keep moving.
export function buildCityPlaces(s, group, materials, track) {
  const movers = [];
  gates.length = 0;
  for (const p of CITY_PLACES) {
    s.at(p.x, p.z, 0, true);
    const spin = (o, draw, drawCabin) => {
      const part = new Sculptor();
      draw(part);
      const obj = part.build(materials, track);
      obj.position.set(p.x + o.x, o.y, p.z + o.z);
      obj.rotation[o.axis] = o.phase || 0;
      const cabins = [];
      if (drawCabin) {
        drawCabin(part.at(0, 0));
        const proto = part.build(materials, track);
        for (let i = 0; i < o.cabins; i++) {
          const a = (i / o.cabins) * TAU;
          const c = proto.clone();
          c.position.set(Math.cos(a) * o.radius, Math.sin(a) * o.radius, 0);
          obj.add(c);
          cabins.push(c);
        }
      }
      group.add(obj);
      movers.push({ obj, axis: o.axis, speed: o.speed, far: o.far, cabins });
    };
    SCENES[p.kind](s, p, spin);
    if (p.w > 100) {
      for (let i = 0; i < 22; i++) {
        const edge = i % 4;
        const t = (rnd(i, p.x) - 0.5) * 0.94;
        const x = p.x + (edge < 2 ? t * p.w : (edge === 2 ? 0.48 : -0.48) * p.w);
        const z = p.z + (edge < 2 ? (edge ? 0.48 : -0.48) * p.d : t * p.d);
        if (gates.every(([gx, gz]) => Math.hypot(x - gx, z - gz) > 16)) buildTree(s, x, z, i + p.x);
      }
    }
  }
  return movers;
}
