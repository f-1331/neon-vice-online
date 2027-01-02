import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/GameEngine';
import { RADIO_STATIONS } from '../game/SoundFX';
import { loadSaveData, resetSaveData } from '../net/SaveManager';
import { getSocket } from '../net/socketClient';
import HUD from './HUD';
import ScoreboardModal from './ScoreboardModal';
import PauseModal from './PauseModal';
import ShopModal from './ShopModal';
import MapModal from './MapModal';
import StoryModal from './StoryModal';
import CasinoModal from './CasinoModal';
import FeedbackModal from './FeedbackModal';
import { getDistrictAt } from '../config/worldData';
import { STORY_CHAPTERS } from '../config/storyMissions';

const AUDIO_KEY = 'solmar-audio';
const loadAudioPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem(AUDIO_KEY)) || {};
  } catch {
    return {};
  }
};
const saveAudioPrefs = (patch) => {
  try {
    localStorage.setItem(AUDIO_KEY, JSON.stringify({ ...loadAudioPrefs(), ...patch }));
  } catch {
    // storage blocked: the settings last for this visit only
  }
};

export default function GameView({ session, connected, onExitToMenu }) {
  const mountRef = useRef(null);
  const engineRef = useRef(null);
  const activeSocket = session.soloSocket || getSocket();

  const [roomMeta, setRoomMeta] = useState(session.snapshot.room);
  const [players, setPlayers] = useState(session.snapshot.players);
  const [messages, setMessages] = useState(session.chatHistory || []);
  const [killFeed, setKillFeed] = useState([]);
  const [storyDialogue, setStoryDialogue] = useState(null);
  const [toastText, setToastText] = useState('');
  const [radarData, setRadarData] = useState(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [casinoOpen, setCasinoOpen] = useState(false);
  const [casinoName, setCasinoName] = useState('Starlight Ocean Casino');
  const [feedbackTab, setFeedbackTab] = useState(null);
  const [customWaypoint, setCustomWaypoint] = useState(null);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [damageFlash, setDamageFlash] = useState(false);
  const [hitmarker, setHitmarker] = useState(null);
  const [wastedState, setWastedState] = useState({ seconds: 0, busted: false });
  const [cinematicBanner, setCinematicBanner] = useState(null);
  const [audioPrefs] = useState(loadAudioPrefs);
  const savedStation = RADIO_STATIONS[audioPrefs.station] ? audioPrefs.station : null;
  const [muted, setMuted] = useState(Boolean(audioPrefs.muted));
  const [volume, setVolume] = useState(Number.isFinite(audioPrefs.volume) ? audioPrefs.volume : 1);
  const [radioIdx, setRadioIdx] = useState(savedStation ?? 0);
  const [radioBanner, setRadioBanner] = useState(null);
  const [graphics, setGraphics] = useState(() => loadSaveData().graphics || 'balanced');
  const [ownedProperties, setOwnedProperties] = useState(() => loadSaveData().ownedProperties || []);
  const [shopInitialTab, setShopInitialTab] = useState('ammu');
  const [activeDealership, setActiveDealership] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ping, setPing] = useState(session.soloSocket ? 1 : 25);

  const chatOpenRef = useRef(false);
  const pausedRef = useRef(false);
  const shopOpenRef = useRef(false);
  const mapOpenRef = useRef(false);
  const storyOpenRef = useRef(false);
  const casinoOpenRef = useRef(false);
  const modalClosedAtRef = useRef(0);
  const radioBannerTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const cinematicBannerTimerRef = useRef(null);
  const radioInitializedRef = useRef(false);
  const radioIdxRef = useRef(radioIdx);
  const mutedRef = useRef(muted);
  const volumeRef = useRef(volume);
  const feedbackOpenRef = useRef(false);
  const wasDrivingRef = useRef(false);
  // A remembered choice, Off included, is never auto-tuned over
  const autoTunedOnceRef = useRef(savedStation !== null);

  const showToast = (text) => {
    setToastText(text);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastText(''), 3200);
  };

  const showRadioBanner = (station) => {
    if (!station) return;
    setRadioBanner(station);
    clearTimeout(radioBannerTimerRef.current);
    radioBannerTimerRef.current = setTimeout(() => {
      setRadioBanner(null);
    }, 3200);
  };

  const showCinematicBanner = (banner, durationMs) => {
    setCinematicBanner(banner);
    clearTimeout(cinematicBannerTimerRef.current);
    cinematicBannerTimerRef.current = setTimeout(() => {
      setCinematicBanner(null);
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      clearTimeout(radioBannerTimerRef.current);
      clearTimeout(toastTimerRef.current);
      clearTimeout(cinematicBannerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    chatOpenRef.current = chatOpen;
    pausedRef.current = paused;
    shopOpenRef.current = shopOpen;
    mapOpenRef.current = mapOpen;
    storyOpenRef.current = storyOpen;
    casinoOpenRef.current = casinoOpen;
    feedbackOpenRef.current = Boolean(feedbackTab);
    const anyModal = chatOpen || paused || shopOpen || mapOpen || storyOpen || casinoOpen || Boolean(feedbackTab);
    engineRef.current?.setPaused?.(anyModal);
    engineRef.current?.setInputEnabled?.(!anyModal);
  }, [chatOpen, paused, shopOpen, mapOpen, storyOpen, casinoOpen, feedbackTab]);

  useEffect(() => {
    mutedRef.current = muted;
    engineRef.current?.setMuted(muted);
    saveAudioPrefs({ muted });
  }, [muted]);

  useEffect(() => {
    volumeRef.current = volume;
    engineRef.current?.sfx?.setVolume(volume);
    saveAudioPrefs({ volume });
  }, [volume]);

  useEffect(() => {
    radioIdxRef.current = radioIdx;
    if (radioIdx !== 0) autoTunedOnceRef.current = true;
    if (autoTunedOnceRef.current) saveAudioPrefs({ station: radioIdx });
    const station = engineRef.current?.setRadioStation(radioIdx) || RADIO_STATIONS[radioIdx];
    if (!radioInitializedRef.current) {
      radioInitializedRef.current = true;
      return;
    }
    if (station) {
      showRadioBanner(station);
    }
  }, [radioIdx]);

  useEffect(() => {
    engineRef.current?.setGraphicsQuality(graphics);
  }, [graphics]);

  // A window takes the keyboard as it opens, so Tab and Enter work in it at once
  useEffect(() => {
    if (paused || shopOpen || mapOpen || storyOpen || casinoOpen || feedbackTab) document.querySelector('[role="dialog"]')?.focus();
  }, [paused, shopOpen, mapOpen, storyOpen, casinoOpen, feedbackTab]);

  const emitRoomAck = (event, payload = {}) =>
    new Promise((resolve) => {
      activeSocket.emit(event, payload, (res) => resolve(res || { ok: false }));
    });

  // Mount Three.js 3D Engine
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let hitTimer = null;
    let dialogueTimer = null;

    setLoading(true);
    // Yield once so the loading screen paints before the heavy world build
    let engine = null;
    const startTimer = setTimeout(() => {
    engine = new GameEngine({
      container,
      onReady: () => setLoading(false),
      onCardLost: (forGood) => setLoading(forGood ? 'Your graphics card stopped answering. Reload the page to play on.' : true),
      selfId: session.selfId,
      initialSnapshot: session.snapshot,
      socket: activeSocket,
      onCycleRadio: () => setRadioIdx((p) => (p % (RADIO_STATIONS.length - 1)) + 1),
      onPointerLockChange: (locked) => {
        if (
          locked &&
          (chatOpenRef.current ||
            shopOpenRef.current ||
            mapOpenRef.current ||
            storyOpenRef.current ||
            casinoOpenRef.current ||
            pausedRef.current)
        ) {
          engineRef.current?.exitPointerLock();
          return;
        }
        setPointerLocked(locked);
        if (
          !locked &&
          !chatOpenRef.current &&
          !shopOpenRef.current &&
          !mapOpenRef.current &&
          !storyOpenRef.current &&
          !casinoOpenRef.current &&
          performance.now() - modalClosedAtRef.current > 350
        ) {
          setPaused(true);
        }
      },
      onHudFrame: (frame) => {
        setRadarData(frame);
        if (frame?.graphicsQuality) {
          setGraphics((prev) => (prev === frame.graphicsQuality ? prev : frame.graphicsQuality));
        }
        const nowDriving = Boolean(frame?.driving);
        if (!wasDrivingRef.current && nowDriving) {
          if (!autoTunedOnceRef.current && radioIdxRef.current === 0 && !mutedRef.current && RADIO_STATIONS.length > 1) {
            autoTunedOnceRef.current = true;
            setRadioIdx(1);
          } else {
            autoTunedOnceRef.current = true;
            engineRef.current?.setRadioStation(radioIdxRef.current);
            showRadioBanner(RADIO_STATIONS[radioIdxRef.current] || RADIO_STATIONS[0]);
          }
        } else if (wasDrivingRef.current && !nowDriving) {
          // The car radio stays in the car; J and the jukebox still play on foot
          engineRef.current?.setRadioStation(0);
        }
        wasDrivingRef.current = nowDriving;
        if (Array.isArray(frame?.ownedProperties)) {
          setOwnedProperties((prev) => {
            if (
              prev.length === frame.ownedProperties.length &&
              prev.every((id, idx) => id === frame.ownedProperties[idx])
            ) {
              return prev;
            }
            return frame.ownedProperties;
          });
        }
        setCustomWaypoint((prev) => {
          const next = frame.customWaypoint || null;
          if (prev === next) return prev;
          if (prev && next && prev.x === next.x && prev.z === next.z && prev.label === next.label) {
            return prev;
          }
          return next;
        });
      },
      onHitmarker: (killed) => {
        setHitmarker(killed ? 'kill' : 'hit');
        clearTimeout(hitTimer);
        hitTimer = setTimeout(() => setHitmarker(null), 160);
      },
      onStoryEvent: (ev) => {
        setStoryDialogue(ev);
        clearTimeout(dialogueTimer);
        dialogueTimer = setTimeout(() => setStoryDialogue(null), 8500);

        if (
          ev?.type === 'completed' ||
          ev?.type === 'all_completed' ||
          ev?.type === 'campaign_completed' ||
          ev?.completedAll
        ) {
          const rewardAmt = Number(ev.reward ?? ev.rewardCash ?? 0);
          const chapterTitle = ev.title || ev.chapter?.title || 'SIGNAL BOOSTED';
          const isFinale =
            ev?.type === 'all_completed' ||
            ev?.type === 'campaign_completed' ||
            ev?.completedAll ||
            (ev?.chapter?.number && ev.chapter.number === STORY_CHAPTERS.length);
          showCinematicBanner(
            {
              type: 'mission_passed',
              title: 'JOB DONE!',
              subtitle: isFinale ? `${chapterTitle} • SOLMAR IS YOURS!` : chapterTitle,
              reward: rewardAmt > 0 ? `+$${rewardAmt.toLocaleString('en-US')}` : 'SIGNAL BOOSTED',
            },
            4200
          );
          engineRef.current?.sfx?.playMissionPassed?.();
        }
      },
      onToast: (text) => {
        showToast(text);
      },
      onOpenShop: (tab = 'ammu', dealership = null) => {
        mapOpenRef.current = false;
        storyOpenRef.current = false;
        casinoOpenRef.current = false;
        shopOpenRef.current = true;
        setMapOpen(false);
        setStoryOpen(false);
        setCasinoOpen(false);
        setShopInitialTab(typeof tab === 'string' ? tab : 'ammu');
        setActiveDealership(dealership || null);
        setShopOpen(true);
        engineRef.current?.setPaused?.(true);
        engineRef.current?.exitPointerLock();
      },
      onOpenCasino: (casino) => {
        mapOpenRef.current = false;
        storyOpenRef.current = false;
        shopOpenRef.current = false;
        casinoOpenRef.current = true;
        setMapOpen(false);
        setStoryOpen(false);
        setShopOpen(false);
        setCasinoName(casino?.name || 'Starlight Ocean Casino');
        setCasinoOpen(true);
        engineRef.current?.setPaused?.(true);
        engineRef.current?.exitPointerLock();
      },
    });
    engineRef.current = engine;
    // The constructor takes no banner callback, so the side-job banner was never shown
    engine.onCinematicBanner = (banner) => showCinematicBanner(banner, 4200);
    engine.sfx?.setVolume(volumeRef.current);
    engine.setMuted(mutedRef.current);
    }, 60);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(hitTimer);
      clearTimeout(dialogueTimer);
      engine?.destroy();
      engineRef.current = null;
    };
  }, [session, activeSocket]);

  // Socket event listeners
  useEffect(() => {
    let flashTimer = null;
    let countdownInterval = null;
    let lastPanelAt = 0;

    const onState = (snapshot) => {
      engineRef.current?.applySnapshot(snapshot);
      // The 3D engine needs all 20 updates a second; the React panels only need a few
      const now = performance.now();
      if (now - lastPanelAt < 200) return;
      lastPanelAt = now;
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

    const onChatMessage = (msg) => setMessages((prev) => [...prev.slice(-49), msg]);
    const onSystemChat = (msg) => {
      const sysEntry = { ...msg, system: true };
      // Only the host's own /clear carries this: no text or nickname can wipe the chat
      if (msg?.clear === true) {
        setMessages([sysEntry]);
      } else {
        setMessages((prev) => [...prev.slice(-49), sysEntry]);
      }
    };
    const onCombatShot = (shotEvent) => engineRef.current?.handleRemoteShot(shotEvent);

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

      if (killInfo.bountyClaimed > 0) {
        showToast(`🏆 ${killInfo.killerName} claimed a $${killInfo.bountyClaimed} Solmar Bounty!`);
      }

      if (killInfo?.victimId === session.selfId) {
        engineRef.current?.handleLocalEliminated();
        if (killInfo?.busted) {
          showCinematicBanner(
            {
              type: 'busted',
              title: 'ARRESTED',
              subtitle: 'Released from Flamingo Row SPD • Respawning in 3s...',
              reward: null,
            },
            3100
          );
          engineRef.current?.sfx?.playBusted?.();
        } else {
          showCinematicBanner(
            {
              type: 'wasted',
              title: 'KNOCKED OUT',
              subtitle: 'Treated at Ocean View Medical Center • Respawning in 3s...',
              reward: null,
            },
            3100
          );
          engineRef.current?.sfx?.playWasted?.();
        }
        let secs = Math.ceil((killInfo.respawnMs || 3000) / 1000);
        setWastedState({ seconds: secs, busted: Boolean(killInfo.busted) });
        clearInterval(countdownInterval);
        countdownInterval = setInterval(() => {
          secs -= 1;
          if (secs <= 0) {
            clearInterval(countdownInterval);
            setWastedState({ seconds: 0, busted: false });
          } else {
            setWastedState((prev) => ({ ...prev, seconds: secs }));
          }
        }, 1000);
      }
    };

    const onPlayerRespawned = ({ player }) => {
      if (player?.id === session.selfId) {
        clearInterval(countdownInterval);
        setWastedState({ seconds: 0, busted: false });
        engineRef.current?.handleLocalRespawn(player);
      }
    };

    const onVehicleDamaged = (info) => {
      if (info?.destroyed) {
        engineRef.current?.handleVehicleExplosion?.(info);
        if (info.ejectedPlayerId === session.selfId) {
          showToast('💥 Vehicle exploded! Respawning at Ocean Drive in 8s...');
        }
      }
    };

    const onKicked = ({ reason }) => onExitToMenu(reason || 'You were kicked from the server.');

    const onStorySynced = (ev) => {
      engineRef.current?.syncCoopStoryIndex?.(ev);
    };

    activeSocket.on('room:state', onState);
    activeSocket.on('room:playerJoined', onPlayerJoined);
    activeSocket.on('room:playerLeft', onPlayerLeft);
    activeSocket.on('room:metaUpdated', onMetaUpdated);
    activeSocket.on('chat:message', onChatMessage);
    activeSocket.on('chat:system', onSystemChat);
    activeSocket.on('combat:shot', onCombatShot);
    activeSocket.on('combat:hit', onCombatHit);
    activeSocket.on('combat:kill', onCombatKill);
    activeSocket.on('vehicle:damaged', onVehicleDamaged);
    activeSocket.on('player:respawned', onPlayerRespawned);
    activeSocket.on('room:kicked', onKicked);
    activeSocket.on('story:synced', onStorySynced);

    const pingInterval = setInterval(() => {
      const start = performance.now();
      activeSocket.emit('ping:check', start, (echo) => {
        if (typeof echo === 'number') {
          setPing(Math.max(1, Math.round(performance.now() - echo)));
        }
      });
    }, 3000);

    return () => {
      clearTimeout(flashTimer);
      clearInterval(countdownInterval);
      clearInterval(pingInterval);
      activeSocket.off('room:state', onState);
      activeSocket.off('room:playerJoined', onPlayerJoined);
      activeSocket.off('room:playerLeft', onPlayerLeft);
      activeSocket.off('room:metaUpdated', onMetaUpdated);
      activeSocket.off('chat:message', onChatMessage);
      activeSocket.off('chat:system', onSystemChat);
      activeSocket.off('combat:shot', onCombatShot);
      activeSocket.off('combat:hit', onCombatHit);
      activeSocket.off('combat:kill', onCombatKill);
      activeSocket.off('vehicle:damaged', onVehicleDamaged);
      activeSocket.off('player:respawned', onPlayerRespawned);
      activeSocket.off('room:kicked', onKicked);
      activeSocket.off('story:synced', onStorySynced);
    };
  }, [activeSocket, onExitToMenu, session.selfId]);

  // Global shortcuts: T (chat), M (map), Q (story), B (shop), Tab (scoreboard), N (mute), J (radio), ESC (close modal / pause)
  useEffect(() => {
    const onKeyDown = (e) => {
      // The feedback form owns the keyboard, Escape included
      if (feedbackOpenRef.current) return;

      if (e.code === 'Tab') {
        // In an open window Tab moves between its buttons
        if (pausedRef.current || shopOpenRef.current || mapOpenRef.current || storyOpenRef.current || casinoOpenRef.current) return;
        e.preventDefault();
        if (
          !chatOpenRef.current &&
          !shopOpenRef.current &&
          !mapOpenRef.current &&
          !storyOpenRef.current
        ) {
          setScoreboardOpen(true);
        }
        return;
      }

      if (
        e.code === 'KeyT' &&
        !chatOpenRef.current &&
        !pausedRef.current &&
        !shopOpenRef.current &&
        !mapOpenRef.current &&
        !storyOpenRef.current
      ) {
        e.preventDefault();
        chatOpenRef.current = true;
        setChatOpen(true);
        engineRef.current?.exitPointerLock();
        return;
      }

      if (e.code === 'KeyM' && !chatOpenRef.current && !pausedRef.current && !e.repeat) {
        e.preventDefault();
        const next = !mapOpenRef.current;
        mapOpenRef.current = next;
        setMapOpen(next);
        if (next) {
          shopOpenRef.current = false;
          storyOpenRef.current = false;
          setShopOpen(false);
          setStoryOpen(false);
          engineRef.current?.setPaused?.(true);
          engineRef.current?.exitPointerLock();
        } else {
          engineRef.current?.setPaused?.(false);
          engineRef.current?.requestPointerLock();
        }
        return;
      }

      if (e.code === 'KeyQ' && !chatOpenRef.current && !pausedRef.current && !e.repeat) {
        e.preventDefault();
        const next = !storyOpenRef.current;
        storyOpenRef.current = next;
        setStoryOpen(next);
        if (next) {
          shopOpenRef.current = false;
          mapOpenRef.current = false;
          setShopOpen(false);
          setMapOpen(false);
          engineRef.current?.setPaused?.(true);
          engineRef.current?.exitPointerLock();
        } else {
          engineRef.current?.setPaused?.(false);
          engineRef.current?.requestPointerLock();
        }
        return;
      }

      if (e.code === 'KeyB' && !chatOpenRef.current && !pausedRef.current && !e.repeat) {
        e.preventDefault();
        const next = !shopOpenRef.current;
        shopOpenRef.current = next;
        setShopOpen(next);
        if (next) {
          mapOpenRef.current = false;
          storyOpenRef.current = false;
          setMapOpen(false);
          setStoryOpen(false);
          engineRef.current?.setPaused?.(true);
          engineRef.current?.exitPointerLock();
        } else {
          engineRef.current?.setPaused?.(false);
          engineRef.current?.requestPointerLock();
        }
        return;
      }

      if (e.code === 'KeyN' && !chatOpenRef.current && !pausedRef.current && !e.repeat) {
        setMuted((prev) => !prev);
        return;
      }

      if (e.code === 'KeyJ' && !chatOpenRef.current && !pausedRef.current && !e.repeat) {
        setRadioIdx((prev) => (prev + 1) % RADIO_STATIONS.length);
        return;
      }

      if (e.code === 'Escape' && !chatOpenRef.current) {
        if (mapOpenRef.current) {
          e.preventDefault();
          e.stopPropagation();
          modalClosedAtRef.current = performance.now();
          mapOpenRef.current = false;
          setMapOpen(false);
          engineRef.current?.setPaused?.(false);
          return;
        }
        if (storyOpenRef.current) {
          e.preventDefault();
          e.stopPropagation();
          modalClosedAtRef.current = performance.now();
          storyOpenRef.current = false;
          setStoryOpen(false);
          engineRef.current?.setPaused?.(false);
          return;
        }
        if (shopOpenRef.current) {
          e.preventDefault();
          e.stopPropagation();
          modalClosedAtRef.current = performance.now();
          shopOpenRef.current = false;
          setShopOpen(false);
          engineRef.current?.setPaused?.(false);
          return;
        }
        if (casinoOpenRef.current) {
          e.preventDefault();
          e.stopPropagation();
          modalClosedAtRef.current = performance.now();
          casinoOpenRef.current = false;
          setCasinoOpen(false);
          engineRef.current?.setPaused?.(false);
          return;
        }
        if (!document.pointerLockElement && performance.now() - modalClosedAtRef.current > 200) {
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

  const handleCloseShop = () => {
    shopOpenRef.current = false;
    setShopOpen(false);
    engineRef.current?.setPaused?.(false);
    engineRef.current?.requestPointerLock();
  };

  const handleCloseCasino = () => {
    casinoOpenRef.current = false;
    setCasinoOpen(false);
    engineRef.current?.setPaused?.(false);
    engineRef.current?.requestPointerLock();
  };

  const handleCasinoBet = async (payload) => {
    const res = await emitRoomAck('casino:bet', payload);
    if (res?.ok && res.won) {
      engineRef.current?.sfx?.playMissionChime?.();
      engineRef.current?.notifyCasinoWin?.();
    }
    return res;
  };

  const handleCustomizeVehicle = async (payload) => {
    const res = await emitRoomAck('vehicle:customize', payload);
    if (res?.ok) {
      engineRef.current?.sfx?.playMissionChime?.();
      showToast(`🔧 Solmar Customs upgrade installed! (-$${res.cost || 0})`);
    }
    return res;
  };

  const handleOpenMap = () => {
    pausedRef.current = false;
    shopOpenRef.current = false;
    storyOpenRef.current = false;
    mapOpenRef.current = true;
    setPaused(false);
    setShopOpen(false);
    setStoryOpen(false);
    setMapOpen(true);
    engineRef.current?.setPaused?.(true);
    engineRef.current?.exitPointerLock();
  };

  const handleCloseMap = () => {
    mapOpenRef.current = false;
    setMapOpen(false);
    engineRef.current?.setPaused?.(false);
    engineRef.current?.requestPointerLock();
  };

  const handleOpenStory = () => {
    pausedRef.current = false;
    shopOpenRef.current = false;
    mapOpenRef.current = false;
    storyOpenRef.current = true;
    setPaused(false);
    setShopOpen(false);
    setMapOpen(false);
    setStoryOpen(true);
    engineRef.current?.setPaused?.(true);
    engineRef.current?.exitPointerLock();
  };

  const handleCloseStory = () => {
    storyOpenRef.current = false;
    setStoryOpen(false);
    engineRef.current?.setPaused?.(false);
    engineRef.current?.requestPointerLock();
  };

  const handleSetWaypoint = (wp) => {
    setCustomWaypoint(wp);
    engineRef.current?.setCustomWaypoint?.(wp);
  };

  const handleTeleportLandmark = (wp) => {
    engineRef.current?.teleportToPoint?.(wp);
  };

  const handleSelectChapter = (idx) => {
    engineRef.current?.selectStoryChapter?.(idx);
  };

  const handleReplayIntro = () => {
    engineRef.current?.replayIntro?.();
  };

  const handleSkipIntro = () => {
    engineRef.current?.skipIntro?.();
  };

  const handleBuyItem = async (itemId) => {
    const res = await emitRoomAck('shop:buy', { itemId });
    if (res?.ok && itemId === 'nitro') {
      engineRef.current?.refillNitro?.();
    }
    if (res?.ok && itemId === 'pistol_ammo') {
      engineRef.current?.addPistolAmmo?.();
    }
    if (res?.ok && itemId === 'ammo') {
      engineRef.current?.refillAllAmmo?.();
    }
    if (res?.ok && (itemId === 'energy_drink' || res.buff === 'energy_drink')) {
      engineRef.current?.activateEnergyDrink?.(res.durationSec || 45);
    }
    if (res?.ok && (itemId === 'bodyguard_pager' || res.summonBodyguard)) {
      engineRef.current?.summonBodyguard?.(res.durationSec || 90);
    }
    return res;
  };

  const handleEquipOutfit = (outfitId) => {
    if (!outfitId) return;
    engineRef.current?.equipOutfit?.(outfitId);
  };

  const handleEquipAppearance = (opts) => {
    if (!opts) return;
    engineRef.current?.equipAppearance?.(opts);
  };

  const handleOpenFeedback = (tab = 'bug') => {
    pausedRef.current = false;
    shopOpenRef.current = false;
    mapOpenRef.current = false;
    storyOpenRef.current = false;
    casinoOpenRef.current = false;
    setPaused(false);
    setShopOpen(false);
    setMapOpen(false);
    setStoryOpen(false);
    setCasinoOpen(false);
    setFeedbackTab(tab);
    engineRef.current?.setPaused?.(true);
    engineRef.current?.exitPointerLock();
  };

  const handleCloseFeedback = () => {
    setFeedbackTab(null);
    engineRef.current?.setPaused?.(false);
    engineRef.current?.requestPointerLock();
  };

  const handleBuyProperty = async (propId) => {
    const res = await engineRef.current?.buyProperty?.(propId);
    if (res?.ok) {
      if (Array.isArray(res.ownedProperties)) {
        setOwnedProperties(res.ownedProperties);
      } else {
        setOwnedProperties((prev) => (prev.includes(propId) ? prev : [...prev, propId]));
      }
    }
    return res || { ok: false, error: 'Property purchase unavailable.' };
  };

  const handleBuyVipVehicle = async (vipId) => {
    const res = await engineRef.current?.buyVipVehicle?.(vipId);
    return res || { ok: false, error: 'VIP vehicle delivery unavailable.' };
  };

  const handleLeaveRoom = async () => {
    await emitRoomAck('room:leave');
    onExitToMenu('');
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleCycleGraphics = () => {
    setGraphics((prev) => {
      const order = ['low', 'balanced', 'high'];
      const idx = order.indexOf(prev);
      const next = order[(idx + 1) % order.length];
      const label =
        next === 'low'
          ? 'Low (Fast)'
          : next === 'high'
          ? 'High (Bloom)'
          : 'Balanced (60 FPS)';
      showToast(`Graphics Quality: ${label}`);
      return next;
    });
  };

  const selfPlayer = players.find((p) => p.id === session.selfId);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090616]">
      <div
        ref={mountRef}
        onClick={() => {
          if (
            !paused &&
            !chatOpen &&
            !shopOpen &&
            !mapOpen &&
            !storyOpen &&
            !casinoOpen &&
            !feedbackTab &&
            !pointerLocked &&
            !radarData?.introActive
          ) {
            engineRef.current?.requestPointerLock();
          }
        }}
        className="w-full h-full cursor-crosshair"
      />

      {loading && (
        <div role="status" className="absolute inset-0 z-50 flex items-center justify-center bg-[#090616] text-white font-display uppercase tracking-widest">
          {loading === true ? 'Loading the city…' : loading}
        </div>
      )}
      {!session.soloSocket && !connected && (
        <div role="status" className="absolute top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-black/80 text-white text-sm">
          Connection lost — reconnecting…
        </div>
      )}

      <HUD
        roomMeta={roomMeta}
        selfPlayer={selfPlayer}
        ping={ping}
        radarData={radarData}
        customWaypoint={customWaypoint}
        messages={messages}
        killFeed={killFeed}
        storyDialogue={storyDialogue}
        toastText={toastText}
        chatOpen={chatOpen}
        onCloseChat={handleCloseChat}
        onSendChat={(text) => emitRoomAck('chat:send', { text })}
        pointerLocked={pointerLocked}
        paused={paused || casinoOpen || Boolean(feedbackTab)}
        shopOpen={shopOpen}
        mapOpen={mapOpen}
        storyOpen={storyOpen}
        onOpenShop={() => {
          mapOpenRef.current = false;
          storyOpenRef.current = false;
          shopOpenRef.current = true;
          setMapOpen(false);
          setStoryOpen(false);
          setShopInitialTab('ammu');
          setActiveDealership(null);
          setShopOpen(true);
          engineRef.current?.setPaused?.(true);
          engineRef.current?.exitPointerLock();
        }}
        onOpenMap={handleOpenMap}
        onOpenStory={handleOpenStory}
        onOpenFeedback={handleOpenFeedback}
        onClearWaypoint={() => handleSetWaypoint(null)}
        onSkipIntro={handleSkipIntro}
        onSkipCutscene={() => engineRef.current?.skipCutscene?.()}
        onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
        damageFlash={damageFlash}
        hitmarker={hitmarker}
        wastedState={wastedState}
        cinematicBanner={cinematicBanner}
        muted={muted}
        onToggleMute={() => setMuted((prev) => !prev)}
        radioStation={RADIO_STATIONS[radioIdx]}
        radioBanner={radioBanner}
        onCycleRadio={() => setRadioIdx((prev) => (prev + 1) % RADIO_STATIONS.length)}
        onAtmosphereHint={() => showToast('Atmosphere [L] — Press L to cycle Day / Sunset / Night')}
        onToggleFullscreen={handleToggleFullscreen}
        graphics={graphics}
        onCycleGraphics={handleCycleGraphics}
      />

      {mapOpen && !paused && (
        <MapModal
          radarData={radarData}
          ownedProperties={ownedProperties}
          customWaypoint={customWaypoint}
          onSetWaypoint={handleSetWaypoint}
          onTeleportLandmark={handleTeleportLandmark}
          onClose={handleCloseMap}
        />
      )}

      {storyOpen && !paused && (
        <StoryModal
          cash={selfPlayer?.cash ?? 0}
          currentChapterIndex={radarData?.storyIndex ?? 0}
          storyCompletedAll={Boolean(radarData?.storyCompletedAll)}
          completedChapters={radarData?.completedChapters || []}
          discoveredEggIds={radarData?.secrets?.ids}
          onSelectChapter={handleSelectChapter}
          onOpenMap={handleOpenMap}
          onReplayIntro={handleReplayIntro}
          onActivateCheat={(code) => engineRef.current?.activateCheat?.(code)}
          onClose={handleCloseStory}
        />
      )}

      {shopOpen && !paused && (
        <ShopModal
          cash={selfPlayer?.cash ?? 0}
          health={selfPlayer?.health ?? 100}
          armor={selfPlayer?.armor ?? 0}
          wantedStars={selfPlayer?.wantedStars ?? 0}
          ownedProperties={ownedProperties}
          ownedWeapons={selfPlayer?.ownedWeapons || radarData?.ownedWeapons || ['fists']}
          ownedOutfits={selfPlayer?.ownedOutfits || radarData?.ownedOutfits || ['tommy-hawaiian']}
          currentOutfit={selfPlayer?.outfit || radarData?.appearance?.outfit || 'tommy-hawaiian'}
          hairStyle={selfPlayer?.hairStyle || radarData?.appearance?.hairStyle || 'pompadour'}
          hairColor={selfPlayer?.hairColor || radarData?.appearance?.hairColor || '#1c1512'}
          accessory={selfPlayer?.accessory || radarData?.appearance?.accessory || 'aviators'}
          ownedHairStyles={selfPlayer?.ownedHairStyles || radarData?.ownedHairStyles || ['pompadour']}
          ownedAccessories={selfPlayer?.ownedAccessories || radarData?.ownedAccessories || ['aviators', 'none']}
          ownedPerks={selfPlayer?.ownedPerks || radarData?.ownedPerks || []}
          activeVehicle={radarData?.driving || null}
          initialTab={shopInitialTab}
          dealershipName={activeDealership?.name || null}
          onBuy={handleBuyItem}
          onBuyProperty={handleBuyProperty}
          onBuyVipVehicle={handleBuyVipVehicle}
          onBuyDealershipVehicle={(model, color) =>
            engineRef.current?.buyDealershipVehicle?.(model, color, activeDealership?.id)
          }
          onCustomizeVehicle={handleCustomizeVehicle}
          onEquipOutfit={handleEquipOutfit}
          onEquipAppearance={handleEquipAppearance}
          onClose={handleCloseShop}
        />
      )}

      {casinoOpen && !paused && (
        <CasinoModal
          cash={selfPlayer?.cash ?? 0}
          casinoName={casinoName}
          onCasinoBet={handleCasinoBet}
          onSound={{
            spin: () => engineRef.current?.sfx?.playCasinoSpin?.(),
            win: (big) => engineRef.current?.sfx?.playCasinoWin?.(big),
            deal: () => engineRef.current?.sfx?.playCardDeal?.(),
          }}
          onClose={handleCloseCasino}
        />
      )}

      {scoreboardOpen && !paused && !shopOpen && !mapOpen && !storyOpen && !casinoOpen && (
        <ScoreboardModal
          roomMeta={roomMeta}
          players={players}
          selfId={session.selfId}
          onKickPlayer={(targetId) => emitRoomAck('room:kick', { targetId })}
        />
      )}

      {feedbackTab && (
        <FeedbackModal
          nickname={selfPlayer?.nickname || 'Courier'}
          initialTab={feedbackTab}
          diagnostics={
            radarData?.self
              ? {
                  x: Math.round(radarData.self.x),
                  y: Math.round((radarData.self.y || 0) * 10) / 10,
                  z: Math.round(radarData.self.z),
                  district: getDistrictAt(radarData.self.x, radarData.self.z),
                  fps: radarData.fps || 60,
                  vehicle: radarData.driving?.name || 'On Foot',
                  version: 'Solmar Nights 1986 Live',
                }
              : null
          }
          onClose={handleCloseFeedback}
        />
      )}

      {paused && (
        <PauseModal
          roomMeta={roomMeta}
          players={players}
          selfId={session.selfId}
          storyIndex={radarData?.storyIndex ?? 0}
          graphics={graphics}
          onChangeGraphics={setGraphics}
          volume={volume}
          onChangeVolume={setVolume}
          onOpenMap={handleOpenMap}
          onOpenStory={handleOpenStory}
          onOpenFeedback={handleOpenFeedback}
          onResume={handleResume}
          onLeaveRoom={handleLeaveRoom}
          onResetHardcoreSave={() => {
            resetSaveData();
            handleLeaveRoom();
          }}
          onKickPlayer={(targetId) => emitRoomAck('room:kick', { targetId })}
          onUpdateSettings={(settings) => emitRoomAck('room:updateSettings', settings)}
        />
      )}
    </div>
  );
}
