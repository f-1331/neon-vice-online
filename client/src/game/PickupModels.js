// Pickups and target markers built from code. Each is one vertex-coloured shape drawn unlit,
// with its own soft shading painted in, so it stays bright at night for the price of one draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { slab, box } from './WeaponModels.js';

const WHITE = '#fdf6ee';
const GOLD = '#ffc93c';
const GOLD_DARK = '#c4861a';
const INK = '#2a1b3d';

const LIGHT = new THREE.Vector3(0.35, 0.75, 0.55).normalize();

function paint(source, color) {
  const g = source.index ? source.toNonIndexed() : source;
  g.deleteAttribute('uv');
  g.clearGroups();
  const nor = g.attributes.normal;
  const base = new THREE.Color(color);
  const col = new Float32Array(nor.count * 3);
  const n = new THREE.Vector3();
  for (let i = 0; i < nor.count; i++) {
    const k = 0.5 + 0.55 * Math.max(0, n.fromBufferAttribute(nor, i).dot(LIGHT)) + 0.12 * Math.abs(n.x);
    col.set([base.r * k, base.g * k, base.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// slab() cuts side views; this turns one to face +Z
const FACE_ON = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0));

// Pickups are drawn face-on in X (across) and Y (up); `plate` cuts such an outline `depth` thick in Z
const plate = (points, depth, color, z = 0, opts = {}) =>
  paint(slab(points, depth, { bevel: 0.025, ...opts }).applyMatrix4(FACE_ON).translate(0, 0, z), color);
const block = (w, h, d, x, y, z, color) => paint(box(w, h, d, x, y, z), color);
const stud = (x, y, depth, color, r = 0.025) => paint(new THREE.CylinderGeometry(r, r, depth, 6).rotateX(Math.PI / 2).translate(x, y, 0), color);
const scaled = (pts, k, dy = 0) => pts.map(([x, y]) => [x * k, y * k + dy]);

const heart = () => {
  const pts = [[0, -0.34]];
  for (const [x, y] of [[0.22, -0.16], [0.38, 0.04], [0.42, 0.22], [0.34, 0.36], [0.2, 0.4], [0.08, 0.34], [0, 0.23]]) pts.push([x, y]);
  return [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
};

const BUILD = {
  // A first-aid case with a heart and a pulse line
  health() {
    const shell = [[-0.42, -0.28], [0.42, -0.28], [0.46, -0.22], [0.46, 0.2], [0.4, 0.27], [-0.4, 0.27], [-0.46, 0.2], [-0.46, -0.22]];
    const parts = [
      plate(shell, 0.3, '#ff3d8f'),
      plate(scaled(shell, 0.86), 0.34, WHITE, 0, { bevel: 0.015 }),
      plate([[-0.16, 0.27], [-0.11, 0.27], [-0.09, 0.34], [0.09, 0.34], [0.11, 0.27], [0.16, 0.27], [0.13, 0.4], [-0.13, 0.4]], 0.09, '#b4245f'),
      block(0.94, 0.02, 0.32, 0, 0.13, 0, '#b4245f'),
    ];
    for (const x of [-0.26, 0.26]) parts.push(block(0.08, 0.1, 0.37, x, 0.13, 0, GOLD), stud(x, 0.11, 0.39, INK, 0.014));
    for (const x of [-0.4, 0.4]) parts.push(stud(x, 0.2, 0.33, GOLD_DARK), stud(x, -0.22, 0.33, GOLD_DARK));
    for (const side of [-1, 1]) {
      parts.push(plate(scaled(heart(), 0.42, -0.04), 0.03, '#ff2a6d', side * 0.175, { bevel: 0.008 }));
      const beat = [[-0.34, -0.06], [-0.12, -0.06], [-0.07, 0.02], [0, -0.13], [0.06, 0.05], [0.11, -0.06], [0.34, -0.06]];
      for (let i = 1; i < beat.length; i++) {
        const [x0, y0] = beat[i - 1];
        const [x1, y1] = beat[i];
        const stroke = new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0) + 0.015, 0.024, 0.012)
          .rotateZ(Math.atan2(y1 - y0, x1 - x0))
          .translate((x0 + x1) / 2, (y0 + y1) / 2, side * 0.198);
        parts.push(paint(stroke, WHITE));
      }
    }
    return parts;
  },

  // A padded vest: straps, chest plate, belt and pouches
  armor() {
    const vest = [[-0.3, -0.42], [0.3, -0.42], [0.33, -0.05], [0.4, 0.08], [0.27, 0.16], [0.25, 0.44], [0.13, 0.44], [0.08, 0.26], [0, 0.21], [-0.08, 0.26], [-0.13, 0.44], [-0.25, 0.44], [-0.27, 0.16], [-0.4, 0.08], [-0.33, -0.05]];
    const parts = [plate(vest, 0.2, '#1f8fc4', 0, { bevel: 0.05 }), block(0.66, 0.085, 0.23, 0, -0.17, 0, INK), block(0.13, 0.1, 0.25, 0, -0.17, 0, GOLD)];
    for (const x of [-0.19, 0.19]) parts.push(block(0.1, 0.05, 0.23, x, 0.31, 0, INK), stud(x, 0.31, 0.25, GOLD));
    for (const side of [-1, 1]) {
      parts.push(plate([[-0.19, -0.08], [0.19, -0.08], [0.21, 0.1], [0.11, 0.18], [-0.11, 0.18], [-0.21, 0.1]], 0.04, '#3fd4ef', side * 0.11));
      parts.push(plate(scaled(heart(), 0.19, 0.04), 0.02, WHITE, side * 0.135, { bevel: 0.004 }));
      for (const x of [-0.19, 0, 0.19]) {
        parts.push(block(0.15, 0.15, 0.06, x, -0.31, side * 0.12, '#27a9d8'), block(0.16, 0.05, 0.07, x, -0.24, side * 0.12, '#15628c'));
        parts.push(block(0.035, 0.035, 0.08, x, -0.26, side * 0.12, GOLD));
      }
    }
    return parts;
  },

  // Three banded bundles of notes
  cash() {
    const parts = [];
    const bundle = (x, y, z, ry) => {
      const own = [];
      for (let i = 0; i < 5; i++) own.push(block(0.62 - (i % 2) * 0.014, 0.028, 0.32 - (i % 2) * 0.01, 0, i * 0.03, 0, i % 2 ? '#c9efc0' : '#4fc96b'));
      own.push(block(0.54, 0.008, 0.25, 0, 0.137, 0, '#d9f7d0'), block(0.47, 0.009, 0.19, 0, 0.139, 0, '#2f9e52'));
      own.push(paint(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 14).translate(0, 0.141, 0), '#d9f7d0'));
      for (const sx of [-0.19, 0.19]) own.push(paint(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 8).translate(sx, 0.142, 0), '#d9f7d0'));
      own.push(block(0.11, 0.165, 0.335, 0.11, 0.063, 0, GOLD), block(0.03, 0.169, 0.34, 0.11, 0.063, 0, '#ff3d8f'));
      for (const g of own) parts.push(g.rotateY(ry).translate(x, y, z));
    };
    bundle(-0.05, -0.235, 0.07, 0.12);
    bundle(0.06, -0.085, -0.02, -0.22);
    bundle(-0.02, 0.065, 0.02, 0.3);
    return parts;
  },

  // A rimmed, two-step gold star badge
  bribe() {
    const star = (r, inner) => Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5 + Math.PI / 2;
      const d = i % 2 ? inner : r;
      return [Math.cos(a) * d, Math.sin(a) * d];
    });
    const parts = [
      plate(star(0.5, 0.23), 0.11, GOLD_DARK),
      plate(star(0.42, 0.19), 0.17, GOLD),
      plate(star(0.2, 0.09), 0.23, '#fff0b0', 0, { bevel: 0.02 }),
      stud(0, 0, 0.27, '#3a6fd8', 0.055),
    ];
    for (const [x, y] of star(0.47, 0).filter((_, i) => i % 2 === 0)) parts.push(stud(x, y, 0.16, '#fff0b0', 0.035));
    return parts;
  },

  // A bright camp-collar shirt on its hanger
  outfit() {
    const shirt = [[-0.26, -0.42], [0.26, -0.42], [0.27, 0.06], [0.42, -0.02], [0.52, 0.16], [0.28, 0.34], [0.12, 0.38], [0, 0.22], [-0.12, 0.38], [-0.28, 0.34], [-0.52, 0.16], [-0.42, -0.02], [-0.27, 0.06]];
    const parts = [
      plate(shirt, 0.12, '#8a4dff'),
      paint(new THREE.TorusGeometry(0.055, 0.013, 5, 12, Math.PI * 1.5).translate(0, 0.53, 0), '#d8dee9'),
      block(0.025, 0.1, 0.025, 0, 0.43, 0, '#d8dee9'),
      plate([[-0.3, 0.33], [0, 0.43], [0.3, 0.33], [0.3, 0.37], [0, 0.47], [-0.3, 0.37]], 0.05, '#b9763f', 0, { bevel: 0.01 }),
    ];
    // cuffs sit a hair proud of the sleeve ends, or the two flicker
    for (const x of [-1, 1]) parts.push(plate([[x * 0.532, 0.156], [x * 0.43, -0.028], [x * 0.385, 0], [x * 0.485, 0.18]], 0.135, '#35e0d0', 0, { bevel: 0.006 }));
    for (const side of [-1, 1]) {
      const z = side * 0.066;
      parts.push(block(0.04, 0.62, 0.012, 0, -0.1, z, WHITE));
      for (const y of [0.1, -0.04, -0.18, -0.32]) parts.push(block(0.022, 0.022, 0.024, 0, y, z, INK));
      for (const x of [-1, 1]) {
        parts.push(plate([[x * 0.12, 0.38], [x * 0.01, 0.23], [x * 0.14, 0.19], [x * 0.21, 0.34]], 0.02, WHITE, z, { bevel: 0.004 }));
      }
      parts.push(block(0.13, 0.12, 0.012, 0.14, 0.02, z, '#a873ff'), block(0.14, 0.022, 0.018, 0.14, 0.08, z, '#35e0d0'));
      for (const [x, y] of [[-0.16, 0.06], [-0.13, -0.2], [0.15, -0.16], [-0.19, -0.34], [0.12, -0.33]]) {
        for (let k = 0; k < 3; k++) {
          parts.push(paint(new THREE.CircleGeometry(0.045, 3).scale(1.3, 0.55, 1).translate(0.035, 0, 0).rotateZ(k * 1.25 + 0.2).rotateY(side < 0 ? Math.PI : 0).translate(x, y, z + side * 0.004), k === 1 ? '#ff5ca8' : '#35e0d0'));
        }
      }
    }
    return parts;
  },
};

const made = new Map();

export function pickupGeometry(type) {
  const key = BUILD[type] ? type : 'cash';
  if (!made.has(key)) made.set(key, mergeGeometries(BUILD[key]()));
  return made.get(key);
}

const flatRing = (r0, r1, segments, start, length) => new THREE.RingGeometry(r0, r1, segments, 1, start, length).rotateX(-Math.PI / 2);

// The ground halo: a solid ring, a fine inner one and four arrows pointing in
export function groundHaloGeometry() {
  const parts = [flatRing(0.6, 0.76, 28), flatRing(0.46, 0.5, 28)];
  for (let i = 0; i < 4; i++) {
    parts.push(new THREE.CircleGeometry(0.11, 3).rotateZ(Math.PI).translate(0.92, 0, 0).rotateX(-Math.PI / 2).rotateY((i * Math.PI) / 2));
  }
  return mergeGeometries(parts);
}

// A faceted arrow hanging point-down over a target: head and shaft, shaded so the facets read
export function targetArrowGeometry() {
  return mergeGeometries([
    paint(new THREE.ConeGeometry(0.42, 0.56, 4).rotateX(Math.PI).translate(0, -0.15, 0), '#ffffff'),
    paint(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 4).translate(0, 0.33, 0), '#ffffff'),
  ]);
}

// Four arcs with inward claws, worn over a wanted suspect's head
export function targetHaloGeometry(radius) {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    parts.push(new THREE.TorusGeometry(radius, 0.06, 6, 8, Math.PI * 0.38).rotateX(Math.PI / 2).rotateY(a));
    parts.push(new THREE.ConeGeometry(0.09, 0.26, 4).rotateZ(Math.PI / 2).translate(radius - 0.06, 0, 0).rotateY(a + 1.19 + Math.PI / 4));
  }
  // lifted clear of the suspect's name tag, which reaches the height the halo is hung at
  return mergeGeometries(parts).translate(0, 0.35, 0);
}
