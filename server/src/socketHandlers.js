import { sanitizeText } from './security.js';

export const RECONNECT_GRACE_MS = 25_000;

export function registerSocketHandlers(io, roomManager, rateLimiter) {
  const broadcastRoomList = () => {
    io.to('lobby').emit('rooms:list', roomManager.getPublicRoomList());
  };

  roomManager._onAfkKick = (room, player, roomClosed) => {
    const targetSocket = io.sockets.sockets.get(player.id);
    const reason =
      player._afkReason ||
      (roomClosed
        ? 'Server closed: all players were inactive (AFK) for 10 minutes.'
        : 'You were removed for being inactive (AFK) for 10 minutes.');
    if (targetSocket) {
      targetSocket.leave(`room:${room.id}`);
      targetSocket.join('lobby');
      targetSocket.emit('room:kicked', {
        roomName: room.name,
        reason,
        code: 'AFK_KICK',
      });
    }
    if (!roomClosed && room.players.size > 0) {
      io.to(`room:${room.id}`).emit('room:playerLeft', {
        playerId: player.id,
        room: roomManager.serializeRoomMeta(room),
        newHostId: player._promotedHostId || null,
      });
      io.to(`room:${room.id}`).emit('chat:system', {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: `${player.nickname} was removed for being inactive (AFK).`,
        ts: Date.now(),
      });
      if (player._promotedHostId) {
        const newHost = room.players.get(player._promotedHostId);
        if (newHost) {
          io.to(`room:${room.id}`).emit('chat:system', {
            id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: `${newHost.nickname} is now the Host.`,
            ts: Date.now(),
          });
        }
      }
    }
    broadcastRoomList();
  };

  const pendingLeaves = new Map(); // socketId -> timer, for players whose connection dropped

  io.on('connection', (socket) => {
    clearTimeout(pendingLeaves.get(socket.id));
    pendingLeaves.delete(socket.id);
    if (!roomManager.getRoomForSocket(socket.id)) socket.join('lobby');
    socket.emit('rooms:list', roomManager.getPublicRoomList());

    socket.on('rooms:get', (ack) => {
      if (!rateLimiter.allow(socket.id, 'rooms:get', 20, 10_000)) return;
      const list = roomManager.getPublicRoomList();
      if (typeof ack === 'function') ack({ ok: true, rooms: list });
      else socket.emit('rooms:list', list);
    });

    socket.on('room:create', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'room:create', 5, 15_000)) {
        return ack?.({ ok: false, error: 'Too many room requests. Please wait a moment.' });
      }
      const result = roomManager.createRoom({
        hostSocketId: socket.id,
        nickname: payload?.nickname,
        outfit: payload?.outfit,
        hairStyle: payload?.hairStyle,
        hairColor: payload?.hairColor,
        accessory: payload?.accessory,
        roomName: payload?.roomName,
        isPrivate: payload?.isPrivate,
        password: payload?.password,
        maxPlayers: payload?.maxPlayers,
        missionMode: payload?.missionMode,
        savedStoryIndex: payload?.savedStoryIndex,
      });

      if (result.error) {
        return ack?.({ ok: false, error: result.error, code: result.code });
      }

      const { room, player } = result;
      socket.leave('lobby');
      socket.join(`room:${room.id}`);

      const snapshot = roomManager.serializeRoomSnapshot(room);
      ack?.({ ok: true, selfId: socket.id, snapshot, chatHistory: room.chatHistory });

      io.to(`room:${room.id}`).emit('chat:system', {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: `${player.nickname} created the server.`,
        ts: Date.now(),
      });
      broadcastRoomList();
    });

    socket.on('room:join', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'room:join', 12, 15_000)) {
        return ack?.({ ok: false, error: 'Too many join attempts. Please wait a moment.' });
      }
      const result = roomManager.joinRoom({
        socketId: socket.id,
        roomId: payload?.roomId,
        nickname: payload?.nickname,
        outfit: payload?.outfit,
        hairStyle: payload?.hairStyle,
        hairColor: payload?.hairColor,
        accessory: payload?.accessory,
        password: payload?.password,
      });

      if (result.error) {
        return ack?.({ ok: false, error: result.error, code: result.code });
      }

      const { room, player } = result;
      socket.leave('lobby');
      socket.join(`room:${room.id}`);

      const snapshot = roomManager.serializeRoomSnapshot(room);
      ack?.({ ok: true, selfId: socket.id, snapshot, chatHistory: room.chatHistory });

      socket.to(`room:${room.id}`).emit('room:playerJoined', {
        player: roomManager.serializePlayer(player),
        room: roomManager.serializeRoomMeta(room),
      });
      io.to(`room:${room.id}`).emit('chat:system', {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: `${player.nickname} joined the city.`,
        ts: Date.now(),
      });
      broadcastRoomList();
    });

    socket.on('room:quickJoin', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'room:join', 12, 15_000)) {
        return ack?.({ ok: false, error: 'Too many join attempts. Please wait a moment.' });
      }
      const target = roomManager.findQuickJoinRoom();
      if (!target) {
        return ack?.({
          ok: false,
          error: 'No open public rooms available right now. Create one to start playing!',
        });
      }
      const result = roomManager.joinRoom({
        socketId: socket.id,
        roomId: target.id,
        nickname: payload?.nickname,
        outfit: payload?.outfit,
        hairStyle: payload?.hairStyle,
        hairColor: payload?.hairColor,
        accessory: payload?.accessory,
      });
      if (result.error) {
        return ack?.({ ok: false, error: result.error, code: result.code });
      }

      const { room, player } = result;
      socket.leave('lobby');
      socket.join(`room:${room.id}`);

      const snapshot = roomManager.serializeRoomSnapshot(room);
      ack?.({ ok: true, selfId: socket.id, snapshot, chatHistory: room.chatHistory });

      socket.to(`room:${room.id}`).emit('room:playerJoined', {
        player: roomManager.serializePlayer(player),
        room: roomManager.serializeRoomMeta(room),
      });
      io.to(`room:${room.id}`).emit('chat:system', {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: `${player.nickname} joined via Quick Join.`,
        ts: Date.now(),
      });
      broadcastRoomList();
    });

    const handleLeave = () => {
      const info = roomManager.leaveRoom(socket.id);
      if (!info) return;
      socket.leave(`room:${info.roomId}`);
      socket.join('lobby');

      if (!info.deleted) {
        io.to(`room:${info.roomId}`).emit('room:playerLeft', {
          playerId: socket.id,
          room: roomManager.serializeRoomMeta(info.room),
          newHostId: info.newHostId,
        });
        if (info.departing) {
          io.to(`room:${info.roomId}`).emit('chat:system', {
            id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: `${info.departing.nickname} left the city.`,
            ts: Date.now(),
          });
        }
        if (info.newHostId) {
          const newHost = info.room.players.get(info.newHostId);
          if (newHost) {
            io.to(`room:${info.roomId}`).emit('chat:system', {
              id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              text: `${newHost.nickname} is now the Host.`,
              ts: Date.now(),
            });
          }
        }
      }
      broadcastRoomList();
    };

    socket.on('room:leave', (ack) => {
      handleLeave();
      ack?.({ ok: true });
    });

    socket.on('room:kick', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'room:kick', 10, 15_000)) {
        return ack?.({ ok: false, error: 'Rate limit exceeded.' });
      }
      const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
      const result = roomManager.kickPlayer({
        hostSocketId: socket.id,
        targetSocketId: targetId,
      });
      if (result.error) {
        return ack?.({ ok: false, error: result.error, code: result.code });
      }

      const { room, kickedPlayer } = result;
      const targetSocket = io.sockets.sockets.get(targetId);
      if (targetSocket) {
        targetSocket.leave(`room:${room.id}`);
        targetSocket.join('lobby');
        targetSocket.emit('room:kicked', {
          roomName: room.name,
          reason: 'You were kicked by the room Host.',
        });
      }

      io.to(`room:${room.id}`).emit('room:playerLeft', {
        playerId: targetId,
        room: roomManager.serializeRoomMeta(room),
      });
      io.to(`room:${room.id}`).emit('chat:system', {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: `${kickedPlayer.nickname} was kicked by the Host.`,
        ts: Date.now(),
      });
      broadcastRoomList();
      ack?.({ ok: true });
    });

    socket.on('room:updateSettings', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'room:settings', 8, 15_000)) {
        return ack?.({ ok: false, error: 'Too many settings updates.' });
      }
      const result = roomManager.updateRoomSettings({
        hostSocketId: socket.id,
        roomName: payload?.roomName,
        isPrivate: payload?.isPrivate,
        password: payload?.password,
        maxPlayers: payload?.maxPlayers,
      });
      if (result.error) {
        return ack?.({ ok: false, error: result.error, code: result.code });
      }
      const meta = roomManager.serializeRoomMeta(result.room);
      io.to(`room:${result.room.id}`).emit('room:metaUpdated', { room: meta });
      io.to(`room:${result.room.id}`).emit('chat:system', {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: 'Host updated room settings.',
        ts: Date.now(),
      });
      broadcastRoomList();
      ack?.({ ok: true, room: meta });
    });

    // === MOVEMENT ===
    socket.on('player:move', (payload) => {
      if (!rateLimiter.allow(socket.id, 'player:move', 50, 1000)) return;
      roomManager.updatePlayerState(socket.id, payload);
    });

    socket.on('player:outfit', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'player:outfit', 10, 5000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const res = roomManager.setPlayerOutfit(socket.id, payload?.outfit);
      if (!res?.room) {
        return ack?.({ ok: false, error: 'Invalid outfit.' });
      }
      io.to(`room:${res.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(res.room));
      ack?.({ ok: true, outfit: res.player.outfit, player: roomManager.serializePlayer(res.player) });
    });

    socket.on('player:appearance', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'player:appearance', 15, 5000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const res = roomManager.setPlayerAppearance(socket.id, payload);
      if (!res || res.error) {
        return ack?.({ ok: false, error: res?.error || 'Invalid appearance.' });
      }
      io.to(`room:${res.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(res.room));
      ack?.({
        ok: true,
        outfit: res.player.outfit,
        hairStyle: res.player.hairStyle,
        hairColor: res.player.hairColor,
        accessory: res.player.accessory,
        player: roomManager.serializePlayer(res.player),
      });
    });

    // === VEHICLES ===
    socket.on('vehicle:enter', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'vehicle:toggle', 10, 5_000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const vehicleId = typeof payload?.vehicleId === 'string' ? payload.vehicleId : '';
      const result = roomManager.enterVehicle(socket.id, vehicleId, {
        asPassenger: Boolean(payload?.asPassenger),
      });
      if (result.error) return ack?.({ ok: false, error: result.error });

      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        role: result.role || 'driver',
        seatIndex: result.seatIndex ?? 0,
        stolenHeat: result.stolenHeat || 0,
        vehicle: roomManager.serializeVehicle(result.vehicle),
      });
    });

    socket.on('vehicle:exit', (_payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'vehicle:toggle', 10, 5_000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const result = roomManager.exitVehicle(socket.id);
      if (result.error) return ack?.({ ok: false, error: result.error });

      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        player: roomManager.serializePlayer(result.player),
      });
    });

    socket.on('vehicle:hijack', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'vehicle:hijack', 8, 5_000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const vehicleId = typeof payload?.vehicleId === 'string' ? payload.vehicleId : '';
      const result = roomManager.hijackVehicle(socket.id, vehicleId);
      if (result.error) return ack?.({ ok: false, error: result.error });

      if (result.stage === 1) {
        const hijacker = result.room.players.get(socket.id);
        io.to(result.driverId).emit('chat:system', {
          id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: `⚠️ ${hijacker?.nickname || 'Someone'} is trying to pull you out of the driver seat! Hit the gas!`,
          ts: Date.now(),
        });
        return ack?.({
          ok: true,
          hijacked: false,
          stage: 1,
          message: result.message,
        });
      }

      if (result.ejectedDriverId) {
        io.to(result.ejectedDriverId).emit('chat:system', {
          id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: `🚗 ${result.player.nickname} pulled you out and hijacked your vehicle!`,
          ts: Date.now(),
        });
      }
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        hijacked: true,
        vehicle: roomManager.serializeVehicle(result.vehicle),
        player: roomManager.serializePlayer(result.player),
      });
    });

    socket.on('vehicle:damage', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'vehicle:damage', 20, 5_000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const result = roomManager.applyVehicleSelfDamage(socket.id, payload, (room) => {
        io.to(`room:${room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(room));
      });
      if (!result || result.error || !result.hitInfo) {
        return ack?.({ ok: false, error: result?.error || 'Unavailable.' });
      }
      const roomChannel = `room:${result.room.id}`;
      io.to(roomChannel).emit('vehicle:damaged', result.hitInfo);
      io.to(roomChannel).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        hp: result.hitInfo.hp,
        destroyed: result.hitInfo.destroyed,
      });
    });

    socket.on('vehicle:update', (payload) => {
      if (!rateLimiter.allow(socket.id, 'vehicle:update', 50, 1000)) return;
      roomManager.updateVehicleState(socket.id, payload);
    });

    socket.on('vip:refresh', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'vip:refresh', 8, 10_000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const result = roomManager.vipRefresh(socket.id, payload?.kind);
      if (result.error) return ack?.({ ok: false, error: result.error });
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        kind: result.kind,
        cost: result.cost,
        hp: result.player.hp,
        armor: result.player.armor,
        cash: result.player.cash,
      });
    });

    socket.on('vehicle:tow', (payload) => {
      if (!rateLimiter.allow(socket.id, 'vehicle:tow', 20, 1000)) return;
      roomManager.towVehicle(socket.id, payload);
    });

    socket.on('vehicle:salvage', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'vehicle:salvage', 6, 10_000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const vehicleId = typeof payload?.vehicleId === 'string' ? payload.vehicleId : '';
      const result = roomManager.salvageVehicle(socket.id, vehicleId, payload);
      if (result.error) return ack?.({ ok: false, error: result.error });
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        fee: result.fee,
        vehicle: roomManager.serializeVehicle(result.vehicle),
        cash: result.player.cash,
      });
    });

    socket.on('vehicle:customize', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'vehicle:customize', 12, 10_000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const result = roomManager.customizeVehicle(socket.id, payload);
      if (result.error) return ack?.({ ok: false, error: result.error });
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        upgradeId: result.upgradeId,
        cost: result.cost,
        vehicle: roomManager.serializeVehicle(result.vehicle),
        cash: result.player.cash,
      });
    });

    socket.on('vehicle:refuel', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'vehicle:refuel', 10, 10_000)) {
        return ack?.({ ok: false, error: 'Too many refuel requests.' });
      }
      const safePayload = payload && typeof payload === 'object' ? payload : {};
      const result = roomManager.refuelVehicle(socket.id, {
        vehicleId: typeof safePayload.vehicleId === 'string' ? safePayload.vehicleId.slice(0, 64) : undefined,
        stationId: typeof safePayload.stationId === 'string' ? safePayload.stationId.slice(0, 64) : undefined,
      });
      if (result.error) {
        if (result.shopResult) socket.emit('shop:result', result.shopResult);
        if (result.toast) socket.emit('toast', result.toast);
        return ack?.({ ok: false, error: result.error, message: result.error });
      }
      const roomChannel = `room:${result.room.id}`;
      io.to(roomChannel).emit('vehicle:refueled', result.refuelEvent);
      socket.emit('toast', result.toast);
      io.to(roomChannel).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        ...result.refuelEvent,
        vehicle: roomManager.serializeVehicle(result.vehicle),
        player: roomManager.serializePlayer(result.player),
      });
    });

    socket.on('dealership:buy', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'dealership:buy', 6, 10_000)) {
        return ack?.({ ok: false, error: 'Too many dealership purchases.' });
      }
      const safePayload = payload && typeof payload === 'object' ? payload : {};
      const result = roomManager.buyDealershipVehicle(socket.id, {
        model: typeof safePayload.model === 'string' ? safePayload.model.slice(0, 32) : '',
        dealershipId: typeof safePayload.dealershipId === 'string' ? safePayload.dealershipId.slice(0, 64) : undefined,
        color: typeof safePayload.color === 'string' ? safePayload.color.slice(0, 16) : undefined,
      });
      if (result.error) {
        socket.emit('dealership:result', { ok: false, error: result.error, message: result.error });
        return ack?.({ ok: false, error: result.error, message: result.error });
      }
      const roomChannel = `room:${result.room.id}`;
      const serializedVehicle = roomManager.serializeVehicle(result.vehicle);
      io.to(roomChannel).emit('vehicle:spawned', { vehicle: serializedVehicle });
      socket.emit('dealership:result', {
        ok: true,
        vehicle: serializedVehicle,
        cash: result.player.cash,
        dealershipName: result.dealershipName,
      });
      io.to(roomChannel).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        vehicle: serializedVehicle,
        cash: result.player.cash,
        dealershipName: result.dealershipName,
        player: roomManager.serializePlayer(result.player),
      });
    });

    // === COMBAT & WEAPONS ===
    socket.on('player:weapon', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'player:weapon', 20, 5_000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const result = roomManager.switchWeapon(socket.id, payload?.weapon);
      if (!result || result.error) {
        return ack?.({ ok: false, error: result?.error || 'Cannot switch weapon.' });
      }
      ack?.({ ok: true, weapon: result.player.weapon });
    });

    socket.on('combat:fire', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'combat:fire', 18, 1000)) {
        return ack?.({ ok: false, error: 'Fire rate limit exceeded.' });
      }
      const result = roomManager.handleFire(
        socket.id,
        payload,
        (room, respawnedPlayer) => {
          io.to(`room:${room.id}`).emit('player:respawned', {
            player: roomManager.serializePlayer(respawnedPlayer),
          });
          io.to(`room:${room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(room));
        },
        (room) => {
          io.to(`room:${room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(room));
        }
      );
      if (result.error) return ack?.({ ok: false, error: result.error });

      const roomChannel = `room:${result.room.id}`;
      // Broadcast shot visuals (muzzle flash & tracer) to other players
      socket.to(roomChannel).emit('combat:shot', result.shotEvent);

      if (result.hitInfo) {
        io.to(roomChannel).emit('combat:hit', result.hitInfo);
      }
      if (result.vehicleHitInfo) {
        io.to(roomChannel).emit('vehicle:damaged', result.vehicleHitInfo);
        io.to(roomChannel).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      }
      if (result.killInfo) {
        io.to(roomChannel).emit('combat:kill', result.killInfo);
        io.to(roomChannel).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      }

      ack?.({
        ok: true,
        hit: Boolean(result.hitInfo || result.policeHitInfo || result.vehicleHitInfo),
        killed: Boolean(result.killInfo),
        vehicleHit: result.vehicleHitInfo || null,
      });
    });

    // === QUICK COAT, STORY REWARDS & SOLMAR SHOP ===
    socket.on('world:payNSpray', (_payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'world:spray', 5, 10_000)) {
        return ack?.({ ok: false, error: 'Too fast.' });
      }
      const result = roomManager.usePayNSpray(socket.id);
      if (result.error) return ack?.({ ok: false, error: result.error });
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        clearedHeat: result.clearedHeat,
        player: roomManager.serializePlayer(result.player),
        vehicle: result.vehicle ? roomManager.serializeVehicle(result.vehicle) : null,
      });
    });

    socket.on('story:reward', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'story:reward', 6, 15_000)) {
        return ack?.({ ok: false, error: 'Rate limit exceeded.' });
      }
      const result = roomManager.claimMissionReward(socket.id, payload || {});
      if (result.error) return ack?.({ ok: false, error: result.error });
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({ ok: true, player: roomManager.serializePlayer(result.player) });
    });

    socket.on('story:payEntry', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'story:payEntry', 10, 15_000)) {
        return ack?.({ ok: false, error: 'Rate limit exceeded.' });
      }
      const result = roomManager.payMissionEntry(socket.id, payload || {});
      if (result.error) return ack?.({ ok: false, error: result.error });
      if (result.paid > 0) {
        io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      }
      ack?.({ ok: true, paid: result.paid, cash: result.cash });
    });

    socket.on('casino:bet', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'casino:bet', 20, 10_000)) {
        return ack?.({ ok: false, error: 'Too many bets. Please wait a moment.' });
      }
      const result = roomManager.playCasinoBet(socket.id, payload || {});
      if (result.error) return ack?.({ ok: false, error: result.error });
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.(result.result);
    });

    socket.on('story:heat', (payload) => {
      if (!rateLimiter.allow(socket.id, 'story:heat', 4, 15_000)) return;
      const result = roomManager.triggerMissionHeat(socket.id, payload);
      if (result) {
        io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      }
    });

    socket.on('story:sync', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'story:sync', 10, 15_000)) {
        return ack?.({ ok: false, error: 'Rate limit exceeded.' });
      }
      const result = roomManager.syncStoryProgress(socket.id, payload || {});
      if (result.error) return ack?.({ ok: false, error: result.error });
      io.to(`room:${result.room.id}`).emit('story:synced', result.syncEvent);
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      broadcastRoomList();
      ack?.({ ok: true, ...result.syncEvent });
    });

    socket.on('shop:buy', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'shop:buy', 10, 10_000)) {
        return ack?.({ ok: false, error: 'Too many purchases.' });
      }
      const itemId = typeof payload?.itemId === 'string' ? payload.itemId.slice(0, 64) : '';
      const result = roomManager.buyShopItem(socket.id, itemId);
      if (result.error) {
        socket.emit('shop:result', {
          ok: false,
          itemId,
          error: result.error,
          message: result.error,
        });
        return ack?.({ ok: false, error: result.error, message: result.error });
      }
      const roomChannel = `room:${result.room.id}`;
      if (result.refuelEvent) {
        io.to(roomChannel).emit('vehicle:refueled', result.refuelEvent);
      }
      if (result.shopResult) {
        socket.emit('shop:result', result.shopResult);
      }
      io.to(roomChannel).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        ...(result.weaponUnlocked ? { weaponUnlocked: result.weaponUnlocked } : {}),
        ...(result.outfitUnlocked ? { outfitUnlocked: result.outfitUnlocked } : {}),
        ...(result.hairStyleUnlocked ? { hairStyleUnlocked: result.hairStyleUnlocked } : {}),
        ...(result.hairColorApplied ? { hairColorApplied: result.hairColorApplied } : {}),
        ...(result.accessoryUnlocked ? { accessoryUnlocked: result.accessoryUnlocked } : {}),
        ...(result.perkUnlocked ? { perkUnlocked: result.perkUnlocked } : {}),
        ...(result.buff ? { buff: result.buff } : {}),
        ...(result.summonBodyguard ? { summonBodyguard: result.summonBodyguard } : {}),
        ...(result.durationSec ? { durationSec: result.durationSec } : {}),
        ...(result.shopResult
          ? {
              itemId: result.shopResult.itemId,
              cash: result.shopResult.cash,
              message: result.shopResult.message,
            }
          : {}),
        ...(result.vehicle ? { vehicle: roomManager.serializeVehicle(result.vehicle) } : {}),
        item: result.item,
        player: roomManager.serializePlayer(result.player),
      });
    });

    socket.on('shop:buyProperty', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'shop:buyProperty', 6, 10_000)) {
        return ack?.({ ok: false, error: 'Too many purchases.' });
      }
      const result = roomManager.buyProperty?.(socket.id, payload?.propId);
      if (!result || result.error) return ack?.({ ok: false, error: result?.error || 'Purchase failed.' });
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        property: result.property,
        ownedProperties: result.ownedProperties,
        player: roomManager.serializePlayer(result.player),
      });
    });

    socket.on('shop:buyVipVehicle', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'shop:buyVipVehicle', 6, 10_000)) {
        return ack?.({ ok: false, error: 'Too many deliveries.' });
      }
      const result = roomManager.buyVipVehicle?.(socket.id, payload?.vipId);
      if (!result || result.error) return ack?.({ ok: false, error: result?.error || 'Delivery failed.' });
      io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      ack?.({
        ok: true,
        vip: result.vip,
        vehicle: result.vehicle ? roomManager.serializeVehicle(result.vehicle) : null,
        player: roomManager.serializePlayer(result.player),
      });
    });

    socket.on('combat:selfDamage', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'combat:selfDamage', 12, 5_000)) {
        return ack?.({ ok: false });
      }
      const maxDmg = payload?.explosive ? 100 : 35;
      const dmg = Math.max(0, Math.min(maxDmg, Math.round(Number(payload?.damage) || 0)));
      if (dmg <= 0) return ack?.({ ok: false });
      const result = roomManager.applySelfDamage?.(
        socket.id,
        dmg,
        payload?.source,
        (room, p) => {
          io.to(`room:${room.id}`).emit('player:respawned', { player: roomManager.serializePlayer(p) });
          io.to(`room:${room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(room));
        },
        { explosive: Boolean(payload?.explosive) }
      );
      if (result?.room && !result.absorbed) {
        io.to(`room:${result.room.id}`).emit('combat:hit', { victimId: socket.id, damage: dmg });
        if (result.killInfo) {
          io.to(`room:${result.room.id}`).emit('combat:kill', result.killInfo);
        }
        io.to(`room:${result.room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(result.room));
      }
      ack?.({
        ok: Boolean(result),
        absorbed: Boolean(result?.absorbed),
        health: result?.player?.health,
        armor: result?.player?.armor,
      });
    });

    // === CHAT ===
    socket.on('chat:send', (payload, ack) => {
      if (!rateLimiter.allow(socket.id, 'chat:send', 6, 5_000)) {
        return ack?.({ ok: false, error: 'Slow down! Chat rate limit reached.' });
      }
      const room = roomManager.getRoomForSocket(socket.id);
      if (!room) return ack?.({ ok: false, error: 'Not in a room.' });
      const player = room.players.get(socket.id);
      if (!player) return ack?.({ ok: false, error: 'Player not found.' });
      player.lastActivityAt = Date.now();

      const text = sanitizeText(payload?.text, 160, '');
      if (!text) return ack?.({ ok: false, error: 'Empty message.' });

      // Safe server-side slash commands (handled privately / authoritatively before broadcast)
      if (text.startsWith('/')) {
        const cmd = text.split(' ')[0].toLowerCase();
        const makeSys = (msgText) => ({
          id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: msgText,
          ts: Date.now(),
        });

        if (cmd === '/help') {
          socket.emit(
            'chat:system',
            makeSys('Commands: /help, /unstuck (safe teleport on foot), /players (room roster), /clear (Host only)')
          );
          return ack?.({ ok: true, command: '/help' });
        }

        if (cmd === '/unstuck') {
          const unstuck = roomManager.unstuckPlayer(socket.id);
          if (unstuck.error) {
            socket.emit('chat:system', makeSys(unstuck.error));
            return ack?.({ ok: false, error: unstuck.error, command: '/unstuck' });
          }
          socket.emit('player:respawned', {
            player: roomManager.serializePlayer(unstuck.player),
          });
          io.to(`room:${room.id}`).emit('room:state', roomManager.serializeRoomSnapshot(room));
          socket.emit(
            'chat:system',
            makeSys(`Teleported to nearest safe spawn (${unstuck.spawn.x}, ${unstuck.spawn.z}).`)
          );
          return ack?.({
            ok: true,
            command: '/unstuck',
            player: roomManager.serializePlayer(unstuck.player),
          });
        }

        if (cmd === '/players') {
          const entries = [];
          for (const p of room.players.values()) {
            const tags = [];
            if (p.id === room.hostId) tags.push('Host');
            if (p.bounty > 0) tags.push(`$${p.bounty} Bounty`);
            if (!p.alive) tags.push('Downed');
            entries.push(tags.length > 0 ? `${p.nickname} [${tags.join(', ')}]` : p.nickname);
          }
          socket.emit(
            'chat:system',
            makeSys(`Active players (${room.players.size}/${room.maxPlayers}): ${entries.join(', ')}`)
          );
          return ack?.({ ok: true, command: '/players' });
        }

        if (cmd === '/clear') {
          if (room.hostId !== socket.id) {
            socket.emit('chat:system', makeSys('Only the room Host can clear chat history.'));
            return ack?.({ ok: false, error: 'Only the room Host can clear chat history.', command: '/clear' });
          }
          room.chatHistory.length = 0;
          io.to(`room:${room.id}`).emit(
            'chat:system',
            { ...makeSys(`${player.nickname} cleared the chat history.`), clear: true }
          );
          return ack?.({ ok: true, command: '/clear' });
        }

        socket.emit('chat:system', makeSys(`Unknown command "${cmd}". Type /help for available commands.`));
        return ack?.({ ok: false, error: 'Unknown command.', command: cmd });
      }

      const msg = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: player.id,
        senderName: player.nickname,
        isHost: room.hostId === player.id,
        text,
        ts: Date.now(),
      };
      room.chatHistory.push(msg);
      if (room.chatHistory.length > 40) room.chatHistory.shift();

      io.to(`room:${room.id}`).emit('chat:message', msg);
      ack?.({ ok: true });
    });

    socket.on('ping:check', (sentAt, ack) => {
      ack?.(sentAt);
    });

    socket.on('disconnect', (reason) => {
      rateLimiter.clearSocket(socket.id);
      if (reason === 'client namespace disconnect' || reason === 'server namespace disconnect') {
        handleLeave();
        return;
      }
      const timer = setTimeout(() => {
        pendingLeaves.delete(socket.id);
        handleLeave();
      }, RECONNECT_GRACE_MS);
      timer.unref();
      pendingLeaves.set(socket.id, timer);
    });
  });
}
