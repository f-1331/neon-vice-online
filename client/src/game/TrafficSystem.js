import * as THREE from 'three';
import { VehicleRig } from './VehicleMesh.js';
import { CharacterRig } from './CharacterMesh.js';
import { BUILDING_AABBS, clampToNearestLand } from '../config/worldData.js';

// Authentic 1986 GTA Vice City AI Traffic & Sidewalk Pedestrians across East Island,
// Starfish Island, Leaf Links, Causeway Bridges & West Island Downtown.
// Every lane & pedestrian path stays strictly on LAND_ZONES and clear of BUILDING_AABBS.

const RAGDOLL_GRAVITY = 20.5;
const MAX_CASH_DROPS = 24;
const CASH_EXPIRE_SEC = 45;

export const TRAFFIC_ROUTES = [
  // East Island — Ocean Drive (x = 132) — lively traffic right past Ocean View Hotel!
  { id: 'ai-1', axis: 'z', laneX: 130.0, min: -175, max: 175, pos: 14, dir: 1, speed: 12.2, model: 'oceanic', name: 'Oceanic', color: '#22c1c3', neon: '#ff2a85' },
  { id: 'ai-2', axis: 'z', laneX: 134.2, min: -175, max: 175, pos: 78, dir: -1, speed: 13.0, model: 'cheetah', name: 'Cheetah', color: '#ff5f8d', neon: '#00f0ff' },
  // East Island — Washington Ave (x = 72)
  { id: 'ai-3', axis: 'z', laneX: 70.0, min: -175, max: 175, pos: -70, dir: 1, speed: 11.8, model: 'taxi', name: 'Kaufman Cab', color: '#facc15', neon: '#ffb347' },
  { id: 'ai-4', axis: 'z', laneX: 74.2, min: -175, max: 175, pos: 80, dir: -1, speed: 12.0, model: 'admiral', name: 'Admiral', color: '#f8fafc', neon: '#00f0ff' },
  // West Island — Bayshore Blvd (x = -72)
  { id: 'ai-5', axis: 'z', laneX: -74.0, min: -175, max: 175, pos: -55, dir: 1, speed: 12.4, model: 'stinger', name: 'Stinger', color: '#38bdf8', neon: '#ff2a85' },
  { id: 'ai-6', axis: 'z', laneX: -69.8, min: -175, max: 175, pos: 70, dir: -1, speed: 11.6, model: 'taxi', name: 'Kaufman Cab', color: '#facc15', neon: '#facc15' },
  // West Island — Mainland Ave (x = -132)
  { id: 'ai-7', axis: 'z', laneX: -134.0, min: -175, max: 175, pos: -10, dir: 1, speed: 12.2, model: 'admiral', name: 'Admiral', color: '#fb923c', neon: '#00f0ff' },
  // Starfish Island Bridge (z = 15) — East <-> West Causeway
  { id: 'ai-8', axis: 'x', laneZ: 17.4, min: -175, max: 132, pos: -45, dir: 1, speed: 12.6, model: 'cheetah', name: 'Cheetah', color: '#f43f5e', neon: '#00f0ff' },
  { id: 'ai-9', axis: 'x', laneZ: 12.6, min: -175, max: 132, pos: 45, dir: -1, speed: 11.5, model: 'oceanic', name: 'Oceanic', color: '#2dd4bf', neon: '#ff2a85' },
  // Leaf Links Bridge (z = -85) — East <-> West Causeway
  { id: 'ai-10', axis: 'x', laneZ: -82.6, min: -175, max: 132, pos: -20, dir: 1, speed: 12.0, model: 'stinger', name: 'Stinger', color: '#c084fc', neon: '#00f0ff' },
];

export const PEDESTRIAN_ROUTES = [
  // Ocean Beach — right outside Ocean View Hotel (z ≈ 46) so the strip feels instantly alive!
  { id: 'ped-ov-1', axis: 'z', laneX: 121.6, min: 22, max: 68, pos: 39, dir: 1, speed: 2.1, outfit: 'neon-pink' },
  { id: 'ped-ov-2', axis: 'z', laneX: 123.5, min: 28, max: 80, pos: 56, dir: -1, speed: 2.0, outfit: 'vice-white' },
  { id: 'ped-ov-3', axis: 'z', laneX: 141.4, min: 18, max: 86, pos: 46, dir: -1, speed: 2.2, outfit: 'sunset-gold' },
  // East Island Ocean Drive Sidewalks (North & South)
  { id: 'ped-od-1', axis: 'z', laneX: 122.0, min: -38, max: 24, pos: -6, dir: 1, speed: 2.2, outfit: 'miami-cyan' },
  { id: 'ped-od-2', axis: 'z', laneX: 123.6, min: 68, max: 126, pos: 94, dir: -1, speed: 2.0, outfit: 'neon-pink' },
  { id: 'ped-od-3', axis: 'z', laneX: 121.6, min: -106, max: -44, pos: -72, dir: 1, speed: 2.1, outfit: 'sunset-gold' },
  // Washington Beach Sidewalk (clear of buildings x:87..117 and road x:65..79)
  { id: 'ped-wash-1', axis: 'z', laneX: 81.8, min: 24, max: 96, pos: 54, dir: 1, speed: 2.1, outfit: 'midnight-purple' },
  // Vice Beach Boardwalk & Shoreline
  { id: 'ped-beach-1', axis: 'z', laneX: 149.5, min: -70, max: 35, pos: -18, dir: 1, speed: 2.4, outfit: 'miami-cyan' },
  { id: 'ped-beach-2', axis: 'z', laneX: 152.0, min: 22, max: 128, pos: 52, dir: -1, speed: 2.3, outfit: 'tommy-hawaiian' },
  { id: 'ped-beach-3', axis: 'z', laneX: 158.0, min: -12, max: 92, pos: 36, dir: 1, speed: 2.5, outfit: 'vice-white' },
  // Starfish Island (Vercetti Estate & Waterfront Villas)
  { id: 'ped-star-1', axis: 'x', laneZ: 6.0, min: -26, max: 26, pos: -10, dir: 1, speed: 1.9, outfit: 'vice-white' },
  { id: 'ped-star-2', axis: 'x', laneZ: 25.5, min: -24, max: 24, pos: 12, dir: -1, speed: 2.0, outfit: 'sunset-gold' },
  // West Island — Downtown & Little Havana Bayshore Sidewalks (x ≈ -82)
  { id: 'ped-dt-1', axis: 'z', laneX: -82.0, min: -112, max: -32, pos: -72, dir: 1, speed: 2.2, outfit: 'midnight-purple' },
  { id: 'ped-dt-2', axis: 'z', laneX: -82.4, min: 28, max: 98, pos: 60, dir: -1, speed: 2.1, outfit: 'miami-cyan' },
];

function getRouteYaw(axis, dir) {
  if (axis === 'z') return dir >= 0 ? 0 : Math.PI;
  return dir >= 0 ? Math.PI / 2 : -Math.PI / 2;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function pushOutOfBuildings(x, z, radius = 0.55) {
  let rx = x;
  let rz = z;
  for (let i = 0; i < BUILDING_AABBS.length; i++) {
    const b = BUILDING_AABBS[i];
    if (
      rx > b.minX - radius &&
      rx < b.maxX + radius &&
      rz > b.minZ - radius &&
      rz < b.maxZ + radius
    ) {
      const penL = Math.abs(rx - (b.minX - radius));
      const penR = Math.abs(b.maxX + radius - rx);
      const penT = Math.abs(rz - (b.minZ - radius));
      const penB = Math.abs(b.maxZ + radius - rz);
      const m = Math.min(penL, penR, penT, penB);
      if (m === penL) rx = b.minX - radius;
      else if (m === penR) rx = b.maxX + radius;
      else if (m === penT) rz = b.minZ - radius;
      else rz = b.maxZ + radius;
    }
  }
  return { x: rx, z: rz };
}

export class TrafficSystem {
  constructor(scene) {
    this.scene = scene;
    this.cars = [];
    this.pedestrians = [];
    this.droppedCash = [];
    this._elapsed = 0;

    // Shared 60 FPS geometries & materials for collectible glowing 3D green cash stacks
    this._cashBillGeo = new THREE.BoxGeometry(0.42, 0.14, 0.24);
    this._cashBandGeo = new THREE.BoxGeometry(0.11, 0.155, 0.255);
    this._cashGlowGeo = new THREE.RingGeometry(0.24, 0.48, 16);
    this._cashGlowGeo.rotateX(-Math.PI / 2);

    this._cashBillMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.9,
      roughness: 0.35,
      metalness: 0.1,
    });
    this._cashBandMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.2,
    });
    this._cashGlowMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    for (const cfg of TRAFFIC_ROUTES) {
      const rig = new VehicleRig({
        id: cfg.id,
        model: cfg.model,
        name: cfg.name || 'Traffic',
        color: cfg.color,
        neon: cfg.neon,
      });
      const x = cfg.axis === 'z' ? cfg.laneX : cfg.pos;
      const z = cfg.axis === 'z' ? cfg.pos : cfg.laneZ;
      const yaw = getRouteYaw(cfg.axis, cfg.dir);
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);

      this.cars.push({
        ...cfg,
        rig,
        startPos: cfg.pos,
        baseColor: cfg.color,
        baseNeon: cfg.neon,
        curSpeed: cfg.speed,
        offsetLat: 0,
        x,
        z,
        yaw,
        hp: 100,
        maxHp: 100,
        knockVx: 0,
        knockVz: 0,
        spinVel: 0,
        stunnedTimer: 0,
        burning: false,
        wreckedTimer: 0,
        hijackedTimer: 0,
      });
    }

    for (const cfg of PEDESTRIAN_ROUTES) {
      const rig = new CharacterRig({
        nickname: cfg.id,
        outfitId: cfg.outfit,
        isLocal: false,
        role: 'citizen',
      });
      const x = cfg.axis === 'z' ? cfg.laneX : cfg.pos;
      const z = cfg.axis === 'z' ? cfg.pos : cfg.laneZ;
      const yaw = getRouteYaw(cfg.axis, cfg.dir);
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);

      this.pedestrians.push({
        ...cfg,
        rig,
        startPos: cfg.pos,
        startDir: cfg.dir,
        x,
        y: 0,
        z,
        yaw,
        state: 'walking',
        hp: 60,
        maxHp: 60,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinZ: 0,
        timer: 0,
        fleeDirX: 0,
        fleeDirZ: 0,
        hitFlash: 0,
      });
    }
  }

  _spawnCashDrop(x, z) {
    // Cap active cash stacks cleanly at 24
    if (this.droppedCash.length >= MAX_CASH_DROPS) {
      const oldest = this.droppedCash.shift();
      if (oldest && oldest.group) {
        this.scene.remove(oldest.group);
      }
    }

    const landPos = clampToNearestLand(x, z, 0.8);
    const clearPos = pushOutOfBuildings(landPos.x, landPos.z, 0.5);

    const group = new THREE.Group();
    const stackPivot = new THREE.Group();
    const bills = new THREE.Mesh(this._cashBillGeo, this._cashBillMat);
    const band = new THREE.Mesh(this._cashBandGeo, this._cashBandMat);
    stackPivot.add(bills);
    stackPivot.add(band);
    stackPivot.position.y = 0.42;
    group.add(stackPivot);

    const halo = new THREE.Mesh(this._cashGlowGeo, this._cashGlowMat);
    halo.position.y = 0.05;
    group.add(halo);

    group.position.set(clearPos.x, 0, clearPos.z);
    this.scene.add(group);

    const value = 35 + Math.floor(Math.random() * 86); // $35 - $120
    this.droppedCash.push({
      group,
      stackPivot,
      halo,
      x: clearPos.x,
      z: clearPos.z,
      value,
      phase: Math.random() * Math.PI * 2,
      life: CASH_EXPIRE_SEC,
    });
  }

  _respawnPedestrian(p) {
    p.pos = p.startPos;
    p.dir = p.startDir;
    p.x = p.axis === 'z' ? p.laneX : p.pos;
    p.z = p.axis === 'z' ? p.pos : p.laneZ;
    p.y = 0;
    p.yaw = getRouteYaw(p.axis, p.dir);
    p.state = 'walking';
    p.hp = p.maxHp;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.spinX = 0;
    p.spinZ = 0;
    p.timer = 0;
    p.hitFlash = 0;
    p.rig.setHitFlash(0);
    p.rig.group.position.set(p.x, 0, p.z);
    p.rig.group.rotation.set(0, p.yaw, 0);
  }

  _wreckTrafficCar(c, explodedList) {
    c.hp = 0;
    c.burning = false;
    c.wreckedTimer = 14.0;
    c.curSpeed = 0;
    c.rig.setColors('#1c1917', '#ff4500');
    c.rig.setDamageState(1.0);
    c.rig.setDriverVisual(false);
    this.notifyPanic(c.x, c.z, 32);
    if (explodedList) {
      explodedList.push({ x: c.x, z: c.z });
    }
  }

  _respawnTrafficCar(c) {
    c.pos = c.startPos;
    c.offsetLat = 0;
    c.curSpeed = c.speed;
    c.x = c.axis === 'z' ? c.laneX : c.pos;
    c.z = c.axis === 'z' ? c.pos : c.laneZ;
    c.yaw = getRouteYaw(c.axis, c.dir);
    c.hp = c.maxHp;
    c.knockVx = 0;
    c.knockVz = 0;
    c.spinVel = 0;
    c.stunnedTimer = 0;
    c.burning = false;
    c.wreckedTimer = 0;
    c.hijackedTimer = 0;
    c.rig.setColors(c.baseColor, c.baseNeon);
    c.rig.setDamageState(0);
    c.rig.setDriverVisual(true);
    c.rig.group.visible = true;
    c.rig.group.position.set(c.x, 0, c.z);
    c.rig.group.rotation.set(0, c.yaw, 0);
  }

  // =========================================================================
  // PEDESTRIAN INTERACTION, RAGDOLL PHYSICS, FLEEING AI & CASH DROPS
  // =========================================================================

  notifyPanic(x, z, radius = 26) {
    const rSq = radius * radius;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.state !== 'walking' && p.state !== 'fleeing') continue;
      const dx = p.x - x;
      const dz = p.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= rSq) {
        const dist = Math.sqrt(dSq);
        if (dist > 0.01) {
          p.fleeDirX = dx / dist;
          p.fleeDirZ = dz / dist;
        } else {
          const ang = Math.random() * Math.PI * 2;
          p.fleeDirX = Math.cos(ang);
          p.fleeDirZ = Math.sin(ang);
        }
        p.state = 'fleeing';
        p.timer = 6.5;
      }
    }
  }

  hitPedestriansByVehicle(carX, carZ, carYaw, speed, radius = 1.9) {
    const absSpeed = Math.abs(speed || 0);
    if (absSpeed <= 2.8) {
      return { hits: 0, hitPositions: [], wantedDelta: 0 };
    }

    const hitRadius = radius + 0.55;
    const hitRadiusSq = hitRadius * hitRadius;
    const travelSign = speed >= 0 ? 1 : -1;
    const fwdX = Math.sin(carYaw) * travelSign;
    const fwdZ = Math.cos(carYaw) * travelSign;

    let hits = 0;
    const hitPositions = [];

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.state !== 'walking' && p.state !== 'fleeing') continue;

      const dx = p.x - carX;
      const dz = p.z - carZ;
      const dSq = dx * dx + dz * dz;
      if (dSq > hitRadiusSq) continue;

      const dist = Math.sqrt(dSq) || 0.01;
      const outX = dx / dist;
      const outZ = dz / dist;

      // Blend vehicle forward momentum + outward bumper launch
      const throwX = fwdX * 0.65 + outX * 0.65;
      const throwZ = fwdZ * 0.65 + outZ * 0.65;
      const tLen = Math.hypot(throwX, throwZ) || 1;
      const launchHoriz = Math.min(18.5, 5.2 + absSpeed * 0.52);

      p.vx = (throwX / tLen) * launchHoriz + (Math.random() - 0.5) * 2.2;
      p.vz = (throwZ / tLen) * launchHoriz + (Math.random() - 0.5) * 2.2;
      p.vy = Math.min(9.5, 4.2 + absSpeed * 0.16);
      p.spinX = (Math.random() > 0.5 ? 1 : -1) * (8.5 + Math.random() * 6.5);
      p.spinZ = (Math.random() > 0.5 ? 1 : -1) * (6.0 + Math.random() * 6.0);
      p.state = 'ragdoll';
      p.hp = 0;
      p.timer = 5.5;
      p.hitFlash = 0.22;
      p.rig.setHitFlash(1.0);

      this._spawnCashDrop(p.x, p.z);
      this.notifyPanic(p.x, p.z, 22);

      hits += 1;
      hitPositions.push({ x: p.x, y: 1.0, z: p.z });
    }

    return {
      hits,
      hitPositions,
      wantedDelta: hits > 0 ? 1 : 0,
    };
  }

  hitPedestriansByShot(origin, dir, range, damage) {
    if (!origin || !dir) return null;
    const dLen = Math.hypot(dir.x, dir.y, dir.z);
    if (dLen < 1e-6) return null;
    const dx = dir.x / dLen;
    const dy = dir.y / dLen;
    const dz = dir.z / dLen;
    const maxRange = Math.max(0.5, Number(range) || 50);
    const dmg = Math.max(1, Number(damage) || 20);
    const cylRadius = 0.65;
    const rSq = cylRadius * cylRadius;

    let bestPed = null;
    let bestT = maxRange + 1;
    let bestPoint = null;

    const aXZ = dx * dx + dz * dz;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.state !== 'walking' && p.state !== 'fleeing') continue;

      const ox = origin.x - p.x;
      const oz = origin.z - p.z;

      let candidateT = -1;
      if (aXZ > 1e-6) {
        const b = ox * dx + oz * dz;
        const c = ox * ox + oz * oz - rSq;
        const disc = b * b - aXZ * c;
        if (disc < 0) continue;
        const sqrtDisc = Math.sqrt(disc);
        const t0 = (-b - sqrtDisc) / aXZ;
        const t1 = (-b + sqrtDisc) / aXZ;
        if (t0 >= 0 && t0 <= maxRange) {
          const py0 = origin.y + dy * t0;
          if (py0 >= -0.1 && py0 <= 1.9) candidateT = t0;
        }
        if (candidateT < 0 && t1 >= 0 && t1 <= maxRange) {
          const py1 = origin.y + dy * t1;
          if (py1 >= -0.1 && py1 <= 1.9) candidateT = t1;
        }
      } else if (ox * ox + oz * oz <= rSq && Math.abs(dy) > 1e-6) {
        // Nearly vertical shot directly over pedestrian
        const tTop = (1.85 - origin.y) / dy;
        const tBot = (0 - origin.y) / dy;
        const tNear = Math.min(tTop, tBot);
        if (tNear >= 0 && tNear <= maxRange) candidateT = tNear;
      }

      if (candidateT >= 0 && candidateT < bestT) {
        bestT = candidateT;
        bestPed = p;
        bestPoint = {
          x: origin.x + dx * candidateT,
          y: THREE.MathUtils.clamp(origin.y + dy * candidateT, 0.25, 1.82),
          z: origin.z + dz * candidateT,
        };
      }
    }

    if (!bestPed) return null;

    bestPed.hp -= dmg;
    bestPed.hitFlash = 0.2;
    bestPed.rig.setHitFlash(1.0);
    this.notifyPanic(bestPed.x, bestPed.z, 26);

    const knockedOut = bestPed.hp <= 0;
    if (knockedOut) {
      const horizLen = Math.hypot(dx, dz) || 1;
      const backSpeed = 5.4 + Math.random() * 2.6;
      bestPed.vx = (dx / horizLen) * backSpeed + (Math.random() - 0.5) * 1.4;
      bestPed.vz = (dz / horizLen) * backSpeed + (Math.random() - 0.5) * 1.4;
      bestPed.vy = 3.2 + Math.random() * 1.6;
      bestPed.spinX = (Math.random() > 0.5 ? 1 : -1) * (7.0 + Math.random() * 5.0);
      bestPed.spinZ = (Math.random() > 0.5 ? 1 : -1) * (5.0 + Math.random() * 4.5);
      bestPed.state = 'ragdoll';
      bestPed.hp = 0;
      bestPed.timer = 5.5;
      this._spawnCashDrop(bestPed.x, bestPed.z);
    }

    return {
      hit: true,
      knockedOut,
      point: bestPoint,
    };
  }

  collectDroppedCash(px, pz, radius = 2.6) {
    const rSq = radius * radius;
    let amount = 0;
    let count = 0;

    for (let i = this.droppedCash.length - 1; i >= 0; i--) {
      const c = this.droppedCash[i];
      const dx = c.x - px;
      const dz = c.z - pz;
      if (dx * dx + dz * dz <= rSq) {
        amount += c.value;
        count += 1;
        this.scene.remove(c.group);
        this.droppedCash.splice(i, 1);
      }
    }

    return { amount, count };
  }

  // =========================================================================
  // SOLID TRAFFIC CAR COLLISIONS, DAMAGE/EXPLOSIONS & CARJACKING (F/E)
  // =========================================================================

  collidePlayerVehicleWithTraffic(carX, carZ, carVx, carVz, radius = 2.0, isTank = false) {
    const minDist = radius + 2.1;
    const minDistSq = minDist * minDist;

    let hit = false;
    let pushX = 0;
    let pushZ = 0;
    let sparkPos = null;
    const exploded = [];

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) continue;

      const dx = c.x - carX;
      const dz = c.z - carZ;
      const dSq = dx * dx + dz * dz;
      if (dSq >= minDistSq) continue;

      const dist = Math.sqrt(dSq);
      const nx = dist > 0.001 ? dx / dist : 1;
      const nz = dist > 0.001 ? dz / dist : 0;
      const overlap = minDist - dist;

      const tvx = c.knockVx + Math.sin(c.yaw) * c.curSpeed;
      const tvz = c.knockVz + Math.cos(c.yaw) * c.curSpeed;
      const relSpeed = Math.hypot(carVx - tvx, carVz - tvz);
      const playerSpeed = Math.hypot(carVx, carVz);
      const impactSpeed = Math.max(relSpeed, playerSpeed);

      // Forcefully knock traffic car away + spin! Tank launches & wrecks instantly!
      const pushForce = isTank
        ? Math.max(24.0, impactSpeed * 1.45)
        : Math.max(8.5, impactSpeed * 0.92);
      c.knockVx = nx * pushForce + carVx * (isTank ? 0.55 : 0.35);
      c.knockVz = nz * pushForce + carVz * (isTank ? 0.55 : 0.35);
      c.spinVel =
        (Math.random() > 0.5 ? 1 : -1) *
        (isTank ? 7.8 : Math.min(5.6, 1.8 + impactSpeed * 0.14));
      c.stunnedTimer = Math.max(c.stunnedTimer, isTank ? 3.5 : 1.8);
      c.curSpeed = 0;

      // Immediately resolve overlap so cars never ghost through each other
      const sepScale = isTank ? 1.15 : 0.72;
      c.x += nx * (overlap * sepScale + 0.08);
      c.z += nz * (overlap * sepScale + 0.08);
      const clamped = clampToNearestLand(c.x, c.z, 1.4);
      c.x = clamped.x;
      c.z = clamped.z;
      c.rig.group.position.set(c.x, 0, c.z);

      if (!isTank) {
        pushX -= nx * (overlap * 0.45 + 0.1);
        pushZ -= nz * (overlap * 0.45 + 0.1);
      }

      if (!sparkPos) {
        sparkPos = {
          x: carX + nx * radius,
          z: carZ + nz * radius,
        };
      }

      const dmg = isTank ? 120 : Math.min(48, impactSpeed * 1.4);
      c.hp -= dmg;
      c.rig.setDamageState(1 - Math.max(0, c.hp) / c.maxHp);

      if (c.hp <= 0) {
        this._wreckTrafficCar(c, exploded);
      } else if (c.hp <= 30) {
        c.burning = true;
      }

      hit = true;
    }

    return {
      hit,
      pushX,
      pushZ,
      sparkPos,
      exploded,
    };
  }

  hitTrafficCarByShot(origin, dir, range, damage) {
    if (!origin || !dir) return null;
    const dLen = Math.hypot(dir.x, dir.y, dir.z);
    if (dLen < 1e-6) return null;
    const dx = dir.x / dLen;
    const dy = dir.y / dLen;
    const dz = dir.z / dLen;
    const maxRange = Math.max(0.5, Number(range) || 70);
    const dmg = Math.max(1, Number(damage) || 20);
    const sphereR = 2.1;
    const rSq = sphereR * sphereR;

    let bestCar = null;
    let bestT = maxRange + 1;
    let bestPoint = null;

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) continue;

      const ox = origin.x - c.x;
      const oy = origin.y - 0.95;
      const oz = origin.z - c.z;
      const b = ox * dx + oy * dy + oz * dz;
      const k = ox * ox + oy * oy + oz * oz - rSq;
      const disc = b * b - k;
      if (disc < 0) continue;

      const sqrtDisc = Math.sqrt(disc);
      let t = -b - sqrtDisc;
      if (t < 0) t = -b + sqrtDisc;
      if (t < 0 || t > maxRange) continue;

      if (t < bestT) {
        bestT = t;
        bestCar = c;
        bestPoint = {
          x: origin.x + dx * t,
          y: Math.max(0.25, origin.y + dy * t),
          z: origin.z + dz * t,
        };
      }
    }

    if (!bestCar) return null;

    bestCar.hp -= dmg;
    bestCar.rig.setDamageState(1 - Math.max(0, bestCar.hp) / bestCar.maxHp);
    bestCar.stunnedTimer = Math.max(bestCar.stunnedTimer, 0.35);
    this.notifyPanic(bestCar.x, bestCar.z, 24);

    let exploded = null;
    if (bestCar.hp <= 0) {
      const list = [];
      this._wreckTrafficCar(bestCar, list);
      exploded = list[0] || { x: bestCar.x, z: bestCar.z };
    } else if (bestCar.hp <= 30) {
      bestCar.burning = true;
    }

    return {
      hit: true,
      point: bestPoint,
      exploded,
    };
  }

  findNearestHijackableTrafficCar(px, pz, maxDist = 4.8) {
    let best = null;
    let bestDistSq = maxDist * maxDist;

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) continue;
      const dx = c.x - px;
      const dz = c.z - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = c;
      }
    }

    if (!best) return null;
    return {
      id: best.id,
      name: best.name,
      model: best.model,
      color: best.baseColor,
      neon: best.baseNeon,
      x: best.x,
      z: best.z,
      yaw: best.yaw,
    };
  }

  hijackTrafficCar(id) {
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.id !== id) continue;
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) return null;

      const info = {
        model: c.model,
        name: c.name,
        color: c.baseColor,
        neon: c.baseNeon,
        x: c.x,
        z: c.z,
        yaw: c.yaw,
      };

      c.hijackedTimer = 20.0;
      c.curSpeed = 0;
      c.knockVx = 0;
      c.knockVz = 0;
      c.spinVel = 0;
      c.rig.group.visible = false;

      this.notifyPanic(c.x, c.z, 18);
      return info;
    }
    return null;
  }

  triggerBigBang(cx, cz, radius = 95) {
    const rSq = radius * radius;
    const exploded = [];

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) continue;
      const dx = c.x - cx;
      const dz = c.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= rSq) {
        const dist = Math.sqrt(dSq) || 1;
        c.knockVx = (dx / dist) * (8 + Math.random() * 6);
        c.knockVz = (dz / dist) * (8 + Math.random() * 6);
        c.spinVel = (Math.random() > 0.5 ? 1 : -1) * (4 + Math.random() * 4);
        this._wreckTrafficCar(c, exploded);
      }
    }

    return exploded;
  }

  getSmokeAndFirePositions() {
    const out = [];
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.hp < 55 && c.wreckedTimer <= 0 && c.hijackedTimer <= 0) {
        out.push({
          x: c.x,
          y: 1.1,
          z: c.z,
          burning: Boolean(c.burning),
        });
      }
    }
    return out;
  }

  // =========================================================================
  // MAIN SIMULATION LOOP (supports both update(dt, elapsedSec) and
  // update(dt, playerX, playerZ, obstacles) cleanly!)
  // =========================================================================

  update(dt, arg2, arg3, arg4) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    if (safeDt <= 0) return;

    let playerX = Infinity;
    let playerZ = Infinity;
    let obstacles = [];

    if (typeof arg2 === 'number' && typeof arg3 === 'number') {
      playerX = arg2;
      playerZ = arg3;
      obstacles = Array.isArray(arg4) ? arg4 : [];
      this._elapsed += safeDt;
    } else if (typeof arg2 === 'number') {
      this._elapsed = arg2;
    } else {
      this._elapsed += safeDt;
    }

    const elapsedSec = this._elapsed;

    // 1. Traffic Cars
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];

      // Hijacked cooldown -> clean respawn
      if (c.hijackedTimer > 0) {
        c.hijackedTimer -= safeDt;
        if (c.hijackedTimer <= 0) {
          this._respawnTrafficCar(c);
        }
        continue;
      }

      // Wrecked car settles skid/spin on road then respawns cleanly
      if (c.wreckedTimer > 0) {
        c.wreckedTimer -= safeDt;
        if (Math.abs(c.knockVx) > 0.05 || Math.abs(c.knockVz) > 0.05 || Math.abs(c.spinVel) > 0.05) {
          const damp = Math.exp(-4.2 * safeDt);
          c.x += c.knockVx * safeDt;
          c.z += c.knockVz * safeDt;
          c.yaw += c.spinVel * safeDt;
          c.knockVx *= damp;
          c.knockVz *= damp;
          c.spinVel *= damp;
          const clamped = clampToNearestLand(c.x, c.z, 1.4);
          const clear = pushOutOfBuildings(clamped.x, clamped.z, 2.0);
          c.x = clear.x;
          c.z = clear.z;
          c.rig.group.position.set(c.x, 0, c.z);
          c.rig.group.rotation.y = c.yaw;
        }
        if (c.wreckedTimer <= 0) {
          this._respawnTrafficCar(c);
        }
        continue;
      }

      // Knocked-back / stunned car physics
      if (c.stunnedTimer > 0) {
        c.stunnedTimer -= safeDt;
        const damp = Math.exp(-3.4 * safeDt);
        c.x += c.knockVx * safeDt;
        c.z += c.knockVz * safeDt;
        c.yaw += c.spinVel * safeDt;
        c.knockVx *= damp;
        c.knockVz *= damp;
        c.spinVel *= damp;

        const clamped = clampToNearestLand(c.x, c.z, 1.4);
        const clear = pushOutOfBuildings(clamped.x, clamped.z, 2.0);
        c.x = clear.x;
        c.z = clear.z;

        // Keep route position synced so recovery back to lane is smooth
        if (c.axis === 'z') {
          c.pos = THREE.MathUtils.clamp(c.z, c.min, c.max);
          c.offsetLat = THREE.MathUtils.clamp(c.x - c.laneX, -6, 6);
        } else {
          c.pos = THREE.MathUtils.clamp(c.x, c.min, c.max);
          c.offsetLat = THREE.MathUtils.clamp(c.z - c.laneZ, -6, 6);
        }

        c.rig.group.position.set(c.x, 0, c.z);
        c.rig.group.rotation.y = c.yaw;
        c.rig.updateVisuals({
          speed: Math.hypot(c.knockVx, c.knockVz),
          steer: THREE.MathUtils.clamp(c.spinVel * 0.2, -1, 1),
          drifting: true,
          occupied: true,
          dt: safeDt,
        });
        continue;
      }

      // Standard lane cruising
      const baseX = c.axis === 'z' ? c.laneX + c.offsetLat : c.pos;
      const baseZ = c.axis === 'z' ? c.pos : c.laneZ + c.offsetLat;
      const routeYaw = getRouteYaw(c.axis, c.dir);

      const fwdX = Math.sin(routeYaw);
      const fwdZ = Math.cos(routeYaw);

      let blocked = false;
      let desiredOffset = 0;

      const checkObstacle = (ox, oz, isParkedCar) => {
        if (!Number.isFinite(ox) || !Number.isFinite(oz)) return;
        const dx = ox - baseX;
        const dz = oz - baseZ;
        const ahead = dx * fwdX + dz * fwdZ;
        const signedLat = dx * fwdZ - dz * fwdX;
        const latAbs = Math.abs(signedLat);
        if (ahead > -2.5 && ahead < 11.5 && latAbs < 3.1) {
          if (isParkedCar && ahead > 0.5) {
            desiredOffset = signedLat >= 0 ? -2.2 : 2.2;
          }
          if (ahead > 0.2 && ahead < 8.8 && latAbs < 2.35) {
            blocked = true;
          }
        }
      };

      checkObstacle(playerX, playerZ, false);
      for (let j = 0; j < obstacles.length; j++) {
        const ob = obstacles[j];
        checkObstacle(ob.x, ob.z, Boolean(ob.parked));
      }
      // Also brake for other active/wrecked traffic cars ahead in the same lane
      for (let j = 0; j < this.cars.length; j++) {
        if (j === i) continue;
        const other = this.cars[j];
        if (other.hijackedTimer > 0) continue;
        checkObstacle(other.x, other.z, other.wreckedTimer > 0);
      }

      c.offsetLat += (desiredOffset - c.offsetLat) * Math.min(1, safeDt * 3.8);

      const targetSpeed = blocked ? 0 : c.speed;
      c.curSpeed += (targetSpeed - c.curSpeed) * Math.min(1, safeDt * 7);
      c.pos += c.dir * c.curSpeed * safeDt;

      if (c.pos > c.max) {
        c.pos = c.min;
        c.offsetLat = 0;
      } else if (c.pos < c.min) {
        c.pos = c.max;
        c.offsetLat = 0;
      }

      const nx = c.axis === 'z' ? c.laneX + c.offsetLat : c.pos;
      const nz = c.axis === 'z' ? c.pos : c.laneZ + c.offsetLat;
      c.x = nx;
      c.z = nz;
      c.yaw = lerpAngle(c.yaw, routeYaw, Math.min(1, safeDt * 6));
      c.rig.group.position.set(nx, 0, nz);
      c.rig.group.rotation.y = c.yaw;
      c.rig.updateVisuals({
        speed: c.curSpeed,
        steer: (desiredOffset - c.offsetLat) * 0.2,
        drifting: blocked && c.curSpeed > 1,
        occupied: true,
        dt: safeDt,
      });
    }

    // 2. Pedestrians (walking / fleeing / 3D arcade ragdoll / downed)
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];

      if (p.hitFlash > 0) {
        p.hitFlash = Math.max(0, p.hitFlash - safeDt);
        if (p.hitFlash === 0) {
          p.rig.setHitFlash(0);
        }
      }

      if (p.state === 'ragdoll') {
        p.timer -= safeDt;
        p.vy -= RAGDOLL_GRAVITY * safeDt;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        const land = clampToNearestLand(p.x, p.z, 0.7);
        const clear = pushOutOfBuildings(land.x, land.z, 0.55);
        p.x = clear.x;
        p.z = clear.z;

        p.rig.group.rotation.x += p.spinX * safeDt;
        p.rig.group.rotation.z += p.spinZ * safeDt;

        // Ground bounce + tumble settle
        if (p.y <= 0.22) {
          p.y = 0.22;
          if (p.vy < -2.4) {
            p.vy = -p.vy * 0.36;
            p.vx *= 0.6;
            p.vz *= 0.6;
            p.spinX *= 0.62;
            p.spinZ *= 0.62;
          } else {
            p.vy = 0;
            p.spinX = 0;
            p.spinZ = 0;
            p.state = 'downed';
            p.rig.group.rotation.x = Math.PI * 0.5;
            p.rig.group.rotation.z = 0;
          }
        }

        p.rig.group.position.set(p.x, p.y, p.z);
        p.rig.updateAnimation('idle', safeDt);

        if (p.timer <= 0) {
          this._respawnPedestrian(p);
        }
        continue;
      }

      if (p.state === 'downed') {
        p.timer -= safeDt;
        const damp = Math.exp(-7.5 * safeDt);
        p.vx *= damp;
        p.vz *= damp;
        p.x += p.vx * safeDt;
        p.z += p.vz * safeDt;
        p.rig.group.position.set(p.x, 0.18, p.z);
        p.rig.updateAnimation('idle', safeDt);

        if (p.timer <= 0) {
          this._respawnPedestrian(p);
        }
        continue;
      }

      if (p.state === 'fleeing') {
        p.timer -= safeDt;
        const fleeSpeed = 5.6;
        const prevX = p.x;
        const prevZ = p.z;
        const rawX = p.x + p.fleeDirX * fleeSpeed * safeDt;
        const rawZ = p.z + p.fleeDirZ * fleeSpeed * safeDt;

        const land = clampToNearestLand(rawX, rawZ, 0.9);
        const clear = pushOutOfBuildings(land.x, land.z, 0.65);

        // If blocked by a building wall or water edge, turn sideways so they keep sprinting naturally
        if (Math.hypot(clear.x - rawX, clear.z - rawZ) > 0.08) {
          const tmp = p.fleeDirX;
          p.fleeDirX = -p.fleeDirZ;
          p.fleeDirZ = tmp;
        }

        p.x = clear.x;
        p.z = clear.z;
        p.y = 0;

        const moveDx = p.x - prevX;
        const moveDz = p.z - prevZ;
        if (moveDx * moveDx + moveDz * moveDz > 1e-6) {
          p.yaw = lerpAngle(p.yaw, Math.atan2(moveDx, moveDz), Math.min(1, safeDt * 12));
        }

        p.rig.group.position.set(p.x, 0, p.z);
        p.rig.group.rotation.set(0, p.yaw, 0);
        p.rig.updateAnimation('sprint', safeDt);

        if (p.timer <= 0) {
          p.state = 'walking';
          if (p.axis === 'z') {
            p.pos = THREE.MathUtils.clamp(p.z, p.min, p.max);
          } else {
            p.pos = THREE.MathUtils.clamp(p.x, p.min, p.max);
          }
        }
        continue;
      }

      // Normal strolling along sidewalk / boardwalk
      const distPlayer = Number.isFinite(playerX) ? Math.hypot(playerX - p.x, playerZ - p.z) : Infinity;
      const paused = distPlayer < 1.9;
      if (!paused) {
        p.pos += p.dir * p.speed * safeDt;
        if (p.pos >= p.max) {
          p.pos = p.max;
          p.dir = -1;
        } else if (p.pos <= p.min) {
          p.pos = p.min;
          p.dir = 1;
        }
      }

      const targetX = p.axis === 'z' ? p.laneX : p.pos;
      const targetZ = p.axis === 'z' ? p.pos : p.laneZ;
      const laneLerp = Math.min(1, safeDt * 3.5);
      p.x += (targetX - p.x) * (p.axis === 'z' ? laneLerp : 1);
      p.z += (targetZ - p.z) * (p.axis === 'x' ? laneLerp : 1);
      p.y = 0;

      const targetYaw = getRouteYaw(p.axis, p.dir);
      p.yaw = lerpAngle(p.yaw, targetYaw, Math.min(1, safeDt * 9));
      p.rig.group.position.set(p.x, 0, p.z);
      p.rig.group.rotation.set(0, p.yaw, 0);
      p.rig.updateAnimation(paused ? 'idle' : 'walk', safeDt);
    }

    // 3. Spinning Glowing Green Cash Stacks
    for (let i = this.droppedCash.length - 1; i >= 0; i--) {
      const cash = this.droppedCash[i];
      cash.life -= safeDt;
      if (cash.life <= 0) {
        this.scene.remove(cash.group);
        this.droppedCash.splice(i, 1);
        continue;
      }
      cash.stackPivot.rotation.y = elapsedSec * 3.4 + cash.phase;
      cash.stackPivot.position.y = 0.42 + Math.sin(elapsedSec * 4.5 + cash.phase) * 0.13;
      const pulse = 0.9 + Math.sin(elapsedSec * 5.2 + cash.phase) * 0.15;
      cash.halo.scale.setScalar(pulse);
    }
  }

  getCarPositions() {
    const out = [];
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.hijackedTimer > 0) continue;
      if (Number.isFinite(c.x) && Number.isFinite(c.z)) {
        out.push({ x: c.x, z: c.z, ref: c });
      }
    }
    return out;
  }

  dispose() {
    for (const c of this.cars) {
      this.scene.remove(c.rig.group);
      c.rig.dispose();
    }
    this.cars = [];

    for (const p of this.pedestrians) {
      this.scene.remove(p.rig.group);
      p.rig.dispose();
    }
    this.pedestrians = [];

    for (const cash of this.droppedCash) {
      this.scene.remove(cash.group);
    }
    this.droppedCash = [];

    this._cashBillGeo.dispose();
    this._cashBandGeo.dispose();
    this._cashGlowGeo.dispose();
    this._cashBillMat.dispose();
    this._cashBandMat.dispose();
    this._cashGlowMat.dispose();
  }
}
