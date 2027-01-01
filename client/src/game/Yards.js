import { buildPalm, rnd } from './CityHouses.js';

// The open 9 m squares between the houses, one little scene each. +z is the front.
const WHITE = '#f4eee2';
const WOOD = '#9c7449';
const DARK = '#2b3238';
const METAL = '#8d979c';
const STONE = '#cfc6b4';
const SOIL = '#6b4a33';
const WATER = '#2fb4d6';
const TINTS = ['#e4572e', '#2e86ab', '#f6ae2d', '#3fae9a', '#ff7096', '#9d7ad2'];
const PASTELS = ['#f3b7a2', '#a8dcd1', '#f4dc9b', '#f5a9bd', '#b7cdee', '#c9e3a7'];
const GREENS = ['#56a44c', '#68b456', '#7cbc48'];
const PAVING = [['#b9ab95', '#d8cbb2'], ['#a9a49a', '#c9c3b4'], ['#b98f74', '#dcc0a4'], ['#8f9a9d', '#b9c2c2'], ['#cbb08c', '#e6d3b3']];

const pick = (list, v) => list[Math.floor(v * list.length) % list.length];

// Small extra: only drawn from close by. A very thin board is drawn as one flat face, to save triangles.
const bit = (s, shape, x, y, z, sx, sy, sz, color, o) => {
  const opt = { ...o, near: true };
  if (shape === 'slab' && sy <= 0.1 && sz > 0.15) return s.add('floor', x, y, z, sx, 1, sz, color, opt);
  if (shape === 'slab' && sz <= 0.07) return s.add('pane', x, y, z, sx, sy, 1, color, opt);
  return s.add(shape, x, y, z, sx, sy, sz, color, opt);
};
const flat = (s, x, y, z, w, d, color, ry = 0) => bit(s, 'floor', x, y, z, w, 1, d, color, { ry });

// A thin dark leg: two crossed faces look like a post for a third of the triangles
const leg = (s, x, z, h, w = 0.11) => {
  for (const ry of [0, Math.PI / 2]) bit(s, 'pane', x, h / 2, z, w, h, 1, DARK, { ry });
};

const border = (s, w, d, color, y = 0.08, t = 0.3) => {
  for (const e of [-1, 1]) {
    flat(s, 0, y, e * (d - t) / 2, w, t, color);
    flat(s, e * (w - t) / 2, y, 0, t, d - 2 * t, color);
  }
};

const paving = (k) => {
  const { s, q } = k;
  const [base, trim] = pick(PAVING, q);
  s.add('floor', 0, 0.05, 0, 8.6, 1, 8.6, base);
  border(s, 8.6, 8.6, trim);
  const style = Math.floor(rnd(q, k.r) * 3);
  if (style === 0) {
    for (let i = 0; i < 12; i++) flat(s, -2.85 + (i % 4) * 1.9, 0.08, -2.85 + Math.floor(i / 4) * 1.9 + (i % 2) * 1.9, 1.86, 1.86, trim);
  } else if (style === 1) {
    for (const a of [-2.1, 0, 2.1]) {
      flat(s, a, 0.08, 0, 0.1, 8, trim);
      flat(s, 0, 0.1, a, 8, 0.1, trim);
    }
  } else {
    for (let i = 0; i < 4; i++) flat(s, 0, 0.07 + i * 0.02, 0, 4.6 - i * 1.2, 4.6 - i * 1.2, i % 2 ? base : trim, Math.PI / 4);
  }
};

const stones = (s, x, z0, z1) => {
  for (let i = 0; z0 + i * 0.8 <= z1; i++) flat(s, x + ((i % 2) - 0.5) * 0.3, 0.05, z0 + i * 0.8, 0.62, 0.55, STONE, (i % 3 - 1) * 0.25);
};

const flowers = (s, x, z, w, color, n = 4) => {
  bit(s, 'box', x, 0.12, z, w, 0.24, 0.6, SOIL);
  for (let i = 0; i < n; i++) {
    const a = x + (i - (n - 1) / 2) * (w / n);
    bit(s, 'tuft', a, 0.36, z, w / n, 0.36, 0.58, GREENS[i % 3]);
    const e = i % 2 ? 1 : -1;
    bit(s, 'bloom', a, 0.53, z + e * 0.12, 0.32, 0.22, 0.32, i % 3 ? color : WHITE, { ry: i, rx: e * 0.3 });
  }
};

const hedge = (s, x, z, w, d, color, h = 0.9) => s.hedge(x, z, w, d, h, color, { piece: 2.6 });

// A round leafy shrub
const bush = (s, x, z, size, color) => {
  bit(s, 'shrub', x, size * 0.44, z, size, size * 0.95, size, color, { ry: x });
};

const bloomAt = (s, x, y, z, size, color) => {
  for (let i = 0; i < 3; i++) bit(s, 'bloom', x + (i - 1) * size * 0.55, y + (i % 2) * size * 0.3, z + ((i % 2) - 0.5) * size, size, size, size, color, { ry: x * 3 + i, rz: (i - 1) * -0.35 });
};

// every third pot holds an agave, the others a flowering plant
const planter = (s, x, z, color, bloom) => {
  s.add('box', x, 0.3, z, 0.8, 0.6, 0.8, color);
  bit(s, 'floor', x, 0.61, z, 0.9, 1, 0.9, STONE);
  if (rnd(x, z) > 0.66) return bit(s, 'agave', x, 0.62, z, 1.1, 1, 1.1, '#62a884', { ry: x });
  bit(s, 'tuft', x, 0.78, z, 1, 0.56, 1, GREENS[0]);
  bloomAt(s, x + 0.08, 0.9, z - 0.05, 0.26, bloom);
};

// ry 0 faces +z
const bench = (s, x, z, ry, color) => {
  const dx = Math.sin(ry);
  const dz = Math.cos(ry);
  // three seat slats, two back slats, iron ends with arm rests
  for (const d of [-0.17, 0, 0.17]) flat(s, x + dx * d, 0.49, z + dz * d, 1.7, 0.14, color, ry);
  for (const h of [0.72, 0.92]) bit(s, 'pane', x - dx * 0.27, h, z - dz * 0.27, 1.7, 0.14, 1, color, { ry, rx: -0.12 });
  for (const e of [-0.78, 0.78]) {
    const [px, pz] = [x + dz * e, z - dx * e];
    leg(s, px - dx * 0.25, pz - dz * 0.25, 0.98);
    leg(s, px + dx * 0.22, pz + dz * 0.22, 0.66);
    flat(s, px, 0.67, pz, 0.08, 0.52, DARK, ry);
  }
};

const lantern = (s, x, z, h = 2.6) => {
  leg(s, x, z, h);
  bit(s, 'stick', x, 0.12, z, 0.3, 0.24, 0.3, DARK);
  bit(s, 'nut', x, h + 0.42, z, 0.12, 0.18, 0.12, '#d8b45a');
  bit(s, 'box', x, h + 0.12, z, 0.24, 0.3, 0.24, '#ffd58a', { kind: 'glow' });
  bit(s, 'slab', x, h + 0.31, z, 0.36, 0.07, 0.36, DARK);
};

const picket = (s, x0, z0, x1, z1, color) => {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ry = Math.atan2(z0 - z1, x1 - x0);
  const n = Math.round(len / 0.85);
  for (const y of [0.3, 0.7]) bit(s, 'slab', (x0 + x1) / 2, y, (z0 + z1) / 2, len, 0.08, 0.05, color, { ry });
  for (let i = 0; i <= n; i++) bit(s, 'pane', x0 + (x1 - x0) * i / n, 0.45, z0 + (z1 - z0) * i / n, 0.13, 0.9, 1, color, { ry });
};

const stool = (s, x, z, color) => {
  leg(s, x, z, 0.48, 0.13);
  bit(s, 'slab', x, 0.51, z, 0.42, 0.08, 0.42, color);
};

const parasol = (s, x, z, color, h = 2.5) => {
  s.add('post', x, h / 2, z, 0.08, h, 0.08, WHITE);
  s.add('cone', x, h, z, 2.6, 0.6, 2.6, color);
};

const table = (s, x, z, color) => {
  leg(s, x, z, 0.76);
  bit(s, 'stick', x, 0.04, z, 0.56, 0.08, 0.56, DARK); // spread foot
  bit(s, 'disc', x, 0.78, z, 1.05, 1, 1.05, color);
  bit(s, 'disc', x - 0.22, 0.787, z - 0.12, 0.26, 1, 0.26, WHITE);
  bit(s, 'box', x + 0.2, 0.9, z + 0.1, 0.13, 0.16, 0.13, '#e4572e');
};

const tyre = (s, x, y, z, o) => bit(s, 'post', x, y, z, 0.74, 0.28, 0.74, '#24282b', o);

// Wheel of a parked trailer, closed and capped on the outer side only (side is -1 or 1)
const wheel = (s, x, y, z, side) => {
  tyre(s, x, y, z, { rx: Math.PI / 2 });
  bit(s, 'disc', x, y, z + side * 0.1, 0.7, 1, 0.7, '#363c41', { rx: Math.PI / 2 });
  bit(s, 'pane', x, y, z + side * 0.13, 0.24, 0.24, 1, METAL, { rz: Math.PI / 4 });
};

const crate = (s, x, y, z, size, ry = 0) => {
  bit(s, 'box', x, y + size / 2, z, size, size, size, WOOD, { ry });
  bit(s, 'floor', x, y + size + 0.025, z, size * 0.7, 1, size * 0.7, '#b98f5c', { ry });
};

const YARDS = {
  bins(k) {
    const { s, tint } = k;
    paving(k);
    s.add('box', 0, 0.85, -3.7, 7.4, 1.7, 0.26, '#b5735a');
    s.add('slab', 0, 1.76, -3.7, 7.6, 0.14, 0.42, STONE);
    for (const [a, c] of [[-2.4, '#3d7a5c'], [0, '#3f6a93']]) {
      s.add('box', a, 0.72, -2.7, 2, 1.16, 1.1, c);
      s.add('slab', a, 1.38, -2.66, 2.12, 0.14, 1.24, DARK, { rx: 0.07 });
      for (const e of [-0.75, 0.75]) bit(s, 'box', a + e, 0.1, -2.25, 0.18, 0.2, 0.18, DARK);
      bit(s, 'slab', a, 0.95, -2.12, 1.5, 0.1, 0.04, WHITE);
    }
    bit(s, 'pane', 0, 0.55, -3.86, 7.4, 0.4, 1, STONE, { ry: Math.PI });
    for (const a of [-1.8, 1.8]) bit(s, 'pane', a, 1.2, -3.86, 1.2, 0.6, 1, tint, { ry: Math.PI });
    crate(s, 2.6, 0.05, -2.8, 0.85);
    crate(s, 2.7, 0.9, -2.8, 0.7, 0.3);
    crate(s, 2.4, 0.05, -1.7, 0.75, -0.25);
    bit(s, 'cyl', -3.5, 0.55, -1.6, 0.75, 1, 0.75, tint);
    for (let i = 0; i < 4; i++) bit(s, 'slab', 2.4, 0.1, 0.4 + i * 0.3, 1.3, 0.08, 0.22, WOOD);
    for (let i = 0; i < 5; i++) flat(s, -2.8 + i * 0.7, 0.15, 2.6, 0.22, 1.2, '#f2c230', 0.7);
  },

  hedge(k) {
    const { s, tint, green } = k;
    hedge(s, 0, -3.7, 7.6, 0.7, green, 1.1);
    for (const e of [-3.5, 3.5]) hedge(s, e, -0.4, 0.6, 5.8, green, 0.75);
    flowers(s, -1.9, -2.8, 2.6, tint);
    flowers(s, 1.9, -2.8, 2.6, '#ff7096');
    stones(s, 0, -1.6, 4);
    bench(s, 2.3, 0.2, -Math.PI / 2, WOOD);
    bit(s, 'taper', -1.9, 0.45, 0.4, 0.45, 0.9, 0.45, STONE);
    bit(s, 'cyl', -1.9, 0.98, 0.4, 1.1, 0.14, 1.1, STONE);
    bit(s, 'disc', -1.9, 1.08, 0.4, 0.9, 1, 0.9, WATER);
    for (const e of [-3.5, 3.5]) bush(s, e, 3, 0.95, green);
  },

  garage(k) {
    const { s, tint, q } = k;
    const wall = pick(PASTELS, q);
    s.add('floor', 0, 0.05, 2.9, 4.2, 1, 2.8, '#a9a49a');
    for (const e of [-1.3, 1.3]) flat(s, e, 0.08, 2.9, 0.5, 2.7, STONE);
    s.add('box', 0, 1.35, -0.8, 4.6, 2.7, 4.6, wall);
    s.add('gable', 0, 3.2, -0.8, 5, 1, 5, '#a4533a', { ry: Math.PI / 2 });
    s.add('slab', 0, 2.72, -0.8, 5.1, 0.12, 5.05, WHITE);
    s.add('pane', 0, 1.15, 1.53, 3.5, 2.3, 1, WHITE);
    bit(s, 'pane', 0, 1.7, -3.13, 1.34, 1.04, 1, WHITE, { ry: Math.PI });
    s.add('pane', 0, 1.7, -3.16, 1.2, 0.9, 1, '#2f5870', { ry: Math.PI, kind: 'glass', lit: 0.4 });
    s.add('pane', 0, 1.1, 1.56, 3.2, 2.14, 1, tint);
    for (let y = 0.55; y < 2.1; y += 0.52) bit(s, 'pane', 0, y, 1.59, 3.2, 0.05, 1, '#3c4246');
    bit(s, 'box', 0, 0.9, 1.62, 0.5, 0.08, 0.08, DARK);
    bit(s, 'box', 0, 2.48, 1.6, 0.5, 0.14, 0.14, '#ffd58a', { kind: 'glow' });
    s.add('pane', 2.33, 1.7, -0.8, 1.2, 0.9, 1, '#2f5870', { ry: Math.PI / 2, kind: 'glass', lit: 0.5 });
    for (let i = 0; i < 3; i++) tyre(s, -3.1, 0.2 + i * 0.3, 0.6);
    planter(s, 3, 2, '#b5654a', tint);
    bush(s, -3.3, -2.4, 1.1, GREENS[1]);
  },

  terrace(k) {
    const { s, tint } = k;
    s.add('floor', 0, 0.05, 0, 8.4, 1, 8.4, '#a57c54');
    for (let i = -3; i <= 3; i++) flat(s, i * 1.2, 0.08, 0, 0.05, 8.4, '#805d3e');
    for (const [a, b, c] of [[-2, -1.6, tint], [2, 1.3, WHITE]]) {
      parasol(s, a, b, c);
      table(s, a, b, WHITE);
      for (const e of [-1, 1]) {
        stool(s, a + e * 0.9, b, c === WHITE ? tint : '#3fae9a');
        bit(s, 'slab', a + e * 1.09, 0.8, b, 0.07, 0.54, 0.42, WOOD);
      }
    }
    for (const a of [-2.6, 0, 2.6]) {
      s.add('box', a, 0.3, -3.8, 2.2, 0.6, 0.6, WHITE);
      bit(s, 'box', a, 0.78, -3.8, 2, 0.36, 0.5, GREENS[2], { leaf: true });
    }
    for (const e of [-3.9, 3.9]) lantern(s, e, -3.1);
    bit(s, 'slab', 0, 2.55, -3.1, 7.8, 0.03, 0.03, DARK);
    for (let i = 0; i < 9; i++) bit(s, 'hip', -3.2 + i * 0.8, 2.45, -3.1, 0.14, 0.14, 0.14, i % 2 ? '#ffd58a' : '#ff8fb8', { kind: 'glow' });
  },

  washing(k) {
    const { s, tint, green, q } = k;
    s.add('floor', 0, 0.05, 0, 7.6, 1, 2.8, '#b7ab98');
    border(s, 7.6, 2.8, STONE, 0.08, 0.2);
    for (const e of [-3.2, 3.2]) {
      s.add('post', e, 1.05, 0, 0.09, 2.1, 0.09, METAL);
      s.add('slab', e, 2.1, 0, 0.09, 0.08, 1.3, METAL);
    }
    for (const [z, shift] of [[-0.55, 0], [0.55, 3]]) {
      bit(s, 'slab', 0, 2.06, z, 6.4, 0.025, 0.025, WHITE);
      for (let i = 0; i < 6; i++) {
        const x = -2.5 + i;
        const c = pick([WHITE, '#8fb8de', tint, '#f3c969', '#f5a9bd', '#a8dcd1'], rnd(q + i + shift, z));
        const sort = (i + shift + Math.floor(q * 4)) % 4;
        if (sort === 0) { // shirt
          bit(s, 'pane', x, 1.76, z, 0.42, 0.56, 1, c);
          for (const e of [-1, 1]) bit(s, 'pane', x + e * 0.29, 1.9, z + 0.01, 0.3, 0.17, 1, c, { rz: -e * 0.55 });
        } else if (sort === 1) { // trousers
          bit(s, 'pane', x, 1.91, z, 0.44, 0.24, 1, '#4f6f9e');
          for (const e of [-0.12, 0.12]) bit(s, 'pane', x + e, 1.5, z + 0.01, 0.19, 0.62, 1, '#4f6f9e', { rz: e * 0.4 });
        } else if (sort === 2) { // towel with stripes
          bit(s, 'pane', x, 1.64, z, 0.56, 0.82, 1, c);
          for (const e of [-0.02, 0.02]) bit(s, 'pane', x, 1.42, z + e, 0.56, 0.1, 1, WHITE);
        } else {
          for (const e of [-0.13, 0.13]) bit(s, 'pane', x + e, 1.88, z, 0.13, 0.3, 1, c);
        }
      }
    }
    bit(s, 'taper', 2.2, 0.3, 1.9, 0.8, 0.5, 0.8, '#c99a5b', { rx: Math.PI });
    bit(s, 'box', 2.2, 0.6, 1.9, 0.55, 0.14, 0.45, WHITE, { ry: 0.4 });
    flowers(s, -1.9, -2.8, 3, tint);
    hedge(s, 0, -3.8, 7.4, 0.6, green);
    bush(s, -3.2, 2.7, 1.2, green);
    stones(s, 0, 1.9, 4);
  },

  pool(k) {
    const { s, tint } = k;
    paving(k);
    s.add('box', 0, 0.14, -1, 6.4, 0.22, 4.2, '#efe7d8');
    s.add('floor', 0, 0.28, -1, 5.8, 1, 3.6, WATER);
    for (const e of [-1, 1]) {
      s.add('box', 0, 0.3, -1 + e * 2, 6.4, 0.14, 0.34, WHITE);
      s.add('box', e * 3.1, 0.3, -1, 0.34, 0.14, 3.64, WHITE);
    }
    for (let i = 0; i < 4; i++) flat(s, -1.6 + i * 1.1, 0.31, -1.6 + (i % 2) * 1.2, 0.7, 0.07, '#bdeff6', 0.3);
    for (const e of [-0.3, 0.3]) bit(s, 'post', 2.9, 0.66, -1 + e, 0.07, 0.72, 0.07, METAL);
    bit(s, 'post', -1.5, 0.42, -0.3, 0.9, 0.22, 0.9, '#ff7096');
    for (const e of [-1.5, 0.1]) {
      bit(s, 'slab', e, 0.36, 2.7, 0.75, 0.1, 1.3, tint);
      bit(s, 'slab', e, 0.6, 1.9, 0.75, 0.1, 0.7, tint, { rx: 0.7 });
      for (const l of [2.1, 3.2]) bit(s, 'box', e, 0.2, l, 0.65, 0.22, 0.09, WHITE);
    }
    parasol(s, 2.3, 2.5, WHITE, 2.3);
    planter(s, -3.5, 2.9, '#c96f52', '#ff7096');
  },

  palms(k) {
    const { s, tint, green, r, q } = k;
    buildPalm(s, -1.2, -0.8, 4.2, q * 6);
    buildPalm(s, 1.5, 0.3, 3.1, r * 6);
    for (let i = 0; i < 3; i++) bush(s, Math.cos(i * 2.1 + 0.5) * 2.7, Math.sin(i * 2.1 + 0.5) * 2.7, 1.5, i % 2 ? green : GREENS[2]);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      bit(s, 'box', Math.cos(a) * 1.9, 0.12, Math.sin(a) * 1.9, 0.5, 0.24, 0.3, STONE, { ry: -a + 1.57 });
    }
    for (let i = 0; i < 6; i++) bit(s, 'hip', Math.cos(i * 0.7) * (0.6 + (i % 3) * 0.4), 0.14, Math.sin(i * 0.7) * (0.6 + (i % 3) * 0.4), 0.18, 0.28, 0.18, i % 2 ? tint : WHITE, { ry: i });
    stones(s, 3.4, -3.2, 3.4);
  },

  hoop(k) {
    const { s, tint } = k;
    s.add('floor', 0, 0.05, 0, 8, 1, 8, '#4d7f8c');
    border(s, 7.6, 7.6, WHITE, 0.11, 0.09);
    flat(s, 0, 0.08, -1.7, 2.8, 3.8, tint);
    for (const e of [-1.4, 1.4]) flat(s, e, 0.11, -1.7, 0.09, 3.8, WHITE);
    flat(s, 0, 0.14, 0.2, 2.89, 0.09, WHITE);
    bit(s, 'disc', 0, 0.1, 0.2, 1.8, 1, 1.8, '#c8653f');
    s.add('post', 0, 1.6, -3.9, 0.18, 3.2, 0.18, DARK);
    s.add('slab', 0, 3.1, -3.72, 0.1, 0.1, 0.4, DARK);
    s.add('slab', 0, 3.25, -3.5, 1.7, 1.1, 0.08, WHITE);
    for (const y of [3, 3.45]) bit(s, 'pane', 0, y, -3.43, 0.7, 0.06, 1, '#e4572e');
    bit(s, 'post', 0, 2.95, -3.08, 0.66, 0.07, 0.66, '#e4572e');
    bit(s, 'post', 0, 2.75, -3.08, 0.5, 0.34, 0.5, WHITE);
    bit(s, 'blob', 1.7, 0.27, 1.1, 0.44, 0.44, 0.44, '#d9742b', { leaf: false });
    for (let i = 0; i < 5; i++) bit(s, 'post', -3.9 + i * 1.95, 1, 3.95, 0.07, 2, 0.07, METAL);
    for (const y of [1.2, 1.95]) bit(s, 'slab', 0, y, 3.95, 7.8, 0.05, 0.03, METAL);
    bench(s, -3.4, 0.6, Math.PI / 2, WOOD);
  },

  kiosk(k) {
    const { s, tint, q } = k;
    paving(k);
    s.add('box', 0, 1.2, -0.4, 3.2, 2.4, 2.2, tint);
    s.add('box', 0, 2.62, -0.4, 3.7, 0.4, 2.7, WHITE);
    s.add('pane', 0, 1.65, 0.73, 2.5, 1, 1, '#35607a', { kind: 'glass', lit: 0.8 });
    s.add('slab', 0, 1.08, 0.86, 2.8, 0.1, 0.34, WHITE);
    for (let i = 0; i < 6; i++) bit(s, 'slab', -1.45 + i * 0.58, 2.24, 1.2, 0.58, 0.07, 1.05, i % 2 ? WHITE : '#e4572e', { rx: 0.34 });
    s.add('box', 0, 3.1, -0.4, 2.1, 0.55, 0.2, DARK);
    s.add('pane', 0, 3.1, -0.27, 1.8, 0.28, 1, pick(['#ff4fa0', '#43e0d8', '#ffd04a'], q), { kind: 'glow' });
    for (let i = 0; i < 5; i++) bit(s, 'box', -0.9 + i * 0.45, 1.23, 0.86, 0.18, 0.2, 0.18, TINTS[i]);
    for (const e of [-1, 0.2]) stool(s, e, 1.8, WHITE);
    bit(s, 'slab', 2.3, 0.6, 1.2, 0.6, 0.9, 0.06, DARK, { rx: -0.2, ry: -0.3 });
    bit(s, 'box', -2.3, 0.45, 0.2, 0.55, 0.9, 0.55, '#3d6b52');
    bench(s, 0, -3.2, Math.PI, WOOD);
    planter(s, 3.3, -3.2, STONE, tint);
    planter(s, -3.3, -3.2, STONE, '#ff7096');
  },

  playground(k) {
    const { s, tint } = k;
    s.add('floor', 0, 0.05, 0, 8.4, 1, 8.4, '#c9785c');
    border(s, 8.4, 8.4, '#e8cf9a');
    bit(s, 'disc', 1.9, 0.08, 1.9, 3, 1, 3, '#4aa89b');
    // slide tower
    for (const x of [-3.3, -2.1]) for (const z of [-2.7, -1.5]) s.add('post', x, 1.2, z, 0.12, 2.4, 0.12, '#2e86ab');
    s.add('slab', -2.7, 1.45, -2.1, 1.35, 0.12, 1.35, tint);
    s.add('hip', -2.7, 2.65, -2.1, 1.6, 0.55, 1.6, '#f6ae2d');
    s.add('slab', -2.7, 0.8, -0.13, 0.72, 0.09, 2.95, '#f6ae2d', { rx: 0.47 });
    for (const e of [-0.4, 0.4]) bit(s, 'slab', -2.7 + e, 0.93, -0.13, 0.07, 0.2, 2.95, '#e4572e', { rx: 0.47 });
    for (let i = 0; i < 4; i++) bit(s, 'slab', -1.9 + (3 - i) * 0.16, 0.25 + i * 0.34, -2.1, 0.14, 0.07, 0.8, WHITE);
    for (const e of [-0.42, 0.42]) bit(s, 'post', -1.65, 0.75, -2.1 + e, 0.07, 1.66, 0.07, WHITE, { rz: 0.44 });
    // swings
    for (const x of [0.2, 3.6]) for (const e of [-1, 1]) s.add('post', x, 1.15, -1.8 + e * 0.5, 0.11, 2.5, 0.11, '#e4572e', { rx: -e * 0.41 });
    s.add('slab', 1.9, 2.3, -1.8, 3.6, 0.12, 0.12, '#e4572e');
    for (const x of [1.1, 2.7]) {
      for (const e of [-0.24, 0.24]) bit(s, 'post', x + e, 1.45, -1.8, 0.035, 1.66, 0.035, DARK);
      bit(s, 'slab', x, 0.6, -1.8, 0.56, 0.07, 0.26, '#2e86ab');
    }
    // sandbox and a spring rider
    for (const e of [-1, 1]) {
      bit(s, 'box', -1.9, 0.16, 2.3 + e * 1, 2.2, 0.3, 0.2, WOOD);
      bit(s, 'box', -1.9 + e * 1, 0.16, 2.3, 0.2, 0.3, 1.8, WOOD);
    }
    s.add('floor', -1.9, 0.17, 2.3, 1.8, 1, 1.8, '#e9d39a');
    bit(s, 'cone', -2.2, 0.36, 2.1, 0.7, 0.38, 0.7, '#e2c885');
    bit(s, 'taper', -1.4, 0.32, 2.6, 0.3, 0.3, 0.3, '#ff7096');
    bit(s, 'post', 2.1, 0.3, 1.9, 0.18, 0.5, 0.18, METAL);
    bit(s, 'slab', 2.1, 0.62, 1.9, 0.35, 0.3, 0.9, tint);
    bit(s, 'box', 2.1, 0.75, 2.3, 0.3, 0.42, 0.28, '#f6ae2d');
    // spring coils, ears and hand grips on the rider; a curled lip and bolt caps on the slide tower
    for (const y of [0.16, 0.3, 0.44]) bit(s, 'stick', 2.1, y, 1.9, 0.34, 0.05, 0.34, DARK);
    for (const e of [-0.09, 0.09]) bit(s, 'nut', 2.1 + e, 1.02, 2.34, 0.09, 0.18, 0.06, '#c98a2c');
    bit(s, 'slab', 2.1, 0.86, 2.12, 0.56, 0.05, 0.05, DARK);
    bit(s, 'slab', -2.7, 0.11, 1.25, 0.72, 0.09, 0.3, '#f6ae2d');
    for (const x of [-3.3, -2.1]) for (const z of [-2.7, -1.5]) bit(s, 'nut', x, 2.45, z, 0.2, 0.14, 0.2, '#e4572e');
    bit(s, 'disc', -0.9, 0.34, 2.9, 0.3, 1, 0.3, '#2e86ab');
    bench(s, 3.6, 2.3, -Math.PI / 2, WOOD);
  },

  barbecue(k) {
    const { s, tint, green } = k;
    s.add('disc', 0, 0.05, 0.2, 6.6, 1, 6.6, '#c2ae90');
    bit(s, 'disc', 0, 0.08, 0.2, 4.4, 1, 4.4, '#d6c5a7');
    s.add('box', -2.2, 0.55, -2.6, 1.7, 1, 0.8, '#a65b43');
    s.add('slab', -2.2, 1.12, -2.6, 1.85, 0.14, 0.92, STONE);
    s.add('box', -2.75, 1.9, -2.7, 0.45, 1.4, 0.45, '#a65b43');
    bit(s, 'slab', -2, 1.23, -2.55, 0.8, 0.07, 0.55, DARK);
    for (const e of [-0.2, 0.2]) bit(s, 'box', -2 + e, 1.32, -2.55, 0.14, 0.1, 0.4, '#8a4b2e');
    // picnic table
    bit(s, 'slab', 1, 0.78, 0.6, 2, 0.1, 0.95, WOOD);
    for (const e of [-0.85, 0.85]) {
      bit(s, 'slab', 1, 0.46, 0.6 + e, 2, 0.09, 0.34, WOOD);
      bit(s, 'slab', 1 + e, 0.4, 0.6, 0.1, 0.08, 2, DARK);
      bit(s, 'box', 1 + e, 0.39, 0.6, 0.12, 0.72, 0.7, DARK);
    }
    parasol(s, 1, 0.6, tint, 2.4);
    for (let i = 0; i < 3; i++) bit(s, 'box', 0.4 + i * 0.6, 0.9, 0.55 + (i % 2) * 0.2, 0.24, 0.12, 0.24, TINTS[i + 2]);
    bit(s, 'box', 2.9, 0.33, -1.6, 0.85, 0.5, 0.55, '#2e86ab');
    bit(s, 'slab', 2.9, 0.63, -1.6, 0.9, 0.1, 0.6, WHITE);
    picket(s, -3.9, -3.8, 3.9, -3.8, WOOD);
    flowers(s, 1.6, -3.2, 3, tint);
    bush(s, -3.3, 2.8, 1.1, green);
    lantern(s, 3.4, 2.8, 2.2);
  },

  caravan(k) {
    const { s, tint, q } = k;
    const body = q > 0.5 ? '#f3ead8' : '#d9ecec';
    s.add('floor', 0, 0.05, 0, 8, 1, 7, '#b9ab95');
    s.add('box', -0.3, 1.55, -1.2, 3.8, 1.9, 2.1, body);
    for (const e of [-2.2, 1.6]) bit(s, 'cyl', e, 1.55, -1.2, 0.9, 2.06, 1.9, body, { rx: Math.PI / 2 });
    s.add('slab', -0.3, 2.56, -1.2, 3.8, 0.14, 1.9, WHITE);
    s.add('pane', -0.3, 1.12, -0.12, 3.8, 0.34, 1, tint);
    s.add('pane', -0.3, 1.12, -2.28, 3.8, 0.34, 1, tint, { ry: Math.PI });
    for (const x of [-1.5, -0.3]) {
      bit(s, 'pane', x, 1.88, -0.12, 0.84, 0.62, 1, WHITE);
      s.add('pane', x, 1.88, -0.09, 0.7, 0.48, 1, '#35607a', { kind: 'glass', lit: 0.75 });
    }
    for (const x of [-1.4, 0.6]) s.add('pane', x, 1.88, -2.29, 0.7, 0.48, 1, '#35607a', { ry: Math.PI, kind: 'glass', lit: 0.6 });
    bit(s, 'pane', 0.95, 1.5, -0.11, 0.68, 1.7, 1, tint);
    bit(s, 'pane', 0.95, 1.95, -0.08, 0.4, 0.4, 1, '#35607a', { kind: 'glass', lit: 0.4 });
    for (const e of [-1, 1]) wheel(s, -0.5, 0.42, -1.2 + e, e);
    bit(s, 'slab', 2.55, 0.66, -1.2, 1.2, 0.1, 0.16, DARK);
    bit(s, 'post', 3, 0.33, -1.2, 0.1, 0.66, 0.1, DARK);
    bit(s, 'box', 0.95, 0.18, 0.15, 0.7, 0.3, 0.4, METAL);
    for (let i = 0; i < 5; i++) bit(s, 'slab', -1.7 + i * 0.56, 2.28, 0.6, 0.56, 0.06, 1.5, i % 2 ? WHITE : tint, { rx: 0.2 });
    for (const x of [-1.9, 0.5]) bit(s, 'post', x, 1.05, 1.28, 0.06, 2.1, 0.06, METAL);
    table(s, -0.9, 1.5, WHITE);
    for (const e of [-1.8, 0]) stool(s, e, 1.8, tint);
    planter(s, 3.2, 2.4, '#c96f52', '#ff7096');
    bush(s, -3.4, -3, 1.3, GREENS[1]);
    lantern(s, -3.6, 2.2, 2.2);
  },

  boat(k) {
    const { s, tint } = k;
    paving(k);
    for (const e of [-0.6, 0.6]) s.add('slab', 0.2, 0.55, e, 5.4, 0.12, 0.14, DARK);
    bit(s, 'slab', 3.2, 0.55, 0, 0.9, 0.1, 0.12, DARK);
    bit(s, 'post', 3.4, 0.27, 0, 0.1, 0.54, 0.1, DARK);
    for (const e of [-1, 1]) {
      wheel(s, -0.6, 0.4, e * 0.95, e);
      bit(s, 'slab', -0.6, 0.84, e * 0.98, 0.95, 0.08, 0.36, METAL);
    }
    s.add('box', -0.4, 0.95, 0, 3.6, 0.68, 1.7, WHITE);
    s.add('gable', 2.05, 0.95, 0, 0.68, 1.3, 1.7, WHITE, { rz: -Math.PI / 2 });
    for (const e of [-1, 1]) s.add('pane', -0.4, 1.12, e * 0.88, 3.6, 0.2, 1, tint, { ry: e < 0 ? Math.PI : 0 });
    for (const e of [-1, 1]) bit(s, 'pane', -0.4, 0.74, e * 0.875, 3.6, 0.22, 1, '#8c3b34');
    s.add('floor', -0.4, 1.32, 0, 3.4, 1, 1.5, '#b98a57');
    s.add('pane', 0.5, 1.6, 0, 1.3, 0.55, 1, '#7fc4d8', { ry: Math.PI / 2, kind: 'glass', lit: 0.1 });
    for (const x of [-1.5, -0.4]) bit(s, 'box', x, 1.48, 0, 0.45, 0.3, 1.2, tint);
    bit(s, 'box', -2.45, 1.2, 0, 0.45, 0.55, 0.42, DARK);
    bit(s, 'post', -2.45, 0.75, 0, 0.14, 0.5, 0.14, METAL);
    for (let i = 0; i < 3; i++) bit(s, 'post', -2.8, 0.2 + i * 0.3, -2.7, 0.66, 0.22, 0.66, i % 2 ? WHITE : '#e4572e');
    crate(s, 2.4, 0.05, -2.6, 0.7, 0.4);
    picket(s, -3.8, -3.8, 3.8, -3.8, WHITE);
    planter(s, 3.3, 2.9, STONE, tint);
  },

  vegetables(k) {
    const { s, green } = k;
    for (let i = 0; i < 3; i++) {
      const x = -3.2 + i * 1.35;
      s.add('box', x, 0.2, 0.1, 0.9, 0.38, 5.2, WOOD);
      bit(s, 'floor', x, 0.42, 0.1, 0.72, 1, 5, SOIL);
      for (let n = 0; n < 6; n++) {
        const z = -2 + n * 0.82;
        bit(s, 'hip', x, 0.56, z, 0.4, 0.3, 0.42, GREENS[(i + n) % 3], { leaf: true, ry: n });
        if (i === 2) bit(s, 'hip', x + 0.14, 0.58, z + 0.1, 0.15, 0.13, 0.15, '#e4572e');
      }
    }
    // greenhouse
    s.add('box', 2.3, 0.2, -0.8, 2.8, 0.4, 3.6, '#c5b9a3');
    for (const x of [0.95, 3.65]) for (const z of [-2.55, 0.95]) s.add('box', x, 1.2, z, 0.1, 1.6, 0.1, WHITE);
    for (const e of [-1, 1]) {
      s.add('pane', 2.3 + e * 1.35, 1.2, -0.8, 3.4, 1.6, 1, '#8fc9c4', { ry: e * Math.PI / 2, kind: 'glass', lit: 0.18 });
      s.add('pane', 2.3, 1.2, -0.8 + e * 1.75, 2.6, 1.6, 1, '#8fc9c4', { ry: e < 0 ? Math.PI : 0, kind: 'glass', lit: 0.18 });
      bit(s, 'slab', 2.3 + e * 1.4, 1.25, -0.8, 0.07, 1.6, 0.07, WHITE);
    }
    s.add('gable', 2.3, 2.45, -0.8, 3.6, 0.9, 2.84, '#a9d8cf', { ry: Math.PI / 2, kind: 'glass', lit: 0.12 });
    s.add('slab', 2.3, 2.93, -0.8, 0.1, 0.08, 3.7, WHITE);
    for (const e of [-1, 1]) s.add('slab', 2.3 + e * 1.42, 2.02, -0.8, 0.14, 0.1, 3.7, WHITE);
    bit(s, 'pane', 2.3, 1, 0.99, 0.9, 1.3, 1, '#5d7f6f');
    bit(s, 'cyl', 1.6, 0.25, 2.3, 0.6, 0.5, 0.6, '#3f6a93');
    bit(s, 'taper', 2.4, 0.2, 2.6, 0.35, 0.35, 0.35, METAL);
    for (let i = 0; i < 3; i++) bit(s, 'box', 2.9 + (i % 2) * 0.4, 0.2, 1.7 + i * 0.5, 0.3, 0.3, 0.3, '#c96f52', { ry: i });
    hedge(s, 0, -3.8, 7.8, 0.6, green, 0.8);
    stones(s, 0.3, -2.4, 4);
  },

  fountain(k) {
    const { s, tint } = k;
    paving(k);
    bit(s, 'box', 0, 0.09, 0, 3.1, 0.18, 3.1, '#e6dccb', { ry: Math.PI / 4 });
    s.add('cyl', 0, 0.36, 0, 3.2, 0.44, 3.2, STONE);
    s.add('disc', 0, 0.6, 0, 2.8, 1, 2.8, WATER);
    s.add('post', 0, 1.05, 0, 0.55, 1, 0.55, STONE);
    bit(s, 'cyl', 0, 1.6, 0, 1.3, 0.16, 1.3, STONE);
    bit(s, 'disc', 0, 1.71, 0, 1.1, 1, 1.1, WATER);
    bit(s, 'taper', 0, 2.1, 0, 0.22, 0.8, 0.22, '#d9f6fa');
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      bit(s, 'pane', Math.cos(a) * 0.7, 1.2, -Math.sin(a) * 0.7, 0.06, 1, 1, '#c4eef5', { ry: a, rz: 0.16 });
      bit(s, 'hip', Math.cos(a) * 1.55, 0.61, -Math.sin(a) * 1.55, 0.24, 0.13, 0.24, '#7ff0ff', { ry: a, kind: 'glow', lit: 0.7 });
    }
    bench(s, 0, -3.1, 0, WOOD);
    bench(s, -3.1, 0, Math.PI / 2, WOOD);
    bench(s, 3.1, 0, -Math.PI / 2, WOOD);
    for (const x of [-3.4, 3.4]) for (const z of [-3.4, 3.4]) planter(s, x, z, '#c96f52', tint);
  },

  market(k) {
    const { s, tint, q } = k;
    paving(k);
    for (const [x, c] of [[-2.1, '#e4572e'], [2.1, q > 0.5 ? '#2e86ab' : '#3fae9a']]) {
      for (const e of [-1.45, 1.45]) for (const z of [-1.9, -0.3]) s.add('post', x + e, 1.2, z, 0.09, 2.4, 0.09, WOOD);
      for (let i = 0; i < 5; i++) s.add('floor', x + (i - 2) * 0.66, 2.46, -1.05, 0.66, 1, 2.2, i % 2 ? WHITE : c, { rx: 0.14 });
      for (let i = 0; i < 5; i++) bit(s, 'gable', x + (i - 2) * 0.66, 2.18, 0.05, 0.05, -0.2, 0.66, i % 2 ? WHITE : c, { ry: Math.PI / 2 });
      s.add('box', x, 0.45, -0.5, 2.8, 0.9, 0.8, WOOD);
      s.add('slab', x, 0.94, -0.5, 3, 0.08, 1, WHITE);
      for (let i = 0; i < 4; i++) {
        const goods = pick(['#e4572e', '#f6ae2d', '#7cb518', '#c5446e', '#f08a2c'], rnd(x + i, q));
        const a = x + (i - 1.5) * 0.68;
        bit(s, 'box', a, 1.06, -0.45, 0.58, 0.16, 0.66, '#7a5a38');
        bit(s, 'hip', a, 1.24, -0.45, 0.52, 0.22, 0.6, goods);
      }
      crate(s, x - 0.6, 0.05, 0.3, 0.55, 0.3);
    }
    for (const x of [-3.2, 3.2]) lantern(s, x, -3.6, 2.4);
    bit(s, 'slab', 0, 2.3, -3.6, 6.4, 0.03, 0.03, DARK);
    for (let i = 0; i < 5; i++) bit(s, 'gable', -2.4 + i * 1.2, 2.14, -3.6, 0.03, -0.26, 0.3, TINTS[i % 6], { ry: Math.PI / 2 });
    crate(s, 0, 0.05, 2.6, 0.55, 0.5);
    bit(s, 'hip', 0, 0.72, 2.6, 0.46, 0.2, 0.46, tint, { ry: 0.5, leaf: true });
  },

  skate(k) {
    const { s, tint } = k;
    s.add('floor', 0, 0.05, 0, 8.6, 1, 8.6, '#9b9ea2');
    border(s, 8.6, 8.6, '#c6c8c9');
    // curved ramp out of three steeper and steeper boards
    let z = -0.9;
    let y = 0.08;
    for (const a of [0.18, 0.5, 0.86]) {
      s.add('slab', -1.2, y + Math.sin(a) * 0.45, z - Math.cos(a) * 0.45, 4.4, 0.08, 0.94, '#c99a63', { rx: a });
      y += Math.sin(a) * 0.9;
      z -= Math.cos(a) * 0.9;
    }
    s.add('box', -1.2, y / 2, z - 0.55, 4.4, y, 1.1, '#6f7f8c');
    for (const e of [-3.37, 0.97]) {
      s.add('box', e, 0.2, z + 0.7, 0.08, 0.4, 1.4, tint);
      s.add('box', e, 0.6, z + 0.25, 0.08, 1.2, 0.5, tint);
    }
    bit(s, 'slab', -1.2, y + 0.04, z, 4.5, 0.1, 0.12, METAL);
    for (const e of [-3.3, 0.9]) bit(s, 'post', e, y + 0.45, z - 1, 0.07, 0.9, 0.07, METAL);
    bit(s, 'slab', -1.2, y + 0.9, z - 1, 4.3, 0.07, 0.07, METAL);
    s.add('box', 2.6, 0.22, 0.4, 1, 0.44, 3, '#b5735a');
    bit(s, 'slab', 2.11, 0.46, 0.4, 0.1, 0.08, 3.05, METAL);
    for (const e of [-1.4, 0.2]) bit(s, 'post', 1.9 + e, 0.25, 3.3, 0.07, 0.4, 0.07, METAL);
    bit(s, 'slab', 1.3, 0.48, 3.3, 2.4, 0.08, 0.08, METAL);
    ['#ff4fa0', '#ffd04a', '#43e0d8'].forEach((c, i) => {
      for (const e of [-1, 1]) flat(s, -1.2 + e * 0.5, 0.08 + (e + 1) * 0.01, 1 + i * 0.85, 1.25, 0.22, c, e * 0.55);
    });
    for (const [a, b] of [[3.3, 2.9], [3.6, -2.6]]) bit(s, 'cone', a, 0.32, b, 0.4, 0.56, 0.4, '#f2702c');
    bit(s, 'slab', 1.3, 0.2, 1.7, 0.75, 0.05, 0.22, '#e4572e', { ry: 0.5 });
  },

  golf(k) {
    const { s, tint } = k;
    s.add('floor', 0, 0.06, 0, 4, 1, 7.6, '#3d9b57');
    s.add('floor', 2.6, 0.06, -2.4, 1.3, 1, 2.8, '#3d9b57');
    for (const [x, z, w, d] of [[-2.08, 0, 0.18, 7.8], [2.08, 1.4, 0.18, 5], [3.3, -2.4, 0.18, 3], [0.6, -3.9, 5.6, 0.18], [0, 3.9, 4, 0.18], [2.7, -0.96, 1.2, 0.18]]) bit(s, 'box', x, 0.14, z, w, 0.2, d, WOOD);
    // windmill
    s.add('taper', 0, 0.9, -0.6, 1.5, 1.7, 1.5, WHITE);
    s.add('cone', 0, 2.1, -0.6, 1.2, 0.8, 1.2, tint);
    bit(s, 'pane', 0, 0.4, 0.13, 0.4, 0.6, 1, DARK, { rx: -0.19 });
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.5;
      bit(s, 'slab', Math.cos(a) * 0.55, 1.5 + Math.sin(a) * 0.55, 0.14, 1.05, 0.26, 0.05, i % 2 ? '#e4572e' : '#f6ae2d', { rz: a });
    }
    bit(s, 'disc', 2.6, 0.09, -3.1, 0.3, 1, 0.3, '#14261b');
    bit(s, 'post', 2.6, 0.65, -3.1, 0.04, 1.15, 0.04, WHITE);
    bit(s, 'gable', 2.82, 1.1, -3.1, 0.42, 0.26, 0.04, '#e4572e');
    bit(s, 'hip', 0.3, 0.16, 2.9, 0.18, 0.18, 0.18, WHITE);
    bit(s, 'gable', -1.1, 0.24, 1.6, 1, 0.34, 1.1, '#2f7f49');
    bench(s, -3.2, 1.4, Math.PI / 2, tint);
    flowers(s, 3.2, 2.4, 1.8, '#ff7096', 4);
    bush(s, -3.3, -2.8, 1.3, GREENS[0]);
    lantern(s, 3.4, 0.6, 2.2);
  },

  hammock(k) {
    const { s, tint, green } = k;
    buildPalm(s, -2.5, -0.3, 3.6, 0.52);
    buildPalm(s, 2.5, -0.3, 4, -0.52);
    for (const e of [-1, 1]) {
      bit(s, 'slab', e * 1.9, 1.17, -0.3, 1.45, 0.025, 0.025, WHITE, { rz: e * 0.4 });
      bit(s, 'slab', e * 0.86, 0.74, -0.3, 0.85, 0.05, 0.85, tint, { rz: e * 0.36 });
      bit(s, 'slab', e * 1.26, 0.89, -0.3, 0.08, 0.06, 0.92, WOOD, { rz: e * 0.36 });
    }
    bit(s, 'slab', 0, 0.59, -0.3, 0.96, 0.05, 0.85, tint);
    for (const e of [-0.22, 0.22]) bit(s, 'slab', 0, 0.62, -0.3 + e, 0.96, 0.03, 0.14, WHITE);
    bit(s, 'box', -0.65, 0.86, -0.3, 0.3, 0.14, 0.55, WHITE, { rz: -0.33 });
    s.add('floor', 0, 0.05, 1.8, 3.6, 1, 1.8, '#c9785c');
    for (const e of [-0.45, 0, 0.45]) flat(s, 0, 0.08, 1.8 + e, 3.6, 0.14, WHITE);
    table(s, 1, 1.8, WOOD);
    bit(s, 'box', 0.8, 0.94, 1.7, 0.2, 0.22, 0.2, '#7b5430', { ry: 0.6 });
    for (const e of [-0.14, 0.14]) bit(s, 'box', -1 + e, 0.12, 1.5, 0.18, 0.08, 0.38, '#43b8d0', { ry: e });
    flowers(s, 0, -3, 4.4, tint, 8);
    hedge(s, 0, -3.9, 7.4, 0.5, green);
    bush(s, -3.2, 2.8, 1.2, green);
    stones(s, 3.4, 1, 4);
  },

  repair(k) {
    const { s, tint, q } = k;
    s.add('floor', 0, 0.05, 0, 8.4, 1, 8.4, '#8f8f8c');
    border(s, 8.4, 8.4, '#e0b93a', 0.08, 0.14);
    bit(s, 'disc', 0.6, 0.08, 0.8, 1.4, 1, 1, '#6b6965');
    // tin-roofed work shed
    for (const x of [-3.4, 1]) for (const z of [-3.4, -1.2]) s.add('post', x, 1.25, z, 0.14, 2.5, 0.14, DARK);
    s.add('slab', -1.2, 2.6, -2.3, 5, 0.1, 2.9, '#8d979c', { rx: 0.07 });
    for (let i = 0; i < 8; i++) bit(s, 'slab', -3.45 + i * 0.64, 2.68, -2.3, 0.09, 0.06, 2.9, '#737d82', { rx: 0.07 });
    s.add('box', -1.2, 1.2, -3.6, 4.6, 2.4, 0.14, pick(PASTELS, q));
    // painted band and hatch on the back of the shed
    bit(s, 'pane', -1.2, 0.6, -3.69, 4.6, 0.5, 1, tint, { ry: Math.PI });
    s.add('pane', -2, 1.6, -3.7, 1.1, 0.7, 1, '#35607a', { ry: Math.PI, kind: 'glass', lit: 0.4 });
    s.add('box', -1.6, 0.45, -3.1, 2.8, 0.9, 0.7, '#5a4634');
    s.add('slab', -1.6, 0.95, -3.1, 3, 0.1, 0.8, METAL);
    for (let i = 0; i < 6; i++) bit(s, 'box', -2.9 + i * 0.52, 1.6 + (i % 2) * 0.12, -3.49, 0.1, 0.5, 0.05, i % 2 ? DARK : '#e4572e', { rz: (i % 3 - 1) * 0.35 });
    bit(s, 'box', -2.2, 1.14, -3.05, 0.6, 0.28, 0.3, '#e4572e');
    bit(s, 'box', 0.55, 0.55, -3, 0.65, 1.1, 0.55, '#c23b2e');
    for (const y of [0.4, 0.65, 0.9]) bit(s, 'pane', 0.55, y, -2.7, 0.52, 0.04, 1, WHITE);
    for (let i = 0; i < 3; i++) tyre(s, 3.1, 0.2 + i * 0.3, -2.9);
    for (let i = 0; i < 2; i++) tyre(s, 2.3, 0.2 + i * 0.3, -3.3);
    tyre(s, 3.4, 0.42, -1.8, { rx: Math.PI / 2, ry: 0.4 });
    for (const x of [-3.3, -2.5]) bit(s, 'cyl', x, 0.55, 1.2 + (x + 3.3), 0.72, 1, 0.72, x < -3 ? tint : '#3f6a93');
    bit(s, 'slab', 1.2, 0.16, 0.6, 1.3, 0.16, 0.34, '#c23b2e', { ry: 0.6 });
    bit(s, 'slab', 1.3, 0.1, 1.6, 0.7, 0.04, 0.1, METAL, { ry: -0.4 });
    s.add('box', 3.5, 1.2, 1.8, 0.14, 2.4, 0.14, DARK);
    s.add('box', 3.5, 2.6, 1.8, 0.14, 0.7, 1.6, tint);
    bit(s, 'pane', 3.41, 2.6, 1.8, 1.3, 0.3, 1, '#ffd04a', { ry: -Math.PI / 2, kind: 'glow' });
    bit(s, 'pane', 3.59, 2.6, 1.8, 1.3, 0.3, 1, '#ffd04a', { ry: Math.PI / 2, kind: 'glow' });
  },

  florist(k) {
    const { s, tint, q } = k;
    paving(k);
    s.add('box', 0, 1.25, -2.4, 4.2, 2.5, 1.9, pick(PASTELS, q));
    s.add('slab', 0, 2.58, -2.4, 4.5, 0.18, 2.2, WHITE);
    for (const x of [-1.15, 1.15]) {
      bit(s, 'pane', x, 1.4, -1.42, 1.54, 1.5, 1, WHITE);
      s.add('pane', x, 1.4, -1.39, 1.36, 1.32, 1, '#35607a', { kind: 'glass', lit: 0.85 });
    }
    for (let i = 0; i < 6; i++) bit(s, 'slab', -1.75 + i * 0.7, 2.28, -0.9, 0.7, 0.07, 1.15, i % 2 ? WHITE : '#3fae9a', { rx: 0.36 });
    s.add('box', 0, 2.94, -1.6, 2.6, 0.5, 0.14, DARK);
    for (let i = 0; i < 7; i++) bit(s, 'pane', -0.9 + i * 0.3, 2.94, -1.5, 0.16, 0.16, 1, i % 2 ? '#ff4fa0' : '#43e0d8', { rz: 0.79, kind: 'glow' });
    // stepped stands of pots
    for (const side of [-1, 1]) {
      for (let step = 0; step < 2; step++) {
        const z = 0.9 - step * 0.45;
        const h = 0.3 + step * 0.35;
        s.add('box', side * 2.2, h / 2, z, 2.2, h, 0.42, WOOD);
        for (let i = 0; i < 3; i++) {
          const x = side * 2.2 - 0.7 + i * 0.7;
          bit(s, 'box', x, h + 0.12, z, 0.28, 0.24, 0.28, '#c96f52');
          bloomAt(s, x, h + 0.35, z, 0.27, pick(['#ff7096', '#f6ae2d', '#e4572e', '#9d7ad2', WHITE], rnd(i + step * 5, q + side)));
        }
      }
    }
    for (const [x, z] of [[-0.5, 1.6], [0.6, 2], [3.4, 2.2]]) {
      bit(s, 'post', x, 0.28, z, 0.5, 0.45, 0.5, METAL);
      bit(s, 'hip', x, 0.62, z, 0.66, 0.26, 0.66, GREENS[1], { leaf: true });
      bloomAt(s, x, 0.78, z, 0.34, tint);
    }
    planter(s, -3.4, -2.6, STONE, '#ff7096');
    bench(s, -2.6, 3.2, Math.PI, WHITE);
  },

  mural(k) {
    const { s, tint, q } = k;
    paving(k);
    const sky = pick(['#f59a8b', '#8f7ac4', '#f3b96a'], q);
    s.add('box', 0, 1.5, -3.5, 7.4, 3, 0.3, sky);
    s.add('slab', 0, 3.06, -3.5, 7.6, 0.14, 0.5, WHITE);
    bit(s, 'disc', 0.6, 1.5, -3.31, 1.8, 1, 1.8, '#ffd65c', { rx: Math.PI / 2 });
    ['#2e86ab', '#3fa7b8', '#2b6f94'].forEach((c, i) => s.add('pane', 0, 1.25 - i * 0.42, -3.27 + i * 0.03, 7.4, 0.45, 1, c));
    for (const [x, y] of [[-2.5, 2.2], [2.7, 1.9]]) {
      bit(s, 'pane', x, y / 2 + 0.2, -3.17, 0.14, y - 0.2, 1, '#3a2f45', { rz: x * 0.03 });
      // palm crown: on each side a leaf rises, then its pointed tip hangs down
      const top = x * 0.98;
      const leaf = (dx, dy, a, len, z) => bit(s, 'gable', top + dx, y + 0.15 + dy, z, 0.01, len, 0.22, '#3a2f45', { ry: Math.PI / 2, rx: Math.PI / 2 - a });
      for (const e of [-1, 1]) {
        const side = (a) => (e > 0 ? a : Math.PI - a);
        leaf(e * 0.2, 0.08, side(0.45), 0.5, -3.15);
        leaf(e * 0.55, 0.05, side(-0.8), 0.55, -3.146);
        leaf(e * 0.18, 0.3, side(0.85), 0.5, -3.14);
      }
    }
    bit(s, 'pane', 0, 0.9, -3.68, 7.4, 0.5, 1, '#2e86ab', { ry: Math.PI });
    for (const x of [-2.1, 2.1]) bench(s, x, -1.9, 0, x < 0 ? tint : WOOD);
    for (const x of [-3.7, 0, 3.7]) planter(s, x, -2.7, '#c96f52', x ? '#ff7096' : tint);
    for (const x of [-3.2, 3.2]) lantern(s, x, 1.6);
    table(s, 0, 0.8, WHITE);
    for (const e of [-0.9, 0.9]) stool(s, e, 0.8, tint);
  },

  chess(k) {
    const { s, tint, green } = k;
    s.add('floor', 0, 0.05, 0, 8.2, 1, 8.2, '#cdbfa3');
    border(s, 8.2, 8.2, '#8d7a62');
    for (let i = 0; i < 25; i += 2) flat(s, -1.8 + (i % 5) * 0.9, 0.08, -1.8 + Math.floor(i / 5) * 0.9, 0.9, 0.9, '#8d7a62');
    // giant pieces on the floor board
    for (const [x, z, c] of [[-1.5, -1.5, WHITE], [0.9, -0.9, DARK], [-0.3, 0.3, WHITE], [1.5, 1.5, DARK], [-2.1, 2.1, DARK]]) {
      bit(s, 'box', x, 0.13, z, 0.46, 0.14, 0.46, c);
      bit(s, 'post', x, 0.45, z, 0.24, 0.56, 0.24, c);
      bit(s, 'box', x, 0.82, z, 0.22, 0.22, 0.22, c, { ry: 0.78 });
    }
    for (const x of [-3.2, 3.2]) {
      bit(s, 'post', x, 0.35, 0, 0.16, 0.7, 0.16, DARK);
      s.add('box', x, 0.74, 0, 0.9, 0.09, 0.9, WHITE);
      for (let i = 0; i < 8; i++) flat(s, x - 0.3 + (i % 2) * 0.4 + (Math.floor(i / 2) % 2) * 0.2, 0.81, -0.3 + Math.floor(i / 2) * 0.2, 0.2, 0.2, DARK);
      for (const e of [-0.8, 0.8]) stool(s, x, e, tint);
    }
    for (const x of [-2.2, 2.2]) bench(s, x, -3.3, 0, WOOD);
    hedge(s, 0, -3.95, 7.8, 0.45, green, 0.85);
    for (const x of [-3.6, 3.6]) planter(s, x, 3.5, STONE, tint);
    lantern(s, 0, -3.3);
  },

  kennel(k) {
    const { s, tint, green, q } = k;
    for (const x of [-3.8, 3.8]) picket(s, x, -3.8, x, 3.2, WHITE);
    picket(s, -3.8, -3.8, 3.8, -3.8, WHITE);
    for (const x of [-2.5, 2.5]) picket(s, x - 1.3, 3.2, x + 1.3, 3.2, WHITE);
    s.add('box', -1.6, 0.55, -1.8, 1.7, 1.1, 1.8, pick(PASTELS, q));
    s.add('gable', -1.6, 1.45, -1.8, 2.1, 0.7, 2, '#b5453a', { ry: Math.PI / 2 });
    bit(s, 'pane', -1.6, 0.36, -0.87, 0.65, 0.7, 1, '#1f1a18');
    bit(s, 'disc', -1.6, 0.71, -0.86, 0.65, 1, 0.65, '#1f1a18', { rx: Math.PI / 2 });
    bit(s, 'cyl', -0.2, 0.14, -0.5, 0.5, 0.16, 0.5, '#3f7fbf');
    bit(s, 'slab', 0.8, 0.14, 0.4, 0.5, 0.09, 0.1, WHITE, { ry: 0.6 });
    for (const e of [-0.24, 0.24]) bit(s, 'box', 0.8 + e * 0.83, 0.14, 0.4 - e * 0.56, 0.15, 0.13, 0.2, WHITE, { ry: 0.6 });
    bit(s, 'box', 1.8, 0.2, -1.1, 0.26, 0.26, 0.26, tint, { ry: 0.5 });
    stones(s, 0, 1.2, 4.2);
    bench(s, 2.3, -2.7, 0, WOOD);
    flowers(s, 2.4, 1.8, 2, tint, 4);
    bush(s, -2.9, 1.9, 1.3, green);
    bush(s, 2.9, -3, 1, green);
  },
};

const KINDS = Object.values(YARDS);

export function buildYard(s, x, z) {
  const r = rnd(x, z);
  const q = rnd(z, x);
  s.at(x, z, Math.floor(q * 4) * (Math.PI / 2));
  KINDS[Math.floor(r * KINDS.length)]({ s, r, q, tint: pick(TINTS, rnd(x, z + 3)), green: pick(GREENS, rnd(x + 5, z)) });
}
