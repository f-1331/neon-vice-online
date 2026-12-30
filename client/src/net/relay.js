// Servers that help two browsers find each other, and relay their traffic when they cannot connect directly
const STUN = { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] };
const REFRESH_MS = 6 * 60 * 60 * 1000; // half the life of the credentials from /api/turn
const RETRY_MS = 5 * 60 * 1000;

// PeerJS reads this object for every new connection, so refreshing it in place reaches open peers too
export const rtcConfig = { iceServers: [STUN] };

let ready = null;

// Never rejects: without a relay, friends on ordinary home internet still connect directly
export function loadRelay() {
  ready ||= fetch('/api/turn', { signal: AbortSignal.timeout(5000) })
    .then((res) => res.json())
    .then(({ iceServers }) => {
      if (!Array.isArray(iceServers)) throw new Error('no relay list');
      rtcConfig.iceServers = [STUN, ...iceServers];
      if (iceServers.length) setTimeout(refresh, REFRESH_MS);
    })
    .catch(() => {
      // Keep credentials that still work, and try again
      if (rtcConfig.iceServers.length > 1) setTimeout(refresh, RETRY_MS);
      else ready = null;
    });
  return ready;
}

function refresh() {
  ready = null;
  loadRelay();
}
