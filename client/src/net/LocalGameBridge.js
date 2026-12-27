// Local Solo Mode Bridge: mirrors the exact Socket.io room API in-browser
// so players can play immediately (full Police AI, 5 Story Chapters, Cars, Shop, Pickups)
// even when a cloud Render server is sleeping or offline!

import {
  BUILDING_AABBS,
  INITIAL_PICKUPS,
  INITIAL_VEHICLES,
  OCEAN_BOUNDS,
  PAY_N_SPRAY,
  SHOP_ITEMS,
  WEAPON_STATS,
  WORLD_BOUNDS,
  clampToNearestLand,
  clampToNearestWater,
  isPointInWater,
  isPointOnLand,
} from '../config/worldData.js';
import { PROPERTIES, VIP_DELIVERIES } from '../config/economy.js';
import { loadSaveData, writeSaveData } from './SaveManager.js';

const AMMO_SHOP_ITEM = {
  id: 'ammo',
  cost: 200,
  name: 'Full Ammo Pack',
  desc: 'Refills all 5 weapon magazines',
};

const OWNED_PROPS_FALLBACK_KEY = 'neon_vice_owned_props_v1';
const CAUSEWAY_BRIDGE_ZS = [-295, -165, 78, 222];

function loadSavedOwnedProperties(saved) {
  const result = new Set();
  const validIds = new Set(PROPERTIES.map((p) => p.id));
  if (Array.isArray(saved?.ownedProperties)) {
    for (const id of saved.ownedProperties) {
      if (validIds.has(id)) result.add(id);
    }
  }
  try {
    const raw = localStorage.getItem(OWNED_PROPS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (validIds.has(id)) result.add(id);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return result;
}

function persistOwnedProperties(propSet) {
  const arr = [...propSet];
  try {
    localStorage.setItem(OWNED_PROPS_FALLBACK_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
  return arr;
}

const RESPRAY_COLORS = [
  { color: '#22c1c3', neon: '#ff2a85' },
  { color: '#dc2626', neon: '#ffb347' },
  { color: '#f8fafc', neon: '#00f0ff' },
  { color: '#fde047', neon: '#ff2a85' },
  { color: '#ff3b7f', neon: '#00f0ff' },
  { color: '#3b82f6', neon: '#ffb347' },
];

const SAFE_SPAWNS = [
  { x: 288, y: 0, z: 148, yaw: Math.PI / 2 }, // Right outside Ocean View Hotel!
  { x: 288, y: 0, z: 274, yaw: Math.PI / 2 }, // Outside K. Rosenberg & Co.
  { x: 288, y: 0, z: -102, yaw: Math.PI / 2 }, // Outside Malibu Club
  { x: 332, y: 0, z: 148, yaw: -Math.PI / 2 }, // Lummus Park Ocean Beach
  { x: 0, y: 0, z: 62, yaw: 0 }, // Starfish Island Vercetti Estate Courtyard
  { x: -32, y: 0, z: 78, yaw: Math.PI / 2 }, // Starfish Causeway
  { x: -216, y: 0, z: -230, yaw: Math.PI / 2 }, // Downtown VCN Tower
  { x: -216, y: 0, z: 20, yaw: Math.PI / 2 }, // Little Havana Cafe Robina
  { x: -322, y: 0, z: 148, yaw: Math.PI / 2 }, // Sunshine Autos
  { x: 355, y: 0, z: 78, yaw: -Math.PI / 2 }, // Vice Beach
];

const POLICE_PATROL_SPAWNS = [
  { id: 'vcpd-1', kind: 'cruiser', x: 305, z: 20, yaw: 0 },
  { id: 'vcpd-2', kind: 'cruiser', x: -195, z: -260, yaw: 0 },
  { id: 'vcpd-3', kind: 'officer', x: 286, z: 242, yaw: 0 },
  { id: 'vcpd-4', kind: 'swat', x: -195, z: 80, yaw: Math.PI },
];

// Clean road & bridge VCPD patrol waypoint loops strictly on LAND_ZONES & BRIDGES
const VCPD_PATROL_ROUTES = {
  'vcpd-1': [
    { x: 305, z: 78 },
    { x: 305, z: 222 },
    { x: 195, z: 222 },
    { x: 195, z: 78 },
    { x: 195, z: -165 },
    { x: 305, z: -165 },
  ],
  'vcpd-2': [
    { x: -195, z: -165 },
    { x: -195, z: 78 },
    { x: 0, z: 78 },
    { x: 195, z: 78 },
    { x: 195, z: -165 },
    { x: 0, z: -165 },
  ],
  'vcpd-3': [
    { x: 286, z: 172 },
    { x: 286, z: 256 },
  ],
  'vcpd-4': [
    { x: -195, z: 222 },
    { x: -195, z: 78 },
    { x: -195, z: -165 },
    { x: -195, z: -295 },
  ],
};

function resolveCircleWorldCollision(x, z, radius = 0.55) {
  let nx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
  let nz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));

  const landed = clampToNearestLand(nx, nz, radius);
  nx = landed.x;
  nz = landed.z;

  for (let i = 0; i < BUILDING_AABBS.length; i++) {
    const b = BUILDING_AABBS[i];
    const cx = Math.max(b.minX, Math.min(nx, b.maxX));
    const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
    const dx = nx - cx;
    const dz = nz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        nx += (dx / d) * (radius - d);
        nz += (dz / d) * (radius - d);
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
  return { x: nx, z: nz };
}

function resolveOpenWorldCollision(x, z, radius = 1.85, y = 0) {
  const minX = Math.max(OCEAN_BOUNDS.minX + radius, -650);
  const maxX = Math.min(OCEAN_BOUNDS.maxX - radius, 650);
  const minZ = Math.max(OCEAN_BOUNDS.minZ + radius, -650);
  const maxZ = Math.min(OCEAN_BOUNDS.maxZ - radius, 650);
  let nx = Math.max(minX, Math.min(maxX, x));
  let nz = Math.max(minZ, Math.min(maxZ, z));

  for (let i = 0; i < BUILDING_AABBS.length; i++) {
    const b = BUILDING_AABBS[i];
    if (y >= b.maxY + 1.5) continue;
    const cx = Math.max(b.minX, Math.min(nx, b.maxX));
    const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
    const dx = nx - cx;
    const dz = nz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        nx += (dx / d) * (radius - d);
        nz += (dz / d) * (radius - d);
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
  return { x: nx, z: nz };
}

function resolveSwimmableWorldCollision(x, z, radius = 0.55) {
  return resolveOpenWorldCollision(x, z, radius, 0);
}

function islandOf(x) {
  return x < -135 ? -1 : x > 135 ? 1 : 0;
}

// Smart land-locked VCPD navigation: routes cross-island pursuits via Causeway Bridges
// and enforces a hard water guard so VCPD cruisers NEVER drive onto Vice Bay or Ocean water!
function stepPoliceOnLand(cop, targetX, targetZ, speed, dt) {
  const radius = cop.kind === 'officer' ? 0.65 : 1.8;
  let goalX = targetX;
  let goalZ = targetZ;

  const targetOnLand = isPointOnLand(targetX, targetZ, 0.25);
  const directDist = Math.hypot(targetX - cop.x, targetZ - cop.z);
  const copIsland = islandOf(cop.x);
  const targetIsland = islandOf(targetX);

  // If suspect is on another island (or far across Vice Bay), route via nearest Causeway Bridge Z first!
  if (copIsland !== targetIsland && (targetOnLand || directDist > 55)) {
    let bestBridgeZ = CAUSEWAY_BRIDGE_ZS[0];
    let bestScore = Infinity;
    for (let i = 0; i < CAUSEWAY_BRIDGE_ZS.length; i++) {
      const bz = CAUSEWAY_BRIDGE_ZS[i];
      const score = Math.abs(cop.z - bz) + Math.abs(targetZ - bz) * 0.6;
      if (score < bestScore) {
        bestScore = score;
        bestBridgeZ = bz;
      }
    }
    if (Math.abs(cop.z - bestBridgeZ) > 5) {
      goalX = cop.x;
      goalZ = bestBridgeZ;
    } else {
      goalX = targetX;
      goalZ = bestBridgeZ;
    }
  }

  const dx = goalX - cop.x;
  const dz = goalZ - cop.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) {
    cop.yaw = Math.atan2(targetX - cop.x, targetZ - cop.z);
    return false;
  }

  const step = Math.min(dist, speed * dt);
  const rawX = cop.x + (dx / dist) * step;
  const rawZ = cop.z + (dz / dist) * step;

  // Resolve building collisions WITHOUT blindly snapping across water!
  const cand = resolveOpenWorldCollision(rawX, rawZ, radius, 0);

  // HARD WATER GUARD: commit move ONLY if candidate stays strictly on land/bridges!
  if (isPointOnLand(cand.x, cand.z, radius)) {
    const moveDx = cand.x - cop.x;
    const moveDz = cand.z - cop.z;
    cop.x = cand.x;
    cop.z = cand.z;
    if (moveDx * moveDx + moveDz * moveDz > 1e-5) {
      cop.yaw = Math.atan2(moveDx, moveDz);
    }
    return true;
  }

  // Otherwise try axis-aligned seawall / shoreline slides that stay strictly on land
  const slideX = resolveOpenWorldCollision(rawX, cop.z, radius, 0);
  const slideZ = resolveOpenWorldCollision(cop.x, rawZ, radius, 0);
  const xValid = isPointOnLand(slideX.x, slideX.z, radius);
  const zValid = isPointOnLand(slideZ.x, slideZ.z, radius);

  if (xValid && zValid) {
    const dX = Math.hypot(slideX.x - goalX, slideX.z - goalZ);
    const dZ = Math.hypot(slideZ.x - goalX, slideZ.z - goalZ);
    const chosen = dX <= dZ ? slideX : slideZ;
    const moveDx = chosen.x - cop.x;
    const moveDz = chosen.z - cop.z;
    if (moveDx * moveDx + moveDz * moveDz > 1e-5) {
      cop.x = chosen.x;
      cop.z = chosen.z;
      cop.yaw = Math.atan2(moveDx, moveDz);
      return true;
    }
  } else if (xValid) {
    const moveDx = slideX.x - cop.x;
    const moveDz = slideX.z - cop.z;
    if (moveDx * moveDx + moveDz * moveDz > 1e-5) {
      cop.x = slideX.x;
      cop.z = slideX.z;
      cop.yaw = Math.atan2(moveDx, moveDz);
      return true;
    }
  } else if (zValid) {
    const moveDx = slideZ.x - cop.x;
    const moveDz = slideZ.z - cop.z;
    if (moveDx * moveDx + moveDz * moveDz > 1e-5) {
      cop.x = slideZ.x;
      cop.z = slideZ.z;
      cop.yaw = Math.atan2(moveDx, moveDz);
      return true;
    }
  }

  // All candidates are water: stop cleanly at the seawall/shoreline & face suspect!
  cop.yaw = Math.atan2(targetX - cop.x, targetZ - cop.z);
  return false;
}

export class LocalSoloSocket {
  constructor({ nickname, outfit }) {
    this.id = 'solo-local';
    this.isSolo = true;
    this.listeners = new Map();

    this.roomMeta = {
      id: 'SOLO',
      name: 'Neon Vice — Story Mode (Solo)',
      isPrivate: true,
      maxPlayers: 1,
      hostId: this.id,
      playerCount: 1,
    };

    const saved = loadSaveData();
    const homeSpawn = SAFE_SPAWNS[0];
    this.player = {
      id: this.id,
      nickname: nickname || 'TommyV',
      outfit: outfit || 'tommy-hawaiian',
      x: homeSpawn.x,
      y: homeSpawn.y,
      z: homeSpawn.z,
      yaw: homeSpawn.yaw,
      anim: 'idle',
      health: 100,
      armor: 25,
      cash: saved.cash,
      wantedStars: 0,
      lastCrimeAt: 0,
      storyChapter: saved.storyIndex,
      completedChapters: new Set(),
      ownedProperties: loadSavedOwnedProperties(saved),
      alive: true,
      kills: saved.kills,
      deaths: saved.deaths,
      weapon: 'fists',
      vehicleId: null,
      inRhino: false,
      spawnShieldUntil: Date.now() + 2000,
    };

    this.vehicles = new Map();
    for (const v of INITIAL_VEHICLES) {
      this.vehicles.set(v.id, {
        ...v,
        y: v.y || 0,
        homeX: v.x,
        homeZ: v.z,
        homeYaw: v.yaw,
        hp: 100,
        maxHp: 100,
        respawnAt: 0,
        speed: 0,
        steer: 0,
        drifting: false,
        nitro: false,
        driverId: null,
      });
    }

    this.police = new Map();
    for (const c of POLICE_PATROL_SPAWNS) {
      this.police.set(c.id, {
        ...c,
        homeX: c.x,
        homeZ: c.z,
        hp: c.kind === 'swat' ? 140 : c.kind === 'cruiser' ? 110 : 75,
        maxHp: c.kind === 'swat' ? 140 : c.kind === 'cruiser' ? 110 : 75,
        alive: true,
        respawnAt: 0,
        sirenOn: false,
        chasingId: null,
        patrolRoute: VCPD_PATROL_ROUTES[c.id] || [{ x: c.x, z: c.z }],
        patrolIndex: 0,
        lastAttackAt: 0,
      });
    }

    this.pickups = new Map();
    for (const pk of INITIAL_PICKUPS) {
      const value = pk.type === 'health' ? 50 : pk.type === 'armor' ? 100 : 125;
      this.pickups.set(pk.id, { ...pk, value, active: true, respawnAt: 0 });
    }

    this.lastTick = Date.now();
    this.respawnTimer = null;
    this.tickHandle = setInterval(() => this._tick(), 40);
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
  }

  off(event, fn) {
    this.listeners.get(event)?.delete(fn);
  }

  _dispatch(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(payload);
  }

  _serializePlayer() {
    return {
      ...this.player,
      ownedProperties: [...this.player.ownedProperties],
    };
  }

  getSnapshot() {
    return {
      t: Date.now(),
      room: this.roomMeta,
      players: [this._serializePlayer()],
      vehicles: [...this.vehicles.values()].map((v) => ({ ...v })),
      police: [...this.police.values()].map((c) => ({ ...c })),
      pickups: [...this.pickups.values()].map((p) => ({
        id: p.id,
        type: p.type,
        x: p.x,
        z: p.z,
        active: p.active,
      })),
    };
  }

  emit(event, payload, ack) {
    if (typeof payload === 'function') {
      ack = payload;
      payload = {};
    }
    const now = Date.now();

    if (event === 'ping:check') {
      ack?.(payload);
      return;
    }

    if (event === 'player:move') {
      if (!this.player.alive || this.player.vehicleId) return;
      const inRhino = Boolean(payload?.inRhino);
      const rawY = Number(payload.y);
      const nextY = Number.isFinite(rawY) ? Math.max(-1.0, Math.min(72, rawY)) : 0;
      // On-foot players can swim anywhere inside WORLD_BOUNDS while respecting BUILDING_AABBS!
      const safe = inRhino
        ? Boolean(payload?.seaways)
          ? resolveOpenWorldCollision(payload.x, payload.z, 2.5, nextY)
          : resolveCircleWorldCollision(payload.x, payload.z, 2.5)
        : resolveSwimmableWorldCollision(payload.x, payload.z, 0.55);
      this.player.x = safe.x;
      this.player.y = nextY;
      this.player.z = safe.z;
      this.player.yaw = payload.yaw;
      this.player.anim = payload.anim || 'idle';
      this.player.inRhino = inRhino;
      if (payload.weapon && WEAPON_STATS[payload.weapon]) this.player.weapon = payload.weapon;
      this._checkPickups(now);
      return;
    }

    if (event === 'player:weapon') {
      if (payload?.weapon && WEAPON_STATS[payload.weapon]) this.player.weapon = payload.weapon;
      return;
    }

    if (event === 'vehicle:enter') {
      const v = this.vehicles.get(payload?.vehicleId);
      if (!v || v.driverId || v.hp <= 0 || !this.player.alive) return ack?.({ ok: false });
      v.driverId = this.id;
      this.player.vehicleId = v.id;
      this.player.inRhino = v.model === 'rhino' || String(v.id || '').startsWith('panzer-');
      ack?.({ ok: true, vehicle: { ...v } });
      this._dispatch('room:state', this.getSnapshot());
      return;
    }

    if (event === 'vehicle:exit') {
      const v = this.vehicles.get(this.player.vehicleId);
      if (v) {
        const exitX = v.x - Math.cos(v.yaw) * 2.45;
        const exitZ = v.z + Math.sin(v.yaw) * 2.45;
        const safe = v.model === 'squalo' || isPointInWater(exitX, exitZ)
          ? resolveSwimmableWorldCollision(exitX, exitZ, 0.6)
          : resolveCircleWorldCollision(exitX, exitZ, 0.6);
        this.player.x = safe.x;
        this.player.y = 0;
        this.player.z = safe.z;
        v.y = 0;
        v.driverId = null;
        v.speed = 0;
        v.drifting = false;
        v.nitro = false;
      }
      this.player.vehicleId = null;
      this.player.inRhino = false;
      ack?.({ ok: true, player: this._serializePlayer() });
      this._dispatch('room:state', this.getSnapshot());
      return;
    }

    if (event === 'vehicle:update') {
      const v = this.vehicles.get(this.player.vehicleId);
      if (!v) return;
      const isHeli = v.model === 'maverick';
      const isBoat = v.model === 'squalo';
      const isRhino = v.model === 'rhino' || String(v.id || '').startsWith('panzer-');
      const rawY = Number(payload.y);
      const nextY = isHeli && Number.isFinite(rawY) ? Math.max(0, Math.min(72, rawY)) : 0;
      const radius = v.model === 'pcj600' ? 1.15 : isRhino ? 2.5 : isHeli ? 2.4 : 1.85;
      const bypassLand = (isHeli && nextY > 0.6) || Boolean(payload.seaways);
      const safe = isBoat
        ? clampToNearestWater(payload.x, payload.z, 2.6)
        : bypassLand
          ? resolveOpenWorldCollision(payload.x, payload.z, radius, nextY)
          : resolveCircleWorldCollision(payload.x, payload.z, radius);
      v.x = safe.x;
      v.y = nextY;
      v.z = safe.z;
      v.yaw = payload.yaw;
      v.speed = payload.speed;
      v.steer = payload.steer;
      v.drifting = Boolean(payload.drifting);
      v.nitro = Boolean(payload.nitro);
      this.player.x = v.x;
      this.player.y = v.y;
      this.player.z = v.z;
      this.player.yaw = v.yaw;
      this.player.inRhino = isRhino;
      this._checkPickups(now);
      return;
    }

    if (event === 'combat:fire') {
      const stats = WEAPON_STATS[payload?.weapon || this.player.weapon];
      if (!stats) return ack?.({ ok: false });
      let hit = false;
      let killed = false;
      let vehicleHit = null;

      const applyPoliceDamage = (copId, dmgAmount) => {
        const cop = this.police.get(copId);
        if (!cop || !cop.alive) return;
        cop.hp = Math.max(0, cop.hp - dmgAmount);
        this.player.wantedStars = Math.max(2, this.player.wantedStars);
        this.player.lastCrimeAt = now;
        hit = true;
        if (cop.hp <= 0) {
          cop.alive = false;
          cop.sirenOn = false;
          cop.respawnAt = now + 14000;
          this.player.cash += 250;
          this.player.kills += 1;
          this.player.wantedStars = Math.min(5, this.player.wantedStars + 1);
          killed = true;
          this._dispatch('combat:kill', {
            id: `kill-${now}-${cop.id}`,
            killerId: this.id,
            killerName: this.player.nickname,
            victimId: cop.id,
            victimName: cop.kind === 'swat' ? 'VCPD SWAT' : cop.kind === 'cruiser' ? 'VCPD Cruiser' : 'VCPD Officer',
            weapon: stats.name,
            ts: now,
          });
        }
      };

      const damagedCops = new Set();
      if (payload?.policeTargetId) {
        damagedCops.add(payload.policeTargetId);
        applyPoliceDamage(payload.policeTargetId, stats.damage);
      }
      if (stats.explosive && Array.isArray(payload?.splashPoliceIds)) {
        for (const spId of payload.splashPoliceIds) {
          if (damagedCops.has(spId)) continue;
          damagedCops.add(spId);
          applyPoliceDamage(spId, stats.damage);
        }
      }
      if (!payload?.policeTargetId && payload?.vehicleTargetId) {
        const v = this.vehicles.get(payload.vehicleTargetId);
        if (v && v.hp > 0) {
          const isRhinoTarget = v.model === 'rhino' || String(v.id || '').startsWith('panzer-');
          if (!isRhinoTarget || stats.explosive) {
            v.hp = Math.max(0, v.hp - stats.damage);
            hit = true;
            const destroyed = v.hp <= 0;
            if (destroyed) {
              v.driverId = null;
              v.y = 0;
              v.speed = 0;
              v.drifting = false;
              v.nitro = false;
              v.respawnAt = now + 8000;
              this.player.wantedStars = Math.min(5, Math.max(1, this.player.wantedStars));
              this.player.lastCrimeAt = now;
            }
            vehicleHit = { vehicleId: v.id, hp: v.hp, maxHp: v.maxHp, destroyed, ejectedPlayerId: null };
            this._dispatch('vehicle:damaged', vehicleHit);
          }
        }
      }
      ack?.({ ok: true, hit, killed, vehicleHit });
      this._dispatch('room:state', this.getSnapshot());
      return;
    }

    if (event === 'combat:selfDamage') {
      if (!this.player.alive) return ack?.({ ok: false });
      const activeVeh = this.player.vehicleId ? this.vehicles.get(this.player.vehicleId) : null;
      const inBulletproofRhino = Boolean(
        this.player.inRhino ||
        activeVeh?.model === 'rhino' ||
        String(this.player.vehicleId || '').startsWith('panzer-')
      );
      if (inBulletproofRhino) return ack?.({ ok: true, absorbed: true });

      const rawDmg = Math.max(1, Math.min(50, Math.round(Number(payload?.damage) || 7)));
      let rem = rawDmg;
      if (this.player.armor > 0) {
        const abs = Math.min(this.player.armor, rem);
        this.player.armor -= abs;
        rem -= abs;
      }
      this.player.health = Math.max(0, this.player.health - rem);
      this._dispatch('combat:hit', { victimId: this.id, damage: rawDmg });

      if (this.player.health <= 0) {
        this.player.alive = false;
        this.player.deaths += 1;
        this.player.wantedStars = 0;
        if (this.player.vehicleId) {
          const v = this.vehicles.get(this.player.vehicleId);
          if (v) {
            v.driverId = null;
            v.speed = 0;
          }
          this.player.vehicleId = null;
        }
        this._dispatch('combat:kill', {
          id: `ko-${now}`,
          killerId: 'npc-hostile',
          killerName: String(payload?.source || 'Angry Driver').slice(0, 32),
          victimId: this.id,
          victimName: this.player.nickname,
          weapon: 'Fists',
          busted: false,
          respawnMs: 3000,
        });
        clearTimeout(this.respawnTimer);
        this.respawnTimer = setTimeout(() => {
          const spawn = SAFE_SPAWNS[0];
          this.player.x = spawn.x;
          this.player.y = spawn.y;
          this.player.z = spawn.z;
          this.player.yaw = spawn.yaw;
          this.player.health = 100;
          this.player.armor = 0;
          this.player.alive = true;
          this.player.wantedStars = 0;
          this.player.spawnShieldUntil = Date.now() + 2000;
          this._dispatch('player:respawned', { player: this._serializePlayer() });
        }, 3000);
      }

      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, health: this.player.health, armor: this.player.armor });
      return;
    }

    if (event === 'world:payNSpray') {
      const hadHeat = this.player.wantedStars > 0;
      const freeSunshine = this.player.ownedProperties.has('prop-sunshine');
      const cost = freeSunshine ? 0 : hadHeat ? PAY_N_SPRAY.cost : 50;
      this.player.cash = Math.max(0, this.player.cash - cost);
      this.player.wantedStars = 0;
      this.player.lastCrimeAt = 0;
      this.player.health = Math.min(100, this.player.health + 35);
      if (this.player.vehicleId) {
        const v = this.vehicles.get(this.player.vehicleId);
        if (v) {
          const style = RESPRAY_COLORS[Math.floor(Math.random() * RESPRAY_COLORS.length)];
          v.color = style.color;
          v.neon = style.neon;
          v.hp = v.maxHp;
        }
      }
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, clearedHeat: hadHeat, freeSunshine, player: this._serializePlayer() });
      return;
    }

    if (event === 'story:reward') {
      const id = String(payload?.chapterId || '').slice(0, 48);
      const isSideJob = id.startsWith('sidejob-');
      const isEmpire = id.startsWith('empire-income-');
      const isSideActivity =
        id.startsWith('pkg-') ||
        id.startsWith('stunt-') ||
        id.startsWith('egg-') ||
        isSideJob ||
        isEmpire;
      const maxCap = id.startsWith('pkg-')
        ? 250
        : id.startsWith('stunt-')
          ? 400
          : isEmpire
            ? 4500
            : isSideJob
              ? 4000
              : 7500;
      const safeCash = Math.max(0, Math.min(maxCap, Math.round(Number(payload?.rewardCash) || 0)));
      if (id && safeCash > 0 && !this.player.completedChapters.has(id)) {
        this.player.completedChapters.add(id);
        this.player.cash += safeCash;
        if (!isSideActivity) {
          let storyCount = 0;
          for (const cid of this.player.completedChapters) {
            if (
              !cid.startsWith('pkg-') &&
              !cid.startsWith('stunt-') &&
              !cid.startsWith('egg-') &&
              !cid.startsWith('sidejob-') &&
              !cid.startsWith('empire-income-')
            ) {
              storyCount += 1;
            }
          }
          this.player.storyChapter = Math.max(this.player.storyChapter, storyCount);
        }
        writeSaveData({
          cash: this.player.cash,
          storyIndex: this.player.storyChapter,
          kills: this.player.kills,
          deaths: this.player.deaths,
          ownedProperties: persistOwnedProperties(this.player.ownedProperties),
        });
      }
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, player: this._serializePlayer() });
      return;
    }

    if (event === 'story:heat') {
      this.player.wantedStars = Math.max(this.player.wantedStars, Math.min(5, Number(payload?.stars) || 2));
      this.player.lastCrimeAt = now;
      this._dispatch('room:state', this.getSnapshot());
      return;
    }

    if (event === 'shop:buy') {
      const itemId = payload?.itemId;
      const item = SHOP_ITEMS.find((i) => i.id === itemId) || (itemId === 'ammo' ? AMMO_SHOP_ITEM : null);
      if (!item) return ack?.({ ok: false, error: 'Unknown item.' });
      if (this.player.cash < item.cost) return ack?.({ ok: false, error: `Need $${item.cost}.` });
      if (item.id === 'armor' && this.player.armor >= 100) return ack?.({ ok: false, error: 'Armor already full.' });
      if (item.id === 'medkit' && this.player.health >= 100) return ack?.({ ok: false, error: 'Health already full.' });
      if (item.id === 'bribe' && this.player.wantedStars <= 0) return ack?.({ ok: false, error: 'No Wanted Stars.' });

      this.player.cash -= item.cost;
      if (item.id === 'armor') this.player.armor = 100;
      else if (item.id === 'medkit') this.player.health = 100;
      else if (item.id === 'bribe') this.player.wantedStars = Math.max(0, this.player.wantedStars - 2);
      writeSaveData({ cash: this.player.cash });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, item, player: this._serializePlayer() });
      return;
    }

    if (event === 'shop:buyProperty') {
      const prop = PROPERTIES.find((p) => p.id === payload?.propId);
      if (!prop) return ack?.({ ok: false, error: 'Unknown property.' });
      if (this.player.ownedProperties.has(prop.id)) {
        return ack?.({ ok: false, error: 'You already own this property.' });
      }
      if (this.player.cash < prop.cost) {
        return ack?.({ ok: false, error: `Need $${prop.cost}.` });
      }
      this.player.cash -= prop.cost;
      this.player.ownedProperties.add(prop.id);
      const ownedArr = persistOwnedProperties(this.player.ownedProperties);
      writeSaveData({
        cash: this.player.cash,
        ownedProperties: ownedArr,
      });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, property: prop, ownedProperties: ownedArr, player: this._serializePlayer() });
      return;
    }

    if (event === 'shop:buyVipVehicle') {
      const vip = VIP_DELIVERIES.find((v) => v.id === payload?.vipId);
      if (!vip) return ack?.({ ok: false, error: 'Unknown VIP vehicle.' });
      if (this.player.cash < vip.cost) {
        return ack?.({ ok: false, error: `Need $${vip.cost}.` });
      }
      this.player.cash -= vip.cost;
      const yaw = Number.isFinite(this.player.yaw) ? this.player.yaw : 0;
      const rawX = this.player.x + Math.sin(yaw) * 6.0;
      const rawZ = this.player.z + Math.cos(yaw) * 6.0;
      const isBoat = vip.model === 'squalo';
      const isRhino = vip.model === 'rhino';
      const radius = vip.model === 'pcj600' ? 1.15 : isRhino ? 2.5 : vip.model === 'maverick' ? 2.4 : 1.9;
      const pos = isBoat
        ? clampToNearestWater(rawX, rawZ, 2.6)
        : resolveCircleWorldCollision(rawX, rawZ, radius);
      const maxHp = isRhino ? 500 : 100;
      const veh = {
        id: `vip-${vip.model}-${now}`,
        model: vip.model,
        name: vip.name,
        color: vip.color,
        neon: vip.neon,
        x: pos.x,
        y: 0,
        z: pos.z,
        yaw,
        homeX: pos.x,
        homeZ: pos.z,
        homeYaw: yaw,
        hp: maxHp,
        maxHp,
        respawnAt: 0,
        speed: 0,
        steer: 0,
        drifting: false,
        nitro: false,
        driverId: null,
      };
      this.vehicles.set(veh.id, veh);
      writeSaveData({ cash: this.player.cash });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, vip, vehicle: { ...veh }, player: this._serializePlayer() });
      return;
    }

    if (event === 'chat:send') {
      const text = String(payload?.text || '').trim().slice(0, 160);
      if (!text) return ack?.({ ok: false });
      if (text.startsWith('/')) {
        const cmd = text.split(' ')[0].toLowerCase();
        if (cmd === '/help') {
          this._dispatch('chat:system', {
            id: `sys-${now}`,
            text: 'Commands: /help, /unstuck (safe teleport on foot), /players, /clear',
            ts: now,
          });
          return ack?.({ ok: true, command: '/help' });
        }
        if (cmd === '/players') {
          this._dispatch('chat:system', {
            id: `sys-${now}`,
            text: `Active players (1/1): ${this.player.nickname} [Solo]`,
            ts: now,
          });
          return ack?.({ ok: true, command: '/players' });
        }
        if (cmd === '/unstuck') {
          if (!this.player.alive || this.player.vehicleId) {
            this._dispatch('chat:system', {
              id: `sys-${now}`,
              text: this.player.vehicleId ? 'Exit your vehicle before using /unstuck.' : 'Cannot use /unstuck while downed.',
              ts: now,
            });
            return ack?.({ ok: false });
          }
          const safeSpawn = SAFE_SPAWNS[0];
          this.player.x = safeSpawn.x;
          this.player.y = safeSpawn.y;
          this.player.z = safeSpawn.z;
          this.player.yaw = safeSpawn.yaw;
          this._dispatch('player:respawned', { player: this._serializePlayer() });
          this._dispatch('room:state', this.getSnapshot());
          this._dispatch('chat:system', { id: `sys-${now}`, text: `Teleported to Ocean View Hotel safe spawn (${safeSpawn.x}, ${safeSpawn.z}).`, ts: now });
          return ack?.({ ok: true, command: '/unstuck' });
        }
        if (cmd === '/clear') {
          this._dispatch('chat:system', { id: `sys-${now}`, text: 'Chat history cleared.', ts: now });
          return ack?.({ ok: true, command: '/clear' });
        }
        this._dispatch('chat:system', { id: `sys-${now}`, text: `Unknown command "${cmd}". Type /help for available commands.`, ts: now });
        return ack?.({ ok: false });
      }
      this._dispatch('chat:message', {
        id: `msg-${now}`,
        senderId: this.id,
        senderName: this.player.nickname,
        isHost: true,
        text,
        ts: now,
      });
      ack?.({ ok: true });
      return;
    }

    if (event === 'room:leave') {
      this.destroy();
      ack?.({ ok: true });
    }
  }

  _checkPickups(now) {
    for (const pk of this.pickups.values()) {
      if (!pk.active) continue;
      if (Math.hypot(this.player.x - pk.x, this.player.z - pk.z) > 2.5) continue;
      if (pk.type === 'health' && this.player.health < 100) {
        this.player.health = Math.min(100, this.player.health + pk.value);
        pk.active = false;
        pk.respawnAt = now + 22000;
      } else if (pk.type === 'armor' && this.player.armor < 100) {
        this.player.armor = Math.min(100, this.player.armor + pk.value);
        pk.active = false;
        pk.respawnAt = now + 22000;
      } else if (pk.type === 'cash') {
        this.player.cash += pk.value;
        pk.active = false;
        pk.respawnAt = now + 60000;
      }
    }
  }

  _tick() {
    const now = Date.now();
    const dt = Math.max(0.016, Math.min(0.12, (now - this.lastTick) / 1000));
    this.lastTick = now;

    for (const pk of this.pickups.values()) {
      if (!pk.active && now >= pk.respawnAt) pk.active = true;
    }
    for (const v of this.vehicles.values()) {
      if (v.hp <= 0 && v.respawnAt > 0 && now >= v.respawnAt) {
        v.x = v.homeX;
        v.y = 0;
        v.z = v.homeZ;
        v.yaw = v.homeYaw;
        v.hp = v.maxHp;
        v.speed = 0;
        v.driverId = null;
        v.respawnAt = 0;
      }
    }

    if (this.player.alive && this.player.wantedStars > 0 && now - this.player.lastCrimeAt >= 28000) {
      this.player.wantedStars = Math.max(0, this.player.wantedStars - 1);
      this.player.lastCrimeAt = this.player.wantedStars > 0 ? now : 0;
    }

    for (const cop of this.police.values()) {
      if (!cop.alive) {
        if (now >= cop.respawnAt) {
          cop.alive = true;
          cop.hp = cop.maxHp;
          cop.x = cop.homeX;
          cop.z = cop.homeZ;
          cop.sirenOn = false;
        }
        continue;
      }

      const swatActive = cop.kind !== 'swat' || this.player.wantedStars >= 3;
      if (this.player.alive && this.player.wantedStars > 0 && swatActive) {
        cop.sirenOn = true;
        cop.chasingId = this.id;
        const dx = this.player.x - cop.x;
        const dz = this.player.z - cop.z;
        const dist = Math.hypot(dx, dz) || 1;

        const starBoost = Math.max(0, Math.min(5, this.player.wantedStars) - 1) * 1.4;
        const baseSpeed = cop.kind === 'swat' ? 15.5 : cop.kind === 'cruiser' ? 13.5 : 6.6;
        const pursuitSpeed = baseSpeed + (cop.kind === 'officer' ? starBoost * 0.45 : starBoost);
        const stopDist = cop.kind === 'officer' ? 10 : 12;
        if (dist > stopDist) {
          stepPoliceOnLand(cop, this.player.x, this.player.z, pursuitSpeed, dt);
        } else {
          cop.yaw = Math.atan2(dx, dz);
        }
        if (dist < 42) {
          this.player.lastCrimeAt = Math.max(this.player.lastCrimeAt, now - 16000);
        }

        const fireCooldown = cop.kind === 'swat' ? 950 : 1450;
        if (dist <= 30 && (this.player.wantedStars >= 2 || dist < 13) && now - cop.lastAttackAt >= fireCooldown) {
          cop.lastAttackAt = now;
          const activeVeh = this.player.vehicleId ? this.vehicles.get(this.player.vehicleId) : null;
          const inBulletproofRhino = Boolean(
            this.player.inRhino ||
            activeVeh?.model === 'rhino' ||
            String(this.player.vehicleId || '').startsWith('panzer-')
          );
          if (inBulletproofRhino) {
            this._dispatch('combat:shot', {
              shooterId: cop.id,
              weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
              origin: { x: cop.x, y: 1.45, z: cop.z },
              hitPoint: { x: this.player.x, y: (this.player.y || 0) + 1.4, z: this.player.z },
            });
          } else if (now >= this.player.spawnShieldUntil) {
            let rem = cop.kind === 'swat' ? 11 : 7;
            if (this.player.armor > 0) {
              const abs = Math.min(this.player.armor, rem);
              this.player.armor -= abs;
              rem -= abs;
            }
            this.player.health = Math.max(0, this.player.health - rem);
            this._dispatch('combat:shot', {
              shooterId: cop.id,
              weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
              origin: { x: cop.x, y: 1.45, z: cop.z },
              hitPoint: { x: this.player.x, y: (this.player.y || 0) + 1.2, z: this.player.z },
            });
            this._dispatch('combat:hit', { victimId: this.id, damage: rem });

            if (this.player.health <= 0) {
              this.player.alive = false;
              this.player.deaths += 1;
              this.player.wantedStars = 0;
              if (this.player.vehicleId) {
                const v = this.vehicles.get(this.player.vehicleId);
                if (v) {
                  v.driverId = null;
                  v.speed = 0;
                }
                this.player.vehicleId = null;
              }
              this._dispatch('combat:kill', {
                id: `busted-${now}`,
                killerId: cop.id,
                killerName: cop.kind === 'swat' ? 'VCPD SWAT' : 'VCPD Patrol',
                victimId: this.id,
                victimName: this.player.nickname,
                weapon: 'Busted',
                busted: true,
                respawnMs: 3000,
              });
              clearTimeout(this.respawnTimer);
              this.respawnTimer = setTimeout(() => {
                const spawn = SAFE_SPAWNS[0];
                this.player.x = spawn.x;
                this.player.y = spawn.y;
                this.player.z = spawn.z;
                this.player.yaw = spawn.yaw;
                this.player.health = 100;
                this.player.armor = 0;
                this.player.alive = true;
                this.player.wantedStars = 0;
                this.player.spawnShieldUntil = Date.now() + 2000;
                this._dispatch('player:respawned', { player: this._serializePlayer() });
              }, 3000);
            }
          }
        }
      } else {
        cop.sirenOn = false;
        cop.chasingId = null;
        const route = cop.patrolRoute;
        const goal = route[cop.patrolIndex % route.length];
        const dx = goal.x - cop.x;
        const dz = goal.z - cop.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.0) {
          cop.patrolIndex = (cop.patrolIndex + 1) % route.length;
        } else {
          const sp = cop.kind === 'officer' ? 2.4 : 8.5;
          stepPoliceOnLand(cop, goal.x, goal.z, sp, dt);
        }
      }
    }

    this._dispatch('room:state', this.getSnapshot());
  }

  destroy() {
    clearInterval(this.tickHandle);
    clearTimeout(this.respawnTimer);
    this.listeners.clear();
  }
}
