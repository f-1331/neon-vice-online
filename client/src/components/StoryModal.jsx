import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Compass, KeyRound, MapPin, Play, Sparkles, X } from 'lucide-react';
import { STORY_CHAPTERS } from '../config/storyMissions';
import { CHEAT_CODES, EASTER_EGGS } from '../config/easterEggs';
import { loadSaveData } from '../net/SaveManager';

const ACTION_TAG_BADGE = {
  AMBUSH: 'bg-[#ff2a85]/20 border-[#ff5fa2]/80 text-pink-200',
  'AI RACE': 'bg-[#00f0ff]/20 border-[#00f0ff]/80 text-[#80ecff]',
  GUNFIGHT: 'bg-rose-500/20 border-rose-400/80 text-rose-200',
  'CONVOY CHASE': 'bg-orange-500/20 border-orange-400/80 text-orange-200',
  ASSAULT: 'bg-fuchsia-500/20 border-fuchsia-400/80 text-fuchsia-200',
  'BANK HEIST': 'bg-amber-400/20 border-[#ffd84d]/80 text-[#ffd84d]',
  'BOSS FIGHT': 'bg-red-500/30 border-red-400/80 text-red-200',
  'CASINO HEIST': 'bg-[#ff2a85]/20 border-[#ffd84d]/80 text-[#ffd84d]',
};

export function CharacterPortrait({ portrait = 'ken', size = 'md' }) {
  const dim = size === 'sm' ? 'w-12 h-12' : 'w-14 h-14';
  const styles = {
    ken: {
      bg: 'from-[#0ea5e9] to-[#1e3a8a]',
      suit: '#f8fafc',
      shirt: '#ff4d94',
      hair: '#3b2416',
      skin: '#eab68c',
      glasses: true,
    },
    mercedes: {
      bg: 'from-[#ec4899] to-[#7e22ce]',
      suit: '#a855f7',
      shirt: '#ff70b8',
      hair: '#2a1612',
      skin: '#eab68c',
      glasses: false,
    },
    lance: {
      bg: 'from-[#8b5cf6] to-[#312e81]',
      suit: '#f8fafc',
      shirt: '#c084fc',
      hair: '#141218',
      skin: '#9c6644',
      glasses: true,
    },
    tommy: {
      bg: 'from-[#06b6d4] to-[#0f766e]',
      suit: '#14b2d4',
      shirt: '#0e7490',
      hair: '#1f1612',
      skin: '#eab68c',
      glasses: true,
    },
    diaz: {
      bg: 'from-[#f59e0b] to-[#991b1b]',
      suit: '#dc2626',
      shirt: '#b91c1c',
      hair: '#1c120d',
      skin: '#d99a6c',
      glasses: true,
      hawaiian: true,
      mustache: true,
    },
    sonny: {
      bg: 'from-[#991b1b] to-[#0f172a]',
      suit: '#18181b',
      shirt: '#f8fafc',
      tie: '#dc2626',
      hair: '#1c1917',
      skin: '#e6b18a',
      glasses: false,
      slickHair: true,
    },
  };
  const s = styles[portrait] || styles.ken;

  return (
    <div
      className={`${dim} rounded-xl bg-gradient-to-br ${s.bg} border-2 border-white/60 shadow-lg overflow-hidden shrink-0 flex items-end justify-center`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        {/* Shoulders & 1986 Suit / Hawaiian Shirt */}
        <path d="M10 64 Q14 44 32 44 Q50 44 54 64 Z" fill={s.suit} />
        <path d="M25 45 L32 58 L39 45 Z" fill={s.shirt} />

        {/* Ricardo Diaz Hawaiian Floral Pattern Accents */}
        {s.hawaiian && (
          <g opacity="0.9">
            <circle cx="19" cy="54" r="2.6" fill="#ffd84d" />
            <circle cx="19" cy="54" r="1.1" fill="#f97316" />
            <circle cx="45" cy="53" r="2.6" fill="#ffd84d" />
            <circle cx="45" cy="53" r="1.1" fill="#f97316" />
            <path d="M15 60 Q21 57 24 62" stroke="#4ade80" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M40 61 Q44 56 49 60" stroke="#4ade80" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <circle cx="23" cy="48" r="1.6" fill="#fde047" />
            <circle cx="41" cy="48" r="1.6" fill="#fde047" />
          </g>
        )}

        {/* Sonny Forelli Sharp Mob Lapels & Silk Tie */}
        {s.tie && (
          <g>
            <path d="M23 45 L29 58 L25 64 L18 50 Z" fill="#27272a" />
            <path d="M41 45 L35 58 L39 64 L46 50 Z" fill="#27272a" />
            <polygon points="30,47 34,47 33,50 31,50" fill={s.tie} />
            <polygon points="31,50 33,50 34.5,63 32,64 29.5,63" fill={s.tie} />
          </g>
        )}

        {/* Neck & Head */}
        <rect x="27" y="36" width="10" height="10" rx="4" fill={s.skin} />
        <ellipse cx="32" cy="27" rx="11" ry="13" fill={s.skin} />

        {/* 1980s Hair (Slicked-back mobster hair for Sonny vs classic 80s hair) */}
        {s.slickHair ? (
          <g>
            <path
              d="M20 25 Q20 11 32 10 Q44 11 44 25 Q43 16 32 16 Q21 16 20 25 Z"
              fill={s.hair}
            />
            <path d="M24 14 Q32 12 40 14" stroke="#52525b" strokeWidth="1.3" fill="none" strokeLinecap="round" />
            <path d="M20.5 22 L22 25" stroke="#a1a1aa" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M43.5 22 L42 25" stroke="#a1a1aa" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        ) : (
          <path
            d="M20 26 Q20 12 32 12 Q44 12 44 26 Q42 18 32 19 Q23 18 20 26 Z"
            fill={s.hair}
          />
        )}

        {/* Wayfarer Sunglasses / Eyes */}
        {s.glasses ? (
          <g>
            <rect x="22" y="23" width="8.5" height="5" rx="1.5" fill="#090612" />
            <rect x="33.5" y="23" width="8.5" height="5" rx="1.5" fill="#090612" />
            <line x1="30.5" y1="25" x2="33.5" y2="25" stroke="#f8fafc" strokeWidth="1.5" />
          </g>
        ) : (
          <g>
            <circle cx="27" cy="26" r="1.7" fill="#1e1b2e" />
            <circle cx="37" cy="26" r="1.7" fill="#1e1b2e" />
            {s.slickHair && (
              <>
                <line x1="24" y1="22.5" x2="30" y2="23.5" stroke={s.hair} strokeWidth="1.6" strokeLinecap="round" />
                <line x1="40" y1="22.5" x2="34" y2="23.5" stroke={s.hair} strokeWidth="1.6" strokeLinecap="round" />
              </>
            )}
          </g>
        )}

        {/* Ricardo Diaz Iconic Mustache */}
        {s.mustache && (
          <path
            d="M26 32.5 Q29 29.8 32 31.2 Q35 29.8 38 32.5 Q35 33.4 32 32.6 Q29 33.4 26 32.5 Z"
            fill={s.hair}
          />
        )}

        <path
          d={s.mustache ? 'M29 34.8 Q32 36.2 35 34.8' : 'M28 33 Q32 35.5 36 33'}
          stroke="#8f5945"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default function StoryModal({
  cash = 0,
  currentChapterIndex = 0,
  storyCompletedAll = false,
  completedChapters = [],
  discoveredEggIds,
  discoveredEggs,
  secrets,
  onSelectChapter,
  onOpenMap,
  onReplayIntro,
  onActivateCheat,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('story');
  const completedSet = new Set(Array.isArray(completedChapters) ? completedChapters : []);
  const resolvedEggs =
    discoveredEggIds ||
    discoveredEggs ||
    secrets?.ids ||
    loadSaveData().discoveredEggs ||
    [];
  const discoveredSet = new Set(Array.isArray(resolvedEggs) ? resolvedEggs : []);
  const foundCount = EASTER_EGGS.filter((egg) => discoveredSet.has(egg.id)).length;

  return (
    <div
      className="fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(5, 3, 14, 0.84)' }}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border-2 border-[#ffd84d]/75 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ backgroundColor: 'rgba(13, 8, 28, 0.97)' }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b border-white/15 flex flex-col gap-3"
          style={{ background: 'linear-gradient(90deg, rgba(255,42,133,0.28) 0%, rgba(22,12,46,0.98) 55%, rgba(255,216,77,0.18) 100%)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BookOpen className="w-6 h-6 text-[#ffd84d] shrink-0" />
              <div>
                <h2 className="font-script text-3xl text-[#ff5fa2] vc-outline leading-snug">
                  Vice City — Story &amp; Secrets
                </h2>
                <p className="text-xs text-cyan-200/90 mt-1">
                  {STORY_CHAPTERS.length} Canonical 1986 Missions, 7 Pashalkalar &amp; 8 Classic Cheat Codes &bull; Press{' '}
                  <span className="font-mono text-[#ffd84d]">Q</span> or{' '}
                  <span className="font-mono text-[#ffd84d]">ESC</span> to close
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onReplayIntro?.();
                  onClose?.();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00f0ff]/20 hover:bg-[#00f0ff]/30 border border-[#00f0ff]/60 text-[#80ecff] text-xs font-display font-bold uppercase tracking-wider transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Intro Cutscene
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg bg-white/10 hover:bg-[#ff2a85]/30 text-white transition"
                aria-label="Close Story Journal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2-Tab Switcher: STORY (7) | SECRETS & CHEATS (X/7) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('story')}
              className={`px-4 py-1.5 rounded-lg font-display text-xs font-bold uppercase tracking-wider border transition ${
                activeTab === 'story'
                  ? 'border-[#ffd84d] text-[#ffd84d] shadow-md'
                  : 'border-white/15 text-white/70 hover:text-white'
              }`}
              style={{
                backgroundColor:
                  activeTab === 'story' ? 'rgba(255, 216, 77, 0.20)' : 'rgba(9, 6, 22, 0.70)',
              }}
            >
              STORY ({STORY_CHAPTERS.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('secrets')}
              className={`px-4 py-1.5 rounded-lg font-display text-xs font-bold uppercase tracking-wider border transition ${
                activeTab === 'secrets'
                  ? 'border-[#c084fc] text-purple-200 shadow-md'
                  : 'border-white/15 text-white/70 hover:text-white'
              }`}
              style={{
                backgroundColor:
                  activeTab === 'secrets' ? 'rgba(168, 85, 247, 0.28)' : 'rgba(9, 6, 22, 0.70)',
              }}
            >
              SECRETS &amp; CHEATS ({foundCount}/{EASTER_EGGS.length})
            </button>
          </div>
        </div>

        {/* Body */}
        {activeTab === 'story' ? (
          <div className="p-4 overflow-y-auto space-y-2.5">
            {STORY_CHAPTERS.map((ch, idx) => {
              const isCompleted = storyCompletedAll || completedSet.has(ch.id) || idx < currentChapterIndex;
              const isActive = !storyCompletedAll && !isCompleted && idx === currentChapterIndex;
              const entryCost = Number(ch.entryCost || 0);
              const needsMoreCash = !isCompleted && entryCost > 0 && cash < entryCost;
              return (
                <div
                  key={ch.id}
                  className={`rounded-xl p-3 border transition flex flex-col sm:flex-row sm:items-center gap-3.5 ${
                    isActive
                      ? 'border-[#ffd84d] shadow-lg'
                      : isCompleted
                      ? 'border-emerald-400/50'
                      : 'border-white/15 hover:border-white/30'
                  }`}
                  style={{
                    backgroundColor: isActive
                      ? 'rgba(42, 22, 18, 0.96)'
                      : isCompleted
                      ? 'rgba(11, 34, 28, 0.94)'
                      : 'rgba(20, 14, 42, 0.94)',
                  }}
                >
                  <CharacterPortrait portrait={ch.portrait} size="sm" />

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/10 text-[#ffd84d] font-bold">
                        CHAPTER {ch.number}/{STORY_CHAPTERS.length}
                      </span>
                      {ch.actionTag && (
                        <span
                          className={`px-2 py-0.5 rounded border font-display text-[10px] font-black uppercase tracking-wider ${
                            ACTION_TAG_BADGE[ch.actionTag] ||
                            'bg-[#ff2a85]/20 border-[#ff5fa2]/80 text-pink-200'
                          }`}
                        >
                          {ch.actionTag}
                        </span>
                      )}
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#80ecff] font-bold uppercase">
                        {ch.stages?.length || 1} STAGES
                      </span>
                      <h3 className="font-display text-sm font-black text-white uppercase tracking-wide">
                        {ch.title}
                      </h3>
                      {isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-[#ff2a85] text-[10px] font-bold uppercase text-white">
                          ACTIVE
                        </span>
                      )}
                      {isCompleted && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold mt-0.5" style={{ color: ch.giverColor }}>
                      {ch.giver} &bull; {ch.giverRole}
                    </div>
                    <p className="text-xs text-white/80 mt-1 leading-relaxed">{ch.briefing}</p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <div className="flex flex-col items-start sm:items-end gap-1">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {entryCost === 0 ? (
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300">
                            FREE START
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200">
                            BUY-IN: ${entryCost.toLocaleString()}
                          </span>
                        )}
                        <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[#52e685]">
                          +${Number(ch.rewardCash || 0).toLocaleString()} REWARD
                        </span>
                      </div>
                      {needsMoreCash && (
                        <span className="font-mono text-[10px] font-bold text-amber-300">
                          Need ${(entryCost - cash).toLocaleString()} more cash (work [G] or Casino [K])
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-display font-bold text-[11px] uppercase tracking-wider select-none">
                          🔒 Completed
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectChapter?.(idx);
                            onClose?.();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#ff2a85] hover:bg-[#ff4294] text-white font-display font-bold text-[11px] uppercase tracking-wider transition"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          {isActive ? 'Restart' : 'Start'}
                        </button>
                      )}
                      {isActive && onOpenMap && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose?.();
                            onOpenMap?.();
                          }}
                          className="p-1.5 rounded-lg bg-[#00f0ff]/20 hover:bg-[#00f0ff]/30 border border-[#00f0ff]/60 text-[#00f0ff] transition"
                          title="View objective on Full Map"
                        >
                          <Compass className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-4 overflow-y-auto space-y-5">
            {/* Section 1: 7 Famous Vice City Easter Eggs (Pashalkalar) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-black uppercase tracking-widest text-purple-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#ffd84d]" />
                  7 Famous Vice City Easter Eggs (Pashalkalar)
                </h3>
                <span className="font-mono text-xs font-bold text-[#ffd84d]">
                  🥚 {foundCount}/{EASTER_EGGS.length} Found
                </span>
              </div>

              <div className="space-y-2">
                {EASTER_EGGS.map((egg, index) => {
                  const found = discoveredSet.has(egg.id);
                  return (
                    <div
                      key={egg.id}
                      className={`rounded-xl p-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                        found ? 'border-emerald-400/60' : 'border-purple-400/30'
                      }`}
                      style={{
                        backgroundColor: found
                          ? 'rgba(11, 34, 28, 0.94)'
                          : 'rgba(22, 14, 44, 0.94)',
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/10 text-purple-200 font-bold">
                            SECRET #{index + 1}
                          </span>
                          <h4 className="font-display text-sm font-black text-white">
                            {egg.name}
                          </h4>
                          {found ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-[10px] font-display font-black uppercase text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" /> FOUND
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/40 text-[10px] font-mono uppercase text-purple-200">
                              RUMOR
                            </span>
                          )}
                        </div>
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#80ecff]">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{egg.area}</span>
                        </div>
                        <p className="text-xs text-white/80 mt-1 leading-relaxed">{egg.hint}</p>
                      </div>

                      <div className="font-mono text-sm font-black text-[#52e685] shrink-0">
                        +${egg.reward}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 2: 8 Classic GTA Vice City Cheat Codes */}
            <div className="space-y-2.5 pt-2 border-t border-white/15">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xs font-black uppercase tracking-widest text-[#ff70b8] flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#00f0ff]" />
                  8 Classic GTA Vice City Cheat Codes
                </h3>
                <span className="text-[11px] font-semibold text-[#ffd84d]">
                  Type on your keyboard anytime OR click ACTIVATE!
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CHEAT_CODES.map((cheat) => (
                  <div
                    key={cheat.code}
                    className="rounded-xl p-3 border border-[#00f0ff]/30 flex flex-col justify-between gap-2"
                    style={{ backgroundColor: 'rgba(18, 12, 38, 0.95)' }}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-mono text-xs font-black tracking-wider px-2 py-0.5 rounded border border-[#ff5fa2]/70 text-[#ffd84d]"
                          style={{ backgroundColor: 'rgba(255, 42, 133, 0.22)' }}
                        >
                          {cheat.code}
                        </span>
                        <span className="text-[11px] font-display font-bold text-[#80ecff] truncate">
                          {cheat.label}
                        </span>
                      </div>
                      <p className="text-xs text-white/80 leading-snug">{cheat.desc}</p>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          onActivateCheat?.(cheat.code);
                          onClose?.();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00f0ff]/20 hover:bg-[#ff2a85] border border-[#00f0ff]/70 hover:border-white text-[#80ecff] hover:text-white font-display font-black text-[10px] uppercase tracking-wider transition"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        ACTIVATE
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
