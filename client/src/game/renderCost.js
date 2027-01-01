import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Three recomposes and re-multiplies every object's matrix each frame, even for buildings that never move.
// Skipping untouched objects is safe because a new parent, position, rotation or scale still triggers the update.
const composeMatrix = THREE.Object3D.prototype.updateMatrix;
THREE.Object3D.prototype.updateMatrix = function updateMatrixIfMoved() {
  const p = this.position;
  const q = this.quaternion;
  const s = this.scale;
  const c = this._lastTRS || (this._lastTRS = new Float64Array(10).fill(NaN));
  if (
    this._lastParent === this.parent &&
    c[0] === p.x && c[1] === p.y && c[2] === p.z &&
    c[3] === q.x && c[4] === q.y && c[5] === q.z && c[6] === q.w &&
    c[7] === s.x && c[8] === s.y && c[9] === s.z
  ) return;
  this._lastParent = this.parent;
  c[0] = p.x; c[1] = p.y; c[2] = p.z;
  c[3] = q.x; c[4] = q.y; c[5] = q.z; c[6] = q.w;
  c[7] = s.x; c[8] = s.y; c[9] = s.z;
  composeMatrix.call(this);
};

// Hidden vehicles, effects and drivers need no matrices; they catch up in full on the frame they reappear.
const updateWorld = THREE.Object3D.prototype.updateMatrixWorld;
THREE.Object3D.prototype.updateMatrixWorld = function updateVisibleMatrixWorld(force) {
  if (!this.visible) {
    this._missedUpdate = true;
    return;
  }
  const late = this._missedUpdate === true;
  if (late) this._missedUpdate = false;
  updateWorld.call(this, force || late);
};

const mergedCache = new Map();

function collectObjects(value, out, seen) {
  if (!value || typeof value !== 'object' || seen.has(value) || ArrayBuffer.isView(value)) return;
  seen.add(value);
  if (value.isMaterial || value.isTexture || value.isBufferGeometry) return;
  if (value.isObject3D) {
    out.add(value);
    collectObjects(value.userData, out, seen);
  } else if (value instanceof Map || value instanceof Set || Array.isArray(value)) value.forEach((v) => collectObjects(v, out, seen));
  else Object.values(value).forEach((v) => collectObjects(v, out, seen));
}

function materialsIn(v, out, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return out;
  seen.add(v);
  if (v.isMaterial) out.add(v);
  else if (v.isObject3D) [v.material].flat().forEach((m) => m && out.add(m));
  else if (v instanceof Map || Array.isArray(v)) v.forEach((x) => materialsIn(x, out, seen));
  else if (Object.getPrototypeOf(v) === Object.prototype) Object.values(v).forEach((x) => materialsIn(x, out, seen));
  return out;
}

const MAPS = ['map', 'alphaMap', 'aoMap', 'bumpMap', 'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap'];

// A plain colour that nothing ever changes looks the same written, with its shine, into the corners of a shared material
function isPlain(m) {
  return (
    m.type === 'MeshStandardMaterial' && !m.vertexColors && !m.transparent && !m.flatShading && !m.alphaTest && !m.polygonOffset &&
    m.depthWrite && m.envMapIntensity === 1 && !m.emissive.getHex() && !Object.hasOwn(m, 'onBeforeCompile') && MAPS.every((k) => !m[k])
  );
}

// The shared materials for those: one per side shown, and per kind of instancing (each needs its own shader)
export function plainMaterials(track = (o) => o) {
  const made = new Map();
  return (side, kind = '') => {
    let material = made.get(side + kind);
    if (material) return material;
    material = track(new THREE.MeshStandardMaterial({ vertexColors: true, side }));
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `attribute vec2 surf;\nvarying vec2 vSurf;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSurf = surf;')}`;
      shader.fragmentShader = `varying vec2 vSurf;\n${shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')}`;
    };
    made.set(side + kind, material);
    return material;
  };
}

// Writes a plain material into every corner of a shape
function paint(g, { color, roughness, metalness }) {
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const surf = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    colors.set([color.r, color.g, color.b], i * 3);
    surf.set([roughness, metalness], i * 2);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 2));
  return g;
}

function bakedGeometry(mesh, matrix, plain) {
  const src = mesh.geometry;
  const g = new THREE.BufferGeometry();
  const count = src.attributes.position.count;
  g.setAttribute('position', src.attributes.position.clone());
  g.setAttribute('normal', src.attributes.normal.clone());
  g.setAttribute('uv', src.attributes.uv ? src.attributes.uv.clone() : new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  const index = src.index ? Array.from(src.index.array) : Array.from({ length: count }, (_, i) => i);
  if (matrix.determinant() < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]; // mirrored parts
  }
  g.setIndex(index);
  if (plain) paint(g, plain);
  return g.applyMatrix4(matrix);
}

// Three draws a see-through two-sided thing twice, back then front. A flat sheet, or glow that only adds light,
// looks the same in one go.
export function glowInOnePass(root) {
  const once = new Map(); // material -> every user of it is flat, so it has no back to draw first
  root.traverse((o) => {
    for (const m of [o.material || []].flat()) {
      if (!m.transparent || m.side !== THREE.DoubleSide) continue;
      let flat = m.blending === THREE.AdditiveBlending && !m.depthWrite;
      if (!flat && o.geometry?.attributes.position?.array) {
        o.geometry.computeBoundingBox();
        const { min, max } = o.geometry.boundingBox;
        flat = Math.min(max.x - min.x, max.y - min.y, max.z - min.z) < 1e-3;
      }
      once.set(m, flat && once.get(m) !== false);
    }
  });
  for (const [m, flat] of once) if (flat) m.forceSinglePass = true;
}

const SCALES = [1, 0.9, 0.82, 0.75]; // share of the preset's render resolution

// Draws at a lower resolution while the game stays slow. A lower step is a trial: if the frame rate does not rise,
// the processor is the limit, so the sharpness is given back and the next trial waits longer.
export function resolutionGovernor() {
  let step = 0;
  let since = 0; // seconds since the last change
  let slow = 0;
  let fast = 0;
  let sum = 0;
  let frames = 0;
  let before = 0; // frame rate that made it step down, while that step is on trial
  let blocked = 0;
  let retry = 60;
  let calm = 8; // seconds of high frame rate before stepping up
  let rose = false;
  const move = (by) => {
    rose = by < 0;
    step += by;
    since = slow = fast = sum = frames = 0;
    return SCALES[step];
  };
  // returns the new scale when it changes, otherwise null
  return (fps, dt) => {
    since += dt;
    blocked -= dt;
    if (since < 2) return null; // let the frame rate settle
    if (before) {
      sum += fps;
      frames += 1;
      if (since < 5) return null;
      const gained = sum / frames > before * 1.08;
      before = sum = frames = 0;
      if (gained) return null;
      blocked = retry;
      retry = Math.min(retry * 2, 600);
      const scale = move(-1);
      rose = false; // a trial given back is not the calm returning
      return scale;
    }
    if (fps < 30) {
      slow += dt;
      sum += fps;
      frames += 1;
    } else slow = sum = frames = 0;
    fast = fps >= 45 ? fast + dt : 0;
    if (since < 5) return null;
    if (slow >= 3 && step < SCALES.length - 1 && blocked <= 0) {
      const average = sum / frames;
      if (rose && since < 30) calm = Math.min(calm * 2, 120); // stepping up was too soon
      const scale = move(1);
      before = average;
      return scale;
    }
    return fast >= calm && step > 0 ? move(-1) : null;
  };
}

// Joins the parts of a rig that never move on their own, one mesh per material.
// Anything the rig keeps a reference to (wheels, lights, driver) stays separate, so it can still be animated.
// Rigs made of the same shared geometries in the same places also share the joined result.
// cellSize splits something as large as the city into squares, so the part behind the camera is still skipped.
// plainAs (plainMaterials) gives the materials that take over the meshes of all unchanging plain colours.
export function mergeStaticMeshes(rig, root, cellSize = Infinity, plainAs = null) {
  const keep = new Set();
  Object.values(rig).forEach((v) => collectObjects(v, keep, new Set()));
  keep.add(root);
  root.traverse((o) => {
    if (!o.visible) keep.add(o);
  });
  for (const o of [...keep]) for (let p = o.parent; p && p !== root.parent; p = p.parent) keep.add(p);

  const owned = new Set(rig.disposables);
  // Materials the rig or a kept object holds may be changed later, so they stay as they are
  const held = new Set();
  if (plainAs) {
    const { disposables, ...state } = rig;
    materialsIn(state, held);
    for (const o of keep) materialsIn(o, held);
  }
  const found = [];
  const triangles = new Map(); // per material
  const visit = (node, anchor, matrix) => {
    for (const child of node.children) {
      if (keep.has(child)) {
        visit(child, child, new THREE.Matrix4());
        continue;
      }
      child.updateMatrix();
      const local = matrix.clone().multiply(child.matrix);
      const m = child.material;
      if (
        child.isMesh && !child.isInstancedMesh && !child.isSkinnedMesh && child.children.length === 0 &&
        child.frustumCulled && !Array.isArray(m) && !m.transparent && !m.vertexColors && child.geometry.attributes.normal
      ) {
        const g = child.geometry;
        const plain = plainAs && isPlain(m) && !held.has(m) ? m : null;
        const material = plain ? plainAs(m.side) : m;
        found.push({ anchor, mesh: child, local, material, plain });
        triangles.set(material, (triangles.get(material) || 0) + (g.index || g.attributes.position).count / 3);
      }
      visit(child, anchor, local);
    }
  };
  visit(root, root, new THREE.Matrix4());

  const groups = new Map();
  for (const { anchor, mesh, local, material, plain } of found) {
    // A material with little to draw is not worth a call per square: culling it would save next to nothing
    const total = triangles.get(material);
    // Gathered plain colours are spread thinly over the map, so their squares stay large
    const size = total < 8000 ? Infinity : total < 30000 || plain ? cellSize * 3 : cellSize;
    const key = [anchor.id, material.id, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder, Math.floor(local.elements[12] / size), Math.floor(local.elements[14] / size)].join();
    if (!groups.has(key)) groups.set(key, { anchor, material, parts: [] });
    groups.get(key).parts.push({ mesh, local, plain });
  }

  for (const { anchor, material, parts } of groups.values()) {
    if (parts.length < 2 && !parts[0].plain) continue;
    const key = parts.map(({ mesh, local, plain }) => `${mesh.geometry.id}:${local.elements.map((e) => Math.round(e * 1e4))}${plain ? [plain.color.getHex(), plain.roughness, plain.metalness] : ''}`).join('|');
    let geometry = mergedCache.get(key);
    if (!geometry) {
      geometry = mergeGeometries(parts.map(({ mesh, local, plain }) => bakedGeometry(mesh, local, plain)));
      // A shape that only this rig owns is freed with the rig instead of filling the cache
      if (parts.some(({ mesh }) => owned.has(mesh.geometry))) rig.disposables.push(geometry);
      else mergedCache.set(key, geometry);
    }
    const first = parts[0].mesh;
    const merged = new THREE.Mesh(geometry, material);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder;
    for (const { mesh } of parts) mesh.removeFromParent();
    anchor.add(merged);
  }

  if (!plainAs) return;
  // Instanced shapes stay as they are, but their plain materials join the shared ones
  root.traverse((o) => {
    const m = o.material;
    if (!o.isInstancedMesh || Array.isArray(m) || !isPlain(m) || held.has(m)) return;
    o.geometry = paint(o.geometry.clone(), m);
    rig.disposables.push(o.geometry);
    o.material = plainAs(m.side, o.instanceColor ? 'tinted' : 'instanced');
  });
}

// Copies a finished rig: shapes and textures are shared, while everything the rig can change
// (its objects, and the materials it keeps a reference to) becomes the copy's own.
export function copyRig(source, target) {
  const own = new Set();
  const findMaterials = (v, seen) => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (v.isMaterial) own.add(v);
    else if (v.isObject3D) [v.material].flat().forEach((m) => m && own.add(m));
    else if (v instanceof Map || Array.isArray(v)) v.forEach((x) => findMaterials(x, seen));
    else if (Object.getPrototypeOf(v) === Object.prototype) Object.values(v).forEach((x) => findMaterials(x, seen));
  };
  const { disposables, ...state } = source;
  findMaterials(state, new Set());

  const copies = new Map();
  const copy = (v) => {
    if (!v || typeof v !== 'object') return v;
    if (copies.has(v)) return copies.get(v);
    let c = v;
    if (v.isMaterial) {
      if (own.has(v)) {
        c = v.clone();
        target.disposables.push(c);
      }
      copies.set(v, c);
    } else if (v.isObject3D) {
      const { userData } = v;
      v.userData = {}; // three clones userData through JSON, which cannot hold object references
      c = v.isMesh ? new v.constructor(v.geometry, v.material).copy(v, false) : v.clone(false);
      v.userData = userData;
      copies.set(v, c);
      if (v.material) c.material = Array.isArray(v.material) ? v.material.map(copy) : copy(v.material);
      v.children.forEach((child) => c.add(copy(child)));
      Object.assign(c.userData, copy(userData));
    } else if (Array.isArray(v)) {
      copies.set(v, (c = []));
      v.forEach((x) => c.push(copy(x)));
    } else if (v instanceof Map) {
      copies.set(v, (c = new Map()));
      v.forEach((x, k) => c.set(k, copy(x)));
    } else if (Object.getPrototypeOf(v) === Object.prototype) {
      copies.set(v, (c = {}));
      for (const k of Object.keys(v)) c[k] = copy(v[k]);
    } else if (typeof v.clone === 'function' && !v.isTexture && !v.isBufferGeometry) {
      copies.set(v, (c = v.clone())); // vectors, colours
    }
    return c;
  };
  target.disposables = [];
  for (const k of Object.keys(state)) target[k] = copy(state[k]);
  // A skinned mesh must bend with the copy's own bones, not the source's
  for (const [from, to] of copies) {
    if (!from.isSkinnedMesh) continue;
    Object.assign(to, { onBeforeRender: from.onBeforeRender, onAfterRender: from.onAfterRender });
    to.bind(new THREE.Skeleton(from.skeleton.bones.map((bone) => copies.get(bone) ?? bone), from.skeleton.boneInverses), from.bindMatrix);
    target.disposables.push(to.skeleton);
  }
}

const _frustum = new THREE.Frustum();
const _view = new THREE.Matrix4();
const _ball = new THREE.Sphere(new THREE.Vector3(), 12); // roomy enough for a helicopter or a bus
const FAR_ON_GROUND = 280;

// Draws with the cars and people that are behind the camera or far away left out.
// Each has dozens of parts, so skipping them whole is much cheaper than letting three test every part.
// standIns (FarCars, FarPeople) draw the ones that are some way off as light copies instead.
export function drawSeen(groups, camera, draw, ...standIns) {
  camera.updateMatrixWorld();
  _frustum.setFromProjectionMatrix(_view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const hidden = [];
  for (const s of standIns) s.begin();
  for (const g of groups) {
    if (!g?.visible) continue;
    _ball.center.copy(g.position);
    const far = g.position.y < 3 && Math.hypot(g.position.x - camera.position.x, g.position.z - camera.position.z) > FAR_ON_GROUND;
    if (!far && _frustum.intersectsSphere(_ball) && !standIns.some((s) => s.take(g, camera))) {
      if (g._unseen) {
        // Its small parts were last judged at some old place, so wheels could be missing for a moment
        g._unseen = false;
        g.updateMatrixWorld();
        hideTinyMeshes(g, camera);
      }
      continue;
    }
    g._unseen = true;
    g.visible = false;
    hidden.push(g);
  }
  for (const s of standIns) s.end();
  draw();
  for (const g of hidden) g.visible = true;
}

const MIN_SIZE_RATIO = 0.006; // radius / distance; roughly 7 px across on a 720p screen
const _pos = new THREE.Vector3();
const _camPos = new THREE.Vector3();

let _madeAt = 0; // when a packed square was last made ahead of time

// Uses layers, not .visible, so it never fights game code that shows or hides objects itself.
export function hideTinyMeshes(root, camera) {
  camera.getWorldPosition(_camPos);
  root.traverseVisible((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const { center, radius } = o.geometry.boundingSphere;
    _pos.copy(center).applyMatrix4(o.matrixWorld);
    const size = Math.max(radius * o.matrixWorld.getMaxScaleOnAxis(), o.userData.minSize ?? 0);
    const away = _pos.distanceTo(_camPos);
    const { packed } = o.userData;
    if (packed) {
      const gap = away - size - o.userData.reach;
      // what is needed now is made at once; what will be needed soon, one piece at a time
      if (!packed.here && (gap <= 0 || (gap < 45 && performance.now() - _madeAt > 12))) {
        packed.load();
        _madeAt = performance.now();
      } else if (packed.here && gap > 160) packed.drop();
    }
    if (size < away * MIN_SIZE_RATIO || away - size > (o.userData.reach ?? Infinity)) o.layers.disable(0);
    else o.layers.enable(0);
  });
}
