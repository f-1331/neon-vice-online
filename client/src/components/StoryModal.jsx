import React from 'react';
import { BookOpen, CheckCircle2, Compass, Play, Sparkles, X } from 'lucide-react';
import { STORY_CHAPTERS } from '../config/storyMissions';

export function CharacterPortrait({ portrait = 'ken', size = 'md' }) {
  const dim = size === 'sm' ? 'w-12 h-12' : 'w-14 h-14';
  const styles = {
    ken: { bg: 'from-[#0ea5e9] to-[#1e3a8a]', suit: '#f8fafc', shirt: '#ff4d94', hair: '#3b2416', glasses: true },
    mercedes: { bg: 'from-[#ec4899] to-[#7e22ce]', suit: '#a855f7', shirt: '#ff70b8', hair: '#2a1612', glasses: false },
    lance: { bg: 'from-[#8b5cf6] to-[#312e81]', suit: '#f8fafc', shirt: '#c084fc', hair: '#141218', glasses: true },
    tommy: { bg: 'from-[#06b6d4] to-[#0f766e]', suit: '#14b2d4', shirt: '#0e7490', hair: '#1f1612', glasses: true },
  };
  const s = styles[portrait] || styles.ken;

  return (
    <div
      className={`${dim} rounded-xl bg-gradient-to-br ${s.bg} border-2 border-white/60 shadow-lg overflow-hidden shrink-0 flex items-end justify-center`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        {/* Shoulders & 80s Collar */}
        <path d="M10 64 Q14 44 32 44 Q50 44 54 64 Z" fill={s.suit} />
        <path d="M25 45 L32 58 L39 45 Z" fill={s.shirt} />
        {/* Neck & Head */}
        <rect x="27" y="36" width="10" height="10" rx="4" fill="#e8b48c" />
        <ellipse cx="32" cy="27" rx="11" ry="13" fill="#eab68c" />
        {/* 1980s Hair */}
        <path
          d="M20 26 Q20 12 32 12 Q44 12 44 26 Q42 18 32 19 Q23 18 20 26 Z"
          fill={s.hair}
        />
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
          </g>
        )}
        <path d="M28 33 Q32 35.5 36 33" stroke="#8f5945" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export default function StoryModal({
  currentChapterIndex = 0,
  storyCompletedAll = false,
  onSelectChapter,
  onOpenMap,
  onReplayIntro,
  onClose,
}) {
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
          className="px-6 py-4 border-b border-white/15 flex items-center justify-between gap-3"
          style={{ background: 'linear-gradient(90deg, rgba(255,42,133,0.28) 0%, rgba(22,12,46,0.98) 55%, rgba(255,216,77,0.18) 100%)' }}
        >
          <div className="flex items-center gap-3">
            <BookOpen className="w-6 h-6 text-[#ffd84d] shrink-0" />
            <div>
              <h2 className="font-script text-3xl text-[#ff5fa2] vc-outline leading-snug">
                Vice City — Story Campaign
              </h2>
              <p className="text-xs text-cyan-200/90 mt-1">
                7-Chapter 1986 Ocean Beach Storyline &bull; Press{' '}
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00f0ff]/15 hover:bg-[#00f0ff]/30 border border-[#00f0ff]/55 text-[#80ecff] text-xs font-display font-bold uppercase tracking-wider transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Intro Cutscene
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-[#ff2a85]/35 text-white transition"
              aria-label="Close Story Journal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Chapters List */}
        <div className="p-4 overflow-y-auto space-y-2.5">
          {STORY_CHAPTERS.map((ch, idx) => {
            const isCompleted = storyCompletedAll || idx < currentChapterIndex;
            const isActive = !storyCompletedAll && idx === currentChapterIndex;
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
                  <div className="font-mono text-sm font-black text-[#52e685]">
                    +${ch.rewardCash}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectChapter?.(idx);
                        onClose?.();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#ff2a85] hover:bg-[#ff4294] text-white font-display font-bold text-[11px] uppercase tracking-wider transition"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      {isActive ? 'Restart' : isCompleted ? 'Replay' : 'Start'}
                    </button>
                    {isActive && onOpenMap && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose?.();
                          onOpenMap?.();
                        }}
                        className="p-1.5 rounded-lg bg-[#00f0ff]/15 hover:bg-[#00f0ff]/30 border border-[#00f0ff]/55 text-[#00f0ff] transition"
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
      </div>
    </div>
  );
}
