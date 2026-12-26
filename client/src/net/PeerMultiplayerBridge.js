// Instant Zero-VPN Online Multiplayer Bridge using WebRTC (PeerJS) + Live /api/rooms Directory!
// Works directly on Vercel with ZERO Render backend required:
// - Host creates a room -> auto-registers & heartbeats to /api/rooms so Public & Private rooms
//   appear live in everyone's Server Browser with 1-click Join (NO room codes required!)
// - Also supports direct ?room= invite links seamlessly.

import Peer from 'peerjs';
import {
  BUILDING_AABBS,
  INITIAL_PICKUPS,
  INITIAL_VEHICLES,
  PAY_N_SPRAY,
  SHOP_ITEMS,
  WEAPON_STATS,
  WORLD_BOUNDS,
} from '../config/worldData';

const PEER_PREFIX = 'neonvice86-room-';
const ROOMS_API_URL = '/api/rooms';
const DIRECTORY_HEARTBEAT_MS = 10000;

function generateHostToken() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  let token = '';
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  for (let i = 0; i < 32; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return token;
}

export async function fetchDirectoryRooms() {
  try {
    const res = await fetch(ROOMS_API_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return [];
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.rooms)) return [];
    return data.rooms.map((r) => ({ ...r, source: 'p2p' }));
  } catch {
    return [];
  }
}

const RESPRAY_COLORS = [
  { color: '#00f0ff', neon: '#ff2a85' },
  { color: '#ff2a85', neon: '#00f0ff' },
  { color: '#ffb347', neon: '#c84bff' },
  { color: '#a855f7', neon: '#00f0ff' },
  { color: '#f8fafc', neon: '#ff2a85' },
  { color: '#2dd4bf', neon: '#ffb347' },
];

const POLICE_SPAWNS = [
  { id: 'vcpd-1', kind: 'cruiser', x: -20, z: -105, yaw: 0 },
  { id: 'vcpd-2', kind: 'cruiser', x: 40, z: 75, yaw: Math.PI },
  { id: 'vcpd-3', kind: 'officer', x: 30, z: 24, yaw: 0 },
  { id: 'vcpd-4', kind: 'swat', x: -80, z: -100, yaw: 0 },
];

const SAFE_SPAWNS = [
  { x: 30, y: 0, z: -10, yaw: Math.PI / 2 },
  { x: 30, y: 0, z: 48, yaw: Math.PI / 2 },
  { x: 56, y: 0, z: -10, yaw: -Math.PI / 2 },
  { x: -38, y: 0, z: -10, yaw: 0 },
  { x: -10, y: 0, z: 20, yaw: Math.PI },
  { x: 74, y: 0, z: 15, yaw: -Math.PI / 2 },
];

function resolveCircle(x, z, radius) {
  let nx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
  let nz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));
  for (const b of BUILDING_AABBS) {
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
        nx = b.maxX + radius;
      }
    }
  }
  return { x: nx, z: nz };
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// === P2P HOST SOCKET (runs authoritative room state & syncs connected friends at 25Hz) ===
export class P2PHostSocket {
  constructor({ nickname, outfit, roomName, isPrivate, password, maxPlayers }) {
    this.isP2P = true;
    this.roomCode = generateRoomCode();
    this.hostToken = generateHostToken();
    this.hostName = String(nickname || 'Host').trim().slice(0, 18) || 'Host';
    this.id = `host-${this.roomCode}`;
    this.listeners = new Map();
    this.connections = new Map(); // playerId -> DataConnection
    this.password = isPrivate ? String(password || '').trim() : '';

    this.roomMeta = {
      id: this.roomCode,
      code: this.roomCode,
      name: String(roomName || 'Ocean Drive Cruisers').trim().slice(0, 32) || 'Ocean Drive Cruisers',
      hostName: this.hostName,
      isPrivate: Boolean(isPrivate),
      maxPlayers: Math.max(2, Math.min(20, Number(maxPlayers) || 12)),
      hostId: this.id,
      playerCount: 1,
      source: 'p2p',
    };

    this.players = new Map();
    this.players.set(this.id, this._makePlayer(this.id, nickname, outfit));

    this.vehicles = new Map();
    for (const v of INITIAL_VEHICLES) {
      this.vehicles.set(v.id, {
        ...v,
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
    for (const c of POLICE_SPAWNS) {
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
        patrolAngle: Math.random() * Math.PI * 2,
        lastAttackAt: 0,
      });
    }

    this.pickups = new Map();
    for (const pk of INITIAL_PICKUPS) {
      const value = pk.type === 'health' ? 50 : pk.type === 'armor' ? 100 : 350;
      this.pickups.set(pk.id, { ...pk, value, active: true, respawnAt: 0 });
    }

    this.peer = null;
    this.tickHandle = null;
    this.heartbeatHandle = null;
    this.respawnTimers = new Map();
    this.lastTick = Date.now();
    this._destroyed = false;
    this._unregistered = false;
    this._onBeforeUnload = () => {
      this._unregisterDirectory(true);
    };
  }

  async _registerDirectory() {
    if (this._destroyed) return;
    try {
      await fetch(ROOMS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: this.roomCode,
          name: this.roomMeta.name,
          hostName: this.hostName,
          isPrivate: Boolean(this.roomMeta.isPrivate),
          playerCount: Math.max(1, this.players.size),
          maxPlayers: this.roomMeta.maxPlayers,
          hostToken: this.hostToken,
        }),
      });
    } catch {
      // Directory unavailable (e.g. local Vite dev without serverless runtime) — P2P still works
    }
  }

  _unregisterDirectory(useBeacon = false) {
    if (this._unregistered) return;
    this._unregistered = true;
    const payload = JSON.stringify({
      action: 'delete',
      id: this.roomCode,
      hostToken: this.hostToken,
    });
    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon(ROOMS_API_URL, blob);
        return;
      } catch {
        // Fallback to fetch below
      }
    }
    try {
      fetch(ROOMS_API_URL, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: this.roomCode, hostToken: this.hostToken }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Ignore cleanup errors
    }
  }

  start() {
    return new Promise((resolve, reject) => {
      const peerId = `${PEER_PREFIX}${this.roomCode}`;
      const peer = new Peer(peerId, { debug: 0 });
      this.peer = peer;

      const timer = setTimeout(() => reject(new Error('Could not launch online server. Please try again.')), 10000);

      peer.on('open', async () => {
        clearTimeout(timer);
        this.tickHandle = setInterval(() => this._tick(), 40);

        // Immediately publish room to /api/rooms so it shows up live in the Server Browser
        await Promise.race([
          this._registerDirectory(),
          new Promise((r) => setTimeout(r, 1500)),
        ]);

        this.heartbeatHandle = setInterval(() => this._registerDirectory(), DIRECTORY_HEARTBEAT_MS);
        if (typeof window !== 'undefined') {
          window.addEventListener('beforeunload', this._onBeforeUnload);
        }
        resolve(this);
      });

      peer.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });

      peer.on('connection', (conn) => this._handleIncomingConnection(conn));
    });
  }

  _handleIncomingConnection(conn) {
    let guestId = null;

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'p2p:hello') {
        if (this.players.size >= this.roomMeta.maxPlayers) {
          conn.send({ type: 'p2p:welcome', ok: false, error: 'This room is full.' });
          setTimeout(() => conn.close(), 200);
          return;
        }
        if (this.roomMeta.isPrivate && String(msg.password || '').trim() !== this.password) {
          conn.send({ type: 'p2p:welcome', ok: false, error: 'Incorrect room password.', code: 'BAD_PASSWORD' });
          setTimeout(() => conn.close(), 200);
          return;
        }

        guestId = conn.peer;
        const player = this._makePlayer(guestId, msg.nickname || 'Guest', msg.outfit || 'vice-white');
        this.players.set(guestId, player);
        this.connections.set(guestId, conn);
        this.roomMeta.playerCount = this.players.size;
        this._registerDirectory();

        conn.send({
          type: 'p2p:welcome',
          ok: true,
          selfId: guestId,
          snapshot: this.getSnapshot(),
        });

        this._broadcastAll('chat:system', {
          id: `sys-${Date.now()}`,
          text: `${player.nickname} joined online!`,
          ts: Date.now(),
        });
        this._broadcastAll('room:state', this.getSnapshot());
        return;
      }

      if (!guestId) return;

      if (msg.type === 'p2p:event') {
        this._handleAction(guestId, msg.event, msg.payload, (res) => {
          if (msg.reqId) {
            conn.send({ type: 'p2p:ack', reqId: msg.reqId, res });
          }
        });
      }
    });

    conn.on('close', () => {
      if (!guestId) return;
      const p = this.players.get(guestId);
      this.connections.delete(guestId);
      if (p) {
        if (p.vehicleId) {
          const v = this.vehicles.get(p.vehicleId);
          if (v && v.driverId === guestId) {
            v.driverId = null;
            v.speed = 0;
          }
        }
        this.players.delete(guestId);
        this.roomMeta.playerCount = this.players.size;
        this._registerDirectory();
        this._broadcastAll('room:playerLeft', { playerId: guestId, room: this.roomMeta });
        this._broadcastAll('chat:system', {
          id: `sys-${Date.now()}`,
          text: `${p.nickname} left the city.`,
          ts: Date.now(),
        });
      }
    });
  }

  _makePlayer(id, nickname, outfit) {
    const sp = SAFE_SPAWNS[this.players.size % SAFE_SPAWNS.length];
    return {
      id,
      nickname: String(nickname || 'Player').slice(0, 18),
      outfit: outfit || 'tommy-hawaiian',
      x: sp.x,
      y: sp.y,
      z: sp.z,
      yaw: sp.yaw,
      anim: 'idle',
      health: 100,
      armor: 25,
      cash: 500,
      wantedStars: 0,
      lastCrimeAt: 0,
      storyChapter: 0,
      completedChapters: new Set(),
      alive: true,
      kills: 0,
      deaths: 0,
      weapon: 'fists',
      vehicleId: null,
      spawnShieldUntil: Date.now() + 2000,
    };
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
  }

  off(event, fn) {
    this.listeners.get(event)?.delete(fn);
  }

  _dispatchLocal(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(payload);
  }

  _broadcastAll(event, payload, excludeId = null) {
    if (excludeId !== this.id) this._dispatchLocal(event, payload);
    for (const [pid, conn] of this.connections.entries()) {
      if (pid === excludeId || !conn.open) continue;
      conn.send({ type: 'p2p:push', event, payload });
    }
  }

  getSnapshot() {
    return {
      t: Date.now(),
      room: { ...this.roomMeta, playerCount: this.players.size },
      players: [...this.players.values()].map((p) => ({
        ...p,
        completedChapters: undefined,
      })),
      vehicles: [...this.vehicles.values()].map((v) => ({ ...v })),
      police: [...this.police.values()].map((c) => ({ ...c })),
      pickups: [...this.pickups.values()].map((pk) => ({
        id: pk.id,
        type: pk.type,
        x: pk.x,
        z: pk.z,
        active: pk.active,
      })),
    };
  }

  emit(event, payload, ack) {
    if (typeof payload === 'function') {
      ack = payload;
      payload = {};
    }
    this._handleAction(this.id, event, payload, ack);
  }

  _handleAction(actorId, event, payload, ack) {
    const now = Date.now();
    const player = this.players.get(actorId);

    if (event === 'ping:check') return ack?.(payload);
    if (event === 'room:leave') {
      if (actorId === this.id) this.destroy();
      return ack?.({ ok: true });
    }
    if (!player) return ack?.({ ok: false });

    if (event === 'player:move') {
      if (!player.alive || player.vehicleId) return;
      player.x = payload.x;
      player.y = payload.y;
      player.z = payload.z;
      player.yaw = payload.yaw;
      player.anim = payload.anim || 'idle';
      if (payload.weapon) player.weapon = payload.weapon;
      this._checkPickups(player, now);
      return;
    }

    if (event === 'player:weapon') {
      if (payload?.weapon) player.weapon = payload.weapon;
      return;
    }

    if (event === 'vehicle:enter') {
      const v = this.vehicles.get(payload?.vehicleId);
      if (!v || v.driverId || v.hp <= 0 || !player.alive) return ack?.({ ok: false });
      v.driverId = actorId;
      player.vehicleId = v.id;
      ack?.({ ok: true, vehicle: { ...v } });
      this._broadcastAll('room:state', this.getSnapshot());
      return;
    }

    if (event === 'vehicle:exit') {
      const v = this.vehicles.get(player.vehicleId);
      if (v) {
        const safe = resolveCircle(v.x - Math.cos(v.yaw) * 2.45, v.z + Math.sin(v.yaw) * 2.45, 0.6);
        player.x = safe.x;
        player.z = safe.z;
        v.driverId = null;
        v.speed = 0;
        v.drifting = false;
        v.nitro = false;
      }
      player.vehicleId = null;
      ack?.({ ok: true, player: { ...player, completedChapters: undefined } });
      this._broadcastAll('room:state', this.getSnapshot());
      return;
    }

    if (event === 'vehicle:update') {
      const v = this.vehicles.get(player.vehicleId);
      if (!v || v.driverId !== actorId) return;
      v.x = payload.x;
      v.z = payload.z;
      v.yaw = payload.yaw;
      v.speed = payload.speed;
      v.steer = payload.steer;
      v.drifting = Boolean(payload.drifting);
      v.nitro = Boolean(payload.nitro);
      player.x = v.x;
      player.z = v.z;
      player.yaw = v.yaw;
      this._checkPickups(player, now);
      return;
    }

    if (event === 'combat:fire') {
      const stats = WEAPON_STATS[payload?.weapon || player.weapon];
      if (!stats || !player.alive) return ack?.({ ok: false });
      this._broadcastAll('combat:shot', {
        shooterId: actorId,
        weapon: stats.id,
        origin: payload.origin,
        hitPoint: payload.hitPoint,
        ts: now,
      }, actorId);

      let hit = false;
      let killed = false;
      let vehicleHit = null;

      if (payload?.policeTargetId) {
        const cop = this.police.get(payload.policeTargetId);
        if (cop && cop.alive) {
          cop.hp = Math.max(0, cop.hp - stats.damage);
          player.wantedStars = Math.max(2, player.wantedStars);
          player.lastCrimeAt = now;
          hit = true;
          if (cop.hp <= 0) {
            cop.alive = false;
            cop.sirenOn = false;
            cop.respawnAt = now + 14000;
            player.cash += 250;
            player.kills += 1;
            player.wantedStars = Math.min(5, player.wantedStars + 1);
            killed = true;
            this._broadcastAll('combat:kill', {
              id: `kill-${now}`,
              killerId: actorId,
              killerName: player.nickname,
              victimId: cop.id,
              victimName: cop.kind === 'swat' ? 'VCPD SWAT' : 'VCPD Patrol',
              weapon: stats.name,
              ts: now,
            });
          }
        }
      } else if (payload?.targetId && payload.targetId !== actorId) {
        const victim = this.players.get(payload.targetId);
        if (victim && victim.alive && now >= victim.spawnShieldUntil) {
          let rem = stats.damage;
          if (victim.armor > 0) {
            const abs = Math.min(victim.armor, rem);
            victim.armor -= abs;
            rem -= abs;
          }
          victim.health = Math.max(0, victim.health - rem);
          player.wantedStars = Math.min(5, Math.max(1, player.wantedStars));
          player.lastCrimeAt = now;
          hit = true;
          this._broadcastAll('combat:hit', { victimId: victim.id, damage: stats.damage });
          if (victim.health <= 0) {
            player.kills += 1;
            player.cash += 350;
            killed = true;
            this._eliminatePlayer(victim, player.id, player.nickname, stats.name, false);
          }
        }
      } else if (payload?.vehicleTargetId) {
        const v = this.vehicles.get(payload.vehicleTargetId);
        if (v && v.hp > 0) {
          v.hp = Math.max(0, v.hp - stats.damage);
          hit = true;
          let ejectedPlayerId = null;
          const destroyed = v.hp <= 0;
          if (destroyed) {
            if (v.driverId) {
              const drv = this.players.get(v.driverId);
              if (drv) {
                const safe = resolveCircle(v.x - Math.cos(v.yaw) * 2.45, v.z + Math.sin(v.yaw) * 2.45, 0.6);
                drv.x = safe.x;
                drv.z = safe.z;
                drv.vehicleId = null;
                ejectedPlayerId = drv.id;
              }
              v.driverId = null;
            }
            v.speed = 0;
            v.drifting = false;
            v.nitro = false;
            v.respawnAt = now + 8000;
            player.wantedStars = Math.min(5, Math.max(1, player.wantedStars));
            player.lastCrimeAt = now;
          }
          vehicleHit = { vehicleId: v.id, hp: v.hp, maxHp: v.maxHp, destroyed, ejectedPlayerId };
          this._broadcastAll('vehicle:damaged', vehicleHit);
        }
      }

      ack?.({ ok: true, hit, killed, vehicleHit });
      this._broadcastAll('room:state', this.getSnapshot());
      return;
    }

    if (event === 'world:payNSpray') {
      const hadHeat = player.wantedStars > 0;
      player.cash = Math.max(0, player.cash - (hadHeat ? PAY_N_SPRAY.cost : 50));
      player.wantedStars = 0;
      player.lastCrimeAt = 0;
      player.health = Math.min(100, player.health + 35);
      if (player.vehicleId) {
        const v = this.vehicles.get(player.vehicleId);
        if (v) {
          const st = RESPRAY_COLORS[Math.floor(Math.random() * RESPRAY_COLORS.length)];
          v.color = st.color;
          v.neon = st.neon;
          v.hp = v.maxHp;
        }
      }
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true, clearedHeat: hadHeat });
    }

    if (event === 'story:reward') {
      const id = String(payload?.chapterId || '').slice(0, 40);
      const maxCap = id.startsWith('pkg-') ? 250 : id.startsWith('stunt-') ? 400 : 5000;
      const safeCash = Math.max(0, Math.min(maxCap, Math.round(Number(payload?.rewardCash) || 0)));
      if (id && safeCash > 0 && !player.completedChapters.has(id)) {
        player.completedChapters.add(id);
        player.cash += safeCash;
      }
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true });
    }

    if (event === 'story:heat') {
      player.wantedStars = Math.max(player.wantedStars, Math.min(5, Number(payload?.stars) || 2));
      player.lastCrimeAt = now;
      return;
    }

    if (event === 'shop:buy') {
      const item = SHOP_ITEMS.find((i) => i.id === payload?.itemId);
      if (!item) return ack?.({ ok: false, error: 'Unknown item.' });
      if (player.cash < item.cost) return ack?.({ ok: false, error: `Need $${item.cost}.` });
      player.cash -= item.cost;
      if (item.id === 'armor') player.armor = 100;
      else if (item.id === 'medkit') player.health = 100;
      else if (item.id === 'bribe') player.wantedStars = Math.max(0, player.wantedStars - 2);
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true, item });
    }

    if (event === 'chat:send') {
      const text = String(payload?.text || '').trim().slice(0, 160);
      if (!text) return ack?.({ ok: false });
      if (text.startsWith('/')) {
        const cmd = text.split(' ')[0].toLowerCase();
        const sendSys = (msgText) => {
          const ev = { id: `sys-${now}-${Math.random().toString(36).slice(2, 5)}`, text: msgText, ts: now };
          if (actorId === this.id) this._dispatchLocal('chat:system', ev);
          else this.connections.get(actorId)?.send({ type: 'p2p:push', event: 'chat:system', payload: ev });
        };
        if (cmd === '/help') {
          sendSys('Commands: /help, /unstuck (safe teleport on foot), /players (room roster), /clear (Host only)');
          return ack?.({ ok: true, command: '/help' });
        }
        if (cmd === '/players') {
          const roster = [...this.players.values()]
            .map((p) => (p.id === this.id ? `${p.nickname} [Host]` : p.nickname))
            .join(', ');
          sendSys(`Active players (${this.players.size}/${this.roomMeta.maxPlayers}): ${roster}`);
          return ack?.({ ok: true, command: '/players' });
        }
        if (cmd === '/unstuck') {
          if (!player.alive) {
            sendSys('Cannot use /unstuck while downed.');
            return ack?.({ ok: false, error: 'Cannot use /unstuck while downed.' });
          }
          if (player.vehicleId) {
            sendSys('Exit your vehicle before using /unstuck.');
            return ack?.({ ok: false, error: 'Exit your vehicle before using /unstuck.' });
          }
          let nearest = SAFE_SPAWNS[0];
          let bestD = Infinity;
          for (const sp of SAFE_SPAWNS) {
            const d = Math.hypot(sp.x - player.x, sp.z - player.z);
            if (d < bestD) { bestD = d; nearest = sp; }
          }
          player.x = nearest.x;
          player.y = nearest.y;
          player.z = nearest.z;
          player.yaw = nearest.yaw;
          this._broadcastAll('player:respawned', { player: { ...player, completedChapters: undefined } });
          this._broadcastAll('room:state', this.getSnapshot());
          sendSys(`Teleported to nearest safe spawn (${nearest.x}, ${nearest.z}).`);
          return ack?.({ ok: true, command: '/unstuck' });
        }
        if (cmd === '/clear') {
          if (actorId !== this.id) {
            sendSys('Only the room Host can clear chat history.');
            return ack?.({ ok: false });
          }
          this._broadcastAll('chat:system', { id: `sys-${now}`, text: `${player.nickname} cleared the chat history.`, ts: now });
          return ack?.({ ok: true, command: '/clear' });
        }
        sendSys(`Unknown command "${cmd}". Type /help for available commands.`);
        return ack?.({ ok: false });
      }
      this._broadcastAll('chat:message', {
        id: `msg-${now}-${Math.random().toString(36).slice(2, 5)}`,
        senderId: actorId,
        senderName: player.nickname,
        isHost: actorId === this.id,
        text,
        ts: now,
      });
      return ack?.({ ok: true });
    }

    if (event === 'room:kick' && actorId === this.id) {
      const targetId = payload?.targetId;
      const conn = this.connections.get(targetId);
      if (conn) {
        conn.send({ type: 'p2p:push', event: 'room:kicked', payload: { reason: 'You were kicked by the Host.' } });
        setTimeout(() => conn.close(), 150);
      }
      return ack?.({ ok: true });
    }

    if (event === 'room:updateSettings' && actorId === this.id) {
      if (payload?.roomName) this.roomMeta.name = String(payload.roomName).slice(0, 32);
      if (payload?.maxPlayers) this.roomMeta.maxPlayers = Math.max(2, Math.min(20, Number(payload.maxPlayers)));
      if (payload?.isPrivate !== undefined) this.roomMeta.isPrivate = Boolean(payload.isPrivate);
      if (payload?.password) this.password = String(payload.password).trim();
      this._registerDirectory();
      this._broadcastAll('room:metaUpdated', { room: this.roomMeta });
      return ack?.({ ok: true, room: this.roomMeta });
    }
  }

  _eliminatePlayer(victim, killerId, killerName, weaponName, busted) {
    const now = Date.now();
    victim.alive = false;
    victim.deaths += 1;
    victim.wantedStars = 0;
    if (victim.vehicleId) {
      const v = this.vehicles.get(victim.vehicleId);
      if (v && v.driverId === victim.id) {
        v.driverId = null;
        v.speed = 0;
      }
      victim.vehicleId = null;
    }

    this._broadcastAll('combat:kill', {
      id: `kill-${now}`,
      killerId,
      killerName,
      victimId: victim.id,
      victimName: victim.nickname,
      weapon: weaponName,
      busted,
      respawnMs: 3000,
    });

    clearTimeout(this.respawnTimers.get(victim.id));
    this.respawnTimers.set(
      victim.id,
      setTimeout(() => {
        const sp = SAFE_SPAWNS[Math.floor(Math.random() * SAFE_SPAWNS.length)];
        victim.x = sp.x;
        victim.y = 0;
        victim.z = sp.z;
        victim.yaw = sp.yaw;
        victim.health = 100;
        victim.armor = 0;
        victim.alive = true;
        victim.spawnShieldUntil = Date.now() + 2000;
        this._broadcastAll('player:respawned', { player: { ...victim, completedChapters: undefined } });
      }, 3000)
    );
  }

  _checkPickups(player, now) {
    for (const pk of this.pickups.values()) {
      if (!pk.active) continue;
      if (Math.hypot(player.x - pk.x, player.z - pk.z) > 2.5) continue;
      if (pk.type === 'health' && player.health < 100) {
        player.health = Math.min(100, player.health + pk.value);
        pk.active = false;
        pk.respawnAt = now + 22000;
      } else if (pk.type === 'armor' && player.armor < 100) {
        player.armor = Math.min(100, player.armor + pk.value);
        pk.active = false;
        pk.respawnAt = now + 22000;
      } else if (pk.type === 'cash') {
        player.cash += pk.value;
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
        v.z = v.homeZ;
        v.yaw = v.homeYaw;
        v.hp = v.maxHp;
        v.speed = 0;
        v.driverId = null;
        v.respawnAt = 0;
      }
    }

    const wanted = [];
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      if (p.wantedStars > 0 && now - p.lastCrimeAt >= 28000) {
        p.wantedStars = Math.max(0, p.wantedStars - 1);
        p.lastCrimeAt = p.wantedStars > 0 ? now : 0;
      }
      if (p.wantedStars > 0) wanted.push(p);
    }

    for (const cop of this.police.values()) {
      if (!cop.alive) {
        if (now >= cop.respawnAt) {
          cop.alive = true;
          cop.hp = cop.maxHp;
          cop.x = cop.homeX;
          cop.z = cop.homeZ;
        }
        continue;
      }
      let target = null;
      let best = Infinity;
      for (const wp of wanted) {
        if (cop.kind === 'swat' && wp.wantedStars < 4) continue;
        const d = Math.hypot(wp.x - cop.x, wp.z - cop.z);
        if (d < best) {
          best = d;
          target = wp;
        }
      }
      if (target) {
        cop.sirenOn = true;
        const dx = target.x - cop.x;
        const dz = target.z - cop.z;
        const d = Math.hypot(dx, dz) || 1;
        cop.yaw = Math.atan2(dx, dz);
        const spd = cop.kind === 'swat' ? 16 : cop.kind === 'cruiser' ? 14 : 6.8;
        if (d > 11) {
          const res = resolveCircle(cop.x + (dx / d) * spd * dt, cop.z + (dz / d) * spd * dt, cop.kind === 'officer' ? 0.65 : 1.8);
          cop.x = res.x;
          cop.z = res.z;
        }
        if (d <= 30 && (target.wantedStars >= 2 || d < 13) && now - cop.lastAttackAt >= 1400) {
          cop.lastAttackAt = now;
          if (now >= target.spawnShieldUntil) {
            let rem = cop.kind === 'swat' ? 11 : 7;
            if (target.armor > 0) {
              const abs = Math.min(target.armor, rem);
              target.armor -= abs;
              rem -= abs;
            }
            target.health = Math.max(0, target.health - rem);
            this._broadcastAll('combat:shot', {
              shooterId: cop.id,
              weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
              origin: { x: cop.x, y: 1.45, z: cop.z },
              hitPoint: { x: target.x, y: 1.2, z: target.z },
            });
            this._broadcastAll('combat:hit', { victimId: target.id, damage: rem });
            if (target.health <= 0) {
              this._eliminatePlayer(target, cop.id, 'VCPD Patrol', 'Busted', true);
            }
          }
        }
      } else {
        cop.sirenOn = false;
        cop.patrolAngle += dt * 0.28;
        const gx = cop.homeX + Math.cos(cop.patrolAngle) * 14;
        const gz = cop.homeZ + Math.sin(cop.patrolAngle) * 14;
        const dx = gx - cop.x;
        const dz = gz - cop.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.3) {
          cop.yaw = Math.atan2(dx, dz);
          const res = resolveCircle(cop.x + (dx / d) * 5 * dt, cop.z + (dz / d) * 5 * dt, 1.8);
          cop.x = res.x;
          cop.z = res.z;
        }
      }
    }

    this._broadcastAll('room:state', this.getSnapshot());
  }

  destroy() {
    this._destroyed = true;
    clearInterval(this.tickHandle);
    clearInterval(this.heartbeatHandle);
    if (typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this._onBeforeUnload);
    }
    this._unregisterDirectory(false);
    for (const t of this.respawnTimers.values()) clearTimeout(t);
    for (const conn of this.connections.values()) conn.close();
    this.connections.clear();
    this.peer?.destroy();
    this.listeners.clear();
  }
}

// === P2P CLIENT SOCKET (connects to Host's Room Code over WebRTC DataChannel) ===
export class P2PClientSocket {
  constructor({ roomCode, nickname, outfit, password }) {
    this.isP2P = true;
    this.roomCode = String(roomCode || '').trim().toUpperCase();
    this.nickname = nickname;
    this.outfit = outfit;
    this.password = password || '';
    this.id = null;
    this.peer = null;
    this.conn = null;
    this.listeners = new Map();
    this.pendingAcks = new Map();
    this.reqCounter = 1;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const peer = new Peer({ debug: 0 });
      this.peer = peer;
      const timeout = setTimeout(() => {
        this.destroy();
        reject(new Error('Could not connect to this server. The host may have gone offline.'));
      }, 12000);

      peer.on('open', (myId) => {
        this.id = myId;
        const conn = peer.connect(`${PEER_PREFIX}${this.roomCode}`, { reliable: true });
        this.conn = conn;

        conn.on('open', () => {
          conn.send({
            type: 'p2p:hello',
            nickname: this.nickname,
            outfit: this.outfit,
            password: this.password,
          });
        });

        conn.on('data', (msg) => {
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'p2p:welcome') {
            clearTimeout(timeout);
            if (!msg.ok) {
              this.destroy();
              reject(Object.assign(new Error(msg.error || 'Join failed'), { code: msg.code }));
              return;
            }
            this.id = msg.selfId;
            resolve({ selfId: msg.selfId, snapshot: msg.snapshot, socket: this });
            return;
          }
          if (msg.type === 'p2p:ack') {
            const cb = this.pendingAcks.get(msg.reqId);
            if (cb) {
              this.pendingAcks.delete(msg.reqId);
              cb(msg.res);
            }
            return;
          }
          if (msg.type === 'p2p:push') {
            this._dispatch(msg.event, msg.payload);
          }
        });

        conn.on('close', () => {
          this._dispatch('room:kicked', { reason: 'Host closed the online room.' });
        });

        conn.on('error', (err) => {
          clearTimeout(timeout);
          reject(err);
        });
      });

      peer.on('error', (err) => {
        clearTimeout(timeout);
        reject(new Error(err?.message || 'Could not reach server. It may have closed.'));
      });
    });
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

  emit(event, payload, ack) {
    if (typeof payload === 'function') {
      ack = payload;
      payload = {};
    }
    if (event === 'room:leave') {
      this.destroy();
      return ack?.({ ok: true });
    }
    if (!this.conn || !this.conn.open) return ack?.({ ok: false });

    const reqId = ack ? this.reqCounter++ : null;
    if (reqId) this.pendingAcks.set(reqId, ack);
    this.conn.send({ type: 'p2p:event', event, payload, reqId });
  }

  destroy() {
    this.conn?.close();
    this.peer?.destroy();
    this.listeners.clear();
    this.pendingAcks.clear();
  }
}
