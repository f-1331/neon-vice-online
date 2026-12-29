import * as THREE from 'three';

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

const MIN_SIZE_RATIO = 0.006; // radius / distance; roughly 7 px across on a 720p screen
const _pos = new THREE.Vector3();
const _camPos = new THREE.Vector3();

// Uses layers, not .visible, so it never fights game code that shows or hides objects itself.
export function hideTinyMeshes(root, camera) {
  camera.getWorldPosition(_camPos);
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const { center, radius } = o.geometry.boundingSphere;
    _pos.copy(center).applyMatrix4(o.matrixWorld);
    const size = radius * o.matrixWorld.getMaxScaleOnAxis();
    if (size < _pos.distanceTo(_camPos) * MIN_SIZE_RATIO) o.layers.disable(0);
    else o.layers.enable(0);
  });
}
