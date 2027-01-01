// The hand-made landmark buildings. Everything goes into the landmark Sculptor (a few meshes per map
// square) and the sign atlas, so none of it costs a draw call of its own.
import * as THREE from 'three';
import './LandmarkKit.js'; // registers the lm* shapes used below
import { BUILDINGS } from '../config/worldData.js';
import { rnd } from './CityHouses.js';
import { blocksArrival, facing } from '../config/landmarkPosts.js';
import { CROWNS } from './LandmarkCrowns.js';

const R = 0.4; // how far glass sits behind the face of a wall
const NEAR = { near: true };
const GLOW = { kind: 'glow' };
const NEAR_GLOW = { kind: 'glow', near: true };
const glass = (lit = 0, near = false) => ({ kind: 'glass', lit, near });

const WHITE = '#f6f1e6';
const STONE = '#d8cfbd';
const DARK = '#2a2733';
const IRON = '#414650';
const GOLD = '#d9b24a';
const WOOD = '#8a5636';
const STEEL = '#aab3bd';
const LEAF = '#3f7d3b';
const TILE = '#c2603f';
const ROOF = '#b9ada0';
const GLASS = '#5f93b4';
const CURTAINS = ['#f2a3b8', '#f6d58a', '#9fd6cf', '#c3b0e8', '#f4efe2'];
const SKIES = [
  ['#6c4b9a', '#e0607e', '#ffb35c', '#2f8f9c'], // dusk
  ['#4a86c8', '#8ec7e8', '#f4e3b2', '#e2c48a'], // noon on the sand
  ['#15123a', '#2b2f6b', '#7b4a8f', '#123b52'], // night
];
const GOODS = ['#ff5f8f', '#2fb8c4', '#ffb347', '#8f7ae5', '#63c174', '#f4efe2', '#e4572e'];

const pick = (list, v) => list[Math.floor(v * list.length) % list.length];
const toned = new Map();
function tone(hex, f) {
  const key = hex + f;
  if (!toned.has(key)) {
    const c = new THREE.Color(hex);
    toned.set(key, `#${(f < 1 ? c.multiplyScalar(f) : c.lerp(new THREE.Color('#ffffff'), f - 1)).getHexString()}`);
  }
  return toned.get(key);
}

// A rectangle of walls, w wide and d deep around (cx, cz) of the current building.
// Sides: 0 front (+z), 1 right, 2 back, 3 left; u runs along a wall, out away from it.
export function walls(s, w, d, cx = 0, cz = 0) {
  const onWall = (side, u, out) => {
    if (side === 0) return [cx + u, cz + d / 2 + out, 0];
    if (side === 1) return [cx + w / 2 + out, cz - u, Math.PI / 2];
    if (side === 2) return [cx - u, cz - d / 2 - out, Math.PI];
    return [cx - w / 2 - out, cz + u, -Math.PI / 2];
  };
  const put = (shape, side, u, y, out, sx, sy, sz, color, opt = {}) => {
    // a strip that hardly stands off the wall is only ever seen from the front: 2 triangles, not 12
    if (shape === 'slab' && sz <= 0.16 && !opt.rx && !opt.rz) [shape, out, sz] = ['pane', out + sz / 2, 1];
    const [x, z, ry] = onWall(side, u, out);
    s.add(shape, x, y, z, sx, sy, sz, color, { ...opt, ry: ry + (opt.ry || 0) });
  };
  const sign = (signs, text, color, sw, sh, side, u, y, out, opt = {}, turn = 0) => {
    const [x, z, ry] = onWall(side, u, out);
    signs.add(text, color, sw, sh, s.x + x * s.cos + z * s.sin, y, s.z - x * s.sin + z * s.cos, s.yaw + ry + turn, opt);
  };
  return { s, w, d, cx, cz, put, sign, run: (side) => (side % 2 ? d : w) };
}

// ---- pieces of a wall ----

// The solid heart of a block, set back so the window reveals stay inside the footprint
function body(f, y0, y1, color, inset = R) {
  f.s.add('slab', f.cx, (y0 + y1) / 2, f.cz, f.w - inset * 2, y1 - y0, f.d - inset * 2, color);
}

// Piers and floor bands standing proud of the glass, so every window has a real reveal
export function windowWall(f, side, {
  y0, y1, color, band = color, floors = Math.max(1, Math.round((y1 - y0) / 3.8)), bay = 4, pier = 0.9, sill = 0.95, head = 0.45,
  glassColor = GLASS, frame = WHITE, out = 0, from = -f.run(side) / 2, to = f.run(side) / 2, curtains = true, ledge = null, sills = false,
}) {
  const cols = Math.max(1, Math.round((to - from) / bay));
  const cw = (to - from) / cols;
  const fh = (y1 - y0) / floors;
  for (let i = 0; i <= cols; i++) {
    const u = Math.min(to - pier / 2, Math.max(from + pier / 2, from + i * cw));
    f.put('slab', side, u, (y0 + y1) / 2, out - R / 2, pier, y1 - y0, R, color);
  }
  for (let j = 0; j <= floors; j++) {
    const a = Math.max(y0, y0 + j * fh - head);
    const b = Math.min(y1, y0 + j * fh + sill);
    if (b <= a) continue;
    f.put('pane', side, (from + to) / 2, (a + b) / 2, out - 0.06, to - from, b - a, 1, band);
    f.put('floor', side, (from + to) / 2, b, out - R / 2 - 0.03, to - from, 1, R - 0.06, tone(band, 1.3), NEAR);
  }
  for (let j = 0; j < floors; j++) {
    const lo = y0 + j * fh + sill;
    const hi = y0 + (j + 1) * fh - head;
    const h = hi - lo;
    const y = (lo + hi) / 2;
    if (ledge) f.put('slab', side, (from + to) / 2, hi + 0.12, out + 0.1, to - from + 0.3, 0.13, 0.55, ledge);
    for (let i = 0; i < cols; i++) {
      const u = from + (i + 0.5) * cw;
      const ww = cw - pier;
      const v = rnd(u + side * 7.3 + f.cx, y);
      f.put('pane', side, u, y, out - R + 0.03, ww, h, 1, glassColor, glass(v > 0.55 ? 0.9 : 0));
      f.put('pane', side, u, y, out - R + 0.09, 0.09, h, 1, frame, NEAR);
      f.put('pane', side, u, hi - h * 0.3, out - R + 0.1, ww, 0.08, 1, frame, NEAR);
      f.put('pane', side, u, hi - 0.05, out - R + 0.11, ww, 0.1, 1, frame, NEAR);
      f.put('pane', side, u, lo + 0.05, out - R + 0.11, ww, 0.1, 1, frame, NEAR);
      for (const e of [-1, 1]) f.put('pane', side, u + e * (ww / 2 - 0.05), y, out - R + 0.11, 0.1, h, 1, frame, NEAR);
      if (curtains && v < 0.34) {
        const e = v < 0.17 ? -1 : 1;
        f.put('pane', side, u + e * ww * 0.33, y, out - R + 0.06, ww * 0.3, h, 1, pick(CURTAINS, v * 29), NEAR);
      }
      if (sills) f.put('slab', side, u, lo, out + 0.04, ww + 0.25, 0.12, 0.24, WHITE, NEAR);
    }
  }
}

// One window set on a flush wall: proud frame, sill, lintel and, if asked, shutters and a flower box
function window(f, side, u, y, w, h, { shutters = null, flowers = false, arched = false, trim = WHITE, out = 0, lit = null } = {}) {
  const v = rnd(u + side + f.cx, y);
  f.put('pane', side, u, y, out + 0.04, w, h, 1, GLASS, glass(lit ?? (v > 0.5 ? 0.9 : 0)));
  for (const e of [-1, 1]) f.put('slab', side, u + e * (w / 2 + 0.07), y, out + 0.1, 0.14, h + 0.14, 0.2, trim, NEAR);
  f.put('slab', side, u, y - h / 2 - 0.1, out + 0.17, w + 0.5, 0.18, 0.34, trim);
  if (arched) {
    f.put('lmArch', side, u, y + h / 2 + w * 0.25, out + 0.05, w, w * 0.5, 1, GLASS, glass(v > 0.5 ? 0.9 : 0));
    f.put('lmBow', side, u, y + h / 2 + w * 0.3, out + 0.1, w * 1.2, w * 0.6, 0.2, trim);
    f.put('slab', side, u, y + h / 2, out + 0.09, w, 0.1, 0.1, trim, NEAR);
  } else f.put('slab', side, u, y + h / 2 + 0.12, out + 0.13, w + 0.4, 0.22, 0.28, trim, NEAR);
  f.put('pane', side, u, y, out + 0.07, 0.08, h, 1, trim, NEAR);
  f.put('pane', side, u, y + h * 0.18, out + 0.07, w, 0.08, 1, trim, NEAR);
  if (shutters) {
    for (const e of [-1, 1]) {
      const at = u + e * (w * 0.75 + 0.2);
      f.put('slab', side, at, y, out + 0.06, w * 0.46, h, 0.08, shutters);
      for (let n = 0; n < 4; n++) f.put('pane', side, at, y - h * 0.36 + n * h * 0.24, out + 0.11, w * 0.36, 0.07, 1, tone(shutters, 1.35), NEAR);
    }
  }
  if (flowers) {
    f.put('box', side, u, y - h / 2 - 0.36, out + 0.24, w + 0.2, 0.3, 0.3, TILE, NEAR);
    for (let n = 0; n < 4; n++) f.put('nut', side, u - w * 0.38 + n * w * 0.25, y - h / 2 - 0.16, out + 0.28, 0.34, 0.3, 0.3, n % 2 ? LEAF : pick(GOODS, v + n * 0.21), NEAR);
  }
}

// A round column with a stepped base and a capital
function column(f, side, u, out, y0, y1, r, color = WHITE) {
  f.put('box', side, u, y0 + 0.12, out, r * 3, 0.24, r * 3, color);
  f.put('lmTube', side, u, y0 + 0.36, out, r * 2.5, 0.26, r * 2.5, color, NEAR);
  f.put('post', side, u, (y0 + y1) / 2, out, r * 2, y1 - y0 - 0.3, r * 2, color);
  f.put('lmTube', side, u, y1 - 0.45, out, r * 2.4, 0.16, r * 2.4, color, NEAR);
  f.put('slab', side, u, y1 - 0.16, out, r * 3, 0.32, r * 3, color);
}

// Panelled double door in its frame; w and h are of the opening
function doubleDoor(f, side, u, out, y0, w, h, leaf = WOOD, trim = WHITE) {
  for (const e of [-1, 1]) {
    f.put('slab', side, u + e * (w / 2 + 0.11), y0 + h / 2, out + 0.1, 0.22, h, 0.22, trim);
    f.put('slab', side, u + e * w / 4, y0 + h / 2, out + 0.04, w / 2 - 0.05, h, 0.08, leaf);
    f.put('pane', side, u + e * w / 4, y0 + h * 0.66, out + 0.09, w / 2 - 0.4, h * 0.46, 1, '#9fd0dc', glass(0.6));
    f.put('slab', side, u + e * w / 4, y0 + h * 0.22, out + 0.09, w / 2 - 0.4, h * 0.26, 0.04, tone(leaf, 0.82), NEAR);
    f.put('slab', side, u + e * 0.16, y0 + h * 0.44, out + 0.13, 0.07, 0.42, 0.07, GOLD, NEAR);
  }
  f.put('slab', side, u, y0 + h + 0.12, out + 0.12, w + 0.66, 0.26, 0.28, trim);
}

// Railing of a balcony, terrace or roof edge: the top rail shows from afar, the bars from close by
function railing(f, side, u, y, out, w, color = WHITE, step = 0.45) {
  f.put('slab', side, u, y + 1.02, out, w, 0.09, 0.09, color);
  const n = Math.max(1, Math.round(w / step));
  for (let i = 0; i <= n; i++) f.put('stick', side, u - w / 2 + (i * w) / n, y + 0.5, out, 0.07, 1, 0.07, color, NEAR);
}

function balcony(f, side, u, y, w, trim, v) {
  f.put('slab', side, u, y, 0.42, w, 0.18, 0.92, WHITE);
  f.put('slab', side, u, y - 0.16, 0.3, w - 0.5, 0.14, 0.6, tone(trim, 1.4), NEAR);
  railing(f, side, u, y, 0.83, w, trim);
  for (const e of [-1, 1]) {
    f.put('slab', side, u + e * (w / 2 - 0.05), y + 1.02, 0.44, 0.09, 0.09, 0.8, trim);
    f.put('stick', side, u + e * (w / 2 - 0.05), y + 0.55, 0.42, 0.07, 1, 0.07, trim, NEAR);
  }
  if (v < 0.4) {
    f.put('box', side, u - w * 0.3, y + 0.3, 0.45, 0.34, 0.4, 0.34, TILE, NEAR);
    f.put('clump', side, u - w * 0.3, y + 0.72, 0.45, 0.62, 0.66, 0.62, LEAF, NEAR);
  } else if (v > 0.72) {
    f.put('slab', side, u + w * 0.18, y + 0.36, 0.5, 0.5, 0.08, 0.5, pick(GOODS, v * 17), NEAR);
    f.put('slab', side, u + w * 0.18, y + 0.62, 0.26, 0.5, 0.5, 0.08, pick(GOODS, v * 17), NEAR);
  }
}

// Canvas stripes sloping out over a shop or door, with a scalloped edge
function awning(f, side, u, y, out, w, depth, a, b = WHITE) {
  const n = Math.max(4, Math.round(w / 0.85));
  for (let i = 0; i < n; i++) {
    const at = u - w / 2 + (i + 0.5) * (w / n);
    f.put('floor', side, at, y + 0.04, out + depth / 2, w / n + 0.01, 1, depth, i % 2 ? b : a, { rx: 0.22 });
    f.put('lmArch', side, at, y - depth * 0.11 - 0.14, out + depth * 0.99, w / n, 0.28, 1, i % 2 ? b : a, { near: true, rz: Math.PI });
  }
}

// A wall round the edge of a flat roof with a coping, and the roof covering inside it
function parapet(f, y, color, h = 1.05) {
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    f.put('slab', side, 0, y + h / 2, -0.2, run, h, 0.34, color);
    f.put('slab', side, 0, y + h + 0.08, -0.16, run + 0.16, 0.18, 0.55, WHITE);
  }
  f.s.add('floor', f.cx, y + 0.03, f.cz, f.w - 0.7, 1, f.d - 0.7, ROOF);
}

// Neon tubing round a block: four thin runs, not a lid over the whole roof
function neonRim(f, y, color, out = 0.14, thick = 0.14) {
  for (let side = 0; side < 4; side++) f.put('slab', side, 0, y, out, f.run(side) + out * 2, thick, thick, color, GLOW);
}

// Moulding under a roof: a band, a shelf and small blocks beneath it
function cornice(f, y, color, dentils = true) {
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    f.put('slab', side, 0, y, 0.08, run + 0.5, 0.22, 0.55, WHITE);
    f.put('slab', side, 0, y - 0.28, -0.04, run + 0.1, 0.34, 0.24, color);
    for (let u = -run / 2 + 0.8; dentils && u < run / 2 - 0.5; u += 1.3) f.put('slab', side, u, y - 0.2, 0.14, 0.34, 0.18, 0.28, WHITE, NEAR);
  }
}

// String of warm bulbs, the thing that makes a marquee
function bulbs(f, side, u, y, out, w, color = '#ffe2a0', step = 0.55) {
  const n = Math.max(1, Math.round(w / step));
  for (let i = 0; i <= n; i++) f.put('nut', side, u - w / 2 + (i * w) / n, y, out, 0.17, 0.17, 0.17, color, NEAR_GLOW);
}

function pottedPalm(f, side, u, out, y = 0, k = 1) {
  f.put('taper', side, u, y + 0.3 * k, out, 0.8 * k, 0.6 * k, 0.8 * k, TILE, { rz: Math.PI, near: true });
  f.put('stick', side, u, y + 1.1 * k, out, 0.16 * k, 1.4 * k, 0.16 * k, '#8a5a3a', NEAR);
  for (let n = 0; n < 5; n++) f.put('frond', side, u, y + 1.8 * k, out, 1.1 * k, 0.9 * k, 0.9 * k, n % 2 ? LEAF : '#4f9a45', { near: true, ry: n * 1.26 });
}

function sofa(f, u, out, y, color, w = 2.2, turn = 0) {
  const opt = turn ? { ry: turn, near: true } : NEAR;
  f.put('box', 0, u, y + 0.26, out, w, 0.42, 0.85, color, opt);
  f.put('slab', 0, u, y + 0.68, out - 0.34, w, 0.56, 0.2, tone(color, 1.2), opt);
  for (const e of [-1, 1]) f.put('slab', 0, u + e * (w / 2 - 0.09), y + 0.5, out, 0.2, 0.36, 0.85, tone(color, 0.8), opt);
}

// A room cut into the front of a block, open to the street: floor, back wall, side walls and ceiling.
// Returns where its back wall stands, as 'out' from the face.
function room(f, nw, nd, h, { side = 0, floor = '#e9ddc8', back = '#f3c987', flank = '#b9806a', posts = 2, frame = GOLD } = {}) {
  const inner = -nd;
  f.put('floor', side, 0, 0.2, inner / 2, nw, 1, nd, floor);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
    if ((i + j) % 2) f.put('floor', side, -nw / 2 + (i + 0.5) * (nw / 6), 0.215, inner + (j + 0.5) * (nd / 3), nw / 6, 1, nd / 3, tone(floor, 0.84), NEAR);
  }
  f.put('pane', side, 0, h / 2, inner + 0.02, nw, h, 1, back, glass(0.55));
  for (const e of [-1, 1]) f.put('slab', side, e * (nw / 2 + 0.1), h / 2, inner / 2 - 0.05, 0.2, h, nd - 0.1, flank);
  f.put('floor', side, 0, h - 0.02, inner / 2, nw, 1, nd, '#fdf3dd');
  // wainscot, rail, pilasters and a ceiling moulding, so the back wall is not one flat colour
  f.put('pane', side, 0, 0.62, inner + 0.04, nw, 0.96, 1, tone(flank, 0.85));
  f.put('pane', side, 0, 1.14, inner + 0.05, nw, 0.1, 1, WHITE, NEAR);
  for (let u = -nw / 2 + 0.7; u < nw / 2 - 0.4; u += 1.15) f.put('pane', side, u, 0.62, inner + 0.055, 0.75, 0.66, 1, flank, NEAR);
  for (const u of [-nw / 2 + 0.2, -nw * 0.12, nw * 0.12, nw / 2 - 0.2]) f.put('pane', side, u, h / 2, inner + 0.06, 0.28, h, 1, tone(flank, 1.3), NEAR);
  f.put('pane', side, 0, h - 0.18, inner + 0.07, nw, 0.3, 1, WHITE, NEAR);
  for (let i = -2; i <= 2; i++) f.put('disc', side, i * nw * 0.19, h - 0.05, inner * 0.55, 0.42, 1, 0.42, '#fff0c2', NEAR_GLOW);
  // slender glazing bars with open doors between: one can look straight in
  for (let i = 0; i <= posts + 1; i++) {
    const u = -nw / 2 + (i * nw) / (posts + 1);
    f.put('slab', side, u, h / 2, -0.12, 0.14, h, 0.18, frame);
  }
  f.put('slab', side, 0, h - 0.55, -0.12, nw, 0.1, 0.12, frame);
  f.put('pane', side, 0, h - 0.26, -0.1, nw, 0.52, 1, tone(frame, 0.72));
  for (let u = -nw / 2 + 0.6; u < nw / 2 - 0.3; u += 1.2) f.put('pane', side, u, h - 0.26, -0.09, 0.07, 0.44, 1, tone(frame, 1.35), NEAR);
  f.put('slab', side, 0, 0.14, 0.02, nw + 0.4, 0.28, 0.3, STONE);
  return inner;
}

// The solid ground floor around such a room
function groundAround(f, nw, nd, h, color) {
  const sideW = (f.w - nw) / 2 - R - 0.2;
  // back block flush with the back wall, where the service door and meters hang
  f.s.add('slab', f.cx, h / 2, f.cz - (nd - R) / 2, f.w - R * 2, h, f.d - nd - R, color);
  for (const e of [-1, 1]) f.s.add('slab', f.cx + e * (nw / 2 + 0.2 + sideW / 2), h / 2, f.cz + f.d / 2 - (nd + R) / 2, sideW, h, nd - R, color);
}

function hotelLobby(f, nw, h, accent) {
  const nd = 3.6;
  const back = room(f, nw, nd, h, { posts: 3 });
  // reception desk with its key rack, lamps and a clock
  f.put('box', 0, -nw * 0.25, 0.75, back + 0.9, 3.4, 1.1, 0.7, WOOD);
  f.put('slab', 0, -nw * 0.25, 1.34, back + 0.92, 3.7, 0.1, 0.86, WHITE);
  for (let i = 0; i < 12; i++) f.put('slab', 0, -nw * 0.25 - 1.3 + (i % 6) * 0.52, 2.2 + Math.floor(i / 6) * 0.46, back + 0.1, 0.4, 0.34, 0.1, i % 5 ? '#6f442c' : GOLD, NEAR);
  for (const e of [-1.45, 1.45]) {
    f.put('stick', 0, -nw * 0.25 + e, 1.62, back + 0.9, 0.08, 0.5, 0.08, GOLD, NEAR);
    f.put('taper', 0, -nw * 0.25 + e, 1.98, back + 0.9, 0.44, 0.34, 0.44, '#ffe2a0', NEAR_GLOW);
  }
  f.put('disc', 0, -nw * 0.25, 3.45, back + 0.14, 0.8, 1, 0.8, WHITE, { near: true, rx: Math.PI / 2 });
  // lifts with gold doors
  for (const e of [-0.75, 0.75]) f.put('slab', 0, e, 1.45, back + 0.09, 1.3, 2.7, 0.08, '#c9a24e');
  f.put('slab', 0, 0, 2.95, back + 0.1, 3.3, 0.2, 0.14, DARK, NEAR);
  for (let i = -2; i <= 2; i++) f.put('nut', 0, i * 0.3, 2.95, back + 0.2, 0.12, 0.12, 0.12, i ? IRON : '#ff6b4a', NEAR_GLOW);
  // lounge: sofas, low table, rug, palms and a chandelier
  f.put('floor', 0, nw * 0.24, 0.23, back + 1.7, nw * 0.34, 1, 2.3, accent, NEAR);
  sofa(f, nw * 0.24, back + 0.7, 0.2, accent, 2.8);
  f.put('box', 0, nw * 0.24, 0.42, back + 1.9, 1.3, 0.4, 0.6, WOOD, NEAR);
  f.put('nut', 0, nw * 0.24, 0.82, back + 1.9, 0.3, 0.42, 0.3, '#ff8fb0', NEAR);
  for (const e of [-1, 1]) pottedPalm(f, 0, e * (nw / 2 - 0.65), back + 0.75, 0.2, 1.05);
  picture(f, nw * 0.24, 2.5, back + 0.1, 2.6, 1.4, accent);
  for (const u of [-nw * 0.12, nw * 0.12, nw * 0.4]) f.put('nut', 0, u, 2.75, back + 0.2, 0.22, 0.34, 0.2, '#ffe2a0', NEAR_GLOW);
  f.put('stick', 0, 0, h - 0.5, back + 1.9, 0.06, 0.9, 0.06, GOLD, NEAR);
  for (const [r, y] of [[1.5, h - 0.95], [0.9, h - 1.25]]) {
    for (let n = 0; n < 8; n++) f.put('nut', 0, Math.cos(n * 0.785) * r / 2, y, back + 1.9 + Math.sin(n * 0.785) * r / 2, 0.16, 0.3, 0.16, '#fff0c2', NEAR_GLOW);
    f.put('lmHoop', 0, 0, y + 0.14, back + 1.9, r, r, r, GOLD, { near: true, rx: Math.PI / 2 });
  }
}

function canopy(f, y, w, a, b) {
  awning(f, 0, 0, y, 0.05, w, 2.3, a, b);
  f.put('slab', 0, 0, y + 0.42, 0.2, w + 0.2, 0.22, 0.3, WHITE);
  bulbs(f, 0, 0, y - 0.3, 2.34, w, '#ffe2a0', 0.7);
  for (const e of [-1, 1]) f.put('stick', 0, e * (w / 2 - 0.15), (y - 0.2) / 2, 2.2, 0.12, y - 0.2, 0.12, GOLD);
}

function porchSteps(f, w) {
  for (let i = 0; i < 2; i++) f.put('box', 0, 0, 0.07 + (1 - i) * 0.07, 0.35 + i * 0.5, w - (1 - i) * 0.6, 0.14 + (1 - i) * 0.14, 0.5, i ? STONE : WHITE);
}

// A framed poster or painting: evening sky, sun, sea and a leaning palm
function picture(f, u, y, out, w, h, frame = GOLD) {
  const v = rnd(u * 3.1 + f.cx, y + f.d);
  const flip = v > 0.5 ? -1 : 1;
  f.put('pane', 0, u, y, out, w + 0.16, h + 0.16, 1, frame, NEAR);
  pick(SKIES, (v * 7) % 1).forEach((c, i) => f.put('pane', 0, u, y + h * (0.375 - i * 0.25), out + 0.01, w, h / 4, 1, c, NEAR));
  f.put('disc', 0, u + flip * w * 0.16, y + h * (((v * 13) % 1) * 0.2 - 0.02), out + 0.02, h * 0.4, 1, h * 0.4, '#ffe9a8', { near: true, rx: Math.PI / 2 });
  const px = u - flip * w * 0.24;
  f.put('pane', 0, px, y - h * 0.14, out + 0.03, w * 0.035, h * 0.62, 1, DARK, { near: true, rz: -0.12 });
  for (const a of [-1.25, -0.55, 0.55, 1.25]) f.put('pane', 0, px + Math.cos(a + Math.PI / 2) * w * 0.08 + h * 0.04, y + h * 0.16 + Math.sin(a + Math.PI / 2) * w * 0.05, out + 0.035, w * 0.17, h * 0.055, 1, DARK, { near: true, rz: a * 0.55 });
}

// ---- hotels ----

const GH = 5.2; // ground floor

// What is hung on the front, so that no two hotels in a row wear the same face
// white-and-pastel read as one hotel from the street: each gets a full colour of its own
const PAINT = {
  'ei-vp-hotel': { color: '#ff9f8a', trim: '#d6336c' },
  'ei-north-resort': { color: '#ffbd6b', trim: '#d9480f' },
  'ei-collins-hotel': { color: '#c3a9ee', trim: '#1098ad' },
  'pk-paradise-resort': { color: '#6fd3c7', trim: '#0b7285' },
  'ei-cape-hotel': { color: '#fbf3e6', trim: '#d9363e' },
  'nb-marina-hotel': { color: '#3f86c9', trim: '#14467a' },
  'sk-tropicana': { color: '#f08a5d', trim: '#1f8a6a' },
};
const FRONTS = {
  'ei-vp-hotel': 'decks', 'ei-north-resort': 'blades', 'pk-paradise-resort': 'decks', 'ei-collins-hotel': 'blades',
  'ei-cape-hotel': 'stripes', 'nb-marina-hotel': 'rails', 'sk-tropicana': 'awnings',
};

function hotel(f, data, signs, out) {
  const { s } = f;
  const b = { ...data, ...PAINT[data.id] };
  const H = b.h;
  const moderne = b.deco === 'oceanview';
  const stepped = b.deco === 'stepped';
  const top = stepped ? H - 2 * 3.8 : H;
  const band = tone(b.color, 0.9);
  const nw = Math.min(17, f.w - (moderne ? 15 : 11));
  const corner = moderne ? 3.1 : 0;
  const front = FRONTS[b.id];
  const signY = Math.max(10.5, H - 2.6); // high enough to be read over the houses in front

  groundAround(f, nw, 3.6, GH, tone(b.trim, 1.45));
  hotelLobby(f, nw, GH - 0.5, b.trim);
  s.add('slab', 0, (GH - 0.25), f.d / 2 - R - 0.1, nw + 0.4, 0.5, 0.2, tone(b.trim, 1.45));
  body(f, GH, top, b.color);
  if (stepped) body(walls(s, f.w - 4, f.d - 4), top, H, b.color);

  // front: ribbon windows under long eyebrows on the streamlined hotels, balconies on the others
  const half = f.w / 2 - corner * 1.7;
  windowWall(f, 0, moderne
    ? { y0: GH, y1: top, color: b.color, band: b.color, from: -half, to: half, pier: 0.3, bay: 3.4, sill: 1.05, head: 0.4, ledge: b.trim }
    : { y0: GH, y1: top, color: b.color, band, bay: 3.9, sills: true });
  for (const side of [1, 2, 3]) windowWall(f, side, { y0: GH, y1: top, color: b.color, band, bay: 4.4, pier: 1.5, ...(moderne && side !== 2 ? { to: side === 1 ? f.d / 2 - corner * 1.7 : f.d / 2, from: side === 3 ? -f.d / 2 : -f.d / 2 } : {}) });

  // ground floor: tall shop windows with a stone base on the three other walls
  for (const side of [1, 2, 3]) {
    const run = f.run(side);
    f.put('slab', side, 0, 0.45, -R + 0.1, run - 0.8, 0.9, 0.3, STONE);
    for (let u = -run / 2 + 3; side !== 2 && u < run / 2 - 2; u += 4.4) window(f, side, u, 2.7, 2.4, 2.6, { out: -R, arched: false, trim: WHITE });
    f.put('slab', side, 0, GH - 0.1, -0.05, run, 0.45, 0.5, WHITE);
  }
  for (const e of [-1, 1]) {
    for (let u = nw / 2 + 2.2; u < f.w / 2 - corner * 2 - 0.8; u += 3.2) window(f, 0, e * u, 2.6, 1.9, 2.4, { out: -R, arched: true });
  }
  f.put('slab', 0, 0, GH - 0.1, -0.05, f.w - corner * 3, 0.45, 0.5, WHITE);

  canopy(f, 4.75, nw - 2, b.trim, WHITE);
  porchSteps(f, nw - 3);

  // balconies: every other bay of the front and of the sides, never over the name
  const cols = Math.max(1, Math.round((moderne ? half * 2 : f.w) / (moderne ? 3.4 : 3.9)));
  const cw = (moderne ? half * 2 : f.w) / cols;
  const floors = Math.max(1, Math.round((top - GH) / 3.8));
  const fh = (top - GH) / floors;
  for (let j = 1; j < floors; j++) {
    const y = GH + j * fh + 0.02;
    if (front === 'decks') {
      // one long sun deck to a floor, with a coloured front
      if (Math.abs(y + 0.6 - signY) < 2.6) continue;
      f.put('slab', 0, 0, y, 0.55, f.w - 1, 0.2, 1.2, WHITE);
      f.put('slab', 0, 0, y + 0.52, 1.1, f.w - 1, 0.8, 0.1, j % 2 ? b.trim : tone(b.trim, 1.45));
      f.put('slab', 0, 0, y + 1.08, 1.1, f.w - 0.9, 0.09, 0.14, WHITE);
      for (let i = 0; i <= cols; i++) f.put('slab', 0, -f.w / 2 + 0.6 + (i * (f.w - 1.2)) / cols, y + 0.55, 0.55, 0.12, 1.1, 1.1, WHITE, NEAR);
    } else if (!front) {
      for (let i = j % 2; i < cols; i += 2) {
        const u = (moderne ? -half : -f.w / 2) + (i + 0.5) * cw;
        if ((Math.abs(u) < 9.5 && y < 13.5) || (Math.abs(u) < 10 && Math.abs(y + 0.6 - signY) < 2.6)) continue;
        if (b.id === 'ei-oceanview' && Math.abs(u) < 4) continue;
        balcony(f, 0, u, y, cw * 0.86, b.trim, rnd(i + j, b.z));
      }
    }
  }
  if (front === 'awnings') {
    // a striped canvas over every window
    for (let j = 0; j < floors; j++) {
      const y = GH + (j + 1) * fh - 0.55;
      for (let i = 0; i < cols; i++) {
        const u = (moderne ? -half : -f.w / 2) + (i + 0.5) * cw;
        if (Math.abs(u) < 10 && Math.abs(y - signY) < 2.4) continue;
        f.put('slab', 0, u, y, 0.5, cw - 1, 0.14, 1, i % 2 ? WHITE : b.trim, { rx: 0.5 });
      }
    }
  } else if (front === 'rails') {
    // ship's decks: a white gangway with its rail round each floor
    for (let j = 1; j <= floors; j++) {
      const y = GH + j * fh;
      if (Math.abs(y + 0.6 - signY) < 2.6) continue;
      f.put('slab', 0, 0, y, 0.45, half * 2, 0.34, 0.95, WHITE);
      railing(f, 0, 0, y + 0.1, 0.88, half * 2, WHITE, 1.4);
    }
  } else if (front === 'stripes') {
    // red floor bands right across, to match the lighthouse on the roof
    for (let j = 1; j <= floors; j++) f.put('slab', 0, 0, GH + j * fh + 0.2, 0.06, half * 2, 1.5, 0.18, b.trim);
  }
  if (front === 'blades') {
    // coloured fins up every second bay, ending above the roof
    for (let i = 0; i <= cols; i += 2) {
      const u = Math.max(0.4 - f.w / 2, Math.min(f.w / 2 - 0.4, -f.w / 2 + i * cw));
      const y1 = top + 2.4 + (Math.abs(u) < cw * 2 ? 1.2 : 0);
      f.put('slab', 0, u, (GH + y1) / 2, 0.45, 0.7, y1 - GH, 1.1, b.trim);
      f.put('slab', 0, u, (GH + y1) / 2, 1.03, 0.18, y1 - GH, 0.06, b.neon, GLOW);
      f.put('slab', 0, u, y1 + 0.15, 0.45, 1, 0.3, 1.4, WHITE);
    }
  }

  if (moderne) {
    // rounded corner towers with windows bending round them
    for (const e of [-1, 1]) {
      const x = e * (f.w / 2 - corner);
      const z = f.d / 2 - corner;
      s.add('lmTube', x, (H + 1.6) / 2, z, corner * 2 - 0.3, H + 1.6, corner * 2 - 0.3, b.color);
      for (let j = 0; j <= floors; j++) {
        const y = GH + j * fh;
        if (j < floors) {
          s.add('lmTube', x, y + fh * 0.54, z, corner * 2 - 0.22, fh - 1.45, corner * 2 - 0.22, GLASS, glass(rnd(j, x) > 0.5 ? 0.9 : 0));
          s.add('cyl', x, y + fh - 0.28, z, corner * 2 + 0.35, 0.14, corner * 2 + 0.35, b.trim);
          for (let n = -2; n <= 2; n++) {
            const a = e * 0.55 + n * 0.55;
            s.add('slab', x + Math.sin(a) * (corner - 0.11), y + fh * 0.54, z + Math.cos(a) * (corner - 0.11), 0.1, fh - 1.45, 0.08, WHITE, { ry: a, near: true });
          }
        }
        if (j % 2 === 0) s.add('cyl', x, y + 0.12, z, corner * 2 - 0.05, 0.3, corner * 2 - 0.05, WHITE, NEAR);
      }
      for (const y of [1.2, 3.4]) s.add('lmTube', x, y, z, corner * 2 - 0.16, 0.2, corner * 2 - 0.16, b.trim);
      s.add('cyl', x, H + 1.75, z, corner * 2 + 0.2, 0.3, corner * 2 + 0.2, WHITE);
      s.add('dome', x, H + 1.9, z, corner * 1.7, corner * 1.3, corner * 1.7, b.trim);
      s.add('stick', x, H + 4.4, z, 0.14, 2, 0.14, GOLD);
      s.add('nut', x, H + 5.5, z, 0.5, 0.6, 0.5, b.neon, GLOW);
      for (const y of [GH + 0.2, H + 1.3]) s.add('lmTube', x, y, z, corner * 2 + 0.02, 0.12, corner * 2 + 0.02, b.neon, GLOW);
    }
  }

  cornice(walls(s, f.w - corner * 2.2, f.d), top - 0.1, b.trim);
  parapet(f, top, b.color);
  neonRim(f, top + 1.32, b.neon, -0.16, 0.11);
  if (stepped) {
    const upper = walls(s, f.w - 4, f.d - 4);
    for (let side = 0; side < 4; side++) windowWall(upper, side, { y0: top + 1, y1: H, color: b.color, bay: 4, floors: 2 });
    cornice(upper, H - 0.1, b.trim, false);
    parapet(upper, H, b.color, 0.7);
    neonRim(upper, H + 0.9, b.neon, -0.16, 0.11);
  }

  if (CROWNS[b.id]) CROWNS[b.id](s, b, f.w, f.d, out);
  else {
    // stepped crown with its own little windows, instead of a slab lid
    const crown = walls(s, f.w * 0.5, f.d * 0.46);
    body(crown, H, H + 2.6, WHITE, 0);
    for (let side = 0; side < 4; side++) {
      for (let u = -crown.run(side) / 2 + 2; u < crown.run(side) / 2 - 1.5; u += 2.8) window(crown, side, u, H + 1.4, 1.2, 1.3, { trim: b.trim });
    }
    cornice(crown, H + 2.7, b.trim, false);
    body(walls(s, f.w * 0.26, f.d * 0.24), H + 2.8, H + 3.9, b.color, 0);
    neonRim(walls(s, f.w * 0.26, f.d * 0.24), H + 3.95, b.neon, 0.05, 0.1);
    s.add('stick', 0, H + 6.4, 0, 0.18, 5, 0.18, IRON);
    s.add('nut', 0, H + 9, 0, 0.45, 0.45, 0.45, '#ff4d5e', GLOW);
  }

  if (b.id === 'ei-oceanview') {
    // the tall pylon and blade sign that name the whole street front
    f.put('slab', 0, 0, (GH + H + 3) / 2, -0.04, 6.4, H + 3 - GH, 0.3, WHITE);
    f.put('slab', 0, 0, H + 3.6, -0.04, 4.4, 1.2, 0.3, WHITE);
    f.put('slab', 0, 0, H + 4.5, -0.04, 2.4, 0.7, 0.3, b.trim);
    for (const e of [-1, 1]) {
      f.put('slab', 0, e * 2.6, (GH + H + 2) / 2, 0.14, 0.24, H + 2 - GH, 0.12, b.trim);
      f.put('slab', 0, e * 2.1, (GH + H + 2) / 2, 0.14, 0.1, H + 2 - GH, 0.08, b.neon, GLOW);
    }
    f.put('slab', 0, 0, 16, 1.55, 0.45, 17.5, 2.9, DARK);
    for (const y of [7.6, 24.4]) f.put('slab', 0, 0, y, 0.5, 0.3, 0.3, 1.2, IRON);
    for (let y = 7.6; y < 25; y += 0.95) for (const out of [3.05]) f.put('nut', 0, 0, y, out, 0.24, 0.24, 0.24, '#ffe2a0', GLOW);
    for (const e of [-1, 1]) f.sign(signs, 'OCEAN VIEW', '#ff2a85', 2.7, 17, 0, e * 0.24, 16, 1.55, {}, (e * Math.PI) / 2);
  } else {
    const w = Math.min(16, f.w - 6);
    const out = front ? 1.25 : 0.18; // in front of the decks and blades
    f.put('slab', 0, 0, signY, out, w + 0.5, 3, 0.3, DARK);
    f.sign(signs, b.sign, b.neon, w, 2.6, 0, 0, signY, out + 0.18, { script: true });
    bulbs(f, 0, 0, signY + 1.62, out + 0.18, w);
  }
}

// ---- clubs ----

function club(f, b, signs) {
  const { s } = f;
  const H = b.h;
  const dark = tone(b.color, 0.42);
  const malibu = b.deco === 'malibu';
  body(f, 0, H, b.color);
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    // dark polished base, tall slit windows and neon-tipped fins above it
    f.put('slab', side, 0, 2.3, -R / 2, run, 4.6, R, dark);
    f.put('slab', side, 0, 4.75, 0.05, run + 0.2, 0.3, 0.5, b.trim);
    windowWall(f, side, { y0: 4.9, y1: H - 1.6, color: b.color, band: b.color, floors: malibu ? 3 : 2, bay: 4.2, pier: 2.2, sill: 0.7, head: 0.5, glassColor: '#6a5a9c' });
    const cols = Math.max(1, Math.round(run / 4.2));
    for (let i = 1; i < cols; i++) {
      const u = -run / 2 + (i * run) / cols;
      f.put('slab', side, u, (4.9 + H) / 2, 0.12, 0.34, H - 4.9, 0.24, b.trim);
      f.put('slab', side, u, (4.9 + H) / 2, 0.27, 0.09, H - 5.4, 0.08, i % 2 ? b.neon : '#00e5ff', GLOW);
    }
    f.put('slab', side, 0, H - 1.3, -R / 2, run, 1, R, WHITE);
    // lit glass-block windows in the dark base
    for (let u = -run / 2 + 2.6; u < run / 2 - 2; u += 4.2) {
      if (side === 0 && Math.abs(u) < 11) continue;
      f.put('pane', side, u, 2.6, 0.02, 2.2, 1.5, 1, '#9a7fd0', glass(0.8));
      for (const e of [-0.55, 0, 0.55]) f.put('pane', side, u + e, 2.6, 0.03, 0.07, 1.5, 1, dark, NEAR);
      f.put('pane', side, u, 2.6, 0.03, 2.2, 0.07, 1, dark, NEAR);
    }
  }
  // doors with round windows under a lit marquee
  for (const e of [-1, 1]) {
    doubleDoor(f, 0, e * 1.35, 0.02, 0.2, 2.4, 3, '#4a1f52', GOLD);
    for (const u of [-0.55, 0.55]) f.put('disc', 0, e * 1.35 + u, 2.2, 0.14, 0.62, 1, 0.62, '#ff9fd0', { kind: 'glass', lit: 0.9, rx: Math.PI / 2 });
  }
  f.put('slab', 0, 0, 4, 1.05, 9, 0.55, 2.2, dark);
  for (const y of [3.78, 4.24]) bulbs(f, 0, 0, y, 2.2, 8.8, y > 4 ? b.neon : '#ffe2a0', 0.5);
  for (const e of [-1, 1]) {
    // lit poster cases
    for (const u of [6.2, 9]) {
      f.put('slab', 0, e * u, 2.3, 0.05, 2, 2.8, 0.14, GOLD);
      f.put('pane', 0, e * u, 2.3, 0.14, 1.7, 2.5, 1, pick(GOODS, rnd(u, e)), glass(0.8));
      picture(f, e * u, 2.55, 0.16, 1.45, 1.5, DARK);
      for (const [y, w] of [[1.52, 1.35], [1.26, 0.9]]) f.put('pane', 0, e * u, y, 0.17, w, 0.14, 1, WHITE, NEAR);
    }
  }
  porchSteps(f, 6);
  cornice(f, H - 0.55, b.trim);
  parapet(f, H, b.color);
  neonRim(f, H + 1.33, b.neon, -0.16, 0.12);

  if (malibu) {
    // the rounded tower over the door, from above the name to past the roof
    const z = f.d / 2 - 2.6;
    const tall = H + 2.4 - 13;
    s.add('lmTube', 0, 13 + tall / 2, z, 11.2, tall, 11.2, b.color);
    for (let y = 13.6; y < H + 1; y += 2.6) {
      s.add('lmTube', 0, y + 0.8, z, 11.28, 1.3, 11.28, GLASS, glass(rnd(y, b.z) > 0.45 ? 0.9 : 0));
      s.add('cyl', 0, y + 1.65, z, 11.9, 0.16, 11.9, b.trim);
      for (let n = -4; n <= 4; n++) s.add('slab', Math.sin(n * 0.36) * 5.66, y + 0.8, z + Math.cos(n * 0.36) * 5.66, 0.14, 1.3, 0.1, WHITE, { ry: n * 0.36, near: true });
    }
    s.add('cyl', 0, 12.85, z, 11.9, 0.4, 11.9, WHITE);
    s.add('cyl', 0, H + 2.5, z, 11.8, 0.3, 11.8, WHITE);
    s.add('dome', 0, H + 2.65, z, 9, 4.4, 9, b.trim);
    for (const y of [13.05, H + 2.7]) s.add('lmTube', 0, y, z, 11.96, 0.14, 11.96, b.neon, GLOW);
    // a stepped crest of neon fins over the marquee, tallest in the middle
    f.put('slab', 0, 0, 4.4, 0.14, 5.5, 0.32, 0.3, '#2b1650');
    for (let i = -4; i <= 4; i++) {
      const h = 2.6 - Math.abs(i) * 0.45;
      f.put('slab', 0, i * 0.62, 4.5 + h / 2, 0.14, 0.26, h, 0.2, '#2b1650');
      f.put('pane', 0, i * 0.62, 4.5 + h / 2, 0.25, 0.1, h - 0.14, 1, i % 2 ? '#00f0ff' : b.neon, GLOW);
    }
    // a neon palm standing on the roof edge
    const px = 0;
    const pz = f.d / 2 + 0.2;
    s.limb(px, H + 1.2, pz, px + 0.5, H + 4, pz, 0.34, b.neon, GLOW);
    s.limb(px + 0.5, H + 4, pz, px + 0.2, H + 6.4, pz, 0.28, b.neon, GLOW);
    for (const [x1, y1, x2, y2] of [[-1.6, 7.4, -2.8, 6.2], [-0.9, 8, -1.2, 8.3], [0.3, 8.2, 0.8, 8.8], [1.8, 7.6, 2.8, 6.8], [1.9, 6.6, 2.4, 5.5]]) {
      s.limb(px + 0.2, H + 6.4, pz, px + x1, H + y1, pz, 0.24, '#00f0ff', GLOW);
      s.limb(px + x1, H + y1, pz, px + x2, H + y2, pz, 0.16, '#00f0ff', GLOW);
    }
  }
  CROWNS[b.id]?.(s, b, f.w, f.d);
  const w = malibu ? 14.5 : Math.min(15.5, f.w - 4);
  const y = malibu ? 11.2 : Math.min(H - 2.4, 9);
  f.put('slab', 0, 0, y, 0.24, w + 0.4, 3.1, 0.36, DARK);
  f.sign(signs, b.sign, b.neon, w, 2.7, 0, 0, y, 0.46, { script: true });
  bulbs(f, 0, 0, y - 1.65, 0.46, w);
}

// ---- shops ----

// Behind the open fronts: each trade furnishes its own room. 'back' is where the back wall stands.
function shelves(f, nw, h, b, back) {
  const food = b.id === 'wi-robina' || b.id === 'wi-cherry';
  for (let y = 1.1; y < h - 0.8; y += 0.85) {
    f.put('slab', 0, 0, y, back + 0.25, nw - 1, 0.07, 0.42, WOOD);
    for (let u = -nw / 2 + 0.8, i = 0; u < nw / 2 - 0.6; u += 0.52, i++) {
      const v = rnd(u, y);
      const tall = 0.24 + v * 0.34;
      f.put(food && i % 3 ? 'lmTube' : 'box', 0, u, y + 0.04 + tall / 2, back + 0.25, 0.3, tall, 0.3, pick(GOODS, v * 7), NEAR);
    }
  }
  f.put('box', 0, -nw * 0.22, 0.72, back + 1.3, nw * 0.3, 1.04, 0.6, tone(b.trim, 0.85));
  f.put('slab', 0, -nw * 0.22, 1.29, back + 1.3, nw * 0.3 + 0.25, 0.09, 0.76, WHITE);
  f.put('box', 0, -nw * 0.27, 1.52, back + 1.3, 0.5, 0.36, 0.4, DARK, NEAR);
  if (food) {
    for (let i = 0; i < 5; i++) f.put('dome', 0, -nw * 0.19 + i * 0.36, 1.34, back + 1.34, 0.3, 0.32, 0.3, pick(GOODS, i * 0.19), NEAR);
    for (const e of [0.12, 0.24, 0.36]) {
      f.put('stick', 0, nw * e, 0.55, back + 1.4, 0.1, 0.7, 0.1, IRON, NEAR);
      f.put('cyl', 0, nw * e, 0.95, back + 1.4, 0.44, 0.1, 0.44, b.neon, NEAR);
    }
  } else {
    for (const e of [0.18, 0.32]) {
      f.put('box', 0, nw * e, 0.6, back + 1.5, 1.2, 0.8, 0.7, WOOD, NEAR);
      for (let i = 0; i < 3; i++) f.put('box', 0, nw * e - 0.36 + i * 0.36, 1.16, back + 1.5, 0.3, 0.32, 0.4, pick(GOODS, e * 3 + i * 0.3), NEAR);
    }
  }
}

// Cab office: city map with pins, key board, chequered band, radio desk and a waiting bench
function dispatch(f, nw, h, b, back) {
  const at = back + 0.1;
  for (let u = -nw / 2 + 0.5, i = 0; u < nw / 2 - 0.3; u += 0.5, i++) f.put('pane', 0, u, h - 0.75, at, 0.5, 0.26, 1, i % 2 ? '#facc15' : DARK, NEAR);
  f.put('pane', 0, nw * 0.24, 2.3, at, 5, 2.2, 1, WOOD);
  f.put('pane', 0, nw * 0.24, 2.3, at + 0.01, 4.8, 2, 1, '#e8dfc4');
  for (let i = 0; i < 5; i++) f.put('pane', 0, nw * 0.24 - 1.9 + i * 0.95, 2.3, at + 0.02, 0.07, 2, 1, '#8d93a3', NEAR);
  for (let i = 0; i < 3; i++) f.put('pane', 0, nw * 0.24, 1.75 + i * 0.55, at + 0.03, 4.8, 0.07, 1, '#8d93a3', NEAR);
  for (let i = 0; i < 9; i++) f.put('nut', 0, nw * 0.24 - 2.1 + rnd(i, 1) * 4.2, 1.5 + rnd(i, 2) * 1.6, at + 0.08, 0.16, 0.16, 0.12, i % 3 ? '#e11d48' : '#2563eb', NEAR_GLOW);
  f.put('pane', 0, -nw * 0.02, 2.3, at, 1.5, 1.2, 1, WOOD, NEAR);
  for (let i = 0; i < 12; i++) f.put('nut', 0, -nw * 0.02 - 0.5 + (i % 4) * 0.33, 2.7 - Math.floor(i / 4) * 0.36, at + 0.06, 0.1, 0.2, 0.08, GOLD, NEAR);
  const desk = -nw * 0.27;
  f.put('box', 0, desk, 0.72, back + 1.3, 4.2, 1.04, 0.7, '#facc15');
  for (let i = 0; i < 14; i++) f.put('pane', 0, desk - 1.95 + i * 0.3, 0.9, back + 1.66, 0.3, 0.2, 1, i % 2 ? DARK : WHITE, NEAR);
  f.put('slab', 0, desk, 1.29, back + 1.3, 4.45, 0.09, 0.86, DARK);
  f.put('box', 0, desk - 1.1, 1.6, back + 1.2, 1.1, 0.52, 0.45, '#4b5563', NEAR);
  for (let i = 0; i < 4; i++) f.put('nut', 0, desk - 1.45 + i * 0.23, 1.68, back + 1.46, 0.1, 0.1, 0.08, i ? '#7fe0ff' : '#ff4d5e', NEAR_GLOW);
  f.put('stick', 0, desk - 0.25, 1.6, back + 1.4, 0.05, 0.52, 0.05, IRON, { near: true, rz: 0.3 });
  f.put('egg', 0, desk - 0.35, 1.9, back + 1.4, 0.16, 0.2, 0.16, DARK, NEAR);
  f.put('slab', 0, desk + 1, 1.55, back + 1.15, 0.8, 0.45, 0.1, '#16324a', NEAR);
  f.put('box', 0, nw * 0.2, 0.55, back + 0.75, 3.4, 0.14, 0.6, WOOD, NEAR);
  f.put('slab', 0, nw * 0.2, 1.0, back + 0.48, 3.4, 0.45, 0.1, WOOD, NEAR);
  for (const e of [-1.5, 1.5]) f.put('box', 0, nw * 0.2 + e, 0.34, back + 0.75, 0.14, 0.32, 0.55, IRON, NEAR);
}

// Film studio front office: posters, a camera on its tripod, reels and director's chairs
function filmOffice(f, nw, h, b, back) {
  [-0.34, -0.11, 0.11, 0.34].forEach((k, i) => picture(f, nw * k, 2.25, back + 0.1, 1.5, 2, i % 2 ? GOLD : DARK));
  const cam = nw * 0.24;
  for (const e of [-0.35, 0, 0.35]) f.put('stick', 0, cam + e, 0.8, back + 1.6 + (e ? 0 : 0.3), 0.07, 1.25, 0.07, IRON, { near: true, rz: e * 0.7 });
  f.put('box', 0, cam, 1.65, back + 1.65, 0.75, 0.5, 0.5, DARK);
  f.put('cyl', 0, cam - 0.5, 1.65, back + 1.65, 0.24, 0.3, 0.24, IRON, { near: true, rz: Math.PI / 2 });
  for (const [u, r] of [[-0.14, 0.52], [0.34, 0.42]]) {
    f.put('disc', 0, cam + u, 2.15, back + 1.66, r, 1, r, '#c9ced6', { near: true, rx: Math.PI / 2 });
    f.put('disc', 0, cam + u, 2.15, back + 1.68, r * 0.35, 1, r * 0.35, DARK, { near: true, rx: Math.PI / 2 });
  }
  for (const [e, color] of [[-0.24, '#c4323f'], [-0.08, '#2f6f73']]) {
    const u = nw * e;
    for (const k of [-0.62, 0.62]) f.put('slab', 0, u, 0.6, back + 1.4, 0.07, 0.95, 0.07, WOOD, { near: true, rz: k });
    f.put('slab', 0, u, 0.82, back + 1.4, 0.7, 0.08, 0.55, color, NEAR);
    f.put('slab', 0, u, 1.35, back + 1.14, 0.72, 0.3, 0.05, color, NEAR);
    for (const k of [-0.34, 0.34]) f.put('stick', 0, u + k, 1.15, back + 1.14, 0.05, 0.72, 0.05, WOOD, NEAR);
  }
  f.put('box', 0, -nw * 0.38, 0.6, back + 1.2, 1.4, 0.8, 0.8, WOOD);
  for (let i = 0; i < 4; i++) f.put('cyl', 0, -nw * 0.38 - 0.25, 1.05 + i * 0.11, back + 1.2, 0.7, 0.09, 0.7, i % 2 ? '#c9ced6' : '#8b929c', NEAR);
}

// Radio studio: the lamp, a wall of records, a mixing desk with a microphone and two speakers
function radioStudio(f, nw, h, b, back, signs) {
  f.put('slab', 0, 0, h - 0.95, back + 0.14, 2.4, 0.7, 0.16, DARK);
  f.sign(signs, 'ON AIR', '#ff2a4d', 2.2, 0.6, 0, 0, h - 0.95, back + 0.24);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const u = e * (nw * 0.17 + (i % 4) * 0.85);
      const y = 2.75 - Math.floor(i / 4) * 0.85;
      f.put('disc', 0, u, y, back + 0.1, 0.72, 1, 0.72, i === 5 ? GOLD : '#17161c', { near: true, rx: Math.PI / 2 });
      f.put('disc', 0, u, y, back + 0.12, 0.24, 1, 0.24, pick(GOODS, i * 0.14 + e * 0.07), { near: true, rx: Math.PI / 2 });
    }
    f.put('box', 0, e * nw * 0.44, 0.95, back + 1, 0.9, 1.5, 0.7, DARK);
    for (const [y, d] of [[0.75, 0.6], [1.35, 0.32]]) f.put('disc', 0, e * nw * 0.44, y, back + 1.37, d, 1, d, '#5b6070', { near: true, rx: Math.PI / 2 });
  }
  f.put('box', 0, 0, 0.62, back + 1.3, 4.6, 0.85, 0.9, tone(b.trim, 0.7));
  f.put('slab', 0, 0, 1.12, back + 1.35, 3.8, 0.12, 0.8, IRON, { rx: 0.22 });
  for (let i = 0; i < 14; i++) {
    f.put('nut', 0, -1.6 + i * 0.246, 1.24, back + 1.2, 0.1, 0.1, 0.1, i % 3 ? '#e5e7eb' : '#ff4d5e', NEAR);
    f.put('floor', 0, -1.6 + i * 0.246, 1.2, back + 1.5, 0.07, 1, 0.3, '#c9ced6', NEAR);
  }
  f.s.limb(f.cx + 1.6, 1.2, f.cz + f.d / 2 + back + 1.2, f.cx + 1.2, 2.3, f.cz + f.d / 2 + back + 1.4, 0.07, IRON, NEAR);
  f.put('egg', 0, 1.05, 2.22, back + 1.45, 0.24, 0.4, 0.24, '#c9ced6', NEAR);
  f.put('box', 0, -1.3, 0.55, back + 2.1, 0.6, 0.12, 0.55, b.neon, NEAR);
  f.put('slab', 0, -1.3, 0.95, back + 2.38, 0.6, 0.55, 0.1, b.neon, NEAR);
  f.put('stick', 0, -1.3, 0.34, back + 2.1, 0.09, 0.32, 0.09, IRON, NEAR);
}

const TRADES = { 'wi-kaufman': dispatch, 'pi-studio': filmOffice, 'ei-kenoffice': radioStudio };

function shopRoom(f, nw, h, b, signs) {
  const back = room(f, nw, 2.8, h, { posts: 4, frame: tone(b.trim, 0.7), back: '#ffe2ae', flank: tone(b.color, 0.8) });
  (TRADES[b.id] || shelves)(f, nw, h, b, back, signs);
  pottedPalm(f, 0, nw / 2 - 0.55, back + 0.8, 0.2, 0.8);
}

function cornerShop(f, b, signs) {
  const { s } = f;
  const H = b.h;
  const nw = Math.min(17, f.w - 8);
  const gh = 4.6;
  groundAround(f, nw, 2.8, gh, b.color);
  shopRoom(f, nw, gh - 0.55, b, signs);
  s.add('slab', 0, gh - 0.28, f.d / 2 - R - 0.1, nw + 0.4, 0.56, 0.2, b.trim);
  body(f, gh, H, b.color);
  for (let side = 0; side < 4; side++) {
    windowWall(f, side, { y0: gh + 0.3, y1: H - 0.8, color: b.color, band: tone(b.color, 0.9), bay: 4.2, pier: 1.9, sill: 1.1, head: 0.55, sills: true });
    const run = f.run(side);
    f.put('slab', side, 0, gh + 0.1, 0.02, run + 0.2, 0.34, 0.45, WHITE);
    if (side) {
      f.put('slab', side, 0, 0.45, -R + 0.08, run - 0.8, 0.9, 0.25, STONE);
      for (let u = -run / 2 + 3; side !== 2 && u < run / 2 - 2; u += 4.6) window(f, side, u, 2.5, 2.2, 2.2, { out: -R, trim: b.trim });
    }
  }
  for (const e of [-1, 1]) {
    for (let u = nw / 2 + 1.6; u < f.w / 2 - 1; u += 2.8) window(f, 0, e * u, 2.4, 1.5, 2.2, { out: -R, trim: b.trim });
  }
  awning(f, 0, 0, gh - 0.35, 0.02, nw + 0.6, 1.9, b.trim, WHITE);
  porchSteps(f, 5);
  cornice(f, H - 0.4, b.trim);
  parapet(f, H, b.color);
  neonRim(f, H + 1.33, b.neon, -0.16, 0.11);
  // a stepped gable over the middle of the front
  for (const [w, y, h] of [[9, H + 1.5, 0.8], [5.5, H + 2.2, 0.7], [2.6, H + 2.85, 0.6]]) f.put('slab', 0, 0, y, -0.25, w, h, 0.4, w < 6 ? b.trim : WHITE);
  f.put('disc', 0, 0, H + 2.2, -0.03, 1.2, 1, 1.2, b.neon, { kind: 'glow', rx: Math.PI / 2 });

  const w = Math.min(15.5, f.w - 2.5);
  const y = Math.min(H - 2.2, Math.abs(b.x) > 50 ? 10.5 : 9.2);
  f.put('slab', 0, 0, y, 0.16, w + 0.4, 2.9, 0.28, DARK);
  CROWNS[b.id]?.(f.s, b, f.w, f.d);
  f.sign(signs, b.sign, b.neon, w, 2.5, 0, 0, y, 0.33);
  bulbs(f, 0, 0, y + 1.55, 0.33, w);

  if (b.id === 'wi-cherry') {
    // the giant ice cream
    const z = f.d / 2 - 5;
    s.add('taper', 0, H + 2.7, z, 4.4, 5.2, 4.4, '#e2a35c', { rz: Math.PI });
    for (let i = 0; i < 4; i++) s.add('lmTube', 0, H + 1.1 + i * 1.1, z, 1.75 + i * 0.66, 0.16, 1.75 + i * 0.66, '#b97c3e');
    s.add('ball', 0, H + 6, z, 5, 4.4, 5, '#ff85b3');
    for (let i = 0; i < 9; i++) s.add('ball', Math.cos(i * 0.7) * 2.1, H + 5.1 + (i % 2) * 0.25, z + Math.sin(i * 0.7) * 2.1, 1.1, 1, 1.1, '#ff85b3', NEAR);
    s.add('ball', 0, H + 8.2, z, 3.4, 2.8, 3.4, '#fff1c9');
    for (let i = 0; i < 16; i++) s.add('stick', Math.cos(i * 2.4) * (0.5 + (i % 4) * 0.45), H + 8.9 - (i % 4) * 0.45, z + Math.sin(i * 2.4) * (0.5 + (i % 4) * 0.45) + 0.4, 0.1, 0.5, 0.1, pick(GOODS, i * 0.13), { near: true, rz: 1.2, ry: i });
    s.add('ball', 0, H + 10.2, z, 1.5, 1.4, 1.5, '#e11d48');
    s.limb(0, H + 10.8, z, 0.8, H + 12, z, 0.14, LEAF);
  } else if (b.id === 'pi-studio') {
    // sound stage roof with its ribs, a water tower and a clapper board
    s.add('cyl', 0, H, 0, f.w - 1.4, f.d - 1.4, f.w * 0.5, '#efe6d6', { rx: Math.PI / 2 });
    for (let z = -f.d / 2 + 1; z <= f.d / 2 - 0.8; z += 3.4) s.add('lmBow', 0, H + f.w * 0.13, z, f.w - 1.1, f.w * 0.26, 0.35, b.trim);
    // a film reel on the end of the sound stage
    const [reel, ry, at] = [f.w * 0.15, H + f.w * 0.15, -0.66];
    f.put('disc', 0, 1, ry, at, reel, 1, reel, DARK, { rx: Math.PI / 2 });
    f.put('lmHoop', 0, 1, ry, at + 0.04, reel, reel, 4, GOLD);
    for (let i = 0; i < 6; i++) f.put('disc', 0, 1 + Math.cos(i * 1.047) * reel * 0.29, ry + Math.sin(i * 1.047) * reel * 0.29, at + 0.04, reel * 0.23, 1, reel * 0.23, '#d9d0bf', { rx: Math.PI / 2 });
    for (const u of [-f.w * 0.3, -f.w * 0.19, f.w * 0.19, f.w * 0.3]) {
      const h = f.w * 0.25 * Math.sqrt(1 - (u / (f.w / 2 - 0.7)) ** 2) - 0.3;
      f.put('pane', 0, u, H + h / 2, at, 0.22, h, 1, b.trim);
    }
    f.put('slab', 0, -f.w / 2 + 3.2, H + 3.4, -0.5, 3.6, 2.6, 0.2, DARK);
    for (let i = 0; i < 5; i++) f.put('slab', 0, -f.w / 2 + 1.8 + i * 0.7, H + 4.95, -0.5, 0.45, 0.5, 0.24, i % 2 ? DARK : WHITE, { rz: 0.35 });
  }
}

// ---- malls ----

function mall(f, b, signs, out) {
  const { s } = f;
  const H = b.h;
  const gh = 6;
  const casino = b.id === 'pk-grand-casino';
  body(f, gh, H, casino ? '#5a1e5e' : b.color);
  body(f, 0, gh, tone(b.color, 0.86), 1.6);
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    // a casino has no office windows: tall lit arches between gold pilasters
    if (casino) gallery(f, side, gh + 0.4, H - 6, b.neon);
    else windowWall(f, side, { y0: gh + 0.4, y1: H - 1.2, color: b.color, band: tone(b.color, 0.9), bay: 5, pier: 1.3, sills: side === 0 });
    f.put('slab', side, 0, gh + 0.1, -0.06, run, 0.6, 0.6, WHITE);
    // arcade: columns carry the upper floors over a walk of shop windows
    const cols = Math.max(1, Math.round(run / 6));
    for (let i = 0; i <= cols; i++) column(f, side, Math.min(run / 2 - 0.5, Math.max(0.5 - run / 2, -run / 2 + (i * run) / cols)), -0.55, 0, gh - 0.1, 0.32);
    for (let i = 0; i < cols; i++) {
      const u = -run / 2 + ((i + 0.5) * run) / cols;
      const w = run / cols - 1.4;
      if (side === 0 && Math.abs(u) < 7) continue;
      const v = rnd(i + side, b.z);
      f.put('pane', side, u, 2.3, -1.55, w, 3.4, 1, '#ffdf9e', glass(0.5));
      for (const e of [-1, 0, 1]) f.put('slab', side, u + e * w / 2, 2.3, -1.5, 0.12, 3.4, 0.12, b.trim);
      f.put('slab', side, u, 4.55, -1.45, w + 0.4, 0.9, 0.2, pick(GOODS, v));
      for (let n = 0; n < 3; n++) {
        f.put('box', side, u - w * 0.3 + n * w * 0.3, 1.1, -1.35, w * 0.2, 1.1, 0.3, WHITE, NEAR);
        f.put(n % 2 ? 'egg' : 'box', side, u - w * 0.3 + n * w * 0.3, 2, -1.35, 0.55, 0.6, 0.4, pick(GOODS, v + n * 0.31), NEAR);
      }
      awning(f, side, u, 4.15, -1.5, w + 0.6, 1.2, pick(GOODS, v + 0.4), WHITE);
    }
  }
  // the great arched entrance
  f.put('lmArch', 0, 0, 4.9, -1.5, 10, 4.2, 1, '#bfeaf2', glass(0.7));
  f.put('slab', 0, 0, 1.4, -1.55, 10, 2.8, 0.1, '#7fc3d3', glass(0.6));
  f.put('lmBow', 0, 0, 5.4, -1.3, 12, 5.2, 0.5, b.trim);
  for (let n = 0; n <= 6; n++) {
    const a = (n / 6) * Math.PI;
    s.limb(0, 2.8, f.d / 2 - 1.4, Math.cos(a) * 4.9, 2.8 + Math.sin(a) * 4.1, f.d / 2 - 1.4, 0.12, WHITE);
  }
  for (const u of [-3.2, 0, 3.2]) doubleDoor(f, 0, u, -1.46, 0.2, 2.4, 2.6, '#2f6f7d', GOLD);
  for (const e of [-1, 1]) pottedPalm(f, 0, e * 6, -0.4, 0, 1.4);

  cornice(f, H - 0.6, b.trim);
  parapet(f, H, casino ? '#5a1e5e' : b.color, 1.3);
  neonRim(f, H + 1.55, b.neon, -0.16, 0.14);
  // both stand near the front edge: set back in the middle they cannot be seen from the street
  if (casino) diamond(s, b, H, f.d / 2 - 11);
  else {
    atrium(f, b, gh, H);
    if (b.id !== 'ei-washmall') mallRoof(s, b, H, f.d); // its roof has the flamingo and a billboard
  }
  const w = casino ? 20 : 18;
  CROWNS[b.id]?.(s, b, f.w, f.d);
  const proud = casino ? 0.42 : 0.16; // clear of the casino's pilasters
  f.put('slab', 0, 0, H - 3.6, proud, w + 0.5, 3.2, 0.3, DARK);
  f.sign(signs, b.sign, b.neon, w, 2.8, 0, 0, H - 3.6, proud + 0.18);
  bulbs(f, 0, 0, H - 1.85, proud + 0.18, w);
  if (casino) casinoFront(f, b, 5, H - 6);
}

// Tall arched windows between gold pilasters, under a solid attic that carries the name
function gallery(f, side, y0, y1, neon) {
  const run = f.run(side);
  const n = Math.max(2, Math.round(run / 7));
  const bay = run / n;
  const h = y1 - y0 - 5;
  for (let i = 0; i <= n; i++) {
    const u = Math.max(0.6 - run / 2, Math.min(run / 2 - 0.6, -run / 2 + i * bay));
    f.put('slab', side, u, (y0 + y1 + 5) / 2, 0, 1.1, y1 - y0 + 5, 0.6, GOLD);
    f.put('slab', side, u, (y0 + y1) / 2, 0.34, 0.2, y1 - y0, 0.08, neon, GLOW);
  }
  for (let i = 0; i < n; i++) {
    const u = -run / 2 + (i + 0.5) * bay;
    const w = bay - 2.4;
    f.put('pane', side, u, y0 + 1 + h / 2, 0.02, w, h, 1, '#6a4fa8', glass(0.9));
    f.put('lmArch', side, u, y0 + 1 + h + w / 4, 0.02, w, w / 2, 1, '#6a4fa8', glass(0.9));
    f.put('lmBow', side, u, y0 + 1 + h + w * 0.3, 0.08, w * 1.25, w * 0.62, 0.3, neon);
    for (let y = y0 + 4; y < y0 + h; y += 3.4) f.put('pane', side, u, y, 0.06, w, 0.22, 1, GOLD);
    f.put('pane', side, u, y0 + 1 + h / 2, 0.07, 0.14, h, 1, GOLD, NEAR);
    f.put('slab', side, u, y0 + 0.9, 0.2, w + 0.8, 0.3, 0.5, GOLD);
  }
}

// The glass heart of a mall: a curtain of panes up the middle of the front under a great arch
function atrium(f, b, gh, H) {
  const w = 14;
  f.put('pane', 0, 0, (gh + H) / 2, 0.06, w, H - gh, 1, '#7fc9de', glass(0.75));
  for (let i = 0; i <= 6; i++) f.put('slab', 0, -w / 2 + (i * w) / 6, (gh + H) / 2, 0.14, 0.24, H - gh, 0.2, WHITE);
  for (let y = gh + 3.6; y < H - 1; y += 3.6) f.put('slab', 0, 0, y, 0.12, w, 0.2, 0.16, WHITE);
  for (const e of [-1, 1]) f.put('slab', 0, e * (w / 2 + 0.6), (gh + H) / 2 + 1, 0.12, 1.1, H - gh + 2, 0.5, b.trim);
  f.put('lmArch', 0, 0, H + 3.9, 0.06, w, 5.4, 1, '#7fc9de', glass(0.75));
  f.put('lmArch', 0, 0, H + 3.9, -0.12, w, 5.4, 1, '#7fc9de', { ry: Math.PI, kind: 'glass', lit: 0.4 });
  f.put('lmBow', 0, 0, H + 4.2, 0.1, w + 1.8, 6.6, 0.5, WHITE);
  for (let a = 1; a < 6; a++) {
    const t = (a / 6) * Math.PI;
    f.s.limb(f.cx, H + 1.4, f.cz + f.d / 2 + 0.16, f.cx + Math.cos(t) * 6.8, H + 1.4 + Math.sin(t) * 5.2, f.cz + f.d / 2 + 0.16, 0.2, WHITE);
  }
  neonRim(walls(f.s, w + 1.4, 0.2, f.cx, f.cz + f.d / 2), H + 1.2, b.neon, 0.1, 0.12);
}

function mallRoof(s, b, H, d) {
  if (b.id === 'wi-west-mall') {
    // a glass pyramid
    const z = d / 2 - 12;
    s.add('slab', 0, H + 0.5, z, 22, 1, 22, WHITE);
    s.add('hip', 0, H + 9, z, 21, 16, 21, '#57c4e0', glass(0.6));
    for (const e of [-1, 1]) for (const g of [-1, 1]) s.limb(e * 10.5, H + 1, z + g * 10.5, e * 4.6, H + 17, z, 0.45, WHITE);
    s.limb(-4.6, H + 17, z, 4.6, H + 17, z, 0.6, b.neon, GLOW);
  } else if (b.id === 'nb-bay-plaza') {
    // three coral domes
    for (const [x, k] of [[-13, 0.9], [0, 1.35], [13, 0.9]]) {
      const z = d / 2 - 9;
      s.add('cyl', x, H + 2.2 * k, z, 10 * k, 4.4 * k, 10 * k, WHITE);
      s.add('cyl', x, H + 2.2 * k, z, 10.2 * k, 2 * k, 10.2 * k, '#57c4e0', glass(0.8));
      s.add('dome', x, H + 4.4 * k, z, 10.6 * k, 10.6 * k, 10.6 * k, '#ff8f7a');
      s.add('lmTube', x, H + 4.5 * k, z, 10.9 * k, 0.3, 10.9 * k, b.neon, GLOW);
      s.add('stick', x, H + 9.7 * k + 1.5, z, 0.24, 3, 0.24, GOLD);
      s.add('nut', x, H + 9.7 * k + 3.4, z, 0.8, 1, 0.8, '#ffd84d', GLOW);
    }
  } else {
    // barrel skylight with its ribs, running from front to back
    const span = 13;
    s.add('cyl', 0, H, 0, span, d - 4, span * 0.9, '#57c4e0', { rx: Math.PI / 2, kind: 'glass', lit: 0.5 });
    for (let z = -d / 2 + 2; z <= d / 2 - 1.9; z += 4) s.add('lmBow', 0, H + span / 4, z, span * 1.06, span / 2, 0.3, WHITE);
    s.add('slab', 0, H + span * 0.46, 0, 0.3, 0.2, d - 4, WHITE);
  }
}

// The casino wears a giant cut stone
function diamond(s, b, H, z) {
  s.add('cyl', 0, H + 2, z, 18, 4, 18, '#5a1e5e');
  s.add('lmTube', 0, H + 4.1, z, 18.4, 0.5, 18.4, GOLD, GLOW);
  // painted, not glazed: glass goes dull by day and the stone should shine
  s.add('taper', 0, H + 10, z, 25, 12, 25, '#ff6fae', { rz: Math.PI });
  s.add('taper', 0, H + 19.5, z, 25, 7, 25, '#ffc2e0');
  for (let n = 0; n < 12; n++) {
    const [x, c] = [Math.sin(n * 0.524), Math.cos(n * 0.524)];
    s.limb(x * 7.1, H + 4, z + c * 7.1, x * 12.65, H + 16, z + c * 12.65, 0.4, WHITE, GLOW);
    s.limb(x * 12.65, H + 16, z + c * 12.65, x * 7.1, H + 23, z + c * 7.1, 0.4, WHITE, GLOW);
  }
  s.add('lmTube', 0, H + 16, z, 25.5, 0.6, 25.5, b.neon, GLOW);
  s.add('lmTube', 0, H + 23, z, 14.4, 0.5, 14.4, b.neon, GLOW);
  s.add('stick', 0, H + 25.5, z, 0.4, 5, 0.4, GOLD);
  s.add('nut', 0, H + 28.6, z, 1.8, 2.4, 1.8, '#ffd84d', GLOW);
}

// Porch roof on columns, rows of bulbs and spouting bowls: the front of a casino
function casinoFront(f, b, bay, top) {
  const cols = Math.round(f.w / bay);
  for (let i = 0; i <= cols; i += 2) {
    const u = Math.max(0.6 - f.w / 2, Math.min(f.w / 2 - 0.6, -f.w / 2 + (i * f.w) / cols));
    for (let y = 7.8; y < top; y += 0.9) f.put('nut', 0, u, y, 0.14, 0.22, 0.22, 0.22, i % 4 ? b.neon : '#ffe2a0', NEAR_GLOW);
  }
  f.put('slab', 0, 0, 6.3, 2.2, 17, 0.9, 4.6, '#5a1e5e');
  f.put('slab', 0, 0, 6.85, 2.2, 17.4, 0.22, 5, GOLD);
  for (const y of [6.0, 6.6]) bulbs(f, 0, 0, y, 4.55, 16.8, '#ffe2a0', 0.45);
  for (const e of [-1, 1]) {
    for (const u of [4, 8]) column(f, 0, e * u, 4.1, 0, 5.85, 0.3, GOLD);
    f.put('cyl', 0, e * 11.5, 0.35, 3, 3.4, 0.7, 3.4, STONE);
    f.put('disc', 0, e * 11.5, 0.74, 3, 2.9, 1, 2.9, '#39d6e6', GLOW);
    f.put('taper', 0, e * 11.5, 1.3, 3, 0.8, 1.2, 0.8, STONE);
    f.put('cyl', 0, e * 11.5, 1.95, 3, 1.5, 0.24, 1.5, STONE);
    for (let n = 0; n < 8; n++) f.put('nut', 0, e * 11.5 + Math.cos(n * 0.785) * 0.7, 2.2 - (n % 2) * 0.3, 3 + Math.sin(n * 0.785) * 0.7, 0.18, 0.4, 0.18, '#d8fbff', NEAR_GLOW);
  }
}

// ---- police ----

function station(f, b, signs, out) {
  const { s } = f;
  const H = b.h;
  const white = b.color;
  const green = b.id === 'wi-baxter-hq' || b.id === 'sk-naval-hq' ? '#3f4a33' : '#1c7c54';
  body(f, 0, H, white);
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    f.put('slab', side, 0, 0.5, -0.1, run + 0.2, 1, 0.5, STONE);
    f.put('slab', side, 0, 3, -R / 2, run, 4.2, R, green);
    f.put('slab', side, 0, 5.3, 0.04, run + 0.2, 0.4, 0.5, WHITE);
    windowWall(f, side, { y0: 5.5, y1: H - 3.6, color: white, band: tone(white, 0.93), bay: 3.8, pier: 1.3, glassColor: '#33567a', frame: IRON, sills: true, curtains: false });
    f.put('slab', side, 0, H - 2.2, -R / 2, run, 2.8, R, green);
    // barred windows of the ground floor, clear of the doors and the garage
    for (let u = -run / 2 + 2.6; u < run / 2 - 2; u += 3.8) {
      if ((side === 0 && Math.abs(u) < 8) || (side === 1 && u > -2) || (side === 2 && Math.abs(u) < 2.5)) continue;
      window(f, side, u, 2.9, 1.8, 2, { trim: WHITE, lit: 0.6 });
      for (let n = -3; n <= 3; n++) f.put('stick', side, u + n * 0.25, 2.9, 0.17, 0.06, 2, 0.06, IRON, NEAR);
    }
  }
  // columns and a gable round the front doors, up a few steps
  porchSteps(f, 11);
  f.put('slab', 0, 0, 2.9, -0.05, 9, 5, 0.3, WHITE);
  for (const u of [-1.5, 1.5]) doubleDoor(f, 0, u, 0.1, 0.3, 2.5, 3.2, '#173f30', GOLD);
  for (const u of [-4, 4]) column(f, 0, u, 1.1, 0.25, 5.6, 0.36);
  f.put('slab', 0, 0, 5.95, 0.8, 9.6, 0.7, 1.6, WHITE);
  f.put('gable', 0, 0, 7.05, 0.8, 1.5, 1.5, 9.8, WHITE, { ry: -Math.PI / 2 });
  f.put('disc', 0, 0, 6.9, 1.6, 0.9, 1, 0.9, green, { rx: Math.PI / 2 });
  for (const e of [-1, 1]) {
    f.put('slab', 0, e * 5.3, 3.4, 0.2, 0.22, 0.8, 0.4, IRON, NEAR);
    f.put('box', 0, e * 5.3, 4, 0.35, 0.45, 0.6, 0.45, '#5cc0ff', GLOW);
  }
  if (b.id === 'wi-baxter-hq') {
    // radar dome
    const [x, z] = [f.w / 2 - 7, -f.d / 2 + 7];
    s.add('cyl', x, H + 2, z, 6, 4, 6, STEEL);
    s.add('ball', x, H + 7.5, z, 9.5, 9.5, 9.5, '#f4f6f8');
    for (const y of [6, 9]) s.add('lmHoop', x, H + y, z, 9.4, 9.4, 3, '#9aa3ab', { rx: Math.PI / 2 });
  } else if (b.id === 'sk-naval-hq') {
    // signal mast with its yard and flags
    const x = f.w / 2 - 5;
    s.add('stick', x, H + 9, 0, 0.45, 18, 0.45, WHITE);
    s.add('slab', x, H + 13, 0, 9, 0.22, 0.22, WHITE);
    for (const [i, color] of ['#d2414f', '#ffd84d', '#2f7fb8', '#ffffff'].entries()) s.add('slab', x - 3.6 + i * 2.4, H + 11.8, 0, 1.4, 1.9, 0.08, color);
    s.add('cyl', x, H + 15.5, 0, 2.6, 0.3, 2.6, DARK);
  }
  // garage doors of the patrol bay
  for (const u of [3, 7.4]) {
    f.put('slab', 1, u, 2, 0.04, 3.8, 3.9, 0.12, '#dfe5ea');
    for (let y = 0.5; y < 3.9; y += 0.55) f.put('slab', 1, u, y, 0.12, 3.8, 0.07, 0.05, '#9aa3ab', NEAR);
    f.put('slab', 1, u, 4.15, 0.14, 4.2, 0.3, 0.3, WHITE);
  }
  cornice(f, H - 0.45, green);
  parapet(f, H, white);
  if (b.id !== 'wi-baxter-hq' && b.id !== 'sk-naval-hq') {
    // a patrol car's light bar, as long as a bus: it says police from any distance
    f.put('slab', 0, 0, H + 1.6, -0.3, 13, 0.5, 1.6, DARK);
    for (let i = 0; i < 6; i++) f.put('box', 0, -5.25 + i * 2.1, H + 2.55, -0.3, 1.9, 1.4, 1.4, i < 3 ? '#ff3d4f' : '#2f7bff', GLOW);
  }
  // crest and name
  const label = b.id === 'wi-vcpd' ? 'SPD HEADQUARTERS' : b.sign;
  const y = 13.8;
  if (H > 19) {
    // a shield: a square top over a point
    for (const [w, h, out, color] of [[5.2, 3.4, 0.1, GOLD], [4.4, 3, 0.15, green]]) {
      f.put('slab', 0, 0, y + 0.9, out - 0.05, w, h, 0.12, color);
      f.put('gable', 0, 0, y + 0.9 - h / 2 - w * 0.2, out - 0.05, 0.12, w * 0.4, w, color, { ry: -Math.PI / 2, rz: Math.PI });
    }
    f.sign(signs, { 'wi-baxter-hq': 'FC', 'sk-naval-hq': 'NAVY' }[b.id] || 'SPD', '#ffd84d', 4, 1.8, 0, 0, y + 0.9, 0.2, { bg: green });
  }
  const w = Math.min(18, f.w - 4);
  f.sign(signs, label, '#22c55e', w, 2.6, 0, 0, H - 2.2, 0.08, { bg: '#0a261a' });
  // helipad with its H, and the radio mast with a warning lamp
  s.add('cyl', 0, H + 0.12, 0, 14, 0.16, 14, '#4a4f58');
  s.add('lmHoop', 0, H + 0.24, 0, 12, 12, 0.6, '#f4d03f', { rx: Math.PI / 2 });
  for (const x of [-2.2, 2.2]) s.add('slab', x, H + 0.24, 0, 1, 0.06, 6.4, WHITE);
  s.add('slab', 0, H + 0.24, 0, 3.6, 0.06, 1.1, WHITE);
  const mx = -f.w / 2 + 3.2;
  const mz = -f.d / 2 + 3.2;
  s.add('stick', mx, H + 3.25, mz, 0.34, 6.5, 0.34, IRON);
  for (let i = 1; i < 4; i++) s.add('slab', mx, H + i * 1.6, mz, 1.6 - i * 0.25, 0.09, 0.09, IRON);
  s.add('cone', mx + 0.7, H + 3.6, mz, 1.3, 0.34, 1.3, WHITE, { rz: -Math.PI / 2 });
  out.beacons.push({ x: s.x + mx * s.cos + mz * s.sin, y: H + 6.7, z: s.z - mx * s.sin + mz * s.cos, phase: 0.6, radius: 0.42 });
}

// ---- the palace on Orchid Key ----

function mansion(f, b, signs, out) {
  const { s } = f;
  const resort = b.id === 'kv-resort';
  const marble = resort ? '#eefaf6' : '#fbf5ea';
  const coral = resort ? '#ffe0a3' : '#ffd4c7';
  const tile = resort ? '#2f9aa0' : TILE;
  const paint = '#2f6f73';
  const main = walls(s, 24, 26, 0, -0.5);
  body(main, 0, 20, marble, 0);
  for (const side of [1, 2, 3]) {
    const run = main.run(side);
    for (let u = -run / 2 + 2.6; u < run / 2 - 1.5; u += 4.6) {
      for (const [y, h] of [[3.4, 3], [9, 2.8], [15.4, 2.6]]) {
        if (side !== 2 && y < 14) continue; // the wings stand against the sides
        window(main, side, u, y, 2, h, { arched: y > 10, shutters: side === 2 && y < 10 ? paint : null });
      }
    }
    main.put('slab', side, 0, 6.3, 0.1, run, 0.34, 0.3, WHITE);
  }
  for (const e of [-1, 1]) {
    for (const y of [4.2, 10.4, 15.4]) window(main, 0, e * 10.2, y, 1.7, y > 14 ? 2.4 : 3.2, { arched: true });
    window(main, 0, e * 6.4, 4.8, 2, 3.4, { arched: true, lit: 0.9 });
    window(main, 0, e * 6.4, 11, 1.9, 3, { lit: 0.9 });
  }

  for (const e of [-1, 1]) {
    const wing = walls(s, 12.2, 22, e * 17.8, -0.4);
    body(wing, 0, 14.5, coral, 0);
    for (const side of [0, 2, e > 0 ? 1 : 3]) {
      const run = wing.run(side);
      const n = Math.max(2, Math.round(run / 5));
      for (let i = 0; i < n; i++) {
        const u = -run / 2 + ((i + 0.5) * run) / n;
        window(wing, side, u, 4.2, 2.1, 3, { arched: true, lit: side ? null : 0.9 });
        window(wing, side, u, 10.4, 2, 2.6, { shutters: paint, flowers: side === 0 });
      }
      wing.put('slab', side, 0, 7.4, 0.12, run + 0.2, 0.3, 0.3, marble);
      wing.put('slab', side, 0, 0.4, 0.1, run + 0.2, 0.8, 0.25, STONE);
      wing.put('slab', side, 0, 14.4, 0.3, run + 1, 0.4, 0.9, marble);
    }
    // terracotta roof with a ridge, and a chimney
    s.add('hip', e * 17.8, 16.8, -0.4, 13.6, 4.4, 23.6, tile);
    s.add('slab', e * 17.8, 19, -0.4, 6.2, 0.34, 0.5, tone(tile, 0.8));
    s.add('box', e * 19.5, 18.4, -6, 1.3, 3, 1.3, coral);
    s.add('box', e * 19.5, 20, -6, 1.7, 0.35, 1.7, marble);
  }

  // main roof: a tiled band, then a railed flat top with the landing pad
  for (let side = 0; side < 4; side++) {
    const run = main.run(side);
    main.put('slab', side, 0, 20.1, 0.4, run + 1.4, 0.4, 1, marble);
    main.put('slab', side, 0, 20.75, 0.15, run + 1, 0.9, 0.9, tile);
    railing(main, side, 0, 21.2, -0.15, run - 0.4, marble, 0.8);
    for (let u = -run / 2 + 0.2; u <= run / 2; u += run / 4) main.put('box', side, u, 21.9, -0.15, 0.5, 1.5, 0.5, marble);
    for (let u = -run / 2 + 0.2; u <= run / 2; u += run / 4) main.put('blob', side, u, 22.95, -0.15, 0.6, 0.6, 0.6, marble, NEAR);
  }
  s.add('floor', 0, 21.22, -0.5, 24.6, 1, 26.6, ROOF);
  s.add('cyl', 0, 21.34, -1.8, 14, 0.16, 14, '#4a4f58');
  s.add('lmHoop', 0, 21.46, -1.8, 12, 12, 0.6, '#f4d03f', { rx: Math.PI / 2 });
  for (const x of [-2.2, 2.2]) s.add('slab', x, 21.46, -1.8, 1, 0.06, 6.4, WHITE);
  s.add('slab', 0, 21.46, -1.8, 3.6, 0.06, 1.1, WHITE);

  // the south portico: deck, six fluted columns, entablature, gable
  const front = walls(s, 24, 30);
  s.add('slab', 0, 1, 13, 19, 2, 3.8, marble);
  s.add('slab', 0, 2.04, 13, 19.4, 0.16, 4.2, STONE);
  for (const x of [-8, -4.8, -1.6, 1.6, 4.8, 8]) {
    column(front, 0, x, -0.8, 2.1, 17.4, 0.52, marble);
    for (let n = 0; n < 8; n++) {
      const a = n * 0.785;
      s.add('slab', x + Math.sin(a) * 0.53, 9.8, 14.2 + Math.cos(a) * 0.53, 0.09, 13.4, 0.05, '#e6dccb', { ry: a, near: true });
    }
  }
  s.add('slab', 0, 17.75, 13.6, 20.4, 0.7, 4.2, marble);
  s.add('slab', 0, 18.45, 13.6, 20, 0.8, 3.9, '#f3e9d8');
  s.add('slab', 0, 19, 13.6, 20.8, 0.34, 4.5, marble);
  for (let x = -9.6; x <= 9.7; x += 1.2) s.add('slab', x, 18.95, 15.7, 0.4, 0.26, 0.5, marble, NEAR);
  s.add('gable', 0, 21.5, 13.6, 3.6, 4.6, 21.2, marble, { ry: -Math.PI / 2 });
  for (const e of [-1, 1]) s.limb(e * 10.8, 19.3, 15.5, 0, 24, 15.5, 0.42, '#e6dccb');
  s.add('disc', 0, 20.9, 15.45, 2.2, 1, 2.2, GLASS, { kind: 'glass', lit: 0.9, rx: Math.PI / 2 });
  s.add('lmHoop', 0, 20.9, 15.5, 2.3, 2.3, 8, GOLD);
  // double doors, fanlight and the upper balcony
  for (const e of [-1.2, 1.2]) doubleDoor(front, 0, e, -2.48, 2.1, 2.2, 4.6, '#6a3b25', GOLD);
  front.put('lmArch', 0, 0, 8.1, -2.45, 4.8, 2.2, 1, '#ffe2a8', glass(0.9));
  front.put('lmBow', 0, 0, 8.3, -2.35, 5.8, 2.6, 0.35, GOLD);
  s.add('slab', 0, 9.9, 13.2, 7.6, 0.3, 1.5, marble);
  railing(front, 0, 0, 10, -1.2, 7.4, GOLD, 0.35);
  for (const e of [-1, 0, 1]) window(front, 0, e * 2.2, 12.6, 1.6, 4, { arched: true, out: -2.5, lit: 0.9 });
  for (const e of [-3.6, 3.6]) {
    front.put('slab', 0, e, 4.8, -2.3, 0.34, 0.9, 0.3, IRON, NEAR);
    front.put('box', 0, e, 5.6, -2.15, 0.45, 0.7, 0.45, '#ffe2a8', GLOW);
  }
  // twin staircases with balustrades
  for (const e of [-1, 1]) {
    for (let i = 0; i < 5; i++) s.add('slab', e * (5.6 + i * 0.28), 1.8 - i * 0.4, 15 + i * 0.72, 4.4, 0.4, 0.82, i % 2 ? marble : STONE);
    for (const x of [-2.2, 2.2]) {
      s.limb(e * 5.6 + x, 3, 14.8, e * 6.9 + x, 1.1, 18.2, 0.22, marble);
      for (let i = 0; i < 6; i++) s.add('stick', e * (5.6 + i * 0.26) + x, 2.5 - i * 0.38, 14.9 + i * 0.66, 0.16, 1, 0.16, marble, NEAR);
      s.add('box', e * 6.9 + x, 0.65, 18.3, 0.55, 1.3, 0.55, marble);
      s.add('ball', e * 6.9 + x, 1.55, 18.3, 0.6, 0.6, 0.6, marble, NEAR);
    }
  }
  // courtyard fountain; the jet itself is the world's, so it can move
  s.add('cyl', 0, 0.26, 18, 5.7, 0.52, 5.7, marble);
  s.add('cyl', 0, 0.56, 18, 5.9, 0.12, 5.9, STONE);
  s.add('disc', 0, 0.63, 18, 4.9, 1, 4.9, '#22e5e0', GLOW);
  s.add('taper', 0, 1.2, 18, 1.4, 1.3, 1.4, marble);
  s.add('cyl', 0, 1.95, 18, 2.5, 0.34, 2.5, marble);
  s.add('disc', 0, 2.14, 18, 2.2, 1, 2.2, '#22e5e0', GLOW);
  for (let n = 0; n < 10; n++) s.add('nut', Math.cos(n * 0.63) * 1.3, 1.5 - (n % 2) * 0.4, 18 + Math.sin(n * 0.63) * 1.3, 0.14, 0.5, 0.14, '#d8fbff', NEAR_GLOW);
  out.jets.push({ x: s.x, y: 2.9, z: s.z + 18 });
  front.sign(signs, b.sign, b.neon, 14, 1.9, 0, 0, 18.1, 0.86, { bg: '#1f102b' });
}

// ---- villas ----

function villa(f, b) {
  const { s } = f;
  const H = b.h;
  const paint = pick(['#2f6f73', '#a63d40', '#31506e'], rnd(b.x, b.z));
  const wallColor = b.color;
  body(f, 0, H, wallColor, 0);
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    f.put('slab', side, 0, 0.45, 0.06, run + 0.2, 0.9, 0.2, STONE);
    f.put('slab', side, 0, 5.15, 0.08, run + 0.2, 0.26, 0.2, WHITE);
    f.put('slab', side, 0, H - 0.2, 0.3, run + 1, 0.3, 0.7, WHITE);
    f.put('slab', side, 0, H + 0.04, 0.55, run + 1.4, 0.18, 0.5, '#a54a30');
  }
  for (const u of [-9.6, -4, 4, 9.6]) {
    window(f, 0, u, 2.7, 1.7, 2.3, { shutters: Math.abs(u) > 6 ? paint : null, arched: Math.abs(u) < 6 });
    window(f, 0, u, 7.8, 1.7, 2.3, { shutters: paint, flowers: true });
    window(f, 2, u, 2.7, 1.7, 2.3, { shutters: paint });
    window(f, 2, u, 7.8, 1.7, 2.3, { shutters: paint, flowers: true });
  }
  for (const side of [1, 3]) {
    for (const u of [-5.4, 1.4]) {
      window(f, side, u, 2.7, 1.7, 2.3, {});
      window(f, side, u, 7.8, 1.7, 2.3, { shutters: paint });
    }
  }
  // the front door: arched, panelled, under a porch on four columns
  f.put('slab', 0, 0, 2.1, 0.04, 3.9, 4.2, 0.1, WHITE);
  doubleDoor(f, 0, 0, 0.12, 0.2, 2.5, 3.1, paint, STONE);
  f.put('lmArch', 0, 0, 3.95, 0.14, 2.5, 0.8, 1, '#ffe2a8', glass(0.9));
  f.put('lmBow', 0, 0, 4.0, 0.2, 3.1, 1.1, 0.16, b.trim);
  for (const e of [-2.3, 2.3]) {
    f.put('slab', 0, e, 2.6, 0.18, 0.16, 0.5, 0.3, IRON, NEAR);
    f.put('box', 0, e, 3.05, 0.34, 0.3, 0.45, 0.3, '#ffe2a8', GLOW);
  }
  f.put('slab', 0, 0, 0.24, 0.55, 4.6, 0.16, 1, STONE);
  f.put('floor', 0, 0, 0.34, 0.6, 1.8, 1, 0.7, '#8a3d3d', NEAR);
  for (const u of [-6.6, -2.1, 2.1, 6.6]) column(f, 0, u, 0.55, 0, 4.8, 0.24);
  // balcony over the porch, with a french door
  f.put('slab', 0, 0, 4.98, 0.5, 14, 0.34, 1.6, WHITE);
  f.put('slab', 0, 0, 4.75, 1.2, 14.2, 0.2, 0.18, b.trim);
  railing(f, 0, 0, 5.1, 1.2, 13.8, IRON, 0.34);
  for (const u of [-6.9, 6.9]) f.put('slab', 0, u, 6.12, 0.55, 0.09, 0.09, 1.3, IRON);
  doubleDoor(f, 0, 0, 0.02, 5.15, 2.2, 3, paint, WHITE);
  for (const u of [-5, 5]) {
    f.put('box', 0, u, 5.4, 0.7, 0.5, 0.5, 0.5, TILE, NEAR);
    f.put('clump', 0, u, 5.95, 0.7, 0.8, 0.8, 0.8, LEAF, NEAR);
  }
  // tiled hip roof with ridge tiles, a dormer and a chimney
  s.add('hip', 0, H + 2.4, 0, f.w + 1.2, 4.6, f.d + 1.2, TILE);
  s.add('slab', 0, H + 4.7, 0, (f.w + 1.2) * 0.46, 0.34, 0.55, '#a54a30');
  for (const e of [-1, 1]) for (const g of [-1, 1]) s.limb(e * (f.w / 2 + 0.6), H + 0.15, g * (f.d / 2 + 0.6), e * (f.w + 1.2) * 0.22, H + 4.7, 0, 0.34, '#a54a30');
  s.add('box', 0, H + 1.6, f.d * 0.3, 3, 2.6, 2.4, wallColor);
  s.add('gable', 0, H + 3.5, f.d * 0.3, 3.4, 1.2, 3.6, TILE, { ry: -Math.PI / 2 });
  window(walls(s, 3, 2.4, 0, f.d * 0.3), 0, 0, H + 2.2, 1.3, 0.9, {});
  s.add('box', f.w * 0.22, H + 2.6, -f.d * 0.16, 1.2, 4.2, 1.2, wallColor);
  s.add('box', f.w * 0.22, H + 4.9, -f.d * 0.16, 1.6, 0.35, 1.6, STONE);
  for (const x of [-0.3, 0.3]) s.add('lmTube', f.w * 0.22 + x, H + 5.3, -f.d * 0.16, 0.36, 0.6, 0.36, TILE, NEAR);

  // each of the estate's villas keeps its own skyline
  if (b.id === 'si-villa-nw') belvedere(s, b, wallColor, -f.w / 2 + 2.8, f.d / 2 - 2.8);
  else if (b.id === 'si-villa-ne') {
    s.add('cyl', 0, H + 5.6, 0, 6, 3.4, 6, wallColor);
    for (let n = 0; n < 8; n++) s.add('pane', Math.sin(n * 0.785) * 3.02, H + 5.9, Math.cos(n * 0.785) * 3.02, 1, 1.7, 1, '#ffdf9e', { ry: n * 0.785, kind: 'glass', lit: 0.9 });
    s.add('cyl', 0, H + 7.4, 0, 6.8, 0.35, 6.8, WHITE);
    s.add('dome', 0, H + 7.5, 0, 6.2, 5.4, 6.2, '#2f9e8f');
    s.add('stick', 0, H + 11, 0, 0.16, 1.8, 0.16, GOLD);
  } else if (b.id === 'si-villa-sw') belvedere(s, b, wallColor, f.w / 2 - 2.8, -f.d / 2 + 2.8);
  else if (b.id === 'si-villa-se') {
    for (const x of [-f.w / 2 + 4, f.w / 2 - 4]) {
      s.add('box', x, H + 2, f.d / 2 - 2.5, 6, 4, 4.4, wallColor);
      s.add('gable', x, H + 5.1, f.d / 2 - 2.5, 5, 2.4, 7, TILE, { ry: -Math.PI / 2 });
      window(walls(s, 6, 4.4, x, f.d / 2 - 2.5), 0, 0, H + 2.2, 1.8, 2, { arched: true });
    }
  } else if (b.id === 'pi-mansion') {
    for (const e of [-1, 1]) belvedere(s, b, wallColor, e * (f.w / 2 - 2.8), f.d / 2 - 2.8);
  }

  // the pool on the water side
  if (b.id.startsWith('si-')) {
    const pz = -(f.d / 2 + 4.8);
    s.add('slab', 0, 0.06, pz, 13.5, 0.14, 7.2, '#efe2c6');
    s.add('floor', 0, 0.15, pz, 10.8, 1, 5.2, '#1fc9d6', GLOW);
    for (const e of [-1, 1]) {
      s.add('slab', e * 5.55, 0.22, pz, 0.34, 0.18, 5.9, WHITE);
      s.add('slab', 0, 0.22, pz + e * 2.78, 11.4, 0.18, 0.34, WHITE);
    }
    for (let i = -4; i <= 4; i++) for (const e of [-1, 1]) s.add('floor', i * 1.2, 0.17, pz + e * 2.35, 0.6, 1, 0.3, '#0e7fa6', NEAR);
    for (const x of [3.9, 4.6]) {
      s.add('stick', x, 0.65, pz + 2.75, 0.08, 1, 0.08, '#cfd4da', NEAR);
      s.limb(x, 1.15, pz + 2.75, x, 0.2, pz + 1.9, 0.08, '#cfd4da', NEAR);
    }
    s.add('ball', -2.6, 0.5, pz - 0.8, 0.8, 0.8, 0.8, '#ff6f91', NEAR);
    s.add('slab', 2, 0.26, pz - 0.6, 1.7, 0.2, 0.9, '#ffd84d', { near: true, ry: 0.4 });
  }
}

// A square look-out tower with an arch on every side and a tiled point
function belvedere(s, b, color, x, z) {
  const H = b.h;
  s.add('box', x, H + 2.5, z, 5, 5, 5, color);
  s.add('slab', x, H + 5.1, z, 5.6, 0.3, 5.6, WHITE);
  for (const i of [-1, 1]) for (const j of [-1, 1]) s.add('box', x + i * 2, H + 6.7, z + j * 2, 0.8, 2.9, 0.8, color);
  for (let n = 0; n < 4; n++) {
    const a = n * 1.5708;
    s.add('lmBow', x + Math.sin(a) * 2.25, H + 7.5, z + Math.cos(a) * 2.25, 3.6, 1.6, 0.35, WHITE, { ry: a });
    s.add('slab', x + Math.sin(a) * 2.35, H + 5.8, z + Math.cos(a) * 2.35, 3.4, 0.16, 0.12, IRON, { ry: a });
  }
  s.add('slab', x, H + 8.45, z, 5.6, 0.4, 5.6, WHITE);
  s.add('hip', x, H + 10.1, z, 6.2, 2.9, 6.2, TILE);
  s.add('nut', x, H + 12, z, 0.6, 0.8, 0.6, GOLD);
  s.add('ball', x, H + 6.3, z, 0.8, 0.8, 0.8, '#ffe2a8', GLOW);
}

// ---- stadiums ----

function stadium(f, b, signs) {
  const { s } = f;
  const H = b.h;
  const rx = f.w / 2;
  const rz = f.d / 2;
  const blue = b.id === 'wi-speedway' ? '#c22f63' : '#0284c7';
  const white = '#edf2f7';
  const wall = H * 0.72;
  const oval = (y, h, k, color, opt, shape = 'lmTube') => s.add(shape, 0, y, 0, rx * 2 * k, h, rz * 2 * k, color, opt);
  oval(wall / 2, wall, 0.955, white);
  oval(0.6, 1.2, 0.985, STONE);
  oval(7.4, 0.9, 0.975, blue);
  oval(wall - 4.4, 2.2, 0.962, GLASS, glass(0.7));
  oval(H * 0.68 + 1.2, 1.4, 0.99, blue);
  oval(wall, 0.6, 1, WHITE);
  const n = 36;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const at = (k) => [Math.cos(a) * rx * k, Math.sin(a) * rz * k];
    const yaw = Math.atan2(Math.cos(a) / rx, Math.sin(a) / rz);
    const [px, pz] = at(0.962);
    if (Math.abs(Math.sin(a) - 1) > 0.06) {
      // an arched gate in every bay
      s.add('lmArch', px, 4.9, pz, 2.8, 1.5, 1, DARK, { ry: yaw });
      s.add('slab', px, 2.65, pz, 2.8, 3, 0.1, i % 3 ? DARK : '#ffdf9e', { ry: yaw, ...(i % 3 ? {} : { kind: 'glass', lit: 0.7 }) });
      s.add('lmBow', ...[px, 5.05, pz], 3.4, 1.8, 0.5, blue, { ry: yaw });
      for (let m = -1; m <= 1; m++) s.add('stick', px + Math.cos(yaw) * m * 0.7 + Math.sin(yaw) * 0.12, 2.3, pz - Math.sin(yaw) * m * 0.7 + Math.cos(yaw) * 0.12, 0.1, 3.4, 0.1, IRON, NEAR);
    }
    const a2 = (i / n) * Math.PI * 2;
    const yaw2 = Math.atan2(Math.cos(a2) / rx, Math.sin(a2) / rz);
    s.add('box', Math.cos(a2) * rx * 0.968, wall / 2, Math.sin(a2) * rz * 0.968, 0.85, wall, 1.1, i % 2 ? white : blue, { ry: yaw2 });
    for (let m = -1; m <= 1; m++) {
      const [wx, wz] = at(0.958);
      s.add('pane', wx + Math.cos(yaw) * m * 1.5 + Math.sin(yaw) * 0.07, 11, wz - Math.sin(yaw) * m * 1.5 + Math.cos(yaw) * 0.07, 0.8, 3.4, 1, GLASS, { ry: yaw, kind: 'glass', lit: (i + m) % 3 ? 0 : 0.8 });
    }
    // rim light
    const next = ((i + 1.5) / n) * Math.PI * 2;
    s.limb(Math.cos(a) * rx, H * 0.74, Math.sin(a) * rz, Math.cos(next) * rx, H * 0.74, Math.sin(next) * rz, 0.3, b.neon, GLOW);
  }
  if (b.id === 'wi-speedway') raceBowl(s, b, rx, rz, wall);
  else if (b.id === 'nb-sunset-dome') tents(s, b, rx, rz, wall);
  else {
    // domed roof with ribs and a lantern
  const rise = rx * 0.42;
  oval(wall, rise * 2, 0.95, '#f7fafc', {}, 'dome');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    let last = null;
    for (let j = 0; j <= 4; j++) {
      const t = (j / 4) * 1.42;
      const p = [Math.cos(a) * rx * 0.956 * Math.cos(t), wall + Math.sin(t) * rise * 1.005, Math.sin(a) * rz * 0.956 * Math.cos(t)];
      if (last) s.limb(...last, ...p, 0.55, blue);
      last = p;
    }
  }
  s.add('cyl', 0, wall + rise + 0.4, 0, 9, 1.2, 9, blue);
  s.add('cyl', 0, wall + rise + 1.3, 0, 7, 0.8, 7, GLASS, glass(0.9));
  s.add('dome', 0, wall + rise + 1.7, 0, 7.6, 3.6, 7.6, WHITE);
  s.add('stick', 0, wall + rise + 5, 0, 0.3, 4, 0.3, IRON);
  }
  // floodlight masts in the corners
  for (const e of [-1, 1]) {
    for (const g of [-1, 1]) {
      const x = e * rx * 0.86;
      const z = g * rz * 0.86;
      s.add('taper', x, (H + 8) / 2, z, 1.5, H + 8, 1.5, '#aab3bd');
      const yaw = Math.atan2(-x, -z);
      s.add('slab', x, H + 9, z, 6, 3.2, 0.5, IRON, { ry: yaw });
      for (let i = 0; i < 8; i++) {
        const u = -2.1 + (i % 4) * 1.4;
        s.add('slab', x + Math.cos(yaw) * u + Math.sin(yaw) * 0.32, H + 8.3 + Math.floor(i / 4) * 1.4, z - Math.sin(yaw) * u + Math.cos(yaw) * 0.32, 1, 0.9, 0.12, '#fff6cf', { ry: yaw, kind: 'glow' });
      }
    }
  }
  // the main gate: canopy, columns, ticket windows and turnstiles
  f.put('slab', 0, 0, 6.6, -0.2, 16, 0.8, 4.4, blue);
  f.put('slab', 0, 0, 7.15, -0.2, 16.4, 0.3, 4.8, WHITE);
  bulbs(f, 0, 0, 6.25, 2.05, 15.6);
  for (const u of [-7, -3, 3, 7]) column(f, 0, u, 1.4, 0, 6.2, 0.3);
  for (const u of [-4.6, 4.6]) {
    f.put('box', 0, u, 1.7, -0.9, 2.6, 3.4, 1.6, WHITE);
    f.put('pane', 0, u, 2.1, -0.08, 1.8, 1.1, 1, '#ffdf9e', glass(0.9));
    f.put('slab', 0, u, 1.45, 0.02, 2.1, 0.14, 0.36, GOLD);
  }
  for (let u = -1.8; u <= 1.8; u += 1.2) {
    f.put('box', 0, u, 0.55, -0.2, 0.28, 1.1, 1.1, '#aab3bd');
    f.put('slab', 0, u + 0.4, 0.9, -0.2, 0.6, 0.08, 0.08, IRON, NEAR);
  }
  f.put('slab', 0, 0, 13.5, 0.2, 18, 3.8, 0.5, DARK);
  f.sign(signs, b.sign, '#00f0ff', 17.5, 3.4, 0, 0, 13.5, 0.6, { bg: '#071b33' });
}

// Open to the sky: asphalt oval, infield, four tiers of seats, a chequered rim and the start lights
function raceBowl(s, b, rx, rz, wall) {
  s.add('disc', 0, wall + 0.12, 0, rx * 1.86, 1, rz * 1.86, '#4a4f58');
  s.add('disc', 0, wall + 0.16, 0, rx * 0.74, 1, rz * 0.74, '#4f9a45');
  const n = 36;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const yaw = Math.atan2(Math.cos(a) / rx, Math.sin(a) / rz);
    const chord = (k) => Math.hypot(Math.sin(a) * rx, Math.cos(a) * rz) * k * ((Math.PI * 2) / n) + 0.25;
    for (let t = 0; t < 4; t++) {
      const k = 0.74 + t * 0.065;
      const h = 1.2 + t * 1.5;
      s.add('slab', Math.cos(a) * rx * k, wall + h / 2, Math.sin(a) * rz * k, chord(k), h, Math.min(rx, rz) * 0.066, t % 2 ? '#f4efe2' : i % 3 ? '#c22f63' : '#00a7c4', { ry: yaw });
    }
    // the chequered rim, two rows of squares
    for (let row = 0; row < 2; row++) s.add('pane', Math.cos(a) * rx * 1.006, wall - 0.6 - row * 1.3, Math.sin(a) * rz * 1.006, chord(1), 1.3, 1, (i + row) % 2 ? DARK : WHITE, { ry: yaw });
    // red and white kerb round the infield
    s.add('floor', Math.cos(a) * rx * 0.39, wall + 0.2, Math.sin(a) * rz * 0.39, chord(0.39), 1, 1, i % 2 ? '#d2414f' : WHITE, { ry: yaw, near: true });
  }
  const z = rz * 0.56;
  for (const x of [-9, 9]) s.add('box', x, wall + 7, z, 1.1, 14, 1.1, IRON);
  s.add('slab', 0, wall + 13.4, z, 19, 2.6, 0.9, DARK);
  for (let i = -2; i <= 2; i++) s.add('ball', i * 3.2, wall + 13.4, z + 0.5, 1.7, 1.7, 0.8, i < 1 ? '#ff2a3d' : '#3dff7a', GLOW);
}

// Peaked fabric roofs on tall masts
function tents(s, b, rx, rz, wall) {
  s.add('disc', 0, wall + 0.14, 0, rx * 1.9, 1, rz * 1.9, '#d9d3ea');
  for (const [x, z, w, h, color] of [[0, 0, 1.05, 17, '#f7f3ff'], [-0.52, -0.52, 0.72, 10, '#c9a8ff'], [0.52, -0.52, 0.72, 10, '#7fe0ff'], [-0.52, 0.52, 0.72, 10, '#7fe0ff'], [0.52, 0.52, 0.72, 10, '#c9a8ff']]) {
    const [px, pz] = [x * rx, z * rz];
    s.add('cone', px, wall + h / 2, pz, rx * w, h, rz * w, color);
    s.add('lmTube', px, wall + 0.6, pz, rx * w * 0.97, 1.2, rz * w * 0.97, b.neon, GLOW);
    s.add('stick', px, wall + h + 2.5, pz, 0.5, 6, 0.5, IRON);
    s.add('nut', px, wall + h + 6, pz, 1.2, 1.5, 1.2, '#fff1a8', GLOW);
    if (x) s.limb(px, wall + h + 5, pz, x * 1.6 * rx, wall, z * 1.6 * rz * 0.9, 0.18, STEEL);
  }
}

// ---- towers ----

// Glass curtain wall: a pane per bay and floor between thin upright fins
// Each tower has its own skin, so the skyline is not one shape in eight colours
export const SKINS = {
  'wi-vcn': { mode: 'fins', glass: '#2f7f8f', frame: '#ff9cc6', bay: 3.6, edge: true },
  'wi-banco': { mode: 'piers', glass: '#5b4a3c', frame: '#e8d2a8', bay: 4.4, edge: false },
  'ei-bayshore-tower': { mode: 'ribbon', glass: '#3fa6c0', frame: '#f6f1e6' },
  'wi-fin-tower1': { mode: 'grid', glass: '#3a6f9e', frame: '#a9e6ee' },
  'wi-fin-tower2': { mode: 'fins', glass: '#333a5c', frame: '#d5dde6', bay: 5.2, edge: true },
  'wi-west-tower': { mode: 'ribbon', glass: '#9c6b40', frame: '#f2d6ab' },
  'pk-palm-tower': { mode: 'ribbon', glass: '#c79a36', frame: '#fff4d6', edge: true },
  'sk-coral-tower': { mode: 'piers', glass: '#2f7f86', frame: '#f2957f', bay: 3.8, edge: true },
  'nb-royal-casino': { mode: 'fins', glass: '#7a5a96', frame: '#f1c566', bay: 4, edge: true },
};

// grid: framed panes. fins: upright blades. ribbon: white decks round bands of glass.
// piers: a stone wall with tall windows cut into it.
function curtain(f, y0, y1, { mode = 'grid', glass: tint = '#4b7596', frame, bay = 4 }) {
  const floors = Math.max(1, Math.round((y1 - y0) / 3.7));
  const fh = (y1 - y0) / floors;
  const mid = (y0 + y1) / 2;
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    // ribbon and fin glass is cut in three, so that a floor does not light up all at once
    const cols = mode === 'grid' || mode === 'piers' ? Math.max(1, Math.round(run / bay)) : 3;
    const cw = run / cols;
    for (let j = 0; j < floors; j++) {
      const y = y0 + (j + 0.5) * fh;
      for (let i = 0; i < cols; i++) {
        const u = -run / 2 + (i + 0.5) * cw;
        const v = rnd(u + side * 13, y);
        f.put('pane', side, u, y, -R + 0.03, cw, fh, 1, v > 0.8 ? tone(tint, 1.25) : tint, glass(v < 0.42 ? 0.85 : 0));
        if (mode === 'grid') {
          f.put('pane', side, u, y - fh * 0.12, -R + 0.07, cw - 0.36, 0.08, 1, tone(frame, 1.3), NEAR);
          f.put('pane', side, u, y + fh * 0.1, -R + 0.07, 0.07, fh * 0.6, 1, tone(frame, 1.3), NEAR);
        }
      }
    }
    const at = (i, n, wide) => Math.min(run / 2 - wide / 2, Math.max(wide / 2 - run / 2, -run / 2 + (i * run) / n));
    const bays = Math.max(1, Math.round(run / bay));
    for (let j = 0; j <= floors; j++) {
      const y = y0 + j * fh;
      if (mode === 'ribbon') f.put('slab', side, 0, y, 0.02, run + 0.5, 0.7, 0.8, frame);
      else if (mode === 'piers') f.put('pane', side, 0, y, -0.1, run, 1.1, 1, tone(frame, 0.86));
      else f.put('pane', side, 0, y, -0.01, run, 0.34, 1, tone(frame, 0.8));
    }
    if (mode === 'ribbon') for (let i = 0; i <= bays * 2; i++) f.put('pane', side, at(i, bays * 2, 0.1), mid, -R + 0.08, 0.1, y1 - y0, 1, tone(frame, 0.75), NEAR);
    else for (let i = 0; i <= bays; i++) {
      if (mode === 'fins') f.put('slab', side, at(i, bays, 0.34), mid, 0.06, 0.34, y1 - y0, 0.9, frame);
      else if (mode === 'piers') f.put('slab', side, at(i, bays, 1.5), mid, -0.12, 1.5, y1 - y0, 0.5, frame);
      else f.put('pane', side, at(i, bays, 0.36), mid, 0.04, 0.36, y1 - y0, 1, frame);
    }
  }
}

function skyscraper(f, b, signs, out) {
  const { s } = f;
  const H = b.h;
  const lower = H * 0.68;
  const gh = 7.2;
  const casino = b.id === 'nb-royal-casino';
  const skin = SKINS[b.id] || { frame: tone(b.color, 1.35) };
  const { frame } = skin;
  const nw = Math.min(18, f.w - 12);
  groundAround(f, nw, 4, gh, tone(b.color, 0.7));
  const back = room(f, nw, 4, gh - 0.6, { posts: 5, floor: '#d9d4cc', back: '#f6e0b0', flank: '#8d7b6d', frame: '#c9d3dd' });
  s.add('slab', 0, gh - 0.3, f.d / 2 - R - 0.1, nw + 0.4, 0.6, 0.2, tone(b.color, 0.7));
  // lobby: long desk, guards' screens, palms and a sculpture
  f.put('box', 0, 0, 0.75, back + 1, 6, 1.1, 0.8, '#5b4636');
  f.put('slab', 0, 0, 1.34, back + 1, 6.4, 0.1, 1, '#efe8dc');
  for (const u of [-1.8, 0, 1.8]) f.put('slab', 0, u, 1.62, back + 0.8, 0.8, 0.5, 0.1, '#7fe0ff', NEAR_GLOW);
  for (let i = 0; i < 7; i++) f.put('slab', 0, -6 + i * 2, 3 + Math.sin(i * 1.4) * 0.8, back + 0.14, 0.34, 2.6, 0.08, i % 2 ? GOLD : b.neon, i % 2 ? NEAR : NEAR_GLOW);
  for (const e of [-1, 1]) pottedPalm(f, 0, e * (nw / 2 - 0.9), back + 1.4, 0.2, 1.5);
  // revolving door
  f.put('cyl', 0, 0, 3.15, 0.05, 3.2, 0.3, 3.2, GOLD);
  for (let n = 0; n < 4; n++) f.put('slab', 0, 0, 1.6, 0.05, 2.9, 2.8, 0.06, '#d8e6ee', { ry: n * 0.785 });
  f.put('slab', 0, 0, gh - 0.2, 1.1, nw + 2, 0.34, 2.4, frame);
  f.put('slab', 0, 0, gh - 0.42, 2.25, nw + 1.8, 0.1, 0.12, b.neon, GLOW);
  porchSteps(f, 8);
  if (b.id === 'wi-banco') {
    // a bank: six columns under a gable with a gold coin in it
    for (const e of [-1, 1]) for (const u of [2.6, 5.8, 9]) column(f, 0, e * u, 1.8, 0, gh - 0.4, 0.4, WHITE);
    f.put('slab', 0, 0, gh + 0.15, 1.1, nw + 3, 0.5, 2.6, WHITE);
    f.put('gable', 0, 0, gh + 2.2, 1.9, 0.9, 3.6, nw + 3, WHITE, { ry: -Math.PI / 2 });
    f.put('disc', 0, 0, gh + 1.8, 2.4, 2.2, 1, 2.2, GOLD, { rx: Math.PI / 2 });
    f.put('lmHoop', 0, 0, gh + 1.8, 2.45, 2.2, 2.2, 5, '#a8842c');
    for (const y of [-0.45, 0, 0.45]) f.put('slab', 0, 0, gh + 1.8 + y, 2.44, 1, 0.2, 0.06, '#a8842c');
  }

  body(f, gh, lower, tone(b.color, 0.6));
  curtain(f, gh, lower, skin);
  // ground floor of the other walls
  for (const side of [1, 2, 3]) {
    const run = f.run(side);
    for (let u = -run / 2 + 3; u < run / 2 - 2; u += 4.6) {
      if (side === 2 && Math.abs(u) < 7) continue;
      window(f, side, u, 3.6, 3, 4.6, { out: -R, trim: frame, lit: 0.7 });
    }
    f.put('slab', side, 0, gh + 0.05, -0.05, run + 0.3, 0.5, 0.6, frame);
  }
  const upper = walls(s, f.w * 0.8, f.d * 0.8);
  body(upper, lower, H, tone(b.color, 0.6));
  curtain(upper, lower + 0.4, H - 1, skin);
  // neon up the corners, each tower in its own colour at night
  for (const [t, y0, y1] of skin.edge ? [[f, gh, lower], [upper, lower, H]] : []) {
    for (const e of [-1, 1]) for (const g of [-1, 1]) s.add('slab', e * (t.w / 2 + 0.05), (y0 + y1) / 2, g * (t.d / 2 + 0.05), 0.22, y1 - y0, 0.22, b.neon, GLOW);
  }
  for (const e of [-1, 1]) for (const g of [-1, 1]) s.add('slab', e * (f.w / 2 - 0.55), lower / 2 + gh / 2, g * (f.d / 2 - 0.55), 1.1, lower - gh, 1.1, frame);
  parapet(f, lower, tone(b.color, 0.9), 0.9);
  neonRim(f, lower - 0.3, b.neon, 0.12, 0.18);
  cornice(upper, H - 0.5, frame, false);
  parapet(upper, H, frame, 1.2);
  neonRim(upper, H - 0.6, b.neon, 0.36, 0.3);
  // stepped crown with fins, unless the tower has its own
  const own = CROWNS[b.id];
  for (const [k, y0, h] of own ? [] : [[0.52, H, 3.4], [0.34, H + 3.4, 2.6]]) {
    const step = walls(s, f.w * k, f.d * k);
    body(step, y0, y0 + h, frame, 0);
    for (let side = 0; side < 4; side++) {
      for (let u = -step.run(side) / 2 + 1; u < step.run(side) / 2; u += 1.9) step.put('pane', side, u, y0 + h / 2, 0.03, 0.8, h - 0.8, 1, b.neon, GLOW);
    }
    neonRim(step, y0 + h + 0.05, WHITE, 0.08, 0.14);
  }
  if (own) own(s, b, f.w, f.d, out);
  else if (b.id === 'wi-banco') {
    s.add('cyl', 0, H + 6.1, 0, 12, 0.18, 12, '#4a4f58');
    s.add('lmHoop', 0, H + 6.24, 0, 10.4, 10.4, 0.6, '#f4d03f', { rx: Math.PI / 2 });
    for (const x of [-1.9, 1.9]) s.add('slab', x, H + 6.24, 0, 0.9, 0.06, 5.4, WHITE);
    s.add('slab', 0, H + 6.24, 0, 3, 0.06, 1, WHITE);
    for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) out.beacons.push({ x: b.x + x, y: H + 0.45, z: b.z + z, phase: x * 0.2, radius: 0.32 });
  }
  // as wide as it can be, to be read from streets away; the shape of the sheet region stays the same
  const name = Math.min(28, f.w * 0.65);
  const y = lower - 1 - name * 0.1;
  f.put('slab', 0, 0, y, 0.1, name * 1.04, name * 0.22, 0.3, DARK);
  f.sign(signs, b.sign, b.neon, name, (name * 2.8) / 15, 0, 0, y, 0.3);
  if (casino) casinoFront(f, b, 4, lower - 6);
}

// ---- warehouses ----

function warehouse(f, b, signs) {
  const { s } = f;
  const H = b.h;
  const top = H * 0.84;
  const metal = b.color;
  body(f, 0, top, metal, 0.12);
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    f.put('slab', side, 0, 0.6, -0.02, run, 1.2, 0.2, '#8d8880');
    // corrugated sheeting
    for (let u = -run / 2 + 0.8; u < run / 2 - 0.4; u += 1.3) f.put('slab', side, u, (top + 1.2) / 2, -0.06, 0.36, top - 1.2, 0.12, tone(metal, 1.14));
    for (let u = -run / 2 + 3.5; u < run / 2 - 2.5; u += 5.6) window(f, side, u, top - 2.2, 2.6, 1.3, { trim: IRON, out: -0.04 });
    f.put('slab', side, 0, H * 0.78 - 0.1, 0.06, run + 0.2, 0.7, 0.2, b.trim);
    f.put('slab', side, 0, top, 0.02, run + 0.4, 0.3, 0.45, IRON);
    for (const u of [-run / 2 + 0.25, run / 2 - 0.25]) f.put('slab', side, u, top / 2, 0.03, 0.5, top, 0.14, IRON);
  }
  const hangar = b.id.includes('hangar');
  if (hangar) hangarDoors(f, b, top);
  else for (const side of [1, 2, 3]) mural(f, side, H * 0.66, b.trim);
  // roll-up doors with slats, hazard jambs and a rain hood
  for (const u of hangar ? [] : [-5.5, 0, 5.5]) {
    f.put('slab', 0, u, 2.45, 0, 3.8, 4.9, 0.2, '#5b6470');
    for (let y = 0.45; y < 4.8; y += 0.42) f.put('slab', 0, u, y, 0.12, 3.7, 0.08, 0.06, '#8b95a3', NEAR);
    for (const e of [-2.1, 2.1]) {
      f.put('slab', 0, u + e, 2.45, 0.1, 0.36, 4.9, 0.2, '#e8a92e');
      for (let y = 0.4; y < 4.8; y += 0.8) f.put('slab', 0, u + e, y, 0.21, 0.38, 0.34, 0.03, DARK, NEAR);
    }
    f.put('slab', 0, u, 5.15, 0.45, 4.8, 0.16, 1.1, IRON);
  }
  const port = b.id === 'wi-viceport' || b.id === 'wi-megaport';
  if (port) {
    parapet(f, top, metal, 0.8);
    containers(f, top);
    (b.id === 'wi-megaport' ? crane : harbourTower)(s, f.w, f.d, top);
  } else if (b.id === 'wi-printworks') sawRoof(s, f.w, f.d, top, b);
  else barrelRoof(f, b, top);
  const w = Math.min(14.5, f.w - 3);
  f.put('slab', 0, 0, H * 0.65, 0.12, w + 0.4, 3, 0.26, DARK);
  f.sign(signs, b.sign, b.neon, w, 2.6, 0, 0, H * 0.65, 0.3);
}

// A painted regatta at sundown across a blank wall
function mural(f, side, y1, accent) {
  const w = f.run(side) * 0.72;
  const y0 = 1.8;
  const h = y1 - y0;
  f.put('slab', side, 0, y0 + h / 2, 0.03, w, h, 0.08, '#f6dcae');
  f.put('lmArch', side, -w * 0.12, y0 + h * 0.56, 0.09, h * 1.1, h * 0.6, 1, '#ff8a5c');
  for (const [i, color] of ['#2fb7b0', '#1f8aa6', '#1d5c85'].entries()) {
    const top = h * (0.3 - i * 0.1);
    f.put('slab', side, 0, y0 + top / 2, 0.1 + i * 0.01, w, top, 0.02, color);
    for (let u = -w / 2 + 1 + i; u < w / 2 - 0.9; u += 3) f.put('lmArch', side, u, y0 + top + 0.22, 0.11 + i * 0.01, 2, 0.45, 1, color);
  }
  for (const [u, k] of [[0.08, 1], [0.27, 0.68], [-0.33, 0.52]]) {
    f.put('lmSail', side, w * u, y0 + h * (0.24 + k * 0.33), 0.15, h * k * 0.45, h * k * 0.66, 0.04, k === 0.68 ? accent : '#fffdf6');
    f.put('slab', side, w * u, y0 + h * 0.22, 0.16, h * k * 0.55, 0.35, 0.04, '#5a2a4e');
  }
  for (const e of [-1, 1]) f.put('slab', side, e * w / 2, y0 + h / 2, 0.14, 0.24, h + 0.24, 0.06, accent);
  f.put('slab', side, 0, y1, 0.14, w + 0.24, 0.24, 0.06, accent);
}

function barrelRoof(f, b, top) {
  const { s } = f;
  // shallow curved roof with seam ribs and vents
  const rise = f.w * 0.21;
  s.add('cyl', 0, top, 0, f.w * 0.96, f.d, rise * 2, '#77818e', { rx: Math.PI / 2 });
  for (let z = -f.d / 2 + 0.3; z <= f.d / 2; z += (f.d - 0.6) / 8) s.add('lmBow', 0, top + rise / 2 + 0.05, z, f.w * 0.985, rise + 0.1, 0.35, '#5b6470');
  for (let z = -f.d / 2 + 5; z < f.d / 2 - 3; z += 7) {
    s.add('lmTube', 0, top + rise + 0.5, z, 1.3, 1.2, 1.3, '#aab3bd');
    s.add('cone', 0, top + rise + 1.3, z, 2, 0.7, 2, IRON);
  }
  const vent = rise * 0.5;
  for (let u = -f.w * 0.4; u < f.w * 0.41; u += f.w * 0.1) {
    const h = rise * Math.sqrt(1 - (u / (f.w * 0.48)) ** 2) - 0.25;
    if (Math.abs(u) > vent * 0.6) f.put('pane', 0, u, top + h / 2, 0.04, 0.3, h, 1, '#5b6470');
  }
  f.put('disc', 0, 0, top + rise * 0.48, 0.05, vent, 1, vent, DARK, { rx: Math.PI / 2 });
  f.put('lmHoop', 0, 0, top + rise * 0.48, 0.1, vent, vent, 5, b.trim);
  for (let i = -3; i <= 3; i++) f.put('pane', 0, 0, top + rise * 0.48 + i * vent * 0.12, 0.09, vent * Math.sqrt(1 - (i * 0.24) ** 2) * 0.92, vent * 0.045, 1, '#8b95a3');
}

// Great sliding doors with an invented tail fin painted across them
function hangarDoors(f, b, top) {
  const w = f.w * 0.76;
  const h = top * 0.5;
  for (let i = 0; i < 6; i++) {
    const u = -w / 2 + (i + 0.5) * (w / 6);
    f.put('slab', 0, u, h / 2, 0.02, w / 6 - 0.1, h, 0.2, i % 2 ? '#b9c3cf' : '#9aa7b6');
    f.put('pane', 0, u, h * 0.78, 0.14, w / 6 - 1.2, 1.1, 1, '#33506e', glass(0.6));
  }
  f.put('slab', 0, 0, h + 0.3, 0.25, w + 3, 0.5, 0.7, IRON);
  for (const e of [-1, 1]) f.put('slab', 0, e * (w / 2 + 0.5), h / 2, 0.15, 0.8, h, 0.4, '#e8a92e');
  f.put('lmSail', 0, -1.4, h * 0.36, 0.15, 7, h * 0.56, 0.06, b.trim);
  f.put('slab', 0, 0.6, h * 0.16, 0.16, 12, 0.9, 0.06, b.trim);
  for (let i = 0; i < 3; i++) f.put('slab', 0, 3.6 + i * 1.3, h * 0.36, 0.16, 0.6, 2.6 - i * 0.6, 0.06, '#ff2a85');
}

const CARGO = ['#d2414f', '#2f7fb8', '#e8a92e', '#3f8f6a', '#e8e2d4', '#7d5aa8'];

// Shipping boxes stacked on the flat roof of a harbour shed
function containers(f, y) {
  for (const [i, u] of [-f.w / 2 + 3.4, -f.w / 2 + 6.6, -f.w / 2 + 9.8, f.w / 2 - 6.6, f.w / 2 - 3.4].entries()) {
    for (let row = 0; row < 3; row++) {
      const z = f.d / 2 - 4.2 - row * 7;
      for (let k = 0; k <= Math.floor(rnd(i, row) * 3); k++) {
        const color = pick(CARGO, rnd(i * 3 + k, row + f.d));
        f.s.add('slab', u, y + 1.4 + k * 2.75, z, 2.9, 2.7, 6.4, color);
        for (const e of [-2, 0, 2]) f.s.add('slab', u, y + 1.4 + k * 2.75, z + e * 1.15, 3, 2.5, 0.2, tone(color, 0.8), NEAR);
      }
    }
  }
}

// A portal crane astride the shed, its boom reaching out over the front with a box on the hook
function crane(s, W, D, y) {
  const paint = '#f07a24';
  const top = y + 16;
  for (const x of [-W / 2 + 0.9, W / 2 - 0.9]) {
    for (const z of [-D * 0.3, D * 0.12]) s.add('box', x, top / 2, z, 1.5, top, 1.5, paint);
    s.add('slab', x, top - 0.8, -D * 0.09, 1.6, 1.6, D * 0.42 + 1.5, paint);
    s.limb(x, y + 1, -D * 0.3, x, top - 1.6, D * 0.12, 0.5, paint);
  }
  for (const x of [-1.6, 1.6]) s.add('slab', x, top + 0.8, D * 0.05, 1.1, 1.6, D * 1.15, paint);
  s.add('slab', 0, top + 0.4, -D * 0.09, W, 0.9, 1.4, paint);
  s.add('box', 0, top + 3.2, -D * 0.3, 6, 3.4, 5, WHITE);
  s.add('pane', 0, top + 3.4, -D * 0.3 + 2.54, 4.6, 1.6, 1, GLASS, glass(0.8));
  for (let z = -D * 0.5; z < D * 0.62; z += 4) s.limb(-1.6, top + 1.8, z, 1.6, top + 1.8, z + 4, 0.16, IRON, NEAR);
  const z = D / 2 + 4;
  s.add('slab', 0, top - 0.6, z, 4.2, 1, 2.4, IRON);
  for (const x of [-1.2, 1.2]) s.add('stick', x, top - 5.4, z, 0.1, 9, 0.1, DARK);
  s.add('slab', 0, top - 11.4, z, 2.8, 2.9, 6.4, '#d2414f');
  s.add('nut', 0, top + 5.4, -D * 0.3, 0.8, 0.8, 0.8, '#ff4d5e', GLOW);
}

// The harbour master's tower: striped shaft, glass look-out and signal mast
function harbourTower(s, W, D, y) {
  const [x, z] = [W / 2 - 6, -D / 2 + 7];
  for (let i = 0; i < 5; i++) s.add('box', x, y + 1.6 + i * 3.2, z, 6, 3.2, 6, i % 2 ? '#d2414f' : WHITE);
  const h = y + 16;
  s.add('cyl', x, h + 0.25, z, 10, 0.5, 10, WHITE);
  s.add('cyl', x, h + 2.2, z, 8.4, 3.4, 8.4, '#2c7f99', glass(0.9));
  for (let n = 0; n < 10; n++) s.add('stick', x + Math.sin(n * 0.628) * 4.25, h + 2.2, z + Math.cos(n * 0.628) * 4.25, 0.18, 3.4, 0.18, WHITE);
  s.add('cyl', x, h + 4.1, z, 10, 0.5, 10, DARK);
  s.add('stick', x, h + 8.4, z, 0.3, 8, 0.3, IRON);
  s.add('slab', x, h + 10, z, 5, 0.16, 0.16, IRON);
  for (const [i, color] of ['#ffd84d', '#2f7fb8', '#d2414f'].entries()) s.add('slab', x - 2 + i * 2, h + 9.2, z, 1.1, 1.3, 0.08, color);
  s.add('nut', x, h + 12.7, z, 0.7, 0.7, 0.7, '#ff4d5e', GLOW);
}

// A factory roof of saw teeth, each with a tall north light, and the old brick chimney
function sawRoof(s, W, D, top, b) {
  const teeth = 5;
  const d = D / teeth;
  const rise = 4.4;
  for (let i = 0; i < teeth; i++) {
    const z = -D / 2 + (i + 0.5) * d;
    s.add('slab', 0, top + rise / 2 + 0.15, z, W + 0.4, 0.35, Math.hypot(d, rise), '#8f4f45', { rx: -Math.atan(rise / d) });
    s.add('pane', 0, top + rise / 2, z + d / 2 - 0.05, W - 0.8, rise - 0.4, 1, '#8fd0e0', glass(i % 2 ? 0.9 : 0.4));
    for (let u = -W / 2 + 3; u < W / 2 - 2; u += 3.4) s.add('slab', u, top + rise / 2, z + d / 2, 0.18, rise, 0.18, IRON, NEAR);
    for (const e of [-1, 1]) s.add('lmSail', e * (W / 2 - 0.25), top + rise / 2, z, d, rise, 0.3, b.color, { ry: Math.PI / 2 });
  }
  const [x, z] = [-W / 2 + 4, -D / 2 + 4];
  s.add('taper', x, top + 10, z, 4, 20, 4, '#a5503f');
  for (const y of [17, 19.4]) s.add('lmTube', x, top + y, z, 4 - (y / 20) * 1.65, 1, 4 - (y / 20) * 1.65, WHITE);
  s.add('cyl', x, top + 20.2, z, 2.9, 0.5, 2.9, DARK);
}

// ---- the refinery: a low works with its columns, spheres, tanks, pipes and flare ----

function refinery(f, b, signs, out) {
  const { s } = f;
  const y = 9;
  const steel = '#c4ccd4';
  body(f, 0, y, b.color, 0.12);
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    f.put('slab', side, 0, 0.6, -0.02, run, 1.2, 0.2, '#8d8880');
    f.put('slab', side, 0, y, 0.05, run + 0.4, 0.45, 0.5, b.trim);
    for (let u = -run / 2 + 3.5; u < run / 2 - 2.5; u += 5.6) {
      if (side === 0 && Math.abs(u) < 11) continue;
      window(f, side, u, 5, 2.6, 2, { trim: IRON, out: -0.04, lit: 0.8 });
    }
    // pipes run round the walls, red for fire water, yellow for gas
    for (const [h, color] of [[2.2, '#d2414f'], [7.4, '#e8c02e']]) if (side) f.put('slab', side, 0, h, 0.22, run, 0.4, 0.4, color);
    railing(f, side, 0, y, -0.1, run, '#e8c02e', 1.8);
  }
  s.add('floor', 0, y + 0.02, 0, f.w - 0.6, 1, f.d - 0.6, '#77818e');
  // the gate
  f.put('slab', 0, 0, 2.3, 0.02, 7, 4.6, 0.2, '#5b6470');
  for (let h = 0.5; h < 4.5; h += 0.5) f.put('slab', 0, 0, h, 0.14, 6.9, 0.08, 0.06, '#8b95a3', NEAR);
  for (const e of [-3.9, 3.9]) f.put('slab', 0, e, 2.3, 0.14, 0.6, 4.6, 0.25, '#e8a92e');

  // distillation columns with their platforms
  for (const [x, z, r, h] of [[-13, -15, 2.6, 22], [-5, -20, 1.8, 28], [4, -17, 3.2, 18]]) {
    s.add('cyl', x, y + h / 2, z, r * 2, h, r * 2, steel);
    s.add('dome', x, y + h, z, r * 2, r * 1.4, r * 2, steel);
    for (let k = 5.5; k < h; k += 5.5) {
      s.add('cyl', x, y + k, z, r * 2 + 1.6, 0.18, r * 2 + 1.6, IRON);
      s.add('lmHoop', x, y + k + 1.1, z, r * 2 + 1.5, r * 2 + 1.5, 4, '#e8c02e', { rx: Math.PI / 2 });
      s.add('nut', x, y + k + 1.3, z + r + 0.75, 0.45, 0.45, 0.45, '#fff2b0', NEAR_GLOW);
    }
    s.add('stick', x + r + 0.3, y + h / 2, z, 0.5, h, 0.5, '#d2414f');
    s.add('nut', x, y + h + r * 0.7 + 0.6, z, 0.7, 0.7, 0.7, '#ff4d5e', GLOW);
  }
  // two gas spheres on legs
  for (const x of [-11, 11]) {
    s.add('ball', x, y + 7, 1, 10, 10, 10, WHITE);
    s.add('lmHoop', x, y + 7, 1, 10.4, 10.4, 6, b.trim, { rx: Math.PI / 2 });
    for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) s.limb(x + i * 4.2, y, 1 + j * 4.2, x + i * 3, y + 6, 1 + j * 3, 0.6, IRON);
  }
  // storage tanks at the front
  for (const [x, color] of [[-12, '#e8e2d4'], [0, '#c9d6de'], [12, '#e8e2d4']]) {
    s.add('cyl', x, y + 3.5, 18, 9.4, 7, 9.4, color);
    s.add('dome', x, y + 7, 18, 9.4, 2.8, 9.4, color);
    s.add('lmTube', x, y + 5.6, 18, 9.55, 0.8, 9.55, '#d2414f');
    for (let h = 0.5; h < 7; h += 0.6) s.add('slab', x, y + h, 22.75, 0.8, 0.1, 0.1, IRON, NEAR);
  }
  // pipe bridge from the tanks back to the columns
  for (const [i, color] of ['#d2414f', '#e8c02e', steel].entries()) {
    const x = -1.4 + i * 1.4;
    s.limb(x, y + 2.4, 24, x, y + 2.4, -22, 0.6, color);
    for (const z of [11, -6]) s.limb(x, y + 2.4, z, x < 0 ? -11 : 11, y + 2.4, z, 0.45, color);
  }
  for (let z = -20; z <= 22; z += 7) for (const x of [-2.1, 2.1]) s.add('stick', x, y + 1.2, z, 0.25, 2.4, 0.25, IRON);
  // the flare stack
  const [cx, cz] = [14, -19];
  for (let i = 0; i < 6; i++) s.add('cyl', cx, y + 2.5 + i * 5, cz, 3 - i * 0.22, 5, 3 - i * 0.22, i % 2 ? WHITE : '#d2414f');
  s.add('cone', cx, y + 32.6, cz, 2.4, 4.4, 2.4, '#ff8a1f', GLOW);
  s.add('cone', cx, y + 32, cz, 1.3, 3, 1.3, '#ffe27a', GLOW);
  out.beacons.push({ x: s.x + cx * s.cos + cz * s.sin, y: y + 31, z: s.z - cx * s.sin + cz * s.cos, phase: 1.9, radius: 0.5 });
  f.put('slab', 0, 0, 6.4, 0.16, 20.5, 2.9, 0.28, DARK);
  f.sign(signs, b.sign, b.neon, 20, 2.5, 0, 0, 6.4, 0.34);
}

// ---- the car showroom on the mainland ----

// A low wedge-shaped coupe: also the display car of the dealerships
export function showCar(s, x, y, z, color, yaw = 0, near = false) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const add = (shape, u, v, w, sx, sy, sz, c, opt = {}) =>
    s.add(shape, x + u * cos + w * sin, y + v, z - u * sin + w * cos, sx, sy, sz, c, { ...opt, ry: yaw + (opt.ry || 0), near });
  add('slab', 0, 0.52, -0.25, 1.9, 0.38, 3.3, color);
  add('lmPrism', 0, 0.48, 1.95, 1.9, 0.3, 1.1, color);
  add('slab', 0, 0.74, 0.9, 1.7, 0.1, 1.4, color, { rx: 0.14 });
  add('taper', 0, 0.93, -0.55, 2.1, 0.46, 2.4, '#27405c');
  add('slab', 0, 1.18, -0.6, 1.14, 0.07, 1.25, color);
  add('slab', 0, 0.86, -1.95, 1.8, 0.1, 0.5, color);
  add('slab', 0, 0.36, -0.1, 1.98, 0.14, 3.6, DARK);
  for (const e of [-1, 1]) {
    for (const w of [-1.3, 1.3]) {
      add('cyl', e * 0.9, 0.36, w, 0.72, 0.26, 0.72, '#17161c', { rz: Math.PI / 2 });
      add('cyl', e * 1.04, 0.36, w, 0.38, 0.04, 0.38, '#d7dce2', { rz: Math.PI / 2 });
    }
    add('slab', e * 0.62, 0.58, 1.93, 0.36, 0.12, 0.3, '#fff3c4', { kind: 'glow' });
    add('slab', e * 0.62, 0.62, -1.93, 0.44, 0.12, 0.06, '#ff2a4d', { kind: 'glow' });
    add('slab', e * 1.0, 0.86, 0.35, 0.22, 0.12, 0.16, color);
    add('slab', e * 0.96, 0.56, -0.3, 0.03, 0.05, 2.6, WHITE);
  }
}

function showroom(f, b, signs) {
  const { s } = f;
  const H = b.h;
  const nw = f.w - 3.6;
  const gh = 8.2;
  const depth = 8;
  groundAround(f, nw, depth, gh, b.color);
  const back = room(f, nw, depth, gh - 0.5, { posts: 6, floor: '#eceaf2', back: '#ffd9ee', flank: '#6d5a8c', frame: '#d6dee8' });
  body(f, gh, H, b.color);
  ['#ff2a85', '#ffd84d', '#00c2d8'].forEach((c, i) => f.put('pane', 0, 0, 5.7 - i * 0.34, back + 0.12, nw - 0.6, 0.2, 1, c));
  for (const k of [-0.34, -0.17, 0.17, 0.34]) picture(f, nw * k, 3.4, back + 0.14, 3, 1.8, DARK);
  // three cars on low stands under spotlights
  for (const [i, color] of [[-1, '#ff2a85'], [0, '#ffd84d'], [1, '#00c2d8']]) {
    const u = i * nw * 0.31;
    f.put('cyl', 0, u, 0.32, back + 4, 6, 0.24, 6, '#3c3552');
    f.put('lmHoop', 0, u, 0.46, back + 4, 6, 6, 1.5, '#00f0ff', { kind: 'glow', rx: Math.PI / 2 });
    showCar(s, u, 0.44, f.d / 2 + back + 4, color, i ? -i * 0.6 : 0.9);
    f.put('cone', 0, u, gh - 1.1, back + 4, 0.7, 0.55, 0.7, IRON, NEAR);
    f.put('disc', 0, u, gh - 1.4, back + 4, 0.5, 1, 0.5, '#fff6d8', NEAR_GLOW);
  }
  for (const u of [-nw / 2 + 2, nw / 2 - 2]) pottedPalm(f, 0, u, back + 1, 0.2, 1.3);
  f.put('box', 0, -nw / 2 + 4.5, 0.75, back + 1, 3, 1.1, 0.8, '#3c3552');
  f.put('slab', 0, -nw / 2 + 4.5, 1.34, back + 1, 3.3, 0.1, 1, WHITE);
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    windowWall(f, side, { y0: gh + 0.4, y1: H - 4.6, color: b.color, bay: 4.6, pier: 1.6, sill: 0.8 });
    if (side) {
      f.put('slab', side, 0, 0.45, -R + 0.08, run - 0.8, 0.9, 0.25, STONE);
      for (let u = -run / 2 + 4; side !== 2 && u < run / 2 - 3; u += 6) window(f, side, u, 4, 3.4, 4.6, { out: -R, trim: '#ff2a85', lit: 0.7 });
    }
    f.put('slab', side, 0, gh + 0.15, 0.1, run + 0.4, 0.5, 0.8, '#00e5ff');
    f.put('slab', side, 0, H - 1.2, 0.3, run + 1, 1.2, 0.9, '#00e5ff');
    f.put('slab', side, 0, H - 0.4, 0.4, run + 1.3, 0.35, 1.1, '#ff2a85');
    f.put('slab', side, 0, H - 1.85, 0.7, run + 1.4, 0.14, 0.14, WHITE, GLOW);
  }
  parapet(f, H, b.color, 0.8);
  f.put('slab', 0, 0, H - 3.5, 0.2, 17, 3.3, 0.4, DARK);
  f.sign(signs, 'GULFSIDE MOTORS', '#ff2a85', 16.5, 3, 0, 0, H - 3.5, 0.44, { bg: '#1f0b2e' });
  bulbs(f, 0, 0, H - 5.3, 0.44, 16.5);
}

// ---- airport ----

function airport(f, b, signs, out) {
  const { s } = f;
  const white = '#f4f6f8';
  const nw = f.w - 10;
  const gh = 6;
  groundAround(f, nw, 6, gh, white);
  const back = room(f, nw, 6, gh - 0.5, { posts: 6, floor: '#d7dbe0', back: '#bfe6f5', flank: '#5d7185', frame: '#c9d3dd' });
  body(f, gh, 12.5, white);
  // check-in desks, scales, a departures board and a few bags
  for (let i = -2; i <= 2; i++) {
    const u = i * nw * 0.17;
    f.put('box', 0, u, 0.75, back + 1.6, 2.2, 1.1, 0.8, '#2a6fb0');
    f.put('slab', 0, u, 1.34, back + 1.6, 2.4, 0.1, 1, white);
    f.put('slab', 0, u, 2.6, back + 0.3, 1.8, 0.6, 0.1, '#ffd84d', NEAR_GLOW);
    f.put('box', 0, u + 1.25, 0.45, back + 2.6, 0.55, 0.5, 0.35, pick(GOODS, rnd(i, 3)), NEAR);
    f.put('box', 0, u - 0.7, 0.55, back + 3.2, 0.45, 0.7, 0.3, pick(GOODS, rnd(3, i)), NEAR);
    f.put('stick', 0, u + 0.8, 0.7, back + 3.9, 0.08, 1, 0.08, IRON, NEAR);
  }
  f.put('slab', 0, 0, 4.2, back + 0.2, 8, 1.6, 0.12, DARK);
  for (let i = 0; i < 4; i++) f.put('slab', 0, 0, 3.6 + i * 0.4, back + 0.28, 7.2, 0.12, 0.02, i % 2 ? '#ffd84d' : '#7fe0ff', NEAR_GLOW);
  for (let side = 0; side < 4; side++) {
    const run = f.run(side);
    windowWall(f, side, { y0: side ? 1 : gh + 0.3, y1: 11.4, color: white, band: '#dbe2e8', bay: 3.6, pier: 0.5, sill: 0.4, head: 0.4, floors: side ? 2 : 1, glassColor: '#4a86b0', curtains: false, frame: '#c9d3dd' });
    f.put('slab', side, 0, 0.5, -0.1, run, 1, 0.3, '#9aa7b4');
    f.put('slab', side, 0, 11.9, -0.02, run + 0.2, 1, 0.4, white);
  }
  // wide flying roof on slim columns, in gentle waves
  s.add('slab', 0, 12.9, 0, f.w + 3, 0.7, f.d + 3, b.trim);
  for (let z = -f.d / 2 + f.d / 10; z < f.d / 2; z += f.d / 5) s.add('cyl', 0, 13.2, z, f.d / 5 - 0.2, f.w + 3, 2.2, white, { rz: Math.PI / 2 });
  neonRim(walls(s, f.w + 3, f.d + 3), 12.9, b.neon, 0.06, 0.22);
  for (let u = -f.w / 2 + 1; u <= f.w / 2 - 0.5; u += (f.w - 2) / 4) {
    f.put('lmTube', 0, u, 6.3, 1.25, 0.34, 12.6, 0.34, white);
    for (const e of [-1, 1]) s.limb(u, 10.4, f.d / 2 + 1.25, u + e * 1.2, 12.5, f.d / 2 + 1.25, 0.16, white);
  }
  // the arrival canopy: a white wing curving out over the kerb on two forked columns
  const edge = f.d / 2;
  f.put('slab', 0, 0, gh + 0.55, 1.2, 26, 0.5, 2.4, white);
  s.add('lmArch', 0, gh + 0.8, edge + 4.4, 26, 4, 1, white, { rx: -Math.PI / 2, ry: Math.PI });
  s.add('lmArch', 0, gh + 0.3, edge + 4.4, 26, 4, 1, b.trim, { rx: Math.PI / 2 });
  for (let i = 0; i < 12; i++) {
    const [a, c] = [(i / 12) * Math.PI, ((i + 1) / 12) * Math.PI];
    s.limb(Math.cos(a) * 13, gh + 0.55, edge + 2.4 + Math.sin(a) * 4, Math.cos(c) * 13, gh + 0.55, edge + 2.4 + Math.sin(c) * 4, 0.34, b.neon, GLOW);
  }
  for (const u of [-9, 9]) {
    f.put('post', 0, u, gh * 0.3, 4.6, 0.5, gh * 0.6, 0.5, white);
    for (const e of [-1.6, 1.6]) s.limb(u, gh * 0.58, edge + 4.6, u + e, gh + 0.4, edge + 4.6, 0.3, white);
  }

  // the control tower
  const tz = 7.5;
  s.add('taper', 0, 21.5, tz, 6, 18, 6, white);
  for (let y = 15; y < 30; y += 3) s.add('slab', 0, y, tz + 2.55 - (y - 15) * 0.09, 0.8, 1.4, 0.3, GLASS, { kind: 'glass', lit: 0.8 });
  s.add('taper', 0, 31.6, tz, 9, 2.4, 9, b.trim, { rz: Math.PI });
  s.add('cyl', 0, 32.9, tz, 10.4, 0.3, 10.4, white);
  s.add('cyl', 0, 34.5, tz, 8.4, 2.9, 8.4, '#2c7f99', glass(0.9));
  for (let n = 0; n < 12; n++) {
    const a = (n * Math.PI) / 6;
    s.add('stick', Math.sin(a) * 4.22, 34.5, tz + Math.cos(a) * 4.22, 0.14, 2.9, 0.14, white);
    s.add('stick', Math.sin(a) * 5, 33.5, tz + Math.cos(a) * 5, 0.08, 1.1, 0.08, IRON, NEAR);
  }
  s.add('lmHoop', 0, 34.05, tz, 10, 10, 2, IRON, { near: true, rx: Math.PI / 2 });
  s.add('cyl', 0, 36.3, tz, 10, 0.8, 10, white);
  s.add('dome', 0, 36.7, tz, 6, 1.6, 6, b.trim);
  for (const x of [-2.6, 2.6]) s.add('stick', x, 38.4, tz, 0.1, 3.4, 0.1, IRON);
  // boarding bridge out of the back and a windsock on the roof
  s.add('slab', -f.w * 0.22, 5.2, -f.d / 2 - 2.6, 2.8, 2.8, 5.4, '#c9d3dd');
  for (let i = 0; i < 4; i++) s.add('slab', -f.w * 0.22, 5.4, -f.d / 2 - 1 - i * 1.25, 2.86, 1.2, 0.7, GLASS, { kind: 'glass', lit: 0.8 });
  s.add('stick', -f.w * 0.22, 1.9, -f.d / 2 - 4.6, 0.5, 3.8, 0.5, IRON);
  s.add('stick', f.w * 0.36, 16, -f.d * 0.36, 0.18, 5, 0.18, white);
  for (let i = 0; i < 4; i++) s.add('cyl', f.w * 0.36 + 0.55 + i * 0.6, 18.3 - i * 0.14, -f.d * 0.36, 0.95 - i * 0.15, 0.6, 0.95 - i * 0.15, i % 2 ? white : '#ff7a1f', { rz: Math.PI / 2 });
  const wx = s.x + tz * s.sin;
  const wz = s.z + tz * s.cos;
  out.radars.push({ x: wx, y: 38, z: wz });
  out.beacons.push({ x: wx, y: 39.2, z: wz, phase: 2.3, radius: 0.45 });
  const w = Math.min(19, f.w - 4);
  f.put('slab', 0, 0, gh + 2.6, 1.55, w + 0.5, 3.2, 0.3, DARK);
  f.sign(signs, b.sign.includes('AIRPORT') || b.id === 'wi-airport' ? 'HALLORAN INTL AIRPORT' : b.sign, '#00f0ff', w, 2.8, 0, 0, gh + 2.6, 1.72, { bg: '#091f36' });
  f.sign(signs, b.id === 'wi-airport' ? 'HALLORAN INTL AIRPORT' : b.sign, '#00f0ff', 19, 2.8, 1, 0, gh + 2.6, 0.2, { bg: '#091f36' });
}

// the ones whose shape is not that of their kind
const OWN = { 'wi-refinery': refinery, 'sk-smuggler-hangar': warehouse, 'ei-washmall': mall };

const KINDS = {
  oceanview: hotel, tower: hotel, stepped: hotel, malibu: club, club, commercial: cornerShop, mall, vcpd: station,
  mansion, villa, stadium, skyscraper, warehouse, showroom, airport,
};

// The strip before each main door, which trees, lamps and yards must leave open
export function inForecourt(x, z) {
  return blocksArrival(BUILDINGS, x, z, 1.5, 1.5);
}

// Draws every hand-made building. Returns where the things that move or blink have to go.
export function buildLandmarkBuildings(s, signs) {
  const out = { beacons: [], radars: [], jets: [] };
  for (const b of BUILDINGS) {
    const yaw = facing(b);
    const turned = Math.abs(Math.sin(yaw)) > 0.5;
    s.at(b.x, b.z, yaw);
    (OWN[b.id] || (b.id === 'ei-kenoffice' ? cornerShop : KINDS[b.deco] || cornerShop))(walls(s, turned ? b.d : b.w, turned ? b.w : b.d), b, signs, out);
  }
  return out;
}
