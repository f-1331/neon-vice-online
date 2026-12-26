import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/GameEngine';
import { emitWithAck, getSocket } from '../net/socketClient';
import HUD from './HUD';
import ScoreboardModal from './ScoreboardModal';
import PauseModal from './PauseModal';

export default function GameView({ session, onExitToMenu }) {
  const mountRef = useRef(null);
  const engineRef = useRef(null);

  const [roomMeta, setRoomMeta] = useState(session.snapshot.room);
  const [players, setPlayers] = useState(session.snapshot.players);
  const [messages, setMessages] = useState(session.chatHistory || []);
  const [killFeed, setKillFeed] = useState([]);
  const [radarData, setRadarData] = useState(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [damageFlash, setDamageFlash] = useState(false);
  const [hitmarker, setHitmarker] = useState(null);
  const [wastedCountdown, setWastedCountdown] = useState(0);
  const [muted, setMuted] = useState(false);
  const [radioOn, setRadioOn] = useState(false);
  const [ping, setPing] = useState(25);

  const chatOpenRef = useRef(false);
  const pausedRef = useRef(false);
  useEffect(() => {
    chatOpenRef.current = chatOpen;
    pausedRef.current = paused;
    engineRef.current?.setInputEnabled(!chatOpen && !paused);
  }, [chatOpen, paused]);

  useEffect(() => {
    engineRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    engineRef.current?.setRadio(radioOn);
  }, [radioOn]);

  // Mount Three.js 3D Engine
  useEffect(() => {
    const socket = getSocket();
    const container = mountRef.current;
    if (!container) return;

    let hitTimer = null;

    const engine = new GameEngine({
      container,
      selfId: session.selfId,
      initialSnapshot: session.snapshot,
      socket,
      onPointerLockChange: (locked) => {
        setPointerLocked(locked);
        if (!locked && !chatOpenRef.current) {
          setPaused(true);
        }
      },
      onHudFrame: (frame) => {
        setRadarData(frame);
      },
      onHitmarker: (killed) => {
        setHitmarker(killed ? 'kill' : 'hit');
        clearTimeout(hitTimer);
        hitTimer = setTimeout(() => setHitmarker(null), 160);
      },
    });
    engineRef.current = engine;

    return () => {
      clearTimeout(hitTimer);
      engine.destroy();
      engineRef.current = null;
    };
  }, [session]);

  // Socket event listeners for active room
  useEffect(() => {
    const socket = getSocket();
    let flashTimer = null;
    let countdownInterval = null;

    const onState = (snapshot) => {
      engineRef.current?.applySnapshot(snapshot);
      setRoomMeta(snapshot.room);
      setPlayers(snapshot.players);
    };

    const onPlayerJoined = ({ room }) => {
      if (room) setRoomMeta(room);
    };

    const onPlayerLeft = ({ playerId, room }) => {
      engineRef.current?.removeRemotePlayer(playerId);
      if (room) setRoomMeta(room);
    };

    const onMetaUpdated = ({ room }) => {
      if (room) setRoomMeta(room);
    };

    const onChatMessage = (msg) => {
      setMessages((prev) => [...prev.slice(-49), msg]);
    };

    const onSystemChat = (msg) => {
      setMessages((prev) => [...prev.slice(-49), { ...msg, system: true }]);
    };

    const onCombatShot = (shotEvent) => {
      engineRef.current?.handleRemoteShot(shotEvent);
    };

    const onCombatHit = (hitInfo) => {
      if (hitInfo.victimId === session.selfId) {
        engineRef.current?.handleLocalHurt();
        setDamageFlash(true);
        clearTimeout(flashTimer);
        flashTimer = setTimeout(() => setDamageFlash(false), 260);
      }
    };

    const onCombatKill = (killInfo) => {
      setKillFeed((prev) => [...prev.slice(-4), killInfo]);
      setTimeout(() => {
        setKillFeed((prev) => prev.filter((item) => item.id !== killInfo.id));
      }, 6500);

      if (killInfo.victimId === session.selfId) {
        engineRef.current?.handleLocalEliminated();
        let secs = Math.ceil((killInfo.respawnMs || 3000) / 1000);
        setWastedCountdown(secs);
        clearInterval(countdownInterval);
        countdownInterval = setInterval(() => {
          secs -= 1;
          if (secs <= 0) {
            clearInterval(countdownInterval);
            setWastedCountdown(0);
          } else {
            setWastedCountdown(secs);
          }
        }, 1000);
      }
    };

    const onPlayerRespawned = ({ player }) => {
      if (player?.id === session.selfId) {
        clearInterval(countdownInterval);
        setWastedCountdown(0);
        engineRef.current?.handleLocalRespawn(player);
      }
    };

    const onKicked = ({ reason }) => {
      onExitToMenu(reason || 'You were kicked from the server.');
    };

    socket.on('room:state', onState);
    socket.on('room:playerJoined', onPlayerJoined);
    socket.on('room:playerLeft', onPlayerLeft);
    socket.on('room:metaUpdated', onMetaUpdated);
    socket.on('chat:message', onChatMessage);
    socket.on('chat:system', onSystemChat);
    socket.on('combat:shot', onCombatShot);
    socket.on('combat:hit', onCombatHit);
    socket.on('combat:kill', onCombatKill);
    socket.on('player:respawned', onPlayerRespawned);
    socket.on('room:kicked', onKicked);

    const pingInterval = setInterval(() => {
      const start = performance.now();
      socket.emit('ping:check', start, (echo) => {
        if (typeof echo === 'number') {
          setPing(Math.max(1, Math.round(performance.now() - echo)));
        }
      });
    }, 3000);

    return () => {
      clearTimeout(flashTimer);
      clearInterval(countdownInterval);
      clearInterval(pingInterval);
      socket.off('room:state', onState);
      socket.off('room:playerJoined', onPlayerJoined);
      socket.off('room:playerLeft', onPlayerLeft);
      socket.off('room:metaUpdated', onMetaUpdated);
      socket.off('chat:message', onChatMessage);
      socket.off('chat:system', onSystemChat);
      socket.off('combat:shot', onCombatShot);
      socket.off('combat:hit', onCombatHit);
      socket.off('combat:kill', onCombatKill);
      socket.off('player:respawned', onPlayerRespawned);
      socket.off('room:kicked', onKicked);
    };
  }, [onExitToMenu, session.selfId]);

  // Keyboard shortcuts: T (chat), Tab (scoreboard), M (mute), ESC (pause)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        if (!chatOpenRef.current) setScoreboardOpen(true);
        return;
      }

      if (e.code === 'KeyT' && !chatOpenRef.current && !pausedRef.current) {
        e.preventDefault();
        chatOpenRef.current = true;
        setChatOpen(true);
        engineRef.current?.exitPointerLock();
        return;
      }

      if (e.code === 'KeyM' && !chatOpenRef.current && !pausedRef.current && !e.repeat) {
        setMuted((prev) => !prev);
        return;
      }

      if (e.code === 'KeyJ' && !chatOpenRef.current && !pausedRef.current && !e.repeat) {
        setRadioOn((prev) => !prev);
        return;
      }

      if (e.code === 'Escape' && !chatOpenRef.current) {
        if (!document.pointerLockElement) {
          setPaused((prev) => !prev);
        }
      }
    };

    const onKeyUp = (e) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setScoreboardOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleResume = () => {
    setPaused(false);
    engineRef.current?.requestPointerLock();
  };

  const handleCloseChat = () => {
    chatOpenRef.current = false;
    setChatOpen(false);
    engineRef.current?.requestPointerLock();
  };

  const handleSendChat = async (text) => {
    await emitWithAck('chat:send', { text });
  };

  const handleKickPlayer = async (targetId) => {
    await emitWithAck('room:kick', { targetId });
  };

  const handleUpdateSettings = async (settings) => {
    return emitWithAck('room:updateSettings', settings);
  };

  const handleLeaveRoom = async () => {
    await emitWithAck('room:leave');
    onExitToMenu('');
  };

  const selfPlayer = players.find((p) => p.id === session.selfId);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090616]">
      <div
        ref={mountRef}
        onClick={() => {
          if (!paused && !chatOpen && !pointerLocked) {
            engineRef.current?.requestPointerLock();
          }
        }}
        className="w-full h-full cursor-crosshair"
      />

      <HUD
        roomMeta={roomMeta}
        selfPlayer={selfPlayer}
        ping={ping}
        radarData={radarData}
        messages={messages}
        killFeed={killFeed}
        chatOpen={chatOpen}
        onCloseChat={handleCloseChat}
        onSendChat={handleSendChat}
        pointerLocked={pointerLocked}
        paused={paused}
        onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
        damageFlash={damageFlash}
        hitmarker={hitmarker}
        wastedCountdown={wastedCountdown}
        muted={muted}
        onToggleMute={() => setMuted((prev) => !prev)}
        radioOn={radioOn}
        onToggleRadio={() => setRadioOn((prev) => !prev)}
      />

      {scoreboardOpen && !paused && (
        <ScoreboardModal
          roomMeta={roomMeta}
          players={players}
          selfId={session.selfId}
          onKickPlayer={handleKickPlayer}
        />
      )}

      {paused && (
        <PauseModal
          roomMeta={roomMeta}
          players={players}
          selfId={session.selfId}
          onResume={handleResume}
          onLeaveRoom={handleLeaveRoom}
          onKickPlayer={handleKickPlayer}
          onUpdateSettings={handleUpdateSettings}
        />
      )}
    </div>
  );
}
