import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emitWithAck, getSocket, waitForServer } from './net/socketClient';
import { LocalSoloSocket } from './net/LocalGameBridge';
import {
  P2PClientSocket,
  P2PHostSocket,
  fetchDirectoryRooms,
} from './net/PeerMultiplayerBridge';
import MainMenu from './components/MainMenu';
import GameView from './components/GameView';
import FeedbackModal from './components/FeedbackModal';

const STORAGE_NICK = 'neonvice_nickname';
const STORAGE_OUTFIT = 'neonvice_outfit';
const DIRECTORY_POLL_MS = 4000;

function mergeRoomLists(socketRooms, directoryRooms) {
  const byId = new Map();
  for (const r of directoryRooms) {
    if (!r?.id) continue;
    byId.set(r.id, { ...r, source: 'p2p' });
  }
  for (const r of socketRooms) {
    if (!r?.id) continue;
    byId.set(r.id, { ...r, source: 'socket' });
  }
  return [...byId.values()].sort(
    (a, b) => (b.playerCount || 0) - (a.playerCount || 0)
  );
}

function clearInviteQueryParam() {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (url.searchParams.has('room')) {
    url.searchParams.delete('room');
    const clean = url.pathname + (url.search ? url.search : '') + url.hash;
    window.history.replaceState({}, '', clean);
  }
}

export default function App() {
  const [connected, setConnected] = useState(false);
  const [socketRooms, setSocketRooms] = useState([]);
  const [directoryRooms, setDirectoryRooms] = useState([]);
  const [nickname, setNickname] = useState(
    () => localStorage.getItem(STORAGE_NICK) || `Courier_${Math.floor(100 + Math.random() * 900)}`
  );
  const [outfit, setOutfit] = useState(
    () => localStorage.getItem(STORAGE_OUTFIT) || 'tommy-hawaiian'
  );
  const [session, setSession] = useState(null);
  const [pendingPasswordRoom, setPendingPasswordRoom] = useState(null);
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedbackTab, setFeedbackTab] = useState(null);
  const inviteHandledRef = useRef(false);

  const rooms = useMemo(
    () => mergeRoomLists(socketRooms, directoryRooms),
    [socketRooms, directoryRooms]
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_NICK, nickname);
  }, [nickname]);

  useEffect(() => {
    localStorage.setItem(STORAGE_OUTFIT, outfit);
  }, [outfit]);

  // Dedicated Socket.io connection (optional — merges seamlessly when Render backend is online)
  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnected(true);
      if (!socket.recovered) {
        // The server no longer holds our seat (restart or a long outage)
        setSession((current) => {
          if (!current || current.soloSocket) return current;
          setBanner('Connection to the server was lost. Join the room again.');
          return null;
        });
      }
      socket.emit('rooms:get', (res) => {
        if (res?.ok && Array.isArray(res.rooms)) setSocketRooms(res.rooms);
      });
    };
    const onDisconnect = () => {
      setConnected(false);
      setSocketRooms([]);
    };
    const onRoomsList = (list) => {
      if (Array.isArray(list)) setSocketRooms(list);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('rooms:list', onRoomsList);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('rooms:list', onRoomsList);
    };
  }, []);

  // Live /api/rooms polling while in Main Menu so active Public & Private rooms appear automatically
  useEffect(() => {
    if (session) return undefined;
    let cancelled = false;

    const poll = async () => {
      const list = await fetchDirectoryRooms();
      if (!cancelled) setDirectoryRooms(list);
    };

    poll();
    const timer = setInterval(poll, DIRECTORY_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [session]);

  const handleRefreshRooms = useCallback(async () => {
    const dirPromise = fetchDirectoryRooms();
    const socket = getSocket();
    const sockPromise = socket.connected
      ? emitWithAck('rooms:get').then((res) => (res?.ok && Array.isArray(res.rooms) ? res.rooms : []))
      : Promise.resolve(null);

    const [dirList, sockList] = await Promise.all([dirPromise, sockPromise]);
    setDirectoryRooms(dirList);
    if (Array.isArray(sockList)) setSocketRooms(sockList);
    return mergeRoomLists(Array.isArray(sockList) ? sockList : socketRooms, dirList);
  }, [socketRooms]);

  const handleCreateRoom = useCallback(
    async ({ roomName, isPrivate, password, maxPlayers, missionMode = 'coop', savedStoryIndex = 0 }) => {
      setBusy(true);
      const cleanNick = nickname.trim();

      // Use dedicated Socket.io backend if live; otherwise launch WebRTC P2P + /api/rooms directory
      if (await waitForServer()) {
        const res = await emitWithAck('room:create', {
          nickname: cleanNick,
          outfit,
          roomName,
          isPrivate,
          password,
          maxPlayers,
          missionMode,
          savedStoryIndex,
        });
        setBusy(false);
        if (res?.ok) {
          clearInviteQueryParam();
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
          missionMode,
          savedStoryIndex,
        });
        await hostSocket.start();
        setBusy(false);
        clearInviteQueryParam();
        setBanner('');
        setSession({
          selfId: hostSocket.id,
          snapshot: hostSocket.getSnapshot(),
          chatHistory: [
            {
              id: 'p2p-host-welcome',
              system: true,
              text: `"${hostSocket.roomMeta.name}" is LIVE in the Server Browser! Players can join in 1 click, or click Invite at top-right to copy a direct link.`,
              ts: Date.now(),
            },
          ],
          soloSocket: hostSocket,
        });
        return { ok: true };
      } catch (err) {
        setBusy(false);
        return { ok: false, error: err?.message || 'Could not start online server.' };
      }
    },
    [nickname, outfit]
  );

  const handleJoinRoom = useCallback(
    async ({ roomId, password = '', source }) => {
      setBusy(true);
      const cleanNick = nickname.trim().length >= 2 ? nickname.trim() : 'VicePlayer';
      const matchedSocket = socketRooms.find((r) => r.id === roomId);
      const useSocket = source === 'socket' || (!source && connected && Boolean(matchedSocket));

      if (useSocket) {
        const res = await emitWithAck('room:join', {
          roomId,
          nickname: cleanNick,
          outfit,
          password,
        });
        setBusy(false);
        if (res?.ok) {
          clearInviteQueryParam();
          setPendingPasswordRoom(null);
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
        const client = new P2PClientSocket({
          roomCode: roomId,
          nickname: cleanNick,
          outfit,
          password,
        });
        const { selfId, snapshot, socket } = await client.connect();
        setBusy(false);
        clearInviteQueryParam();
        setPendingPasswordRoom(null);
        setBanner('');
        setSession({
          selfId,
          snapshot,
          chatHistory: [
            {
              id: 'p2p-join-ok',
              system: true,
              text: `Joined ${snapshot.room.name} online!`,
              ts: Date.now(),
            },
          ],
          soloSocket: socket,
        });
        return { ok: true };
      } catch (err) {
        setBusy(false);
        return {
          ok: false,
          code: err?.code,
          error: err?.message || 'Could not connect to server.',
        };
      }
    },
    [connected, nickname, outfit, socketRooms]
  );

  const joinRef = useRef(handleJoinRoom);
  joinRef.current = handleJoinRoom;

  // Seamless ?room= invite link auto-join on initial load (no raw Room Code input needed!)
  useEffect(() => {
    if (inviteHandledRef.current || session) return;
    const params = new URLSearchParams(window.location.search);
    const inviteId = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (inviteId.length < 4 || inviteId.length > 24) return;

    inviteHandledRef.current = true;

    (async () => {
      const dirRooms = await fetchDirectoryRooms();
      setDirectoryRooms(dirRooms);
      let liveRooms = dirRooms;
      if (!inviteId.includes('-') && !dirRooms.some((r) => r.id === inviteId) && (await waitForServer())) {
        const res = await emitWithAck('rooms:get');
        liveRooms = mergeRoomLists(res?.rooms || [], dirRooms);
      }

      const found = liveRooms.find((r) => r.id === inviteId);
      if (found?.isPrivate) {
        setPendingPasswordRoom(found);
        return;
      }

      const res = await joinRef.current({
        roomId: inviteId,
        password: '',
        source: found?.source || 'p2p',
      });

      if (res && !res.ok) {
        if (res.code === 'BAD_PASSWORD') {
          setPendingPasswordRoom({
            id: inviteId,
            name: found?.name || 'Private Server',
            isPrivate: true,
            source: found?.source || 'p2p',
            error: 'This invite link leads to a private server. Enter the password to join.',
          });
        } else {
          setBanner(res.error || 'The invited server is no longer online.');
          clearInviteQueryParam();
        }
      }
    })();
  }, [session]);

  const handleQuickJoin = useCallback(async () => {
    setBusy(true);
    const cleanNick = nickname.trim();

    // Check dedicated Socket.io quickJoin first if live and has open public rooms
    const hasOpenSocketRoom =
      connected && socketRooms.some((r) => !r.isPrivate && r.playerCount < r.maxPlayers);
    if (hasOpenSocketRoom) {
      const res = await emitWithAck('room:quickJoin', {
        nickname: cleanNick,
        outfit,
      });
      if (res?.ok) {
        setBusy(false);
        clearInviteQueryParam();
        setBanner('');
        setSession({
          selfId: res.selfId,
          snapshot: res.snapshot,
          chatHistory: res.chatHistory || [],
        });
        return res;
      }
    }

    // Fetch freshest directory rooms and pick the busiest open Public room
    const latestDir = await fetchDirectoryRooms();
    setDirectoryRooms(latestDir);
    const merged = mergeRoomLists(socketRooms, latestDir);
    const openPublic = merged
      .filter((r) => !r.isPrivate && (r.playerCount || 0) < (r.maxPlayers || 12))
      .sort((a, b) => (b.playerCount || 0) - (a.playerCount || 0));

    if (openPublic.length === 0) {
      setBusy(false);
      return {
        ok: false,
        error: 'No open public servers right now — create one on the left!',
      };
    }

    const best = openPublic[0];
    return handleJoinRoom({ roomId: best.id, password: '', source: best.source });
  }, [connected, handleJoinRoom, nickname, outfit, socketRooms]);

  const handleStartSolo = useCallback(() => {
    const cleanNick = nickname.trim().length >= 2 ? nickname.trim() : 'Courier';
    const soloSocket = new LocalSoloSocket({ nickname: cleanNick, outfit });
    setBanner('');
    setSession({
      selfId: soloSocket.id,
      snapshot: soloSocket.getSnapshot(),
      chatHistory: [
        {
          id: 'solo-welcome',
          system: true,
          text: 'Welcome to Solmar Nights 1986! Follow the golden Story beacon or press B for the Shop.',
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
    return <GameView session={session} connected={connected} onExitToMenu={handleExitToMenu} />;
  }

  return (
    <>
      <MainMenu
        connected={connected}
        rooms={rooms}
        nickname={nickname}
        setNickname={setNickname}
        outfit={outfit}
        setOutfit={setOutfit}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onQuickJoin={handleQuickJoin}
        onStartSolo={handleStartSolo}
        onRefreshRooms={handleRefreshRooms}
        onOpenFeedback={(tab = 'bug') => setFeedbackTab(tab)}
        pendingPasswordRoom={pendingPasswordRoom}
        onClearPendingPasswordRoom={() => setPendingPasswordRoom(null)}
        banner={banner}
        onDismissBanner={() => setBanner('')}
        busy={busy}
      />
      {feedbackTab && (
        <FeedbackModal
          nickname={nickname}
          initialTab={feedbackTab}
          onClose={() => setFeedbackTab(null)}
        />
      )}
    </>
  );
}
