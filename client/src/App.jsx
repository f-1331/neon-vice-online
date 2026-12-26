import React, { useCallback, useEffect, useState } from 'react';
import { emitWithAck, getSocket } from './net/socketClient';
import { LocalSoloSocket } from './net/LocalGameBridge';
import { P2PClientSocket, P2PHostSocket } from './net/PeerMultiplayerBridge';
import MainMenu from './components/MainMenu';
import GameView from './components/GameView';

const STORAGE_NICK = 'neonvice_nickname';
const STORAGE_OUTFIT = 'neonvice_outfit';

export default function App() {
  const [connected, setConnected] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [nickname, setNickname] = useState(
    () => localStorage.getItem(STORAGE_NICK) || `Vice_${Math.floor(100 + Math.random() * 900)}`
  );
  const [outfit, setOutfit] = useState(
    () => localStorage.getItem(STORAGE_OUTFIT) || 'tommy-hawaiian'
  );
  const [session, setSession] = useState(null);
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_NICK, nickname);
  }, [nickname]);

  useEffect(() => {
    localStorage.setItem(STORAGE_OUTFIT, outfit);
  }, [outfit]);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnected(true);
    };
    const onDisconnect = () => {
      setConnected(false);
      setSession((current) => {
        if (current) {
          setBanner('Disconnected from server. Returned to main menu.');
        }
        return null;
      });
    };
    const onRoomsList = (list) => {
      if (Array.isArray(list)) setRooms(list);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('rooms:list', onRoomsList);

    if (socket.connected) {
      setConnected(true);
      socket.emit('rooms:get', (res) => {
        if (res?.ok && Array.isArray(res.rooms)) setRooms(res.rooms);
      });
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('rooms:list', onRoomsList);
    };
  }, []);

  const handleRefreshRooms = useCallback(async () => {
    const res = await emitWithAck('rooms:get');
    if (res?.ok && Array.isArray(res.rooms)) {
      setRooms(res.rooms);
    }
  }, []);

  const handleCreateRoom = useCallback(
    async ({ roomName, isPrivate, password, maxPlayers }) => {
      setBusy(true);
      const cleanNick = nickname.trim();

      // If Render Socket.io server is live, use it; otherwise launch instant Zero-VPN WebRTC Online Room!
      if (connected) {
        const res = await emitWithAck('room:create', {
          nickname: cleanNick,
          outfit,
          roomName,
          isPrivate,
          password,
          maxPlayers,
        });
        setBusy(false);
        if (res?.ok) {
          setBanner('');
          setSession({
            selfId: res.selfId,
            snapshot: res.snapshot,
            chatHistory: res.chatHistory || [],
          });
        }
        return res;
      }

      try {
        const hostSocket = new P2PHostSocket({
          nickname: cleanNick,
          outfit,
          roomName,
          isPrivate,
          password,
          maxPlayers,
        });
        await hostSocket.start();
        setBusy(false);
        setBanner('');
        setSession({
          selfId: hostSocket.id,
          snapshot: hostSocket.getSnapshot(),
          chatHistory: [
            {
              id: 'p2p-host-welcome',
              system: true,
              text: `Online Room LIVE! Share Code "${hostSocket.roomCode}" or click Copy Invite Link at top-right so friends join instantly!`,
              ts: Date.now(),
            },
          ],
          soloSocket: hostSocket,
        });
        return { ok: true };
      } catch (err) {
        setBusy(false);
        return { ok: false, error: err?.message || 'Could not start online P2P room.' };
      }
    },
    [connected, nickname, outfit]
  );

  const handleJoinByCode = useCallback(
    async ({ roomCode, password }) => {
      setBusy(true);
      try {
        const client = new P2PClientSocket({
          roomCode,
          nickname: nickname.trim(),
          outfit,
          password,
        });
        const { selfId, snapshot, socket } = await client.connect();
        setBusy(false);
        setBanner('');
        setSession({
          selfId,
          snapshot,
          chatHistory: [
            {
              id: 'p2p-join-ok',
              system: true,
              text: `Connected online to room ${snapshot.room.name} (${roomCode.toUpperCase()})!`,
              ts: Date.now(),
            },
          ],
          soloSocket: socket,
        });
        return { ok: true };
      } catch (err) {
        setBusy(false);
        return { ok: false, error: err?.message || 'Room code not found.' };
      }
    },
    [nickname, outfit]
  );

  const handleJoinRoom = useCallback(
    async ({ roomId, password }) => {
      setBusy(true);
      const res = await emitWithAck('room:join', {
        roomId,
        nickname: nickname.trim(),
        outfit,
        password,
      });
      setBusy(false);
      if (res?.ok) {
        setBanner('');
        setSession({
          selfId: res.selfId,
          snapshot: res.snapshot,
          chatHistory: res.chatHistory || [],
        });
      }
      return res;
    },
    [nickname, outfit]
  );

  const handleQuickJoin = useCallback(async () => {
    setBusy(true);
    const res = await emitWithAck('room:quickJoin', {
      nickname: nickname.trim(),
      outfit,
    });
    setBusy(false);
    if (res?.ok) {
      setBanner('');
      setSession({
        selfId: res.selfId,
        snapshot: res.snapshot,
        chatHistory: res.chatHistory || [],
      });
    }
    return res;
  }, [nickname, outfit]);

  const handleStartSolo = useCallback(() => {
    const cleanNick = nickname.trim().length >= 2 ? nickname.trim() : 'TommyV';
    const soloSocket = new LocalSoloSocket({ nickname: cleanNick, outfit });
    setBanner('');
    setSession({
      selfId: soloSocket.id,
      snapshot: soloSocket.getSnapshot(),
      chatHistory: [
        {
          id: 'solo-welcome',
          system: true,
          text: 'Welcome to Neon Vice 1986! Follow the golden Story beacon or press B for the Shop.',
          ts: Date.now(),
        },
      ],
      soloSocket,
    });
  }, [nickname, outfit]);

  const handleExitToMenu = useCallback(
    (reason) => {
      setSession((prev) => {
        prev?.soloSocket?.destroy?.();
        return null;
      });
      if (reason) setBanner(reason);
      handleRefreshRooms();
    },
    [handleRefreshRooms]
  );

  if (session) {
    return <GameView session={session} onExitToMenu={handleExitToMenu} />;
  }

  return (
    <MainMenu
      connected={connected}
      rooms={rooms}
      nickname={nickname}
      setNickname={setNickname}
      outfit={outfit}
      setOutfit={setOutfit}
      onCreateRoom={handleCreateRoom}
      onJoinRoom={handleJoinRoom}
      onJoinByCode={handleJoinByCode}
      onQuickJoin={handleQuickJoin}
      onStartSolo={handleStartSolo}
      onRefreshRooms={handleRefreshRooms}
      banner={banner}
      onDismissBanner={() => setBanner('')}
      busy={busy}
    />
  );
}
