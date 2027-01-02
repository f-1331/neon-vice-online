import React, { useRef, useState } from 'react';
import { BookOpen, Bug, Crown, Download, Globe, Lightbulb, Lock, LogOut, Map as MapIcon, Play, Save, Sparkles, Upload, UserX } from 'lucide-react';
import { exportSaveJson, importSaveJson, saveServerProfile } from '../net/SaveManager';
import FeedbackModal from './FeedbackModal';
import { STORY_CHAPTERS } from '../config/storyMissions';

export default function PauseModal({
  roomMeta,
  players,
  selfId,
  storyIndex = 0,
  graphics = 'balanced',
  onChangeGraphics,
  volume = 1,
  onChangeVolume,
  onOpenMap,
  onOpenStory,
  onOpenFeedback,
  onResume,
  onLeaveRoom,
  onKickPlayer,
  onUpdateSettings,
  onResetHardcoreSave,
}) {
  const fileRef = useRef(null);
  const [saveNotice, setSaveNotice] = useState('');
  const [confirmHardcore, setConfirmHardcore] = useState(false);
  const [localFeedbackTab, setLocalFeedbackTab] = useState(null);
  const isHost = roomMeta?.hostId === selfId;
  // A solo game has no room to name, lock, fill or moderate
  const solo = roomMeta?.id === 'SOLO';
  const [roomName, setRoomName] = useState(roomMeta?.name || '');
  const [isPrivate, setIsPrivate] = useState(Boolean(roomMeta?.isPrivate));
  const [password, setPassword] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(roomMeta?.maxPlayers || 12);
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const selfPlayer = players.find((p) => p.id === selfId);
  const otherPlayers = players.filter((p) => p.id !== selfId);

  const openFeedback = (tab) => {
    if (typeof onOpenFeedback === 'function') {
      onOpenFeedback(tab);
    } else {
      setLocalFeedbackTab(tab);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    const res = await onUpdateSettings({
      roomName: roomName.trim(),
      isPrivate,
      password: isPrivate ? password.trim() : '',
      maxPlayers,
    });
    setSaving(false);
    if (res?.ok) {
      setStatusMsg('Room settings updated!');
      setPassword('');
    } else {
      setStatusMsg(res?.error || 'Could not update settings.');
    }
  };

  // Saving a solo game this way lets it reopen later as a room at the same chapter
  const saveServerButton = (
                <button
                  type="button"
                  onClick={() => {
                    saveServerProfile({
                      roomName: roomName.trim() || roomMeta?.name || 'Ocean Drive Cruisers',
                      isPrivate,
                      maxPlayers,
                      missionMode: roomMeta?.missionMode || 'coop',
                      storyIndex,
                    });
                    setStatusMsg(
                      `Server saved at Chapter ${Math.min(STORY_CHAPTERS.length, (storyIndex || 0) + 1)}! Resume anytime from Main Menu.`
                    );
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/60 text-emerald-200 text-xs font-display font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save Server &amp; Mission Progress
                </button>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 pointer-events-auto">
      <div role="dialog" aria-modal="true" aria-label="Paused" tabIndex={-1} className="w-full max-w-2xl rounded-xl bg-[#120b24]/95 border border-white/15 shadow-2xl overflow-hidden">
        <div className="win-head px-6 py-3 flex items-center justify-between">
          <div>
            <h2 className="win-title">
              Paused
            </h2>
            <p className="text-xs text-cyan-200/75">
              {roomMeta?.name}
              {!solo && <> &bull; {players.length}/{roomMeta?.maxPlayers} Players</>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResume}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#00c6ff] to-[#0072ff] hover:from-[#00f0ff] hover:to-[#2b8cff] text-slate-950 font-display font-bold text-xs uppercase tracking-wider transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Resume
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 font-display font-bold text-xs uppercase tracking-wider transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Leave
            </button>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 max-h-[78vh] overflow-y-auto">
          {/* Controls Reference & Quick Navigation */}
          <div className="space-y-3">
            {/* Quick Access: Full City Map, Story Journal & Feedback */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenMap}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#00f0ff]/20 hover:bg-[#00f0ff]/30 border border-[#00f0ff]/60 text-[#80ecff] font-semibold text-xs transition"
              >
                <MapIcon className="w-3.5 h-3.5" />
                Full Map (M)
              </button>
              <button
                type="button"
                onClick={onOpenStory}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#ffd84d]/20 hover:bg-[#ffd84d]/30 border border-[#ffd84d]/60 text-[#ffd84d] text-xs font-semibold transition"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Story Journal (Q)
              </button>
              <button
                type="button"
                onClick={() => openFeedback('bug')}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#ff2a85]/20 hover:bg-[#ff2a85]/35 border border-[#ff5fa2]/60 text-pink-100 text-xs font-semibold transition"
              >
                <Bug className="w-3.5 h-3.5 text-[#ff5fa2]" />
                Bug Report
              </button>
              <button
                type="button"
                onClick={() => openFeedback('suggestion')}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-[#ffd84d]/60 text-[#ffd84d] text-xs font-semibold transition"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#ffd84d]" />
                Ideas
              </button>
            </div>

            {/* Graphics Quality & Save Manager */}
            <div className="rounded-xl bg-black/40 border border-white/10 p-3.5 space-y-2.5">
              <label className="flex items-center gap-3 text-xs font-semibold text-white/80">
                <span className="shrink-0">Volume</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(volume * 100)}
                  onChange={(e) => onChangeVolume?.(Number(e.target.value) / 100)}
                  className="flex-1 accent-[#00f0ff]"
                />
                <span className="w-9 text-right font-mono text-cyan-300">{Math.round(volume * 100)}%</span>
              </label>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-white/80 font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-[#ffb347]" />
                    Graphics Quality
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'low', label: 'Low (Fast)' },
                    { id: 'balanced', label: 'Balanced' },
                    { id: 'high', label: 'High (Bloom)' },
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangeGraphics?.(preset.id)}
                      className={`px-2 py-1.5 rounded-lg text-xs leading-tight font-bold border transition ${
                        graphics === preset.id
                          ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff]'
                          : 'bg-black/40 border-white/10 text-white/60 hover:text-white hover:border-white/30'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    exportSaveJson();
                    setSaveNotice('Exported neon-vice-save.json');
                  }}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold"
                >
                  <Download className="w-3 h-3" /> Export Save
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold"
                >
                  <Upload className="w-3 h-3" /> Import Save
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    f.text()
                      .then((txt) => {
                        importSaveJson(txt);
                        setSaveNotice('Save imported! Re-enter game to apply.');
                      })
                      .catch(() => setSaveNotice('Invalid JSON save file.'));
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!confirmHardcore) {
                    setConfirmHardcore(true);
                    return;
                  }
                  setConfirmHardcore(false);
                  onResetHardcoreSave?.();
                  setSaveNotice('Fresh Hardcore Save ($0 & Fists) started!');
                }}
                onMouseLeave={() => setConfirmHardcore(false)}
                className={`w-full py-2 px-3 rounded-lg border text-xs font-display font-bold uppercase tracking-wider transition ${
                  confirmHardcore
                    ? 'bg-rose-600/40 hover:bg-rose-600/50 border-rose-400 text-amber-200'
                    : 'bg-white/5 hover:bg-amber-500/20 border-white/15 text-[#ffd84d]/90'
                }`}
              >
                {confirmHardcore
                  ? 'Click again to reset to $0 & Fists'
                  : 'New Hardcore Save ($0 & Fists)'}
              </button>
              {solo && saveServerButton}
              {solo && statusMsg && <div className="text-xs text-[#00f0ff]">{statusMsg}</div>}
              {saveNotice && <div className="text-xs text-[#00f0ff]">{saveNotice}</div>}
            </div>

            {/* Compact Classic Cheats Reference Strip */}
            <div
              className="rounded-xl border border-[#ff5fa2]/40 p-3.5 space-y-1.5"
              style={{ backgroundColor: 'rgba(18, 10, 36, 0.90)' }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold uppercase tracking-widest text-[#ffd84d]">
                  Cheats
                </span>
                <span className="text-xs text-white/60">Type anytime while playing</span>
              </div>
              <div className="font-mono text-xs font-bold tracking-wide text-[#80ecff] leading-relaxed">
                IRONTIDE &bull; DRYWHEELS &bull; PATCHMEUP &bull; COOLDOWN &bull; FIREWORKS &bull; SKYTRAFFIC
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {!solo && (
              <>
            <h3 className="font-display text-xs uppercase tracking-widest text-[#ff70b8] flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-[#ffb347]" />
              Host Room Settings
            </h3>

            {isHost ? (
              <form
                onSubmit={handleSaveSettings}
                className="rounded-xl bg-black/40 border border-white/10 p-4 space-y-3"
              >
                <div>
                  <label className="block text-xs uppercase text-white/60 mb-1">
                    Room Name
                  </label>
                  <input
                    type="text"
                    value={roomName}
                    maxLength={32}
                    onChange={(e) => setRoomName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 focus:border-[#ff2a85] focus:outline-none text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs uppercase text-white/60 mb-1">
                    Visibility
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPrivate(false)}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-xs ${
                        !isPrivate
                          ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff]'
                          : 'bg-black/35 border-white/10 text-white/60'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      Public
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPrivate(true)}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-xs ${
                        isPrivate
                          ? 'bg-[#ff2a85]/20 border-[#ff2a85] text-[#ff70b8]'
                          : 'bg-black/35 border-white/10 text-white/60'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Private
                    </button>
                  </div>
                </div>

                {isPrivate && (
                  <div>
                    <label className="block text-xs uppercase text-white/60 mb-1">
                      New Password (leave blank to keep current)
                    </label>
                    <input
                      type="password"
                      value={password}
                      maxLength={48}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Set or change password..."
                      className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 focus:border-[#ff2a85] focus:outline-none text-xs text-white"
                    />
                  </div>
                )}

                <div>
                  <div className="flex justify-between text-xs uppercase text-white/60 mb-1">
                    <span>Max Players</span>
                    <span className="font-mono text-[#ffb347]">{maxPlayers}</span>
                  </div>
                  <input
                    type="range"
                    min={Math.max(2, players.length)}
                    max={20}
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="w-full accent-[#ff2a85]"
                  />
                </div>

                {statusMsg && <div className="text-xs text-[#00f0ff]">{statusMsg}</div>}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2 rounded-lg bg-[#ff2a85] hover:bg-[#ff4294] text-xs font-display font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Apply Changes'}
                </button>
                {saveServerButton}
              </form>
            ) : (
              <div className="rounded-xl bg-black/40 border border-white/10 p-4 text-xs text-white/60">
                Only the room Host can edit server visibility, password, max players, or kick
                players.
              </div>
            )}
            {isHost && (
              <div className="space-y-2 pt-2">
                <h3 className="font-display text-xs uppercase tracking-widest text-[#ffb347] flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  Player Moderation
                </h3>
                <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2 max-h-40 overflow-y-auto">
                  {otherPlayers.length === 0 ? (
                    <div className="text-xs text-white/45">No other players in room yet.</div>
                  ) : (
                    otherPlayers.map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-xs">
                        <span className="text-white/90 truncate">{p.nickname}</span>
                        <button
                          type="button"
                          onClick={() => onKickPlayer(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 border border-rose-400/50 text-rose-200 transition"
                        >
                          <UserX className="w-3 h-3" />
                          Kick
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
              </>
            )}

            <h3 className="font-display text-xs uppercase tracking-widest text-[#00f0ff]">
              PC / Laptop Controls
            </h3>
            <div className="rounded-xl bg-black/40 border border-white/10 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-white/70">Move / Drive</span>
                <span className="font-mono text-cyan-300">W A S D</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Sprint / Car Turbo Nitro</span>
                <span className="font-mono text-cyan-300">Left Shift</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Jump / Handbrake Drift</span>
                <span className="font-mono text-cyan-300">Space</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Drive / Carjack / Lights / Horn</span>
                <span className="font-mono text-cyan-300">F or E / X / H</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Weapons (fists to sniper)</span>
                <span className="font-mono text-cyan-300">1 – 6</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Attack / Shoot &amp; Reload</span>
                <span className="font-mono text-cyan-300">Left Click / R</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Drive-By / Tank / Taxi-Vig Job</span>
                <span className="font-mono text-cyan-300">Click / G</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Camera Mode / Look Behind</span>
                <span className="font-mono text-cyan-300">V / Hold C</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Full Map / Story Journal</span>
                <span className="font-mono text-cyan-300">M / Q</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Shop / Radio / Sky / Rain / Mute</span>
                <span className="font-mono text-cyan-300">B / J / L / K / N</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/70">Chat (/help, /unstuck) / Board</span>
                <span className="font-mono text-cyan-300">T / Tab</span>
              </div>
            </div>


          </div>
        </div>
      </div>

      {localFeedbackTab && (
        <FeedbackModal
          nickname={selfPlayer?.nickname || 'Player'}
          diagnostics={
            selfPlayer
              ? {
                  x: selfPlayer.x,
                  y: selfPlayer.y,
                  z: selfPlayer.z,
                  vehicle: selfPlayer.vehicleId || null,
                }
              : null
          }
          initialTab={localFeedbackTab}
          onClose={() => setLocalFeedbackTab(null)}
        />
      )}
    </div>
  );
}
