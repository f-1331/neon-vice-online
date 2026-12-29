import 'dotenv/config';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { Server } from 'socket.io';
import { RoomManager } from './RoomManager.js';
import { SocketRateLimiter } from './security.js';
import { RECONNECT_GRACE_MS, registerSocketHandlers } from './socketHandlers.js';

export function parseAllowedOrigins(raw) {
  const defaults = ['http://localhost:5173', 'http://127.0.0.1:5173'];
  if (!raw || typeof raw !== 'string') return defaults;
  const parsed = raw
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  return parsed.length > 0 ? parsed : defaults;
}

export function createGameServer({ clientUrl = process.env.CLIENT_URL, tickRateMs = 40 } = {}) {
  const allowedOrigins = parseAllowedOrigins(clientUrl);

  const corsOriginChecker = (origin, callback) => {
    // Allow non-browser health checks (no Origin header)
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/$/, '');
    if (allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin not allowed by CORS: ${origin}`));
  };

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: corsOriginChecker, credentials: true }));
  app.use(express.json({ limit: '16kb' }));

  const httpLimiter = rateLimit({
    windowMs: 60_000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use(httpLimiter);

  const roomManager = new RoomManager();
  const rateLimiter = new SocketRateLimiter();

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'neon-vice-online-server',
      rooms: roomManager.rooms.size,
      players: roomManager.socketRoom.size,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.getPublicRoomList() });
  });

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: corsOriginChecker,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    maxHttpBufferSize: 16 * 1024,
    pingTimeout: 60_000, // slow laptops can stall while the city loads
    connectionStateRecovery: { maxDisconnectionDuration: RECONNECT_GRACE_MS },
  });

  registerSocketHandlers(io, roomManager, rateLimiter);

  // 30Hz server-authoritative simulation (Police AI, Pickups, Wanted Decay, 10-min AFK Guard) + state broadcast
  const tickTimer = setInterval(() => {
    roomManager.tickSimulation(
      (room, shotEvent) => io.to(`room:${room.id}`).emit('combat:shot', shotEvent),
      (room, hitInfo) => io.to(`room:${room.id}`).emit('combat:hit', hitInfo),
      (room, killInfo) => io.to(`room:${room.id}`).emit('combat:kill', killInfo),
      (room, respawnedPlayer) => {
        io.to(`room:${room.id}`).emit('player:respawned', {
          player: roomManager.serializePlayer(respawnedPlayer),
        });
      },
      (room, afkPlayer, roomClosed, reason) => {
        const targetSock = io.sockets.sockets.get(afkPlayer.id);
        if (targetSock) {
          targetSock.leave(`room:${room.id}`);
          targetSock.join('lobby');
          targetSock.emit('room:kicked', {
            roomName: room.name,
            reason: reason || afkPlayer._afkReason || 'Removed for 10 minutes of inactivity (AFK).',
          });
        }
        if (!roomClosed) {
          io.to(`room:${room.id}`).emit('room:playerLeft', {
            playerId: afkPlayer.id,
            room: roomManager.serializeRoomMeta(room),
            newHostId: room.hostId,
          });
          io.to(`room:${room.id}`).emit('chat:system', {
            id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: `${afkPlayer.nickname} was kicked for 10 minutes of inactivity (AFK).`,
            ts: Date.now(),
          });
        }
        io.to('lobby').emit('rooms:list', roomManager.getPublicRoomList());
      }
    );

    for (const room of roomManager.rooms.values()) {
      if (room.players.size === 0) continue;
      // Volatile: a slow player skips stale states instead of falling further behind
      io.to(`room:${room.id}`).volatile.emit('room:state', roomManager.serializeRoomDelta(room));
    }
  }, tickRateMs);

  const close = () =>
    new Promise((resolve) => {
      clearInterval(tickTimer);
      io.close(() => {
        httpServer.close(() => resolve());
      });
    });

  return { app, httpServer, io, roomManager, close };
}

// Direct CLI entrypoint (handles Windows paths & spaces cleanly)
const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) {
  const PORT = Number(process.env.PORT) || 3001;
  const { httpServer } = createGameServer();
  httpServer.listen(PORT, () => {
    console.log(`[Solmar Nights] Server listening on port ${PORT}`);
    console.log(`[Solmar Nights] Allowed origins: ${parseAllowedOrigins(process.env.CLIENT_URL).join(', ')}`);
  });
}
