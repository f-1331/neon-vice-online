// Street-level places the player walks or drives into: gun shops, the paint garage, petrol stations,
// car dealers, casino gates, race arches, the marina pier and the boats. Still parts only; rings,
// spinning emblems and other movers stay with the world.
import { rnd } from './CityHouses.js';
import { showCar, walls } from './LandmarkBuildings.js';

const NEAR = { near: true };
const GLOW = { kind: 'glow' };
const NEAR_GLOW = { kind: 'glow', near: true };
const glass = (lit = 0, near = false) => ({ kind: 'glass', lit, near });
const WHITE = '#f6f1e6';
const STONE = '#c9c3b6';
const DARK = '#2a2733';
const IRON = '#48505c';
const STEEL = '#aab3bd';
const GOLD = '#d9b24a';
const WOOD = '#8a5636';
const GOODS = ['#ff5f8f', '#2fb8c4', '#ffb347', '#8f7ae5', '#63c174', '#f4efe2', '#e4572e'];
const pick = (v) => GOODS[Math.floor(v * GOODS.length) % GOODS.length];

// A sign placed in the frame set by s.at()
function signAt(s, signs, text, color, w, h, x, y, z, ry = 0, opt = {}) {
  signs.add(text, color, w, h, s.x + x * s.cos + z * s.sin, y, s.z - x * s.sin + z * s.cos, s.yaw + ry, opt);
}

// ---- gun shop booth: counter at z = -1.25, awning 3.25 x 2.15 ----

export function drawGunShop(s, signs, x, z, yaw) {
  s.at(x, z, yaw);
  const cz = -1.25;
  s.add('slab', 0, 0.04, cz, 3.5, 0.08, 2.4, STONE);
  // back wall with a pegboard of tools and hard cases
  s.add('slab', 0, 1.35, cz - 0.9, 3.1, 2.6, 0.14, '#5a6b4e');
  s.add('slab', 0, 1.7, cz - 0.81, 2.7, 1.3, 0.04, '#c9b283');
  for (let i = 0; i < 4; i++) {
    const u = -0.95 + i * 0.63;
    s.add('slab', u, 2.0, cz - 0.77, 0.52, 0.1, 0.06, DARK, NEAR);
    s.add('slab', u + 0.14, 1.9, cz - 0.77, 0.1, 0.2, 0.05, WOOD, { near: true, rz: 0.35 });
    s.add('slab', u, 1.55, cz - 0.77, 0.4, 0.09, 0.06, IRON, NEAR);
    s.add('slab', u - 0.12, 1.45, cz - 0.77, 0.09, 0.18, 0.05, DARK, { near: true, rz: -0.3 });
    s.add('box', u, 0.98, cz - 0.68, 0.46, 0.34, 0.28, i % 2 ? '#4f6043' : DARK, NEAR);
  }
  // side walls with crates
  for (const e of [-1, 1]) {
    s.add('slab', e * 1.48, 1.35, cz - 0.45, 0.14, 2.6, 1.0, '#5a6b4e');
    s.add('box', e * 1.2, 0.3, cz - 0.35, 0.46, 0.5, 0.6, '#6d7f4c', NEAR);
    s.add('box', e * 1.2, 0.72, cz - 0.4, 0.4, 0.34, 0.45, '#b9834a', NEAR);
    s.add('stick', e * 1.5, 1.34, cz + 0.76, 0.16, 2.68, 0.16, IRON);
    s.add('box', e * 1.5, 0.12, cz + 0.76, 0.34, 0.24, 0.34, STONE, NEAR);
    s.add('nut', e * 1.5, 2.3, cz + 0.9, 0.18, 0.24, 0.18, '#ffe2a8', NEAR_GLOW);
  }
  // counter: panelled front, wood top, glass case, till
  s.add('box', 0, 0.5, cz + 0.35, 2.7, 1.0, 0.7, '#3d4a35');
  for (const u of [-0.9, 0, 0.9]) s.add('slab', u, 0.5, cz + 0.72, 0.72, 0.7, 0.04, '#56694a', NEAR);
  s.add('slab', 0, 1.04, cz + 0.37, 2.9, 0.09, 0.84, WOOD);
  s.add('slab', -0.55, 1.2, cz + 0.4, 1.3, 0.22, 0.55, '#9fd0dc', glass(0.6));
  for (let i = 0; i < 3; i++) s.add('slab', -0.95 + i * 0.4, 1.13, cz + 0.4, 0.26, 0.05, 0.14, DARK, NEAR);
  s.add('box', 0.8, 1.24, cz + 0.3, 0.4, 0.32, 0.35, DARK, NEAR);
  // striped awning, fascia and the name on both faces
  for (let i = 0; i < 6; i++) s.add('slab', -1.36 + i * 0.544, 2.62, cz + 0.1, 0.56, 0.09, 2.15, i % 2 ? WHITE : '#c4323f', { rx: 0.08 });
  s.add('slab', 0, 2.94, cz, 3.2, 0.62, 0.28, DARK);
  signAt(s, signs, 'GULF OUTFITTERS', '#ff2a4d', 3.05, 0.56, 0, 2.94, cz + 0.16);
  signAt(s, signs, 'GULF OUTFITTERS', '#ff2a4d', 3.05, 0.56, 0, 2.94, cz - 0.16, Math.PI);
  for (let i = 0; i < 9; i++) s.add('nut', -1.55 + i * 0.3875, 2.47, cz + 1.16, 0.1, 0.1, 0.1, '#ffd84d', NEAR_GLOW);
}

// ---- drive-through paint garage: posts at x = +-4.4, z = +-3.6, open on every side ----

export function drawGarage(s, signs, x, z) {
  s.at(x, z);
  const cream = '#f8efe2';
  const coral = '#ff6b7a';
  s.add('floor', 0, 0.035, 0, 9.6, 1, 8, '#8d8a93');
  for (const e of [-1, 1]) s.add('floor', 0, 0.05, e * 2.2, 8.4, 1, 0.14, '#f4d03f');
  for (const [px, pz] of [[-4.4, -3.6], [4.4, -3.6], [-4.4, 3.6], [4.4, 3.6]]) {
    s.add('box', px, 0.45, pz, 0.8, 0.9, 0.8, STONE);
    s.add('box', px, 2.9, pz, 0.5, 4.6, 0.5, cream);
    for (let i = 0; i < 4; i++) s.add('slab', px, 1.05 + i * 0.3, pz, 0.54, 0.15, 0.54, i % 2 ? DARK : '#f4d03f', NEAR);
    // spray arm with its nozzles and a hose reel
    const inward = px < 0 ? 1 : -1;
    s.limb(px, 3.4, pz, px + inward * 1.0, 3.8, pz, 0.1, STEEL, NEAR);
    s.add('cone', px + inward * 1.05, 3.68, pz, 0.26, 0.3, 0.26, coral, { near: true, rz: inward * 0.9 });
    s.add('cyl', px, 2.1, pz + (pz < 0 ? 0.34 : -0.34), 0.7, 0.16, 0.7, '#2f6f73', { near: true, rx: Math.PI / 2 });
  }
  // paint drums and a compressor beside the posts
  for (const [i, color] of ['#ff2a85', '#00c2d8', '#ffd84d', '#63c174'].entries()) {
    s.add('cyl', -4.3 + (i % 2) * 0.55, 0.5, (i < 2 ? -2.6 : 2.6), 0.5, 1, 0.5, color);
    s.add('cyl', -4.3 + (i % 2) * 0.55, 1.03, (i < 2 ? -2.6 : 2.6), 0.54, 0.07, 0.54, STEEL, NEAR);
  }
  s.add('box', 4.2, 0.55, -2.6, 0.9, 1.1, 0.7, '#c4542f');
  s.add('cyl', 4.2, 1.25, -2.6, 0.45, 0.9, 0.45, STEEL, { rz: Math.PI / 2, near: true });
  // roof: deck, coral and cyan fascia, rounded coping and lamps underneath
  const roof = walls(s, 9.8, 8.2);
  s.add('slab', 0, 5.36, 0, 9.8, 0.66, 8.2, cream);
  for (let side = 0; side < 4; side++) {
    const run = roof.run(side);
    roof.put('slab', side, 0, 5.1, 0.08, run + 0.3, 0.3, 0.14, coral);
    roof.put('slab', side, 0, 5.82, 0.06, run + 0.2, 0.14, 0.14, '#00f0ff', GLOW);
    for (let u = -run / 2 + 0.8; u < run / 2 - 0.4; u += 1.2) roof.put('lmArch', side, u, 4.82, 0.1, 1.2, 0.3, 1, coral, { near: true, rz: Math.PI });
  }
  for (const lz of [-1.8, 1.8]) {
    s.add('slab', 0, 4.99, lz, 7.4, 0.08, 0.55, IRON);
    s.add('slab', 0, 4.93, lz, 7.2, 0.06, 0.35, '#fff3c4', GLOW);
  }
  s.add('box', 2, 6.05, -1.5, 2.2, 0.8, 1.6, '#c3c8cc');
  s.add('cyl', -2.4, 6.1, 1, 1.1, 0.9, 1.1, STEEL);
  // marquees on three faces
  s.add('slab', 4.82, 6.9, 0, 0.18, 2.15, 8.1, DARK);
  s.add('slab', 0, 6.9, 4.02, 8.5, 2.15, 0.18, DARK);
  signAt(s, signs, 'QUICK COAT', '#00f0ff', 7.8, 1.95, 4.93, 6.9, 0, Math.PI / 2, { bg: '#160c2b', sub: 'SPRAY & GO' });
  signAt(s, signs, 'QUICK COAT', '#00f0ff', 8.2, 1.95, 0, 6.9, 4.13, 0, { bg: '#160c2b', sub: 'SPRAY & GO' });
}

// ---- petrol station: slab 12.8 x 9.2, canopy 11 x 7 at 6.2, pumps at x = +-2.35 ----

const FUEL = ['#ef4444', '#06b6d4', '#22c55e'];

export function drawGasStation(s, signs, x, z, yaw) {
  s.at(x, z, yaw);
  s.add('slab', 0, 0.03, 0, 12.8, 0.06, 9.2, '#bfc3c9');
  for (let u = -4.8; u <= 4.8; u += 1.6) s.add('floor', u, 0.065, 0, 0.04, 1, 9.2, '#8f949c', NEAR);
  for (const e of [-1, 1]) {
    s.add('floor', 0, 0.067, e * 4.45, 12.6, 1, 0.16, '#f4d03f');
    s.add('disc', e * 4.3, 0.07, e * 0.6, 1.2, 1, 0.8, '#7d8088', NEAR);
  }

  for (const [px, pz] of [[-4.5, -2.6], [4.5, -2.6], [-4.5, 2.6], [4.5, 2.6]]) {
    s.add('box', px, 0.3, pz, 0.7, 0.5, 0.7, STONE);
    s.add('lmTube', px, 3.2, pz, 0.36, 5.6, 0.36, WHITE);
    s.add('lmTube', px, 1.2, pz, 0.46, 0.5, 0.46, '#14b8a6', NEAR);
    s.add('taper', px, 5.75, pz, 0.9, 0.5, 0.9, STEEL, { rz: Math.PI });
  }
  // canopy: thin deck, three colour fascia bands and a coffered ceiling full of lamps
  const top = walls(s, 11, 7);
  s.add('slab', 0, 6.2, 0, 11, 0.42, 7, '#f8fafc');
  for (let side = 0; side < 4; side++) {
    const run = top.run(side);
    top.put('slab', side, 0, 6.04, 0.05, run + 0.16, 0.14, 0.08, '#14b8a6', GLOW);
    top.put('slab', side, 0, 6.34, 0.04, run + 0.12, 0.12, 0.06, '#ff2a85');
    top.put('slab', side, 0, 6.47, 0.05, run + 0.16, 0.1, 0.08, '#f59e0b');
  }
  for (let i = -2; i <= 2; i++) s.add('slab', i * 2.2, 5.97, 0, 0.14, 0.06, 6.9, STEEL, NEAR);
  for (const u of [-3.3, -1.1, 1.1, 3.3]) for (const v of [-1.9, 0, 1.9]) s.add('slab', u, 5.975, v, 0.6, 0.04, 0.6, '#fff6d8', GLOW);
  for (const e of [-1, 1]) {
    s.add('slab', 0, 6.22, e * 3.56, 7.4, 0.95, 0.1, DARK);
    signAt(s, signs, 'SOLMAR PETROL & GAZ', '#00f0ff', 7.2, 0.85, 0, 6.22, e * 3.63, e > 0 ? 0 : Math.PI, { bg: '#110a24' });
  }

  // two islands, three dispensers each: petrol, gas, diesel
  for (const [n, ix] of [-2.35, 2.35].entries()) {
    s.add('slab', ix, 0.14, 0, 1.35, 0.18, 4.8, '#94a3b8');
    s.add('slab', ix, 0.245, 0, 1.15, 0.04, 4.6, '#cfd4da', NEAR);
    for (const bz of [-2.15, 2.15]) {
      s.add('post', ix, 0.66, bz, 0.22, 0.84, 0.22, '#f59e0b');
      s.add('cyl', ix, 0.95, bz, 0.25, 0.12, 0.25, DARK, NEAR);
    }
    for (const [i, dz] of [-1.25, 0, 1.25].entries()) {
      const color = FUEL[(n + i) % 3];
      s.add('slab', ix, 0.42, dz, 0.74, 0.32, 0.62, DARK);
      s.add('box', ix, 1.15, dz, 0.68, 1.2, 0.52, color);
      s.add('slab', ix, 1.84, dz, 0.76, 0.18, 0.6, WHITE);
      s.add('slab', ix, 1.97, dz, 0.6, 0.1, 0.46, color, GLOW);
      for (const e of [-1, 1]) {
        s.add('pane', ix, 1.45, dz + e * 0.265, 0.46, 0.3, 1, '#14321f', { near: true, ry: e > 0 ? 0 : Math.PI });
        s.add('pane', ix, 1.5, dz + e * 0.27, 0.34, 0.07, 1, '#86efac', { near: true, kind: 'glow', ry: e > 0 ? 0 : Math.PI });
        s.add('pane', ix, 1.4, dz + e * 0.27, 0.34, 0.05, 1, '#86efac', { near: true, kind: 'glow', ry: e > 0 ? 0 : Math.PI });
        s.add('pane', ix, 0.95, dz + e * 0.265, 0.3, 0.3, 1, WHITE, { near: true, ry: e > 0 ? 0 : Math.PI });
        // hose from the head down to its holster, with the nozzle
        s.limb(ix + e * 0.34, 1.7, dz, ix + e * 0.62, 0.7, dz + 0.1, 0.07, '#141720', NEAR);
        s.limb(ix + e * 0.62, 0.7, dz + 0.1, ix + e * 0.38, 1.05, dz + 0.18, 0.07, '#141720', NEAR);
        s.add('slab', ix + e * 0.39, 1.14, dz + 0.18, 0.12, 0.2, 0.09, DARK, NEAR);
      }
    }
  }

  // the shop: glass front with stocked shelves behind, door, roof rim
  const shop = walls(s, 3.3, 2.0, 0, -3.55);
  s.add('slab', 0, 1.32, -4.4, 3.3, 2.55, 0.3, '#f1f5f9');
  for (const e of [-1, 1]) s.add('slab', e * 1.56, 1.32, -3.55, 0.18, 2.55, 2.0, '#f1f5f9');
  s.add('slab', 0, 2.72, -3.55, 3.7, 0.26, 2.4, '#14b8a6');
  s.add('slab', 0, 2.9, -3.55, 3.3, 0.12, 2.0, WHITE);
  s.add('pane', 0, 1.3, -4.23, 2.9, 2.4, 1, '#ffe2ae', glass(0.8));
  for (const y of [0.75, 1.35, 1.95]) {
    s.add('slab', -0.45, y, -4.05, 1.9, 0.06, 0.3, WOOD, NEAR);
    for (let i = 0; i < 6; i++) s.add('box', -1.25 + i * 0.32, y + 0.17, -4.05, 0.2, 0.26, 0.2, pick(rnd(i, y + x)), NEAR);
  }
  shop.put('slab', 0, -0.45, 0.45, -0.02, 2.0, 0.9, 0.08, STEEL);
  for (const u of [-1.45, -0.45, 0.55, 1.45]) shop.put('slab', 0, u, 1.3, 0.02, 0.09, 2.4, 0.08, IRON);
  shop.put('slab', 0, -0.45, 2.3, 0.02, 2.0, 0.09, 0.08, IRON);
  shop.put('slab', 0, 0.75, 1.3, 0.04, 0.07, 0.4, 0.07, GOLD, NEAR);
  // ice box, tyre stack and air pump
  s.add('box', 2.3, 0.55, -3.7, 0.9, 1.1, 0.8, '#dbeafe');
  s.add('slab', 2.3, 1.14, -3.7, 0.96, 0.1, 0.86, '#38bdf8');
  for (let i = 0; i < 4; i++) s.add('cyl', -2.3, 0.14 + i * 0.25, -3.7, 0.8, 0.22, 0.8, '#1f2229', NEAR);
  s.add('box', -3.4, 0.7, -3.8, 0.45, 1.3, 0.35, '#ef4444');
  s.add('cyl', -3.4, 1.55, -3.8, 0.42, 0.14, 0.42, WHITE, { near: true, rx: Math.PI / 2 });

  // price pylon in the back corner
  s.add('slab', -5.9, 2.1, -3.9, 0.5, 4.2, 0.34, DARK);
  s.add('slab', -5.9, 4.3, -3.9, 0.8, 0.2, 0.5, '#ff2a85');
  signAt(s, signs, 'PETROL', '#f59e0b', 0.46, 2.6, -5.9, 2.7, -3.71, 0, { bg: '#110a24' });
  signAt(s, signs, 'PETROL', '#f59e0b', 0.46, 2.6, -5.9, 2.7, -4.09, Math.PI, { bg: '#110a24' });
  for (const [i, c] of FUEL.entries()) s.add('slab', -5.9, 1.1 - i * 0.3, -3.71, 0.4, 0.2, 0.05, c, GLOW);
}

// ---- car dealer: forecourt 16.5 x 14 at x = -2.25, pavilion 7.8 x 11.4 round x = -6.5, front to +x ----

export function drawDealership(s, signs, x, z, label, accent, trim) {
  s.at(x, z);
  const px = -6.5;
  s.add('slab', -2.25, 0.03, 0, 16.5, 0.06, 14, '#cbd5e1');
  for (let u = -1.5; u <= 5; u += 1.6) s.add('floor', u, 0.065, 0, 0.05, 1, 14, '#9aa7b4', NEAR);
  s.add('slab', px, 0.11, 0, 7.8, 0.14, 11.4, '#e9e4ee');
  for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) {
    if ((i + j) % 2) s.add('floor', px - 3.25 + i * 1.3, 0.185, -4.98 + j * 1.423, 1.3, 1, 1.423, '#bdb3cc', NEAR);
  }
  // back wall with a lit feature panel; side walls half solid with a strip of windows
  s.add('slab', px - 3.75, 2.25, 0, 0.3, 4.2, 11.2, '#3c3552');
  for (const [i, c] of [accent, trim, accent].entries()) s.add('slab', px - 3.57, 1.6 + i * 0.55, 0, 0.06, 0.18, 9 - i * 1.6, c, GLOW);
  for (const e of [-1, 1]) {
    s.add('slab', px - 1.85, 2.25, e * 5.55, 3.7, 4.2, 0.2, '#f8fafc');
    s.add('pane', px - 1.85, 2.5, e * 5.66, 2.8, 2.2, 1, '#5f93b4', { kind: 'glass', lit: 0.8, ry: e > 0 ? 0 : Math.PI });
    s.add('slab', px - 1.85, 2.5, e * 5.68, 0.08, 2.2, 0.04, IRON, NEAR);
    s.add('slab', px + 1.8, 0.55, e * 5.55, 3.6, 0.75, 0.14, '#3c3552');
  }
  // open front: slim columns and a high rail, the cars in full view
  for (const [cx, cz] of [[px + 3.65, -5.45], [px + 3.65, -2.2], [px + 3.65, 2.2], [px + 3.65, 5.45], [px, -5.55], [px, 5.55]]) {
    s.add('box', cx, 0.3, cz, 0.42, 0.26, 0.42, STONE, NEAR);
    s.add('lmTube', cx, 2.3, cz, 0.24, 4.2, 0.24, WHITE);
  }
  s.add('slab', px + 3.65, 3.85, 0, 0.1, 0.12, 10.9, STEEL);
  // roof in two steps with neon edges, ceiling lamps and a sloped awning over the walk-up
  const roof = walls(s, 8.4, 12, px, 0);
  s.add('slab', px, 4.46, 0, 8.4, 0.36, 12, '#f8fafc');
  s.add('slab', px, 4.76, 0, 7.6, 0.26, 11.2, '#f8fafc');
  for (let side = 0; side < 4; side++) {
    roof.put('slab', side, 0, 4.66, 0.02, roof.run(side) + 0.12, 0.1, 0.1, accent, GLOW);
    roof.put('slab', side, 0, 4.34, 0.02, roof.run(side) + 0.08, 0.14, 0.08, trim);
  }
  for (let i = -3; i <= 3; i++) {
    for (const u of [-1.6, 1.6]) s.add('disc', px + u, 4.27, i * 1.6, 0.4, 1, 0.4, '#fff6d8', NEAR_GLOW);
  }
  for (let i = 0; i < 12; i++) s.add('slab', -1.4, 4.02, -5.32 + i * 0.967, 2.6, 0.09, 0.98, i % 2 ? WHITE : trim, { rz: -0.14 });
  for (const e of [-1, 1]) s.limb(px + 3.8, 2.9, e * 5.4, -0.3, 3.85, e * 5.4, 0.09, IRON);
  // the name on the roof, readable from both sides
  s.add('slab', -2.5, 5.62, 0, 0.3, 1.55, 8.9, DARK);
  for (const e of [-3.6, 3.6]) s.add('stick', -2.5, 4.9, e, 0.14, 0.5, 0.14, IRON);
  signAt(s, signs, label, accent, 8.5, 1.42, -2.33, 5.62, 0, Math.PI / 2, { bg: '#16092b' });
  signAt(s, signs, label, accent, 8.5, 1.42, -2.67, 5.62, 0, -Math.PI / 2, { bg: '#16092b' });
  // a second car, the desk, waiting seats and palms
  showCar(s, px - 1.6, 0.18, -3.9, trim, Math.PI / 2);
  s.add('box', px - 2.4, 0.68, 3.9, 0.9, 1.0, 2.0, '#3c3552');
  s.add('slab', px - 2.4, 1.22, 3.9, 1.1, 0.09, 2.2, WHITE);
  s.add('slab', px - 2.4, 1.48, 3.6, 0.08, 0.42, 0.6, '#7fe0ff', NEAR_GLOW);
  for (const cz of [2.2, 3.1]) {
    s.add('box', px + 1.2, 0.4, cz + 1.4, 0.6, 0.46, 0.6, trim, NEAR);
    s.add('slab', px + 0.93, 0.85, cz + 1.4, 0.12, 0.5, 0.6, trim, NEAR);
  }
  for (const [u, v] of [[px - 3, -1.2], [px - 3, 1.2], [1.2, -6.2], [1.2, 6.2]]) {
    s.add('taper', u, 0.42, v, 0.7, 0.6, 0.7, '#c2603f', { rz: Math.PI });
    s.add('stick', u, 1.2, v, 0.13, 1.2, 0.13, WOOD, NEAR);
    for (let n = 0; n < 6; n++) s.add('frond', u, 1.8, v, 1, 0.8, 0.8, n % 2 ? '#3f7d3b' : '#4f9a45', { ry: n * 1.05 });
  }
  // flags at the street corners of the forecourt
  for (const e of [-1, 1]) {
    s.add('stick', 5.4, 3, e * 6.4, 0.14, 6, 0.14, WHITE);
    s.add('slab', 5.4, 5.3, e * 6.4 - e * 0.55, 0.05, 1.1, 1.05, accent);
    s.add('nut', 5.4, 6.1, e * 6.4, 0.22, 0.26, 0.22, GOLD, NEAR);
  }
}

// ---- casino gate: two pillars `span` apart carrying the marquee ----

export function drawCasinoGate(s, signs, x, z, yaw, name, span, h) {
  s.at(x, z, yaw);
  const plum = '#3a1856';
  for (const side of [-1, 1]) {
    const px = (side * span) / 2;
    s.add('box', px, 0.22, 0, 1.2, 0.44, 1.2, GOLD);
    s.add('box', px, h / 2, 0, 0.72, h, 0.72, plum);
    for (const e of [-1, 1]) {
      s.add('slab', px + e * 0.22, h / 2 + 0.2, 0.38, 0.09, h - 0.9, 0.04, GOLD);
      s.add('slab', px + e * 0.22, h / 2 + 0.2, -0.38, 0.09, h - 0.9, 0.04, GOLD);
      s.add('slab', px, h / 2 + 0.2, e * 0.4, 0.1, h - 1.1, 0.06, '#ff2a85', GLOW);
    }
    for (let y = 0.9; y < h - 0.3; y += 0.45) s.add('nut', px - side * 0.42, y, 0, 0.16, 0.16, 0.16, '#ffe2a0', NEAR_GLOW);
    for (const [dy, w] of [[-0.1, 1.0], [0.15, 0.86]]) s.add('slab', px, h + dy, 0, w, 0.18, w, GOLD);
    s.add('nut', px, h + 1.75, 0, 0.6, 0.8, 0.6, '#ffd84d', GLOW);
  }
  const beam = span + 1.1;
  s.add('slab', 0, h + 0.35, 0, beam, 1.5, 0.82, plum);
  for (const [dy, color] of [[1.14, '#ffd84d'], [-0.46, '#ff2a85']]) s.add('slab', 0, h + dy, 0, beam + 0.24, 0.14, 0.96, color, GLOW);
  // stepped crown and a fan of gold rays
  for (const [w, y] of [[Math.min(4.2, span * 0.7), 1.36], [Math.min(2.6, span * 0.45), 1.6]]) s.add('slab', 0, h + y, 0, w, 0.24, 0.6, GOLD);
  for (let n = -4; n <= 4; n++) s.limb(Math.sin(n * 0.36) * 0.6, h + 1.7 + Math.cos(n * 0.36) * 0.3, 0, Math.sin(n * 0.36) * 1.7, h + 1.6 + Math.cos(n * 0.36) * 1.0, 0, 0.09, GOLD, NEAR);
  const w = Math.min(beam - 0.7, 9.5);
  for (const e of [-1, 1]) {
    signAt(s, signs, name, '#ffd84d', w, 1.32, 0, h + 0.35, e * 0.43, e > 0 ? 0 : Math.PI, { bg: '#1d0830', sub: 'CASINO  •  [K] ENTER' });
    for (let u = -beam / 2 + 0.3; u <= beam / 2 - 0.2; u += 0.55) {
      for (const y of [h - 0.3, h + 1.0]) s.add('nut', u, y, e * 0.46, 0.13, 0.13, 0.13, '#ffe2a0', NEAR_GLOW);
    }
  }
}

// ---- street race arch over the start grid, and the sign-up post beside the road ----

function checks(s, x, y, z, cols, rows, size, ry = 0) {
  const sin = Math.sin(ry);
  const cos = Math.cos(ry);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const u = (i - (cols - 1) / 2) * size;
      s.add('pane', x + u * cos, y + (j - (rows - 1) / 2) * size, z - u * sin, size, size, 1, (i + j) % 2 ? '#15131c' : '#f8fafc', { kind: 'glow', ry });
    }
  }
}

export function drawRaceArch(s, signs, x, z, yaw, y0, name) {
  s.at(x, z, yaw);
  // painted chequered start line
  for (let i = 0; i < 26; i++) for (let j = 0; j < 3; j++) {
    s.add('floor', -7.5 + i * 0.6, y0 + 0.065, -0.6 + j * 0.6, 0.6, 1, 0.6, (i + j) % 2 ? '#17151d' : '#eef0f4');
  }
  // two lattice towers clear of the 16 m road, a truss between them
  for (const side of [-1, 1]) {
    const px = side * 9.3;
    s.add('box', px, y0 + 0.2, 0, 1.5, 0.4, 1.5, STONE);
    for (const e of [-1, 1]) for (const f of [-1, 1]) s.add('slab', px + e * 0.42, y0 + 3.9, f * 0.42, 0.13, 7.2, 0.13, '#2b2760');
    for (let i = 0; i < 8; i++) {
      const y = y0 + 0.4 + i * 0.9;
      for (const f of [-1, 1]) {
        s.limb(px - 0.42, y, f * 0.42, px + 0.42, y + 0.9, f * 0.42, 0.07, STEEL, NEAR);
        s.limb(px + f * 0.42, y, -0.42, px + f * 0.42, y + 0.9, 0.42, 0.07, STEEL, NEAR);
      }
    }
    s.add('slab', px - side * 0.52, y0 + 3.9, 0, 0.1, 6.8, 0.16, side < 0 ? '#ff2a85' : '#00f0ff', GLOW);
    for (const e of [-1, 1]) checks(s, side * 8.65, y0 + 6.95, e * 0.6, 4, 4, 0.52, e > 0 ? 0 : Math.PI);
  }
  for (const y of [6.55, 7.4]) for (const f of [-0.45, 0.45]) s.add('slab', 0, y0 + y, f, 19.6, 0.14, 0.14, '#2b2760');
  for (let u = -9.6; u < 9.4; u += 1.2) for (const f of [-0.45, 0.45]) s.limb(u, y0 + 6.55, f, u + 1.2, y0 + 7.4, f, 0.07, STEEL, NEAR);
  s.add('slab', 0, y0 + 7.52, 0, 19.8, 0.1, 1.05, '#00f0ff', GLOW);
  s.add('slab', 0, y0 + 6.42, 0, 19.8, 0.1, 1.05, '#ff2a85', GLOW);
  s.add('slab', 0, y0 + 6.95, 0, 14.9, 2.4, 0.98, '#130d2a');
  for (const e of [-1, 1]) signAt(s, signs, name.toUpperCase(), '#00f0ff', 14.8, 2.35, 0, y0 + 6.95, e * 0.57, e > 0 ? 0 : Math.PI, { sub: 'START  •  FINISH' });
}

export function drawRaceKiosk(s, signs, x, z, yaw, y0, name) {
  s.at(x, z, yaw);
  s.add('box', 0, y0 + 0.12, -2.2, 2.6, 0.24, 2.6, '#2b2760');
  s.add('slab', 0, y0 + 0.26, -2.2, 2.2, 0.06, 2.2, STONE);
  s.add('cyl', 0, y0 + 2.6, -2.2, 0.34, 4.8, 0.34, STEEL);
  s.add('slab', 0, y0 + 4.35, -2.2, 5.8, 1.72, 0.3, '#130d2a');
  for (const y of [3.46, 5.24]) s.add('slab', 0, y0 + y, -2.2, 6, 0.1, 0.42, '#00f0ff', GLOW);
  for (const e of [-1, 1]) signAt(s, signs, name.toUpperCase(), '#00f0ff', 5.6, 1.55, 0, y0 + 4.35, -2.2 + e * 0.17, e > 0 ? 0 : Math.PI, { sub: 'SIGN UP HERE' });
  // stacked tyres and a fuel can at the foot
  for (let i = 0; i < 3; i++) s.add('cyl', 0.95, y0 + 0.4 + i * 0.24, -2.9, 0.75, 0.22, 0.75, '#1f2229', NEAR);
  s.add('box', -0.9, y0 + 0.55, -2.8, 0.45, 0.6, 0.3, '#ef4444', NEAR);
}

// ---- the marina pier: deck x 104..156, z 244..268, the middle stays open for driving ----

export function drawMarinaPier(s, signs) {
  s.at(130, 256);
  const post = '#5b4031';
  for (const side of [-1, 1]) {
    s.add('slab', 0, -0.06, side * 12.06, 52, 0.14, 0.16, '#00f0ff', GLOW);
    s.add('slab', 0, -0.32, side * 11.95, 52, 0.36, 0.3, post);
    for (let u = -23.5; u <= 20.5; u += 6.2) {
      s.add('cyl', u, -1.1, side * 11.2, 0.64, 2.6, 0.64, post);
      s.add('cyl', u, -0.2, side * 11.2, 0.72, 0.14, 0.72, '#3f2c22', NEAR);
      s.add('cyl', u, 0.42, side * 11.2, 0.4, 0.78, 0.4, '#263445');
      s.add('slab', u, 0.84, side * 11.2, 0.5, 0.08, 0.5, '#263445', NEAR);
      s.add('nut', u, 1.02, side * 11.2, 0.36, 0.42, 0.36, '#ffe8a8', GLOW);
      // rope between the lamps
      if (u < 17) {
        s.limb(u, 0.72, side * 11.2, u + 3.1, 0.45, side * 11.2, 0.07, '#d8c7a0', NEAR);
        s.limb(u + 3.1, 0.45, side * 11.2, u + 6.2, 0.72, side * 11.2, 0.07, '#d8c7a0', NEAR);
      }
    }
    s.add('lmHoop', 4, 0.9, side * 11.5, 0.9, 0.9, 2, '#e4572e', NEAR);
  }
  // entrance arch at the shore end
  for (const e of [-1, 1]) {
    s.add('box', 22, 0.3, e * 11.4, 1.1, 0.6, 1.1, STONE);
    s.add('lmTube', 22, 3.2, e * 11.4, 0.5, 5.4, 0.5, '#263445');
    s.add('nut', 22, 7.35, e * 11.4, 0.5, 0.6, 0.5, '#ffe8a8', GLOW);
  }
  for (const y of [5.0, 7.0]) s.add('slab', 22, y, 0, 0.34, 0.16, 23.2, '#263445');
  s.add('slab', 22, 6, 0, 0.22, 1.95, 22.4, DARK);
  for (const e of [-1, 1]) signAt(s, signs, 'OCEAN BAY MARINA • PIER 2', '#00f0ff', 22.2, 1.85, 22 + e * 0.13, 6, 0, (e * Math.PI) / 2);
}

// ---- boats, drawn at their own origin with the bow towards +z ----

// The rail round a pointed bow, from the two sides at z0 to the stem at z1
function pulpit(s, halfW, y, z0, z1, color) {
  for (const e of [-1, 1]) {
    s.limb(e * halfW, y + 0.9, z0, 0, y + 0.9, z1, 0.08, color);
    for (let k = 0; k < 1; k += 0.25) s.add('stick', e * halfW * (1 - k), y + 0.45, z0 + (z1 - z0) * k, 0.07, 0.9, 0.07, color, NEAR);
  }
  s.add('stick', 0, y + 0.45, z1, 0.07, 0.9, 0.07, color, NEAR);
}

function rail(s, halfW, y, z0, z1, color = GOLD) {
  for (const e of [-1, 1]) {
    s.add('slab', e * halfW, y + 0.9, (z0 + z1) / 2, 0.08, 0.08, z1 - z0, color);
    for (let z = z0; z <= z1; z += 1.5) s.add('stick', e * halfW, y + 0.45, z, 0.07, 0.9, 0.07, color, NEAR);
  }
}

// A sleek motor yacht about 12 m long
export function drawSpeedYacht(s, neon, hull = '#f8fafc') {
  s.at(0, 0);
  s.add('slab', 0, 0.65, -0.4, 4.2, 1.5, 11.2, hull);
  s.add('lmPrism', 0, 0.72, 7.3, 4.2, 1.36, 4.4, hull);
  s.add('slab', 0, 0.2, -0.4, 4.3, 0.5, 11.3, '#1e3a5f');
  s.add('slab', 0, 1.24, -0.3, 4.34, 0.18, 11.2, neon, GLOW);
  s.add('lmPrism', 0, 0.2, 7.34, 4.3, 0.5, 4.5, '#1e3a5f');
  s.add('lmPrism', 0, 1.24, 7.34, 4.34, 0.18, 4.54, neon, GLOW);
  s.add('slab', 0, 1.46, -0.6, 3.9, 0.1, 10.4, '#c8956c');
  s.add('box', 0, 2.2, -1.0, 3.0, 1.4, 5.4, '#f8fafc');
  s.add('slab', 0, 2.38, -0.85, 3.12, 0.56, 4.4, '#14304f', glass(0.6));
  s.add('slab', 0, 2.38, 1.9, 2.8, 0.6, 0.12, '#14304f', { kind: 'glass', lit: 0.4, rx: -0.3 });
  s.add('slab', 0, 3.0, -1.6, 2.6, 0.16, 3.4, '#f8fafc');
  for (const e of [-1, 1]) s.limb(e * 1.2, 3.0, -3.0, e * 0.9, 3.9, -2.4, 0.12, '#f8fafc');
  s.add('slab', 0, 3.92, -2.4, 2.0, 0.14, 0.4, '#f8fafc');
  s.add('stick', 0, 4.5, -2.4, 0.08, 1.2, 0.08, STEEL);
  s.add('slab', 0, 1.75, -4.6, 2.4, 0.3, 1.0, neon);
  rail(s, 1.9, 1.5, -5.6, 4.6, STEEL);
  pulpit(s, 1.9, 1.4, 4.6, 9.2, STEEL);
  // fore hatch and sun pad, portholes, window posts, fenders, stern flag
  s.add('slab', 0, 1.47, 3.1, 2.2, 0.12, 2.2, neon, NEAR);
  s.add('slab', 0, 1.46, 5.9, 0.9, 0.08, 0.9, '#c9d3dd', NEAR);
  for (const e of [-1, 1]) {
    for (let z = -4; z <= 3.5; z += 1.5) s.add('disc', e * 2.11, 0.75, z, 0.45, 1, 0.45, '#1b3556', { kind: 'glass', lit: 0.8, rz: (-e * Math.PI) / 2 });
    for (let z = -2.6; z <= 1; z += 1.2) s.add('slab', e * 1.57, 2.38, z, 0.04, 0.6, 0.1, '#f8fafc', NEAR);
    for (const z of [-3.6, 1.8]) s.add('post', e * 2.26, 0.75, z, 0.34, 0.8, 0.34, '#e4572e', NEAR);
  }
  s.add('stick', 0, 2.2, -5.7, 0.07, 1.5, 0.07, STEEL, NEAR);
  s.add('slab', 0, 2.7, -6.1, 0.04, 0.5, 0.75, neon, NEAR);
}

// The big private yacht off Pier 2: 22 m hull, two decks and a helipad aft
export function drawSuperYacht(s) {
  s.at(0, 0);
  const white = '#f8fafc';
  s.add('slab', 0, 1.15, -1, 7.6, 2.8, 22.5, white);
  s.add('lmPrism', 0, 1.3, 14, 7.6, 2.5, 7.6, white);
  s.add('slab', 0, 0.3, -1, 7.72, 0.9, 22.6, '#1e3a5f');
  s.add('slab', 0, 2.1, -1, 7.76, 0.24, 22.3, '#00f0ff', GLOW);
  // the stripes and the deck run on over the bow
  s.add('lmPrism', 0, 0.3, 14.05, 7.72, 0.9, 7.72, '#1e3a5f');
  s.add('lmPrism', 0, 2.1, 14.06, 7.76, 0.24, 7.76, '#00f0ff', GLOW);
  s.add('lmPrism', 0, 2.62, 13.9, 7.0, 0.2, 7.2, '#c8956c');
  for (const e of [-1, 1]) {
    for (let z = -10; z <= 8; z += 2) s.add('disc', e * 3.82, 1.4, z, 0.62, 1, 0.62, '#1b3556', { kind: 'glass', lit: 0.8, rz: (-e * Math.PI) / 2 });
  }
  s.add('slab', 0, 2.62, -0.8, 7.0, 0.2, 21, '#c8956c');
  s.add('box', 0, 3.78, -0.2, 5.9, 2.3, 14.2, white);
  s.add('slab', 0, 3.98, 0.1, 6.06, 0.9, 12, '#0c2340', glass(0.6));
  for (let z = -5; z <= 5; z += 2) s.add('slab', 0, 3.98, z, 6.1, 0.9, 0.12, white, NEAR);
  s.add('slab', 0, 4.98, -0.6, 6.4, 0.14, 15.6, white);
  s.add('box', 0, 5.82, 0.8, 4.8, 1.7, 9, white);
  s.add('slab', 0, 5.98, 1.2, 4.94, 0.84, 7.2, '#0c2340', glass(0.6));
  s.add('slab', 0, 6.74, 0.6, 5.3, 0.14, 10.2, white);
  s.add('slab', 0, 6.0, 5.45, 4.4, 1.3, 0.14, '#0c2340', { kind: 'glass', lit: 0.3, rx: -0.3 });
  for (const e of [-1, 1]) s.limb(e * 2.0, 6.7, -0.2, e * 2.0, 8.35, -1.0, 0.34, white);
  s.add('slab', 0, 8.35, -1.0, 4.4, 0.3, 0.7, white);
  s.add('stick', 0, 9.75, -1.0, 0.18, 2.8, 0.18, GOLD);
  s.add('cyl', 0, 8.75, -1.0, 1.3, 0.3, 1.3, white, NEAR);
  s.add('cyl', 0, 2.75, -9.4, 5.2, 0.1, 5.2, '#4a4f58');
  s.add('lmHoop', 0, 2.82, -9.4, 4.4, 4.4, 0.6, '#f4d03f', { rx: Math.PI / 2 });
  for (const x of [-0.8, 0.8]) s.add('slab', x, 2.82, -9.4, 0.35, 0.05, 2.3, white);
  s.add('slab', 0, 2.82, -9.4, 1.3, 0.05, 0.35, white);
  rail(s, 3.55, 2.65, -11.5, 10);
  pulpit(s, 3.45, 2.65, 10, 17.3, GOLD);
  // anchor, fore hatch and the flag at the stern
  for (const e of [-1, 1]) s.add('slab', e * 2.35, 1.5, 13.6, 0.16, 0.8, 0.16, IRON, { rz: e * 0.3 });
  s.add('slab', 0, 2.78, 12, 1.4, 0.14, 1.4, '#c9d3dd', NEAR);
  s.add('stick', 0, 3.8, -12, 0.1, 2.2, 0.1, GOLD);
  s.add('slab', 0, 4.5, -12.55, 0.05, 0.7, 1.1, '#ff2a85');
  rail(s, 2.55, 5.05, -8, 7);
  for (let z = 7.6; z <= 9.6; z += 1) for (const e of [-1, 1]) s.add('slab', e * 1.5, 2.95, z, 0.8, 0.2, 0.55, '#ff70a6', NEAR);
  // boarding platform
  s.add('slab', 4.8, 1.05, -2, 2.4, 0.2, 4.2, '#c8956c');
}

// The container ship: everything but the containers, which the world draws instanced
export function drawCargoShip(s) {
  s.at(0, 0);
  const navy = '#1e293b';
  s.add('slab', 0, 0.8, 0, 13.8, 2, 42, '#991b1b');
  s.add('slab', 0, 3.3, 0, 14.2, 3.2, 42.6, navy);
  s.add('lmPrism', 0, 3.3, 26.6, 14.2, 3.2, 10.8, navy);
  s.add('lmPrism', 0, 0.8, 25.6, 13.6, 2, 9.4, '#991b1b');
  s.add('slab', 0, 4.95, 0, 13.4, 0.25, 41, '#475569');
  for (const e of [-1, 1]) {
    s.add('slab', e * 7.12, 4.2, 0, 0.1, 0.3, 42.4, '#f1f5f9');
    for (let z = -18; z <= 18; z += 4) s.add('disc', e * 7.13, 3, z, 0.7, 1, 0.7, '#8fd0e8', { kind: 'glass', lit: 0.7, rz: (-e * Math.PI) / 2 });
  }
  rail(s, 6.8, 5, -9, 20, '#cbd5e1');
  // forecastle: deck, rail, stripe, winches and anchors, so the bow is not one blank wedge
  s.add('lmPrism', 0, 4.95, 26.5, 13.4, 0.25, 10.2, '#475569');
  s.add('lmPrism', 0, 4.2, 26.62, 14.3, 0.3, 10.9, '#f1f5f9');
  pulpit(s, 6.6, 5, 20, 31.2, '#cbd5e1');
  for (const e of [-1, 1]) {
    s.add('cyl', e * 2.2, 5.5, 23.5, 0.9, 1.6, 0.9, '#f59e0b', { rz: Math.PI / 2 });
    s.add('slab', e * 4.7, 2.7, 25.4, 0.3, 1.8, 0.3, STEEL, { rz: e * 0.35, ry: e * 0.88 });
  }
  s.add('box', 0, 9.3, -14.8, 11.6, 8.8, 9.5, '#f1f5f9');
  for (const y of [7, 9.6]) {
    s.add('slab', 0, y - 1, -14.8, 12, 0.2, 9.9, '#cbd5e1');
    for (let u = -4.4; u <= 4.4; u += 2.2) s.add('pane', u, y, -10.0, 1.2, 1, 1, '#1b3556', glass(0.8));
  }
  s.add('slab', 0, 12.8, -13.6, 15.2, 2.2, 4.2, '#f1f5f9');
  s.add('slab', 0, 13, -13.5, 15.3, 1.1, 4.4, '#0c2340', glass(0.7));
  s.add('slab', 0, 14, -13.6, 15.6, 0.2, 4.8, '#cbd5e1');
  s.add('cyl', 0, 15.8, -16.8, 3.2, 5.4, 3.2, '#ea580c');
  s.add('cyl', 0, 18.6, -16.8, 3.3, 1, 3.3, navy);
  s.add('cyl', 0, 16.6, -16.8, 3.4, 0.5, 3.4, '#f1f5f9');
  s.add('stick', 0, 17.2, -12.6, 0.2, 6.4, 0.2, STEEL);
  s.add('slab', 0, 19, -12.6, 3, 0.12, 0.12, STEEL);
  s.add('stick', 0, 8, 19, 0.3, 6, 0.3, '#f59e0b');
  s.limb(0, 10.6, 19, 0, 8.2, 14, 0.2, '#f59e0b');
}

// ---- overhead signals across a boulevard: columns at x +- 9.4 ----

export function drawGantry(s, x, z) {
  s.at(x, z);
  const steel = '#4b5868';
  for (const side of [-1, 1]) {
    const px = side * 9.4;
    s.add('box', px, 0.25, 0, 0.7, 0.5, 0.7, STONE);
    s.add('lmTube', px, 4.1, 0, 0.4, 7.4, 0.4, steel);
    s.add('lmTube', px, 0.8, 0, 0.52, 0.6, 0.52, DARK, NEAR);
    s.add('nut', px, 8.2, 0, 0.36, 0.42, 0.36, STEEL);
    s.limb(px, 6.3, 0, px - side * 1.4, 7.3, 0, 0.14, steel);
  }
  for (const y of [7.4, 7.92]) s.add('slab', 0, y, 0, 19.4, 0.14, 0.26, steel);
  for (let u = -9.4; u < 9.3; u += 1.175) s.limb(u, 7.4, 0, u + 0.59, 7.92, 0, 0.07, steel, NEAR);
  for (let u = -9.4 + 0.59; u < 9.3; u += 1.175) s.limb(u, 7.92, 0, u + 0.59, 7.4, 0, 0.07, steel, NEAR);
  for (const u of [-4.2, 0, 4.2]) {
    s.add('slab', u, 6.56, 0, 0.58, 1.34, 0.36, '#151a28');
    s.add('slab', u, 7.3, 0, 0.1, 0.16, 0.1, steel, NEAR);
    for (const [i, color] of ['#10ff88', '#ffbe2e', '#ff2a85'].entries()) {
      const y = 6.14 + i * 0.42;
      s.add('nut', u, y, 0, 0.3, 0.3, 0.52, color, GLOW);
      for (const e of [-1, 1]) s.add('slab', u, y + 0.17, e * 0.27, 0.36, 0.05, 0.18, '#151a28', NEAR);
    }
  }
}

// A vertical neon sign hanging beside a wall; dir is the side of the wall it hangs on
export function drawBlade(s, signs, x, y, z, dir, spec) {
  s.at(x, z);
  s.add('slab', 0, y, 0, 1.5, 4.6, 0.22, '#141926');
  for (const dy of [-2.36, 2.36]) s.add('slab', 0, y + dy, 0, 1.64, 0.12, 0.3, spec.color, GLOW);
  s.add('nut', 0, y + 2.72, 0, 0.34, 0.6, 0.34, spec.color, GLOW);
  for (const dy of [-1.65, 1.65]) {
    s.add('slab', -dir * 0.8, y + dy, 0, 1.15, 0.12, 0.12, '#1e293b');
    s.limb(-dir * 1.35, y + dy - 0.6, 0, -dir * 0.75, y + dy, 0, 0.08, '#1e293b', NEAR);
  }
  for (const e of [-1, 1]) signAt(s, signs, spec.text, spec.color, 1.44, 4.5, 0, y, e * 0.125, e > 0 ? 0 : Math.PI, { bg: spec.bg });
}
