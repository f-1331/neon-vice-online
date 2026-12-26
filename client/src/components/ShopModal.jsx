import React, { useState } from 'react';
import { DollarSign, Flame, Heart, Shield, ShoppingBag, Siren, X } from 'lucide-react';
import { SHOP_ITEMS } from '../config/worldData';

const ICONS = {
  armor: Shield,
  medkit: Heart,
  bribe: Siren,
  nitro: Flame,
};

export default function ShopModal({ cash, health, armor, wantedStars, onBuy, onClose }) {
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState(null);

  const handleBuy = async (item) => {
    setBusyId(item.id);
    setMsg('');
    const res = await onBuy(item.id);
    setBusyId(null);
    if (res?.ok) {
      setMsg(`Purchased ${item.name}!`);
    } else {
      setMsg(res?.error || 'Purchase failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
      <div className="w-full max-w-lg rounded-2xl bg-[#120b24]/95 border border-[#00f0ff]/60 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#00f0ff]/20 to-[#ff2a85]/20 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#00f0ff]" />
            <div>
              <h2 className="font-display text-base font-black uppercase tracking-wider text-white">
                Vice City Stash Shop
              </h2>
              <p className="text-[11px] text-white/60">
                HP {health} &bull; Armor {armor} &bull; Wanted {wantedStars}★
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 font-mono text-sm font-bold text-emerald-400 bg-black/45 px-2.5 py-1 rounded-lg border border-emerald-400/35">
              <DollarSign className="w-3.5 h-3.5" />
              {cash.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-2.5">
          {SHOP_ITEMS.map((item) => {
            const Icon = ICONS[item.id] || ShoppingBag;
            const canAfford = cash >= item.cost;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-black/45 border border-white/10 hover:border-[#00f0ff]/45 transition"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#ff2a85]/15 border border-[#ff2a85]/40 flex items-center justify-center text-[#00f0ff] shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-display text-xs font-bold uppercase tracking-wide text-white">
                      {item.name}
                    </div>
                    <div className="text-xs text-white/60">{item.desc}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canAfford || busyId === item.id}
                  onClick={() => handleBuy(item)}
                  className="shrink-0 px-3.5 py-2 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                >
                  ${item.cost}
                </button>
              </div>
            );
          })}

          {msg && (
            <div className="text-center text-xs font-medium text-[#00f0ff] pt-1">{msg}</div>
          )}
        </div>
      </div>
    </div>
  );
}
