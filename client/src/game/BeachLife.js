// Everything that stands, lies or floats on the beaches. Drawn with the city's Sculptor, so it all ends up in a
// few vertex-coloured meshes: 'far' up to about 650 m, 'mid' up to about 170 m, 'near' (small things) up to about 80 m.
import { startedAhead } from './ahead.js';
import * as THREE from 'three';
import { PALM_BEND, Sculptor, SHAPES } from './Sculptor.js';
import './GroundDetail.js'; // gTuft
import { write } from './Lettering.js';
import { BEACH_STRUCTURES, PIER_LENGTH, shoreX } from '../config/beachLayout.js';
import { BUILDING_AABBS, INITIAL_PICKUPS, INITIAL_VEHICLES, ROADS, SAFE_SPAWNS } from '../config/worldData.js';
import { CITY_PLACES } from '../config/cityPlaces.js';
import { KEEP_CLEAR } from '../config/keepClear.js';
import { HIDDEN_PACKAGES } from '../config/sideActivities.js';

// ---- a few very cheap shapes ----
function shape(tris) {
  const out = { pos: [], nor: [], index: [] };
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const points of tris) {
    a.fromArray(points[0]);
    n.copy(b.fromArray(points[1]).sub(a)).cross(c.fromArray(points[2]).sub(a)).normalize();
    for (const p of points) {
      out.index.push(out.pos.length / 3);
      out.pos.push(...p);
      out.nor.push(n.x, n.y, n.z);
    }
  }
  return out;
}
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const ring = (i, n, r, y) => [Math.cos((i / n) * Math.PI * 2) * r, y, -Math.sin((i / n) * Math.PI * 2) * r];
const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];

// umbrella: every second gore of the canopy, and apart from it the valance that hangs from those gores
for (const [name, first] of [['A', 0], ['B', 1]]) {
  const rim = [0, 2, 4, 6].map((k) => [ring(k + first, 8, 0.5, -0.5), ring(k + first + 1, 8, 0.5, -0.5)]);
  SHAPES[`beGore${name}`] = shape(rim.map(([p, q]) => [[0, 0.5, 0], p, q]));
  SHAPES[`beValance${name}`] = shape(rim.flatMap(([p, q]) => quad(p, [p[0], -0.78, p[2]], [q[0], -0.78, q[2]], q)));
}
SHAPES.beCyl = shape(range(6, (i) => {
  const [a, b, c, d] = [ring(i, 6, 0.5, -0.5), ring(i + 1, 6, 0.5, -0.5), ring(i + 1, 6, 0.5, 0.5), ring(i, 6, 0.5, 0.5)];
  return [...quad(a, b, c, d), [d, c, [0, 0.5, 0]]];
}).flat());
SHAPES.beCone = shape(range(8, (i) => [[0, 0.5, 0], ring(i, 8, 0.5, -0.5), ring(i + 1, 8, 0.5, -0.5)]));
// a tongue of fire: pointed below, widest low down, its tip bent over
SHAPES.beFlame = shape(range(6, (i) => {
  const [a, b] = [ring(i, 6, 0.5, -0.22), ring(i + 1, 6, 0.5, -0.22)];
  return [[[0.12, 0.5, 0], a, b], [[0, -0.5, 0], b, a]];
}).flat());
// thatch: a cone with a ragged rim
SHAPES.beStraw = shape(range(16, (i) => [[0, 0.5, 0], ring(i, 16, i % 2 ? 0.44 : 0.5, i % 2 ? -0.32 : -0.5), ring(i + 1, 16, i % 2 ? 0.5 : 0.44, i % 2 ? -0.5 : -0.32)]));
SHAPES.beOct = shape(range(8, (i) => [[0, 0, 0], ring(i, 8, 0.5, 0), ring(i + 1, 8, 0.5, 0)]));
SHAPES.beShade = shape(range(10, (i) => [[0, 0, 0], ring(i, 10, 0.5, 0), ring(i + 1, 10, 0.5, 0)]));
// A lounger's cushion in real metres: flat from the foot (u = 1.2) to the hip, then rising to the head
{
  const side = [[1.2, 0.3], [0, 0.3], [-0.62, 0.72], [-0.67, 0.81], [-0.03, 0.4], [1.2, 0.4]];
  const at = (i, w) => [side[i][0], side[i][1], w];
  SHAPES.beSling = shape([
    ...[[5, 4, 1, 0], [4, 3, 2, 1]].flatMap(([a, b, c, d]) => [
      ...quad(at(a, -0.33), at(a, 0.33), at(b, 0.33), at(b, -0.33)).map((t) => [...t].reverse()),
      ...quad(at(d, -0.33), at(d, 0.33), at(c, 0.33), at(c, -0.33)),
      ...quad(at(d, 0.33), at(a, 0.33), at(b, 0.33), at(c, 0.33)),
      ...quad(at(d, -0.33), at(a, -0.33), at(b, -0.33), at(c, -0.33)).map((t) => [...t].reverse()),
    ]),
    ...quad(at(0, -0.33), at(0, 0.33), at(5, 0.33), at(5, -0.33)).map((t) => [...t].reverse()),
    ...quad(at(2, -0.33), at(2, 0.33), at(3, 0.33), at(3, -0.33)),
  ]);
  // its frame: four splayed legs, a prop under the back (else that reads as a loose strip from the side)
  // and a rail along each flank
  SHAPES.beFrame = shape([
    ...[[0, 0.1, 0.31, -0.28], [0, 0.1, 0.31, 0.28], [1.06, 0.98, 0.31, -0.28], [1.06, 0.98, 0.31, 0.28], [-0.45, -0.62, 0.62, 0]].flatMap(([top, foot, y, v]) => [
      ...quad([foot, 0, v - 0.04], [foot, 0, v + 0.04], [top, y, v + 0.04], [top, y, v - 0.04]),
      ...quad([foot - 0.045, 0, v], [foot + 0.045, 0, v], [top + 0.045, y, v], [top - 0.045, y, v]),
    ]),
    ...quad([-0.05, 0.23, 0.34], [1.2, 0.23, 0.34], [1.2, 0.31, 0.34], [-0.05, 0.31, 0.34]),
    ...quad([1.2, 0.23, -0.34], [-0.05, 0.23, -0.34], [-0.05, 0.31, -0.34], [1.2, 0.31, -0.34]),
  ]);
}
SHAPES.bePail = shape(range(6, (i) => quad(ring(i, 6, 0.38, -0.5), ring(i + 1, 6, 0.38, -0.5), ring(i + 1, 6, 0.5, 0.5), ring(i, 6, 0.5, 0.5))).flat());
{
  const out = [[-0.5, 0], [-0.3, 1], [0.3, 1], [0.5, 0]];
  const inner = [[-0.38, 0], [-0.23, 0.82], [0.23, 0.82], [0.38, 0]];
  SHAPES.beArch = shape(range(3, (i) => quad([...out[i], 0], [...inner[i], 0], [...inner[i + 1], 0], [...out[i + 1], 0])).flat());
}
// a surfboard standing in x-y, one unit high and wide
const BOARD = [[0, -0.5], [0.34, -0.36], [0.5, -0.02], [0.4, 0.3], [0, 0.5], [-0.4, 0.3], [-0.5, -0.02], [-0.34, -0.36]];
SHAPES.beBoard = shape(range(8, (i) => [[0, 0, 0], [...BOARD[i], 0], [...BOARD[(i + 1) % 8], 0]]));
// hulls along x, bow at +x (beKayak is pointed at both ends)
function hull(deck, keel) {
  const up = deck.map(([x, z]) => [x, 0.5, z]);
  const down = keel.map(([x, z]) => [x, -0.5, z]);
  const n = deck.length;
  return shape([
    ...range(n - 2, (i) => [up[0], up[i + 1], up[i + 2]]),
    ...range(n, (i) => quad(up[i], down[i], down[(i + 1) % n], up[(i + 1) % n])).flat(),
  ]);
}
SHAPES.beHull = hull([[-0.5, -0.5], [-0.5, 0.5], [0.2, 0.5], [0.5, 0], [0.2, -0.5]], [[-0.45, -0.3], [-0.45, 0.3], [0.2, 0.3], [0.44, 0], [0.2, -0.3]]);
SHAPES.beKayak = hull([[-0.5, 0], [-0.2, 0.5], [0.2, 0.5], [0.5, 0], [0.2, -0.5], [-0.2, -0.5]], [[-0.42, 0], [-0.2, 0.25], [0.2, 0.25], [0.42, 0], [0.2, -0.25], [-0.2, -0.25]]);
SHAPES.beSail = shape([[[0, -0.5, 0], [1, -0.5, 0], [0, 0.5, 0]]]);
// beach ball: an icosahedron split into stripes
{
  const p = new THREE.IcosahedronGeometry(0.5, 0).attributes.position;
  const faces = range(p.count / 3, (f) => range(3, (k) => [p.getX(f * 3 + k), p.getY(f * 3 + k), p.getZ(f * 3 + k)]));
  const odd = (f) => Math.floor((Math.atan2(f[0][2] + f[1][2] + f[2][2], f[0][0] + f[1][0] + f[2][0]) / Math.PI + 1) * 3) % 2;
  SHAPES.beBallA = shape(faces.filter((f) => !odd(f)));
  SHAPES.beBallB = shape(faces.filter((f) => odd(f)));
}

// ---- colours ----
const PAIRS = [['#ff4f8b', '#fff3e6'], ['#14b8c4', '#ffd23f'], ['#ff7a45', '#fff3e6'], ['#8f6fe0', '#7fe6d4'], ['#ffd23f', '#ff5d8f'], ['#2f7de1', '#fff3e6']];
const BRIGHT = ['#ff4f8b', '#14b8c4', '#ffd23f', '#ff7a45', '#8f6fe0', '#3fbf6a', '#2f7de1', '#ef4444'];
const PASTEL = ['#ffb3c9', '#9fe8df', '#ffe08a', '#c9b6ff', '#ffc29d', '#b9e59a'];
const [WHITE, WOOD, WOOD_D, BAMBOO, STRAW, STEEL, SHADE, DARK] = ['#f7f1e4', '#c29263', '#8a5f3e', '#c9a25a', '#d8b45a', '#d5dae2', '#c39f69', '#2b2f3d'];
const GLASS = { kind: 'glass', lit: 1 };
const GLOW = { kind: 'glow' };

const hash = (a, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const pick = (list, v) => list[Math.floor(v * list.length) % list.length];

// ---- the tiers ----
// [cell width, cell length]: the beaches run north to south, so the cells are short that way
const TIERS = { far: [700, 260], mid: [200, 80], near: [200, 40] };
// even 'far' stops somewhere: another island's umbrellas are under two pixels, but each mesh still costs a draw
const REACH = { far: 520, mid: 90, near: 45 };
let F;
let M;
let N;
let FIRE; // only shown at night
let pools;
let flags;
let at = [0, 0, 0];

// What follows is placed around (x, z), turned by yaw (local +z turns towards +x as yaw grows)
function put(x, z, yaw = 0) {
  at = [x, z, yaw];
  for (const [s, [wx, wz]] of [[F, TIERS.far], [M, TIERS.mid], [N, TIERS.near]]) {
    s.at(x, z, yaw);
    s.cell = `${Math.floor((x - 10) / wx)},${Math.floor(z / wz)}`;
  }
  // flames and lamp bulbs are tiny: one mesh for them all
  FIRE.at(x, z, yaw);
  FIRE.cell = 'all';
}
const world = (lx, lz) => [at[0] + lx * Math.cos(at[2]) + lz * Math.sin(at[2]), at[1] - lx * Math.sin(at[2]) + lz * Math.cos(at[2])];
const pool = (lx, lz, r, color) => pools.push([...world(lx, lz), r, color]);
const box = (s, x, y, z, w, h, d, c, o) => s.add('box', x, y, z, w, h, d, c, o);
const slab = (s, x, y, z, w, h, d, c, o) => s.add('slab', x, y, z, w, h, d, c, o);
const post = (s, x, y, z, r, h, c, o) => s.add('post', x, y, z, r, h, r, c, o);
const flat = (s, x, y, z, w, d, c, o) => s.add('floor', x, y, z, w, 1, d, c, { shade: 1, ...o });
const cyl = (s, x, y, z, w, h, c, o) => s.add('beCyl', x, y, z, w, h, w, c, o);
const disc = (s, x, y, z, w, d, c) => s.add('beOct', x, y, z, w, 1, d, c, { shade: 1 });
const shadow = (s, x, z, w, d) => s.add('beShade', x, 0.014, z, w, 1, d, SHADE, { shade: 1 });
const rod = (s, a, b, t, c, o) => s.limb(...a, ...b, t, c, o);

// ---- small things ----
function ball(s, x, z, r, color) {
  s.add('beBallA', x, r / 2, z, r, r, r, color, { ry: x * 3, shade: 1 });
  s.add('beBallB', x, r / 2, z, r, r, r, WHITE, { ry: x * 3, shade: 1 });
}
const contact = (x, z, w, d = w) => shadow(N, x + 0.06, z + 0.07, w, d);
// an arched handle across a thing's top
const handle = (x, y, z, w, h, color, ry = 0) => N.add('beArch', x, y, z, w, h, 1, color, { ry, shade: 1 });
function cooler(x, z, color, ry) {
  contact(x, z, 0.95, 0.75);
  box(N, x, 0.19, z, 0.62, 0.36, 0.4, color, { ry });
  box(N, x, 0.2, z, 0.635, 0.06, 0.415, WHITE, { ry });
  box(N, x, 0.41, z, 0.66, 0.09, 0.44, WHITE, { ry });
  handle(x, 0.45, z, 0.56, 0.17, DARK, ry);
}
function radio(x, z, color) {
  contact(x, z, 0.7, 0.45);
  box(N, x, 0.17, z, 0.5, 0.3, 0.18, color);
  for (const u of [-0.14, 0.14]) N.add('beOct', x + u, 0.15, z + 0.095, 0.17, 1, 0.17, DARK, { rx: Math.PI / 2 });
  flat(N, x, 0.28, z + 0.095, 0.3, 0.035, WHITE, { rx: Math.PI / 2 });
  handle(x, 0.32, z, 0.36, 0.1, DARK);
  rod(N, [x + 0.2, 0.3, z], [x + 0.42, 0.72, z], 0.025, STEEL);
}
function flipflops(x, z, color, ry) {
  for (const u of [-0.11, 0.11]) {
    disc(N, x + u * Math.cos(ry), 0.02, z - u * Math.sin(ry), 0.14, 0.32, color);
    flat(N, x + u * Math.cos(ry), 0.035, z - u * Math.sin(ry) - 0.05, 0.11, 0.03, WHITE, { ry });
  }
}
function bucket(x, z, color) {
  contact(x, z, 0.5);
  N.add('bePail', x, 0.15, z, 0.34, 0.3, 0.34, color);
  N.add('beOct', x, 0.302, z, 0.29, 1, 0.29, '#c79a5c', { shade: 1 });
  handle(x, 0.3, z, 0.34, 0.19, WHITE, x);
  slab(N, x + 0.35, 0.03, z + 0.1, 0.34, 0.04, 0.05, STEEL, { ry: 0.6 });
  slab(N, x + 0.52, 0.03, z - 0.01, 0.14, 0.04, 0.14, color, { ry: 0.6 });
}
function bag(x, z, color) {
  contact(x, z, 0.65, 0.45);
  // a soft tote: wider at the foot, striped, with two loop handles and a rolled towel peeping out
  N.add('bePail', x, 0.18, z, 0.5, 0.36, 0.34, color, { ry: z, rx: Math.PI });
  slab(N, x, 0.2, z, 0.47, 0.08, 0.31, WHITE, { ry: z });
  for (const v of [-0.08, 0.08]) handle(x + v * Math.sin(z), 0.34, z + v * Math.cos(z), 0.28, 0.18, WOOD_D, z);
  cyl(N, x, 0.4, z, 0.13, 0.46, WHITE, { rz: Math.PI / 2, ry: z });
}
// one of the things people drop beside their towel
function clutter(x, z, v) {
  const color = pick(BRIGHT, hash(v, x));
  const kind = Math.floor(v * 7);
  if (kind === 0) cooler(x, z, color, v * 20);
  else if (kind === 1) radio(x, z, color);
  else if (kind === 2) bucket(x, z, color);
  else if (kind === 3) bag(x, z, color);
  else if (kind === 4) ball(N, x, z, 0.42, color);
  else flipflops(x, z, color, v * 9);
}
function towel(x, z, color, stripe, ry = 0) {
  const [c, s] = [Math.cos(ry), Math.sin(ry)];
  flat(M, x + 0.07, 0.012, z + 0.09, 2, 1.05, SHADE, { ry });
  flat(F, x, 0.026, z, 1.9, 0.95, color, { ry });
  for (const u of [0.48, 0.72]) flat(N, x + u * c, 0.032, z - u * s, 0.11, 0.95, stripe, { ry });
  cyl(N, x - 0.76 * c, 0.09, z + 0.76 * s, 0.16, 0.66, stripe, { rx: Math.PI / 2, ry });
}
// A family's spot: a small parasol stuck in crooked, two towels and their things
function family(x, z, i) {
  put(x, z);
  const r = hash(x, z);
  const [a, b] = PAIRS[(i + Math.floor(r * 6)) % 6];
  const lean = (r - 0.5) * 0.7;
  const top = [-Math.sin(lean) * 1.5, Math.cos(lean) * 1.5];
  shadow(M, top[0] + 0.3, -0.6, 2, 2);
  M.add('stick', top[0] / 2, top[1] / 2, -0.6, 0.07, 1.5, 0.07, WHITE, { rz: lean });
  canopy(top[0], top[1], -0.6, 1.9, 0.42, a, b, { rz: lean, ry: r * 9 });
  towel(0.2, 0.3, pick(BRIGHT, hash(z, x)), WHITE, (r - 0.5) * 1.1);
  towel(-0.1 + r * 0.4, 1.65, pick(PASTEL, hash(r, z)), a, (hash(z, r) - 0.5) * 0.9);
  clutter(1.55, -0.4, hash(z, x));
  if (r > 0.45) clutter(-1.6, 0.9 - r, hash(x, r));
}

// a two-colour canopy; the valance is only drawn from nearer, the cone keeps the far silhouette
function canopy(x, y, z, w, h, a, b, opt) {
  for (const [name, c] of [['A', a], ['B', b]]) {
    F.add(`beGore${name}`, x, y, z, w, h, w, c, { shade: 1, ...opt });
    M.add(`beValance${name}`, x, y, z, w, h, w, c, { shade: 1, ...opt });
  }
}

// An umbrella with two loungers facing the sea (+x), and what goes with them
function umbrella(x, z, i, tall = 1) {
  const r = hash(x, z);
  put(x, z, (hash(z + 3, x) - 0.5) * 0.55);
  const [a, b] = PAIRS[i % PAIRS.length];
  shadow(M, 0.35, 0.35, 2.9, 2.9);
  M.add('stick', 0, 1.15 * tall, 0, 0.09, 2.3 * tall, 0.09, WHITE);
  const turn = { ry: r * 6, rz: (r - 0.5) * 0.16, rx: (hash(z, x) - 0.5) * 0.14, shade: 1 };
  canopy(0, 2.3 * tall, 0, 2.7, 0.55, a, b, turn);
  N.add('nut', 0, 2.62 * tall, 0, 0.13, 0.17, 0.13, a);
  for (const side of [-1, 1]) {
    const v = side * 1.12;
    const c = side < 0 ? a : b;
    M.add('beSling', 0, 0, v, 1, 1, 1, c, { shade: 1 });
    N.add('beFrame', 0, 0, v, 1, 1, 1, WOOD, { shade: 1 });
    for (const u of [0.3, 0.75]) flat(N, u, 0.406, v, 0.14, 0.66, WHITE);
    N.add('floor', -0.36, 0.622, v, 0.14, 1, 0.66, WHITE, { rz: -0.57, shade: 1 });
    if (hash(x + side, z) > 0.7) cyl(N, 0.98, 0.45, v, 0.17, 0.5, c === a ? b : a, { rx: Math.PI / 2 });
  }
  clutter(0.25 + r * 0.6, 0, hash(z, r));
  clutter(1.6 + r * 0.3, (r - 0.5) * 3, hash(r, x));
  if (r > 0.6) towel(2.4, (r - 0.8) * 4, b, a, r);
}

function palm(x, z, v = hash(x, z)) {
  put(x, z, v * 6.3);
  const h = 4.6 + v * 2.6;
  // the crown's shade: without real shadows the trunk would seem to stand on nothing
  shadow(M, 1.3, 0.3, 3.6, 3.2);
  // the city's ringed, curved coconut trunk
  F.add('leanTrunk', 0, h / 2, 0, 0.36, h, 0.36, '#b4946a');
  const top = PALM_BEND * 0.36;
  for (let k = 0; k < 5; k++) F.add('frond', top, h, 0, 2.7 + hash(k, v) * 0.6, 2, 2, k % 2 ? '#3f9a45' : '#57b04a', { ry: k * 1.257, rz: 0.14 - (k % 3) * 0.15, shade: 1 });
  for (let k = 0; k < 3; k++) N.add('nut', top + Math.cos(k * 2.1) * 0.2, h - 0.2, Math.sin(k * 2.1) * 0.2, 0.32, 0.34, 0.32, '#8a6436');
}
function dune(x, z, v = hash(x, z)) {
  put(x, z);
  shadow(M, 0.2, 0.2, 1.8, 1.8);
  for (let k = 0; k < 5; k++) {
    const size = 0.45 + hash(k, v) * 0.45;
    M.add('gTuft', (hash(x, k) - 0.5) * 1.8, size / 2, (hash(k, z) - 0.5) * 1.8, size * 1.3, size, size * 1.3, k % 2 ? '#c3bd70' : '#9fb05e', { ry: k * 2, leaf: true });
  }
  if (v > 0.55) M.add('shrub', 0.5, 0.45, -0.4, 1.7 + v, 1.1 + v * 0.4, 1.7 + v, v > 0.8 ? '#77b552' : '#62a95a', { ry: v * 9 });
}
function lamp(x, z) {
  put(x, z);
  post(F, 0, 1.6, 0, 0.13, 3.2, '#2f6f77');
  M.add('taper', 0, 3.24, 0, 0.4, 0.14, 0.4, '#2f6f77');
  F.add('nut', 0, 3.5, 0, 0.42, 0.42, 0.42, '#ffefc4', { shade: 1 });
  FIRE.add('nut', 0, 3.5, 0, 0.46, 0.46, 0.46, '#ffe2a0', GLOW);
  pool(0, 0, 4, '#b58338');
}
// coloured bulbs on a sagging wire between two points of the current frame
function lights(a, b) {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.65));
  const along = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < 3; i++) rod(N, along(i / 3), along((i + 1) / 3), 0.009, '#8a90a4');
  for (let i = 1; i < n; i++) {
    const [x, y, z] = along(i / n);
    M.add('nut', x, y - 0.06, z, 0.11, 0.13, 0.11, pick(['#ffd23f', '#ff5d8f', '#5ee7f0', '#8dff9a'], (i % 4) / 4), GLOW);
  }
}
function flame(x, y, z, size) {
  // tongues of different heights leaning apart: one smooth cone reads as a traffic cone
  for (const [u, w, h, c] of [[0, 0, 1.45, '#ff8a1f'], [-0.24, 0.1, 0.9, '#f4421e'], [0.23, -0.08, 1.05, '#ff5f1f'], [0.04, 0.2, 0.72, '#ffe45c']]) {
    FIRE.add('beFlame', x + u * size, y + (size * h) / 2, z + w * size, size * 0.42, size * h, size * 0.42, c, { ...GLOW, rz: -u, rx: w });
  }
}
function torch(x, z) {
  put(x, z);
  post(M, 0, 0.8, 0, 0.09, 1.6, BAMBOO);
  M.add('taper', 0, 1.66, 0, 0.3, 0.22, 0.3, WOOD_D, { rx: Math.PI });
  flame(0, 1.75, 0, 0.34);
  pool(0, 0, 2.6, '#c8701e');
}
function bonfire(x, z) {
  put(x, z);
  disc(M, 0, 0.016, 0, 2.2, 2.2, '#8f7a62');
  for (let i = 0; i < 9; i++) M.add('nut', Math.cos(i * 0.7) * 0.85, 0.09, Math.sin(i * 0.7) * 0.85, 0.34, 0.22, 0.34, '#8d857a', { ry: i });
  for (let i = 0; i < 4; i++) post(M, 0, 0.3, 0, 0.16, 1.1, WOOD_D, { rz: 1.15, ry: i * 1.57 });
  flame(0, 0.2, 0, 1.3);
  pool(0, 0, 8, '#d4691a');
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4;
    post(F, Math.cos(a) * 2.4, 0.2, Math.sin(a) * 2.4, 0.4, 1.7, '#9a7350', { rz: Math.PI / 2, ry: -a + Math.PI / 2 });
    towel(Math.cos(a + 1) * 3.2, Math.sin(a + 1) * 3.2, BRIGHT[i], WHITE, -a);
  }
  // in an arc, each turned to the fire: side by side in one plane they were slivers from either end
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + (i - 2) * 0.24;
    M.add('beBoard', Math.cos(a) * 4.2, 0.72, Math.sin(a) * 4.2, 0.5, 2.1, 1, BRIGHT[(i * 3 + 1) % 8], { ry: Math.PI / 2 - (a - Math.PI) * 1.8, rz: (i - 2) * 0.07, shade: 1 });
  }
  cooler(2.9, -1.4, '#14b8c4', 0.5);
  radio(1.9, 3.1, '#ff5d8f');
  bag(-1.5, -3.2, '#ffd23f');
}
function castle(x, z, v = hash(x, z)) {
  put(x, z, v * 6);
  const sand = '#c79a5c';
  shadow(M, 0.12, 0.14, 1.9, 1.9);
  box(M, 0, 0.14, 0, 0.95, 0.28, 0.95, sand);
  for (const [u, w] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
    cyl(M, u, 0.25, w, 0.3, 0.5, sand);
    N.add('beCone', u, 0.64, w, 0.36, 0.28, 0.36, '#b4834a');
  }
  cyl(M, 0, 0.45, 0, 0.45, 0.4, sand);
  M.add('beCone', 0, 0.84, 0, 0.52, 0.4, 0.52, '#b4834a');
  post(N, 0, 1.2, 0, 0.025, 0.4, DARK);
  N.add('beSail', 0, 1.3, 0, 0.3, 0.18, 1, pick(BRIGHT, v), { shade: 1 });
  bucket(0.95, 0.4, pick(BRIGHT, v * 3 % 1));
}
function bench(x, z, yaw) {
  put(x, z, yaw);
  for (const u of [-0.75, 0.75]) box(M, u, 0.22, 0, 0.1, 0.44, 0.5, STEEL);
  box(M, 0, 0.48, 0.02, 1.8, 0.08, 0.55, WOOD);
  slab(M, 0, 0.83, -0.27, 1.8, 0.34, 0.07, WOOD, { rx: -0.18 });
}
function bin(x, z, color) {
  put(x, z);
  M.add('taper', 0, 0.45, 0, 0.55, 0.9, 0.55, color, { rx: Math.PI });
  cyl(N, 0, 0.93, 0, 0.64, 0.08, DARK);
}
function shower(x, z) {
  put(x, z);
  box(M, 0, 0.04, 0, 1.6, 0.08, 1.6, '#a9c9d2');
  post(F, 0, 1.3, 0, 0.14, 2.6, '#14b8c4');
  slab(M, 0.25, 2.55, 0, 0.55, 0.07, 0.07, STEEL);
  cyl(M, 0.5, 2.46, 0, 0.3, 0.1, STEEL);
  for (const u of [-0.4, 0.4]) flat(N, u, 0.085, 0, 0.06, 1.4, '#6d949f');
}
function bikes(x, z) {
  put(x, z);
  slab(M, 0, 0.55, 0, 0.07, 0.07, 3.2, STEEL);
  for (const w of [-1.55, 1.55]) post(M, 0, 0.28, w, 0.08, 0.56, STEEL);
  for (let i = 0; i < 3; i++) {
    const w = -1 + i;
    const c = BRIGHT[(i + Math.abs(Math.round(z))) % BRIGHT.length];
    for (const u of [-0.55, 0.55]) N.add('beOct', u, 0.34, w, 0.68, 1, 0.68, DARK, { rx: Math.PI / 2 });
    rod(M, [-0.55, 0.34, w], [0, 0.72, w], 0.06, c);
    rod(M, [0, 0.72, w], [0.55, 0.34, w], 0.06, c);
    rod(M, [-0.55, 0.34, w], [0.55, 0.34, w], 0.05, c);
    rod(M, [0.5, 0.45, w], [0.42, 0.98, w], 0.04, c);
    slab(N, -0.12, 0.8, w, 0.26, 0.06, 0.12, DARK);
  }
}

// An open striped cabana with a day bed: something tall between the umbrellas, open so nobody is stopped by it
function cabana(x, z, i) {
  put(x, z);
  const c = BRIGHT[i % 8];
  shadow(M, 0.3, 0.3, 3, 3);
  // the curtain holds up the back
  for (const w of [-1, 1]) M.add('stick', 1, 1.15, w, 0.11, 2.3, 0.11, WHITE);
  F.add('hip', 0, 2.72, 0, 2.5, 0.85, 2.5, c, { shade: 1 });
  slab(F, 0, 2.27, 0, 2.3, 0.14, 2.3, WHITE);
  // back curtain in stripes, and a drape tied back at each front corner
  slab(F, -1, 1.2, 0, 0.05, 1.95, 2, c);
  for (const w of [-0.4, 0.4]) for (const u of [-1, 1]) M.add('floor', -1 + u * 0.04, 1.2, w, 1.95, 1, 0.4, WHITE, { rz: -u * Math.PI / 2, shade: 1 });
  for (const w of [-0.9, 0.9]) M.add('beSail', 1, 1.55, w, w > 0 ? -0.45 : 0.45, 1.3, 1, c, { ry: Math.PI / 2, shade: 1 });
  M.add('beSling', -0.3, 0, 0, 1, 1, 1.5, pick(PASTEL, hash(x, z)), { shade: 1 });
  M.add('beFrame', -0.3, 0, 0, 1, 1, 1.5, WOOD, { shade: 1 });
  M.add('nut', 0, 3.25, 0, 0.16, 0.3, 0.16, '#ffd23f');
  clutter(1.5, 0.9, hash(z, x));
  // a lantern at one front post: the cabana rows were dark lavender stretches at night
  post(M, 1.15, 0.75, -1.3, 0.06, 1.5, WOOD_D);
  M.add('nut', 1.15, 1.6, -1.3, 0.22, 0.28, 0.22, '#ffe2a0', { shade: 1 });
  FIRE.add('nut', 1.15, 1.6, -1.3, 0.25, 0.31, 0.25, '#ffd98a', GLOW);
  pool(0.4, -0.6, 3.2, '#8a5a24');
}
function windbreak(x, z, i) {
  put(x, z);
  // cloth run in and out round its poles, in two soft colours: flat red and white read as a roadworks barrier
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? 1 : -1;
    slab(M, 0, 0.42, -1.5 + k * 0.6, 0.04, 0.66, 0.66, k % 2 ? PASTEL[(i + 2) % 6] : BRIGHT[i % 8], { ry: side * 0.42 });
  }
  for (let k = 0; k <= 6; k++) M.add('stick', (k % 2 ? -1 : 1) * 0.13 * (k > 0 && k < 6 ? 1 : 0), 0.45, -1.8 + k * 0.6, 0.07, 0.9, 0.07, WOOD_D);
}

// ---- places ----
// Lifeguard tower looking out to sea, with its ramp on the land side
function tower(x, z, i) {
  put(x, z);
  const [body, trim, roof] = [['#7fe0dc', '#ff4f8b', '#ffd23f'], ['#ffb3c9', '#14b8c4', '#fff3e6'], ['#ffe08a', '#ff7a45', '#8f6fe0'], ['#c9b6ff', '#ffd23f', '#ff4f8b']][i % 4];
  shadow(F, 0.5, 0.6, 5.4, 4.6);
  for (const u of [-1, 1]) for (const w of [-1, 1]) rod(F, [u * 1.6, 0, w * 1.6], [u * 1.3, 2.3, w * 1.3], 0.2, WHITE);
  for (const w of [-1.45, 1.45]) {
    rod(M, [-1.5, 0.2, w], [1.35, 2.1, w], 0.09, trim);
    rod(M, [1.5, 0.2, w], [-1.35, 2.1, w], 0.09, trim);
  }
  slab(F, 0, 2.34, 0, 3.6, 0.18, 3.5, WOOD);
  box(F, -0.3, 3.38, 0, 2.1, 1.9, 2.5, body);
  slab(M, -0.3, 2.72, 0, 2.16, 0.22, 2.56, trim);
  // panes go in the far meshes: too few to be worth a mesh in every mid cell
  slab(F, 0.76, 3.55, 0, 0.04, 0.85, 2, '#27566e', GLASS);
  // the land side is what the town sees: a door and a window
  slab(M, -1.37, 3.1, -0.55, 0.04, 1.3, 0.65, trim);
  slab(F, -1.37, 3.6, 0.5, 0.04, 0.65, 0.85, '#27566e', GLASS);
  for (const w of [-0.66, 0, 0.66]) slab(M, 0.79, 3.55, w, 0.03, 0.9, 0.06, WHITE);
  for (const w of [-1.27, 1.27]) slab(F, -0.3, 3.55, w, 1.1, 0.7, 0.03, '#27566e', GLASS);
  F.add('hip', 0, 4.75, 0, 3.4, 0.85, 3.5, roof, { shade: 1 });
  slab(F, 0, 4.34, 0, 3.45, 0.1, 3.55, trim);
  slab(M, 1.45, 4.05, 0, 1, 0.07, 2.6, trim, { rz: -0.28 });
  for (const w of [-1.68, 1.68]) {
    for (const u of [-1.7, -0.5, 0.6, 1.7]) post(M, u, 2.88, w, 0.07, 0.9, WHITE);
    slab(M, 0, 3.33, w, 3.5, 0.08, 0.08, trim);
  }
  slab(M, 1.72, 3.33, 0, 0.08, 0.08, 3.4, trim);
  post(M, 1.72, 2.88, 0, 0.07, 0.9, WHITE);
  // ramp down to the sand
  const tilt = Math.atan2(2.3, 3.1);
  slab(F, -3.25, 1.18, 0, 3.95, 0.12, 1.1, '#e3b884', { rz: tilt });
  for (const w of [-0.6, 0.6]) {
    rod(M, [-4.8, 0.85, w], [-1.7, 3.2, w], 0.07, WHITE);
    for (const t of [0, 0.5, 1]) post(M, -4.8 + t * 3.1, t * 2.3 + 0.45, w, 0.06, 0.9, WHITE);
  }
  for (let k = 1; k < 8; k++) slab(M, -4.8 + k * 0.39, k * 0.289 + 0.08, 0, 0.07, 0.04, 1.1, WOOD_D, { rz: tilt });
  post(F, -1.5, 4.3, -1.5, 0.08, 4, WHITE);
  M.add('nut', -1.5, 6.36, -1.5, 0.18, 0.2, 0.18, '#ffd23f');
  flags.push([at[0] - 1.5, 5.9, at[1] - 1.5]);
  write(M, String(i + 1), -1.05, 3.55, -1.29, 0.5, trim, { ry: Math.PI });
  write(M, String(i + 1), -1.05, 3.55, 1.29, 0.5, trim);
  M.add('tyre', 0.15, 3.3, 1.3, 0.75, 0.75, 1.4, '#ef4444');
  // rescue boards leaning on the sea side
  for (const [w, c] of [[-1.05, '#ef4444'], [1.1, '#ffd23f']]) {
    M.add('beBoard', 2.15, 1.05, w, 0.55, 2.4, 1, c, { ry: Math.PI / 2, rx: -0.3, shade: 1 });
    slab(N, 2.17, 1.05, w, 0.02, 1.4, 0.07, WHITE, { rz: 0.3 });
  }
  cooler(0.8, -1, '#ef4444', 0.3);
  bucket(0.6, 1.1, '#2f7de1');
}

function buggy(x, z, color, yaw = 0) {
  put(x, z, yaw);
  shadow(F, 0, 0, 3, 2.1);
  box(F, -0.1, 0.62, 0, 2, 0.42, 1.25, color);
  F.add('beHull', 1.15, 0.56, 0, 0.8, 0.34, 1.1, color);
  for (const u of [-0.8, 0.85]) for (const w of [-0.7, 0.7]) F.add('cyl', u, 0.38, w, 0.76, 0.34, 0.76, DARK, { rx: Math.PI / 2 });
  for (const u of [-0.8, 0.85]) for (const w of [-0.89, 0.89]) M.add('beOct', u, 0.38, w, 0.32, 1, 0.32, STEEL, { rx: (w > 0 ? 1 : -1) * Math.PI / 2 });
  box(M, -0.45, 1, 0, 0.35, 0.42, 1, DARK);
  for (const w of [-0.55, 0.55]) {
    rod(M, [-0.95, 0.8, w], [-0.7, 1.75, w], 0.08, WHITE);
    rod(M, [-0.7, 1.75, w], [0.2, 1.7, w], 0.08, WHITE);
    rod(M, [0.2, 1.7, w], [0.55, 0.85, w], 0.08, WHITE);
  }
  M.add('beBoard', -0.25, 1.86, 0, 0.5, 2.2, 1, '#ffd23f', { rx: -Math.PI / 2, ry: Math.PI / 2, shade: 1 });
}

// A sign on a board facing local +z, its letters lit
function signBoard(text, x, y, z, w, color, size = 0.34) {
  slab(F, x, y, z, w, 0.66, 0.12, DARK);
  slab(M, x, y + 0.36, z, w + 0.12, 0.07, 0.16, color, GLOW);
  slab(M, x, y - 0.36, z, w + 0.12, 0.07, 0.16, color, GLOW);
  write(M, text, x, y, z + 0.075, size, color, { max: w - 0.3, ...GLOW });
  slab(M, x, y, z - 0.08, w - 0.4, 0.34, 0.02, color);
}

function stool(x, z, color) {
  post(M, x, 0.36, z, 0.09, 0.72, STEEL);
  cyl(M, x, 0.75, z, 0.44, 0.1, color);
}
function cafeTable(x, z, i) {
  cyl(M, x, 0.74, z, 0.95, 0.06, WHITE);
  post(M, x, 1.2, z, 0.07, 2.4, STEEL);
  canopy(x, 2.4, z, 2.2, 0.45, ...PAIRS[i % 6]);
  for (let k = 0; k < 3; k++) stool(x + Math.cos(k * 2.1) * 0.85, z + Math.sin(k * 2.1) * 0.85, BRIGHT[(i + k) % 8]);
  for (const u of [-0.2, 0.22]) N.add('stick', x + u, 0.87, z, 0.11, 0.2, 0.11, BRIGHT[(i + 3) % 8]);
}

// A snack kiosk whose counter faces local +z
function kiosk(x, z, name, i) {
  put(x, z, -Math.PI / 2);
  const [body, trim] = [PASTEL[i % 6], BRIGHT[i % 8]];
  shadow(F, 0.4, 0.2, 5.4, 4.6);
  box(F, 0, 1.3, -0.2, 3.4, 2.6, 2.5, body);
  slab(F, 0, 2.68, -0.05, 3.9, 0.18, 3.1, WHITE);
  slab(M, 0, 0.3, -0.2, 3.46, 0.34, 2.56, trim);
  slab(F, 0, 1.75, 1.07, 2.6, 0.95, 0.04, '#3a5568', GLASS);
  slab(F, 0, 1.18, 1.25, 3, 0.1, 0.5, WOOD);
  // striped awning
  slab(F, 0, 2.34, 1.75, 3.6, 0.07, 1.15, trim, { rx: 0.34 });
  for (let k = 0; k < 4; k++) slab(M, -1.35 + k * 0.9, 2.385, 1.75, 0.45, 0.03, 1.16, WHITE, { rx: 0.34 });
  for (let k = 0; k < 8; k++) M.add('beSail', -1.8 + k * 0.45, 2, 2.31, 0.45, -0.25, 1, k % 2 ? WHITE : trim, { shade: 1 });
  signBoard(name, 0, 3.12, 1.2, 3.3, trim);
  // a giant treat on the roof: cone and two scoops
  F.add('beCone', 0, 3.75, -0.5, 0.75, 1.1, 0.75, '#d9a058', { rx: Math.PI });
  F.add('egg', 0, 4.5, -0.5, 0.8, 0.7, 0.8, pick(PASTEL, hash(i, 3)), { shade: 1 });
  M.add('egg', 0.05, 4.98, -0.5, 0.55, 0.5, 0.55, pick(BRIGHT, hash(i, 5)), { shade: 1 });
  for (let k = 0; k < 6; k++) {
    N.add('stick', -1.1 + k * 0.42, 1.38, 1.3, 0.12, 0.3, 0.12, BRIGHT[(i + k) % 8]);
    N.add('nut', -1.1 + k * 0.42, 1.57, 1.3, 0.09, 0.12, 0.09, WHITE);
  }
  for (const u of [-1, 0, 1]) stool(u, 2.05, trim);
  // menu board on the side, lit
  slab(M, -1.73, 1.6, -0.2, 0.05, 1.1, 1.4, DARK);
  for (let k = 0; k < 4; k++) slab(N, -1.77, 1.95 - k * 0.24, -0.2, 0.02, 0.07, 1.05 - (k % 2) * 0.3, WHITE);
  for (const u of [-3.6, 3.6]) cafeTable(u, 0.6, i + (u > 0 ? 1 : 3));
  lights([-1.95, 2.7, 1.5], [-4.9, 2.1, 2.4]);
  lights([1.95, 2.7, 1.5], [4.9, 2.1, 2.4]);
  for (const u of [-4.9, 4.9]) post(M, u, 1.05, 2.4, 0.08, 2.1, BAMBOO);
  pool(0, 2.4, 5, '#9a7444');
}

// A round bar under a thatched roof
function strawBar(x, z, name, i) {
  put(x, z, -Math.PI / 2);
  const trim = BRIGHT[(i + 3) % 8];
  shadow(F, 0.3, 0.3, 7.6, 7.6);
  for (let k = 0; k < 6; k++) post(F, Math.cos(k * 1.047) * 2.55, 1.4, Math.sin(k * 1.047) * 2.55, 0.2, 2.8, BAMBOO);
  F.add('beStraw', 0, 3.3, 0, 7.2, 1.3, 7.2, STRAW, { shade: 1 });
  F.add('beStraw', 0, 4.1, 0, 4.6, 1.2, 4.6, '#c79c46', { shade: 1, ry: 0.2 });
  M.add('nut', 0, 4.9, 0, 0.3, 0.5, 0.3, WOOD_D);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const [u, w] = [Math.sin(a) * 1.55, Math.cos(a) * 1.55];
    box(F, u, 0.55, w, 1.24, 1.1, 0.18, k % 2 ? BAMBOO : '#b98a48', { ry: a });
    slab(M, Math.sin(a) * 1.63, 1.14, Math.cos(a) * 1.63, 1.4, 0.09, 0.42, WOOD_D, { ry: a });
    slab(M, Math.sin(a) * 1.66, 0.8, Math.cos(a) * 1.66, 0.9, 0.14, 0.03, trim, { ry: a, ...GLOW });
    if (Math.cos(a) > -0.2) stool(Math.sin(a) * 2.25, Math.cos(a) * 2.25, trim);
    for (let j = 0; j < 2; j++) N.add('stick', Math.sin(a + j * 0.25) * 1.62, 1.33, Math.cos(a + j * 0.25) * 1.62, 0.11, 0.28, 0.11, BRIGHT[(k + j) % 8]);
  }
  cyl(M, 0, 1, 0, 1, 2, WOOD_D);
  for (let k = 0; k < 10; k++) N.add('stick', Math.sin(k * 0.63) * 0.55, 2.15, Math.cos(k * 0.63) * 0.55, 0.12, 0.34, 0.12, BRIGHT[k % 8]);
  signBoard(name, 0, 2.95, 3.3, 3.4, trim, 0.36);
  for (let k = 0; k < 6; k++) lights([Math.cos(k * 1.047) * 3.4, 2.58, Math.sin(k * 1.047) * 3.4], [Math.cos((k + 1) * 1.047) * 3.4, 2.58, Math.sin((k + 1) * 1.047) * 3.4]);
  pool(0, 0, 7.5, '#8c6730');
  for (const u of [-4.4, 4.4]) cafeTable(u, -0.5, i + (u > 0 ? 2 : 0));
  for (const [u, w] of [[-4, 3.6], [4, 3.6], [-4, -3.6], [4, -3.6]]) {
    const [wx, wz] = [x - w, z + u];
    torch(wx, wz);
    put(x, z, -Math.PI / 2);
  }
}

// Board racks and lesson boards, or the boats for hire
function hut(x, z, name, i) {
  put(x, z, -Math.PI / 2);
  const [body, trim] = i % 2 ? ['#9fe8df', '#ff7a45'] : ['#ffe08a', '#14b8c4'];
  shadow(F, 0.5, 0.5, 6.4, 5.2);
  box(F, 0, 1.3, 0, 4.4, 2.6, 3.4, body);
  F.add('gable', 0, 3.1, 0, 3.8, 1, 4.9, trim, { ry: Math.PI / 2, shade: 1 });
  slab(M, -1.1, 1, 1.71, 1, 2, 0.04, WOOD_D);
  slab(F, 0.95, 1.45, 1.71, 1.6, 0.9, 0.04, '#3a5568', GLASS);
  for (let k = 0; k < 7; k++) slab(M, -1.95 + k * 0.65, 0.3, 1.72, 0.32, 0.6, 0.03, WHITE);
  signBoard(name, 0, 2.9, 2.3, 4.6, trim);
  for (const u of [-2.1, 2.1]) post(M, u, 1.3, 2.3, 0.1, 2.6, WOOD);
  // a rack of boards on either side
  for (const side of [-1, 1]) {
    for (const y of [0.5, 1.3]) slab(M, side * 3.9, y, 0.2, 2.6, 0.1, 0.1, WOOD_D);
    for (const u of [-1.3, 1.3]) post(M, side * 3.9 + u, 0.8, 0.2, 0.12, 1.6, WOOD_D);
    for (let k = 0; k < 5; k++) F.add('beBoard', side * 3.9 - 1 + k * 0.5, 1.15, 0.34, 0.44, 2.2, 1, BRIGHT[(k * 3 + (side > 0 ? 1 : 0) + i) % 8], { rx: -0.1, shade: 1 });
  }
  for (let k = 0; k < 2; k++) post(M, -2.6 + k * 5.2, 1.7, 2.6, 0.07, 3.4, STEEL);
  for (let k = 0; k < 2; k++) M.add('beSail', -2.6 + k * 5.2, 2.7, 2.6, 0.7, 1.4, 1, k ? '#ff4f8b' : '#ffd23f', { shade: 1 });
}

// Court lines, posts and a net you can see through
function volleyball(x, z) {
  put(x, z);
  // its own raked, paler pitch inside a warm apron
  flat(M, 0, 0.007, 0, 11.6, 18.6, '#dfa968');
  flat(F, 0, 0.018, 0, 9.2, 16.2, '#f8dca6');
  for (const [i, [u, w]] of [[-5.8, -9.3], [5.8, -9.3], [-5.8, 9.3], [5.8, 9.3]].entries()) {
    post(M, u, 0.8, w, 0.08, 1.6, WHITE);
    M.add('beSail', u, 1.42, w, 0.75, 0.38, 1, BRIGHT[i], { shade: 1 });
  }
  for (const u of [-4.5, 4.5]) flat(F, u, 0.032, 0, 0.18, 16, '#2f7de1');
  for (const w of [-8, 0, 8]) flat(F, 0, 0.034, w, 9.18, 0.18, '#2f7de1');
  for (const u of [-4.95, 4.95]) {
    post(F, u, 1.3, 0, 0.18, 2.6, '#ffd23f');
    cyl(M, u, 0.15, 0, 0.6, 0.3, '#ff4f8b');
  }
  slab(F, 0, 2.45, 0, 9.9, 0.16, 0.06, '#ff4f8b');
  slab(F, 0, 1.5, 0, 9.9, 0.09, 0.05, '#2f7de1');
  for (let u = -4.6; u <= 4.7; u += 0.46) slab(M, u, 1.96, 0, 0.028, 0.9, 0.014, '#4a5270');
  for (const y of [1.74, 1.98, 2.22]) slab(M, 0, y, 0, 9.9, 0.028, 0.014, '#4a5270');
  ball(M, -1.3, -2.5, 0.52, '#ffd23f');
  // umpire's chair, drinks and towels on the side
  for (const w of [-0.5, 0.5]) rod(M, [6.3, 0, w * 1.4], [6, 1.8, w * 0.7], 0.1, WHITE);
  slab(M, 6, 1.85, 0, 0.7, 0.1, 0.8, '#ff4f8b');
  slab(M, 6.34, 2.3, 0, 0.08, 0.8, 0.8, '#ff4f8b');
  cooler(6.4, 2.4, '#2f7de1', 0.2);
  towel(6.4, 4.6, '#ff7a45', WHITE, 1.4);
  towel(6.5, -4.2, '#8f6fe0', '#ffd23f', 1.7);
  bag(6.2, -2.4, '#3fbf6a');
  // a scoreboard and boards stood in the sand to watch from behind
  for (const w of [-0.5, 0.5]) post(M, -6.5, 0.7, w, 0.08, 1.4, WOOD_D);
  slab(M, -6.5, 1.5, 0, 0.08, 0.7, 1.4, DARK);
  for (const w of [-0.35, 0.35]) slab(M, -6.45, 1.5, w, 0.02, 0.4, 0.5, w < 0 ? '#ff4f8b' : '#ffd23f', GLOW);
  shadow(M, -6.7, -6.6, 1, 2.6);
  for (let k = 0; k < 4; k++) M.add('beBoard', -6.8, 0.7, -7.5 + k * 0.6, 0.48, 2, 1, BRIGHT[(k * 3) % 8], { ry: Math.PI / 2, rz: (k % 2 - 0.5) * 0.14, shade: 1 });
}

function gym(x, z) {
  put(x, z);
  box(F, 0, 0.04, 0, 11, 0.08, 9, '#4f6d8c');
  flat(M, 0, 0.085, 0, 10.2, 8.2, '#5f83a6');
  // pull-up bars of two heights
  for (const [u, h] of [[-4.5, 2.6], [-2.9, 2.6], [-1.3, 2.1]]) post(F, u, h / 2, -2.8, 0.16, h, '#ff4f8b');
  slab(F, -3.7, 2.55, -2.8, 1.7, 0.09, 0.09, STEEL);
  slab(F, -2.1, 2.05, -2.8, 1.7, 0.09, 0.09, STEEL);
  // parallel bars
  for (const w of [-0.4, 0.4]) {
    slab(M, -2.8, 1.25, 1.4 + w, 3, 0.08, 0.08, STEEL);
    for (const u of [-4.1, -1.5]) post(M, u, 0.62, 1.4 + w, 0.11, 1.24, '#ffd23f');
  }
  // bench presses
  for (const w of [-2.2, 1.4]) {
    box(M, 2.2, 0.42, w, 1.7, 0.16, 0.45, '#ef4444');
    for (const u of [1.6, 2.8]) box(N, u, 0.17, w, 0.12, 0.34, 0.4, DARK);
    for (const v of [-0.55, 0.55]) post(M, 1.55, 0.65, w + v, 0.09, 1.3, STEEL);
    slab(M, 1.55, 1.32, w, 0.07, 0.07, 1.9, STEEL);
    for (const v of [-0.82, 0.82]) cyl(M, 1.55, 1.32, w + v, 0.6, 0.14, DARK, { rx: Math.PI / 2 });
  }
  // dumbbells in a row and a hanging bag
  for (let k = 0; k < 6; k++) {
    const u = -0.6 + k * 0.55;
    slab(N, u, 0.22, 3.5, 0.06, 0.06, 0.4, STEEL);
    for (const v of [-0.22, 0.22]) cyl(N, u, 0.22, 3.5 + v, 0.24 + k * 0.02, 0.09, BRIGHT[k], { rx: Math.PI / 2 });
  }
  for (const u of [3.6, 5]) post(M, u, 1.3, -3.6, 0.14, 2.6, STEEL);
  slab(M, 4.3, 2.55, -3.6, 1.6, 0.1, 0.1, STEEL);
  cyl(M, 4.3, 1.5, -3.6, 0.55, 1.3, '#ef4444');
  post(N, 4.3, 2.3, -3.6, 0.04, 0.4, DARK);
  for (const u of [-3, 3]) post(M, u, 1.3, -4.6, 0.12, 2.6, WOOD_D);
  signBoard('MUSCLE COVE', 0, 2.5, -4.6, 6, '#ffd23f', 0.4);
}

// A chequered deck for dancing and skating, with big speakers and a neon arch
function danceDeck(x, z) {
  put(x, z);
  box(F, 0, 0.09, 0, 10, 0.18, 9, '#4a3f72');
  for (let a = 0; a < 6; a++) for (let b = 0; b < 5; b++) if ((a + b) % 2 === 0) flat(M, -4 + a * 1.6, 0.185, -3.2 + b * 1.6, 1.55, 1.55, (a % 3) ? '#ff5d8f' : '#2fc8d4', GLOW);
  for (const u of [-4.3, 4.3]) {
    box(F, u, 1.2, -3.6, 1.2, 2, 0.9, DARK);
    for (const [y, r] of [[0.7, 0.8], [1.65, 0.55]]) {
      M.add('beOct', u, y, -3.14, r, 1, r, '#8a8fa6', { rx: Math.PI / 2 });
      M.add('beOct', u, y, -3.13, r * 0.45, 1, r * 0.45, DARK, { rx: Math.PI / 2 });
    }
    post(F, u * 0.8, 2, -4.2, 0.18, 4, '#14b8c4');
    for (const [y, c] of [[2.1, '#ff5d8f'], [0.45, '#2fc8d4']]) slab(M, u, y, -4.06, 1.22, 0.09, 0.03, c, GLOW);
    M.add('beOct', u, 1.25, -4.06, 0.7, 1, 0.7, '#8a8fa6', { rx: -Math.PI / 2 });
  }
  signBoard('BOOGIE DECK', 0, 3.9, -4.2, 7.2, '#ff5d8f', 0.45);
  M.add('nut', 0, 3.2, -4, 0.55, 0.55, 0.55, '#dfe9ff', GLOW);
  lights([-3.44, 3.9, -4.2], [-4.9, 2.6, 4.4]);
  lights([3.44, 3.9, -4.2], [4.9, 2.6, 4.4]);
  for (const u of [-4.9, 4.9]) post(M, u, 1.3, 4.4, 0.1, 2.6, STEEL);
  // a big radio and a skate ramp
  box(M, 0, 0.52, -2.9, 1.7, 0.66, 0.4, '#ffd23f');
  for (const u of [-0.5, 0.5]) M.add('beOct', u, 0.5, -2.68, 0.42, 1, 0.42, DARK, { rx: Math.PI / 2 });
  M.add('gable', 2.8, 0.5, 2.6, 2.2, 0.65, 2.4, '#b9e59a', { shade: 1 });
  slab(N, -2, 0.27, 1.8, 0.95, 0.06, 0.26, '#ef4444', { ry: 0.7 });
  slab(N, -3.1, 0.27, 2.8, 0.95, 0.06, 0.26, '#8f6fe0', { ry: -0.4 });
  pool(0, 0, 8, '#6e3f9a');
}

function kids(x, z) {
  put(x, z);
  // fence of coloured pickets on a white rail, open towards the boardwalk
  for (const w of [-5, 5]) slab(M, 0, 0.42, w, 12, 0.07, 0.05, WHITE);
  slab(M, 6, 0.42, 0, 0.05, 0.07, 10, WHITE);
  for (let k = 0; k < 40; k++) {
    const t = k * 0.5 - 4.9;
    for (const [u, w] of [[t * 1.2, -5], [t * 1.2, 5], [6, t]]) box(M, u, 0.32, w, 0.1, 0.64, 0.08, BRIGHT[k % 6]);
  }
  // slide
  for (const [u, w] of [[-4, -3], [-3, -3], [-4, -2], [-3, -2]]) post(F, u, 0.7, w, 0.11, 1.4, '#2f7de1');
  slab(F, -3.5, 1.45, -2.5, 1.3, 0.1, 1.3, '#ffd23f');
  slab(F, -1.6, 0.8, -2.5, 3, 0.1, 0.8, '#ef4444', { rz: -0.48 });
  for (let k = 0; k < 4; k++) slab(M, -4.35 - k * 0.12, 1.2 - k * 0.32, -2.5, 0.06, 0.06, 0.9, STEEL);
  F.add('beCone', -3.5, 2.7, -2.5, 1.9, 0.8, 1.9, '#ff4f8b');
  for (const u of [-4, -3]) post(M, u, 1.9, -2.5, 0.07, 0.9, WHITE);
  // swings
  for (const u of [-0.4, 3.6]) for (const w of [-0.8, 0.8]) rod(F, [u, 0, 2.4 + w], [u, 2.4, 2.4], 0.11, '#ff7a45');
  slab(F, 1.6, 2.4, 2.4, 4.1, 0.11, 0.11, '#ff7a45');
  for (const [u, c] of [[0.7, '#ffd23f'], [2.5, '#3fbf6a']]) {
    for (const e of [-0.25, 0.25]) rod(M, [u + e, 2.4, 2.4], [u + e, 0.6, 2.55], 0.025, DARK);
    slab(M, u, 0.6, 2.55, 0.6, 0.07, 0.3, c);
  }
  // sand table, balls and a parasol
  for (const [u, w, sx, sz] of [[2.5, -3.2, 2.6, 0.2], [2.5, -1, 2.6, 0.2], [1.2, -2.1, 0.2, 2.4], [3.8, -2.1, 0.2, 2.4]]) box(M, u, 0.14, w, sx, 0.28, sz, '#14b8c4');
  bucket(2, -2.4, '#ff4f8b');
  ball(M, -1.6, 1.2, 0.6, '#ff4f8b');
  ball(N, -2.6, 3.2, 0.45, '#2f7de1');
  castle(x + 3, z - 2);
  umbrella(x + 3.6, z + 3.4, 4, 0.9);
}

// Loungers round low tables under palms, with lights strung between them
function lounge(x, z, v) {
  put(x, z);
  box(F, 0, 0.05, 0, 8, 0.1, 7, WOOD);
  for (let k = -3; k <= 3; k++) flat(M, 0, 0.102, k, 8, 0.05, WOOD_D);
  for (const [u, w, yaw] of [[-2.4, -1.8, 0], [-2.4, 1.8, 0], [2.4, -1.8, Math.PI], [2.4, 1.8, Math.PI]]) {
    const c = pick(PASTEL, hash(u + v, w));
    const back = -Math.cos(yaw);
    box(F, u, 0.27, w, 1.9, 0.18, 1.05, WOOD_D);
    box(F, u, 0.44, w, 1.74, 0.17, 0.9, WHITE);
    for (const e of [-0.43, 0.43]) cyl(N, u, 0.54, w + e, 0.27, 1.76, c, { rz: Math.PI / 2 });
    for (const e of [-0.2, 0.2]) M.add('beCyl', u + back * 0.68, 0.72, w + e, 0.2, 0.36, 0.42, c, { rx: Math.PI / 2, rz: -back * 0.25, shade: 1 });
    slab(M, u + back * 0.86, 0.66, w, 0.1, 0.62, 0.98, WOOD, { rz: -back * 0.2 });
    for (const e of [-0.8, 0.8]) for (const f of [-0.42, 0.42]) post(N, u + e, 0.09, w + f, 0.1, 0.18, WOOD_D);
    slab(N, u - back * 0.2, 0.57, w, 0.42, 0.12, 0.42, pick(BRIGHT, hash(w, u + v)), { ry: 0.5 });
  }
  for (const w of [-1.8, 1.8]) {
    cyl(M, 0, 0.36, w, 0.9, 0.5, WHITE);
    N.add('taper', 0.15, 0.75, w, 0.14, 0.26, 0.14, '#ff7a45', { rx: Math.PI });
    flame(-0.15, 0.62, w, 0.16);
  }
  for (const u of [-4, 4]) for (const w of [-3.5, 3.5]) post(M, u, 1.4, w, 0.1, 2.8, BAMBOO);
  lights([-4, 2.8, -3.5], [4, 2.8, -3.5]);
  lights([-4, 2.8, 3.5], [4, 2.8, 3.5]);
  lights([-4, 2.8, -3.5], [4, 2.8, 3.5]);
  pool(0, 0, 6, '#86602c');
}

// The water park (CityPlaces.js draws its pool, tower and gate) stands on one bare slab: this lays a coloured
// deck over it (the slab's top is 0.05) with a splash pad, a sun deck and stacks of swim rings
function waterpark(x, z) {
  put(x, z);
  // from afar only the tiles show (6 cm over the slab, no two of them overlapping, so nothing shimmers);
  // the warm underlay and the ring, a finger's width under them, are only drawn nearer
  const tile = (u, w, sx, sz, c, y = 0.11) => flat(F, u, y, w, sx, sz, c);
  flat(M, 0, 0.065, 0, 49.4, 49.4, '#f2b98b');
  M.add('beShade', 0, 0.08, 10, 37, 1, 31, '#e8788a', { shade: 1 });
  M.add('beShade', 0, 0.095, 10, 33.5, 1, 27.5, '#ffe3b8', { shade: 1 });
  // lawns in the corners
  for (const [u, w, sx, sz] of [[-19, 20.5, 10, 7.5], [9, 22.5, 6, 3.6], [-22.5, 8, 4, 16], [21.7, -19, 4.4, 5]]) tile(u, w, sx, sz, '#6cbb55');
  for (let a = 0; a < 5; a++) for (let b = 0; b < 9; b++) tile(-17.6 + a * 2, -19.5 + b * 2, 1.94, 1.94, (a + b) % 2 ? '#49c3cf' : '#a8ebe2');
  for (let a = 0; a < 10; a++) tile(9.5 + a, -11.5, 0.97, 17, a % 2 ? '#c69a6b' : '#b98a5c');
  // yellow paths: along the back, and in from either side
  tile(0, -23.5, 44, 2.4, '#ffd979');
  for (const e of [-1, 1]) tile(e * 7.6, -12, 2, 20.6, '#ffd979');
  // mushroom showers and jets on the splash pad
  for (const [u, w, h, c] of [[-15, -14, 2.6, '#ff5d8f'], [-10.5, -6.5, 2, '#ffd23f']]) {
    post(F, u, h / 2, w, 0.22, h, WHITE);
    F.add('beCone', u, h + 0.2, w, 2.8, 0.55, 2.8, c, { shade: 1 });
    for (let k = 0; k < 8; k++) rod(M, [u + Math.cos(k * 0.785) * 1.3, h - 0.08, w + Math.sin(k * 0.785) * 1.3], [u + Math.cos(k * 0.785) * 1.55, 0.1, w + Math.sin(k * 0.785) * 1.55], 0.035, '#d5f6ff', { shade: 1 });
  }
  for (let k = 0; k < 6; k++) {
    const [u, w] = [-15.5 + (k % 2) * 5, -18 + k * 2.7];
    const h = 0.6 + (k % 3) * 0.3;
    disc(M, u, 0.125, w, 0.8, 0.8, '#2f7de1');
    cyl(M, u, h / 2, w, 0.09, h, '#d5f6ff', { shade: 1 });
    M.add('nut', u, h, w, 0.5, 0.24, 0.5, '#eafcff', { shade: 1 });
  }
  for (const [u, w, n] of [[10, -2, 4], [-8.8, -1.6, 3], [17, 2, 3]]) {
    for (let k = 0; k < n; k++) F.add('tyre', u, 0.28 + k * 0.3, w, 1.5, 1.5, 2.6, BRIGHT[(k * 3 + n) % 8], { rx: Math.PI / 2 });
  }
  for (const [u, w, i] of [[12, -16, 0], [12, -7, 1], [-20.5, 6, 2], [-20.5, 14, 4]]) {
    umbrella(x + u, z + w, i);
    put(x, z);
    disc(M, u + 0.35, 0.125, w + 0.35, 2.7, 2.7, u > 0 ? '#9d7650' : '#c89672');
  }
}

// ---- on the water ----
// the sand carries on downhill past the waterline
const beachY = (x, z) => -0.02 - 0.11 * Math.max(0, x - shoreX(z));

function pedalBoat(x, z, i) {
  put(x, z, (hash(x, z) - 0.5) * 0.5);
  const y = Math.max(-0.68, beachY(x, z));
  const c = BRIGHT[i % 8];
  for (const w of [-0.6, 0.6]) F.add('beHull', 0, y + 0.22, w, 2.7, 0.42, 0.55, WHITE);
  box(F, -0.2, y + 0.5, 0, 1.6, 0.16, 1.3, c);
  for (const w of [-0.35, 0.35]) slab(M, -0.75, y + 0.85, w, 0.14, 0.6, 0.5, c, { rz: 0.2 });
  M.add('beCone', 0.45, y + 0.75, 0, 0.9, 0.36, 0.9, c, { shade: 1 });
  post(N, 0.1, y + 0.75, 0, 0.05, 0.4, DARK);
}
function kayak(x, z, color, yaw) {
  put(x, z, yaw);
  const y = Math.max(-0.68, beachY(x, z));
  F.add('beKayak', 0, y + 0.2, 0, 3.6, 0.34, 0.66, color);
  disc(M, -0.25, y + 0.38, 0, 0.7, 0.34, DARK);
  box(M, -0.62, y + 0.47, 0, 0.14, 0.24, 0.36, DARK);
  for (const u of [0.55, 0.85]) flat(M, u, y + 0.376, 0, 0.11, 0.44, WHITE);
  rod(M, [-0.9, y + 0.42, -0.5], [0.9, y + 0.42, 0.55], 0.05, WOOD_D);
  for (const [u, w] of [[-1.05, -0.6], [1.05, 0.65]]) disc(M, u, y + 0.43, w, 0.42, 0.22, WHITE);
}
function jetSki(x, z, color) {
  put(x, z, (hash(x, z) - 0.5) * 0.6);
  const y = Math.max(-0.66, beachY(x, z));
  F.add('beHull', 0, y + 0.24, 0, 2.4, 0.42, 0.95, WHITE);
  F.add('beKayak', -0.15, y + 0.55, 0, 1.9, 0.34, 0.6, color);
  box(M, -0.55, y + 0.78, 0, 0.8, 0.16, 0.36, DARK);
  rod(M, [0.35, y + 0.6, 0], [0.15, y + 1.05, 0], 0.09, DARK);
  slab(M, 0.15, y + 1.06, 0, 0.08, 0.08, 0.75, DARK);
}
function catamaran(x, z, i) {
  put(x, z, (hash(x, z) - 0.5) * 0.3);
  const y = Math.max(-0.66, beachY(x, z));
  const [a, b] = PAIRS[i % 6];
  for (const w of [-1.1, 1.1]) F.add('beHull', 0, y + 0.28, w, 4.6, 0.46, 0.55, a);
  slab(F, -0.4, y + 0.56, 0, 2.4, 0.07, 2, '#2e6f86');
  post(F, 0.4, y + 3.4, 0, 0.12, 5.8, WHITE);
  F.add('beSail', 0.3, y + 3.7, 0, -2.3, 4.6, 1, b, { shade: 1 });
  F.add('beSail', 0.27, y + 2.6, 0.02, -1.7, 2.4, 1, a, { shade: 1 });
  F.add('beSail', 0.55, y + 3, 0, 1.7, 3.4, 1, WHITE, { shade: 1 });
  rod(M, [0.3, y + 1.4, 0], [-2, y + 1.4, 0], 0.09, STEEL);
}
function swimRaft(x, z) {
  put(x, z);
  box(F, 0, -0.55, 0, 4.2, 0.3, 4.2, WOOD);
  for (const u of [-1.5, 1.5]) for (const w of [-1.5, 1.5]) cyl(M, u, -0.72, w, 1, 0.3, '#2f7de1');
  slab(M, 0, -0.38, 0, 4.3, 0.06, 4.3, '#14b8c4');
  flat(M, 0, -0.34, 0, 3.6, 3.6, WOOD);
  for (const w of [-0.3, 0.3]) rod(M, [-2.3, -0.9, w], [-1.9, 0.25, w], 0.07, STEEL);
  post(M, 1.4, 0.25, 1.4, 0.07, 1.3, STEEL);
  M.add('beSail', 1.4, 0.65, 1.4, 0.9, 0.5, 1, '#ff4f8b', { shade: 1 });
}
function pier(x, z, name) {
  put(x, z);
  const len = PIER_LENGTH;
  slab(F, len / 2, 0.22, 0, len, 0.22, 3.4, WOOD);
  for (let u = 0.7; u < len; u += 0.7) flat(N, u, 0.335, 0, 0.05, 3.4, WOOD_D);
  for (let u = 1; u <= len; u += 3.9) {
    for (const w of [-1.65, 1.65]) {
      post(F, u, -0.2, w, 0.26, 1.7, WOOD_D);
      post(M, u, 0.85, w, 0.1, 1.05, WHITE);
    }
  }
  for (const w of [-1.65, 1.65]) {
    slab(F, len / 2, 1.34, w, len, 0.09, 0.11, WHITE);
    slab(M, len / 2, 0.9, w, len, 0.06, 0.06, '#14b8c4');
  }
  // gateway on the sand
  for (const w of [-2, 2]) post(F, -0.1, 1.9, w, 0.22, 3.8, '#ff4f8b');
  put(x, z, -Math.PI / 2);
  signBoard(name, 0, 3.7, 0.1, 5.2, '#5ee7f0', 0.4);
  lights([-2, 3.3, 0.1], [2, 3.3, 0.1]);
  // pavilion at the far end
  put(x + len - 3.2, z);
  slab(F, 0, 0.23, 0, 6.4, 0.24, 6.4, WOOD);
  for (let k = 0; k < 6; k++) {
    const [u, w] = [Math.cos(k * 1.047) * 2.6, Math.sin(k * 1.047) * 2.6];
    post(F, u, 1.7, w, 0.18, 2.8, WHITE);
    lights([u, 3, w], [Math.cos((k + 1) * 1.047) * 2.6, 3, Math.sin((k + 1) * 1.047) * 2.6]);
  }
  F.add('beCone', 0, 3.85, 0, 7, 1.6, 7, '#ff5d8f');
  F.add('beCone', 0, 4.35, 0, 3.6, 1.1, 3.6, '#fff3e6', { ry: 0.39 });
  M.add('nut', 0, 5.1, 0, 0.35, 0.55, 0.35, '#ffd23f');
  for (const w of [-2, 2]) box(M, 0, 0.6, w, 2.6, 0.5, 0.6, '#14b8c4');
  // fishing rods over the rail
  for (let u = -12; u < -3; u += 4) {
    rod(M, [u, 1.3, 1.6], [u + 0.3, 2.4, 3], 0.04, DARK);
    bucket(u + 0.6, 1.1, '#2f7de1');
  }
  pool(0, 0, 5, '#6a5030');
}

// ---- walkways, fences and the like ----
function walk(x0, z0, x1, z1, width, open) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const yaw = Math.atan2(x1 - x0, z1 - z0);
  const n = Math.ceil(len / 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
    if (!open(x, z, width / 2)) continue;
    put(x, z, yaw);
    flat(F, 0, 0.045, 0, width, len / n, i % 2 ? '#b98a5c' : '#c69a6b');
    for (let p = 0.4; p < len / n; p += 0.6) flat(N, 0, 0.062, p - len / n / 2, width, 0.045, WOOD_D);
    for (const u of [-width / 2, width / 2]) flat(M, u, 0.064, 0, 0.16, len / n, WOOD_D);
  }
}
function fence(x, z0, z1, open) {
  for (let z = z0; z < z1; z += 2.4) {
    if (!open(x, z + 1.2, 0.2)) continue;
    put(x, z);
    M.add('stick', 0, 0.35, 0, 0.13, 0.7, 0.13, WOOD);
    for (const y of [0.56, 0.34]) rod(M, [0, y, 0], [0, y, 2.4], 0.04, '#e8d8b4');
  }
}

// ---- what is in the way ----
function obstacles() {
  const spots = [
    ...KEEP_CLEAR.map(([x, z]) => [x, z, 2.5]),
    ...SAFE_SPAWNS.map((p) => [p.x, p.z, 3]),
    ...INITIAL_VEHICLES.map((p) => [p.x, p.z, 3.4]),
    ...INITIAL_PICKUPS.map((p) => [p.x, p.z, 2]),
    ...HIDDEN_PACKAGES.map((p) => [p.x, p.z, 2]),
    [326, 18, 5], // rampage
    [356, 148, 7], // keepy-uppy ball
    [332, 405, 6], // lighthouse
  ];
  const rects = [
    ...BUILDING_AABBS,
    ...CITY_PLACES.map((p) => ({ minX: p.x - p.w / 2 - 1, maxX: p.x + p.w / 2 + 1, minZ: p.z - p.d / 2 - 1, maxZ: p.z + p.d / 2 + 1 })),
    // roads with their pavements
    ...ROADS.vertical.map((r) => ({ minX: r.x - r.width / 2 - 1.8, maxX: r.x + r.width / 2 + 1.8, minZ: r.minZ, maxZ: r.maxZ })),
    ...ROADS.horizontal.map((r) => ({ minX: r.minX, maxX: r.maxX, minZ: r.z - r.width / 2 - 2.4, maxZ: r.z + r.width / 2 + 2.4 })),
  ].filter((b) => b.maxX > -100 && b.minZ < 800 && b.maxZ > -800);
  return (x, z, pad) =>
    !spots.some(([px, pz, r]) => Math.abs(px - x) < r + pad && Math.hypot(px - x, pz - z) < r + pad) &&
    !rects.some((b) => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad);
}

// The sea-side boardwalk branches that run down to the water
export const BRANCHES = [-340, -276, -200, -116, -68, -10, 40, 130, 196, 244, 350];

export const drawBeach = startedAhead(function* () {
  F = new Sculptor();
  M = new Sculptor();
  N = new Sculptor();
  FIRE = new Sculptor();
  pools = [];
  flags = [];
  const open = obstacles();
  // each kind takes its colours in turn
  const nth = { rental: 1 };
  for (const [kind, x, z, name] of BEACH_STRUCTURES) {
    yield;
    const i = nth[kind] ?? 0;
    if (kind === 'tower') {
      tower(x, z, i);
      if (i % 2 === 0 && open(x - 4.5, z + 5, 1.5)) buggy(x - 4.5, z + 5, i % 4 ? '#ef4444' : '#ffd23f', 0.3);
    } else if (kind === 'kiosk') kiosk(x, z, name, i);
    else if (kind === 'bar') strawBar(x, z, name, i);
    else if (kind === 'pier') pier(x, z, name);
    else hut(x, z, name, i);
    nth[kind] = i + 1;
  }

  // Games and places to hang about, each with the room it needs [kind, x, z, half width, half length]
  const places = [
    [volleyball, 452, -276, 7, 9], [volleyball, 470, -238, 7, 9], [gym, 450, -236, 6, 6], [danceDeck, 456, -196, 6, 5], [lounge, 470, -340, 5, 4],
    [lounge, 446, -262, 5, 4], [bonfire, 474, -300, 4, 4], [bonfire, 468, -188, 4, 4],
    [kids, 455, -112, 7, 6], [danceDeck, 457, -84, 6, 5], [volleyball, 456, -54, 7, 9], [lounge, 452, -6, 5, 4], [volleyball, 471, -92, 7, 9],
    [gym, 456, 20, 6, 6], [lounge, 472, -140, 5, 4],
    [bonfire, 472, 112, 4, 4], [volleyball, 452, 138, 7, 9], [lounge, 450, 112, 5, 4], [gym, 462, 194, 6, 6], [lounge, 448, 198, 5, 4],
    [kids, 456, 246, 7, 6], [bonfire, 468, 280, 4, 4],
    [danceDeck, 458, 348, 6, 5], [volleyball, 446, 344, 7, 9], [bonfire, 470, 376, 4, 4],
    // the town side
    [volleyball, 386, -340, 7, 9], [lounge, 390, -318, 5, 4], [gym, 386, -228, 6, 6], [volleyball, 388, -200, 7, 9], [kids, 386, -138, 7, 6], [lounge, 390, -112, 5, 4],
    [danceDeck, 388, -38, 6, 5], [volleyball, 386, 6, 7, 9], [lounge, 390, 44, 5, 4], [gym, 390, 100, 6, 6], [bonfire, 388, 140, 4, 4],
    [volleyball, 368, 210, 7, 9], [lounge, 394, 184, 5, 4], [kids, 388, 248, 7, 6], [danceDeck, 390, 290, 6, 5], [volleyball, 386, 346, 7, 9], [lounge, 390, 372, 5, 4],
  ];
  const taken = [];
  for (const [draw, x, z, w, d] of places) {
    yield;
    if (!open(x, z, Math.min(w, d))) continue;
    draw(x, z, Math.abs(Math.round(x + z)));
    taken.push([x, z, w, d]);
  }
  const free = (x, z, pad) => open(x, z, pad) && !taken.some(([px, pz, w, d]) => Math.abs(x - px) < w + pad && Math.abs(z - pz) < d + pad);

  const park = CITY_PLACES.find((p) => p.id === 'slides');
  if (park) waterpark(park.x, park.z);

  // The front: two rows of umbrellas, one family of colours every 40 m, then the toys at the water's edge
  for (let z = -373, k = 0; z < 384; z += 5.4, k++) {
    yield;
    if (BRANCHES.some((b) => Math.abs(z - b) < 3.4)) continue;
    const sx = shoreX(z);
    const shade = Math.abs(Math.floor(z / 40));
    for (const [off, dz] of [[-12.4, 0], [-6.2, 2.7]]) {
      const [x, w] = [sx + off + (hash(k, off) - 0.5), z + dz];
      if (hash(off, k) < 0.93 && free(x, w, 1.8)) umbrella(x, w, shade + (off < -10 ? 0 : 1));
    }
    const r = hash(sx, z);
    const [x, w] = [sx - 2 + r, z + 1.4];
    if (!free(x, w, 1)) continue;
    if (r < 0.14) castle(x, w);
    else if (r < 0.3) {
      put(x, w);
      towel(0, 0, pick(BRIGHT, hash(w, r)), WHITE, r * 9);
      clutter(1.2, 0.8, hash(w, 3));
    } else if (r < 0.36) {
      put(x, w);
      for (let i = 0; i < 2; i++) F.add('beBoard', i * 0.7, 0.85, i * 0.3, 0.55, 2.1, 1, pick(BRIGHT, hash(w, i)), { ry: Math.PI / 2 - 0.3, rz: (i - 0.5) * 0.14, shade: 1 });
    } else if (r < 0.62) {
      put(x, w);
      clutter(0, 0, hash(w, 7));
      clutter(0.7, 1.1, hash(w, 9));
    }
  }

  // Boats pulled up and buoys out to sea; none where a bridge or a road comes down to the water
  const afloat = (boat, x, z, ...rest) => open(x, z, 2) && boat(x, z, ...rest);
  for (let i = 0; i < 6; i++) afloat(pedalBoat, shoreX(-100 + i * 3.6) + 5.4, -100 + i * 3.6, i);
  for (let i = 0; i < 6; i++) afloat(pedalBoat, shoreX(224 + i * 3.6 + 20) + 5.4, 244 + i * 3.6, i + 3);
  for (const z0 of [-372, -156, 96, 340]) for (let i = 0; i < 5; i++) afloat(kayak, shoreX(z0 + i * 2) + 2.4 + (i % 2), z0 + i * 2.1, BRIGHT[(i * 3) % 8], 0.15 * (i - 2));
  for (const z0 of [-190, 66, 322]) for (let i = 0; i < 3; i++) afloat(jetSki, shoreX(z0 + i * 3) + 7.6, z0 + i * 3.4, BRIGHT[(i + 1) % 8]);
  for (let i = 0; i < 4; i++) afloat(catamaran, shoreX(4 + i * 9) + 4.6, 4 + i * 9.5, i);
  for (let i = 0; i < 2; i++) afloat(catamaran, shoreX(300) + 5, 292 + i * 9, i + 4);
  for (const z of [-290, -60, 180, 300]) swimRaft(shoreX(z) + 27, z);
  for (let z = -380, k = 0; z < 390; z += 6, k++) {
    yield;
    if (Math.abs(z + 165) < 14 || Math.abs(z - 222) < 14 || Math.abs(z + 216) < 6) continue;
    put(shoreX(z) + 36, z);
    F.add('nut', 0, -0.68, 0, 0.6, 0.55, 0.6, k % 2 ? '#ef4444' : WHITE, { shade: 1 });
  }

  // The back of the beach: a boardwalk with its branches down to the sea
  walk(429.5, -378, 429.5, 388, 3, open);
  for (const z of BRANCHES) walk(431, z, shoreX(z) - 2, z, 2.2, free);
  fence(424.2, -376, 386, (x, z, p) => open(x, z, p) && !BRANCHES.some((b) => Math.abs(z - b) < 3) && Math.abs(z % 34) > 4);
  for (let z = -370, k = 0; z < 385; z += 8, k++) {
    yield;
    if (open(425.6, z + 2, 0.6)) dune(425.6, z + 2);
    if (k % 2 === 0 && open(426, z + 6, 0.8)) palm(426, z + 6);
    if (k % 3 === 0 && open(432.2, z, 0.5)) lamp(432.2, z);
    if (k % 3 === 1 && open(432.4, z, 1)) bench(432.4, z, Math.PI / 2);
    if (k % 6 === 2 && open(433, z, 0.6)) bin(433, z, BRIGHT[k % 8]);
    if (k % 9 === 4 && open(434, z, 1.2)) shower(434, z);
    if (k % 9 === 7 && open(426.6, z, 1.8)) bikes(426.6, z);
  }

  // Town side: aisles of umbrellas between the walkers' lanes, a walkway, and palms along the boulevard
  for (const [n, x] of [339, 345, 352.4, 361].entries()) {
    yield;
    for (let z = -372 + n * 2.3, k = 0; z < 384; z += 7.6, k++) {
      const r = hash(x, z);
      if (BRANCHES.some((b) => Math.abs(z - b) < 2) || [-230, -102, 20, 148, 274].some((s) => Math.abs(z - s) < 3) || !free(x, z, 1.9)) continue;
      if (r < 0.62) umbrella(x, z, Math.abs(Math.floor(z / 48)));
      else if (r < 0.7) palm(x, z);
      else if (r < 0.74) castle(x, z);
      else family(x, z, k);
    }
  }
  walk(372.3, -378, 372.3, 388, 2.6, open);
  for (const z of [-230, -102, 20, 148, 274]) walk(329, z, 371, z, 2.6, open);
  walk(374, -230, 405, -230, 2.6, free);
  fence(405.6, -376, 386, (x, z, p) => open(x, z, p) && Math.abs(z % 30) > 4);
  for (let z = -371, k = 0; z < 385; z += 7, k++) {
    yield;
    if (open(403.6, z, 0.8)) (k % 3 ? dune : palm)(403.6, z);
    if (k % 4 === 1 && open(374.6, z, 0.5)) lamp(374.6, z);
    if (k % 4 === 2 && open(375, z, 1)) bench(375, z, -Math.PI / 2);
    if (k % 8 === 3 && open(375.2, z, 0.6)) bin(375.2, z, BRIGHT[k % 8]);
    if (k % 12 === 5 && open(401, z, 1.8)) bikes(401, z);
  }

  // The room left over is laid out in 24 m blocks, so it reads as planned: a club's umbrellas in straight ranks
  // of one colour, a row of cabanas, a lawn of towels, or a garden of palms and dune grass
  for (const [x0, x1] of [[375.5, 401], [436, 0]]) {
    yield;
    for (let z0 = -372, n = 0; z0 < 370; z0 += 24, n++) {
      const kind = [0, 1, 3, 2][(n + (x1 ? 2 : 0)) % 4];
      const end = x1 || shoreX(z0 + 12) - 26;
      for (let z = z0 + 3, row = 0; z < z0 + 22; z += 6.2, row++) {
        for (let x = x0 + 2.5, col = 0; x < end; x += 6.4, col++) {
          if (!free(x, z, 2.2) || BRANCHES.some((b) => Math.abs(z - b) < 2.6)) continue;
          const [u, w] = [x + (hash(x, z) - 0.5) * 2.4, z + (hash(z, x) - 0.5) * 2];
          const gap = hash(x + 5, z);
          if (kind !== 2 && gap < 0.14) {
            if (gap < 0.05) castle(u, w);
            else if (gap < 0.1) palm(u, w);
            else dune(u, w);
          } else if (kind === 0) umbrella(u, w, n + (gap > 0.85 ? 3 : 0));
          else if (kind === 3 && hash(z, x + 1) < 0.2) palm(u, w);
          else if (kind === 3) cabana(u, w, n + (row % 2) * 4);
          else if (kind === 1) {
            if ((row + col) % 4 === 0 && free(x - 2.6, z, 1.9)) windbreak(x - 2.6, z, row + col + n);
            family(u, w, row + col);
            if ((row + col) % 5 === 2) ball(M, -1.6, 0, 0.55, pick(BRIGHT, hash(x, z)));
          } else if ((row + col) % 2 === 0) {
            palm(u, w);
            dune(u + 0.9, w + 0.7); // a planted foot: a bare trunk on bare sand looked dropped there
          }
          else if (hash(x, z) < 0.3) torch(u, w);
          else dune(u, w);
        }
      }
    }
  }

  // The quieter ends of the long beach
  for (const [z0, z1] of [[-694, -388], [396, 640]]) {
    yield;
    for (let z = z0, k = 0; z < z1; z += 8.5, k++) {
      const sx = shoreX(z);
      if (open(sx - 4.6, z, 1.6)) umbrella(sx - 4.6 + hash(z, 1), z, Math.abs(Math.floor(z / 50)));
      if (open(sx - 9, z + 4, 1.6) && hash(z, 2) > 0.45) umbrella(sx - 9, z + 4, Math.abs(Math.floor(z / 50)) + 1);
      else if (open(sx - 9, z + 4, 1)) dune(sx - 9, z + 4);
      if (k % 5 === 2 && open(sx - 13, z, 1)) palm(sx - 13, z);
      if (k % 9 === 4) kayak(sx + 3, z, BRIGHT[k % 8], 0.2);
      if (k % 13 === 8) pedalBoat(sx + 5.4, z, k);
      if (k % 7 === 3 && open(sx - 1.5, z + 3, 1)) castle(sx - 1.5, z + 3);
    }
  }

  // Paradise Island: loungers over the sea wall
  walk(1196, -228, 1196, 304, 2.6, open);
  for (let z = -222, k = 0; z < 300; z += 8, k++) {
    yield;
    for (const [x, n] of [[1216, 0], [1225, 1], [1237, 2]]) {
      const w = z + n * 2.6;
      if (!open(x, w, 1.8)) continue;
      if (hash(x, w) < 0.66) umbrella(x, w, Math.abs(Math.floor(z / 56)) + n);
      else if (hash(w, x) < 0.5) palm(x, w);
      else {
        put(x, w);
        towel(0, 0, pick(BRIGHT, hash(w, x)), WHITE, hash(x, w) * 9);
        clutter(1.3, 0.4, hash(w, 4));
      }
    }
    if (open(1201, z, 0.8)) (k % 2 ? dune : palm)(1201, z);
    if (k % 4 === 1 && open(1194, z, 0.5)) lamp(1194, z);
  }
  for (const [x, z] of [[1208, -170], [1208, 90], [1208, 230]]) if (open(x, z, 7)) volleyball(x, z);
  // and families on the open sand between the walkway and the loungers
  for (let z = -214, k = 0; z < 296; z += 12, k++) {
    yield;
    if ([-170, -40, 90, 230].some((c) => Math.abs(z - c) < 13) || !open(1208, z, 2.4)) continue;
    family(1208 + hash(z, 9) * 2 - 1, z, k);
  }
  if (open(1208, -40, 5)) lounge(1208, -40, 3);

  // Orchid Key's little cove
  for (const [n, x] of [-11.5, -4, 4, 11.5].entries()) if (open(x, 139, 1.4)) umbrella(x, 139, n);
  for (const x of [-21, 21]) if (open(x, 141, 1)) dune(x, 141);
  castle(0, 143.6);
  put(-7.5, 143);
  F.add('beBoard', 0, 0.85, 0, 0.55, 2.1, 1, '#ff4f8b', { rz: 0.1, shade: 1 });
  F.add('beBoard', 0.8, 0.85, 0.2, 0.55, 2.1, 1, '#14b8c4', { rz: -0.12, shade: 1 });
  put(8, 143.4);
  towel(0, 0, '#ffd23f', '#ff5d8f', 0.3);
  cooler(1.3, 0.3, '#2f7de1', 0.4);
  return true;
});

// Soft rings of light on the ground, added to what is there
function poolMesh(material, track) {
  const [pos, col, index] = [[], [], []];
  const c = new THREE.Color();
  for (const [x, z, r, color] of pools) {
    const first = pos.length / 3;
    c.set(color);
    pos.push(x, 0.11, z);
    col.push(c.r, c.g, c.b);
    for (let i = 0; i < 10; i++) {
      pos.push(x + Math.cos(i * 0.628) * r, 0.11, z - Math.sin(i * 0.628) * r);
      col.push(0, 0, 0);
      index.push(first, first + 1 + i, first + 1 + ((i + 1) % 10));
    }
  }
  const g = track(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return new THREE.Mesh(g, material);
}

// Flames sway; the lamp bulbs in the same mesh hold still, told apart by how little blue a flame has
function flicker(material) {
  const time = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlame = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFlame;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float beSway = (1.0 - step(0.2, color.b)) * 0.07;
  transformed.x += sin(uFlame * 11.0 + position.y * 9.0 + position.z * 3.0) * beSway;
  transformed.y += sin(uFlame * 17.0 + position.x * 5.0 + position.z * 5.0) * beSway;`);
  };
  material.customProgramCacheKey = () => 'beach-fire';
  return { material, tick: () => { time.value = (performance.now() / 1000) % 600; } };
}

// materials: the city's { solid, glass, glow }. Returns the meshes, the tower flags to hang
// and setNight(0..1) for the flames and pools of light.
export function buildBeach(materials, track = (o) => o) {
  drawBeach.take();
  const group = new THREE.Group();
  group.name = 'BeachLife';
  for (const [s, tier] of [[F, 'far'], [M, 'mid'], [N, 'near']]) {
    for (const mesh of [...s.build(materials, track).children]) {
      mesh.userData.reach = REACH[tier];
      mesh.castShadow = tier === 'far' && mesh.material === materials.solid;
      group.add(mesh);
    }
  }
  // the low preset (told apart by its short camera, as the grass does) draws the small things from closer only
  const small = group.children.filter((mesh) => mesh.userData.reach === REACH.near);
  const thin = (renderer, scene, camera) => {
    const reach = camera.far < 600 ? REACH.near * 0.7 : REACH.near;
    for (const mesh of small) mesh.userData.reach = reach;
  };
  // asked from the far meshes: a hidden small one would never be drawn again to ask for itself
  for (const mesh of group.children) if (mesh.userData.reach === REACH.far) mesh.onBeforeRender = thin;
  const night = new THREE.Group();
  const fire = flicker(track(materials.glow.clone()));
  for (const mesh of [...FIRE.build({ ...materials, glow: fire.material }, track).children]) {
    mesh.onBeforeRender = fire.tick;
    night.add(mesh);
  }
  const light = track(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  night.add(poolMesh(light, track));
  group.add(night);
  F = M = N = FIRE = null;
  return {
    group,
    night,
    flags,
    setNight(factor) {
      night.visible = factor > 0.2;
      light.opacity = Math.min(1, factor * 1.1);
    },
  };
}
