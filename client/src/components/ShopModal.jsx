import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Car,
  Check,
  Crosshair,
  DollarSign,
  Flame,
  Heart,
  Palette,
  Scissors,
  Shield,
  Shirt,
  ShoppingBag,
  Siren,
  Sparkles,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import * as economyConfig from '../config/economy';
import { DEALERSHIP_CATALOG, getFuelTypeInfo } from '../config/vehicleSpecs';

const {
  CUSTOMS_PAINT_SWATCHES = [],
  PLAYER_PERKS_SHOP = [],
  PROPERTIES = [],
  TACTICAL_GEAR_ITEMS = [],
  VEHICLE_CUSTOMS_UPGRADES = [],
  VIP_DELIVERIES = [],
  WEAPON_SHOP_ITEMS = [],
} = economyConfig;

const FALLBACK_HAIR_STYLES = [
  { id: 'pompadour', name: '1986 Solmar Pompadour', cost: 0, desc: 'Classic high-volume Ocean Drive sweep.' },
  { id: 'slick-back', name: 'Wall Street Slick-Back', cost: 900, desc: 'Sharp Miami kingpin swept-back finish.' },
  { id: 'miami-mullet', name: 'Ocean Drive Mullet', cost: 1100, desc: 'Business up front, 1986 party in the back.' },
  { id: 'flat-top', name: '80s Hi-Top Fade', cost: 1300, desc: 'Precision geometric fade straight off Orchid Key.' },
  { id: 'curly-fro', name: 'Orchid Afro', cost: 1400, desc: 'Full retro curls with downtown club attitude.' },
  { id: 'mohawk', name: 'Downtown Punk Mohawk', cost: 1700, desc: 'Rebellious spiked ridge for midnight street raids.' },
  { id: 'buzz', name: 'SPD Buzz Cut', cost: 750, desc: 'Clean tactical close-cropped trim.' },
];

const FALLBACK_HAIR_COLORS = [
  { id: 'espresso', name: 'Espresso Black', color: '#1c1512', cost: 0 },
  { id: 'chestnut', name: 'Havana Chestnut', color: '#5c3317', cost: 450 },
  { id: 'platinum', name: 'Meridian Platinum', color: '#e5e7eb', cost: 700 },
  { id: 'sunset-gold', name: 'Miami Sun Blonde', color: '#facc15', cost: 600 },
  { id: 'neon-pink', name: 'Starlight Pink', color: '#ff2a85', cost: 900 },
  { id: 'miami-cyan', name: 'Ocean Electric Cyan', color: '#00f0ff', cost: 900 },
];

const FALLBACK_ACCESSORIES = [
  { id: 'aviators', name: 'Solmar Aviators', cost: 0, desc: 'Iconic 1986 mirrored gold-rim sunglasses.' },
  { id: 'gold-chain', name: '24K Gold Chain', cost: 2250, desc: 'Heavy Cuban-link gold chain for Orchid bosses.' },
  { id: 'fedora', name: 'Panama Fedora', cost: 1600, desc: 'Breezy cream resort fedora with dark band.' },
  { id: 'neon-visor', name: 'Neon Visor', cost: 1900, desc: 'Glowing synthwave cyber-visor for night cruises.' },
  { id: 'none', name: 'Clean (No Accessory)', cost: 0, desc: 'Remove eyewear, hats, and jewelry.' },
];

const FALLBACK_EXTRA_OUTFITS = [
  { id: 'outfit-pastel-mint', outfitId: 'pastel-mint', name: 'Palmetto Beach Pastel Mint', cost: 2600, color: '#34d399', desc: '1986 pastel mint blazer & white tee.' },
  { id: 'outfit-cuban-guayabera', outfitId: 'cuban-guayabera', name: 'Tamarind Heights Guayabera', cost: 2900, color: '#fb923c', desc: 'Classic pleated coral resort button-down.' },
  { id: 'outfit-crimson-mob', outfitId: 'crimson-mob', name: 'Starlight Crimson Blazer', cost: 3950, color: '#ef4444', desc: 'High-stakes red tailored velvet evening jacket.' },
  { id: 'outfit-vcpd-undercover', outfitId: 'vcpd-undercover', name: 'SPD Undercover Crockett', cost: 5500, color: '#38bdf8', desc: 'Rolled-sleeve slate detective suit.' },
];

const HAIR_STYLES_SHOP =
  Array.isArray(economyConfig.HAIR_STYLES_SHOP) && economyConfig.HAIR_STYLES_SHOP.length > 0
    ? economyConfig.HAIR_STYLES_SHOP
    : FALLBACK_HAIR_STYLES;

const HAIR_COLORS_SHOP =
  Array.isArray(economyConfig.HAIR_COLORS_SHOP) && economyConfig.HAIR_COLORS_SHOP.length > 0
    ? economyConfig.HAIR_COLORS_SHOP
    : FALLBACK_HAIR_COLORS;

const ACCESSORIES_SHOP =
  Array.isArray(economyConfig.ACCESSORIES_SHOP) && economyConfig.ACCESSORIES_SHOP.length > 0
    ? economyConfig.ACCESSORIES_SHOP
    : FALLBACK_ACCESSORIES;

const DESIGNER_OUTFITS_SHOP = (() => {
  const base = Array.isArray(economyConfig.DESIGNER_OUTFITS_SHOP)
    ? economyConfig.DESIGNER_OUTFITS_SHOP
    : [];
  if (base.length >= 10) return base;
  const seen = new Set(base.map((o) => o.id));
  return [...base, ...FALLBACK_EXTRA_OUTFITS.filter((o) => !seen.has(o.id))];
})();

const SIDE_JOBS_GUIDE = [
  {
    id: 'job-courier',
    title: 'Pizza & Express Street Courier (No Mission Needed)',
    key: '[G] on foot or in any car/bike',
    pay: '+$9 – $19 / delivery',
    desc: 'Press G anywhere on foot or in a regular car/bike to deliver hot orders across Palmetto Beach, Orchid & Downtown for steady honest pay.',
  },
  {
    id: 'job-taxi',
    title: 'Bluebird Cabs Taxi Driver',
    key: '[G] inside yellow Bluebird Cab',
    pay: '+$11 – $25 / fare',
    desc: 'Pick up fares around Solmar and drop them off fast for speed bonuses. Owning Bluebird Cabs boosts fare pay by 1.5x.',
  },
  {
    id: 'job-vigilante',
    title: 'SPD Vigilante Patrol',
    key: '[G] inside SPD Cruiser or Bulwark',
    pay: '+$17+ / suspect',
    desc: 'Hunt down wanted street criminals across Miami to earn clean escalating bounty payouts.',
  },
  {
    id: 'job-payphone',
    title: 'The Operator Payphone Contracts',
    key: '[F / E] at ringing cyan ☎ booths',
    pay: '+$40 / contract',
    desc: 'Answer ringing neon payphones on Ocean Drive, Flamingo Row, Tamarind Heights & Downtown for targeted side contracts.',
  },
  {
    id: 'job-casinos',
    title: '1986 Solmar Neon Casinos (Slots, Roulette & Blackjack)',
    key: '[K] near Starlight / Solmar Grand / Royal Casino',
    pay: '2x – 14x Payouts',
    desc: 'Step inside Starlight Ocean Casino, Solmar Grand Casino, or Royal Solmar Casino and press K to play Neon Slots, Miami Roulette & High-Stakes Blackjack.',
  },
  {
    id: 'job-empire',
    title: 'Solmar Businesses & Real Estate',
    key: 'Buy in PROPERTIES tab',
    pay: '+$12 – $140 / 60s',
    desc: 'Invest earned cash in Club Meridian, Bluebird Cabs, Boatyard, Gulfside Motors & Casinos for continuous passive income.',
  },
];

const ICONS = {
  armor: Shield,
  heavy_armor: Shield,
  medkit: Heart,
  bribe: Siren,
  nitro: Flame,
  ammo: Crosshair,
  energy_drink: Zap,
  bodyguard_pager: Users,
};

const CUSTOMS_ICONS = {
  respray: Sparkles,
  underglow: Flame,
  bulletproof_tires: Shield,
  armor: Wrench,
  turbo: Car,
};

export default function ShopModal({
  cash = 0,
  health = 100,
  armor = 0,
  wantedStars = 0,
  ownedProperties = [],
  ownedWeapons = ['fists'],
  ownedOutfits = ['tommy-hawaiian'],
  currentOutfit = 'tommy-hawaiian',
  hairStyle = 'pompadour',
  hairColor = '#1c1512',
  accessory = 'aviators',
  ownedHairStyles = ['pompadour'],
  ownedAccessories = ['aviators', 'none'],
  ownedPerks = [],
  activeVehicle = null,
  initialTab = 'ammu',
  dealershipName = null,
  onBuy,
  onEquipOutfit,
  onEquipAppearance,
  onBuyProperty,
  onBuyVipVehicle,
  onBuyDealershipVehicle,
  onCustomizeVehicle,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState(initialTab || 'ammu');
  const [selectedPaint, setSelectedPaint] = useState(CUSTOMS_PAINT_SWATCHES[0]);
  const [msg, setMsg] = useState({ text: '', ok: true });
  const [busyId, setBusyId] = useState(null);
  const [purchasedColors, setPurchasedColors] = useState(() => new Set());

  const ownedSet = useMemo(() => new Set(ownedProperties || []), [ownedProperties]);
  const ownedWeaponsSet = useMemo(
    () => new Set(Array.isArray(ownedWeapons) && ownedWeapons.length > 0 ? ownedWeapons : ['fists']),
    [ownedWeapons]
  );
  const ownedOutfitsSet = useMemo(
    () => new Set(Array.isArray(ownedOutfits) && ownedOutfits.length > 0 ? ownedOutfits : ['tommy-hawaiian']),
    [ownedOutfits]
  );
  const ownedHairSet = useMemo(
    () => new Set(Array.isArray(ownedHairStyles) && ownedHairStyles.length > 0 ? ownedHairStyles : ['pompadour']),
    [ownedHairStyles]
  );
  const ownedAccessoriesSet = useMemo(
    () => new Set(Array.isArray(ownedAccessories) && ownedAccessories.length > 0 ? ownedAccessories : ['aviators', 'none']),
    [ownedAccessories]
  );
  const ownedPerksSet = useMemo(
    () => new Set(Array.isArray(ownedPerks) ? ownedPerks : []),
    [ownedPerks]
  );
  const ownedCount = useMemo(
    () => PROPERTIES.filter((p) => ownedSet.has(p.id)).length,
    [ownedSet]
  );
  const totalEmpireIncome = useMemo(
    () => PROPERTIES.reduce((sum, p) => (ownedSet.has(p.id) ? sum + p.incomePerCycle : sum), 0),
    [ownedSet]
  );

  const handleBuyItem = async (item, buyKeyOverride) => {
    const buyKey = buyKeyOverride || item.id;
    setBusyId(buyKey);
    setMsg({ text: '', ok: true });
    const res = await onBuy?.(buyKey);
    setBusyId(null);
    if (res?.ok) {
      setMsg({ text: `Purchased ${item.name}!`, ok: true });
    } else {
      setMsg({ text: res?.error || 'Purchase failed.', ok: false });
    }
    return res;
  };

  const handleEquipAppearancePatch = async (patch, label, busyKey) => {
    setBusyId(busyKey);
    setMsg({ text: '', ok: true });
    let res;
    if (typeof onEquipAppearance === 'function') {
      res = await onEquipAppearance(patch);
    } else if (patch.outfit) {
      res = await onEquipOutfit?.(patch.outfit);
    }
    setBusyId(null);
    if (res === undefined || res?.ok !== false) {
      setMsg({ text: `Equipped ${label}!`, ok: true });
    } else {
      setMsg({ text: res?.error || 'Could not update appearance.', ok: false });
    }
  };

  const handleEquipOutfit = async (outfit) => {
    await handleEquipAppearancePatch({ outfit: outfit.outfitId }, outfit.name, outfit.id);
  };

  const handleBuyProperty = async (prop) => {
    if (ownedSet.has(prop.id)) return;
    setBusyId(prop.id);
    setMsg({ text: '', ok: true });
    const res = await onBuyProperty?.(prop.id);
    setBusyId(null);
    if (res?.ok) {
      setMsg({
        text: `Acquired ${prop.name}! Earning +$${prop.incomePerCycle.toLocaleString()} / 60s`,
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

  const handleInstallUpgrade = async (upgrade) => {
    setBusyId(upgrade.id);
    setMsg({ text: '', ok: true });
    const res = await onCustomizeVehicle?.({
      upgradeId: upgrade.id,
      color: selectedPaint.color,
      neon: selectedPaint.neon,
    });
    setBusyId(null);
    if (res?.ok) {
      setMsg({ text: `Installed ${upgrade.name}!`, ok: true });
    } else {
      setMsg({ text: res?.error || 'Vehicle upgrade failed.', ok: false });
    }
  };

  const handleBuyDealership = async (veh) => {
    setBusyId(`dealer-${veh.model}`);
    setMsg({ text: '', ok: true });
    const res = await onBuyDealershipVehicle?.(veh.model, veh.color || veh.defaultColor);
    setBusyId(null);
    if (res?.ok) {
      onClose?.();
    } else {
      setMsg({ text: res?.error || res?.message || 'Dealership purchase failed.', ok: false });
    }
  };

  const tabs = [
    { id: 'ammu', label: 'GULF OUTFITTERS', icon: Shield },
    { id: 'dealership', label: 'DEALERSHIP', icon: Car },
    { id: 'style', label: 'STYLE & PERKS', icon: Shirt },
    { id: 'properties', label: `PROPERTIES (${ownedCount}/${PROPERTIES.length})`, icon: Building2 },
    { id: 'vip', label: 'VIP CARS', icon: Sparkles },
    { id: 'customs', label: 'SOLMAR CUSTOMS', icon: Wrench },
    { id: 'jobs', label: 'WORK / GUIDE', icon: DollarSign },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto"
    >
      <div
        className="w-full max-w-3xl rounded-2xl border-2 border-[#00f0ff]/60 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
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
                Solmar Empire Shop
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
              title="Passive Solmar Empire Income paid every 60 seconds"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#ffd84d]" />
              <span>Empire +${totalEmpireIncome.toLocaleString()}/60s</span>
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
          <span className="font-bold">+${totalEmpireIncome.toLocaleString()} / 60s</span>
        </div>

        {/* 7-Tab Switcher */}
        <div
          className="px-5 pt-3 pb-2 border-b border-white/10 flex flex-wrap gap-1.5"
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
                className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl font-display text-[11px] font-bold uppercase tracking-wider border transition ${
                  active
                    ? tab.id === 'properties'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-lg'
                      : tab.id === 'style'
                      ? 'bg-purple-500/20 border-purple-400 text-purple-200 shadow-lg'
                      : tab.id === 'vip'
                      ? 'bg-[#ff2a85]/20 border-[#ff5fa2] text-pink-200 shadow-lg'
                      : tab.id === 'customs'
                      ? 'bg-amber-400/20 border-[#ffd84d] text-[#ffd84d] shadow-lg'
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
                    GULF OUTFITTERS FIREARMS (UNLOCK WEAPONS)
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

              {/* Tactical Gear, Buffs & Bodyguard */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-display text-[11px] font-black uppercase tracking-widest text-[#80ecff] flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#00f0ff]" />
                    TACTICAL GEAR, BUFFS &amp; BODYGUARD
                  </h3>
                  <span className="font-mono text-[10px] text-white/60">
                    Instant Supply Drop
                  </span>
                </div>

                <div className="space-y-2">
                  {TACTICAL_GEAR_ITEMS.map((item) => {
                    const Icon = ICONS[item.id] || ShoppingBag;
                    const canAfford = cash >= item.cost;
                    const isBodyguard = item.id === 'bodyguard_pager';
                    const isHeavyArmor = item.id === 'heavy_armor';
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                          isBodyguard
                            ? 'border-emerald-400/70 hover:border-[#ffd84d]'
                            : isHeavyArmor
                            ? 'border-[#00f0ff]/70 hover:border-[#ff5fa2]'
                            : 'border-white/10 hover:border-[#00f0ff]/50'
                        }`}
                        style={{
                          backgroundColor: isBodyguard
                            ? 'rgba(6, 32, 24, 0.78)'
                            : isHeavyArmor
                            ? 'rgba(8, 22, 38, 0.78)'
                            : 'rgba(5, 3, 14, 0.70)',
                          boxShadow: isBodyguard
                            ? '0 0 18px rgba(16, 185, 129, 0.22)'
                            : isHeavyArmor
                            ? '0 0 18px rgba(0, 240, 255, 0.20)'
                            : undefined,
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                              isBodyguard
                                ? 'bg-emerald-500/20 border-emerald-400/70 text-[#ffd84d]'
                                : isHeavyArmor
                                ? 'bg-[#00f0ff]/20 border-[#00f0ff]/70 text-[#80ecff]'
                                : 'bg-[#ff2a85]/15 border-[#ff2a85]/40 text-[#00f0ff]'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-xs font-bold uppercase tracking-wide text-white">
                                {item.name}
                              </span>
                              {isBodyguard && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/60 font-display text-[9px] font-black uppercase tracking-wider text-emerald-200">
                                  AI ALLY 90s
                                </span>
                              )}
                              {isHeavyArmor && (
                                <span className="px-1.5 py-0.5 rounded bg-[#00f0ff]/20 border border-[#00f0ff]/60 font-display text-[9px] font-black uppercase tracking-wider text-[#80ecff]">
                                  150 ARMOR
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-white/60">{item.desc}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford || busyId === item.id}
                          onClick={() => handleBuyItem(item)}
                          className={`shrink-0 px-3.5 py-2 rounded-xl font-mono text-xs font-bold text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition ${
                            isBodyguard
                              ? 'bg-gradient-to-r from-[#ffd84d] to-emerald-400 hover:from-[#ffe57f] hover:to-emerald-300'
                              : isHeavyArmor
                              ? 'bg-gradient-to-r from-[#00f0ff] to-[#ff70b8] hover:from-[#67f6ff] hover:to-[#ff8cc5]'
                              : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400'
                          }`}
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

          {activeTab === 'style' && (
            <div className="space-y-5">
              {/* 1986 Barber Shop — Hairstyles (7) + Hair Dye Swatches (6) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-display text-[11px] font-black uppercase tracking-widest text-[#00f0ff] flex items-center gap-1.5">
                    <Scissors className="w-3.5 h-3.5 text-[#00f0ff]" />
                    1986 BARBER SHOP — HAIRSTYLES ({HAIR_STYLES_SHOP.length})
                  </h3>
                  <span className="font-mono text-[10px] text-white/60">
                    Unlocked: {ownedHairSet.size}/{HAIR_STYLES_SHOP.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {HAIR_STYLES_SHOP.map((h) => {
                    const styleKey = h.hairId || h.id;
                    const buyKey = String(h.id).startsWith('hair-') ? h.id : `hair-${styleKey}`;
                    const owned =
                      h.cost === 0 || ownedHairSet.has(styleKey) || ownedHairSet.has(buyKey);
                    const equipped = hairStyle === styleKey;
                    const canAfford = cash >= h.cost;
                    return (
                      <div
                        key={h.id}
                        className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border transition ${
                          equipped
                            ? 'border-[#00f0ff]'
                            : owned
                            ? 'border-emerald-400/50'
                            : 'border-white/10 hover:border-[#00f0ff]/60'
                        }`}
                        style={{
                          backgroundColor: equipped
                            ? 'rgba(8, 30, 44, 0.78)'
                            : owned
                            ? 'rgba(6, 36, 26, 0.65)'
                            : 'rgba(5, 3, 14, 0.70)',
                        }}
                      >
                        <div className="min-w-0">
                          <div className="font-display text-xs font-bold uppercase tracking-wide text-white truncate">
                            {h.name}
                          </div>
                          <div className="text-[11px] text-white/60 truncate">
                            {h.desc || '1986 Solmar salon cut'}
                          </div>
                        </div>

                        {equipped ? (
                          <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-display text-[10px] font-black uppercase tracking-wider bg-[#00f0ff]/20 border border-[#00f0ff] text-[#80ecff]">
                            <Check className="w-3 h-3" />
                            EQUIPPED
                          </span>
                        ) : owned ? (
                          <button
                            type="button"
                            disabled={busyId === buyKey}
                            onClick={() =>
                              handleEquipAppearancePatch({ hairStyle: styleKey }, h.name, buyKey)
                            }
                            className="shrink-0 px-3 py-1.5 rounded-xl font-display text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400 text-emerald-200 transition"
                          >
                            EQUIP
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || busyId === buyKey}
                            onClick={() => handleBuyItem(h, buyKey)}
                            className="shrink-0 px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold bg-gradient-to-r from-[#00c6ff] to-[#00f0ff] hover:from-[#38e8ff] hover:to-[#7ef9ff] text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                          >
                            BUY ${h.cost.toLocaleString()}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Hair Dye Swatches (6 Colors) */}
                <div
                  className="p-3.5 rounded-xl border border-white/10 space-y-2.5"
                  style={{ backgroundColor: 'rgba(5, 3, 14, 0.72)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[11px] font-black uppercase tracking-widest text-[#ff70b8] flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-[#ff5fa2]" />
                      HAIR DYE SWATCHES ({HAIR_COLORS_SHOP.length} COLORS)
                    </span>
                    <span className="font-mono text-[10px] text-white/60">
                      Active: {hairColor}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                    {HAIR_COLORS_SHOP.map((c) => {
                      const colorKey = c.colorId || c.id;
                      const buyKey = String(c.id).startsWith('haircolor-')
                        ? c.id
                        : `haircolor-${colorKey}`;
                      const active =
                        typeof hairColor === 'string' &&
                        hairColor.toLowerCase() === String(c.color).toLowerCase();
                      const owned =
                        c.cost === 0 ||
                        active ||
                        purchasedColors.has(colorKey) ||
                        ownedHairSet.has(buyKey) ||
                        ownedHairSet.has(colorKey);
                      const canAfford = cash >= c.cost;

                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={(!owned && !canAfford) || busyId === buyKey}
                          onClick={async () => {
                            if (owned) {
                              await handleEquipAppearancePatch(
                                { hairColor: c.color },
                                `${c.name} Hair Dye`,
                                buyKey
                              );
                            } else {
                              const res = await handleBuyItem(c, buyKey);
                              if (res?.ok) {
                                setPurchasedColors((prev) => new Set(prev).add(colorKey));
                              }
                            }
                          }}
                          className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition disabled:opacity-40 ${
                            active
                              ? 'bg-[#ff2a85]/20 border-[#ff5fa2] shadow-lg'
                              : owned
                              ? 'bg-emerald-500/10 border-emerald-400/45 hover:border-emerald-300'
                              : 'bg-black/45 border-white/10 hover:border-[#ffd84d]/60'
                          }`}
                        >
                          <span
                            className="w-6 h-6 rounded-full border-2 border-white/60 shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="text-[10px] font-semibold text-white truncate w-full text-center">
                            {c.name}
                          </span>
                          <span
                            className={`text-[9px] font-mono font-bold uppercase ${
                              active
                                ? 'text-pink-200'
                                : owned
                                ? 'text-emerald-300'
                                : 'text-[#ffd84d]'
                            }`}
                          >
                            {active ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY $${c.cost}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Accessories (5 Items) */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-display text-[11px] font-black uppercase tracking-widest text-[#ffd84d] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#ffd84d]" />
                    ACCESSORIES ({ACCESSORIES_SHOP.length} ITEMS)
                  </h3>
                  <span className="font-mono text-[10px] text-white/60">
                    Active: {accessory}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ACCESSORIES_SHOP.map((a) => {
                    const accKey = a.accessoryId || a.id;
                    const buyKey =
                      String(a.id).startsWith('accessory-') || String(a.id).startsWith('acc-')
                        ? a.id
                        : `accessory-${accKey}`;
                    const owned =
                      a.cost === 0 ||
                      ownedAccessoriesSet.has(accKey) ||
                      ownedAccessoriesSet.has(buyKey) ||
                      ownedAccessoriesSet.has(`acc-${accKey}`);
                    const equipped = accessory === accKey;
                    const canAfford = cash >= a.cost;
                    return (
                      <div
                        key={a.id}
                        className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border transition ${
                          equipped
                            ? 'border-[#ffd84d]'
                            : owned
                            ? 'border-emerald-400/50'
                            : 'border-white/10 hover:border-[#ffd84d]/60'
                        }`}
                        style={{
                          backgroundColor: equipped
                            ? 'rgba(38, 28, 8, 0.78)'
                            : owned
                            ? 'rgba(6, 36, 26, 0.65)'
                            : 'rgba(5, 3, 14, 0.70)',
                        }}
                      >
                        <div className="min-w-0">
                          <div className="font-display text-xs font-bold uppercase tracking-wide text-white truncate">
                            {a.name}
                          </div>
                          <div className="text-[11px] text-white/60 truncate">
                            {a.desc || '1986 Solmar signature accessory'}
                          </div>
                        </div>

                        {equipped ? (
                          <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-display text-[10px] font-black uppercase tracking-wider bg-amber-400/20 border border-[#ffd84d] text-[#ffd84d]">
                            <Check className="w-3 h-3" />
                            EQUIPPED
                          </span>
                        ) : owned ? (
                          <button
                            type="button"
                            disabled={busyId === buyKey}
                            onClick={() =>
                              handleEquipAppearancePatch({ accessory: accKey }, a.name, buyKey)
                            }
                            className="shrink-0 px-3 py-1.5 rounded-xl font-display text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400 text-emerald-200 transition"
                          >
                            EQUIP
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || busyId === buyKey}
                            onClick={() => handleBuyItem(a, buyKey)}
                            className="shrink-0 px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold bg-gradient-to-r from-[#ffd84d] to-[#ff70b8] hover:from-[#ffe27a] hover:to-[#ff8cc5] text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                          >
                            BUY ${a.cost.toLocaleString()}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 1986 Designer Wardrobe (10 Outfits) */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-display text-[11px] font-black uppercase tracking-widest text-[#ff70b8] flex items-center gap-1.5">
                    <Shirt className="w-3.5 h-3.5 text-[#ff2a85]" />
                    1986 DESIGNER WARDROBE ({DESIGNER_OUTFITS_SHOP.length} OUTFITS)
                  </h3>
                  <span className="font-mono text-[10px] text-white/60">
                    Owned: {ownedOutfitsSet.size}/{DESIGNER_OUTFITS_SHOP.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {DESIGNER_OUTFITS_SHOP.map((o) => {
                    const owned = o.cost === 0 || ownedOutfitsSet.has(o.outfitId);
                    const equipped = currentOutfit === o.outfitId;
                    const canAfford = cash >= o.cost;
                    return (
                      <div
                        key={o.id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                          equipped
                            ? 'border-[#ff5fa2]/80'
                            : owned
                            ? 'border-emerald-400/50'
                            : 'border-white/10 hover:border-purple-400/60'
                        }`}
                        style={{
                          backgroundColor: equipped
                            ? 'rgba(42, 10, 38, 0.78)'
                            : owned
                            ? 'rgba(6, 36, 26, 0.65)'
                            : 'rgba(5, 3, 14, 0.70)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: 'rgba(18, 10, 34, 0.85)',
                              borderColor: o.color,
                              color: o.color,
                            }}
                          >
                            <Shirt className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-display text-xs font-bold uppercase tracking-wide text-white">
                                {o.name}
                              </span>
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                                style={{ backgroundColor: o.color }}
                              />
                            </div>
                            <div className="text-xs text-white/60">{o.desc}</div>
                          </div>
                        </div>

                        {equipped ? (
                          <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-display text-[11px] font-black uppercase tracking-wider bg-[#ff2a85]/25 border border-[#ff5fa2] text-pink-200">
                            <Check className="w-3.5 h-3.5" />
                            EQUIPPED
                          </span>
                        ) : owned ? (
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => handleEquipOutfit(o)}
                            className="shrink-0 px-3.5 py-2 rounded-xl font-display text-[11px] font-black uppercase tracking-wider bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400 text-emerald-200 transition"
                          >
                            EQUIP
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || busyId === o.id}
                            onClick={() => handleBuyItem(o)}
                            className="shrink-0 px-3.5 py-2 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-[#ff2a85] to-purple-500 hover:from-[#ff4294] hover:to-purple-400 text-white disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                          >
                            BUY ${o.cost.toLocaleString()}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Permanent Solmar Empire Perks (4 Skills) */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-display text-[11px] font-black uppercase tracking-widest text-[#ffd84d] flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#ffd84d]" />
                    PERMANENT SOLMAR EMPIRE PERKS ({PLAYER_PERKS_SHOP.length} SKILLS)
                  </h3>
                  <span className="font-mono text-[10px] text-white/60">
                    Unlocked: {ownedPerksSet.size}/{PLAYER_PERKS_SHOP.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {PLAYER_PERKS_SHOP.map((p) => {
                    const unlocked = ownedPerksSet.has(p.id);
                    const canAfford = cash >= p.cost;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                          unlocked
                            ? 'border-emerald-400/60'
                            : 'border-white/10 hover:border-[#ffd84d]/60'
                        }`}
                        style={{
                          backgroundColor: unlocked
                            ? 'rgba(6, 36, 26, 0.72)'
                            : 'rgba(5, 3, 14, 0.70)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-[#ffd84d]/50 flex items-center justify-center text-[#ffd84d] shrink-0">
                            <Award className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-display text-xs font-bold uppercase tracking-wide text-white">
                              {p.name}
                            </div>
                            <div className="text-xs text-white/60">{p.desc}</div>
                          </div>
                        </div>

                        {unlocked ? (
                          <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-display text-[11px] font-black uppercase tracking-wider bg-emerald-500/20 border border-emerald-400 text-emerald-300">
                            <Check className="w-3.5 h-3.5" />
                            UNLOCKED
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || busyId === p.id}
                            onClick={() => handleBuyItem(p)}
                            className="shrink-0 px-3.5 py-2 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-[#ffd84d] to-emerald-400 hover:from-[#ffe27a] hover:to-emerald-300 text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                          >
                            UNLOCK ${p.cost.toLocaleString()}
                          </button>
                        )}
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
                          +${prop.incomePerCycle.toLocaleString()} / 60s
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

          {activeTab === 'customs' && (
            <div className="space-y-3.5">
              {!activeVehicle ? (
                <div
                  className="p-6 rounded-2xl border border-[#ffd84d]/50 text-center space-y-3"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(255, 42, 133, 0.14) 0%, rgba(20, 14, 34, 0.90) 55%, rgba(0, 240, 255, 0.14) 100%)',
                  }}
                >
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-400/20 border border-[#ffd84d]/60 flex items-center justify-center text-[#ffd84d]">
                    <Wrench className="w-6 h-6" />
                  </div>
                  <div className="font-display text-sm font-black uppercase tracking-wider text-[#ffd84d]">
                    1986 Solmar Customs Garage
                  </div>
                  <p className="text-xs text-white/80 max-w-md mx-auto leading-relaxed">
                    Drive any car or motorcycle and press [B] to open Solmar Customs Garage &amp; install Resprays, Neon Underglow, Bulletproof Tires, Armor &amp; Twin-Turbo!
                  </p>
                </div>
              ) : (
                <>
                  {/* Current Active Vehicle Header & Installed Badges */}
                  <div
                    className="p-3.5 rounded-xl border border-[#ffd84d]/50 flex flex-wrap items-center justify-between gap-2.5"
                    style={{ backgroundColor: 'rgba(18, 10, 32, 0.85)' }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'rgba(10, 6, 20, 0.90)',
                          borderColor: selectedPaint.neon,
                          color: selectedPaint.color,
                        }}
                      >
                        <Wrench className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-white/60">
                          Active Bay Vehicle
                        </div>
                        <div className="font-display text-xs font-black uppercase tracking-wider text-white truncate">
                          {activeVehicle.name}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 font-mono text-[10px] font-bold text-cyan-200">
                        HP {activeVehicle.maxHp || 100}
                      </span>
                      {activeVehicle.turbo && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-[#ffd84d]/60 font-display text-[10px] font-bold uppercase text-[#ffd84d]">
                          TURBO
                        </span>
                      )}
                      {activeVehicle.bulletproofTires && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/60 font-display text-[10px] font-bold uppercase text-emerald-300">
                          KEVLAR TIRES
                        </span>
                      )}
                      {activeVehicle.customUnderglow && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#ff2a85]/20 border border-[#ff5fa2]/60 font-display text-[10px] font-bold uppercase text-pink-200">
                          UNDERGLOW
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 8 Iconic 1986 Color Swatches */}
                  <div
                    className="p-3.5 rounded-xl border border-white/10 space-y-2.5"
                    style={{ backgroundColor: 'rgba(5, 3, 14, 0.75)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[11px] font-black uppercase tracking-widest text-[#80ecff]">
                        1986 Paint &amp; Neon Swatch
                      </span>
                      <span className="font-mono text-[11px] text-[#ffd84d]">
                        {selectedPaint.name}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                      {CUSTOMS_PAINT_SWATCHES.map((swatch) => {
                        const selected = selectedPaint.id === swatch.id;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() => setSelectedPaint(swatch)}
                            title={`${swatch.name} (Neon: ${swatch.neon})`}
                            className={`group flex flex-col items-center gap-1 p-1.5 rounded-xl border transition ${
                              selected
                                ? 'bg-white/15 border-[#ffd84d] shadow-lg'
                                : 'bg-black/40 border-white/10 hover:border-white/30'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full border-2 transition-transform group-hover:scale-110"
                              style={{
                                backgroundColor: swatch.color,
                                borderColor: swatch.neon,
                                boxShadow: selected ? `0 0 10px ${swatch.neon}` : 'none',
                              }}
                            />
                            <span className="text-[9px] font-mono text-white/75 truncate w-full text-center">
                              {swatch.name.split(' ')[1] || swatch.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 5 Solmar Customs Upgrade Cards */}
                  <div className="space-y-2">
                    {VEHICLE_CUSTOMS_UPGRADES.map((u) => {
                      const Icon = CUSTOMS_ICONS[u.id] || Wrench;
                      const isInstalled =
                        (u.id === 'turbo' && Boolean(activeVehicle.turbo)) ||
                        (u.id === 'bulletproof_tires' && Boolean(activeVehicle.bulletproofTires)) ||
                        (u.id === 'armor' && (activeVehicle.maxHp || 100) >= 160);
                      const canAfford = cash >= u.cost;

                      return (
                        <div
                          key={u.id}
                          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                            isInstalled
                              ? 'border-emerald-400/60'
                              : 'border-white/10 hover:border-[#ffd84d]/60'
                          }`}
                          style={{
                            backgroundColor: isInstalled
                              ? 'rgba(6, 36, 26, 0.75)'
                              : 'rgba(5, 3, 14, 0.75)',
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: 'rgba(20, 12, 34, 0.80)',
                                borderColor:
                                  u.id === 'respray' || u.id === 'underglow'
                                    ? selectedPaint.neon
                                    : '#ffd84d',
                                color:
                                  u.id === 'respray' || u.id === 'underglow'
                                    ? selectedPaint.color
                                    : '#ffd84d',
                              }}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-display text-xs font-bold uppercase tracking-wide text-white">
                                {u.name}
                              </div>
                              <div className="text-xs text-white/65">{u.desc}</div>
                            </div>
                          </div>

                          {isInstalled ? (
                            <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-display text-[11px] font-black uppercase tracking-wider bg-emerald-500/20 border border-emerald-400 text-emerald-300">
                              <Check className="w-3.5 h-3.5" />
                              INSTALLED
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford || busyId === u.id}
                              onClick={() => handleInstallUpgrade(u)}
                              className="shrink-0 px-3.5 py-2 rounded-xl font-mono text-xs font-bold bg-gradient-to-r from-[#ffd84d] to-[#ff70b8] hover:from-[#ffe27a] hover:to-[#ff8cc5] text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                            >
                              INSTALL ${u.cost.toLocaleString()}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'dealership' && (
            <div className="space-y-3">
              <div
                className="p-3 rounded-xl border border-[#00f0ff]/40 text-xs text-cyan-100 leading-relaxed flex flex-wrap items-center justify-between gap-2"
                style={{ backgroundColor: 'rgba(6, 24, 38, 0.78)' }}
              >
                <div>
                  <strong className="text-[#ffd84d] uppercase font-display tracking-wider">
                    🚗 {dealershipName || 'Gulfside Motors & Ocean Drive Exotics'}
                  </strong>
                  <div className="text-[11px] text-white/75 mt-0.5">
                    Every vehicle has authentic 1986 top speed, real weight (kg), fuel type &amp; custom engine sound. Delivered outside the showroom with 100% fuel!
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEALERSHIP_CATALOG.map((v) => {
                  const canAfford = cash >= v.price;
                  const fuelInfo = getFuelTypeInfo(v.fuelType);
                  const topKmh = Math.round((v.maxSpeed || 30) * 3.6);
                  const nitroKmh = Math.round((v.nitroSpeed || (v.maxSpeed || 30) * 1.18) * 3.6);
                  return (
                    <div
                      key={v.model}
                      className="p-3 rounded-xl border border-white/10 flex flex-col justify-between gap-2"
                      style={{ backgroundColor: 'rgba(6, 4, 18, 0.80)' }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display text-xs font-black uppercase tracking-wide text-white flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/40 inline-block"
                              style={{ backgroundColor: v.color || v.defaultColor || '#00f0ff' }}
                            />
                            {v.name}
                          </div>
                          <div className="text-[10px] font-mono text-white/60 uppercase mt-0.5">
                            {v.category} &bull; {v.mass.toLocaleString()} kg &bull; ⛽ {fuelInfo.label || fuelInfo.short}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 font-mono text-[10px] font-bold text-cyan-200 shrink-0">
                          {topKmh}–{nitroKmh} km/h
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="font-mono text-xs font-bold text-emerald-300">
                          ${v.price.toLocaleString()}
                        </span>
                        <button
                          type="button"
                          disabled={!canAfford || busyId === `dealer-${v.model}`}
                          onClick={() => handleBuyDealership(v)}
                          className="px-3 py-1.5 rounded-lg font-display text-[11px] font-black uppercase tracking-wider bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:from-[#5ef6ff] hover:to-[#6ee7b7] text-slate-950 disabled:from-white/10 disabled:to-white/10 disabled:text-white/35 transition"
                        >
                          {busyId === `dealer-${v.model}` ? 'DELIVERING...' : 'BUY VEHICLE'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'jobs' && (
            <div className="space-y-2.5">
              <div
                className="p-3 rounded-xl border border-emerald-400/40 text-xs text-emerald-100 leading-relaxed"
                style={{ backgroundColor: 'rgba(6, 32, 24, 0.72)' }}
              >
                <strong className="text-[#ffd84d] uppercase font-display tracking-wider">
                  Earn Cash Without Missions (Oddiy ishlab pul topish):
                </strong>{' '}
                Press <span className="font-mono font-bold text-[#00f0ff]">[G]</span> anytime on foot or in any car to run quick deliveries, taxi fares, or vigilante patrols — or visit 3D <span className="font-bold text-rose-300">GULF OUTFITTERS</span> storefronts across Palmetto Beach, Downtown &amp; Lantern Point!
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
