import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VehicleRig } from './VehicleMesh.js';
import { VEHICLE_SPECS } from '../config/vehicleSpecs.js';

// A real vehicle is some 35 draw calls and 19 thousand triangles. Far from the camera all vehicles of
// one model are drawn together instead, as copies of one light shape made from that model's own rig.
const FAR_FROM = 62;
const NEAR_AGAIN = 56; // a gap between the two, or a car at the border would flip every frame
const NORMAL_VIEW = Math.tan((30 * Math.PI) / 180);
const MAX_COPIES = 96; // of one model; the rest stay real
const MAX_SHADOWS = 512; // of all models together
const SHADOW_PLANE = new THREE.PlaneGeometry(1, 1);
const TRIANGLES = 1450;
const REAL_KINDS = new Set(['boat', 'heli', 'plane']);
const PAINT = 1;
const LAMP = 2;
const CABIN = 3;

// Only an intact vehicle on the ground with nobody in it (or driven by the city) may be replaced.
export function standsIn(o) {
  if (REAL_KINDS.has(VEHICLE_SPECS[o.rig.model]?.category) || o.rig.group.position.y > 1) return false;
  const state = o.meta || o;
  if ((state.hp ?? 100) < (state.maxHp ?? 100) * 0.6 || state.burning) return false;
  if (o.meta) return !o.meta.driverId && !o.meta.passengerIds?.length && !o.meta.submerged;
  return !o.isSecuricar && !(o.wreckedTimer > 0);
}

// One number for a small cube of space, so no strings are built for tens of thousands of corners
const cube = (p, size) => ((Math.round(p.x / size) + 32768) * 65536 + Math.round(p.y / size) + 32768) * 65536 + Math.round(p.z / size);

// Separate pieces of a triangle soup: triangles that share a corner belong together
function pieces(pos) {
  const ids = new Map();
  const at = [];
  const parent = [];
  const root = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const corner = new Int32Array(pos.count);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const key = cube(p.fromBufferAttribute(pos, i), 0.002);
    let id = ids.get(key);
    if (id === undefined) {
      ids.set(key, (id = at.push(p.clone()) - 1));
      parent.push(id);
    }
    corner[i] = id;
    if (i % 3) parent[root(id)] = root(corner[i - (i % 3)]);
  }
  const out = new Map();
  for (let i = 0; i < pos.count; i += 3) {
    const r = root(corner[i]);
    let piece = out.get(r);
    if (!piece) out.set(r, (piece = { points: [], box: new THREE.Box3(), first: i }));
    for (let k = i; k < i + 3; k++) {
      piece.points.push(at[corner[k]]);
      piece.box.expandByPoint(at[corner[k]]);
    }
  }
  return [...out.values()];
}

// Fewer triangles: corners that fall into the same small cube become one
function cluster(points, size) {
  const cells = new Map();
  const merged = [];
  const own = new Map(); // corners repeat, so each is placed once
  const ids = points.map((p) => {
    let id = own.get(p);
    if (id !== undefined) return id;
    const key = cube(p, size);
    id = cells.get(key);
    if (id === undefined) cells.set(key, (id = merged.push({ sum: new THREE.Vector3(), n: 0 }) - 1));
    merged[id].sum.add(p);
    merged[id].n++;
    own.set(p, id);
    return id;
  });
  const corners = merged.map(({ sum, n }) => sum.divideScalar(n));
  const done = new Set();
  const out = [];
  for (let i = 0; i < ids.length; i += 3) {
    let a = ids[i];
    let b = ids[i + 1];
    let c = ids[i + 2];
    if (a === b || b === c || a === c) continue;
    // Turned copies of one triangle are the same; the opposite side of a thin part is not
    if (b < a && b < c) [a, b, c] = [b, c, a];
    else if (c < a && c < b) [a, b, c] = [c, a, b];
    const key = (a * 65536 + b) * 65536 + c;
    if (done.has(key)) continue;
    done.add(key);
    out.push(corners[a], corners[b], corners[c]);
  }
  return out;
}

function boxPoints(box) {
  const size = box.getSize(new THREE.Vector3());
  const g = new THREE.BoxGeometry(size.x, size.y, size.z).translate(...box.getCenter(new THREE.Vector3()).toArray()).toNonIndexed();
  return Array.from({ length: g.attributes.position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i));
}

// One finished part in the form all parts are joined in: shape, colour, and (roughness, shine, kind)
function part(geometry, color, rough, metal, kind) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  const surf = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    colors.set([color.r, color.g, color.b], i * 3);
    surf.set([rough, metal, kind], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 3));
  return g;
}

function wheel(node) {
  const box = new THREE.Box3().setFromObject(node);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const round = (radius, width, color, rough, metal) =>
    part(new THREE.CylinderGeometry(radius, radius, width, 10).rotateZ(Math.PI / 2).translate(centre.x, centre.y, centre.z), new THREE.Color(color), rough, metal, 0);
  return [round(size.y / 2, size.x, '#14141a', 0.85, 0.05), round(size.y * 0.3, size.x + 0.02, '#dce3ee', 0.25, 0.45)];
}

const isGlass = (m) => m.userData.kind === 'glass';

// The body of a rig: every solid mesh and the car glass, but not the wheels, the driver or the soft glows
function bodyMeshes(rig) {
  const skip = new Set([rig.contactShadow, rig.underglowPlane, rig.headlightBeams, rig.nitroFlames, ...rig.wheelMeshes]);
  const out = [];
  const visit = (node) => {
    if (skip.has(node) || !node.visible) return;
    const m = node.material;
    if (node.isMesh && m.blending !== THREE.AdditiveBlending && (isGlass(m) || !(m.transparent && (m.map || m.opacity < 0.6)))) out.push(node);
    node.children.forEach(visit);
  };
  visit(rig.group);
  return out;
}

// A picture on a part (lettering, a chequered band) becomes its commonest colour, roughly its ground
function mapColor(map) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(map.image, 0, 0, 24, 24);
  const { data } = ctx.getImageData(0, 0, 24, 24);
  const seen = new Map();
  let best = [0, 0, 0, 0];
  for (let i = 0; i < 24 * 24 * 4; i += 4) {
    const key = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
    const c = seen.get(key) || [0, 0, 0, 0];
    seen.set(key, c);
    c[0]++; c[1] += data[i]; c[2] += data[i + 1]; c[3] += data[i + 2];
    if (c[0] > best[0]) best = c;
  }
  const [n, r, g, b] = best;
  return new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
}

export function farShape(model, budget = TRIANGLES) {
  const rig = new VehicleRig({ model });
  rig.group.updateMatrixWorld(true);
  const parts = [];
  for (const mesh of bodyMeshes(rig)) {
    const m = mesh.material;
    const head = rig.headlightMats.includes(m);
    const lamp = head || rig.taillightMats.includes(m) || (m.emissive && m.emissiveIntensity > 0.8 && m.emissive.getHex() > 0);
    // from afar the glass house reads as one dark mass; left out, the roof would float over the body
    const glass = isGlass(m);
    const color = glass ? new THREE.Color('#1d2c3c') : head ? new THREE.Color('#fff2b0') : lamp ? m.emissive.clone() : m.color.clone();
    // a bus or camper lit inside up close must not go dark at the swap
    const cabin = m.userData.kind === 'window' && m.userData.lit > 0.3;
    const kind = lamp ? LAMP : cabin ? CABIN : m === rig.paintMat ? PAINT : 0;
    if (kind === PAINT) color.set('#ffffff');
    else if (m.map?.image) color.multiply(mapColor(m.map));
    const soup = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    soup.applyMatrix4(mesh.matrixWorld);
    // Most small colours travel with the corners, so each piece brings its own
    const own = kind === 0 && m.vertexColors && soup.attributes.color;
    for (const { points, box, first } of pieces(soup.attributes.position)) {
      const size = box.getSize(new THREE.Vector3());
      const tone = own ? new THREE.Color().fromBufferAttribute(own, first).multiply(color) : color;
      parts.push({ points, box, size: Math.max(size.x, size.y, size.z), color: tone, kind, glass, rough: m.roughness ?? 0.4, metal: glass ? 0.55 : m.metalness ?? 0 });
    }
    soup.dispose();
  }
  const wheels = rig.wheelMeshes.flatMap(wheel);
  const count = (list) => list.reduce((n, p) => n + p.length / 3, 0);
  let room = budget - count(wheels.map((g) => ({ length: g.attributes.position.count })));
  // Coarser and coarser until it fits: small things go first, lamps last
  let kept;
  for (let cell = 0.07, least = 0.2; ; cell *= 1.2, least *= 1.15) {
    kept = [];
    for (const p of parts) {
      if (p.size < (p.kind === LAMP ? 0.08 : least)) continue;
      const points = p.points.length <= 36 ? p.points : p.size < 0.5 ? boxPoints(p.box) : cluster(p.points, p.glass ? cell * 3 : cell); // a smooth dome takes far coarser cutting
      if (points.length) kept.push({ p, points });
    }
    if (count(kept.map((k) => k.points)) <= room || least > 1.2) break;
  }
  const body = kept.map(({ p, points }) => part(new THREE.BufferGeometry().setFromPoints(points), p.color, p.rough, p.metal, p.kind));
  const all = [...body, ...wheels].map((g) => (g.attributes.normal ? g : toCreasedNormals(g, 0.7)));
  const shape = mergeGeometries(all);
  for (const g of all) g.dispose();
  const plane = rig.contactShadow?.geometry.parameters;
  const shadow = plane && { material: rig.contactShadow.material.clone(), local: rig.contactShadow.matrixWorld.clone().multiply(new THREE.Matrix4().makeScale(plane.width, plane.height, 1)) };
  rig.dispose();
  return { shape, shadow };
}

// Shapes made in the menu, for the next game to take
const ready = new Map();
export function* shapeFarCars() {
  for (const model of Object.keys(VEHICLE_SPECS)) {
    if (ready.has(model) || REAL_KINDS.has(VEHICLE_SPECS[model].category)) continue;
    new VehicleRig({ model }).dispose(); // sculpts it, which is half the work
    yield;
    ready.set(model, farShape(model));
    yield;
  }
}

// Paint takes each copy's own colour; lamps shine on the copies whose lights are on
function copyMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.7 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec3 surf;\nattribute float lit;\nvarying vec3 vSurf;\n${shader.vertexShader.replace(
      '#include <color_vertex>',
      `vColor.rgb = color;
      if (surf.z > 0.5 && surf.z < 1.5) vColor.rgb *= instanceColor;
      if (surf.z > 1.5 && surf.z < 2.5) vColor.rgb *= 0.3 + 0.7 * lit;
      vSurf = vec3(surf.xy, surf.z > 2.5 ? -2.0 : surf.z > 1.5 ? lit * 2.0 : surf.z > 0.5 ? -1.0 : 0.0);`
    )}`;
    shader.fragmentShader = `varying vec3 vSurf;\n${shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      // paint keeps the same little light of its own after dark as up close, or it would dim at the swap
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vSurf.z < -1.5 ? vec3( 0.3, 0.17, 0.06 ) * uCityNight[ 0 ] : diffuseColor.rgb * ( vSurf.z < -0.5 ? 0.13 * uCityNight[ 0 ] : vSurf.z );')}`;
  };
  return material;
}

function instances(scene, geometry, material, room = MAX_COPIES) {
  const mesh = new THREE.InstancedMesh(geometry, material, room);
  mesh.frustumCulled = false; // each copy is culled before it is added
  mesh.count = 0;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

const _m = new THREE.Matrix4();
const _s = new THREE.Matrix4();

export class FarCars {
  constructor(scene) {
    this.scene = scene;
    this.models = new Map();
    this.wanted = new Set();
    this.material = copyMaterial();
    this.shadows = new Map(); // all models share one soft shadow, one mesh per strength (bikes are fainter)
  }

  // At load, so the first look down a street does not stutter through thirty builds
  prebuild(list) {
    for (const { rig } of list) {
      if (!this.models.has(rig.model) && !REAL_KINDS.has(VEHICLE_SPECS[rig.model]?.category)) this.build(rig.model);
    }
  }

  offer(o) {
    if (o.rig.wheelMeshes) o.rig.group.farRig = standsIn(o) ? o.rig : null;
  }

  // A model first seen after loading: one shape per frame, and until then the real rig is drawn
  begin() {
    const model = this.wanted.values().next().value;
    if (model) {
      this.wanted.delete(model);
      this.build(model);
    }
    for (const set of this.models.values()) set.body.count = 0;
    for (const mesh of this.shadows.values()) mesh.count = 0;
  }

  build(model) {
    const { shape, shadow } = ready.get(model) ?? farShape(model);
    ready.delete(model); // this game's own now, and gone with it
    shape.setAttribute('lit', new THREE.InstancedBufferAttribute(new Float32Array(MAX_COPIES), 1));
    const body = instances(this.scene, shape, this.material);
    body.setColorAt(0, new THREE.Color()); // the shader must know from the start that copies have colours
    const set = { body, shadow: null, local: shadow?.local };
    if (shadow) {
      const { opacity } = shadow.material;
      if (!this.shadows.has(opacity)) this.shadows.set(opacity, instances(this.scene, SHADOW_PLANE, shadow.material, MAX_SHADOWS));
      else shadow.material.dispose();
      set.shadow = this.shadows.get(opacity);
    }
    this.models.set(model, set);
  }

  // True when this car is drawn as a copy, so the caller hides the real one
  take(group, camera) {
    const rig = group.farRig;
    if (!rig) return false;
    const zoom = Math.min(1, Math.tan((camera.fov * Math.PI) / 360) / NORMAL_VIEW);
    if (group.position.distanceTo(camera.position) * zoom < (group._far ? NEAR_AGAIN : FAR_FROM)) return (group._far = false);
    const set = this.models.get(rig.model);
    if (!set) this.wanted.add(rig.model);
    if (!set || set.body.count >= MAX_COPIES) return (group._far = false);
    const i = set.body.count++;
    _m.compose(group.position, group.quaternion, group.scale);
    set.body.setMatrixAt(i, _m);
    set.body.setColorAt(i, rig.paintMat.color);
    set.body.geometry.attributes.lit.array[i] = rig.headlightBeams?.visible ? 1 : 0;
    if (set.shadow && set.shadow.count < MAX_SHADOWS) set.shadow.setMatrixAt(set.shadow.count++, _s.multiplyMatrices(_m, set.local));
    return (group._far = true);
  }

  end() {
    for (const mesh of this.shadows.values()) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
    for (const { body } of this.models.values()) {
      body.visible = body.count > 0;
      if (!body.visible) continue;
      body.instanceMatrix.needsUpdate = true;
      body.instanceColor.needsUpdate = true;
      body.geometry.attributes.lit.needsUpdate = true;
    }
  }

  dispose() {
    for (const { body } of this.models.values()) {
      this.scene.remove(body);
      body.geometry.dispose();
      body.dispose();
    }
    for (const mesh of this.shadows.values()) {
      this.scene.remove(mesh);
      mesh.material.dispose();
      mesh.dispose();
    }
    SHADOW_PLANE.dispose(); // three uploads it again if it is drawn later
    this.models.clear();
    this.shadows.clear();
    this.material.dispose();
  }
}
