import { playBlackjack } from './blackjack.js';
import { serializeHotPackage, tickHotPackage } from './hotPackage.js';
import crypto from 'node:crypto';
import * as worldDataModule from './worldData.js';
import {
  BUILDING_AABBS,
  CAR_DEALERSHIPS,
  GAS_STATIONS,
  INITIAL_PICKUPS,
  INITIAL_VEHICLES,
  OCEAN_BOUNDS,
  OUTFIT_IDS,
  PAY_N_SPRAY,
  POLICE_PATROL_SPAWNS,
  RESPRAY_COLORS,
  SAFE_SPAWNS,
  SHOP_ITEMS,
  VCPD_PATROL_ROUTES,
  WEAPON_IDS,
  WEAPON_STATS,
  WORLD_BOUNDS,
  clampToLandZone,
  clampToNearestLand,
  clampToNearestWater,
  getLandZone,
  isPointInWater,
  isPointOnLand,
  resolveCircleWorldCollision,
} from './worldData.js';
import {
  clampMaxPlayers,
  hashPassword,
  sanitizeNickname,
  sanitizeOutfit,
  sanitizeRoomName,
  sanitizeText,
  verifyPassword,
} from './security.js';

const MAX_ROOMS = 100;
const ALLOWED_ANIM_STATES = new Set(['idle', 'walk', 'sprint', 'jump', 'drive', 'swim', 'sink']);
const RESPAWN_DELAY_MS = 3000;
const VEHICLE_RESPAWN_DELAY_MS = 8000;
const PICKUP_RESPAWN_MS = 22000;
const CASH_PICKUP_RESPAWN_MS = 60000;
const WANTED_DECAY_MS = 28000;
const KILLSTREAK_BOUNTY_THRESHOLD = 3;
const KILLSTREAK_BOUNTY_AMOUNT = 150;
const CAUSEWAY_BRIDGE_ZS = [-560, -295, -165, 78, 222, 560];
const ZONE_BRIDGE_Z = {
  prawn: -295,
  leaf: -165,
  starfish: 78,
  'key-vice': 560,
};
const BOAT_WATER_MARGIN = 3.8;
const BOAT_OCEAN_MIN = OCEAN_BOUNDS.minX + 15;
const BOAT_OCEAN_MAX = OCEAN_BOUNDS.maxX - 15;

const FENCE_AABBS = Array.isArray(worldDataModule.FENCE_AABBS) ? worldDataModule.FENCE_AABBS : [];

const TACTICAL_SHOP_ITEMS = {
  medkit: { id: 'medkit', cost: 120, name: 'Hospital Medkit' },
  armor: { id: 'armor', cost: 220, name: 'Body Armor Vest' },
  heavy_armor: { id: 'heavy_armor', cost: 480, name: 'Heavy Tactical Armor' },
  ammo: { id: 'ammo', cost: 140, name: 'Full 6-Weapon Ammo Pack' },
  jerrycan: { id: 'jerrycan', cost: 60, name: '20L Emergency Fuel Jerrycan' },
  nitro: { id: 'nitro', cost: 110, name: 'Turbo Nitro Refill' },
  bribe: { id: 'bribe', cost: 350, name: 'Police Bribe Star' },
  energy_drink: { id: 'energy_drink', cost: 95, name: '1986 Solmar Cola', durationSec: 30 },
  bodyguard_pager: { id: 'bodyguard_pager', cost: 650, name: 'Bodyguard Pager', durationSec: 90 },
};

const OUTFIT_SHOP_ITEMS = {
  'outfit-tommy-hawaiian': { id: 'outfit-tommy-hawaiian', outfitId: 'tommy-hawaiian', cost: 0, name: 'Courier Hawaiian Classic' },
  'outfit-beach-shorts': { id: 'outfit-beach-shorts', outfitId: 'beach-shorts', cost: 180, name: 'Palmetto Beach Lifeguard' },
  'outfit-vice-white': { id: 'outfit-vice-white', outfitId: 'vice-white', cost: 350, name: 'Linen White Linen Suit' },
  'outfit-neon-pink': { id: 'outfit-neon-pink', outfitId: 'neon-pink', cost: 420, name: 'Ocean Drive Neon Pink' },
  'outfit-miami-cyan': { id: 'outfit-miami-cyan', outfitId: 'miami-cyan', cost: 480, name: 'Miami Cyan Cruiser' },
  'outfit-biker-leather': { id: 'outfit-biker-leather', outfitId: 'biker-leather', cost: 540, name: 'Riptide Rock Leather Biker' },
  'outfit-golf-club': { id: 'outfit-golf-club', outfitId: 'golf-club', cost: 620, name: 'Fairway Cay Country Club' },
  'outfit-sunset-gold': { id: 'outfit-sunset-gold', outfitId: 'sunset-gold', cost: 950, name: 'Sunset Gold Kingpin' },
  'outfit-midnight-purple': { id: 'outfit-midnight-purple', outfitId: 'midnight-purple', cost: 1250, name: 'Midnight Syndicate VIP' },
  'outfit-tuxedo-boss': { id: 'outfit-tuxedo-boss', outfitId: 'tuxedo-boss', cost: 1650, name: 'Marlow House Tuxedo' },
};

const HAIR_SHOP_ITEMS = {
  'hair-pompadour': { id: 'hair-pompadour', hairStyle: 'pompadour', cost: 0, name: '1986 Courier Pompadour' },
  'hair-bald': { id: 'hair-bald', hairStyle: 'bald', cost: 60, name: 'Clean Shaved' },
  'hair-buzz': { id: 'hair-buzz', hairStyle: 'buzz', cost: 75, name: 'Tactical Buzz Cut' },
  'hair-slickback': { id: 'hair-slickback', hairStyle: 'slickback', cost: 110, name: 'Wall Street Slick-Back' },
  'hair-afro': { id: 'hair-afro', hairStyle: 'afro', cost: 140, name: '80s Retro Afro' },
  'hair-mohawk': { id: 'hair-mohawk', hairStyle: 'mohawk', cost: 160, name: 'Solmar Punk Mohawk' },
  'hair-long-wave': { id: 'hair-long-wave', hairStyle: 'long-wave', cost: 180, name: 'Miami Surfer Waves' },
};

const HAIR_COLOR_SHOP_ITEMS = {
  'haircolor-jet-black': { id: 'haircolor-jet-black', hairColor: '#1c1512', cost: 0, name: 'Jet Black' },
  'haircolor-espresso': { id: 'haircolor-espresso', hairColor: '#5c3a21', cost: 55, name: 'Espresso Brown' },
  'haircolor-bleach-blonde': { id: 'haircolor-bleach-blonde', hairColor: '#eab308', cost: 80, name: 'Bleach Blonde' },
  'haircolor-crimson-punk': { id: 'haircolor-crimson-punk', hairColor: '#dc2626', cost: 95, name: 'Crimson Punk' },
  'haircolor-cyber-cyan': { id: 'haircolor-cyber-cyan', hairColor: '#00f0ff', cost: 110, name: 'Cyber Cyan' },
  'haircolor-silver-fox': { id: 'haircolor-silver-fox', hairColor: '#e2e8f0', cost: 120, name: 'Silver Fox' },
};

const ACCESSORY_SHOP_ITEMS = {
  'acc-aviators': { id: 'acc-aviators', accessoryId: 'aviators', cost: 0, name: '1986 Wayfarer Aviators' },
  'acc-none': { id: 'acc-none', accessoryId: 'none', cost: 0, name: 'No Eyewear / Clean' },
  'acc-neon-visor': { id: 'acc-neon-visor', accessoryId: 'neon-visor', cost: 160, name: 'Palmetto Beach Neon Visor' },
  'acc-gold-chain': { id: 'acc-gold-chain', accessoryId: 'gold-chain', cost: 240, name: 'Miami 24K Gold Chain' },
  'acc-fedora': { id: 'acc-fedora', accessoryId: 'fedora', cost: 290, name: 'Solmar Panama Fedora Hat' },
};

const ALL_OUTFIT_IDS = [
  'tommy-hawaiian',
  'vice-white',
  'neon-pink',
  'miami-cyan',
  'sunset-gold',
  'midnight-purple',
  'beach-shorts',
  'biker-leather',
  'golf-club',
  'tuxedo-boss',
];
const VALID_OUTFIT_SET = new Set(ALL_OUTFIT_IDS);
const VALID_HAIR_STYLES = new Set(Object.values(HAIR_SHOP_ITEMS).map((h) => h.hairStyle));
const VALID_HAIR_COLORS = new Set(Object.values(HAIR_COLOR_SHOP_ITEMS).map((c) => c.hairColor.toLowerCase()));
const VALID_ACCESSORIES = new Set(Object.values(ACCESSORY_SHOP_ITEMS).map((a) => a.accessoryId));

function sanitizeRoomOutfit(raw) {
  if (typeof raw === 'string' && VALID_OUTFIT_SET.has(raw)) return raw;
  return sanitizeOutfit(raw);
}

const PERK_SHOP_ITEMS = {
  perk_stamina: { id: 'perk_stamina', perkId: 'perk_stamina', cost: 600, name: 'Marathon Stamina' },
  perk_gunsmith: { id: 'perk_gunsmith', perkId: 'perk_gunsmith', cost: 850, name: 'Gunsmith Reloads' },
  perk_driver: { id: 'perk_driver', perkId: 'perk_driver', cost: 900, name: 'Street Racer Nitro' },
  perk_hustler: { id: 'perk_hustler', perkId: 'perk_hustler', cost: 1400, name: 'Solmar Hustler' },
};

const WEAPON_SHOP_ITEMS = {
  'weapon-pistol': { id: 'weapon-pistol', weaponId: 'pistol', cost: 250, name: 'Harbor .45 Pistol', desc: 'Unlocks Harbor .45 Pistol' },
  'weapon-smg': { id: 'weapon-smg', weaponId: 'smg', cost: 650, name: 'Rattler SMG', desc: 'Unlocks Rattler SMG' },
  'weapon-shotgun': { id: 'weapon-shotgun', weaponId: 'shotgun', cost: 1150, name: 'Chrome Shotgun', desc: 'Unlocks Chrome Shotgun' },
  'weapon-sniper': { id: 'weapon-sniper', weaponId: 'sniper', cost: 2200, name: 'Longreach Sniper', desc: 'Unlocks Longreach Sniper' },
  'weapon-rpg': { id: 'weapon-rpg', weaponId: 'rpg', cost: 4200, name: 'RPG Launcher', desc: 'Unlocks RPG Launcher' },
};

const SLOTS_SYMBOLS = ['🍒', '🌴', '💎', '🚗', '👑', '7️⃣'];
const ROULETTE_RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VEHICLE_CUSTOMS_COSTS = {
  respray: 150,
  underglow: 250,
  bulletproof_tires: 600,
  armor: 750,
  turbo: 900,
};

function getVehicleMaxHp(model, fallback = 100) {
  if (model === 'maverick') return 85;
  if (model === 'hunter') return 140;
  if (model === 'skimmer' || model === 'dodo') return 75;
  return fallback;
}

const VEHICLE_FUEL_TYPE_MAP = {
  taxi: 'gas',
  oceanic: 'gas',
  admiral: 'gas',
  rancher: 'diesel',
  rhino: 'diesel',
  squalo: 'diesel',
  maverick: 'avfuel',
  hunter: 'avfuel',
  skimmer: 'avfuel',
  dodo: 'avfuel',
};

function getVehicleFuelType(model) {
  return VEHICLE_FUEL_TYPE_MAP[String(model || '').toLowerCase()] || 'petrol';
}

function computeRefuelCost(fuelType, missing) {
  if (fuelType === 'gas') return Math.max(12, Math.round(missing * 0.28));
  if (fuelType === 'diesel') return Math.max(20, Math.round(missing * 0.52));
  if (fuelType === 'avfuel') return Math.max(30, Math.round(missing * 0.85));
  return Math.max(18, Math.round(missing * 0.45));
}

const DEALERSHIP_BY_MODEL = new Map([
  ['taxi', { model: 'taxi', name: 'Bluebird Cab', price: 550, color: '#facc15', neon: '#ffb347', fuelType: 'gas' }],
  ['oceanic', { model: 'oceanic', name: 'Coastline Classic', price: 620, color: '#22c1c3', neon: '#ff2a85', fuelType: 'gas' }],
  ['admiral', { model: 'admiral', name: 'Regent Executive', price: 680, color: '#f8fafc', neon: '#00f0ff', fuelType: 'gas' }],
  ['pcj600', { model: 'pcj600', name: 'RZ-6 Sportbike', price: 890, color: '#ff2a85', neon: '#00f0ff', fuelType: 'petrol' }],
  ['rancher', { model: 'rancher', name: 'Solmar Prospector 4x4', price: 980, color: '#2d6a4f', neon: '#ffd84d', fuelType: 'diesel' }],
  ['sabre', { model: 'sabre', name: 'Brawler Turbo V8', price: 1050, color: '#dc2626', neon: '#ffd84d', fuelType: 'petrol' }],
  ['stinger', { model: 'stinger', name: 'Mistral Roadster', price: 1200, color: '#ff3b7f', neon: '#ffb347', fuelType: 'petrol' }],
  ['comet', { model: 'comet', name: 'Halcyon Targa 86', price: 1350, color: '#facc15', neon: '#00f0ff', fuelType: 'petrol' }],
  ['deluxo', { model: 'deluxo', name: 'Argento GT', price: 1450, color: '#cbd5e1', neon: '#ff2a85', fuelType: 'petrol' }],
  ['banshee', { model: 'banshee', name: 'Corsario Twin-Turbo', price: 1500, color: '#00d9ff', neon: '#ff2a85', fuelType: 'petrol' }],
  ['cheetah', { model: 'cheetah', name: 'Falcata Coupe', price: 1850, color: '#ef4444', neon: '#ffd84d', fuelType: 'petrol' }],
  ['infernus', { model: 'infernus', name: 'Vulcano V12', price: 2200, color: '#ff2a85', neon: '#00f0ff', fuelType: 'petrol' }],
  ['dodo', { model: 'dodo', name: 'Solmar Puffin Prop Plane', price: 3100, color: '#f8fafc', neon: '#ff2a85', fuelType: 'avfuel' }],
  ['maverick', { model: 'maverick', name: 'Heron Helicopter', price: 3800, color: '#00f0ff', neon: '#ff2a85', fuelType: 'avfuel' }],
  ['hunter', { model: 'hunter', name: 'Kestrel Attack Chopper', price: 5400, color: '#3f4f36', neon: '#ef4444', fuelType: 'avfuel' }],
]);

function resolveCasinoBet(player, payload = {}) {
  const game = payload?.game;
  if (game === 'blackjack') return playBlackjack(player, payload);
  const bet = Math.round(Number(payload?.bet) || 0);
  if (!Number.isFinite(bet) || bet < 10 || bet > 2500) {
    return { ok: false, error: 'Bet must be between $10 and $2,500.' };
  }
  if (player.cash < bet) {
    return { ok: false, error: 'Not enough cash for this bet!' };
  }

  if (game === 'slots') {
    const r1 = SLOTS_SYMBOLS[Math.floor(Math.random() * SLOTS_SYMBOLS.length)];
    const r2 = SLOTS_SYMBOLS[Math.floor(Math.random() * SLOTS_SYMBOLS.length)];
    const r3 = SLOTS_SYMBOLS[Math.floor(Math.random() * SLOTS_SYMBOLS.length)];
    let payout = 0;
    if (r1 === '7️⃣' && r2 === '7️⃣' && r3 === '7️⃣') {
      payout = bet * 12;
    } else if (r1 === r2 && r2 === r3) {
      payout = bet * 5;
    } else if (r1 === r2 || r2 === r3 || r1 === r3) {
      payout = bet * 2;
    }
    const netDelta = payout > 0 ? payout - bet : -bet;
    const won = payout > 0;
    player.cash = Math.max(0, player.cash + netDelta);
    return {
      ok: true,
      game,
      bet,
      won,
      payout,
      netDelta,
      outcome: { reels: [r1, r2, r3] },
      cash: player.cash,
    };
  }

  if (game === 'roulette') {
    const choice = payload?.choice;
    if (!['zero', 'red', 'black', 'even', 'odd'].includes(choice)) {
      return { ok: false, error: 'Invalid roulette choice.' };
    }
    const roll = Math.floor(Math.random() * 37);
    const isRed = ROULETTE_RED_NUMBERS.has(roll);
    let payout = 0;
    if (choice === 'zero' && roll === 0) payout = bet * 14;
    else if (choice === 'red' && isRed) payout = bet * 2;
    else if (choice === 'black' && roll > 0 && !isRed) payout = bet * 2;
    else if (choice === 'even' && roll > 0 && roll % 2 === 0) payout = bet * 2;
    else if (choice === 'odd' && roll % 2 === 1) payout = bet * 2;
    const netDelta = payout > 0 ? payout - bet : -bet;
    const won = payout > 0;
    player.cash = Math.max(0, player.cash + netDelta);
    return {
      ok: true,
      game,
      bet,
      won,
      payout,
      netDelta,
      outcome: { roll, number: roll, color: roll === 0 ? 'green' : isRed ? 'red' : 'black', choice },
      cash: player.cash,
    };
  }

  return { ok: false, error: 'Invalid casino game.' };
}

const SERVER_PROPERTIES = [
  { id: 'prop-oceanview', name: 'Ocean View Penthouse Suite', cost: 1500, incomePerCycle: 12, x: 250, z: 148 },
  { id: 'prop-cherry', name: 'Frosty Cone Ice Cream', cost: 2500, incomePerCycle: 20, x: -250, z: 148 },
  { id: 'prop-kaufman', name: 'Bluebird Cabs Depot', cost: 3000, incomePerCycle: 28, x: -362, z: -102 },
  { id: 'prop-sunshine', name: 'Gulfside Motors Showroom', cost: 4500, incomePerCycle: 40, x: -362, z: 148 },
  { id: 'prop-printworks', name: 'Solmar Press House', cost: 6000, incomePerCycle: 55, x: -362, z: 20 },
  { id: 'prop-malibu', name: 'Club Meridian', cost: 8000, incomePerCycle: 75, x: 250, z: -102 },
  { id: 'prop-vercetti', name: 'Marlow House Mansion', cost: 12000, incomePerCycle: 100, x: 0, z: 38 },
  { id: 'prop-grand-casino', name: 'Solmar Grand Casino', cost: 14000, incomePerCycle: 120, x: 938, z: -275 },
  { id: 'prop-royal-casino', name: 'Royal Solmar Casino', cost: 16500, incomePerCycle: 140, x: 305, z: -1004 },
];

const SERVER_VIP_DELIVERIES = [
  { id: 'vip-pcj600', model: 'pcj600', name: 'Custom Neon RZ-6', color: '#ff2a85', neon: '#00f0ff', cost: 600 },
  { id: 'vip-cheetah', model: 'cheetah', name: 'Scarlet Falcata V12', color: '#dc2626', neon: '#ffb347', cost: 1500 },
  { id: 'vip-banshee', model: 'banshee', name: 'Miami Corsario GT', color: '#00d9ff', neon: '#ff2a85', cost: 1350 },
  { id: 'vip-deluxo', model: 'deluxo', name: 'Stainless Argento Coupe', color: '#cbd5e1', neon: '#00f0ff', cost: 1450 },
  { id: 'vip-infernus', model: 'infernus', name: 'Gold Vulcano Countach', color: '#fde047', neon: '#ff2a85', cost: 1800 },
  { id: 'vip-squalo', model: 'squalo', name: 'Marlin Offshore Speedboat', color: '#00f0ff', neon: '#ff2a85', cost: 3500 },
  { id: 'vip-admiral', model: 'admiral', name: 'Executive White Regent', color: '#f8fafc', neon: '#00f0ff', cost: 1200 },
  { id: 'vip-maverick', model: 'maverick', name: 'Marlow Heron Chopper', color: '#f8fafc', neon: '#ff2a85', cost: 6500 },
  { id: 'vip-skimmer', model: 'skimmer', name: 'Halloran Pelican Seaplane', color: '#f8fafc', neon: '#ff2a85', cost: 5500 },
  { id: 'vip-rhino', model: 'rhino', name: 'Armored Bulwark Tank', color: '#4b5b3c', neon: '#ffb347', cost: 9500 },
];

function pushOutOfAABBs(nx, nz, radius, y, aabbs, useHeight = true, isFence = false) {
  for (let i = 0; i < aabbs.length; i++) {
    const b = aabbs[i];
    if (useHeight) {
      if (isFence) {
        if (Number.isFinite(b.maxY) && y >= b.maxY + 0.35) continue;
      } else if (y >= b.maxY - 0.65) {
        continue;
      }
    }
    const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 0.000001) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        nx += (dx / dist) * overlap;
        nz += (dz / dist) * overlap;
      } else {
        const dLeft = Math.abs(nx - b.minX);
        const dRight = Math.abs(b.maxX - nx);
        const dTop = Math.abs(nz - b.minZ);
        const dBottom = Math.abs(b.maxZ - nz);
        const minEdge = Math.min(dLeft, dRight, dTop, dBottom);
        if (minEdge === dLeft) nx = b.minX - radius;
        else if (minEdge === dRight) nx = b.maxX + radius;
        else if (minEdge === dTop) nz = b.minZ - radius;
        else nz = b.maxZ + radius;
      }
    }
  }
  return { x: nx, z: nz };
}

function resolveCircleWithFences(x, z, radius = 0.55) {
  const landed = resolveCircleWorldCollision(x, z, radius);
  return pushOutOfAABBs(landed.x, landed.z, radius, 0, FENCE_AABBS, false, true);
}

function resolveOpenWorldCollision(x, z, radius = 1.85, y = 0) {
  const minX = OCEAN_BOUNDS.minX + 12 + radius;
  const maxX = OCEAN_BOUNDS.maxX - 12 - radius;
  const minZ = OCEAN_BOUNDS.minZ + 12 + radius;
  const maxZ = OCEAN_BOUNDS.maxZ - 12 - radius;
  const nx = Math.max(minX, Math.min(maxX, x));
  const nz = Math.max(minZ, Math.min(maxZ, z));

  const afterBuildings = pushOutOfAABBs(nx, nz, radius, y, BUILDING_AABBS, true, false);
  return pushOutOfAABBs(afterBuildings.x, afterBuildings.z, radius, y, FENCE_AABBS, true, true);
}

function resolvePlayerCollision(x, z, radius = 0.55, y = 0) {
  return resolveOpenWorldCollision(x, z, radius, y);
}

function resolveSwimmableWorldCollision(x, z, radius = 0.55, y = 0) {
  return resolvePlayerCollision(x, z, radius, y);
}

function resolveLandVehicleCollision(x, z, radius = 1.85, y = 0) {
  const nx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
  const nz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));

  const afterBuildings = pushOutOfAABBs(nx, nz, radius, y, BUILDING_AABBS, true, false);
  return pushOutOfAABBs(afterBuildings.x, afterBuildings.z, radius, y, FENCE_AABBS, true, true);
}

function nearestCausewayBridgeZ(z) {
  let best = CAUSEWAY_BRIDGE_ZS[0];
  let bestDist = Infinity;
  for (let i = 0; i < CAUSEWAY_BRIDGE_ZS.length; i++) {
    const bz = CAUSEWAY_BRIDGE_ZS[i];
    const d = Math.abs(z - bz);
    if (d < bestDist) {
      bestDist = d;
      best = bz;
    }
  }
  return best;
}

function isLandMoveValid(fromX, fromZ, toX, toZ, radius) {
  const midX = (fromX + toX) * 0.5;
  const midZ = (fromZ + toZ) * 0.5;
  return isPointOnLand(midX, midZ, radius) && isPointOnLand(toX, toZ, radius);
}

// Smart land-locked SPD navigation: routes cross-island pursuits via Causeway Bridges
// and enforces a strict midpoint+endpoint water guard so SPD cruisers NEVER drive onto water!
function stepPoliceOnLand(cop, targetX, targetZ, speed, dt) {
  const radius = cop.kind === 'officer' ? 0.85 : 2.35;

  if (!isPointOnLand(cop.x, cop.z, 1.0)) {
    const safe = clampToNearestLand(cop.x, cop.z, radius);
    cop.x = safe.x;
    cop.z = safe.z;
  }

  const copZone = getLandZone(cop.x, cop.z);
  const targetOnLand = isPointOnLand(targetX, targetZ, 0.25);
  let goalX = targetX;
  let goalZ = targetZ;

  if (!targetOnLand) {
    const nearestLand = clampToNearestLand(targetX, targetZ, radius);
    const nearestZone = getLandZone(nearestLand.x, nearestLand.z);
    if (nearestZone === copZone && copZone !== 'water') {
      goalX = nearestLand.x;
      goalZ = nearestLand.z;
    } else {
      const ownShore = clampToLandZone(targetX, targetZ, copZone, radius, cop.x, cop.z);
      goalX = ownShore.x;
      goalZ = ownShore.z;
    }
  } else {
    const targetZone = getLandZone(targetX, targetZ);
    if (copZone !== targetZone) {
      if (copZone === 'bridge') {
        const currentBridgeZ = nearestCausewayBridgeZ(cop.z);
        const exitX = targetZone === 'east' ? 195
          : targetZone === 'west' ? -195
          : targetX;
        goalX = exitX;
        goalZ = currentBridgeZ;
      } else if (ZONE_BRIDGE_Z[copZone] !== undefined && ZONE_BRIDGE_Z[targetZone] !== undefined) {
        const exitBridgeZ = ZONE_BRIDGE_Z[copZone];
        if (Math.abs(cop.z - exitBridgeZ) > 5) {
          goalX = copZone === 'leaf' ? 0 : cop.x;
          goalZ = exitBridgeZ;
        } else {
          goalX = 195;
          goalZ = exitBridgeZ;
        }
      } else {
        let bestBridgeZ;
        if (ZONE_BRIDGE_Z[copZone] !== undefined) {
          bestBridgeZ = ZONE_BRIDGE_Z[copZone];
        } else if (ZONE_BRIDGE_Z[targetZone] !== undefined) {
          bestBridgeZ = ZONE_BRIDGE_Z[targetZone];
        } else {
          bestBridgeZ = CAUSEWAY_BRIDGE_ZS[0];
          let bestScore = Infinity;
          for (let i = 0; i < CAUSEWAY_BRIDGE_ZS.length; i++) {
            const bz = CAUSEWAY_BRIDGE_ZS[i];
            const score = Math.abs(cop.z - bz) + Math.abs(targetZ - bz) * 0.6;
            if (score < bestScore) {
              bestScore = score;
              bestBridgeZ = bz;
            }
          }
        }

        if (Math.abs(cop.z - bestBridgeZ) > 5) {
          const safeX = copZone === 'east'
            ? (cop.x < 175 ? 195 : cop.x)
            : copZone === 'west'
              ? (cop.x > -175 ? -195 : cop.x)
              : copZone === 'leaf'
                ? 0
                : cop.x;
          goalX = safeX;
          goalZ = bestBridgeZ;
        } else {
          goalX = targetX;
          goalZ = bestBridgeZ;
        }
      }
    } else if (copZone === 'leaf') {
      const copNorth = cop.z < -130;
      const targetNorth = targetZ < -125;
      if (copNorth !== targetNorth && Math.abs(cop.x) > 12) {
        goalX = 0;
        goalZ = copNorth ? -140 : -118;
      }
    }
  }

  const dx = goalX - cop.x;
  const dz = goalZ - cop.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) {
    cop.yaw = Math.atan2(targetX - cop.x, targetZ - cop.z);
    return false;
  }

  const step = Math.min(dist, speed * dt);
  const ux = dx / dist;
  const uz = dz / dist;
  const rawX = cop.x + ux * step;
  const rawZ = cop.z + uz * step;

  const cand = resolveOpenWorldCollision(rawX, rawZ, radius, 0);

  if (isLandMoveValid(cop.x, cop.z, cand.x, cand.z, radius)) {
    const moveDx = cand.x - cop.x;
    const moveDz = cand.z - cop.z;
    cop.x = cand.x;
    cop.z = cand.z;
    if (moveDx * moveDx + moveDz * moveDz > 1e-5) {
      cop.yaw = Math.atan2(moveDx, moveDz);
    }
    return true;
  }

  const candidates = [
    resolveOpenWorldCollision(rawX, cop.z, radius, 0),
    resolveOpenWorldCollision(cop.x, rawZ, radius, 0),
  ];
  for (const ang of [Math.PI / 4, -Math.PI / 4]) {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rx = ux * ca - uz * sa;
    const rz = ux * sa + uz * ca;
    candidates.push(resolveOpenWorldCollision(cop.x + rx * step, cop.z + rz * step, radius, 0));
  }

  let bestCand = null;
  let bestDist = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!isLandMoveValid(cop.x, cop.z, c.x, c.z, radius)) continue;
    const moveSq = (c.x - cop.x) ** 2 + (c.z - cop.z) ** 2;
    if (moveSq <= 1e-5) continue;
    const dGoal = Math.hypot(c.x - goalX, c.z - goalZ);
    if (dGoal < bestDist) {
      bestDist = dGoal;
      bestCand = c;
    }
  }

  if (bestCand) {
    const moveDx = bestCand.x - cop.x;
    const moveDz = bestCand.z - cop.z;
    cop.x = bestCand.x;
    cop.z = bestCand.z;
    cop.yaw = Math.atan2(moveDx, moveDz);
    return true;
  }

  cop.yaw = Math.atan2(targetX - cop.x, targetZ - cop.z);
  return false;
}

function isWaterMoveValid(fromX, fromZ, toX, toZ) {
  if (toX < BOAT_OCEAN_MIN || toX > BOAT_OCEAN_MAX || toZ < BOAT_OCEAN_MIN || toZ > BOAT_OCEAN_MAX) {
    return false;
  }
  const midX = (fromX + toX) * 0.5;
  const midZ = (fromZ + toZ) * 0.5;
  return isPointInWater(midX, midZ, BOAT_WATER_MARGIN) && isPointInWater(toX, toZ, BOAT_WATER_MARGIN);
}

// Water-only SPD Barracuda Police Boat navigation: NEVER touches islands, piers, or bridges!
function stepPoliceOnWater(cop, targetX, targetZ, speed, dt) {
  if (!isPointInWater(cop.x, cop.z, 1.5)) {
    const safe = clampToNearestWater(cop.x, cop.z, 4.0);
    cop.x = safe.x;
    cop.z = safe.z;
  }
  cop.y = -0.52;

  const dx = targetX - cop.x;
  const dz = targetZ - cop.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) {
    cop.yaw = Math.atan2(dx, dz);
    return false;
  }

  const step = Math.min(dist, speed * dt);
  const ux = dx / dist;
  const uz = dz / dist;
  const rawX = Math.max(BOAT_OCEAN_MIN, Math.min(BOAT_OCEAN_MAX, cop.x + ux * step));
  const rawZ = Math.max(BOAT_OCEAN_MIN, Math.min(BOAT_OCEAN_MAX, cop.z + uz * step));

  if (isWaterMoveValid(cop.x, cop.z, rawX, rawZ)) {
    const mdx = rawX - cop.x;
    const mdz = rawZ - cop.z;
    cop.x = rawX;
    cop.z = rawZ;
    cop.y = -0.52;
    if (mdx * mdx + mdz * mdz > 1e-5) {
      cop.yaw = Math.atan2(mdx, mdz);
    }
    return true;
  }

  const candidates = [
    { x: rawX, z: cop.z },
    { x: cop.x, z: rawZ },
  ];
  const steerAngles = [
    Math.PI / 4, -Math.PI / 4,
    Math.PI / 2, -Math.PI / 2,
    (2 * Math.PI) / 3, -(2 * Math.PI) / 3,
  ];
  for (let i = 0; i < steerAngles.length; i++) {
    const ang = steerAngles[i];
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rx = ux * ca - uz * sa;
    const rz = ux * sa + uz * ca;
    candidates.push({
      x: Math.max(BOAT_OCEAN_MIN, Math.min(BOAT_OCEAN_MAX, cop.x + rx * step)),
      z: Math.max(BOAT_OCEAN_MIN, Math.min(BOAT_OCEAN_MAX, cop.z + rz * step)),
    });
  }

  const prevHx = Math.sin(cop.yaw || 0);
  const prevHz = Math.cos(cop.yaw || 0);
  let bestCand = null;
  let bestScore = Infinity;

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!isWaterMoveValid(cop.x, cop.z, c.x, c.z)) continue;
    const mdx = c.x - cop.x;
    const mdz = c.z - cop.z;
    const mLen = Math.hypot(mdx, mdz);
    if (mLen <= 1e-3) continue;
    const dGoal = Math.hypot(c.x - targetX, c.z - targetZ);
    const headingDot = (mdx / mLen) * prevHx + (mdz / mLen) * prevHz;
    const score = dGoal - headingDot * 0.6;
    if (score < bestScore) {
      bestScore = score;
      bestCand = c;
    }
  }

  if (bestCand) {
    const mdx = bestCand.x - cop.x;
    const mdz = bestCand.z - cop.z;
    cop.x = bestCand.x;
    cop.z = bestCand.z;
    cop.y = -0.52;
    cop.yaw = Math.atan2(mdx, mdz);
    return true;
  }

  cop.yaw = Math.atan2(dx, dz);
  return false;
}

function computeHeatStars(crimeHeat) {
  if (crimeHeat >= 22) return 5;
  if (crimeHeat >= 14) return 4;
  if (crimeHeat >= 8) return 3;
  if (crimeHeat >= 4) return 2;
  if (crimeHeat >= 1) return 1;
  return 0;
}

function computeCopHitChance(cop, target) {
  const baseHit = cop.kind === 'swat' ? 0.27 : 0.19;
  const penalty = target.vehicleId ? 0.10 : 0;
  return Math.max(0.06, Math.min(0.34, baseHit - penalty));
}

function computeMissHitPoint(target) {
  const signX = Math.random() < 0.5 ? -1 : 1;
  const signZ = Math.random() < 0.5 ? -1 : 1;
  const offsetX = signX * (1.0 + Math.random() * 1.4);
  const offsetZ = signZ * (1.0 + Math.random() * 1.4);
  return {
    x: target.x + offsetX,
    y: (target.y || 0) + 1.0 + Math.random() * 0.6,
    z: target.z + offsetZ,
  };
}

function getMaxPassengers(model) {
  return model === 'pcj600' || model === 'squalo' || model === 'skimmer' || model === 'dodo' || model === 'hunter' ? 1 : 3;
}

export class RoomManager {
  constructor() {
    this.rooms = new Map();       // roomId -> Room
    this.socketRoom = new Map();  // socketId -> roomId
    this.afkTimeoutMs = 10 * 60 * 1000;
    this._onAfkKick = null;
  }

  createRoom({ hostSocketId, nickname, outfit, hairStyle, hairColor, accessory, roomName, isPrivate, password, maxPlayers, missionMode, savedStoryIndex, sharedStoryIndex }) {
    if (this.rooms.size >= MAX_ROOMS) {
      return { error: 'Server room capacity reached. Try joining an existing room.' };
    }
    const cleanNick = sanitizeNickname(nickname);
    if (!cleanNick) return { error: 'Nickname must be 2–18 characters.' };

    const cleanRoomName = sanitizeRoomName(roomName);
    if (!cleanRoomName) return { error: 'Room name must be 2–32 characters.' };

    const privateFlag = Boolean(isPrivate);
    let passwordHash = null;
    if (privateFlag) {
      if (typeof password !== 'string' || password.trim().length < 2 || password.length > 48) {
        return { error: 'Private rooms require a password (2–48 characters).' };
      }
      passwordHash = hashPassword(password.trim());
    }

    this.leaveRoom(hostSocketId);

    const id = crypto.randomBytes(4).toString('hex').toUpperCase();
    const vehicles = new Map();
    for (const v of INITIAL_VEHICLES) {
      const maxHp = getVehicleMaxHp(v.model, 100);
      vehicles.set(v.id, {
        ...v,
        y: v.y || 0,
        homeX: v.x,
        homeZ: v.z,
        homeYaw: v.yaw,
        hp: maxHp,
        maxHp,
        fuel: 100,
        fuelType: getVehicleFuelType(v.model),
        submerged: false,
        respawnAt: 0,
        speed: 0,
        steer: 0,
        vx: 0,
        vz: 0,
        drifting: false,
        nitro: false,
        driverId: null,
        passengerIds: [],
        hijackProgress: 0,
        lastHijackAttemptAt: 0,
        lastUpdate: Date.now(),
      });
    }

    const police = new Map();
    for (const cop of POLICE_PATROL_SPAWNS) {
      const maxHp = cop.kind === 'swat' ? 140 : cop.kind === 'boat' ? 130 : cop.kind === 'cruiser' ? 110 : 75;
      police.set(cop.id, {
        ...cop,
        y: cop.kind === 'boat' ? -0.52 : 0,
        homeX: cop.x,
        homeZ: cop.z,
        hp: maxHp,
        maxHp,
        alive: true,
        respawnAt: 0,
        chasingId: null,
        sirenOn: false,
        patrolRoute: VCPD_PATROL_ROUTES[cop.id] || [{ x: cop.x, z: cop.z }],
        patrolIndex: 0,
        lastAttackAt: 0,
      });
    }

    const pickups = new Map();
    for (const pk of INITIAL_PICKUPS) {
      const value = pk.type === 'health' ? 50 : pk.type === 'armor' ? 100 : 125;
      pickups.set(pk.id, { ...pk, value, active: true, respawnAt: 0 });
    }

    const normalizedMissionMode = missionMode === 'individual' ? 'individual' : 'coop';
    const rawStoryIdx = Number(savedStoryIndex ?? sharedStoryIndex);
    const initialStoryIndex = Number.isFinite(rawStoryIdx)
      ? Math.max(0, Math.min(8, Math.round(rawStoryIdx)))
      : 0;

    const room = {
      id,
      name: cleanRoomName,
      isPrivate: privateFlag,
      passwordHash,
      maxPlayers: clampMaxPlayers(maxPlayers),
      missionMode: normalizedMissionMode,
      sharedStoryIndex: initialStoryIndex,
      completedCoopChapters: new Set(),
      hostId: hostSocketId,
      createdAt: Date.now(),
      players: new Map(),
      vehicles,
      police,
      pickups,
      chatHistory: [],
      respawnTimers: new Map(),
      lastTickAt: Date.now(),
      _lastAfkCheckAt: 0,
    };

    this.rooms.set(id, room);
    const player = this._spawnPlayer(room, hostSocketId, cleanNick, sanitizeRoomOutfit(outfit), {
      hairStyle,
      hairColor,
      accessory,
    });
    room.players.set(hostSocketId, player);
    this.socketRoom.set(hostSocketId, id);

    return { room, player };
  }

  joinRoom({ socketId, roomId, nickname, outfit, hairStyle, hairColor, accessory, password }) {
    const cleanNick = sanitizeNickname(nickname);
    if (!cleanNick) return { error: 'Nickname must be 2–18 characters.' };

    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room not found or no longer active.' };

    if (room.players.size >= room.maxPlayers) {
      return { error: 'This room is full.' };
    }

    if (room.isPrivate) {
      if (!password || !verifyPassword(String(password).trim(), room.passwordHash)) {
        return { error: 'Incorrect room password.', code: 'BAD_PASSWORD' };
      }
    }

    const lowerNick = cleanNick.toLowerCase();
    for (const existing of room.players.values()) {
      if (existing.nickname.trim().toLowerCase() === lowerNick) {
        return {
          error: 'A player with this nickname is already in this server! Please choose a different nickname.',
          code: 'DUPLICATE_NICKNAME',
        };
      }
    }

    this.leaveRoom(socketId);

    const player = this._spawnPlayer(room, socketId, cleanNick, sanitizeRoomOutfit(outfit), {
      hairStyle,
      hairColor,
      accessory,
    });
    room.players.set(socketId, player);
    this.socketRoom.set(socketId, room.id);

    return { room, player };
  }

  findQuickJoinRoom() {
    let best = null;
    for (const room of this.rooms.values()) {
      if (room.isPrivate) continue;
      if (room.players.size >= room.maxPlayers) continue;
      if (!best || room.players.size > best.players.size) {
        best = room;
      }
    }
    return best;
  }

  leaveRoom(socketId) {
    const roomId = this.socketRoom.get(socketId);
    if (!roomId) return null;

    this.socketRoom.delete(socketId);
    const room = this.rooms.get(roomId);
    if (!room) return null;

    this._clearRespawnTimer(room, socketId);
    const departing = room.players.get(socketId);
    if (departing?.vehicleId) {
      this._vacateVehicle(room, departing);
    }
    room.players.delete(socketId);

    let newHostId = null;
    if (room.players.size === 0) {
      for (const timer of room.respawnTimers.values()) clearTimeout(timer);
      room.respawnTimers.clear();
      this.rooms.delete(roomId);
    } else if (room.hostId === socketId) {
      const nextHost = room.players.keys().next().value;
      room.hostId = nextHost;
      newHostId = nextHost;
    }

    return { roomId, room, departing, newHostId, deleted: room.players.size === 0 };
  }

  kickPlayer({ hostSocketId, targetSocketId }) {
    const roomId = this.socketRoom.get(hostSocketId);
    if (!roomId) return { error: 'You are not in a room.' };

    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room not found.' };
    if (room.hostId !== hostSocketId) {
      return { error: 'Only the room Host can kick players.' };
    }
    if (hostSocketId === targetSocketId) {
      return { error: 'You cannot kick yourself.' };
    }
    if (!room.players.has(targetSocketId)) {
      return { error: 'Player is not in this room.' };
    }

    this._clearRespawnTimer(room, targetSocketId);
    const kickedPlayer = room.players.get(targetSocketId);
    if (kickedPlayer?.vehicleId) {
      this._vacateVehicle(room, kickedPlayer);
    }
    room.players.delete(targetSocketId);
    this.socketRoom.delete(targetSocketId);

    return { room, kickedPlayer };
  }

  updateRoomSettings({ hostSocketId, roomName, isPrivate, password, maxPlayers }) {
    const roomId = this.socketRoom.get(hostSocketId);
    if (!roomId) return { error: 'You are not in a room.' };

    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room not found.' };
    if (room.hostId !== hostSocketId) {
      return { error: 'Only the room Host can change settings.' };
    }

    if (roomName !== undefined) {
      const cleanName = sanitizeRoomName(roomName);
      if (!cleanName) return { error: 'Room name must be 2–32 characters.' };
      room.name = cleanName;
    }

    if (maxPlayers !== undefined) {
      const clamped = clampMaxPlayers(maxPlayers);
      room.maxPlayers = Math.max(clamped, room.players.size);
    }

    if (isPrivate !== undefined) {
      const nextPrivate = Boolean(isPrivate);
      if (nextPrivate) {
        if (typeof password === 'string' && password.trim().length > 0) {
          if (password.trim().length < 2 || password.length > 48) {
            return { error: 'Password must be 2–48 characters.' };
          }
          room.passwordHash = hashPassword(password.trim());
        } else if (!room.passwordHash) {
          return { error: 'Set a password (2–48 characters) to make this room private.' };
        }
        room.isPrivate = true;
      } else {
        room.isPrivate = false;
        room.passwordHash = null;
      }
    }

    return { room };
  }

  updatePlayerState(socketId, payload) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player || !player.alive || player.vehicleId) return null;
    if (!payload || typeof payload !== 'object') return null;

    const x = Number(payload.x);
    const y = Number(payload.y);
    const z = Number(payload.z);
    const yaw = Number(payload.yaw);
    if (![x, y, z, yaw].every(Number.isFinite)) return null;

    const now = Date.now();
    const dt = Math.max(0.016, Math.min(0.5, (now - player.lastUpdate) / 1000));

    const prevX = player.x;
    const prevZ = player.z;
    const prevYaw = player.yaw;

    const maxStep = 26 * dt + 2.5;
    const dx = x - prevX;
    const dz = z - prevZ;
    const horizDist = Math.hypot(dx, dz);

    let nextX = x;
    let nextZ = z;
    if (horizDist > maxStep) {
      const ratio = maxStep / horizDist;
      nextX = prevX + dx * ratio;
      nextZ = prevZ + dz * ratio;
    }

    const resolved = resolveSwimmableWorldCollision(nextX, nextZ, 0.55, y);
    const rawVx = Number(payload.vx);
    const rawVz = Number(payload.vz);
    const vx = Number.isFinite(rawVx) ? Math.max(-80, Math.min(80, rawVx)) : (resolved.x - prevX) / dt;
    const vz = Number.isFinite(rawVz) ? Math.max(-80, Math.min(80, rawVz)) : (resolved.z - prevZ) / dt;

    player.x = resolved.x;
    player.z = resolved.z;
    player.y = Math.max(-6.0, Math.min(72, y));
    player.yaw = yaw;
    player.vx = Math.max(-80, Math.min(80, vx));
    player.vz = Math.max(-80, Math.min(80, vz));
    player.anim = ALLOWED_ANIM_STATES.has(payload.anim) ? payload.anim : 'idle';
    if (typeof payload.weapon === 'string' && WEAPON_IDS.includes(payload.weapon) && this._canUseWeapon(room, player, payload.weapon)) {
      player.weapon = payload.weapon;
    }
    player.lastUpdate = now;
    if (Math.hypot(resolved.x - prevX, resolved.z - prevZ) > 0.08 || Math.abs(yaw - prevYaw) > 0.06) {
      player.lastActivityAt = now;
    }

    this._checkPickups(room, player, now);

    return { room, player };
  }

  setPlayerOutfit(socketId, outfit) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player || typeof outfit !== 'string' || !VALID_OUTFIT_SET.has(outfit)) return null;
    player.outfit = outfit;
    player.lastActivityAt = Date.now();
    return { room, player };
  }

  setPlayerAppearance(socketId, payload = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player) return { error: 'Player not found.' };

    if (payload?.outfit !== undefined) {
      if (typeof payload.outfit !== 'string' || !VALID_OUTFIT_SET.has(payload.outfit)) {
        return { error: 'Invalid outfit.' };
      }
      if (!player.ownedOutfits?.has(payload.outfit)) {
        return { error: 'Outfit not owned.' };
      }
      player.outfit = payload.outfit;
    }
    if (payload?.hairStyle !== undefined) {
      if (typeof payload.hairStyle !== 'string' || !VALID_HAIR_STYLES.has(payload.hairStyle)) {
        return { error: 'Invalid hairstyle.' };
      }
      if (!player.ownedHairStyles?.has(payload.hairStyle)) {
        return { error: 'Hairstyle not owned.' };
      }
      player.hairStyle = payload.hairStyle;
    }
    if (payload?.hairColor !== undefined) {
      if (payload.hairColor === null || payload.hairColor === '') {
        player.hairColor = null;
      } else if (
        typeof payload.hairColor === 'string' &&
        VALID_HAIR_COLORS.has(payload.hairColor.trim().toLowerCase())
      ) {
        player.hairColor = payload.hairColor.trim().toLowerCase();
      } else {
        return { error: 'Invalid hair color.' };
      }
    }
    if (payload?.accessory !== undefined) {
      if (typeof payload.accessory !== 'string' || !VALID_ACCESSORIES.has(payload.accessory)) {
        return { error: 'Invalid accessory.' };
      }
      if (!player.ownedAccessories?.has(payload.accessory)) {
        return { error: 'Accessory not owned.' };
      }
      player.accessory = payload.accessory;
    }

    player.lastActivityAt = Date.now();
    return { room, player };
  }

  // === VEHICLES ===
  _placeOccupantAtExit(occupant, vehicle, adjustVehicle = false) {
    const isHeli = vehicle.model === 'maverick' || vehicle.model === 'hunter';
    const isPlane = vehicle.model === 'skimmer' || vehicle.model === 'dodo';
    const isAir = isHeli || isPlane;
    const sideX = vehicle.x - Math.cos(vehicle.yaw) * (isAir ? 2.8 : 2.45);
    const sideZ = vehicle.z + Math.sin(vehicle.yaw) * (isAir ? 2.8 : 2.45);
    if (isAir && (vehicle.y || 0) > 0.6) {
      let rooftopY = 0;
      for (let i = 0; i < BUILDING_AABBS.length; i++) {
        const b = BUILDING_AABBS[i];
        if (vehicle.x >= b.minX - 0.8 && vehicle.x <= b.maxX + 0.8 && vehicle.z >= b.minZ - 0.8 && vehicle.z <= b.maxZ + 0.8 && vehicle.y >= b.maxY - 1.5) {
          if (b.maxY > rooftopY) rooftopY = b.maxY;
        }
      }
      const agl = vehicle.y - rooftopY;
      const safeAir = resolveOpenWorldCollision(sideX, sideZ, 0.6, vehicle.y);
      occupant.x = safeAir.x;
      occupant.y = agl <= 2.6 ? rooftopY : vehicle.y;
      occupant.z = safeAir.z;
      occupant.anim = agl <= 2.6 ? 'idle' : 'jump';
      if (adjustVehicle) {
        vehicle.y = agl <= 2.6 ? rooftopY : (rooftopY > 0 ? rooftopY : 0);
      }
    } else {
      const safe = vehicle.model === 'squalo' || isPointInWater(sideX, sideZ)
        ? resolveSwimmableWorldCollision(sideX, sideZ, 0.6)
        : resolveCircleWithFences(sideX, sideZ, 0.6);
      const exitInWater = isPointInWater(safe.x, safe.z);
      occupant.x = safe.x;
      occupant.y = exitInWater ? 0 : Math.max(0, vehicle.y || 0);
      occupant.z = safe.z;
      occupant.anim = 'idle';
      if (adjustVehicle && !vehicle.submerged && !isPointInWater(vehicle.x, vehicle.z) && (vehicle.y || 0) < 0) {
        vehicle.y = 0;
      }
    }
  }

  enterVehicle(socketId, vehicleId, options = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot enter vehicle right now.' };
    if (player.vehicleId) return { error: 'Already inside a vehicle.' };

    const vehicle = room.vehicles.get(vehicleId);
    if (!vehicle) return { error: 'Vehicle not found.' };
    if (vehicle.hp <= 0) return { error: 'Vehicle is wrecked and respawning.' };

    const dist = Math.hypot(player.x - vehicle.x, player.z - vehicle.z);
    const maxEnterDist = vehicle.model === 'squalo' ? 11.5 : 6.5;
    if (dist > maxEnterDist) return { error: 'Move closer to enter this vehicle.' };

    const now = Date.now();
    if (!vehicle.driverId) {
      vehicle.driverId = socketId;
      vehicle.hijackProgress = 0;
      vehicle.lastUpdate = now;
      player.vehicleId = vehicle.id;
      player.seatRole = 'driver';
      player.x = vehicle.x;
      player.y = vehicle.y || 0;
      player.z = vehicle.z;
      player.yaw = vehicle.yaw;
      player.vx = vehicle.vx || 0;
      player.vz = vehicle.vz || 0;
      player.anim = 'drive';
      player.lastActivityAt = now;

      const modelLower = String(vehicle.model || '').toLowerCase();
      const isRhino = modelLower === 'rhino' || String(vehicle.id || '').startsWith('panzer-');
      const isHunter = modelLower === 'hunter';
      const isPoliceVeh = modelLower === 'vcpd' || modelLower === 'police' || modelLower === 'cruiser';
      let stolenHeat = 0;
      if (isRhino || isHunter) {
        player.wantedStars = Math.max(player.wantedStars, 2);
        player.crimeHeat = Math.max(player.crimeHeat || 0, 4);
        player.lastCrimeAt = now;
        stolenHeat = 2;
      } else if (isPoliceVeh) {
        player.wantedStars = Math.max(player.wantedStars, 1);
        player.crimeHeat = Math.max(player.crimeHeat || 0, 1);
        player.lastCrimeAt = now;
        stolenHeat = 1;
      }

      return { room, vehicle, player, role: 'driver', seatIndex: 0, stolenHeat };
    }

    if (options?.asPassenger !== true) {
      return { error: 'Vehicle is already occupied.' };
    }
    if (!Array.isArray(vehicle.passengerIds)) vehicle.passengerIds = [];
    if (vehicle.passengerIds.includes(socketId)) {
      return { error: 'Already inside this vehicle.' };
    }
    const maxPassengers = getMaxPassengers(vehicle.model);
    if (vehicle.passengerIds.length >= maxPassengers) {
      return { error: 'No passenger seats available.' };
    }

    vehicle.passengerIds.push(socketId);
    const seatIndex = vehicle.passengerIds.length - 1;
    player.vehicleId = vehicle.id;
    player.seatRole = 'passenger';
    player.x = vehicle.x;
    player.y = vehicle.y || 0;
    player.z = vehicle.z;
    player.yaw = vehicle.yaw;
    player.vx = vehicle.vx || 0;
    player.vz = vehicle.vz || 0;
    player.anim = 'drive';
    player.lastUpdate = now;
    player.lastActivityAt = now;

    return { room, vehicle, player, role: 'passenger', seatIndex, stolenHeat: 0 };
  }

  exitVehicle(socketId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.vehicleId) return { error: 'Not in a vehicle.' };

    const vehicle = room.vehicles.get(player.vehicleId);
    if (vehicle) {
      const isDriver = vehicle.driverId === socketId;
      this._placeOccupantAtExit(player, vehicle, isDriver);
      if (isDriver) {
        vehicle.driverId = null;
        vehicle.speed = 0;
        vehicle.steer = 0;
        vehicle.vx = 0;
        vehicle.vz = 0;
        vehicle.drifting = false;
        vehicle.nitro = false;
        vehicle.hijackProgress = 0;
      } else if (Array.isArray(vehicle.passengerIds)) {
        const idx = vehicle.passengerIds.indexOf(socketId);
        if (idx !== -1) vehicle.passengerIds.splice(idx, 1);
      }
    }
    player.vehicleId = null;
    player.seatRole = null;
    player.vx = 0;
    player.vz = 0;
    player.lastUpdate = Date.now();
    player.lastActivityAt = player.lastUpdate;

    return { room, vehicle, player };
  }

  hijackVehicle(socketId, vehicleId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot hijack right now.' };

    const vehicle = room.vehicles.get(vehicleId);
    if (!vehicle || vehicle.hp <= 0) return { error: 'Vehicle not found or wrecked.' };
    if (!vehicle.driverId) return { error: 'Vehicle has no driver.' };
    if (vehicle.driverId === socketId) return { error: 'You are already driving this vehicle.' };

    const isPassengerInside =
      player.vehicleId === vehicle.id && Array.isArray(vehicle.passengerIds) && vehicle.passengerIds.includes(socketId);
    if (!isPassengerInside) {
      if (player.vehicleId) return { error: 'Exit your current vehicle first.' };
      const dist = Math.hypot(player.x - vehicle.x, player.z - vehicle.z);
      const maxReach = vehicle.model === 'squalo' ? 11.5 : 7.0;
      if (dist > maxReach) return { error: 'Move closer to pull the driver out!' };
    }

    if (Math.abs(vehicle.speed || 0) > 7.5) {
      return { error: 'Too fast to pull the driver out! Slow the vehicle down first.' };
    }

    const now = Date.now();
    if (now - (player.lastHijackAt || 0) < 3500) {
      return { error: 'Recovering from hijack attempt! Wait a moment.' };
    }
    player.lastHijackAt = now;
    player.lastActivityAt = now;

    if (now - (vehicle.lastHijackAttemptAt || 0) > 8000) {
      vehicle.hijackProgress = 0;
    }
    vehicle.lastHijackAttemptAt = now;
    vehicle.hijackProgress = (vehicle.hijackProgress || 0) + 1;

    if (vehicle.hijackProgress < 2) {
      return {
        ok: true,
        hijacked: false,
        stage: 1,
        driverId: vehicle.driverId,
        room,
        message: '💪 Driver is resisting! Keep them slow & press [U] again!',
      };
    }

    // Stage 2: Hijack succeeds!
    vehicle.hijackProgress = 0;
    vehicle.lastHijackAttemptAt = 0;
    const oldDriverId = vehicle.driverId;
    const oldDriver = room.players.get(oldDriverId);
    if (oldDriver) {
      this._placeOccupantAtExit(oldDriver, vehicle, false);
      oldDriver.vehicleId = null;
      oldDriver.seatRole = null;
      oldDriver.vx = 0;
      oldDriver.vz = 0;
      oldDriver.lastUpdate = now;
    }

    if (Array.isArray(vehicle.passengerIds)) {
      const idx = vehicle.passengerIds.indexOf(socketId);
      if (idx !== -1) vehicle.passengerIds.splice(idx, 1);
    }

    vehicle.driverId = socketId;
    vehicle.speed = 0;
    vehicle.steer = 0;
    vehicle.vx = 0;
    vehicle.vz = 0;
    vehicle.drifting = false;
    vehicle.nitro = false;
    vehicle.lastUpdate = now;

    player.vehicleId = vehicle.id;
    player.seatRole = 'driver';
    player.x = vehicle.x;
    player.y = vehicle.y || 0;
    player.z = vehicle.z;
    player.yaw = vehicle.yaw;
    player.vx = 0;
    player.vz = 0;
    player.anim = 'drive';
    player.wantedStars = Math.min(5, (player.wantedStars || 0) + 1);
    player.crimeHeat = (player.crimeHeat || 0) + 2;
    player.lastCrimeAt = now;
    player.lastUpdate = now;
    player.lastActivityAt = now;

    return {
      ok: true,
      hijacked: true,
      room,
      vehicle,
      player,
      ejectedDriverId: oldDriverId,
    };
  }

  applyVehicleSelfDamage(socketId, payload, onVehicleRespawn) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive || !player.vehicleId) {
      return { error: 'Not in a vehicle.' };
    }
    const vehicle = room.vehicles.get(player.vehicleId);
    if (!vehicle || vehicle.hp <= 0 || (payload?.vehicleId && payload.vehicleId !== vehicle.id) || vehicle.driverId !== socketId) {
      return { error: 'Unavailable.' };
    }
    const dmg = Math.max(1, Math.min(45, Math.round(Number(payload?.damage) || 1)));
    const hitInfo = this.damageVehicle(room, vehicle.id, dmg, onVehicleRespawn);
    if (!hitInfo) return { error: 'Unavailable.' };
    return { room, hitInfo };
  }

  updateVehicleState(socketId, payload) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player || !player.alive || !player.vehicleId) return null;

    const vehicle = room.vehicles.get(player.vehicleId);
    if (!vehicle || vehicle.driverId !== socketId || vehicle.hp <= 0) return null;
    if (!payload || typeof payload !== 'object') return null;

    const x = Number(payload.x);
    const z = Number(payload.z);
    const yaw = Number(payload.yaw);
    const speed = Number(payload.speed);
    const steer = Number(payload.steer);
    if (![x, z, yaw, speed, steer].every(Number.isFinite)) return null;

    const now = Date.now();
    const dt = Math.max(0.016, Math.min(0.5, (now - vehicle.lastUpdate) / 1000));
    const prevX = vehicle.x;
    const prevZ = vehicle.z;
    const prevYaw = vehicle.yaw;
    const maxStep = 58 * dt + 5.0; // allows turbo nitro burst cleanly
    const dx = x - prevX;
    const dz = z - prevZ;
    const dist = Math.hypot(dx, dz);

    let nextX = x;
    let nextZ = z;
    if (dist > maxStep) {
      const ratio = maxStep / dist;
      nextX = prevX + dx * ratio;
      nextZ = prevZ + dz * ratio;
    }

    const isHeli = vehicle.model === 'maverick' || vehicle.model === 'hunter';
    const isPlane = vehicle.model === 'skimmer' || vehicle.model === 'dodo';
    const isBoat = vehicle.model === 'squalo';
    const isAir = isHeli || isPlane;
    const isRhino = vehicle.model === 'rhino' || String(vehicle.id || '').startsWith('panzer-');
    const rawY = Number(payload.y);
    const radius = vehicle.model === 'pcj600'
      ? 1.15
      : isRhino
        ? 2.5
        : vehicle.model === 'hunter'
          ? 2.75
          : isHeli
            ? 2.4
            : isPlane
              ? 2.7
              : vehicle.model === 'rancher'
                ? 2.18
                : 1.85;
    let resolved;
    let nextY;
    if (isBoat) {
      resolved = clampToNearestWater(nextX, nextZ, 2.6);
      nextY = 0;
      vehicle.submerged = false;
    } else if (isAir) {
      resolved = resolveOpenWorldCollision(nextX, nextZ, radius, Number.isFinite(rawY) ? Math.max(-2.8, Math.min(140, rawY)) : 0);
      const inWater = isPointInWater(resolved.x, resolved.z);
      if (vehicle.model === 'dodo' && inWater && (!Number.isFinite(rawY) || rawY < 0.35)) {
        nextY = Number.isFinite(rawY) ? Math.max(-2.8, Math.min(140, rawY)) : 0;
        vehicle.submerged = Boolean(payload.submerged || nextY < -0.55);
      } else {
        nextY = Number.isFinite(rawY) ? Math.max(0, Math.min(140, rawY)) : 0;
        vehicle.submerged = false;
      }
    } else {
      const provisionalY = Number.isFinite(rawY) ? Math.max(-2.8, Math.min(90, rawY)) : 0;
      resolved = payload.seaways
        ? resolveOpenWorldCollision(nextX, nextZ, radius, provisionalY)
        : resolveLandVehicleCollision(nextX, nextZ, radius, provisionalY);
      const inWater = isPointInWater(resolved.x, resolved.z);
      nextY = Number.isFinite(rawY)
        ? Math.max(inWater ? -2.8 : 0, Math.min(90, rawY))
        : 0;
      vehicle.submerged = Boolean(payload.submerged || (inWater && nextY < -0.55));
    }
    if (payload.fuel !== undefined) {
      const rawFuel = Number(payload.fuel);
      if (Number.isFinite(rawFuel)) {
        const clampedFuel = Math.max(0, Math.min(100, rawFuel));
        const curFuel = Number.isFinite(vehicle.fuel) ? vehicle.fuel : 100;
        if (clampedFuel <= curFuel + 0.5) {
          vehicle.fuel = Math.min(curFuel, clampedFuel);
        }
      }
    }
    const rawVx = Number(payload.vx);
    const rawVz = Number(payload.vz);
    const vx = Number.isFinite(rawVx) ? Math.max(-80, Math.min(80, rawVx)) : (resolved.x - prevX) / dt;
    const vz = Number.isFinite(rawVz) ? Math.max(-80, Math.min(80, rawVz)) : (resolved.z - prevZ) / dt;

    vehicle.x = resolved.x;
    vehicle.y = nextY;
    vehicle.z = resolved.z;
    vehicle.yaw = yaw;
    vehicle.speed = Math.max(-16, Math.min(52, speed));
    vehicle.steer = Math.max(-1, Math.min(1, steer));
    vehicle.vx = Math.max(-80, Math.min(80, vx));
    vehicle.vz = Math.max(-80, Math.min(80, vz));
    vehicle.drifting = Boolean(payload.drifting);
    vehicle.nitro = Boolean(payload.nitro);
    vehicle.lastUpdate = now;

    player.x = vehicle.x;
    player.y = vehicle.y;
    player.z = vehicle.z;
    player.yaw = vehicle.yaw;
    player.vx = vehicle.vx;
    player.vz = vehicle.vz;
    player.anim = 'drive';
    player.lastUpdate = now;
    if (
      Math.hypot(resolved.x - prevX, resolved.z - prevZ) > 0.08 ||
      Math.abs(yaw - prevYaw) > 0.06 ||
      Math.abs(vehicle.speed) > 0.3 ||
      Math.abs(vehicle.steer) > 0.05
    ) {
      player.lastActivityAt = now;
    }

    if (Array.isArray(vehicle.passengerIds)) {
      for (const pid of vehicle.passengerIds) {
        const pass = room.players.get(pid);
        if (pass) {
          pass.x = vehicle.x;
          pass.y = vehicle.y;
          pass.z = vehicle.z;
          pass.yaw = vehicle.yaw;
          pass.vx = vehicle.vx;
          pass.vz = vehicle.vz;
          pass.anim = 'drive';
          pass.lastUpdate = now;
        }
      }
    }

    this._checkPickups(room, player, now);

    return { room, vehicle, player };
  }

  vipRefresh(socketId, kind = 'sofa') {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot relax right now.' };
    const safeKind = kind === 'bar' ? 'bar' : 'sofa';
    const ownsMalibu = player.ownedProperties?.has('prop-malibu');
    const cost = safeKind === 'bar' && !ownsMalibu ? 25 : 0;
    if ((player.cash || 0) < cost) {
      return { error: `Need $${cost} for a VIP Tropical Mocktail.` };
    }
    player.cash = Math.max(0, (player.cash || 0) - cost);
    player.hp = 100;
    if (safeKind === 'sofa') {
      player.armor = Math.max(player.armor || 0, 50);
    }
    player.lastActivityAt = Date.now();
    return { room, player, kind: safeKind, cost };
  }

  towVehicle(socketId, payload = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player || !player.alive) return null;
    const vehicle = room.vehicles.get(payload?.vehicleId);
    if (!vehicle || vehicle.hp <= 0 || (vehicle.driverId && vehicle.driverId !== socketId)) return null;
    const isBoat = vehicle.model === 'squalo';
    const isHeli = vehicle.model === 'maverick' || vehicle.model === 'hunter';
    const isPlane = vehicle.model === 'skimmer' || vehicle.model === 'dodo';
    if (isBoat || isHeli || isPlane) return null;
    const nx = Number(payload?.x);
    const ny = Number(payload?.y);
    const nz = Number(payload?.z);
    const nyaw = Number(payload?.yaw);
    if (!Number.isFinite(nx) || !Number.isFinite(nz)) return null;
    if (Math.hypot((player.x || 0) - nx, (player.z || 0) - nz) > 18) return null;
    vehicle.x = Math.max(OCEAN_BOUNDS.minX + 6, Math.min(OCEAN_BOUNDS.maxX - 6, nx));
    vehicle.z = Math.max(OCEAN_BOUNDS.minZ + 6, Math.min(OCEAN_BOUNDS.maxZ - 6, nz));
    vehicle.y = Number.isFinite(ny) ? Math.max(-3.0, Math.min(55, ny)) : vehicle.y;
    if (Number.isFinite(nyaw)) vehicle.yaw = nyaw;
    vehicle.submerged = !isPointOnLand(vehicle.x, vehicle.z, 1.25);
    vehicle.speed = 0;
    vehicle.lastUpdate = Date.now();
    player.lastActivityAt = vehicle.lastUpdate;
    return { room, vehicle };
  }

  salvageVehicle(socketId, vehicleId, options = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot salvage right now.' };

    const vehicle = room.vehicles.get(vehicleId);
    if (!vehicle) return { error: 'Vehicle not found.' };
    if (vehicle.hp <= 0) return { error: 'Vehicle is wrecked and respawning.' };

    const isBoat = vehicle.model === 'squalo';
    const isHeli = vehicle.model === 'maverick' || vehicle.model === 'hunter';
    const isPlane = vehicle.model === 'skimmer' || vehicle.model === 'dodo';
    if (isBoat || isHeli || isPlane) {
      return { error: 'Only land cars and motorcycles can be salvaged.' };
    }
    if (vehicle.driverId && vehicle.driverId !== socketId) {
      return { error: 'Vehicle is occupied by another driver.' };
    }

    const isInside = player.vehicleId === vehicle.id;
    const dist = Math.hypot((player.x || 0) - (vehicle.x || 0), (player.z || 0) - (vehicle.z || 0));
    if (!isInside && dist > 18) {
      return { error: 'Move within 18m of the vehicle to salvage it.' };
    }

    const now = Date.now();
    const pulledByPlayer = Boolean(options?.pulledByPlayer);
    const reqX = Number(options?.x);
    const reqZ = Number(options?.z);
    const usePulledSpot =
      pulledByPlayer &&
      Number.isFinite(reqX) &&
      Number.isFinite(reqZ) &&
      Math.hypot((player.x || 0) - reqX, (player.z || 0) - reqZ) <= 16 &&
      isPointOnLand(reqX, reqZ, 1.1);
    const dry = usePulledSpot ? { x: reqX, z: reqZ } : clampToNearestLand(vehicle.x, vehicle.z, 3.2);
    const fee = pulledByPlayer ? 0 : (vehicle.y || 0) < -0.55 && player.cash >= 75 ? 75 : 0;
    player.cash = Math.max(0, player.cash - fee);
    player.lastActivityAt = now;

    vehicle.x = dry.x;
    vehicle.y = 0;
    vehicle.z = dry.z;
    if (Number.isFinite(Number(options?.yaw))) vehicle.yaw = Number(options.yaw);
    vehicle.submerged = false;
    vehicle.speed = 0;
    vehicle.vx = 0;
    vehicle.vz = 0;
    vehicle.steer = 0;
    vehicle.drifting = false;
    vehicle.nitro = false;
    vehicle.hp = Math.max(vehicle.hp, 45);
    vehicle.lastUpdate = now;

    if (isInside) {
      player.x = vehicle.x;
      player.y = 0;
      player.z = vehicle.z;
      player.vx = 0;
      player.vz = 0;
    }
    if (Array.isArray(vehicle.passengerIds)) {
      for (const pid of vehicle.passengerIds) {
        const pass = room.players.get(pid);
        if (pass) {
          pass.x = vehicle.x;
          pass.y = 0;
          pass.z = vehicle.z;
          pass.vx = 0;
          pass.vz = 0;
        }
      }
    }

    return { room, player, vehicle, fee };
  }

  customizeVehicle(socketId, payload = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot customize vehicle while downed.' };
    if (!player.vehicleId) return { error: 'Drive a vehicle to customize it at Solmar Customs.' };

    const vehicle = room.vehicles.get(player.vehicleId);
    if (!vehicle) return { error: 'Vehicle not found.' };
    if (vehicle.hp <= 0) return { error: 'Vehicle is wrecked and respawning.' };
    if (vehicle.driverId !== socketId) {
      return { error: 'Only the driver can customize this vehicle.' };
    }

    const upgradeId = typeof payload?.upgradeId === 'string' ? payload.upgradeId : '';
    const cost = VEHICLE_CUSTOMS_COSTS[upgradeId];
    if (!cost) return { error: 'Unknown vehicle upgrade.' };

    if (upgradeId === 'bulletproof_tires' && vehicle.bulletproofTires) {
      return { error: 'Bulletproof tires already installed.' };
    }
    if (upgradeId === 'armor' && (vehicle.maxHp || 100) >= 160 && vehicle.hp >= vehicle.maxHp) {
      return { error: 'Chassis armor already installed.' };
    }
    if (upgradeId === 'turbo' && vehicle.turbo) {
      return { error: 'Twin-Turbo already installed.' };
    }

    if (player.cash < cost) {
      return { error: `Not enough cash! Need $${cost}.` };
    }

    const now = Date.now();
    player.cash -= cost;
    player.lastActivityAt = now;

    if (upgradeId === 'respray') {
      vehicle.color =
        typeof payload?.color === 'string' && HEX_COLOR_RE.test(payload.color.trim())
          ? payload.color.trim()
          : (HEX_COLOR_RE.test(vehicle.color || '') ? vehicle.color : '#ff2a85');
      vehicle.hp = vehicle.maxHp;
    } else if (upgradeId === 'underglow') {
      vehicle.neon =
        typeof payload?.neon === 'string' && HEX_COLOR_RE.test(payload.neon.trim())
          ? payload.neon.trim()
          : (HEX_COLOR_RE.test(vehicle.neon || '') ? vehicle.neon : '#00f0ff');
      vehicle.customUnderglow = true;
    } else if (upgradeId === 'bulletproof_tires') {
      vehicle.bulletproofTires = true;
    } else if (upgradeId === 'armor') {
      vehicle.maxHp = Math.max(vehicle.maxHp || 100, 160);
      vehicle.hp = vehicle.maxHp;
    } else if (upgradeId === 'turbo') {
      vehicle.turbo = true;
    }
    vehicle.lastUpdate = now;

    return { room, player, vehicle, upgradeId, cost };
  }

  refuelVehicle(socketId, payload = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot refuel while downed.' };

    const targetVehId =
      typeof payload?.vehicleId === 'string' && payload.vehicleId
        ? payload.vehicleId
        : player.vehicleId;
    const vehicle = targetVehId ? room.vehicles.get(targetVehId) : null;
    if (!vehicle || vehicle.hp <= 0) {
      return { error: 'No vehicle found to refuel.' };
    }
    if (player.vehicleId !== vehicle.id && Math.hypot((player.x || 0) - vehicle.x, (player.z || 0) - vehicle.z) > 18) {
      return { error: 'Move closer to the vehicle to refuel it.' };
    }

    let station = null;
    if (typeof payload?.stationId === 'string' && payload.stationId) {
      station = GAS_STATIONS.find((s) => s.id === payload.stationId) || null;
      if (!station) return { error: 'Unknown gas station.' };
    } else {
      let bestDist = Infinity;
      for (const s of GAS_STATIONS) {
        const d = Math.min(
          Math.hypot(vehicle.x - s.x, vehicle.z - s.z),
          Math.hypot((player.x || 0) - s.x, (player.z || 0) - s.z)
        );
        if (d < bestDist) {
          bestDist = d;
          station = s;
        }
      }
    }

    const distToStation = station
      ? Math.min(
          Math.hypot(vehicle.x - station.x, vehicle.z - station.z),
          Math.hypot((player.x || 0) - station.x, (player.z || 0) - station.z)
        )
      : Infinity;
    if (!station || distToStation > 16) {
      return { error: 'Drive or stand within 16m of a gas station to refuel!' };
    }

    const currentFuel = Number.isFinite(vehicle.fuel) ? vehicle.fuel : 100;
    const missing = Math.max(0, 100 - currentFuel);
    if (missing < 2) {
      const msg = '⛽ Tank is already full!';
      return { error: msg, toast: msg };
    }

    const fuelType = vehicle.fuelType || getVehicleFuelType(vehicle.model);
    const cost = computeRefuelCost(fuelType, missing);
    if (player.cash < cost) {
      const msg = `Not enough cash! Need $${cost}.`;
      return {
        error: msg,
        toast: msg,
        shopResult: { ok: false, error: msg, message: msg },
      };
    }

    const now = Date.now();
    player.cash -= cost;
    player.lastActivityAt = now;
    vehicle.fuel = 100;
    vehicle.fuelType = fuelType;
    vehicle.lastUpdate = now;

    const refuelEvent = {
      vehicleId: vehicle.id,
      fuel: 100,
      cost,
      fuelType,
      stationName: station.name,
      playerCash: player.cash,
    };
    return {
      room,
      player,
      vehicle,
      refuelEvent,
      toast: `⛽ Tank filled to 100% (-$${cost})`,
    };
  }

  buyDealershipVehicle(socketId, payload = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot buy vehicles while downed.' };

    const now = Date.now();
    player.lastActivityAt = now;
    const model = String(payload?.model || '').toLowerCase();
    const spec = DEALERSHIP_BY_MODEL.get(model);
    if (!spec) {
      return { error: 'Vehicle model is not available at the dealership.' };
    }

    const dealership =
      CAR_DEALERSHIPS.find((d) => d.id === payload?.dealershipId) || CAR_DEALERSHIPS[0];
    if (!dealership) {
      return { error: 'Dealership unavailable.' };
    }

    if (player.cash < spec.price) {
      return { error: `Need $${spec.price} to buy ${spec.name}.` };
    }

    player.cash -= spec.price;
    const chosenColor =
      typeof payload?.color === 'string' && HEX_COLOR_RE.test(payload.color.trim())
        ? payload.color.trim()
        : spec.defaultColor || spec.color || '#ff2a85';
    let vehId = `bought-${model}-${now.toString(36)}`;
    if (room.vehicles.has(vehId)) {
      vehId = `${vehId}-${Math.random().toString(36).slice(2, 5)}`;
    }
    const maxHp = getVehicleMaxHp(model, 100);
    const vehicle = {
      id: vehId,
      model,
      name: spec.name,
      color: chosenColor,
      neon: spec.neon || '#00f0ff',
      x: dealership.deliveryX,
      y: 0,
      z: dealership.deliveryZ,
      yaw: dealership.deliveryYaw ?? 0,
      homeX: dealership.deliveryX,
      homeZ: dealership.deliveryZ,
      homeYaw: dealership.deliveryYaw ?? 0,
      hp: maxHp,
      maxHp,
      fuel: 100,
      fuelType: spec.fuelType,
      submerged: false,
      respawnAt: 0,
      speed: 0,
      steer: 0,
      vx: 0,
      vz: 0,
      drifting: false,
      nitro: false,
      driverId: null,
      passengerIds: [],
      hijackProgress: 0,
      lastHijackAttemptAt: 0,
      ownedBy: player.id,
      boughtAt: now,
      lastUpdate: now,
    };
    room.vehicles.set(vehicle.id, vehicle);

    const boughtList = [];
    for (const bv of room.vehicles.values()) {
      if (String(bv.id).startsWith('bought-') && bv.id !== vehicle.id) boughtList.push(bv);
    }
    let totalBought = boughtList.length + 1;
    if (totalBought > 16) {
      boughtList.sort((a, b) => (a.boughtAt || 0) - (b.boughtAt || 0));
      for (const oldVeh of boughtList) {
        if (totalBought <= 16) break;
        const occupied =
          Boolean(oldVeh.driverId) ||
          (Array.isArray(oldVeh.passengerIds) && oldVeh.passengerIds.length > 0);
        if (!occupied) {
          room.vehicles.delete(oldVeh.id);
          totalBought -= 1;
        }
      }
    }

    return {
      room,
      player,
      vehicle,
      dealershipName: dealership.name,
    };
  }

  usePayNSpray(socketId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Unavailable right now.' };

    const dist = Math.hypot(player.x - PAY_N_SPRAY.x, player.z - PAY_N_SPRAY.z);
    if (dist > PAY_N_SPRAY.radius + 3.0) {
      return { error: 'Drive inside the Neon Quick Coat bay first.' };
    }

    const hadHeat = player.wantedStars > 0;
    const freeSunshine = player.ownedProperties?.has('prop-sunshine');
    const cost = freeSunshine ? 0 : hadHeat ? PAY_N_SPRAY.cost : 50;
    if (cost > 0 && player.cash < cost && hadHeat) {
      // Allow free first-time respray if broke so story mission never soft-locks!
      player.cash = 0;
    } else if (cost > 0 && player.cash >= cost) {
      player.cash -= cost;
    }

    player.wantedStars = 0;
    player.crimeHeat = 0;
    player.lastCrimeAt = 0;
    player.health = Math.min(100, player.health + 35);
    player.lastActivityAt = Date.now();

    let vehicle = null;
    if (player.vehicleId) {
      vehicle = room.vehicles.get(player.vehicleId);
      if (vehicle) {
        const nextStyle = RESPRAY_COLORS[Math.floor(Math.random() * RESPRAY_COLORS.length)];
        vehicle.color = nextStyle.color;
        vehicle.neon = nextStyle.neon;
        vehicle.hp = vehicle.maxHp;
        vehicle.fuel = 100;
      }
    }

    return { room, player, vehicle, clearedHeat: hadHeat };
  }

  damageVehicle(room, vehicleId, amount, onVehicleRespawn) {
    if (!room || typeof vehicleId !== 'string') return null;
    const vehicle = room.vehicles.get(vehicleId);
    if (!vehicle || vehicle.hp <= 0) return null;

    const dmg = Number(amount);
    if (!Number.isFinite(dmg) || dmg <= 0) return null;

    const now = Date.now();
    vehicle.hp = Math.max(0, Math.round(vehicle.hp - dmg));
    const destroyed = vehicle.hp <= 0;
    let ejectedPlayerId = null;

    if (destroyed) {
      if (vehicle.driverId) {
        const driver = room.players.get(vehicle.driverId);
        if (driver) {
          this._placeOccupantAtExit(driver, vehicle, false);
          driver.vehicleId = null;
          driver.seatRole = null;
          driver.vx = 0;
          driver.vz = 0;
          driver.lastUpdate = now;
          ejectedPlayerId = driver.id;
        }
        vehicle.driverId = null;
      }
      if (Array.isArray(vehicle.passengerIds)) {
        for (const pid of vehicle.passengerIds) {
          const pass = room.players.get(pid);
          if (pass) {
            this._placeOccupantAtExit(pass, vehicle, false);
            pass.vehicleId = null;
            pass.seatRole = null;
            pass.vx = 0;
            pass.vz = 0;
            pass.lastUpdate = now;
          }
        }
        vehicle.passengerIds = [];
      }
      vehicle.y = 0;
      vehicle.speed = 0;
      vehicle.steer = 0;
      vehicle.vx = 0;
      vehicle.vz = 0;
      vehicle.drifting = false;
      vehicle.nitro = false;
      vehicle.hijackProgress = 0;
      vehicle.lastHijackAttemptAt = 0;
      vehicle.respawnAt = now + VEHICLE_RESPAWN_DELAY_MS;
      vehicle.lastUpdate = now;

      const timerKey = `vehicle:${vehicle.id}`;
      this._clearRespawnTimer(room, timerKey);
      const timer = setTimeout(() => {
        room.respawnTimers.delete(timerKey);
        const currentRoom = this.rooms.get(room.id);
        if (!currentRoom) return;
        const v = currentRoom.vehicles.get(vehicle.id);
        if (!v || v.hp > 0) return;
        this._respawnVehicle(currentRoom, v);
        onVehicleRespawn?.(currentRoom, v);
      }, VEHICLE_RESPAWN_DELAY_MS);
      timer.unref?.();
      room.respawnTimers.set(timerKey, timer);
    }

    return {
      vehicleId: vehicle.id,
      hp: vehicle.hp,
      maxHp: vehicle.maxHp,
      destroyed,
      ejectedPlayerId,
    };
  }

  _respawnVehicle(room, vehicle) {
    this._clearRespawnTimer(room, `vehicle:${vehicle.id}`);
    vehicle.x = vehicle.homeX;
    vehicle.y = 0;
    vehicle.z = vehicle.homeZ;
    vehicle.yaw = vehicle.homeYaw;
    vehicle.maxHp = getVehicleMaxHp(vehicle.model, vehicle.maxHp);
    vehicle.hp = vehicle.maxHp;
    vehicle.fuel = 100;
    vehicle.submerged = false;
    vehicle.speed = 0;
    vehicle.steer = 0;
    vehicle.vx = 0;
    vehicle.vz = 0;
    vehicle.drifting = false;
    vehicle.nitro = false;
    vehicle.driverId = null;
    vehicle.passengerIds = [];
    vehicle.hijackProgress = 0;
    vehicle.lastHijackAttemptAt = 0;
    vehicle.respawnAt = 0;
    vehicle.lastUpdate = Date.now();
  }

  unstuckPlayer(socketId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player) return { error: 'Player not found.' };
    if (!player.alive) return { error: 'Cannot use /unstuck while downed.' };
    if (player.vehicleId) return { error: 'Exit your vehicle before using /unstuck.' };

    let nearest = SAFE_SPAWNS[0];
    let bestDist = Infinity;
    for (const spawn of SAFE_SPAWNS) {
      const d = Math.hypot(spawn.x - player.x, spawn.z - player.z);
      if (d < bestDist) {
        bestDist = d;
        nearest = spawn;
      }
    }

    player.x = nearest.x;
    player.y = nearest.y;
    player.z = nearest.z;
    player.yaw = nearest.yaw;
    player.vx = 0;
    player.vz = 0;
    player.anim = 'idle';
    player.lastUpdate = Date.now();
    player.lastActivityAt = player.lastUpdate;

    return { room, player, spawn: nearest };
  }

  // === STORY / SHOP / WANTED ACTIONS ===
  claimMissionReward(socketId, { chapterId, rewardCash, addWanted }) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player) return { error: 'Player not found.' };

    const id = String(chapterId || '').slice(0, 48);
    const isStunt = id.startsWith('stunt-');
    const isPackage = id.startsWith('pkg-');
    const isEgg = id.startsWith('egg-');
    const isSideJob = id.startsWith('sidejob-') || id.startsWith('rampage-') || id.startsWith('race-');
    const isEmpire = id.startsWith('empire-income-');
    const isBonus = id.startsWith('combo-') || id.startsWith('vcpd-air1-');
    const maxCap = isPackage
      ? 20
      : isStunt
        ? 35
        : isBonus
          ? 250
          : isEmpire
            ? 600
            : isSideJob
              ? 600
              : 25000;
    const safeCash = Math.max(0, Math.min(maxCap, Math.round(Number(rewardCash) || 0)));

    if (id && safeCash > 0 && !player.completedChapters.has(id)) {
      player.completedChapters.add(id);
      player.cash += safeCash;
      if (!isPackage && !isStunt && !isEgg && !isSideJob && !isEmpire && !isBonus) {
        let storyCount = 0;
        for (const cid of player.completedChapters) {
          if (
            !cid.startsWith('pkg-') &&
            !cid.startsWith('stunt-') &&
            !cid.startsWith('egg-') &&
            !cid.startsWith('sidejob-') &&
            !cid.startsWith('rampage-') &&
            !cid.startsWith('race-') &&
            !cid.startsWith('combo-') &&
            !cid.startsWith('vcpd-air1-') &&
            !cid.startsWith('empire-income-')
          ) {
            storyCount += 1;
          }
        }
        player.storyChapter = Math.max(player.storyChapter, storyCount);
      }
    }

    if (Number.isFinite(addWanted) && addWanted > 0) {
      this._raiseWanted(player, Math.min(5, Math.round(addWanted)));
    }
    player.lastActivityAt = Date.now();

    return { room, player };
  }

  syncStoryProgress(socketId, payload = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player) return { error: 'Player not found.' };

    player.lastActivityAt = Date.now();
    if (room.missionMode !== 'coop') {
      return { error: 'Co-Op story sync is only active in Co-Op mission mode.' };
    }

    const rawIdx = Number(payload.storyIndex);
    const clampedIdx = Number.isFinite(rawIdx)
      ? Math.max(0, Math.min(8, Math.round(rawIdx)))
      : (room.sharedStoryIndex || 0);
    room.sharedStoryIndex = Math.max(room.sharedStoryIndex || 0, clampedIdx);

    const chapterId = String(payload.chapterId || '').slice(0, 48);
    const chapterTitle = sanitizeText(payload.chapterTitle, 64, '');
    const completed = Boolean(payload.completed);

    const isStunt = chapterId.startsWith('stunt-');
    const isPackage = chapterId.startsWith('pkg-');
    const isSideJob = chapterId.startsWith('sidejob-') || chapterId.startsWith('rampage-') || chapterId.startsWith('race-');
    const isEmpire = chapterId.startsWith('empire-income-');
    const isBonus = chapterId.startsWith('combo-') || chapterId.startsWith('vcpd-air1-');
    const maxCap = isPackage
      ? 20
      : isStunt
        ? 35
        : isBonus
          ? 250
          : isEmpire
            ? 600
            : isSideJob
              ? 600
              : 25000;
    const requestedCash = Math.max(0, Math.min(maxCap, Math.round(Number(payload.rewardCash) || 0)));

    let awardedCash = 0;
    if (!room.completedCoopChapters) room.completedCoopChapters = new Set();

    if (completed && chapterId && !room.completedCoopChapters.has(chapterId)) {
      room.completedCoopChapters.add(chapterId);
      if (requestedCash > 0) {
        awardedCash = requestedCash;
      }
      for (const p of room.players.values()) {
        if (awardedCash > 0 && !p.completedChapters.has(chapterId)) {
          p.completedChapters.add(chapterId);
          p.cash += awardedCash;
        }
        p.storyChapter = Math.max(p.storyChapter || 0, room.sharedStoryIndex);
      }
    } else {
      for (const p of room.players.values()) {
        p.storyChapter = Math.max(p.storyChapter || 0, room.sharedStoryIndex);
      }
    }

    const syncEvent = {
      storyIndex: room.sharedStoryIndex,
      chapterId,
      chapterTitle,
      byNickname: player.nickname,
      rewardCash: awardedCash,
      completed,
    };

    return { room, player, syncEvent };
  }

  triggerMissionHeat(socketId, payloadOrStars) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player || !player.alive) return null;
    const payload =
      typeof payloadOrStars === 'object' && payloadOrStars !== null
        ? payloadOrStars
        : { stars: payloadOrStars, force: true };
    this._applyCrimeHeat(player, payload);
    player.lastActivityAt = Date.now();
    return { room, player };
  }

  payMissionEntry(socketId, payload = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player) return { error: 'Player not found.' };

    const chapterId = typeof payload?.chapterId === 'string' ? payload.chapterId.slice(0, 64) : '';
    if (chapterId && chapterId.startsWith('ch-') && player.completedChapters?.has(chapterId)) {
      return { error: 'Mission already completed! Replay is locked.' };
    }
    const entryCost = Math.max(0, Math.min(5000, Math.round(Number(payload?.entryCost) || 0)));
    player.lastActivityAt = Date.now();
    if (entryCost === 0) {
      return { room, player, paid: 0, cash: player.cash };
    }
    if (player.cash < entryCost) {
      const label = chapterId.startsWith('race-') ? 'race entry' : 'mission buy-in';
      return { error: `Need $${entryCost} cash for ${label}!` };
    }
    player.cash -= entryCost;
    return { room, player, paid: entryCost, cash: player.cash };
  }

  playCasinoBet(socketId, payload = {}) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot bet right now.' };

    player.lastActivityAt = Date.now();
    const res = resolveCasinoBet(player, payload);
    if (!res.ok) return { error: res.error };
    return { room, player, result: res };
  }

  buyShopItem(socketId, itemId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot buy right now.' };

    const weaponItem = WEAPON_SHOP_ITEMS[itemId];
    if (weaponItem) {
      if (!(player.ownedWeapons instanceof Set)) {
        player.ownedWeapons = new Set(
          Array.isArray(player.ownedWeapons) ? player.ownedWeapons : ['fists']
        );
      }
      if (player.ownedWeapons.has(weaponItem.weaponId)) {
        return { error: 'Weapon already owned.' };
      }
      if (player.cash < weaponItem.cost) {
        return { error: `Need $${weaponItem.cost} (you have $${player.cash}).` };
      }
      player.cash -= weaponItem.cost;
      player.ownedWeapons.add(weaponItem.weaponId);
      player.weapon = weaponItem.weaponId;
      player.lastActivityAt = Date.now();
      return { room, player, item: weaponItem, weaponUnlocked: weaponItem.weaponId };
    }

    const outfitItem = OUTFIT_SHOP_ITEMS[itemId];
    if (outfitItem) {
      if (!(player.ownedOutfits instanceof Set)) {
        player.ownedOutfits = new Set(
          Array.isArray(player.ownedOutfits) ? player.ownedOutfits : ['tommy-hawaiian']
        );
      }
      if (player.ownedOutfits.has(outfitItem.outfitId)) {
        return { error: 'Outfit already owned.' };
      }
      if (player.cash < outfitItem.cost) {
        return { error: `Need $${outfitItem.cost} (you have $${player.cash}).` };
      }
      player.cash -= outfitItem.cost;
      player.ownedOutfits.add(outfitItem.outfitId);
      player.outfit = outfitItem.outfitId;
      player.lastActivityAt = Date.now();
      return { room, player, item: outfitItem, outfitUnlocked: outfitItem.outfitId };
    }

    const hairItem = HAIR_SHOP_ITEMS[itemId];
    if (hairItem) {
      if (!(player.ownedHairStyles instanceof Set)) {
        player.ownedHairStyles = new Set(
          Array.isArray(player.ownedHairStyles) ? player.ownedHairStyles : ['pompadour']
        );
      }
      if (player.ownedHairStyles.has(hairItem.hairStyle)) {
        return { error: 'Hairstyle already owned.' };
      }
      if (player.cash < hairItem.cost) {
        return { error: `Need $${hairItem.cost} (you have $${player.cash}).` };
      }
      player.cash -= hairItem.cost;
      player.ownedHairStyles.add(hairItem.hairStyle);
      player.hairStyle = hairItem.hairStyle;
      player.lastActivityAt = Date.now();
      return { room, player, item: hairItem, hairStyleUnlocked: hairItem.hairStyle };
    }

    const hairColorItem = HAIR_COLOR_SHOP_ITEMS[itemId];
    if (hairColorItem) {
      const nextHex = hairColorItem.hairColor.toLowerCase();
      if (String(player.hairColor || '').toLowerCase() === nextHex) {
        return { error: 'Hair color already equipped.' };
      }
      if (player.cash < hairColorItem.cost) {
        return { error: `Need $${hairColorItem.cost} (you have $${player.cash}).` };
      }
      player.cash -= hairColorItem.cost;
      player.hairColor = nextHex;
      player.lastActivityAt = Date.now();
      return { room, player, item: hairColorItem, hairColorApplied: nextHex };
    }

    const accItem = ACCESSORY_SHOP_ITEMS[itemId];
    if (accItem) {
      if (!(player.ownedAccessories instanceof Set)) {
        player.ownedAccessories = new Set(
          Array.isArray(player.ownedAccessories) ? player.ownedAccessories : ['aviators', 'none']
        );
      }
      if (player.ownedAccessories.has(accItem.accessoryId)) {
        return { error: 'Accessory already owned.' };
      }
      if (player.cash < accItem.cost) {
        return { error: `Need $${accItem.cost} (you have $${player.cash}).` };
      }
      player.cash -= accItem.cost;
      player.ownedAccessories.add(accItem.accessoryId);
      player.accessory = accItem.accessoryId;
      player.lastActivityAt = Date.now();
      return { room, player, item: accItem, accessoryUnlocked: accItem.accessoryId };
    }

    const perkItem = PERK_SHOP_ITEMS[itemId];
    if (perkItem) {
      if (!(player.ownedPerks instanceof Set)) {
        player.ownedPerks = new Set(
          Array.isArray(player.ownedPerks) ? player.ownedPerks : []
        );
      }
      if (player.ownedPerks.has(perkItem.perkId)) {
        return { error: 'Perk already owned.' };
      }
      if (player.cash < perkItem.cost) {
        return { error: `Need $${perkItem.cost} (you have $${player.cash}).` };
      }
      player.cash -= perkItem.cost;
      player.ownedPerks.add(perkItem.perkId);
      player.lastActivityAt = Date.now();
      return { room, player, item: perkItem, perkUnlocked: perkItem.perkId };
    }

    const item = TACTICAL_SHOP_ITEMS[itemId] || SHOP_ITEMS[itemId];
    if (!item) return { error: 'Unknown item.' };
    if (itemId === 'jerrycan') {
      if (player.cash < 60) return { error: 'Need $60.' };
      let targetVeh = player.vehicleId ? room.vehicles.get(player.vehicleId) : null;
      if (!targetVeh || targetVeh.hp <= 0) {
        targetVeh = null;
        let bestDist = 14;
        for (const cand of room.vehicles.values()) {
          if (cand.hp <= 0) continue;
          const d = Math.hypot((cand.x || 0) - (player.x || 0), (cand.z || 0) - (player.z || 0));
          if (d <= bestDist) {
            bestDist = d;
            targetVeh = cand;
          }
        }
      }
      if (!targetVeh) {
        return { error: 'Stand near or sit in a vehicle to pour Jerrycan!' };
      }
      const now = Date.now();
      player.cash -= 60;
      player.lastActivityAt = now;
      targetVeh.fuel = Math.min(100, Math.round(((targetVeh.fuel ?? 100) + 45) * 10) / 10);
      targetVeh.lastUpdate = now;
      const refuelEvent = {
        vehicleId: targetVeh.id,
        fuel: targetVeh.fuel,
        cost: 60,
        jerrycan: true,
        playerCash: player.cash,
      };
      const shopResult = {
        ok: true,
        itemId: 'jerrycan',
        cash: player.cash,
        message: '⛽ Poured 20L Jerrycan (+45% Fuel)!',
      };
      return { room, player, item, vehicle: targetVeh, refuelEvent, shopResult };
    }
    if (player.cash < item.cost) return { error: `Need $${item.cost} (you have $${player.cash}).` };

    if (itemId === 'armor' && player.armor >= 100) return { error: 'Armor is already full.' };
    if (itemId === 'heavy_armor' && player.armor >= 150) return { error: 'Heavy armor is already full.' };
    if (itemId === 'medkit' && player.health >= 100) return { error: 'Health is already full.' };
    if (itemId === 'bribe' && player.wantedStars <= 0) return { error: 'You have no Wanted Stars.' };

    player.cash -= item.cost;
    player.lastActivityAt = Date.now();
    if (itemId === 'armor') player.armor = Math.max(player.armor, 100);
    else if (itemId === 'heavy_armor') player.armor = 150;
    else if (itemId === 'medkit') player.health = 100;
    else if (itemId === 'bribe') {
      player.wantedStars = 0;
      player.crimeHeat = 0;
      player.lastCrimeAt = 0;
    } else if (itemId === 'energy_drink') {
      return { room, player, item, buff: 'energy_drink', durationSec: 30 };
    } else if (itemId === 'bodyguard_pager') {
      return { room, player, item, summonBodyguard: true, durationSec: 90 };
    }

    return { room, player, item };
  }

  buyProperty(socketId, propId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot buy right now.' };

    const prop = SERVER_PROPERTIES.find((p) => p.id === propId);
    if (!prop) return { error: 'Unknown property.' };
    if (!player.ownedProperties) player.ownedProperties = new Set();
    if (player.ownedProperties.has(prop.id)) return { error: 'You already own this property.' };
    if (player.cash < prop.cost) return { error: `Need $${prop.cost} (you have $${player.cash}).` };

    player.cash -= prop.cost;
    player.ownedProperties.add(prop.id);
    player.lastActivityAt = Date.now();

    return { room, player, property: prop, ownedProperties: [...player.ownedProperties] };
  }

  buyVipVehicle(socketId, vipId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player || !player.alive) return { error: 'Cannot order right now.' };

    const vip = SERVER_VIP_DELIVERIES.find((v) => v.id === vipId);
    if (!vip) return { error: 'Unknown VIP vehicle.' };
    if (player.cash < vip.cost) return { error: `Need $${vip.cost} (you have $${player.cash}).` };

    player.cash -= vip.cost;
    player.lastActivityAt = Date.now();

    const now = Date.now();
    const yaw = Number.isFinite(player.yaw) ? player.yaw : 0;
    const rawX = player.x + Math.sin(yaw) * 6.0;
    const rawZ = player.z + Math.cos(yaw) * 6.0;
    const isBoat = vip.model === 'squalo';
    const isRhino = vip.model === 'rhino';
    const isHeli = vip.model === 'maverick' || vip.model === 'hunter';
    const isPlane = vip.model === 'skimmer' || vip.model === 'dodo';
    const radius = vip.model === 'pcj600' ? 1.15 : isRhino ? 2.5 : isHeli ? 2.4 : isPlane ? 2.6 : 1.9;
    const pos = isBoat
      ? clampToNearestWater(rawX, rawZ, 2.6)
      : resolveCircleWithFences(rawX, rawZ, radius);
    const maxHp = getVehicleMaxHp(vip.model, isRhino ? 500 : 100);
    const vehicle = {
      id: `vip-${vip.model}-${now}-${Math.random().toString(36).slice(2, 5)}`,
      model: vip.model,
      name: vip.name,
      color: vip.color,
      neon: vip.neon,
      x: pos.x,
      y: 0,
      z: pos.z,
      yaw,
      homeX: pos.x,
      homeZ: pos.z,
      homeYaw: yaw,
      hp: maxHp,
      maxHp,
      fuel: 100,
      fuelType: getVehicleFuelType(vip.model),
      submerged: false,
      respawnAt: 0,
      speed: 0,
      steer: 0,
      vx: 0,
      vz: 0,
      drifting: false,
      nitro: false,
      driverId: null,
      passengerIds: [],
      hijackProgress: 0,
      lastHijackAttemptAt: 0,
      lastUpdate: now,
    };
    room.vehicles.set(vehicle.id, vehicle);

    return { room, player, vip, vehicle };
  }

  applySelfDamage(socketId, damage, source, onRespawn, options = {}) {
    if (typeof source === 'function') {
      options = onRespawn || {};
      onRespawn = source;
      source = 'Hostile';
    }
    const room = this.getRoomForSocket(socketId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player || !player.alive) return null;

    const activeVeh = player.vehicleId ? room.vehicles.get(player.vehicleId) : null;
    const inRhino = Boolean(activeVeh?.model === 'rhino' || String(player.vehicleId || '').startsWith('panzer-'));
    if (inRhino) return { room, player, absorbed: true };

    const maxDmg = options?.explosive ? 100 : 35;
    const safeDmg = Math.max(1, Math.min(maxDmg, Math.round(Number(damage) || 7)));
    this._applyDamageToPlayer(player, safeDmg);

    const hitInfo = {
      shooterId: 'npc-hostile',
      victimId: player.id,
      damage: safeDmg,
      remainingHealth: player.health,
      remainingArmor: player.armor,
      weapon: options?.explosive ? 'explosion' : 'fists',
    };

    let killInfo = null;
    if (player.health <= 0) {
      killInfo = this._eliminatePlayer(room, player, {
        killerId: 'npc-hostile',
        killerName: String(source || 'Angry Driver').slice(0, 32),
        weaponName: options?.explosive ? 'Explosion' : 'Fists',
        busted: false,
      }, onRespawn);
    }

    return { room, player, hitInfo, killInfo };
  }

  _canUseWeapon(room, player, weaponId) {
    if (weaponId === 'fists') return true;
    if (player.ownedWeapons instanceof Set && player.ownedWeapons.has(weaponId)) return true;
    if (Array.isArray(player.ownedWeapons) && player.ownedWeapons.includes(weaponId)) return true;
    const activeVeh = player.vehicleId ? room?.vehicles?.get(player.vehicleId) : null;
    const isRhino = Boolean(
      activeVeh?.model === 'rhino' || String(player.vehicleId || '').startsWith('panzer-')
    );
    if (isRhino && weaponId === 'rpg') return true;
    const isHeli = activeVeh?.model === 'maverick' || activeVeh?.model === 'hunter';
    if (isHeli && (weaponId === 'smg' || weaponId === 'rpg')) return true;
    return false;
  }

  // === COMBAT, POLICE FIGHTING & RESPAWN ===
  switchWeapon(socketId, weaponId) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.get(socketId);
    if (!player) return { error: 'Player not found.' };
    if (!WEAPON_IDS.includes(weaponId)) return { error: 'Invalid weapon.' };
    if (!this._canUseWeapon(room, player, weaponId)) {
      return { error: 'Buy this weapon at Gulf Outfitters [B] first!' };
    }
    player.weapon = weaponId;
    player.lastActivityAt = Date.now();
    return { room, player };
  }

  handleFire(socketId, payload, onRespawn, onVehicleRespawn) {
    const room = this.getRoomForSocket(socketId);
    if (!room) return { error: 'Not in a room.' };
    const shooter = room.players.get(socketId);
    if (!shooter || !shooter.alive) {
      return { error: 'Cannot attack right now.' };
    }

    const weaponId = WEAPON_IDS.includes(payload?.weapon) ? payload.weapon : shooter.weapon;
    const stats = WEAPON_STATS[weaponId];
    if (!stats) return { error: 'Invalid weapon.' };
    if (!this._canUseWeapon(room, shooter, weaponId)) {
      return { error: 'Buy this weapon at Gulf Outfitters [B] first!' };
    }
    if (shooter.vehicleId) {
      const activeVeh = room.vehicles.get(shooter.vehicleId);
      const isRhino = Boolean(
        activeVeh?.model === 'rhino' || String(shooter.vehicleId || '').startsWith('panzer-')
      );
      const isHeli = activeVeh?.model === 'maverick' || activeVeh?.model === 'hunter';
      const allowVehicleFire =
        (isRhino && weaponId === 'rpg') ||
        (isHeli && (weaponId === 'smg' || weaponId === 'rpg')) ||
        (weaponId === 'pistol' || weaponId === 'smg');
      if (!allowVehicleFire) {
        return { error: 'Cannot attack right now.' };
      }
    }

    const now = Date.now();
    if (now - shooter.lastShotAt < stats.cooldownMs * 0.78) {
      return { error: 'Cooldown active.' };
    }
    shooter.lastShotAt = now;
    shooter.lastActivityAt = now;
    shooter.weapon = weaponId;

    const origin = {
      x: Number(payload?.origin?.x) || shooter.x,
      y: Number(payload?.origin?.y) || shooter.y + 1.4,
      z: Number(payload?.origin?.z) || shooter.z,
    };
    const hitPoint = {
      x: Number(payload?.hitPoint?.x) || shooter.x,
      y: Number(payload?.hitPoint?.y) || shooter.y + 1.4,
      z: Number(payload?.hitPoint?.z) || shooter.z,
    };

    const shotEvent = {
      shooterId: shooter.id,
      weapon: weaponId,
      origin,
      hitPoint,
      ts: now,
    };

    let hitInfo = null;
    let killInfo = null;
    let policeHitInfo = null;
    let vehicleHitInfo = null;

    // 1. Check hit on SPD Police Unit (+ RPG explosive splash)
    const applyPoliceHit = (copId, allowSplash) => {
      const cop = room.police.get(copId);
      if (!cop || !cop.alive) return;
      const dist = allowSplash
        ? Math.hypot(cop.x - hitPoint.x, cop.z - hitPoint.z)
        : Math.hypot(cop.x - shooter.x, cop.z - shooter.z);
      const maxAllowed = allowSplash ? 15 : stats.range + 4;
      if (dist <= maxAllowed) {
        cop.hp = Math.max(0, cop.hp - stats.damage);
        this._applyCrimeHeat(shooter, { deltaHeat: 2, minStars: 2 });
        policeHitInfo = { policeId: cop.id, hp: cop.hp, destroyed: cop.hp <= 0 };
        if (cop.hp <= 0) {
          cop.alive = false;
          cop.sirenOn = false;
          cop.chasingId = null;
          cop.respawnAt = now + (cop.kind === 'boat' ? 20000 : 14000);
          shooter.cash += cop.kind === 'boat' ? 45 : 15;
          shooter.kills += 1;
          shooter.killstreak += 1;
          if (shooter.killstreak >= KILLSTREAK_BOUNTY_THRESHOLD && shooter.bounty < KILLSTREAK_BOUNTY_AMOUNT) {
            shooter.bounty = KILLSTREAK_BOUNTY_AMOUNT;
          }
          this._applyCrimeHeat(shooter, { deltaHeat: 4, minStars: 2 });
          killInfo = {
            id: `kill-${now}-${Math.random().toString(36).slice(2, 6)}`,
            killerId: shooter.id,
            killerName: shooter.nickname,
            victimId: cop.id,
            victimName:
              cop.kind === 'boat'
                ? 'SPD Barracuda Boat'
                : cop.kind === 'swat'
                  ? 'SPD SWAT'
                  : cop.kind === 'cruiser'
                    ? 'SPD Cruiser'
                    : 'SPD Officer',
            weapon: stats.name,
            bountyClaimed: 0,
            ts: now,
          };
        }
      }
    };

    const damagedPoliceIds = new Set();
    const policeTargetId = typeof payload?.policeTargetId === 'string' ? payload.policeTargetId : null;
    if (policeTargetId) {
      damagedPoliceIds.add(policeTargetId);
      applyPoliceHit(policeTargetId, false);
    }
    if (stats.explosive && Array.isArray(payload?.splashPoliceIds)) {
      for (const spId of payload.splashPoliceIds) {
        if (typeof spId !== 'string' || damagedPoliceIds.has(spId)) continue;
        damagedPoliceIds.add(spId);
        applyPoliceHit(spId, true);
      }
    }

    // 2. Check hit on another Player
    const targetId = typeof payload?.targetId === 'string' ? payload.targetId : null;
    if (!policeHitInfo && targetId && targetId !== shooter.id) {
      const victim = room.players.get(targetId);
      const victimVeh = victim?.vehicleId ? room.vehicles.get(victim.vehicleId) : null;
      const victimInRhino = Boolean(victimVeh?.model === 'rhino' || String(victim?.vehicleId || '').startsWith('panzer-'));
      if (victim && victim.alive && now >= (victim.spawnShieldUntil || 0) && (!victimInRhino || stats.explosive)) {
        const dist = Math.hypot(victim.x - shooter.x, victim.z - shooter.z);
        if (dist <= stats.range + 2.5) {
          this._applyDamageToPlayer(victim, stats.damage);
          this._applyCrimeHeat(shooter, { deltaHeat: victim.health <= 0 ? 3 : 1, minStars: 1 });

          hitInfo = {
            shooterId: shooter.id,
            victimId: victim.id,
            damage: stats.damage,
            remainingHealth: victim.health,
            remainingArmor: victim.armor,
            weapon: weaponId,
          };

          if (victim.health <= 0) {
            shooter.kills += 1;
            shooter.killstreak += 1;
            if (shooter.killstreak >= KILLSTREAK_BOUNTY_THRESHOLD && shooter.bounty < KILLSTREAK_BOUNTY_AMOUNT) {
              shooter.bounty = KILLSTREAK_BOUNTY_AMOUNT;
            }
            shooter.cash += 90;
            killInfo = this._eliminatePlayer(room, victim, {
              killerId: shooter.id,
              killerName: shooter.nickname,
              weaponName: stats.name,
              busted: false,
            }, onRespawn);
          }
        }
      }
    }

    // 3. Check hit on a Vehicle
    const vehicleTargetId = typeof payload?.vehicleTargetId === 'string' ? payload.vehicleTargetId : null;
    if (!policeHitInfo && !hitInfo && vehicleTargetId) {
      const vehicle = room.vehicles.get(vehicleTargetId);
      const isRhinoTarget = Boolean(vehicle?.model === 'rhino' || String(vehicle?.id || '').startsWith('panzer-'));
      if (vehicle && vehicle.hp > 0 && (!isRhinoTarget || stats.explosive)) {
        const dist = Math.hypot(vehicle.x - shooter.x, vehicle.z - shooter.z);
        if (dist <= stats.range + 4) {
          vehicleHitInfo = this.damageVehicle(room, vehicleTargetId, stats.damage, onVehicleRespawn);
          if (vehicleHitInfo?.destroyed) {
            this._applyCrimeHeat(shooter, { deltaHeat: 2, minStars: 1 });
          }
        }
      }
    }

    return { room, shotEvent, hitInfo, killInfo, policeHitInfo, vehicleHitInfo };
  }

  // === 25Hz SERVER SIMULATION TICK (Police AI, Wanted Decay, Pickups, AFK Auto-Kick) ===
  tickSimulation(onPoliceShot, onPlayerHit, onPlayerKill, onRespawn, onAfkKick) {
    const now = Date.now();
    const afkCallback = typeof onAfkKick === 'function' ? onAfkKick : this._onAfkKick;
    for (const room of [...this.rooms.values()]) {
      if (now - (room._lastAfkCheckAt || 0) >= 1000) {
        room._lastAfkCheckAt = now;
        if (room.players.size === 0) {
          for (const timer of room.respawnTimers.values()) clearTimeout(timer);
          room.respawnTimers.clear();
          this.rooms.delete(room.id);
          continue;
        }
        const allPlayers = [...room.players.values()];
        const afkPlayers = allPlayers.filter(
          (p) => now - (p.lastActivityAt ?? p.lastUpdate ?? room.createdAt) >= this.afkTimeoutMs
        );
        if (afkPlayers.length === allPlayers.length) {
          for (const timer of room.respawnTimers.values()) clearTimeout(timer);
          room.respawnTimers.clear();
          for (const p of allPlayers) {
            if (p.vehicleId) this._vacateVehicle(room, p);
            room.players.delete(p.id);
            this.socketRoom.delete(p.id);
            p._afkReason = 'Server closed: all players were inactive (AFK) for 10 minutes.';
          }
          this.rooms.delete(room.id);
          for (const p of allPlayers) {
            afkCallback?.(room, p, true);
          }
          continue;
        }
        if (afkPlayers.length > 0) {
          for (const p of afkPlayers) {
            this._clearRespawnTimer(room, p.id);
            if (p.vehicleId) this._vacateVehicle(room, p);
            room.players.delete(p.id);
            this.socketRoom.delete(p.id);
            let promotedHostId = null;
            if (room.hostId === p.id && room.players.size > 0) {
              promotedHostId = room.players.keys().next().value;
              room.hostId = promotedHostId;
            }
            p._promotedHostId = promotedHostId;
            p._afkReason = 'You were removed for being inactive (AFK) for 10 minutes.';
            afkCallback?.(room, p, false);
          }
          if (room.players.size === 0) {
            for (const timer of room.respawnTimers.values()) clearTimeout(timer);
            room.respawnTimers.clear();
            this.rooms.delete(room.id);
            continue;
          }
        }
      }

      if (room.players.size === 0) continue;
      const dt = Math.max(0.016, Math.min(0.12, (now - room.lastTickAt) / 1000));
      room.lastTickAt = now;
      room.hot = tickHotPackage(room.hot, room.players, SAFE_SPAWNS, now);

      // 1. Pickup & wrecked vehicle respawns
      for (const pk of room.pickups.values()) {
        if (!pk.active && now >= pk.respawnAt) {
          pk.active = true;
        }
      }
      for (const v of room.vehicles.values()) {
        if (v.hp <= 0 && v.respawnAt > 0 && now >= v.respawnAt) {
          this._respawnVehicle(room, v);
        }
      }

      // 2. Wanted decay & find highest wanted players
      const wantedPlayers = [];
      let maxWanted = 0;
      for (const p of room.players.values()) {
        if (!p.alive) continue;
        if (p.wantedStars > 0) {
          if (now - p.lastCrimeAt >= WANTED_DECAY_MS) {
            p.wantedStars = Math.max(0, p.wantedStars - 1);
            if (p.wantedStars === 0) p.crimeHeat = 0;
            p.lastCrimeAt = p.wantedStars > 0 ? now : 0;
          }
          if (p.wantedStars > 0) {
            wantedPlayers.push(p);
            if (p.wantedStars > maxWanted) maxWanted = p.wantedStars;
          }
        }
      }

      // 3. Police AI Update (Patrol when calm, Chase & Fire when Wanted!)
      for (const cop of room.police.values()) {
        if (!cop.alive) {
          if (now >= cop.respawnAt) {
            cop.alive = true;
            cop.hp = cop.maxHp;
            cop.x = cop.homeX;
            cop.z = cop.homeZ;
            cop.y = cop.kind === 'boat' ? -0.52 : 0;
            cop.sirenOn = false;
            cop.chasingId = null;
          }
          continue;
        }

        if (cop.kind === 'boat') {
          let boatTarget = null;
          let bestBoatDist = Infinity;
          for (const wp of wantedPlayers) {
            const d = Math.hypot(wp.x - cop.x, wp.z - cop.z);
            if (!isPointInWater(wp.x, wp.z, 0.25) && d > 115) continue;
            if (d < bestBoatDist) {
              bestBoatDist = d;
              boatTarget = wp;
            }
          }

          if (boatTarget) {
            cop.chasingId = boatTarget.id;
            cop.sirenOn = true;
            const dx = boatTarget.x - cop.x;
            const dz = boatTarget.z - cop.z;
            const dist = Math.hypot(dx, dz) || 1;
            const starBoost = Math.max(0, Math.min(5, boatTarget.wantedStars) - 1);
            const pursuitSpeed = 17.5 + starBoost * 1.4;

            if (dist > 16) {
              stepPoliceOnWater(cop, boatTarget.x, boatTarget.z, pursuitSpeed, dt);
            } else {
              cop.yaw = Math.atan2(dx, dz);
            }

            if (dist < 48) {
              boatTarget.lastCrimeAt = Math.max(boatTarget.lastCrimeAt, now - WANTED_DECAY_MS + 12000);
            }

            if (dist <= 44 && (boatTarget.wantedStars >= 2 || dist <= 22) && now - cop.lastAttackAt >= 2200) {
              cop.lastAttackAt = now;
              const targetVeh = boatTarget.vehicleId ? room.vehicles.get(boatTarget.vehicleId) : null;
              const targetInRhino = Boolean(
                targetVeh?.model === 'rhino' || String(boatTarget.vehicleId || '').startsWith('panzer-')
              );
              if (targetInRhino) {
                onPoliceShot?.(room, {
                  shooterId: cop.id,
                  weapon: 'smg',
                  origin: { x: cop.x, y: 1.15, z: cop.z },
                  hitPoint: { x: boatTarget.x, y: (boatTarget.y || 0) + 1.4, z: boatTarget.z },
                  ts: now,
                });
              } else if (now >= (boatTarget.spawnShieldUntil || 0)) {
                const hitChance = computeCopHitChance(cop, boatTarget);
                if (Math.random() <= hitChance) {
                  const dmg = 6;
                  this._applyDamageToPlayer(boatTarget, dmg);

                  onPoliceShot?.(room, {
                    shooterId: cop.id,
                    weapon: 'smg',
                    origin: { x: cop.x, y: 1.15, z: cop.z },
                    hitPoint: { x: boatTarget.x, y: (boatTarget.y || 0) + 1.2, z: boatTarget.z },
                    ts: now,
                  });
                  onPlayerHit?.(room, {
                    shooterId: cop.id,
                    victimId: boatTarget.id,
                    damage: dmg,
                    remainingHealth: boatTarget.health,
                    remainingArmor: boatTarget.armor,
                    weapon: 'vcpd',
                  });

                  if (boatTarget.health <= 0) {
                    const killInfo = this._eliminatePlayer(room, boatTarget, {
                      killerId: cop.id,
                      killerName: 'SPD Barracuda Boat',
                      weaponName: 'Arrested',
                      busted: true,
                    }, onRespawn);
                    onPlayerKill?.(room, killInfo);
                  }
                } else {
                  onPoliceShot?.(room, {
                    shooterId: cop.id,
                    weapon: 'smg',
                    origin: { x: cop.x, y: 1.15, z: cop.z },
                    hitPoint: computeMissHitPoint(boatTarget),
                    ts: now,
                  });
                }
              }
            }
          } else {
            cop.chasingId = null;
            cop.sirenOn = false;
            const route = cop.patrolRoute;
            const goal = route[cop.patrolIndex % route.length];
            const d = Math.hypot(goal.x - cop.x, goal.z - cop.z);
            if (d < 4.5) {
              cop.patrolIndex = (cop.patrolIndex + 1) % route.length;
            } else {
              stepPoliceOnWater(cop, goal.x, goal.z, 10.5, dt);
            }
          }
          continue;
        }

        // SWAT unit activates at 3★+
        const swatInactive = cop.kind === 'swat' && maxWanted < 3;

        let target = null;
        let bestDist = Infinity;
        if (!swatInactive && wantedPlayers.length > 0) {
          for (const wp of wantedPlayers) {
            const d = Math.hypot(wp.x - cop.x, wp.z - cop.z);
            if (d < bestDist) {
              bestDist = d;
              target = wp;
            }
          }
        }

        if (target) {
          cop.chasingId = target.id;
          cop.sirenOn = true;
          const dx = target.x - cop.x;
          const dz = target.z - cop.z;
          const dist = Math.hypot(dx, dz) || 1;

          const starBoost = Math.max(0, Math.min(5, target.wantedStars) - 1) * 1.4;
          const baseSpeed = cop.kind === 'swat' ? 15.5 : cop.kind === 'cruiser' ? 13.5 : 6.6;
          const speed = baseSpeed + (cop.kind === 'officer' ? starBoost * 0.45 : starBoost);
          const stopDist = cop.kind === 'officer' ? 10 : 12;

          if (dist > stopDist) {
            stepPoliceOnLand(cop, target.x, target.z, speed, dt);
          } else {
            cop.yaw = Math.atan2(dx, dz);
          }

          // Keep wanted timer refreshed while police have visual proximity
          if (dist < 42) {
            target.lastCrimeAt = Math.max(target.lastCrimeAt, now - WANTED_DECAY_MS + 12000);
          }

          // Police shoot at suspects (2★+ or very close at 1★)
          const fireRange = cop.kind === 'swat' ? 38 : 30;
          const fireCooldown = cop.kind === 'swat' ? 1550 : 2100;
          if (dist <= fireRange && (target.wantedStars >= 2 || dist < 13) && now - cop.lastAttackAt >= fireCooldown) {
            cop.lastAttackAt = now;
            const targetVeh = target.vehicleId ? room.vehicles.get(target.vehicleId) : null;
            const targetInRhino = Boolean(
              targetVeh?.model === 'rhino' || String(target.vehicleId || '').startsWith('panzer-')
            );
            if (targetInRhino) {
              onPoliceShot?.(room, {
                shooterId: cop.id,
                weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
                origin: { x: cop.x, y: 1.45, z: cop.z },
                hitPoint: { x: target.x, y: (target.y || 0) + 1.4, z: target.z },
                ts: now,
              });
            } else if (now >= (target.spawnShieldUntil || 0)) {
              const hitChance = computeCopHitChance(cop, target);
              if (Math.random() <= hitChance) {
                const dmg = cop.kind === 'swat' ? 7 : 5;
                this._applyDamageToPlayer(target, dmg);

                onPoliceShot?.(room, {
                  shooterId: cop.id,
                  weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
                  origin: { x: cop.x, y: 1.45, z: cop.z },
                  hitPoint: { x: target.x, y: (target.y || 0) + 1.2, z: target.z },
                  ts: now,
                });
                onPlayerHit?.(room, {
                  shooterId: cop.id,
                  victimId: target.id,
                  damage: dmg,
                  remainingHealth: target.health,
                  remainingArmor: target.armor,
                  weapon: 'vcpd',
                });

                if (target.health <= 0) {
                  const killInfo = this._eliminatePlayer(room, target, {
                    killerId: cop.id,
                    killerName: cop.kind === 'swat' ? 'SPD SWAT' : 'SPD Patrol',
                    weaponName: 'Arrested',
                    busted: true,
                  }, onRespawn);
                  onPlayerKill?.(room, killInfo);
                }
              } else {
                onPoliceShot?.(room, {
                  shooterId: cop.id,
                  weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
                  origin: { x: cop.x, y: 1.45, z: cop.z },
                  hitPoint: computeMissHitPoint(target),
                  ts: now,
                });
              }
            }
          }
        } else {
          // Calm boulevard & bridge patrol loop strictly along roads & bridges
          cop.chasingId = null;
          cop.sirenOn = false;
          const route = cop.patrolRoute;
          const goal = route[cop.patrolIndex % route.length];
          const dx = goal.x - cop.x;
          const dz = goal.z - cop.z;
          const d = Math.hypot(dx, dz);
          if (d < 3.0) {
            cop.patrolIndex = (cop.patrolIndex + 1) % route.length;
          } else {
            const patrolSpeed = cop.kind === 'officer' ? 2.4 : 8.5;
            stepPoliceOnLand(cop, goal.x, goal.z, patrolSpeed, dt);
          }
        }
      }
    }
  }

  _checkPickups(room, player, now) {
    for (const pk of room.pickups.values()) {
      if (!pk.active) continue;
      const dist = Math.hypot(player.x - pk.x, player.z - pk.z);
      if (dist > 2.4) continue;

      if (pk.type === 'health' && player.health < 100) {
        player.health = Math.min(100, player.health + pk.value);
        pk.active = false;
        pk.respawnAt = now + PICKUP_RESPAWN_MS;
      } else if (pk.type === 'armor' && player.armor < 100) {
        player.armor = Math.min(100, player.armor + pk.value);
        pk.active = false;
        pk.respawnAt = now + PICKUP_RESPAWN_MS;
      } else if (pk.type === 'cash') {
        player.cash += Math.min(125, pk.value);
        pk.active = false;
        pk.respawnAt = now + CASH_PICKUP_RESPAWN_MS;
      } else if (pk.type === 'bribe' && player.wantedStars > 0) {
        player.wantedStars = Math.max(0, player.wantedStars - 1);
        if (player.wantedStars === 0) player.crimeHeat = 0;
        pk.active = false;
        pk.respawnAt = now + 35000;
      } else if (pk.type === 'outfit') {
        const curIdx = ALL_OUTFIT_IDS.indexOf(player.outfit);
        player.outfit = ALL_OUTFIT_IDS[(curIdx + 1) % ALL_OUTFIT_IDS.length];
        pk.active = false;
        pk.respawnAt = now + 12000;
      } else if (pk.type === 'weapon') {
        const wId = pk.weapon || pk.weaponId;
        if (wId && WEAPON_STATS[wId]) {
          if (!(player.ownedWeapons instanceof Set)) {
            player.ownedWeapons = new Set(['fists']);
          }
          player.ownedWeapons.add(wId);
          pk.active = false;
          pk.respawnAt = now + PICKUP_RESPAWN_MS;
        }
      }
    }
  }

  _applyDamageToPlayer(player, damage) {
    let remaining = damage;
    if (player.armor > 0) {
      const absorbed = Math.min(player.armor, remaining);
      player.armor -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      player.health = Math.max(0, player.health - remaining);
    }
  }

  _raiseWanted(player, targetStars) {
    player.wantedStars = Math.max(player.wantedStars, Math.min(5, targetStars));
    player.lastCrimeAt = Date.now();
  }

  _applyCrimeHeat(player, payload = {}) {
    const now = Date.now();
    if (player.wantedStars === 0 && !payload?.force) {
      if (payload?.deltaHeat !== undefined || Number(payload?.stars || 0) < 3) {
        player.crimeHeat = 0;
      }
    }
    const rawStars = Number(payload?.stars);
    const isForced = payload?.force === true;
    const isLegacyStoryHeat =
      payload?.deltaHeat === undefined && Number.isFinite(rawStars) && rawStars >= 3;

    if (isForced || isLegacyStoryHeat) {
      const targetStars = Math.max(1, Math.min(5, Math.round(rawStars || 2)));
      player.wantedStars = Math.max(player.wantedStars, targetStars);
      player.lastCrimeAt = now;
      return;
    }

    const delta = Math.max(1, Number(payload?.deltaHeat) || 1);
    player.crimeHeat = (player.crimeHeat || 0) + delta;
    const heatStars = computeHeatStars(player.crimeHeat);
    const minStars = Math.max(1, Math.min(5, Math.round(Number(payload?.minStars) || 1)));
    player.wantedStars = Math.max(player.wantedStars, Math.min(5, Math.max(minStars, heatStars)));
    player.lastCrimeAt = now;
  }

  _eliminatePlayer(room, victim, { killerId, killerName, weaponName, busted }, onRespawn) {
    const now = Date.now();
    let bountyClaimed = 0;
    if (!busted && victim.bounty > 0 && killerId && killerId !== victim.id) {
      const killer = room.players.get(killerId);
      if (killer) {
        bountyClaimed = victim.bounty;
        killer.cash += bountyClaimed;
      }
    }

    const currentCash = Math.max(0, victim.cash || 0);
    const medFee = Math.min(currentCash, 50);
    victim.cash = Math.max(0, currentCash - medFee);

    victim.alive = false;
    victim.deaths += 1;
    victim.killstreak = 0;
    victim.bounty = 0;
    victim.wantedStars = 0;
    victim.crimeHeat = 0;
    victim.lastCrimeAt = 0;
    if (victim.vehicleId) {
      this._vacateVehicle(room, victim);
    }

    const killInfo = {
      id: `kill-${now}-${Math.random().toString(36).slice(2, 6)}`,
      killerId,
      killerName,
      victimId: victim.id,
      victimName: victim.nickname,
      weapon: weaponName,
      busted: Boolean(busted),
      bountyClaimed,
      medicalFee: medFee,
      respawnMs: RESPAWN_DELAY_MS,
      ts: now,
    };

    this._clearRespawnTimer(room, victim.id);
    const timer = setTimeout(() => {
      room.respawnTimers.delete(victim.id);
      const currentRoom = this.rooms.get(room.id);
      if (!currentRoom) return;
      const p = currentRoom.players.get(victim.id);
      if (!p) return;

      const spawn = this._pickSafeSpawn(currentRoom, victim.id);
      p.x = spawn.x;
      p.y = spawn.y;
      p.z = spawn.z;
      p.yaw = spawn.yaw;
      p.vx = 0;
      p.vz = 0;
      p.health = 100;
      p.armor = 0;
      p.alive = true;
      p.anim = 'idle';
      p.vehicleId = null;
      p.seatRole = null;
      p.wantedStars = 0;
      p.crimeHeat = 0;
      p.spawnShieldUntil = Date.now() + 2000;
      p.lastUpdate = Date.now();

      onRespawn?.(currentRoom, p);
    }, RESPAWN_DELAY_MS);
    room.respawnTimers.set(victim.id, timer);

    return killInfo;
  }

  _vacateVehicle(room, player) {
    const v = room.vehicles.get(player.vehicleId);
    if (v) {
      if (v.driverId === player.id) {
        v.driverId = null;
        v.speed = 0;
        v.steer = 0;
        v.vx = 0;
        v.vz = 0;
        v.drifting = false;
        v.nitro = false;
        v.hijackProgress = 0;
      }
      if (Array.isArray(v.passengerIds)) {
        const idx = v.passengerIds.indexOf(player.id);
        if (idx !== -1) v.passengerIds.splice(idx, 1);
      }
    }
    player.vehicleId = null;
    player.seatRole = null;
    player.vx = 0;
    player.vz = 0;
  }

  _clearRespawnTimer(room, socketId) {
    const existing = room.respawnTimers.get(socketId);
    if (existing) {
      clearTimeout(existing);
      room.respawnTimers.delete(socketId);
    }
  }

  getRoomForSocket(socketId) {
    const roomId = this.socketRoom.get(socketId);
    if (!roomId) return null;
    return this.rooms.get(roomId) || null;
  }

  getPublicRoomList() {
    const list = [];
    for (const room of this.rooms.values()) {
      const host = room.players.get(room.hostId);
      list.push({
        id: room.id,
        name: room.name,
        isPrivate: room.isPrivate,
        playerCount: room.players.size,
        maxPlayers: room.maxPlayers,
        missionMode: room.missionMode || 'coop',
        sharedStoryIndex: room.sharedStoryIndex || 0,
        hostName: host ? host.nickname : 'Unknown',
        createdAt: room.createdAt,
      });
    }
    list.sort((a, b) => b.playerCount - a.playerCount || b.createdAt - a.createdAt);
    return list;
  }

  serializeRoomMeta(room) {
    return {
      id: room.id,
      name: room.name,
      isPrivate: room.isPrivate,
      maxPlayers: room.maxPlayers,
      missionMode: room.missionMode || 'coop',
      sharedStoryIndex: room.sharedStoryIndex || 0,
      hostId: room.hostId,
      playerCount: room.players.size,
    };
  }

  serializePlayer(p) {
    return {
      id: p.id,
      nickname: p.nickname,
      outfit: p.outfit,
      hairStyle: p.hairStyle || 'pompadour',
      hairColor: p.hairColor ?? null,
      accessory: p.accessory || 'aviators',
      x: Number(p.x.toFixed(3)),
      y: Number(p.y.toFixed(3)),
      z: Number(p.z.toFixed(3)),
      yaw: Number(p.yaw.toFixed(3)),
      vx: Number((p.vx || 0).toFixed(2)),
      vz: Number((p.vz || 0).toFixed(2)),
      anim: p.anim,
      health: p.health,
      armor: p.armor,
      cash: p.cash,
      wantedStars: p.wantedStars,
      crimeHeat: p.crimeHeat || 0,
      storyChapter: p.storyChapter,
      ownedProperties: [...(p.ownedProperties || [])],
      ownedWeapons: Array.from(p.ownedWeapons || ['fists']),
      ownedOutfits: Array.from(p.ownedOutfits || ['tommy-hawaiian']),
      ownedHairStyles: Array.from(p.ownedHairStyles || ['pompadour']),
      ownedAccessories: Array.from(p.ownedAccessories || ['aviators', 'none']),
      ownedPerks: Array.from(p.ownedPerks || []),
      alive: p.alive,
      kills: p.kills,
      deaths: p.deaths,
      killstreak: p.killstreak,
      bounty: p.bounty,
      weapon: p.weapon,
      vehicleId: p.vehicleId,
      seatRole: p.seatRole || null,
    };
  }

  serializeVehicle(v) {
    return {
      id: v.id,
      model: v.model,
      name: v.name,
      color: v.color,
      neon: v.neon,
      hp: v.hp,
      maxHp: v.maxHp,
      fuel: Number((v.fuel ?? 100).toFixed(1)),
      fuelType: v.fuelType || getVehicleFuelType(v.model),
      x: Number(v.x.toFixed(3)),
      y: Number((v.y || 0).toFixed(3)),
      z: Number(v.z.toFixed(3)),
      yaw: Number(v.yaw.toFixed(3)),
      speed: Number(v.speed.toFixed(2)),
      steer: Number(v.steer.toFixed(2)),
      vx: Number((v.vx || 0).toFixed(2)),
      vz: Number((v.vz || 0).toFixed(2)),
      drifting: v.drifting,
      nitro: Boolean(v.nitro),
      submerged: Boolean(v.submerged),
      turbo: Boolean(v.turbo),
      bulletproofTires: Boolean(v.bulletproofTires),
      customUnderglow: Boolean(v.customUnderglow),
      ...(v.ownedBy ? { ownedBy: v.ownedBy } : {}),
      driverId: v.driverId,
      passengerIds: [...(v.passengerIds || [])],
    };
  }

  serializePolice(cop) {
    return {
      id: cop.id,
      kind: cop.kind,
      x: Number(cop.x.toFixed(2)),
      y: Number((cop.y || 0).toFixed(2)),
      z: Number(cop.z.toFixed(2)),
      yaw: Number(cop.yaw.toFixed(2)),
      hp: cop.hp,
      maxHp: cop.maxHp,
      alive: cop.alive,
      sirenOn: cop.sirenOn,
      chasingId: cop.chasingId,
    };
  }

  serializeRoomSnapshot(room) {
    const players = [];
    for (const p of room.players.values()) players.push(this.serializePlayer(p));
    const vehicles = [];
    for (const v of room.vehicles.values()) vehicles.push(this.serializeVehicle(v));
    const police = [];
    for (const c of room.police.values()) police.push(this.serializePolice(c));
    const pickups = [];
    for (const pk of room.pickups.values()) {
      pickups.push({ id: pk.id, type: pk.type, x: pk.x, z: pk.z, active: pk.active });
    }
    return {
      t: Date.now(),
      room: this.serializeRoomMeta(room),
      players,
      vehicles,
      police,
      pickups,
      hot: serializeHotPackage(room.hot),
    };
  }

  // Players every tick; vehicles, police and pickups only when changed, plus a full state every second
  serializeRoomDelta(room) {
    const snap = this.serializeRoomSnapshot(room);
    const full = snap.t - (room._lastFullAt || 0) >= 1000;
    if (full) room._lastFullAt = snap.t;
    const prev = room._sentJson || new Map();
    const next = new Map();
    for (const key of ['vehicles', 'police', 'pickups']) {
      snap[key] = snap[key].filter((e) => {
        const id = `${key}:${e.id}`;
        const json = JSON.stringify(e);
        next.set(id, json);
        return full || prev.get(id) !== json;
      });
    }
    room._sentJson = next;
    if (snap.pickups.length === 0) delete snap.pickups;
    return snap;
  }

  _pickSafeSpawn(room, ignoreSocketId = null) {
    if (room.players.size === 0) {
      return SAFE_SPAWNS[0]; // Outside Ocean View Hotel (288, 148)
    }
    let chosen = SAFE_SPAWNS[Math.floor(Math.random() * SAFE_SPAWNS.length)];
    let bestDist = -1;
    for (const candidate of SAFE_SPAWNS) {
      let minToOther = Infinity;
      for (const p of room.players.values()) {
        if (p.id === ignoreSocketId || !p.alive) continue;
        const d = Math.hypot(candidate.x - p.x, candidate.z - p.z);
        if (d < minToOther) minToOther = d;
      }
      if (minToOther === Infinity) return SAFE_SPAWNS[0];
      if (minToOther > bestDist) {
        bestDist = minToOther;
        chosen = candidate;
      }
    }
    return chosen;
  }

  _spawnPlayer(room, socketId, nickname, outfit, { hairStyle, hairColor, accessory } = {}) {
    // Friends start next to the host, not on another island
    const host = room.players.get(room.hostId);
    const slot = room.players.size * 2.4; // golden-angle ring so joiners do not overlap
    const chosen = host
      ? { ...resolveCircleWorldCollision(host.x + Math.cos(slot) * 3, host.z + Math.sin(slot) * 3, 0.6), y: 0, yaw: host.yaw }
      : this._pickSafeSpawn(room, socketId);
    const cleanOutfit = sanitizeRoomOutfit(outfit);
    const cleanHairStyle = typeof hairStyle === 'string' && VALID_HAIR_STYLES.has(hairStyle) ? hairStyle : 'pompadour';
    const cleanHairColor =
      typeof hairColor === 'string' && VALID_HAIR_COLORS.has(hairColor.trim().toLowerCase())
        ? hairColor.trim().toLowerCase()
        : null;
    const cleanAccessory = typeof accessory === 'string' && VALID_ACCESSORIES.has(accessory) ? accessory : 'aviators';
    return {
      id: socketId,
      nickname,
      outfit: cleanOutfit,
      hairStyle: cleanHairStyle,
      hairColor: cleanHairColor,
      accessory: cleanAccessory,
      x: chosen.x,
      y: chosen.y,
      z: chosen.z,
      yaw: chosen.yaw,
      vx: 0,
      vz: 0,
      anim: 'idle',
      health: 100,
      armor: 25,
      cash: 0,
      wantedStars: 0,
      crimeHeat: 0,
      lastCrimeAt: 0,
      storyChapter: room.missionMode === 'coop' ? (room.sharedStoryIndex || 0) : 0,
      completedChapters: new Set(),
      ownedProperties: new Set(),
      ownedWeapons: new Set(['fists']),
      ownedOutfits: new Set(['tommy-hawaiian', cleanOutfit]),
      ownedHairStyles: new Set(['pompadour', cleanHairStyle]),
      ownedAccessories: new Set(['aviators', 'none', cleanAccessory]),
      ownedPerks: new Set(),
      alive: true,
      kills: 0,
      deaths: 0,
      killstreak: 0,
      bounty: 0,
      weapon: 'fists',
      vehicleId: null,
      seatRole: null,
      lastHijackAt: 0,
      lastShotAt: 0,
      spawnShieldUntil: Date.now() + 2000,
      lastUpdate: Date.now(),
      lastActivityAt: Date.now(),
    };
  }
}
