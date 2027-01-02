import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plantAtlas, TILES, SIZE, SHARP, PAD } from './PlantAtlas.js';

// Collects thousands of small coloured shapes into a few big meshes, one set per map square.
// 'solid' is painted surfaces, 'glass' is windows (some light up at night), 'glow' is neon, 'leaf' is plants.
const CELL = 200;
// Small extras ('near: true') go into smaller squares that are only drawn from close by
const NEAR_CELL = 100;
const NEAR_REACH = 110;
// Leaves have a material of their own, so their squares are larger or every view would cost twice the draw calls
const LEAF_CELL = 300;

function template(geometry, keep = () => true) {
  const g = geometry.index ? geometry : geometry.clone();
  const count = g.attributes.position.count;
  const index = g.index ? Array.from(g.index.array) : Array.from({ length: count }, (_, i) => i);
  const out = { pos: [], nor: [], index: [] };
  const map = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const n = g.attributes.normal;
    if (!keep(n.getX(index[i]), n.getY(index[i]), n.getZ(index[i]))) continue;
    for (let k = 0; k < 3; k++) {
      const v = index[i + k];
      if (!map.has(v)) {
        map.set(v, out.pos.length / 3);
        out.pos.push(g.attributes.position.getX(v), g.attributes.position.getY(v), g.attributes.position.getZ(v));
        out.nor.push(n.getX(v), n.getY(v), n.getZ(v));
      }
      out.index.push(map.get(v));
    }
  }
  return out;
}

function gable() {
  const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, -0.5, -0.5).rotateY(Math.PI / 2);
}

function hip() {
  // Four sloping sides that meet in a short ridge along x
  const a = [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5], [-0.22, 0.5, 0], [0.22, 0.5, 0]];
  const faces = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [2, 1, 5], [0, 3, 4]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap((f) => f.flatMap((i) => a[i])), 3));
  g.computeVertexNormals();
  return g;
}

function blob() {
  // Three gives every triangle its own corners; shared ones are 42 instead of 240 for each of thousands of trees
  let g = new THREE.IcosahedronGeometry(0.5, 1);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g);
  const p = g.attributes.position;
  g.setAttribute('normal', p.clone());
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    g.attributes.normal.setXYZ(i, x * 2, y * 2, z * 2);
    // Uneven like a real treetop
    const bump = 1 + 0.13 * Math.sin(Math.round(x * 100) * 1.7 + Math.round(y * 100) * 2.3 + Math.round(z * 100) * 3.1);
    p.setXYZ(i, x * bump, y * bump, z * bump);
  }
  return g;
}

// Plant shapes are written corner by corner: each corner has its own brightness, and on leaves a place on the plant
// picture (uv) and how far the wind may move it (sway)
function sheet() {
  const out = { pos: [], nor: [], index: [], tone: [] };
  const corner = (p, n, tone, uv, sway = 0) => {
    out.pos.push(p.x, p.y, p.z);
    out.nor.push(n.x, n.y, n.z);
    out.tone.push(tone);
    if (uv) {
      (out.uv ||= []).push(uv[0], uv[1]);
      (out.sway ||= []).push(sway);
    }
    return out.tone.length - 1;
  };
  // A triangle whose front looks along 'facing', lit as if its normal were 'facing' too
  const tri = (a, b, c, facing, ta = 1, tb = ta, tc = ta) => {
    const turned = b.clone().sub(a).cross(c.clone().sub(a)).dot(facing) < 0;
    const i = corner(a, facing, ta);
    const j = corner(b, facing, tb);
    const k = corner(c, facing, tc);
    out.index.push(i, turned ? k : j, turned ? j : k);
  };
  // Two triangles from four corners in a row round the edge, front towards 'facing'
  const quad = (at, facing) => {
    const i = at.map((c) => corner(...c));
    const [a, b, c] = at.map((q) => q[0]);
    const turned = b.clone().sub(a).cross(c.clone().sub(a)).dot(facing) < 0;
    out.index.push(i[0], i[turned ? 2 : 1], i[turned ? 1 : 2], i[0], i[turned ? 3 : 2], i[turned ? 2 : 3]);
  };
  return { out, tri, corner, quad };
}

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
// The i-th of many evenly spread directions, at height y on the unit ball
const spiral = (i, y) => v3(Math.cos(i * 2.39996) * Math.sqrt(1 - y * y), y, Math.sin(i * 2.39996) * Math.sqrt(1 - y * y));

// A place on the plant picture: u and v run 0..1 across one of its tiles
export const uvAt = (tile, u, v) => {
  const [x, y, w, h] = TILES[tile];
  return [(x + PAD + u * (w - PAD * 2)) / SIZE, (y + PAD + v * (h - PAD * 2)) / SIZE];
};

// Three shaded sprays crossed in the middle keep a crown from being see-through. A solid heart showed as a dark
// polygon wherever the sprays in front of it had faded or parted
function heart(to, tile, r, tone) {
  const axes = [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)];
  for (let i = 0; i < 3; i++) {
    const [u, w, face] = [0, 1, 2].map((k) => axes[(i + k) % 3]);
    to.quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const p = u.clone().multiplyScalar(a * r).addScaledVector(w, b * r);
      return [p, p.clone().normalize(), tone, uvAt(tile, (a + 1) / 2, (b + 1) / 2), 0.15];
    }), face);
  }
}

// Pictures of leaf sprays scattered round a dark heart and lit as one soft ball: thick in the middle,
// broken at the edge with sky between, darker underneath
function crown(tile, cards, { reach = 0.33, size = 0.6, core = 0.24, lean = 0.75 } = {}) {
  const to = sheet();
  for (let i = 0; i < cards; i++) {
    const d = spiral(i, 1 - (2 * (i + 0.5)) / cards);
    const at = d.clone().multiplyScalar(reach * (0.8 + (i % 3) * 0.2));
    // mostly facing out, each tipped its own way so that no side of the ball looks flat
    const face = d.clone().addScaledVector(spiral(i * 7 + 3, Math.sin(i * 4.7) * 0.9), lean).normalize();
    const u = v3(0, 1, 0).cross(face);
    if (u.lengthSq() < 0.04) u.set(1, 0, 0);
    u.normalize().applyAxisAngle(face, i * 2.1);
    const w = face.clone().cross(u);
    const half = (size / 2) * (0.84 + ((i * 5) % 4) * 0.11);
    const tone = Math.min(1, 0.8 + d.y * 0.2 + (i % 3) * 0.035);
    to.quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const p = at.clone().addScaledVector(u, a * half).addScaledVector(w, b * half);
      const out = p.length();
      return [p, p.clone().normalize(), tone * Math.min(1, 0.55 + out), uvAt(tile, (a + 1) / 2, (b + 1) / 2), Math.min(1, out * 1.6)];
    }), face);
  }
  if (core) heart(to, tile, core * 1.35, 0.6);
  return to.out;
}

// A rosette of sprays springing up and out of one spot: the sprouting top of hedges, pots and buckets
function tuft(cards) {
  const to = sheet();
  for (let i = 0; i < cards; i++) {
    const a = (i / cards) * Math.PI * 2 + 0.4;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const side = v3(-out.z, 0, out.x).multiplyScalar(0.33);
    const up = out.clone().multiplyScalar(0.36).setY(0.62); // one leaning card
    const base = out.clone().multiplyScalar(-0.06).setY(-0.26);
    const facing = out.clone().setY(0.7).normalize();
    to.quad([[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([e, k]) => {
      const p = base.clone().addScaledVector(side, e).addScaledVector(up, k);
      return [p, p.clone().setY(p.y + 0.2).normalize(), k ? 1 : 0.62, uvAt('small', (e + 1) / 2, 1 - k), k];
    }), facing);
  }
  return to.out;
}

// One metre-and-a-bit of clipped hedge: leafy faces with rounded shoulders, sprays breaking the top
function hedge() {
  const to = sheet();
  const n = (x, y, z) => v3(x, y, z).normalize();
  // the cross section from the front foot over the top to the back foot: [y, z, brightness, place on the picture]
  const rim = [[-0.5, 0.5, 0.52, 0.95], [0.14, 0.5, 0.86, 0.54], [0.5, 0.22, 1, 0.3], [0.5, -0.22, 1, 0.05]];
  rim.push([0.14, -0.5, 0.8, 0.3], [-0.5, -0.5, 0.52, 0.71]);
  // one end is fuller and taller than the other: pieces turned about in a row then swell and dip like a living hedge
  const full = (x) => 0.99 + x * 0.17;
  const at = (x, i, u, v) => {
    const [y, z, tone] = rim[i];
    return [v3(x, (y + 0.5) * full(x) - 0.5, z * full(x)), n(x * 0.7, y + 0.25, z * 1.4), tone, uvAt('dense', u, v), y > 0 ? 0.15 : 0];
  };
  for (let i = 0; i + 1 < rim.length; i++) {
    const out = n(0, rim[i][0] + rim[i + 1][0], rim[i][1] + rim[i + 1][1]);
    to.quad([at(-0.5, i, 0.05, rim[i][3]), at(0.5, i, 0.95, rim[i][3]), at(0.5, i + 1, 0.95, rim[i + 1][3]), at(-0.5, i + 1, 0.05, rim[i + 1][3])], out);
  }
  for (const x of [-0.5, 0.5]) {
    for (const four of [[0, 1, 4, 5], [1, 2, 3, 4]]) to.quad(four.map((i) => at(x, i, rim[i][1] * 0.9 + 0.5, rim[i][3])), v3(x, 0, 0));
  }
  // loose growth, most of it along the two top edges, or a clipped hedge reads as a painted box. Low, wide and
  // overlapping: taller sprigs stood on it like a row of little balls
  [0.3, -0.3, 0.08, -0.34, 0.34, -0.12].forEach((z, i) => {
    const x = -0.3 + i * 0.12;
    const turn = Math.sin(i * 2.3) * 0.5;
    const u = v3(Math.cos(turn) * 0.34, 0, Math.sin(turn) * 0.34);
    const foot = full(x) * (1 - Math.abs(z) * 0.6) - 0.58;
    to.quad([[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([e, k]) => [
      v3(x + u.x * e, foot + k * (0.15 + (i % 3) * 0.03), z + u.z * e + k * z * 0.25), n(x, 0.7, z), 0.8 + k * 0.2, uvAt('small', (e + 1) / 2, 0.85 - k * 0.7), k * 0.5,
    ]), v3(-u.z, 0, u.x));
  });
  return to.out;
}

// One flat spray facing +z, for ivy and creepers lying on a wall
function spray() {
  const to = sheet();
  to.quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [v3(x / 2, y / 2, 0), v3(x * 0.3, y * 0.3 + 0.2, 1).normalize(), 1, uvAt('broad', (x + 1) / 2, (1 - y) / 2), 0.15]), v3(0, 0, 1));
  return to.out;
}

// Blades of an agave: stiff, pointed, folded, paler towards the tip
function agave(blades) {
  const to = sheet();
  for (let i = 0; i < blades; i++) {
    const a = i * 2.39996;
    const up = 0.25 + (i / blades) * 0.75;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const side = v3(-out.z, 0, out.x).multiplyScalar(0.13);
    const mid = out.clone().multiplyScalar(0.24 * (1.25 - up)).setY(0.3 * up);
    const tip = out.clone().multiplyScalar(0.55 * (1.3 - up)).setY(0.7 * up + 0.08);
    const facing = out.clone().multiplyScalar(-up).setY(1.2 - up).normalize();
    // two halves folded up from a sunk rib, one in the light and one out of it
    const rib = mid.clone().setY(mid.y - 0.03);
    for (const [e, tone] of [[1, 0.72], [-1, 1]]) {
      const lit = facing.clone().addScaledVector(side, -e * 4).normalize();
      // only the pale rib of the frond picture: a plain, waxy skin
      const c = (p, t, u) => [p, lit, t * tone, uvAt('frond', u, 0.5 + e * 0.005), 0];
      to.quad([c(v3(0, 0, 0), 0.55, 0.1), c(mid.clone().addScaledVector(side, e).setY(mid.y + 0.02), 0.95, 0.45), c(tip, 1, 0.85), c(rib, 0.8, 0.45)], lit);
    }
  }
  return to.out;
}

// A wing along +x, one unit long, chord along z, with a dark tip
function wing() {
  const { out, tri } = sheet();
  const up = v3(0, 1, 0);
  const [a, b] = [v3(0, 0, -0.45), v3(0, 0, 0.55)]; // at the body
  const [c, d] = [v3(0.45, 0.03, -0.5), v3(0.5, 0.02, 0.4)]; // wrist
  const [e, f] = [v3(0.74, 0.02, -0.3), v3(0.76, 0.01, 0.3)];
  tri(a, c, d, up);
  tri(a, d, b, up);
  tri(c, e, f, up);
  tri(c, f, d, up);
  tri(e, v3(1, 0, 0.14), f, up, 0.2);
  return out;
}

// A smooth teardrop along x, round at +x and pointed at -x: folded wings, tails, ears
function drop() {
  const { out, corner } = sheet();
  const ring = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ring.push(corner(v3(0.14, Math.sin(a) * 0.5, Math.cos(a) * 0.5), v3(0.1, Math.sin(a), Math.cos(a)).normalize(), 1));
  }
  const nose = corner(v3(0.5, 0, 0), v3(1, 0, 0), 1);
  const tail = corner(v3(-0.5, 0, 0), v3(-1, 0, 0), 0.72);
  for (let i = 0; i < 6; i++) out.index.push(nose, ring[(i + 1) % 6], ring[i], tail, ring[i], ring[(i + 1) % 6]);
  return out;
}

// A smooth ball for animals' bodies and heads; the blob's twin without the bumps
function egg() {
  let g = new THREE.IcosahedronGeometry(0.5, 1);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g);
  g.setAttribute('normal', g.attributes.position.clone());
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 2, n.getY(i) * 2, n.getZ(i) * 2);
  return g;
}

// A leaf along +x, one unit long, arched along its rib and folded down to both sides
function blade(tile, parts, { lift, droop, half, fold, tones = [0.8, 1] }) {
  const to = sheet();
  const rib = (t) => v3(t, lift * Math.sin(t * 2.6) - droop * t * t, 0);
  for (let i = 0; i < parts; i++) {
    for (const e of [-1, 1]) {
      const n = v3(0.1, 1, e * fold * 2).normalize();
      const at = (t, across) => [
        rib(t).add(v3(0, -across * fold * half, e * across * half)), n,
        tones[0] + (tones[1] - tones[0]) * Math.max(t, across), uvAt(tile, t, 0.5 + e * across * 0.5), t * t * (0.7 + across * 0.3),
      ];
      const [t, u] = [i / parts, (i + 1) / parts];
      to.quad([at(t, 0), at(u, 0), at(u, 1), at(t, 1)], n);
    }
  }
  return to.out;
}

// Open tube from y -0.5 to 0.5, striped from face to face like bark
function trunk(sides, top) {
  const { out, corner } = sheet();
  for (let i = 0; i < sides; i++) {
    const tone = [1, 0.64, 0.86][i % 3];
    const [p, q] = [i, i + 1].map((k) => (k / sides) * Math.PI * 2);
    const ring = (a, y, r) => corner(v3(Math.sin(a) * r, y, Math.cos(a) * r), v3(Math.sin(a), 0, Math.cos(a)), y < 0 ? tone * 0.82 : tone);
    const [a, b, c, d] = [ring(p, -0.5, 0.5), ring(q, -0.5, 0.5), ring(q, 0.5, top), ring(p, 0.5, top)];
    out.index.push(a, b, c, a, c, d);
  }
  return out;
}

// A barked stem from y -0.5 to 0.5 through rings of [height, radius]; 'roots' spreads the lowest ring into buttresses
function stem(sides, rings, { roots = 0, bend = 0 } = {}) {
  const to = sheet();
  const at = (i, j) => {
    const a = (i / sides) * Math.PI * 2;
    const [y, r] = rings[j];
    const wide = j === 0 && roots ? r * (i % 2 ? 1 + roots : 1) : r * (1 + 0.07 * Math.sin(i % sides * 2.7 + j * 3.1));
    const t = y + 0.5;
    return [
      v3(Math.sin(a) * wide + bend * t * t, y, Math.cos(a) * wide), v3(Math.sin(a), 0, Math.cos(a)),
      j === 0 ? 0.62 : 1, uvAt('bark', i / sides, 1 - t), 0,
    ];
  };
  for (let j = 0; j + 1 < rings.length; j++) {
    for (let i = 0; i < sides; i++) {
      const n = v3(Math.sin(((i + 0.5) / sides) * Math.PI * 2), 0, Math.cos(((i + 0.5) / sides) * Math.PI * 2));
      to.quad([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], n);
    }
  }
  return to.out;
}

// A palm trunk: short collars that flare upwards, each a leaf scar. 'bend' curves the top aside, in thicknesses
export const PALM_BEND = 1.5; // of the leaning kind
function palmTrunk(bend = 0, sides = 6, rings = 7, waist = 0.47) {
  const to = sheet();
  for (let j = 0; j < rings; j++) {
    const lean = 1 - (j * 0.315) / rings;
    for (let i = 0; i < sides; i++) {
      const [p, q] = [i, i + 1].map((k) => (k / sides) * Math.PI * 2);
      const ring = (a, up, r, tone, u) => {
        const t = (j + up) / rings;
        return [v3(Math.sin(a) * r + bend * t * t, -0.5 + t, Math.cos(a) * r), v3(Math.sin(a), 0, Math.cos(a)), tone, uvAt('bark', u, 1 - t), 0];
      };
      const foot = j === 0 ? 1.45 : 1;
      to.quad([ring(p, 0, waist * lean * foot, 0.8, i / sides), ring(q, 0, waist * lean * foot, 0.8, (i + 1) / sides), ring(q, 1, 0.53 * lean, 1, (i + 1) / sides), ring(p, 1, 0.53 * lean, 1, i / sides)], v3(Math.sin((p + q) / 2), 0, Math.cos((p + q) / 2)));
    }
  }
  return to.out;
}

// A single big flower lying open, cupped
function blossom() {
  const to = sheet();
  const at = (x, z) => [v3(x, (Math.abs(x) + Math.abs(z)) * 0.14, z), v3(x, 1, z).normalize(), 1, uvAt('flower', x + 0.5, z + 0.5), 0.6];
  to.quad([at(-0.5, -0.5), at(0.5, -0.5), at(0.5, 0.5), at(-0.5, 0.5)], v3(0, 1, 0));
  return to.out;
}

// A husk on the bark picture, so it can share a palm's mesh
function coconut() {
  const to = sheet();
  const tips = [v3(0.5, 0, 0), v3(-0.5, 0, 0), v3(0, 0.5, 0), v3(0, -0.5, 0), v3(0, 0, 0.5), v3(0, 0, -0.5)];
  for (const x of [0, 1]) {
    for (const y of [2, 3]) {
      for (const z of [4, 5]) {
        const out = tips[x].clone().add(tips[y]).add(tips[z]);
        const turned = tips[y].clone().sub(tips[x]).cross(tips[z].clone().sub(tips[x])).dot(out) < 0;
        const [a, b, c] = [x, y, z].map((i) => to.corner(tips[i], tips[i].clone().normalize(), i === 3 ? 0.6 : 1, uvAt('bark', 0.5, 0.5), 0));
        to.out.index.push(a, turned ? c : b, turned ? b : c);
      }
    }
  }
  return to.out;
}

// Five petals in a shallow cup
function bloom() {
  const { out, tri } = sheet();
  const at = (a, r, y) => v3(Math.sin(a) * r, y, Math.cos(a) * r);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    tri(v3(0, 0, 0), at(a - 0.55, 0.5, 0.22), at(a + 0.55, 0.5, 0.22), v3(0, 1, 0), 0.62, 1, 0.9);
  }
  return out;
}

// Plants are lit from all round by their noisy tufts (see the city material)
const LEAFY = new Set(['blob']);

export const SHAPES = {
  clump: crown('broad', 11, { size: 0.68 }),
  shrub: crown('small', 9, { size: 0.67, core: 0.28 }),
  flowering: crown('bloom', 11, { size: 0.66, core: 0.22 }),
  bracts: crown('bract', 17, { size: 0.52, core: 0.26 }),
  needles: crown('needle', 13, { size: 0.64, core: 0.22 }),
  tuft: tuft(4),
  hedge: hedge(),
  agave: agave(17),
  spray: spray(),
  bole: stem(5, [[-0.5, 0.66], [-0.42, 0.5], [0, 0.4], [0.5, 0.22]], { roots: 0.6 }),
  branch: stem(3, [[-0.5, 0.5], [0.5, 0.24]]),
  wing: wing(),
  drop: drop(),
  egg: template(egg()),
  tyre: template(new THREE.TorusGeometry(0.44, 0.06, 3, 14).deleteAttribute('uv')), // a wheel you can see through
  frond: blade('frond', 3, { lift: 0.4, droop: 0.66, half: 0.5, fold: 0.45 }),
  paddle: blade('banana', 3, { lift: 0.34, droop: 0.36, half: 0.5, fold: 0.22 }),
  fanleaf: blade('fan', 2, { lift: 0.16, droop: 0.4, half: 0.55, fold: -0.18, tones: [0.7, 1] }),
  trunk: trunk(6, 0.34),
  stick: trunk(4, 0.34),
  palmTrunk: palmTrunk(),
  leanTrunk: palmTrunk(PALM_BEND),
  tallTrunk: palmTrunk(PALM_BEND, 8, 11, 0.49), // the avenue palms
  plume: blade('frond', 4, { lift: 0.42, droop: 0.68, half: 0.5, fold: 0.45 }),
  coco: coconut(),
  flower: blossom(),
  bloom: bloom(),
  nut: template(new THREE.OctahedronGeometry(0.5).deleteAttribute('uv')),
  box: template(new THREE.BoxGeometry(1, 1, 1), (x, y) => y > -0.5), // stands on something, so no underside
  slab: template(new THREE.BoxGeometry(1, 1, 1)),
  pane: template(new THREE.PlaneGeometry(1, 1)),
  floor: template(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
  disc: template(new THREE.CircleGeometry(0.5, 28).rotateX(-Math.PI / 2)),
  cyl: template(new THREE.CylinderGeometry(0.5, 0.5, 1, 14)),
  post: template(new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true)),
  taper: template(new THREE.CylinderGeometry(0.28, 0.5, 1, 12)),
  cone: template(new THREE.ConeGeometry(0.5, 1, 14)),
  dome: template(new THREE.SphereGeometry(0.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
  ball: template(new THREE.SphereGeometry(0.5, 12, 8)),
  ring: template(new THREE.TorusGeometry(0.5, 0.02, 5, 40)),
  gable: template(gable()),
  hip: template(hip()),
  blob: template(blob()),
};

class Bucket {
  constructor(leafy) {
    if (leafy) this.uv = new Uint16Array(2 * 1024);
    this.verts = 0;
    this.count = 0;
    this.parts = []; // [tier, indices] of every shape, for drawing less of it far away
    this.pos = new Float32Array(3 * 1024);
    this.nor = new Int8Array(4 * 1024);
    this.col = new Uint8ClampedArray(4 * 1024);
    this.index = new Uint32Array(3 * 1024);
  }

  reserve(verts, indices) {
    if ((this.verts + verts) * 3 <= this.pos.length && this.count + indices <= this.index.length) return;
    const grow = (a, need) => {
      if (need <= a.length) return a;
      const b = new a.constructor(Math.max(need, a.length * 2));
      b.set(a);
      return b;
    };
    this.pos = grow(this.pos, (this.verts + verts) * 3);
    this.nor = grow(this.nor, (this.verts + verts) * 4);
    this.col = grow(this.col, (this.verts + verts) * 4);
    this.index = grow(this.index, this.count + indices);
    if (this.uv) this.uv = grow(this.uv, (this.verts + verts) * 2);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.verts * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.verts * 4), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.verts * 4), 4, true));
    if (this.uv) g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, this.verts * 2), 2, true));
    // Big shapes go first, so that a far mesh only has to be drawn up to where they end
    const index = new (this.verts > 65535 ? Uint32Array : Uint16Array)(this.count);
    const ends = [];
    let done = 0;
    for (let tier = TIERS.length; tier >= 0; tier--) {
      let from = 0;
      for (const [t, n] of this.parts) {
        if (t === tier) {
          index.set(this.index.subarray(from, from + n), done);
          done += n;
        }
        from += n;
      }
      if (tier) ends[tier - 1] = done;
    }
    if (this.parts.length) g.userData.ends = ends;
    else index.set(this.index.subarray(0, this.count)); // close-range shapes are never thinned out
    g.setIndex(new THREE.BufferAttribute(index, 1));
    if (!this.packed) g.computeBoundingSphere();
    // The city never changes, so once the graphics card has it the copy in memory is let go (about 250 MB);
    // cardLoss.js makes it again should the card lose it
    g.userData.letGo = true;
    for (const part of [...Object.values(g.attributes), g.index]) part.onUpload(function drop() { this.array = null; });
    return g;
  }
}

// The small things of a map square as a list of what to draw: about a tenth of the memory of their corners.
// The corners are made when somebody comes near (see hideTinyMeshes) and let go when they have left
const FIELDS = 14;
const shapeList = [];
const colorList = [];
const numberIn = (list, o) => (o.number ??= list.push(o) - 1);
// A shape's own bounding box: its middle, then half its size
const boxOf = (shape) => {
  if (!shape.bounds) {
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < shape.pos.length; i++) {
      low[i % 3] = Math.min(low[i % 3], shape.pos[i]);
      high[i % 3] = Math.max(high[i % 3], shape.pos[i]);
    }
    shape.bounds = [...low.map((v, i) => (v + high[i]) / 2), ...low.map((v, i) => (high[i] - v) / 2)];
  }
  return shape.bounds;
};
// The box of a shape once placed by _m, as middle and half size again
const _placed = new Float64Array(6);
const placedBox = (shape) => {
  const b = boxOf(shape);
  const m = _m.elements;
  for (let i = 0; i < 3; i++) {
    _placed[i] = m[i] * b[0] + m[i + 4] * b[1] + m[i + 8] * b[2] + m[i + 12];
    _placed[i + 3] = Math.abs(m[i]) * b[3] + Math.abs(m[i + 4]) * b[4] + Math.abs(m[i + 8]) * b[5];
  }
  return _placed;
};
const scratch = [new Bucket(false), new Bucket(true)];
for (const b of scratch) b.packed = true;
const NOTHING = Object.fromEntries([['position', 3, Float32Array], ['normal', 4, Int8Array], ['color', 4, Uint8ClampedArray], ['uv', 2, Uint16Array]]
  .map(([name, size, Kind]) => [name, new THREE.BufferAttribute(new Kind(size * 3), size, name !== 'position')]));

class Packed {
  constructor(kind) {
    this.kind = kind;
    this.rows = new Float32Array(FIELDS * 16);
    this.length = 0;
  }

  push(row) {
    if (this.length === this.rows.length) {
      const more = new Float32Array(this.length * 2);
      more.set(this.rows);
      this.rows = more;
    }
    this.rows.set(row, this.length);
    this.length += FIELDS;
  }

  // bare: corners only; top: leave out shapes that stay above this height
  fill(bare = false, top = Infinity, wanted = null) {
    const b = scratch[this.kind === 'leaf' ? 1 : 0];
    b.verts = b.count = 0;
    const r = this.rows;
    for (let i = 0; i < this.length; i += FIELDS) {
      const shape = shapeList[r[i]];
      place(r[i + 1], r[i + 2], r[i + 3], r[i + 4], r[i + 5], r[i + 6], r[i + 7], r[i + 8], r[i + 9]);
      if (bare) {
        const [x, y, z, hx, hy, hz] = placedBox(shape);
        if (y - hy > top || (wanted && !wanted(x - hx, x + hx, z - hz, z + hz))) continue;
      }
      write(b, shape, r[i + 7], r[i + 8], r[i + 9], colorList[r[i + 10]], this.kind, r[i + 11], r[i + 12], r[i + 13] % 2 === 1, r[i + 13] > 1, bare);
    }
    return b;
  }

  // From the boxes of the shapes, without making a single corner: never too small, at most a little too large
  bounds() {
    const r = this.rows;
    const all = new Float64Array((this.length / FIELDS) * 6);
    const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (let i = 0, o = 0; i < this.length; i += FIELDS, o += 6) {
      place(r[i + 1], r[i + 2], r[i + 3], r[i + 4], r[i + 5], r[i + 6], r[i + 7], r[i + 8], r[i + 9]);
      placedBox(shapeList[r[i]]);
      for (let k = 0; k < 3; k++) {
        const mid = (all[o + k] = _placed[k]);
        const half = (all[o + k + 3] = _placed[k + 3]);
        if (mid - half < low[k]) low[k] = mid - half;
        if (mid + half > high[k]) high[k] = mid + half;
      }
    }
    const boundingBox = new THREE.Box3(new THREE.Vector3(...low), new THREE.Vector3(...high));
    const center = boundingBox.getCenter(new THREE.Vector3());
    let radius = 0;
    for (let i = 0; i < all.length; i += 6) {
      radius = Math.max(radius, Math.hypot(Math.abs(all[i] - center.x) + all[i + 3], Math.abs(all[i + 1] - center.y) + all[i + 4], Math.abs(all[i + 2] - center.z) + all[i + 5]));
    }
    return { boundingBox, boundingSphere: new THREE.Sphere(center, radius) };
  }

  mesh(material, track) {
    this.rows = this.rows.slice(0, this.length);
    // the same kinds of data as the real shape, so the shader made for it while loading is the right one
    const stub = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color', ...(this.kind === 'leaf' ? ['uv'] : [])]) stub.setAttribute(name, NOTHING[name]);
    const { boundingBox, boundingSphere } = this.bounds();
    Object.assign(stub, { boundingBox, boundingSphere });
    const mesh = new THREE.Mesh(track(stub), material);
    mesh.layers.disable(0);
    const unpacked = () => Object.assign(this.fill().geometry(), { boundingBox, boundingSphere });
    const drop = () => {
      if (mesh.geometry !== stub) mesh.geometry.dispose();
      mesh.geometry = stub;
    };
    stub.addEventListener('dispose', drop);
    // the corners and triangles of what reaches down below `top` in the wanted places, good until the next shape is made
    const low = (top, wanted) => {
      const { pos, verts, index, count } = this.fill(true, top, wanted);
      return { attributes: { position: new THREE.BufferAttribute(pos.subarray(0, verts * 3), 3) }, index: { array: index.subarray(0, count) } };
    };
    mesh.userData.packed = { low, drop, get here() { return mesh.geometry !== stub; }, load() { mesh.geometry = unpacked(); } };
    return mesh;
  }
}

const colors = new Map();
const linear = (hex) => {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex));
  return colors.get(hex);
};
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();

// [size in metres, distance beyond which shapes smaller than that are left out]: about a pixel and a half
const TIERS = [[0.3, 140], [0.7, 280], [1.4, 430]];

function tierOf(shape, sx, sy, sz, m) {
  if (!shape.span) {
    shape.span = [0, 1, 2].map((axis) => {
      let low = Infinity;
      let high = -Infinity;
      for (let i = axis; i < shape.pos.length; i += 3) {
        low = Math.min(low, shape.pos[i]);
        high = Math.max(high, shape.pos[i]);
      }
      return high - low;
    });
  }
  const [dx, dy, dz] = shape.span;
  // anything tall and upright stays: trunks, posts and masts hold things up and stand against the sky
  const tall = Math.abs(m[1]) * dx + Math.abs(m[5]) * dy + Math.abs(m[9]) * dz;
  if (tall > 2.5 && tall > Math.hypot(m[0] * dx + m[4] * dy + m[8] * dz, m[2] * dx + m[6] * dy + m[10] * dz)) return TIERS.length;
  const a = dx * Math.abs(sx);
  const b = dy * Math.abs(sy);
  const c = dz * Math.abs(sz);
  const long = Math.max(a, b, c);
  const mid = Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
  const size = Math.max(mid, long / 16);
  let tier = 0;
  while (tier < TIERS.length && size >= TIERS[tier][0]) tier++;
  return tier;
}

function place(x, y, z, rx, ry, rz, sx, sy, sz) {
  if (!rx && !rz) {
    // most of the city stands upright
    const [c, s] = [Math.cos(ry), Math.sin(ry)];
    _m.set(c * sx, 0, s * sz, x, 0, sy, 0, y, -s * sx, 0, c * sz, z, 0, 0, 0, 1);
    return;
  }
  _e.set(rx, ry, rz, 'YXZ');
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz));
}

// Writes the corners of one shape, placed by _m, into a bucket
function write(b, t, sx, sy, sz, c, kind, shade, lit, leaf, bushy, bare = false) {
  const n = t.pos.length / 3;
  b.reserve(n, t.index.length);
  // millions of corners pass through here, so nothing is looked up twice
  const [m0, m1, m2, , m4, m5, m6, , m8, m9, m10, , m12, m13, m14] = _m.elements;
  const { pos, nor, col, uv } = b;
  const xx = sx * sx;
  const yy = sy * sy;
  const zz = sz * sz;
  for (let i = 0; i < n; i++) {
    const px = t.pos[i * 3];
    const py = t.pos[i * 3 + 1];
    const pz = t.pos[i * 3 + 2];
    const v = b.verts + i;
    pos[v * 3] = m0 * px + m4 * py + m8 * pz + m12;
    pos[v * 3 + 1] = m1 * px + m5 * py + m9 * pz + m13;
    pos[v * 3 + 2] = m2 * px + m6 * py + m10 * pz + m14;
    if (bare) continue;
    const nx = t.nor[i * 3] / xx;
    const ny = t.nor[i * 3 + 1] / yy;
    const nz = t.nor[i * 3 + 2] / zz;
    const ax = m0 * nx + m4 * ny + m8 * nz;
    const ay = m1 * nx + m5 * ny + m9 * nz;
    const az = m2 * nx + m6 * ny + m10 * nz;
    const l = 127 / (Math.sqrt(ax * ax + ay * ay + az * az) || 1);
    nor[v * 4] = ax * l;
    nor[v * 4 + 1] = ay * l;
    nor[v * 4 + 2] = az * l;
    // darker towards the ground; old bush colours are lifted, the leaf picture darkens them
    const f = (kind === 'glass' || kind === 'glow' ? 255 : (py < 0 ? shade : 1) * (bushy ? 360 : 255)) * (t.tone ? t.tone[i] : 1);
    col[v * 4] = c.r * f;
    col[v * 4 + 1] = c.g * f;
    col[v * 4 + 2] = c.b * f;
    // the fourth channel: on painted surfaces leaf or not, on leaf pictures the sway, on glass and neon the light
    col[v * 4 + 3] = kind === 'solid' ? (leaf ? 0 : 255) : kind === 'leaf' ? t.sway[i] * 255 : lit * 255;
    if (uv) {
      uv[v * 2] = t.uv[i * 2] * 65535;
      uv[v * 2 + 1] = t.uv[i * 2 + 1] * 65535;
    }
  }
  for (let i = 0; i < t.index.length; i++) b.index[b.count + i] = b.verts + t.index[i];
  b.verts += n;
  b.count += t.index.length;
}

const _centre = new THREE.Vector3();

export function detailCount(ends, distance) {
  let tier = TIERS.length - 1;
  while (tier >= 0 && distance <= TIERS[tier][1]) tier--;
  return tier < 0 ? Infinity : ends[tier];
}

function setDetail(renderer, scene, camera, geometry) {
  if (!geometry.userData.ends) return; // a landmark may since have joined its meshes into a new shape
  const ball = geometry.boundingSphere;
  const e = camera.matrixWorld.elements;
  _centre.copy(ball.center).applyMatrix4(this.matrixWorld);
  geometry.drawRange.count = detailCount(geometry.userData.ends, Math.hypot(_centre.x - e[12], _centre.y - e[13], _centre.z - e[14]) - ball.radius);
}

// Only for something as wide as a map square: small shapes are copied and shared, and copies keep no such hook
function drawLessFarAway(mesh) {
  const { geometry } = mesh;
  if (geometry.boundingSphere.radius > 40 && geometry.index.count - geometry.userData.ends[TIERS.length - 1] > 1500) mesh.onBeforeRender = setDetail;
}

// An instanced mesh needs another shader program than a plain one, and one with its own colours yet another.
// Sharing one material, three looked the program up again at every change, many times a frame.
export function ownLeafPerKind(root, leaf, track = (o) => o) {
  const copies = [];
  root.traverse((o) => {
    if (!o.isInstancedMesh || o.material !== leaf) return;
    const kind = o.instanceColor ? 1 : 0;
    if (!copies[kind]) {
      copies[kind] = track(leaf.clone());
      copies[kind].onBeforeCompile = leaf.onBeforeCompile;
      copies[kind].onBeforeRender = leaf.onBeforeRender;
    }
    o.material = copies[kind];
  });
}

// The name of a map square; every shape asks for one, so each is put together only once
const names = [new Map(), new Map()];
const cellName = (gx, gz, near = false) => {
  const known = names[near ? 1 : 0];
  const key = gx * 65536 + gz;
  let name = known.get(key);
  if (!name) known.set(key, (name = `${near ? 'near ' : ''}${gx},${gz}`));
  return name;
};

export class Sculptor {
  // packNear: keep the close-range shapes packed until somebody is near them; only for meshes hideTinyMeshes judges
  constructor({ packNear = false } = {}) {
    this.cells = new Map();
    this.packNear = packNear;
    this.at(0, 0);
  }

  // Everything added next is placed around (x, z), turned by yaw
  at(x, z, yaw = 0, spread = false) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.sin = Math.sin(yaw);
    this.cos = Math.cos(yaw);
    this.spread = spread; // large scenes: pick the map square per shape
    this.cell = cellName(Math.floor(x / CELL), Math.floor(z / CELL));
    return this;
  }

  add(shape, x, y, z, sx, sy, sz, color, { ry = 0, rx = 0, rz = 0, kind = 'solid', lit = 1, shade = 0.84, leaf = LEAFY.has(shape), near = false } = {}) {
    // every big green ball in the city is a bush or a treetop
    const bushy = shape === 'blob' && leaf && sx > 0.7;
    const t = SHAPES[bushy ? 'shrub' : shape];
    if (t.uv && kind === 'solid') kind = 'leaf';
    const wx = this.x + x * this.cos + z * this.sin;
    const wz = this.z - x * this.sin + z * this.cos;
    const wide = kind === 'leaf';
    // windows and neon are few triangles: squares twice as wide save more calls than they cost
    const light = kind === 'glass' || kind === 'glow';
    const size = wide ? LEAF_CELL : light ? 2 * CELL : CELL;
    let { cell } = this;
    if (near) {
      const side = wide || light ? 2 * NEAR_CELL : NEAR_CELL;
      cell = cellName(Math.floor(wx / side), Math.floor(wz / side), true);
    } else if (this.spread) cell = cellName(Math.floor(wx / size), Math.floor(wz / size));
    else if (wide || light) cell = cellName(Math.floor(this.x / size), Math.floor(this.z / size));
    let buckets = this.cells.get(cell);
    if (!buckets) this.cells.set(cell, (buckets = {}));
    if (near && this.packNear) {
      (buckets[kind] ||= new Packed(kind)).push([numberIn(shapeList, t), wx, y, wz, rx, ry + this.yaw, rz, sx, sy, sz, numberIn(colorList, linear(color)), shade, lit, (leaf ? 1 : 0) + (bushy ? 2 : 0)]);
      return this;
    }
    const b = (buckets[kind] ||= new Bucket(kind === 'leaf'));
    place(wx, y, wz, rx, ry + this.yaw, rz, sx, sy, sz);
    write(b, t, sx, sy, sz, linear(color), kind, shade, lit, leaf, bushy);
    b.parts.push([tierOf(t, sx, sy, sz, _m.elements), t.index.length]);
    return this;
  }

  // A clipped hedge, w along x and d along z, cut into pieces so its leaves keep their size
  hedge(x, z, w, d, h, color, { piece = 1.3, ...opt } = {}) {
    const long = w > d;
    const n = Math.max(1, Math.round((long ? w : d) / piece));
    for (let i = 0; i < n; i++) {
      const at = (i + 0.5) / n - 0.5;
      const sx = long ? w / n : w;
      const sz = long ? d : d / n;
      this.add('hedge', long ? x + at * w : x, h / 2, long ? z : z + at * d, long ? sx : sz, h, long ? sz : sx, color, { ...opt, ry: (long ? 0 : Math.PI / 2) + (i % 2) * Math.PI });
    }
    return this;
  }

  // A tapering rod from one point to another, both in the frame set by at()
  limb(x0, y0, z0, x1, y1, z1, thick, color, opt, shape = 'stick') {
    const [dx, dy, dz] = [x1 - x0, y1 - y0, z1 - z0];
    const len = Math.hypot(dx, dy, dz);
    const turn = { ry: Math.atan2(dx, dz), rx: Math.acos(dy / len) };
    return this.add(shape, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, thick, len, thick, color, { ...opt, ...turn });
  }

  // materials: { solid, glass, glow, leaf }
  build(materials, track = (o) => o) {
    const group = new THREE.Group();
    for (const [cell, buckets] of this.cells) {
      for (const [kind, bucket] of Object.entries(buckets)) {
        const mesh = bucket instanceof Packed ? bucket.mesh(materials[kind], track) : new THREE.Mesh(track(bucket.geometry()), materials[kind]);
        mesh.receiveShadow = kind === 'solid' || kind === 'leaf';
        if (cell.startsWith('near')) mesh.userData.reach = NEAR_REACH;
        else if (kind === 'solid' || kind === 'leaf') drawLessFarAway(mesh);
        group.add(mesh);
      }
    }
    this.cells.clear();
    return group;
  }
}

export function createCityMaterials() {
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, side: THREE.DoubleSide });
  // On painted surfaces the fourth colour channel marks leaves: they get light and dark tufts
  solid.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLeafAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLeafAt = mat3(0.8, 0.36, -0.48, -0.6, 0.48, -0.64, 0.0, 0.8, 0.6) * (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLeafAt;
float leafHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float leafNoise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(leafHash(i), leafHash(i + vec3(1, 0, 0)), f.x), mix(leafHash(i + vec3(0, 1, 0)), leafHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(leafHash(i + vec3(0, 0, 1)), leafHash(i + vec3(1, 0, 1)), f.x), mix(leafHash(i + vec3(0, 1, 1)), leafHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`)
      // leaves are lit from both sides, a little from above, or a crown turns black when seen from below
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  if (vColor.a < 0.5) normal = normalize(mix(normal * faceDirection, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.3));`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (vColor.a < 0.5) {
    float fine = clamp(1.4 - length(vViewPosition) * 0.02, 0.0, 1.0); // no shimmer far away
    diffuseColor.rgb *= 0.55 + 0.6 * leafNoise(vLeafAt * 2.6) + fine * 0.75 * (leafNoise(vLeafAt * 11.0) - 0.4);
  }`);
  };
  const glass = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.16, metalness: 0.55, emissive: '#ffc878', emissiveIntensity: 0,
  });
  // The fourth colour channel says how strongly a window is lit at night
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.a;'
    );
  };
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  return { solid, glass, glow, leaf: leafMaterial() };
}

// Shared by every leaf in the game: the clock of the breeze and how hard it blows
const breeze = { uBreezeTime: { value: 0 }, uBreeze: { value: 1 } };

// shader test for "this pixel is on that picture of the sheet"
const inTile = (name) => {
  const [x, y, w, h] = TILES[name].map((n) => (n / SIZE).toFixed(4));
  return `all(lessThan(abs(vMapUv - vec2(${x}, ${y}) - 0.5 * vec2(${w}, ${h})), 0.5 * vec2(${w}, ${h})))`;
};

// Cut-out leaf pictures (never blended): swaying, lit as soft balls, glowing a little against the sun
function leafMaterial() {
  const leaf = new THREE.MeshStandardMaterial({ map: plantAtlas(), vertexColors: true, roughness: 0.9, metalness: 0, alphaTest: 0.45, side: THREE.DoubleSide });
  leaf.envMapIntensity = 0.6;
  leaf.onBeforeRender = (renderer, scene, camera) => {
    breeze.uBreezeTime.value = performance.now() * 0.001;
    breeze.uBreeze.value = camera.far > 520 ? 1 : 0; // still air on the low preset (its camera sees 520 m)
  };
  leaf.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, breeze);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBreezeTime;\nuniform float uBreeze;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_COLOR_ALPHA
  vec2 at = position.xz;
  #ifdef USE_INSTANCING
    at += instanceMatrix[3].xz;
  #endif
  float gust = uBreezeTime * 1.6 + at.x * 0.23 + at.y * 0.17;
  float flutter = uBreezeTime * 4.3 + at.x * 2.1 + at.y * 1.7 + position.y * 2.4;
  transformed += vec3(sin(gust) * 0.07 + sin(flutter) * 0.022, sin(flutter * 1.3) * 0.018, cos(gust * 0.8) * 0.055) * color.a * uBreeze;
#endif`);
    shader.fragmentShader = shader.fragmentShader
      // smaller copies of the picture thin the leaves out: give the alpha back, or far crowns turn to lace
      .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  vec2 texel = vMapUv * ${SIZE * SHARP}.0;
  diffuseColor.a *= 1.0 + 0.3 * clamp(0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))), 0.0, 2.6);
  // close by, a card seen edge-on is a streak of smeared leaves: let it drop away in leaf-sized bits, so nothing pops.
  // Only the sprays of crowns and bushes (top row of the sheet, needles, bracts): fronds, agaves and walls stay whole
  if (vMapUv.y < 0.25 || ${inTile('needle')} || ${inTile('bract')}) {
    float square = abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition)));
    float keep = mix(1.0, smoothstep(0.1, 0.4, square), clamp(2.2 - length(vViewPosition) * 0.1, 0.0, 1.0));
    if (fract(sin(dot(floor(vMapUv * ${SIZE / 9}), vec2(12.9898, 78.233))) * 43758.5453) > keep) discard;
  }
#endif`)
      .replace('#include <color_fragment>', '#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)\n  diffuseColor.rgb *= vColor.rgb;\n#endif')
      // the same soft normal from both sides of a card, lifted a little so undersides are not black
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  vec3 skyward = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;\n  normal = normalize(mix(normalize(vNormal), skyward, 0.42 + 0.3 * max(0.0, -dot(normalize(vNormal), skyward)))); // or the underside of a crown is black\n  nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#if NUM_DIR_LIGHTS > 0 && defined(USE_COLOR_ALPHA)
  // sunlight coming through the leaves, strongest when looking towards the sun
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    float against = max(0.0, dot(-normalize(vViewPosition), directionalLights[i].direction));
    totalEmissiveRadiance += diffuseColor.rgb * directionalLights[i].color * (0.07 + 0.2 * against * against) * step(0.02, vColor.a);
  }
#endif`);
  };
  return leaf;
}
