// Vercel Serverless Function — short-lived relay (TURN) credentials for Solmar Nights
// Friends behind strict routers or on mobile internet cannot reach each other directly; the relay passes
// their traffic on. The Cloudflare key stays here, the browser only gets credentials that expire.

const TTL_SECONDS = 12 * 60 * 60; // must outlast a play session: the relay stops when they expire
const RATE_WINDOW_MS = 60000;
const MAX_PER_WINDOW = 10;

// shortcut: counted per warm instance, move to a shared store if the relay traffic is ever abused
const rateBuckets = new Map();

function allowed(ip, now) {
  if (rateBuckets.size > 1000) {
    for (const [k, b] of rateBuckets) if (now - b.start >= RATE_WINDOW_MS) rateBuckets.delete(k);
  }
  let bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  return bucket.count <= MAX_PER_WINDOW;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Method not allowed.' });

  const ip = String(req.headers?.['x-forwarded-for'] || 'unknown').split(',')[0].trim().slice(0, 64);
  if (!allowed(ip, Date.now())) {
    console.warn('turn: rate limit hit');
    return res.status(429).json({ ok: false, error: 'Too many requests. Please slow down.' });
  }

  const keyId = process.env.TURN_KEY_ID?.trim();
  const token = process.env.TURN_KEY_API_TOKEN?.trim();
  if (!keyId || !token) return res.status(200).json({ ok: true, iceServers: [] });

  try {
    const reply = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: TTL_SECONDS }),
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!reply.ok) throw new Error(`relay provider answered ${reply.status}`);
    const { iceServers } = await reply.json();
    return res.status(200).json({ ok: true, iceServers });
  } catch (err) {
    console.error('turn:', err.message);
    return res.status(502).json({ ok: false, error: 'Relay is unavailable.' });
  }
}
