import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, DollarSign, Flame, Play, RefreshCw, Sparkles, X, Zap } from 'lucide-react';

const BET_AMOUNTS = [25, 100, 250, 500];

const SLOT_SYMBOLS = ['🍒', '🌴', '💎', '7️⃣', '🚗', '👑'];

const ROULETTE_RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

const ROULETTE_CHOICES = [
  { id: 'red', label: 'RED 2x', mult: 2, badgeClass: 'border-rose-400/70 bg-rose-500/20 text-rose-200' },
  { id: 'black', label: 'BLACK 2x', mult: 2, badgeClass: 'border-slate-400/70 bg-slate-800/80 text-slate-100' },
  { id: 'even', label: 'EVEN 2x', mult: 2, badgeClass: 'border-[#00f0ff]/70 bg-[#00f0ff]/20 text-[#80ecff]' },
  { id: 'odd', label: 'ODD 2x', mult: 2, badgeClass: 'border-[#ff5fa2]/70 bg-[#ff2a85]/20 text-pink-200' },
  { id: 'zero', label: 'ZERO 0 — 14x', mult: 14, badgeClass: 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200' },
];

const SUITS = [
  { symbol: '♠', red: false },
  { symbol: '♥', red: true },
  { symbol: '♦', red: true },
  { symbol: '♣', red: false },
];

const RANKS = [
  { label: 'A', value: 11 },
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '4', value: 4 },
  { label: '5', value: 5 },
  { label: '6', value: 6 },
  { label: '7', value: 7 },
  { label: '8', value: 8 },
  { label: '9', value: 9 },
  { label: '10', value: 10 },
  { label: 'J', value: 10 },
  { label: 'Q', value: 10 },
  { label: 'K', value: 10 },
];

function createShuffledDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ label: rank.label, value: rank.value, suit: suit.symbol, red: suit.red });
    }
  }
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function scoreHand(cards) {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    total += card.value;
    if (card.label === 'A') aces += 1;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function getRouletteColor(num) {
  if (num === 0) return 'green';
  return ROULETTE_RED_NUMBERS.has(num) ? 'red' : 'black';
}

function evaluateSlotsOutcome(reels, bet) {
  const [a, b, c] = reels;
  let multiplier = 0;
  let label = 'No match — house takes the spin.';
  if (a === '7️⃣' && b === '7️⃣' && c === '7️⃣') {
    multiplier = 12;
    label = 'TRIPLE LUCKY 7s JACKPOT! 12x Payout!';
  } else if (a === b && b === c) {
    multiplier = 5;
    label = `TRIPLE ${a}! 5x Payout!`;
  } else if (a === b || b === c || a === c) {
    multiplier = 2;
    label = 'NEON PAIR! 2x Payout!';
  }
  const payout = bet * multiplier;
  const netDelta = payout - bet;
  return { reels, multiplier, payout, netDelta, won: payout > 0, label };
}

function evaluateRouletteOutcome(number, choice, bet) {
  const color = getRouletteColor(number);
  let mult = 0;
  if (choice === 'red' && number !== 0 && color === 'red') mult = 2;
  else if (choice === 'black' && number !== 0 && color === 'black') mult = 2;
  else if (choice === 'even' && number !== 0 && number % 2 === 0) mult = 2;
  else if (choice === 'odd' && number !== 0 && number % 2 === 1) mult = 2;
  else if (choice === 'zero' && number === 0) mult = 14;

  const payout = bet * mult;
  const netDelta = payout - bet;
  return {
    number,
    color,
    multiplier: mult,
    payout,
    netDelta,
    won: payout > 0,
    label:
      payout > 0
        ? `Hit ${number} (${color.toUpperCase()})! Won $${payout.toLocaleString()}!`
        : `Rolled ${number} (${color.toUpperCase()}). Better luck next spin!`,
  };
}

function PlayingCard({ card, hidden = false }) {
  if (hidden) {
    return (
      <div
        className="w-12 h-16 sm:w-14 sm:h-20 rounded-lg border-2 border-[#ff5fa2]/80 flex items-center justify-center shadow-lg select-none"
        style={{
          background: 'linear-gradient(135deg, rgba(255,42,133,0.35), rgba(0,240,255,0.25))',
        }}
      >
        <span className="font-display text-[10px] font-black tracking-widest text-[#ffd84d]">
          VICE
        </span>
      </div>
    );
  }
  return (
    <div className="w-12 h-16 sm:w-14 sm:h-20 rounded-lg bg-slate-50 border-2 border-white shadow-lg flex flex-col justify-between p-1.5 select-none">
      <div
        className={`text-xs font-mono font-black leading-none ${
          card.red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        {card.label}
      </div>
      <div
        className={`text-lg text-center leading-none ${
          card.red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        {card.suit}
      </div>
      <div
        className={`text-xs font-mono font-black leading-none self-end ${
          card.red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        {card.label}
      </div>
    </div>
  );
}

export default function CasinoModal({
  cash = 0,
  casinoName = 'Vice Grand Casino',
  onCasinoBet,
  onSound,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('slots');
  const [bet, setBet] = useState(25);
  const [banner, setBanner] = useState({ text: '', tone: 'neutral' });
  const [busy, setBusy] = useState(false);

  // Slots state
  const [reels, setReels] = useState(['7️⃣', '💎', '👑']);
  const [spinningSlots, setSpinningSlots] = useState(false);

  // Roulette state
  const [rouletteChoice, setRouletteChoice] = useState('red');
  const [rouletteNumber, setRouletteNumber] = useState(7);
  const [spinningRoulette, setSpinningRoulette] = useState(false);

  // Blackjack state
  const [bjPhase, setBjPhase] = useState('idle'); // 'idle' | 'playing' | 'settling' | 'done'
  const [bjActiveBet, setBjActiveBet] = useState(25);
  const [playerHand, setPlayerHand] = useState([]);
  const [dealerHand, setDealerHand] = useState([]);
  const deckRef = useRef([]);

  const intervalRef = useRef(null);
  const timeoutRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const clearTimers = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const isBroke = cash < 25;
  const canAffordBet = cash >= bet;

  const playerScore = useMemo(() => scoreHand(playerHand), [playerHand]);
  const dealerVisibleScore = useMemo(() => {
    if (bjPhase === 'playing' && dealerHand.length > 0) {
      return scoreHand([dealerHand[0]]);
    }
    return scoreHand(dealerHand);
  }, [bjPhase, dealerHand]);

  // 1. NEON SLOTS
  const handleSpinSlots = async () => {
    if (busy || spinningSlots || !canAffordBet) return;
    clearTimers();
    setBusy(true);
    setSpinningSlots(true);
    onSound?.spin?.();
    setBanner({ text: 'Spinning the 1986 Neon Reels...', tone: 'neutral' });

    const generatedReels = [
      SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
      SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
      SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
    ];
    const clientOutcome = evaluateSlotsOutcome(generatedReels, bet);

    intervalRef.current = setInterval(() => {
      if (!mountedRef.current) return;
      setReels([
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
      ]);
    }, 80);

    let res = null;
    try {
      res = await onCasinoBet?.({
        game: 'slots',
        bet,
        choice: 'spin',
        clientOutcome,
      });
    } catch (err) {
      res = { ok: false, error: err?.message || 'Casino bet failed.' };
    }

    timeoutRef.current = setTimeout(() => {
      if (!mountedRef.current) return;
      clearTimers();
      setSpinningSlots(false);
      setBusy(false);

      if (res && res.ok === false) {
        setBanner({ text: res.error || 'Bet declined by casino.', tone: 'loss' });
        return;
      }

      const finalReels = res?.reels || res?.outcome?.reels || clientOutcome.reels;
      const evaluated = evaluateSlotsOutcome(finalReels, bet);
      const netDelta = Number.isFinite(Number(res?.netDelta))
        ? Number(res.netDelta)
        : Number.isFinite(Number(res?.payout))
        ? Number(res.payout) - bet
        : evaluated.netDelta;
      const payout = Number.isFinite(Number(res?.payout))
        ? Number(res.payout)
        : bet + netDelta;

      setReels(finalReels);
      if (netDelta > 0) {
        onSound?.win?.(evaluated.multiplier >= 5 || netDelta >= bet * 4);
        setBanner({
          text: `${evaluated.label} (+$${netDelta.toLocaleString()} net / $${payout.toLocaleString()} payout)`,
          tone: 'win',
        });
      } else {
        setBanner({
          text: `${evaluated.label} (-$${bet.toLocaleString()})`,
          tone: 'loss',
        });
      }
    }, 680);
  };

  // 2. MIAMI ROULETTE
  const handleSpinRoulette = async (overrideChoice) => {
    const activeChoice = overrideChoice || rouletteChoice;
    if (overrideChoice) setRouletteChoice(overrideChoice);
    if (busy || spinningRoulette || !canAffordBet) return;

    clearTimers();
    setBusy(true);
    setSpinningRoulette(true);
    onSound?.spin?.();
    setBanner({
      text: `Bet $${bet.toLocaleString()} on ${activeChoice.toUpperCase()} — spinning wheel...`,
      tone: 'neutral',
    });

    const rolled = Math.floor(Math.random() * 37);
    const clientOutcome = evaluateRouletteOutcome(rolled, activeChoice, bet);

    intervalRef.current = setInterval(() => {
      if (!mountedRef.current) return;
      setRouletteNumber(Math.floor(Math.random() * 37));
    }, 70);

    let res = null;
    try {
      res = await onCasinoBet?.({
        game: 'roulette',
        bet,
        choice: activeChoice,
        clientOutcome,
      });
    } catch (err) {
      res = { ok: false, error: err?.message || 'Roulette bet failed.' };
    }

    timeoutRef.current = setTimeout(() => {
      if (!mountedRef.current) return;
      clearTimers();
      setSpinningRoulette(false);
      setBusy(false);

      if (res && res.ok === false) {
        setBanner({ text: res.error || 'Bet declined by casino.', tone: 'loss' });
        return;
      }

      const finalNum = Number.isFinite(Number(res?.number ?? res?.outcome?.number))
        ? Number(res?.number ?? res?.outcome?.number)
        : clientOutcome.number;
      const evaluated = evaluateRouletteOutcome(finalNum, activeChoice, bet);
      const netDelta = Number.isFinite(Number(res?.netDelta))
        ? Number(res.netDelta)
        : Number.isFinite(Number(res?.payout))
        ? Number(res.payout) - bet
        : evaluated.netDelta;

      setRouletteNumber(finalNum);
      if (netDelta > 0) {
        onSound?.win?.(evaluated.multiplier >= 10 || netDelta >= bet * 5);
        setBanner({
          text: `${evaluated.label} (+$${netDelta.toLocaleString()} net)`,
          tone: 'win',
        });
      } else {
        setBanner({
          text: `${evaluated.label} (-$${bet.toLocaleString()})`,
          tone: 'loss',
        });
      }
    }, 720);
  };

  // 3. HIGH-STAKES BLACKJACK
  const settleBlackjack = async ({ activeBet, choice, netDelta, won, summary }) => {
    setBjPhase('settling');
    setBusy(true);
    let res = null;
    try {
      res = await onCasinoBet?.({
        game: 'blackjack',
        bet: activeBet,
        choice,
        netDelta,
        won,
        summary,
        clientOutcome: {
          netDelta,
          payout: activeBet + netDelta,
          won,
          summary,
        },
      });
    } catch (err) {
      res = { ok: false, error: err?.message || 'Blackjack settlement failed.' };
    }
    if (!mountedRef.current) return;
    setBusy(false);
    setBjPhase('done');

    if (res && res.ok === false) {
      setBanner({ text: res.error || 'Hand settlement failed.', tone: 'loss' });
      return;
    }

    const finalDelta = Number.isFinite(Number(res?.netDelta)) ? Number(res.netDelta) : netDelta;
    if (finalDelta > 0) {
      onSound?.win?.(finalDelta > activeBet);
    }
    setBanner({
      text:
        finalDelta > 0
          ? `${summary} (+$${finalDelta.toLocaleString()})`
          : finalDelta === 0
          ? `${summary} ($0 change)`
          : `${summary} (-$${Math.abs(finalDelta).toLocaleString()})`,
      tone: finalDelta > 0 ? 'win' : finalDelta === 0 ? 'neutral' : 'loss',
    });
  };

  const handleDealBlackjack = async () => {
    if (busy || bjPhase === 'playing' || !canAffordBet) return;
    onSound?.deal?.();
    const deck = createShuffledDeck();
    const pHand = [deck.pop(), deck.pop()];
    const dHand = [deck.pop(), deck.pop()];
    deckRef.current = deck;

    setPlayerHand(pHand);
    setDealerHand(dHand);
    setBjActiveBet(bet);

    const pTotal = scoreHand(pHand);
    const dTotal = scoreHand(dHand);

    if (pTotal === 21 || dTotal === 21) {
      if (pTotal === 21 && dTotal === 21) {
        await settleBlackjack({
          activeBet: bet,
          choice: 'deal',
          netDelta: 0,
          won: false,
          summary: 'Push! Both you and the Vice Dealer hit natural 21.',
        });
      } else if (pTotal === 21) {
        await settleBlackjack({
          activeBet: bet,
          choice: 'deal',
          netDelta: Math.round(bet * 1.5),
          won: true,
          summary: 'BLACKJACK! Natural 21 pays 3:2!',
        });
      } else {
        await settleBlackjack({
          activeBet: bet,
          choice: 'deal',
          netDelta: -bet,
          won: false,
          summary: 'Vice Dealer revealed natural Blackjack.',
        });
      }
      return;
    }

    setBjPhase('playing');
    setBanner({
      text: `Hand dealt ($${bet.toLocaleString()}). Hit, Stand, or Double Down!`,
      tone: 'neutral',
    });
  };

  const resolveDealerTurn = async (finalPlayerHand, activeBet, actionChoice) => {
    const deck = [...deckRef.current];
    const nextDealer = [...dealerHand];
    while (scoreHand(nextDealer) < 17 && deck.length > 0) {
      nextDealer.push(deck.pop());
    }
    deckRef.current = deck;
    setDealerHand(nextDealer);

    const pTotal = scoreHand(finalPlayerHand);
    const dTotal = scoreHand(nextDealer);

    if (dTotal > 21) {
      await settleBlackjack({
        activeBet,
        choice: actionChoice,
        netDelta: activeBet,
        won: true,
        summary: `Dealer busted with ${dTotal}! You win!`,
      });
    } else if (pTotal > dTotal) {
      await settleBlackjack({
        activeBet,
        choice: actionChoice,
        netDelta: activeBet,
        won: true,
        summary: `Your ${pTotal} beats Dealer's ${dTotal}!`,
      });
    } else if (pTotal === dTotal) {
      await settleBlackjack({
        activeBet,
        choice: actionChoice,
        netDelta: 0,
        won: false,
        summary: `Push at ${pTotal} — bet returned.`,
      });
    } else {
      await settleBlackjack({
        activeBet,
        choice: actionChoice,
        netDelta: -activeBet,
        won: false,
        summary: `Dealer's ${dTotal} beats your ${pTotal}.`,
      });
    }
  };

  const handleBlackjackHit = async () => {
    if (busy || bjPhase !== 'playing') return;
    onSound?.deal?.();
    const deck = [...deckRef.current];
    if (deck.length === 0) return;
    const nextHand = [...playerHand, deck.pop()];
    deckRef.current = deck;
    setPlayerHand(nextHand);

    const pTotal = scoreHand(nextHand);
    if (pTotal > 21) {
      await settleBlackjack({
        activeBet: bjActiveBet,
        choice: 'hit',
        netDelta: -bjActiveBet,
        won: false,
        summary: `Bust at ${pTotal}! Dealer wins.`,
      });
    } else if (pTotal === 21) {
      await resolveDealerTurn(nextHand, bjActiveBet, 'hit');
    }
  };

  const handleBlackjackStand = async () => {
    if (busy || bjPhase !== 'playing') return;
    await resolveDealerTurn(playerHand, bjActiveBet, 'stand');
  };

  const handleBlackjackDouble = async () => {
    if (busy || bjPhase !== 'playing' || playerHand.length !== 2 || cash < bjActiveBet * 2) return;
    const doubledBet = bjActiveBet * 2;
    setBjActiveBet(doubledBet);
    onSound?.deal?.();

    const deck = [...deckRef.current];
    if (deck.length === 0) return;
    const nextHand = [...playerHand, deck.pop()];
    deckRef.current = deck;
    setPlayerHand(nextHand);

    const pTotal = scoreHand(nextHand);
    if (pTotal > 21) {
      await settleBlackjack({
        activeBet: doubledBet,
        choice: 'double',
        netDelta: -doubledBet,
        won: false,
        summary: `Doubled & busted at ${pTotal}!`,
      });
    } else {
      await resolveDealerTurn(nextHand, doubledBet, 'double');
    }
  };

  const rouletteColor = getRouletteColor(rouletteNumber);
  const rouletteBadgeStyle =
    rouletteColor === 'green'
      ? 'bg-emerald-500 border-emerald-200 text-slate-950'
      : rouletteColor === 'red'
      ? 'bg-rose-600 border-rose-200 text-white'
      : 'bg-slate-900 border-slate-300 text-white';

  const tabs = [
    { id: 'slots', label: 'NEON SLOTS', icon: Zap },
    { id: 'roulette', label: 'MIAMI ROULETTE', icon: RefreshCw },
    { id: 'blackjack', label: 'BLACKJACK', icon: Crown },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
      <div
        className="w-full max-w-2xl rounded-2xl border-2 border-[#ffd84d]/70 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ backgroundColor: 'rgba(13, 8, 28, 0.96)' }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3"
          style={{
            background:
              'linear-gradient(90deg, rgba(255, 216, 77, 0.22) 0%, rgba(255, 42, 133, 0.22) 55%, rgba(0, 240, 255, 0.18) 100%)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#ffd84d]/20 border border-[#ffd84d]/60 flex items-center justify-center text-[#ffd84d] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-black uppercase tracking-wider text-white">
                {casinoName}
              </h2>
              <p className="text-[11px] text-[#80ecff]">
                1986 High-Roller Floor &bull; Slots, Roulette &amp; Blackjack
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className="flex items-center gap-1 font-mono text-sm font-bold text-emerald-400 px-3 py-1 rounded-lg border border-emerald-400/50"
              style={{ backgroundColor: 'rgba(5, 20, 16, 0.85)' }}
            >
              <DollarSign className="w-3.5 h-3.5" />
              {cash.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition"
              aria-label="Close Casino"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3-Game Tabs */}
        <div
          className="px-5 pt-3 pb-2 border-b border-white/10 grid grid-cols-3 gap-2"
          style={{ backgroundColor: 'rgba(8, 5, 20, 0.80)' }}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={busy || spinningSlots || spinningRoulette || bjPhase === 'playing'}
                onClick={() => {
                  setActiveTab(tab.id);
                  setBanner({ text: '', tone: 'neutral' });
                }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-display text-[11px] font-bold uppercase tracking-wider border transition disabled:opacity-50 ${
                  active
                    ? 'bg-[#ffd84d]/20 border-[#ffd84d] text-[#ffd84d] shadow-lg'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:border-white/25'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Broke State Banner */}
          {isBroke && (
            <div
              className="p-3.5 rounded-xl border border-amber-400/60 text-xs text-amber-100 flex items-center gap-2.5"
              style={{ backgroundColor: 'rgba(46, 28, 6, 0.80)' }}
            >
              <Flame className="w-4 h-4 text-[#ffd84d] shrink-0" />
              <span>
                Out of chips! Work Courier [G], Taxi [G], or Story Missions to earn cash.
              </span>
            </div>
          )}

          {/* Bet Selector */}
          <div
            className="p-3 rounded-xl border border-white/10 flex flex-wrap items-center justify-between gap-2"
            style={{ backgroundColor: 'rgba(5, 3, 14, 0.70)' }}
          >
            <span className="font-display text-[11px] font-bold uppercase tracking-wider text-white/75">
              Chip Wager:
            </span>
            <div className="flex items-center gap-2">
              {BET_AMOUNTS.map((amt) => {
                const selected = bet === amt;
                const affordable = cash >= amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    disabled={busy || spinningSlots || spinningRoulette || bjPhase === 'playing'}
                    onClick={() => setBet(amt)}
                    className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold border transition ${
                      selected
                        ? 'bg-[#ff2a85]/30 border-[#ff5fa2] text-white shadow-md'
                        : affordable
                        ? 'bg-white/5 border-white/15 text-white/80 hover:border-[#ffd84d]/60'
                        : 'bg-white/5 border-white/10 text-white/30'
                    }`}
                  >
                    ${amt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* TAB 1: NEON SLOTS */}
          {activeTab === 'slots' && (
            <div className="space-y-4">
              <div
                className="p-5 rounded-2xl border-2 border-[#ff5fa2]/50 flex flex-col items-center gap-4"
                style={{ backgroundColor: 'rgba(18, 10, 36, 0.90)' }}
              >
                <div className="flex items-center gap-3 sm:gap-4">
                  {reels.map((symbol, idx) => (
                    <div
                      key={idx}
                      className={`w-20 h-24 sm:w-24 sm:h-28 rounded-2xl border-2 flex items-center justify-center text-4xl sm:text-5xl shadow-inner transition-transform ${
                        spinningSlots
                          ? 'border-[#00f0ff] scale-95 animate-pulse'
                          : 'border-[#ffd84d]/70'
                      }`}
                      style={{ backgroundColor: 'rgba(5, 3, 14, 0.90)' }}
                    >
                      {symbol}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-white/75">
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[#ffd84d]">
                    7️⃣7️⃣7️⃣ = 12x
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#ff2a85]/20 border border-[#ff5fa2]/40 text-pink-200">
                    Triple = 5x
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#00f0ff]/20 border border-[#00f0ff]/40 text-[#80ecff]">
                    Pair = 2x
                  </span>
                </div>

                <button
                  type="button"
                  disabled={!canAffordBet || busy || spinningSlots}
                  onClick={handleSpinSlots}
                  className="w-full sm:w-auto px-8 py-3 rounded-xl font-display text-sm font-black uppercase tracking-widest bg-gradient-to-r from-[#ffd84d] via-[#ff2a85] to-[#00f0ff] hover:brightness-110 text-slate-950 disabled:from-white/10 disabled:via-white/10 disabled:to-white/10 disabled:text-white/35 transition flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {spinningSlots
                    ? 'SPINNING...'
                    : `PULL LEVER ($${bet.toLocaleString()})`}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: MIAMI ROULETTE */}
          {activeTab === 'roulette' && (
            <div className="space-y-4">
              <div
                className="p-5 rounded-2xl border-2 border-[#00f0ff]/50 flex flex-col items-center gap-4"
                style={{ backgroundColor: 'rgba(18, 10, 36, 0.90)' }}
              >
                <div className="flex flex-col items-center gap-1.5">
                  <span className="font-display text-[10px] font-bold uppercase tracking-widest text-white/60">
                    Wheel Result
                  </span>
                  <div
                    className={`w-20 h-20 rounded-full border-4 flex flex-col items-center justify-center shadow-xl transition-transform ${rouletteBadgeStyle} ${
                      spinningRoulette ? 'animate-spin' : ''
                    }`}
                  >
                    <span className="font-mono text-2xl font-black leading-none">
                      {rouletteNumber}
                    </span>
                    <span className="font-display text-[9px] font-bold uppercase tracking-wider mt-0.5">
                      {rouletteColor}
                    </span>
                  </div>
                </div>

                <div className="w-full grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {ROULETTE_CHOICES.map((c) => {
                    const selected = rouletteChoice === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={!canAffordBet || busy || spinningRoulette}
                        onClick={() => handleSpinRoulette(c.id)}
                        className={`px-2.5 py-2.5 rounded-xl border font-display text-[11px] font-black uppercase tracking-wider transition disabled:opacity-40 ${
                          c.badgeClass
                        } ${selected ? 'ring-2 ring-[#ffd84d]' : ''}`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={!canAffordBet || busy || spinningRoulette}
                  onClick={() => handleSpinRoulette(rouletteChoice)}
                  className="w-full sm:w-auto px-8 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-widest bg-gradient-to-r from-[#00f0ff] to-[#ff2a85] hover:brightness-110 text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                >
                  {spinningRoulette
                    ? 'WHEEL SPINNING...'
                    : `SPIN ${rouletteChoice.toUpperCase()} ($${bet.toLocaleString()})`}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: HIGH-STAKES BLACKJACK */}
          {activeTab === 'blackjack' && (
            <div className="space-y-4">
              <div
                className="p-5 rounded-2xl border-2 border-emerald-400/50 space-y-4"
                style={{ backgroundColor: 'rgba(8, 28, 22, 0.90)' }}
              >
                {/* Dealer Zone */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display font-bold uppercase tracking-wider text-emerald-200">
                      Vice Dealer
                    </span>
                    <span className="font-mono font-bold text-[#ffd84d]">
                      Total: {dealerHand.length > 0 ? dealerVisibleScore : '—'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 min-h-[80px] items-center">
                    {dealerHand.length === 0 ? (
                      <span className="text-xs text-white/40 italic">
                        Place your wager and click Deal Hand to start.
                      </span>
                    ) : (
                      dealerHand.map((card, i) => (
                        <PlayingCard
                          key={`d-${i}-${card.label}${card.suit}`}
                          card={card}
                          hidden={bjPhase === 'playing' && i === 1}
                        />
                      ))
                    )}
                  </div>
                </div>

                {/* Player Zone */}
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display font-bold uppercase tracking-wider text-[#80ecff]">
                      Your Hand {bjPhase === 'playing' ? `(Bet $${bjActiveBet})` : ''}
                    </span>
                    <span className="font-mono font-bold text-emerald-300">
                      Total: {playerHand.length > 0 ? playerScore : '—'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 min-h-[80px] items-center">
                    {playerHand.length === 0 ? (
                      <span className="text-xs text-white/40 italic">
                        Blackjack pays 3:2 • Dealer stands on 17
                      </span>
                    ) : (
                      playerHand.map((card, i) => (
                        <PlayingCard key={`p-${i}-${card.label}${card.suit}`} card={card} />
                      ))
                    )}
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {bjPhase !== 'playing' ? (
                    <button
                      type="button"
                      disabled={!canAffordBet || busy}
                      onClick={handleDealBlackjack}
                      className="px-7 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-widest bg-gradient-to-r from-[#ffd84d] to-emerald-400 hover:brightness-110 text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                    >
                      {bjPhase === 'done'
                        ? `DEAL NEW HAND ($${bet.toLocaleString()})`
                        : `DEAL HAND ($${bet.toLocaleString()})`}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleBlackjackHit}
                        className="px-5 py-2 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-[#00f0ff] hover:bg-cyan-300 text-slate-950 transition"
                      >
                        HIT
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleBlackjackStand}
                        className="px-5 py-2 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-[#ff2a85] hover:bg-[#ff4294] text-white transition"
                      >
                        STAND
                      </button>
                      <button
                        type="button"
                        disabled={busy || playerHand.length !== 2 || cash < bjActiveBet * 2}
                        onClick={handleBlackjackDouble}
                        className="px-5 py-2 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-[#ffd84d] hover:bg-amber-300 text-slate-950 disabled:bg-white/10 disabled:text-white/35 transition"
                      >
                        DOUBLE DOWN
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Result / Status Banner */}
          {banner.text && (
            <div
              className={`p-3 rounded-xl border text-center text-xs font-semibold ${
                banner.tone === 'win'
                  ? 'border-emerald-400/60 text-emerald-200'
                  : banner.tone === 'loss'
                  ? 'border-rose-400/60 text-rose-200'
                  : 'border-[#00f0ff]/40 text-cyan-100'
              }`}
              style={{
                backgroundColor:
                  banner.tone === 'win'
                    ? 'rgba(6, 40, 26, 0.80)'
                    : banner.tone === 'loss'
                    ? 'rgba(46, 10, 20, 0.80)'
                    : 'rgba(12, 16, 36, 0.80)',
              }}
            >
              {banner.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
