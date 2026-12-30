
const ROOFS = ['#b4532f', '#9c4a2c', '#c26a3d', '#7a4a3a', '#5d6470', '#8a5a44'];
const DOORS = ['#2f6f73', '#a63d40', '#31506e', '#6b4a2f', '#d08c2e', '#3f6b45'];
const GLASS = ['#27465c', '#2f5870', '#203a4d', '#38647a'];
const WHITE = '#f4eee2';

export const rnd = (a, b = 0) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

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
  const pane = (side, u, y, w, h, color, out = 0.1, opt = {}) => {
    const [x, z, ry] = onWall(side, u, out);
    s.add('pane', x, y, z, w, h, 1, color, { ry, ...opt });
  };
  const slab = (side, u, y, w, h, d, color, opt = {}) => {
    const [x, z, ry] = onWall(side, u, d / 2);
    s.add('slab', x, y, z, w, h, d, color, { ry, ...opt });
  };
  let n = 0;
  const glass = (side, u, y, w, h, out = 0.18) => {
    n++;
    const v = rnd(b.x + n * 3.1, b.z + side);
    pane(side, u, y, w, h, GLASS[Math.floor(v * 4)], out, { kind: 'glass', lit: v > 0.58 ? 0.55 + v * 0.45 : 0.03 });
  };
  const window = (side, u, y, w, h, trim) => {
    pane(side, u, y, w + 0.34, h + 0.34, trim);
    glass(side, u, y, w, h);
    pane(side, u, y, 0.1, h, trim, 0.24);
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
  return { s, b, r, W, D, H: b.h, pane, slab, glass, window, row, wall: b.color };
}

const door = (k, u, w = 1.2, h = 2.3, color = DOORS[Math.floor(k.r * 6)]) => {
  k.pane(0, u, h / 2 + 0.1, w + 0.36, h + 0.36, WHITE);
  k.pane(0, u, h / 2 + 0.05, w, h, color, 0.18);
};

const parapet = (k, color, t = 0.32, h = 0.9) => {
  const { s, W, D, H } = k;
  s.add('box', 0, H + 0.02, 0, W - 0.4, 0.06, D - 0.4, '#8b8984');
  for (const side of [-1, 1]) {
    s.add('slab', 0, H + h / 2 - 0.2, side * (D / 2 - t / 2 + 0.12), W + 0.24, h, t, color);
    s.add('slab', side * (W / 2 - t / 2 + 0.12), H + h / 2 - 0.2, 0, t, h, D - 0.2, color);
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

const awning = (k, y, w, u = 0, color = null) => {
  const c = color || ['#d9483b', '#1f8a8c', '#e0a030', '#d4608f', '#3f7fbf'][Math.floor(k.r * 5)];
  const n = Math.max(4, Math.round(w / 0.8));
  for (let i = 0; i < n; i++) {
    k.s.add('slab', u + (i - (n - 1) / 2) * (w / n), y, k.D / 2 + 0.75, w / n, 0.09, 1.7, i % 2 ? '#fbf6ea' : c, { rx: 0.42 });
  }
};

const balcony = (k, side, u, y, w, color, deep = 1.3) => {
  k.slab(side, u, y, w, 0.18, deep, WHITE);
  const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][side];
  const half = (side % 2 ? k.W : k.D) / 2 + deep - 0.05;
  const along = side === 0 ? [u, 0] : side === 1 ? [0, -u] : side === 2 ? [-u, 0] : [0, u];
  const ry = side % 2 ? Math.PI / 2 : 0;
  k.s.add('slab', along[0] + dx * half, y + 0.62, along[1] + dz * half, w, 0.85, 0.07, color, { ry });
  k.s.add('slab', along[0] + dx * half, y + 1.1, along[1] + dz * half, w + 0.1, 0.09, 0.14, WHITE, { ry });
};

const storefront = (k, h = 3) => {
  const { W, r } = k;
  const n = Math.max(2, Math.floor((W - 1) / 3.4));
  const step = (W - 0.8) / n;
  const doorAt = Math.floor(r * n);
  k.slab(0, 0, 0.25, W - 0.2, 0.5, 0.2, '#4a4644');
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * step;
    k.pane(0, u, h / 2 + 0.3, step - 0.3, h - 0.3, '#efe9dc');
    if (i === doorAt) {
      k.glass(0, u, h / 2, step * 0.5, h - 0.5);
      k.pane(0, u + 0.36, 1.2, 0.07, 0.7, '#d8c27a', 0.24);
    } else k.glass(0, u, h / 2 + 0.35, step - 0.6, h - 1.05);
  }
};

const garden = (k) => {
  const { s, W, D, r } = k;
  const front = D / 2;
  s.add('floor', 0, 0.05, front + 4, 1.5, 1, 8.4, '#d9cbb2');
  s.add('floor', W * 0.36, 0.045, front + 4, 2.9, 1, 8.4, '#b9b2a6');
  const hedge = ['#3f7d3b', '#4b8c45', '#356b38'][Math.floor(r * 3)];
  for (const [x, w] of [[-W * 0.28, W * 0.34], [W * 0.14, W * 0.12]]) s.add('box', x, 0.45, front + 5.4, w, 0.9, 0.7, hedge);
  s.add('blob', -W * 0.36, 0.55, front + 1.2, 1.5, 1.4, 1.4, hedge);
  s.add('blob', -W * 0.12, 0.4, front + 1.1, 1.1, 1.0, 1.0, ['#d65a86', '#e8a23a', '#c94f4f'][Math.floor(r * 3)]);
  s.add('box', W * 0.24, 0.5, front + 5.6, 0.12, 1, 0.12, '#6b5a48');
  s.add('slab', W * 0.24, 1.1, front + 5.6, 0.34, 0.28, 0.5, '#c94f4f');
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
    // Porch
    const pw = W * 0.5;
    s.add('box', -W * 0.18, 0.16, D / 2 + 1.1, pw, 0.32, 2.3, '#c9bca6');
    s.add('slab', -W * 0.18, 2.85, D / 2 + 1.15, pw + 0.5, 0.16, 2.6, roof, { rx: 0.14 });
    for (const x of [-0.46, 0, 0.46]) s.add('box', -W * 0.18 + x * pw, 1.5, D / 2 + 2.1, 0.16, 2.5, 0.16, WHITE);
    door(k, 0);
    k.window(0, -W * 0.3, 1.75, W * 0.17, 1.3, WHITE);
    k.window(0, W * 0.32, 1.75, W * 0.22, 1.4, WHITE);
    for (const side of [1, 3]) k.row(side, 1.8, 1.2, 1.2, 2, WHITE);
    k.row(2, 1.8, 1.4, 1.2, 1.8, WHITE);
    if (r > 0.3) s.add('box', W * 0.28, wallH + 1.7, -D * 0.18, 0.8, 1.9, 0.8, '#a2563c');
    garden(k);
  },

  townhouse(k) {
    const { s, W, D, H, r, wall } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    k.slab(0, 0, 0.3, W + 0.1, 0.6, 0.14, '#8f8679');
    const floors = Math.max(2, Math.floor(H / 3.3));
    const f = H / floors;
    const n = Math.max(2, Math.floor((W - 1) / 2.9));
    const shutter = DOORS[Math.floor(rnd(k.b.z, k.b.x) * 6)];
    const doorAt = Math.floor(r * n);
    for (let j = 0; j < floors; j++) {
      const y = j * f + f * 0.55;
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * ((W - 1) / n);
        if (j === 0 && i === doorAt) {
          door(k, u);
          s.add('box', u, 0.15, D / 2 + 0.6, 1.9, 0.3, 1.2, '#b9ae9c');
          s.add('slab', u, 2.95, D / 2 + 0.5, 2, 0.14, 1, WHITE);
          continue;
        }
        k.window(0, u, y, 1.05, 1.6, WHITE);
        for (const e of [-1, 1]) k.pane(0, u + e * 0.93, y, 0.42, 1.75, shutter, 0.2);
        if (j > 0 && (i + j) % 2 === 0) balcony(k, 0, u, j * f + 0.12, 2, '#3b3f45', 0.9);
      }
      if (j > 0) k.slab(0, 0, j * f, W + 0.12, 0.2, 0.16, WHITE);
      for (const side of [1, 2, 3]) k.row(side, y, 1, 1.5, 2.2, WHITE);
    }
    if (r > 0.5) {
      s.add('hip', 0, H + 1, 0, W + 1, 2, D + 1, ROOFS[Math.floor(r * 6)]);
      s.add('slab', 0, H - 0.05, 0, W + 0.8, 0.24, D + 0.8, WHITE);
    } else {
      parapet(k, WHITE);
      s.add('box', W * 0.2, H + 0.9, -D * 0.2, 1.8, 1.8, 1.8, '#b7ab98');
    }
  },

  'shop-row'(k) {
    const { s, W, D, H, wall, r, b } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    storefront(k, 3);
    k.slab(0, 0, 3.75, W - 0.4, 0.95, 0.24, ['#23233a', '#7a2f3f', '#1d5357', '#f0e6d0'][Math.floor(r * 4)]);
    k.pane(0, 0, 3.75, W * 0.5, 0.34, b.neon, 0.32, { kind: 'glow' });
    awning(k, 3.05, W - 1.2);
    const floors = Math.max(1, Math.round((H - 4.2) / 3.2));
    if (H > 6.4) for (let j = 0; j < floors; j++) k.row(0, 4.3 + (j + 0.5) * ((H - 4.3) / floors), 1.7, 1.5, 1.1, WHITE);
    for (const side of [1, 3]) k.row(side, Math.min(H - 1.6, 2.6), 1.3, 1.2, 2.6, WHITE);
    k.pane(2, 0, 1.3, 1.4, 2.4, '#6b6f73');
    parapet(k, WHITE, 0.32, 1.1);
    roofPlant(k);
  },

  'neon-strip-mall'(k) {
    STYLES['shop-row'](k);
    const { s, W, H, D, b } = k;
    for (const x of [-0.3, 0.3]) s.add('box', x * W, H + 1.6, D / 2 - 0.8, 0.2, 2.6, 0.2, '#3a3f46');
    s.add('slab', 0, H + 2.7, D / 2 - 0.6, W * 0.7, 1.9, 0.35, '#1d1b30');
    s.add('pane', 0, H + 2.9, D / 2 - 0.36, W * 0.6, 0.5, 1, b.neon, { kind: 'glow' });
    s.add('pane', 0, H + 2.2, D / 2 - 0.36, W * 0.4, 0.22, 1, '#ffe9a8', { kind: 'glow' });
  },

  'art-deco-hotel'(k) {
    const { s, W, D, H, wall, b, r } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    const floors = Math.max(2, Math.floor((H - 3.8) / 3.2));
    const f = (H - 3.8) / floors;
    const core = Math.min(4.4, W * 0.24);
    storefront(k, 3.1);
    s.add('slab', 0, 3.6, D / 2 + 1.2, W * 0.6, 0.35, 2.4, WHITE);
    k.pane(0, 0, 3.6, W * 0.6, 0.12, b.neon, 2.45, { kind: 'glow' });
    for (let j = 0; j < floors; j++) {
      const y = 3.9 + (j + 0.5) * f;
      for (let side = 0; side < 4; side++) {
        k.row(side, y, 1.7, 1.55, 1.05, WHITE, side === 0 ? (u) => Math.abs(u) < core / 2 + 1 : null);
        k.slab(side, 0, y + 1.06, (side % 2 ? D : W) + 0.2, 0.14, 0.55, WHITE); // "eyebrow" sun shades
      }
    }
    // Stepped central tower with fins and neon
    s.add('box', 0, (H + 2.6) / 2, D / 2 - 0.2, core, H + 2.6, 1.6, WHITE);
    s.add('box', 0, (H + 4.2) / 2, D / 2 - 0.1, core * 0.5, H + 4.2, 1.8, wall);
    for (const e of [-1, 1]) s.add('pane', e * core * 0.36, H * 0.58, D / 2 + 0.72, 0.16, H * 0.72, 1, b.neon, { kind: 'glow' });
    for (let i = 0; i < 3; i++) s.add('slab', 0, H * 0.7 + i * 0.8, D / 2 + 0.85, core * 0.7, 0.2, 0.3, ['#58c4c4', '#f08aa8', '#f3c659'][Math.floor(r * 3)]);
    parapet(k, WHITE);
    roofPlant(k);
  },

  'deco-cinema-tower'(k) {
    STYLES['art-deco-hotel'](k);
    const { s, H, D, W, b } = k;
    s.add('box', W * 0.36, H * 0.5 + 3, D / 2 + 0.9, 0.5, H * 0.7, 2.2, '#2a2540');
    for (const e of [-1, 1]) s.add('pane', W * 0.36 + e * 0.27, H * 0.5 + 3, D / 2 + 0.9, 1.4, H * 0.62, 1, b.neon, { kind: 'glow', ry: (e * Math.PI) / 2 });
    s.add('taper', 0, H + 6, 0, 2.4, 9, 2.4, WHITE);
  },

  'tropical-resort-condo'(k) {
    const { s, W, D, H, wall, b } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    storefront(k, 3.2);
    s.add('slab', 0, 3.9, D / 2 + 1.5, W * 0.46, 0.3, 3, WHITE);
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
          balcony(k, side, u, y, W / n - 0.5, '#a9d8dc');
        }
      }
      for (const side of [1, 3]) k.row(side, y + 1.6, 1.8, 1.5, 1.6, WHITE);
    }
    for (const e of [-1, 1]) s.add('box', e * (W / 2 + 0.2), (H + 1.5) / 2, D / 2 + 0.4, 0.6, H + 1.5, 2, WHITE);
    parapet(k, WHITE);
    s.add('floor', -W * 0.12, H + 0.14, 0, W * 0.4, 1, D * 0.34, '#35b9cf', { kind: 'glass', lit: 0.2 });
    s.add('pane', 0, H + 0.1, D / 2 + 0.3, W * 0.5, 0.2, 1, b.neon, { kind: 'glow' });
    roofPlant(k);
  },

  'spanish-villa'(k) {
    const { s, W, D, H, wall, r } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    const floors = Math.max(2, Math.floor(H / 3.6));
    const f = H / floors;
    for (let j = 0; j < floors; j++) {
      const y = (j + 0.55) * f;
      for (let side = 0; side < 4; side++) k.row(side, y, 1.2, 1.7, 1.9, '#7d5237', j === 0 && side === 0 ? (u) => Math.abs(u) < 2 : null);
      if (j > 0) for (const u of [-W * 0.28, W * 0.28]) balcony(k, 0, u, j * f + 0.1, 3.2, '#4a3628', 1.1);
    }
    door(k, 0, 1.8, 2.7, '#5e3d28');
    s.add('hip', 0, H + 1.3, 0, W + 2, 2.6, D + 2, ROOFS[Math.floor(r * 4)]);
    s.add('slab', 0, H - 0.05, 0, W + 1.6, 0.26, D + 1.6, '#7d5237');
    s.add('box', -W * 0.42, (H + 3) / 2, D * 0.36, W * 0.2, H + 3, W * 0.2, wall);
    s.add('hip', -W * 0.42, H + 3.8, D * 0.36, W * 0.26, 1.6, W * 0.26, ROOFS[Math.floor(r * 4)]);
  },

  'harbor-warehouse'(k) {
    const { s, W, D, H, wall, r } = k;
    s.add('box', 0, H / 2, 0, W, H, D, wall);
    for (let side = 0; side < 4; side++) {
      const len = side % 2 ? D : W;
      const n = Math.floor(len / 3);
      for (let i = 0; i <= n; i++) k.slab(side, (i / n - 0.5) * len, H / 2, 0.26, H, 0.2, '#6d7378');
      k.slab(side, 0, 0.45, len, 0.9, 0.16, '#77716a');
    }
    const doors = Math.max(1, Math.floor(W / 8));
    for (let i = 0; i < doors; i++) {
      const u = (i - (doors - 1) / 2) * (W / doors);
      k.pane(0, u, 2.1, 4.6, 4.4, '#e6b53a', 0.24);
      for (let j = 0; j < 5; j++) k.slab(0, u, 0.5 + j * 0.8, 4.1, 0.68, 0.34, '#aeb5b8');
    }
    k.row(1, H - 1.6, 2.2, 1, 1.4, '#5c6266');
    k.row(3, H - 1.6, 2.2, 1, 1.4, '#5c6266');
    s.add('gable', 0, H + 1.1, 0, W + 0.8, 2.2, D + 0.8, ['#7f8a90', '#8f5a44', '#5f7a78'][Math.floor(r * 3)]);
    for (const x of [-0.25, 0.25]) {
      s.add('cyl', x * W, H + 2.4, 0, 1.2, 0.9, 1.2, '#c3c9cb');
      s.add('cone', x * W, H + 3.1, 0, 1.6, 0.6, 1.6, '#8d9699');
    }
  },

  'brutalist-office'(k) {
    const { s, W, D, H, wall, r } = k;
    s.add('box', 0, H / 2, 0, W - 0.8, H, D - 0.8, '#5a6b76');
    const floors = Math.max(3, Math.floor(H / 3.6));
    const f = H / floors;
    for (let j = 0; j < floors; j++) {
      const y = j * f;
      if (j > 0) s.add('slab', 0, y + 0.5, 0, W + 0.3, 1.15, D + 0.3, wall);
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
    s.add('slab', 0, H + 0.3, 0, W + 0.5, 0.9, D + 0.5, wall);
    s.add('box', (r - 0.5) * W * 0.3, H + 2.2, 0, W * 0.45, 3, D * 0.45, '#a9a294');
    s.add('post', (r - 0.5) * W * 0.3, H + 7, 0, 0.2, 7, 0.2, '#c7ccd0');
    s.add('ball', (r - 0.5) * W * 0.3, H + 10.6, 0, 0.5, 0.5, 0.5, '#ff4a4a', { kind: 'glow' });
  },

  'mirror-skyscraper'(k) {
    const { s, W, D, H, b, r } = k;
    const tint = ['#4d7f94', '#5b7fa6', '#3f7f86', '#7a86a8'][Math.floor(r * 4)];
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
            s.add('pane', x + ox * 0.14 + oz * u, y0 + (j + 0.5) * f, z + oz * 0.14 - ox * u, len / n - 0.24, f - 0.5, 1, v > 0.8 ? '#86a9b8' : tint, { ry, kind: 'glass', lit: v > 0.55 ? v * 0.8 : 0.03 });
          }
        }
        for (const e of [-0.5, 0.5]) s.add('slab', x + ox * 0.1 + oz * len * e, (y0 + y1) / 2, z + oz * 0.1 - ox * len * e, 0.5, y1 - y0, 0.5, '#d9dee0', { ry });
      }
      s.add('slab', 0, y1 + 0.2, 0, w + 0.6, 0.5, d + 0.6, '#d9dee0');
      s.add('slab', 0, y1 + 0.6, 0, w + 0.3, 0.14, d + 0.3, b.neon, { kind: 'glow' });
    }
    s.add('slab', 0, 4.4, D / 2 + 1.4, W * 0.5, 0.4, 3, '#d9dee0');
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

// One 9 m square of ground between the houses: paving with something standing on it
export function buildYard(s, x, z) {
  const r = rnd(x, z);
  const q = rnd(z, x);
  const kind = Math.floor(r * 9);
  const tint = ['#e4572e', '#2e86ab', '#f6ae2d', '#7cb518', '#f7f7f2', '#ff7096'][Math.floor(q * 6)];
  const green = ['#3e7f3a', '#4c9446', '#5a9b3f'][Math.floor(q * 3)];
  s.at(x, z, Math.floor(q * 4) * (Math.PI / 2));
  if (kind !== 1 && kind !== 6) s.add('floor', 0, 0.05, 0, 8.6, 1, 8.6, ['#a9a49a', '#b7ab98', '#9c9fa0', '#b98f74'][Math.floor(q * 4)]);
  if (kind === 0) {
    // bins and crates behind a shop
    for (const [a, c] of [[-2.4, '#3d6b52'], [0.2, '#3f5f7d']]) {
      s.add('box', a, 0.65, -2.6, 2.1, 1.3, 1.2, c);
      s.add('slab', a, 1.36, -2.6, 2.2, 0.12, 1.3, '#2b3238');
    }
    for (const [a, y, b] of [[2.6, 0.4, 1], [2.7, 1.2, 1], [1.7, 0.4, 1.4]]) s.add('box', a, y, b, 0.85, 0.8, 0.85, '#9c7a50');
  } else if (kind === 1) {
    // small garden: hedge, flowers, bench
    s.add('box', 0, 0.45, -3.6, 7.6, 0.9, 0.8, green);
    s.add('box', -3.6, 0.45, 0, 0.8, 0.9, 6.4, green);
    for (let i = 0; i < 5; i++) s.add('blob', -2 + i * 1.2, 0.35, -2.3, 0.9, 0.7, 0.9, i % 2 ? tint : green);
    s.add('slab', 1, 0.5, 1.4, 2, 0.1, 0.55, '#8b6b48');
    s.add('box', 1, 0.24, 1.4, 1.6, 0.46, 0.3, '#444a4e');
  } else if (kind === 2) {
    // garage
    s.add('box', 0, 1.35, -0.6, 4.6, 2.7, 5.6, '#e6dccb');
    s.add('slab', 0, 2.8, -0.6, 5, 0.18, 6, '#8f5a45');
    s.add('pane', 0, 1.15, 2.23, 3.4, 2.2, 1, tint);
    for (let y = 0.5; y < 2.2; y += 0.55) s.add('pane', 0, y, 2.25, 3.4, 0.05, 1, '#3c4246');
  } else if (kind === 3) {
    // terrace tables under parasols
    for (const [a, b] of [[-2, -1.8], [2, 1.6]]) {
      s.add('post', a, 1.3, b, 0.1, 2.6, 0.1, '#f2ede2');
      s.add('cone', a, 2.6, b, 3.2, 0.8, 3.2, tint);
      s.add('cyl', a, 0.75, b, 1.2, 0.08, 1.2, '#f2ede2');
      for (const e of [-1, 1]) s.add('box', a + e, 0.25, b, 0.5, 0.5, 0.5, '#8b6b48');
    }
  } else if (kind === 4) {
    // washing lines
    for (const a of [-3.4, 3.4]) s.add('post', a, 1.2, 0, 0.12, 2.4, 0.12, '#7a7f82');
    s.add('slab', 0, 2.3, 0, 6.8, 0.03, 0.03, '#dfe3e4');
    ['#f7f7f2', tint, '#8fb8de', '#f7f7f2', '#f3c969'].forEach((c, i) => s.add('slab', -2.5 + i * 1.25, 1.75, 0, 0.95, 1.05, 0.04, c));
    s.add('box', 2.6, 0.3, 2.4, 1.2, 0.6, 1.2, green);
  } else if (kind === 5) {
    // backyard pool
    s.add('box', 0, 0.16, 0, 7, 0.32, 5, '#efe7d8');
    s.add('floor', 0, 0.34, 0, 6, 1, 4, '#2fb4d6');
    for (const e of [-1.2, 1.2]) s.add('slab', e, 0.45, 3.4, 0.8, 0.14, 1.9, tint);
  } else if (kind === 6) {
    // clump of palms and shrubs
    for (let i = 0; i < 6; i++) s.add('blob', Math.cos(i * 1.1) * 2.6, 0.6, Math.sin(i * 1.1) * 2.6, 1.9, 1.5, 1.9, i % 3 ? green : tint, { shade: 0.62 });
    s.add('post', 0, 2, 0, 0.35, 4, 0.35, '#8a6a48');
    for (let i = 0; i < 6; i++) s.add('slab', Math.cos(i * 1.047) * 1.2, 4, Math.sin(i * 1.047) * 1.2, 2.6, 0.06, 0.6, '#3e8a45', { ry: -i * 1.047, rz: -0.35 });
  } else if (kind === 7) {
    // basketball hoop on a painted court
    s.add('floor', 0, 0.07, 0.4, 7.4, 1, 6.6, tint === '#f7f7f2' ? '#3f7f9c' : tint);
    s.add('floor', 0, 0.09, -1.4, 2.6, 1, 3, '#f7f7f2');
    s.add('post', 0, 1.6, -3.6, 0.16, 3.2, 0.16, '#555b60');
    s.add('slab', 0, 3.2, -3.4, 1.7, 1.1, 0.08, WHITE);
    s.add('ring', 0, 2.9, -2.9, 0.75, 0.75, 1.5, '#e4572e', { rx: Math.PI / 2 });
  } else {
    // kiosk
    s.add('box', 0, 1.2, 0, 3.4, 2.4, 2.4, tint);
    s.add('pane', 0, 1.55, 1.23, 2.6, 1, 1, '#26343c');
    s.add('slab', 0, 2.3, 1.8, 3.6, 0.1, 1.4, WHITE, { rx: 0.22 });
    s.add('box', 0, 2.65, 0, 3.8, 0.4, 2.8, WHITE);
    s.add('box', 2.8, 0.45, 1.6, 0.6, 0.9, 0.6, '#3d6b52');
  }
}

export function buildLamp(s, x, z, yaw) {
  s.at(x, z, yaw);
  s.add('post', 0, 3.2, 0, 0.18, 6.4, 0.18, '#3d5558');
  s.add('box', 0, 0.3, 0, 0.42, 0.6, 0.42, '#3d5558');
  s.add('slab', 0, 6.35, 0.9, 0.12, 0.12, 1.9, '#3d5558');
  s.add('slab', 0, 6.28, 1.7, 0.42, 0.16, 0.8, '#3d5558');
  s.add('floor', 0, 6.18, 1.7, 0.36, 1, 0.7, '#ffe2a6', { rx: Math.PI, kind: 'glow' });
}


