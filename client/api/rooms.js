// Vercel Serverless Function — Real-Time Room Directory for Neon Vice Online
// Maintains an in-memory room registry across warm invocations with a 25-second heartbeat TTL.
// Security: validates/sanitizes all inputs, enforces per-IP rate limiting, never stores or exposes
// room passwords, and verifies hostToken ownership on updates and deletions.

const ROOM_TTL_MS = 25000;
const MAX_ROOMS = 200;
const RATE_WINDOW_MS = 60000;
const MAX_READS_PER_MIN = 120;
const MAX_WRITES_PER_MIN = 45;

// Persist across warm serverless invocations on the same Node.js instance
const rooms = globalThis.__NEON_VICE_ROOMS__ || new Map();
globalThis.__NEON_VICE_ROOMS__ = rooms;

const rateBuckets = globalThis.__NEON_VICE_RATE__ || new Map();
globalThis.__NEON_VICE_RATE__ = rateBuckets;

function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip, isWrite, now) {
  const key = `${ip}:${isWrite ? 'w' : 'r'}`;
  const limit = isWrite ? MAX_WRITES_PER_MIN : MAX_READS_PER_MIN;
  let bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;

  // Periodic cleanup of stale rate buckets
  if (rateBuckets.size > 1000) {
    for (const [k, b] of rateBuckets.entries()) {
      if (now - b.start >= RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }

  return bucket.count <= limit;
}

function sanitizeText(value, maxLen) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeRoomId(value) {
  const clean = String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  if (clean.length < 4 || clean.length > 24) return '';
  return clean;
}

function sanitizeToken(value) {
  const clean = String(value ?? '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '');
  if (clean.length < 12 || clean.length > 72) return '';
  return clean;
}

function tokensEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function pruneExpiredRooms(now) {
  for (const [id, room] of rooms.entries()) {
    if (now - room.lastSeen > ROOM_TTL_MS) {
      rooms.delete(id);
    }
  }
}

function toPublicRoom(room) {
  // Explicitly whitelist public fields — NEVER expose hostToken or any password!
  return {
    id: room.id,
    code: room.id,
    name: room.name,
    hostName: room.hostName,
    isPrivate: Boolean(room.isPrivate),
    playerCount: room.playerCount,
    maxPlayers: room.maxPlayers,
    missionMode: room.missionMode === 'individual' ? 'individual' : 'coop',
    sharedStoryIndex: Number.isFinite(Number(room.sharedStoryIndex))
      ? Math.max(0, Math.min(7, Math.round(Number(room.sharedStoryIndex))))
      : 0,
    source: 'p2p',
    updatedAt: room.lastSeen,
  };
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    if (req.body.length > 4096) return null;
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return null;
    }
  }
  return {};
}

function setCorsHeaders(req, res) {
  const origin = req.headers?.origin;
  res.setHeader('Access-Control-Allow-Origin', origin || '*');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
}

export default function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const now = Date.now();
  pruneExpiredRooms(now);

  const ip = getClientIp(req);
  const isWrite = req.method === 'POST' || req.method === 'DELETE';
  if (!checkRateLimit(ip, isWrite, now)) {
    return res.status(429).json({ ok: false, error: 'Too many requests. Please slow down.' });
  }

  if (req.method === 'GET') {
    const list = [...rooms.values()]
      .sort((a, b) => b.playerCount - a.playerCount || b.createdAt - a.createdAt)
      .map(toPublicRoom);
    return res.status(200).json({ ok: true, rooms: list });
  }

  const body = parseBody(req);
  if (body === null) {
    return res.status(400).json({ ok: false, error: 'Invalid JSON payload.' });
  }

  // Support DELETE directly OR POST with action === 'delete' (for navigator.sendBeacon on tab close)
  if (req.method === 'DELETE' || (req.method === 'POST' && body.action === 'delete')) {
    const id = sanitizeRoomId(body.id ?? req.query?.id);
    const hostToken = sanitizeToken(body.hostToken ?? req.query?.hostToken);
    if (!id || !hostToken) {
      return res.status(400).json({ ok: false, error: 'Valid room id and hostToken are required.' });
    }
    const existing = rooms.get(id);
    if (!existing) {
      return res.status(200).json({ ok: true });
    }
    if (!tokensEqual(existing.hostToken, hostToken)) {
      return res.status(403).json({ ok: false, error: 'Not authorized to remove this room.' });
    }
    rooms.delete(id);
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'POST') {
    const id = sanitizeRoomId(body.id);
    const hostToken = sanitizeToken(body.hostToken);
    const name = sanitizeText(body.name, 32);
    const hostName = sanitizeText(body.hostName, 20);

    if (!id) {
      return res.status(400).json({ ok: false, error: 'Invalid room id.' });
    }
    if (!hostToken) {
      return res.status(400).json({ ok: false, error: 'Invalid hostToken.' });
    }
    if (name.length < 2) {
      return res.status(400).json({ ok: false, error: 'Room name must be at least 2 characters.' });
    }
    if (hostName.length < 1) {
      return res.status(400).json({ ok: false, error: 'Host name is required.' });
    }

    const rawMax = Number(body.maxPlayers);
    const maxPlayers = Number.isFinite(rawMax)
      ? Math.max(2, Math.min(20, Math.round(rawMax)))
      : 12;

    const rawCount = Number(body.playerCount);
    const playerCount = Number.isFinite(rawCount)
      ? Math.max(1, Math.min(maxPlayers, Math.round(rawCount)))
      : 1;

    const missionMode = body.missionMode === 'individual' ? 'individual' : 'coop';
    const rawStory = Number(body.sharedStoryIndex ?? body.savedStoryIndex);
    const sharedStoryIndex = Number.isFinite(rawStory)
      ? Math.max(0, Math.min(7, Math.round(rawStory)))
      : 0;

    const existing = rooms.get(id);
    if (existing && !tokensEqual(existing.hostToken, hostToken)) {
      return res.status(403).json({ ok: false, error: 'Room id is already owned by another host.' });
    }

    if (!existing && rooms.size >= MAX_ROOMS) {
      return res.status(503).json({ ok: false, error: 'Server directory is at capacity.' });
    }

    const record = {
      id,
      name,
      hostName,
      isPrivate: Boolean(body.isPrivate),
      playerCount,
      maxPlayers,
      missionMode,
      sharedStoryIndex,
      hostToken,
      createdAt: existing?.createdAt || now,
      lastSeen: now,
    };

    rooms.set(id, record);
    return res.status(200).json({ ok: true, room: toPublicRoom(record) });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed.' });
}
