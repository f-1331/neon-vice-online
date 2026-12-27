import {
  BUILDING_AABBS,
  OCEAN_BOUNDS,
  WORLD_BOUNDS,
  clampToNearestLand,
  clampToNearestWater,
  isPointInWater,
} from '../config/worldData.js';

const CELL_SIZE = 24;

export class CollisionSystem {
  constructor() {
    this.aabbs = BUILDING_AABBS;
    this.grid = new Map();
    this._buildSpatialGrid();
  }

  _cellKey(cx, cz) {
    return `${cx},${cz}`;
  }

  _buildSpatialGrid() {
    for (let i = 0; i < this.aabbs.length; i++) {
      const b = this.aabbs[i];
      const minCx = Math.floor((b.minX - 3) / CELL_SIZE);
      const maxCx = Math.floor((b.maxX + 3) / CELL_SIZE);
      const minCz = Math.floor((b.minZ - 3) / CELL_SIZE);
      const maxCz = Math.floor((b.maxZ + 3) / CELL_SIZE);

      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = this._cellKey(cx, cz);
          if (!this.grid.has(key)) this.grid.set(key, []);
          this.grid.get(key).push(b);
        }
      }
    }
  }

  _queryNearby(x, z) {
    const cx = Math.floor(x / CELL_SIZE);
    const cz = Math.floor(z / CELL_SIZE);
    return this.grid.get(this._cellKey(cx, cz)) || [];
  }

  resolvePlayerCircle(x, z, radius = 0.55) {
    let nx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
    let nz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));
    let collided = nx !== x || nz !== z;

    // Keep players & vehicles smoothly on islands, beach, pier & all 4 causeway bridges
    const landed = clampToNearestLand(nx, nz, radius);
    if (landed.x !== nx || landed.z !== nz) {
      collided = true;
      nx = landed.x;
      nz = landed.z;
    }

    const nearby = this._queryNearby(nx, nz);
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 0.000001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        } else {
          const dLeft = Math.abs(nx - b.minX);
          const dRight = Math.abs(b.maxX - nx);
          const dTop = Math.abs(nz - b.minZ);
          const dBottom = Math.abs(b.maxZ - nz);
          const minEdge = Math.min(dLeft, dRight, dTop, dBottom);
          if (minEdge === dLeft) nx = b.minX - radius;
          else if (minEdge === dRight) nx = b.maxX + radius;
          else if (minEdge === dTop) nz = b.minZ - radius;
          else nz = b.maxZ + radius;
        }
      }
    }

    return { x: nx, z: nz, collided };
  }

  // Open-water-capable building collision for land cars & motorcycles:
  // Allows driving straight off beaches/piers into Vice Bay & Ocean while keeping solid building walls!
  resolveVehicleBuildingOnly(x, z, radius = 1.85) {
    let nx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
    let nz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));
    let collided = nx !== x || nz !== z;

    const nearby = this._queryNearby(nx, nz);
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 0.000001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        } else {
          const dLeft = Math.abs(nx - b.minX);
          const dRight = Math.abs(b.maxX - nx);
          const dTop = Math.abs(nz - b.minZ);
          const dBottom = Math.abs(b.maxZ - nz);
          const minEdge = Math.min(dLeft, dRight, dTop, dBottom);
          if (minEdge === dLeft) nx = b.minX - radius;
          else if (minEdge === dRight) nx = b.maxX + radius;
          else if (minEdge === dTop) nz = b.minZ - radius;
          else nz = b.maxZ + radius;
        }
      }
    }

    return { x: nx, z: nz, collided };
  }

  // Strict water-only collision for boats (`squalo`): sails freely across OCEAN_BOUNDS
  // (-660..660) and NEVER drives onto beaches, piers, islands, bridges, or roads.
  resolveBoatCircle(x, z, radius = 2.6) {
    let nx = Math.max(OCEAN_BOUNDS.minX + radius, Math.min(OCEAN_BOUNDS.maxX - radius, x));
    let nz = Math.max(OCEAN_BOUNDS.minZ + radius, Math.min(OCEAN_BOUNDS.maxZ - radius, z));
    let collided = nx !== x || nz !== z;

    if (!isPointInWater(nx, nz, radius)) {
      const watered = clampToNearestWater(nx, nz, radius);
      collided = true;
      nx = watered.x;
      nz = watered.z;
    }

    const clampedX = Math.max(OCEAN_BOUNDS.minX + radius, Math.min(OCEAN_BOUNDS.maxX - radius, nx));
    const clampedZ = Math.max(OCEAN_BOUNDS.minZ + radius, Math.min(OCEAN_BOUNDS.maxZ - radius, nz));
    if (clampedX !== nx || clampedZ !== nz) {
      collided = true;
      nx = clampedX;
      nz = clampedZ;
    }

    return { x: nx, z: nz, collided };
  }

  // Exact ray-AABB intersection against buildings and ground for bullet hit detection
  raycastBuildings(origin, dir, maxDist) {
    let bestT = maxDist;

    // Ground plane check (y = 0)
    if (dir.y < -1e-5 && origin.y > 0) {
      const groundT = -origin.y / dir.y;
      if (groundT > 0.05 && groundT < bestT) {
        bestT = groundT;
      }
    }

    for (let i = 0; i < this.aabbs.length; i++) {
      const b = this.aabbs[i];
      let tmin = 0;
      let tmax = bestT;

      if (Math.abs(dir.x) < 1e-6) {
        if (origin.x < b.minX || origin.x > b.maxX) continue;
      } else {
        let t1 = (b.minX - origin.x) / dir.x;
        let t2 = (b.maxX - origin.x) / dir.x;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dir.y) < 1e-6) {
        if (origin.y < 0 || origin.y > b.maxY) continue;
      } else {
        let t1 = (0 - origin.y) / dir.y;
        let t2 = (b.maxY - origin.y) / dir.y;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dir.z) < 1e-6) {
        if (origin.z < b.minZ || origin.z > b.maxZ) continue;
      } else {
        let t1 = (b.minZ - origin.z) / dir.z;
        let t2 = (b.maxZ - origin.z) / dir.z;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (tmin > 0.05 && tmin < bestT) {
        bestT = tmin;
      }
    }

    return bestT;
  }

  // Prevents third-person camera from clipping inside buildings (slab ray-AABB test)
  clampCameraPosition(origin, desired) {
    const dirX = desired.x - origin.x;
    const dirY = desired.y - origin.y;
    const dirZ = desired.z - origin.z;
    let bestT = 1.0;

    for (let i = 0; i < this.aabbs.length; i++) {
      const b = this.aabbs[i];
      let tmin = 0;
      let tmax = bestT;

      if (Math.abs(dirX) < 1e-6) {
        if (origin.x < b.minX - 0.35 || origin.x > b.maxX + 0.35) continue;
      } else {
        let t1 = (b.minX - 0.35 - origin.x) / dirX;
        let t2 = (b.maxX + 0.35 - origin.x) / dirX;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dirY) < 1e-6) {
        if (origin.y < 0 || origin.y > b.maxY + 0.35) continue;
      } else {
        let t1 = (0 - origin.y) / dirY;
        let t2 = (b.maxY + 0.35 - origin.y) / dirY;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dirZ) < 1e-6) {
        if (origin.z < b.minZ - 0.35 || origin.z > b.maxZ + 0.35) continue;
      } else {
        let t1 = (b.minZ - 0.35 - origin.z) / dirZ;
        let t2 = (b.maxZ + 0.35 - origin.z) / dirZ;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (tmin >= 0.05 && tmin < bestT) {
        bestT = tmin;
      }
    }

    return {
      x: origin.x + dirX * bestT,
      y: Math.max(0.45, origin.y + dirY * bestT),
      z: origin.z + dirZ * bestT,
    };
  }
}
