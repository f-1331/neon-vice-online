import React, { useEffect, useRef, useState } from 'react';
import { hasFoundFeet } from './hudFeed';

const SEEN_KEY = 'solmar-first-steps';

const STEPS = [
  ['Move', 'W A S D, Shift runs'],
  ['Look', 'Click the city (Esc frees)'],
  ['Drive', 'F or E next to a car'],
  ['Fight', 'Click, 1-6 weapons'],
  ['Go', 'Gold beacon, M for map'],
];

const alreadySeen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

export default function FirstSteps({ hidden, self, driving }) {
  const [seen, setSeen] = useState(alreadySeen);
  const fromRef = useRef(null);

  const dismiss = () => {
    setSeen(true);
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // private mode: it stays closed until the next visit
    }
  };

  useEffect(() => {
    if (seen) return;
    // Driving hides the card too, so it counts before the hidden check
    if (driving) return dismiss();
    // A cutscene or a window moves the player for them: start measuring again afterwards
    if (hidden || !self) {
      fromRef.current = null;
      return;
    }
    fromRef.current ||= { x: self.x, z: self.z };
    if (hasFoundFeet(fromRef.current, self)) dismiss();
  }, [seen, hidden, self, driving]);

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
    <aside
      aria-label="First steps"
      className="hud-panel pointer-events-auto absolute right-4 top-[40%] w-60 p-3 text-xs text-white [@media(max-height:500px)]:bottom-4 [@media(max-height:500px)]:top-auto"
    >
      <div className="flex items-center justify-between">
        <h2 className="hud-title text-[#ffd84d]">First steps</h2>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            dismiss();
          }}
          className="rounded px-1.5 text-white/70 transition hover:text-white"
          aria-label="Got it, close first steps"
        >
          <span className="hud-key">Enter</span> ×
        </button>
      </div>
      <dl className="mt-2 space-y-1">
        {STEPS.map(([label, text]) => (
          <div key={label} className="flex gap-2">
            <dt className="w-10 shrink-0 font-bold text-[#7ee8fa]">{label}</dt>
            <dd className="text-white/90">{text}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
