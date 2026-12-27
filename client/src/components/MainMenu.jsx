import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bug,
  Car,
  Crown,
  DollarSign,
  Globe,
  Lightbulb,
  Lock,
  Map as MapIcon,
  Mountain,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Users,
  Waves,
  Wifi,
  Wrench,
  Zap,
  X,
} from 'lucide-react';
import { OUTFITS, getOutfitById } from '../config/outfits';
import { STORY_CHAPTERS } from '../config/storyMissions';
import { deleteSavedServer, loadSaveData, loadSavedServers } from '../net/SaveManager';
import { SERVER_URL } from '../net/socketClient';
import CharacterPreview3D from './CharacterPreview3D';
import FeedbackModal from './FeedbackModal';

export default function MainMenu({
  connected,
  rooms,
  nickname,
  setNickname,
  outfit,
  setOutfit,
  onCreateRoom,
  onJoinRoom,
  onQuickJoin,
  onStartSolo,
  onRefreshRooms,
  onOpenFeedback,
  pendingPasswordRoom,
  onClearPendingPasswordRoom,
  banner,
  onDismissBanner,
  busy,
}) {
  const [roomName, setRoomName] = useState('Ocean Drive Cruisers');
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(12);
  const [missionMode, setMissionMode] = useState('coop');
  const [savedStoryIndex, setSavedStoryIndex] = useState(0);
  const [savedServers, setSavedServers] = useState(() => loadSavedServers());
  const [refreshing, setRefreshing] = useState(false);
  const [passwordModalRoom, setPasswordModalRoom] = useState(null);
  const [joinPassword, setJoinPassword] = useState('');
  const [modalError, setModalError] = useState('');
  const [localError, setLocalError] = useState('');
  const [localFeedbackTab, setLocalFeedbackTab] = useState(null);

  const openFeedback = (tab) => {
    if (typeof onOpenFeedback === 'function') {
      onOpenFeedback(tab);
    } else {
      setLocalFeedbackTab(tab);
    }
  };

  // Open password modal automatically if user arrived via ?room= link to a Private room
  useEffect(() => {
    if (pendingPasswordRoom) {
      setJoinPassword('');
      setModalError(pendingPasswordRoom.error || '');
      setPasswordModalRoom(pendingPasswordRoom);
    }
  }, [pendingPasswordRoom]);

  const selectedOutfit = useMemo(() => getOutfitById(outfit), [outfit]);
  const savedProgress = useMemo(() => loadSaveData(), []);
  const totalOnline = useMemo(
    () => rooms.reduce((sum, r) => sum + (r.playerCount || 0), 0),
    [rooms]
  );

  const closePasswordModal = () => {
    setPasswordModalRoom(null);
    setJoinPassword('');
    setModalError('');
    onClearPendingPasswordRoom?.();
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefreshRooms();
    setTimeout(() => setRefreshing(false), 350);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    if (nickname.trim().length < 2) {
      setLocalError('Enter a nickname (at least 2 characters).');
      return;
    }
    if (roomName.trim().length < 2) {
      setLocalError('Enter a room name (at least 2 characters).');
      return;
    }
    if (isPrivate && password.trim().length < 2) {
      setLocalError('Private rooms require a password (at least 2 characters).');
      return;
    }
    const res = await onCreateRoom({
      roomName: roomName.trim(),
      isPrivate,
      password: isPrivate ? password.trim() : '',
      maxPlayers,
      missionMode,
      savedStoryIndex,
    });
    if (res && !res.ok) setLocalError(res.error || 'Could not create server.');
  };

  const handleJoinClick = async (room) => {
    setLocalError('');
    if (nickname.trim().length < 2) {
      setLocalError('Enter a nickname before joining a server.');
      return;
    }
    if (room.isPrivate) {
      setJoinPassword('');
      setModalError('');
      setPasswordModalRoom(room);
      return;
    }
    const res = await onJoinRoom({ roomId: room.id, password: '', source: room.source });
    if (res && !res.ok) setLocalError(res.error || 'Failed to join server.');
  };

  const handlePasswordJoinSubmit = async (e) => {
    e.preventDefault();
    if (!passwordModalRoom) return;
    setModalError('');
    if (nickname.trim().length < 2) {
      setModalError('Enter a nickname (at least 2 characters) first.');
      return;
    }
    const res = await onJoinRoom({
      roomId: passwordModalRoom.id,
      password: joinPassword,
      source: passwordModalRoom.source,
    });
    if (res && !res.ok) {
      setModalError(res.error || 'Incorrect password.');
    } else {
      closePasswordModal();
    }
  };

  const handleQuickJoinClick = async () => {
    setLocalError('');
    if (nickname.trim().length < 2) {
      setLocalError('Enter a nickname before using Quick Join.');
      return;
    }
    const res = await onQuickJoin();
    if (res && !res.ok) setLocalError(res.error || 'No open public servers found.');
  };

  return (
    <div className="relative w-full h-full overflow-y-auto overflow-x-hidden bg-gradient-to-b from-[#164b84] via-[#b83b7c] to-[#261134] text-white">
      {/* Authentic 1986 Vice City Pastel Sunset Poster Backdrop with Palm Silhouettes */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            opacity: 0.85,
            background:
              'linear-gradient(180deg, #165e9e 0%, #5b3b8c 28%, #e8558f 56%, #ffae6e 74%, #1b1130 75%, #0e081d 100%)',
          }}
        />
        <div
          className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full opacity-90"
          style={{
            background: 'linear-gradient(180deg, #fff5b8 0%, #ffb56b 55%, #ff4d94 100%)',
            boxShadow: '0 0 120px rgba(255, 168, 92, 0.72)',
          }}
        />
        {/* Left & Right Miami Palm Tree Silhouettes */}
        <svg
          viewBox="0 0 400 600"
          className="absolute -left-10 bottom-0 h-[82%] w-auto opacity-35 fill-[#10071f]"
          aria-hidden="true"
        >
          <path d="M90 600 Q118 400 165 215 L182 218 Q138 400 122 600 Z" />
          <path d="M172 218 Q95 160 22 195 Q92 196 168 232 Z" />
          <path d="M174 214 Q145 125 82 95 Q138 148 168 222 Z" />
          <path d="M176 212 Q220 125 292 135 Q232 162 182 222 Z" />
          <path d="M178 218 Q258 175 335 228 Q254 214 182 232 Z" />
          <path d="M174 222 Q225 258 265 322 Q212 274 172 234 Z" />
        </svg>
        <svg
          viewBox="0 0 400 600"
          className="absolute -right-10 bottom-0 h-[82%] w-auto opacity-35 fill-[#10071f] scale-x-[-1]"
          aria-hidden="true"
        >
          <path d="M90 600 Q118 400 165 215 L182 218 Q138 400 122 600 Z" />
          <path d="M172 218 Q95 160 22 195 Q92 196 168 232 Z" />
          <path d="M174 214 Q145 125 82 95 Q138 148 168 222 Z" />
          <path d="M176 212 Q220 125 292 135 Q232 162 182 222 Z" />
          <path d="M178 218 Q258 175 335 228 Q254 214 182 232 Z" />
          <path d="M174 222 Q225 258 265 322 Q212 274 172 234 Z" />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d071c]/90 via-[#120926]/30 to-[#0c1d3d]/35" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 flex flex-col min-h-full">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-baseline gap-3">
              <h1 className="font-display text-3xl sm:text-5xl font-black tracking-wider uppercase text-white vc-outline">
                NEON VICE
              </h1>
              <span className="font-script text-2xl sm:text-4xl text-[#ff5fa2] vc-outline -rotate-3">
                Vice City Online
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#ffe8b8] font-semibold tracking-widest uppercase mt-0.5 vc-outline-sm">
              1986 Two-Island Vice City &amp; Starfish Island &bull; 3D Multiplayer Sandbox
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-400/60 text-[11px] font-display font-bold uppercase tracking-wider text-emerald-300"
                style={{ backgroundColor: 'rgba(9, 6, 22, 0.84)' }}
              >
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                $0 Hardcore Start
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#ffd84d]/60 text-[11px] font-display font-bold uppercase tracking-wider text-[#ffd84d]"
                style={{ backgroundColor: 'rgba(9, 6, 22, 0.84)' }}
              >
                <Wrench className="w-3.5 h-3.5 text-[#ffd84d]" />
                Ammu-Nation &amp; Vice Customs [B]
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#ff5fa2]/60 text-[11px] font-display font-bold uppercase tracking-wider text-pink-200"
                style={{ backgroundColor: 'rgba(9, 6, 22, 0.84)' }}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#ff5fa2]" />
                1986 Neon Casinos [K]
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#00f0ff]/60 text-[11px] font-display font-bold uppercase tracking-wider text-[#80ecff]"
                style={{ backgroundColor: 'rgba(9, 6, 22, 0.84)' }}
              >
                <Mountain className="w-3.5 h-3.5 text-[#00f0ff]" />
                Mt. Vice Highlands &amp; Waterfall
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-cyan-400/60 text-[11px] font-display font-bold uppercase tracking-wider text-cyan-200"
                style={{ backgroundColor: 'rgba(9, 6, 22, 0.84)' }}
              >
                <Waves className="w-3.5 h-3.5 text-cyan-300" />
                Water Salvage [R]
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/25 text-[11px] font-display font-bold uppercase tracking-wider text-white/80"
                style={{ backgroundColor: 'rgba(9, 6, 22, 0.84)' }}
              >
                <MapIcon className="w-3.5 h-3.5 text-[#00f0ff]" />
                Two-Island + Starfish Map
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-purple-400/50 text-[11px] font-display font-bold uppercase tracking-wider text-purple-200"
                style={{ backgroundColor: 'rgba(9, 6, 22, 0.84)' }}
              >
                <BookOpen className="w-3.5 h-3.5 text-[#ff70b8]" />
                7 Canonical Story Missions
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openFeedback('bug')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ff2a85]/20 hover:bg-[#ff2a85]/35 border border-[#ff5fa2]/60 text-xs font-display font-bold uppercase tracking-wider text-pink-100 transition"
              title="Report a bug with screenshots or video clip"
            >
              <Bug className="w-3.5 h-3.5 text-[#ff5fa2]" />
              <span>Bug Report</span>
            </button>
            <button
              type="button"
              onClick={() => openFeedback('suggestion')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-[#ffd84d]/60 text-xs font-display font-bold uppercase tracking-wider text-[#ffd84d] transition"
              title="Share a feature idea for Vice City"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#ffd84d]" />
              <span>Ideas</span>
            </button>
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/40 border border-white/10 text-xs text-white/75">
              <Users className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>{totalOnline} Online</span>
              <span className="text-white/30">|</span>
              <span>
                {rooms.length} Active {rooms.length === 1 ? 'Server' : 'Servers'}
              </span>
            </div>
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
                connected
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
              }`}
              title={connected ? `Dedicated Backend: ${SERVER_URL}` : 'Live Global Server Directory'}
            >
              {connected ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <Globe className="w-3.5 h-3.5 text-[#00f0ff]" />
              )}
              <span>{connected ? 'Dedicated Server Live' : 'Online Servers Live'}</span>
            </div>
          </div>
        </header>

        {/* Alerts / Kick Banner */}
        {(banner || localError) && (
          <div className="mb-5 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#ff2a85]/20 border border-[#ff2a85]/60 text-sm text-pink-100 backdrop-blur-md">
            <span>{localError || banner}</span>
            <button
              onClick={() => {
                setLocalError('');
                onDismissBanner?.();
              }}
              className="p-1 rounded-lg hover:bg-white/10 transition"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 3-Column Lobby Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
          {/* LEFT: Player Setup (4 cols) */}
          <section className="lg:col-span-4 rounded-2xl bg-[#120b24]/90 border border-[#00f0ff]/30 backdrop-blur-xl p-5 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-sm tracking-widest uppercase text-[#00f0ff] neon-text-cyan">
                1. Player Profile
              </h2>
              <span className="text-[11px] font-mono text-white/45">PC / LAPTOP</span>
            </div>

            <label className="block text-xs uppercase tracking-wider text-white/70 mb-1.5">
              Nickname
            </label>
            <input
              type="text"
              value={nickname}
              maxLength={18}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g. TommyVercetti"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 focus:border-[#00f0ff] focus:outline-none text-white font-medium placeholder-white/30 mb-4"
            />

            {/* Live Rotating 3D Character Preview */}
            <div className="rounded-xl bg-gradient-to-br from-black/60 to-[#241145]/80 border border-white/15 p-3 mb-4 flex items-center gap-4">
              <CharacterPreview3D outfitId={outfit} />
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-cyan-300/75">
                  3D Character Style
                </div>
                <div className="font-display text-base font-bold text-white truncate">
                  {selectedOutfit.name}
                </div>
                <div className="text-xs text-[#ff70b8]">{selectedOutfit.tag}</div>
                <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-mono text-cyan-200/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
                  Live 3D Model
                </div>
              </div>
            </div>

            <label className="block text-xs uppercase tracking-wider text-white/70 mb-2">
              Outfit Palette
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {OUTFITS.map((item) => {
                const active = item.id === outfit;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setOutfit(item.id)}
                    className={`group flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition ${
                      active
                        ? 'bg-[#ff2a85]/20 border-[#ff2a85] shadow-neon-pink'
                        : 'bg-black/35 border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="flex -space-x-1.5 shrink-0">
                      <span
                        className="w-4 h-4 rounded-full border border-white/40"
                        style={{ backgroundColor: item.jacket }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-white/40"
                        style={{ backgroundColor: item.shirt }}
                      />
                    </div>
                    <span className="text-xs font-medium truncate text-white/90">
                      {item.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
              <button
                type="button"
                onClick={onStartSolo}
                className="w-full py-3 px-4 rounded-xl font-display font-bold uppercase tracking-wider text-xs bg-gradient-to-r from-[#00c6ff] to-[#00f0ff] hover:from-[#38e8ff] hover:to-[#7ef9ff] text-slate-950 shadow-neon-cyan transition flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Solo — 7-Chapter Story
              </button>

              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-black/50 border border-white/10 text-[10px] font-mono text-white/70">
                <span className="text-emerald-300">${savedProgress.cash}</span>
                <span>
                  Story Ch.{Math.min(STORY_CHAPTERS.length, (savedProgress.storyIndex || 0) + 1)}/
                  {STORY_CHAPTERS.length}
                </span>
                <span className="text-[#ff70b8]">
                  Pkgs {savedProgress.collectedPackages?.length || 0}/20
                </span>
              </div>

              <div className="rounded-xl bg-black/40 border border-white/10 p-2.5 text-[11px] text-white/65 space-y-1">
                <div className="flex justify-between gap-2">
                  <span>Move / Drive / Nitro</span>
                  <span className="font-mono text-cyan-300">WASD / F / Shift</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Map / Story / Shop &amp; Customs</span>
                  <span className="font-mono text-[#ffd84d]">M / Q / B</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Neon Casinos / Water Salvage / Jobs</span>
                  <span className="font-mono text-[#ff70b8]">K / R / G</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Radio / Weapons / Cam / Mute</span>
                  <span className="font-mono text-cyan-300">J / 1-6 / V / N</span>
                </div>
              </div>
            </div>
          </section>

          {/* MIDDLE: Create Server / Room (4 cols) */}
          <section className="lg:col-span-4 rounded-2xl bg-[#120b24]/90 border border-[#ff2a85]/40 backdrop-blur-xl p-5 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-sm tracking-widest uppercase text-[#ff2a85] neon-text-pink">
                2. Create Server
              </h2>
              <Crown className="w-4 h-4 text-[#ffb347]" />
            </div>

            <form onSubmit={handleCreateSubmit} className="flex flex-col flex-1 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-white/70 mb-1.5">
                  Server Name
                </label>
                <input
                  type="text"
                  value={roomName}
                  maxLength={32}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Ocean Drive Cruisers"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 focus:border-[#ff2a85] focus:outline-none text-white placeholder-white/30"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-white/70 mb-1.5">
                  Visibility
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPrivate(false)}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-semibold transition ${
                      !isPrivate
                        ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff]'
                        : 'bg-black/35 border-white/10 text-white/65 hover:border-white/25'
                    }`}
                  >
                    <Globe className="w-4 h-4" />
                    Public
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPrivate(true)}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-semibold transition ${
                      isPrivate
                        ? 'bg-[#ff2a85]/20 border-[#ff2a85] text-[#ff70b8]'
                        : 'bg-black/35 border-white/10 text-white/65 hover:border-white/25'
                    }`}
                  >
                    <Lock className="w-4 h-4" />
                    Private
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-white/70 mb-1.5">
                  Server Password {isPrivate ? '(Required)' : '(Disabled for Public)'}
                </label>
                <input
                  type="password"
                  value={password}
                  disabled={!isPrivate}
                  maxLength={48}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isPrivate ? 'Enter server password...' : 'Switch to Private to set'}
                  className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none transition ${
                    isPrivate
                      ? 'bg-black/50 border-white/20 focus:border-[#ff2a85] text-white'
                      : 'bg-black/20 border-white/5 text-white/30 cursor-not-allowed'
                  }`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs uppercase tracking-wider text-white/70 mb-1.5">
                  <span>Max Players</span>
                  <span className="font-mono text-sm font-bold text-[#ffb347]">
                    {maxPlayers} Players
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={20}
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                  className="w-full accent-[#ff2a85] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-white/40 mt-0.5">
                  <span>2</span>
                  <span>8</span>
                  <span>14</span>
                  <span>20</span>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-white/70 mb-1.5">
                  Mission Mode (Before Launch)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMissionMode('coop')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-semibold transition ${
                      missionMode === 'coop'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-black/35 border-white/10 text-white/65 hover:border-white/25'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    Co-Op Shared
                  </button>
                  <button
                    type="button"
                    onClick={() => setMissionMode('individual')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-semibold transition ${
                      missionMode === 'individual'
                        ? 'bg-[#ffd84d]/20 border-[#ffd84d] text-[#ffd84d]'
                        : 'bg-black/35 border-white/10 text-white/65 hover:border-white/25'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    Separate Solo
                  </button>
                </div>
              </div>

              {savedServers.length > 0 && (
                <div className="rounded-xl bg-black/40 border border-[#00f0ff]/35 p-2.5 space-y-1.5">
                  <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#80ecff]">
                    Resume Saved Server
                  </div>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {savedServers.map((sv) => (
                      <div
                        key={sv.id}
                        className="flex items-center justify-between gap-1.5 text-[11px] bg-black/45 rounded-lg px-2 py-1 border border-white/10"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRoomName(sv.roomName);
                            setIsPrivate(Boolean(sv.isPrivate));
                            setMaxPlayers(sv.maxPlayers || 12);
                            setMissionMode(sv.missionMode || 'coop');
                            setSavedStoryIndex(sv.storyIndex || 0);
                          }}
                          className="text-left truncate flex-1 text-white hover:text-[#00f0ff] transition"
                          title="Load saved server settings & mission chapter"
                        >
                          <span className="font-semibold">{sv.roomName}</span>{' '}
                          <span className="text-[#ffd84d] font-mono">
                            Ch.{Math.min(7, (sv.storyIndex || 0) + 1)}
                          </span>{' '}
                          <span className="text-emerald-300 text-[10px]">
                            ({sv.missionMode === 'individual' ? 'Solo' : 'Co-Op'})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSavedServers(deleteSavedServer(sv.id))}
                          className="text-white/40 hover:text-rose-400 px-1 font-mono"
                          title="Delete saved server"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-black/35 border border-white/10 p-3 text-xs text-white/65 flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-[#ffb347] shrink-0 mt-0.5" />
                <span>
                  Your server appears immediately in the <strong className="text-white">Server Browser</strong>.
                  As <strong className="text-white">Host</strong>, kick players via{' '}
                  <span className="font-mono text-cyan-300">Tab</span> or edit settings via{' '}
                  <span className="font-mono text-cyan-300">ESC</span>.
                </span>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="mt-auto w-full py-3.5 px-4 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-[#ff2a85] to-[#b537f2] hover:from-[#ff4294] hover:to-[#c64dff] disabled:opacity-45 disabled:cursor-not-allowed shadow-neon-pink transition flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {busy ? 'Launching Server...' : 'Create Online Room & Play'}
              </button>
            </form>
          </section>

          {/* RIGHT: Real-Time Server Browser (4 cols) */}
          <section className="lg:col-span-4 rounded-2xl bg-[#120b24]/90 border border-[#ffb347]/40 backdrop-blur-xl p-5 flex flex-col shadow-2xl min-h-[420px]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="font-display text-xs xl:text-sm tracking-wider uppercase text-[#ffb347] whitespace-nowrap">
                  3. Server Browser
                </h2>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[9px] font-mono text-emerald-300 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="p-1.5 rounded-lg bg-black/40 border border-white/15 hover:border-[#00f0ff] text-white/80 hover:text-[#00f0ff] transition disabled:opacity-40"
                  title="Refresh server list"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={handleQuickJoinClick}
                  disabled={busy}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00f0ff]/15 border border-[#00f0ff]/60 hover:bg-[#00f0ff]/25 text-[#00f0ff] text-[11px] font-display font-bold uppercase tracking-wider whitespace-nowrap transition disabled:opacity-40"
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  Quick Join
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {rooms.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4 rounded-xl border border-dashed border-white/15 bg-black/25">
                  <Globe className="w-8 h-8 mb-2.5 text-[#00f0ff]/75" />
                  <p className="text-sm font-semibold text-white/90">No Active Servers Yet</p>
                  <p className="text-xs text-white/55 mt-1.5 max-w-[260px]">
                    Create a <strong className="text-[#00f0ff]">Public</strong> or{' '}
                    <strong className="text-[#ff70b8]">Private</strong> server in the middle panel — it will appear here automatically for instant 1-click joining!
                  </p>
                </div>
              ) : (
                rooms.map((room) => {
                  const full = room.playerCount >= room.maxPlayers;
                  const fillPct = Math.min(
                    100,
                    Math.round((room.playerCount / room.maxPlayers) * 100)
                  );
                  return (
                    <div
                      key={room.id}
                      className="rounded-xl bg-black/45 border border-white/10 hover:border-[#00f0ff]/55 p-3.5 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {room.isPrivate ? (
                              <Lock
                                className="w-3.5 h-3.5 text-[#ff2a85] shrink-0"
                                title="Private Server — Password Required"
                              />
                            ) : (
                              <Globe
                                className="w-3.5 h-3.5 text-[#00f0ff] shrink-0"
                                title="Public Server — 1-Click Join"
                              />
                            )}
                            <h3 className="font-semibold text-sm text-white truncate">
                              {room.name}
                            </h3>
                          </div>
                          <div className="text-[11px] text-white/55 mt-0.5 flex flex-wrap items-center gap-1.5">
                            <Crown className="w-3 h-3 text-[#ffb347]" />
                            <span className="truncate">Host: {room.hostName || 'Host'}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-display font-bold uppercase ${
                                room.missionMode === 'individual'
                                  ? 'bg-amber-400/20 text-[#ffd84d] border border-[#ffd84d]/40'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              }`}
                            >
                              {room.missionMode === 'individual' ? 'Separate' : 'Co-Op'}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={full || busy}
                          onClick={() => handleJoinClick(room)}
                          className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-display font-bold uppercase tracking-wider transition disabled:from-white/10 disabled:to-white/10 disabled:text-white/40 ${
                            room.isPrivate
                              ? 'bg-gradient-to-r from-[#ff2a85] to-[#b537f2] hover:from-[#ff4294] hover:to-[#c64dff] text-white'
                              : 'bg-gradient-to-r from-[#00c6ff] to-[#00f0ff] hover:from-[#38e8ff] hover:to-[#7ef9ff] text-slate-950'
                          }`}
                        >
                          {room.isPrivate ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <Play className="w-3 h-3 fill-current" />
                          )}
                          {full ? 'Full' : 'Join'}
                        </button>
                      </div>

                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] to-[#ff2a85]"
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono text-cyan-200 shrink-0">
                          {room.playerCount} / {room.maxPlayers}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Private Server Password Modal (ONLY opens when clicking Join on a Private server) */}
      {passwordModalRoom && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handlePasswordJoinSubmit}
            className="w-full max-w-sm rounded-2xl bg-[#160d2d] border border-[#ff2a85]/60 p-6 shadow-neon-pink"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-[#ff2a85]">
                <Lock className="w-5 h-5" />
                <h3 className="font-display text-sm uppercase tracking-wider font-bold">
                  Private Server
                </h3>
              </div>
              <button
                type="button"
                onClick={closePasswordModal}
                className="p-1 text-white/60 hover:text-white"
                aria-label="Close password prompt"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-white/80 mb-3">
              Enter password to join{' '}
              <strong className="text-white">{passwordModalRoom.name}</strong>:
            </p>
            {modalError && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-[#ff2a85]/20 border border-[#ff2a85]/60 text-xs text-pink-200">
                {modalError}
              </div>
            )}
            <input
              type="password"
              autoFocus
              value={joinPassword}
              onChange={(e) => setJoinPassword(e.target.value)}
              placeholder="Server password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/20 focus:border-[#ff2a85] focus:outline-none text-white mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closePasswordModal}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#ff2a85] hover:bg-[#ff4294] disabled:opacity-45 text-xs font-display font-bold uppercase tracking-wider"
              >
                {busy ? 'Joining...' : 'Unlock & Join'}
              </button>
            </div>
          </form>
        </div>
      )}

      {localFeedbackTab && (
        <FeedbackModal
          nickname={nickname || 'Player'}
          initialTab={localFeedbackTab}
          onClose={() => setLocalFeedbackTab(null)}
        />
      )}
    </div>
  );
}
