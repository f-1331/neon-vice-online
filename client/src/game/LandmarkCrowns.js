// What stands on each landmark's roof, so that it is known by its outline from streets away.
// Called with the Sculptor in the building's frame: +z is the front, W wide and D deep.
import './LandmarkKit.js'; // registers the lm* shapes

const NEAR = { near: true };
const GLOW = { kind: 'glow' };
const NEAR_GLOW = { kind: 'glow', near: true };
const lit = (v = 0.8) => ({ kind: 'glass', lit: v });
const WHITE = '#f6f1e6';
const DARK = '#2a2733';
const IRON = '#414650';
const GOLD = '#d9b24a';
const RED = '#d2414f';
const STEEL = '#aab3bd';
const GLASS = '#5f93b4';

// A palm of neon tubing or, in plain paint, of gold: a bent trunk and drooping fronds
function tubePalm(s, x, y, z, h, trunk, leaf, opt = GLOW) {
  s.limb(x, y, z, x + h * 0.08, y + h * 0.55, z, h * 0.085, trunk, opt);
  s.limb(x + h * 0.08, y + h * 0.55, z, x, y + h, z, h * 0.07, trunk, opt);
  for (const [dx, up, fall] of [[-0.42, 0.16, -0.08], [-0.24, 0.24, 0.1], [0.06, 0.26, 0.16], [0.3, 0.18, 0.02], [0.42, 0.02, -0.18]]) {
    const [mx, my] = [x + dx * h * 0.6, y + h + up * h * 0.7];
    s.limb(x, y + h, z, mx, my, z, h * 0.065, leaf, opt);
    s.limb(mx, my, z, x + dx * h, y + h + fall * h, z, h * 0.04, leaf, opt);
  }
}

// An arc of tubing, standing in the x/y plane
function arc(s, y, z, r, rise, color, opt = GLOW, thick = 0.28, n = 12) {
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI];
    s.limb(Math.cos(a) * r, y + Math.sin(a) * rise, z, Math.cos(b) * r, y + Math.sin(b) * rise, z, thick, color, opt);
  }
}

// A half disc seen from both sides
function halfDisc(s, y, z, w, h, color, opt = {}) {
  s.add('lmArch', 0, y + h / 2, z + 0.08, w, h, 1, color, opt);
  s.add('lmArch', 0, y + h / 2, z - 0.08, w, h, 1, color, { ...opt, ry: Math.PI });
}

// ---- hotels ----

function shell(s, b, W, D) {
  const [y, z, r] = [b.h + 1, D / 2 - 1.5, Math.min(11, W / 2 - 6)];
  halfDisc(s, y, z, r * 2, r, '#ff9d8a');
  halfDisc(s, y, z + 0.08, r * 1.3, r * 0.65, '#ffc1a8');
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    s.add('slab', (Math.cos(a) * r) / 2, y + (Math.sin(a) * r) / 2, z + 0.22, 0.34, r, 0.14, WHITE, { rz: a - Math.PI / 2 });
  }
  arc(s, y, z, r + 0.2, r + 0.2, b.neon);
  s.add('ball', 0, y + 0.4, z + 0.5, 2.6, 2.6, 1.4, '#fff1dc');
  for (const e of [-1, 1]) s.add('box', e * r * 0.7, y - 0.4, z, 1.4, 1, 1, WHITE);
}

function sunset(s, b, W, D) {
  const [z, r] = [D / 2 - 2, 7];
  const y = b.h + r + 1.6;
  s.add('disc', 0, y, z, r * 2, 1, r * 2, '#ffb347', { rx: Math.PI / 2, kind: 'glow' });
  s.add('disc', 0, y, z - 0.12, r * 2, 1, r * 2, '#c2603f', { rx: -Math.PI / 2 });
  for (let i = 0; i < 5; i++) {
    const dy = -0.6 - i * 1.25;
    s.add('pane', 0, y + dy, z + 0.06, 2 * Math.sqrt(r * r - dy * dy), 0.25 + i * 0.13, 1, '#ff3f7f', GLOW);
  }
  for (const x of [-4, 4]) s.add('stick', x, b.h + 2, z - 0.5, 0.35, 4, 0.35, IRON);
  for (const e of [-1, 1]) tubePalm(s, e * (W / 2 - 4), b.h + 1, z, 9, '#ff8a3d', '#00e5a8');
}

function twinTowers(s, b, W, D) {
  const H = b.h;
  for (const e of [-1, 1]) {
    const [x, z] = [e * (W / 2 - 3.5), D / 2 - 3.5];
    s.add('box', x, H + 4, z, 6.6, 8, 6.6, b.color);
    s.add('slab', x, H + 8.15, z, 7.4, 0.35, 7.4, WHITE);
    for (const [ox, oz, ry] of [[0, 3.34, 0], [e * 3.34, 0, (e * Math.PI) / 2], [0, -3.34, Math.PI]]) {
      s.add('pane', x + ox, H + 4, z + oz, 2.6, 3.6, 1, GLASS, { ry, ...lit() });
      s.add('lmArch', x + ox, H + 6.5, z + oz, 2.6, 1.4, 1, GLASS, { ry, ...lit() });
    }
    s.add('cone', x, H + 11.8, z, 8, 7, 8, b.trim);
    s.add('stick', x, H + 16.4, z, 0.2, 2.6, 0.2, GOLD);
    s.add('nut', x, H + 17.9, z, 0.7, 0.9, 0.7, b.neon, GLOW);
    s.add('lmTube', x, H + 8.4, z, 7.6, 0.16, 7.6, b.neon, GLOW);
  }
  s.add('cyl', 0, H + 2, 0, 11, 4, 11, GLASS, lit(0.7));
  s.add('cyl', 0, H + 4.15, 0, 12, 0.35, 12, WHITE);
  s.add('dome', 0, H + 4.3, 0, 11, 7, 11, '#57c4e0', lit(0.5));
  s.add('stick', 0, H + 8.8, 0, 0.18, 2.4, 0.18, GOLD);
}

function ziggurat(s, b) {
  let y = b.h;
  for (const [w, h] of [[14, 3.4], [10, 3.4], [6.5, 3.2], [3.6, 2.6]]) {
    s.add('box', 0, y + h / 2, 0, w, h, w, w % 10 === 0 ? b.color : WHITE);
    for (const u of [-w / 2 + 0.5, -w / 6, w / 6, w / 2 - 0.5]) s.add('slab', u, y + h / 2 + 0.35, w / 2 + 0.12, 0.45, h + 0.7, 0.24, GOLD);
    s.add('slab', 0, y + h, 0, w + 0.5, 0.25, w + 0.5, b.trim);
    y += h;
  }
  s.add('taper', 0, y + 4.5, 0, 1.4, 9, 1.4, GOLD);
  s.add('nut', 0, y + 9.6, 0, 0.9, 1.4, 0.9, b.neon, GLOW);
}

function roofGarden(s, b, W, D) {
  const H = b.h;
  // pergola along the front, palms behind it
  for (let u = -W / 2 + 4; u <= W / 2 - 4; u += 4.4) {
    for (const z of [D / 2 - 5, D / 2 - 1.4]) s.add('stick', u, H + 2, z, 0.24, 4, 0.24, '#8a5636');
    s.add('slab', u, H + 4.1, D / 2 - 3.2, 0.22, 0.22, 5, '#8a5636');
  }
  for (const z of [D / 2 - 5, D / 2 - 1.4]) s.add('slab', 0, H + 3.9, z, W - 7, 0.24, 0.24, '#8a5636');
  for (const [x, z, h] of [[-W * 0.3, -2, 7], [-W * 0.1, 3, 5.4], [W * 0.16, -3, 6.4], [W * 0.33, 2, 5]]) {
    s.add('box', x, H + 0.5, z, 1.8, 1, 1.8, '#c46a4a');
    s.add('stick', x, H + 1 + h / 2, z, 0.38, h, 0.38, '#8a5a3a');
    for (let n = 0; n < 6; n++) s.add('frond', x, H + 1 + h, z, 3.6, 2.6, 2.6, n % 2 ? '#2f9e5b' : '#4bbf6a', { ry: n * 1.05 });
  }
  for (const [x, color] of [[-6, b.neon], [0, '#ffd84d'], [6, b.trim]]) s.add('cone', x, H + 2.7, D / 2 - 7.5, 3.2, 0.8, 3.2, color);
}

function lighthouse(s, b, W, D, out) {
  const H = b.h;
  s.add('box', 0, H + 1.5, 0, 10, 3, 10, WHITE);
  s.add('taper', 0, H + 10, 0, 8, 14, 8, WHITE);
  // red bands, each as wide as the taper is at its height
  for (const y of [6, 11.5]) s.add('lmTube', 0, H + y, 0, 8.1 - ((y - 3) / 14) * 3.52, 2.4, 8.1 - ((y - 3) / 14) * 3.52, RED);
  for (const y of [5, 9, 13]) s.add('pane', 0, H + y, 4.02 - ((y - 3) / 14) * 1.76, 0.9, 1.4, 1, GLASS, lit());
  s.add('cyl', 0, H + 17.2, 0, 6.6, 0.45, 6.6, DARK);
  for (let n = 0; n < 10; n++) s.add('stick', Math.sin(n * 0.628) * 3.1, H + 18, Math.cos(n * 0.628) * 3.1, 0.1, 1.2, 0.1, IRON, NEAR);
  s.add('lmHoop', 0, H + 18.6, 0, 6.3, 6.3, 4, IRON, { rx: Math.PI / 2 });
  s.add('cyl', 0, H + 19, 0, 4, 3.2, 4, '#fff2b0', lit(1));
  s.add('cone', 0, H + 21.6, 0, 5.4, 2.2, 5.4, RED);
  s.add('stick', 0, H + 23.4, 0, 0.16, 1.6, 0.16, IRON);
  out.beacons.push({ x: b.x, y: H + 19, z: b.z, phase: 0.9, radius: 1.1 });
}

function liner(s, b, W, D) {
  const H = b.h;
  const [z, deck] = [D / 2 - 9, D * 0.4];
  s.add('box', 0, H + 2.5, z, W - 9, 5, deck, WHITE);
  for (let u = -W / 2 + 7; u <= W / 2 - 7; u += 3.4) s.add('disc', u, H + 3, z + deck / 2 + 0.04, 1.7, 1, 1.7, GLASS, { rx: Math.PI / 2, ...lit() });
  s.add('slab', 0, H + 5.15, z, W - 8, 0.3, deck + 1, b.trim);
  for (const x of [-6.5, 6.5]) {
    const tilt = -0.2;
    const at = (h) => [x, H + 5.2 + Math.cos(tilt) * h, z + Math.sin(tilt) * h];
    for (const [h, tall, color, w] of [[4.7, 9.4, RED, 6.4], [10.3, 1.8, DARK, 6.5], [7, 1, WHITE, 6.55]]) s.add('cyl', ...at(h), w, tall, w * 1.25, color, { rx: tilt });
  }
  const m = z + deck / 2 - 1;
  s.add('stick', 0, H + 11.5, m, 0.4, 13, 0.4, WHITE);
  s.add('slab', 0, H + 15, m, 9, 0.24, 0.24, WHITE);
  for (const [i, color] of [b.neon, '#ffd84d', b.trim, '#00e5ff'].entries()) s.add('slab', -3.4 + i * 2.25, H + 14.2, m, 1.2, 1.3, 0.08, color);
  s.add('nut', 0, H + 18.4, m, 0.7, 0.8, 0.7, '#ff4d5e', GLOW);
}

function tikiBar(s, b, W, D) {
  const z = D / 2 - 8;
  const H = b.h + 2;
  s.add('cyl', 0, b.h + 1.3, z, 13, 2.6, 13, '#b98a5e');
  for (let n = 0; n < 8; n++) s.add('stick', Math.sin(n * 0.785) * 6, H + 3.2, z + Math.cos(n * 0.785) * 6, 0.45, 5.6, 0.45, '#8a5636');
  s.add('cyl', 0, H + 1.5, z, 7, 1.6, 7, '#6d4326');
  s.add('cyl', 0, H + 2.4, z, 7.8, 0.2, 7.8, '#e8c48a');
  s.add('cone', 0, H + 7.6, z, 18, 4, 18, '#c9a04e');
  s.add('cone', 0, H + 10.6, z, 10.5, 3.4, 10.5, '#dbb563');
  s.add('lmTube', 0, H + 5.7, z, 17.6, 0.45, 17.6, '#8a6a30');
  s.add('stick', 0, H + 12.9, z, 0.2, 1.6, 0.2, '#8a5636');
  for (let n = 0; n < 14; n++) s.add('nut', Math.sin(n * 0.449) * 8.7, H + 5.35, z + Math.cos(n * 0.449) * 8.7, 0.3, 0.4, 0.3, n % 2 ? '#ffe2a0' : b.neon, NEAR_GLOW);
  for (const e of [-1, 1]) tubePalm(s, e * (W / 2 - 3.5), H + 1, D / 2 - 2, 10, '#ffb347', '#3dffa0');
}

// ---- towers ----

function mast(s, b, W, D, out) {
  const H = b.h;
  const top = H + 22;
  const at = (k, e, g) => [e * (4 - 3.4 * k), H + k * (top - H), g * (4 - 3.4 * k)];
  for (const e of [-1, 1]) for (const g of [-1, 1]) s.limb(...at(0, e, g), ...at(1, e, g), 0.5, RED);
  for (let i = 0; i < 4; i++) {
    const [k, n] = [i / 4, (i + 1) / 4];
    for (const [a, c] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) {
      s.limb(...at(k, ...a), ...at(n, ...c), 0.22, WHITE);
      s.limb(...at(n, ...a), ...at(n, ...c), 0.22, RED);
    }
  }
  for (const [y, x, turn] of [[8, -2.9, -0.7], [12, 2.4, 0.8], [15, -1.7, 0.1]]) {
    s.add('cyl', x, H + y, 1.6, 4, 0.35, 4, WHITE, { rx: Math.PI / 2, ry: turn });
    s.add('nut', x + Math.sin(turn) * 0.9, H + y, 1.6 + Math.cos(turn) * 0.9, 0.5, 0.5, 0.5, IRON);
  }
  s.add('stick', 0, top + 4, 0, 0.3, 8, 0.3, WHITE);
  for (const y of [1.5, 4.5]) s.add('lmHoop', 0, top + y, 0, 3.4, 3.4, 3.4, b.neon, { kind: 'glow', rx: Math.PI / 2 });
  s.add('nut', 0, top + 8.3, 0, 0.9, 0.9, 0.9, '#ff4d5e', GLOW);
  out.beacons.push({ x: b.x, y: top + 8.3, z: b.z, phase: 1.5, radius: 0.55 });
}

function sails(s, b, W) {
  const H = b.h;
  for (const [x, z, w, h, color] of [[-1, 2.5, W * 0.46, 22, WHITE], [6, -3, W * 0.34, 16, '#ffd6e4']]) {
    const y = H + 1.2 + h / 2;
    s.add('lmSail', x, y, z, w, h, 0.4, color);
    s.limb(x - w / 2, H, z, x - w / 2, H + h + 2.5, z, 0.45, STEEL);
    s.limb(x - w / 2, H + h + 1.2, z, x + w / 2, H + 1.2, z, 0.3, b.neon, GLOW);
    s.add('nut', x - w / 2, H + h + 2.9, z, 0.8, 0.8, 0.8, b.trim, GLOW);
  }
}

function pyramid(s, b, W, D, out) {
  const H = b.h;
  const [w, d, h] = [W * 0.72, D * 0.72, 21];
  s.add('slab', 0, H + 0.8, 0, w + 1.4, 1.6, d + 1.4, WHITE);
  s.add('hip', 0, H + 1.6 + h / 2, 0, w, h, d, '#3fb6cf', lit(0.75));
  for (const e of [-1, 1]) for (const g of [-1, 1]) s.limb((e * w) / 2, H + 1.6, (g * d) / 2, e * w * 0.22, H + 1.6 + h, 0, 0.45, b.neon, GLOW);
  s.limb(-w * 0.22, H + 1.6 + h, 0, w * 0.22, H + 1.6 + h, 0, 0.45, GOLD);
  s.add('taper', 0, H + 5.1 + h, 0, 1.1, 7, 1.1, GOLD);
  s.add('nut', 0, H + 9 + h, 0, 0.8, 0.8, 0.8, '#ff4d5e', GLOW);
  out.beacons.push({ x: b.x, y: H + 9 + h, z: b.z, phase: 0.4, radius: 0.55 });
}

function needle(s, b, W, D, out) {
  let y = b.h;
  for (const [w, h] of [[19, 6], [13, 5.5], [8, 5]]) {
    s.add('cyl', 0, y + h / 2, 0, w, h, w, GLASS, lit(0.6));
    for (let n = 0; n < 10; n++) s.add('slab', Math.sin(n * 0.628) * (w / 2), y + h / 2 + 0.4, Math.cos(n * 0.628) * (w / 2), 0.4, h + 0.8, 0.4, WHITE, { ry: n * 0.628 });
    s.add('cyl', 0, y + h, 0, w + 1.6, 0.4, w + 1.6, WHITE);
    s.add('lmTube', 0, y + h + 0.3, 0, w + 1.7, 0.22, w + 1.7, b.neon, GLOW);
    y += h;
  }
  s.add('taper', 0, y + 9, 0, 3, 18, 3, STEEL);
  s.add('stick', 0, y + 21, 0, 0.3, 6, 0.3, IRON);
  s.add('nut', 0, y + 24.2, 0, 0.9, 1.2, 0.9, '#ff4d5e', GLOW);
  out.beacons.push({ x: b.x, y: y + 24.2, z: b.z, phase: 2.1, radius: 0.55 });
}

function saucer(s, b, W, D, out) {
  const H = b.h;
  s.add('cyl', 0, H + 5, 0, 7, 10, 7, WHITE);
  for (let n = 0; n < 6; n++) s.limb(Math.sin(n * 1.047) * 3.5, H + 3, Math.cos(n * 1.047) * 3.5, Math.sin(n * 1.047) * 10, H + 10, Math.cos(n * 1.047) * 10, 0.5, WHITE);
  s.add('taper', 0, H + 11.4, 0, 26, 3, 26, b.trim, { rz: Math.PI });
  s.add('cyl', 0, H + 14.5, 0, 24, 3.4, 24, '#2c7f99', lit(0.9));
  for (let n = 0; n < 16; n++) s.add('stick', Math.sin(n * 0.393) * 12.1, H + 14.5, Math.cos(n * 0.393) * 12.1, 0.3, 3.4, 0.3, WHITE);
  s.add('cyl', 0, H + 16.4, 0, 26, 0.5, 26, WHITE);
  s.add('lmTube', 0, H + 16.4, 0, 26.2, 0.3, 26.2, b.neon, GLOW);
  s.add('cone', 0, H + 18.1, 0, 20, 3, 20, b.trim);
  s.add('stick', 0, H + 23, 0, 0.3, 7, 0.3, IRON);
  s.add('nut', 0, H + 26.8, 0, 0.9, 0.9, 0.9, '#ff4d5e', GLOW);
  out.beacons.push({ x: b.x, y: H + 26.8, z: b.z, phase: 0.2, radius: 0.5 });
}

function goldPalm(s, b) {
  const H = b.h;
  s.add('cyl', 0, H + 1.6, 0, 13, 3.2, 13, WHITE);
  s.add('lmTube', 0, H + 3.2, 0, 13.4, 0.3, 13.4, b.neon, GLOW);
  s.limb(0, H + 3, 0, 2, H + 13, 0, 2, GOLD);
  s.limb(2, H + 13, 0, 0.6, H + 22, 0, 1.5, GOLD);
  for (let n = 0; n < 8; n++) {
    const a = n * 0.785;
    const [sx, cz] = [Math.sin(a), Math.cos(a)];
    const mid = [0.6 + sx * 6, H + 24.5 - (n % 2), cz * 6];
    const end = [0.6 + sx * 12, H + 19 - (n % 2) * 2, cz * 12];
    s.limb(0.6, H + 22, 0, ...mid, 0.75, GOLD);
    s.limb(...mid, ...end, 0.45, GOLD);
    // the broad blade, hanging from the rib
    for (const [from, to, w] of [[[0.6, H + 22, 0], mid, 4.6], [mid, end, 3.2]]) {
      const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const len = Math.hypot(dx, dy, dz);
      s.add('slab', (from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 0.25, (from[2] + to[2]) / 2, w, 0.16, len, '#f0cd5c', { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / len) });
    }
  }
  for (const [x, z] of [[-0.4, 1], [1.6, 0.6], [0.6, -1.1]]) s.add('ball', x, H + 21.4, z, 1.7, 1.9, 1.7, '#b07c2a');
}

function twinArches(s, b, W, D, out) {
  const H = b.h;
  const r = W * 0.36;
  s.add('cyl', 0, H, 0, r * 1.5, D * 0.5, r * 1.3, '#57c4e0', { rx: Math.PI / 2, ...lit(0.55) });
  for (const z of [-D * 0.25, D * 0.25]) {
    arc(s, H, z, r, r + 7, WHITE, {}, 1.4);
    arc(s, H, z + 0.75, r, r + 7, b.neon, GLOW, 0.3);
    for (const e of [-1, 1]) s.add('box', e * r, H + 1, z, 3, 2, 3, DARK);
  }
  s.add('slab', 0, H + r + 7, 0, 1, 0.5, D * 0.5, WHITE);
  s.add('stick', 0, H + r + 11, 0, 0.3, 8, 0.3, IRON);
  s.add('nut', 0, H + r + 15.3, 0, 0.9, 0.9, 0.9, '#ff4d5e', GLOW);
  out.beacons.push({ x: b.x, y: H + r + 15.3, z: b.z, phase: 1.1, radius: 0.5 });
}

function royalCrown(s, b) {
  const H = b.h;
  s.add('cyl', 0, H + 1.4, 0, 22, 2.8, 22, '#8a2a5e');
  s.add('lmTube', 0, H + 5, 0, 20, 5, 20, GOLD);
  s.add('lmTube', 0, H + 2.8, 0, 20.5, 0.7, 20.5, '#fff1a8', GLOW);
  s.add('lmTube', 0, H + 7.5, 0, 20.4, 0.5, 20.4, b.neon, GLOW);
  for (let n = 0; n < 8; n++) {
    const a = n * 0.785;
    const [x, z] = [Math.sin(a) * 9.6, Math.cos(a) * 9.6];
    s.add('cone', x, H + 10.9, z, 5, 7, 2.4, GOLD, { ry: a });
    // the points are edged in light, or the gold is lost against the night sky
    for (const e of [-2.4, 2.4]) s.limb(x + Math.cos(a) * e, H + 7.4, z - Math.sin(a) * e, x, H + 14.4, z, 0.22, '#ffd84d', GLOW);
    s.add('ball', x, H + 14.8, z, 1.6, 1.6, 1.6, n % 2 ? '#ff2a85' : '#00e5ff', GLOW);
    s.add('nut', Math.sin(a) * 10.1, H + 5, Math.cos(a) * 10.1, 1.5, 2.2, 0.6, n % 2 ? '#00e5ff' : '#ff2a85', { kind: 'glow', ry: a });
    // the arches of the crown meet under its orb
    s.limb(x, H + 7.5, z, x * 0.6, H + 14, z * 0.6, 0.7, GOLD);
    s.limb(x * 0.6, H + 14, z * 0.6, 0, H + 16, 0, 0.7, GOLD);
  }
  s.add('ball', 0, H + 17.4, 0, 3.2, 3.2, 3.2, '#fff1a8', GLOW);
  s.add('stick', 0, H + 20.4, 0, 0.3, 3, 0.3, GOLD);
}

// ---- the radio house ----

function record(s, b, W, D) {
  const [y, z] = [b.h + 7.6, D / 2 - 2];
  for (const [r, color, front, opt] of [[6, DARK, 0, {}], [4.6, IRON, 0.05, {}], [4.4, DARK, 0.1, {}], [2.2, b.neon, 0.15, GLOW], [0.5, WHITE, 0.2, {}]]) s.add('disc', 0, y, z + front, r * 2, 0.6, r * 2, color, { ...opt, rx: Math.PI / 2 });
  s.add('lmHoop', 0, y, z + 0.35, 12.2, 12.2, 5, b.trim);
  for (const x of [-3, 3]) s.add('stick', x, b.h + 1.6, z - 0.4, 0.4, 3.2, 0.4, IRON);
}

// ---- clubs ----

function mirrorBall(s, b) {
  const H = b.h;
  s.add('stick', 0, H + 2.5, 0, 0.6, 5, 0.6, STEEL);
  s.add('ball', 0, H + 8, 0, 7, 7, 7, '#cfe6ff', lit(0.65));
  for (let i = 1; i < 4; i++) s.add('lmTube', 0, H + 4.5 + i * 1.75, 0, 7 * Math.sin((i * Math.PI) / 4) + 0.06, 0.12, 7 * Math.sin((i * Math.PI) / 4) + 0.06, WHITE);
  for (let n = 0; n < 4; n++) s.add('lmHoop', 0, H + 8, 0, 7.1, 7.1, 2, WHITE, { ry: n * 0.785 });
  for (let i = 0; i < 18; i++) {
    const [a, t] = [i * 2.4, (i % 5) * 0.5 - 1];
    s.add('nut', Math.sin(a) * Math.cos(t) * 3.65, H + 8 + Math.sin(t) * 3.65, Math.cos(a) * Math.cos(t) * 3.65, 0.5, 0.5, 0.5, i % 3 ? WHITE : b.neon, GLOW);
  }
  for (const [x, y] of [[-7, 6], [7.5, 9], [-5, 12]]) {
    // glints as diamonds: two crossed bars would read as a religious sign
    s.add('nut', x, H + y, 0, 0.8, 1.9, 0.8, '#fff1a8', GLOW);
  }
}

function sailboat(s, b, W, D) {
  const [H, z] = [b.h, D / 2 - 1.5];
  const hull = [[-9, 4.4], [9, 4.4], [6, 2], [-6.5, 2]];
  hull.forEach(([x, y], i) => {
    const [u, v] = hull[(i + 1) % hull.length];
    s.limb(x, H + y, z, u, H + v, z, 0.45, b.neon, GLOW);
  });
  s.limb(0, H + 4.4, z, 0, H + 17, z, 0.35, WHITE);
  for (const [x, w, h, color, ry] of [[3.9, 7, 11, '#ffffff', 0], [-3.3, 5.6, 8.6, '#ffd6e4', Math.PI]]) {
    s.add('lmSail', x, H + 5 + h / 2, z, w, h, 0.2, color, { ry });
    s.limb(x - Math.sign(x) * (w / 2), H + 5 + h, z + 0.2, x + Math.sign(x) * (w / 2), H + 5, z + 0.2, 0.22, '#00e5ff', GLOW);
  }
  for (const x of [-5, 5]) s.add('stick', x, H + 1, z, 0.3, 2.2, 0.3, IRON);
  for (const y of [0.9, 1.7]) arc(s, H + y, z + 0.1, 11, 0.6, '#00e5ff', GLOW, 0.22, 8);
}

function dolphin(s, b, W, D) {
  const [H, z] = [b.h, D / 2 - 1.5];
  const path = [[-8, 3.5, 0.5], [-5.5, 7.5, 1.2], [-2, 10.2, 2.4], [2, 10.8, 2.8], [5.5, 9, 2.1], [8, 6.4, 0.9], [9.6, 5.6, 0.45]];
  for (let i = 1; i < path.length; i++) {
    const [x0, y0, t0] = path[i - 1];
    const [x1, y1, t1] = path[i];
    s.limb(x0, H + y0, z, x1, H + y1, z, (t0 + t1) / 2, '#4fc3e8');
    s.limb(x0, H + y0 + t0 / 2, z + 0.4, x1, H + y1 + t1 / 2, z + 0.4, 0.22, '#00f0ff', GLOW);
  }
  // fin, flipper and tail
  for (const [x0, y0, x1, y1, thick] of [[-1, 11.2, -2.6, 14, 0.8], [-2.6, 14, 1, 11.6, 0.5], [2, 9.8, 0.6, 6.8, 0.8], [-8, 3.5, -10.4, 4.6, 0.7], [-8, 3.5, -8.6, 1.2, 0.7]]) s.limb(x0, H + y0, z, x1, H + y1, z, thick, '#4fc3e8');
  s.add('ball', 5.6, H + 9.6, z + 1.1, 0.5, 0.5, 0.5, DARK);
  for (const y of [1.2, 2.1]) arc(s, H + y, z + 0.1, 12, 0.8, b.neon, GLOW, 0.24, 8);
  for (const x of [-3, 3]) s.add('stick', x, H + 5, z - 0.5, 0.3, 10, 0.3, IRON);
}

// The same crown k times as big, growing up from the roof: on a tall tower the small one is lost
const grown = (crown, k) => (s, b, W, D, out) => {
  const up = (y) => b.h + (y - b.h) * k;
  const big = {
    add: (shape, x, y, z, sx, sy, sz, color, opt) => s.add(shape, x * k, up(y), z * k, sx * k, sy * k, sz * k, color, opt),
    limb: (x0, y0, z0, x1, y1, z1, thick, color, opt) => s.limb(x0 * k, up(y0), z0 * k, x1 * k, up(y1), z1 * k, thick * k, color, opt),
  };
  const beacons = [];
  crown(big, b, W, D, { beacons });
  out?.beacons.push(...beacons.map((l) => ({ ...l, y: up(l.y) })));
};

// ---- shops and malls: the thing they sell or are named for, at the front edge of the roof ----

// A wading bird on one leg, tall enough to be picked out from the next street
function flamingo(s, b, W, D) {
  const [x, y, z, pink] = [W / 2 - 8, b.h, D / 2 - 4, '#ff6fa8'];
  s.add('cyl', x, y + 0.4, z, 5, 0.8, 5, WHITE);
  s.limb(x, y + 0.8, z, x, y + 6, z, 0.4, '#e8577f');
  s.limb(x + 0.3, y + 6.2, z, x + 2.4, y + 4.6, z, 0.36, '#e8577f');
  s.limb(x + 2.4, y + 4.6, z, x + 0.4, y + 3.4, z, 0.32, '#e8577f');
  s.add('ball', x, y + 7.6, z, 6.4, 4, 3, pink);
  s.add('ball', x - 2.6, y + 8.1, z, 3.6, 2, 2.2, '#ff8fbc');
  const neck = [[2.4, 8.4], [4.2, 9.6], [4.4, 11.4], [3, 12.6], [2.8, 14], [3.8, 14.8]];
  for (let i = 1; i < neck.length; i++) s.limb(x + neck[i - 1][0], y + neck[i - 1][1], z, x + neck[i][0], y + neck[i][1], z, 0.9 - i * 0.07, pink, GLOW);
  // lit from below at night: a neon line round its back
  for (const g of [-1, 1]) for (const [x0, y0, x1, y1] of [[-3.9, 8.3, -1.6, 9.5], [-1.6, 9.5, 1.4, 9.4], [1.4, 9.4, 3.1, 8.2]]) s.limb(x + x0, y + y0, z + g * 1.2, x + x1, y + y1, z + g * 1.2, 0.18, '#ff2a85', GLOW);
  s.add('ball', x + 4.2, y + 14.8, z, 1.9, 1.6, 1.4, pink);
  s.limb(x + 4.8, y + 14.7, z, x + 6.2, y + 14.2, z, 0.55, '#ffd9b0');
  s.limb(x + 6.2, y + 14.2, z, x + 6.4, y + 13.2, z, 0.4, DARK);
  for (const e of [-1, 1]) s.add('nut', x + 4.4, y + 15.1, z + e * 0.66, 0.34, 0.34, 0.2, DARK);
}

// A coffee cup on its saucer, steaming
function cup(s, b, W, D) {
  const [y, z] = [b.h + 3.4, D / 2 - 4.5];
  s.add('cyl', 0, y - 1.1, z, 5, 2.4, 5, b.trim);
  s.add('cyl', 0, y + 0.3, z, 9, 0.6, 9, WHITE);
  s.add('lmTube', 0, y + 0.62, z, 8.4, 0.2, 8.4, b.trim);
  s.add('taper', 0, y + 3.2, z, 7, 5, 7, WHITE, { rz: Math.PI });
  s.add('disc', 0, y + 5.72, z, 6.3, 1, 6.3, '#6b3f27');
  s.add('lmTube', 0, y + 4.6, z, 6.8, 0.9, 6.8, b.trim);
  s.add('lmHoop', 3.7, y + 3.4, z, 3.6, 3.6, 6, WHITE);
  for (const [x, k] of [[-1.4, 0.8], [0.4, 1], [2, 0.7]]) {
    for (let i = 0; i < 3; i++) s.limb(x + (i % 2 ? 0.7 : -0.2), y + 6.3 + i * 1.3 * k, z, x + (i % 2 ? -0.2 : 0.7), y + 6.3 + (i + 1) * 1.3 * k, z, 0.3, '#ffe9c6', GLOW);
  }
}

// A leaping marlin over a ring buoy: the outfitters sell to the charter boats
function marlin(s, b, W, D) {
  const [y, z, blue] = [b.h + 6.4, D / 2 - 3, '#2f7fc4'];
  for (const e of [-3, 3]) s.limb(e, b.h + 1, z, e * 0.5, y - 1, z, 0.35, IRON);
  s.add('ball', 0, y, z, 9, 3, 1.8, blue, { rz: 0.22 });
  s.add('ball', -0.2, y - 0.5, z, 7.4, 2, 1.9, WHITE, { rz: 0.22 });
  s.limb(3.8, y + 0.8, z, 8, y + 2.2, z, 0.34, '#1d4e7d');
  s.add('gable', -0.4, y + 2, z, 0.3, 2.6, 5, '#1d4e7d', { ry: Math.PI / 2 });
  s.limb(-4, y - 0.8, z, -6.2, y + 1.2, z, 0.7, blue);
  s.limb(-4, y - 0.8, z, -5.8, y - 2.6, z, 0.7, blue);
  s.add('nut', 2.9, y + 1, z + 0.86, 0.5, 0.5, 0.2, DARK);
  s.add('lmHoop', 0, y, z - 1.1, 10, 10, 2, '#ffd84d', GLOW);
}

// A cab side-on to the street, chequered, with the dispatcher's mast beside it
function taxi(s, b, W, D, out) {
  const [y, z, yellow] = [b.h + 1, D / 2 - 4, '#facc15'];
  s.add('slab', 1, y + 1.5, z, 13, 2, 4.6, yellow);
  s.add('taper', 0.4, y + 3.4, z, 8.4, 1.9, 5.2, yellow);
  for (const g of [-1, 1]) {
    for (const x of [-1.4, 1.9]) s.add('pane', x, y + 3.35, z + g * 2.2, 2.9, 1.1, 1, '#33506e', { ry: g < 0 ? Math.PI : 0, rx: -0.22, kind: 'glass', lit: 0.5 });
    for (let i = 0; i < 16; i++) s.add('slab', -4.7 + i * 0.76, y + 1.4 + (i % 2) * 0.4, z + g * 2.33, 0.76, 0.4, 0.05, DARK);
    for (const x of [-3.2, 5.2]) {
      s.add('cyl', x, y + 0.6, z + g * 2.25, 2.3, 0.7, 2.3, DARK, { rx: Math.PI / 2 });
      s.add('cyl', x, y + 0.6, z + g * 2.65, 0.9, 0.14, 0.9, '#cfd4da', { rx: Math.PI / 2 });
    }
  }
  s.add('slab', 0.4, y + 4.75, z, 3, 0.8, 1, WHITE, GLOW);
  s.add('ball', 7.4, y + 1.8, z + 1.4, 0.5, 0.8, 0.8, '#fff3c4', GLOW);
  s.add('stick', -11, b.h + 4.5, z, 0.3, 9, 0.3, IRON);
  for (let i = 0; i < 4; i++) s.add('slab', -11, b.h + 2 + i * 2, z, 1.8 - i * 0.3, 0.1, 0.1, IRON);
  s.add('nut', -11, b.h + 9.2, z, 0.5, 0.5, 0.5, '#ff4d5e', GLOW);
}

export const CROWNS = {
  'wi-kaufman': taxi,
  'ei-washmall': flamingo,
  'wi-robina': cup,
  'ei-ammunation': marlin,
  'ei-vp-hotel': shell,
  'ei-north-resort': sunset,
  'pk-paradise-resort': twinTowers,
  'ei-collins-hotel': ziggurat,
  'ei-bayhotel-n': roofGarden,
  'ei-cape-hotel': lighthouse,
  'nb-marina-hotel': liner,
  'sk-tropicana': tikiBar,
  'wi-vcn': grown(mast, 1.5),
  'ei-bayshore-tower': grown(sails, 1.25),
  'wi-fin-tower1': pyramid,
  'wi-fin-tower2': grown(needle, 1.25),
  'wi-west-tower': saucer,
  'pk-palm-tower': grown(goldPalm, 1.25),
  'sk-coral-tower': twinArches,
  'nb-royal-casino': grown(royalCrown, 1.35),
  'ei-kenoffice': record,
  'ei-polepos': mirrorBall,
  'ei-south-marina': sailboat,
  'pk-dolphin-club': dolphin,
};
