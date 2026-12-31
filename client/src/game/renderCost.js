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

function bakedGeometry(mesh, matrix) {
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
  return g.applyMatrix4(matrix);
}

// Joins the parts of a rig that never move on their own, one mesh per material.
// Anything the rig keeps a reference to (wheels, lights, driver) stays separate, so it can still be animated.
// Rigs made of the same shared geometries in the same places also share the joined result.
// cellSize splits something as large as the city into squares, so the part behind the camera is still skipped.
export function mergeStaticMeshes(rig, root, cellSize = Infinity) {
  const keep = new Set();
  Object.values(rig).forEach((v) => collectObjects(v, keep, new Set()));
  keep.add(root);
  root.traverse((o) => {
    if (!o.visible) keep.add(o);
  });
  for (const o of [...keep]) for (let p = o.parent; p && p !== root.parent; p = p.parent) keep.add(p);

  const owned = new Set(rig.disposables);
  const groups = new Map();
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
        const key = [anchor.id, m.id, child.castShadow, child.receiveShadow, child.renderOrder, Math.floor(local.elements[12] / cellSize), Math.floor(local.elements[14] / cellSize)].join();
        if (!groups.has(key)) groups.set(key, { anchor, parts: [] });
        groups.get(key).parts.push({ mesh: child, local });
      }
      visit(child, anchor, local);
    }
  };
  visit(root, root, new THREE.Matrix4());

  for (const { anchor, parts } of groups.values()) {
    if (parts.length < 2) continue;
    const key = parts.map(({ mesh, local }) => `${mesh.geometry.id}:${local.elements.map((e) => Math.round(e * 1e4))}`).join('|');
    let geometry = mergedCache.get(key);
    if (!geometry) {
      geometry = mergeGeometries(parts.map(({ mesh, local }) => bakedGeometry(mesh, local)));
      // A shape that only this rig owns is freed with the rig instead of filling the cache
      if (parts.some(({ mesh }) => owned.has(mesh.geometry))) rig.disposables.push(geometry);
      else mergedCache.set(key, geometry);
    }
    const first = parts[0].mesh;
    const merged = new THREE.Mesh(geometry, first.material);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder;
    for (const { mesh } of parts) mesh.removeFromParent();
    anchor.add(merged);
  }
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
    if (size < away * MIN_SIZE_RATIO || away - size > (o.userData.reach ?? Infinity)) o.layers.disable(0);
    else o.layers.enable(0);
  });
}
