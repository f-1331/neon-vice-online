// Local Solo Mode Bridge: mirrors the exact Socket.io room API in-browser
// so players can play immediately (full Police AI, 5 Story Chapters, Cars, Shop, Pickups)
// even when a cloud Render server is sleeping or offline!

import { playBlackjack } from './blackjack.js';
import * as worldDataModule from '../config/worldData.js';
import {
  BUILDING_AABBS,
  CAR_DEALERSHIPS,
  GAS_STATIONS,
  INITIAL_PICKUPS,
  INITIAL_VEHICLES,
  OCEAN_BOUNDS,
  PAY_N_SPRAY,
  POLICE_PATROL_SPAWNS,
  SAFE_SPAWNS,
  SHOP_ITEMS,
  VCPD_PATROL_ROUTES,
  WEAPON_STATS,
  WORLD_BOUNDS,
  clampToLandZone,
  clampToNearestLand,
  clampToNearestWater,
  getLandZone,
  isPointInWater,
  isPointOnLand,
} from '../config/worldData.js';
import {
  DEALERSHIP_CATALOG,
  VEHICLE_SPECS,
  getFuelTypeInfo,
  getVehicleSpec,
  isBikeModel,
  isBoatModel,
} from '../config/vehicleSpecs.js';
import {
  ACCESSORIES_SHOP,
  DESIGNER_OUTFITS_SHOP,
  HAIR_COLORS_SHOP,
  HAIR_STYLES_SHOP,
  PROPERTIES,
  VIP_DELIVERIES,
} from '../config/economy.js';
import { loadSaveData, writeSaveData } from './SaveManager.js';

const FENCE_AABBS = Array.isArray(worldDataModule.FENCE_AABBS) ? worldDataModule.FENCE_AABBS : [];

const TACTICAL_SHOP_ITEMS = {
  medkit: { id: 'medkit', cost: 360, name: 'Hospital Medkit', desc: 'Restores 100 HP' },
  armor: { id: 'armor', cost: 660, name: 'Body Armor Vest', desc: 'Grants 100 Body Armor' },
  heavy_armor: { id: 'heavy_armor', cost: 1440, name: 'Heavy Tactical Armor', desc: 'Upgrades Armor to 150' },
  pistol_ammo: { id: 'pistol_ammo', cost: 45, name: 'Box of Pistol Rounds', desc: '48 pistol rounds' },
  ammo: { id: 'ammo', cost: 420, name: 'Full 6-Weapon Ammo Pack', desc: 'Refills all weapon magazines' },
  jerrycan: { id: 'jerrycan', cost: 180, name: '20L Emergency Fuel Jerrycan', desc: 'Refills active or nearest vehicle by +45% fuel' },
  nitro: { id: 'nitro', cost: 330, name: 'Turbo Nitro Refill', desc: 'Refills vehicle nitro boost' },
  bribe: { id: 'bribe', cost: 1050, name: 'Police Bribe Star', desc: 'Clears all Wanted Stars' },
  energy_drink: { id: 'energy_drink', cost: 285, name: '1986 Solmar Cola', desc: '+25% Sprint & Infinite Stamina for 30s!', durationSec: 30 },
  bodyguard_pager: { id: 'bodyguard_pager', cost: 1950, name: 'Bodyguard Pager', desc: 'Summons armed Bram Okafor bodyguard for 90s', durationSec: 90 },
};

const OUTFIT_SHOP_ITEMS = Object.fromEntries(
  DESIGNER_OUTFITS_SHOP.map((o) => [o.id, o])
);

const HAIR_SHOP_ITEMS = Object.fromEntries(
  HAIR_STYLES_SHOP.map((h) => [h.id, h])
);

const HAIR_COLOR_SHOP_ITEMS = Object.fromEntries(
  HAIR_COLORS_SHOP.map((c) => [c.id, c])
);

const ACCESSORY_SHOP_ITEMS = Object.fromEntries(
  ACCESSORIES_SHOP.map((a) => [a.id, a])
);

const VALID_HAIR_STYLES = new Set(HAIR_STYLES_SHOP.map((h) => h.hairStyle));
const VALID_HAIR_COLORS = new Set(HAIR_COLORS_SHOP.map((c) => c.hairColor.toLowerCase()));
const VALID_ACCESSORIES = new Set(ACCESSORIES_SHOP.map((a) => a.accessoryId));

const PERK_SHOP_ITEMS = {
  perk_stamina: { id: 'perk_stamina', perkId: 'perk_stamina', cost: 3000, name: 'Marathon Stamina' },
  perk_gunsmith: { id: 'perk_gunsmith', perkId: 'perk_gunsmith', cost: 4250, name: 'Gunsmith Reloads' },
  perk_driver: { id: 'perk_driver', perkId: 'perk_driver', cost: 4500, name: 'Street Racer Nitro' },
  perk_hustler: { id: 'perk_hustler', perkId: 'perk_hustler', cost: 7000, name: 'Solmar Hustler' },
};

const VALID_PERK_IDS = new Set(Object.keys(PERK_SHOP_ITEMS));

const WEAPON_SHOP_ITEMS = {
  'weapon-pistol': { id: 'weapon-pistol', weaponId: 'pistol', cost: 500, name: 'Harbor .45 Pistol', desc: 'Unlocks Harbor .45 Pistol' },
  'weapon-smg': { id: 'weapon-smg', weaponId: 'smg', cost: 3250, name: 'Rattler SMG', desc: 'Unlocks Rattler SMG' },
  'weapon-shotgun': { id: 'weapon-shotgun', weaponId: 'shotgun', cost: 5750, name: 'Chrome Shotgun', desc: 'Unlocks Chrome Shotgun' },
  'weapon-sniper': { id: 'weapon-sniper', weaponId: 'sniper', cost: 11000, name: 'Longreach Sniper', desc: 'Unlocks Longreach Sniper' },
  'weapon-rpg': { id: 'weapon-rpg', weaponId: 'rpg', cost: 21000, name: 'RPG Launcher', desc: 'Unlocks RPG Launcher' },
};

const SLOTS_SYMBOLS = ['🍒', '🌴', '💎', '🚗', '👑', '7️⃣'];
const ROULETTE_RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VEHICLE_CUSTOMS_COSTS = {
  respray: 750,
  underglow: 1250,
  bulletproof_tires: 3000,
  armor: 3750,
  turbo: 4500,
};

function getVehicleMaxHp(model, fallback = 100) {
  if (model === 'maverick') return 85;
  if (model === 'hunter') return 140;
  if (model === 'skimmer' || model === 'dodo') return 75;
  return fallback;
}

const DEALERSHIP_BY_MODEL = new Map(DEALERSHIP_CATALOG.map((spec) => [spec.model, spec]));

function computeRefuelCost(fuelType, missing) {
  if (fuelType === 'gas') return Math.max(24, Math.round(missing * 0.56));
  if (fuelType === 'diesel') return Math.max(40, Math.round(missing * 1.04));
  if (fuelType === 'avfuel') return Math.max(60, Math.round(missing * 1.7));
  return Math.max(36, Math.round(missing * 0.9));
}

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

const VALID_OUTFIT_CYCLE = DESIGNER_OUTFITS_SHOP.map((o) => o.outfitId);
const VALID_OUTFIT_SET = new Set(VALID_OUTFIT_CYCLE);

const OWNED_PROPS_FALLBACK_KEY = 'neon_vice_owned_props_v1';
const OWNED_WEAPONS_FALLBACK_KEY = 'neon_vice_owned_weapons_v1';
const OWNED_OUTFITS_FALLBACK_KEY = 'neon_vice_owned_outfits_v1';
const OWNED_PERKS_FALLBACK_KEY = 'neon_vice_owned_perks_v1';
const CAUSEWAY_BRIDGE_ZS = [-560, -295, -165, 78, 222, 560];

function loadSavedOwnedOutfits(saved) {
  const result = new Set(['tommy-hawaiian']);
  if (Array.isArray(saved?.ownedOutfits)) {
    for (const o of saved.ownedOutfits) {
      if (VALID_OUTFIT_CYCLE.includes(o)) result.add(o);
    }
    return result;
  }
  if ((saved?.updatedAt || 0) > 0) {
    try {
      const raw = localStorage.getItem(OWNED_OUTFITS_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const o of parsed) {
            if (VALID_OUTFIT_CYCLE.includes(o)) result.add(o);
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return result;
}

function persistOwnedOutfits(outfitSet) {
  const arr = Array.from(outfitSet);
  try {
    localStorage.setItem(OWNED_OUTFITS_FALLBACK_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
  return arr;
}

function loadSavedOwnedPerks(saved) {
  const result = new Set();
  if (Array.isArray(saved?.ownedPerks)) {
    for (const p of saved.ownedPerks) {
      if (VALID_PERK_IDS.has(p)) result.add(p);
    }
    return result;
  }
  if ((saved?.updatedAt || 0) > 0) {
    try {
      const raw = localStorage.getItem(OWNED_PERKS_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const p of parsed) {
            if (VALID_PERK_IDS.has(p)) result.add(p);
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return result;
}

function persistOwnedPerks(perkSet) {
  const arr = Array.from(perkSet);
  try {
    localStorage.setItem(OWNED_PERKS_FALLBACK_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
  return arr;
}

function loadSavedOwnedWeapons(saved) {
  const result = new Set(['fists']);
  if (Array.isArray(saved?.ownedWeapons)) {
    for (const w of saved.ownedWeapons) {
      if (WEAPON_STATS[w]) result.add(w);
    }
    return result;
  }
  try {
    const raw = localStorage.getItem(OWNED_WEAPONS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const w of parsed) {
          if (WEAPON_STATS[w]) result.add(w);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return result;
}

function persistOwnedWeapons(weaponSet) {
  const arr = Array.from(weaponSet);
  try {
    localStorage.setItem(OWNED_WEAPONS_FALLBACK_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
  return arr;
}

function loadSavedOwnedProperties(saved) {
  const result = new Set();
  const validIds = new Set(PROPERTIES.map((p) => p.id));
  if (Array.isArray(saved?.ownedProperties)) {
    for (const id of saved.ownedProperties) {
      if (validIds.has(id)) result.add(id);
    }
  }
  try {
    const raw = localStorage.getItem(OWNED_PROPS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (validIds.has(id)) result.add(id);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return result;
}

function persistOwnedProperties(propSet) {
  const arr = [...propSet];
  try {
    localStorage.setItem(OWNED_PROPS_FALLBACK_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
  return arr;
}

const RESPRAY_COLORS = [
  { color: '#22c1c3', neon: '#ff2a85' },
  { color: '#dc2626', neon: '#ffb347' },
  { color: '#f8fafc', neon: '#00f0ff' },
  { color: '#fde047', neon: '#ff2a85' },
  { color: '#ff3b7f', neon: '#00f0ff' },
  { color: '#3b82f6', neon: '#ffb347' },
];

const ZONE_BRIDGE_Z = {
  prawn: -295,
  leaf: -165,
  starfish: 78,
  'key-vice': 560,
};
const BOAT_WATER_MARGIN = 3.8;
const BOAT_OCEAN_MIN = OCEAN_BOUNDS.minX + 15;
const BOAT_OCEAN_MAX = OCEAN_BOUNDS.maxX - 15;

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
    const cx = Math.max(b.minX, Math.min(nx, b.maxX));
    const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
    const dx = nx - cx;
    const dz = nz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        nx += (dx / d) * (radius - d);
        nz += (dz / d) * (radius - d);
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

function resolveCircleWorldCollision(x, z, radius = 0.55) {
  let nx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
  let nz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));

  const landed = clampToNearestLand(nx, nz, radius);
  const afterBuildings = pushOutOfAABBs(landed.x, landed.z, radius, 0, BUILDING_AABBS, false, false);
  return pushOutOfAABBs(afterBuildings.x, afterBuildings.z, radius, 0, FENCE_AABBS, false, true);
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

  // Start-of-step invariant: snap back onto land if ever off-land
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
    // Target is swimming/boating in water: approach nearest shoreline on own island & fire from land!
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

  // Resolve building collisions WITHOUT blindly snapping across water!
  const cand = resolveOpenWorldCollision(rawX, rawZ, radius, 0);

  // HARD WATER GUARD: commit move ONLY if BOTH midpoint AND endpoint stay strictly on land/bridges!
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

  // Otherwise try axis-aligned & ±45° seawall/shoreline slides that stay strictly on land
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

  // All candidates are water: stop cleanly at the seawall/shoreline & face suspect!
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

// Police need range in 3D and no building between them and their target
function copCanSee(cop, gunHeight, target, range) {
  const ay = worldDataModule.getTerrainHeight(cop.x, cop.z) + gunHeight;
  const by = Math.max(target.y || 0, worldDataModule.getTerrainHeight(target.x, target.z)) + 1.2;
  const dx = target.x - cop.x;
  const dy = by - ay;
  const dz = target.z - cop.z;
  if (Math.hypot(dx, dy, dz) > range) return false;
  // Thousands of boxes per ray: drop those nowhere near it before the slab test
  const lowX = Math.min(cop.x, target.x);
  const highX = Math.max(cop.x, target.x);
  const lowZ = Math.min(cop.z, target.z);
  const highZ = Math.max(cop.z, target.z);
  return !BUILDING_AABBS.some((b) => {
    if (b.minX > highX || b.maxX < lowX || b.minZ > highZ || b.maxZ < lowZ) return false;
    let t0 = 0;
    let t1 = 1;
    for (const [from, step, min, max] of [
      [cop.x, dx, b.minX, b.maxX],
      [cop.z, dz, b.minZ, b.maxZ],
      [ay, dy, 0, b.maxY ?? Infinity],
    ]) {
      if (step === 0) {
        if (from < min || from > max) return false;
        continue;
      }
      const near = (min - from) / step;
      const far = (max - from) / step;
      t0 = Math.max(t0, Math.min(near, far));
      t1 = Math.min(t1, Math.max(near, far));
      if (t0 > t1) return false;
    }
    return true;
  });
}

function computeCopHitChance(cop, player) {
  const baseHit = cop.kind === 'swat' ? 0.27 : 0.19;
  const penalty = player.vehicleId ? 0.10 : 0;
  return Math.max(0.06, Math.min(0.34, baseHit - penalty));
}

function computeMissHitPoint(player) {
  const signX = Math.random() < 0.5 ? -1 : 1;
  const signZ = Math.random() < 0.5 ? -1 : 1;
  const offsetX = signX * (1.0 + Math.random() * 1.4);
  const offsetZ = signZ * (1.0 + Math.random() * 1.4);
  return {
    x: player.x + offsetX,
    y: (player.y || 0) + 1.0 + Math.random() * 0.6,
    z: player.z + offsetZ,
  };
}

export class LocalSoloSocket {
  constructor({ nickname, outfit }) {
    this.id = 'solo-local';
    this.isSolo = true;
    this.paused = false;
    this.listeners = new Map();

    this.roomMeta = {
      id: 'SOLO',
      name: 'Solmar Nights — Story Mode (Solo)',
      isPrivate: true,
      maxPlayers: 1,
      hostId: this.id,
      playerCount: 1,
    };

    const saved = loadSaveData();
    const homeSpawn = SAFE_SPAWNS[0];
    const initialOutfit = VALID_OUTFIT_SET.has(outfit)
      ? outfit
      : VALID_OUTFIT_SET.has(saved?.outfit)
      ? saved.outfit
      : 'tommy-hawaiian';
    const ownedOutfitsSet = loadSavedOwnedOutfits(saved);
    ownedOutfitsSet.add(initialOutfit);
    this.player = {
      id: this.id,
      nickname: nickname || 'Courier',
      outfit: initialOutfit,
      hairStyle: VALID_HAIR_STYLES.has(saved?.hairStyle) ? saved.hairStyle : 'pompadour',
      hairColor:
        typeof saved?.hairColor === 'string' && VALID_HAIR_COLORS.has(saved.hairColor.toLowerCase())
          ? saved.hairColor.toLowerCase()
          : null,
      accessory: VALID_ACCESSORIES.has(saved?.accessory) ? saved.accessory : 'aviators',
      x: homeSpawn.x,
      y: homeSpawn.y,
      z: homeSpawn.z,
      yaw: homeSpawn.yaw,
      anim: 'idle',
      health: 100,
      armor: 25,
      cash: Number.isFinite(Number(saved?.cash)) ? Math.max(0, Number(saved.cash)) : 0,
      wantedStars: 0,
      crimeHeat: 0,
      lastCrimeAt: 0,
      storyChapter: saved.storyIndex,
      completedChapters: new Set(Array.isArray(saved.completedChapters) ? saved.completedChapters : []),
      ownedProperties: loadSavedOwnedProperties(saved),
      ownedWeapons: loadSavedOwnedWeapons(saved),
      ownedOutfits: ownedOutfitsSet,
      ownedHairStyles: new Set([
        'pompadour',
        ...(Array.isArray(saved?.ownedHairStyles)
          ? saved.ownedHairStyles.filter((h) => VALID_HAIR_STYLES.has(h))
          : []),
      ]),
      ownedAccessories: new Set([
        'aviators',
        'none',
        ...(Array.isArray(saved?.ownedAccessories)
          ? saved.ownedAccessories.filter((a) => VALID_ACCESSORIES.has(a))
          : []),
      ]),
      ownedPerks: loadSavedOwnedPerks(saved),
      alive: true,
      kills: saved.kills,
      deaths: saved.deaths,
      weapon: 'fists',
      vehicleId: null,
      seatRole: null,
      inRhino: false,
      spawnShieldUntil: Date.now() + 2000,
    };

    this.vehicles = new Map();
    this.ownedVehicleIds = new Set();
    for (const v of INITIAL_VEHICLES) {
      const maxHp = getVehicleMaxHp(v.model, 100);
      const spec = getVehicleSpec(v.model);
      this.vehicles.set(v.id, {
        ...v,
        y: v.y || 0,
        homeX: v.x,
        homeZ: v.z,
        homeYaw: v.yaw,
        hp: maxHp,
        maxHp,
        fuel: 100,
        fuelType: spec.fuelType,
        submerged: false,
        respawnAt: 0,
        speed: 0,
        steer: 0,
        drifting: false,
        nitro: false,
        driverId: null,
        passengerIds: [],
      });
    }

    this._restoreVehicles(saved.ownedVehicles || []);

    this.police = new Map();
    for (const c of POLICE_PATROL_SPAWNS) {
      const maxHp = c.kind === 'swat' ? 140 : c.kind === 'boat' ? 130 : c.kind === 'cruiser' ? 110 : 75;
      this.police.set(c.id, {
        ...c,
        y: c.kind === 'boat' ? -0.52 : 0,
        homeX: c.x,
        homeZ: c.z,
        hp: maxHp,
        maxHp,
        alive: true,
        respawnAt: 0,
        sirenOn: false,
        chasingId: null,
        patrolRoute: VCPD_PATROL_ROUTES[c.id] || [{ x: c.x, z: c.z }],
        patrolIndex: 0,
        lastAttackAt: 0,
      });
    }

    this.pickups = new Map();
    for (const pk of INITIAL_PICKUPS) {
      const value = pk.type === 'health' ? 50 : pk.type === 'armor' ? 100 : 25;
      this.pickups.set(pk.id, { ...pk, value, active: true, respawnAt: 0 });
    }

    this.lastTick = Date.now();
    this.respawnTimer = null;
    this.tickHandle = setInterval(() => this._tick(), 40);
  }

  _restoreVehicles(list) {
    const bought = new Map(); // cars from one dealership were all delivered to the same spot: park them side by side
    for (const o of list) {
      const { armored, x, z, yaw, ...look } = o;
      const maxHp = Math.max(getVehicleMaxHp(o.model, 100), armored ? 160 : 0);
      const parked = this.vehicles.get(o.id);
      if (parked) {
        Object.assign(parked, look, { maxHp, hp: maxHp });
        this.ownedVehicleIds.add(o.id);
        continue;
      }
      if (!/^(bought|vip)-/.test(o.id)) continue;
      const spot = `${Math.round(x)},${Math.round(z)}`;
      const n = bought.get(spot) || 0;
      bought.set(spot, n + 1);
      const wanted = { x: x + Math.cos(yaw) * 3.4 * n, z: z - Math.sin(yaw) * 3.4 * n };
      const pos = isBoatModel(o.model)
        ? clampToNearestWater(wanted.x, wanted.z, 2.6)
        : resolveCircleWorldCollision(wanted.x, wanted.z, 1.9);
      this.vehicles.set(o.id, {
        ...look,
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
        fuelType: getVehicleSpec(o.model).fuelType,
        submerged: false,
        respawnAt: 0,
        speed: 0,
        steer: 0,
        drifting: false,
        nitro: false,
        driverId: null,
        passengerIds: [],
        ownedBy: this.id,
        boughtAt: Number.parseInt(o.id.split('-')[2], 36) || 0,
      });
      this.ownedVehicleIds.add(o.id);
    }
  }

  _saveVehicles(id) {
    this.ownedVehicleIds.add(id);
    const list = [...this.ownedVehicleIds].map((vid) => this.vehicles.get(vid)).filter(Boolean);
    writeSaveData({
      ownedVehicles: list.map((v) => ({
        ...v,
        x: v.homeX,
        z: v.homeZ,
        yaw: v.homeYaw,
        armored: v.maxHp > getVehicleMaxHp(v.model, 100),
      })),
    });
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
  }

  off(event, fn) {
    this.listeners.get(event)?.delete(fn);
  }

  _dispatch(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(payload);
  }

  _serializePlayer() {
    return {
      ...this.player,
      hairStyle: this.player.hairStyle || 'pompadour',
      hairColor: this.player.hairColor ?? null,
      accessory: this.player.accessory || 'aviators',
      ownedProperties: [...this.player.ownedProperties],
      ownedWeapons: Array.from(this.player.ownedWeapons || ['fists']),
      ownedOutfits: Array.from(this.player.ownedOutfits || ['tommy-hawaiian']),
      ownedHairStyles: Array.from(this.player.ownedHairStyles || ['pompadour']),
      ownedAccessories: Array.from(this.player.ownedAccessories || ['aviators', 'none']),
      ownedPerks: Array.from(this.player.ownedPerks || []),
    };
  }

  _serializeVehicle(v) {
    const spec = getVehicleSpec(v.model);
    return {
      ...v,
      fuel: Number((v.fuel ?? 100).toFixed(1)),
      fuelType: v.fuelType || spec.fuelType,
      submerged: Boolean(v.submerged),
      turbo: Boolean(v.turbo),
      bulletproofTires: Boolean(v.bulletproofTires),
      customUnderglow: Boolean(v.customUnderglow),
      passengerIds: [...(v.passengerIds || [])],
    };
  }

  _canUseWeapon(weaponId) {
    if (weaponId === 'fists') return true;
    if (this.player.ownedWeapons instanceof Set && this.player.ownedWeapons.has(weaponId)) return true;
    if (Array.isArray(this.player.ownedWeapons) && this.player.ownedWeapons.includes(weaponId)) return true;
    const activeVeh = this.player.vehicleId ? this.vehicles.get(this.player.vehicleId) : null;
    const isRhino = Boolean(
      this.player.inRhino ||
      activeVeh?.model === 'rhino' ||
      String(this.player.vehicleId || '').startsWith('panzer-')
    );
    if (isRhino && weaponId === 'rpg') return true;
    const isHeli = activeVeh?.model === 'maverick' || activeVeh?.model === 'hunter';
    if (isHeli && (weaponId === 'smg' || weaponId === 'rpg')) return true;
    return false;
  }

  setPaused(p) {
    this.paused = Boolean(p);
    this.lastTick = Date.now();
  }

  _applyCrimeHeat(payload = {}) {
    const now = Date.now();
    if (this.player.wantedStars === 0 && !payload?.force) {
      if (payload?.deltaHeat !== undefined || Number(payload?.stars || 0) < 3) {
        this.player.crimeHeat = 0;
      }
    }
    const rawStars = Number(payload?.stars);
    const isForced = payload?.force === true;
    const isLegacyStoryHeat =
      payload?.deltaHeat === undefined && Number.isFinite(rawStars) && rawStars >= 3;

    if (isForced || isLegacyStoryHeat) {
      const targetStars = Math.max(1, Math.min(5, Math.round(rawStars || 2)));
      this.player.wantedStars = Math.max(this.player.wantedStars, targetStars);
      this.player.lastCrimeAt = now;
      return;
    }

    const delta = Math.max(1, Number(payload?.deltaHeat) || 1);
    this.player.crimeHeat = (this.player.crimeHeat || 0) + delta;
    const heatStars = computeHeatStars(this.player.crimeHeat);
    const minStars = Math.max(1, Math.min(5, Math.round(Number(payload?.minStars) || 1)));
    this.player.wantedStars = Math.max(this.player.wantedStars, Math.min(5, Math.max(minStars, heatStars)));
    this.player.lastCrimeAt = now;
  }

  _eliminatePlayer({ idPrefix = 'ko', killerId, killerName, weaponName, busted = false }) {
    const now = Date.now();
    const victim = this.player;
    const currentCash = Math.max(0, victim.cash || 0);
    const medFee = Math.min(currentCash, 150);
    victim.cash = Math.max(0, currentCash - medFee);
    writeSaveData({ cash: victim.cash });

    victim.alive = false;
    victim.deaths += 1;
    victim.wantedStars = 0;
    victim.crimeHeat = 0;
    if (victim.vehicleId) {
      const v = this.vehicles.get(victim.vehicleId);
      if (v) {
        v.driverId = null;
        v.passengerIds = [];
        v.speed = 0;
      }
      victim.vehicleId = null;
      victim.seatRole = null;
      victim.inRhino = false;
    }

    const killInfo = {
      id: `${idPrefix}-${now}`,
      killerId,
      killerName,
      victimId: this.id,
      victimName: victim.nickname,
      weapon: weaponName,
      busted: Boolean(busted),
      medicalFee: medFee,
      respawnMs: 3000,
    };
    this._dispatch('combat:kill', killInfo);

    clearTimeout(this.respawnTimer);
    this.respawnTimer = setTimeout(() => {
      const spawn = SAFE_SPAWNS[0];
      victim.x = spawn.x;
      victim.y = spawn.y;
      victim.z = spawn.z;
      victim.yaw = spawn.yaw;
      victim.health = 100;
      victim.armor = 0;
      victim.alive = true;
      victim.wantedStars = 0;
      victim.crimeHeat = 0;
      victim.seatRole = null;
      victim.spawnShieldUntil = Date.now() + 2000;
      this._dispatch('player:respawned', { player: this._serializePlayer() });
    }, 3000);

    return killInfo;
  }

  _placePlayerAtVehicleExit(v) {
    const isHeli = v.model === 'maverick' || v.model === 'hunter';
    const isPlane = v.model === 'skimmer' || v.model === 'dodo';
    const isAir = isHeli || isPlane;
    const exitX = v.x - Math.cos(v.yaw) * (isAir ? 2.8 : 2.45);
    const exitZ = v.z + Math.sin(v.yaw) * (isAir ? 2.8 : 2.45);
    if (isAir && (v.y || 0) > 0.6) {
      let rooftopY = 0;
      for (let i = 0; i < BUILDING_AABBS.length; i++) {
        const b = BUILDING_AABBS[i];
        if (v.x >= b.minX - 0.8 && v.x <= b.maxX + 0.8 && v.z >= b.minZ - 0.8 && v.z <= b.maxZ + 0.8 && v.y >= b.maxY - 1.5) {
          if (b.maxY > rooftopY) rooftopY = b.maxY;
        }
      }
      const groundY = worldDataModule.getTerrainHeight(v.x, v.z);
      rooftopY = Math.max(rooftopY, groundY);
      const agl = v.y - rooftopY;
      const safeAir = resolveOpenWorldCollision(exitX, exitZ, 0.6, v.y);
      this.player.x = safeAir.x;
      this.player.y = agl <= 2.6 ? rooftopY : v.y;
      this.player.z = safeAir.z;
      v.y = rooftopY;
      if (agl > 2.6 && rooftopY === 0 && !isPointOnLand(v.x, v.z, 1.5) && v.model !== 'skimmer') {
        const landSpot = clampToNearestLand(v.x, v.z, 2.4);
        v.x = landSpot.x;
        v.z = landSpot.z;
      }
    } else {
      const safe = isBoatModel(v.model) || isPointInWater(exitX, exitZ)
        ? resolveSwimmableWorldCollision(exitX, exitZ, 0.6)
        : resolveCircleWorldCollision(exitX, exitZ, 0.6);
      const exitInWater = isPointInWater(safe.x, safe.z);
      this.player.x = safe.x;
      this.player.y = exitInWater ? 0 : Math.max(0, v.y || 0);
      this.player.z = safe.z;
      if (!v.submerged && !isPointInWater(v.x, v.z) && (v.y || 0) < 0) {
        v.y = 0;
      }
    }
  }

  getSnapshot() {
    return {
      t: Date.now(),
      room: this.roomMeta,
      players: [this._serializePlayer()],
      vehicles: [...this.vehicles.values()].map((v) => this._serializeVehicle(v)),
      police: [...this.police.values()].map((c) => ({ ...c })),
      pickups: [...this.pickups.values()].map((p) => ({
        id: p.id,
        type: p.type,
        x: p.x,
        z: p.z,
        active: p.active,
      })),
    };
  }

  emit(event, payload, ack) {
    if (typeof payload === 'function') {
      ack = payload;
      payload = {};
    }
    const now = Date.now();

    if (event === 'ping:check') {
      ack?.(payload);
      return;
    }

    if (event === 'player:move') {
      if (!this.player.alive || this.player.vehicleId) return;
      const inRhino = Boolean(payload?.inRhino);
      const rawY = Number(payload.y);
      const nextY = Number.isFinite(rawY) ? Math.max(-6.0, Math.min(72, rawY)) : 0;
      // On-foot players can swim anywhere inside WORLD_BOUNDS while respecting BUILDING_AABBS!
      const safe = inRhino
        ? Boolean(payload?.seaways)
          ? resolveOpenWorldCollision(payload.x, payload.z, 2.5, nextY)
          : resolveCircleWorldCollision(payload.x, payload.z, 2.5)
        : resolveSwimmableWorldCollision(payload.x, payload.z, 0.55, nextY);
      this.player.x = safe.x;
      this.player.y = nextY;
      this.player.z = safe.z;
      this.player.yaw = payload.yaw;
      this.player.anim = payload.anim || 'idle';
      this.player.inRhino = inRhino;
      if (payload.weapon && WEAPON_STATS[payload.weapon] && this._canUseWeapon(payload.weapon)) {
        this.player.weapon = payload.weapon;
      }
      this._checkPickups(now);
      return;
    }

    if (event === 'player:weapon') {
      const weaponId = payload?.weapon;
      if (!weaponId || !WEAPON_STATS[weaponId]) {
        return ack?.({ ok: false, error: 'Invalid weapon.' });
      }
      if (!this._canUseWeapon(weaponId)) {
        return ack?.({ ok: false, error: 'Buy this weapon at Gulf Outfitters [B] first!' });
      }
      this.player.weapon = weaponId;
      ack?.({ ok: true, weapon: weaponId });
      return;
    }

    if (event === 'player:unlockWeapon') {
      const weaponId = payload?.weapon;
      if (!weaponId || !WEAPON_STATS[weaponId]) {
        return ack?.({ ok: false, error: 'Invalid weapon.' });
      }
      if (!(this.player.ownedWeapons instanceof Set)) {
        this.player.ownedWeapons = new Set(['fists']);
      }
      this.player.ownedWeapons.add(weaponId);
      const ownedArr = persistOwnedWeapons(this.player.ownedWeapons);
      writeSaveData({ ownedWeapons: ownedArr });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, weapon: weaponId, ownedWeapons: ownedArr, player: this._serializePlayer() });
      return;
    }

    if (event === 'player:outfit') {
      if (typeof payload?.outfit === 'string' && VALID_OUTFIT_CYCLE.includes(payload.outfit)) {
        this.player.outfit = payload.outfit;
        writeSaveData({ outfit: payload.outfit });
        this._dispatch('room:state', this.getSnapshot());
        ack?.({ ok: true, outfit: this.player.outfit, player: this._serializePlayer() });
        return;
      }
      ack?.({ ok: false, error: 'Invalid outfit.' });
      return;
    }

    if (event === 'player:appearance') {
      const savePatch = {};
      if (payload?.outfit !== undefined) {
        if (typeof payload.outfit !== 'string' || !VALID_OUTFIT_SET.has(payload.outfit)) {
          return ack?.({ ok: false, error: 'Invalid outfit.' });
        }
        if (!this.player.ownedOutfits?.has(payload.outfit)) {
          return ack?.({ ok: false, error: 'Outfit not owned.' });
        }
        this.player.outfit = payload.outfit;
        savePatch.outfit = payload.outfit;
      }
      if (payload?.hairStyle !== undefined) {
        if (typeof payload.hairStyle !== 'string' || !VALID_HAIR_STYLES.has(payload.hairStyle)) {
          return ack?.({ ok: false, error: 'Invalid hairstyle.' });
        }
        if (!this.player.ownedHairStyles?.has(payload.hairStyle)) {
          return ack?.({ ok: false, error: 'Hairstyle not owned.' });
        }
        this.player.hairStyle = payload.hairStyle;
        savePatch.hairStyle = payload.hairStyle;
      }
      if (payload?.hairColor !== undefined) {
        if (payload.hairColor === null || payload.hairColor === '') {
          this.player.hairColor = null;
          savePatch.hairColor = null;
        } else if (
          typeof payload.hairColor === 'string' &&
          VALID_HAIR_COLORS.has(payload.hairColor.trim().toLowerCase())
        ) {
          const cleanHex = payload.hairColor.trim().toLowerCase();
          this.player.hairColor = cleanHex;
          savePatch.hairColor = cleanHex;
        } else {
          return ack?.({ ok: false, error: 'Invalid hair color.' });
        }
      }
      if (payload?.accessory !== undefined) {
        if (typeof payload.accessory !== 'string' || !VALID_ACCESSORIES.has(payload.accessory)) {
          return ack?.({ ok: false, error: 'Invalid accessory.' });
        }
        if (!this.player.ownedAccessories?.has(payload.accessory)) {
          return ack?.({ ok: false, error: 'Accessory not owned.' });
        }
        this.player.accessory = payload.accessory;
        savePatch.accessory = payload.accessory;
      }
      writeSaveData(savePatch);
      this._dispatch('room:state', this.getSnapshot());
      ack?.({
        ok: true,
        outfit: this.player.outfit,
        hairStyle: this.player.hairStyle,
        hairColor: this.player.hairColor,
        accessory: this.player.accessory,
        player: this._serializePlayer(),
      });
      return;
    }

    if (event === 'vehicle:enter') {
      const v = this.vehicles.get(payload?.vehicleId);
      if (!v || v.driverId || v.hp <= 0 || !this.player.alive) return ack?.({ ok: false });
      v.driverId = this.id;
      this.player.vehicleId = v.id;
      this.player.seatRole = 'driver';
      const modelLower = String(v.model || '').toLowerCase();
      const isRhino = modelLower === 'rhino' || String(v.id || '').startsWith('panzer-');
      const isHunter = modelLower === 'hunter';
      const isPoliceVeh = modelLower === 'vcpd' || modelLower === 'police' || modelLower === 'cruiser';
      this.player.inRhino = isRhino;
      let stolenHeat = 0;
      if (isRhino || isHunter) {
        this.player.wantedStars = Math.max(this.player.wantedStars, 2);
        this.player.crimeHeat = Math.max(this.player.crimeHeat || 0, 4);
        this.player.lastCrimeAt = now;
        stolenHeat = 2;
      } else if (isPoliceVeh) {
        this.player.wantedStars = Math.max(this.player.wantedStars, 1);
        this.player.crimeHeat = Math.max(this.player.crimeHeat || 0, 1);
        this.player.lastCrimeAt = now;
        stolenHeat = 1;
      }
      ack?.({
        ok: true,
        role: 'driver',
        seatIndex: 0,
        stolenHeat,
        vehicle: { ...v, passengerIds: [...(v.passengerIds || [])] },
      });
      this._dispatch('room:state', this.getSnapshot());
      return;
    }

    if (event === 'vehicle:exit') {
      const v = this.vehicles.get(this.player.vehicleId);
      if (v) {
        this._placePlayerAtVehicleExit(v);
        v.driverId = null;
        v.passengerIds = [];
        v.speed = 0;
        v.drifting = false;
        v.nitro = false;
      }
      this.player.vehicleId = null;
      this.player.seatRole = null;
      this.player.inRhino = false;
      ack?.({ ok: true, player: this._serializePlayer() });
      this._dispatch('room:state', this.getSnapshot());
      return;
    }

    if (event === 'vehicle:damage') {
      if (!this.player.alive || !this.player.vehicleId) return ack?.({ ok: false });
      const v = this.vehicles.get(this.player.vehicleId);
      if (!v || v.hp <= 0 || (payload?.vehicleId && payload.vehicleId !== v.id)) {
        return ack?.({ ok: false });
      }
      const dmg = Math.max(1, Math.min(45, Math.round(Number(payload?.damage) || 1)));
      v.hp = Math.max(0, Math.round(v.hp - dmg));
      const destroyed = v.hp <= 0;
      let ejectedPlayerId = null;
      if (destroyed) {
        this._placePlayerAtVehicleExit(v);
        v.driverId = null;
        v.passengerIds = [];
        v.y = 0;
        v.speed = 0;
        v.steer = 0;
        v.drifting = false;
        v.nitro = false;
        v.respawnAt = now + 8000;
        this.player.vehicleId = null;
        this.player.seatRole = null;
        this.player.inRhino = false;
        ejectedPlayerId = this.id;
      }
      this._dispatch('vehicle:damaged', {
        vehicleId: v.id,
        hp: v.hp,
        maxHp: v.maxHp,
        destroyed,
        ejectedPlayerId,
      });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, hp: v.hp, destroyed });
      return;
    }

    if (event === 'vehicle:update') {
      const v = this.vehicles.get(this.player.vehicleId);
      if (!v) return;
      const isHeli = v.model === 'maverick' || v.model === 'hunter';
      const isPlane = v.model === 'skimmer' || v.model === 'dodo';
      const isBoat = isBoatModel(v.model);
      const isAir = isHeli || isPlane;
      const isRhino = v.model === 'rhino' || String(v.id || '').startsWith('panzer-');
      const rawY = Number(payload.y);
      const radius = isBikeModel(v.model)
        ? 1.15
        : isRhino
          ? 2.5
          : v.model === 'hunter'
            ? 2.75
            : isHeli
              ? 2.4
              : isPlane
                ? 2.7
                : v.model === 'rancher'
                  ? 2.18
                  : 1.85;
      let safe;
      let nextY;
      if (isBoat) {
        safe = clampToNearestWater(payload.x, payload.z, 2.6);
        nextY = 0;
        v.submerged = false;
      } else if (isAir) {
        resolvedCheck: {
          safe = resolveOpenWorldCollision(payload.x, payload.z, radius, Number.isFinite(rawY) ? Math.max(-2.8, Math.min(140, rawY)) : 0);
          const inWater = isPointInWater(safe.x, safe.z);
          if (v.model === 'dodo' && inWater && (!Number.isFinite(rawY) || rawY < 0.35)) {
            nextY = Number.isFinite(rawY) ? Math.max(-2.8, Math.min(140, rawY)) : 0;
            v.submerged = Boolean(payload.submerged || nextY < -0.55);
          } else {
            nextY = Number.isFinite(rawY) ? Math.max(0, Math.min(140, rawY)) : 0;
            v.submerged = false;
          }
          break resolvedCheck;
        }
      } else {
        const provisionalY = Number.isFinite(rawY) ? Math.max(-2.8, Math.min(90, rawY)) : 0;
        safe = payload?.seaways
          ? resolveOpenWorldCollision(payload.x, payload.z, radius, provisionalY)
          : resolveLandVehicleCollision(payload.x, payload.z, radius, provisionalY);
        const inWater = isPointInWater(safe.x, safe.z);
        nextY = Number.isFinite(rawY)
          ? Math.max(inWater ? -2.8 : 0, Math.min(90, rawY))
          : 0;
        v.submerged = Boolean(payload.submerged || (inWater && nextY < -0.55));
      }
      if (payload?.fuel !== undefined) {
        const rawFuel = Number(payload.fuel);
        if (Number.isFinite(rawFuel)) {
          const clampedFuel = Math.max(0, Math.min(100, rawFuel));
          const curFuel = Number.isFinite(v.fuel) ? v.fuel : 100;
          if (clampedFuel <= curFuel + 0.5) {
            v.fuel = Math.min(curFuel, clampedFuel);
          }
        }
      }
      v.x = safe.x;
      v.y = nextY;
      v.z = safe.z;
      v.yaw = payload.yaw;
      v.speed = payload.speed;
      v.steer = payload.steer;
      v.drifting = Boolean(payload.drifting);
      v.nitro = Boolean(payload.nitro);
      this.player.x = v.x;
      this.player.y = v.y;
      this.player.z = v.z;
      this.player.yaw = v.yaw;
      this.player.inRhino = isRhino;
      this._checkPickups(now);
      return;
    }

    if (event === 'vip:refresh') {
      if (!this.player.alive) return ack?.({ ok: false, error: 'Cannot relax while downed.' });
      const kind = payload?.kind === 'bar' ? 'bar' : 'sofa';
      const ownsMalibu = this.player.ownedProperties?.has('prop-malibu');
      const cost = kind === 'bar' && !ownsMalibu ? 75 : 0;
      if (this.player.cash < cost) {
        return ack?.({ ok: false, error: `Need $${cost} for a VIP Tropical Mocktail.` });
      }
      this.player.cash -= cost;
      this.player.health = 100;
      if (kind === 'sofa') {
        this.player.armor = Math.max(this.player.armor || 0, 50);
      }
      writeSaveData({ cash: this.player.cash });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, kind, cost, hp: this.player.health, armor: this.player.armor, cash: this.player.cash });
      return;
    }

    if (event === 'vehicle:tow') {
      const v = this.vehicles.get(payload?.vehicleId);
      if (!v || v.hp <= 0 || v.driverId) return;
      const isBoat = isBoatModel(v.model);
      const isHeli = v.model === 'maverick' || v.model === 'hunter';
      const isPlane = v.model === 'skimmer' || v.model === 'dodo';
      if (isBoat || isHeli || isPlane) return;
      const nx = Number(payload?.x);
      const ny = Number(payload?.y);
      const nz = Number(payload?.z);
      const nyaw = Number(payload?.yaw);
      if (!Number.isFinite(nx) || !Number.isFinite(nz)) return;
      const distPlayer = Math.hypot((this.player.x || 0) - nx, (this.player.z || 0) - nz);
      if (distPlayer > 18) return;
      v.x = Math.max(OCEAN_BOUNDS.minX + 6, Math.min(OCEAN_BOUNDS.maxX - 6, nx));
      v.z = Math.max(OCEAN_BOUNDS.minZ + 6, Math.min(OCEAN_BOUNDS.maxZ - 6, nz));
      v.y = Number.isFinite(ny) ? Math.max(-3.0, Math.min(55, ny)) : v.y;
      if (Number.isFinite(nyaw)) v.yaw = nyaw;
      v.submerged = !isPointOnLand(v.x, v.z, 1.25);
      v.speed = 0;
      return;
    }

    if (event === 'vehicle:salvage') {
      const v = this.vehicles.get(payload?.vehicleId);
      if (!v) return ack?.({ ok: false, error: 'Vehicle not found.' });
      if (v.hp <= 0) return ack?.({ ok: false, error: 'Vehicle is wrecked and respawning.' });
      const isBoat = isBoatModel(v.model);
      const isHeli = v.model === 'maverick' || v.model === 'hunter';
      const isPlane = v.model === 'skimmer' || v.model === 'dodo';
      if (isBoat || isHeli || isPlane) {
        return ack?.({ ok: false, error: 'Only land cars and motorcycles can be salvaged.' });
      }
      const isInside = this.player.vehicleId === v.id;
      const dist = Math.hypot((this.player.x || 0) - (v.x || 0), (this.player.z || 0) - (v.z || 0));
      if (!isInside && dist > 18) {
        return ack?.({ ok: false, error: 'Move within 18m of the vehicle to salvage it.' });
      }
      const pulledByPlayer = Boolean(payload?.pulledByPlayer);
      const reqX = Number(payload?.x);
      const reqZ = Number(payload?.z);
      const usePulledSpot =
        pulledByPlayer &&
        Number.isFinite(reqX) &&
        Number.isFinite(reqZ) &&
        Math.hypot((this.player.x || 0) - reqX, (this.player.z || 0) - reqZ) <= 16 &&
        isPointOnLand(reqX, reqZ, 1.1);
      const dry = usePulledSpot ? { x: reqX, z: reqZ } : clampToNearestLand(v.x, v.z, 3.2);
      const fee = pulledByPlayer ? 0 : (v.y || 0) < -0.55 && this.player.cash >= 75 ? 75 : 0;
      this.player.cash = Math.max(0, this.player.cash - fee);
      v.x = dry.x;
      v.y = 0;
      v.z = dry.z;
      if (Number.isFinite(Number(payload?.yaw))) v.yaw = Number(payload.yaw);
      v.submerged = false;
      v.speed = 0;
      v.vx = 0;
      v.vz = 0;
      v.steer = 0;
      v.drifting = false;
      v.nitro = false;
      v.hp = Math.max(v.hp, 45);
      if (isInside) {
        this.player.x = v.x;
        this.player.y = 0;
        this.player.z = v.z;
      }
      writeSaveData({ cash: this.player.cash });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, fee, vehicle: this._serializeVehicle(v), cash: this.player.cash });
      return;
    }

    if (event === 'vehicle:customize') {
      if (!this.player.alive) {
        return ack?.({ ok: false, error: 'Cannot customize vehicle while downed.' });
      }
      if (!this.player.vehicleId) {
        return ack?.({ ok: false, error: 'Drive a vehicle to customize it at Solmar Customs.' });
      }
      const v = this.vehicles.get(this.player.vehicleId);
      if (!v) return ack?.({ ok: false, error: 'Vehicle not found.' });
      if (v.hp <= 0) return ack?.({ ok: false, error: 'Vehicle is wrecked and respawning.' });

      const upgradeId = typeof payload?.upgradeId === 'string' ? payload.upgradeId : '';
      const cost = VEHICLE_CUSTOMS_COSTS[upgradeId];
      if (!cost) return ack?.({ ok: false, error: 'Unknown vehicle upgrade.' });

      if (upgradeId === 'bulletproof_tires' && v.bulletproofTires) {
        return ack?.({ ok: false, error: 'Bulletproof tires already installed.' });
      }
      if (upgradeId === 'armor' && (v.maxHp || 100) >= 160 && v.hp >= v.maxHp) {
        return ack?.({ ok: false, error: 'Chassis armor already installed.' });
      }
      if (upgradeId === 'turbo' && v.turbo) {
        return ack?.({ ok: false, error: 'Twin-Turbo already installed.' });
      }
      if (this.player.cash < cost) {
        return ack?.({ ok: false, error: `Not enough cash! Need $${cost}.` });
      }

      this.player.cash -= cost;
      this.player.lastActivityAt = now;

      if (upgradeId === 'respray') {
        v.color =
          typeof payload?.color === 'string' && HEX_COLOR_RE.test(payload.color.trim())
            ? payload.color.trim()
            : (HEX_COLOR_RE.test(v.color || '') ? v.color : '#ff2a85');
        v.hp = v.maxHp;
      } else if (upgradeId === 'underglow') {
        v.neon =
          typeof payload?.neon === 'string' && HEX_COLOR_RE.test(payload.neon.trim())
            ? payload.neon.trim()
            : (HEX_COLOR_RE.test(v.neon || '') ? v.neon : '#00f0ff');
        v.customUnderglow = true;
      } else if (upgradeId === 'bulletproof_tires') {
        v.bulletproofTires = true;
      } else if (upgradeId === 'armor') {
        v.maxHp = Math.max(v.maxHp || 100, 160);
        v.hp = v.maxHp;
      } else if (upgradeId === 'turbo') {
        v.turbo = true;
      }

      this._saveVehicles(v.id);
      writeSaveData({ cash: this.player.cash });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({
        ok: true,
        upgradeId,
        cost,
        vehicle: this._serializeVehicle(v),
        cash: this.player.cash,
      });
      return;
    }

    if (event === 'vehicle:refuel') {
      if (!this.player.alive) {
        return ack?.({ ok: false, error: 'Cannot refuel while downed.' });
      }
      const targetVehId =
        typeof payload?.vehicleId === 'string' && payload.vehicleId
          ? payload.vehicleId
          : this.player.vehicleId;
      const v = targetVehId ? this.vehicles.get(targetVehId) : null;
      if (!v || v.hp <= 0) {
        return ack?.({ ok: false, error: 'No vehicle found to refuel.' });
      }
      if (this.player.vehicleId !== v.id && Math.hypot((this.player.x || 0) - v.x, (this.player.z || 0) - v.z) > 18) {
        return ack?.({ ok: false, error: 'Move closer to the vehicle to refuel it.' });
      }
      let station = null;
      if (typeof payload?.stationId === 'string' && payload.stationId) {
        station = GAS_STATIONS.find((s) => s.id === payload.stationId) || null;
        if (!station) return ack?.({ ok: false, error: 'Unknown gas station.' });
      } else {
        let bestDist = Infinity;
        for (const s of GAS_STATIONS) {
          const d = Math.min(
            Math.hypot(v.x - s.x, v.z - s.z),
            Math.hypot((this.player.x || 0) - s.x, (this.player.z || 0) - s.z)
          );
          if (d < bestDist) {
            bestDist = d;
            station = s;
          }
        }
      }
      const distToStation = station
        ? Math.min(
            Math.hypot(v.x - station.x, v.z - station.z),
            Math.hypot((this.player.x || 0) - station.x, (this.player.z || 0) - station.z)
          )
        : Infinity;
      if (!station || distToStation > 16) {
        return ack?.({ ok: false, error: 'Drive or stand within 16m of a gas station to refuel!' });
      }
      const currentFuel = Number.isFinite(v.fuel) ? v.fuel : 100;
      const missing = Math.max(0, 100 - currentFuel);
      if (missing < 2) {
        const msg = '⛽ Tank is already full!';
        this._dispatch('toast', msg);
        return ack?.({ ok: false, error: msg, message: msg });
      }
      const fuelType = v.fuelType || getVehicleSpec(v.model).fuelType || 'petrol';
      const cost = computeRefuelCost(fuelType, missing);
      if (this.player.cash < cost) {
        const msg = `Not enough cash! Need $${cost}.`;
        this._dispatch('shop:result', { ok: false, error: msg, message: msg });
        this._dispatch('toast', msg);
        return ack?.({ ok: false, error: msg, message: msg });
      }
      this.player.cash -= cost;
      v.fuel = 100;
      v.fuelType = fuelType;
      writeSaveData({ cash: this.player.cash });
      const refuelEvent = {
        vehicleId: v.id,
        fuel: 100,
        cost,
        fuelType,
        stationName: station.name,
        playerCash: this.player.cash,
      };
      this._dispatch('vehicle:refueled', refuelEvent);
      this._dispatch('toast', `⛽ Tank filled to 100% (-$${cost})`);
      this._dispatch('room:state', this.getSnapshot());
      ack?.({
        ok: true,
        ...refuelEvent,
        vehicle: this._serializeVehicle(v),
        player: this._serializePlayer(),
      });
      return;
    }

    if (event === 'dealership:buy') {
      if (!this.player.alive) {
        return ack?.({ ok: false, error: 'Cannot buy vehicles while downed.' });
      }
      const model = String(payload?.model || '').toLowerCase();
      const spec = DEALERSHIP_BY_MODEL.get(model);
      if (!spec) {
        const msg = 'Vehicle model is not available at the dealership.';
        this._dispatch('dealership:result', { ok: false, error: msg, message: msg });
        return ack?.({ ok: false, error: msg, message: msg });
      }
      const dealership =
        CAR_DEALERSHIPS.find((d) => d.id === payload?.dealershipId) || CAR_DEALERSHIPS[0];
      if (!dealership) {
        return ack?.({ ok: false, error: 'Dealership unavailable.' });
      }
      if (this.player.cash < spec.price) {
        const msg = `Need $${spec.price} to buy ${spec.name}.`;
        this._dispatch('dealership:result', { ok: false, error: msg, message: msg });
        return ack?.({ ok: false, error: msg, message: msg });
      }
      this.player.cash -= spec.price;
      const chosenColor =
        typeof payload?.color === 'string' && HEX_COLOR_RE.test(payload.color.trim())
          ? payload.color.trim()
          : spec.defaultColor || spec.color || '#ff2a85';
      let vehId = `bought-${model}-${now.toString(36)}`;
      if (this.vehicles.has(vehId)) {
        vehId = `${vehId}-${Math.random().toString(36).slice(2, 5)}`;
      }
      const maxHp = getVehicleMaxHp(model, 100);
      const veh = {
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
        drifting: false,
        nitro: false,
        driverId: null,
        passengerIds: [],
        ownedBy: this.id,
        boughtAt: now,
      };
      this.vehicles.set(veh.id, veh);
      const boughtList = [];
      for (const bv of this.vehicles.values()) {
        if (String(bv.id).startsWith('bought-') && bv.id !== veh.id) boughtList.push(bv);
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
            this.vehicles.delete(oldVeh.id);
            totalBought -= 1;
          }
        }
      }
      this._saveVehicles(veh.id);
      writeSaveData({ cash: this.player.cash });
      const serialized = this._serializeVehicle(veh);
      this._dispatch('vehicle:spawned', { vehicle: serialized });
      this._dispatch('dealership:result', {
        ok: true,
        vehicle: serialized,
        cash: this.player.cash,
        dealershipName: dealership.name,
      });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({
        ok: true,
        vehicle: serialized,
        cash: this.player.cash,
        dealershipName: dealership.name,
        player: this._serializePlayer(),
      });
      return;
    }

    if (event === 'combat:fire') {
      const weaponId = payload?.weapon || this.player.weapon;
      const stats = WEAPON_STATS[weaponId];
      if (!stats) return ack?.({ ok: false, error: 'Invalid weapon.' });
      if (!this._canUseWeapon(weaponId)) {
        return ack?.({ ok: false, error: 'Buy this weapon at Gulf Outfitters [B] first!' });
      }
      let hit = false;
      let killed = false;
      let vehicleHit = null;

      const applyPoliceDamage = (copId, dmgAmount) => {
        const cop = this.police.get(copId);
        if (!cop || !cop.alive) return;
        cop.hp = Math.max(0, cop.hp - dmgAmount);
        this._applyCrimeHeat({ deltaHeat: 2, minStars: 2 });
        hit = true;
        if (cop.hp <= 0) {
          cop.alive = false;
          cop.sirenOn = false;
          cop.chasingId = null;
          cop.respawnAt = now + (cop.kind === 'boat' ? 20000 : 14000);
          this.player.cash += cop.kind === 'boat' ? 20 : 5;
          this.player.kills += 1;
          this._applyCrimeHeat({ deltaHeat: 4, minStars: 2 });
          killed = true;
          this._dispatch('combat:kill', {
            id: `kill-${now}-${cop.id}`,
            killerId: this.id,
            killerName: this.player.nickname,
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
            ts: now,
          });
        }
      };

      const damagedCops = new Set();
      if (payload?.policeTargetId) {
        damagedCops.add(payload.policeTargetId);
        const kind = this.police.get(payload.policeTargetId)?.kind;
        const head = payload.headshot && stats.id !== 'fists' && (kind === 'officer' || kind === 'swat');
        applyPoliceDamage(payload.policeTargetId, head ? stats.damage * 2 : stats.damage);
      }
      if (stats.explosive && Array.isArray(payload?.splashPoliceIds)) {
        for (const spId of payload.splashPoliceIds) {
          if (damagedCops.has(spId)) continue;
          damagedCops.add(spId);
          applyPoliceDamage(spId, stats.damage);
        }
      }
      if (!payload?.policeTargetId && payload?.vehicleTargetId) {
        const v = this.vehicles.get(payload.vehicleTargetId);
        if (v && v.hp > 0) {
          const isRhinoTarget = v.model === 'rhino' || String(v.id || '').startsWith('panzer-');
          if (!isRhinoTarget || stats.explosive) {
            v.hp = Math.max(0, v.hp - stats.damage);
            hit = true;
            const destroyed = v.hp <= 0;
            if (destroyed) {
              let ejectedPlayerId = null;
              if (this.player.vehicleId === v.id) {
                this._placePlayerAtVehicleExit(v);
                this.player.vehicleId = null;
                this.player.seatRole = null;
                this.player.inRhino = false;
                ejectedPlayerId = this.id;
              }
              v.driverId = null;
              v.passengerIds = [];
              v.y = 0;
              v.speed = 0;
              v.drifting = false;
              v.nitro = false;
              v.respawnAt = now + 8000;
              this._applyCrimeHeat({ deltaHeat: 2, minStars: 1 });
              vehicleHit = { vehicleId: v.id, hp: v.hp, maxHp: v.maxHp, destroyed, ejectedPlayerId };
            } else {
              vehicleHit = { vehicleId: v.id, hp: v.hp, maxHp: v.maxHp, destroyed, ejectedPlayerId: null };
            }
            this._dispatch('vehicle:damaged', vehicleHit);
          }
        }
      }
      ack?.({ ok: true, hit, killed, vehicleHit });
      this._dispatch('room:state', this.getSnapshot());
      return;
    }

    if (event === 'combat:selfDamage') {
      if (!this.player.alive) return ack?.({ ok: false });
      const activeVeh = this.player.vehicleId ? this.vehicles.get(this.player.vehicleId) : null;
      const inBulletproofRhino = Boolean(
        this.player.inRhino ||
        activeVeh?.model === 'rhino' ||
        String(this.player.vehicleId || '').startsWith('panzer-')
      );
      if (inBulletproofRhino) return ack?.({ ok: true, absorbed: true });
      if (payload?.arrest) {
        this._eliminatePlayer({ idPrefix: 'busted', killerId: 'npc-hostile', killerName: 'SPD', weaponName: 'Arrested', busted: true });
        this._dispatch('room:state', this.getSnapshot());
        return ack?.({ ok: true, health: this.player.health, armor: this.player.armor });
      }

      const maxDmg = payload?.explosive ? 100 : 35;
      const rawDmg = Math.max(1, Math.min(maxDmg, Math.round(Number(payload?.damage) || 7)));
      let rem = rawDmg;
      if (this.player.armor > 0) {
        const abs = Math.min(this.player.armor, rem);
        this.player.armor -= abs;
        rem -= abs;
      }
      this.player.health = Math.max(0, this.player.health - rem);
      this._dispatch('combat:hit', { victimId: this.id, damage: rawDmg });

      if (this.player.health <= 0) {
        this._eliminatePlayer({
          idPrefix: 'ko',
          killerId: 'npc-hostile',
          killerName: String(payload?.source || 'Angry Driver').slice(0, 32),
          weaponName: 'Knocked Out',
          busted: false,
        });
      }

      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, health: this.player.health, armor: this.player.armor });
      return;
    }

    if (event === 'world:payNSpray') {
      const hadHeat = this.player.wantedStars > 0;
      const freeSunshine = this.player.ownedProperties.has('prop-sunshine');
      const cost = freeSunshine ? 0 : hadHeat ? PAY_N_SPRAY.cost : 150;
      this.player.cash = Math.max(0, this.player.cash - cost);
      this.player.wantedStars = 0;
      this.player.crimeHeat = 0;
      this.player.lastCrimeAt = 0;
      this.player.health = Math.min(100, this.player.health + 35);
      if (this.player.vehicleId) {
        const v = this.vehicles.get(this.player.vehicleId);
        if (v) {
          const style = RESPRAY_COLORS[Math.floor(Math.random() * RESPRAY_COLORS.length)];
          v.color = style.color;
          v.neon = style.neon;
          v.hp = v.maxHp;
          v.fuel = 100;
        }
      }
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, clearedHeat: hadHeat, freeSunshine, player: this._serializePlayer() });
      return;
    }

    if (event === 'story:reward') {
      const id = String(payload?.chapterId || '').slice(0, 48);
      const isSideJob = id.startsWith('sidejob-') || id.startsWith('payphone-hit-') || id.startsWith('rampage-') || id.startsWith('race-');
      const isEmpire = id.startsWith('empire-income-');
      const isBonus = id.startsWith('combo-') || id.startsWith('vcpd-air1-');
      const isSideActivity =
        id.startsWith('pkg-') ||
        id.startsWith('stunt-') ||
        id.startsWith('egg-') ||
        isSideJob ||
        isEmpire ||
        isBonus;
      const maxCap = id.startsWith('pkg-')
        ? 10
        : id.startsWith('stunt-')
          ? 15
          : isBonus
            ? 250
            : isEmpire
              ? 600
              : isSideJob
                ? 600
                : 25000;
      const safeCash = Math.max(0, Math.min(maxCap, Math.round(Number(payload?.rewardCash) || 0)));
      if (id && safeCash > 0 && !this.player.completedChapters.has(id)) {
        this.player.completedChapters.add(id);
        this.player.cash += safeCash;
        if (!isSideActivity) {
          let storyCount = 0;
          for (const cid of this.player.completedChapters) {
            if (
              !cid.startsWith('pkg-') &&
              !cid.startsWith('stunt-') &&
              !cid.startsWith('egg-') &&
              !cid.startsWith('sidejob-') &&
              !cid.startsWith('payphone-hit-') &&
              !cid.startsWith('rampage-') &&
              !cid.startsWith('race-') &&
              !cid.startsWith('combo-') &&
              !cid.startsWith('vcpd-air1-') &&
              !cid.startsWith('empire-income-')
            ) {
              storyCount += 1;
            }
          }
          this.player.storyChapter = Math.max(this.player.storyChapter, storyCount);
        }
        writeSaveData({
          cash: this.player.cash,
          storyIndex: this.player.storyChapter,
          kills: this.player.kills,
          deaths: this.player.deaths,
          ownedProperties: persistOwnedProperties(this.player.ownedProperties),
        });
      }
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, player: this._serializePlayer() });
      return;
    }

    if (event === 'story:payEntry') {
      const chapterId = typeof payload?.chapterId === 'string' ? payload.chapterId.slice(0, 64) : '';
      if (chapterId && chapterId.startsWith('ch-') && this.player.completedChapters?.has(chapterId)) {
        return ack?.({ ok: false, error: 'Mission already completed! Replay is locked.' });
      }
      const entryCost = Math.max(0, Math.min(5000, Math.round(Number(payload?.entryCost) || 0)));
      if (entryCost === 0) {
        return ack?.({ ok: true, paid: 0, cash: this.player.cash });
      }
      if (this.player.cash < entryCost) {
        const label = chapterId.startsWith('race-') ? 'race entry' : 'mission buy-in';
        return ack?.({ ok: false, error: `Need $${entryCost} cash for ${label}!` });
      }
      this.player.cash -= entryCost;
      writeSaveData({ cash: this.player.cash });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, paid: entryCost, cash: this.player.cash });
      return;
    }

    if (event === 'casino:bet') {
      const res = resolveCasinoBet(this.player, payload);
      if (!res.ok) return ack?.(res);
      writeSaveData({ cash: this.player.cash });
      this._dispatch('room:state', this.getSnapshot());
      ack?.(res);
      return;
    }

    if (event === 'story:heat') {
      this._applyCrimeHeat(payload);
      this._dispatch('room:state', this.getSnapshot());
      return;
    }

    if (event === 'shop:buy') {
      const itemId = payload?.itemId;
      const weaponItem = WEAPON_SHOP_ITEMS[itemId];
      if (weaponItem) {
        if (!(this.player.ownedWeapons instanceof Set)) {
          this.player.ownedWeapons = new Set(
            Array.isArray(this.player.ownedWeapons) ? this.player.ownedWeapons : ['fists']
          );
        }
        if (this.player.ownedWeapons.has(weaponItem.weaponId)) {
          return ack?.({ ok: false, error: 'Weapon already owned.' });
        }
        if (this.player.cash < weaponItem.cost) {
          return ack?.({ ok: false, error: `Need $${weaponItem.cost}.` });
        }
        this.player.cash -= weaponItem.cost;
        this.player.ownedWeapons.add(weaponItem.weaponId);
        this.player.weapon = weaponItem.weaponId;
        const ownedArr = persistOwnedWeapons(this.player.ownedWeapons);
        writeSaveData({ cash: this.player.cash, ownedWeapons: ownedArr });
        this._dispatch('room:state', this.getSnapshot());
        ack?.({
          ok: true,
          weaponUnlocked: weaponItem.weaponId,
          item: weaponItem,
          player: this._serializePlayer(),
        });
        return;
      }

      const outfitItem = OUTFIT_SHOP_ITEMS[itemId];
      if (outfitItem) {
        if (!(this.player.ownedOutfits instanceof Set)) {
          this.player.ownedOutfits = new Set(
            Array.isArray(this.player.ownedOutfits) ? this.player.ownedOutfits : ['tommy-hawaiian']
          );
        }
        if (this.player.ownedOutfits.has(outfitItem.outfitId)) {
          return ack?.({ ok: false, error: 'Outfit already owned.' });
        }
        if (this.player.cash < outfitItem.cost) {
          return ack?.({ ok: false, error: `Need $${outfitItem.cost}.` });
        }
        this.player.cash -= outfitItem.cost;
        this.player.ownedOutfits.add(outfitItem.outfitId);
        this.player.outfit = outfitItem.outfitId;
        const ownedArr = persistOwnedOutfits(this.player.ownedOutfits);
        writeSaveData({ cash: this.player.cash, outfit: outfitItem.outfitId, ownedOutfits: ownedArr });
        this._dispatch('room:state', this.getSnapshot());
        ack?.({
          ok: true,
          outfitUnlocked: outfitItem.outfitId,
          item: outfitItem,
          player: this._serializePlayer(),
        });
        return;
      }

      const hairItem = HAIR_SHOP_ITEMS[itemId];
      if (hairItem) {
        if (!(this.player.ownedHairStyles instanceof Set)) {
          this.player.ownedHairStyles = new Set(
            Array.isArray(this.player.ownedHairStyles) ? this.player.ownedHairStyles : ['pompadour']
          );
        }
        if (this.player.ownedHairStyles.has(hairItem.hairStyle)) {
          return ack?.({ ok: false, error: 'Hairstyle already owned.' });
        }
        if (this.player.cash < hairItem.cost) {
          return ack?.({ ok: false, error: `Need $${hairItem.cost}.` });
        }
        this.player.cash -= hairItem.cost;
        this.player.ownedHairStyles.add(hairItem.hairStyle);
        this.player.hairStyle = hairItem.hairStyle;
        writeSaveData({
          cash: this.player.cash,
          hairStyle: hairItem.hairStyle,
          ownedHairStyles: Array.from(this.player.ownedHairStyles),
        });
        this._dispatch('room:state', this.getSnapshot());
        ack?.({
          ok: true,
          hairStyleUnlocked: hairItem.hairStyle,
          item: hairItem,
          player: this._serializePlayer(),
        });
        return;
      }

      const hairColorItem = HAIR_COLOR_SHOP_ITEMS[itemId];
      if (hairColorItem) {
        const nextHex = hairColorItem.hairColor.toLowerCase();
        if (String(this.player.hairColor || '').toLowerCase() === nextHex) {
          return ack?.({ ok: false, error: 'Hair color already equipped.' });
        }
        if (this.player.cash < hairColorItem.cost) {
          return ack?.({ ok: false, error: `Need $${hairColorItem.cost}.` });
        }
        this.player.cash -= hairColorItem.cost;
        this.player.hairColor = nextHex;
        writeSaveData({ cash: this.player.cash, hairColor: nextHex });
        this._dispatch('room:state', this.getSnapshot());
        ack?.({
          ok: true,
          hairColorApplied: nextHex,
          item: hairColorItem,
          player: this._serializePlayer(),
        });
        return;
      }

      const accItem = ACCESSORY_SHOP_ITEMS[itemId];
      if (accItem) {
        if (!(this.player.ownedAccessories instanceof Set)) {
          this.player.ownedAccessories = new Set(
            Array.isArray(this.player.ownedAccessories) ? this.player.ownedAccessories : ['aviators', 'none']
          );
        }
        if (this.player.ownedAccessories.has(accItem.accessoryId)) {
          return ack?.({ ok: false, error: 'Accessory already owned.' });
        }
        if (this.player.cash < accItem.cost) {
          return ack?.({ ok: false, error: `Need $${accItem.cost}.` });
        }
        this.player.cash -= accItem.cost;
        this.player.ownedAccessories.add(accItem.accessoryId);
        this.player.accessory = accItem.accessoryId;
        writeSaveData({
          cash: this.player.cash,
          accessory: accItem.accessoryId,
          ownedAccessories: Array.from(this.player.ownedAccessories),
        });
        this._dispatch('room:state', this.getSnapshot());
        ack?.({
          ok: true,
          accessoryUnlocked: accItem.accessoryId,
          item: accItem,
          player: this._serializePlayer(),
        });
        return;
      }

      const perkItem = PERK_SHOP_ITEMS[itemId];
      if (perkItem) {
        if (!(this.player.ownedPerks instanceof Set)) {
          this.player.ownedPerks = new Set(
            Array.isArray(this.player.ownedPerks) ? this.player.ownedPerks : []
          );
        }
        if (this.player.ownedPerks.has(perkItem.perkId)) {
          return ack?.({ ok: false, error: 'Perk already owned.' });
        }
        if (this.player.cash < perkItem.cost) {
          return ack?.({ ok: false, error: `Need $${perkItem.cost}.` });
        }
        this.player.cash -= perkItem.cost;
        this.player.ownedPerks.add(perkItem.perkId);
        const ownedArr = persistOwnedPerks(this.player.ownedPerks);
        writeSaveData({ cash: this.player.cash, ownedPerks: ownedArr });
        this._dispatch('room:state', this.getSnapshot());
        ack?.({
          ok: true,
          perkUnlocked: perkItem.perkId,
          item: perkItem,
          player: this._serializePlayer(),
        });
        return;
      }

      const item = TACTICAL_SHOP_ITEMS[itemId] || SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) return ack?.({ ok: false, error: 'Unknown item.' });
      if (item.id === 'jerrycan') {
        if (this.player.cash < item.cost) {
          const msg = `Need $${item.cost}.`;
          this._dispatch('shop:result', { ok: false, itemId: 'jerrycan', error: msg, message: msg });
          return ack?.({ ok: false, error: msg, message: msg });
        }
        let targetVeh = this.player.vehicleId ? this.vehicles.get(this.player.vehicleId) : null;
        if (!targetVeh || targetVeh.hp <= 0) {
          targetVeh = null;
          let bestDist = 14;
          for (const cand of this.vehicles.values()) {
            if (cand.hp <= 0) continue;
            const d = Math.hypot((cand.x || 0) - (this.player.x || 0), (cand.z || 0) - (this.player.z || 0));
            if (d <= bestDist) {
              bestDist = d;
              targetVeh = cand;
            }
          }
        }
        if (!targetVeh) {
          const msg = 'Stand near or sit in a vehicle to pour Jerrycan!';
          this._dispatch('shop:result', { ok: false, itemId: 'jerrycan', error: msg, message: msg });
          return ack?.({ ok: false, error: msg, message: msg });
        }
        this.player.cash -= item.cost;
        targetVeh.fuel = Math.min(100, Math.round(((targetVeh.fuel ?? 100) + 45) * 10) / 10);
        writeSaveData({ cash: this.player.cash });
        const refuelEvent = {
          vehicleId: targetVeh.id,
          fuel: targetVeh.fuel,
          cost: item.cost,
          jerrycan: true,
          playerCash: this.player.cash,
        };
        const shopResult = {
          ok: true,
          itemId: 'jerrycan',
          cash: this.player.cash,
          message: '⛽ Poured 20L Jerrycan (+45% Fuel)!',
        };
        this._dispatch('vehicle:refueled', refuelEvent);
        this._dispatch('shop:result', shopResult);
        this._dispatch('room:state', this.getSnapshot());
        ack?.({
          ...shopResult,
          item,
          vehicle: this._serializeVehicle(targetVeh),
          player: this._serializePlayer(),
        });
        return;
      }
      if (this.player.cash < item.cost) return ack?.({ ok: false, error: `Need $${item.cost}.` });
      if (item.id === 'armor' && this.player.armor >= 100) return ack?.({ ok: false, error: 'Armor already full.' });
      if (item.id === 'heavy_armor' && this.player.armor >= 150) return ack?.({ ok: false, error: 'Heavy armor already full.' });
      if (item.id === 'medkit' && this.player.health >= 100) return ack?.({ ok: false, error: 'Health already full.' });
      if (item.id === 'bribe' && this.player.wantedStars <= 0) return ack?.({ ok: false, error: 'No Wanted Stars.' });

      this.player.cash -= item.cost;
      if (item.id === 'armor') this.player.armor = Math.max(this.player.armor, 100);
      else if (item.id === 'heavy_armor') this.player.armor = 150;
      else if (item.id === 'medkit') this.player.health = 100;
      else if (item.id === 'bribe') {
        this.player.wantedStars = 0;
        this.player.crimeHeat = 0;
        this.player.lastCrimeAt = 0;
      }
      writeSaveData({ cash: this.player.cash });
      this._dispatch('room:state', this.getSnapshot());
      if (item.id === 'energy_drink') {
        ack?.({ ok: true, buff: 'energy_drink', durationSec: 30, item, player: this._serializePlayer() });
        return;
      }
      if (item.id === 'bodyguard_pager') {
        ack?.({ ok: true, summonBodyguard: true, durationSec: 90, item, player: this._serializePlayer() });
        return;
      }
      ack?.({ ok: true, item, player: this._serializePlayer() });
      return;
    }

    if (event === 'shop:buyProperty') {
      const prop = PROPERTIES.find((p) => p.id === payload?.propId);
      if (!prop) return ack?.({ ok: false, error: 'Unknown property.' });
      if (this.player.ownedProperties.has(prop.id)) {
        return ack?.({ ok: false, error: 'You already own this property.' });
      }
      if (this.player.cash < prop.cost) {
        return ack?.({ ok: false, error: `Need $${prop.cost}.` });
      }
      this.player.cash -= prop.cost;
      this.player.ownedProperties.add(prop.id);
      const ownedArr = persistOwnedProperties(this.player.ownedProperties);
      writeSaveData({
        cash: this.player.cash,
        ownedProperties: ownedArr,
      });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, property: prop, ownedProperties: ownedArr, player: this._serializePlayer() });
      return;
    }

    if (event === 'shop:buyVipVehicle') {
      const vip = VIP_DELIVERIES.find((v) => v.id === payload?.vipId);
      if (!vip) return ack?.({ ok: false, error: 'Unknown VIP vehicle.' });
      if (this.player.cash < vip.cost) {
        return ack?.({ ok: false, error: `Need $${vip.cost}.` });
      }
      this.player.cash -= vip.cost;
      const yaw = Number.isFinite(this.player.yaw) ? this.player.yaw : 0;
      const rawX = this.player.x + Math.sin(yaw) * 6.0;
      const rawZ = this.player.z + Math.cos(yaw) * 6.0;
      const isBoat = isBoatModel(vip.model);
      const isRhino = vip.model === 'rhino';
      const isHeli = vip.model === 'maverick' || vip.model === 'hunter';
      const isPlane = vip.model === 'skimmer' || vip.model === 'dodo';
      const radius = isBikeModel(vip.model) ? 1.15 : isRhino ? 2.5 : isHeli ? 2.4 : isPlane ? 2.6 : 1.9;
      const pos = isBoat
        ? clampToNearestWater(rawX, rawZ, 2.6)
        : resolveCircleWorldCollision(rawX, rawZ, radius);
      const maxHp = getVehicleMaxHp(vip.model, isRhino ? 500 : 100);
      const veh = {
        id: `vip-${vip.model}-${now}`,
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
        fuelType: getVehicleSpec(vip.model).fuelType,
        submerged: false,
        respawnAt: 0,
        speed: 0,
        steer: 0,
        drifting: false,
        nitro: false,
        driverId: null,
        passengerIds: [],
      };
      this.vehicles.set(veh.id, veh);
      this._saveVehicles(veh.id);
      writeSaveData({ cash: this.player.cash });
      this._dispatch('room:state', this.getSnapshot());
      ack?.({ ok: true, vip, vehicle: { ...veh }, player: this._serializePlayer() });
      return;
    }

    if (event === 'chat:send') {
      const text = String(payload?.text || '').trim().slice(0, 160);
      if (!text) return ack?.({ ok: false });
      if (text.startsWith('/')) {
        const cmd = text.split(' ')[0].toLowerCase();
        if (cmd === '/help') {
          this._dispatch('chat:system', {
            id: `sys-${now}`,
            text: 'Commands: /help, /unstuck (safe teleport on foot), /players, /clear',
            ts: now,
          });
          return ack?.({ ok: true, command: '/help' });
        }
        if (cmd === '/players') {
          this._dispatch('chat:system', {
            id: `sys-${now}`,
            text: `Active players (1/1): ${this.player.nickname} [Solo]`,
            ts: now,
          });
          return ack?.({ ok: true, command: '/players' });
        }
        if (cmd === '/unstuck') {
          if (!this.player.alive || this.player.vehicleId) {
            this._dispatch('chat:system', {
              id: `sys-${now}`,
              text: this.player.vehicleId ? 'Exit your vehicle before using /unstuck.' : 'Cannot use /unstuck while downed.',
              ts: now,
            });
            return ack?.({ ok: false });
          }
          const safeSpawn = SAFE_SPAWNS[0];
          this.player.x = safeSpawn.x;
          this.player.y = safeSpawn.y;
          this.player.z = safeSpawn.z;
          this.player.yaw = safeSpawn.yaw;
          this._dispatch('player:respawned', { player: this._serializePlayer() });
          this._dispatch('room:state', this.getSnapshot());
          this._dispatch('chat:system', { id: `sys-${now}`, text: `Teleported to Ocean View Hotel safe spawn (${safeSpawn.x}, ${safeSpawn.z}).`, ts: now });
          return ack?.({ ok: true, command: '/unstuck' });
        }
        if (cmd === '/clear') {
          this._dispatch('chat:system', { id: `sys-${now}`, text: 'Chat history cleared.', ts: now, clear: true });
          return ack?.({ ok: true, command: '/clear' });
        }
        this._dispatch('chat:system', { id: `sys-${now}`, text: `Unknown command "${cmd}". Type /help for available commands.`, ts: now });
        return ack?.({ ok: false });
      }
      this._dispatch('chat:message', {
        id: `msg-${now}`,
        senderId: this.id,
        senderName: this.player.nickname,
        isHost: true,
        text,
        ts: now,
      });
      ack?.({ ok: true });
      return;
    }

    if (event === 'room:leave') {
      this.destroy();
      ack?.({ ok: true });
    }
  }

  _checkPickups(now) {
    for (const pk of this.pickups.values()) {
      if (!pk.active) continue;
      if (Math.hypot(this.player.x - pk.x, this.player.z - pk.z) > 2.5) continue;
      if (pk.type === 'health' && this.player.health < 100) {
        this.player.health = Math.min(100, this.player.health + pk.value);
        pk.active = false;
        pk.respawnAt = now + 22000;
      } else if (pk.type === 'armor' && this.player.armor < 100) {
        this.player.armor = Math.min(100, this.player.armor + pk.value);
        pk.active = false;
        pk.respawnAt = now + 22000;
      } else if (pk.type === 'cash') {
        this.player.cash += pk.value;
        pk.active = false;
        pk.respawnAt = now + 60000;
      } else if (pk.type === 'bribe' && this.player.wantedStars > 0) {
        this.player.wantedStars = Math.max(0, this.player.wantedStars - 1);
        if (this.player.wantedStars === 0) this.player.crimeHeat = 0;
        pk.active = false;
        pk.respawnAt = now + 35000;
      } else if (pk.type === 'outfit') {
        const curIdx = VALID_OUTFIT_CYCLE.indexOf(this.player.outfit);
        const nextOutfit = VALID_OUTFIT_CYCLE[(curIdx + 1) % VALID_OUTFIT_CYCLE.length];
        this.player.outfit = nextOutfit;
        writeSaveData({ outfit: nextOutfit });
        pk.active = false;
        pk.respawnAt = now + 12000;
      } else if (pk.type === 'weapon') {
        const wId = pk.weapon || pk.weaponId;
        if (wId && WEAPON_STATS[wId]) {
          if (!(this.player.ownedWeapons instanceof Set)) {
            this.player.ownedWeapons = new Set(['fists']);
          }
          this.player.ownedWeapons.add(wId);
          const ownedArr = persistOwnedWeapons(this.player.ownedWeapons);
          writeSaveData({ ownedWeapons: ownedArr });
          pk.active = false;
          pk.respawnAt = now + 22000;
        }
      }
    }
  }

  _tick() {
    if (this.paused) {
      this.lastTick = Date.now();
      return;
    }
    const now = Date.now();
    const dt = Math.max(0.016, Math.min(0.12, (now - this.lastTick) / 1000));
    this.lastTick = now;

    for (const pk of this.pickups.values()) {
      if (!pk.active && now >= pk.respawnAt) pk.active = true;
    }
    for (const v of this.vehicles.values()) {
      if (v.hp <= 0 && v.respawnAt > 0 && now >= v.respawnAt) {
        v.x = v.homeX;
        v.y = 0;
        v.z = v.homeZ;
        v.yaw = v.homeYaw;
        v.maxHp = getVehicleMaxHp(v.model, v.maxHp);
        v.hp = v.maxHp;
        v.fuel = 100;
        v.submerged = false;
        v.speed = 0;
        v.driverId = null;
        v.passengerIds = [];
        v.respawnAt = 0;
      }
    }

    if (this.player.alive && this.player.wantedStars > 0 && now - this.player.lastCrimeAt >= 28000) {
      this.player.wantedStars = Math.max(0, this.player.wantedStars - 1);
      if (this.player.wantedStars === 0) this.player.crimeHeat = 0;
      this.player.lastCrimeAt = this.player.wantedStars > 0 ? now : 0;
    }

    const playerInWater = isPointInWater(this.player.x, this.player.z, 0.25);

    for (const cop of this.police.values()) {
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
        const dx = this.player.x - cop.x;
        const dz = this.player.z - cop.z;
        const dist = Math.hypot(dx, dz) || 1;
        const boatActive = this.player.alive && this.player.wantedStars > 0 && (playerInWater || dist <= 115);

        if (boatActive) {
          cop.sirenOn = true;
          cop.chasingId = this.id;
          const starBoost = Math.max(0, Math.min(5, this.player.wantedStars) - 1);
          const pursuitSpeed = 17.5 + starBoost * 1.4;
          if (dist > 16) {
            stepPoliceOnWater(cop, this.player.x, this.player.z, pursuitSpeed, dt);
          } else {
            cop.yaw = Math.atan2(dx, dz);
          }
          if (copCanSee(cop, 1.15, this.player, 48)) {
            this.player.lastCrimeAt = Math.max(this.player.lastCrimeAt, now - 16000);
          }

          if (dist <= 44 && (this.player.wantedStars >= 2 || dist <= 22) && now - cop.lastAttackAt >= 2200 && copCanSee(cop, 1.15, this.player, 44)) {
            cop.lastAttackAt = now;
            const activeVeh = this.player.vehicleId ? this.vehicles.get(this.player.vehicleId) : null;
            const inBulletproofRhino = Boolean(
              this.player.inRhino ||
              activeVeh?.model === 'rhino' ||
              String(this.player.vehicleId || '').startsWith('panzer-')
            );
            if (inBulletproofRhino) {
              this._dispatch('combat:shot', {
                shooterId: cop.id,
                weapon: 'smg',
                origin: { x: cop.x, y: 1.15, z: cop.z },
                hitPoint: { x: this.player.x, y: (this.player.y || 0) + 1.4, z: this.player.z },
              });
            } else if (now >= this.player.spawnShieldUntil) {
              const hitChance = computeCopHitChance(cop, this.player);
              if (Math.random() <= hitChance) {
                let rem = 6;
                if (this.player.armor > 0) {
                  const abs = Math.min(this.player.armor, rem);
                  this.player.armor -= abs;
                  rem -= abs;
                }
                this.player.health = Math.max(0, this.player.health - rem);
                this._dispatch('combat:shot', {
                  shooterId: cop.id,
                  weapon: 'smg',
                  origin: { x: cop.x, y: 1.15, z: cop.z },
                  hitPoint: { x: this.player.x, y: (this.player.y || 0) + 1.2, z: this.player.z },
                });
                this._dispatch('combat:hit', { victimId: this.id, damage: rem });

                if (this.player.health <= 0) {
                  this._eliminatePlayer({
                    idPrefix: 'busted',
                    killerId: cop.id,
                    killerName: 'SPD Barracuda Boat',
                    weaponName: 'Arrested',
                    busted: true,
                  });
                }
              } else {
                this._dispatch('combat:shot', {
                  shooterId: cop.id,
                  weapon: 'smg',
                  origin: { x: cop.x, y: 1.15, z: cop.z },
                  hitPoint: computeMissHitPoint(this.player),
                });
              }
            }
          }
        } else {
          cop.sirenOn = false;
          cop.chasingId = null;
          const route = cop.patrolRoute;
          const goal = route[cop.patrolIndex % route.length];
          const pdx = goal.x - cop.x;
          const pdz = goal.z - cop.z;
          const pd = Math.hypot(pdx, pdz);
          if (pd < 4.5) {
            cop.patrolIndex = (cop.patrolIndex + 1) % route.length;
          } else {
            stepPoliceOnWater(cop, goal.x, goal.z, 10.5, dt);
          }
        }
        continue;
      }

      const swatActive = cop.kind !== 'swat' || this.player.wantedStars >= 3;
      if (this.player.alive && this.player.wantedStars > 0 && swatActive) {
        cop.sirenOn = true;
        cop.chasingId = this.id;
        const dx = this.player.x - cop.x;
        const dz = this.player.z - cop.z;
        const dist = Math.hypot(dx, dz) || 1;

        const starBoost = Math.max(0, Math.min(5, this.player.wantedStars) - 1) * 1.4;
        const baseSpeed = cop.kind === 'swat' ? 15.5 : cop.kind === 'cruiser' ? 13.5 : 6.6;
        const pursuitSpeed = baseSpeed + (cop.kind === 'officer' ? starBoost * 0.45 : starBoost);
        const stopDist = cop.kind === 'officer' ? 10 : 12;
        if (dist > stopDist) {
          stepPoliceOnLand(cop, this.player.x, this.player.z, pursuitSpeed, dt);
        } else {
          cop.yaw = Math.atan2(dx, dz);
        }
        if (copCanSee(cop, 1.45, this.player, 42)) {
          this.player.lastCrimeAt = Math.max(this.player.lastCrimeAt, now - 16000);
        }

        const fireCooldown = cop.kind === 'swat' ? 1550 : 2100;
        if (dist <= 30 && (this.player.wantedStars >= 2 || dist < 13) && now - cop.lastAttackAt >= fireCooldown && copCanSee(cop, 1.45, this.player, 30)) {
          cop.lastAttackAt = now;
          const activeVeh = this.player.vehicleId ? this.vehicles.get(this.player.vehicleId) : null;
          const inBulletproofRhino = Boolean(
            this.player.inRhino ||
            activeVeh?.model === 'rhino' ||
            String(this.player.vehicleId || '').startsWith('panzer-')
          );
          if (inBulletproofRhino) {
            this._dispatch('combat:shot', {
              shooterId: cop.id,
              weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
              origin: { x: cop.x, y: 1.45, z: cop.z },
              hitPoint: { x: this.player.x, y: (this.player.y || 0) + 1.4, z: this.player.z },
            });
          } else if (now >= this.player.spawnShieldUntil) {
            const hitChance = computeCopHitChance(cop, this.player);
            if (Math.random() <= hitChance) {
              let rem = cop.kind === 'swat' ? 7 : 5;
              if (this.player.armor > 0) {
                const abs = Math.min(this.player.armor, rem);
                this.player.armor -= abs;
                rem -= abs;
              }
              this.player.health = Math.max(0, this.player.health - rem);
              this._dispatch('combat:shot', {
                shooterId: cop.id,
                weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
                origin: { x: cop.x, y: 1.45, z: cop.z },
                hitPoint: { x: this.player.x, y: (this.player.y || 0) + 1.2, z: this.player.z },
              });
              this._dispatch('combat:hit', { victimId: this.id, damage: rem });

              if (this.player.health <= 0) {
                this._eliminatePlayer({
                  idPrefix: 'busted',
                  killerId: cop.id,
                  killerName: cop.kind === 'swat' ? 'SPD SWAT' : 'SPD Patrol',
                  weaponName: 'Arrested',
                  busted: true,
                });
              }
            } else {
              this._dispatch('combat:shot', {
                shooterId: cop.id,
                weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
                origin: { x: cop.x, y: 1.45, z: cop.z },
                hitPoint: computeMissHitPoint(this.player),
              });
            }
          }
        }
      } else {
        cop.sirenOn = false;
        cop.chasingId = null;
        const route = cop.patrolRoute;
        const goal = route[cop.patrolIndex % route.length];
        const dx = goal.x - cop.x;
        const dz = goal.z - cop.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.0) {
          cop.patrolIndex = (cop.patrolIndex + 1) % route.length;
        } else {
          const sp = cop.kind === 'officer' ? 2.4 : 8.5;
          stepPoliceOnLand(cop, goal.x, goal.z, sp, dt);
        }
      }
    }

    this._dispatch('room:state', this.getSnapshot());
  }

  destroy() {
    clearInterval(this.tickHandle);
    clearTimeout(this.respawnTimer);
    this.listeners.clear();
  }
}
