// Vercel Serverless Function — Bug Reports & Feature Suggestions API for Neon Vice Online
// Maintains an in-memory ring buffer of up to 60 recent entries across warm invocations.
// Security: strict server-side validation, input sanitization, attachment MIME/size caps,
// thumbnail-only dataUrl caps (<= 220,000 chars), and per-IP rate limiting (max 10 posts / 5 min).

const MAX_ENTRIES = 60;
const POST_WINDOW_MS = 5 * 60 * 1000;
const MAX_POSTS_PER_WINDOW = 10;
const READ_WINDOW_MS = 60 * 1000;
const MAX_READS_PER_MIN = 120;
const MAX_BODY_CHARS = 1_200_000;
const MAX_ATTACHMENTS = 4;
const MAX_DATA_URL_CHARS = 220_000;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

const ALLOWED_KINDS = new Set(['bug', 'suggestion']);
const ALLOWED_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/mp4',
  'video/webm',
]);
const DATA_URL_IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

// Persist across warm serverless invocations on the same Node.js instance
const entries = globalThis.__NEON_VICE_FEEDBACK__ || [];
globalThis.__NEON_VICE_FEEDBACK__ = entries;

const rateBuckets = globalThis.__NEON_VICE_FEEDBACK_RATE__ || new Map();
globalThis.__NEON_VICE_FEEDBACK_RATE__ = rateBuckets;

function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip, kind, now) {
  const isPost = kind === 'post';
  const isUpvote = kind === 'upvote';
  const windowMs = isPost || isUpvote ? POST_WINDOW_MS : READ_WINDOW_MS;
  const limit = isPost ? MAX_POSTS_PER_WINDOW : isUpvote ? 30 : MAX_READS_PER_MIN;
  const key = `${ip}:${kind}`;

  let bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.start >= windowMs) {
    bucket = { start: now, count: 0 };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;

  if (rateBuckets.size > 1000) {
    for (const [k, b] of rateBuckets.entries()) {
      const ttl = k.endsWith(':read') ? READ_WINDOW_MS : POST_WINDOW_MS;
      if (now - b.start >= ttl) rateBuckets.delete(k);
    }
  }

  return bucket.count <= limit;
}

function sanitizeSingleLine(value, maxLen) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeMultiline(value, maxLen) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F<>]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, maxLen);
}

function sanitizeFilename(value) {
  const clean = sanitizeSingleLine(value, 80).replace(/[/\\:*?"<>|]/g, '_');
  return clean || 'attachment';
}

function sanitizeDiagnostics(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const numOrNull = (val, min, max, decimals = 1) => {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(val);
    if (!Number.isFinite(n)) return null;
    const clamped = Math.max(min, Math.min(max, n));
    const factor = 10 ** decimals;
    return Math.round(clamped * factor) / factor;
  };

  const out = {
    x: numOrNull(raw.x, -10000, 10000, 1),
    y: numOrNull(raw.y, -1000, 5000, 1),
    z: numOrNull(raw.z, -10000, 10000, 1),
    district: sanitizeSingleLine(raw.district, 40) || null,
    fps: numOrNull(raw.fps, 0, 240, 0),
    vehicle: sanitizeSingleLine(raw.vehicle, 40) || null,
    version: sanitizeSingleLine(raw.version, 24) || null,
  };

  const hasAny = Object.values(out).some((v) => v !== null);
  return hasAny ? out : null;
}

function validateAttachments(rawList) {
  if (rawList === undefined || rawList === null) return { ok: true, items: [] };
  if (!Array.isArray(rawList)) {
    return { ok: false, error: 'Attachments must be an array.' };
  }
  if (rawList.length > MAX_ATTACHMENTS) {
    return { ok: false, error: `Maximum ${MAX_ATTACHMENTS} attachments allowed.` };
  }

  const items = [];
  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, error: 'Invalid attachment descriptor.' };
    }

    const mimeType = String(raw.mimeType ?? '').trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return { ok: false, error: `Unsupported attachment type: ${mimeType || 'unknown'}` };
    }

    const expectedKind = mimeType.startsWith('video/') ? 'video' : 'image';
    const kind = raw.kind === 'video' || raw.kind === 'image' ? raw.kind : expectedKind;
    if (kind !== expectedKind) {
      return { ok: false, error: 'Attachment kind does not match MIME type.' };
    }

    const rawSize = Number(raw.sizeBytes);
    const maxBytes = expectedKind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (!Number.isFinite(rawSize) || rawSize < 0 || rawSize > maxBytes) {
      return {
        ok: false,
        error: `${expectedKind === 'video' ? 'Video' : 'Image'} size exceeds limit.`,
      };
    }

    let dataUrl = null;
    if (raw.dataUrl !== undefined && raw.dataUrl !== null && raw.dataUrl !== '') {
      if (typeof raw.dataUrl !== 'string') {
        return { ok: false, error: 'Invalid thumbnail dataUrl.' };
      }
      if (raw.dataUrl.length > MAX_DATA_URL_CHARS) {
        return {
          ok: false,
          error: `Thumbnail dataUrl exceeds ${MAX_DATA_URL_CHARS} character limit.`,
        };
      }
      if (!DATA_URL_IMAGE_RE.test(raw.dataUrl)) {
        return {
          ok: false,
          error: 'Thumbnail dataUrl must be a base64 png, jpeg, or webp image.',
        };
      }
      dataUrl = raw.dataUrl;
    }

    const descriptor = {
      kind,
      name: sanitizeFilename(raw.name),
      mimeType,
      sizeBytes: Math.round(rawSize),
    };
    if (dataUrl) descriptor.dataUrl = dataUrl;
    items.push(descriptor);
  }

  return { ok: true, items };
}

function toPublicEntry(entry) {
  return {
    id: entry.id,
    kind: entry.kind,
    category: entry.category,
    severity: entry.severity,
    title: entry.title,
    description: entry.description,
    nickname: entry.nickname,
    diagnostics: entry.diagnostics,
    attachments: entry.attachments,
    votes: entry.votes,
    createdAt: entry.createdAt,
  };
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    if (req.body.length > MAX_BODY_CHARS) return null;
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
}

function pruneBuffer() {
  while (entries.length > MAX_ENTRIES) {
    entries.pop();
  }
}

export default function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const now = Date.now();
  const ip = getClientIp(req);

  if (req.method === 'GET') {
    if (!checkRateLimit(ip, 'read', now)) {
      return res.status(429).json({ ok: false, error: 'Too many requests. Please slow down.' });
    }
    const kindFilter = String(req.query?.kind || '').trim().toLowerCase();
    const list = entries
      .filter((e) => !kindFilter || !ALLOWED_KINDS.has(kindFilter) || e.kind === kindFilter)
      .map(toPublicEntry);
    return res.status(200).json({ ok: true, entries: list });
  }

  if (req.method === 'POST') {
    const body = parseBody(req);
    if (body === null || Array.isArray(body)) {
      return res.status(400).json({ ok: false, error: 'Invalid or oversized JSON payload.' });
    }

    if (body.action === 'upvote') {
      if (!checkRateLimit(ip, 'upvote', now)) {
        return res.status(429).json({ ok: false, error: 'Too many upvotes. Please slow down.' });
      }
      const id = sanitizeSingleLine(body.id, 64);
      if (!id) {
        return res.status(400).json({ ok: false, error: 'Valid entry id is required.' });
      }
      const target = entries.find((e) => e.id === id);
      if (!target) {
        return res.status(404).json({ ok: false, error: 'Feedback entry not found.' });
      }
      if (!target.voterIps.has(ip)) {
        target.voterIps.add(ip);
        target.votes += 1;
      }
      return res.status(200).json({ ok: true, entry: toPublicEntry(target) });
    }

    if (!checkRateLimit(ip, 'post', now)) {
      return res.status(429).json({
        ok: false,
        error: 'Rate limit exceeded (max 10 submissions per 5 minutes).',
      });
    }

    const kind = String(body.kind ?? '').trim().toLowerCase();
    if (!ALLOWED_KINDS.has(kind)) {
      return res.status(400).json({ ok: false, error: 'Kind must be bug or suggestion.' });
    }

    const category = sanitizeSingleLine(body.category, 40) || 'Other';

    let severity = null;
    if (kind === 'bug') {
      const rawSev = body.severity === undefined || body.severity === null
        ? 'medium'
        : String(body.severity).trim().toLowerCase();
      if (!ALLOWED_SEVERITIES.has(rawSev)) {
        return res.status(400).json({ ok: false, error: 'Invalid bug severity level.' });
      }
      severity = rawSev;
    }

    const title = sanitizeSingleLine(body.title, 100);
    if (title.length < 3) {
      return res.status(400).json({
        ok: false,
        error: 'Title must be between 3 and 100 characters.',
      });
    }

    const description = sanitizeMultiline(body.description, 2000);
    if (description.length < 5) {
      return res.status(400).json({
        ok: false,
        error: 'Description must be between 5 and 2000 characters.',
      });
    }

    const nickname = sanitizeSingleLine(body.nickname, 24) || 'Player';
    const diagnostics = sanitizeDiagnostics(body.diagnostics);
    const attResult = validateAttachments(body.attachments);
    if (!attResult.ok) {
      return res.status(400).json({ ok: false, error: attResult.error });
    }

    const entry = {
      id: `fb_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      kind,
      category,
      severity,
      title,
      description,
      nickname,
      diagnostics,
      attachments: attResult.items,
      votes: 1,
      voterIps: new Set([ip]),
      createdAt: now,
    };

    entries.unshift(entry);
    pruneBuffer();

    return res.status(201).json({ ok: true, entry: toPublicEntry(entry) });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed.' });
}
