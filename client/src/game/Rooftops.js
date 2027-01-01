// What stands on the roofs of the city's houses
import { rnd } from './CityHouses.js';

const METAL = '#9aa3a8';
const DARK = '#3a3f46';
const WOOD = '#8b6b48';
const WHITE = '#f4eee2';
const RED = '#ff3b3b';
const CLOTHS = ['#f7f7f2', '#e4572e', '#2e86ab', '#f6ae2d', '#ff7096', '#7cb518'];
const TANKS = ['#8a5a3c', '#a9b4b8', '#6f8f8a', '#c9b28a'];
const NEONS = ['#ff4fa0', '#38e8ff', '#ffd84d', '#9dff6a'];

const pick = (list, v) => list[Math.floor(v * list.length) % list.length];

// Pitched roofs as drawn by CityHouses: extra width and depth, eaves height above H, rise
const PITCHED = {
  bungalow: { ow: 1.5, od: 1.6, base: -0.4, rise: 2.1 },
  townhouse: { ow: 1, od: 1, base: 0, rise: 2 },
  'spanish-villa': { ow: 2, od: 2, base: 0, rise: 2.6 },
  'harbor-warehouse': { ow: 0.8, od: 0.8, base: 0, rise: 2.2 },
};

// Things standing at (x, z) and facing ry: u runs across, v towards the viewer
const mount = (s, x, z, ry) => (shape, u, y, v, sx, sy, sz, color, opt = {}) => {
  const c = Math.cos(ry);
  const n = Math.sin(ry);
  s.add(shape, x + u * c + v * n, y, z - u * n + v * c, sx, sy, sz, color, { ...opt, ry: ry + (opt.ry || 0) });
};

const waterTank = ({ s }, x, z, y, d, color) => {
  const foot = y + 2.6;
  s.add('box', x, y + 1.3, z, d * 0.22, 2.6, d * 0.22, DARK);
  s.add('post', x, foot + d * 0.5, z, d, d, d, color);
  s.add('cone', x, foot + d * 1.22, z, d * 1.2, d * 0.45, d * 1.2, '#5d6470');
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) s.add('slab', x + a * d * 0.33, y + 1.32, z + b * d * 0.33, 0.14, 2.64, 0.14, DARK, { near: true });
  }
  s.add('post', x, foot + d * 0.3, z, d + 0.08, 0.14, d + 0.08, DARK, { near: true });
  s.add('floor', x, foot + 0.02, z, d * 0.9, 1, d * 0.9, DARK, { near: true });
};

// Bold pictures of coloured shapes, drawn on a board w by h whose middle is at height y
const PICTURES = [
  // sunset over the sea
  (put, w, h, y) => {
    put('pane', 0, y, 0.17, w - 0.3, h - 0.3, 1, '#ff8a5c');
    put('disc', 0, y - h * 0.02, 0.23, h * 0.62, 1, h * 0.62, '#ffd84d', { rx: Math.PI / 2, kind: 'glow' });
    put('pane', 0, y - h * 0.25, 0.29, w - 0.3, h * 0.35, 1, '#1f6f9c');
    for (const [u, dy] of [[-0.18, -0.16], [0.12, -0.24], [-0.04, -0.33]]) put('pane', u * w, y + dy * h, 0.35, w * 0.22, h * 0.035, 1, WHITE);
  },
  // sailing boat
  (put, w, h, y) => {
    put('pane', 0, y, 0.17, w - 0.3, h - 0.3, 1, '#7fd0e8');
    put('gable', -h * 0.17, y + h * 0.06, 0.23, 0.06, h * 0.56, h * 0.34, WHITE, { ry: Math.PI / 2 });
    put('gable', h * 0.14, y, 0.23, 0.06, h * 0.44, h * 0.24, '#e4572e', { ry: Math.PI / 2 });
    put('pane', 0, y - h * 0.27, 0.23, h * 0.85, h * 0.1, 1, '#31506e');
    put('pane', 0, y - h * 0.37, 0.29, w - 0.3, h * 0.14, 1, '#1f6f9c');
    put('disc', w * 0.33, y + h * 0.2, 0.23, h * 0.24, 1, h * 0.24, '#ffd84d', { rx: Math.PI / 2, kind: 'glow' });
  },
  // ice cream
  (put, w, h, y) => {
    put('pane', 0, y, 0.17, w - 0.3, h - 0.3, 1, '#ffd1dc');
    put('gable', -w * 0.24, y - h * 0.17, 0.23, 0.06, h * 0.46, h * 0.36, '#d08c2e', { ry: Math.PI / 2, rz: Math.PI });
    put('disc', -w * 0.24, y + h * 0.1, 0.29, h * 0.4, 1, h * 0.4, '#ff5f8d', { rx: Math.PI / 2 });
    put('disc', -w * 0.24, y + h * 0.26, 0.35, h * 0.28, 1, h * 0.28, '#fbf6ea', { rx: Math.PI / 2 });
    ['#31506e', '#2f9c95', '#31506e'].forEach((c, i) => put('pane', w * 0.16, y + h * (0.2 - i * 0.2), 0.23, w * (0.42 - i * 0.07), h * 0.11, 1, c));
  },
  // palm at night
  (put, w, h, y) => {
    put('pane', 0, y, 0.17, w - 0.3, h - 0.3, 1, '#35275e');
    put('pane', -w * 0.2, y - h * 0.12, 0.23, h * 0.07, h * 0.6, 1, '#f08a4b', { rz: -0.12 });
    // drooping fronds: each rises from the crown, then hangs
    const top = -w * 0.2 + h * 0.04;
    for (const e of [-1, 1]) {
      for (const [u, dy, a, len] of [[0.11, 0.26, 0.45, 0.24], [0.27, 0.23, -0.55, 0.2], [0.1, 0.17, -0.25, 0.22], [0.23, 0.09, -0.9, 0.18]]) {
        put('pane', top + e * u * h, y + dy * h, 0.29, h * len, h * 0.075, 1, '#4fd18b', { rz: e * a, kind: 'glow' });
      }
    }
    put('disc', w * 0.22, y + h * 0.1, 0.23, h * 0.42, 1, h * 0.42, '#ff4fa0', { rx: Math.PI / 2, kind: 'glow' });
    put('pane', w * 0.12, y - h * 0.28, 0.23, w * 0.5, h * 0.07, 1, '#38e8ff', { kind: 'glow' });
  },
];

// Steel legs from the roof up to a board, braced from behind
const stand = (put, w, y, top) => {
  for (const e of [-0.32, 0.32]) {
    put('slab', e * w, (y + top) / 2, -0.2, 0.2, top - y, 0.2, DARK);
    put('slab', e * w, (y + top) / 2 - 0.1, -0.85, 0.09, (top - y) * 1.2, 0.09, DARK, { rx: 0.5, near: true });
  }
};

const billboard = (k, x, z, ry, y, w, v) => {
  const put = mount(k.s, x, z, ry);
  const h = w * 0.46;
  const low = y + 1.5;
  stand(put, w, y, low + 0.3);
  // pale: seen from behind, a dark board was a black hole in the sky
  put('slab', 0, low + h / 2, 0, w, h, 0.18, METAL);
  // the picture is lit, or it would be a black board at night
  // a sideways board is seen from both streets, so it is painted on both faces
  for (const side of ry ? [put, mount(k.s, x, z, ry + Math.PI)] : [put]) {
    const paint = (shape, u, py, pv, sx, sy, sz, color, opt) => side(shape, u, py, pv, sx, sy, sz, color, { kind: 'glow', ...opt });
    pick(PICTURES, v)(paint, w, h, low + h / 2);
  }
  put('slab', 0, low - 0.08, 0.4, w, 0.07, 0.5, DARK, { near: true });
  for (const e of [-0.3, 0.3]) {
    put('slab', e * w, low + h + 0.06, 0.3, 0.07, 0.07, 0.7, DARK, { near: true });
    put('hip', e * w, low + h + 0.02, 0.68, 0.3, 0.14, 0.2, '#ffe9a8', { kind: 'glow', near: true });
  }
};

// Neon letters as strokes [x1, y1, x2, y2] on a 1 by 2 grid
const LETTERS = {
  S: [[1, 2, 0, 2], [0, 2, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]],
  O: [[0, 0, 0, 2], [0, 2, 1, 2], [1, 2, 1, 0], [1, 0, 0, 0]],
  L: [[0, 2, 0, 0], [0, 0, 1, 0]],
  M: [[0, 0, 0, 2], [0, 2, 0.5, 1], [0.5, 1, 1, 2], [1, 2, 1, 0]],
  A: [[0, 0, 0, 2], [0, 2, 1, 2], [1, 2, 1, 0], [0, 1, 1, 1]],
  R: [[0, 0, 0, 2], [0, 2, 1, 2], [1, 2, 1, 1], [1, 1, 0, 1], [0.3, 1, 1, 0]],
  U: [[0, 2, 0, 0], [0, 0, 1, 0], [1, 0, 1, 2]],
  N: [[0, 0, 0, 2], [0, 2, 1, 0], [1, 0, 1, 2]],
  E: [[1, 2, 0, 2], [0, 2, 0, 0], [0, 0, 1, 0], [0, 1, 0.7, 1]],
};
const WORDS = ['SOLMAR', 'MAREA', 'LUNA', 'SOL', 'OLA'];

const neonSign = (k, x, z, ry, y, room, v) => {
  const put = mount(k.s, x, z, ry);
  const word = pick(WORDS, v);
  const tall = Math.min(2, room / (word.length * 0.85));
  const wide = tall * 0.55;
  const step = tall * 0.85;
  const w = word.length * step + 0.3;
  const low = y + 1.5;
  const color = pick(NEONS, rnd(v, 5));
  stand(put, w, y, low + 0.2);
  put('slab', 0, low + tall / 2 + 0.2, -0.05, w, tall + 0.5, 0.14, '#1d1b30');
  put('pane', 0, low + tall / 2 + 0.2, -0.13, w - 0.2, tall + 0.3, 1, METAL, { ry: Math.PI }); // painted tin at the back
  [...word].forEach((letter, i) => {
    const left = (i - (word.length - 1) / 2) * step - wide / 2;
    for (const [x1, y1, x2, y2] of LETTERS[letter]) {
      const du = (x2 - x1) * wide;
      const dy = ((y2 - y1) * tall) / 2;
      const u = left + x1 * wide + du / 2;
      put('pane', u, low + 0.2 + (y1 * tall) / 2 + dy / 2, 0.08, Math.hypot(du, dy) + 0.1, tall * 0.1, 1, color, { rz: Math.atan2(dy, du), kind: 'glow' });
    }
  });
  put('pane', 0, low + 0.02, 0.08, w - 0.4, 0.08, 1, WHITE, { kind: 'glow' });
};

const mast = ({ s }, x, z, y, h) => {
  s.add('post', x, y + h / 2, z, 0.2, h, 0.2, '#c7ccd0');
  s.add('slab', x, y + h + 0.12, z, 0.3, 0.3, 0.3, RED, { kind: 'glow' });
  for (let i = 0; i < 3; i++) s.add('slab', x, y + h * (0.55 + i * 0.16), z, 1.5 - i * 0.4, 0.07, 0.07, METAL, { near: true });
  s.add('box', x, y + 0.3, z, 0.6, 0.6, 0.6, DARK, { near: true });
};

const dish = ({ s }, x, z, y, d, ry) => {
  const put = mount(s, x, z, ry);
  put('post', 0, y + 0.45, 0, 0.14, 0.9, 0.14, DARK, { near: true });
  put('disc', 0, y + 0.95, 0.15, d, 1, d, '#e8e6e0', { rx: 0.95, near: true });
};

const ducts = ({ s }, x, z, y, len) => {
  s.add('slab', x, y + 0.55, z, 0.6, 0.5, len, METAL, { near: true });
  s.add('box', x, y + 0.16, z, 0.3, 0.32, 0.2, DARK, { near: true });
  s.add('box', x, y + 0.5, z + len / 2 + 0.34, 0.74, 1, 0.7, '#b7bec2', { near: true });
  s.add('disc', x, y + 1.03, z + len / 2 + 0.34, 0.56, 1, 0.56, DARK, { near: true });
};

const washing = ({ s }, x, z, y, len, v) => {
  for (const e of [-1, 1]) s.add('post', x + (e * len) / 2, y + 1.05, z, 0.1, 2.1, 0.1, METAL, { near: true });
  s.add('slab', x, y + 2.05, z, len, 0.03, 0.03, '#dfe3e4', { near: true });
  const n = Math.floor(len / 1.1);
  for (let i = 0; i < n; i++) {
    const h = 0.6 + rnd(v, i) * 0.7;
    s.add('pane', x + (i - (n - 1) / 2) * 1.1, y + 2.02 - h / 2, z, 0.8, h, 1, pick(CLOTHS, rnd(i, v)), { near: true });
  }
};

const planter = ({ s }, x, z, y, w) => {
  s.add('box', x, y + 0.25, z, w, 0.5, 0.55, '#b5603f', { near: true });
  s.add('box', x, y + 0.75, z, w - 0.1, 0.5, 0.45, '#3f8a45', { leaf: true, near: true });
};

const stringLights = ({ s }, x, z, y, w) => {
  for (const e of [-1, 1]) s.add('post', x + (e * w) / 2, y + 1.3, z, 0.09, 2.6, 0.09, DARK, { near: true });
  s.add('slab', x, y + 2.55, z, w, 0.02, 0.02, DARK, { near: true });
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) / 5 - 0.5;
    s.add('hip', x + t * w, y + 2.45, z, 0.16, 0.18, 0.16, i % 2 ? '#ffd27a' : '#ff9fc4', { kind: 'glow', near: true });
  }
};

const terrace = (k, x, z, y, w, d, v) => {
  const { s } = k;
  s.add('floor', x, y + 0.04, z, w, 1, d, '#b98f5f', { near: true });
  const tint = pick(CLOTHS.slice(1), v);
  const u = x - w * 0.2;
  s.add('post', u, y + 1.25, z, 0.09, 2.5, 0.09, WHITE, { near: true });
  s.add('cone', u, y + 2.55, z, Math.min(2.6, d * 0.85), 0.6, Math.min(2.6, d * 0.85), tint, { near: true });
  s.add('slab', u, y + 0.7, z, 0.9, 0.07, 0.9, WHITE, { near: true });
  for (const e of [-0.75, 0.75]) s.add('box', u + e, y + 0.27, z, 0.45, 0.48, 0.45, WOOD, { near: true });
  s.add('slab', x + w * 0.28, y + 0.35, z, 0.7, 0.14, 1.6, tint, { near: true });
  if (v > 0.5) stringLights(k, x, z + d / 2, y, w);
  else planter(k, x, z - d / 2, y, w * 0.45);
};

const pool = (k, x, z, y, w, d, v) => {
  const { s } = k;
  s.add('floor', x, y + 0.06, z, w + 0.6, 1, d + 1, '#e9ddc6');
  s.add('floor', x, y + 0.14, z, w, 1, d, '#2fc4e0', { kind: 'glass', lit: 0 });
  for (const e of [-1, 1]) {
    s.add('slab', x, y + 0.16, z + e * (d / 2 + 0.1), w + 0.4, 0.2, 0.2, WHITE, { near: true });
    s.add('slab', x + e * w * 0.3, y + 0.3, z - d / 2 - 0.45, 0.6, 0.12, 0.5, pick(CLOTHS.slice(1), v), { near: true });
  }
};

const pigeonLoft = ({ s }, x, z, y, color) => {
  for (const a of [-0.75, 0.75]) {
    for (const b of [-0.5, 0.5]) s.add('post', x + a, y + 0.4, z + b, 0.1, 0.8, 0.1, DARK, { near: true });
  }
  s.add('slab', x, y + 1.45, z, 1.8, 1.3, 1.3, color, { near: true });
  s.add('gable', x, y + 2.38, z, 2.1, 0.5, 1.6, '#8f5a45', { near: true });
  for (let i = 0; i < 6; i++) {
    s.add('pane', x - 0.5 + (i % 3) * 0.5, y + 1.25 + Math.floor(i / 3) * 0.5, z + 0.68, 0.24, 0.28, 1, '#2b2f36', { near: true });
  }
  s.add('slab', x, y + 1, z + 0.76, 1.6, 0.05, 0.2, WOOD, { near: true });
  for (const a of [-0.7, -0.2, 0.55]) s.add('hip', x + a, y + 2.71, z, 0.34, 0.18, 0.16, '#8d96a8', { near: true });
};

// A landing deck of radius rad held at height `top`, with a painted ring and an H
const helipad = ({ s }, x, z, top, rad) => {
  const d = rad * 2;
  s.add('cyl', x, top, z, d, 0.3, d, '#4d5358');
  s.add('disc', x, top + 0.2, z, d * 0.84, 1, d * 0.84, '#f3c94a');
  s.add('disc', x, top + 0.25, z, d * 0.7, 1, d * 0.7, '#4d5358');
  for (const e of [-1, 1]) s.add('floor', x + e * rad * 0.24, top + 0.3, z, rad * 0.14, 1, rad * 0.7, WHITE);
  s.add('floor', x, top + 0.3, z, rad * 0.34, 1, rad * 0.14, WHITE);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2);
    s.add('hip', x + Math.cos(a) * rad * 0.92, top + 0.27, z + Math.sin(a) * rad * 0.92, 0.3, 0.24, 0.3, RED, { kind: 'glow' });
  }
};

const roofPad = (k, y, deck) => {
  const { s, W, D, H } = k;
  const rad = Math.min(5, D * 0.22, W * 0.3);
  const z = -(D / 2 - rad - 0.4);
  const top = H + deck;
  for (const a of [-0.6, 0.6]) {
    for (const b of [-0.6, 0.6]) s.add('slab', a * rad, (y + top) / 2, z + b * rad, 0.3, top - y, 0.3, DARK);
  }
  helipad(k, 0, z, top, rad);
};

// The glass towers keep their spire in the middle, so their pad hangs out over the back
const skyPad = (k) => {
  const { s, W, D, H } = k;
  const edge = -D * 0.28;
  const rad = Math.min(4.2, W * 0.19);
  const z = edge - 0.5;
  const top = H + 2.2;
  const out = z - rad * 0.6;
  const rise = 6.2;
  for (const x of [-rad * 0.5, rad * 0.5]) {
    s.add('slab', x, top - rise / 2, (out + edge) / 2, 0.3, Math.hypot(rise, out - edge), 0.3, DARK, { rx: Math.atan2(out - edge, rise) });
    s.add('slab', x, (H + 0.6 + top) / 2, edge + 0.8, 0.3, top - H - 0.6, 0.3, DARK);
  }
  helipad(k, 0, z, top, rad);
};

const warningLights = ({ s, b: house, W, D, H }, lip) => {
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      // the condo's front corners are pylons that rise past the parapet
      const pylon = house.style === 'tropical-resort-condo' && b > 0;
      const [x, y, z] = pylon ? [W / 2 + 0.2, H + 1.68, D / 2 + 0.4] : [W / 2 - 0.1, lip + 0.17, D / 2 - 0.05];
      s.add('hip', a * x, y, b * z, 0.34, 0.36, 0.34, RED, { kind: 'glow' });
    }
  }
};

// Fat cooling towers in front, so that a wide roof is not an empty slab
const coolers = ({ s, W, D }, y, sides, v) => {
  for (const e of sides) {
    const x = e * W * 0.31;
    s.add('taper', x, y + 0.9, D * 0.31, 2.8, 1.8, 2.8, pick(['#c9ccc8', '#b7ab98', '#9fb0b3'], v * 3));
    s.add('disc', x, y + 1.83, D * 0.31, 1.3, 1, 1.3, DARK);
  }
};

// Smaller things beside the big one
const clutter = (k, y, away, v) => {
  const { W, D, r } = k;
  // z keeps the ducts clear of the dish beside a mast
  if (v < 0.25) ducts(k, away * (W / 2 - 1), D * 0.02, y, D * 0.18);
  if (v > 0.75) dish(k, -away * (W / 2 - 1.1), -D * 0.24, y, 1.1 + r * 0.7, v * 9);
  if (v > 0.9) dish(k, -away * (W / 2 - 1.1), D * 0.3, y, 0.9, v * 23);
};

// far enough to the side and back to miss a hotel's tower and the air units
const frontSpot = (k, away) => ({ x: away * k.W * 0.3, z: k.D * 0.34, w: Math.min(7, k.W * 0.3), d: Math.min(4, k.D * 0.2) });

// The one big thing of each flat roof. `away` is the side the stair house is not on.
const FEATURES = {
  tank(k, y, away, v) {
    const d = Math.min(2.6, k.D * 0.17, k.W * 0.2);
    waterTank(k, away * (k.W / 2 - d * 0.5 - 0.5), -(k.D / 2 - d * 0.5 - 0.5), y, d, pick(TANKS, v));
  },
  // Faces the street, except where a hotel's tower is in the way: then it looks sideways
  board(k, y, away, v) {
    const { b, W, D } = k;
    if (b.style === 'art-deco-hotel' || b.style === 'deco-cinema-tower') billboard(k, away * (W / 2 - 1.3), -D * 0.1, (away * Math.PI) / 2, y, Math.min(10, D * 0.6), v);
    else billboard(k, 0, D / 2 - 1.1, 0, y, Math.min(11, W * 0.66), v);
  },
  neon(k, y, away, v) {
    const { b, W, D } = k;
    if (b.style === 'art-deco-hotel' || b.style === 'deco-cinema-tower') neonSign(k, away * (W / 2 - 1.3), -D * 0.1, (away * Math.PI) / 2, y, D * 0.7, v);
    else neonSign(k, 0, D / 2 - 1.1, 0, y, W * 0.75, v);
  },
  mast(k, y, away) {
    mast(k, away * (k.W / 2 - 1.2), -(k.D / 2 - 1.2), y, 5 + k.r * 5);
    dish(k, away * (k.W / 2 - 1.3), -k.D * 0.24, y, 1.7, away * 2);
  },
  terrace(k, y, away, v) {
    const { x, z, w, d } = frontSpot(k, away);
    terrace(k, x, z, y, w, d, v);
  },
  pool(k, y, away, v) {
    const { x, z, w, d } = frontSpot(k, away);
    pool(k, x, z, y, w, d * 0.8, v);
  },
  washing(k, y, away, v) {
    washing(k, away * k.W * 0.2, -k.D * 0.4, y, k.W * 0.48, v);
    planter(k, away * k.W * 0.25, k.D * 0.38, y, k.W * 0.25);
  },
  loft(k, y, away, v) {
    pigeonLoft(k, away * (k.W / 2 - 1.5), -(k.D / 2 - 1.2), y, pick(['#c9d7c0', '#e6c7a0', '#b8cbd8'], v));
  },
};

// Each name is one share in the draw; repeats make a thing more common
const MIX = {
  'shop-row': 'board board neon neon tank tank terrace loft washing mast none none none none',
  townhouse: 'tank tank washing washing terrace loft mast board none none none none',
  'art-deco-hotel': 'tank tank pool pool terrace terrace mast neon board',
  'deco-cinema-tower': 'tank pool mast neon board',
  'neon-strip-mall': 'tank terrace mast washing loft',
  'tropical-resort-condo': 'terrace',
  'brutalist-office': 'tank mast mast board neon terrace',
};
const SHARES = Object.fromEntries(Object.entries(MIX).map(([style, names]) => [style, names.split(' ')]));

// Wide roofs have room for a second tank and more pipework on the stair house's side
const fill = (k, y, away, v) => {
  const { W, D } = k;
  waterTank(k, -away * (W / 2 - 1.8), -(D / 2 - 1.8), y, 2.4, pick(TANKS, v));
  ducts(k, -away * (W / 2 - 1.4), D * 0.02, y, D * 0.3);
};

const flatRoof = (k) => {
  const { b, H, W, D, r } = k;
  const y = H + (b.style === 'brutalist-office' ? 0.75 : 0.06);
  const v = rnd(b.x + 7.3, b.z - 2.1);
  const away = b.style === 'townhouse' || r > 0.5 ? -1 : 1;
  const shares = SHARES[b.style];
  if (!shares) return;
  if (H >= 30) warningLights(k, H + (b.style === 'neon-strip-mall' ? 0.9 : 0.75));
  const wide = W >= 27 && D >= 24;
  const q = rnd(b.z - 5.1, b.x);
  if (H >= 45 && D >= 20 && r > 0.35) {
    if (wide) coolers(k, y, [-1, 1], q);
    roofPad(k, y, b.style === 'brutalist-office' ? 4.4 : 3);
    clutter(k, y, away, v * 0.7);
    return;
  }
  const name = pick(shares, v);
  FEATURES[name]?.(k, y, away, rnd(b.z, b.x + 1.7));
  // a terrace, pool or washing garden has the front of its own side
  const taken = name === 'terrace' || name === 'pool' || name === 'washing';
  if (wide) coolers(k, y, taken ? [-away] : [-1, 1], q);
  // not behind a sign, where nobody would see it
  if (wide && name !== 'board' && name !== 'neon') fill(k, y, away, rnd(b.x + 4.4, b.z));
  clutter(k, y, away, rnd(b.x - 3.9, b.z + 8.8));
};

const glassTower = (k) => {
  const { s, W, D, H, r } = k;
  s.add('slab', 0, H + 0.76, 0, W * 0.5, 0.14, D * 0.5, '#59616a');
  if (H >= 40 && r > 0.3) skyPad(k);
  else mast(k, W * 0.19, -D * 0.19, H + 0.8, 6);
  for (const e of [-1, 1]) dish(k, e * W * 0.18, D * 0.18, H + 0.83, 2, e * 0.8);
  ducts(k, -W * 0.2, -D * 0.04, H + 0.83, D * 0.18);
};

// Height of the front or back slope of a pitched roof at depth z
const slopeAt = (k, p, z) => k.H + p.base + p.rise * (1 - Math.abs(z) / ((k.D + p.od) / 2));
const tilt = (k, p) => Math.atan2(p.rise, (k.D + p.od) / 2);

const chimney = (k, p, x, z) => {
  const { s } = k;
  const y = slopeAt(k, p, z);
  s.add('box', x, y + 0.5, z, 0.8, 1.6, 0.7, '#a2563c');
  s.add('slab', x, y + 1.37, z, 1, 0.14, 0.9, '#cfc4b0', { near: true });
  for (const e of [-0.2, 0.2]) s.add('post', x + e, y + 1.62, z, 0.24, 0.36, 0.24, '#7a4a3a', { near: true });
};

const skylight = (k, p, x, z, w) => {
  const rx = Math.sign(z) * tilt(k, p);
  const y = slopeAt(k, p, z);
  k.s.add('slab', x, y + 0.04, z, w + 0.2, 0.1, 1.3, WHITE, { rx, near: true });
  k.s.add('floor', x, y + 0.14, z, w, 1, 1.1, '#3d6a86', { rx, kind: 'glass', lit: rnd(x, z) > 0.5 ? 0.7 : 0.05, near: true });
};

const gutters = (k, p) => {
  const { s, W, D, H } = k;
  const eaves = H + p.base;
  for (const e of [-1, 1]) s.add('slab', 0, eaves - 0.04, e * ((D + p.od) / 2 + 0.06), W + p.ow, 0.12, 0.14, '#8f969a', { near: true });
  s.add('post', W / 2 - 0.2, eaves / 2, -(D / 2 + 0.14), 0.12, eaves, 0.12, '#8f969a', { near: true });
};

const pitchedRoof = (k) => {
  const { s, b, W, D, H, r } = k;
  const p = PITCHED[b.style];
  const v = rnd(b.x + 7.3, b.z - 2.1);
  const w = rnd(b.z, b.x + 1.7);
  const back = -(D + p.od) * 0.22;
  const front = (D + p.od) * 0.24;
  const top = H + p.base + p.rise;
  // hip roofs only have a short ridge, gables run the whole length
  const hipped = b.style === 'townhouse' || b.style === 'spanish-villa' || (b.style === 'bungalow' && r > 0.45);
  const ridge = (W + p.ow) * (hipped ? 0.44 : 0.98);
  s.add('slab', 0, top + 0.01, 0, ridge, 0.14, 0.26, '#6e3f30', { near: true });
  if (v < 0.3) gutters(k, p);

  if (b.style === 'harbor-warehouse') {
    for (const x of [-0.34, 0, 0.34]) if (v > 0.55) skylight(k, p, x * W, front, Math.min(3, W * 0.14));
    if (w > 0.4) s.add('box', 0, top + 0.25, 0, Math.min(3, W * 0.12), 0.7, 1.1, METAL, { near: true });
    if (w < 0.3) mast(k, -W * 0.42, 0, top, 4);
    return;
  }
  if (b.style === 'bungalow') {
    // CityHouses gives most bungalows a chimney already: just cap it
    if (r > 0.3) s.add('slab', W * 0.28, H + 2.35, -D * 0.18, 1, 0.14, 1, '#cfc4b0', { near: true });
  } else if (w < 0.75) chimney(k, p, W * 0.16, back);
  if (v > 0.65) skylight(k, p, -(W + p.ow) * 0.1, front, 1.1);
  if (w > 0.75) dish(k, -(W + p.ow) * 0.14, back, slopeAt(k, p, back) - 0.15, 0.9, w * 11);
  if (w < 0.12) {
    // an old television aerial on the ridge
    s.add('post', (W + p.ow) * 0.12, top + 0.8, 0, 0.07, 1.6, 0.07, DARK, { near: true });
    for (const [y, len] of [[1.2, 1.1], [1.5, 0.8]]) s.add('slab', (W + p.ow) * 0.12, top + y, 0, len, 0.05, 0.05, DARK, { near: true });
  }
};

export function decorateRoof(k) {
  const { style } = k.b;
  const pitched = style === 'bungalow' || style === 'spanish-villa' || style === 'harbor-warehouse' || (style === 'townhouse' && k.r > 0.5);
  if (pitched) pitchedRoof(k);
  else if (style === 'mirror-skyscraper') glassTower(k);
  else flatRoof(k);
}
