import * as THREE from 'three';
import { Sculptor } from './Sculptor.js';

// Gulls that wheel over the shore and pigeons that potter and hop on the pavements: one instanced mesh each,
// moved entirely by the graphics card. A bird faces +x.

// [x, height, z] each gull circles round
const GULL_HOMES = [[380, 14, -250], [420, 17, -80], [365, 13, 110], [430, 19, 280], [-930, 16, -150], [1040, 15, 880], [1040, 18, -1090]];
// [x, ground height, z] of each pigeon flock
const PIGEON_HOMES = [[313, 0.14, -60], [314, 0.14, 44], [313, 0.14, 204], [204, 0.14, 12], [-712, 0.12, 8], [-724, 0.12, -8]];
const GULLS_EACH = 5;
const PIGEONS_EACH = 6;

function shape(draw) {
  const s = new Sculptor().at(0, 0);
  draw((name, x, y, z, w, h, d, color, opt) => s.add(name, x, y, z, w, h, d, color, { leaf: false, shade: 1, ...opt }));
  return s.cells.get(s.cell).solid.geometry();
}

// A wing on side e: turned about, not mirrored, so that its faces keep their winding
const wing = (put, e, x, y, z, span, chord, color) => put('wing', x, y, z * e, span, span, chord, color, e > 0 ? { ry: -Math.PI / 2 } : { ry: Math.PI / 2, rx: Math.PI });

const gull = () => shape((put) => {
  put('egg', 0, 0, 0, 0.56, 0.2, 0.22, '#f4f2ec');
  put('egg', 0.3, 0.07, 0, 0.17, 0.14, 0.13, '#ffffff');
  put('nut', 0.44, 0.05, 0, 0.17, 0.05, 0.05, '#f2b32e');
  put('drop', -0.34, 0.01, 0, 0.3, 0.035, 0.18, '#e6e3db');
  for (const e of [-1, 1]) wing(put, e, 0.04, 0.03, 0.07, 0.8, 0.27, '#b9c0c6');
});

const pigeon = () => shape((put) => {
  put('egg', 0, 0.14, 0, 0.3, 0.18, 0.17, '#8a93a0');
  put('egg', 0.13, 0.23, 0, 0.11, 0.11, 0.1, '#5f7a78');
  put('nut', 0.2, 0.22, 0, 0.08, 0.03, 0.03, '#3a3330');
  put('drop', -0.19, 0.14, 0, 0.2, 0.04, 0.11, '#4f5663', { rz: -0.1 });
  for (const e of [-1, 1]) {
    put('drop', -0.015, 0.155, e * 0.07, 0.25, 0.11, 0.045, '#69737f', { rz: -0.1 });
    put('drop', -0.06, 0.14, e * 0.09, 0.11, 0.028, 0.012, '#3f4550', { rz: -0.1 }); // wing bar
    put('nut', 0.16, 0.245, e * 0.047, 0.02, 0.02, 0.012, '#e8902c');
    put('stick', 0.01, 0.04, e * 0.04, 0.02, 0.08, 0.02, '#c2625a');
  }
});

// 'move' rewrites the vertex (p) and may use 'phase', 'uTime' and the bird's own shape
function flock(uniforms, geometry, spots, move, turn = '') {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPalmTime = uniforms.uPalmTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uPalmTime;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  float phase = instanceMatrix[3].x * 1.73 + instanceMatrix[3].z * 2.31;
  ${turn}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float uTime = uPalmTime;
  vec3 p = transformed;
  ${move}
  transformed = p;`);
  };
  material.customProgramCacheKey = () => move;
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const m = new THREE.Matrix4();
  spots.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m.makeTranslation(x, y, z)));
  mesh.frustumCulled = false; // they move far from where they are listed
  return mesh;
}

const scatter = (homes, each, reach) => homes.flatMap(([x, y, z]) =>
  Array.from({ length: each }, (_, i) => [x + Math.cos(i * 2.4) * reach * Math.sqrt(i + 1), y, z + Math.sin(i * 2.4) * reach * Math.sqrt(i + 1)]));

export function buildBirds(uniforms) {
  const gulls = flock(uniforms, gull(), scatter(GULL_HOMES, GULLS_EACH, 2), `
  p.y += sin(uTime * 5.0 + phase) * max(abs(p.z) - 0.1, 0.0) * 0.55 * smoothstep(-0.3, 0.4, sin(uTime * 0.6 + phase));
  float a = uTime * 0.32 + phase;
  vec2 v = vec2(-sin(a), cos(a));
  float reach = 9.0 + 5.0 * sin(phase);
  p.xz = vec2(p.x * v.x - p.z * v.y, p.x * v.y + p.z * v.x) + vec2(cos(a), sin(a)) * reach;
  p.y += sin(a * 2.0 + phase) * 1.2;`, `
  float na = uPalmTime * 0.32 + phase;
  objectNormal.xz = vec2(-sin(na) * objectNormal.x - cos(na) * objectNormal.z, cos(na) * objectNormal.x - sin(na) * objectNormal.z);`);
  const pigeons = flock(uniforms, pigeon(), scatter(PIGEON_HOMES, PIGEONS_EACH, 0.55), `
  float hop = step(0.85, sin(uTime * 0.7 + phase));
  if (p.x > 0.08) p.y -= max(0.0, sin(uTime * 5.0 + phase * 3.0)) * 0.09 * (1.0 - hop);
  p.y += hop * abs(sin(uTime * 9.0 + phase)) * 0.2;
  float face = phase * 4.0;
  p.xz = mat2(cos(face), sin(face), -sin(face), cos(face)) * p.xz;
  p.xz += vec2(sin(uTime * 0.23 + phase), cos(uTime * 0.31 + phase)) * 0.45;`, `
  float nf = phase * 4.0;
  objectNormal.xz = mat2(cos(nf), sin(nf), -sin(nf), cos(nf)) * objectNormal.xz;`);
  return [gulls, pigeons];
}
