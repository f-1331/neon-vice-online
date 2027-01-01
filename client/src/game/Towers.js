// The tall buildings: mirror skyscrapers, office slabs and high resort condos, each with its own silhouette.
// Drawn along the world's axes on the blocks of config/towerShapes.js; only the entrance knows which way the door is.
import { rnd } from './CityHouses.js';
import { write, HOTEL_NAMES } from './Lettering.js';
import { towerPlan } from '../config/towerShapes.js';

const LOBBY = 4.6; // the walls of the floors above start here
// the camera starts at 0.1 m, so panes closer together than a few centimetres shimmer across town
const PANE_OUT = 0.13;
const WHITE = '#f4eee2';
const DARK = '#2b3138';
const CORE = '#24333f';
const CONCRETE = '#b9b2a4';
const RED = '#ff4a4a';
const LEAF = ['#55a04c', '#64b056', '#4a9048', '#7abc4a'];
// glass by the colour it has near the street and the sky it shows high up
const TINTS = [['#2c6584', '#bfe6ee'], ['#355690', '#c6d8f7'], ['#24726c', '#bcefe0'], ['#66508e', '#ecd0ee'], ['#80603e', '#f7dcaa'], ['#2f4256', '#a9c8de']];
const NAMES = ['AZURE TOWER', 'PRISM ONE', 'GULL SPIRE', 'HORIZON HOUSE', 'KEEL TRUST', 'SOLMAR MUTUAL', 'TIDE AND CO', 'BAY LEDGER', 'CORAL CREST', 'MARLIN PLAZA'];
const PYLONS = ['SOLMAR', 'PALMS', 'VISTA', 'CORAL', 'MARINA', 'LAGOON'];
const COPPER = ['#3f9c8c', '#c9704a', '#e79ab4', '#4a78b8', '#d8b04a'];
const DECKS = ['#6d7178', '#8a8f96', '#b7a98f', '#a35f48', '#4f7f76'];

const pick = (list, v) => list[Math.floor(Math.abs(v)) % list.length];

const mix = (a, b, t) => {
  const p = parseInt(a.slice(1), 16);
  const q = parseInt(b.slice(1), 16);
  let out = 0;
  for (const at of [16, 8, 0]) out |= Math.round(((p >> at) & 255) * (1 - t) + ((q >> at) & 255) * t) << at;
  return `#${out.toString(16).padStart(6, '0')}`;
};

// The four walls of a block (+z, +x, -z, -x): u runs along the wall, `out` away from it
function walls(s, { x, z, w, d }) {
  return [0, 1, 2, 3].map((side) => {
    const ry = (side * Math.PI) / 2;
    const sin = Math.round(Math.sin(ry));
    const cos = Math.round(Math.cos(ry));
    const off = (side % 2 ? w : d) / 2;
    const at = (u, out) => [x + sin * (off + out) + cos * u, z + cos * (off + out) - sin * u];
    const add = (shape, u, y, out, sx, sy, sz, color, opt) => {
      const [px, pz] = at(u, out);
      s.add(shape, px, y, pz, sx, sy, sz, color, { ...opt, ry });
    };
    const pane = (u, y, width, height, color, out, opt) => add('pane', u, y, out, width, height, 1, color, opt);
    return { side, ry, len: side % 2 ? d : w, at, add, pane };
  });
}

const solid = (s, r, y0, y1, color, grow = 0, shape = 'box', opt) => s.add(shape, r.x, (y0 + y1) / 2, r.z, r.w + grow, y1 - y0, r.d + grow, color, opt);
const ring = (s, r, y, h, out, color, opt) => solid(s, r, y - h / 2, y + h / 2, color, out * 2, 'slab', opt);
const floorsOf = (y0, y1, each = 3.6) => {
  const count = Math.max(1, Math.round((y1 - y0) / each));
  return [count, (y1 - y0) / count];
};
const corners = (r, inset = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [r.x + a * (r.w / 2 - inset), r.z + b * (r.d / 2 - inset)]);

// Glass pales towards the top, as if it showed more sky there, and no two floors are quite alike
const glassAt = (t, y, j) => mix(t.tint[0], t.tint[1], Math.round(Math.min(1, (y / t.H) ** 1.3 * 0.8 + rnd(j, t.seed) * 0.22) * 12) / 12);

// Offices are lit a few windows at a time: one by one they make a chequerboard after dark
const lampAt = (t, wall, i, j) => rnd(t.seed + Math.floor((i + j * 2) / 3) * 5.3 + wall.side * 17.9, j * 2.1 + 0.3);

// The windows that differ from their floor's strip: lit at night, a blind down, or the sky caught in one.
// Some houses work late and some sleep (t.busy), or every tower is the same checkerboard after dark
// `len` is the stretch of wall the floor's strip covers: a pane past it would hang beyond a round corner
function odd(t, wall, y, h, bays, j, color, out = PANE_OUT, len = wall.len) {
  const bw = len / bays;
  for (let i = 0; i < bays; i++) {
    const v = rnd(t.seed + i * 7.1 + wall.side * 31.7, j * 3.3 + 0.5);
    const u = (i - (bays - 1) / 2) * bw;
    const lamp = lampAt(t, wall, i, j);
    // one broad slant of sky across two faces: a streak on a single pane reads as a scratch
    const glint = wall.side < 2 && Math.abs(u - (y - t.H * 0.62) * 0.5) < bw * 0.5;
    if (lamp > 1 - t.busy) wall.pane(u, y, bw - 0.24, h, lamp > 0.97 ? '#ead8b0' : mix(color, '#ffffff', 0.1), out, { kind: 'glass', lit: 0.3 + ((lamp - 1 + t.busy) / t.busy) * 0.65 });
    else if (glint) wall.pane(u, y, bw - 0.24, h, mix(color, '#ffffff', 0.26), out, { kind: 'glass', lit: 0.03 });
    else if (v < 0.07) wall.pane(u, y + h * 0.24, bw - 0.5, h * 0.5, '#e9e2cf', out, { kind: 'glass', lit: 0.2 });
    else if (v < 0.19) wall.pane(u, y, bw - 0.24, h, mix(color, v < 0.13 ? '#0e2030' : '#e8f6ff', 0.3), out, { kind: 'glass', lit: 0.03 });
  }
}

const strip = (wall, y, h, color, out = 0.06, inset = 0.2, lit = 0.03) => wall.pane(0, y, wall.len - inset, h, color, out, { kind: 'glass', lit });
// here and there a whole floor is still at work
const late = (t, j) => (rnd(j * 1.7 + 3, t.seed + 4) > 0.92 ? 0.55 : 0.03);
const bayCount = (len, each) => Math.max(2, Math.round(len / each));

// Some towers show windows on their long sides only: their ends are solid stone with one slot of glass
const isEnd = (t, w) => t.ends && (w.side % 2 === 1) === (t.plan.long === 'x');
const glazed = (t, r) => walls(t.s, r).filter((w) => !isEnd(t, w));
function endWalls(t, r, y0, y1) {
  const mid = (y0 + y1) / 2;
  for (const w of walls(t.s, r)) {
    if (!isEnd(t, w)) continue;
    const slot = Math.min(3.4, w.len * 0.2);
    w.pane(0, mid, w.len, y1 - y0, t.stone, 0.05);
    w.pane(0, mid, slot, y1 - y0 - 1, t.tint[1], 0.11, { kind: 'glass', lit: 0.4 });
    for (const e of [-1, 1]) {
      w.add('slab', e * (slot / 2 + 0.25), mid, 0.2, 0.5, y1 - y0, 0.4, WHITE);
      w.add('slab', e * (w.len / 2 - 0.4), mid, 0.15, 0.8, y1 - y0, 0.3, t.stone);
    }
    // a small window each side of the slot and a joint per floor, or the end is a blank box
    const joint = mix(t.stone, '#000000', 0.2);
    for (let y = y0 + 3.6, j = 0; y < y1 - 1; y += 3.6, j++) {
      w.pane(0, y, slot, 0.3, DARK, 0.15, { near: true });
      w.pane(0, y, w.len - 1.6, 0.12, joint, 0.09, { near: true });
      const glass = glassAt(t, y, j);
      for (const e of [-1, 1]) {
        const u = (e * (slot + w.len - 1.1)) / 4;
        w.pane(u, y - 1.8, 2.5, 1.9, WHITE, 0.1);
        w.pane(u, y - 1.75, 2.2, 1.6, glass, 0.15, { kind: 'glass', lit: lampAt(t, w, e, j) > 0.7 ? 0.7 : 0.03 });
      }
    }
  }
}

// Wall coverings: each draws everything of the block `r` between heights y0 and y1
const SKINS = {
  curtain(t, r, y0, y1) {
    const { s } = t;
    const frame = t.frame;
    solid(s, r, y0, y1, CORE);
    const [count, f] = floorsOf(y0, y1);
    const sides = glazed(t, r);
    for (let j = 0; j < count; j++) {
      const y = y0 + (j + 0.5) * f;
      const color = glassAt(t, y, j);
      for (const w of sides) {
        strip(w, y, f - 0.42, color, 0.06, 0.2, late(t, j));
        odd(t, w, y, f - 0.42, bayCount(w.len, 3.3), j, color);
      }
      ring(s, r, y0 + (j + 1) * f - 0.12, 0.24, 0.18, frame);
    }
    for (const w of sides) {
      const bays = bayCount(w.len, 3.3);
      for (let i = 1; i < bays; i++) {
        const u = (i / bays - 0.5) * w.len;
        if (i % 2) w.add('slab', u, (y0 + y1) / 2, 0.12, 0.14, y1 - y0, 0.24, frame);
        else w.pane(u, (y0 + y1) / 2, 0.1, y1 - y0, frame, 0.13);
      }
    }
    for (const [x, z] of corners(r)) s.add('slab', x, (y0 + y1) / 2, z, 0.6, y1 - y0, 0.6, frame);
  },

  // long windows between deep concrete floors
  ribbon(t, r, y0, y1) {
    const { s } = t;
    solid(s, r, y0, y1, mix(t.wall, '#ffffff', 0.1));
    const [count, f] = floorsOf(y0, y1);
    const sides = glazed(t, r);
    for (let j = 0; j < count; j++) {
      const y = y0 + j * f;
      const color = glassAt(t, y, j);
      for (const w of sides) {
        strip(w, y + f * 0.62, f * 0.6, color, 0.06, 1.1, late(t, j));
        odd(t, w, y + f * 0.62, f * 0.6, bayCount(w.len - 1.1, 3), j, color, PANE_OUT, w.len - 1.1);
        const bays = bayCount(w.len, 2.4);
        for (let i = 1; i < bays; i++) w.pane((i / bays - 0.5) * (w.len - 1.1), y + f * 0.62, 0.09, f * 0.6, DARK, 0.16, { near: true });
      }
      ring(s, r, y + f * 0.13, f * 0.26, 0.4, mix(t.wall, CONCRETE, j % 2 ? 0.45 : 0.25));
    }
  },

  // slim piers running the full height, glass and dark spandrels between them
  piers(t, r, y0, y1) {
    const { s } = t;
    solid(s, r, y0, y1, CORE);
    const [count, f] = floorsOf(y0, y1);
    const sides = glazed(t, r);
    const spandrel = mix(t.wall, '#4a4640', 0.45);
    for (let j = 0; j < count; j++) {
      const y = y0 + j * f;
      const color = glassAt(t, y, j);
      for (const w of sides) {
        strip(w, y + f * 0.64, f * 0.68, color, 0.06, 0.2, late(t, j));
        odd(t, w, y + f * 0.64, f * 0.68, bayCount(w.len, 3.9), j, color);
        w.pane(0, y + f * 0.15, w.len - 0.1, f * 0.3, spandrel, 0.1);
      }
    }
    for (const w of sides) {
      const bays = bayCount(w.len, 3.9);
      for (let i = 0; i <= bays; i++) w.add('slab', (i / bays - 0.5) * (w.len - 0.6), (y0 + y1) / 2, 0.24, 0.6, y1 - y0, 0.55, i % 2 ? t.concrete : mix(t.concrete, '#000000', 0.08));
    }
  },

  // punched windows in cast concrete
  grid(t, r, y0, y1) {
    const { s } = t;
    solid(s, r, y0, y1, t.concrete);
    const [count, f] = floorsOf(y0, y1);
    const sides = glazed(t, r);
    const reveal = mix(t.concrete, '#000000', 0.35);
    for (let j = 0; j < count; j++) {
      const y = y0 + j * f;
      const color = glassAt(t, y, j);
      for (const w of sides) {
        const bays = bayCount(w.len - 0.8, 3);
        const bw = (w.len - 0.8) / bays;
        // weathered panels under the windows, no two floors the same shade
        w.pane(0, y + f * 0.17, w.len - 0.1, f * 0.3, mix(t.concrete, '#6d665a', 0.1 + rnd(j, w.side + t.seed) * 0.2), 0.03);
        w.pane(0, y + f * 0.64, w.len - 0.9, f * 0.56 + 0.24, reveal, 0.05);
        for (let i = 0; i < bays; i++) {
          const u = (i - (bays - 1) / 2) * bw;
          const v = rnd(t.seed + i * 7.1 + w.side * 31.7, j * 3.3);
          const lamp = lampAt(t, w, i, j);
          w.pane(u, y + f * 0.64, bw * 0.66, f * 0.56, lamp > 0.9 ? '#e3cf9f' : color, 0.09, { kind: 'glass', lit: lamp > 0.62 ? 0.35 + (lamp - 0.62) * 1.7 : 0.03 });
          if (v < 0.14) w.pane(u, y + f * 0.79, bw * 0.66, f * 0.26, '#e9e2cf', 0.12, { near: true });
        }
      }
      ring(s, r, y + f * 0.34, 0.18, 0.28, mix(t.concrete, '#ffffff', 0.25));
    }
    for (const w of sides) {
      for (const e of [-1, 1]) w.add('slab', e * (w.len / 2 - 0.3), (y0 + y1) / 2, 0.14, 0.7, y1 - y0, 0.3, t.concrete);
    }
  },

  // a resort's balconies with tinted glass rails
  balcony(t, r, y0, y1) {
    const { s } = t;
    solid(s, r, y0, y1, t.wall);
    const [count, f] = floorsOf(y0, y1, 3.3);
    const sides = walls(s, r);
    const rail = pick(['#8fd8d2', '#f2a8c0', '#a9c8f4', '#f6d27a'], t.n);
    for (let j = 0; j < count; j++) {
      const y = y0 + j * f;
      const color = glassAt(t, y, j);
      // the neon blade signs hang on the walls that face x, so no balcony sticks out there down low
      const wide = y < 13 ? 0.05 : 1;
      s.add('slab', r.x, y + 0.1, r.z, r.w + wide * 2, 0.2, r.d + 2, WHITE);
      for (const w of sides) {
        strip(w, y + f * 0.53, f * 0.74, color, 0.06, 1.2);
        odd(t, w, y + f * 0.53, f * 0.74, bayCount(w.len - 1.2, 3.4), j, color, PANE_OUT, w.len - 1.2);
        if (w.side % 2 && wide < 1) continue;
        w.pane(0, y + 0.7, w.len + 1.9, 0.9, mix(rail, '#ffffff', (j % 3) * 0.14), 0.98, { kind: 'glass', lit: 0 });
        w.pane(0, y + 1.2, w.len + 1.9, 0.1, WHITE, 1, { near: true });
        const parts = bayCount(w.len, 5);
        for (let i = 1; i < parts; i++) w.add('slab', (i / parts - 0.5) * w.len, y + f * 0.55, 0.5, 0.14, f - 0.2, 1, WHITE, { near: true });
      }
    }
    for (const [x, z] of corners(r)) s.add('slab', x, (y0 + y1) / 2, z, 0.9, y1 - y0, 0.9, t.wall);
  },

  // round corners with the windows running all the way round them
  rounded(t, r, y0, y1) {
    const { s } = t;
    const R = Math.min(5, Math.min(r.w, r.d) * 0.26);
    const body = mix(t.wall, '#ffffff', 0.35);
    s.add('box', r.x, (y0 + y1) / 2, r.z, r.w - R * 2, y1 - y0, r.d, body);
    s.add('box', r.x, (y0 + y1) / 2, r.z, r.w, y1 - y0, r.d - R * 2, body);
    for (const [x, z] of corners(r, R)) s.add('cyl', x, (y0 + y1) / 2, z, R * 2, y1 - y0, R * 2, body);
    const [count, f] = floorsOf(y0, y1);
    const sides = walls(s, r);
    const round = corners(r, R);
    for (let j = 0; j < count; j++) {
      const y = y0 + (j + 0.55) * f;
      const color = glassAt(t, y, j);
      for (const w of sides) {
        strip(w, y, f * 0.56, color, 0.06, R * 2);
        odd(t, w, y, f * 0.56, bayCount(w.len - R * 2, 3), j, color, PANE_OUT, w.len - R * 2);
      }
      round.forEach(([x, z]) => {
        const from = Math.atan2(Math.sign(x - r.x), Math.sign(z - r.z)) - Math.PI / 4;
        for (const k of [0.25, 0.75]) {
          const a = from + (k * Math.PI) / 2;
          s.add('pane', x + Math.sin(a) * (R + 0.06), y, z + Math.cos(a) * (R + 0.06), R * 0.82, f * 0.56, 1, color, { ry: a, kind: 'glass', lit: rnd(j + k, x) > 0.6 ? 0.7 : 0.03 });
        }
      });
    }
  },
};

// Edge wall round a flat roof, the roof's own surface and the red lamps a tall one needs
function roof(t, r, y, lamps = y >= 30) {
  const { s } = t;
  s.add('floor', r.x, y + 0.04, r.z, r.w, 1, r.d, t.deck);
  // flat panes and a coping strip: a third of the triangles of four solid walls
  for (const w of walls(s, r)) {
    w.pane(0, y + 0.25, w.len + 0.1, 1.5, t.rim, 0.2);
    w.add('floor', 0, y + 1, -0.1, w.len + 0.1, 1, 0.6, t.rim);
  }
  if (lamps) for (const [x, z] of corners(r, 0.2)) s.add('hip', x, y + 1.15, z, 0.4, 0.4, 0.4, RED, { kind: 'glow' });
}

// Air handlers and pipes, kept to the given patch of roof
function machines(t, x, z, y, w, d) {
  const { s, n } = t;
  s.add('box', x - w * 0.22, y + 0.7, z - d * 0.18, w * 0.34, 1.4, d * 0.34, '#c3c8c6');
  s.add('disc', x - w * 0.22, y + 1.42, z - d * 0.18, Math.min(w, d) * 0.24, 1, Math.min(w, d) * 0.24, DARK, { near: true });
  s.add('box', x + w * 0.24, y + 0.5, z + d * 0.22, w * 0.28, 1, d * 0.26, '#aeb4b8');
  s.add('post', x + w * 0.24, y + 1.6, z - d * 0.24, 1.6, 1.6, 1.6, pick(['#8a5a3c', '#a9b4b8', '#6f8f8a'], n));
  s.add('hip', x + w * 0.24, y + 2.75, z - d * 0.24, 1.9, 0.7, 1.9, '#5d6470');
  s.add('slab', x, y + 0.3, z, w * 0.6, 0.3, 0.3, '#8f979c', { near: true });
}

function mast(t, x, z, y, h) {
  t.s.add('post', x, y + h / 2, z, 0.3, h, 0.3, '#c7ccd0');
  t.s.add('nut', x, y + h, z, 0.8, 0.8, 0.8, RED, { kind: 'glow' });
  for (const k of [0.55, 0.75]) t.s.add('slab', x, y + h * k, z, 1.6, 0.1, 0.1, '#c7ccd0', { near: true });
}

// A small palm for the gardens in the air
function palm(t, x, y, z, h) {
  const { s } = t;
  s.add('trunk', x, y + h / 2, z, 0.5, h, 0.5, '#a07a54');
  const len = Math.min(3.2, h * 0.62);
  for (let i = 0; i < 7; i++) s.add('frond', x, y + h, z, len, len * (0.7 + (i % 3) * 0.3), len * 0.62, LEAF[i % 4], { ry: i * 0.9 + x });
}

const shrub = (t, x, y, z, size) => {
  t.s.add('box', x, y + size * 0.2, z, size, size * 0.4, size, '#9a5b40');
  t.s.add('tuft', x, y + size * 0.7, z, size * 1.3, size * 1.1, size * 1.3, LEAF[Math.abs(Math.round(x + z)) % 4]);
};

// A roof deck with a ring and an H whose top is exactly the collision height
function helipad(t, x, z, top, d) {
  const { s } = t;
  s.add('cyl', x, top - 0.2, z, d, 0.4, d, '#4d5358');
  s.add('disc', x, top + 0.02, z, d * 0.86, 1, d * 0.86, '#f3c94a');
  s.add('disc', x, top + 0.04, z, d * 0.72, 1, d * 0.72, '#4d5358');
  for (const e of [-1, 1]) s.add('floor', x + e * d * 0.12, top + 0.07, z, d * 0.07, 1, d * 0.36, WHITE);
  s.add('floor', x, top + 0.07, z, d * 0.18, 1, d * 0.07, WHITE);
  for (let i = 0; i < 4; i++) s.add('hip', x + Math.cos(i * 1.57) * d * 0.47, top + 0.05, z + Math.sin(i * 1.57) * d * 0.47, 0.4, 0.26, 0.4, RED, { kind: 'glow' });
}

// The line along the top of the walls that draws the skyline after dark
const crownLine = (t) => neonRing(t, t.plan.blocks[0], t.H + 0.85, 0.3);

// A line round the walls, not a plate: a plate paints the whole roof
function neonRing(t, r, y, out = 0.3) {
  for (const w of walls(t.s, r)) {
    // thick enough to stay more than a pixel across town
    w.pane(0, y, w.len + out * 2, 0.34, t.neon, out, { kind: 'glow' });
    w.add('floor', 0, y + 0.17, out - 0.15, w.len + out * 2, 1, 0.3, t.neon, { kind: 'glow' });
  }
}

// A shaft of glass wrapping one corner from the canopy to above the roof, a lamp column after dark
function glassCorner(t, r, e) {
  const { s, H, plan } = t;
  const size = Math.min(7, plan.S * 0.3);
  const at = plan.box(e * (plan.L / 2 - size / 2 + 0.35), (t.n % 4 < 2 ? 1 : -1) * (plan.S / 2 - size / 2 + 0.35), size, size, 0);
  const pale = mix(t.tint[1], t.tint[0], 0.35);
  s.add('box', at.x, (LOBBY + H) / 2 + 1, at.z, size, H - LOBBY + 2, size, pale, { kind: 'glass', lit: 0.55 });
  const [count, f] = floorsOf(LOBBY, H);
  for (let j = 0; j <= count; j++) ring(s, at, LOBBY + j * f, 0.14, 0.08, t.frame);
  neonRing(t, at, H + 2, 0.1);
}

// How each design puts its blocks together. blocks[0] is the whole footprint
const DESIGNS = {
  deco(t, [full, ...tiers]) {
    const { s, H, plan } = t;
    t.skin(full, LOBBY, full.top);
    roof(t, full, full.top, false);
    neonRing(t, full, full.top + 0.85, 0.3);
    let from = full.top;
    // the two shoulders of a spine stand beside it, everything else stacks
    for (const r of plan.spine ? tiers.slice(0, 2) : []) {
      t.skin(r, full.top, r.top);
      roof(t, r, r.top, false);
      neonRing(t, r, r.top + 0.85, 0.2);
    }
    const stack = plan.spine ? tiers.slice(2) : tiers;
    stack.forEach((r, i) => {
      if (r.top <= H + 5 && H >= 26 && i < stack.length - 1) {
        t.skin(r, from, r.top);
        roof(t, r, r.top, false);
        neonRing(t, r, r.top + 0.85, 0.2);
      } else {
        solid(s, r, from, r.top, mix(t.wall, WHITE, 0.25 + i * 0.18));
        for (const w of walls(s, r)) {
          const ribs = bayCount(w.len, 3);
          for (let k = 0; k <= ribs; k++) w.add('slab', (k / ribs - 0.5) * (w.len - 0.5), (from + r.top) / 2 + 0.5, 0.15, 0.4, r.top - from + 1, 0.35, WHITE);
          for (let k = 0; k < ribs; k++) w.pane(((k + 0.5) / ribs - 0.5) * (w.len - 0.5), (from + r.top) / 2, 0.8, (r.top - from) * 0.7, t.tint[0], 0.06, { kind: 'glass', lit: 0.85 });
        }
        neonRing(t, r, r.top - 0.1, 0.2);
      }
      from = r.top;
    });
    // a pointed needle with two lit collars: a white round shaft up there is a chimney
    const tip = stack[stack.length - 1];
    s.add('cone', tip.x, from + 5.5, tip.z, 2.4, 11, 2.4, pick(COPPER, t.n + 4));
    for (const [up, d] of [[1.4, 2.5], [3.6, 1.9]]) s.add('cyl', tip.x, from + up, tip.z, d, 0.25, d, t.neon, { kind: 'glow' });
    mast(t, tip.x, tip.z, from + 10, 2.5);
  },

  sail(t, [full, ...steps]) {
    const { s, H, plan } = t;
    t.skin(full, LOBBY, H);
    roof(t, full, H);
    crownLine(t);
    const glass = mix(t.tint[1], t.tint[0], 0.45);
    // drawn in finer slices than are solid, each just under the lid, so nothing pokes through it
    const slices = 14;
    const wedge = plan.S * 0.86;
    const along = plan.long === 'x';
    for (let i = 0; i < slices; i++) {
      const r = plan.box(plan.e * ((i + 0.5) / slices - 0.5) * plan.L * 0.94, 0, (plan.L * 0.94) / slices, wedge, 0);
      solid(s, r, H, H + (plan.rise * i) / slices + 0.15, glass, 0, 'box', { kind: 'glass', lit: 0.1 });
    }
    // floor lines across the two gables, each as long as the slope leaves room for, and lamps behind them
    for (const e of [-1, 1]) {
      for (let h = 0, j = 0; h < plan.rise - 2; h += 3.4, j++) {
        const from = ((h + 1.6) / plan.rise) * plan.L * 0.94;
        const run = plan.L * 0.94 - from;
        const mid = plan.e * (from / 2);
        const at = plan.box(mid, e * (wedge / 2 + 0.04), 1, 1, 0);
        const lamps = plan.box(mid + plan.e * run * (rnd(j, t.seed + e) - 0.5) * 0.4, e * (wedge / 2 + 0.03), 1, 1, 0);
        const ry = along ? (e > 0 ? 0 : Math.PI) : (e * Math.PI) / 2;
        s.add('pane', at.x, H + h + 0.1, at.z, run, 0.3, 1, t.frame, { ry });
        s.add('pane', lamps.x, H + h + 0.85, lamps.z, run * 0.45, 1.1, 1, t.tint[1], { ry, kind: 'glass', lit: 0.6 });
      }
    }
    // the sloped lid over the steps, edged in neon
    const len = plan.L * 0.94;
    const tilt = Math.atan2(plan.rise, len) * plan.e;
    const wide = plan.S * 0.9;
    s.add('box', 0, H + plan.rise / 2 + 0.25, 0, along ? Math.hypot(len, plan.rise) : wide, 0.4, along ? wide : Math.hypot(len, plan.rise), pick(COPPER, t.n + 2), along ? { rz: tilt } : { rx: -tilt });
    for (const e of [-1, 1]) {
      const low = plan.box((-plan.e * len) / 2, (e * wide) / 2, 1, 1, 0);
      const high = plan.box((plan.e * len) / 2, (e * wide) / 2, 1, 1, 0);
      s.limb(low.x, H + 0.6, low.z, high.x, H + plan.rise + 0.6, high.z, 0.5, t.neon, { kind: 'glow' }, 'slab');
    }
    const end = steps[steps.length - 1];
    mast(t, end.x, end.z, H + plan.rise, 7);
  },

  pyramid(t, [full]) {
    const { s, H, plan } = t;
    t.skin(full, LOBBY, H);
    const cap = pick(COPPER, t.n);
    const up = plan.rise;
    ring(s, full, H, 0.9, 0.35, WHITE);
    neonRing(t, full, H + 0.65, 0.4);
    s.add('hip', 0, H + 0.4 + up / 2, 0, plan.L * 0.97, up, plan.S * 0.97, cap, { ry: plan.long === 'x' ? 0 : Math.PI / 2 });
    // lit dormers on the two long slopes, and neon down the four ridges
    for (const e of [-1, 1]) {
      const d = plan.box(0, e * plan.S * 0.34, plan.L * 0.2, plan.S * 0.16, 0);
      s.add('box', d.x, H + up * 0.27, d.z, d.w, 2.6, d.d, mix(cap, WHITE, 0.6));
      // its own little roof, or it is a crate left on the slope
      s.add('hip', d.x, H + up * 0.27 + 1.75, d.z, plan.L * 0.2 + 0.7, 0.9, plan.S * 0.16 + 0.5, mix(cap, '#000000', 0.2), { ry: plan.long === 'x' ? 0 : Math.PI / 2 });
      const g = plan.box(0, e * (plan.S * 0.42 + 0.03), 1, 1, 0);
      s.add('pane', g.x, H + up * 0.27 + 0.2, g.z, plan.L * 0.17, 1.6, 1, '#cfe9f2', { ry: plan.long === 'x' ? (e > 0 ? 0 : Math.PI) : (e * Math.PI) / 2, kind: 'glass', lit: 0.9 });
      for (const k of [-1, 1]) {
        const foot = plan.box(k * plan.L * 0.485, e * plan.S * 0.485, 1, 1, 0);
        const tip = plan.box(k * plan.L * 0.214, 0, 1, 1, 0);
        s.limb(foot.x, H + 0.5, foot.z, tip.x, H + up + 0.45, tip.z, 0.32, t.neon, { kind: 'glow' }, 'slab');
      }
    }
    mast(t, 0, 0, H + up + 0.2, 7);
  },

  barrel(t, [full]) {
    const { s, H, plan } = t;
    t.skin(full, LOBBY, H);
    roof(t, full, H);
    const along = plan.long === 'x';
    const len = plan.L * 0.92;
    const vault = (at, long, grow, color, opt) => {
      const c = plan.box(at, 0, 1, 1, 0);
      const across = plan.r * 2 + grow;
      const up = plan.rise * 2 + grow;
      s.add('cyl', c.x, H, c.z, along ? up : across, long, along ? across : up, color, { ...opt, ...(along ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 }) });
    };
    const skin = pick(COPPER, t.n + 1);
    crownLine(t);
    vault(0, len, 0, skin);
    for (let i = 0; i <= 4; i++) vault((i / 4 - 0.5) * (len - 0.6), 0.6, 0.5, WHITE);
    // great arched windows at both ends, and a neon hoop round each
    for (const e of [-1, 1]) {
      vault((e * len) / 2 + e * 0.04, 0.1, -1.4, '#cfe9f2', { kind: 'glass', lit: 0.85 });
      vault((e * len) / 2 - e * 0.25, 0.25, 0.75, t.neon, { kind: 'glow' });
    }
  },

  disc(t, [full]) {
    const { s, H, plan } = t;
    const foot = full.top;
    t.skin(full, LOBBY, foot);
    roof(t, full, foot, false);
    neonRing(t, full, foot + 0.85, 0.3);
    const across = plan.shaft;
    s.add('cyl', 0, (foot + H) / 2, 0, across, H - foot, across, mix(t.tint[0], t.tint[1], 0.3), { kind: 'glass', lit: 0.03 });
    const [count, f] = floorsOf(foot, H);
    for (let j = 0; j < count; j++) {
      s.add('cyl', 0, foot + (j + 1) * f - 0.2, 0, across + 0.5, 0.4, across + 0.5, WHITE);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
        const lamp = rnd(t.seed + Math.floor((i + j * 2) / 3), j);
        // clear of the drum's own corners, or half of each pane sinks into it
        s.add('pane', Math.sin(a) * across * 0.505, foot + j * f + f * 0.45, Math.cos(a) * across * 0.505, across * 0.27, f - 0.7, 1, glassAt(t, foot + j * f, j), { ry: a, kind: 'glass', lit: lamp > 0.6 ? 0.7 : 0.03 });
      }
    }
    const d = plan.r * 2;
    s.add('cyl', 0, H + 2, 0, plan.S * 0.32, 4, plan.S * 0.32, t.concrete);
    s.add('cyl', 0, H + 4.1, 0, d * 0.86, 0.6, d * 0.86, WHITE);
    s.add('cyl', 0, H + 5.6, 0, d, 2.4, d, '#bfe2ee', { kind: 'glass', lit: 0.75 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      s.add('slab', Math.sin(a) * plan.r, H + 5.6, Math.cos(a) * plan.r, 0.22, 2.4, 0.22, WHITE, { ry: a });
    }
    s.add('cyl', 0, H + 6.82, 0, d + 1.3, 0.16, d + 1.3, t.neon, { kind: 'glow' });
    s.add('cyl', 0, H + 7.05, 0, d + 1.2, 0.4, d + 1.2, WHITE);
    s.add('cone', 0, H + 8.6, 0, d * 0.62, 2.8, d * 0.62, pick(COPPER, t.n));
    mast(t, 0, 0, H + 9.6, 6);
  },

  fins(t, [full, ...rows]) {
    const { s, H, plan } = t;
    t.skin(full, LOBBY, H);
    roof(t, full, H);
    const sides = walls(s, full);
    const blade = mix(pick(COPPER, t.n), WHITE, 0.5);
    for (const w of sides) {
      // the long walls wear the fins
      if ((w.side % 2 === 1) !== (plan.long === 'z')) continue;
      const count = bayCount(w.len, 3.8);
      const y0 = w.side % 2 ? 12.5 : LOBBY;
      for (let i = 0; i <= count; i++) {
        const u = (i / count - 0.5) * (w.len - 1);
        const top = Math.abs(u) < w.len * 0.16 ? rows[1].top : rows[0].top;
        w.add('slab', u, (y0 + top) / 2, 0.45, 1, top - y0, 1.1, blade);
        w.add('floor', u, top + 0.02, 0.45, 1, 1, 1.1, t.neon, { kind: 'glow' });
        w.pane(u, top - 1.2, 0.3, 2.4, t.neon, 1.02, { kind: 'glow' });
      }
      w.pane(0, H + 2, w.len - 1, 2.6, t.tint[0], -0.2, { kind: 'glass', lit: 0.3 });
    }
    machines(t, 0, 0, H, full.w * 0.7, full.d * 0.6);
  },

  twin(t, [full, tall, low, link]) {
    const { s, H } = t;
    t.skin(full, LOBBY, full.top);
    roof(t, full, full.top, false);
    for (const r of [tall, low]) {
      t.skin(r, full.top, r.top);
      roof(t, r, r.top);
      neonRing(t, r, r.top + 0.85, 0.3);
      machines(t, r.x, r.z, r.top, r.w * 0.8, r.d * 0.7);
    }
    mast(t, tall.x, tall.z, tall.top + 1, 9);
    // the bridge between the two, two storeys of glass on a lift shaft
    solid(s, link, full.top, link.top, mix(t.tint[0], t.tint[1], 0.5), 0, 'box', { kind: 'glass', lit: 0.4 });
    const y = link.top - 2.4;
    const across = t.plan.long === 'x';
    const deck = t.plan.box(0, 0, 7.6, t.plan.S * 0.34, link.top);
    solid(s, deck, y - 2.4, y + 2.4, WHITE, 0, 'slab');
    for (const w of walls(s, deck)) if ((w.side % 2 === 1) === !across) for (const up of [-1.1, 1.1]) strip(w, y + up, 1.6, '#9fd4e6', 0.06, 0.2, 0.6);
    neonRing(t, deck, y - 2.5, 0.05);
  },

  split(t, [full, tall, other]) {
    t.skin(full, LOBBY, full.top);
    roof(t, full, full.top, false);
    t.skin(tall, full.top, tall.top);
    t.skin(other, full.top, other.top, t.skinName === 'curtain' ? 'ribbon' : 'curtain');
    for (const r of [tall, other]) {
      roof(t, r, r.top);
      neonRing(t, r, r.top + 0.85, 0.3);
    }
    mast(t, tall.x, tall.z, tall.top, 10);
    machines(t, other.x, other.z, other.top, other.w * 0.8, other.d * 0.7);
  },

  terraces(t, blocks) {
    const { s } = t;
    let from = LOBBY;
    blocks.forEach((r, i) => {
      t.skin(r, from, r.top);
      roof(t, r, r.top, false);
      from = r.top;
      const up = blocks[i + 1];
      const open = (x, z) => !up || Math.abs(x - up.x) > up.w / 2 + 0.8 || Math.abs(z - up.z) > up.d / 2 + 0.8;
      // a garden on whatever the next floor up leaves open
      for (const w of walls(s, r)) {
        const count = bayCount(w.len, 3.6);
        for (let k = 0; k < count; k++) {
          const [x, z] = w.at(((k + 0.5) / count - 0.5) * w.len, -1);
          if (open(x, z)) shrub(t, x, r.top, z, 1.1);
        }
      }
      if (!up) return;
      const gx = (r.x - up.x) * 2.4 + r.x;
      const gz = (r.z - up.z) * 2.4 + r.z;
      const [px, pz] = [Math.max(r.x - r.w / 2 + 2.6, Math.min(r.x + r.w / 2 - 2.6, gx)), Math.max(r.z - r.d / 2 + 2.6, Math.min(r.z + r.d / 2 - 2.6, gz))];
      if (!open(px, pz)) return;
      if (i) palm(t, px, r.top, pz, 4.2);
      else {
        s.add('floor', px, r.top + 0.12, pz, 3.6, 1, 3.6, '#35b9cf', { kind: 'glass', lit: 0.5 });
        palm(t, px + 1.9, r.top, pz + 1.9, 3.6);
      }
    });
    const top = blocks[blocks.length - 1];
    neonRing(t, top, top.top + 0.85, 0.3);
    mast(t, top.x, top.z, top.top, 5);
    palm(t, top.x + top.w * 0.22, top.top, top.z + top.d * 0.18, 4.6);
  },

  sky(t, [full, cap]) {
    const { s, H } = t;
    const floor = H - 15;
    const lid = floor + 9;
    t.skin(full, LOBBY, floor);
    t.skin(full, lid, H);
    ring(s, full, floor, 0.8, 0.4, WHITE);
    ring(s, full, lid, 0.8, 0.4, WHITE);
    neonRing(t, full, lid - 0.5, 0.45);
    // open on all four sides: a lift core, four legs and a garden between them
    const core = { x: 0, z: 0, w: full.w - 6, d: full.d - 6 };
    solid(s, core, floor, lid, t.concrete);
    for (const w of walls(s, core)) {
      strip(w, floor + 4.5, 8, t.tint[1], 0.08, 1.2);
      for (let i = 1; i < 6; i++) w.pane((i / 6 - 0.5) * w.len, floor + 4.5, 0.3, 8.6, t.frame, 0.12);
    }
    for (const [x, z] of corners(full, 0.7)) s.add('box', x, floor + 4.5, z, 1.4, 9, 1.4, mix(t.wall, WHITE, 0.4));
    s.add('floor', 0, floor + 0.44, 0, full.w - 1, 1, full.d - 1, '#6fae5a');
    for (const w of walls(s, full)) {
      const [x, z] = w.at(w.len * (w.side < 2 ? 0.16 : -0.16), -1.5);
      palm(t, x, floor + 0.4, z, 6.4);
    }
    for (const w of walls(s, full)) {
      w.pane(0, floor + 1.3, w.len - 5, 1, '#bfe6ee', -0.2, { kind: 'glass', lit: 0 });
      for (const e of [-0.28, 0, 0.28]) {
        const [x, z] = w.at(e * w.len, -1.4);
        shrub(t, x, floor + 0.4, z, 1.3);
      }
    }
    roof(t, full, H);
    solid(s, cap, H, cap.top, t.concrete);
    ring(s, cap, cap.top, 0.4, 0.2, WHITE);
    mast(t, 0, 0, cap.top, 8);
  },

  rounded(t, [full, cap]) {
    const { s, H } = t;
    t.skin(full, LOBBY, H, 'rounded');
    // a square rim would hang in the air past the round corners, so the roof is round-cornered too
    const bend = Math.min(5, Math.min(full.w, full.d) * 0.26);
    const lid = (y0, y1, grow, color, opt) => {
      const y = (y0 + y1) / 2;
      s.add('box', full.x, y, full.z, full.w - bend * 2, y1 - y0, full.d + grow, color, opt);
      s.add('box', full.x, y, full.z, full.w + grow, y1 - y0, full.d - bend * 2, color, opt);
      for (const [x, z] of corners(full, bend)) s.add('cyl', x, y, z, bend * 2 + grow, y1 - y0, bend * 2 + grow, color, opt);
    };
    lid(H - 1.2, H + 0.05, 0.4, t.deck);
    lid(H - 0.45, H - 0.05, 0.8, t.neon, { kind: 'glow' });
    const R = Math.min(cap.w, cap.d) * 0.3;
    const top = cap.top;
    s.add('box', 0, (H + top) / 2, 0, cap.w - R * 2, top - H, cap.d, WHITE);
    s.add('box', 0, (H + top) / 2, 0, cap.w, top - H, cap.d - R * 2, WHITE);
    for (const [x, z] of corners(cap, R)) {
      s.add('cyl', x, (H + top) / 2, z, R * 2, top - H, R * 2, WHITE);
      s.add('cyl', x, top - 0.6, z, R * 2 + 0.3, 0.2, R * 2 + 0.3, t.neon, { kind: 'glow' });
    }
    for (const w of walls(s, cap)) {
      w.pane(0, H + 1.6, w.len - R * 2, 1.6, t.tint[1], 0.06, { kind: 'glass', lit: 0.8 });
      w.pane(0, top - 0.6, w.len - R * 2, 0.2, t.neon, 0.15, { kind: 'glow' });
    }
    mast(t, 0, 0, top, 9);
  },

  brace(t, [full, cap]) {
    const { s, H, plan } = t;
    t.skin(full, LOBBY, H);
    roof(t, full, H);
    crownLine(t);
    const [count, f] = floorsOf(LOBBY, H, Math.max(14, plan.L * 0.55));
    const color = mix(t.wall, WHITE, 0.7);
    for (const w of walls(s, full)) {
      const half = w.len / 2 - 0.4;
      for (let j = 0; j < count; j++) {
        const y = LOBBY + j * f;
        // the blade signs' walls stay flat below them
        for (const e of [-1, 1]) {
          const [x0, z0] = w.at(-e * half, 0.42);
          const [x1, z1] = w.at(e * half, 0.42);
          if (w.side % 2 && y < 11) continue;
          s.limb(x0, y, z0, x1, y + f, z1, 0.5, color, undefined, 'slab');
        }
        w.add('slab', 0, y + f, 0.35, w.len, 0.5, 0.4, color);
      }
    }
    solid(s, cap, H, cap.top, DARK);
    neonRing(t, cap, cap.top - 0.4, 0.2);
    mast(t, 0, 0, cap.top, 12);
  },

  plant(t, [full, screen]) {
    const { s, H } = t;
    t.skin(full, LOBBY, H);
    ring(s, full, H - 0.2, 0.7, 0.45, t.concrete);
    roof(t, full, H);
    crownLine(t);
    solid(s, screen, H, screen.top, mix(t.wall, CONCRETE, 0.5));
    for (const w of walls(s, screen)) for (let i = 0; i < 4; i++) w.pane(0, H + 0.7 + i * 0.65, w.len - 0.8, 0.22, DARK, 0.04);
    neonRing(t, screen, screen.top, 0.1);
    // the firm's name stands on the roof, facing both long sides
    const name = pick(NAMES, t.n);
    for (const w of walls(s, screen)) {
      if ((w.side % 2 === 1) !== (t.plan.long === 'z')) continue;
      const [x, z] = w.at(0, 0.15);
      w.pane(0, screen.top + 1.7, w.len, 2.7, '#1d1b30', 0.05);
      write(s, name, x, screen.top + 1.7, z, 2.2, t.neon, { ry: w.ry, kind: 'glow', max: w.len * 0.92 });
    }
    mast(t, screen.x + screen.w * 0.3, screen.z, screen.top, 6);
    machines(t, -full.w * 0.3, full.d * 0.28, H, full.w * 0.34, full.d * 0.3);
  },

  pylon(t, [full, post]) {
    const { s, H, n } = t;
    t.skin(full, LOBBY, H);
    roof(t, full, H, false);
    crownLine(t);
    machines(t, 0, 0, H, full.w * 0.6, full.d * 0.6);
    // a corner tower carrying the house's name from top to bottom
    const big = { x: post.x, z: post.z, w: post.w + 0.5, d: post.d + 0.5 };
    const color = pick(['#2a2540', '#7a2f4f', '#1d5357', '#31406e'], n);
    solid(s, big, LOBBY, post.top, color);
    for (const y of [post.top, post.top + 0.7]) ring(s, big, y, 0.3, 0.35 - (y - post.top) * 0.3, WHITE);
    neonRing(t, big, post.top - 0.5, 0.1);
    s.add('nut', post.x, post.top + 2.2, post.z, 2.4, 2.8, 2.4, t.neon, { kind: 'glow' });
    const word = pick(PYLONS, n);
    const step = Math.min(3, (post.top - LOBBY - 4) / word.length);
    const faces = walls(s, big).filter((w) => (w.side % 2 ? Math.sign(post.x) === (w.side === 1 ? 1 : -1) : Math.sign(post.z) === (w.side === 0 ? 1 : -1)));
    for (const w of faces) {
      const [x, z] = w.at(0, 0.08);
      [...word].forEach((ch, i) => write(s, ch, x, post.top - 2 - (i + 0.5) * step, z, step * 0.72, t.neon, { ry: w.ry, kind: 'glow', max: 2 }));
    }
  },

  helipad(t, [full, pad]) {
    const { s, H, plan } = t;
    t.skin(full, LOBBY, H);
    ring(s, full, H - 0.2, 0.7, 0.45, WHITE);
    roof(t, full, H);
    crownLine(t);
    glassCorner(t, full, -plan.e);
    for (const [x, z] of corners(pad, pad.w * 0.18)) s.add('slab', x, (H + pad.top) / 2, z, 0.35, pad.top - H, 0.35, DARK);
    solid(s, { ...pad, w: pad.w * 0.5, d: pad.w * 0.5 }, H, pad.top - 0.4, t.concrete);
    helipad(t, pad.x, pad.z, pad.top, pad.w);
    const rest = plan.box(-plan.e * plan.L * 0.24, 0, plan.L * 0.4, plan.S * 0.7, H);
    machines(t, rest.x, rest.z, H, rest.w, rest.d);
    mast(t, rest.x, rest.z, H + 1.4, 7);
  },
};

const FRONT = { '+z': 0, '+x': 1, '-z': 2, '-x': 3 };

// The street floor: a stone base, a lobby under a canopy with its revolving door, and something on the forecourt
function lobby(t, full) {
  const { s, n, b } = t;
  const stone = mix(t.wall, '#857d70', 0.6);
  solid(s, full, 0, LOBBY, stone);
  ring(s, full, 0.35, 0.7, 0.14, mix(stone, '#000000', 0.3));
  ring(s, full, LOBBY - 0.22, 0.45, 0.4, mix(stone, WHITE, 0.55));
  const front = FRONT[b.face] || 0;
  const resort = b.style === 'tropical-resort-condo';
  for (const w of walls(s, full)) {
    if (w.side !== front) {
      strip(w, 2.2, 2.8, t.tint[0], 0.05, 1.8);
      odd(t, w, 2.2, 2.8, bayCount(w.len - 1.8, 4), -1, t.tint[0], PANE_OUT, w.len - 1.8);
    }
    const bays = bayCount(w.len, 4.2);
    for (let i = 0; i <= bays; i++) {
      const u = (i / bays - 0.5) * (w.len - 0.7);
      if (w.side !== front || Math.abs(u) > w.len * 0.24) w.pane(u, LOBBY / 2, 0.6, LOBBY, mix(stone, WHITE, 0.4), 0.14);
    }
  }
  const w = walls(s, full)[front];
  const wide = w.len * 0.46;
  w.pane(0, 1.9, wide, 3.8, DARK, 0.07);
  // the lobby behind the glass: lamps lit day and night
  for (let i = 0; i < 4; i++) w.pane(((i + 0.5) / 4 - 0.5) * wide, 1.85, wide / 4 - 0.18, 3.4, '#cfe4e4', 0.1, { kind: 'glass', lit: 0.75 });
  w.pane(0, 3.35, wide - 0.3, 0.12, '#ffe2a6', 0.14, { kind: 'glow', near: true });
  w.add('post', 0, 1.45, 0.45, 2.6, 2.9, 2.6, '#d8f0f4', { kind: 'glass', lit: 0.5 });
  w.add('disc', 0, 2.92, 0.45, 2.75, 1, 2.75, '#c9a24a', { near: true });
  // the brass uprights of its leaves, each on the face of the drum
  for (const u of [-0.92, 0, 0.92]) w.pane(u, 1.45, 0.12, 2.9, '#c9a24a', 0.47 + Math.sqrt(1.69 - u * u), { near: true });
  w.add('slab', 0, 4, 1.45, wide * 0.92, 0.3, 2.9, resort ? WHITE : '#3d444c');
  w.pane(0, 4, wide * 0.92, 0.12, t.neon, 2.93, { kind: 'glow' });
  w.pane(0, 4.6, wide * 0.8, 0.9, '#1d1b30', 2.8);
  const [sx, sz] = w.at(0, 2.84);
  write(s, resort ? pick(HOTEL_NAMES, n) : pick(NAMES, n), sx, 4.6, sz, 0.66, t.neon, { ry: w.ry, max: wide * 0.74, kind: 'glow', near: true });
  for (const e of [-1, 1]) {
    w.add('post', e * wide * 0.42, 2, 2.6, 0.26, 4, 0.26, '#d9dee0');
    w.add('box', e * (wide / 2 + 0.8), 0.35, 0.9, 1, 0.7, 1, '#8d857a', { near: true });
    w.add('tuft', e * (wide / 2 + 0.8), 1.15, 0.9, 1.3, 1.1, 1.3, LEAF[n % 4], { near: true });
  }
  // art or water by one end of the front, inside the paved lot
  const u = t.plan.e * (w.len / 2 - 1.7);
  if (w.len / 2 - 1.7 < wide / 2 + 2.6) return;
  if (n % 2) {
    w.add('cyl', u, 0.25, 1.6, 2.6, 0.5, 2.6, '#cfc7b6', { near: true });
    w.add('disc', u, 0.52, 1.6, 2.2, 1, 2.2, '#4fc3dc', { near: true });
    w.add('taper', u, 1, 1.6, 0.6, 1.1, 0.6, '#cfc7b6', { near: true });
    for (let i = 0; i < 5; i++) w.add('pane', u + Math.cos(i * 1.26) * 0.3, 1.75, 1.6 + Math.sin(i * 1.26) * 0.3, 0.07, 0.8, 1, '#bfeeff', { kind: 'glow', rz: Math.cos(i * 1.26) * 0.6, near: true });
  } else {
    w.add('box', u, 0.45, 1.6, 1.2, 0.9, 1.2, '#8d857a', { near: true });
    w.add('ring', u, 2.1, 1.6, 2.4, 2.4, 3, pick(['#e4572e', '#f6ae2d', '#2e86ab', '#ff4fa0'], n), { rz: 0.5, near: true });
    w.add('nut', u, 2.1, 1.6, 0.9, 0.9, 0.9, '#d9dee0', { near: true });
  }
}

// how far each wall covering stands proud, so neon sits on it and does not hang in the air like tape
const PROUD = { curtain: 0.3, ribbon: 0.44, grid: 0.33, piers: 0.55, balcony: 1.06 };

// Neon running up the building, in one of four ways. Designs that already wear neon on top get the quieter ones
function neon(t, full) {
  const { s, n, b } = t;
  const front = walls(s, full)[FRONT[b.face] || 0];
  const top = full.top;
  const mid = (LOBBY + top) / 2;
  const out = PROUD[t.skinName];
  // darker than the paint but not black, or by day it is a slot cut in the tower
  const back = mix(t.wall, '#2a2540', 0.3);
  const stone = mix(t.wall, WHITE, 0.55);
  // corner strips would hang a metre off a balcony tower where it has no balcony, low down
  const kind = t.skinName === 'balcony' && n % 4 === 0 ? 1 : n % 4;
  if (kind === 0) for (const e of [-1, 1]) for (const w of walls(s, full)) w.pane(e * (w.len / 2 - 0.05), mid, 0.45, top - LOBBY, t.neon, out + 0.06, { kind: 'glow' });
  else if (kind === 1) {
    // two tubes on a pilaster of their own
    const u = t.plan.e * front.len * 0.3;
    front.add('slab', u, mid, out / 2, 1.9, top - LOBBY, out, back);
    for (const d of [-0.55, 0.55]) front.pane(u + d, mid, 0.34, top - LOBBY - 0.8, t.neon, out + 0.03, { kind: 'glow' });
  } else if (kind === 2) {
    const y = LOBBY + (top - LOBBY) * 0.62;
    ring(s, full, y - 0.4, 0.46, out, WHITE);
    for (const at of [y, top - 0.6]) neonRing(t, full, at, out + 0.05);
  } else {
    // three short bars at the head of every face
    for (const w of walls(s, full)) {
      // on a stepped stone panel: a dark plate up there looks like a blank sign
      w.add('slab', 0, top - 3.2, out / 2, 2.6, 4, out, stone);
      w.add('slab', 0, top - 3.2, out / 2, 0.86, 6, out + 0.01, stone);
      for (const k of [-1, 0, 1]) w.pane(k * 0.85, top - 3.2, 0.34, k ? 3.4 : 5.2, t.neon, out + 0.03, { kind: 'glow' });
    }
  }
}

export function buildTower(s, b) {
  s.at(b.x, b.z);
  const plan = towerPlan(b);
  const { n } = plan;
  const mirror = b.style === 'mirror-skyscraper';
  const resort = b.style === 'tropical-resort-condo';
  const skinName = pick(mirror ? ['curtain', 'curtain', 'curtain', 'ribbon', 'curtain', 'piers'] : resort ? ['balcony', 'balcony', 'ribbon'] : ['ribbon', 'grid', 'piers', 'grid', 'curtain'], n * 5 + Math.floor(n / 6));
  const t = {
    s, b, plan, n, skinName, H: b.h, neon: b.neon,
    seed: b.x * 0.13 + b.z * 0.071,
    busy: pick([0.14, 0.26, 0.38, 0.52], n * 3 + Math.floor(n / 4)),
    rim: n % 3 ? pick(COPPER, n * 3 + Math.floor(n / 7)) : mix(b.color, WHITE, 0.6),
    deck: pick(DECKS, n * 7 + Math.floor(n / 9)),
    // blue-grey offices get warmer concrete than their paint, or they all look alike
    wall: b.color,
    concrete: mix(b.color, CONCRETE, 0.55),
    ends: n % 5 < 3 && skinName !== 'balcony',
    stone: pick(['#e9dcc3', '#d9a58c', '#b8c9c4', mix(b.color, WHITE, 0.25), '#c9b4d0'], n * 3 + Math.floor(n / 8)),
    frame: pick(['#d9dee0', '#f4eee2', '#2f4652', '#c9a86a', '#d9dee0'], n),
    tint: pick(TINTS, n * 7 + Math.floor(n / 5)),
    skin: (r, y0, y1, name = skinName) => {
      SKINS[name](t, r, y0, y1);
      if (t.ends && name !== 'rounded' && name !== 'balcony') endWalls(t, r, y0, y1);
    },
  };
  const [full] = plan.blocks;
  lobby(t, full);
  DESIGNS[plan.design](t, plan.blocks);
  // round corners, an open floor, braces, fins and a named corner tower leave no room for a strip
  if (!['rounded', 'sky', 'brace', 'fins', 'pylon'].includes(plan.design)) neon(t, full);
}
