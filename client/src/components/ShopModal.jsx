import React, { useMemo, useState } from 'react';
import {
  Building2,
  Car,
  Check,
  Crosshair,
  DollarSign,
  Flame,
  Heart,
  Shield,
  ShoppingBag,
  Siren,
  Sparkles,
  X,
} from 'lucide-react';
import { SHOP_ITEMS } from '../config/worldData';
import { PROPERTIES, VIP_DELIVERIES, WEAPON_SHOP_ITEMS } from '../config/economy';

const AMMO_PACK_ITEM = {
  id: 'ammo',
  cost: 200,
  name: 'Full 6-Weapon Ammo Pack',
  desc: 'Refills full mag + reserve ammo for Colt .45, MAC-10 SMG, Chrome Shotgun, RPG-7 & PSG-1 Sniper',
};

const SIDE_JOBS_GUIDE = [
  {
    id: 'job-courier',
    title: 'Pizza & Express Street Courier (No Mission Needed)',
    key: '[G] on foot or in any car/bike',
    pay: '+$95 – $175 / delivery',
    desc: 'Press G anywhere on foot or in a regular car/bike to deliver hot orders across Ocean Beach, Starfish & Downtown for steady honest pay.',
  },
  {
    id: 'job-taxi',
    title: 'Kaufman Cabs Taxi Driver',
    key: '[G] inside yellow Kaufman Cab',
    pay: '+$140 – $280 / fare',
    desc: 'Pick up fares around Vice City and drop them off fast for speed bonuses. Owning Kaufman Cabs boosts fare pay by 1.5x.',
  },
  {
    id: 'job-vigilante',
    title: 'VCPD Vigilante Patrol',
    key: '[G] inside VCPD Cruiser or Rhino',
    pay: '+$220+ / suspect',
    desc: 'Hunt down wanted street criminals across Miami to earn clean escalating bounty payouts.',
  },
  {
    id: 'job-payphone',
    title: 'Mr. Black Payphone Contracts',
    key: '[F / E] at ringing cyan ☎ booths',
    pay: '+$650 / contract',
    desc: 'Answer ringing neon payphones on Ocean Drive, Washington Beach, Little Havana & Downtown for targeted side contracts.',
  },
  {
    id: 'job-casinos',
    title: '1986 Vice Neon Casinos (Slots, Roulette & Blackjack)',
    key: '[K] near Starlight / Vice Grand / Royal Casino',
    pay: '2x – 14x Payouts',
    desc: 'Step inside Starlight Ocean Casino, Vice Grand Casino, or Royal Vice Casino and press K to play Neon Slots, Miami Roulette & High-Stakes Blackjack.',
  },
  {
    id: 'job-empire',
    title: 'Vice City Businesses & Real Estate',
    key: 'Buy in PROPERTIES tab',
    pay: '+$90 – $1,200 / 30s',
    desc: 'Invest earned cash in Malibu Club, Kaufman Cabs, Boatyard, Sunshine Autos & Casinos for continuous passive income.',
  },
];

const ICONS = {
  armor: Shield,
  medkit: Heart,
  bribe: Siren,
  nitro: Flame,
  ammo: Crosshair,
};

export default function ShopModal({
  cash = 0,
  health = 100,
  armor = 0,
  wantedStars = 0,
  ownedProperties = [],
  ownedWeapons = ['fists'],
  onBuy,
  onBuyProperty,
  onBuyVipVehicle,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('ammu');
  const [msg, setMsg] = useState({ text: '', ok: true });
  const [busyId, setBusyId] = useState(null);

  const ammuItems = useMemo(
    () => (SHOP_ITEMS.some((i) => i.id === 'ammo') ? SHOP_ITEMS : [...SHOP_ITEMS, AMMO_PACK_ITEM]),
    []
  );

  const ownedSet = useMemo(() => new Set(ownedProperties || []), [ownedProperties]);
  const ownedWeaponsSet = useMemo(
    () => new Set(Array.isArray(ownedWeapons) && ownedWeapons.length > 0 ? ownedWeapons : ['fists']),
    [ownedWeapons]
  );
  const ownedCount = useMemo(
    () => PROPERTIES.filter((p) => ownedSet.has(p.id)).length,
    [ownedSet]
  );
  const totalEmpireIncome = useMemo(
    () => PROPERTIES.reduce((sum, p) => (ownedSet.has(p.id) ? sum + p.incomePerCycle : sum), 0),
    [ownedSet]
  );

  const handleBuyItem = async (item) => {
    setBusyId(item.id);
    setMsg({ text: '', ok: true });
    const res = await onBuy?.(item.id);
    setBusyId(null);
    if (res?.ok) {
      setMsg({ text: `Purchased ${item.name}!`, ok: true });
    } else {
      setMsg({ text: res?.error || 'Purchase failed.', ok: false });
    }
  };

  const handleBuyProperty = async (prop) => {
    if (ownedSet.has(prop.id)) return;
    setBusyId(prop.id);
    setMsg({ text: '', ok: true });
    const res = await onBuyProperty?.(prop.id);
    setBusyId(null);
    if (res?.ok) {
      setMsg({
        text: `Acquired ${prop.name}! Earning +$${prop.incomePerCycle.toLocaleString()} / 30s`,
        ok: true,
      });
    } else {
      setMsg({ text: res?.error || 'Property purchase failed.', ok: false });
    }
  };

  const handleBuyVip = async (vip) => {
    setBusyId(vip.id);
    setMsg({ text: '', ok: true });
    const res = await onBuyVipVehicle?.(vip.id);
    setBusyId(null);
    if (res?.ok) {
      onClose?.();
    } else {
      setMsg({ text: res?.error || 'VIP delivery failed.', ok: false });
    }
  };

  const tabs = [
    { id: 'ammu', label: 'AMMU-NATION', icon: Shield },
    { id: 'properties', label: `PROPERTIES (${ownedCount}/${PROPERTIES.length})`, icon: Building2 },
    { id: 'vip', label: 'VIP CARS', icon: Car },
    { id: 'jobs', label: 'WORK / GUIDE', icon: DollarSign },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
    >
      <div
        className="w-full max-w-2xl rounded-2xl border-2 border-[#00f0ff]/60 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ backgroundColor: 'rgba(13, 8, 28, 0.97)' }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3"
          style={{
            background:
              'linear-gradient(90deg, rgba(0, 240, 255, 0.18) 0%, rgba(16, 185, 129, 0.14) 50%, rgba(255, 42, 133, 0.22) 100%)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-[#ffd84d] shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-black uppercase tracking-wider text-white">
                Vice City Empire Shop
              </h2>
              <p className="text-[11px] text-white/70">
                HP {health} &bull; Armor {armor} &bull; Wanted {wantedStars}★
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className="hidden sm:flex items-center gap-1.5 font-mono text-xs font-bold text-[#ffd84d] px-2.5 py-1 rounded-lg border border-[#ffd84d]/40"
              style={{ backgroundColor: 'rgba(20, 14, 6, 0.80)' }}
              title="Passive Vice City Empire Income paid every 30 seconds"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#ffd84d]" />
              <span>Empire +${totalEmpireIncome.toLocaleString()}/30s</span>
            </div>
            <span
              className="flex items-center gap-1 font-mono text-sm font-bold text-emerald-400 px-2.5 py-1 rounded-lg border border-emerald-400/40"
              style={{ backgroundColor: 'rgba(5, 20, 16, 0.80)' }}
            >
              <DollarSign className="w-3.5 h-3.5" />
              {cash.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition"
              aria-label="Close Shop"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Empire Income Strip */}
        <div
          className="sm:hidden px-5 py-1.5 border-b border-white/10 flex items-center justify-between text-[11px] font-mono text-[#ffd84d]"
          style={{ backgroundColor: 'rgba(20, 14, 6, 0.65)' }}
        >
          <span>Empire Passive Income</span>
          <span className="font-bold">+${totalEmpireIncome.toLocaleString()} / 30s</span>
        </div>

        {/* 4-Tab Switcher */}
        <div
          className="px-5 pt-3 pb-2 border-b border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2"
          style={{ backgroundColor: 'rgba(8, 5, 20, 0.80)' }}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setMsg({ text: '', ok: true });
                }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-display text-[11px] font-bold uppercase tracking-wider border transition ${
                  active
                    ? tab.id === 'properties'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-lg'
                      : tab.id === 'vip'
                      ? 'bg-[#ff2a85]/20 border-[#ff5fa2] text-pink-200 shadow-lg'
                      : 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#80ecff] shadow-lg'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:border-white/25'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="p-5 space-y-2.5 overflow-y-auto flex-1">
          {activeTab === 'ammu' && (
            <div className="space-y-4">
              {/* Firearms Unlock Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-display text-[11px] font-black uppercase tracking-widest text-[#ffd84d] flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-[#ff2a85]" />
                    AMMU-NATION FIREARMS (UNLOCK WEAPONS)
                  </h3>
                  <span className="font-mono text-[10px] text-white/60">
                    Permanent Locker Unlocks
                  </span>
                </div>

                <div className="space-y-2">
                  {WEAPON_SHOP_ITEMS.map((w) => {
                    const owned = ownedWeaponsSet.has(w.weaponId);
                    const canAfford = cash >= w.cost;
                    return (
                      <div
                        key={w.id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                          owned
                            ? 'border-emerald-400/60'
                            : 'border-white/10 hover:border-[#ff5fa2]/60'
                        }`}
                        style={{
                          backgroundColor: owned
                            ? 'rgba(6, 36, 26, 0.72)'
                            : 'rgba(5, 3, 14, 0.70)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#ff2a85]/15 border border-[#ff2a85]/40 flex items-center justify-center text-[#ffd84d] shrink-0">
                            <Crosshair className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-display text-xs font-bold uppercase tracking-wide text-white">
                              {w.name}
                            </div>
                            <div className="text-xs text-white/60">{w.desc}</div>
                          </div>
                        </div>

                        {owned ? (
                          <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-display text-[11px] font-black uppercase tracking-wider bg-emerald-500/20 border border-emerald-400 text-emerald-300">
                            <Check className="w-3.5 h-3.5" />
                            OWNED
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || busyId === w.id}
                            onClick={() => handleBuyItem(w)}
                            className="shrink-0 px-3.5 py-2 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                          >
                            BUY ${w.cost.toLocaleString()}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Gear & Ammo Refills */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="px-1">
                  <h3 className="font-display text-[11px] font-black uppercase tracking-widest text-[#80ecff] flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#00f0ff]" />
                    GEAR &amp; AMMO REFILLS
                  </h3>
                </div>

                <div className="space-y-2">
                  {ammuItems.map((item) => {
                    const Icon = ICONS[item.id] || ShoppingBag;
                    const canAfford = cash >= item.cost;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-white/10 hover:border-[#00f0ff]/50 transition"
                        style={{ backgroundColor: 'rgba(5, 3, 14, 0.70)' }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#ff2a85]/15 border border-[#ff2a85]/40 flex items-center justify-center text-[#00f0ff] shrink-0">
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-display text-xs font-bold uppercase tracking-wide text-white">
                              {item.name}
                            </div>
                            <div className="text-xs text-white/60">{item.desc}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford || busyId === item.id}
                          onClick={() => handleBuyItem(item)}
                          className="shrink-0 px-3.5 py-2 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                        >
                          ${item.cost.toLocaleString()}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'properties' &&
            PROPERTIES.map((prop) => {
              const owned = ownedSet.has(prop.id);
              const canAfford = cash >= prop.cost;
              return (
                <div
                  key={prop.id}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                    owned
                      ? 'border-emerald-400/60'
                      : 'border-white/10 hover:border-[#ffd84d]/50'
                  }`}
                  style={{
                    backgroundColor: owned
                      ? 'rgba(6, 36, 26, 0.72)'
                      : 'rgba(5, 3, 14, 0.70)',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.06)',
                        borderColor: prop.color || '#ffd84d',
                        color: prop.color || '#ffd84d',
                      }}
                    >
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-xs font-bold uppercase tracking-wide text-white">
                          {prop.name}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-white/70">
                          {prop.district}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                          +${prop.incomePerCycle.toLocaleString()} / 30s
                        </span>
                      </div>
                      <div className="text-xs text-white/70 mt-0.5">{prop.perk}</div>
                    </div>
                  </div>

                  {owned ? (
                    <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-display text-[11px] font-black uppercase tracking-wider bg-emerald-500/20 border border-emerald-400 text-emerald-300">
                      <Check className="w-3.5 h-3.5" />
                      OWNED
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford || busyId === prop.id}
                      onClick={() => handleBuyProperty(prop)}
                      className="shrink-0 px-3.5 py-2 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                    >
                      ${prop.cost.toLocaleString()}
                    </button>
                  )}
                </div>
              );
            })}

          {activeTab === 'vip' &&
            VIP_DELIVERIES.map((vip) => {
              const canAfford = cash >= vip.cost;
              return (
                <div
                  key={vip.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-white/10 hover:border-[#ff5fa2]/60 transition"
                  style={{ backgroundColor: 'rgba(5, 3, 14, 0.70)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'rgba(18, 10, 36, 0.85)',
                        borderColor: vip.neon || '#ff2a85',
                        color: vip.color || '#ffffff',
                      }}
                    >
                      <Car className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-xs font-bold uppercase tracking-wide text-white">
                          {vip.name}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                          style={{ backgroundColor: vip.color }}
                        />
                      </div>
                      <div className="text-xs text-white/60">{vip.desc}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford || busyId === vip.id}
                    onClick={() => handleBuyVip(vip)}
                    className="shrink-0 px-3.5 py-2 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-[#ff2a85] to-[#ff70b8] hover:from-[#ff4294] hover:to-[#ff8ac4] text-white disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                  >
                    ${vip.cost.toLocaleString()}
                  </button>
                </div>
              );
            })}

          {activeTab === 'jobs' && (
            <div className="space-y-2.5">
              <div
                className="p-3 rounded-xl border border-emerald-400/40 text-xs text-emerald-100 leading-relaxed"
                style={{ backgroundColor: 'rgba(6, 32, 24, 0.72)' }}
              >
                <strong className="text-[#ffd84d] uppercase font-display tracking-wider">
                  Earn Cash Without Missions (Oddiy ishlab pul topish):
                </strong>{' '}
                Press <span className="font-mono font-bold text-[#00f0ff]">[G]</span> anytime on foot or in any car to run quick deliveries, taxi fares, or vigilante patrols — or visit 3D <span className="font-bold text-rose-300">AMMU-NATION</span> storefronts across Ocean Beach, Downtown &amp; Vice Point!
              </div>
              {SIDE_JOBS_GUIDE.map((job) => (
                <div
                  key={job.id}
                  className="p-3.5 rounded-xl border border-white/10 flex flex-col gap-1"
                  style={{ backgroundColor: 'rgba(5, 3, 14, 0.72)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold uppercase tracking-wide text-white">
                      {job.title}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 font-mono text-[10px] font-bold text-emerald-300">
                      {job.pay}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-[#00f0ff]">{job.key}</div>
                  <div className="text-xs text-white/70">{job.desc}</div>
                </div>
              ))}
            </div>
          )}

          {msg.text && (
            <div
              className={`text-center text-xs font-semibold pt-1.5 ${
                msg.ok ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {msg.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
