
import { decorateRoof } from './Rooftops.js';
import { write, SHOP_NAMES, HOTEL_NAMES, DEPOT_NAMES } from './Lettering.js';

const ROOFS = ['#b4532f', '#9c4a2c', '#c26a3d', '#7a4a3a', '#5d6470', '#8a5a44'];
const DOORS = ['#2f6f73', '#a63d40', '#31506e', '#6b4a2f', '#d08c2e', '#3f6b45'];
const GLASS = ['#a9d6ea', '#c2e6e4', '#93c4e4', '#d2ece6', '#b9ccee'];
const CURTAINS = ['#f6e7c8', '#eda4ae', '#9fd6cb', '#f4c96a', '#cdb6ea', '#fbfbf6'];
const AWNINGS = ['#d9483b', '#1f8a8c', '#e0a030', '#d4608f', '#3f7fbf'];
const BRIGHT = ['#e4572e', '#2e86ab', '#f6ae2d', '#6fae2e', '#f7f7f2', '#ff6f91'];
const LEAVES = ['#3f7d3b', '#4b8c45', '#356b38', '#5c9a3c'];
const NEAR = { near: true };
const WHITE = '#f4eee2';
const IRON = '#3b3f45';

export const rnd = (a, b = 0) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

const pick = (list, v) => list[Math.floor(Math.abs(v) * list.length) % list.length];

// Local frame of one house: x along the street, +z towards it
function frame(s, b, r) {
  const turned = b.face === '+x' || b.face === '-x';
  const W = turned ? b.d : b.w;
  const D = turned ? b.w : b.d;
  const yaw = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[b.face] || 0;
  s.at(b.x, b.z, yaw);
  // side 0 front, 1 right, 2 back, 3 left; u runs along the wall
  const onWall = (side, u, out) => {
    if (side === 0) return [u, D / 2 + out, 0];
    if (side === 1) return [W / 2 + out, -u, Math.PI / 2];
    if (side === 2) return [-u, -D / 2 - out, Math.PI];
    return [-W / 2 - out, u, -Math.PI / 2];
  };
  const put = (shape, side, u, y, out, w, h, d, color, opt = {}) => {
    const [x, z, ry] = onWall(side, u, out);
    // Written out, not spread: this runs a million times while the city is built
    const { kind, lit, leaf, near, rx, rz } = opt;
    s.add(shape, x, y, z, w, h, d, color, { kind, lit, leaf, near, rx, rz, ry });
  };
  const pane = (side, u, y, w, h, color, out = 0.1, opt = {}) => put('pane', side, u, y, out, w, h, 1, color, opt);
  const slab = (side, u, y, w, h, d, color, opt = {}) => put('slab', side, u, y, d / 2, w, h, d, color, opt);
  // A sill, cornice or shelf that sticks out: only its top and front, 4 triangles
  const ledge = (side, u, y, w, h, d, color, opt = {}) => {
    put('floor', side, u, y + h / 2, d / 2, w, 1, d, color, opt);
    pane(side, u, y, w, h, color, d, opt);
  };
  const band = (y, h, d, color, opt) => {
    for (let side = 0; side < 4; side++) ledge(side, 0, y, (side % 2 ? D : W) + d * 2, h, d, color, opt);
  };
  const sign = (side, u, y, out, text, height, color, opts) => {
    const [x, z, ry] = onWall(side, u, out);
    write(s, text, x, y, z, height, color, { ry, near: true, ...opts });
  };
  const roll = (i) => rnd(b.x + i * 7.7, b.z - i * 3.3);
  let n = 0;
  // What is seen in a window: curtains, a blind or the sky in the glass
  const dress = (side, u, y, w, h, out, v) => {
    const q = rnd(v * 91, n);
    const cloth = pick(CURTAINS, q * 13);
    if (q < 0.34) {
      for (const e of [-1, 1]) pane(side, u + e * w * 0.36, y, w * 0.26, h - 0.06, cloth, out, NEAR);
    } else if (q < 0.54) {
      pane(side, u, y + h * 0.3, w - 0.08, h * 0.36, cloth, out, NEAR);
    } else if (q < 0.7) {
      pane(side, u - w * 0.1, y, w * 0.09, Math.min(h * 0.75, w * 1.1), '#a9cbd8', out, { rz: -0.55, near: true });
    } else if (q < 0.82) {
      // a house plant on the inner sill
      pane(side, u + w * 0.22, y - h / 2 + 0.1, 0.2, 0.18, '#b5653f', out, NEAR);
      pane(side, u + w * 0.22, y - h / 2 + 0.34, 0.36, 0.32, '#3f7d3b', out, { leaf: true, rz: 0.6, near: true });
    }
  };
  const glass = (side, u, y, w, h, out = 0.18, shop = false) => {
    n++;
    const v = rnd(b.x + n * 3.1, b.z + side);
    const tint = v > 0.93 ? '#e8c88c' : pick(GLASS, v * 7);
    const lit = shop ? 0.3 + v * 0.4 : v > 0.58 ? 0.55 + v * 0.45 : 0.03;
    pane(side, u, y, w, h, tint, out, { kind: 'glass', lit });
    // Not every back window needs dressing
    if (!shop && (side === 0 || n % 7 === 0)) dress(side, u, y, w, h, out + 0.03, v);
  };
  const window = (side, u, y, w, h, trim) => {
    pane(side, u, y, w + 0.34, h + 0.34, trim);
    glass(side, u, y, w, h);
    // the middle bar is left out round the sides and back, where nobody looks twice
    if (side === 0) pane(side, u, y, 0.1, h, trim, 0.24);
    if ((side === 0 && y < 10) || n % 4 === 1) ledge(side, u, y - h / 2 - 0.2, w + 0.48, 0.12, 0.3, trim, NEAR);
    if (side === 0 && y < 7) pane(side, u, y + h / 2 + 0.22, w + 0.5, 0.12, trim, 0.27, NEAR);
  };
  const row = (side, y, w, h, gap, trim, skip = null) => {
    const len = (side % 2 ? D : W) - 1.4;
    const count = Math.max(1, Math.floor(len / (w + gap)));
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * (len / count);
      if (!skip || !skip(u)) window(side, u, y, w, h, trim);
    }
    return count;
  };
  return { s, b, r, W, D, H: b.h, put, pane, slab, ledge, band, sign, roll, glass, window, row, wall: b.color };
}

const bush = (k, side, u, y, out, w, h, color) => k.put('hip', side, u, y + h / 2, out, w, h, w * 0.7, color, { leaf: true, near: true });

const flowerBox = (k, side, u, y, w, v) => {
  k.ledge(side, u, y, w, 0.22, 0.34, '#9a5b40', NEAR);
  for (const e of [-1, 1]) bush(k, side, u + e * w * 0.24, y + 0.1, 0.22, w * 0.5, 0.3, pick(LEAVES, v * 7 + e * 0.3));
  k.pane(side, u - w * 0.18, y + 0.22, 0.14, 0.14, pick(BRIGHT, v * 9), 0.37, { rz: 0.78, near: true });
};

const shutters = (k, u, y, w, h, color) => {
  for (const e of [-1, 1]) {
    const at = u + e * (w / 2 + 0.4);
    k.pane(0, at, y, 0.42, h + 0.15, color, 0.14);
  }
};

const ac = (k, side, u, y) => {
  k.ledge(side, u, y, 0.8, 0.48, 0.38, '#d8dbd8', NEAR);
  k.pane(side, u, y, 0.56, 0.3, '#697377', 0.4, NEAR);
};

const drainPipe = (k, side, u) => k.put('post', side, u, k.H / 2, 0.16, 0.13, k.H - 0.1, 0.13, '#8d959a', NEAR);

const wallLamp = (k, u, y, side = 0) => {
  k.pane(side, u, y, 0.24, 0.4, IRON, 0.19, NEAR);
  k.pane(side, u, y, 0.13, 0.26, '#ffe2a6', 0.23, { kind: 'glow', near: true });
};

const meter = (k, side, u) => {
  k.pane(side, u, 1.4, 0.5, 0.68, '#98a2a7', 0.12, NEAR);
  k.pane(side, u, 1.52, 0.22, 0.22, WHITE, 0.2, { rz: 0.78, near: true });
  k.pane(side, u, 0.55, 0.07, 1.1, '#5a6064', 0.06, NEAR);
};

const houseNumber = (k, u, y, out = 0.22) => k.sign(0, u, y, out, String(11 + Math.floor(k.roll(5) * 88)), 0.24, '#33373d');

// Leaves climbing up a wall
const climber = (k, side, u, top) => {
  const n = Math.min(7, Math.ceil(top / 0.7));
  const step = top / n;
  for (let i = 0; i < n; i++) {
    const v = k.roll(i + side);
    const x = u + (v - 0.5) * 0.45;
    const y = (i + 0.5) * step;
    const w = 0.55 + v * 0.45 * (1 - i / (n + 2));
    k.pane(side, x, y, w, step * 0.9, pick(LEAVES, v * 9), 0.04 + (i % 2) * 0.025, { leaf: true, rz: (v - 0.5) * 0.9, near: true });
    k.pane(side, x - (v - 0.5) * 0.6, y + step * 0.45, w * 0.6, step * 0.7, pick(LEAVES, v * 5), 0.055, { leaf: true, rz: (0.5 - v) * 1.2, near: true });
    if (i % 2) k.pane(side, x + 0.1, y, 0.14, 0.14, '#e8588a', 0.09, { rz: 0.8, near: true });
  }
};

// A painted sunset with a palm on a blank side wall
const mural = (k, side, y, w, h) => {
  const v = k.roll(11);
  const low = y - h / 2;
  k.pane(side, 0, y, w, h, pick(['#f7a46b', '#7fd0cc', '#f48fb1', '#ffd27a'], v), 0.04);
  k.put('disc', side, w * 0.12, low + h * 0.55, 0.07, h * 0.62, 1, h * 0.62, '#fff0a8', { rx: Math.PI / 2 });
  ['#2e86ab', '#48a9bd', '#1f6f8b'].forEach((c, i) => k.pane(side, 0, low + h * (0.33 - i * 0.12), w - 0.1, h * 0.12, c, 0.09));
  const px = -w * 0.28;
  k.pane(side, px, low + h * 0.42, 0.16, h * 0.75, '#5c3d33', 0.11, { rz: -0.1 });
  for (const a of [-0.5, 0.25, 1.15, 2, 2.85, 3.6]) {
    k.pane(side, px + 0.05 + Math.cos(a) * h * 0.17, low + h * 0.79 + Math.sin(a) * h * 0.11, h * 0.36, h * 0.07, '#245c3c', 0.13, { rz: a * 0.8 });
  }
};

const door = (k, u, w = 1.2, h = 2.3, color = pick(DOORS, k.r)) => {
  k.pane(0, u, h / 2 + 0.1, w + 0.36, h + 0.36, WHITE);
  k.pane(0, u, h / 2 + 0.05, w, h, color, 0.18);
  k.pane(0, u, h * 0.73, w * 0.56, h * 0.28, '#9ac3c6', 0.21, { kind: 'glass', lit: 0.45 });
  for (const y of [0.14, 0.45]) k.pane(0, u, h * y, w * 0.68, 0.06, WHITE, 0.21, NEAR);
  k.pane(0, u + w * 0.33, h * 0.48, 0.09, 0.2, '#e6c766', 0.24, NEAR);
  k.ledge(0, u, 0.09, w + 0.7, 0.14, 0.55, '#c3b9a8', NEAR);
};

const garage = (k, u, w, h, color) => {
  k.pane(0, u, h / 2 + 0.1, w + 0.3, h + 0.2, WHITE);
  k.pane(0, u, h / 2 + 0.05, w, h, color, 0.14);
  for (const i of [1, 2, 3]) k.pane(0, u, (h * i) / 4, w, 0.06, '#666c70', 0.17, NEAR);
};

const parapet = (k, color, t = 0.32, h = 0.9) => {
  const { s, W, D, H } = k;
  s.add('box', 0, H + 0.02, 0, W - 0.4, 0.06, D - 0.4, '#8b8984');
  const y = H + h / 2 - 0.2;
  for (let side = 0; side < 4; side++) {
    const len = (side % 2 ? D : W) + 0.24;
    k.put('floor', side, 0, y + h / 2, 0.12 - t / 2, len, 1, t, color);
    k.pane(side, 0, y, len, h, color, 0.12);
  }
};

const roofPlant = (k) => {
  const { s, W, D, H, r } = k;
  s.add('box', (r - 0.5) * W * 0.4, H + 1.2, -D * 0.16, Math.min(4, W * 0.3), 2.4, Math.min(3.6, D * 0.3), '#cfc8bb');
  for (let i = 0; i < 2; i++) {
    s.add('box', -(r - 0.5) * W * 0.5 + i * 1.9 - 1, H + 0.6, D * 0.16, 1.4, 1.1, 1.2, '#9aa3a8');
    s.add('cyl', -(r - 0.5) * W * 0.5 + i * 1.9 - 1, H + 1.2, D * 0.16, 0.9, 0.12, 0.9, '#4b5458');
  }
};

const awning = (k, y, w) => {
  const c = pick(AWNINGS, k.r * 3);
  const n = Math.max(4, Math.round(w / 0.8));
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (w / n);
    const color = i % 2 ? '#fbf6ea' : c;
    k.s.add('pane', x, y, k.D / 2 + 0.75, w / n, 1.7, 1, color, { rx: 0.42 - Math.PI / 2 });
    // every other stripe hangs down as a valance
    if (!(i % 2)) k.s.add('pane', x, y - 0.5, k.D / 2 + 1.53, w / n, 0.3, 1, color, NEAR);
  }
};

const towel = (k, side, u, y, deep, v) => k.pane(side, u, y + 0.88, 0.6, 0.55, pick(BRIGHT, v * 7), deep + 0.05, NEAR);

const furnish = (k, side, u, y, w, deep, v) => {
  const at = u - w * 0.34;
  k.pane(side, at, y + 0.24, 0.32, 0.3, '#b5653f', deep * 0.55, NEAR);
  bush(k, side, at, y + 0.36, deep * 0.55, 0.55, 0.55, pick(LEAVES, v * 5));
  if (v > 0.7) return towel(k, side, u + w * 0.2, y, deep, v);
  k.put('floor', side, u + w * 0.2, y + 0.45, deep * 0.5, 0.5, 1, 0.5, pick(BRIGHT, v * 11), NEAR);
  k.pane(side, u + w * 0.2, y + 0.78, 0.5, 0.6, pick(BRIGHT, v * 11), deep * 0.26, NEAR);
  k.pane(side, u + w * 0.2, y + 0.25, 0.1, 0.32, IRON, deep * 0.5, NEAR);
};

const balcony = (k, side, u, y, w, color, deep = 1.3) => {
  k.ledge(side, u, y, w, 0.18, deep, WHITE);
  // an iron railing is bars you can see through; a solid dark panel reads as a black box
  if (color === IRON) {
    const n = Math.round(w / 0.4);
    for (let i = 0; i <= n; i++) k.pane(side, u + (i / n - 0.5) * (w - 0.08), y + 0.6, 0.07, 0.95, IRON, deep - 0.05, NEAR);
  } else k.pane(side, u, y + 0.62, w, 0.85, color, deep - 0.05);
  k.pane(side, u, y + 1.1, w + 0.1, 0.09, color === IRON ? IRON : WHITE, deep - 0.02);
  const v = rnd(u + k.b.x, y + side + k.b.z);
  if (v > 0.55) furnish(k, side, u, y, w, deep, v);
};

// What stands in a shop window, between sill height (0.9) and the top
const DISPLAYS = [
  function clothes(k, u, gw, v) {
    for (const e of [-0.24, 0.24]) {
      const x = u + e * gw;
      k.pane(0, x, 1.72, 0.46, 0.68, pick(BRIGHT, v * 5 + e), 0.23, NEAR);
      k.pane(0, x, 1.17, 0.32, 0.46, '#3c4a6b', 0.23, NEAR);
      k.pane(0, x, 2.24, 0.2, 0.2, '#efe0cc', 0.23, { rz: 0.78, near: true });
    }
  },
  function shelves(k, u, gw, v) {
    for (const y of [1.2, 1.85]) {
      k.ledge(0, u, y, gw - 0.2, 0.07, 0.27, '#f2ede2', NEAR);
      for (let i = 0; i < 3; i++) {
        const q = rnd(v * 37 + i, y);
        const h = 0.22 + q * 0.25;
        k.pane(0, u + (i - 1) * (gw - 0.5) * 0.33, y + 0.04 + h / 2, 0.17 + q * 0.15, h, pick(BRIGHT, q * 11), 0.23, NEAR);
      }
    }
  },
  function counter(k, u, gw, v) {
    k.pane(0, u, 1.05, gw - 0.1, 0.36, '#7a5138', 0.22, NEAR);
    k.ledge(0, u, 1.28, gw, 0.1, 0.36, '#c58a54', NEAR);
    for (const e of [-0.28, 0, 0.28]) k.pane(0, u + e * gw, 1.44, 0.14, 0.2, pick(BRIGHT, v * 9 + e), 0.26, NEAR);
    k.pane(0, u, 2.2, gw * 0.55, 0.55, '#2c2f36', 0.22, NEAR);
    for (const j of [-0.12, 0.08]) k.pane(0, u, 2.2 + j, gw * 0.4, 0.06, WHITE, 0.25, NEAR);
  },
  function flowers(k, u, gw, v) {
    k.ledge(0, u, 1.0, gw - 0.2, 0.14, 0.32, '#b5653f', NEAR);
    for (let i = 0; i < 3; i++) {
      const x = u + (i - 1) * (gw - 0.6) * 0.33;
      const h = 0.4 + rnd(v, i) * 0.5;
      bush(k, 0, x, 1.05, 0.2, 0.4, h, pick(LEAVES, v * 7 + i * 0.27));
      k.pane(0, x, 1.05 + h, 0.16, 0.16, pick(BRIGHT, v * 5 + i * 0.19), 0.3, { rz: 0.78, near: true });
    }
  },
  function posters(k, u, gw, v) {
    for (const e of [-0.24, 0.24]) {
      const x = u + e * gw;
      k.pane(0, x, 1.75, gw * 0.36, 1.15, pick(BRIGHT, v * 3 + e), 0.22, NEAR);
      k.pane(0, x, 1.92, 0.3, 0.3, '#fff0a8', 0.25, { rz: 0.78, near: true });
      k.pane(0, x, 1.45, gw * 0.26, 0.12, WHITE, 0.25, NEAR);
    }
  },
];

const storefront = (k, h = 3, skip = () => false) => {
  const { W, r } = k;
  const n = Math.max(2, Math.floor((W - 1) / 3.4));
  const step = (W - 0.8) / n;
  const doorAt = Math.floor(r * n);
  k.ledge(0, 0, 0.3, W - 0.2, 0.55, 0.2, '#4a4644');
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * step;
    if (skip(u)) continue;
    k.pane(0, u, h / 2 + 0.3, step - 0.3, h - 0.3, '#efe9dc');
    if (i === doorAt) {
      k.glass(0, u, h / 2, step * 0.5, h - 0.5, 0.18, true);
      k.pane(0, u + 0.36, 1.2, 0.07, 0.7, '#d8c27a', 0.24);
      k.pane(0, u, h - 0.62, step * 0.5, 0.08, '#efe9dc', 0.22, NEAR);
      k.sign(0, u, 1.85, 0.23, 'OPEN', 0.27, '#ff5c7c', { kind: 'glow', max: step * 0.4 });
      k.ledge(0, u, 0.09, step * 0.6, 0.14, 0.5, '#c3b9a8', NEAR);
    } else {
      k.glass(0, u, h / 2 + 0.35, step - 0.6, h - 1.05, 0.18, true);
      const v = k.roll(i + 20);
      pick(DISPLAYS, k.roll(3) + (v > 0.7 ? v * 3 : 0))(k, u, step - 0.7, v);
    }
  }
};

const bladeSign = (k, u, y, color) => {
  const { s, D, r } = k;
  s.add('slab', u, y, D / 2 + 0.82, 0.14, 1.25, 0.9, '#23233a', NEAR);
  s.add('pane', u, y + 0.45, D / 2 + 0.2, 0.4, 0.07, 1, IRON, { ry: Math.PI / 2, near: true });
  for (const e of [-1, 1]) {
    const x = u + e * 0.09;
    const ry = (e * Math.PI) / 2;
    s.add('pane', x, y + 0.12, D / 2 + 0.82, 0.62, 0.62, 1, color, { ry, kind: 'glow', near: true });
    s.add('pane', x, y - 0.4, D / 2 + 0.82, 0.62, 0.12, 1, r > 0.5 ? '#ffe9a8' : '#8ff0e6', { ry, kind: 'glow', near: true });
  }
};

const crates = (k, side, u) => {
  k.put('box', side, u, 0.45, 0.55, 0.85, 0.85, 0.85, '#a07c4f', NEAR);
  k.put('box', side, u + 0.95, 0.38, 0.5, 0.7, 0.72, 0.7, '#8f6c45', NEAR);
};

const planter = (k, u, out, v) => {
  k.put('box', 0, u, 0.32, out, 0.8, 0.55, 0.7, '#b9ae9c', NEAR);
  bush(k, 0, u, 0.55, out, 1, 0.9, pick(LEAVES, v));
};

// Flower boxes and air conditioners along a row of windows
const windowExtras = (k, side, count, y, h) => {
  const len = (side % 2 ? k.D : k.W) - 1.4;
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) / 2) * (len / count);
    const v = rnd(k.b.x + i * 5.3, y + side);
    if (v < 0.3) flowerBox(k, side, u, y - h / 2 - 0.45, 1.4, v * 3);
    else if (v < 0.48) ac(k, side, u + 0.2, y - h / 2 - 0.48);
  }
};

const garden = (k) => {
  const { s, W, D, r } = k;
  const front = D / 2;
  s.add('floor', 0, 0.05, front + 4, 1.5, 1, 8.4, '#d9cbb2');
  s.add('floor', W * 0.36, 0.045, front + 4, 2.9, 1, 8.4, '#b9b2a6');
  const hedge = ['#3f7d3b', '#4b8c45', '#356b38'][Math.floor(r * 3)];
  for (const [x, w] of [[-W * 0.28, W * 0.34], [W * 0.14, W * 0.12]]) s.add('box', x, 0.45, front + 5.4, w, 0.9, 0.7, hedge, { leaf: true });
  s.add('blob', -W * 0.36, 0.55, front + 1.2, 1.5, 1.4, 1.4, hedge);
  s.add('blob', -W * 0.12, 0.4, front + 1.1, 1.1, 1.0, 1.0, ['#d65a86', '#e8a23a', '#c94f4f'][Math.floor(r * 3)]);
  s.add('box', W * 0.24, 0.5, front + 5.6, 0.12, 1, 0.12, '#6b5a48');
  s.add('slab', W * 0.24, 1.1, front + 5.6, 0.34, 0.28, 0.5, '#c94f4f');
};

const porch = (k, wallH, roof) => {
  const { s, W, D } = k;
  const pw = W * 0.5;
  s.add('box', -W * 0.18, 0.16, D / 2 + 1.1, pw, 0.32, 2.3, '#c9bca6');
  s.add('slab', -W * 0.18, 2.85, D / 2 + 1.15, pw + 0.5, 0.16, 2.6, roof, { rx: 0.14 });
  for (const x of [-0.46, 0, 0.46]) s.add('box', -W * 0.18 + x * pw, 1.5, D / 2 + 2.1, 0.16, 2.5, 0.16, WHITE);
  // a bench on the porch and a lamp by the door
  const seat = -W * 0.3;
  const cloth = pick(BRIGHT, k.roll(8));
  s.add('slab', seat, 0.72, D / 2 + 0.6, 1.3, 0.12, 0.5, cloth, NEAR);
  s.add('slab', seat, 0.5, D / 2 + 0.6, 1.1, 0.34, 0.3, '#8b6b48', NEAR);
  wallLamp(k, -0.95, 1.9);
  houseNumber(k, 0.95, Math.min(2.3, wallH - 0.5), 0.06);
};

// Front sign board of a shop, its name lit or painted
const shopFascia = (k) => {
  const { W, r, b } = k;
  const board = pick(['#23233a', '#7a2f3f', '#1d5357', '#f0e6d0'], r);
  const pale = board === '#f0e6d0';
  k.slab(0, 0, 3.75, W - 0.4, 0.95, 0.24, board);
  k.sign(0, 0, 3.82, 0.27, pick(SHOP_NAMES, k.roll(1)), 0.6, pale ? '#8a2f4a' : b.neon, { max: W * 0.8, kind: pale ? 'solid' : 'glow' });
  k.pane(0, 0, 3.37, W * 0.55, 0.08, b.neon, 0.28, { kind: 'glow' });
  if (k.roll(2) < 0.5) return;
  k.pane(0, 0, 4.17, W - 0.55, 0.07, b.neon, 0.27, { kind: 'glow' });
  for (const e of [-1, 1]) k.pane(0, e * (W / 2 - 0.3), 3.77, 0.07, 0.8, b.neon, 0.27, { kind: 'glow' });
};

const STYLES = {
  bungalow(k) {
    const { s, W, D, H, r, wall } = k;
    const wallH = H - 0.4;
    s.add('box', 0, 0.2, 0, W + 0.3, 0.4, D + 0.3, '#a59a8a');
    s.add('box', 0, wallH / 2, 0, W, wallH, D, wall);
    const roof = ROOFS[Math.floor(r * 6)];
    const kind = r > 0.45 ? 'hip' : 'gable';
    s.add(kind, 0, wallH + 1.05, 0, W + 1.5, 2.1, D + 1.6, roof);
    s.add('slab', 0, wallH - 0.02, 0, W + 1.3, 0.16, D + 1.4, WHITE);
    porch(k, wallH, roof);
    door(k, 0);
    const paint = pick(DOORS, k.roll(2));
    k.window(0, -W * 0.3, 1.75, W * 0.17, 1.3, WHITE);
    shutters(k, -W * 0.3, 1.75, W * 0.17, 1.3, paint);
    flowerBox(k, 0, -W * 0.3, 0.6, W * 0.2, r);
    if (k.roll(4) < 0.55) {
      const gw = Math.min(2.8, W * 0.26);
      garage(k, Math.min(W * 0.36, W / 2 - gw / 2 - 0.25), gw, Math.min(2.4, wallH - 0.5), pick(['#e9e2d2', '#c9d6d8', '#d9b48a'], r * 3));
    } else {
      k.window(0, W * 0.32, 1.75, W * 0.22, 1.4, WHITE);
      shutters(k, W * 0.32, 1.75, W * 0.22, 1.4, paint);
      flowerBox(k, 0, W * 0.32, 0.55, W * 0.24, r + 0.4);
    }
    for (const side of [1, 3]) k.row(side, 1.8, 1.2, 1.2, 2, WHITE);
    k.row(2, 1.8, 1.4, 1.2, 1.8, WHITE);
    if (r > 0.3) s.add('box', W * 0.28, wallH + 1.7, -D * 0.18, 0.8, 1.9, 0.8, '#a2563c');
    ac(k, 1, D / 2 - 0.9, 0.65);
    drainPipe(k, 3, D / 2 - 0.3);
    meter(k, 3, -D / 2 + 1);
    if (k.roll(6) < 0.45) climber(k, 1, -D / 2 + 0.8, wallH - 0.3);
    garden(k);
  },

  townhouse(k) {
    const { s, W, D, H, r, wall } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    for (let side = 0; side < 4; side++) k.pane(side, 0, 0.3, (side % 2 ? D : W) + 0.14, 0.6, '#8f8679', 0.07);
    const floors = Math.max(2, Math.floor(H / 3.3));
    const f = H / floors;
    const n = Math.max(2, Math.floor((W - 1) / 2.9));
    const paint = DOORS[Math.floor(rnd(k.b.z, k.b.x) * 6)];
    const shut = k.roll(2) < 0.65;
    const doorAt = Math.floor(r * n);
    for (let j = 0; j < floors; j++) {
      const y = j * f + f * 0.55;
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * ((W - 1) / n);
        if (j === 0 && i === doorAt) {
          door(k, u);
          s.add('box', u, 0.15, D / 2 + 0.6, 1.9, 0.3, 1.2, '#b9ae9c');
          s.add('slab', u, 2.95, D / 2 + 0.5, 2, 0.14, 1, pick(AWNINGS, k.roll(7)));
          wallLamp(k, u + 0.95, 1.9);
          houseNumber(k, u, 2.73, 0.14);
          continue;
        }
        const balc = j > 0 && (i + j) % 2 === 0;
        k.window(0, u, y, 1.05, 1.6, WHITE);
        if (shut) shutters(k, u, y, 1.05, 1.6, paint);
        if (balc) balcony(k, 0, u, j * f + 0.12, 2, IRON, 0.9);
        else if (!shut || (i + j) % 3 === 0) flowerBox(k, 0, u, y - 1.3, 1.35, rnd(u, j + k.b.x));
      }
      if (j > 0) k.ledge(0, 0, j * f, W + 0.12, 0.2, 0.16, WHITE);
      for (const side of [1, 2, 3]) k.row(side, y, 1, 1.5, 2.2, WHITE);
    }
    if (r > 0.5) {
      s.add('hip', 0, H + 1, 0, W + 1, 2, D + 1, ROOFS[Math.floor(r * 6)]);
      s.add('slab', 0, H - 0.05, 0, W + 0.8, 0.24, D + 0.8, WHITE);
    } else {
      parapet(k, WHITE);
      k.band(H - 0.42, 0.18, 0.2, WHITE);
      s.add('box', W * 0.2, H + 0.9, -D * 0.2, 1.8, 1.8, 1.8, '#b7ab98');
    }
    if (k.roll(9) < 0.5) {
      // corner stones
      for (let y = 0.9, long = 0; y < H - 0.6; y += 1, long ^= 1) {
        const w = long ? 0.5 : 0.34;
        for (const e of [-1, 1]) k.pane(0, e * (W / 2 - w / 2 - 0.03), y, w, 0.45, WHITE, 0.05, NEAR);
      }
    } else if (k.roll(10) < 0.6) climber(k, 0, (r > 0.5 ? 1 : -1) * (W / 2 - 0.5), H * 0.75);
    drainPipe(k, 3, D / 2 - 0.25);
    ac(k, 1, 0, f * 0.55 - 1.35);
    meter(k, 1, D / 2 - 0.7);
  },

  'shop-row'(k) {
    const { s, W, D, H, wall, r, b } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    storefront(k, 3);
    shopFascia(k);
    awning(k, 3.05, W - 1.2);
    const floors = Math.max(1, Math.round((H - 4.2) / 3.2));
    if (H > 6.4) {
      for (let j = 0; j < floors; j++) {
        const y = 4.3 + (j + 0.5) * ((H - 4.3) / floors);
        const h = Math.min(1.5, H - 4.9);
        windowExtras(k, 0, k.row(0, y, 1.7, h, 1.1, WHITE), y, h);
      }
    }
    for (const side of [1, 3]) k.row(side, Math.min(H - 1.6, 2.6), 1.3, 1.2, 2.6, WHITE);
    k.pane(2, 0, 1.3, 1.4, 2.4, '#6b6f73');
    wallLamp(k, 1.1, 2.3, 2);
    const painted = H > 5.8 && k.roll(12) < 0.7 ? (r > 0.5 ? 1 : 3) : 0;
    if (H > 6.4) {
      for (let j = 0; j < floors; j++) {
        const y = 4.3 + (j + 0.5) * ((H - 4.3) / floors);
        for (const side of [1, 2, 3]) if (side !== painted) k.row(side, y, 1.3, Math.min(1.4, H - 4.9), 3, WHITE);
      }
    }
    crates(k, 2, -W / 2 + 0.9);
    drainPipe(k, 1, D / 2 - 0.25);
    ac(k, 3, D / 2 - 1.2, 0.9);
    meter(k, 3, -D / 2 + 0.7);
    if (painted) mural(k, painted, (3.6 + H - 0.5) / 2, Math.min(D - 1.6, 9), H - 4.1);
    else {
      // low shops get painted stripes down both side walls
      for (const side of [1, 3]) {
        k.pane(side, 0, 1.35, D - 0.5, 0.3, pick(AWNINGS, r * 3), 0.05);
        k.pane(side, 0, 1.02, D - 0.5, 0.12, b.neon, 0.05);
      }
    }
    if (H > 5.8) bladeSign(k, (k.roll(13) > 0.5 ? 1 : -1) * (W / 2 - 0.2), 4.95, b.neon);
    parapet(k, WHITE, 0.32, 1.1);
    k.band(H - 0.36, 0.18, 0.2, pick(AWNINGS, r * 3));
    roofPlant(k);
  },

  'neon-strip-mall'(k) {
    STYLES['shop-row'](k);
    const { s, W, H, D, b } = k;
    for (const x of [-0.3, 0.3]) s.add('box', x * W, H + 1.6, D / 2 - 0.8, 0.2, 2.6, 0.2, '#3a3f46');
    s.add('slab', 0, H + 2.7, D / 2 - 0.6, W * 0.7, 1.9, 0.35, '#1d1b30');
    write(s, pick(SHOP_NAMES, k.roll(1)), 0, H + 2.95, D / 2 - 0.39, 0.9, b.neon, { max: W * 0.62, kind: 'glow' });
    s.add('pane', 0, H + 2.2, D / 2 - 0.36, W * 0.4, 0.16, 1, '#ffe9a8', { kind: 'glow' });
    for (const y of [1.88, 3.52]) s.add('pane', 0, H + y, D / 2 - 0.39, W * 0.66, 0.08, 1, '#8ff0e6', { kind: 'glow' });
  },

  'art-deco-hotel'(k) {
    const { s, W, D, H, wall, b, r } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    const floors = Math.max(2, Math.floor((H - 3.8) / 3.2));
    const f = (H - 3.8) / floors;
    const core = Math.min(4.4, W * 0.24);
    storefront(k, 3.1, (u) => Math.abs(u) < core / 2 + 0.8);
    s.add('slab', 0, 3.6, D / 2 + 1.2, W * 0.6, 0.35, 2.4, WHITE);
    for (const e of [-1, 1]) s.add('cyl', e * W * 0.3, 3.6, D / 2 + 1.2, 2.4, 0.31, 2.38, WHITE);
    k.pane(0, 0, 3.6, W * 0.6, 0.12, b.neon, 2.45, { kind: 'glow' });
    write(s, pick(HOTEL_NAMES, k.roll(1)), 0, 4.16, D / 2 + 2.3, 0.7, b.neon, { max: W * 0.56, kind: 'glow', near: true });
    for (let j = 0; j < floors; j++) {
      const y = 3.9 + (j + 0.5) * f;
      for (let side = 0; side < 4; side++) {
        k.row(side, y, 1.7, 1.55, 1.05, WHITE, side === 0 ? (u) => Math.abs(u) < core / 2 + 1 : null);
        k.ledge(side, 0, y + 1.06, (side % 2 ? D : W) + 0.2, 0.14, 0.55, WHITE); // "eyebrow" sun shades
      }
    }
    // Stepped central tower with fins and neon
    s.add('box', 0, (H + 2.6) / 2, D / 2 - 0.2, core, H + 2.6, 1.6, WHITE);
    s.add('box', 0, (H + 4.2) / 2, D / 2 - 0.1, core * 0.5, H + 4.2, 1.8, wall);
    for (const e of [-1, 1]) s.add('pane', e * core * 0.36, H * 0.58, D / 2 + 0.72, 0.16, H * 0.72, 1, b.neon, { kind: 'glow' });
    for (let j = 0; j < floors; j++) k.glass(0, 0, 3.9 + (j + 0.5) * f, core * 0.22, 1.2, 0.83);
    for (let i = 0; i < 3; i++) s.add('slab', 0, H * 0.7 + i * 0.8, D / 2 + 0.85, core * 0.7, 0.2, 0.3, ['#58c4c4', '#f08aa8', '#f3c659'][Math.floor(r * 3)]);
    // Double doors under the canopy
    const dw = core * 0.46;
    k.pane(0, 0, 1.45, dw + 0.24, 2.85, '#d8c27a', 0.83);
    for (const e of [-1, 1]) {
      k.glass(0, e * dw * 0.25, 1.35, dw * 0.45, 2.55, 0.86, true);
      k.pane(0, e * 0.1, 1.25, 0.07, 0.6, '#f0dc9a', 0.89, NEAR);
      planter(k, e * (core / 2 + 0.3), 1.25, r + e);
    }
    s.add('floor', 0, 0.09, D / 2 + 1.7, dw, 1, 1.7, '#b8324a', NEAR);
    for (const e of [-1, 1]) k.pane(0, e * (W / 2 - 0.25), (H + 3.9) / 2, 0.16, H - 4.3, b.neon, 0.05);
    ac(k, 3, D / 2 - 1.4, 2.4);
    ac(k, 2, 1.5, 2.4);
    drainPipe(k, 2, W / 2 - 0.3);
    meter(k, 3, -D / 2 + 1);
    if (r < 0.5) mural(k, 1, 1.8, Math.min(D - 2, 7), 2.6);
    else k.row(1, 1.8, 1.4, 1.6, 2, WHITE);
    parapet(k, WHITE);
    roofPlant(k);
  },

  'deco-cinema-tower'(k) {
    STYLES['art-deco-hotel'](k);
    const { s, H, D, W, b } = k;
    s.add('box', W * 0.36, H * 0.5 + 3, D / 2 + 0.9, 0.5, H * 0.7, 2.2, '#2a2540');
    for (const e of [-1, 1]) {
      s.add('pane', W * 0.36 + e * 0.27, H * 0.5 + 3, D / 2 + 0.9, 1.4, H * 0.62, 1, b.neon, { kind: 'glow', ry: (e * Math.PI) / 2 });
      const step = Math.min(1.5, H * 0.095);
      [...'CINEMA'].forEach((ch, i) => write(s, ch, W * 0.36 + e * 0.3, H * 0.5 + 3 + (2.5 - i) * step, D / 2 + 0.9, step * 0.72, '#1d1b30', { ry: (e * Math.PI) / 2 }));
    }
    // marquee bulbs along the canopy edge
    for (let x = -W * 0.29; x <= W * 0.29; x += 0.9) s.add('pane', x, 3.34, D / 2 + 2.38, 0.16, 0.16, 1, '#ffe9a8', { kind: 'glow', near: true });
    s.add('taper', 0, H + 8.7, D / 2 - 0.1, 1.8, 9, 1.8, WHITE);
  },

  'tropical-resort-condo'(k) {
    const { s, W, D, H, wall, b, r } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    storefront(k, 3.2);
    s.add('slab', 0, 3.9, D / 2 + 1.5, W * 0.46, 0.3, 3, WHITE);
    s.add('pane', 0, 4.48, D / 2 + 2.91, W * 0.45, 0.95, 1, '#1d1b30');
    write(s, pick(HOTEL_NAMES, k.roll(1)), 0, 4.48, D / 2 + 2.95, 0.75, b.neon, { max: W * 0.42, kind: 'glow', near: true });
    for (const e of [-1, 1]) {
      s.add('post', e * W * 0.21, 1.9, D / 2 + 2.8, 0.22, 3.8, 0.22, WHITE);
      planter(k, e * W * 0.21, 2.8, r + e);
    }
    const floors = Math.max(2, Math.floor((H - 4) / 3.3));
    const f = (H - 4) / floors;
    const n = Math.max(2, Math.round(W / 6));
    for (let j = 0; j < floors; j++) {
      const y = 4 + j * f;
      for (const side of [0, 2]) {
        for (let i = 0; i < n; i++) {
          const u = (i - (n - 1) / 2) * (W / n);
          k.pane(side, u, y + 1.4, W / n - 1, 2.4, WHITE);
          k.glass(side, u, y + 1.35, W / n - 1.4, 2.1);
          balcony(k, side, u, y, W / n - 0.5, j % 2 ? '#a9d8dc' : '#f2b8c4');
        }
      }
      for (const side of [1, 3]) k.row(side, y + 1.6, 1.8, 1.5, 1.6, WHITE);
    }
    for (const side of [1, 3]) k.row(side, 1.9, 1.8, 1.5, 1.6, WHITE);
    for (const e of [-1, 1]) s.add('box', e * (W / 2 + 0.2), (H + 1.5) / 2, D / 2 + 0.4, 0.6, H + 1.5, 2, WHITE);
    k.band(3.75, 0.16, 0.14, b.neon, { kind: 'glow' });
    parapet(k, WHITE);
    s.add('floor', -W * 0.12, H + 0.14, 0, W * 0.4, 1, D * 0.34, '#35b9cf', { kind: 'glass', lit: 0.2 });
    s.add('pane', 0, H + 0.1, D / 2 + 0.3, W * 0.5, 0.2, 1, b.neon, { kind: 'glow' });
    roofPlant(k);
  },

  'spanish-villa'(k) {
    const { s, W, D, H, wall, r } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    k.band(0.35, 0.7, 0.07, '#b0654a');
    const floors = Math.max(2, Math.floor(H / 3.6));
    const f = H / floors;
    const paint = pick(['#2f6f73', '#31506e', '#3f6b45', '#8a3f34'], k.roll(2));
    const len = W - 1.4;
    const count = Math.max(1, Math.floor(len / 3.1));
    for (let j = 0; j < floors; j++) {
      const y = (j + 0.55) * f;
      for (let side = 0; side < 4; side++) k.row(side, y, 1.2, 1.7, 1.9, '#7d5237', j === 0 && side === 0 ? (u) => Math.abs(u) < 2 : null);
      for (let i = 0; i < count; i++) {
        const u = (i - (count - 1) / 2) * (len / count);
        if (j === 0 && Math.abs(u) < 2) continue;
        shutters(k, u, y, 1.2, 1.7, paint);
        if (j === 0) for (const e of [-0.36, -0.12, 0.12, 0.36]) k.pane(0, u + e, y, 0.05, 1.8, IRON, 0.34, NEAR);
        else if ((i + j) % 2) flowerBox(k, 0, u, y - 1.35, 1.6, rnd(u, y));
      }
      if (j > 0) {
        for (const u of [-W * 0.28, W * 0.28]) {
          balcony(k, 0, u, j * f + 0.1, 3.2, IRON, 1.1);
        }
      }
    }
    // Arched doorway with lanterns
    k.put('disc', 0, 0, 2.75, 0.08, 2.5, 1, 2.1, '#b0654a', { rx: Math.PI / 2 });
    door(k, 0, 1.8, 2.7, '#5e3d28');
    for (const e of [-1.5, 1.5]) {
      wallLamp(k, e, 2.2);
      planter(k, e, 0.55, r + e);
    }
    s.add('hip', 0, H + 1.3, 0, W + 2, 2.6, D + 2, ROOFS[Math.floor(r * 4)]);
    s.add('slab', 0, H - 0.05, 0, W + 1.6, 0.26, D + 1.6, '#7d5237');
    s.add('box', -W * 0.42, (H + 3) / 2, D * 0.36, W * 0.2, H + 3, W * 0.2, wall);
    s.add('hip', -W * 0.42, H + 3.8, D * 0.36, W * 0.26, 1.6, W * 0.26, ROOFS[Math.floor(r * 4)]);
    for (const e of [-1, 1]) climber(k, 0, e * (W / 2 - 0.5), H * (e < 0 ? 0.8 : 0.45));
    drainPipe(k, 2, W / 2 - 0.3);
  },

  'harbor-warehouse'(k) {
    const { s, W, D, H, wall, r } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    for (let side = 0; side < 4; side++) {
      const len = side % 2 ? D : W;
      const n = Math.floor(len / 3);
      for (let i = 0; i <= n; i++) k.slab(side, (i / n - 0.5) * len, H / 2, 0.26, H, 0.2, '#6d7378');
      k.ledge(side, 0, 0.45, len, 0.9, 0.16, '#77716a');
    }
    const doors = Math.max(1, Math.floor(W / 8));
    for (let i = 0; i < doors; i++) {
      const u = (i - (doors - 1) / 2) * (W / doors);
      k.pane(0, u, 2.2, 4.6, 4.4, '#e6b53a', 0.24);
      for (let j = 0; j < 5; j++) k.pane(0, u, 0.5 + j * 0.8, 4.1, 0.68, j % 2 ? '#aeb5b8' : '#9aa2a6', 0.27);
      for (const e of [-2.2, 2.2]) {
        for (let y = 0.5; y < 4.2; y += 0.8) k.pane(0, u + e, y, 0.2, 0.36, '#2c2f33', 0.27, NEAR);
      }
      k.sign(0, u, 3.3, 0.3, String(i + 1), 0.6, '#2c2f33');
      wallLamp(k, u, 4.7);
    }
    const last = ((doors - 1) / 2) * (W / doors) + 2.4;
    if (W / 2 - 1.5 > last) {
      door(k, W / 2 - 0.95, 0.85, 2.2);
      wallLamp(k, W / 2 - 0.95, 2.95);
    } else if (W > 8) crates(k, 0, W / 2 - 1.8);
    const y = Math.max(5.5, H - 1.4);
    if (H > 6.3) {
      k.pane(0, 0, y, W * 0.72, 1.5, '#f2ead8', 0.23);
      k.sign(0, 0, y, 0.26, pick(DEPOT_NAMES, k.roll(1)), 0.95, pick(['#27353d', '#8a2f2f', '#1d5357'], r * 3), { max: W * 0.66, near: false });
    }
    k.row(1, H - 1.6, 2.2, 1, 1.4, '#5c6266');
    k.row(3, H - 1.6, 2.2, 1, 1.4, '#5c6266');
    if (H > 6.5 && k.roll(4) < 0.6) mural(k, 1, 2.6, Math.min(D - 2, 10), 3);
    crates(k, 3, -D / 2 + 1);
    crates(k, 2, 0);
    for (const e of [-1.2, 0]) k.put('cyl', 3, D / 2 - 1.5 + e, 0.55, 0.6, 0.8, 1.1, 0.8, e ? '#3d6b8a' : '#b4532f', NEAR);
    for (const side of [1, 3]) drainPipe(k, side, D / 2 - 0.5);
    meter(k, 2, W / 2 - 1.5);
    s.add('gable', 0, H + 1.1, 0, W + 0.8, 2.2, D + 0.8, ['#7f8a90', '#8f5a44', '#5f7a78'][Math.floor(r * 3)]);
    for (const x of [-0.25, 0.25]) {
      s.add('cyl', x * W, H + 2.4, 0, 1.2, 0.9, 1.2, '#c3c9cb');
      s.add('cone', x * W, H + 3.1, 0, 1.6, 0.6, 1.6, '#8d9699');
    }
  },

  'brutalist-office'(k) {
    const { s, W, D, H, wall, r, b } = k;
    s.add('box', 0, H / 2, 0, W - 0.8, H, D - 0.8, '#5a6b76');
    const floors = Math.max(3, Math.floor(H / 3.6));
    const f = H / floors;
    for (let j = 0; j < floors; j++) {
      const y = j * f;
      if (j > 0) {
        s.add('slab', 0, y + 0.5, 0, W + 0.3, 1.15, D + 0.3, wall);
        for (const side of [0, 1]) k.pane(side, 0, y + 0.5, (side % 2 ? D : W) - 0.2, 0.08, '#6f6a62', 0.19, NEAR);
      }
      for (let side = 0; side < 4; side++) {
        const len = (side % 2 ? D : W) - 1;
        const n = Math.max(2, Math.round(len / 3));
        for (let i = 0; i < n; i++) k.glass(side, (i - (n - 1) / 2) * (len / n), y + 1.05 + (f - 1.1) / 2, len / n - 0.18, f - 1.15, -0.3);
      }
    }
    for (let side = 0; side < 4; side++) {
      const len = side % 2 ? D : W;
      const n = Math.max(2, Math.round(len / 6));
      for (let i = 0; i <= n; i++) k.slab(side, (i / n - 0.5) * (len - 0.6), H / 2, 0.6, H, 0.34, wall);
    }
    s.add('slab', 0, 3.7, D / 2 + 1, W * 0.4, 0.3, 2.4, '#3f474d');
    write(s, pick(['KEEL TRUST', 'SOLMAR MUTUAL', 'TIDE AND CO', 'BAY LEDGER'], k.roll(1)), 0, 4.2, D / 2 + 2.15, 0.6, '#27353d', { max: W * 0.38, near: true });
    k.pane(0, 0, 1.55, 3.4, 3.1, IRON, -0.24);
    for (const e of [-1, 1]) {
      k.glass(0, e * 0.8, 1.45, 1.45, 2.8, -0.21, true);
      k.pane(0, e * 0.45, 1.3, 0.08, 0.7, '#d8dde0', -0.18, NEAR);
      planter(k, e * (W * 0.2 + 0.7), 1.1, r + e);
    }
    s.add('slab', 0, H + 0.3, 0, W + 0.5, 0.9, D + 0.5, wall);
    k.band(H + 0.05, 0.1, 0.28, b.neon, { kind: 'glow' });
    s.add('box', (r - 0.5) * W * 0.3, H + 2.2, 0, W * 0.45, 3, D * 0.45, '#a9a294');
    s.add('post', (r - 0.5) * W * 0.3, H + 7, 0, 0.2, 7, 0.2, '#c7ccd0');
    s.add('ball', (r - 0.5) * W * 0.3, H + 10.6, 0, 0.5, 0.5, 0.5, '#ff4a4a', { kind: 'glow' });
  },

  'mirror-skyscraper'(k) {
    const { s, W, D, H, b, r } = k;
    const tint = ['#6a9fb6', '#779cc2', '#5ea3a6', '#96a0c4'][Math.floor(r * 4)];
    const tiers = [[1, 0, H * 0.72], [0.8, H * 0.72, H * 0.9], [0.56, H * 0.9, H]];
    for (const [t, y0, y1] of tiers) {
      const w = W * t;
      const d = D * t;
      s.add('box', 0, (y0 + y1) / 2, 0, w, y1 - y0, d, '#36505e', { shade: 1 });
      const floors = Math.max(1, Math.round((y1 - y0) / 4));
      const f = (y1 - y0) / floors;
      const walls = [[0, d / 2, 0, w], [w / 2, 0, Math.PI / 2, d], [0, -d / 2, Math.PI, w], [-w / 2, 0, -Math.PI / 2, d]];
      for (const [x, z, ry, len] of walls) {
        const ox = Math.sin(ry);
        const oz = Math.cos(ry);
        const n = Math.max(2, Math.round(len / 3.4));
        for (let j = 0; j < floors; j++) {
          for (let i = 0; i < n; i++) {
            const u = (i - (n - 1) / 2) * (len / n);
            const v = rnd(i * 7 + j * 31 + b.x, b.z + ry);
            const at = (out) => [x + ox * out + oz * u, y0 + (j + 0.5) * f, z + oz * out - ox * u];
            s.add('pane', ...at(0.14), len / n - 0.24, f - 0.5, 1, v > 0.8 ? '#b4d2de' : tint, { ry, kind: 'glass', lit: v > 0.55 ? v * 0.8 : 0.03 });
            // a streak of sky, running across from pane to pane
            if ((i + j) % 5 === 0) s.add('pane', ...at(0.18), (len / n) * 0.16, f * 0.75, 1, '#a9cbd8', { ry, rz: -0.6 });
          }
        }
        for (const e of [-0.5, 0.5]) s.add('slab', x + ox * 0.1 + oz * len * e, (y0 + y1) / 2, z + oz * 0.1 - ox * len * e, 0.5, y1 - y0, 0.5, '#d9dee0', { ry });
      }
      s.add('slab', 0, y1 + 0.2, 0, w + 0.6, 0.5, d + 0.6, '#d9dee0');
      s.add('slab', 0, y1 + 0.6, 0, w + 0.3, 0.14, d + 0.3, b.neon, { kind: 'glow' });
    }
    s.add('slab', 0, 4.4, D / 2 + 1.4, W * 0.5, 0.4, 3, '#d9dee0');
    write(s, pick(['AZURE TOWER', 'PRISM ONE', 'GULL SPIRE', 'HORIZON HOUSE'], k.roll(1)), 0, 5.1, D / 2 + 2.85, 0.9, b.neon, { max: W * 0.46, kind: 'glow', near: true });
    k.pane(0, 0, 1.8, 6.4, 3.6, '#d9dee0', 0.22);
    for (const e of [-2.1, 0, 2.1]) k.glass(0, e, 1.7, 1.9, 3.2, 0.25, true);
    for (const e of [-1, 1]) {
      planter(k, e * 4.2, 1.2, r + e);
      s.add('post', e * W * 0.23, 2.2, D / 2 + 2.7, 0.24, 4.4, 0.24, '#d9dee0');
    }
    s.add('taper', 0, H + 7, 0, 1.6, 14, 1.6, '#cfd5d8');
    s.add('ball', 0, H + 14.2, 0, 0.8, 0.8, 0.8, '#ff4a4a', { kind: 'glow' });
  },
};

export function buildHouse(s, b) {
  const r = rnd(b.x, b.z);
  const k = frame(s, b, r);
  // Paved lot under everything except the garden homes
  if (b.style !== 'bungalow') s.add('box', 0, 0.03, 0.8, k.W + 2.6, 0.06, k.D + 4.4, b.style === 'harbor-warehouse' ? '#8d8b87' : '#b8ad9c');
  (STYLES[b.style] || STYLES['art-deco-hotel'])(k);
  decorateRoof(k);
}

export function buildTree(s, x, z, seed) {
  const r = rnd(seed, x);
  const h = 3.4 + r * 2.6;
  const green = ['#3e7f3a', '#4c9446', '#5a9b3f', '#2f6e3c', '#6aa34a'][Math.floor(rnd(x, seed) * 5)];
  s.at(x, z, r * 6);
  s.add('post', 0, h * 0.35, 0, 0.42, h * 0.7, 0.42, '#6d5138');
  s.add('blob', 0, h * 0.92, 0, 3.6 + r, 2.9 + r, 3.6 + r, green, { shade: 0.62 });
  s.add('blob', 1.1, h * 0.76, 0.5, 2.3, 1.9, 2.3, green, { shade: 0.62 });
  s.add('blob', -0.9, h * 0.78, -0.8, 2.5, 2, 2.4, green, { shade: 0.62 });
}

export function buildLamp(s, x, z, yaw) {
  s.at(x, z, yaw);
  s.add('post', 0, 3.2, 0, 0.18, 6.4, 0.18, '#3d5558');
  s.add('box', 0, 0.3, 0, 0.42, 0.6, 0.42, '#3d5558');
  s.add('slab', 0, 6.35, 0.9, 0.12, 0.12, 1.9, '#3d5558');
  s.add('slab', 0, 6.28, 1.7, 0.42, 0.16, 0.8, '#3d5558');
  s.add('floor', 0, 6.18, 1.7, 0.36, 1, 0.7, '#ffe2a6', { rx: Math.PI, kind: 'glow' });
}


