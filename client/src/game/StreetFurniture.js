// Everything that stands along the pavements
import {
  ROADS, BRIDGES, BUILDING_AABBS, CITY_FILLER_BUILDINGS, INITIAL_VEHICLES, SAFE_SPAWNS,
  isPointOnLand, getTerrainHeight,
} from '../config/worldData.js';
import { CITY_PLACES } from '../config/cityPlaces.js';
import { KEEP_CLEAR } from '../config/keepClear.js';
import { rnd } from './CityHouses.js';

// Pavements are 0.14 high; walkers keep to 1.7 m from the road, so things stay within 1 m of the kerb
const TOP = 0.14;
const STEEL = '#3d5558';
const WHITE = '#f4eee2';
const BRIGHT = ['#e4572e', '#2e86ab', '#f6ae2d', '#4fb06d', '#ff6f9c', '#8b6fd1'];
const BLOOMS = ['#ff5d8f', '#ffd23f', '#ff8c42', '#c77dff', '#f7f7f2', '#ff4f4f'];

const pick = (list, v) => list[Math.floor(v * list.length) % list.length];

// s.add for a part centred at (x, y, z); small parts by default, far: true for silhouettes
const part = (s, shape, x, y, z, w, h, d, color, { far = false, ...opt } = {}) =>
  s.add(shape, x, y, z, w, h, d, color, { near: !far, ...opt });
// Anything paper thin is a single two-sided sheet
const slab = (s, x, y, z, w, h, d, color, opt) =>
  d > 0.031 ? part(s, 'slab', x, y, z, w, h, d, color, opt) : part(s, 'pane', x, y, z, w, h, 1, color, opt);
const box = (s, x, y, z, w, h, d, color, opt) => part(s, 'box', x, y, z, w, h, d, color, opt);
// The same paint after a few summers in the sun
const faded = (hex) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.82).toString(16).padStart(2, '0')).join('');
const post = (s, x, h, z, r = 0.09, color = STEEL, opt) => part(s, 'post', x, TOP + h / 2, z, r, h, r, color, opt);
const flat = (s, x, y, z, w, d, color, opt) => part(s, 'floor', x, y, z, w, 1, d, color, opt);
// A little cube reads as a bulb, knob or blossom at a twentieth of the triangles of a ball
const nub = (s, x, y, z, w, color, opt) => part(s, 'slab', x, y, z, w, w, w, color, { ry: 0.7, ...opt });

// Local frame: x runs along the street, +z points at the road, the pavement is at y = TOP
export const ITEMS = {
  bench(s, r, look) {
    // slats weather unevenly
    const slat = (i) => (i % 2 ? look.wood : faded(look.wood));
    for (const x of [-0.78, 0.78]) {
      box(s, x, TOP + 0.22, 0.01, 0.07, 0.44, 0.5, STEEL);
      flat(s, x, TOP + 0.68, -0.02, 0.09, 0.5, '#2b3a3c'); // arm rest
      slab(s, x, TOP + 0.56, -0.22, 0.06, 0.24, 0.02, STEEL);
      slab(s, x, TOP + 0.72, 0.3, 0.07, 0.55, 0.02, STEEL, { rx: 0.12 });
    }
    for (let i = 0; i < 4; i++) flat(s, 0, TOP + 0.47, -0.21 + i * 0.14, 1.7, 0.115, slat(i));
    for (let i = 0; i < 3; i++) slab(s, 0, TOP + 0.64 + i * 0.15, 0.27 + i * 0.018, 1.7, 0.11, 0.01, slat(i));
    for (const x of [-0.78, 0.78]) for (const y of [0.64, 0.94]) slab(s, x, TOP + y, 0.245 + (y - 0.64) * 0.12, 0.035, 0.035, 0.008, '#d9dee0');
    slab(s, r - 0.5, TOP + 0.79, 0.255, 0.2, 0.07, 0.008, '#d8b45a');
  },
  bin(s, r, look) {
    box(s, 0, TOP + 0.4, 0, 0.5, 0.8, 0.5, look.paint);
    slab(s, 0, TOP + 0.84, 0, 0.58, 0.1, 0.58, STEEL);
    slab(s, 0, TOP + 0.93, 0, 0.32, 0.08, 0.32, STEEL);
    slab(s, 0, TOP + 0.55, -0.265, 0.3, 0.2, 0.02, WHITE);
    // pressed ribs, a dark mouth, a foot and a litter mark
    for (const x of [-0.18, 0, 0.18]) slab(s, x, TOP + 0.24, -0.258, 0.05, 0.32, 0.01, '#2b3a3c');
    slab(s, 0, TOP + 0.73, -0.256, 0.3, 0.07, 0.008, '#1c2430');
    slab(s, 0, TOP + 0.55, -0.278, 0.08, 0.12, 0.004, '#3f8a5c', { rz: 0.4 });
    slab(s, 0, TOP + 0.03, 0, 0.56, 0.06, 0.56, '#2b3238');
  },
  hydrant(s, r) {
    const c = pick(['#d8362f', '#e6b72e', '#d8362f'], r);
    part(s, 'post', 0, TOP + 0.08, 0, 0.42, 0.16, 0.42, c);
    part(s, 'post', 0, TOP + 0.42, 0, 0.3, 0.54, 0.3, c);
    part(s, 'cone', 0, TOP + 0.81, 0, 0.36, 0.26, 0.36, c);
    slab(s, 0, TOP + 0.47, 0, 0.52, 0.15, 0.15, '#d9dee0');
    slab(s, 0, TOP + 0.45, -0.17, 0.2, 0.2, 0.08, '#d9dee0');
    // flange bolts, cap nuts and the chain of the front cap
    for (let i = 0; i < 6; i++) nub(s, Math.sin(i * 1.047) * 0.17, TOP + 0.175, Math.cos(i * 1.047) * 0.17, 0.045, '#8d969b');
    part(s, 'post', 0, TOP + 0.69, 0, 0.36, 0.06, 0.36, c);
    for (const x of [-0.27, 0.27]) nub(s, x, TOP + 0.47, 0, 0.09, c);
    nub(s, 0, TOP + 0.96, 0, 0.08, '#8d969b');
    for (const e of [-1, 1]) slab(s, e * 0.07, TOP + 0.31, -0.18, 0.16, 0.018, 0.012, '#4b5458', { rz: -e * 0.45 });
  },
  postbox(s, r) {
    const c = pick(['#2456a6', '#c23b34', '#2f7d5c'], r);
    for (const x of [-0.24, 0.24]) box(s, x, TOP + 0.14, 0, 0.1, 0.28, 0.4, STEEL);
    slab(s, 0, TOP + 0.68, 0, 0.66, 0.8, 0.52, c);
    part(s, 'cyl', 0, TOP + 1.08, 0, 0.66, 0.5, 0.52, c, { rx: Math.PI / 2 });
    slab(s, 0, TOP + 0.98, -0.28, 0.4, 0.07, 0.03, '#1c2430');
    slab(s, 0, TOP + 1.03, -0.29, 0.46, 0.03, 0.06, '#d9dee0');
    slab(s, 0, TOP + 0.66, -0.28, 0.36, 0.2, 0.02, WHITE);
    for (const y of [0.7, 0.62]) slab(s, 0, TOP + y, -0.293, 0.26, 0.025, 0.004, '#4b5458');
    slab(s, 0, TOP + 0.4, -0.268, 0.44, 0.012, 0.008, '#1c2430');
    nub(s, 0.16, TOP + 0.34, -0.27, 0.035, '#d8b45a');
  },
  racks(s, r) {
    const n = 2 + Math.floor(r * 2);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.6;
      const c = pick(BRIGHT, rnd(r, i));
      box(s, x, TOP + 0.1, 0, 0.12, 0.2, 0.2, STEEL);
      slab(s, x, TOP + 0.66, 0, 0.5, 0.92, 0.44, c);
      slab(s, x, TOP + 0.82, -0.24, 0.36, 0.4, 0.02, '#35586a');
      slab(s, x, TOP + 0.8, -0.26, 0.26, 0.28, 0.01, WHITE);
      slab(s, x, TOP + 1.16, 0, 0.54, 0.06, 0.48, WHITE);
    }
  },
  phone(s, r, look) {
    for (const x of [-0.48, 0.48]) for (const z of [-0.35, 0.35]) post(s, x, 2.3, z, 0.1, '#cfd5d8');
    slab(s, 0, TOP + 2.42, 0, 1.12, 0.22, 0.86, look.paint);
    for (const z of [-0.445, 0.445]) slab(s, 0, TOP + 2.42, z, 0.8, 0.1, 0.02, '#fff3c4', { kind: 'glow' });
    slab(s, 0, TOP + 1.25, 0.34, 0.9, 1.7, 0.04, '#5d8796', { kind: 'glass', lit: 0.05 });
    for (const x of [-0.47, 0.47]) slab(s, x, TOP + 0.6, 0, 0.04, 0.9, 0.62, look.paint);
    slab(s, 0, TOP + 1.3, 0.24, 0.34, 0.5, 0.14, '#2b2f38');
    slab(s, -0.1, TOP + 1.34, 0.15, 0.07, 0.3, 0.06, '#c23b34');
    // handset ends, curled cord, keys, coin slot, instruction card and a shelf
    for (const y of [1.18, 1.5]) slab(s, -0.1, TOP + y, 0.14, 0.11, 0.08, 0.08, '#c23b34');
    for (let i = 0; i < 4; i++) slab(s, -0.1 + i * 0.05, TOP + 1.08 - Math.sin(i) * 0.08, 0.16, 0.07, 0.016, 0.016, '#1c2430', { rz: i % 2 ? 0.7 : -0.7 });
    for (let i = 0; i < 6; i++) slab(s, 0.02 + (i % 3) * 0.055, TOP + 1.3 - (i >> 1) * 0.02 - Math.floor(i / 3) * 0.04, 0.166, 0.032, 0.032, 0.006, '#d9dee0');
    slab(s, 0.06, TOP + 1.45, 0.166, 0.11, 0.09, 0.006, WHITE);
    slab(s, 0, TOP + 0.96, 0.2, 0.6, 0.04, 0.24, '#8d969b');
    for (const x of [-0.48, 0.48]) for (const z of [-0.35, 0.35]) slab(s, x, TOP + 0.03, z, 0.16, 0.06, 0.16, STEEL);
  },
  meters(s) {
    for (const x of [-2.4, 0, 2.4]) {
      post(s, x, 1.05, 0.18, 0.08, '#8d969b');
      slab(s, x, TOP + 1.22, 0.18, 0.24, 0.34, 0.16, '#5d6670');
      slab(s, x, TOP + 1.42, 0.18, 0.18, 0.07, 0.14, '#5d6670');
      slab(s, x, TOP + 1.27, 0.09, 0.15, 0.12, 0.02, WHITE);
    }
  },
  planter(s, r, look) {
    box(s, 0, TOP + 0.24, 0, 1.5, 0.48, 0.62, look.stone);
    slab(s, 0, TOP + 0.5, 0, 1.6, 0.07, 0.7, WHITE);
    for (const x of [-0.36, 0.36]) part(s, 'shrub', x, TOP + 0.66, 0, 0.85, 0.6, 0.66, pick(['#58a44e', '#7cbc48'], rnd(r, x)));
    for (let i = 0; i < 9; i++) part(s, 'flower', -0.6 + i * 0.15, TOP + 0.92 + rnd(i, r) * 0.07, (i % 3 - 1) * 0.2, 0.23, 0.23, 0.23, pick(BLOOMS, rnd(r, i % 3)), { rx: (i % 3 - 1) * 0.45, ry: i });
  },
  bikes(s, r) {
    for (const x of [-0.9, 0.9]) {
      const c = pick(BRIGHT, rnd(x, r));
      for (const w of [-0.55, 0.55]) {
        part(s, 'tyre', x + w, TOP + 0.34, 0, 0.66, 0.66, 0.66, '#22262b');
        for (const rz of [0.3, 1.35, 2.4]) slab(s, x + w, TOP + 0.34, 0, 0.56, 0.014, 0.004, '#d9dee0', { rz });
      }
      slab(s, x - 0.27, TOP + 0.48, 0, 0.66, 0.05, 0.05, c, { rz: -0.55 });
      slab(s, x + 0.17, TOP + 0.5, 0, 0.62, 0.05, 0.05, c, { rz: 0.95 });
      slab(s, x + 0.02, TOP + 0.67, 0, 0.72, 0.05, 0.05, c);
      slab(s, x + 0.45, TOP + 0.6, 0, 0.55, 0.05, 0.05, c, { rz: -1.2 });
      slab(s, x - 0.3, TOP + 0.76, 0, 0.26, 0.07, 0.12, '#3a2a22');
      slab(s, x + 0.36, TOP + 0.9, 0, 0.06, 0.05, 0.46, '#d9dee0');
    }
    for (const x of [-1.75, 0, 1.75]) post(s, x, 0.8, 0, 0.07, '#aab2b6');
    slab(s, 0, TOP + 0.3, 0.14, 3.5, 0.05, 0.05, '#aab2b6');
  },
  shelter(s, r, look) {
    for (const x of [-1.75, 1.75]) post(s, x, 2.45, 0.3, 0.12, STEEL, { far: true });
    slab(s, 0, TOP + 2.52, -0.3, 4, 0.14, 1.9, look.paint, { far: true });
    slab(s, 0, TOP + 2.5, -1.27, 4, 0.09, 0.05, look.neon, { kind: 'glow' });
    slab(s, 0, TOP + 1.45, 0.34, 2.1, 1.5, 0.04, '#6c9aa8', { kind: 'glass', lit: 0.04 });
    // poster case at one end, bench at the back
    slab(s, 1.45, TOP + 1.35, 0.3, 0.8, 1.45, 0.1, '#23233a');
    slab(s, 1.45, TOP + 1.35, 0.23, 0.66, 1.28, 0.02, pick(BLOOMS, r), { kind: 'glow', lit: 0.8 });
    part(s, 'cyl', 1.45, TOP + 1.55, 0.21, 0.36, 0.02, 0.36, pick(BRIGHT, r * 3), { rx: Math.PI / 2 });
    for (let i = 0; i < 3; i++) slab(s, 1.45, TOP + 1.12 - i * 0.14, 0.205, 0.48 - i * 0.08, 0.06, 0.01, WHITE);
    // the road sees the back: a second poster for passing cars
    slab(s, 1.45, TOP + 1.35, 0.37, 0.66, 1.28, 0.02, pick(BRIGHT, r * 5), { kind: 'glow', lit: 0.8 });
    slab(s, 1.45, TOP + 1.6, 0.39, 0.34, 0.34, 0.01, WHITE, { rz: Math.PI / 4 });
    slab(s, 1.45, TOP + 1.05, 0.39, 0.46, 0.12, 0.01, WHITE);
    slab(s, -0.4, TOP + 1.95, 0.37, 2.1, 0.16, 0.01, WHITE);
    slab(s, -0.4, TOP + 0.5, 0.08, 2.3, 0.08, 0.4, look.wood);
    for (const x of [-1.4, 0.6]) box(s, x, TOP + 0.23, 0.08, 0.08, 0.46, 0.34, STEEL);
    // bench seam, bolted feet, roof gutter, glass dividers and a route map with its line
    slab(s, -0.4, TOP + 0.545, 0.08, 2.3, 0.008, 0.035, '#4b3a2c');
    for (const x of [-1.75, 1.75]) slab(s, x, TOP + 0.04, 0.3, 0.26, 0.08, 0.26, '#2b3238');
    slab(s, 0, TOP + 2.42, 0.64, 4, 0.08, 0.08, STEEL);
    for (const x of [-1.45, -0.4, 0.65]) slab(s, x, TOP + 1.45, 0.312, 0.06, 1.5, 0.008, STEEL);
    slab(s, -0.9, TOP + 1.5, 0.308, 0.7, 0.8, 0.008, WHITE);
    slab(s, -0.9, TOP + 1.5, 0.3, 0.52, 0.035, 0.006, look.paint, { rz: 0.6 });
    for (const d of [-0.2, 0, 0.2]) slab(s, -0.9 + d, TOP + 1.5 + d * 0.68, 0.294, 0.07, 0.07, 0.006, '#c23b34');
  },
  column(s, r) {
    part(s, 'cyl', 0, TOP + 0.15, 0, 1, 0.3, 1, '#3d5558', { far: true });
    part(s, 'cyl', 0, TOP + 1.65, 0, 0.84, 2.7, 0.84, '#e9dfc8', { far: true });
    part(s, 'cyl', 0, TOP + 3.08, 0, 1.08, 0.18, 1.08, '#2f6f73', { far: true });
    part(s, 'cone', 0, TOP + 3.5, 0, 0.9, 0.66, 0.9, '#2f6f73', { far: true });
    nub(s, 0, TOP + 3.88, 0, 0.14, '#e6b72e');
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + r;
      const at = (y, w, h, c, out) => slab(s, Math.sin(a) * out, TOP + y, Math.cos(a) * out, w, h, 0.02, c, { ry: a });
      at(1.7, 0.5, 1.6, pick(BRIGHT, rnd(r, i)), 0.43);
      at(2.15, 0.36, 0.3, WHITE, 0.45);
      at(1.35, 0.3, 0.5, pick(BLOOMS, rnd(i, r)), 0.45);
    }
  },
  banner(s, r, look) {
    post(s, 0, 5.4, 0, 0.14, STEEL, { far: true });
    nub(s, 0, TOP + 5.48, 0, 0.2, '#e6b72e');
    for (const side of [-1, 1]) {
      const c = pick([look.paint, look.neon, '#f6ae2d'], rnd(r, side));
      for (const y of [3.5, 5.0]) slab(s, side * 0.35, TOP + y, 0, 0.6, 0.05, 0.05, STEEL);
      slab(s, side * 0.37, TOP + 4.25, 0, 0.52, 1.42, 0.03, c);
      for (const z of [-0.026, 0.026]) slab(s, side * 0.37, TOP + 4.45, z, 0.3, 0.3, 0.008, WHITE, { rz: Math.PI / 4 });
      for (const z of [-0.026, 0.026]) slab(s, side * 0.37, TOP + 3.85, z, 0.38, 0.1, 0.008, WHITE);
    }
  },
  flowers(s, r) {
    // a flower stall: stepped shelves of buckets under a striped roof
    for (const x of [-1.05, 1.05]) for (const z of [-0.36, 0.36]) post(s, x, 2.2, z, 0.07, '#6d5138');
    box(s, 0, TOP + 0.2, 0.12, 2, 0.4, 0.55, '#9b7550');
    slab(s, 0, TOP + 0.28, -0.27, 2, 0.08, 0.24, '#9b7550');
    for (let i = 0; i < 7; i++) {
      const x = -0.75 + (i % 4) * 0.5 + (i > 3 ? 0.25 : 0);
      const [y, z] = i > 3 ? [0.52, 0.14] : [0.44, -0.27];
      part(s, 'post', x, TOP + y, z, 0.24, 0.24, 0.24, '#8d969b');
      part(s, 'tuft', x, TOP + y + 0.22, z, 0.42, 0.34, 0.4, '#4c9446');
      const bloom = pick(BLOOMS, rnd(r, i));
      for (const [dx, dy] of [[-0.09, 0.32], [0.01, 0.4], [0.1, 0.31]]) part(s, 'bloom', x + dx, TOP + y + dy, z - dx * 0.6, 0.18, 0.2, 0.18, bloom, { rz: -dx * 4, ry: i });
    }
    const c = pick(BRIGHT, r);
    for (let i = 0; i < 6; i++) slab(s, -1 + i * 0.4, TOP + 2.25, -0.1, 0.4, 0.07, 1.3, i % 2 ? WHITE : c, { rx: -0.2 });
  },
  cart(s, r, look) {
    const c = look.cart;
    slab(s, 0, TOP + 0.68, 0, 1.7, 0.72, 0.72, WHITE);
    slab(s, 0, TOP + 0.66, -0.37, 1.72, 0.22, 0.02, c);
    slab(s, 0, TOP + 1.07, 0, 1.8, 0.07, 0.8, '#aab2b6');
    for (const x of [-0.55, 0.55]) {
      part(s, 'cyl', x, TOP + 0.26, -0.3, 0.52, 0.12, 0.52, '#2b2f38', { rx: Math.PI / 2 });
      part(s, 'disc', x, TOP + 0.26, -0.37, 0.3, 1, 0.3, '#aab2b6', { rx: -Math.PI / 2 });
      for (const rz of [0, Math.PI / 2]) slab(s, x, TOP + 0.26, -0.376, 0.28, 0.035, 0.006, '#4b5458', { rz });
    }
    box(s, 0.55, TOP + 0.16, 0.22, 0.1, 0.32, 0.1, STEEL);
    slab(s, -0.98, TOP + 0.95, 0, 0.24, 0.06, 0.5, STEEL);
    for (let i = 0; i < 3; i++) part(s, 'post', -0.5 + i * 0.22, TOP + 1.22, -0.12, 0.13, 0.24, 0.13, pick(BRIGHT, rnd(r, i)));
    slab(s, 0.45, TOP + 1.2, 0, 0.56, 0.2, 0.46, '#d9dee0');
    nub(s, 0.45, TOP + 1.34, 0, 0.1, STEEL);
    post(s, 0.05, 2.35, 0.15, 0.06, '#aab2b6');
    part(s, 'cone', 0.05, TOP + 2.45, 0.15, 2.1, 0.45, 2.1, c, { far: true });
    part(s, 'post', 0.05, TOP + 2.21, 0.15, 2.12, 0.07, 2.12, WHITE);
    nub(s, 0.05, TOP + 2.72, 0.15, 0.12, WHITE);
  },
  skip(s, r) {
    const c = pick(['#d9a02b', '#3f7f6a', '#a8503a'], r);
    slab(s, 0, TOP + 0.55, 0, 2.3, 0.9, 0.82, c);
    slab(s, 0, TOP + 1.03, 0, 2.44, 0.09, 0.9, '#4b5458');
    for (const x of [-0.75, 0, 0.75]) slab(s, x, TOP + 0.55, -0.43, 0.1, 0.8, 0.04, '#4b5458');
    for (const x of [-1, 1]) box(s, x, TOP + 0.07, 0, 0.18, 0.14, 0.6, '#2b2f38');
    for (let i = 0; i < 4; i++) {
      slab(s, -0.75 + i * 0.5, TOP + 1.14, rnd(i, r) * 0.2 - 0.1, 0.5, 0.14, 0.4, pick(['#8b6b48', '#8d969b', '#b4532f'], rnd(r, i)), { ry: rnd(r, i + 9) });
    }
  },
  works(s) {
    for (const x of [-0.9, 0.9]) {
      for (const at of [-0.55, 0.55]) box(s, x + at, TOP + 0.45, 0.2, 0.08, 0.9, 0.3, STEEL);
      slab(s, x, TOP + 0.75, 0.04, 1.5, 0.26, 0.04, WHITE);
      for (let i = 0; i < 3; i++) slab(s, x - 0.48 + i * 0.48, TOP + 0.75, 0.015, 0.2, 0.3, 0.01, '#e4572e', { rz: -0.5 });
      nub(s, x, TOP + 0.99, 0.04, 0.13, '#ffb020', { kind: 'glow' });
    }
    for (const x of [-2.1, 0, 2.1]) {
      slab(s, x, TOP + 0.03, -0.1, 0.4, 0.06, 0.4, '#2b2f38');
      part(s, 'cone', x, TOP + 0.38, -0.1, 0.28, 0.64, 0.28, '#f26a2e');
      part(s, 'cyl', x, TOP + 0.36, -0.1, 0.19, 0.09, 0.19, WHITE);
    }
  },
  crates(s, r) {
    // harbour goods: oil drums and stacked crates
    for (let i = 0; i < 3; i++) {
      const x = -0.9 + i * 0.56;
      const c = pick(['#2e86ab', '#a8503a', '#5d6670'], rnd(r, i));
      part(s, 'cyl', x, TOP + 0.45, 0, 0.52, 0.9, 0.52, c);
      for (const y of [0.25, 0.65]) part(s, 'cyl', x, TOP + y, 0, 0.55, 0.05, 0.55, '#d9dee0');
    }
    box(s, 0.9, TOP + 0.34, 0, 0.7, 0.68, 0.7, '#a07c52');
    box(s, 0.9, TOP + 0.92, 0, 0.52, 0.46, 0.52, '#b8925f', { ry: r });
  },
  bollards(s) {
    for (const x of [-0.8, 0.8]) {
      post(s, x, 0.85, 0.2, 0.2, '#2b2f38');
      slab(s, x, TOP + 0.89, 0.2, 0.2, 0.08, 0.2, '#e6b72e');
    }
  },
  sign(s, r) {
    post(s, 0, 2.5, 0.2, 0.09, '#8d969b');
    const face = (shape, y, w, c, out, opt) => part(s, shape, 0, TOP + y, 0.2 - out, w, 0.02, w, c, { rx: Math.PI / 2, ...opt });
    if (r < 0.34) {
      face('cyl', 2.5, 0.75, '#c23b34', 0.06);
      face('cyl', 2.5, 0.55, WHITE, 0.08);
      slab(s, 0, TOP + 2.5, 0.1, 0.24, 0.26, 0.01, '#23233a');
    } else if (r < 0.67) {
      slab(s, 0, TOP + 2.5, 0.14, 0.6, 0.6, 0.03, '#f2c230', { rz: Math.PI / 4 });
      slab(s, 0, TOP + 2.55, 0.12, 0.08, 0.28, 0.01, '#23233a');
      slab(s, 0, TOP + 2.33, 0.12, 0.08, 0.08, 0.01, '#23233a');
    } else {
      slab(s, 0, TOP + 2.45, 0.14, 0.62, 0.78, 0.03, '#2456a6');
      slab(s, 0, TOP + 2.38, 0.12, 0.1, 0.4, 0.01, WHITE);
      for (const e of [-1, 1]) slab(s, e * 0.09, TOP + 2.6, 0.12, 0.09, 0.3, 0.01, WHITE, { rz: e * 0.75 });
    }
  },
  nameplate(s) {
    post(s, 0, 3, 0, 0.1, STEEL);
    for (const [y, ry] of [[2.82, 0], [3.04, Math.PI / 2]]) {
      slab(s, 0, TOP + y, 0, 1.15, 0.2, 0.04, '#2f7d5c', { ry });
      for (const side of [-0.025, 0.025]) {
        for (const [x, w] of [[-0.3, 0.3], [0.04, 0.22], [0.33, 0.24]]) {
          slab(s, x * Math.cos(ry) + side * Math.sin(ry), TOP + y, side * Math.cos(ry) - x * Math.sin(ry), w, 0.07, 0.008, WHITE, { ry });
        }
      }
    }
    nub(s, 0, TOP + 3.2, 0, 0.12, '#e6b72e');
  },
};

const LOOKS = {
  beach: { paint: '#2bb6b0', neon: '#ff5fa2', wood: '#e8c392', stone: '#f6d7c8', cart: '#ff6f9c' },
  downtown: { paint: '#31506e', neon: '#00e5ff', wood: '#8b6b48', stone: '#cfc8bb', cart: '#e4572e' },
  west: { paint: '#8a3f4c', neon: '#ffb347', wood: '#9c6b43', stone: '#d9b896', cart: '#4fb06d' },
  harbour: { paint: '#4a6b62', neon: '#f6ae2d', wood: '#75675a', stone: '#a8a49c', cart: '#2e86ab' },
  isles: { paint: '#4f9a86', neon: '#c77dff', wood: '#b98a5a', stone: '#e6dcc4', cart: '#f6ae2d' },
};

// What a stretch of kerb gets, by part of town; repeats weigh the choice
const MIX = {
  beach: 'bench bench planter planter bin cart cart flowers bikes phone racks banner shelter column hydrant sign bollards',
  downtown: 'meters meters bin bin racks racks postbox phone shelter shelter column bench hydrant sign planter banner cart bikes works',
  west: 'bench planter bin hydrant hydrant racks cart flowers bikes meters postbox phone shelter sign works skip banner',
  harbour: 'crates crates crates skip skip works works hydrant sign sign bin bollards postbox shelter',
  isles: 'bench bench planter planter bin hydrant sign postbox bikes flowers shelter cart banner phone',
};

const district = (x, z) => {
  if (x > 300 && x < 520 && Math.abs(z) < 800) return 'beach';
  if (x < -870 && Math.abs(z) < 600) return 'harbour';
  if (x < -500 && x > -780 && Math.abs(z) < 800) return 'west';
  if (Math.abs(x) <= 500 && Math.abs(z) < 640) return 'downtown';
  return 'isles';
};
const central = (x, z) => Math.abs(x) < 520 && Math.abs(z) < 600;

const near = (list, x, z, d) => list.some((p) => Math.abs(x - p.x) < d && Math.abs(z - p.z) < d);
const inRect = (x, z, list, pad) => list.some((b) => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad);

// A kerb spot: dry flat ground away from buildings, places, spawns, parked cars and mission marks
const open = (x, z, pad = 1) =>
  isPointOnLand(x, z, 1.7) &&
  getTerrainHeight(x, z) < 0.05 &&
  !inRect(x, z, BUILDING_AABBS, pad) &&
  !CITY_PLACES.some((p) => Math.abs(x - p.x) < p.w / 2 + pad && Math.abs(z - p.z) < p.d / 2 + pad) &&
  !KEEP_CLEAR.some(([kx, kz]) => Math.abs(x - kx) < 4 && Math.abs(z - kz) < 4) &&
  !near(SAFE_SPAWNS, x, z, 4) &&
  !near(INITIAL_VEHICLES, x, z, 4);

const onRoad = (x, z, pad) =>
  ROADS.vertical.some((r) => Math.abs(x - r.x) < r.width / 2 + pad && z > r.minZ - pad && z < r.maxZ + pad) ||
  ROADS.horizontal.some((r) => Math.abs(z - r.z) < r.width / 2 + pad && x > r.minX - pad && x < r.maxX + pad);

function roads() {
  return [
    ...ROADS.vertical.map((r) => ({ r, vertical: true, line: r.x, from: r.minZ, to: r.maxZ })),
    ...ROADS.horizontal.map((r) => ({ r, vertical: false, line: r.z, from: r.minX, to: r.maxX })),
  ].map((road) => {
    const { vertical, line, r } = road;
    const crossing = (vertical ? ROADS.horizontal : ROADS.vertical)
      .filter((c) => (vertical ? line >= c.minX - 2 && line <= c.maxX + 2 : line >= c.minZ - 2 && line <= c.maxZ + 2))
      .map((c) => [vertical ? c.z : c.x, c.width / 2]);
    const bridged = BRIDGES.filter((b) => (b.orientation === 'vertical' ? vertical && b.x === line : !vertical && b.z === line))
      .map((b) => (vertical ? [b.minZ, b.maxZ] : [b.minX, b.maxX]));
    const point = (at, off) => (vertical ? [line + off, at] : [at, line + off]);
    const clear = (at, reach) =>
      !crossing.some(([c, half]) => Math.abs(at - c) < half + reach) && !bridged.some(([a, b]) => at > a - 3 && at < b + 3);
    // yaw that turns an item's +z towards the road from the given side
    const facing = (side) => (vertical ? (-side * Math.PI) / 2 : side > 0 ? Math.PI : 0);
    return { ...road, half: r.width / 2, point, clear, facing };
  });
}

const ROAD_LIST = roads();

// The older tall lamps of the four main avenues (see _buildInstancedStreetLamps): every 34 m
const atLamp = ({ vertical, line }, at, reach) =>
  vertical && [305, 195, -195, -305].includes(line) && Math.abs(at) < 367 && Math.abs(((at + 364 + 17 * 99) % 34) - 17) < reach;

// Furniture in the metre by the kerb, at uneven steps, thinner away from the centre
function alongKerbs(s, road) {
  const { from, to, half, point, clear, facing, line } = road;
  for (const side of [-1, 1]) {
    let last = '';
    for (let at = from + 6, i = 0; at < to - 6; i++) {
      const [x, z] = point(at, side * (half + 0.55));
      const busy = central(x, z);
      const v = rnd(at * 0.37 + side, line * 0.11);
      at += busy ? 10 + v * 12 : 32 + v * 46;
      const where = district(x, z);
      const list = MIX[where].split(' ');
      let name = pick(list, rnd(line + i * 1.7, at + side * 3));
      if (name === last) name = pick(list, rnd(at, line + i));
      // the big ones need more room
      const long = name === 'shelter' || name === 'bikes' || name === 'works' || name === 'meters';
      const [px, pz] = point(at, side * (half + 0.55));
      if (!clear(at, long ? 8 : 5) || !open(px, pz, long ? 2.4 : 1.2) || atLamp(road, at, long ? 2.6 : 1.4)) continue;
      last = name;
      s.at(px, pz, facing(side));
      ITEMS[name](s, rnd(px, pz), LOOKS[where]);
    }
  }
}

// Painted kerb stones: red and white by the crossings, pale stone with parking ticks elsewhere
function kerbs(s, road) {
  const { from, to, half, point, clear, vertical } = road;
  const lay = (at, off, along, across, h, y, color) => {
    const [x, z] = point(at, off);
    s.at(x, z);
    box(s, 0, y, 0, vertical ? across : along, h, vertical ? along : across, color);
  };
  for (const side of [-1, 1]) {
    for (let at = from + 4; at < to - 4; at += 8) {
      const [x, z] = point(at, side * (half + 0.1));
      if (!isPointOnLand(x, z, 0.5) || getTerrainHeight(x, z) > 0.05 || !clear(at, 2.2)) continue;
      if (!clear(at, 9)) {
        for (let j = 0; j < 6; j++) lay(at - 3.25 + j * 1.3, side * (half + 0.09), 1.27, 0.24, 0.17, 0.085, j % 2 ? WHITE : '#c8463c');
        continue;
      }
      if (district(x, z) === 'isles') continue; // country roads keep a soft edge
      lay(at, side * (half + 0.09), 7.94, 0.24, 0.17, 0.085, '#a9a49a');
      if (central(x, z)) {
        lay(at, side * (half - 0.95), 0.12, 1.7, 0.01, 0.058, '#e9e6da');
      }
    }
  }
}

// Manholes, drain grates, repairs and cracks in the asphalt; flat, so cars drive over them
function asphalt(s, road) {
  const { from, to, half, point, clear, line, vertical } = road;
  for (let at = from + 9, i = 0; at < to - 9; at += 17 + rnd(at, line) * 16, i++) {
    if (!clear(at, 6)) continue;
    const v = rnd(line, at);
    const [x, z] = point(at, (rnd(at, i) - 0.5) * (half * 2 - 3.4));
    if (!isPointOnLand(x, z, 1) || getTerrainHeight(x, z) > 0.05) continue;
    s.at(x, z, vertical ? 0 : Math.PI / 2);
    if (v < 0.3) {
      // a manhole: frame, gap, ribbed iron lid
      part(s, 'disc', 0, 0.061, 0, 1.02, 1, 1.02, '#65625c');
      part(s, 'disc', 0, 0.063, 0, 0.86, 1, 0.86, '#363430');
      part(s, 'disc', 0, 0.065, 0, 0.76, 1, 0.76, '#6e6a63');
      for (let k = 0; k < 4; k++) flat(s, 0, 0.066 + k * 0.0003, 0, 0.64, 0.04, '#4d4a45', { ry: (k * Math.PI) / 4 });
      part(s, 'disc', 0, 0.069, 0, 0.3, 1, 0.3, '#7b766e');
      for (const e of [-0.27, 0.27]) flat(s, e, 0.069, 0, 0.05, 0.09, '#24231f');
    } else if (v < 0.62) {
      // a repair: hardly darker than the road, ragged at the ends and sealed round with tar
      const [w, d] = [0.9 + v * 1.5, 1.4 + rnd(v, at) * 2.4];
      const tone = v < 0.46 ? '#94908a' : '#9e9a93'; // the road's own grain makes it look darker than these
      flat(s, 0, 0.0605, 0, w, d, tone);
      flat(s, w * (rnd(at, v) - 0.5) * 0.4, 0.061, d / 2 + 0.12, w * 0.6, 0.3, tone);
      // loose stones in the new tar, so the patch is not one flat colour
      for (let k = 0; k < 22; k++) {
        const size = 0.025 + rnd(k, v) * 0.05;
        flat(s, (rnd(at, k) - 0.5) * (w - 0.15), 0.0613, (rnd(k, at) - 0.5) * (d - 0.15), size, size, k % 2 ? '#5f5c57' : '#bdb8ae', { ry: k });
      }
      for (const e of [-1, 1]) {
        flat(s, (e * w) / 2, 0.062, 0, 0.035, d, '#55524d', { ry: (rnd(e, at) - 0.5) * 0.04 });
        flat(s, 0, 0.0625, (e * d) / 2, w + 0.04, 0.035, '#55524d', { ry: (rnd(at, e) - 0.5) * 0.06 });
      }
    } else {
      // a crack: thin strokes that wander, with a side shoot
      let [px, pz] = [0, -1.9];
      for (let j = 0; j < 6; j++) {
        const turn = (rnd(at, j) - 0.5) * 1.5;
        const [dx, dz] = [Math.sin(turn) * 0.66, Math.cos(turn) * 0.66];
        // mid grey: near black it read as a stray line drawn over the road
        flat(s, px + dx / 2, 0.061 + j * 0.0003, pz + dz / 2, 0.028 - j * 0.0025, 0.7, '#68645e', { ry: turn });
        px += dx;
        pz += dz;
        if (j === 2) flat(s, px + 0.28, 0.063, pz + 0.16, 0.017, 0.66, '#68645e', { ry: 1.05 });
      }
    }
    const side = v < 0.5 ? -1 : 1;
    const [gx, gz] = point(at + 4, side * (half - 0.34));
    if (i % 2 || !clear(at + 4, 6) || !isPointOnLand(gx, gz, 1)) continue;
    s.at(gx, gz, vertical ? 0 : Math.PI / 2);
    flat(s, 0, 0.06, 0, 0.5, 0.98, '#77746e');
    flat(s, 0, 0.061, 0, 0.4, 0.86, '#242320');
    for (let j = -3; j <= 3; j++) flat(s, 0, 0.063, j * 0.12, 0.4, 0.04, '#8b8984');
    flat(s, 0, 0.064, 0, 0.03, 0.86, '#8b8984');
  }
}

// Bollards, a street-name post and a sign on the four corners of every crossing
function corners(s) {
  for (const v of ROADS.vertical) {
    for (const h of ROADS.horizontal) {
      if (v.x < h.minX || v.x > h.maxX || h.z < v.minZ || h.z > v.maxZ) continue;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const x = v.x + sx * (v.width / 2);
          const z = h.z + sz * (h.width / 2);
          const yaw = (-sx * Math.PI) / 2;
          const put = (name, dx, dz) => {
            const [px, pz] = [x + sx * dx, z + sz * dz];
            if (!open(px, pz, 0.6) || onRoad(px, pz, 0.1)) return;
            s.at(px, pz, yaw);
            ITEMS[name](s, rnd(px, pz), LOOKS[district(px, pz)]);
          };
          put('bollards', 0.4, 3);
          if (sx === sz) put('nameplate', 0.7, 5.6);
          else if (rnd(x, z) < 0.4) put('sign', 0.3, 6);
        }
      }
    }
  }
}

// Bulbs and little flags strung across the busy cross streets
function strings(s, road) {
  const { from, to, half, point, clear, line } = road;
  if (road.vertical) return; // the avenues have overhead signs
  for (let at = from + 30; at < to - 20; at += 44 + rnd(at, line) * 30) {
    const [x, z] = point(at, 0);
    const ends = [-1, 1].map((side) => point(at, side * (half + 0.4)));
    if (!central(x, z) || !clear(at, 8) || !ends.every(([px, pz]) => open(px, pz, 0.8))) continue;
    for (const [px, pz] of ends) {
      s.at(px, pz);
      post(s, 0, 5.9, 0, 0.16, STEEL, { far: true });
      nub(s, 0, TOP + 5.98, 0, 0.22, '#e6b72e');
    }
    s.at(x, z, Math.PI / 2);
    const span = half * 2 + 0.8;
    const sag = (u) => 5.95 - 0.7 * (1 - (2 * u / span) ** 2);
    const n = 14;
    for (let i = 0; i < n; i++) {
      const u0 = -span / 2 + (i * span) / n;
      const u1 = u0 + span / n;
      const mid = (u0 + u1) / 2;
      const y = (sag(u0) + sag(u1)) / 2;
      slab(s, mid, y, 0, Math.hypot(u1 - u0, sag(u1) - sag(u0)), 0.03, 0.03, '#23233a', { rz: Math.atan2(sag(u1) - sag(u0), u1 - u0) });
      nub(s, mid, y - 0.09, 0, 0.12, i % 2 ? '#ffe2a6' : pick(BLOOMS, rnd(at, i)), { kind: 'glow' });
      part(s, 'gable', u1, sag(u1) - 0.02, 0, 0.02, 0.38, 0.34, pick(BRIGHT, rnd(i, at)), { rx: Math.PI, ry: Math.PI / 2 });
    }
  }
}

// The side with the door; most street houses have it listed, the rest face the closest road
function doorSide(b) {
  if (b.face) return b.face;
  let best = { gap: Infinity, face: '+z' };
  const check = (gap, face) => gap < best.gap && (best = { gap, face });
  for (const r of ROADS.vertical) if (b.z > r.minZ && b.z < r.maxZ) check(Math.abs(r.x - b.x) - b.w / 2, r.x > b.x ? '+x' : '-x');
  for (const r of ROADS.horizontal) if (b.x > r.minX && b.x < r.maxX) check(Math.abs(r.z - b.z) - b.d / 2, r.z > b.z ? '+z' : '-z');
  return best.face;
}

// The street trees stand 4.4 m from the road every 13 m (see _buildCity)
const nearTree = (x, z) =>
  ROAD_LIST.some(({ r, vertical, line, from, to }) => {
    const at = vertical ? z : x;
    const off = Math.abs((vertical ? x : z) - line) - r.width / 2;
    const step = (((at - from - 12) % 13) + 13) % 13;
    return at > from && at < to && Math.abs(off - 4.4) < 1.1 && Math.min(step, 13 - step) < 1.3;
  });

// Café tables beside the doors of shops and hotels
function cafes(s) {
  const styles = ['shop-row', 'neon-strip-mall', 'art-deco-hotel'];
  for (const b of CITY_FILLER_BUILDINGS) {
    if (!styles.includes(b.style) || rnd(b.z, b.x) > (central(b.x, b.z) ? 0.3 : 0.1)) continue;
    const face = doorSide(b);
    const turned = face === '+x' || face === '-x';
    const W = turned ? b.d : b.w;
    const D = turned ? b.w : b.d;
    const yaw = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face];
    const cloth = pick(BRIGHT, rnd(b.x, b.z));
    for (const u of [-0.34, 0.34]) {
      const x = u * W;
      const out = D / 2 + 1.7;
      const wx = b.x + x * Math.cos(yaw) + out * Math.sin(yaw);
      const wz = b.z - x * Math.sin(yaw) + out * Math.cos(yaw);
      if (Math.abs(x) < 2.2 || onRoad(wx, wz, 3.4) || !isPointOnLand(wx, wz, 1.5) || near(INITIAL_VEHICLES, wx, wz, 3) || near(SAFE_SPAWNS, wx, wz, 3) || nearTree(wx, wz)) continue;
      s.at(b.x, b.z, yaw);
      // a parasol would poke through a shop awning; only the hotels' tables get one
      table(s, x, out, cloth, b.style === 'art-deco-hotel');
    }
  }
}

function table(s, x, z, cloth, parasol) {
  part(s, 'disc', x, 0.08, z, 0.46, 1, 0.46, STEEL);
  for (const ry of [0, Math.PI / 2]) slab(s, x, 0.1, z, 0.6, 0.04, 0.06, STEEL, { ry });
  part(s, 'post', x, 0.7, z, 0.18, 0.06, 0.18, '#2b3238');
  part(s, 'post', x, 0.43, z, 0.09, 0.66, 0.09, STEEL);
  part(s, 'disc', x, 0.8, z, 0.82, 1, 0.82, WHITE);
  part(s, 'post', x, 0.77, z, 0.82, 0.06, 0.82, WHITE);
  part(s, 'post', x + 0.14, 0.86, z - 0.08, 0.09, 0.13, 0.09, cloth);
  part(s, 'post', x - 0.16, 0.86, z + 0.12, 0.09, 0.13, 0.09, '#d9dee0');
  for (const [dx, dz] of [[0.14, -0.08], [-0.16, 0.12]]) slab(s, x + dx + 0.07, 0.86, z + dz, 0.05, 0.07, 0.02, WHITE);
  for (const side of [-1, 1]) {
    const cx = x + side * 0.66;
    for (const dx of [-0.17, 0.17]) for (const dz of [-0.17, 0.17]) slab(s, cx + dx, 0.28, z + dz, 0.045, 0.45, 0.02, STEEL);
    slab(s, cx, 0.53, z, 0.42, 0.06, 0.42, cloth);
    for (const dz of [-0.18, 0.18]) slab(s, cx + side * 0.2, 0.8, z + dz, 0.045, 0.52, 0.02, STEEL);
    for (const y of [0.82, 1.02]) slab(s, cx + side * 0.2, y, z, 0.42, 0.13, 0.02, cloth, { ry: Math.PI / 2 });
  }
  if (!parasol) return;
  part(s, 'post', x, 1.5, z, 0.05, 1.4, 0.05, '#aab2b6');
  part(s, 'cone', x, 2.28, z, 1.6, 0.36, 1.6, cloth);
  part(s, 'post', x, 2.08, z, 1.62, 0.05, 1.62, WHITE);
}

// Uneven clumps of shrubs, flowers and rocks between the street trees, so the rows look less drilled
function verges(s, road, free) {
  const { from, to, half, point, clear, line } = road;
  for (const side of [-1, 1]) {
    for (let at = from + 18, i = 0; at < to - 12; at += 13, i++) {
      const v = rnd(at + side * 5, line);
      if (v < 0.85 || (v < 0.95 && !central(...point(at, 0)))) continue;
      const u = at + (rnd(line, at + side) - 0.5) * 6;
      const [x, z] = point(u, side * (half + 4 + rnd(u, line) * 0.9));
      if (!clear(u, 6) || !free(x, z, 0.9) || inRect(x, z, BUILDING_AABBS, 2.8)) continue;
      s.at(x, z, v * 6);
      if (v > 0.96) {
        part(s, 'blob', 0, 0.18, 0, 0.9, 0.55, 0.7, '#9a948a', { leaf: false });
        part(s, 'blob', 0.55, 0.1, 0.3, 0.45, 0.3, 0.45, '#8a857c', { leaf: false });
        part(s, 'agave', -0.75, 0, 0.2, 1, 1.1, 1, '#68ae8c');
        continue;
      }
      // hibiscus (green with big flowers) or a heap of bougainvillea
      const hibiscus = v < 0.9;
      const green = pick(['#56a24c', '#68b456', '#84bc4e'], rnd(x, z));
      const bloom = pick(BLOOMS, rnd(line, at));
      for (let j = 0; j < 2; j++) {
        const w = 0.6 + rnd(u, j) * 0.65;
        const px = (j - 0.5) * 0.75;
        const pz = (rnd(j, u) - 0.5) * 0.5;
        part(s, hibiscus || j ? 'shrub' : 'bracts', px, w * 0.36, pz, w * 1.15, w * 0.9, w * 1.15, hibiscus || j ? green : bloom, { ry: j * 2 });
        if (hibiscus) for (const d of [-0.2, 0.18]) part(s, 'flower', px + d, w * 0.76, pz - d, 0.3, 0.3, 0.3, bloom, { rz: -d * 2, rx: d });
      }
    }
  }
}

export function* furnishStreets(s, { free }) {
  for (const road of ROAD_LIST) {
    yield;
    alongKerbs(s, road);
    yield;
    kerbs(s, road);
    asphalt(s, road);
    strings(s, road);
    verges(s, road, free);
  }
  corners(s);
  cafes(s);
}
