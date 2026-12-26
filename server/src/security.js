import crypto from 'node:crypto';
import { OUTFIT_IDS } from './worldData.js';

export function sanitizeText(value, maxLen = 24, fallback = '') {
  if (typeof value !== 'string') return fallback;
  // Strip control chars and collapse whitespace
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

export function sanitizeNickname(raw) {
  const cleaned = sanitizeText(raw, 18, '');
  if (cleaned.length < 2) return null;
  return cleaned;
}

export function sanitizeRoomName(raw) {
  const cleaned = sanitizeText(raw, 32, '');
  if (cleaned.length < 2) return null;
  return cleaned;
}

export function sanitizeOutfit(raw) {
  if (typeof raw === 'string' && OUTFIT_IDS.includes(raw)) return raw;
  return OUTFIT_IDS[0];
}

export function clampMaxPlayers(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 12;
  return Math.max(2, Math.min(20, Math.round(n)));
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 32);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

// Per-socket sliding-window rate limiter to protect against event spam
export class SocketRateLimiter {
  constructor() {
    this.buckets = new Map();
  }

  allow(socketId, action, maxCount, windowMs) {
    const key = `${socketId}:${action}`;
    const now = Date.now();
    let entry = this.buckets.get(key);
    if (!entry || now - entry.windowStart >= windowMs) {
      entry = { count: 1, windowStart: now };
      this.buckets.set(key, entry);
      return true;
    }
    if (entry.count >= maxCount) {
      return false;
    }
    entry.count += 1;
    return true;
  }

  clearSocket(socketId) {
    const prefix = `${socketId}:`;
    for (const key of this.buckets.keys()) {
      if (key.startsWith(prefix)) {
        this.buckets.delete(key);
      }
    }
  }
}
