import crypto from 'node:crypto';
import {
  INITIAL_VEHICLES,
  SAFE_SPAWNS,
  WEAPON_IDS,
  WEAPON_STATS,
  WORLD_BOUNDS,
  resolveCircleWorldCollision,
} from './worldData.js';
import {
  clampMaxPlayers,
  hashPassword,
  sanitizeNickname,
  sanitizeOutfit,
  sanitizeRoomName,
  verifyPassword,
} from './security.js';

const MAX_ROOMS = 100;
const ALLOWED_ANIM_STATES = new Set(['idle', 'walk', 'sprint', 'jump', 'drive']);
const RESPAWN_DELAY_MS = 3000;

export class RoomManager {
  constructor() {
    this.rooms = new Map();       // roomId -> Room
    this.socketRoom = new Map();  // socketId -> roomId
  }

  createRoom({ hostSocketId, nickname, outfit, roomName, isPrivate, password, maxPlayers }) {
    if (this.rooms.size >= MAX_ROOMS) {
      return { error: 'Server room capacity reached. Try joining an existing room.' };
    }
    const cleanNick = sanitizeNickname(nickname);
    if (!cleanNick) return { error: 'Nickname must be 2–18 characters.' };

    const cleanRoomName = sanitizeRoomName(roomName);
    if (!cleanRoomName) return { error: 'Room name must be 2–32 characters.' };

    const privateFlag = Boolean(isPrivate);
    let passwordHash = null;
    if (privateFlag) {
      if (typeof password !== 'string' || password.trim().length < 2 || password.length > 48) {
        return { error: 'Private rooms require a password (2–48 characters).' };
      }
      passwordHash = hashPassword(password.trim());
    }

    this.leaveRoom(hostSocketId);

    const id = crypto.randomBytes(4).toString('hex').toUpperCase();
    const vehicles = new Map();
    for (const v of INITIAL_VEHICLES) {
      vehicles.set(v.id, {
        ...v,
        speed: 0,
        steer: 0,
        drifting: false,
        driverId: null,
        lastUpdate: Date.now(),
      });
    }

    const room = {
      id,
      name: cleanRoomName,
      isPrivate: privateFlag,
      passwordHash,
      maxPlayers: clampMaxPlayers(maxPlayers),
      hostId: hostSocketId,
      createdAt: Date.now(),
      players: new Map(),
      vehicles,
      chatHistory: [],
      respawnTimers: new Map(),
    };

    this.rooms.set(id, room);
    const player = this._spawnPlayer(room, hostSocketId, cleanNick, sanitizeOutfit(outfit));
    room.players.set(hostSocketId, player);
    this.socketRoom.set(hostSocketId, id);

    return { room, player };
  }

  joinRoom({ socketId, roomId, nickname, outfit, password }) {
    const cleanNick = sanitizeNickname(nickname);
    if (!cleanNick) return { error: 'Nickname must be 2–18 characters.' };

    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room not found or no longer active.' };

    if (room.players.size >= room.maxPlayers) {
      return { error: 'This room is full.' };
    }

    if (room.isPrivate) {
      if (!password || !verifyPassword(String(password).trim(), room.passwordHash)) {
        return { error: 'Incorrect room password.', code: 'BAD_PASSWORD' };
      }
    }

    this.leaveRoom(socketId);

    const player = this._spawnPlayer(room, socketId, cleanNick, sanitizeOutfit(outfit));
    room.players.set(socketId, player);
    this.socketRoom.set(socketId, room.id);

    return { room, player };
  }

  findQuickJoinRoom() {
    let best = null;
    for (const room of this.rooms.values()) {
      if (room.isPrivate) continue;
      if (room.players.size >= room.maxPlayers) continue;
      if (!best || room.players.size > best.players.size) {
        best = room;
      }
    }
    return best;
  }

  leaveRoom(socketId) {
    const roomId = this.socketRoom.get(socketId);
    if (!roomId) return null;

    this.socketRoom.delete(socketId);
    const room = this.rooms.get(roomId);
    if (!room) return null;

    this._clearRespawnTimer(room, socketId);
    const departing = room.players.get(socketId);
    if (departing?.vehicleId) {
      this._vacateVehicle(room, departing);
    }
    room.players.delete(socketId);

    let newHostId = null;
    if (room.players.size === 0) {
      for (const timer of room.respawnTimers.values()) clearTimeout(timer);
      room.respawnTimers.clear();
      this.rooms.delete(roomId);
    } else if (room.hostId === socketId) {
      const nextHost = room.players.keys().next().value;
      room.hostId = nextHost;
      newHostId = nextHost;
    }

    return { roomId, room, departing, newHostId, deleted: room.players.size === 0 };
  }

  kickPlayer({ hostSocketId, targetSocketId }) {
    const roomId = this.socketRoom.get(hostSocketId);
    if (!roomId) return { error: 'You are not in a room.' };

    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room not found.' };
    if (room.hostId !== hostSocketId) {
      return { error: 'Only the room Host can kick players.' };
    }
    if (hostSocketId === targetSocketId) {
      return { error: 'You cannot kick yourself.' };
    }
    if (!room.players.has(targetSocketId)) {
      return { error: 'Player is not in this room.' };
    }

    this._clearRespawnTimer(room, targetSocketId);
    const kickedPlayer = room.players.get(targetSocketId);
    if (kickedPlayer?.vehicleId) {
      this._vacateVehicle(room, kickedPlayer);
    }
    room.players.delete(targetSocketId);
    this.socketRoom.delete(targetSocketId);

    return { room, kickedPlayer };
  }

  updateRoomSettings({ hostSocketId, roomName, isPrivate, password, maxPlayers }) {
    const roomId = this.socketRoom.get(hostSocketId);
    if (!roomId) return { error: 'You are not in a room.' };

    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room not found.' };
    if (room.hostId !== hostSocketId) {
      return { error: 'Only the room Host can change settings.' };
    }

    if (roomName !== undefined) {
      const cleanName = sanitizeRoomName(roomName);
      if (!cleanName) return { error: 'Room name must be 2–32 characters.' };
      room.name = cleanName;
    }

    if (maxPlayers !== undefined) {
      const clamped = clampMaxPlayers(maxPlayers);
      room.maxPlayers = Math.max(clamped, room.players.size);
    }

    if (isPrivate !== undefined) {
      const nextPrivate = Boolean(isPrivate);
      if (nextPrivate) {
        if (typeof password === 'string' && password.trim().length > 0) {
          if (password.trim().length < 2 || password.length > 48) {
            return { error: 'Password must be 2–48 characters.' };
          }
          room.passwordHash = hashPassword(password.trim());
        } else if (!room.passwordHash) {
          return { error: 'Set a password (2–48 characters) to make this room private.' };
        }
        room.isPrivate = true;
      } else {
        room.isPrivate = false;
        room.passwordHash = null;
      }
    }

    return { room };
  }

  updatePlayerState(socketId, payload) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player || !player.alive || player.vehicleId) return null;
    if (!payload || typeof payload !== 'object') return null;

    const x = Number(payload.x);
    const y = Number(payload.y);
    const z = Number(payload.z);
    const yaw = Number(payload.yaw);
    if (![x, y, z, yaw].every(Number.isFinite)) return null;

    const now = Date.now();
    const dt = Math.max(0.016, Math.min(0.5, (now - player.lastUpdate) / 1000));

    const maxStep = 26 * dt + 2.5;
    const dx = x - player.x;
    const dz = z - player.z;
    const horizDist = Math.hypot(dx, dz);

    let nextX = x;
    let nextZ = z;
    if (horizDist > maxStep) {
      const ratio = maxStep / horizDist;
      nextX = player.x + dx * ratio;
      nextZ = player.z + dz * ratio;
    }

    const resolved = resolveCircleWorldCollision(nextX, nextZ, 0.55);
    player.x = resolved.x;
    player.z = resolved.z;
    player.y = Math.max(WORLD_BOUNDS.groundY, Math.min(18, y));
    player.yaw = yaw;
    player.anim = ALLOWED_ANIM_STATES.has(payload.anim) ? payload.anim : 'idle';
    if (typeof payload.weapon === 'string' && WEAPON_IDS.includes(payload.weapon)) {
      player.weapon = payload.weapon;
    }
    player.lastUpdate = now;

    return { room, player };
  }

  // === VEHICLES ===
  enterVehicle(socketId, vehicleId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot enter vehicle right now.' };
    if (player.vehicleId) return { error: 'Already inside a vehicle.' };

    const vehicle = room.vehicles.get(vehicleId);
    if (!vehicle) return { error: 'Vehicle not found.' };
    if (vehicle.driverId) return { error: 'Vehicle is already occupied.' };

    const dist = Math.hypot(player.x - vehicle.x, player.z - vehicle.z);
    if (dist > 6.5) return { error: 'Move closer to enter this vehicle.' };

    vehicle.driverId = socketId;
    vehicle.lastUpdate = Date.now();
    player.vehicleId = vehicle.id;
    player.x = vehicle.x;
    player.y = 0;
    player.z = vehicle.z;
    player.yaw = vehicle.yaw;
    player.anim = 'drive';

    return { room, vehicle, player };
  }

  exitVehicle(socketId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.vehicleId) return { error: 'Not in a vehicle.' };

    const vehicle = room.vehicles.get(player.vehicleId);
    if (vehicle) {
      // Place player cleanly beside the left door (collision-resolved)
      const sideX = vehicle.x - Math.cos(vehicle.yaw) * 2.45;
      const sideZ = vehicle.z + Math.sin(vehicle.yaw) * 2.45;
      const safe = resolveCircleWorldCollision(sideX, sideZ, 0.6);
      player.x = safe.x;
      player.y = 0;
      player.z = safe.z;
      player.anim = 'idle';
      vehicle.driverId = null;
      vehicle.speed = 0;
      vehicle.steer = 0;
      vehicle.drifting = false;
    }
    player.vehicleId = null;
    player.lastUpdate = Date.now();

    return { room, vehicle, player };
  }

  updateVehicleState(socketId, payload) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player || !player.alive || !player.vehicleId) return null;

    const vehicle = room.vehicles.get(player.vehicleId);
    if (!vehicle || vehicle.driverId !== socketId) return null;
    if (!payload || typeof payload !== 'object') return null;

    const x = Number(payload.x);
    const z = Number(payload.z);
    const yaw = Number(payload.yaw);
    const speed = Number(payload.speed);
    const steer = Number(payload.steer);
    if (![x, z, yaw, speed, steer].every(Number.isFinite)) return null;

    const now = Date.now();
    const dt = Math.max(0.016, Math.min(0.5, (now - vehicle.lastUpdate) / 1000));
    const maxStep = 48 * dt + 4.5;
    const dx = x - vehicle.x;
    const dz = z - vehicle.z;
    const dist = Math.hypot(dx, dz);

    let nextX = x;
    let nextZ = z;
    if (dist > maxStep) {
      const ratio = maxStep / dist;
      nextX = vehicle.x + dx * ratio;
      nextZ = vehicle.z + dz * ratio;
    }

    const resolved = resolveCircleWorldCollision(nextX, nextZ, 1.85);
    vehicle.x = resolved.x;
    vehicle.z = resolved.z;
    vehicle.yaw = yaw;
    vehicle.speed = Math.max(-16, Math.min(42, speed));
    vehicle.steer = Math.max(-1, Math.min(1, steer));
    vehicle.drifting = Boolean(payload.drifting);
    vehicle.lastUpdate = now;

    // Keep seated driver synced with vehicle coords
    player.x = vehicle.x;
    player.y = 0;
    player.z = vehicle.z;
    player.yaw = vehicle.yaw;
    player.anim = 'drive';
    player.lastUpdate = now;

    return { room, vehicle, player };
  }

  // === COMBAT & RESPAWN ===
  switchWeapon(socketId, weaponId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player || !WEAPON_IDS.includes(weaponId)) return null;
    player.weapon = weaponId;
    return { room, player };
  }

  handleFire(socketId, payload, onRespawn) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const shooter = room.players.get(socketId);
    if (!shooter || !shooter.alive || shooter.vehicleId) {
      return { error: 'Cannot attack right now.' };
    }

    const weaponId = WEAPON_IDS.includes(payload?.weapon) ? payload.weapon : shooter.weapon;
    const stats = WEAPON_STATS[weaponId];
    if (!stats) return { error: 'Invalid weapon.' };

    const now = Date.now();
    // Enforce fire-rate cooldown with small network jitter grace (80%)
    if (now - shooter.lastShotAt < stats.cooldownMs * 0.78) {
      return { error: 'Cooldown active.' };
    }
    shooter.lastShotAt = now;
    shooter.weapon = weaponId;

    const origin = {
      x: Number(payload?.origin?.x) || shooter.x,
      y: Number(payload?.origin?.y) || shooter.y + 1.4,
      z: Number(payload?.origin?.z) || shooter.z,
    };
    const hitPoint = {
      x: Number(payload?.hitPoint?.x) || shooter.x,
      y: Number(payload?.hitPoint?.y) || shooter.y + 1.4,
      z: Number(payload?.hitPoint?.z) || shooter.z,
    };

    const shotEvent = {
      shooterId: shooter.id,
      weapon: weaponId,
      origin,
      hitPoint,
      ts: now,
    };

    let hitInfo = null;
    let killInfo = null;

    const targetId = typeof payload?.targetId === 'string' ? payload.targetId : null;
    if (targetId && targetId !== shooter.id) {
      const victim = room.players.get(targetId);
      if (victim && victim.alive && now >= (victim.spawnShieldUntil || 0)) {
        const dist = Math.hypot(victim.x - shooter.x, victim.z - shooter.z);
        if (dist <= stats.range + 2.5) {
          victim.health = Math.max(0, victim.health - stats.damage);
          hitInfo = {
            shooterId: shooter.id,
            victimId: victim.id,
            damage: stats.damage,
            remainingHealth: victim.health,
            weapon: weaponId,
          };

          if (victim.health <= 0) {
            victim.alive = false;
            victim.deaths += 1;
            shooter.kills += 1;
            if (victim.vehicleId) {
              this._vacateVehicle(room, victim);
            }

            killInfo = {
              id: `kill-${now}-${Math.random().toString(36).slice(2, 6)}`,
              killerId: shooter.id,
              killerName: shooter.nickname,
              victimId: victim.id,
              victimName: victim.nickname,
              weapon: stats.name,
              respawnMs: RESPAWN_DELAY_MS,
              ts: now,
            };

            // Schedule automatic 3-second respawn at a random safe point
            this._clearRespawnTimer(room, victim.id);
            const timer = setTimeout(() => {
              room.respawnTimers.delete(victim.id);
              const currentRoom = this.rooms.get(room.id);
              if (!currentRoom) return;
              const p = currentRoom.players.get(victim.id);
              if (!p) return;

              const spawn = this._pickSafeSpawn(currentRoom, victim.id);
              p.x = spawn.x;
              p.y = spawn.y;
              p.z = spawn.z;
              p.yaw = spawn.yaw;
              p.health = 100;
              p.alive = true;
              p.anim = 'idle';
              p.vehicleId = null;
              p.spawnShieldUntil = Date.now() + 2000;
              p.lastUpdate = Date.now();

              onRespawn?.(currentRoom, p);
            }, RESPAWN_DELAY_MS);
            room.respawnTimers.set(victim.id, timer);
          }
        }
      }
    }

    return { room, shotEvent, hitInfo, killInfo };
  }

  _vacateVehicle(room, player) {
    const v = room.vehicles.get(player.vehicleId);
    if (v && v.driverId === player.id) {
      v.driverId = null;
      v.speed = 0;
      v.steer = 0;
      v.drifting = false;
    }
    player.vehicleId = null;
  }

  _clearRespawnTimer(room, socketId) {
    const existing = room.respawnTimers.get(socketId);
    if (existing) {
      clearTimeout(existing);
      room.respawnTimers.delete(socketId);
    }
  }

  getRoomForSocket(socketId) {
    const roomId = this.socketRoom.get(socketId);
    if (!roomId) return null;
    return this.rooms.get(roomId) || null;
  }

  getPublicRoomList() {
    const list = [];
    for (const room of this.rooms.values()) {
      const host = room.players.get(room.hostId);
      list.push({
        id: room.id,
        name: room.name,
        isPrivate: room.isPrivate,
        playerCount: room.players.size,
        maxPlayers: room.maxPlayers,
        hostName: host ? host.nickname : 'Unknown',
        createdAt: room.createdAt,
      });
    }
    list.sort((a, b) => b.playerCount - a.playerCount || b.createdAt - a.createdAt);
    return list;
  }

  serializeRoomMeta(room) {
    return {
      id: room.id,
      name: room.name,
      isPrivate: room.isPrivate,
      maxPlayers: room.maxPlayers,
      hostId: room.hostId,
      playerCount: room.players.size,
    };
  }

  serializePlayer(p) {
    return {
      id: p.id,
      nickname: p.nickname,
      outfit: p.outfit,
      x: Number(p.x.toFixed(3)),
      y: Number(p.y.toFixed(3)),
      z: Number(p.z.toFixed(3)),
      yaw: Number(p.yaw.toFixed(3)),
      anim: p.anim,
      health: p.health,
      alive: p.alive,
      kills: p.kills,
      deaths: p.deaths,
      weapon: p.weapon,
      vehicleId: p.vehicleId,
    };
  }

  serializeVehicle(v) {
    return {
      id: v.id,
      model: v.model,
      name: v.name,
      color: v.color,
      neon: v.neon,
      x: Number(v.x.toFixed(3)),
      z: Number(v.z.toFixed(3)),
      yaw: Number(v.yaw.toFixed(3)),
      speed: Number(v.speed.toFixed(2)),
      steer: Number(v.steer.toFixed(2)),
      drifting: v.drifting,
      driverId: v.driverId,
    };
  }

  serializeRoomSnapshot(room) {
    const players = [];
    for (const p of room.players.values()) {
      players.push(this.serializePlayer(p));
    }
    const vehicles = [];
    for (const v of room.vehicles.values()) {
      vehicles.push(this.serializeVehicle(v));
    }
    return {
      t: Date.now(),
      room: this.serializeRoomMeta(room),
      players,
      vehicles,
    };
  }

  _pickSafeSpawn(room, ignoreSocketId = null) {
    let chosen = SAFE_SPAWNS[Math.floor(Math.random() * SAFE_SPAWNS.length)];
    if (room.players.size > 0) {
      let bestDist = -1;
      for (const candidate of SAFE_SPAWNS) {
        let minToOther = Infinity;
        for (const p of room.players.values()) {
          if (p.id === ignoreSocketId || !p.alive) continue;
          const d = Math.hypot(candidate.x - p.x, candidate.z - p.z);
          if (d < minToOther) minToOther = d;
        }
        if (minToOther === Infinity) return chosen;
        if (minToOther > bestDist) {
          bestDist = minToOther;
          chosen = candidate;
        }
      }
    }
    return chosen;
  }

  _spawnPlayer(room, socketId, nickname, outfit) {
    const chosen = this._pickSafeSpawn(room, socketId);
    return {
      id: socketId,
      nickname,
      outfit,
      x: chosen.x,
      y: chosen.y,
      z: chosen.z,
      yaw: chosen.yaw,
      anim: 'idle',
      health: 100,
      alive: true,
      kills: 0,
      deaths: 0,
      weapon: 'fists',
      vehicleId: null,
      lastShotAt: 0,
      lastUpdate: Date.now(),
    };
  }
}
