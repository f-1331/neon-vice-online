import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Collects thousands of small coloured shapes into a few big meshes, one set per map square.
// 'solid' is painted surfaces, 'glass' is windows (some light up at night), 'glow' is neon.
const CELL = 200;
// Small extras ('near: true') go into smaller squares that are only drawn from close by
const NEAR_CELL = 80;
const NEAR_REACH = 110;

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

export const SHAPES = {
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
  constructor() {
    this.verts = 0;
    this.count = 0;
    this.pos = new Float32Array(3 * 1024);
    this.nor = new Int8Array(4 * 1024);
    this.col = new Uint8Array(4 * 1024);
    this.index = new Uint32Array(3 * 1024);
  }

  reserve(verts, indices) {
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
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.verts * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.verts * 4), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.verts * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(this.index.slice(0, this.count), 1));
    g.computeBoundingSphere();
    // The city never changes, so once the graphics card has it the copy in memory is let go (about 250 MB)
    for (const part of [...Object.values(g.attributes), g.index]) part.onUpload(function drop() { this.array = null; });
    return g;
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

export class Sculptor {
  constructor() {
    this.cells = new Map();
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
    this.cell = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    return this;
  }

  add(shape, x, y, z, sx, sy, sz, color, { ry = 0, rx = 0, rz = 0, kind = 'solid', lit = 1, shade = 0.84, leaf = shape === 'blob', near = false } = {}) {
    const t = SHAPES[shape];
    const wx = this.x + x * this.cos + z * this.sin;
    const wz = this.z - x * this.sin + z * this.cos;
    let cell = this.spread ? `${Math.floor(wx / CELL)},${Math.floor(wz / CELL)}` : this.cell;
    if (near) cell = `near ${Math.floor(wx / NEAR_CELL)},${Math.floor(wz / NEAR_CELL)}`;
    if (!this.cells.has(cell)) this.cells.set(cell, {});
    const buckets = this.cells.get(cell);
    const b = (buckets[kind] ||= new Bucket());
    const n = t.pos.length / 3;
    b.reserve(n, t.index.length);
    _e.set(rx, ry + this.yaw, rz, 'YXZ');
    _m.compose(_p.set(wx, y, wz), _q.setFromEuler(_e), _s.set(sx, sy, sz));
    const m = _m.elements;
    const c = linear(color);
    for (let i = 0; i < n; i++) {
      const px = t.pos[i * 3];
      const py = t.pos[i * 3 + 1];
      const pz = t.pos[i * 3 + 2];
      const v = b.verts + i;
      b.pos[v * 3] = m[0] * px + m[4] * py + m[8] * pz + m[12];
      b.pos[v * 3 + 1] = m[1] * px + m[5] * py + m[9] * pz + m[13];
      b.pos[v * 3 + 2] = m[2] * px + m[6] * py + m[10] * pz + m[14];
      const nx = t.nor[i * 3] / sx;
      const ny = t.nor[i * 3 + 1] / sy;
      const nz = t.nor[i * 3 + 2] / sz;
      const ax = (m[0] / sx) * nx + (m[4] / sy) * ny + (m[8] / sz) * nz;
      const ay = (m[1] / sx) * nx + (m[5] / sy) * ny + (m[9] / sz) * nz;
      const az = (m[2] / sx) * nx + (m[6] / sy) * ny + (m[10] / sz) * nz;
      const l = 127 / (Math.hypot(ax, ay, az) || 1);
      b.nor[v * 4] = ax * l;
      b.nor[v * 4 + 1] = ay * l;
      b.nor[v * 4 + 2] = az * l;
      const f = kind === 'solid' ? (py < 0 ? shade : 1) * 255 : 255; // darker towards the ground
      b.col[v * 4] = c.r * f;
      b.col[v * 4 + 1] = c.g * f;
      b.col[v * 4 + 2] = c.b * f;
      b.col[v * 4 + 3] = kind === 'solid' ? (leaf ? 0 : 255) : lit * 255;
    }
    for (let i = 0; i < t.index.length; i++) b.index[b.count + i] = b.verts + t.index[i];
    b.verts += n;
    b.count += t.index.length;
    return this;
  }

  // materials: { solid, glass, glow }
  build(materials, track = (o) => o) {
    const group = new THREE.Group();
    for (const [cell, buckets] of this.cells) {
      for (const [kind, bucket] of Object.entries(buckets)) {
        const mesh = new THREE.Mesh(track(bucket.geometry()), materials[kind]);
        mesh.receiveShadow = kind === 'solid';
        if (cell.startsWith('near')) mesh.userData.reach = NEAR_REACH;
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
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLeafAt = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLeafAt;
float leafHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float leafNoise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(leafHash(i), leafHash(i + vec3(1, 0, 0)), f.x), mix(leafHash(i + vec3(0, 1, 0)), leafHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(leafHash(i + vec3(0, 0, 1)), leafHash(i + vec3(1, 0, 1)), f.x), mix(leafHash(i + vec3(0, 1, 1)), leafHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`)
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
  return { solid, glass, glow };
}
