import React, { useEffect, useRef, useState } from 'react';
import {
  Car,
  Crosshair,
  Crown,
  Flame,
  Heart,
  Lock,
  MessageSquare,
  Radio,
  Send,
  Skull,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import Minimap from './Minimap';

const WEAPON_SLOTS = [
  { id: 'fists', key: '1', label: 'Fists' },
  { id: 'pistol', key: '2', label: '9mm' },
  { id: 'smg', key: '3', label: 'SMG' },
];

export default function HUD({
  roomMeta,
  selfPlayer,
  ping,
  radarData,
  messages,
  killFeed,
  chatOpen,
  onCloseChat,
  onSendChat,
  pointerLocked,
  paused,
  onRequestPointerLock,
  damageFlash,
  hitmarker,
  wastedCountdown,
  muted,
  onToggleMute,
  radioOn,
  onToggleRadio,
}) {
  const [draft, setDraft] = useState('');
  const inputRef = useRef(null);
  const feedRef = useRef(null);

  useEffect(() => {
    if (chatOpen) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [chatOpen]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (text) onSendChat(text);
    setDraft('');
    onCloseChat();
  };

  const health = selfPlayer?.health ?? 100;
  const isHost = roomMeta?.hostId && selfPlayer?.id === roomMeta.hostId;
  const weapon = radarData?.weapon || { id: 'fists', name: 'Fists', slot: 1, ammo: Infinity, magSize: 0 };
  const driving = radarData?.driving;
  const nearbyVehicle = radarData?.nearbyVehicle;
  const speedPct = driving ? Math.min(100, Math.round((driving.kmh / 126) * 100)) : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* RED DAMAGE FLASH VIGNETTE */}
      <div
        className={`fixed inset-0 transition-opacity duration-200 ${
          damageFlash ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          boxShadow: 'inset 0 0 110px 35px rgba(255, 25, 85, 0.75)',
        }}
      />

      {/* TOP-LEFT: In-Game Chat + Kill Feed */}
      <div className="absolute top-4 left-4 w-80 max-w-[calc(100vw-2rem)] space-y-2.5">
        {/* Chat Feed */}
        <div>
          <div
            ref={feedRef}
            className={`max-h-40 overflow-y-auto space-y-1 rounded-xl px-3 py-2 transition ${
              chatOpen
                ? 'bg-[#090616]/88 border border-[#00f0ff]/55 backdrop-blur-md pointer-events-auto'
                : 'bg-[#090616]/45 border border-white/10 backdrop-blur-sm'
            }`}
          >
            {messages.length === 0 ? (
              <div className="text-xs text-white/50">
                Press <span className="font-mono text-cyan-300">T</span> to chat &bull;{' '}
                <span className="font-mono text-cyan-300">F</span> to drive cars.
              </div>
            ) : (
              messages.map((m) =>
                m.system ? (
                  <div key={m.id} className="text-xs text-[#ffb347] leading-snug">
                    &bull; {m.text}
                  </div>
                ) : (
                  <div key={m.id} className="text-xs leading-snug break-words">
                    {m.isHost && (
                      <span className="inline-block mr-1 text-[10px] font-bold text-[#ffb347]">
                        [HOST]
                      </span>
                    )}
                    <span className="font-semibold text-[#00f0ff]">{m.senderName}: </span>
                    <span className="text-white/90">{m.text}</span>
                  </div>
                )
              )
            )}
          </div>

          {chatOpen ? (
            <form
              onSubmit={handleSubmit}
              className="pointer-events-auto mt-1.5 flex items-center gap-1.5 rounded-xl bg-[#090616]/90 border border-[#ff2a85]/60 p-1.5 backdrop-blur-md"
            >
              <input
                ref={inputRef}
                type="text"
                value={draft}
                maxLength={160}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    setDraft('');
                    onCloseChat();
                  }
                }}
                placeholder="Type message and press Enter..."
                className="flex-1 bg-transparent px-2 py-1 text-xs text-white placeholder-white/40 focus:outline-none"
              />
              <button
                type="submit"
                className="p-1.5 rounded-lg bg-[#ff2a85] hover:bg-[#ff4294] text-white transition"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-white/55 pl-1">
              <MessageSquare className="w-3 h-3 text-[#00f0ff]" />
              <span>
                <span className="font-mono text-white/85">T</span> Chat &bull;{' '}
                <span className="font-mono text-white/85">Tab</span> Board &bull;{' '}
                <span className="font-mono text-white/85">M</span> Audio &bull;{' '}
                <span className="font-mono text-white/85">ESC</span> Menu
              </span>
            </div>
          )}
        </div>

        {/* Kill Feed Notifications */}
        {killFeed.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {killFeed.map((k) => (
              <div
                key={k.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#090616]/80 border border-[#ff2a85]/50 text-xs backdrop-blur-md shadow"
              >
                <Skull className="w-3.5 h-3.5 text-[#ff2a85] shrink-0" />
                <span className="font-semibold text-[#00f0ff]">{k.killerName}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-[#ffb347]">
                  {k.weapon}
                </span>
                <span className="font-semibold text-pink-200">{k.victimName}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* TOP-RIGHT: Room Status + Health + Active Weapon & Ammo */}
      <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#090616]/78 border border-[#ff2a85]/40 backdrop-blur-md text-xs">
          {roomMeta?.isPrivate && <Lock className="w-3.5 h-3.5 text-[#ff2a85]" />}
          <span className="font-display font-bold tracking-wide text-white max-w-[140px] truncate">
            {roomMeta?.name || 'Neon Vice'}
          </span>
          {isHost && <Crown className="w-3.5 h-3.5 text-[#ffb347]" title="You are Host" />}
          <span className="text-white/25">|</span>
          <span className="flex items-center gap-1 font-mono text-[#00f0ff]">
            <Users className="w-3.5 h-3.5" />
            {roomMeta?.playerCount ?? 1}/{roomMeta?.maxPlayers ?? 12}
          </span>
          <span className="text-white/25">|</span>
          <span className="flex items-center gap-1 font-mono text-emerald-300">
            <Wifi className="w-3 h-3" />
            {ping}ms
          </span>
          <button
            type="button"
            onClick={onToggleRadio}
            className={`pointer-events-auto p-1 rounded-md hover:bg-white/10 transition ${
              radioOn && !muted ? 'text-[#ff70b8]' : 'text-white/55 hover:text-[#ff70b8]'
            }`}
            title={radioOn ? 'Turn off Vice FM Synthwave Radio (J)' : 'Play Vice FM Synthwave Radio (J)'}
          >
            <Radio className={`w-3.5 h-3.5 ${radioOn && !muted ? 'animate-pulse' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="pointer-events-auto p-1 rounded-md hover:bg-white/10 text-white/80 hover:text-[#00f0ff] transition"
            title={muted ? 'Unmute SFX (M)' : 'Mute SFX (M)'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Health + Weapon Card */}
        <div className="w-64 rounded-xl bg-[#090616]/78 border border-[#00f0ff]/40 backdrop-blur-md p-3 shadow-xl">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="flex items-center gap-1.5 font-display font-bold tracking-wider uppercase text-[#ff70b8]">
              <Heart className="w-3.5 h-3.5 fill-[#ff2a85] text-[#ff2a85]" />
              Health
            </span>
            <span className="font-mono font-bold text-white">{health} HP</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden mb-3">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                health > 35
                  ? 'bg-gradient-to-r from-[#ff2a85] to-[#ffb347]'
                  : 'bg-rose-500 animate-pulse'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, health))}%` }}
            />
          </div>

          {/* Weapon Slots */}
          <div className="grid grid-cols-3 gap-1.5 mb-2">
            {WEAPON_SLOTS.map((slot) => {
              const active = !driving && weapon.id === slot.id;
              return (
                <div
                  key={slot.id}
                  className={`px-2 py-1 rounded-lg border text-center transition ${
                    active
                      ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff]'
                      : 'bg-black/35 border-white/10 text-white/50'
                  }`}
                >
                  <div className="text-[9px] font-mono opacity-75">[{slot.key}]</div>
                  <div className="text-[11px] font-display font-bold uppercase">{slot.label}</div>
                </div>
              );
            })}
          </div>

          {/* Ammo / Reload Status */}
          <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
            <span className="flex items-center gap-1.5 font-display font-bold text-white uppercase">
              <Crosshair className="w-3.5 h-3.5 text-[#00f0ff]" />
              {driving ? 'Driving' : weapon.name}
            </span>
            {!driving && (
              <span className="font-mono font-bold text-[#ffb347]">
                {weapon.reloading
                  ? 'RELOADING...'
                  : weapon.magSize > 0
                  ? `${weapon.ammo} / ∞`
                  : 'MELEE'}
              </span>
            )}
          </div>

          {weapon.reloading && (
            <div className="mt-1.5 w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#00f0ff]"
                style={{ width: `${Math.round((weapon.reloadProgress || 0) * 100)}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM-LEFT: Circular Radar Minimap (Roads + Players + Cars) */}
      <div className="absolute bottom-5 left-5">
        <Minimap radarData={radarData} />
      </div>

      {/* BOTTOM-RIGHT: Digital 80s Speedometer (Driving) OR District Tag (On Foot) */}
      <div className="absolute bottom-5 right-5">
        {driving ? (
          <div className="w-60 rounded-2xl bg-[#090616]/85 border border-[#ff2a85]/55 backdrop-blur-md p-4 shadow-neon-pink">
            <div className="flex items-center justify-between mb-1">
              <span className="flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-[#00f0ff]">
                <Car className="w-3.5 h-3.5" />
                {driving.name}
              </span>
              {driving.drifting ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#ff2a85] text-[10px] font-display font-black uppercase text-white animate-pulse">
                  <Flame className="w-3 h-3" /> DRIFT
                </span>
              ) : (
                <span className="text-[10px] font-mono text-white/55">
                  {driving.reverse ? 'REV' : 'DRIVE'}
                </span>
              )}
            </div>

            <div className="flex items-baseline justify-between my-1">
              <span className="font-display text-4xl font-black tracking-tight bg-gradient-to-r from-[#00f0ff] via-white to-[#ff70b8] bg-clip-text text-transparent">
                {String(driving.kmh).padStart(3, '0')}
              </span>
              <span className="font-mono text-xs text-white/60 uppercase">KM/H</span>
            </div>

            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden mb-2">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] via-[#ffb347] to-[#ff2a85] transition-all duration-75"
                style={{ width: `${speedPct}%` }}
              />
            </div>

            <div className="flex justify-between text-[10px] font-mono text-white/55">
              <span>[Space] Drift</span>
              <span>[H] Horn</span>
              <span>[F] Exit</span>
            </div>
          </div>
        ) : (
          radarData?.self && (
            <div className="px-3.5 py-2 rounded-xl bg-[#090616]/72 border border-white/10 backdrop-blur-md text-right">
              <div className="font-script text-base text-[#ff70b8] leading-none">
                {radarData.self.x > 62
                  ? 'Vice Beach'
                  : radarData.self.x > 26
                  ? 'Ocean Drive'
                  : radarData.self.x > -34
                  ? 'Collins Avenue'
                  : radarData.self.x > -90
                  ? 'Midtown Plaza'
                  : 'Downtown Vice'}
              </div>
              <div className="text-[10px] font-mono text-white/50 mt-1">
                X {Math.round(radarData.self.x)} &bull; Z {Math.round(radarData.self.z)}
              </div>
            </div>
          )
        )}
      </div>

      {/* CONTEXTUAL VEHICLE ENTER PROMPT */}
      {nearbyVehicle && !driving && !paused && !chatOpen && wastedCountdown === 0 && (
        <div className="absolute inset-x-0 bottom-28 flex justify-center">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#090616]/85 border border-[#00f0ff]/75 text-xs font-medium text-white shadow-neon-cyan backdrop-blur-md">
            <Car className="w-4 h-4 text-[#00f0ff]" />
            <span>
              Press <span className="font-mono font-bold text-[#ffb347]">F</span> or{' '}
              <span className="font-mono font-bold text-[#ffb347]">E</span> to drive{' '}
              <strong className="text-[#00f0ff]">{nearbyVehicle.name}</strong>
            </span>
          </div>
        </div>
      )}

      {/* CENTER CROSSHAIR + HITMARKER */}
      {pointerLocked && !paused && !chatOpen && !driving && wastedCountdown === 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] shadow-[0_0_8px_#00f0ff]" />
            {weapon.id !== 'fists' && (
              <>
                <span className="absolute -top-3 w-0.5 h-2 bg-white/75 rounded-full" />
                <span className="absolute -bottom-3 w-0.5 h-2 bg-white/75 rounded-full" />
                <span className="absolute -left-3 h-0.5 w-2 bg-white/75 rounded-full" />
                <span className="absolute -right-3 h-0.5 w-2 bg-white/75 rounded-full" />
              </>
            )}
            {hitmarker && (
              <div
                className={`absolute w-6 h-6 rotate-45 border-2 ${
                  hitmarker === 'kill' ? 'border-[#ff2a85] scale-125' : 'border-[#ffb347]'
                } transition-transform`}
              />
            )}
          </div>
        </div>
      )}

      {/* CLICK TO LOCK MOUSE PROMPT */}
      {!pointerLocked && !paused && !chatOpen && wastedCountdown === 0 && (
        <div className="pointer-events-auto absolute inset-x-0 bottom-16 flex justify-center">
          <button
            type="button"
            onClick={onRequestPointerLock}
            className="px-5 py-2.5 rounded-full bg-[#090616]/88 hover:bg-[#ff2a85]/25 border border-[#00f0ff] text-xs font-display font-bold uppercase tracking-widest text-[#00f0ff] shadow-neon-cyan backdrop-blur-md transition"
          >
            Click to Lock Mouse & Play
          </button>
        </div>
      )}

      {/* VICE CITY WASTED / 3-SECOND RESPAWN OVERLAY */}
      {wastedCountdown > 0 && (
        <div className="fixed inset-0 z-30 bg-[#1a0518]/65 backdrop-blur-xs flex flex-col items-center justify-center">
          <div className="font-display text-5xl sm:text-7xl font-black uppercase tracking-widest text-[#ff2a85] neon-text-pink">
            WASTED
          </div>
          <div className="mt-3 px-4 py-1.5 rounded-full bg-black/60 border border-[#00f0ff]/40 font-mono text-sm text-cyan-200">
            Respawning at safe point in {wastedCountdown}s...
          </div>
        </div>
      )}
    </div>
  );
}
