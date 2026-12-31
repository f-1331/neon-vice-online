import { io } from 'socket.io-client';

export const SERVER_URL = (
  import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? 'http://localhost:3001' : '')
).replace(/\/$/, '');

let socketInstance = null;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: Boolean(SERVER_URL),
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    // A closed tab leaves at once; a dropped connection keeps its seat for the server's grace period
    window.addEventListener('pagehide', () => socketInstance.disconnect());
    window.addEventListener('pageshow', (e) => SERVER_URL && e.persisted && socketInstance.connect());
  }
  return socketInstance;
}

// Free hosting sleeps when idle: wait for a server that is waking up, give up at once if there is none.
export async function waitForServer() {
  const socket = getSocket();
  if (socket.connected) return true;
  if (!SERVER_URL) return false;
  try {
    const res = await fetch(`${SERVER_URL}/health`, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) return false;
  } catch {
    return false;
  }
  if (socket.connected) return true;
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      socket.off('connect', done);
      resolve(socket.connected);
    };
    const timer = setTimeout(done, 8000);
    socket.on('connect', done);
  });
}

export function emitWithAck(event, payload = {}) {
  const socket = getSocket();
  return new Promise((resolve) => {
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ ok: false, error: 'Server request timed out. Check connection.' });
      }
    }, 8000);

    socket.emit(event, payload, (res) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        resolve(res || { ok: false, error: 'Empty server response.' });
      }
    });
  });
}
