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

export function CharacterPortrait({ portrait = 'odette', size = 'md' }) {
  const dim = size === 'sm' ? 'w-12 h-12' : 'w-14 h-14';
  const styles = {
    odette: {
      bg: 'from-[#4338ca] to-[#0f172a]',
      suit: '#0f766e',
      shirt: '#fde68a',
      hair: '#d6d3d1',
      skin: '#8d5b3f',
      headphones: true,
    },
    juno: {
      bg: 'from-[#f97316] to-[#7c2d12]',
      suit: '#facc15',
      shirt: '#1f2937',
      hair: '#7f1d1d',
      skin: '#c98d66',
    },
    bram: {
      bg: 'from-[#0891b2] to-[#164e63]',
      suit: '#1e3a5f',
      shirt: '#e2e8f0',
      hair: '#0b0b0d',
      skin: '#5b3a29',
      cap: '#f97316',
    },
    courier: {
      bg: 'from-[#8b7bff] to-[#1e1b4b]',
      suit: '#2b2f3a',
      shirt: '#ffb020',
      hair: '#3f2d20',
      skin: '#d9a27c',
    },
    thorne: {
      bg: 'from-[#94a3b8] to-[#1e293b]',
      suit: '#cbd5e1',
      shirt: '#0f172a',
      hair: '#f8fafc',
      skin: '#ecc8ae',
      glasses: true,
    },
    pilar: { bg: 'from-[#65a30d] to-[#1a2e05]', suit: '#f4f1ea', shirt: '#a3e635', hair: '#2e1d13', skin: '#e2ab80', long: true },
    dez: { bg: 'from-[#fbbf24] to-[#9a3412]', suit: '#f97316', shirt: '#fef3c7', hair: '#a9702f', skin: '#f3cba8', glasses: true },
    mako: { bg: 'from-[#38bdf8] to-[#0c4a6e]', suit: '#0ea5e9', shirt: '#f4f4f0', hair: '#17120f', skin: '#e2ab80', long: true },
    krall: { bg: 'from-[#9f1239] to-[#111827]', suit: '#111827', shirt: '#f43f5e', hair: '#dcb468', skin: '#f3cba8', long: true, glasses: true },
    foreman: { bg: 'from-[#64748b] to-[#1e293b]', suit: '#6b7280', shirt: '#9aa3ad', hair: '#17120f', skin: '#d99a70', cap: '#9ca3af' },
  };
  const s = styles[portrait] || styles.odette;

  return (
    <div
      className={`${dim} rounded-xl bg-gradient-to-br ${s.bg} border-2 border-white/60 shadow-lg overflow-hidden shrink-0 flex items-end justify-center`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        {/* Shoulders & 1986 Outfit */}
        <path d="M10 64 Q14 44 32 44 Q50 44 54 64 Z" fill={s.suit} />
        <path d="M25 45 L32 58 L39 45 Z" fill={s.shirt} />

        {s.long && <path d="M19 28 Q18 11 32 11 Q46 11 45 28 L47 46 L17 46 Z" fill={s.hair} />}

        {/* Neck & Head */}
        <rect x="27" y="36" width="10" height="10" rx="4" fill={s.skin} />
        <ellipse cx="32" cy="27" rx="11" ry="13" fill={s.skin} />

        {/* Hair, headphones and cap */}
        <path d="M20 26 Q20 12 32 12 Q44 12 44 26 Q42 18 32 19 Q23 18 20 26 Z" fill={s.hair} />
        {s.headphones && (
          <g>
            <path d="M19 27 Q19 9 32 9 Q45 9 45 27" stroke="#fb7185" strokeWidth="2.4" fill="none" />
            <rect x="16.5" y="24" width="5" height="9" rx="2.5" fill="#fb7185" />
            <rect x="42.5" y="24" width="5" height="9" rx="2.5" fill="#fb7185" />
          </g>
        )}
        {s.cap && <path d="M20 21 Q20 10 32 10 Q44 10 44 19 L51 21 L51 23 L20 22 Z" fill={s.cap} />}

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

        {/* Marlow Iconic Mustache */}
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(5, 3, 14, 0.84)' }}
    >
      <div
        role="dialog" aria-modal="true" aria-label="Story journal" tabIndex={-1} className="w-full max-w-3xl rounded-xl border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ backgroundColor: 'rgba(13, 8, 28, 0.97)' }}
      >
        {/* Header */}
        <div
          className="win-head px-6 py-3 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BookOpen className="w-6 h-6 text-[#ffd84d] shrink-0" />
              <div>
                <h2 className="win-title">
                  Solmar — Story &amp; Secrets
                </h2>
                <p className="text-xs text-cyan-200/90 mt-1">
                  {STORY_CHAPTERS.length} Original Missions, 7 Secrets &amp; 8 Cheat Codes &bull; Press{' '}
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
              const isCompleted = storyCompletedAll || completedSet.has(ch.id);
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
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/10 text-[#ffd84d] font-bold">
                        CHAPTER {ch.number}/{STORY_CHAPTERS.length}
                      </span>
                      {ch.actionTag && (
                        <span
                          className={`px-2 py-0.5 rounded border font-display text-xs font-black uppercase tracking-wider ${
                            ACTION_TAG_BADGE[ch.actionTag] ||
                            'bg-[#ff2a85]/20 border-[#ff5fa2]/80 text-pink-200'
                          }`}
                        >
                          {ch.actionTag}
                        </span>
                      )}
                      <span className="font-mono text-xs px-2 py-0.5 rounded border border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#80ecff] font-bold uppercase">
                        {ch.stages?.length || 1} STAGES
                      </span>
                      <h3 className="order-first basis-full font-display text-sm font-black text-white uppercase tracking-wide">
                        {ch.title}
                      </h3>
                      {isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-[#ff2a85] text-xs font-bold uppercase text-white">
                          ACTIVE
                        </span>
                      )}
                      {isCompleted && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold mt-0.5" style={{ color: ch.giverColor }}>
                      {ch.giver} &bull; {ch.giverRole}
                    </div>
                    <p className="text-xs text-white/80 mt-1 leading-relaxed">{ch.briefing}</p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <div className="flex flex-col items-start sm:items-end gap-1">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {entryCost === 0 ? (
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300">
                            FREE START
                          </span>
                        ) : (
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200">
                            BUY-IN: ${entryCost.toLocaleString('en-US')}
                          </span>
                        )}
                        <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[#52e685]">
                          +${Number(ch.rewardCash || 0).toLocaleString('en-US')} REWARD
                        </span>
                      </div>
                      {needsMoreCash && (
                        <span className="font-mono text-xs font-bold text-amber-300">
                          Need ${(entryCost - cash).toLocaleString('en-US')} more cash (work [G] or Casino [K])
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-display font-bold text-xs uppercase tracking-wider select-none">
                          🔒 Completed
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectChapter?.(idx);
                            onClose?.();
                          }}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-display font-bold text-xs uppercase tracking-wider transition ${needsMoreCash ? 'bg-white/10 text-white/60' : 'bg-[#ff2a85] hover:bg-[#ff4294] text-white'}`}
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
            {/* Section 1: 7 Famous Solmar Easter Eggs */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-black uppercase tracking-widest text-purple-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#ffd84d]" />
                  7 Famous Solmar Easter Eggs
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
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/10 text-purple-200 font-bold">
                            SECRET #{index + 1}
                          </span>
                          <h4 className="font-display text-sm font-black text-white">
                            {egg.name}
                          </h4>
                          {found ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-xs font-display font-black uppercase text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" /> FOUND
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/40 text-xs font-mono uppercase text-purple-200">
                              RUMOR
                            </span>
                          )}
                        </div>
                        <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#80ecff]">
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

            {/* Section 2: 8 Classic Solmar Cheat Codes */}
            <div className="space-y-2.5 pt-2 border-t border-white/15">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xs font-black uppercase tracking-widest text-[#ff70b8] flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#00f0ff]" />
                  8 Classic Solmar Cheat Codes
                </h3>
                <span className="text-xs font-semibold text-[#ffd84d]">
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
                        <span className="text-xs font-display font-bold text-[#80ecff] truncate">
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00f0ff]/20 hover:bg-[#ff2a85] border border-[#00f0ff]/70 hover:border-white text-[#80ecff] hover:text-white font-display font-black text-xs uppercase tracking-wider transition"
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
