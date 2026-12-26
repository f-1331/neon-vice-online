import { io } from 'socket.io-client';

export const SERVER_URL = (
  import.meta.env.VITE_SERVER_URL || 'http://localhost:3001'
).replace(/\/$/, '');

let socketInstance = null;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socketInstance;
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
