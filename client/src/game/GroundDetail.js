// Everything that makes the ground more than a flat colour: shader weathering, road markings and small extras
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHAPES } from './Sculptor.js';
import './NightLight.js'; // uCityNight
import { BRIDGES, BRIDGE_SPANS, ROADS, getTerrainHeight, isPointOnLand } from '../config/worldData.js';
import { SHORE_LINE } from '../config/beachLayout.js';

export { SHORE_LINE };

// Sunny straw, lush shade and mowing stripes, in world metres. The lawns and the blades on them share this.
export const LAWN_GLSL = `
vec3 lawnPatch(vec2 at, float stripe) {
  vec4 wide = texture2D(uGroundNoise, at / 41.0);
  vec4 near = texture2D(uGroundNoise, at / 11.3);
  float dry = smoothstep(0.5, 0.74, wide.g * 0.65 + near.r * 0.35);
  float lush = smoothstep(0.46, 0.66, wide.a) * (1.0 - dry);
  vec3 tone = mix(vec3(1.0), vec3(1.34, 1.14, 0.84), dry);
  tone = mix(tone, vec3(0.74, 0.86, 0.86), lush);
  if (stripe > 0.0) tone = mix(vec3(1.0), tone, 0.45); // tended turf is evener
  tone *= 0.98 + 0.34 * (near.g - 0.5) + 0.2 * (texture2D(uGroundNoise, at / 173.0).r - 0.5);
  // a touch of blue: under the warm sun and grade the bare green turns acid
  return tone * vec3(0.95, 0.98, 1.2) * (1.0 + stripe * clamp(sin(at.x * 1.43) * 3.0, -1.0, 1.0));
}`;

// Green swallows the violet night light: the lawns keep a little moonlit teal, or they read as black holes
export const LAWN_NIGHT_GLSL = `#include <emissivemap_fragment>
  totalEmissiveRadiance += (diffuseColor.rgb * 0.24 + vec3(0.002, 0.013, 0.014)) * uCityNight[ 0 ] * uCityNight[ 0 ];`;

// Changes a standard material so the ground is laid out in world metres and never repeats visibly.
//   noise: the shared noise texture      tile: metres per copy of the map (0 keeps the mesh's own UVs)
//   turn: mixes in a turned second copy  macro: how strong the light and dark patches are
//   sides: brightness of upright faces   kind: 'road' spills, 'sand' wet edge and tide line, 'rock' strata and paths,
//   'lawn' and 'mown' (striped) grass
export function weatherGround(material, { noise, tile = 0, turn = false, macro = 0.16, sides = 1, kind = '' }) {
  const grass = kind === 'lawn' || kind === 'mown';
  const metres = (v) => v.toFixed(3);
  const sample = !tile
    ? 'texture2D(map, vMapUv)'
    : `texture2D(map, gUv / ${metres(tile)})`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGroundNoise = { value: noise };
    if (kind === 'sand') shader.uniforms.uShore = { value: SHORE_LINE.map(([x, z]) => new THREE.Vector2(x, z)) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundAt;\nvarying float vGroundUp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vGroundAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vGroundUp = normalize(mat3(modelMatrix) * objectNormal).y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uGroundNoise;
varying vec3 vGroundAt;
varying float vGroundUp;
${kind === 'sand' ? 'uniform vec2 uShore[9];' : ''}
${grass ? LAWN_GLSL : ''}`)
      .replace('#include <map_fragment>', `
  vec2 gAt = vGroundAt.xz;
  vec2 gUv = gAt + step(vGroundUp, 0.5) * vGroundAt.y;
  vec4 gWide = texture2D(uGroundNoise, gAt / 173.0);
  vec4 gNear = texture2D(uGroundNoise, gAt / 29.0);
  float gWet = 0.0;
#ifdef USE_MAP
  vec4 gTex = ${sample};
  ${turn && tile ? `gTex = mix(gTex, texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * gUv / ${metres(tile * 1.37)}), smoothstep(0.4, 0.6, gNear.a));` : ''}
  diffuseColor *= gTex;
#endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= 1.0 + ${macro.toFixed(3)} * ((gWide.r - 0.5) * 1.7 + (gNear.g - 0.5));
  diffuseColor.rgb *= mix(${sides.toFixed(3)}, 1.0, step(0.5, vGroundUp));
  ${grass ? `
  // a second, far larger copy of the texture, turned: no tile can be told from the next.
  // Blurred 8 texels (mip bias 3), or its blades would be 30 cm smears underfoot
  vec3 gFar = texture2D(map, mat2(0.6, -0.8, 0.8, 0.6) * gUv / ${metres(tile * 6.3)}, 3.0).rgb / max(texture2D(map, gUv, 16.0).rgb, vec3(0.01));
  diffuseColor.rgb *= mix(vec3(1.0), gFar, 0.4) * lawnPatch(gAt, ${kind === 'mown' ? '0.095' : '0.0'});` : ''}
  ${kind === 'road' ? `
  float gSpill = texture2D(uGroundNoise, gAt / 47.0).a;
  diffuseColor.rgb *= 1.0 - 0.2 * smoothstep(0.74, 0.86, gSpill) * (0.6 + 0.4 * gNear.b);
  diffuseColor.rgb *= 1.0 + 0.08 * smoothstep(0.7, 0.74, gWide.a);` : ''}
  ${kind === 'sand' ? `
  float gShore = uShore[0].x;
  for (int i = 0; i < 8; i++) {
    float t = clamp((gAt.y - uShore[i].y) / (uShore[i + 1].y - uShore[i].y), 0.0, 1.0);
    gShore = mix(gShore, mix(uShore[i].x, uShore[i + 1].x, t), step(uShore[i].y, gAt.y));
  }
  // the high-water mark swings in long scallops
  float gInland = gShore - gAt.x + sin(gAt.y * 0.23) * 0.7 + sin(gAt.y * 0.071 + 2.0) * 1.3 + (gNear.g - 0.5) * 1.2;
  float gSea = step(423.0, gAt.x) * step(gAt.x, 540.0); // only the Atlantic shore has a wet edge
  gWet = (0.75 * (1.0 - smoothstep(2.6, 3.8, gInland)) + 0.25 * (1.0 - smoothstep(3.8, 7.0, gInland))) * gSea;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.37, 0.31), gWet);
  // coarse grains close to the camera, gone before they can shimmer
  diffuseColor.rgb *= 1.0 + (texture2D(uGroundNoise, gAt / 3.1).b - 0.5) * 0.14 * clamp(1.0 - length(fwidth(gAt)) * 14.0, 0.0, 1.0);
  // the foam leaves a pale broken line where the last wave stopped
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.84, 0.76), exp(-pow((gInland - 2.2 - sin(gAt.y * 0.9) * 0.25 - (gNear.r - 0.5) * 1.6) / 0.11, 2.0)) * gSea * 0.45 * smoothstep(0.42, 0.62, gNear.b));
  // soft swells: warm hollows and pale crests, so a wide stretch is never one flat tone
  float gDune = smoothstep(0.34, 0.66, texture2D(uGroundNoise, gAt / vec2(37.0, 61.0)).g);
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.94, 0.91, 0.87), vec3(1.05, 1.045, 1.03), gDune), 1.0 - gWet);
  // trodden into small hollows, each lit on one side (the slope of the noise towards the sun); deeper where people walk most
  float gChurn = smoothstep(0.42, 0.62, texture2D(uGroundNoise, gAt / 61.0).a) * (1.0 - gWet);
  float gDent = texture2D(uGroundNoise, gAt / 6.1).g - texture2D(uGroundNoise, (gAt + vec2(0.1, 0.13)) / 6.1).g;
  diffuseColor.rgb *= 1.0 + clamp(gDent, -0.16, 0.16) * (0.5 + 1.3 * gChurn) * (1.0 - gWet) * clamp(1.4 - length(fwidth(gAt)) * 9.0, 0.0, 1.0);
  // the sand under the front umbrellas is raked every morning; the lines fade out before they can shimmer
  float gRake = smoothstep(4.8, 5.6, gInland) * (1.0 - smoothstep(16.6, 17.6, gInland)) * gSea * (1.0 - gChurn);
  diffuseColor.rgb *= 1.0 + 0.05 * sin(gAt.x * 17.0) * gRake * clamp(1.5 - fwidth(gAt.x) * 6.0, 0.0, 1.0);
  // the beach patrol drives the same line every morning: two ruts with a tread
  float gRut = abs(abs(gInland - 21.0 - sin(gAt.y * 0.031) * 3.0) - 0.8);
  float gTread = 0.6 + 0.4 * step(0.5, fract(gAt.y * 2.6 + gRut * 3.0));
  diffuseColor.rgb *= 1.0 - 0.2 * (1.0 - smoothstep(0.14, 0.24, gRut)) * gTread * gSea;
  float gGrit = texture2D(uGroundNoise, gAt / 9.0).b;
  float gTide = exp(-pow((gInland - 11.0 - (gNear.r - 0.5) * 3.0) / 0.6, 2.0)) * gSea;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.21, 0.11), 0.7 * gTide * smoothstep(0.55, 0.8, gGrit));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.8, 0.72), exp(-pow((gInland - 8.3) / 0.4, 2.0)) * gSea * smoothstep(0.35, 0.75, gGrit) * 0.6);` : ''}
  ${kind === 'rock' ? `
  float gBare = smoothstep(0.03, 0.16, 1.0 - vGroundUp) + smoothstep(16.0, 24.0, vGroundAt.y);
  float gBand = texture2D(uGroundNoise, vec2(gAt.x / 420.0, vGroundAt.y / 31.0 + gNear.r * 0.12)).g;
  diffuseColor.rgb *= mix(1.0, 0.45 + 1.1 * gBand, clamp(gBare, 0.0, 1.0));
  float gSoft = 1.0 - clamp(gBare, 0.0, 1.0);
  float gDry = smoothstep(0.5, 0.68, texture2D(uGroundNoise, gAt / 89.0).g);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.32, 1.1, 0.78), gDry * gSoft);
  float gDirt = smoothstep(0.62, 0.74, texture2D(uGroundNoise, mat2(0.6, -0.8, 0.8, 0.6) * gAt / 53.0).r);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.19, 0.09), gDirt * 0.28 * gSoft);
  // fine detail only close by: a few metres of noise repeated over a whole mountain reads as a grid from afar
  float gClose = 1.0 - smoothstep(20.0, 60.0, distance(vGroundAt, cameraPosition));
  float gGrain = texture2D(uGroundNoise, gUv / 11.0).b;
  diffuseColor.rgb *= 1.0 + gClose * (0.5 * (texture2D(uGroundNoise, gUv / 4.0).r - 0.5) + 0.28 * (gGrain - 0.5));
  diffuseColor.rgb *= 1.0 + 0.24 * (texture2D(uGroundNoise, mat2(0.8, -0.6, 0.6, 0.8) * gUv / 67.0).g - 0.5);
  // two footpaths wind up to the summit
  float gUp = clamp((-790.0 - gAt.y) / 320.0, 0.0, 1.0);
  float gPath = min(abs(gAt.x - mix(-575.0, -480.0, gUp) - 22.0 * sin(gUp * 9.0)), abs(gAt.x - mix(-335.0, -420.0, gUp) + 18.0 * sin(gUp * 8.0)));
  gPath = (1.0 - smoothstep(1.1, 2.2, gPath + (gNear.g - 0.5) * 2.0)) * step(-1110.0, gAt.y) * step(gAt.y, -790.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.36, 0.2) * (0.8 + 0.4 * gGrain), gPath);` : ''}`);
    // the mountain too: its blades glow like the lawn's, and stood out bright on a black slope
    if (grass || kind === 'rock') shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', LAWN_NIGHT_GLSL);
    if (grass) {
      shader.fragmentShader = shader.fragmentShader
        // lit as flat ground on every face: the few centimetres of a lawn slab's side showed as a pale ruled line
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));');
    }
    if (kind === 'sand') {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.56, gWet * gWet);'
      );
    }
  };
  material.customProgramCacheKey = () => ['ground', tile, turn, macro, sides, kind].join();
  return material;
}

// A golf bunker: sand, shaded where it drops under a lip of longer grass
const BUNKER_RINGS = [[0, 1, 1, 1], [0.82, 1, 1, 1], [0.93, 0.66, 0.6, 0.55], [1, 0.9, 0.9, 0.85], [1.01, 0.2, 0.55, 0.25], [1.13, 0.2, 0.55, 0.25]];
// A putting green: pale, closely cut turf inside a darker collar
export const GREEN_RINGS = [[0, 1.08, 1.12, 1], [0.86, 1.08, 1.12, 1], [0.87, 0.74, 0.82, 0.8], [1, 0.74, 0.82, 0.8]];

// A ragged disc, coloured ring by ring. Lies in XY like a CircleGeometry.
export function bunkerGeometry(rings = BUNKER_RINGS) {
  const n = 40;
  const pos = [];
  const col = [];
  const index = [];
  for (const [r, ...color] of rings) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = r * (1 + 0.15 * Math.sin(3 * a + 1) + 0.07 * Math.sin(5 * a + 2.3));
      pos.push(Math.cos(a) * k, Math.sin(a) * k, 0);
      col.push(...color);
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [ring * n + i, ring * n + ((i + 1) % n)];
      if (ring) index.push(a, b + n, b);
      index.push(a, a + n, b + n);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setIndex(index);
  return geometry;
}

// A north-south strip that stops at every cross street instead of lying across it
export function stripGeometry(width, height, x, y, z0, z1) {
  const cross = ROADS.horizontal.filter((h) => h.minX <= x && h.maxX >= x && h.z > z0 && h.z < z1).sort((a, b) => a.z - b.z);
  const edges = [z0, ...cross.flatMap((h) => [h.z - h.width / 2, h.z + h.width / 2]), z1];
  const parts = [];
  for (let i = 0; i < edges.length; i += 2) {
    parts.push(new THREE.BoxGeometry(width, height, edges[i + 1] - edges[i]).translate(x, y, (edges[i] + edges[i + 1]) / 2));
  }
  const geometry = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return geometry;
}

// ---------------------------------------------------------------------------
// Road markings: one mesh for every crossing, stop line, arrow, tactile strip and bridge joint
// ---------------------------------------------------------------------------
const WHITE = '#e9e6dc';
const YELLOW = '#e6ad33';
const JOINT = '#55524e';
const PAINT_Y = 0.058;

export function roadMarkings() {
  const pos = [];
  const uv = [];
  const col = [];
  const index = [];
  const color = new THREE.Color();
  // corners go round so that the face looks up
  const face = (points, uvs, hex) => {
    const first = pos.length / 3;
    color.set(hex);
    points.forEach(([x, y, z], i) => {
      pos.push(x, y, z);
      uv.push(...uvs[i]);
      col.push(color.r, color.g, color.b);
    });
    for (let i = 2; i < points.length; i++) index.push(first, first + i - 1, first + i);
  };
  // A road's own frame: 'at' runs along it, 'off' across
  const frame = (vertical, line) => (at, off) => (vertical ? [line + off, at] : [at, line + off]);
  // a flat rectangle from at0..at1, off0..off1; the worn-paint texture runs along its longer side
  const rect = (point, at0, at1, off0, off1, hex, y = PAINT_Y, tactile = false) => {
    const long = Math.abs(at1 - at0) > Math.abs(off1 - off0);
    const u0 = ((at0 * 7 + off0 * 3) % 31) / 31;
    const corners = [[at0, off0], [at0, off1], [at1, off1], [at1, off0]];
    const uvs = corners.map(([at, off]) => {
      const along = (long ? at - at0 : off - off0) / 4;
      const across = long ? (off - off0) / (off1 - off0) : (at - at0) / (at1 - at0);
      return tactile ? [(at - at0) / 2.4, 0.06 + 0.36 * ((off - off0) / (off1 - off0))] : [u0 + along, 0.56 + 0.4 * across];
    });
    const points = corners.map(([at, off]) => {
      const [x, z] = point(at, off);
      return [x, y, z];
    });
    const [a, b, , d] = points;
    const up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]);
    face(up > 0 ? points : [...points].reverse(), up > 0 ? uvs : [...uvs].reverse(), hex);
  };
  const arrow = (point, tip, back, off) => {
    const dir = Math.sign(tip - back);
    rect(point, back, tip - dir * 1.1, off - 0.12, off + 0.12, WHITE);
    const head = [[tip - dir * 1.1, off - 0.45], [tip - dir * 1.1, off + 0.45], [tip, off]];
    const points = head.map(([at, o]) => {
      const [x, z] = point(at, o);
      return [x, PAINT_Y, z];
    });
    const [a, b, c] = points;
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    face(up > 0 ? points : [a, c, b], [[0.1, 0.6], [0.3, 0.6], [0.2, 0.9]], WHITE);
  };

  const sides = [
    ...ROADS.vertical.map((r) => ({ r, vertical: true, line: r.x, from: r.minZ, to: r.maxZ, cross: ROADS.horizontal.filter((h) => r.x >= h.minX && r.x <= h.maxX && h.z >= r.minZ && h.z <= r.maxZ).map((h) => [h.z, h.width / 2]) })),
    ...ROADS.horizontal.map((r) => ({ r, vertical: false, line: r.z, from: r.minX, to: r.maxX, cross: ROADS.vertical.filter((v) => r.z >= v.minZ && r.z <= v.maxZ && v.x >= r.minX && v.x <= r.maxX).map((v) => [v.x, v.width / 2]) })),
  ];
  for (const { r, vertical, line, from, to, cross } of sides) {
    const point = frame(vertical, line);
    const half = r.width / 2;
    const clearOfCrossings = (at, reach) => !cross.some(([c, h]) => Math.abs(at - c) < h + reach);
    for (const [c, ch] of cross) {
      for (const dir of [-1, 1]) {
        const mid = c + dir * (ch + 1.7);
        if (mid - 1.4 < from || mid + 1.4 > to || !clearOfCrossings(mid, 0.4)) continue;
        for (let off = -half + 0.9; off <= half - 0.9; off += 1.15) rect(point, mid - 1.2, mid + 1.2, off - 0.3, off + 0.3, WHITE);
        // Traffic keeps right: going up 'at' that is -off on an avenue, +off on a cross street
        const right = (vertical ? -1 : 1) * -dir;
        const stop = c + dir * (ch + 3.7);
        if (clearOfCrossings(stop, 0.6)) rect(point, stop - 0.22, stop + 0.22, ...[right * 0.3, right * (half - 0.6)].sort((a, b) => a - b), WHITE);
        const tip = stop + dir * 5;
        const back = tip + dir * 3;
        if (back > from && back < to && clearOfCrossings(back, 9) && clearOfCrossings(tip, 4)) arrow(point, tip, back, right * half * 0.26);
        // bumpy yellow paving where the crossing meets the pavement
        for (const side of [-1, 1]) {
          const [x, z] = point(mid, side * (half + 0.7));
          if (!isPointOnLand(x, z, 0.3) || getTerrainHeight(x, z) > 0.05) continue;
          rect(point, mid - 1.2, mid + 1.2, ...[side * (half + 0.3), side * (half + 0.95)].sort((a, b) => a - b), YELLOW, 0.146, true);
        }
      }
    }
  }
  // Expansion joints over every bridge pier
  for (const br of BRIDGES) {
    const vertical = br.orientation === 'vertical';
    const point = frame(vertical, vertical ? br.x : br.z);
    for (const [a, b] of BRIDGE_SPANS[br.id] || []) {
      const count = Math.max(1, Math.floor((b - a) / (vertical ? 28 : 26))) + 1;
      for (let k = 0; k <= count; k++) {
        const at = a + (k / count) * (b - a);
        for (const e of [-0.09, 0.09]) rect(point, at + e - 0.035, at + e + 0.035, -br.width / 2 + 0.2, br.width / 2 - 0.2, JOINT, PAINT_Y + 0.001);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setIndex(index);
  return geometry;
}

// ---------------------------------------------------------------------------
// Small extras, drawn only from close by
// ---------------------------------------------------------------------------
function shape(triangles) {
  const out = { pos: [], nor: [], index: [], tone: [] };
  for (const { points, normal, tones = [1, 1, 1] } of triangles) {
    const first = out.tone.length;
    points.forEach((p, i) => {
      out.pos.push(...p);
      out.nor.push(...normal);
      out.tone.push(tones[i]);
    });
    out.index.push(first, first + 1, first + 2);
  }
  return out;
}
const around = (n, f) => Array.from({ length: n }, (_, i) => f(i, (i / n) * Math.PI * 2));

// Five pointed blades leaning outwards; every front faces away from the middle
SHAPES.gTuft = shape(around(5, (i, a) => {
  const [c, s] = [Math.cos(a + i * 0.4), Math.sin(a + i * 0.4)];
  const base = (e) => [c * 0.14 - s * 0.11 * e, -0.5, s * 0.14 + c * 0.11 * e];
  const lean = 0.28 + (i % 3) * 0.14;
  return { points: [base(1), base(-1), [c * lean, 0.5 - (i % 2) * 0.28, s * lean]], normal: [c * 0.6, 0.8, s * 0.6], tones: [0.72, 0.72, 1.18] };
}));
// A five-petal head lying flat
SHAPES.gHead = shape(around(5, (i, a) => {
  const p = (d) => [Math.cos(a + d) * 0.5, 0, Math.sin(a + d) * 0.5];
  return { points: [[0, 0.3, 0], p(0.55), p(-0.55)], normal: [0, 1, 0], tones: [0.55, 1.1, 1.1] };
}));
// A scallop shell: ribs fanning from the hinge
SHAPES.gShell = shape(around(5, (i) => {
  const p = (k) => {
    const a = (k / 5) * Math.PI * 1.3 - 0.15 * Math.PI;
    return [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5 - 0.15];
  };
  return { points: [[0, 0.5, -0.2], p(i + 1), p(i)], normal: [0, 1, 0], tones: i % 2 ? [1.05, 0.8, 0.8] : [1.1, 1.1, 1.1] };
}));
// A bare footprint pressed into the sand: an oval with a darker heel
SHAPES.gPrint = shape(around(6, (i) => {
  const p = (k) => [Math.cos((k / 6) * Math.PI * 2) * 0.5, 0, Math.sin((k / 6) * Math.PI * 2) * 0.5];
  return { points: [[0, 0, 0.1], p(i + 1), p(i)], normal: [0, 1, 0], tones: [0.82, 1, 1] };
}));
// A pointed leaf or petal, lying almost flat
SHAPES.gLeaf = shape([1, -1].map((e) => ({ points: e > 0 ? [[0, 0, -0.5], [0, 0, 0.5], [0.3, 0.6, 0]] : [[0, 0, 0.5], [0, 0, -0.5], [-0.3, 0.3, 0]], normal: [0, 1, 0], tones: [0.85, 1.05, 1.1] })));
// A rough stone: two uneven rings and a top
SHAPES.gRock = shape(around(6, (i) => {
  const ring = (k, y, r) => {
    const j = k % 6;
    const a = (j / 6) * Math.PI * 2 + (y > 0 ? 0.4 : 0);
    const bump = 1 + 0.22 * Math.sin(j * 2.7 + y * 9);
    return [Math.cos(a) * r * bump, y * bump, Math.sin(a) * r * bump];
  };
  const [a, b, c, d] = [ring(i, -0.5, 0.5), ring(i + 1, -0.5, 0.5), ring(i + 1, 0.22, 0.36), ring(i, 0.22, 0.36)];
  const out = [(a[0] + b[0]) * 1.2, 0.5, (a[2] + b[2]) * 1.2];
  return [
    { points: [a, c, b], normal: out, tones: [0.8, 1, 0.8] },
    { points: [a, d, c], normal: out, tones: [0.8, 1.05, 1] },
    { points: [d, [0, 0.5, 0], c], normal: [out[0] * 0.4, 1, out[2] * 0.4], tones: [1.05, 1.15, 1] },
  ];
}).flat());

const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const pick = (list, v) => list[Math.floor(v * list.length) % list.length];

const GRASS = ['#5f8a40', '#74984a', '#527a38', '#87a458', '#688f3e'];
// what lies under a crown: blossom under the flowering trees, dry and green leaves under the rest
const FALLEN = {
  jacaranda: ['#b896ea', '#a47cd8', '#cbb0f2'],
  flame: ['#ee5a32', '#f4762e', '#d94a30'],
  other: ['#c9a13f', '#a9782f', '#8f9a3c', '#b98a3a'],
};
const PETALS = ['#f7f3e8', '#ffd23f', '#ff6f9c', '#c77dff', '#ff8c42'];
const SHELLS = ['#fff1e0', '#e8988a', '#b98f6e', '#fffaf0', '#c97f6a'];

// Shapes are added around (0, 0), so their own coordinates are world coordinates
function tuft(s, x, y, z, r) {
  const h = 0.2 + r * 0.22;
  s.add('gTuft', x, y + h / 2, z, h * 1.7, h, h * 1.7, pick(GRASS, hash(z, x)), { near: true, leaf: true, ry: r * 17 });
}
function flowers(s, x, y, z, r) {
  const petals = pick(PETALS, hash(x + 3, z));
  for (let i = 0; i < 3; i++) {
    const [fx, fz] = [x + (hash(i, x) - 0.5) * 0.7, z + (hash(z, i) - 0.5) * 0.7];
    // slim stems only, the blades are the leaves: a full tuft stood out as a black spike at night
    s.add('gTuft', fx, y + 0.09, fz, 0.12, 0.18, 0.12, '#87a458', { near: true, leaf: true, ry: r * 17 + i });
    s.add('gHead', fx, y + 0.17 + r * 0.08 + i * 0.015, fz, 0.13, 0.1, 0.13, petals, { near: true, ry: i + r * 9 });
  }
}

// Lawn extras: a flower cluster here and there (the grass itself is GrassBlades)
function lawn(s, x0, x1, z0, z1, step, ok, y = 0.05) {
  for (let x = x0; x < x1; x += step) {
    for (let z = z0; z < z1; z += step) {
      const [px, pz, r] = [x + hash(x, z) * step, z + hash(z, x) * step, hash(x + 9, z - 4)];
      if (r > 0.93 && px <= x1 && pz <= z1 && ok(px, pz)) flowers(s, px, y, pz, r);
    }
  }
}

// Strips that are lawn from end to end: the parks by the beach, the harbour and the studio gardens
export const PARKS = [
  [318.6, 326.2, -372, 380], [-163.4, -152.6, -358, -312], [-163.4, -152.6, -273, -184],
  [-163.4, -152.6, -144, 54], [-163.4, -152.6, 98, 200], [-35, 35, -341, -319],
];

// free(x, z, pad): the spot is open ground in town; taken(x, z): something else already lies there;
// trees: [x, z, kind] of every tree, for what has fallen under it
export function* scatterGround(s, { free, taken, trees = [] }) {
  s.at(0, 0);
  for (const [x, z, kind] of trees) {
    const colors = FALLEN[kind] || FALLEN.other;
    // the park strips stand a few centimetres proud of the island lawn and would swallow the leaves
    const top = PARKS.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1) ? 0.07 : 0.045;
    for (let i = 0; i < 9; i++) {
      // thickest near the trunk, a few blown further
      const [a, d] = [hash(x + i, z) * 6.3, 0.35 + hash(z, x + i) ** 2 * 2.6];
      const size = 0.15 + hash(i, z) * 0.1;
      s.add('gLeaf', x + Math.cos(a) * d, top + i * 0.002, z + Math.sin(a) * d, size, 0.04, size, pick(colors, hash(i, x)), { near: true, shade: 1, ry: a * 3 });
    }
  }

  yield;
  // weeds in the joints where the cross-street pavements meet the grass
  for (const r of ROADS.horizontal) {
    for (const side of [-1, 1]) {
      for (let at = r.minX + 1.6; at < r.maxX; at += 1.6) {
        const q = hash(at, r.z + side);
        const z = r.z + side * (r.width / 2 + 3.18);
        if (q < 0.72 || !free(at, z, 0.1)) continue;
        s.add('gTuft', at, 0.17, z, 0.14 + q * 0.12, 0.08, 0.1 + q * 0.08, q > 0.86 ? '#9ab35c' : '#86a552', { near: true, leaf: true, ry: q * 40 });
      }
    }
  }

  for (const [x0, x1, z0, z1] of PARKS) {
    yield;
    lawn(s, x0, x1, z0, z1, 1.4, (x, z) => free(x, z, 0.4));
  }

  // The verges behind the pavements, denser in the middle of town
  for (const [r, vertical] of [...ROADS.vertical.map((v) => [v, true]), ...ROADS.horizontal.map((h) => [h, false])]) {
    yield;
    const [from, to, line] = vertical ? [r.minZ, r.maxZ, r.x] : [r.minX, r.maxX, r.z];
    for (const side of [-1, 1]) {
      for (let at = from; at < to; at += 3) {
        const central = vertical ? Math.abs(line) < 500 && Math.abs(at) < 500 : Math.abs(at) < 500 && Math.abs(line) < 500;
        // every map-wide tuft costs memory, so the outskirts get half as many
        if (!central && Math.floor(at / 3) % 2) continue;
        const a = at + hash(at, line) * 3;
        const off = side * (r.width / 2 + 3.6 + hash(line + side, at) * 5);
        const [x, z] = vertical ? [line + off, a] : [a, line + off];
        const q = hash(x, z);
        if (q > 0.94 && free(x, z, 0.4) && !taken(x, z)) flowers(s, x, 0, z, q);
      }
    }
  }

  yield;
  // The beaches: shells thick along the tide line, stones, dune grass and walkers' footprints
  const near = { near: true };
  const sandFree = (x, z) => free(x, z, 0.3);
  for (let i = 0; i < SHORE_LINE.length - 1; i++) {
    const [[x0, z0], [x1, z1]] = [SHORE_LINE[i], SHORE_LINE[i + 1]];
    for (let z = z0; z < z1; z += 1.5) {
      const shore = x0 + ((x1 - x0) * (z - z0)) / (z1 - z0);
      const r = hash(z, shore);
      const inland = 9 + hash(shore, z) * 4;
      s.add('gShell', shore - inland, 0.012, z + r, 0.14 + r * 0.12, 0.08, 0.14 + r * 0.12, pick(SHELLS, hash(r, z)), { ...near, ry: r * 40 });
      const far = 13 + r * (shore - 440);
      if (r > 0.45) s.add('gShell', shore - far, 0.012, z - r, 0.12, 0.06, 0.12, pick(SHELLS, r), { ...near, ry: r * 23 });
      if (r < 0.14) s.add('gRock', shore - far * 0.7, 0.04, z, 0.12 + r, 0.09 + r * 0.4, 0.16 + r, '#9c8e7c', { ...near, ry: r * 60 });
      // a starfish now and then
      if (r > 0.965) s.add('gHead', shore - inland + 0.8, 0.02, z, 0.42, 0.14, 0.42, '#e8804a', { ...near, ry: r * 90 });
      if (r > 0.62 && sandFree(424.5 + r * 3, z)) tuft(s, 424.5 + hash(z, r) * 2.8, 0, z, 0.7 + r * 0.6);
    }
  }
  for (const [x0, x1, z0, z1] of [[331, 396, -370, 370], [430, 468, -640, 620]]) {
    for (let z = z0, i = 0; z < z1; z += 23, i++) {
      let x = x0 + hash(i, x0) * (x1 - x0);
      let a = hash(x0, i) * 6.3;
      let at = z;
      for (let step = 0; step < 26; step++) {
        a += (hash(step, i) - 0.5) * 0.5;
        x += Math.sin(a) * 0.62;
        at += Math.cos(a) * 0.62;
        if (x < x0 || x > x1) break;
        const side = step % 2 ? 0.14 : -0.14;
        s.add('gPrint', x + Math.cos(a) * side, 0.006, at - Math.sin(a) * side, 0.13, 1, 0.3, '#b7935f', { ...near, ry: a, shade: 1 });
      }
      // a bleached log with a stub of a branch
      const [lx, lz, turn] = [x0 + hash(z, x1) * (x1 - x0), z + 6, hash(x1, z) * 6.3];
      if (sandFree(lx, lz)) {
        // a fat trunk, a thinner end bent away and a branch stump: anything slimmer reads as a dropped rifle
        const [c, k] = [Math.cos(turn), Math.sin(turn)];
        s.add('post', lx, 0.13, lz, 0.32, 1.3, 0.32, '#cdb797', { ...near, rz: Math.PI / 2, ry: turn });
        s.add('post', lx + c * 0.9, 0.09, lz - k * 0.9 - c * 0.14, 0.2, 0.75, 0.2, '#dac8aa', { ...near, rz: Math.PI / 2, ry: turn + 0.5 });
        s.add('post', lx - c * 0.2, 0.34, lz + k * 0.2, 0.13, 0.5, 0.13, '#bfa888', { ...near, rz: 0.45, ry: turn + 0.8 });
      }
      // and patches of pebbles and broken shell
      for (let k = 0; k < 4; k++) {
        const [px, pz] = [x0 + hash(z + k, i) * (x1 - x0), z + 2 + k * 5.5];
        for (let j = 0; j < 7; j++) {
          const [dx, dz] = [(hash(j, pz) - 0.5) * 1.6, (hash(px, j) - 0.5) * 1.6];
          if (!sandFree(px + dx, pz + dz)) continue;
          if (j % 3) s.add('gRock', px + dx, 0.02, pz + dz, 0.09 + hash(dx, dz) * 0.1, 0.05, 0.1, pick(['#9c8e7c', '#857a6e', '#c4b49c'], hash(dz, dx)), { ...near, ry: j * 2 });
          else s.add('gShell', px + dx, 0.012, pz + dz, 0.16, 0.08, 0.16, pick(SHELLS, hash(pz, dx)), { ...near, ry: j });
        }
      }
    }
  }

  yield;
  // Loose rocks and clumps on the mountain, away from the road
  for (let x = -640; x < -260; x += 7.5) {
    for (let z = -1215; z < -800; z += 7.5) {
      const [px, pz, r] = [x + hash(x, z) * 7, z + hash(z, x) * 7, hash(x - 5, z + 2)];
      const climb = Math.max(0, Math.min(1, (-775 - pz) / 335));
      if (Math.abs(px + 450 - Math.sin(climb * Math.PI * 2) * 38) < 11 || Math.hypot(px + 450, pz + 1140) < 46) continue;
      const y = getTerrainHeight(px, pz);
      // no tufts here: the blades grow on the slope, and fixed ones stood out black against it at night
      if (y < 0.5 || r <= 0.55) continue;
      const size = 0.4 + (r - 0.55) * 2.6;
      s.add('gRock', px, y + size * 0.15, pz, size * 1.3, size * 0.8, size, pick(['#9a7a6c', '#8c7a76', '#a98d78'], hash(px, pz)), { ...near, ry: r * 30 });
    }
  }

  // Outcrops show from afar; bushes only from close by
  for (let x = -640; x < -260; x += 23) {
    for (let z = -1215; z < -800; z += 23) {
      const [px, pz, r] = [x + hash(x, z + 1) * 20, z + hash(z, x + 1) * 20, hash(x + 2, z - 7)];
      const climb = Math.max(0, Math.min(1, (-775 - pz) / 335));
      if (Math.abs(px + 450 - Math.sin(climb * Math.PI * 2) * 38) < 16 || Math.hypot(px + 450, pz + 1140) < 60) continue;
      if (getTerrainHeight(px, pz) < 1.5) continue;
      for (let k = 0; k < 3; k++) {
        const [bx, bz] = [px + (hash(k, pz) - 0.5) * 5, pz + (hash(px, k) - 0.5) * 5];
        const size = (r > 0.55 ? 3.2 : 1.4) * (0.5 + hash(bx, bz));
        const by = getTerrainHeight(bx, bz);
        if (r > 0.55) s.add('gRock', bx, by + size * 0.08, bz, size * 1.4, size * 0.75, size, pick(['#8f776c', '#7f716c', '#9d8470'], hash(bz, bx)), { ry: r * 40 + k });
        else if (by < 40) {
          const green = pick(['#41682f', '#557a34', '#6d8a3c'], hash(k, bz));
          s.add('clump', bx, by + size * 0.24, bz, size * 0.9, size * 0.62, size * 0.9, green, { near: true, ry: k * 2 + r * 9 });
        }
      }
    }
  }

  // Balusters between the rails of every bridge
  for (const br of BRIDGES) {
    const vertical = br.orientation === 'vertical';
    for (const [a, b] of BRIDGE_SPANS[br.id] || []) {
      for (let at = a + 0.8; at < b - 0.8; at += 1.5) {
        for (const side of [-1, 1]) {
          const off = side * (br.width / 2 + 0.18);
          const [x, z] = vertical ? [br.x + off, at] : [at, br.z + off];
          s.add('post', x, 0.66, z, 0.13, 0.66, 0.13, '#d9d0c0', near);
        }
      }
    }
  }
}
