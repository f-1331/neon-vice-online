// Local Solo Mode Bridge: mirrors the exact Socket.io room API in-browser
// so players can play immediately (full Police AI, 5 Story Chapters, Cars, Shop, Pickups)
// even when a cloud Render server is sleeping or offline!

import {
  BUILDING_AABBS,
  INITIAL_PICKUPS,
  INITIAL_VEHICLES,
  PAY_N_SPRAY,
  SHOP_ITEMS,
  WEAPON_STATS,
  WORLD_BOUNDS,
  clampToNearestLand,
} from '../config/worldData.js';
import { loadSaveData, writeSaveData } from './SaveManager.js';

const RESPRAY_COLORS = [
  { color: '#22c1c3', neon: '#ff2a85' },
  { color: '#dc2626', neon: '#ffb347' },
  { color: '#f8fafc', neon: '#00f0ff' },
  { color: '#fde047', neon: '#ff2a85' },
  { color: '#ff3b7f', neon: '#00f0ff' },
  { color: '#3b82f6', neon: '#ffb347' },
];

const SAFE_SPAWNS = [
  { x: 122, y: 0, z: 46, yaw: Math.PI / 2 }, // Right outside Ocean View Hotel!
  { x: 122, y: 0, z: 82, yaw: Math.PI / 2 }, // Outside K. Rosenberg & Co.
  { x: 122, y: 0, z: -55, yaw: Math.PI / 2 }, // Outside Malibu Club
  { x: 146, y: 0, z: 46, yaw: -Math.PI / 2 }, // Lummus Park Ocean Beach
  { x: 0, y: 0, z: 4, yaw: 0 }, // Starfish Island Vercetti Estate Courtyard
  { x: -12, y: 0, z: 15, yaw: Math.PI / 2 }, // Starfish Causeway
  { x: -82, y: 0, z: -55, yaw: Math.PI / 2 }, // Downtown El Banco
  { x: -82, y: 0, z: 46, yaw: Math.PI / 2 }, // Little Havana Cafe Robina
  { x: -144, y: 0, z: 62, yaw: Math.PI / 2 }, // Sunshine Autos
  { x: 164, y: 0, z: 15, yaw: -Math.PI / 2 }, // Vice Beach
];

const POLICE_PATROL_SPAWNS = [
  { id: 'vcpd-1', kind: 'cruiser', x: 132, z: -10, yaw: 0 },
  { id: 'vcpd-2', kind: 'cruiser', x: -72, z: -120, yaw: 0 },
  { id: 'vcpd-3', kind: 'officer', x: 122, z: 98, yaw: 0 },
  { id: 'vcpd-4', kind: 'swat', x: -72, z: 20, yaw: Math.PI },
];

// Clean road & bridge VCPD patrol waypoint loops strictly on LAND_ZONES & BRIDGES
const VCPD_PATROL_ROUTES = {
  'vcpd-1': [
    { x: 132, z: 15 },
    { x: 132, z: 110 },
    { x: 72, z: 110 },
    { x: 72, z: 15 },
    { x: 72, z: -85 },
    { x: 132, z: -85 },
  ],
  'vcpd-2': [
    { x: -72, z: -85 },
    { x: -72, z: 15 },
    { x: 0, z: 15 },
    { x: 72, z: 15 },
    { x: 72, z: -85 },
    { x: 0, z: -85 },
  ],
  'vcpd-3': [
    { x: 122, z: 66 },
    { x: 122, z: 118 },
  ],
  'vcpd-4': [
    { x: -72, z: 110 },
    { x: -72, z: 15 },
    { x: -72, z: -85 },
    { x: -72, z: 15 },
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
  let nx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
  let nz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));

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
      const value = pk.type === 'health' ? 50 : pk.type === 'armor' ? 100 : 350;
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

  getSnapshot() {
    return {
      t: Date.now(),
      room: this.roomMeta,
      players: [{ ...this.player }],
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
      const bypassLand = Boolean(payload?.seaways);
      const safe = bypassLand
        ? resolveOpenWorldCollision(payload.x, payload.z, inRhino ? 2.5 : 0.55, payload.y || 0)
        : resolveCircleWorldCollision(payload.x, payload.z, 0.55);
      this.player.x = safe.x;
      this.player.y = Number.isFinite(Number(payload.y)) ? Math.max(0, Math.min(72, Number(payload.y))) : 0;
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
        const safe = resolveCircleWorldCollision(v.x - Math.cos(v.yaw) * 2.45, v.z + Math.sin(v.yaw) * 2.45, 0.6);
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
      ack?.({ ok: true, player: { ...this.player } });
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
      const bypassLand = isBoat || (isHeli && nextY > 0.6) || Boolean(payload.seaways);
      const safe = bypassLand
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

    if (event === 'world:payNSpray') {
      const hadHeat = this.player.wantedStars > 0;
      const cost = hadHeat ? PAY_N_SPRAY.cost : 50;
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
      ack?.({ ok: true, clearedHeat: hadHeat, player: { ...this.player } });
      return;
    }

    if (event === 'story:reward') {
      const id = String(payload?.chapterId || '').slice(0, 48);
      const isSideJob = id.startsWith('sidejob-');
      const isSideActivity = id.startsWith('pkg-') || id.startsWith('stunt-') || id.startsWith('egg-') || isSideJob;
      const maxCap = id.startsWith('pkg-') ? 250 : id.startsWith('stunt-') ? 400 : isSideJob ? 3500 : 5000;
      const safeCash = Math.max(0, Math.min(maxCap, Math.round(Number(payload?.rewardCash) || 0)));
      if (id && safeCash > 0 && !this.player.completedChapters.has(id)) {
        this.player.completedChapters.add(id);
        this.player.cash += safeCash;
        if (!isSideActivity) {
          let storyCount = 0;
          for (const cid of this.player.completedChapters) {
            if (!cid.startsWith('pkg-') && !cid.startsWith('stunt-') && !cid.startsWith('egg-') && !cid.startsWith('sidejob-')) storyCount += 1;
          }
          this.player.storyChapter = Math.max(this.player.storyChapter, storyCount);
        }
        writeSaveData({
          cash: this.player.cash,
          storyIndex: this.player.storyChapter,
          kills: this.player.kills,
          deaths: this.player.deaths,
        });
      }
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, player: { ...this.player } });
      return;
    }

    if (event === 'story:heat') {
      this.player.wantedStars = Math.max(this.player.wantedStars, Math.min(5, Number(payload?.stars) || 2));
      this.player.lastCrimeAt = now;
      this._dispatch('room:state', this.getSnapshot());
      return;
    }

    if (event === 'shop:buy') {
      const item = SHOP_ITEMS.find((i) => i.id === payload?.itemId);
      if (!item) return ack?.({ ok: false, error: 'Unknown item.' });
      if (this.player.cash < item.cost) return ack?.({ ok: false, error: `Need $${item.cost}.` });
      if (item.id === 'armor' && this.player.armor >= 100) return ack?.({ ok: false, error: 'Armor already full.' });
      if (item.id === 'medkit' && this.player.health >= 100) return ack?.({ ok: false, error: 'Health already full.' });
      if (item.id === 'bribe' && this.player.wantedStars <= 0) return ack?.({ ok: false, error: 'No Wanted Stars.' });

      this.player.cash -= item.cost;
      if (item.id === 'armor') this.player.armor = 100;
      else if (item.id === 'medkit') this.player.health = 100;
      else if (item.id === 'bribe') this.player.wantedStars = Math.max(0, this.player.wantedStars - 2);
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, item, player: { ...this.player } });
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
          this._dispatch('player:respawned', { player: { ...this.player } });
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
        pk.respawnAt = now + 22000;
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

      const swatActive = cop.kind !== 'swat' || this.player.wantedStars >= 4;
      if (this.player.alive && this.player.wantedStars > 0 && swatActive) {
        cop.sirenOn = true;
        cop.chasingId = this.id;
        const dx = this.player.x - cop.x;
        const dz = this.player.z - cop.z;
        const dist = Math.hypot(dx, dz) || 1;
        cop.yaw = Math.atan2(dx, dz);

        const baseSpeed = cop.kind === 'swat' ? 16 : cop.kind === 'cruiser' ? 14 : 6.8;
        const stopDist = cop.kind === 'officer' ? 10 : 12;
        if (dist > stopDist) {
          const res = resolveCircleWorldCollision(
            cop.x + (dx / dist) * baseSpeed * dt,
            cop.z + (dz / dist) * baseSpeed * dt,
            cop.kind === 'officer' ? 0.65 : 1.8
          );
          cop.x = res.x;
          cop.z = res.z;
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
                this._dispatch('player:respawned', { player: { ...this.player } });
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
          cop.yaw = Math.atan2(dx, dz);
          const sp = cop.kind === 'officer' ? 2.4 : 8.5;
          const res = resolveCircleWorldCollision(
            cop.x + (dx / d) * sp * dt,
            cop.z + (dz / d) * sp * dt,
            cop.kind === 'officer' ? 0.65 : 1.8
          );
          cop.x = res.x;
          cop.z = res.z;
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
