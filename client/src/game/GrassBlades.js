// Real blades of grass around the camera: one instanced mesh of clumps, on lawn only and never where anything lies or stands
import * as THREE from 'three';
import { createNoiseTexture } from './ProceduralTextures.js';
import { LAWN_GLSL, LAWN_NIGHT_GLSL } from './GroundDetail.js';
import { getTerrainHeight } from '../config/worldData.js';

const CHUNK = 32; // metres of ground mapped in one go
const CELL = 0.5;
const SIDE = CHUNK / CELL;
// 8 triangles a clump, and only the wedge the camera looks into is drawn:
// on open lawn about 30k at high and 15k at balanced, and never more than max
export const GRASS_DETAIL = { high: { step: 0.3, radius: 18, max: 5500 }, balanced: { step: 0.33, radius: 15, max: 2800 }, low: null };
const MAX_SIDE = 120; // cells across the square of ground kept around the camera
const MAX_CLUMPS = 5500;

const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// What covers what, read off the built world itself: materials marked userData.lawn are grass, all else opaque is not.
// Read at once, as the city lets go of its geometry after the first frame.
export class CoverMap {
  constructor(root) {
    this.tiles = new Map(); // the triangles over each chunk that has any lawn
    this.chunks = new Map();
    root.updateMatrixWorld(true);
    const meshes = [];
    root.traverse((mesh) => {
      if (!mesh.isMesh || !mesh.geometry.attributes.position?.array) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      meshes.push(mesh);
    });
    // the lawns first: only what lies over one of them is worth remembering
    for (const mesh of meshes) if ([mesh.material].flat().some((m) => m.userData.lawn)) this._read(mesh, true);
    for (const mesh of meshes) this._read(mesh, false);
  }

  _read(mesh, lawn) {
    const count = mesh.isInstancedMesh ? mesh.count : 1;
    for (let i = 0; i < count; i++) {
      _matrix.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(i, _own);
        _matrix.multiply(_own);
      }
      readLow(this.tiles, mesh, _matrix, lawn);
    }
  }

  _build(cx, cz) {
    const chunk = { kind: new Uint8Array(SIDE * SIDE), long: new Uint8Array(SIDE * SIDE), y: new Float32Array(SIDE * SIDE), tint: new Float32Array(SIDE * SIDE * 3) };
    const tile = this.tiles.get((cx + 512) * 1024 + cz + 512);
    if (!tile) return chunk;
    const [x0, z0] = [cx * CHUNK, cz * CHUNK];
    // grass first, then whatever lies on it
    for (let o = 0; o < tile.grass.length; o += 13) raster(chunk, tile.grass, o, x0, z0, 1, 1, tile.grass[o + 9]);
    for (let o = 0; o < tile.count; o += 9) raster(chunk, tile.solid, o, x0, z0, 0.1, 0.01, 0);
    // and the cells round every trunk and post
    for (const key of tile.feet) {
      const fi = Math.round(key / 65536);
      const [i, j] = [fi - cx * SIDE, key - fi * 65536 - cz * SIDE];
      for (let b = Math.max(0, j - 1); b <= Math.min(SIDE - 1, j + 1); b++) {
        for (let a = Math.max(0, i - 1); a <= Math.min(SIDE - 1, i + 1); a++) chunk.long[b * SIDE + a] = 1;
      }
    }
    return chunk;
  }

  // The chunk holding (x, z), or undefined while there is no time left to build it
  chunk(x, z, allow) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const key = (cx + 512) * 1024 + cz + 512; // as tileKey
    let chunk = this.chunks.get(key);
    if (!chunk && allow.builds > 0) {
      allow.builds--;
      if (this.chunks.size > 120) this.chunks.delete(this.chunks.keys().next().value);
      chunk = this._build(cx, cz);
      this.chunks.set(key, chunk);
    }
    return chunk;
  }
}

const _matrix = new THREE.Matrix4();
const _own = new THREE.Matrix4();
const _box = new THREE.Box3();
const _tri = new Float32Array(9);
let _world = new Float32Array(3 * 4096); // a mesh's corners in the world
let _rel = new Float32Array(4096); // and their height over the ground

// Calls back for every chunk under the triangle's bounds
function tiles(map, ax, bx, cx, az, bz, cz, make, put) {
  const x1 = Math.floor(Math.max(ax, bx, cx) / CHUNK);
  const z1 = Math.floor(Math.max(az, bz, cz) / CHUNK);
  for (let x = Math.floor(Math.min(ax, bx, cx) / CHUNK); x <= x1; x++) {
    for (let z = Math.floor(Math.min(az, bz, cz) / CHUNK); z <= z1; z++) {
      const key = (x + 512) * 1024 + z + 512;
      let tile = map.get(key);
      if (!tile && make) map.set(key, (tile = { grass: [], solid: new Int16Array(9 * 64), count: 0, feet: new Set() }));
      if (tile) put(tile);
    }
  }
}

// Whether any chunk with lawn lies under the box: the rest of the city need not be read at all
const overLawn = (map, x0, x1, z0, z1) => {
  for (let x = Math.floor(x0 / CHUNK); x <= Math.floor(x1 / CHUNK); x++) {
    for (let z = Math.floor(z0 / CHUNK); z <= Math.floor(z1 / CHUNK); z++) if (map.has((x + 512) * 1024 + z + 512)) return true;
  }
  return false;
};

const addSolid = (tile) => {
  if (tile.count === tile.solid.length) {
    const more = new Int16Array(tile.count * 2);
    more.set(tile.solid);
    tile.solid = more;
  }
  // across in decimetres, up in centimetres
  for (let k = 0; k < 9; k++) tile.solid[tile.count++] = Math.round(_tri[k] * (k % 3 === 1 ? 100 : 10));
};

// Files one mesh's triangles that lie near the ground, as lawn or as cover.
// A lawn triangle is nine corner numbers, the kind (1 lawn, 2 mown, 3 hillside) and its colour.
function readLow(map, mesh, matrix, wantLawn) {
  let { geometry } = mesh;
  _box.copy(geometry.boundingBox).applyMatrix4(matrix);
  const hill = _box.max.x >= -690 && _box.min.x <= -210 && _box.max.z >= -1360 && _box.min.z <= -775;
  if (!hill && (_box.min.y > 0.9 || _box.max.y < -0.04)) return;
  if (!wantLawn && !overLawn(map, _box.min.x, _box.max.x, _box.min.z, _box.max.z)) return;
  geometry = mesh.userData.packed?.low(hill ? Infinity : 0.9, (...box) => overLawn(map, ...box)) ?? geometry;
  const pos = geometry.attributes.position;
  const index = geometry.index?.array;
  const total = index ? index.length : pos.count;
  const colors = geometry.attributes.color;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const groups = Array.isArray(mesh.material) ? geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];
  if (_rel.length < pos.count) {
    _rel = new Float32Array(pos.count);
    _world = new Float32Array(pos.count * 3);
  }
  // straight from the array where it is a plain one: there are millions of corners in the city
  const raw = !pos.isInterleavedBufferAttribute && !pos.normalized ? pos.array : null;
  const m = matrix.elements;
  for (let i = 0; i < pos.count; i++) {
    const px = raw ? raw[i * 3] : pos.getX(i);
    const py = raw ? raw[i * 3 + 1] : pos.getY(i);
    const pz = raw ? raw[i * 3 + 2] : pos.getZ(i);
    const x = m[0] * px + m[4] * py + m[8] * pz + m[12];
    const y = m[1] * px + m[5] * py + m[9] * pz + m[13];
    const z = m[2] * px + m[6] * py + m[10] * pz + m[14];
    _world[i * 3] = x;
    _world[i * 3 + 1] = y;
    _world[i * 3 + 2] = z;
    _rel[i] = hill ? y - getTerrainHeight(x, z) : y;
  }
  for (const group of groups) {
    const material = materials[group.materialIndex];
    // a solid marker ring covers the lawn; a faint glow or a soft shadow does not
    if (!material || !material.visible || (material.transparent && !(material.opacity >= 0.5))) continue;
    const lawn = material.userData.lawn;
    if (!lawn === wantLawn) continue;
    const end = Math.min(total, group.start + group.count);
    for (let i = group.start; i < end; i += 3) {
      const a = index ? index[i] : i;
      const b = index ? index[i + 1] : i + 1;
      const c = index ? index[i + 2] : i + 2;
      const ra = _rel[a];
      const rb = _rel[b];
      const rc = _rel[c];
      if ((ra < -0.04 && rb < -0.04 && rc < -0.04) || (ra > 0.9 && rb > 0.9 && rc > 0.9)) continue;
      const ax = _world[a * 3];
      const az = _world[a * 3 + 2];
      const bx = _world[b * 3];
      const bz = _world[b * 3 + 2];
      const cx = _world[c * 3];
      const cz = _world[c * 3 + 2];
      if (!lawn) {
        // posts, trunks, litter and pebbles do not stop grass: it grows right up to them, and long where one stands
        if (!material.transparent && Math.abs(ax - bx) < 0.45 && Math.abs(ax - cx) < 0.45 && Math.abs(az - bz) < 0.45 && Math.abs(az - cz) < 0.45) {
          if (Math.min(ra, rb, rc) < 0.1 && Math.max(ra, rb, rc) > 0.35) {
            tiles(map, ax, ax, ax, az, az, az, false, (tile) => tile.feet.add(Math.floor(ax / CELL) * 65536 + Math.floor(az / CELL)));
          }
          continue;
        }
        _tri[0] = ax; _tri[1] = _world[a * 3 + 1]; _tri[2] = az;
        _tri[3] = bx; _tri[4] = _world[b * 3 + 1]; _tri[5] = bz;
        _tri[6] = cx; _tri[7] = _world[c * 3 + 1]; _tri[8] = cz;
        tiles(map, ax, bx, cx, az, bz, cz, false, addSolid);
        continue;
      }
      const up = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      if (up <= 0) continue; // the sides of a lawn slab neither grow nor cover
      const ay = _world[a * 3 + 1];
      const by = _world[b * 3 + 1];
      const cy = _world[c * 3 + 1];
      let kind = lawn.mown ? 2 : 1;
      let { r, g, b: blue } = material.color;
      if (lawn.hill) {
        // only the gentle green slopes of the mountain, not its beach, cliffs or summit
        const flat = up / Math.hypot((by - ay) * (cz - az) - (bz - az) * (cy - ay), up, (bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
        const mid = (ay + by + cy) / 3;
        if (mid < 0.6 || mid > 17 || flat < 0.88) continue;
        kind = 3;
        r = colors.getX(a);
        g = colors.getY(a);
        blue = colors.getZ(a);
      }
      tiles(map, ax, bx, cx, az, bz, cz, true, (tile) => tile.grass.push(ax, ay, az, bx, by, bz, cx, cy, cz, kind, r, g, blue));
    }
  }
}

// Marks the cells whose centre is under the triangle, and for cover also those its edges cross (walls, trunks, fences)
function raster(chunk, t, o, x0, z0, unit, unitY, grass) {
  const ax = (t[o] * unit - x0) / CELL;
  const az = (t[o + 2] * unit - z0) / CELL;
  const bx = (t[o + 3] * unit - x0) / CELL;
  const bz = (t[o + 5] * unit - z0) / CELL;
  const cx = (t[o + 6] * unit - x0) / CELL;
  const cz = (t[o + 8] * unit - z0) / CELL;
  const minX = Math.min(ax, bx, cx);
  const maxX = Math.max(ax, bx, cx);
  const minZ = Math.min(az, bz, cz);
  const maxZ = Math.max(az, bz, cz);
  if (maxX < 0 || minX > SIDE || maxZ < 0 || minZ > SIDE) return;
  const [ay, by, cy] = [t[o + 1] * unitY, t[o + 4] * unitY, t[o + 7] * unitY];
  const low = Math.min(ay, by, cy);
  const high = Math.max(ay, by, cy);
  const cover = (c) => {
    // what lies under the surface of the lawn hides nothing: a paved lot reaching under a park left it bare
    if (high > chunk.y[c] - 0.004 && low < chunk.y[c] + 0.9) chunk.kind[c] = 0;
  };
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) > 1e-6) {
    for (let j = Math.max(0, Math.ceil(minZ - 0.5)); j <= Math.min(SIDE - 1, Math.floor(maxZ - 0.5)); j++) {
      for (let i = Math.max(0, Math.ceil(minX - 0.5)); i <= Math.min(SIDE - 1, Math.floor(maxX - 0.5)); i++) {
        const u = ((bz - cz) * (i + 0.5 - cx) + (cx - bx) * (j + 0.5 - cz)) / d;
        const v = ((cz - az) * (i + 0.5 - cx) + (ax - cx) * (j + 0.5 - cz)) / d;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const c = j * SIDE + i;
        if (!grass) {
          cover(c);
          continue;
        }
        const y = u * ay + v * by + (1 - u - v) * cy;
        if (chunk.kind[c] && y <= chunk.y[c]) continue;
        chunk.kind[c] = grass;
        chunk.y[c] = y;
        chunk.tint[c * 3] = t[o + 10];
        chunk.tint[c * 3 + 1] = t[o + 11];
        chunk.tint[c * 3 + 2] = t[o + 12];
      }
    }
  }
  // only walls, trunks and the like also clear the cells they merely cross: doing so for a flat pavement
  // left a bare half metre along it and a ruled edge
  if (grass || high - low < 0.25) return;
  edge(cover, ax, az, bx, bz);
  edge(cover, bx, bz, cx, cz);
  edge(cover, cx, cz, ax, az);
}

function edge(cover, ax, az, bx, bz) {
  const steps = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(bz - az)) * 1.5);
  for (let k = 0; k <= steps; k++) {
    const x = Math.floor(ax + ((bx - ax) * k) / (steps || 1));
    const z = Math.floor(az + ((bz - az) * k) / (steps || 1));
    if (x >= 0 && x < SIDE && z >= 0 && z < SIDE) cover(z * SIDE + x);
  }
}

// Six leaning blades and one small flower head that stays folded away unless the clump has one.
// aPart: 0 foot, 1 tip, 2 flower
function clumpGeometry() {
  const pos = [];
  const part = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out = 0.03 + (i % 3) * 0.065;
    const lean = out + 0.04 + (i % 2) * 0.07;
    const tall = 1 - (i % 3) * 0.2;
    pos.push(c * out - s * 0.027, 0, s * out + c * 0.027, c * out + s * 0.027, 0, s * out - c * 0.027, c * lean, tall, s * lean);
    part.push(0, 0, 1);
  }
  // two triangles crossed into a six-pointed star: as a square the heads looked like scraps of paper
  for (let i = 0; i < 6; i++) {
    const a = ((i % 3) / 3 + (i < 3 ? 0 : 1 / 6)) * Math.PI * 2;
    pos.push(Math.cos(a) * 0.038 + 0.1, 0.92, Math.sin(a) * 0.038 + 0.06);
    part.push(2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}

export class GrassBlades {
  constructor(root, lawnMap) {
    const geometry = clumpGeometry();
    // x, y, z, height, then the colour of the lawn under it and what kind of clump it is
    this.data = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX_CLUMPS * 8), 8);
    this.data.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aClump', new THREE.InterleavedBufferAttribute(this.data, 4, 0));
    geometry.setAttribute('aTint', new THREE.InterleavedBufferAttribute(this.data, 4, 4));
    geometry.instanceCount = 0;
    this.uniforms = {
      uTime: { value: 0 },
      uRadius: { value: 18 },
      uCentre: { value: new THREE.Vector2() },
      uFeet: { value: new THREE.Vector2(1e6, 1e6) },
      uGroundNoise: { value: createNoiseTexture() },
      uLawn: { value: lawnMap },
    };
    const material = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 aClump;
attribute vec4 aTint;
attribute float aPart;
uniform float uTime;
uniform float uRadius;
uniform vec2 uCentre;
uniform vec2 uFeet;
uniform sampler2D uGroundNoise;
uniform sampler2D uLawn;
varying vec3 vBlade;
${LAWN_GLSL}`)
        .replace('#include <begin_vertex>', `
  float seed = fract(sin(dot(aClump.xz, vec2(12.9898, 78.233))) * 43758.5453);
  float fade = (1.0 - smoothstep(uRadius * 0.55, uRadius, distance(aClump.xz, uCentre))) * (1.0 - smoothstep(30.0, 45.0, distance(aClump.xyz, cameraPosition)));
  float kind = floor(aTint.w); // 1 lawn, 2 mown, 3 hillside
  float bloom = fract(aTint.w) * 4.0; // 1 white, 2 yellow
  float tall = aClump.w * (0.65 + 0.7 * fract(seed * 7.31)) * fade;
  float turn = seed * 6.2832;
  vec3 transformed = position;
  transformed.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * transformed.xz * (0.8 + 0.4 * fract(seed * 3.7)) * step(0.001, fade);
  transformed.y *= tall;
  if (aPart > 1.5 && bloom < 0.5) transformed = vec3(0.0);
  float tip = step(0.5, aPart);
  float gust = sin(uTime * 1.6 + aClump.x * 0.31 + aClump.z * 0.19) + 0.45 * sin(uTime * 3.3 + aClump.z * 0.83 + seed * 6.0);
  transformed.xz += vec2(0.8, 0.6) * gust * 0.16 * tall * tip;
  // trodden flat under the player, or whatever they drive
  vec2 away = aClump.xz - uFeet;
  float trod = 1.0 - smoothstep(0.4, 1.4, length(away));
  transformed.y *= 1.0 - 0.7 * trod;
  transformed.xz += normalize(away + 1e-4) * 0.2 * trod * tip;
  vec2 gAt = aClump.xz + transformed.xz;
  transformed += aClump.xyz;
  vec3 ground = aTint.rgb;
  if (kind > 2.5) ground *= mix(vec3(1.0), vec3(1.32, 1.1, 0.78), smoothstep(0.5, 0.68, texture2D(uGroundNoise, gAt / 89.0).g));
  else ground *= textureLod(uLawn, vec2(0.5), 16.0).rgb * lawnPatch(gAt, kind > 1.5 ? 0.095 : 0.0);
  vBlade = ground * mix(vec3(0.78), vec3(1.6, 1.55, 1.15) * (0.85 + 0.3 * fract(seed * 13.7)), tip);
  if (aPart > 1.5) vBlade = bloom < 1.5 ? vec3(0.82, 0.8, 0.72) : vec3(0.85, 0.6, 0.05);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBlade;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = vBlade;')
        .replace('#include <emissivemap_fragment>', LAWN_NIGHT_GLSL)
        // lit like the ground it grows from, whichever side of the blade shows
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
    };
    material.customProgramCacheKey = () => 'grass-blades';

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'grass-blades';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    // The graphics presets differ in how far the camera sees; that is all the world is told of them
    this.mesh.onBeforeRender = (renderer, scene, camera) => this.setDetail(camera.far < 600 ? 'low' : camera.far < 900 ? 'balanced' : 'high');

    this.cover = new CoverMap(root);
    this.slots = new Float32Array(MAX_SIDE * MAX_SIDE * 8);
    this.col = new Int32Array(MAX_SIDE * MAX_SIDE);
    this.row = new Int32Array(MAX_SIDE * MAX_SIDE);
    this.allow = { builds: 0 };
    this.dirX = 0;
    this.dirZ = 1;
    this.range = { start: 0, count: 0 };
    this.setDetail('balanced');
  }

  setDetail(name) {
    if (name === this.name) return;
    this.name = name;
    this.detail = GRASS_DETAIL[name];
    this.col.fill(2 ** 30);
    this.ci = NaN;
    this.fresh = true;
    this.mesh.geometry.instanceCount = 0;
    if (this.detail) {
      this.side = Math.ceil((2 * this.detail.radius) / this.detail.step);
      this.uniforms.uRadius.value = this.detail.radius;
    }
  }

  update(time, playerX, playerZ, camX, camZ) {
    this.uniforms.uTime.value = time;
    this.uniforms.uFeet.value.set(playerX, playerZ);
    if (!this.detail) return;
    const { step } = this.detail;
    const reach = Math.hypot(playerX - camX, playerZ - camZ);
    // the camera looks at the player; with the two almost on top of each other the way is unknown, so draw all round
    const dirX = reach > 1.5 ? (playerX - camX) / reach : 0;
    const dirZ = reach > 1.5 ? (playerZ - camZ) / reach : 0;
    const turned = Math.abs(dirX - this.dirX) + Math.abs(dirZ - this.dirZ) > 0.08;
    this.uniforms.uCentre.value.set(camX, camZ);
    const ci = Math.round(camX / step);
    const cj = Math.round(camZ / step);
    const moved = ci !== this.ci || cj !== this.cj;
    if (!moved && !turned && !this.pending) return;
    this.dirX = dirX;
    this.dirZ = dirZ;
    if (moved || this.pending) this._fill(ci, cj, step);
    this._pack(camX, camZ);
  }

  _fill(ci, cj, step) {
    // a jump (first frame, teleport) is filled at once; after that the work is spread over frames
    const jump = this.fresh || Math.abs(ci - this.ci) + Math.abs(cj - this.cj) > this.side / 4;
    this.fresh = false;
    this.ci = ci;
    this.cj = cj;
    this.pending = false;
    this.allow.builds = jump ? 16 : 1;
    let budget = jump ? Infinity : 900;
    const { side } = this;
    const half = side >> 1;
    for (let j = cj - half; j < cj - half + side && budget > 0; j++) {
      for (let i = ci - half; i < ci - half + side && budget > 0; i++) {
        const slot = (((j % side) + side) % side) * side + (((i % side) + side) % side);
        if (this.col[slot] === i && this.row[slot] === j) continue;
        budget--;
        if (!this._grow(slot, i, j, step)) {
          this.pending = true;
          continue;
        }
        this.col[slot] = i;
        this.row[slot] = j;
      }
    }
    if (budget <= 0) this.pending = true;
  }

  _grow(slot, i, j, step) {
    const x = (i + hash(i, j) - 0.5) * step;
    const z = (j + hash(j, i) - 0.5) * step;
    const chunk = this.cover.chunk(x, z, this.allow);
    if (!chunk) return false;
    const gx = Math.floor((((x % CHUNK) + CHUNK) % CHUNK) / CELL);
    const gz = Math.floor((((z % CHUNK) + CHUNK) % CHUNK) / CELL);
    const c = gz * SIDE + gx;
    const kind = chunk.kind[c];
    const out = this.slots;
    const o = slot * 8;
    out[o + 3] = 0;
    if (!kind) return true;
    // longer where a mower cannot reach: along kerbs, walls, fences and tree feet
    const overX = gx > 0 && !chunk.kind[c - 1] ? -1 : gx < SIDE - 1 && !chunk.kind[c + 1] ? 1 : 0;
    const overZ = gz > 0 && !chunk.kind[c - SIDE] ? -1 : gz < SIDE - 1 && !chunk.kind[c + SIDE] ? 1 : 0;
    const edged = overX !== 0 || overZ !== 0;
    const long = edged || chunk.long[c] === 1;
    const r = hash(i + 7, j - 3);
    // daisies and buttercups come in drifts
    const drift = Math.sin(x * 0.21 + Math.sin(z * 0.13) * 2) * Math.sin(z * 0.17 + Math.sin(x * 0.11) * 2);
    const bloom = !long && drift > 0.45 && r > 0.82 ? (r > 0.95 ? 2 : 1) : 0;
    // and it spills a little over the edge, so no lawn ends in a ruled line
    const spill = hash(j - 5, i + 2) * 0.08;
    out[o] = x + overX * spill;
    out[o + 1] = chunk.y[c];
    out[o + 2] = z + overZ * spill;
    out[o + 3] = (kind === 2 ? 0.15 : kind === 3 ? 0.32 : 0.21) * (chunk.long[c] ? 1.8 : edged ? 1.1 : 1);
    out[o + 4] = chunk.tint[c * 3];
    out[o + 5] = chunk.tint[c * 3 + 1];
    out[o + 6] = chunk.tint[c * 3 + 2];
    out[o + 7] = kind + bloom / 4;
    return true;
  }

  // Only the clumps that grow, lie within reach and fall in the wedge the camera looks into are sent to be drawn
  _pack(camX, camZ) {
    const from = this.slots;
    const to = this.data.array;
    const { radius, max } = this.detail;
    const all = this.dirX === 0 && this.dirZ === 0;
    let n = 0;
    for (let slot = 0; slot < this.side * this.side && n < max; slot++) {
      const o = slot * 8;
      if (!from[o + 3]) continue;
      const dx = from[o] - camX;
      const dz = from[o + 2] - camZ;
      if (dx * dx + dz * dz > radius * radius) continue;
      // 60 degrees either side, started a little behind the camera: wider than the view, so a small turn shows nothing bare
      if (!all && Math.abs(dx * this.dirZ - dz * this.dirX) > (dx * this.dirX + dz * this.dirZ + 3) * 1.75) continue;
      for (let k = 0; k < 8; k++) to[n * 8 + k] = from[o + k];
      n++;
    }
    this.mesh.geometry.instanceCount = n;
    // send only the part in use
    this.range.count = n * 8;
    this.data.updateRanges.length = 0;
    this.data.updateRanges.push(this.range);
    this.data.needsUpdate = true;
  }
}
