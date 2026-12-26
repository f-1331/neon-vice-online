import React, { useMemo, useState } from 'react';
import {
  Crown,
  Globe,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Users,
  Wifi,
  WifiOff,
  Zap,
  X,
} from 'lucide-react';
import { OUTFITS, getOutfitById } from '../config/outfits';
import { SERVER_URL } from '../net/socketClient';

export default function MainMenu({
  connected,
  rooms,
  nickname,
  setNickname,
  outfit,
  setOutfit,
  onCreateRoom,
  onJoinRoom,
  onJoinByCode,
  onQuickJoin,
  onStartSolo,
  onRefreshRooms,
  banner,
  onDismissBanner,
  busy,
}) {
  const [roomName, setRoomName] = useState('Ocean Drive Cruisers');
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(12);
  const [refreshing, setRefreshing] = useState(false);
  const [passwordModalRoom, setPasswordModalRoom] = useState(null);
  const [joinPassword, setJoinPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 8);
  });
  const [invitePass, setInvitePass] = useState('');
  const [localError, setLocalError] = useState('');

  const selectedOutfit = useMemo(() => getOutfitById(outfit), [outfit]);
  const totalOnline = useMemo(
    () => rooms.reduce((sum, r) => sum + (r.playerCount || 0), 0),
    [rooms]
  );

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
    });
    if (res && !res.ok) setLocalError(res.error || 'Could not create room.');
  };

  const handleJoinClick = async (room) => {
    setLocalError('');
    if (nickname.trim().length < 2) {
      setLocalError('Enter a nickname before joining a server.');
      return;
    }
    if (room.isPrivate) {
      setJoinPassword('');
      setPasswordModalRoom(room);
      return;
    }
    const res = await onJoinRoom({ roomId: room.id, password: '' });
    if (res && !res.ok) setLocalError(res.error || 'Failed to join room.');
  };

  const handlePasswordJoinSubmit = async (e) => {
    e.preventDefault();
    if (!passwordModalRoom) return;
    const res = await onJoinRoom({
      roomId: passwordModalRoom.id,
      password: joinPassword,
    });
    if (res && !res.ok) {
      setLocalError(res.error || 'Incorrect password.');
    } else {
      setPasswordModalRoom(null);
      setJoinPassword('');
    }
  };

  const handleQuickJoinClick = async () => {
    setLocalError('');
    if (nickname.trim().length < 2) {
      setLocalError('Enter a nickname before using Quick Join.');
      return;
    }
    const res = await onQuickJoin();
    if (res && !res.ok) setLocalError(res.error || 'No open rooms found.');
  };

  const handleJoinCodeSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    if (nickname.trim().length < 2) {
      setLocalError('Enter a nickname before joining a room.');
      return;
    }
    if (inviteCode.trim().length < 4) {
      setLocalError('Enter a valid 6-character Room Code.');
      return;
    }
    const res = await onJoinByCode?.({
      roomCode: inviteCode.trim().toUpperCase(),
      password: invitePass.trim(),
    });
    if (res && !res.ok) setLocalError(res.error || 'Could not connect to Room Code.');
  };

  return (
    <div className="relative w-full h-full overflow-y-auto overflow-x-hidden bg-gradient-to-b from-[#090418] via-[#1b0b36] to-[#3a124d] text-white">
      {/* Sunset sky glow & retro sun */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute left-1/2 top-[30%] -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full vice-sun opacity-75 blur-[0.5px]"
          style={{ boxShadow: '0 0 110px rgba(255, 42, 133, 0.55)' }}
        />
        <div className="absolute inset-x-0 top-[46%] h-[58%] overflow-hidden opacity-60">
          <div className="w-[200%] -ml-[50%] h-full vice-grid-bg" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#090616] via-[#090616]/55 to-transparent" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 flex flex-col min-h-full">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-baseline gap-3">
              <h1 className="font-display text-3xl sm:text-5xl font-black tracking-wider uppercase bg-gradient-to-r from-[#00f0ff] via-[#ff70b8] to-[#ffb347] bg-clip-text text-transparent drop-shadow">
                NEON VICE
              </h1>
              <span className="font-script text-xl sm:text-2xl text-[#ff2a85] neon-text-pink -rotate-3">
                Online
              </span>
            </div>
            <p className="text-xs sm:text-sm text-cyan-200/75 tracking-widest uppercase mt-0.5">
              1986 Miami Multiplayer Sandbox &bull; Browser 3D Engine
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/40 border border-white/10 text-xs text-white/75">
              <Users className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>{totalOnline} Online</span>
              <span className="text-white/30">|</span>
              <span>{rooms.length} Active {rooms.length === 1 ? 'Server' : 'Servers'}</span>
            </div>
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
                connected
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
              }`}
              title={`Dedicated Backend: ${SERVER_URL}`}
            >
              {connected ? <Wifi className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5 text-[#00f0ff]" />}
              <span>{connected ? 'Dedicated Server Live' : 'Online P2P Ready'}</span>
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
          <section className="lg:col-span-4 rounded-2xl bg-[#120b24]/85 border border-[#00f0ff]/30 backdrop-blur-xl p-5 flex flex-col shadow-2xl">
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

            {/* Detailed 80s Character Portrait Preview */}
            <div className="rounded-xl bg-gradient-to-br from-black/60 to-[#241145]/80 border border-white/15 p-3.5 mb-4 flex items-center gap-4">
              <div className="relative w-16 h-20 rounded-xl bg-gradient-to-b from-[#1a0b36] to-[#090616] border border-[#00f0ff]/30 flex items-center justify-center shrink-0 overflow-hidden">
                <svg viewBox="0 0 80 100" className="w-14 h-18">
                  {/* Swept 80s hair */}
                  <ellipse cx="40" cy="24" rx="16" ry="13" fill={selectedOutfit.hair} />
                  {/* Neck & sculpted face */}
                  <rect x="35" y="37" width="10" height="8" rx="3" fill={selectedOutfit.skin} />
                  <ellipse cx="40" cy="28" rx="12" ry="14" fill={selectedOutfit.skin} />
                  {/* Top hair wave */}
                  <path d="M26 24 Q40 10 54 22 Q48 16 28 20 Z" fill={selectedOutfit.hair} />
                  {/* Chrome Aviator Sunglasses */}
                  <rect x="29" y="24" width="9" height="6" rx="2" fill="#090914" stroke="#e2e8f0" strokeWidth="1.2" />
                  <rect x="42" y="24" width="9" height="6" rx="2" fill="#090914" stroke="#e2e8f0" strokeWidth="1.2" />
                  <line x1="38" y1="26" x2="42" y2="26" stroke="#e2e8f0" strokeWidth="1.2" />
                  {/* Open-collar 80s blazer + inner neon shirt + gold chain */}
                  <path d="M18 52 Q40 42 62 52 L66 84 L14 84 Z" fill={selectedOutfit.jacket} />
                  <polygon points="33,45 47,45 43,84 37,84" fill={selectedOutfit.shirt} />
                  <path d="M35 48 Q40 55 45 48" fill="none" stroke="#facc15" strokeWidth="1.8" />
                  {/* Belted pants top */}
                  <rect x="20" y="84" width="40" height="14" fill={selectedOutfit.pants} />
                  <rect x="20" y="83" width="40" height="3.5" fill="#18181b" />
                  <rect x="37" y="82.5" width="6" height="4.5" rx="1" fill="#facc15" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-cyan-300/75">Character Style</div>
                <div className="font-display text-base font-bold text-white truncate">
                  {selectedOutfit.name}
                </div>
                <div className="text-xs text-[#ff70b8]">{selectedOutfit.tag}</div>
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
                Play Solo — 5-Chapter Story & Police (Instant)
              </button>

              <div className="text-[11px] text-white/55 space-y-1">
                <div className="flex justify-between">
                  <span>Move / Drive / Nitro</span>
                  <span className="font-mono text-cyan-300">WASD / F / Shift</span>
                </div>
                <div className="flex justify-between">
                  <span>Weapons / Shoot / Reload</span>
                  <span className="font-mono text-cyan-300">1-3 / Click / R</span>
                </div>
                <div className="flex justify-between">
                  <span>Shop / Radio / Sky / Menu</span>
                  <span className="font-mono text-cyan-300">B / J / L / ESC</span>
                </div>
              </div>
            </div>
          </section>

          {/* MIDDLE: Create Server / Room (4 cols) */}
          <section className="lg:col-span-4 rounded-2xl bg-[#120b24]/85 border border-[#ff2a85]/35 backdrop-blur-xl p-5 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-sm tracking-widest uppercase text-[#ff2a85] neon-text-pink">
                2. Create Server
              </h2>
              <Crown className="w-4 h-4 text-[#ffb347]" />
            </div>

            <form onSubmit={handleCreateSubmit} className="flex flex-col flex-1 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-white/70 mb-1.5">
                  Room Name
                </label>
                <input
                  type="text"
                  value={roomName}
                  maxLength={32}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Miami Sunset Hangout"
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
                  Room Password {isPrivate ? '(Required)' : '(Disabled for Public)'}
                </label>
                <input
                  type="password"
                  value={password}
                  disabled={!isPrivate}
                  maxLength={48}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isPrivate ? 'Enter room password...' : 'Switch to Private to set'}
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

              <div className="rounded-xl bg-black/35 border border-white/10 p-3 text-xs text-white/65 flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-[#ffb347] shrink-0 mt-0.5" />
                <span>
                  As <strong className="text-white">Host</strong>, you can kick players from the{' '}
                  <span className="font-mono text-cyan-300">Tab</span> scoreboard or edit room
                  settings anytime via <span className="font-mono text-cyan-300">ESC</span>.
                </span>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="mt-auto w-full py-3.5 px-4 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-[#ff2a85] to-[#b537f2] hover:from-[#ff4294] hover:to-[#c64dff] disabled:opacity-45 disabled:cursor-not-allowed shadow-neon-pink transition flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {busy ? 'Launching Online Room...' : 'Create Online Room & Play'}
              </button>
            </form>
          </section>

          {/* RIGHT: Server Browser (4 cols) */}
          <section className="lg:col-span-4 rounded-2xl bg-[#120b24]/85 border border-[#ffb347]/35 backdrop-blur-xl p-5 flex flex-col shadow-2xl min-h-[420px]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-sm tracking-widest uppercase text-[#ffb347]">
                3. Server Browser
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={!connected}
                  className="p-2 rounded-lg bg-black/40 border border-white/15 hover:border-[#00f0ff] text-white/80 hover:text-[#00f0ff] transition disabled:opacity-40"
                  title="Refresh server list"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={handleQuickJoinClick}
                  disabled={!connected || busy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00f0ff]/15 border border-[#00f0ff]/60 hover:bg-[#00f0ff]/25 text-[#00f0ff] text-xs font-display font-bold uppercase tracking-wider transition disabled:opacity-40"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Quick Join
                </button>
              </div>
            </div>

            {/* Instant Zero-VPN Join by Room Code */}
            <form
              onSubmit={handleJoinCodeSubmit}
              className="mb-4 p-3 rounded-xl bg-gradient-to-r from-[#00f0ff]/12 to-[#ff2a85]/12 border border-[#00f0ff]/40 space-y-2"
            >
              <div className="text-[11px] font-display uppercase tracking-wider text-[#00f0ff]">
                Join Friend Online (Room Code)
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inviteCode}
                  maxLength={8}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="CODE (e.g. K7M9P2)"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/55 border border-white/20 focus:border-[#00f0ff] focus:outline-none text-xs font-mono uppercase text-white placeholder-white/35"
                />
                <input
                  type="password"
                  value={invitePass}
                  maxLength={32}
                  onChange={(e) => setInvitePass(e.target.value)}
                  placeholder="Pass (opt)"
                  className="w-24 px-2.5 py-2 rounded-lg bg-black/55 border border-white/15 focus:border-[#ff2a85] focus:outline-none text-xs text-white placeholder-white/35"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="shrink-0 px-3.5 py-2 rounded-lg bg-[#00f0ff] hover:bg-[#5ef6ff] text-slate-950 font-display font-bold text-xs uppercase tracking-wider transition disabled:opacity-45"
                >
                  Join
                </button>
              </div>
            </form>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {!connected ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 rounded-xl border border-dashed border-white/15 bg-black/25 text-white/60">
                  <Zap className="w-7 h-7 mb-2 text-[#00f0ff]" />
                  <p className="text-sm font-semibold text-white/90">Instant Online P2P Active!</p>
                  <p className="text-xs mt-1 max-w-[260px]">
                    Click <strong className="text-[#ff70b8]">Create Online Room</strong> in the middle panel to get a Room Code & Invite Link for friends, or paste a friend&apos;s code above!
                  </p>
                </div>
              ) : rooms.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4 rounded-xl border border-dashed border-white/15 bg-black/25">
                  <Globe className="w-8 h-8 mb-2 text-[#00f0ff]/70" />
                  <p className="text-sm font-semibold text-white/85">No Active Servers Yet</p>
                  <p className="text-xs text-white/50 mt-1">
                    Create a public or private room on the left and invite your friends!
                  </p>
                </div>
              ) : (
                rooms.map((room) => {
                  const full = room.playerCount >= room.maxPlayers;
                  const fillPct = Math.min(100, Math.round((room.playerCount / room.maxPlayers) * 100));
                  return (
                    <div
                      key={room.id}
                      className="rounded-xl bg-black/45 border border-white/10 hover:border-[#00f0ff]/50 p-3.5 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {room.isPrivate && (
                              <Lock className="w-3.5 h-3.5 text-[#ff2a85] shrink-0" title="Password Protected" />
                            )}
                            <h3 className="font-semibold text-sm text-white truncate">
                              {room.name}
                            </h3>
                          </div>
                          <div className="text-[11px] text-white/50 mt-0.5 flex items-center gap-1.5">
                            <Crown className="w-3 h-3 text-[#ffb347]" />
                            <span className="truncate">Host: {room.hostName}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={full || busy}
                          onClick={() => handleJoinClick(room)}
                          className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-display font-bold uppercase tracking-wider bg-gradient-to-r from-[#00c6ff] to-[#0072ff] hover:from-[#00f0ff] hover:to-[#2b8cff] text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/40 transition"
                        >
                          <Play className="w-3 h-3 fill-current" />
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

      {/* Private Room Password Modal */}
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
                onClick={() => setPasswordModalRoom(null)}
                className="p-1 text-white/60 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-white/80 mb-4">
              Enter password to join <strong className="text-white">{passwordModalRoom.name}</strong>:
            </p>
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
                onClick={() => setPasswordModalRoom(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#ff2a85] hover:bg-[#ff4294] text-xs font-display font-bold uppercase tracking-wider"
              >
                Unlock & Join
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
