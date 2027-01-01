// What stands around the hand-made landmarks: forecourts, back yards and roof plant.
// The buildings themselves are in LandmarkBuildings.js
import {
  BUILDINGS, CITY_FILLER_BUILDINGS, ROADS, INITIAL_VEHICLES, SAFE_SPAWNS, INITIAL_PICKUPS, GAS_STATIONS, CAR_DEALERSHIPS,
  PAY_N_SPRAY, isPointOnLand,
} from '../config/worldData.js';
import { CITY_PLACES } from '../config/cityPlaces.js';
import { KEEP_CLEAR } from '../config/keepClear.js';
import { rnd } from './CityHouses.js';
import './LandmarkKit.js'; // registers the lm* shapes
import { facing, gardenWalls } from '../config/landmarkPosts.js';

const NEAR = { near: true };
const GLOW = { kind: 'glow' };
const NEAR_GLOW = { kind: 'glow', near: true };
const WHITE = '#f4eee2';
const STONE = '#d9d0bf';
const IRON = '#3b3f45';
const WOOD = '#9c6b42';
const GOLD = '#d9b24a';
const RED = '#b8283c';
const LEAF = '#3f7d3b';
const FLOWERS = ['#ff5f8f', '#ffb347', '#f7f1ff', '#e4572e', '#b76ef0'];
const CLOTH = ['#ff6b9e', '#2fb8c4', '#ffb347', '#8f7ae5', '#f4efe2'];

const pick = (list, v) => list[Math.floor(v * list.length) % list.length];

// Spots the world fills by itself: weapon stalls, casino doors, the dance floor, Northgate showroom
const TAKEN = [[278, 186, 4], [-214, -195, 4], [284, -345, 4], [282, 42, 5], [912, -275, 6], [305, -972, 12], [276, -102, 9]];
const DISCS = [
  ...TAKEN,
  ...KEEP_CLEAR.map(([x, z]) => [x, z, 1.8]),
  ...GAS_STATIONS.map((g) => [g.x, g.z, g.radius + 1]),
  ...CAR_DEALERSHIPS.map((d) => [d.x, d.z, 12]),
  [PAY_N_SPRAY.x, PAY_N_SPRAY.z, 8],
  ...INITIAL_VEHICLES.map((v) => [v.x, v.z, 3.2]),
  ...SAFE_SPAWNS.map((p) => [p.x, p.z, 2.5]),
  ...INITIAL_PICKUPS.map((p) => [p.x, p.z, 1.2]),
];

// Town houses and named places stand right against some landmarks
const SOLID = [...CITY_FILLER_BUILDINGS, ...CITY_PLACES];

// Roads with their pavements
function onRoad(x, z, r) {
  const pad = 3.4 + r;
  return ROADS.vertical.some((v) => Math.abs(x - v.x) < v.width / 2 + pad && z > v.minZ - pad && z < v.maxZ + pad)
    || ROADS.horizontal.some((h) => Math.abs(z - h.z) < h.width / 2 + pad && x > h.minX - pad && x < h.maxX + pad);
}

function open(x, z, r) {
  if (DISCS.some(([cx, cz, cr]) => (x - cx) ** 2 + (z - cz) ** 2 < (cr + r) ** 2)) return false;
  if (onRoad(x, z, r)) return false;
  if (SOLID.some((p) => Math.abs(x - p.x) < p.w / 2 + r && Math.abs(z - p.z) < p.d / 2 + r)) return false;
  return true;
}

// Local frame of a landmark: +z towards its main door. Walls: 0 front, 1 right, 2 back, 3 left;
// u runs along the wall, out away from it.
function frame(s, b, yaw, W = b.w, D = b.d) {
  s.at(b.x, b.z, yaw);
  const sin = Math.round(Math.sin(yaw));
  const cos = Math.round(Math.cos(yaw));
  const onWall = (side, u, out) => {
    if (side === 0) return [u, D / 2 + out, 0];
    if (side === 1) return [W / 2 + out, -u, Math.PI / 2];
    if (side === 2) return [-u, -D / 2 - out, Math.PI];
    return [-W / 2 - out, u, -Math.PI / 2];
  };
  const put = (shape, side, u, y, out, w, h, d, color, opt = {}) => {
    const [x, z, ry] = onWall(side, u, out);
    s.add(shape, x, y, z, w, h, d, color, { ...opt, ry: ry + (opt.ry || 0) });
  };
  const free = (side, u, out, r = 0.6) => {
    const [x, z] = onWall(side, u, out);
    return open(b.x + x * cos + z * sin, b.z - x * sin + z * cos, r);
  };
  const run = (side) => (side % 2 ? D : W);
  // dry ground short of the pavement and of whatever stands opposite, in front of the door
  const paveable = (u, out) => {
    const [x, z] = onWall(0, u, out);
    const [wx, wz] = [b.x + x * cos + z * sin, b.z - x * sin + z * cos];
    return !onRoad(wx, wz, 0) && isPointOnLand(wx, wz, 0.5)
      && ![...BUILDINGS, ...CITY_PLACES].some((p) => p !== b && Math.abs(wx - p.x) < p.w / 2 && Math.abs(wz - p.z) < p.d / 2);
  };
  return { s, b, W, D, H: b.h, put, free, run, paveable, seed: rnd(b.x, b.z) };
}

// ---- small pieces, all standing on the ground against or near a wall ----

function planter(k, side, u, out, len, i) {
  if (!k.free(side, u, out, len / 2)) return;
  k.put('box', side, u, 0.3, out, len, 0.6, 0.8, STONE, NEAR);
  k.put('box', side, u, 0.82, out, len - 0.15, 0.46, 0.65, LEAF, { leaf: true, near: true });
  const bloom = pick(FLOWERS, rnd(i, k.b.x));
  for (const e of [-0.28, 0.28]) k.put('box', side, u + e * len, 1.1, out + 0.1, 0.5, 0.16, 0.4, bloom, { near: true, leaf: true, ry: 0.5 });
}

function tubPalm(k, side, u, out, size = 1) {
  if (!k.free(side, u, out, 0.6)) return;
  k.put('taper', side, u, 0.4 * size, out, 1.1 * size, 0.8 * size, 1.1 * size, '#c46a4a', { near: true, rz: Math.PI });
  k.put('post', side, u, 1.8 * size, out, 0.2, 2.2 * size, 0.2, '#8a5a3a', NEAR);
  k.put('box', side, u, 2.9 * size, out, 0.34, 0.4, 0.34, LEAF, { near: true, leaf: true });
  for (let n = 0; n < 6; n++) {
    const a = (n * Math.PI) / 3;
    k.put('slab', side, u + Math.cos(a) * 0.65 * size, 2.95 * size, out - Math.sin(a) * 0.65 * size, 1.4 * size, 0.07, 0.6 * size, n % 2 ? LEAF : '#4f9a45', { near: true, ry: a, rz: -0.33 });
  }
}

function topiary(k, side, u, out) {
  if (!k.free(side, u, out, 0.5)) return;
  k.put('box', side, u, 0.28, out, 0.75, 0.56, 0.75, WHITE, NEAR);
  k.put('cone', side, u, 1.04, out, 1, 0.96, 1, LEAF, { near: true, leaf: true });
  k.put('cone', side, u, 1.68, out, 0.6, 0.8, 0.6, '#4f9a45', { near: true, leaf: true });
}

function bench(k, side, u, out) {
  if (!k.free(side, u, out, 1.1)) return;
  k.put('box', side, u, 0.48, out, 2, 0.1, 0.55, WOOD, NEAR);
  k.put('slab', side, u, 0.86, out - 0.26, 2, 0.4, 0.08, WOOD, NEAR);
  for (const e of [-0.85, 0.85]) k.put('box', side, u + e, 0.22, out, 0.1, 0.43, 0.5, IRON, NEAR);
}

function parasol(k, side, u, out, color, y = 0) {
  k.put('post', side, u, y + 1.15, out, 0.08, 2.3, 0.08, WHITE, NEAR);
  k.put('cone', side, u, y + 2.45, out, 2.3, 0.55, 2.3, color, NEAR);
}

function lounger(k, side, u, out, color, y = 0) {
  k.put('box', side, u, y + 0.3, out + 0.2, 0.7, 0.14, 1.3, WHITE, NEAR);
  k.put('slab', side, u, y + 0.41, out + 0.25, 0.6, 0.08, 1.1, color, NEAR);
  k.put('slab', side, u, y + 0.62, out - 0.55, 0.6, 0.1, 0.75, color, { near: true, rx: 0.7 });
  k.put('box', side, u, y + 0.12, out + 0.2, 0.6, 0.23, 1, IRON, NEAR);
}

function cafeSet(k, side, u, out, i) {
  if (!k.free(side, u, out, 1.3)) return;
  k.put('post', side, u, 0.4, out, 0.1, 0.8, 0.1, IRON, NEAR);
  k.put('cyl', side, u, 0.82, out, 0.9, 0.06, 0.9, WHITE, NEAR);
  const color = pick(CLOTH, rnd(i, k.b.z));
  for (const e of [-0.85, 0.85]) {
    k.put('box', side, u + e, 0.23, out, 0.45, 0.46, 0.45, color, NEAR);
    k.put('slab', side, u + e * 1.24, 0.72, out, 0.07, 0.55, 0.45, color, NEAR);
  }
  parasol(k, side, u, out, color);
}

function bin(k, side, u, out, color = '#2f6b4f') {
  if (!k.free(side, u, out, 0.4)) return;
  k.put('post', side, u, 0.55, out, 0.6, 1.1, 0.6, color, NEAR);
  k.put('box', side, u, 1.14, out, 0.56, 0.12, 0.56, IRON, { near: true, ry: 0.8 });
}

function dumpster(k, side, u, out) {
  if (!k.free(side, u, out, 1.3)) return;
  k.put('box', side, u, 0.75, out, 2.3, 1.2, 1.2, pick(['#2f6b4f', '#3a6ea5', '#a5543a'], rnd(u, k.b.z)));
  k.put('slab', side, u, 1.42, out, 2.4, 0.12, 1.3, IRON, { near: true, rx: 0.08 });
  for (const e of [-0.9, 0.9]) k.put('box', side, u + e, 0.08, out, 0.2, 0.16, 1, IRON, NEAR);
}

function crates(k, side, u, out, i) {
  if (!k.free(side, u, out, 1.2)) return;
  k.put('box', side, u, 0.08, out, 1.5, 0.16, 1.2, WOOD, NEAR);
  k.put('box', side, u - 0.32, 0.55, out, 0.68, 0.74, 0.8, '#c99a5b', NEAR);
  k.put('box', side, u + 0.4, 0.48, out, 0.62, 0.6, 0.7, '#b9834a', NEAR);
  if (rnd(i, k.b.x) > 0.4) k.put('box', side, u - 0.2, 1.22, out, 0.6, 0.56, 0.62, '#c99a5b', { near: true, ry: 0.3 });
  for (const e of [1.15, 1.75]) k.put('post', side, u + e, 0.5, out, 0.55, 1, 0.55, pick(['#3a6ea5', '#c4542f', '#e0a030'], rnd(u + e, i)), NEAR);
}

function flagPole(k, side, u, out, color, h = 7) {
  if (!k.free(side, u, out, 0.5)) return;
  k.put('box', side, u, 0.15, out, 0.55, 0.3, 0.55, STONE, NEAR);
  k.put('post', side, u, h / 2, out, 0.14, h, 0.14, WHITE, NEAR);
  k.put('box', side, u, h + 0.08, out, 0.2, 0.16, 0.2, GOLD, NEAR);
  k.put('slab', side, u + 0.82, h - 0.65, out, 1.5, 0.95, 0.04, color, NEAR);
  k.put('slab', side, u + 0.82, h - 0.65, out, 1.52, 0.28, 0.06, WHITE, NEAR);
}

function wallLamp(k, side, u, y) {
  k.put('box', side, u, y, 0.14, 0.12, 0.5, 0.28, IRON, NEAR);
  k.put('box', side, u, y + 0.42, 0.34, 0.24, 0.36, 0.24, '#ffe2a8', NEAR_GLOW);
}

// The paved arrival from the door to the pavement. Flat pieces laid side by side, never one over
// another, so nothing flickers from far away
function forecourt(k, [stone, shade, walk, edge], half = Math.min(13, k.W * 0.35), mid = 2.5) {
  let end = 0;
  while (end < 30 && [-half, 0, half].every((u) => k.paveable(u, end + 1))) end++;
  if (end < 3) return;
  const lay = (u, o, w, d, color, opt) => k.put('slab', 0, u, 0.09, o, w, 0.08, d, color, opt);
  lay(0, end / 2, mid * 2, end, walk);
  if (half <= mid) return;
  const rows = Math.ceil(end / 5);
  for (const e of [-1, 1]) {
    for (let i = 0; i < rows; i++) lay(e * (mid + half - 0.7) / 2, (end / rows) * (i + 0.5), half - 0.7 - mid, end / rows, i % 2 ? shade : stone);
    lay(e * (half - 0.35), end / 2, 0.7, end, edge);
    // small lamps in the ground, in the building's own night colour
    for (let o = 2; o < end; o += 4) k.put('box', 0, e * (half - 0.35), 0.16, o, 0.3, 0.06, 0.3, k.b.neon, NEAR_GLOW);
  }
  // rows of beds, palms, tables and benches, so the square is not bare; the walk to the door stays open
  for (let row = 0, o = 6.5; o < end - 1.5; row++, o += 4.4) {
    for (const e of [-1, 1]) {
      for (let col = 0, u = mid + 2.4; u < half - 1.6; col++, u += 4.4) {
        const turn = (row + col) % 3;
        if (turn === 0) bed(k, e * u, o, row * 2 + col + e);
        else if (col % 2) cafeSet(k, 0, e * u, o, row + col);
        else if (turn === 1) tubPalm(k, 0, e * u, o, 1.5);
        else bench(k, 0, e * u, o);
      }
    }
  }
}

// A raised bed of hedge and flowers; its bulk is drawn from afar too
function bed(k, u, out, i) {
  if (!k.free(0, u, out, 1.7)) return;
  k.put('box', 0, u, 0.3, out, 3.2, 0.5, 2.2, STONE);
  k.put('box', 0, u, 0.85, out, 2.8, 0.7, 1.8, LEAF, { leaf: true });
  for (let n = 0; n < 4; n++) k.put('box', 0, u - 1.05 + n * 0.7, 1.24, out + (n % 2 ? 0.45 : -0.35), 0.6, 0.2, 0.6, pick(FLOWERS, rnd(i + n, k.b.x)), { near: true, leaf: true, ry: n });
}

// ---- groups ----

// Carpet, rope posts, pots and lamps around a door in the middle of a wall; the carpet starts at `from`
function entrance(k, side, color, from = 0.1, pots = 4.4, lamps = true) {
  if (k.free(side, 0, from + 1.8, 1.8)) {
    k.put('slab', side, 0, 0.17, from + 1.8, 3.2, 0.05, 3.6, color, NEAR);
    for (const e of [-1.68, 1.68]) k.put('slab', side, e, 0.195, from + 1.8, 0.12, 0.05, 3.6, GOLD, NEAR);
    for (const e of [-2.1, 2.1]) {
      for (const o of [0.6, 3.2]) {
        k.put('post', side, e, 0.55, from + o, 0.1, 1.1, 0.1, GOLD, NEAR);
        k.put('box', side, e, 1.14, from + o, 0.15, 0.14, 0.15, GOLD, NEAR);
      }
      k.put('slab', side, e, 0.94, from + 1.9, 0.07, 0.07, 2.6, color, NEAR);
    }
  }
  for (const e of [-1, 1]) {
    tubPalm(k, side, e * pots, from + 1, 1);
    if (lamps) wallLamp(k, side, e * (pots - 1.1), 3);
  }
}

// Hedged planters and topiary along a wall, leaving `gap` clear on each side of the middle
function wallPlanting(k, side, gap, end = k.run(side) / 2 - 1.2) {
  let i = 0;
  for (let u = gap + 1.6; u + 1.6 <= end; u += 7, i++) {
    for (const e of [-1, 1]) {
      planter(k, side, e * u, 0.75, 3, i);
      if (u + 5 <= end) topiary(k, side, e * (u + 3.4), 0.75);
    }
  }
}

// Back-of-house things: pipes, meters, cooling units, a back door and bins
function service(k, side, door = true) {
  const half = k.run(side) / 2;
  if (door) {
    k.put('slab', side, 0, 1.3, 0.05, 1.5, 2.6, 0.08, '#7d8794', NEAR);
    k.put('slab', side, 0.45, 1.25, 0.11, 0.1, 0.25, 0.08, GOLD, NEAR);
    k.put('slab', side, 0, 2.85, 0.35, 2.1, 0.12, 0.7, k.b.trim, NEAR);
    wallLamp(k, side, 1.3, 2.1);
  }
  for (const u of [-half + 1, half - 1]) k.put('post', side, u, k.H * 0.4, 0.14, 0.18, k.H * 0.8, 0.18, '#8b939c', NEAR);
  for (let i = 0; i < 3; i++) {
    const u = -half + 3.2 + i * 1.5;
    k.put('box', side, u, 0.75, 0.45, 1.1, 0.9, 0.7, '#c3c8cc', NEAR);
    k.put('pane', side, u, 0.8, 0.82, 0.65, 0.6, 1, IRON, NEAR);
  }
  for (let i = 0; i < 2; i++) k.put('slab', side, half - 3 - i * 0.8, 1.5, 0.12, 0.55, 0.8, 0.2, '#9aa3ab', NEAR);
  dumpster(k, side, 4, 1);
  dumpster(k, side, 6.8, 1);
  bin(k, side, -4, 0.7);
  crates(k, side, half - 6, 1.1, side);
}

// A pool terrace behind a hotel
function terrace(k, side) {
  const half = Math.min(14, k.run(side) / 2 - 2);
  let i = 0;
  for (let u = -half + 1; u <= half - 1; u += 4.6, i++) {
    if (Math.abs(u) < 2.5 || !k.free(side, u, 2, 1.8)) continue;
    const color = pick(CLOTH, rnd(i, k.b.x));
    k.put('slab', side, u, 0.14, 2, 4.2, 0.08, 3.4, '#d8b98c', NEAR);
    lounger(k, side, u - 1, 1.9, color, 0.12);
    lounger(k, side, u + 1, 1.9, color, 0.12);
    parasol(k, side, u, 1.3, color, 0.14);
  }
}

// Plant on a flat roof: cooling units, a tank, vents and a dish, in the corners beside the crown
function roofGear(k, y = k.H, tank = true) {
  const x = k.W * 0.39;
  const z = k.D * 0.39;
  const at = (shape, px, py, pz, w, h, d, color, opt) => k.s.add(shape, px, y + py, pz, w, h, d, color, opt);
  if (tank) {
    for (const e of [-0.9, 0.9]) for (const f of [-0.9, 0.9]) at('box', -x + e, 0, -z + f, 0.18, 1.3, 0.18, IRON, NEAR);
    at('post', -x, 2.5, -z, 3, 2.4, 3, '#b98a5e');
    at('cone', -x, 4.2, -z, 3.3, 1, 3.3, '#8a5a44');
  }
  for (let i = 0; i < 3; i++) {
    at('box', -x + i * 2.6, 0.5, z, 1.8, 1, 1.5, '#c3c8cc');
    at('slab', -x + i * 2.6, 1.04, z, 0.9, 0.05, 0.9, IRON, NEAR);
  }
  at('post', x, 0.7, -z, 0.14, 1.4, 0.14, IRON, NEAR);
  at('cone', x, 1.5, -z, 1.8, 0.45, 1.8, WHITE, { near: true, rx: 2.3 });
  for (let i = 0; i < 3; i++) at('post', x - i * 1.3, 0.35, -z + 2.6, 0.5, 0.7, 0.5, '#9aa3ab', NEAR);
}

// Guests' corner on a hotel roof
function roofLounge(k) {
  const x = k.W * 0.38;
  const z = k.D * 0.38;
  for (const [px, pz] of [[x, z - 6], [x, z - 11], [x, z - 16]]) {
    const color = pick(CLOTH, rnd(pz, k.b.x));
    k.s.add('post', px, k.H + 1.2, pz, 0.1, 2.4, 0.1, WHITE);
    k.s.add('cone', px, k.H + 2.6, pz, 2.6, 0.7, 2.6, color);
    k.s.add('slab', px - 1.6, k.H + 0.25, pz, 0.8, 0.5, 1.8, color, NEAR);
  }
}

function edgeNeon(k, h = k.H) {
  for (const sx of [-1, 1]) k.s.add('slab', sx * (k.W / 2 + 0.06), h / 2 + 1, k.D / 2 + 0.06, 0.18, h - 2, 0.18, k.b.neon, GLOW);
}

// ---- one look per kind of building ----

function hotel(k) {
  const blade = k.b.deco === 'oceanview';
  forecourt(k, ['#ecdcc8', '#dcc6b2', '#cf9d94', k.b.trim]);
  entrance(k, 0, RED, 1.2, 8.6, false);
  wallPlanting(k, 0, 9.4, k.W / 2 - (blade ? 6.4 : 1));
  for (const e of [-1, 1]) {
    flagPole(k, 0, e * (k.W / 2 - 6), 2.6, e < 0 ? k.b.trim : k.b.neon);
    bench(k, 0, e * 11.5, 2.4);
    wallPlanting(k, e < 0 ? 3 : 1, 0.5);
  }
  // luggage trolley
  if (k.free(0, -4.6, 3, 0.8)) {
    k.put('box', 0, -4.6, 0.3, 3, 1.5, 0.14, 0.8, GOLD, NEAR);
    for (const e of [-0.7, 0.7]) k.put('post', 0, -4.6 + e, 1.15, 3, 0.08, 1.7, 0.08, GOLD, NEAR);
    k.put('slab', 0, -4.6, 2, 3, 1.48, 0.08, 0.08, GOLD, NEAR);
    k.put('box', 0, -4.8, 0.65, 3, 0.7, 0.55, 0.5, '#8a4b32', NEAR);
    k.put('box', 0, -4.2, 0.55, 3, 0.45, 0.36, 0.45, '#2f6f73', NEAR);
  }
  terrace(k, 2);
  // the big billboard stands on this one roof
  if (k.b.id === 'ei-washmall') return;
  roofGear(k);
  roofLounge(k);
}

function club(k) {
  forecourt(k, ['#b9adcf', '#a698c0', '#8a6fae', k.b.trim]);
  entrance(k, 0, pick(['#8e2a7a', RED], k.seed), 1.2, 4.4, false);
  wallPlanting(k, 0, 9.6);
  // searchlights by the door
  for (const e of [-1, 1]) {
    if (!k.free(0, e * 8, 3, 0.8)) continue;
    k.put('box', 0, e * 8, 0.3, 3, 0.8, 0.6, 0.8, IRON);
    k.put('cyl', 0, e * 8, 0.95, 3, 0.9, 0.7, 0.9, IRON, { rx: -0.6 });
    k.put('disc', 0, e * 8, 1.26, 2.8, 0.75, 1, 0.75, '#fff3c4', { kind: 'glow', rx: -0.6 });
  }
  service(k, 2);
  roofGear(k);
}

// Shops and offices on the lower streets
function shop(k) {
  forecourt(k, ['#dbd2c1', '#c6bcaa', '#b3a592', k.b.trim]);
  entrance(k, 0, k.b.trim, 1.2, 7.2, false);
  wallPlanting(k, 0, 13, k.W / 2 - 1);
  const food = k.b.id === 'wi-robina' || k.b.id === 'wi-cherry';
  for (const e of [-1, 1]) {
    if (food) for (const u of [9.6, 12.8]) cafeSet(k, 0, e * u, 1.9, u);
    else {
      bench(k, 0, e * 10, 1);
      topiary(k, 0, e * 12.2, 0.8);
    }
    wallPlanting(k, e < 0 ? 3 : 1, 0.5);
  }
  bin(k, 0, 8, 0.8);
  // bicycle stand, where no cafe tables stand
  for (let i = 0; !food && i < 4; i++) {
    if (!k.free(0, -8.4 - i * 0.55, 3, 0.4)) continue;
    const u = -8.4 - i * 0.55;
    k.put('slab', 0, u, 0.8, 3, 0.07, 0.07, 0.8, IRON, NEAR);
    for (const o of [2.62, 3.38]) k.put('post', 0, u, 0.4, o, 0.07, 0.8, 0.07, IRON, NEAR);
  }
  // sandwich board
  if (k.free(0, 4.2, 3.4)) {
    k.put('slab', 0, 4.2, 0.55, 3.4, 0.8, 1.1, 0.08, k.b.neon, { near: true, rx: -0.2 });
    k.put('slab', 0, 4.2, 0.55, 3.18, 0.8, 1.1, 0.08, IRON, { near: true, rx: 0.2 });
  }
  service(k, 2);
  if (k.b.id !== 'pi-studio') roofGear(k, k.H, k.b.deco === 'stepped');
  if (k.b.id === 'ei-kenoffice') {
    // radio mast with rings
    k.s.add('post', -k.W * 0.3, k.H + 7, 0, 0.35, 14, 0.35, WHITE);
    for (let i = 0; i < 3; i++) k.s.add('lmHoop', -k.W * 0.3, k.H + 9 + i * 2, 0, 3.4 - i, 3.4 - i, 3.4 - i, k.b.neon, { kind: 'glow', rx: Math.PI / 2 });
    k.s.add('box', -k.W * 0.3, k.H + 14.2, 0, 0.5, 0.5, 0.5, '#ff3b4f', GLOW);
  }
}

// Towers, banks and the mall: a paved-looking forecourt with sculpture, flags and bollards
function plaza(k) {
  const casino = k.b.id === 'pk-grand-casino' || k.b.id === 'nb-royal-casino';
  forecourt(k, casino ? ['#6b3458', '#572847', '#a8283c', GOLD] : ['#d6d1c8', '#bcb9b4', '#949cab', k.b.trim]);
  entrance(k, 0, k.b.deco === 'mall' ? '#2f8f9c' : '#4a4f7a', casino ? 5 : 1.2, casino ? 7.1 : 4.6, false);
  wallPlanting(k, 0, casino ? 13.5 : 9);
  for (const e of casino ? [] : [-1, 1]) {
    for (let i = 0; i < 3; i++) flagPole(k, 0, e * (11 + i * 4.4), 2.7, pick(CLOTH, rnd(i, e + k.b.x)), 8);
    for (let u = 3; u < k.W / 2; u += 3.2) {
      if (!k.free(0, e * u, 3.8, 0.2)) continue;
      k.put('post', 0, e * u, 0.42, 3.8, 0.28, 0.84, 0.28, IRON, NEAR);
      k.put('box', 0, e * u, 0.88, 3.8, 0.24, 0.1, 0.24, GOLD, NEAR);
    }
    bench(k, 0, e * 7, 2.6);
    // sculpture: gold rings on a plinth
    if (k.free(0, e * 8.6, 1.2, 1)) {
      k.put('box', 0, e * 8.6, 0.6, 1.2, 1.4, 1.2, 1.4, STONE);
      for (const [size, turn] of [[1.5, 0], [1.1, 1.2]]) k.put('slab', 0, e * 8.6, 2.2, 1.2, size, size, 0.14, GOLD, { near: true, rz: 0.79, ry: turn });
      k.put('box', 0, e * 8.6, 2.2, 1.2, 0.5, 0.5, 0.5, k.b.neon, { kind: 'glow', near: true, ry: 0.79 });
    }
  }
  if (k.b.deco === 'mall') {
    for (let u = 11; u < k.W / 2 - 3; u += 6) {
      for (const e of [-1, 1]) {
        k.put('slab', 0, e * u, 9, 0.14, 1.6, 6, 0.08, pick(CLOTH, rnd(u, e)));
        k.put('slab', 0, e * u, 12.05, 0.3, 1.9, 0.12, 0.4, IRON, NEAR);
        k.put('slab', 0, e * u, 9.8, 0.2, 0.6, 0.6, 0.06, WHITE, { near: true, rz: 0.79 });
      }
    }
    // trolley bay
    for (let i = 0; i < 5; i++) {
      const u = -k.W / 2 + 4 + i * 0.5;
      if (!k.free(0, u, 2.4, 0.7)) continue;
      k.put('slab', 0, u, 0.75, 2.4, 0.06, 0.45, 0.9, '#b9c1c8', NEAR);
      k.put('box', 0, u, 0.15, 2.4, 0.06, 0.5, 0.7, IRON, NEAR);
      k.put('slab', 0, u, 1.05, 2.86, 0.55, 0.07, 0.07, RED, NEAR);
    }
    terrace(k, 2);
    roofGear(k);
  } else {
    edgeNeon(k, k.H * 0.68);
    service(k, 2, false);
    // setback garden on the step of the tower
    const y = k.H * 0.68;
    for (const e of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        k.s.add('box', i * k.W * 0.16, y + 0.4, e * k.D * 0.45, 2.4, 0.8, 1.2, STONE);
        k.s.add('box', i * k.W * 0.16, y + 1.25, e * k.D * 0.45, 1.5, 1, 1, LEAF, { leaf: true });
      }
    }
  }
}

function police(k) {
  forecourt(k, ['#c9cac4', '#b2b5b0', '#93999a', '#1c7c54']);
  entrance(k, 0, '#1c7c54', 2, 6, false);
  wallPlanting(k, 0, 7.4);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 2; i++) flagPole(k, 0, e * (9 + i * 3.6), 2.6, i ? '#1c7c54' : WHITE, 8);
    for (let u = 3; u < k.W / 2; u += 2.2) if (k.free(0, e * u, 4, 0.2)) k.put('post', 0, e * u, 0.45, 4, 0.3, 0.9, 0.3, u % 4.4 < 2.2 ? '#1c7c54' : WHITE, NEAR);
    // blue lamps on posts by the door
    if (k.free(0, e * 2.9, 2.6, 0.3)) {
      k.put('post', 0, e * 2.9, 1.3, 2.6, 0.14, 2.6, 0.14, IRON, NEAR);
      k.put('box', 0, e * 2.9, 2.8, 2.6, 0.4, 0.4, 0.4, '#4aa8ff', NEAR_GLOW);
    }
    // impound fence; the other side is the patrol bay
    const side = 3;
    for (let u = -k.D / 2 + 2; e < 0 && u <= k.D / 2 - 2; u += 2.6) {
      if (!k.free(side, u, 1.4, 0.3)) continue;
      k.put('post', side, u, 0.8, 1.4, 0.1, 1.6, 0.1, IRON, NEAR);
      for (const y of [0.6, 1.4]) k.put('slab', side, u, y, 1.4, 2.6, 0.08, 0.06, IRON, NEAR);
    }
  }
  service(k, 2);
  roofGear(k);
}

function villa(k) {
  forecourt(k, [null, null, '#cf8a5f'], 2.1, 2.1);
  for (const { u, out, len } of gardenWalls(k.b)) {
    k.put('box', 0, u, 0.5, out, len, 1, 0.4, '#efe3cf');
    k.put('slab', 0, u, 1.06, out, len + 0.1, 0.12, 0.55, '#c2603f');
    const post = Math.sign(u) * 2.5;
    k.put('box', 0, post, 0.8, out, 0.6, 1.6, 0.5, WHITE);
    k.put('box', 0, post, 1.74, out, 0.34, 0.28, 0.34, k.b.neon, NEAR_GLOW);
  }
  for (const side of [1, 3]) {
    planter(k, side, -5, 0.75, 3, side);
    planter(k, side, 5, 0.75, 3, side + 1);
    wallLamp(k, side, -2, 3.4);
  }
  for (const u of [-4, 4]) topiary(k, 0, u, 1.4);
  for (const u of [-8.4, 8.4]) tubPalm(k, 0, u, 1.2);
  // loungers beside the pool, or a sitting corner on the dry side
  if (k.b.id.startsWith('si-')) {
    for (const e of [-1, 1]) {
      if (!k.free(2, e * 8.9, 3.6, 1.5)) continue;
      lounger(k, 2, e * 8.2, 4, pick(CLOTH, rnd(e, k.b.x)));
      parasol(k, 2, e * 9.6, 3.2, pick(CLOTH, rnd(k.b.x, e)));
    }
  } else terrace(k, 2);
}

// The mansion's shape is fixed: centre block 24x26 and two wings out to x = 23.9
function mansion(k) {
  for (const e of [-1, 1]) {
    for (const u of [12.8, 16.2, 19.6, 23]) {
      planter(k, 0, e * u, 10.6 - k.D / 2 + 0.9, 2.4, u);
      topiary(k, 0, e * (u - 1.7), 10.6 - k.D / 2 + 2.1);
    }
    tubPalm(k, 0, e * 10.8, 15.8 - k.D / 2, 1.2);
    for (const o of [18, 21]) topiary(k, 0, e * 10.4, o - k.D / 2);
  }
}

function warehouse(k) {
  forecourt(k, ['#96999e', '#83868c', '#6f7278', '#e0a030']);
  for (const e of [-1, 1]) {
    // loading bumpers beside the three roll-up doors and stock along the rest of the front
    // one harbour shed reaches into the road, so even the bumpers are checked
    for (const u of [-8, -3, 3, 8]) if (k.free(0, u, 0.2, 0)) k.put('box', 0, u, 0.55, 0.2, 0.3, 1.1, 0.35, '#e0a030', NEAR);
    let i = 0;
    for (let u = 11; u <= k.W / 2 - 3; u += 4.4, i++) crates(k, 0, e * u, 1.1, i + e);
    const side = e < 0 ? 3 : 1;
    for (let u = -k.D / 2 + 4; u <= k.D / 2 - 4; u += 7) crates(k, side, u, 1.1, u + e);
    k.put('slab', side, 0, 1.55, 0.3, k.D - 2, 0.35, 0.35, '#c4542f', NEAR); // below the murals
  }
  for (const u of [-5.5, 0, 5.5]) k.put('box', 0, u, 5.4, 0.35, 0.4, 0.3, 0.3, '#ffd27a', NEAR_GLOW);
  service(k, 2);
  // yellow forklift
  if (k.free(0, -13, 2.8, 1.4)) {
    k.put('box', 0, -13, 0.75, 2.8, 2, 0.9, 1.3, '#f2b731');
    k.put('slab', 0, -13.2, 2.15, 2.8, 1.3, 0.1, 1.2, IRON, NEAR);
    for (const [u, o] of [[-13.8, 2.3], [-13.8, 3.3], [-12.6, 2.3], [-12.6, 3.3]]) k.put('post', 0, u, 1.65, o, 0.08, 1, 0.08, IRON, NEAR);
    for (const o of [2.3, 3.3]) {
      for (const u of [-13.7, -12.3]) k.put('cyl', 0, u, 0.35, o + (o > 3 ? 0.2 : -0.2), 0.7, 0.3, 0.7, '#222428', { near: true, rx: Math.PI / 2 });
      k.put('slab', 0, -11.4, 0.2, o, 1.2, 0.08, 0.14, IRON, NEAR);
    }
    k.put('box', 0, -11.95, 0.1, 2.8, 0.12, 2.3, 1.1, IRON, NEAR);
  }
}

function showroom(k) {
  forecourt(k, ['#dbd2c1', '#c6bcaa', '#b3a592', k.b.trim]);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 3; i++) flagPole(k, 0, e * (6 + i * 5.5), 2.2, pick(CLOTH, rnd(i, e)), 6);
    const side = e < 0 ? 3 : 1;
    for (let u = -k.D / 2 + 4; u <= k.D / 2 - 4; u += 6) planter(k, side, u, 0.75, 3, u);
  }
  // strings of little pennants between the flag poles
  if (k.free(0, -17, 2.2, 0.2) && k.free(0, 17, 2.2, 0.2)) k.put('slab', 0, 0, 4.66, 2.2, 34, 0.03, 0.03, WHITE, NEAR);
  for (let u = -16.5; u <= 16.5; u += 1.1) if (k.free(0, u, 2.2, 0.2)) k.put('cone', 0, u, 4.4, 2.2, 0.45, 0.55, 0.06, pick(CLOTH, rnd(u, 1)), { near: true, rz: Math.PI });
  service(k, 2);
  roofGear(k, k.H + 0.4, false);
}

function airport(k) {
  forecourt(k, ['#d0d4d9', '#bac1c9', '#8e99a8', k.b.trim]);
  for (const e of [-1, 1]) {
    for (let u = 4; u < k.W / 2 - 3; u += 7) bench(k, 0, e * u, 1);
    for (let u = 7.5; u < k.W / 2 - 1; u += 7) tubPalm(k, 0, e * u, 1);
    for (let i = 0; i < 2; i++) flagPole(k, 0, e * (10 + i * 7), 2.7, pick(CLOTH, rnd(i, e + 2)), 8);
  }
  entrance(k, 0, '#2a6fb0', 1.6, 4, false);
  // luggage train on the back apron
  for (let i = 0; i < 3; i++) {
    if (!k.free(2, -8 + i * 2.6, 2, 1.2)) continue;
    k.put('box', 2, -8 + i * 2.6, 0.55, 2, 2.1, 0.3, 1.2, '#e0a030');
    k.put('box', 2, -8.3 + i * 2.6, 0.95, 2, 0.8, 0.5, 0.6, pick(CLOTH, rnd(i, 5)), NEAR);
    k.put('box', 2, -7.5 + i * 2.6, 0.88, 2, 0.6, 0.36, 0.5, '#8a4b32', NEAR);
    for (const u of [-0.7, 0.7]) k.put('cyl', 2, -8 + i * 2.6 + u, 0.25, 2.62, 0.5, 0.2, 0.5, '#222428', { near: true, rx: Math.PI / 2 });
  }
  service(k, 3);
  service(k, 1, false);
}

// Around the oval: banners, flag poles and ticket booths
function stadium(k) {
  const rx = k.W / 2;
  const rz = k.D / 2;
  forecourt(k, ['#d6cfc0', '#c1b8a8', '#a99f8d', k.b.trim], 10);
  for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 32) * Math.PI * 2;
    // local +z is the front; the sign hangs there, so it stays bare
    if (Math.abs(Math.sin(a) - 1) < 0.08) continue;
    const at = (f) => [Math.cos(a) * rx * f, Math.sin(a) * rz * f];
    const yaw = Math.atan2(Math.cos(a) / rx, Math.sin(a) / rz);
    const color = pick(CLOTH, rnd(i, k.b.z));
    const [bx, bz] = at(1.012);
    if (i % 2) k.s.add('slab', bx, 10, bz, 1.8, 6.5, 0.1, color, { ry: yaw });
    const [px, pz] = at(1.14);
    if (!k.free(0, px, pz - rz, 1.6)) continue;
    if (i % 4 === 0) {
      k.s.add('box', px, 1.3, pz, 2.6, 2.6, 2, WHITE, { ry: yaw });
      k.s.add('hip', px, 3.1, pz, 3.2, 1, 2.6, color, { ry: yaw });
      const [gx, gz] = [px + Math.sin(yaw) * 1.04, pz + Math.cos(yaw) * 1.04];
      k.s.add('pane', gx, 1.6, gz, 1.6, 0.9, 1, '#ffe2a8', { ry: yaw, kind: 'glass', lit: 0.9 });
    } else if (i % 4 === 2) {
      k.s.add('post', px, 4, pz, 0.14, 8, 0.14, WHITE, NEAR);
      k.s.add('slab', px, 7.2, pz, 1.6, 1, 0.05, color, { near: true, ry: yaw + Math.PI / 2 });
    } else {
      k.s.add('box', px, 0.35, pz, 2.2, 0.7, 0.9, STONE, { near: true, ry: yaw });
      k.s.add('box', px, 0.9, pz, 2, 0.45, 0.7, LEAF, { ry: yaw, leaf: true, near: true });
    }
  }
}

const KINDS = {
  tower: hotel, stepped: hotel, oceanview: hotel, club, malibu: club, commercial: shop, skyscraper: plaza, mall: plaza,
  vcpd: police, villa, mansion, warehouse, showroom, airport, stadium,
};

export function* decorateLandmarks(s) {
  for (const b of BUILDINGS) {
    yield;
    const yaw = facing(b);
    const turned = yaw === Math.PI / 2;
    // the same exceptions as the builders: a mall in a tower's clothes and a hangar in an airport's
    const kind = { 'ei-kenoffice': shop, 'ei-washmall': plaza, 'sk-smuggler-hangar': warehouse }[b.id] || KINDS[b.deco];
    kind(frame(s, b, yaw, turned ? b.d : b.w, turned ? b.w : b.d));
  }
}
