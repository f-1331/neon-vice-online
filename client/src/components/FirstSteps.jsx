import React, { useEffect, useState } from 'react';

const SEEN_KEY = 'solmar-first-steps';

const STEPS = [
  ['Move', 'W A S D, Shift to run, Space to jump'],
  ['Look', 'Click the city, then move the mouse (Esc frees it)'],
  ['Drive', 'F or E next to any car'],
  ['Fight', 'Left click to hit or shoot, 1-6 for weapons'],
  ['Go', 'Follow the golden Story beacon (M map, Q story)'],
];

const alreadySeen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

export default function FirstSteps({ hidden }) {
  const [seen, setSeen] = useState(alreadySeen);

  const dismiss = () => {
    setSeen(true);
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // private mode: it stays closed until the next visit
    }
  };

  useEffect(() => {
    if (seen || hidden) return undefined;
    const onKey = (e) => {
      // Enter on a focused field or button belongs to that control
      if (e.code === 'Enter' && !e.target?.closest?.('input, textarea, button, [role="button"]')) dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [seen, hidden]);

  if (seen || hidden) return null;

  return (
    <div
      className="pointer-events-auto absolute top-[32%] left-[calc(50%+115px)] w-60 rounded-xl border border-[#00f0ff]/70 p-3 text-[11px] text-white shadow-xl"
      style={{ backgroundColor: 'rgba(9, 6, 22, 0.92)' }}
    >
      <div className="font-display font-black uppercase tracking-wider text-[#ffd84d] mb-1.5">
        First steps
      </div>
      <dl className="space-y-1 leading-snug">
        {STEPS.map(([label, text]) => (
          <div key={label} className="flex gap-2">
            <dt className="w-9 shrink-0 font-bold text-[#7ee8fa]">{label}</dt>
            <dd className="text-white/90">{text}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          dismiss();
        }}
        className="mt-2 w-full py-1 rounded-lg bg-[#00f0ff]/20 hover:bg-[#00f0ff]/35 border border-[#00f0ff]/60 font-display font-bold uppercase tracking-wider text-[#80ecff] transition"
      >
        Got it [Enter]
      </button>
    </div>
  );
}
