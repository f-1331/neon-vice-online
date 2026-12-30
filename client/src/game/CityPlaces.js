import * as THREE from 'three';
import { CITY_PLACES, CONTAINERS, COTTAGES, FAIR_STALLS, STALLS, TENTS, TURBINES } from '../config/cityPlaces.js';
import { buildTree, rnd } from './CityHouses.js';
import { Sculptor } from './Sculptor.js';

const WHITE = '#f4eee2';
const WOOD = '#8a6444';
const DARK = '#4a3a2c';
const STEEL = '#8d989e';
const BRIGHT = ['#e4572e', '#2e9cca', '#f6ae2d', '#7cb518', '#d65db1', '#2a9d8f'];
const TAU = Math.PI * 2;

const ground = (s, w, d, color, y = 0.05, x = 0, z = 0) => s.add('box', x, y / 2, z, w, y, d, color);
const water = (s, shape, x, z, w, d, y = 0.12) => s.add(shape, x, y, z, w, 1, d, '#2fb1c6', { kind: 'glass', lit: 0.05 });
const lights = (s, x0, z0, x1, z1, y, n) => {
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    s.add('ball', x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * 0.8, z0 + (z1 - z0) * t, 0.26, 0.26, 0.26, ['#ffd98a', '#ff8ab0', '#8ae6ff'][i % 3], { kind: 'glow' });
  }
};
const fence = (s, x0, z0, x1, z1, color = WHITE, h = 1.1) => {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  for (const y of [0.45, 0.85]) s.add('slab', (x0 + x1) / 2, h * y, (z0 + z1) / 2, len, 0.12, 0.08, color, { ry });
  const n = Math.round(len / 3);
  for (let i = 0; i <= n; i++) s.add('box', x0 + ((x1 - x0) * i) / n, h / 2, z0 + ((z1 - z0) * i) / n, 0.14, h, 0.14, color);
};
const bench = (s, x, z, ry = 0) => {
  s.add('slab', x, 0.5, z, 2, 0.1, 0.55, WOOD, { ry });
  s.add('slab', x - Math.sin(ry) * 0.26, 0.85, z - Math.cos(ry) * 0.26, 2, 0.5, 0.08, WOOD, { ry });
  s.add('box', x, 0.24, z, 1.6, 0.46, 0.3, '#444a4e', { ry });
};
const stall = (s, x, z, i, ry = 0) => {
  const c = BRIGHT[i % 6];
  s.add('box', x, 0.55, z, 5, 1.1, 1.6, WOOD, { ry });
  for (const [a, b] of [[-2.4, -1.4], [2.4, -1.4], [-2.4, 1.4], [2.4, 1.4]]) s.add('post', x + a, 1.5, z + b, 0.12, 3, 0.12, '#e9e2d4');
  for (let j = 0; j < 8; j++) s.add('slab', x - 2.45 + j * 0.7, 3.1, z, 0.7, 0.1, 3.8, j % 2 ? '#fbf6ea' : c);
  for (let j = 0; j < 7; j++) s.add('blob', x - 2 + j * 0.66, 1.25, z + (j % 2) * 0.4 - 0.2, 0.55, 0.42, 0.55, BRIGHT[(i + j) % 6]);
};
const hut = (s, x, z, w, d, h, wall, roof, ry = 0) => {
  s.add('box', x, h / 2, z, w, h, d, wall, { ry });
  s.add('gable', x, h + w * 0.13, z, w + 1, w * 0.26, d + 1, roof, { ry });
  const f = (u, y, sw, sh, c, opt, out = 0.12) => s.add('pane', x + Math.sin(ry) * (d / 2 + out) + Math.cos(ry) * u, y, z + Math.cos(ry) * (d / 2 + out) - Math.sin(ry) * u, sw, sh, 1, c, { ry, ...opt });
  f(0, 1.2, 1.3, 2.3, DARK);
  for (const u of [-w * 0.3, w * 0.3]) {
    f(u, h * 0.55, 1.7, 1.5, WHITE);
    f(u, h * 0.55, 1.4, 1.2, '#2f5870', { kind: 'glass', lit: 0.8 }, 0.2);
  }
};

const SCENES = {
  windfarm(s, p, spin) {
    ground(s, 5, 190, '#c9b48f', 0.06, -20, 0);
    ground(s, 150, 4, '#c9b48f', 0.06, 0, 30);
    TURBINES.forEach(([x, z], i) => {
      s.add('cyl', x, 0.3, z, 6, 0.6, 6, '#b8b4a8');
      s.add('taper', x, 17, z, 2.2, 34, 2.2, '#f2f4f3', { shade: 0.95 });
      s.add('slab', x, 34.4, z + 0.6, 1.6, 1.7, 4.4, '#e6eae9');
      spin({ x, y: 34.4, z: z + 3, axis: 'z', speed: 0.9 + rnd(i) * 0.5, phase: i, far: 700 }, (r) => {
        r.add('ball', 0, 0, 0, 1.6, 1.6, 1.6, '#d8dedd');
        for (let b = 0; b < 3; b++) {
          const a = (b / 3) * TAU;
          r.add('slab', -Math.sin(a) * 6.8, Math.cos(a) * 6.8, 0, 0.95, 12.4, 0.2, '#f7f9f8', { rz: a });
          r.add('slab', -Math.sin(a) * 12.4, Math.cos(a) * 12.4, 0.02, 0.8, 1.2, 0.22, '#d9483b', { rz: a });
        }
      });
    });
    for (let i = 0; i < 40; i++) s.add('blob', (rnd(i, 1) - 0.5) * 170, 0.3, (rnd(i, 2) - 0.5) * 200, 1.6, 0.9, 1.4, i % 3 ? '#7aa04a' : '#d9c35a');
  },

  telescope(s, p, spin) {
    s.add('cyl', 0, 0.06, -30, 44, 0.12, 44, '#b8ad9c');
    ground(s, 6, 130, '#b8ad9c', 0.06, 0, 30);
    s.add('cyl', 0, 4, -30, 17, 8, 17, WHITE);
    s.add('cyl', 0, 8.2, -30, 18, 0.5, 18, '#c9ced1');
    s.add('dome', 0, 8.4, -30, 17, 17, 17, '#dfe5e8');
    s.add('slab', 0, 13.5, -22.4, 3, 7, 0.6, '#27333c', { rx: -0.5 });
    s.add('cyl', 0, 14.2, -23, 1.8, 6, 1.8, '#f0b93a', { rx: 0.9 });
    s.add('pane', 0, 1.5, -21.3, 3, 3, 1, '#2f5870', { kind: 'glass', lit: 0.9 });
    hut(s, -40, 50, 22, 12, 5, '#e4ddcf', '#5d6470');
    for (const [x, z, o] of [[40, 40, 0], [40, 70, 2]]) {
      s.add('taper', x, 3, z, 5, 6, 5, '#d9dee0');
      spin({ x, y: 7, z, axis: 'y', speed: 0.12, phase: o, far: 500 }, (r) => {
        r.add('dome', 0, 3.2, 1.2, 13, 5, 13, '#f3f6f6', { rx: -2.1 });
        r.add('dome', 0, 3.4, 1.6, 12.4, 4.4, 12.4, '#c9d2d6', { rx: -2.1 });
        r.add('post', 0, 5, 4.4, 0.24, 7, 0.24, STEEL, { rx: 1.05 });
        r.add('ball', 0, 6.6, 7.2, 1, 1, 1, '#d9483b');
      });
    }
    bench(s, 14, -12, 2.6);
    bench(s, -14, -12, -2.6);
  },

  camp(s) {
    ground(s, 160, 4, '#c9b48f');
    TENTS.forEach(([x, z], i) => {
      s.add('gable', x, 1.4, z, 5, 2.8, 5.4, BRIGHT[i % 6], { ry: Math.PI / 2 });
      s.add('gable', x, 1.1, z + 0.25, 3, 2.2, 5.1, '#2b2b33', { ry: Math.PI / 2 });
    });
    s.add('cyl', -5, 0.15, 0, 3.4, 0.3, 3.4, '#8a8580');
    for (let i = 0; i < 4; i++) s.add('post', -5, 0.5, 0, 0.3, 2.2, 0.3, DARK, { rx: 1.2, ry: i * 0.8 });
    s.add('cone', -5, 1.1, 0, 1.1, 1.7, 1.1, '#ff9b38', { kind: 'glow' });
    for (let i = 0; i < 5; i++) s.add('cyl', -5 + Math.cos(i * 1.25) * 5, 0.35, Math.sin(i * 1.25) * 5, 0.7, 2.6, 0.7, WOOD, { rz: Math.PI / 2, ry: i * 1.25 + 1.57 });
    hut(s, 0, 30, 14, 10, 4.2, '#8f6a48', '#4d6b45', Math.PI);
    for (let i = 0; i < 26; i++) {
      const x = (rnd(i, 5) - 0.5) * 168;
      const z = (i % 2 ? 1 : -1) * (48 + rnd(i, 6) * 10);
      s.add('post', x, 1.4, z, 0.5, 2.8, 0.5, DARK);
      for (let j = 0; j < 3; j++) s.add('cone', x, 3.4 + j * 2, z, 5 - j * 1.3, 3.2, 5 - j * 1.3, '#2f6238', { shade: 0.7 });
    }
  },

  lookout(s) {
    s.add('cyl', 0, 0.06, 0, 34, 0.12, 34, '#b8ad9c');
    s.add('taper', 0, 10, 0, 8, 20, 8, WHITE);
    for (const y of [5, 11, 16]) s.add('cyl', 0, y, 0, 6.8 - y * 0.13, 1.6, 6.8 - y * 0.13, '#d9483b');
    s.add('cyl', 0, 20.3, 0, 9, 0.6, 9, '#3d5558');
    s.add('ring', 0, 21.6, 0, 8.6, 8.6, 8.6, '#3d5558', { rx: Math.PI / 2 });
    s.add('cyl', 0, 22.4, 0, 5, 3.6, 5, '#9fd8e4', { kind: 'glass', lit: 1 });
    s.add('cone', 0, 25.3, 0, 6.6, 2.4, 6.6, '#d9483b');
    hut(s, -36, 28, 14, 10, 4, '#d8cbb4', '#7a4a3a', Math.PI);
    for (let i = 0; i < 6; i++) bench(s, Math.cos(i) * 14, Math.sin(i) * 14, -i + Math.PI / 2);
    fence(s, -60, -54, 60, -54, '#e9e2d4');
  },

  fair(s, p, spin) {
    ground(s, 172, 200, '#cdb591');
    ground(s, 12, 200, '#b98f6a', 0.07);
    // Big wheel
    for (const z of [-4.5, 4.5]) for (const e of [-1, 1]) s.add('post', e * 6, 14, -60 + z, 0.9, 30, 0.9, WHITE, { rz: e * 0.42 });
    s.add('cyl', 0, 27, -60, 1.6, 10, 1.6, '#d9483b', { rx: Math.PI / 2 });
    spin({ x: 0, y: 27, z: -60, axis: 'z', speed: 0.13, far: 800, cabins: 14, radius: 23 }, (r) => {
      for (const z of [-2.4, 2.4]) {
        r.add('ring', 0, 0, z, 46, 46, 20, '#e9f0f2');
        r.add('ring', 0, 0, z, 43, 43, 10, '#ff5fa2', { kind: 'glow' });
        for (let i = 0; i < 14; i++) r.add('slab', 0, 0, z, 0.22, 46, 0.22, i % 2 ? '#58c4c4' : '#f3c659', { rz: (i / 14) * Math.PI });
      }
    }, (c) => {
      c.add('slab', 0, -2.6, 0, 2.6, 0.9, 3, '#f3c659');
      c.add('slab', 0, -0.9, 0, 2.8, 0.2, 3.2, '#d9483b');
      for (const e of [-1, 1]) c.add('post', e * 1.1, -1.5, 0, 0.12, 2, 0.12, WHITE);
    });
    // Carousel
    s.add('cyl', 52, 0.3, 10, 13, 0.6, 13, '#d9a441');
    spin({ x: 52, y: 0.6, z: 10, axis: 'y', speed: 0.5, far: 400 }, (r) => {
      r.add('cyl', 0, 2.4, 0, 2.4, 4.8, 2.4, '#f08aa8');
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        r.add('post', Math.cos(a) * 5, 2.4, Math.sin(a) * 5, 0.12, 4.8, 0.12, '#f3c659');
        r.add('blob', Math.cos(a) * 5, 1.5 + (i % 2) * 0.5, Math.sin(a) * 5, 0.8, 0.9, 1.7, i % 3 ? WHITE : '#7a4a3a', { ry: -a });
      }
      r.add('cone', 0, 6.2, 0, 14, 3, 14, '#d9483b');
      r.add('cyl', 0, 4.8, 0, 13.6, 0.5, 13.6, '#ffe2a6', { kind: 'glow' });
    });
    // Drop tower
    s.add('box', -60, 13, -10, 2.6, 26, 2.6, '#2e9cca');
    s.add('cyl', -60, 14, -10, 9, 1.4, 9, '#f6ae2d');
    s.add('cyl', -60, 0.5, -10, 12, 1, 12, '#b8ad9c');
    s.add('ball', -60, 26.8, -10, 2.4, 2.4, 2.4, '#ff5fa2', { kind: 'glow' });
    // Circus tent
    s.add('cyl', 48, 2, 70, 15, 4, 11, WHITE);
    s.add('cone', 48, 6.4, 70, 18, 5, 14, '#d9483b');
    for (let i = 0; i < 6; i++) s.add('post', 48 + Math.cos(i) * 7.6, 2, 70 + Math.sin(i) * 5.6, 0.3, 4, 0.3, '#d9483b');
    FAIR_STALLS.forEach(([x, z], i) => stall(s, x, z, i));
    for (let i = 0; i < 10; i++) for (const e of [-1, 1]) {
      const z = -34 + i * 11;
      s.add('box', e * 10, 0.35, z, 2, 0.7, 2, WHITE);
      s.add('blob', e * 10, 1.2, z, 1.9, 1.5, 1.9, i % 2 ? '#4c9446' : BRIGHT[i % 6]);
      s.add('post', e * 13, 3, z + 5, 0.14, 6, 0.14, WHITE);
      for (const ry of [0, Math.PI]) s.add('pane', e * 13 + 0.9, 5.2, z + 5, 1.7, 1.2, 1, BRIGHT[(i + 2) % 6], { ry });
      bench(s, e * 17, z, (e * Math.PI) / -2);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const x = -46 + Math.cos(a) * 14;
      const z = 44 + Math.sin(a) * 14;
      s.add('cone', x, 3.4, z, 5, 1.8, 5, BRIGHT[i % 6]);
      s.add('post', x, 1.7, z, 0.14, 3.4, 0.14, WHITE);
      s.add('cyl', x, 0.75, z, 1.8, 0.1, 1.8, WOOD);
    }
    ground(s, 50, 44, '#6aa552', 0.08, 52, -52);
    for (let i = 0; i < 16; i++) s.add('blob', 32 + (i % 4) * 13, 1.2, -68 + Math.floor(i / 4) * 11, 3.4, 2.6, 3.4, i % 3 ? '#4c9446' : '#d65a86', { shade: 0.6 });
    for (let z = -80; z < 90; z += 34) lights(s, -7, z, 7, z, 6, 9);
    for (let z = -80; z < 90; z += 34) for (const e of [-7, 7]) s.add('post', e, 3, z, 0.16, 6, 0.16, STEEL);
  },

  boardwalk(s) {
    water(s, 'disc', -30, -30, 70, 110);
    water(s, 'disc', 34, -50, 50, 80, 0.13);
    const path = [[-60, -90, -60, -20], [-60, -20, 10, -20], [10, -20, 10, 40], [10, 40, 60, 40], [10, -20, 58, -70]];
    for (const [x0, z0, x1, z1] of path) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ry = -Math.atan2(z1 - z0, x1 - x0);
      s.add('box', (x0 + x1) / 2, 0.16, (z0 + z1) / 2, len + 4, 0.32, 4, '#a9835c', { ry });
      for (let i = 0; i < len; i += 5) {
        for (const e of [-1.9, 1.9]) s.add('box', x0 + ((x1 - x0) * i) / len + Math.sin(ry) * e, 0.7, z0 + ((z1 - z0) * i) / len + Math.cos(ry) * e, 0.16, 1.4, 0.16, WOOD);
      }
    }
    for (let i = 0; i < 34; i++) {
      const x = (rnd(i, 11) - 0.5) * 124;
      const z = (rnd(i, 12) - 0.6) * 150;
      for (let j = 0; j < 4; j++) s.add('post', x + Math.cos(j * 1.6) * 0.7, 0.9, z + Math.sin(j * 1.6) * 0.7, 0.16, 2.2, 0.16, DARK, { rz: Math.cos(j * 1.6) * 0.45, rx: -Math.sin(j * 1.6) * 0.45 });
      s.add('blob', x, 3, z, 4.6, 3, 4.6, i % 2 ? '#3c7a45' : '#4f8d49', { shade: 0.6 });
    }
    hut(s, 0, 70, 12, 9, 3.8, '#b98f6a', '#4d6b45');
  },

  stilts(s) {
    water(s, 'floor', 0, 0, 160, 92, 0.1);
    s.add('box', 0, 0.3, 0, 164, 0.6, 5, '#a9835c');
    COTTAGES.forEach(([x, z], i) => {
      const c = ['#f3c0a8', '#a9d8dc', '#f6e0a0', '#c5dcae', '#e7b7cf'][i % 5];
      for (const a of [-4, 0, 4]) for (const b of [-3, 3]) s.add('post', x + a, 1.2, z + b, 0.4, 2.4, 0.4, DARK);
      s.add('slab', x, 2.4, z, 12, 0.3, 10, '#a9835c');
      s.add('box', x, 4.2, z, 8.4, 3.4, 6.4, c);
      s.add('gable', x, 6.9, z, 10, 2.2, 8, ['#b4532f', '#5d6470', '#7a4a3a'][i % 3]);
      const e = z > 0 ? -1 : 1;
      s.add('pane', x, 3.8, z + e * 3.32, 1.2, 2.3, 1, '#31506e', { ry: e > 0 ? 0 : Math.PI });
      for (const u of [-2.6, 2.6]) s.add('pane', x + u, 4.4, z + e * 3.34, 1.4, 1.3, 1, '#2f5870', { ry: e > 0 ? 0 : Math.PI, kind: 'glass', lit: 0.9 });
      s.add('slab', x, 1.4, z + (e * (Math.abs(z) + 2)) / 2, 2.2, 0.2, Math.abs(z) - 5, '#a9835c', { rx: e * 0.1 });
      s.add('blob', x + 7.6, 0.4, z + 2, 1.5, 0.8, 4, BRIGHT[i % 6]);
    });
  },

  waterpark(s) {
    ground(s, 134, 108, '#e6d8b8');
    for (const [x, z, w, d] of [[0, 10, 56, 30], [38, -8, 22, 22], [-44, 26, 24, 26]]) {
      s.add('cyl', x, 0.14, z, w + 3, 0.28, d + 3, WHITE);
      water(s, 'disc', x, z, w, d, 0.32);
    }
    const tower = (x, z, h, c) => {
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) s.add('post', x + a, h / 2, z + b, 0.5, h, 0.5, WHITE);
      s.add('slab', x, h, z, 8, 0.4, 8, WOOD);
      s.add('cone', x, h + 4, z, 9, 2.6, 9, c);
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) s.add('post', x + a, h + 1.4, z + b, 0.2, 2.8, 0.2, WHITE);
    };
    const slide = (x, z, h, turns, dir, c) => {
      const n = 18 * turns;
      for (let i = 0; i < n; i++) {
        const a = (i / 18) * TAU * dir;
        const y = h * (1 - i / n) + 0.7;
        s.add('slab', x + Math.cos(a) * 6, y, z + 5 + Math.sin(a) * 6 + (i / n) * 14, 2.4, 0.3, 2.6, c, { ry: -a, rx: 0.1 * dir });
        s.add('slab', x + Math.cos(a) * 7.2, y + 0.45, z + 5 + Math.sin(a) * 7.2 + (i / n) * 14, 0.2, 0.9, 2.6, c, { ry: -a });
      }
    };
    tower(-30, -24, 11, '#e4572e');
    tower(34, -30, 7, '#2e9cca');
    slide(-30, -24, 11, 2, 1, '#f6ae2d');
    slide(34, -30, 7, 1, -1, '#d65db1');
    for (let i = 0; i < 14; i++) {
      const x = -60 + i * 9;
      s.add('post', x, 1.3, 46, 0.12, 2.6, 0.12, WHITE);
      s.add('cone', x, 2.8, 46, 3.4, 0.9, 3.4, BRIGHT[i % 6]);
      s.add('slab', x + 1.4, 0.4, 45, 0.8, 0.14, 2, WHITE, { rx: -0.12 });
    }
    hut(s, 44, 36, 16, 9, 3.8, '#58c4c4', '#d9483b', Math.PI);
  },

  farm(s) {
    ground(s, 160, 5, '#b99a6b', 0.06, 0, 0);
    // Red barn
    s.add('box', -20, 4.5, -40, 24, 9, 34, '#a8362c');
    s.add('gable', -20, 12, -40, 34.8, 6, 25.4, '#5d6470', { ry: Math.PI / 2 });
    s.add('pane', -20, 3.2, -22.8, 8, 6.4, 1, WHITE);
    s.add('pane', -20, 3.2, -22.7, 7.2, 5.8, 1, '#7e2a22');
    for (const e of [-1, 1]) s.add('slab', -20, 3.2, -22.6, 0.4, 9, 0.12, WHITE, { rz: e * 0.89 });
    for (const x of [16, 27]) {
      s.add('cyl', x, 9, -46, 8, 18, 8, '#c9ced1');
      for (let y = 3; y < 18; y += 3) s.add('cyl', x, y, -46, 8.2, 0.2, 8.2, STEEL);
      s.add('dome', x, 18, -46, 8.2, 6, 8.2, '#d9483b');
    }
    hut(s, -50, 40, 16, 12, 5, WHITE, '#7a4a3a', Math.PI);
    for (let i = 0; i < 16; i++) {
      const x = 4 + (i % 4) * 3.4;
      s.add('cyl', x, 0.9, -8 - Math.floor(i / 4) * 3, 1.8, 2.4, 1.8, '#d9b34a', { rz: Math.PI / 2 });
    }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 22; j++) s.add('blob', 6 + i * 8, 0.35, 16 + j * 3.2, 1.6, 0.8, 2.6, i % 2 ? '#5f9a3e' : '#7fae4c');
    for (let i = 0; i < 9; i++) s.add('box', 6 + i * 8, 0.08, 50, 3.6, 0.16, 72, '#7b5a3c');
    fence(s, -80, -80, 80, -80);
    fence(s, -80, 84, 80, 84);
  },

  sunflowers(s, p, spin) {
    for (let i = 0; i < 20; i++) {
      const x = -94 + i * 8;
      s.add('box', x, 0.08, 0, 5.6, 0.16, 160, '#7b5a3c');
      for (let j = 0; j < 26; j++) {
        if (Math.abs(j - 13) < 2) continue;
        const z = -78 + j * 6;
        s.add('blob', x, 0.9, z, 4.4, 1.9, 5, '#4f8a38', { shade: 0.6 });
        for (const [a, b] of [[-1.2, -1.2], [1, 0.4], [-0.6, 1.7]]) {
          s.add('disc', x + a, 2.05, z + b, 1.3, 1, 1.3, '#f2c230', { rx: 0.5 });
          s.add('disc', x + a, 2.1, z + b + 0.03, 0.55, 1, 0.55, '#5a3a20', { rx: 0.5 });
        }
      }
    }
    s.add('taper', 80, 7, 70, 10, 14, 10, WHITE);
    s.add('cone', 80, 15.4, 70, 7, 4, 7, '#7a4a3a');
    s.add('pane', 80, 1.4, 65.1, 1.6, 2.8, 1, '#31506e', { ry: Math.PI });
    spin({ x: 80, y: 13, z: 65.6, axis: 'z', speed: 0.5, far: 500 }, (r) => {
      for (let b = 0; b < 4; b++) {
        const a = (b / 4) * TAU;
        r.add('slab', -Math.sin(a) * 4.6, Math.cos(a) * 4.6, 0, 0.24, 9.2, 0.2, DARK, { rz: a });
        r.add('slab', -Math.sin(a + 0.13) * 5.4, Math.cos(a + 0.13) * 5.4, 0, 1.5, 7, 0.06, '#f4eee2', { rz: a });
      }
    });
  },

  millpond(s, p, spin) {
    s.add('cyl', 14, 0.06, 0, 92, 0.12, 78, '#b9a98c');
    water(s, 'disc', 14, 0, 88, 74, 0.14);
    s.add('box', -46, 4, 0, 11, 8, 13, '#b9ad9a');
    s.add('gable', -46, 9.8, 0, 14, 3.6, 13, '#7a4a3a', { ry: Math.PI / 2 });
    for (const z of [-3.4, 3.4]) s.add('pane', -40.3, 5, z, 1.6, 1.6, 1, '#2f5870', { ry: Math.PI / 2, kind: 'glass', lit: 0.9 });
    spin({ x: -39, y: 3.4, z: 0, axis: 'x', speed: 0.5, far: 350 }, (r) => {
      for (const x of [-0.8, 0.8]) r.add('ring', x, 0, 0, 7, 7, 14, WOOD, { ry: Math.PI / 2 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        r.add('slab', 0, Math.cos(a) * 3.3, Math.sin(a) * 3.3, 1.8, 1.1, 0.12, WOOD, { rx: a });
        r.add('slab', 0, Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0.16, 3.4, 0.16, DARK, { rx: a });
      }
    });
    s.add('box', 40, 0.3, 30, 4, 0.6, 26, '#a9835c');
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      s.add('blob', 14 + Math.cos(a) * 46, 0.7, Math.sin(a) * 39, 2.2, 1.8, 2, i % 3 ? '#4f8a38' : '#8aa84a');
    }
    for (let i = 0; i < 16; i++) s.add('disc', 14 + (rnd(i, 21) - 0.5) * 60, 0.2, (rnd(i, 22) - 0.5) * 50, 2, 1, 2, '#4f9a4a');
    fence(s, -78, -52, 78, -52);
  },

  orchard(s) {
    for (let i = 0; i < 17; i++) for (let j = 0; j < 9; j++) {
      const x = -92 + i * 10;
      const z = -48 + j * 12;
      s.add('post', x, 0.8, z, 0.4, 1.6, 0.4, DARK);
      s.add('blob', x, 2.7, z, 4.2, 3.4, 4.2, '#3f7f3a', { shade: 0.6 });
      for (let f = 0; f < 5; f++) s.add('blob', x + Math.cos(f * 1.3 + i) * 1.9, 2.3 + (f % 3) * 0.6, z + Math.sin(f * 1.3 + i) * 1.9, 0.5, 0.5, 0.5, j % 2 ? '#f08a24' : '#f3d03a');
    }
    hut(s, 88, -40, 14, 10, 4.2, '#d8cbb4', '#4d6b45');
  },

  market(s) {
    ground(s, 54, 50, '#d2b48c');
    STALLS.forEach(([x, z], i) => stall(s, x, z, i));
    for (const x of [-26, 26]) s.add('post', x, 3, -1, 0.2, 6, 0.2, STEEL);
    lights(s, -26, -1, 26, -1, 6, 26);
    s.add('cyl', 0, 0.4, -1, 5, 0.8, 5, WHITE);
    water(s, 'disc', 0, -1, 4.2, 4.2, 0.82);
    s.add('taper', 0, 1.4, -1, 1, 1.6, 1, WHITE);
  },

  palmhouse(s) {
    ground(s, 54, 50, '#6aa552');
    ground(s, 4, 50, '#d9cbb2', 0.07);
    s.add('box', 0, 0.5, 0, 26, 1, 18, WHITE);
    s.add('box', 0, 4, 0, 25, 6, 17, '#a9d8cf', { kind: 'glass', lit: 0.35 });
    s.add('dome', 0, 7, 0, 25, 11, 17, '#a9d8cf', { kind: 'glass', lit: 0.35 });
    for (let i = 0; i <= 8; i++) for (const e of [-1, 1]) s.add('box', -12.5 + i * 3.125, 4, e * 8.55, 0.22, 6, 0.22, WHITE);
    s.add('slab', 0, 7, 0, 25.6, 0.36, 17.6, WHITE);
    s.add('ring', 0, 7.1, 0, 25.2, 11, 25.2, WHITE);
    s.add('ball', 0, 12.9, 0, 0.9, 0.9, 0.9, '#f3c659');
    for (let i = 0; i < 28; i++) s.add('blob', (i % 2 ? 1 : -1) * (6 + (i % 7) * 2.8), 0.5, (i < 14 ? 1 : -1) * (13 + (i % 4) * 2.6), 1.8, 1.1, 1.8, BRIGHT[i % 6]);
  },

  drivein(s) {
    ground(s, 46, 46, '#4d5054');
    s.add('box', 0, 8, -21, 30, 13, 1.4, WHITE);
    s.add('pane', 0, 8.3, -20.2, 27, 11, 1, '#cfe6ff', { kind: 'glow' });
    s.add('disc', 5, 9.6, -20.1, 5, 1, 5, '#ff9b6a', { rx: Math.PI / 2, kind: 'glow' });
    s.add('pane', 0, 4.4, -20.05, 27, 3.2, 1, '#3a5f9a', { kind: 'glow' });
    s.add('box', 0, 1.8, 14, 8, 3.6, 6, '#d9483b');
    s.add('slab', 0, 3.8, 14, 9.4, 0.4, 7.4, WHITE);
    for (let i = 0; i < 12; i++) s.add('post', -19 + (i % 6) * 7.6, 0.7, i < 6 ? -8 : 2, 0.16, 1.4, 0.16, '#f3c659');
  },

  skatepark(s) {
    ground(s, 44, 44, '#b9bcbd');
    for (const e of [-1, 1]) {
      for (let i = 0; i < 6; i++) s.add('slab', e * (20.6 - i * 1.1), 0.15 + (5 - i) ** 2 * 0.09, 0, 1.4, 0.16, 30, '#a8763f', { rz: e * (5 - i) * 0.17 });
      s.add('slab', e * 21.6, 2.4, 0, 0.3, 0.2, 30, STEEL);
    }
    s.add('gable', 0, 0.5, -8, 9, 1, 6, '#d65db1');
    s.add('box', 0, 0.35, 8, 10, 0.7, 2.4, '#2e9cca');
    s.add('slab', 0, 0.9, 15, 9, 0.12, 0.12, '#f6ae2d');
    for (const x of [-4, 4]) s.add('box', x, 0.45, 15, 0.12, 0.9, 0.12, '#f6ae2d');
    for (const [x, c] of [[-12, '#e4572e'], [0, '#f6ae2d'], [12, '#2a9d8f']]) s.add('floor', x, 0.07, 0, 5, 1, 5, c);
  },

  slides(s) {
    ground(s, 50, 50, '#f0dfb6');
    s.add('cyl', 0, 0.14, 10, 30, 0.28, 24, WHITE);
    water(s, 'disc', 0, 10, 27, 21, 0.32);
    s.add('box', 0, 6, -14, 7, 12, 7, '#f7a8bf');
    s.add('cone', 0, 14, -14, 9, 4, 9, '#e4577e');
    [['#58c4c4', -5], ['#f6ae2d', 0], ['#e4577e', 5]].forEach(([c, x]) => {
      s.add('slab', x, 6.2, -1.6, 2.4, 0.3, 21, c, { rx: 0.56 });
      for (const e of [-1.2, 1.2]) s.add('slab', x + e, 6.6, -1.6, 0.16, 0.8, 21, c, { rx: 0.56 });
    });
    s.add('box', 18, 1.6, 18, 8, 3.2, 6, '#58c4c4');
    s.add('slab', 18, 3.4, 18, 9.4, 0.36, 7.4, WHITE);
  },

  containers(s) {
    ground(s, 50, 54, '#8d8b87');
    CONTAINERS.forEach(([x, z, level], i) => {
      const y = 1.35 + level * 2.7;
      s.add('slab', x, y, z, 12, 2.6, 2.5, ['#b5452f', '#2d6d8f', '#d99a2b', '#3f7a4d', '#7d4a86'][i % 5]);
      for (let j = 0; j < 11; j++) for (const e of [-1, 1]) s.add('slab', x - 5.5 + j * 1.1, y, z + e * 1.27, 0.3, 2.3, 0.12, ['#93361f', '#205573', '#b37d1e', '#30613c', '#63386b'][i % 5]);
      s.add('pane', x - 2.4, y + 0.1, z + 1.4, 2, 1.1, 1, '#2f5870', { kind: 'glass', lit: i % 2 ? 0.9 : 0.1 });
      s.add('pane', x + 2.6, y - 0.2, z + 1.4, 1, 2, 1, WHITE);
    });
    lights(s, -16, 3, 16, 3, 5, 18);
    for (const x of [-16, 16]) s.add('post', x, 2.6, 3, 0.14, 5.2, 0.14, STEEL);
  },

  solar(s) {
    for (let i = 0; i < 5; i++) {
      const z = -18 + i * 9;
      for (let j = 0; j < 9; j++) {
        s.add('slab', -16 + j * 4, 1.5, z, 3.8, 0.12, 3, '#1f3a5f', { rx: 0.45, kind: 'glass', lit: 0 });
        s.add('box', -16 + j * 4, 0.7, z, 0.2, 1.4, 0.2, STEEL);
      }
    }
  },

  courts(s) {
    ground(s, 54, 54, '#4d8f7a');
    for (const [x, z, c] of [[-13, -13, '#c96a3f'], [13, -13, '#3f7fbf'], [-13, 13, '#3f7fbf'], [13, 13, '#c96a3f']]) {
      s.add('floor', x, 0.07, z, 22, 1, 13, c);
      for (const e of [-1, 1]) {
        s.add('floor', x, 0.09, z + e * 6.3, 22, 1, 0.14, WHITE);
        s.add('floor', x + e * 10.9, 0.09, z, 0.14, 1, 12.6, WHITE);
        s.add('post', x + e * 11.6, 1.6, z, 0.18, 3.2, 0.18, STEEL);
        s.add('slab', x + e * 11.2, 3.4, z, 0.1, 1.3, 2, WHITE);
        s.add('ring', x + e * 10.7, 3, z, 0.9, 0.9, 0.9, '#e4572e', { rx: Math.PI / 2 });
      }
      s.add('floor', x, 0.09, z, 0.14, 1, 12.6, WHITE);
    }
  },

  clock(s) {
    ground(s, 34, 34, '#cdbca2');
    s.add('box', 0, 1, 0, 6.4, 2, 6.4, '#a59a8a');
    s.add('box', 0, 10, 0, 4.6, 20, 4.6, '#d8b98f');
    s.add('slab', 0, 16, 0, 5.4, 0.4, 5.4, WHITE);
    s.add('slab', 0, 20.6, 0, 5.8, 0.6, 5.8, WHITE);
    s.add('hip', 0, 22.6, 0, 5.6, 3.6, 5.6, '#3f7f78');
    for (let i = 0; i < 4; i++) {
      const ry = (i * Math.PI) / 2;
      const [x, z] = [Math.sin(ry), Math.cos(ry)];
      s.add('cyl', x * 2.36, 18.3, z * 2.36, 3.2, 0.12, 3.2, '#fff3cf', { rx: Math.PI / 2, ry, kind: 'glow' });
      s.add('slab', x * 2.5, 18.8, z * 2.5, 0.16, 1.2, 0.1, '#23233a', { ry });
      s.add('slab', x * 2.5 + Math.cos(ry) * 0.4, 18.3, z * 2.5 - Math.sin(ry) * 0.4, 0.9, 0.16, 0.1, '#23233a', { ry });
      bench(s, x * 10, z * 10, ry);
      s.add('box', x * 12 + z * 6, 0.4, z * 12 + x * 6, 2, 0.8, 2, '#a59a8a');
      s.add('blob', x * 12 + z * 6, 1.4, z * 12 + x * 6, 2, 1.8, 2, '#3f7f3a');
    }
  },

  koi(s) {
    ground(s, 50, 54, '#6aa552');
    for (const [x, z, w, d] of [[4, 6, 32, 26], [12, -14, 16, 14]]) {
      s.add('cyl', x, 0.08, z, w + 2.4, 0.16, d + 2.4, '#b9b4a6');
      water(s, 'disc', x, z, w, d, 0.2);
    }
    for (let i = 0; i < 9; i++) s.add('slab', 4, 0.5 + Math.sin(((i + 0.5) / 9) * Math.PI) * 1.4, -7 + i * 3, 2.6, 0.2, 3.1, '#b5452f', { rx: -Math.cos(((i + 0.5) / 9) * Math.PI) * 0.42 });
    for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) s.add('post', -14 + a, 2, -16 + b, 0.36, 4, 0.36, '#7e2a22');
    s.add('hip', -14, 5, -16, 12, 2.6, 12, '#3a5560');
    s.add('hip', -14, 6.8, -16, 6, 1.8, 6, '#3a5560');
    s.add('slab', -14, 0.2, -16, 9, 0.4, 9, WOOD);
    for (let i = 0; i < 12; i++) s.add('blob', 4 + (rnd(i, 31) - 0.5) * 22, 0.21, 6 + (rnd(i, 32) - 0.5) * 16, 0.9, 0.12, 0.35, i % 2 ? '#f08a24' : WHITE, { ry: i });
    for (let i = 0; i < 8; i++) s.add('blob', -20 + i * 5.6, 1.4, 23, 3.6, 2.4, 3, i % 2 ? '#e79ab5' : '#3f7f3a');
  },

  kart(s) {
    ground(s, 54, 56, '#6aa552');
    const at = (a) => [Math.cos(a) * 19, Math.sin(a) * 20];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const [x, z] = at(a);
      s.add('box', x, 0.05, z, 7.4, 0.1, 3.7, '#4d5054', { ry: -a });
      for (const e of [-3.9, 3.9]) s.add('box', x + Math.cos(a) * e, 0.18, z + Math.sin(a) * e, 0.5, 0.36, e > 0 ? 3.8 : 2.6, i % 2 ? WHITE : '#d9483b', { ry: -a });
    }
    s.add('box', 0, 1.8, 0, 12, 3.6, 6, WHITE);
    s.add('slab', 0, 3.8, 0, 13, 0.4, 7, '#d9483b');
    for (const x of [15, 23]) s.add('post', x, 2.6, 0, 0.3, 5.2, 0.3, STEEL);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) s.add('slab', 15.5 + i, 5 - j * 0.6, 0, 1, 0.6, 0.2, (i + j) % 2 ? '#23233a' : WHITE);
    for (let i = 0; i < 4; i++) {
      s.add('slab', -8 + i * 3, 0.4, 6.5, 1.1, 0.4, 2, BRIGHT[i]);
      s.add('slab', -8 + i * 3, 0.75, 6, 0.8, 0.6, 0.3, '#23233a');
    }
  },

  bandshell(s) {
    ground(s, 54, 54, '#6aa552');
    ground(s, 5, 34, '#d9cbb2', 0.07, 0, 9);
    s.add('box', 0, 0.6, -16, 24, 1.2, 12, '#a9835c');
    for (let i = 0; i < 4; i++) s.add('ring', 0, 1, -21 + i * 3, 22 - i * 0.6 + i * 1.6, 18 + i * 1.4, 60, i % 2 ? '#58c4c4' : WHITE);
    s.add('dome', 0, 0.8, -21, 22, 18, 5, '#f7a8bf');
    lights(s, -10, -13, 10, -13, 9, 14);
    for (let r = 0; r < 4; r++) for (const x of [-11, -5.5, 5.5, 11]) bench(s, x, 2 + r * 5, Math.PI);
  },
};

// Builds every named place into the shared city meshes; returns the parts that keep moving.
export function buildCityPlaces(s, group, materials, track) {
  const movers = [];
  for (const p of CITY_PLACES) {
    s.at(p.x, p.z, 0, true);
    const spin = (o, draw, drawCabin) => {
      const part = new Sculptor();
      draw(part);
      const obj = part.build(materials, track);
      obj.position.set(p.x + o.x, o.y, p.z + o.z);
      obj.rotation[o.axis] = o.phase || 0;
      const cabins = [];
      if (drawCabin) {
        drawCabin(part.at(0, 0));
        const proto = part.build(materials, track);
        for (let i = 0; i < o.cabins; i++) {
          const a = (i / o.cabins) * TAU;
          const c = proto.clone();
          c.position.set(Math.cos(a) * o.radius, Math.sin(a) * o.radius, 0);
          obj.add(c);
          cabins.push(c);
        }
      }
      group.add(obj);
      movers.push({ obj, axis: o.axis, speed: o.speed, far: o.far, cabins });
    };
    SCENES[p.kind](s, p, spin);
    if (p.w > 100) {
      for (let i = 0; i < 22; i++) {
        const edge = i % 4;
        const t = (rnd(i, p.x) - 0.5) * 0.94;
        const x = p.x + (edge < 2 ? t * p.w : (edge === 2 ? 0.48 : -0.48) * p.w);
        const z = p.z + (edge < 2 ? (edge ? 0.48 : -0.48) * p.d : t * p.d);
        buildTree(s, x, z, i + p.x);
      }
    }
  }
  return movers;
}
