// Held weapons built from code: side profiles cut out and chamfered, plus turned and tubular parts.
// Weapon space: -Y is forward (to the muzzle), +Z is up, the hand is at the origin.
// Every weapon is two meshes (steel, and everything matte), shared by all characters that carry it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const STEEL = '#7c859c';
const DARK = '#4f566a';
const BLACK = '#24242c';
const BORE = '#08080a';
const CHROME = '#cfd8e6';
const BRASS = '#e0b04c';
const POLYMER = '#35343d';
const WOOD = '#a4592a';
const WOOD_DARK = '#7c421f';

// Quarters of one small texture: scratched metal, wood grain, grip chequering, plain
const TILES = { metal: [0, 0.5], wood: [0.5, 0.5], grip: [0, 0], plain: [0.5, 0] };

let atlas;
function weaponTexture() {
  if (atlas !== undefined || typeof document === 'undefined') return atlas || null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const line = (x0, y0, x1, y1, style, width = 1) => {
    g.strokeStyle = style;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  // Metal: faint mottling and short scratches
  g.fillStyle = '#e4e4e4';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 116 + 4;
    const y = rnd() * 120 + 4;
    line(x, y, x + 3 + rnd() * 10, y + (rnd() - 0.5) * 3, rnd() > 0.45 ? '#ffffff' : '#c4c4c4');
  }
  // Wood: long wavy grain and a knot
  g.fillStyle = '#ece4da';
  g.fillRect(128, 0, 128, 128);
  for (let y = 3; y < 128; y += 5 + rnd() * 5) {
    g.strokeStyle = rnd() > 0.3 ? 'rgba(90,45,15,0.5)' : 'rgba(255,255,255,0.9)';
    g.lineWidth = 1 + rnd() * 2;
    g.beginPath();
    g.moveTo(128, y);
    g.bezierCurveTo(170, y + rnd() * 10 - 5, 214, y + rnd() * 10 - 5, 256, y + rnd() * 6 - 3);
    g.stroke();
  }
  for (const r of [9, 6, 3]) {
    g.strokeStyle = 'rgba(90,45,15,0.45)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(196, 70, r * 2.2, r * 0.7, 0, 0, Math.PI * 2);
    g.stroke();
  }
  // Grip: diamond chequering
  g.save();
  g.beginPath();
  g.rect(0, 128, 128, 128);
  g.clip();
  for (let k = -128; k < 256; k += 12) {
    line(k, 128, k + 128, 256, '#6e6e6e', 3);
    line(k + 128, 128, k, 256, '#6e6e6e', 3);
  }
  g.restore();
  atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  return atlas;
}

// One coloured, textured piece. Faces cut at an angle across the width are the worn, brighter edges.
function paint(source, color, tile = 'plain', wear = 0) {
  const g = source.index ? source.toNonIndexed() : source;
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const spanY = Math.max(max.y - min.y, 0.12);
  const spanZ = Math.max(max.z - min.z, 0.07);
  const [u0, v0] = TILES[tile];
  const base = new THREE.Color(color);
  const col = new Float32Array(pos.count * 3);
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i));
    const k = wear && nx > 0.2 && nx < 0.93 ? 1 + wear : 1;
    col.set([base.r * k, base.g * k, base.b * k], i * 3);
    uv[i * 2] = u0 + 0.01 + 0.48 * ((pos.getY(i) - min.y) / spanY);
    uv[i * 2 + 1] = v0 + 0.01 + 0.48 * ((pos.getZ(i) - min.z) / spanZ);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.clearGroups();
  return g;
}

// A side profile given as [y, z] corners, cut out `width` thick across X with chamfered edges
export function slab(points, width, { holes = [], bevel = 0.004, x = 0 } = {}) {
  const path = (pts, P) => new P(pts.map(([a, b]) => new THREE.Vector2(a, b)));
  const shape = path(points, THREE.Shape);
  for (const h of holes) shape.holes.push(path(h, THREE.Path));
  const b = Math.min(bevel, width * 0.3);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width - b * 2,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: -b,
    bevelSegments: 1,
    curveSegments: 4,
  });
  g.translate(0, 0, -(width - b * 2) / 2);
  // Shape x, y, depth become y, z, x (a turn, not a mirror, so faces stay outward)
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
  return g.translate(x, 0, 0);
}

export const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);

// A round part along the barrel, from y0 (front, radius r0) to y1 (radius r1)
const tube = (r0, y0, y1, z = 0, seg = 10, r1 = r0, x = 0) =>
  new THREE.CylinderGeometry(r1, r0, y1 - y0, seg).translate(x, (y0 + y1) / 2, z);

// A turned part: [y, radius] from front to back
const lathe = (points, z = 0, seg = 14) =>
  new THREE.LatheGeometry(points.map(([y, r]) => new THREE.Vector2(r, y)), seg).translate(0, 0, z);

// A pin or screw head showing on both sides
const pin = (width, y, z, r = 0.006) => new THREE.CylinderGeometry(r, r, width, 6).rotateZ(Math.PI / 2).translate(0, y, z);

// Trigger guard with its trigger, `front` being the forward end
function trigger(steel, front, back, z, drop = 0.045) {
  steel.push(
    paint(slab([[front, z], [back, z], [back, z - drop], [front + 0.012, z - drop], [front, z - drop + 0.012]], 0.014, {
      bevel: 0.002,
      holes: [[[front + 0.007, z - 0.004], [front + 0.007, z - drop + 0.015], [front + 0.016, z - drop + 0.007], [back - 0.006, z - drop + 0.007], [back - 0.006, z - 0.004]]],
    }), DARK),
    paint(slab([[back - 0.034, z], [back - 0.022, z], [back - 0.026, z - 0.018], [back - 0.036, z - 0.031], [back - 0.04, z - 0.028], [back - 0.033, z - 0.016]], 0.007, { bevel: 0 }), CHROME)
  );
}

// The same raked grip for pistol, SMG and rifle, so the hand closes on all of them alike
function pistolGrip(steel, matte, panel, y = 0, z = 0) {
  const at = (pts) => pts.map(([a, b]) => [a + y, b + z]);
  matte.push(
    paint(slab(at([[-0.022, 0], [0.04, 0], [0.052, -0.016], [0.066, -0.106], [0.058, -0.114], [0, -0.11], [-0.008, -0.092], [-0.006, -0.08], [-0.012, -0.066], [-0.012, -0.05], [-0.016, -0.038]]), 0.034, { bevel: 0.007 }), POLYMER),
    paint(slab(at([[-0.006, -0.016], [0.034, -0.014], [0.042, -0.026], [0.052, -0.094], [0.008, -0.096], [0, -0.05]]), 0.041, { bevel: 0.003 }), panel, 'grip')
  );
  steel.push(
    paint(slab(at([[-0.004, -0.108], [0.066, -0.108], [0.064, -0.122], [-0.001, -0.122]]), 0.038), DARK, 'metal', 0.6),
    paint(pin(0.044, 0.012 + y, -0.032 + z, 0.0055), CHROME),
    paint(pin(0.044, 0.028 + y, -0.078 + z, 0.0055), CHROME)
  );
}

const BUILD = {
  pistol(steel, matte) {
    steel.push(
      // Slide, frame and barrel
      paint(slab([[-0.228, 0.014], [0.046, 0.014], [0.046, 0.052], [0.032, 0.064], [-0.216, 0.064], [-0.228, 0.05]], 0.044), STEEL, 'metal', 0.9),
      paint(slab([[-0.214, -0.002], [-0.2, -0.014], [-0.02, -0.014], [0.036, -0.012], [0.06, 0.004], [0.05, 0.013], [-0.214, 0.013]], 0.038), DARK, 'metal', 0.6),
      paint(tube(0.012, -0.244, -0.225, 0.04), CHROME),
      paint(tube(0.0065, -0.246, -0.242, 0.04, 8), BORE),
      paint(tube(0.007, -0.232, -0.212, 0.012, 8), DARK),
      // Ejection port, hammer, sights, slide stop
      paint(box(0.046, 0.056, 0.018, 0, -0.088, 0.052), BORE),
      paint(box(0.047, 0.05, 0.007, 0, -0.085, 0.049), CHROME),
      paint(slab([[0.046, 0.034], [0.062, 0.05], [0.064, 0.064], [0.054, 0.062], [0.046, 0.05]], 0.012), DARK),
      paint(box(0.008, 0.016, 0.014, 0, -0.205, 0.07), BLACK),
      paint(box(0.009, 0.012, 0.014, -0.013, 0.026, 0.07), BLACK),
      paint(box(0.009, 0.012, 0.014, 0.013, 0.026, 0.07), BLACK),
      paint(box(0.044, 0.04, 0.007, 0, -0.07, 0.006), CHROME),
      paint(pin(0.047, -0.062, 0.004), CHROME),
      paint(pin(0.047, -0.14, 0.001, 0.0045), CHROME)
    );
    for (let i = 0; i < 5; i++) steel.push(paint(box(0.047, 0.0032, 0.036, 0, -0.006 + i * 0.009, 0.038, 0.25), BLACK));
    matte.push(paint(box(0.002, 0.006, 0.006, 0, -0.2, 0.074), '#ff7a3d'));
    trigger(steel, -0.098, -0.014, -0.012);
    pistolGrip(steel, matte, WOOD_DARK, 0, -0.006);
  },

  smg(steel, matte) {
    steel.push(
      // Stamped receiver with a raised top cover
      paint(slab([[-0.265, 0.004], [0.05, 0.004], [0.062, 0.018], [0.062, 0.068], [0.048, 0.08], [-0.25, 0.08], [-0.265, 0.064]], 0.062, { bevel: 0.007 }), STEEL, 'metal', 0.9),
      paint(box(0.04, 0.27, 0.012, 0, -0.1, 0.084), DARK, 'metal'),
      paint(tube(0.012, -0.135, -0.105, 0.098, 8), CHROME),
      paint(box(0.014, 0.014, 0.014, 0, -0.12, 0.09), DARK),
      // Barrel nut, perforated shroud and muzzle
      paint(tube(0.028, -0.285, -0.263, 0.042, 10), CHROME),
      paint(tube(0.022, -0.375, -0.283, 0.042, 12), DARK, 'metal'),
      paint(tube(0.0135, -0.43, -0.372, 0.042), CHROME),
      paint(tube(0.008, -0.433, -0.428, 0.042, 8), BORE),
      // Ejection port and sights
      paint(box(0.064, 0.085, 0.028, 0, -0.135, 0.055), BORE),
      paint(box(0.065, 0.075, 0.01, 0, -0.13, 0.05), CHROME),
      paint(slab([[-0.252, 0.082], [-0.232, 0.082], [-0.236, 0.112], [-0.247, 0.112]], 0.008, { x: -0.012 }), BLACK),
      paint(slab([[-0.252, 0.082], [-0.232, 0.082], [-0.236, 0.112], [-0.247, 0.112]], 0.008, { x: 0.012 }), BLACK),
      paint(box(0.005, 0.006, 0.022, 0, -0.242, 0.097), BRASS),
      paint(box(0.036, 0.014, 0.022, 0, 0.038, 0.097), BLACK),
      // Magazine through the grip
      paint(slab([[-0.002, -0.11], [0.044, -0.11], [0.05, -0.218], [0.006, -0.22]], 0.024, { bevel: 0.003 }), DARK, 'metal', 0.8),
      paint(slab([[-0.004, -0.214], [0.058, -0.212], [0.058, -0.232], [-0.002, -0.234]], 0.032), BLACK),
      // Folded wire stock
      paint(tube(0.0055, 0.055, 0.15, 0.064, 6, 0.0055, -0.024), CHROME),
      paint(tube(0.0055, 0.055, 0.15, 0.064, 6, 0.0055, 0.024), CHROME),
      paint(slab([[0.142, 0.004], [0.158, 0.004], [0.158, 0.076], [0.142, 0.076]], 0.062), DARK, 'metal', 0.5),
      paint(pin(0.066, -0.24, 0.024), CHROME),
      paint(pin(0.066, -0.035, 0.024), CHROME),
      paint(pin(0.066, 0.035, 0.05), CHROME)
    );
    for (let i = 0; i < 3; i++) {
      steel.push(paint(box(0.046, 0.012, 0.012, 0, -0.355 + i * 0.026, 0.042), BORE), paint(box(0.012, 0.012, 0.046, 0, -0.342 + i * 0.026, 0.042), BORE));
      matte.push(paint(box(0.027, 0.005, 0.006, 0, 0.022, -0.14 - i * 0.022), BRASS));
    }
    // A painted racing stripe, very much of its year
    matte.push(paint(box(0.064, 0.19, 0.007, 0, -0.14, 0.022), '#26d3e6'), paint(box(0.064, 0.19, 0.004, 0, -0.14, 0.031), '#ff3f93'));
    trigger(steel, -0.092, -0.014, 0.006, 0.05);
    pistolGrip(steel, matte, POLYMER, 0, 0.006);
  },

  shotgun(steel, matte) {
    steel.push(
      paint(slab([[-0.222, 0.004], [0.022, 0.002], [0.022, 0.066], [-0.004, 0.084], [-0.196, 0.086], [-0.222, 0.072]], 0.05, { bevel: 0.007 }), STEEL, 'metal', 0.9),
      paint(box(0.052, 0.09, 0.03, 0, -0.11, 0.058), BORE),
      paint(box(0.053, 0.072, 0.02, 0, -0.103, 0.056), CHROME),
      paint(box(0.03, 0.09, 0.006, 0, -0.14, 0.003), BORE),
      // Barrel with its rib, magazine tube, cap and band
      paint(tube(0.0175, -0.756, -0.218, 0.064, 12), CHROME, 'metal'),
      paint(tube(0.0115, -0.76, -0.754, 0.064, 10), BORE),
      paint(box(0.008, 0.52, 0.006, 0, -0.485, 0.083), DARK),
      paint(tube(0.0145, -0.65, -0.215, 0.028), CHROME, 'metal'),
      paint(tube(0.0175, -0.682, -0.645, 0.028), DARK),
      paint(tube(0.008, -0.694, -0.68, 0.028, 8), CHROME),
      paint(slab([[-0.628, 0.01], [-0.6, 0.01], [-0.6, 0.084], [-0.628, 0.084]], 0.042), DARK, 'metal', 0.6),
      paint(box(0.005, 0.2, 0.008, -0.022, -0.3, 0.036), DARK),
      paint(box(0.005, 0.2, 0.008, 0.022, -0.3, 0.036), DARK),
      paint(new THREE.SphereGeometry(0.0075, 8, 5).translate(0, -0.738, 0.09), BRASS),
      paint(pin(0.054, -0.02, 0.022), CHROME),
      paint(pin(0.054, -0.17, 0.02), CHROME),
      paint(pin(0.046, -0.614, 0.064, 0.0045), CHROME),
      paint(slab([[0.33, -0.112], [0.35, -0.11], [0.348, 0.012], [0.328, 0.01]], 0.046), BLACK),
      paint(pin(0.049, 0.285, -0.055, 0.008), BRASS)
    );
    // Ribbed wooden pump, reaching back to where the supporting hand sits
    const ribs = [[-0.44, 0.019]];
    for (let i = 0; i < 6; i++) {
      const y = -0.428 + i * 0.033;
      ribs.push([y, 0.0265], [y + 0.019, 0.0265], [y + 0.023, 0.0215], [y + 0.029, 0.0215]);
    }
    ribs.push([-0.224, 0.019]);
    matte.push(
      paint(lathe(ribs, 0.029, 12), WOOD, 'wood'),
      // Stock and wrist in one piece of walnut
      paint(slab([[0.018, 0.064], [0.07, 0.04], [0.13, 0.026], [0.33, 0.012], [0.332, -0.11], [0.26, -0.092], [0.15, -0.046], [0.085, -0.044], [0.018, 0.002]], 0.044, { bevel: 0.01 }), WOOD, 'wood', 0.25)
    );
    trigger(steel, -0.066, 0.016, 0.004);
  },

  rpg(steel, matte) {
    const Z = 0.135;
    const OLIVE = '#5d6b42';
    steel.push(
      paint(tube(0.036, -0.44, 0.52, Z, 14), OLIVE, 'metal'),
      paint(tube(0.043, -0.452, -0.41, Z, 14), DARK),
      paint(tube(0.047, -0.008, 0.016, Z, 12), DARK),
      paint(tube(0.047, 0.298, 0.322, Z, 12), DARK),
      paint(tube(0.041, 0.43, 0.445, Z, 12), DARK),
      paint(lathe([[0.5, 0.036], [0.54, 0.044], [0.58, 0.034], [0.65, 0.056], [0.722, 0.074], [0.73, 0.066], [0.722, 0.058]], Z), OLIVE, 'metal'),
      paint(tube(0.057, 0.705, 0.72, Z, 12), BORE),
      paint(box(0.042, 0.13, 0.044, 0, -0.045, 0.1), DARK, 'metal'),
      // Flip-up iron sights
      paint(slab([[-0.385, Z + 0.03], [-0.355, Z + 0.03], [-0.366, Z + 0.096], [-0.376, Z + 0.096]], 0.008), BLACK),
      paint(slab([[0.03, Z + 0.032], [0.052, Z + 0.032], [0.052, Z + 0.09], [0.03, Z + 0.09]], 0.026, { holes: [[[0.036, Z + 0.052], [0.046, Z + 0.052], [0.046, Z + 0.078], [0.036, Z + 0.078]]], bevel: 0.002 }), BLACK),
      // Side optic on its bracket
      paint(box(0.012, 0.05, 0.022, -0.038, -0.03, Z + 0.018), DARK),
      paint(slab([[-0.085, Z + 0.012], [0.03, Z + 0.012], [0.03, Z + 0.062], [-0.06, Z + 0.062], [-0.085, Z + 0.044]], 0.028, { x: -0.058 }), DARK, 'metal', 0.6),
      paint(tube(0.014, 0.028, 0.058, Z + 0.037, 10, 0.017, -0.058), BLACK),
      paint(tube(0.012, -0.09, -0.083, Z + 0.033, 10, 0.012, -0.058), '#9fe8ff'),
      paint(pin(0.084, -0.35, Z), CHROME),
      paint(pin(0.098, 0.16, Z, 0.005), CHROME),
      paint(pin(0.048, -0.09, 0.1), CHROME),
      paint(pin(0.048, 0.0, 0.1), CHROME),
      // Rocket
      paint(lathe([[-0.822, 0.002], [-0.806, 0.012], [-0.775, 0.017]], Z, 12), CHROME)
    );
    matte.push(
      paint(lathe([[-0.775, 0.017], [-0.73, 0.024], [-0.635, 0.064], [-0.585, 0.066], [-0.515, 0.042], [-0.45, 0.026], [-0.44, 0.02]], Z, 16), '#4f6b34', 'metal'),
      paint(tube(0.0668, -0.618, -0.592, Z, 16), BRASS),
      paint(tube(0.028, -0.475, -0.458, Z, 12), '#c8402e'),
      // Wooden heat shield
      paint(lathe([[0.016, 0.04], [0.03, 0.048], [0.16, 0.045], [0.29, 0.048], [0.298, 0.04]], Z, 14), WOOD, 'wood'),
      paint(slab([[-0.064, 0.086], [-0.012, 0.086], [-0.002, 0.066], [0.006, -0.02], [-0.04, -0.026], [-0.048, 0.04]], 0.034, { bevel: 0.007 }), WOOD_DARK, 'grip'),
      // the second grip is out in front, under the supporting hand
      paint(slab([[-0.19, 0.102], [-0.144, 0.102], [-0.14, 0.07], [-0.148, -0.004], [-0.186, 0.002]], 0.034, { bevel: 0.007 }), WOOD_DARK, 'grip'),
      paint(box(0.052, 0.09, 0.012, 0, 0.4, Z - 0.038), POLYMER)
    );
    trigger(steel, -0.105, -0.038, 0.08, 0.036);
  },

  sniper(steel, matte) {
    const S = 0.132;
    steel.push(
      paint(slab([[-0.2, 0.008], [0.052, 0.008], [0.062, 0.028], [0.062, 0.076], [0.046, 0.09], [-0.2, 0.09]], 0.05, { bevel: 0.007 }), STEEL, 'metal', 0.8),
      paint(box(0.052, 0.085, 0.024, 0, -0.085, 0.062), BORE),
      paint(tube(0.0085, -0.11, -0.05, 0.062, 8, 0.0085, 0.022), CHROME),
      paint(new THREE.SphereGeometry(0.012, 8, 5).translate(0.048, -0.045, 0.05), CHROME),
      paint(tube(0.012, -0.925, -0.48, 0.068, 12), DARK, 'metal'),
      paint(tube(0.0155, -0.62, -0.48, 0.068, 12), STEEL),
      // Muzzle brake
      paint(tube(0.019, -0.989, -0.918, 0.068, 10), CHROME),
      paint(tube(0.009, -0.992, -0.988, 0.068, 8), BORE),
      paint(box(0.042, 0.011, 0.012, 0, -0.97, 0.068), BORE),
      paint(box(0.042, 0.011, 0.012, 0, -0.945, 0.068), BORE),
      // Scope on two rings, with its turrets
      paint(lathe([[-0.312, 0.024], [-0.308, 0.03], [-0.262, 0.029], [-0.232, 0.018], [-0.03, 0.018], [-0.008, 0.026], [0.038, 0.027], [0.044, 0.022]], S, 14), BLACK, 'metal'),
      paint(tube(0.0245, -0.314, -0.31, S, 12), '#7fe9ff'),
      paint(tube(0.022, 0.043, 0.047, S, 12), '#b58cff'),
      paint(box(0.026, 0.022, 0.05, 0, -0.21, 0.104), DARK),
      paint(box(0.026, 0.022, 0.05, 0, -0.045, 0.104), DARK),
      paint(tube(0.022, -0.221, -0.199, S, 12), DARK),
      paint(tube(0.022, -0.056, -0.034, S, 12), DARK),
      paint(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 10).rotateX(Math.PI / 2).translate(0, -0.125, S + 0.024), DARK),
      paint(pin(0.056, -0.125, S, 0.011), DARK),
      // Magazine, folded bipod and pins
      paint(slab([[-0.172, 0.012], [-0.118, 0.012], [-0.112, -0.07], [-0.122, -0.114], [-0.182, -0.104], [-0.17, -0.06]], 0.032), DARK, 'metal', 0.7),
      paint(tube(0.0055, -0.66, -0.47, 0.034, 6, 0.0055, -0.017), CHROME),
      paint(tube(0.0055, -0.66, -0.47, 0.034, 6, 0.0055, 0.017), CHROME),
      paint(box(0.05, 0.024, 0.026, 0, -0.478, 0.042), DARK),
      paint(pin(0.054, -0.18, 0.03), CHROME),
      paint(pin(0.054, 0.025, 0.04), CHROME),
      paint(pin(0.05, -0.45, 0.056), CHROME)
    );
    matte.push(
      paint(slab([[-0.49, 0.042], [-0.46, 0.028], [-0.2, 0.012], [-0.2, 0.084], [-0.49, 0.082]], 0.046, { bevel: 0.01 }), WOOD_DARK, 'wood', 0.3),
      // Skeleton stock with a thumb hole, cheek rest and butt pad
      paint(slab([[0.05, 0.07], [0.33, 0.066], [0.33, -0.045], [0.27, -0.038], [0.16, 0.012], [0.05, 0.016]], 0.042, {
        bevel: 0.009,
        holes: [[[0.14, 0.048], [0.15, 0.032], [0.28, -0.008], [0.296, 0.01], [0.296, 0.046]]],
      }), WOOD_DARK, 'wood', 0.3),
      paint(slab([[0.1, 0.068], [0.245, 0.068], [0.238, 0.09], [0.112, 0.09]], 0.048, { bevel: 0.008 }), POLYMER),
      paint(slab([[0.328, -0.05], [0.35, -0.048], [0.35, 0.072], [0.328, 0.07]], 0.048, { bevel: 0.006 }), BLACK)
    );
    for (let i = 0; i < 4; i++) matte.push(paint(box(0.048, 0.03, 0.009, 0, -0.43 + i * 0.058, 0.066), BORE));
    trigger(steel, -0.098, -0.014, 0.01);
    pistolGrip(steel, matte, POLYMER, 0.008, 0.012);
  },

  bat(steel, matte) {
    const wood = [[-0.08, 0.001], [-0.078, 0.022], [-0.066, 0.026], [-0.054, 0.017], [0.12, 0.0155], [0.3, 0.02], [0.48, 0.031], [0.6, 0.036], [0.71, 0.036], [0.732, 0.028], [0.74, 0.001]];
    matte.push(paint(lathe(wood, 0, 16), '#e0a35c', 'wood'));
    // Wound grip tape, then two bands and a burnt-in oval badge
    const tape = [[-0.052, 0.0168]];
    for (let i = 0; i < 7; i++) tape.push([-0.046 + i * 0.024, 0.0198], [-0.028 + i * 0.024, 0.0188]);
    tape.push([0.126, 0.0158]);
    matte.push(
      paint(lathe(tape, 0, 12), '#c9c2b8', 'grip'),
      paint(tube(0.0172, 0.138, 0.148, 0, 16, 0.0176), '#23232b'),
      paint(tube(0.0262, 0.4, 0.412, 0, 16, 0.027), '#d8455a')
    );
    for (const side of [-1, 1]) {
      matte.push(
        paint(new THREE.CircleGeometry(0.014, 12).scale(1, 3.2, 1).rotateY((side * Math.PI) / 2).translate(side * 0.0366, 0.57, 0), '#6b3a18'),
        paint(new THREE.CircleGeometry(0.008, 10).scale(1, 3.6, 1).rotateY((side * Math.PI) / 2).translate(side * 0.0369, 0.57, 0), '#e0a35c', 'wood')
      );
    }
    steel.push(paint(tube(0.0112, 0.739, 0.743, 0, 12), CHROME));
  },
};

export const WEAPON_IDS = Object.keys(BUILD);

let materials;
const geometries = new Map();

export function weaponGeometries(id) {
  let made = geometries.get(id);
  if (!made) {
    const steel = [];
    const matte = [];
    BUILD[id](steel, matte);
    made = [mergeGeometries(steel), mergeGeometries(matte)];
    geometries.set(id, made);
  }
  return made;
}

export function buildWeapon(id) {
  materials ||= [
    // A little glow of its own, or dark steel turns into a black hole without reflections
    new THREE.MeshStandardMaterial({ vertexColors: true, map: weaponTexture(), metalness: 0.55, roughness: 0.36, emissive: '#10131c' }),
    new THREE.MeshStandardMaterial({ vertexColors: true, map: weaponTexture(), metalness: 0.04, roughness: 0.62 }),
  ];
  const group = new THREE.Group();
  weaponGeometries(id).forEach((geometry, i) => group.add(new THREE.Mesh(geometry, materials[i])));
  group.name = `weapon-${id}`;
  return group;
}
