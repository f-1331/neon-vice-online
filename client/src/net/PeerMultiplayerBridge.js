// Instant Zero-VPN Online Multiplayer Bridge using WebRTC (PeerJS) + Live /api/rooms Directory!
// Works directly on Vercel with ZERO Render backend required:
// - Host creates a room -> auto-registers & heartbeats to /api/rooms so Public & Private rooms
//   appear live in everyone's Server Browser with 1-click Join (NO room codes required!)
// - Also supports direct ?room= invite links seamlessly.

import { playBlackjack } from './blackjack.js';
import { serializeHotPackage, tickHotPackage } from './hotPackage.js';
import Peer from 'peerjs';
import { loadRelay, rtcConfig } from './relay.js';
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
import { STORY_CHAPTERS } from '../config/storyMissions.js';
import { loadSaveData } from './SaveManager.js';
import { EASTER_EGGS } from '../config/easterEggs.js';
import { HIDDEN_PACKAGES, STUNT_REWARD } from '../config/sideActivities.js';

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

const VALID_OUTFIT_CYCLE = DESIGNER_OUTFITS_SHOP.map((o) => o.outfitId);
const VALID_OUTFIT_IDS = new Set(VALID_OUTFIT_CYCLE);
const VALID_HAIR_STYLES = new Set(HAIR_STYLES_SHOP.map((h) => h.hairStyle));
const VALID_HAIR_COLORS = new Set(HAIR_COLORS_SHOP.map((c) => c.hairColor.toLowerCase()));
const VALID_ACCESSORIES = new Set(ACCESSORIES_SHOP.map((a) => a.accessoryId));

const PERK_SHOP_ITEMS = {
  perk_stamina: { id: 'perk_stamina', perkId: 'perk_stamina', cost: 3000, name: 'Marathon Stamina' },
  perk_gunsmith: { id: 'perk_gunsmith', perkId: 'perk_gunsmith', cost: 4250, name: 'Gunsmith Reloads' },
  perk_driver: { id: 'perk_driver', perkId: 'perk_driver', cost: 4500, name: 'Street Racer Nitro' },
  perk_hustler: { id: 'perk_hustler', perkId: 'perk_hustler', cost: 7000, name: 'Solmar Hustler' },
};

const WEAPON_SHOP_ITEMS = {
  'weapon-pistol': { id: 'weapon-pistol', weaponId: 'pistol', cost: 500, name: 'Harbor .45 Pistol', desc: 'Unlocks Harbor .45 Pistol' },
  'weapon-smg': { id: 'weapon-smg', weaponId: 'smg', cost: 3250, name: 'Rattler SMG', desc: 'Unlocks Rattler SMG' },
  'weapon-shotgun': { id: 'weapon-shotgun', weaponId: 'shotgun', cost: 5750, name: 'Chrome Shotgun', desc: 'Unlocks Chrome Shotgun' },
  'weapon-sniper': { id: 'weapon-sniper', weaponId: 'sniper', cost: 11000, name: 'Longreach Sniper', desc: 'Unlocks Longreach Sniper' },
  'weapon-rpg': { id: 'weapon-rpg', weaponId: 'rpg', cost: 21000, name: 'RPG Launcher', desc: 'Unlocks RPG Launcher' },
};

const SLOTS_SYMBOLS = ['🍒', '🌴', '💎', '🚗', '👑', '7️⃣'];
const ROULETTE_RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

// What a friend's claim can be worth (the host's own game is trusted)
const STORY_BONUS = 1.5 * 1.25; // Malibu house and hustler perk
const CHAPTER_GAP_MS = 30000;
const REPEATABLE_REWARDS = [
  ['stunt-', STUNT_REWARD],
  ['combo-', 250],
  ['vcpd-air1-', 250],
  ['empire-income-', 600],
  ['sidejob-', 600],
  ['payphone-hit-', 600],
  ['rampage-', 600],
  ['race-', 600],
];
const LIMITED_EVENT_RE = /^(chat:send$|story:|shop:|casino:|world:payNSpray$)/;

// Where a guest says it is, is held to this: a plane dives at 68 m/s, the fastest car with turbo and nitro does 64
const TOP_SPEED = 70;
const LAG_CREDIT_M = 140; // may arrive at once after a two second network hiccup
const JUMP_M = 30; // more in one message is fast travel, a respawn or a race grid
const ARRIVAL_MS = 2000; // after an impossible move, shots hurt nobody and pickups stay
const JUMP_REFILL_MS = 10000; // two jumps may follow each other, then one in this long
const LEFT_KEEP_MS = 10 * 60 * 1000; // how long a leaver's money and weapons wait
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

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

const PEER_PREFIX = 'neonvice86-room-';
const ROOMS_API_URL = '/api/rooms';

// A hidden tab slows its own timers to once a second or less; a worker's timer keeps going,
// so friends see no stutter while the host is in another tab
function startTicker(fn, ms) {
  if (typeof Worker === 'undefined') {
    const handle = setInterval(fn, ms);
    return () => clearInterval(handle);
  }
  const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }));
  const worker = new Worker(url);
  let last = 0;
  worker.onmessage = () => {
    // On a busy page messages pile up; run once instead of catching up
    if (performance.now() - last < ms / 2) return;
    fn();
    last = performance.now();
  };
  return () => {
    worker.terminate();
    URL.revokeObjectURL(url);
  };
}
const DIRECTORY_HEARTBEAT_MS = 10000;
const REJOIN_WINDOW_MS = 45000;
const PLAYER_SET_FIELDS = [
  'completedChapters', 'ownedProperties', 'ownedWeapons', 'ownedOutfits',
  'ownedHairStyles', 'ownedAccessories', 'ownedPerks',
];

function generateHostToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Shows that the sender was admitted to the room, without sending the room key itself
async function proveMember(roomKey, text) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(roomKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function fetchDirectoryRooms() {
  try {
    const res = await fetch(ROOMS_API_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return [];
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.rooms)) return [];
    return data.rooms.map((r) => ({ ...r, source: 'p2p' }));
  } catch {
    return [];
  }
}

const RESPRAY_COLORS = [
  { color: '#00f0ff', neon: '#ff2a85' },
  { color: '#ff2a85', neon: '#00f0ff' },
  { color: '#ffb347', neon: '#c84bff' },
  { color: '#a855f7', neon: '#00f0ff' },
  { color: '#f8fafc', neon: '#ff2a85' },
  { color: '#2dd4bf', neon: '#ffb347' },
];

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
  const nx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
  const nz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));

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

export function generateRoomCode() {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return code;
}

// 80 bits that travel in the invite link as CODE-TOKEN; upper case and short enough for the ?room= reader
function generateInviteToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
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
  return isBikeModel(model) || isBoatModel(model) || model === 'skimmer' || model === 'dodo' || model === 'hunter' ? 1 : 3;
}

// === P2P HOST SOCKET (runs authoritative room state & syncs connected friends at 30Hz) ===
export class P2PHostSocket {
  constructor({ nickname, outfit, hairStyle, hairColor, accessory, roomName, isPrivate, password, maxPlayers, missionMode, savedStoryIndex, sharedStoryIndex }) {
    this.isP2P = true;
    this.roomCode = generateRoomCode();
    this.hostToken = generateHostToken();
    this.roomKey = generateHostToken(); // known only to admitted friends, for reconnecting
    this.inviteToken = generateInviteToken(); // lets invited friends in without typing the password
    this.seats = new Map(); // playerId -> hash of that friend's own reconnect secret
    this.hostName = String(nickname || 'Host').trim().slice(0, 18) || 'Host';
    this.id = `host-${this.roomCode}`;
    this.listeners = new Map();
    this.connections = new Map(); // playerId -> DataConnection
    this.password = isPrivate ? String(password || '').trim() : '';
    this.afkTimeoutMs = 10 * 60 * 1000;
    this._lastAfkCheckAt = 0;
    this._tickCount = 0;
    this._pickupsDirty = false;
    this.completedCoopChapters = new Set();
    this.buckets = new Map(); // rate limits, keyed by player
    this.badPasswordTimes = [];
    this.lastGuestChapterAt = 0;

    const normalizedMissionMode = missionMode === 'individual' ? 'individual' : 'coop';
    const rawStoryIdx = Number(savedStoryIndex ?? sharedStoryIndex);
    const initialStoryIndex = Number.isFinite(rawStoryIdx)
      ? Math.max(0, Math.min(STORY_CHAPTERS.length, Math.round(rawStoryIdx)))
      : 0;

    this.roomMeta = {
      id: this.roomCode,
      code: this.roomCode,
      name: String(roomName || 'Ocean Drive Cruisers').trim().slice(0, 32) || 'Ocean Drive Cruisers',
      hostName: this.hostName,
      isPrivate: Boolean(isPrivate),
      maxPlayers: Math.max(2, Math.min(20, Number(maxPlayers) || 12)),
      missionMode: normalizedMissionMode,
      sharedStoryIndex: initialStoryIndex,
      hostId: this.id,
      playerCount: 1,
      source: 'p2p',
    };
    this.roomMeta.code = this._inviteCode();

    this.players = new Map();
    this.players.set(this.id, this._makePlayer(this.id, nickname, outfit, { hairStyle, hairColor, accessory }));

    this.vehicles = new Map();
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

    this.peer = null;
    this.stopTicker = null;
    this.leftPlayers = new Map();
    this.heartbeatHandle = null;
    this.respawnTimers = new Map();
    this.lastTick = Date.now();
    this._destroyed = false;
    this._unregistered = false;
    this._onBeforeUnload = () => {
      this._unregisterDirectory(true);
    };
  }

  async _registerDirectory() {
    if (this._destroyed) return;
    try {
      await fetch(ROOMS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: this.roomCode,
          name: this.roomMeta.name,
          hostName: this.hostName,
          isPrivate: Boolean(this.roomMeta.isPrivate),
          playerCount: Math.max(1, this.players.size),
          maxPlayers: this.roomMeta.maxPlayers,
          missionMode: this.roomMeta.missionMode,
          sharedStoryIndex: this.roomMeta.sharedStoryIndex,
          hostToken: this.hostToken,
        }),
      });
    } catch {
      // Directory unavailable (e.g. local Vite dev without serverless runtime) — P2P still works
    }
  }

  _unregisterDirectory(useBeacon = false) {
    if (this._unregistered) return;
    this._unregistered = true;
    const payload = JSON.stringify({
      action: 'delete',
      id: this.roomCode,
      hostToken: this.hostToken,
    });
    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon(ROOMS_API_URL, blob);
        return;
      } catch {
        // Fallback to fetch below
      }
    }
    try {
      fetch(ROOMS_API_URL, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: this.roomCode, hostToken: this.hostToken }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Ignore cleanup errors
    }
  }

  async start() {
    await loadRelay();
    return new Promise((resolve, reject) => {
      const peerId = `${PEER_PREFIX}${this.roomCode}`;
      const peer = new Peer(peerId, { debug: 0, config: rtcConfig });
      this.peer = peer;

      const timer = setTimeout(() => reject(new Error('Could not launch online server. Please try again.')), 10000);

      peer.on('open', async () => {
        clearTimeout(timer);
        // Immediately publish room to /api/rooms so it shows up live in the Server Browser
        await Promise.race([
          this._run(),
          new Promise((r) => setTimeout(r, 1500)),
        ]);
        resolve(this);
      });

      peer.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });

      peer.on('connection', (conn) => this._handleIncomingConnection(conn));
    });
  }

  _run() {
    this.stopTicker = startTicker(() => this._tick(), 33);
    this.heartbeatHandle = setInterval(() => this._registerDirectory(), DIRECTORY_HEARTBEAT_MS);
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', this._onBeforeUnload);
    }
    return this._registerDirectory();
  }

  // Continue a room whose host left: `state` is the last room:state the guest `selfId` received.
  resume(state, { selfId, roomCode, secrets, listeners }) {
    const oldHostId = state.room.hostId;
    // The old host stamped times with its own clock
    const skew = Date.now() - state.t;
    const local = (o) => {
      const copy = { ...o };
      for (const key of Object.keys(copy)) {
        if (/(At|Until|lastUpdate)$/.test(key) && copy[key] > 0) copy[key] += skew;
      }
      return copy;
    };

    this.id = selfId;
    this.roomCode = roomCode;
    this.roomKey = String(secrets.roomKey);
    this.password = String(secrets.password || '');
    this.inviteToken = String(secrets.invite || this.inviteToken);
    this.seats = new Map(Object.entries(secrets.seats || {}));
    this.listeners = listeners;
    this.roomMeta = { ...state.room, hostId: selfId, hostName: this.hostName };
    this.roomMeta.code = this._inviteCode();
    this.vehicles = new Map(state.vehicles.map((v) => [v.id, local(v)]));
    this.police = new Map(
      state.police.map((c) => [c.id, local({ ...c, chasingId: c.chasingId === oldHostId ? null : c.chasingId })])
    );
    this.players = new Map(
      state.players.map((p) => {
        const player = local(p);
        for (const key of PLAYER_SET_FIELDS) player[key] = new Set(p[key]);
        for (const id of player.completedChapters) this.completedCoopChapters.add(id);
        return [p.id, player];
      })
    );
    for (const { id, active } of state.pickups || []) {
      const pk = this.pickups.get(id);
      if (pk) Object.assign(pk, { active, respawnAt: active ? 0 : Date.now() + 22000 });
    }
    this.hot = state.hot && { ...state.hot, scores: { ...state.hot.scores }, since: Date.now(), last: Date.now() };

    this._dropPlayer(oldHostId);
    for (const p of this.players.values()) if (!p.alive) this._scheduleRespawn(p);
    this._claimRoomCode();
    this._run();
    // Friends who do not reconnect give up their place
    this.graceHandle = setTimeout(() => {
      for (const id of [...this.players.keys()]) {
        if (id !== this.id && !this.connections.has(id)) this._dropPlayer(id);
      }
    }, REJOIN_WINDOW_MS);
  }

  // Invite links point at the room code, which the broker frees up to a minute after a host crashed
  _claimRoomCode() {
    if (this._destroyed) return;
    this.peer = new Peer(`${PEER_PREFIX}${this.roomCode}`, { debug: 0, config: rtcConfig });
    this.peer.on('connection', (conn) => this._handleIncomingConnection(conn));
    this.peer.on('error', (err) => {
      if (err.type !== 'unavailable-id' && err.type !== 'network') return;
      this.peer.destroy();
      this.claimHandle = setTimeout(() => this._claimRoomCode(), 10000);
    });
  }

  _dropPlayer(playerId) {
    const p = this.players.get(playerId);
    this.connections.delete(playerId);
    if (!p) return;
    if (p.vehicleId) {
      this._vacateVehicle(p);
    }
    clearTimeout(this.respawnTimers.get(playerId));
    this.players.delete(playerId);
    p.leftAt = Date.now();
    this.leftPlayers.set(playerId, p);
    this.roomMeta.playerCount = this.players.size;
    this._registerDirectory();
    this._broadcastAll('room:playerLeft', { playerId, room: this.roomMeta });
    this._broadcastAll('chat:system', {
      id: `sys-${Date.now()}`,
      text: `${p.nickname} left the city.`,
      ts: Date.now(),
    });
  }

  // Sent to each friend inside its own messages, never in snapshots or broadcasts
  _secrets() {
    return {
      roomKey: this.roomKey,
      password: this.roomMeta.isPrivate ? this.password : '',
      invite: this.inviteToken,
      seats: Object.fromEntries(this.seats), // hashes only, so the next host can tell who is who
    };
  }

  // What the Invite button puts in the link: a public room needs no token
  _inviteCode() {
    return this.roomMeta.isPrivate ? `${this.roomCode}-${this.inviteToken}` : this.roomCode;
  }

  _newInvite() {
    this.inviteToken = generateInviteToken();
    this.roomMeta.code = this._inviteCode();
  }

  _shareSecrets() {
    for (const conn of this.connections.values()) {
      if (conn.open) conn.send({ type: 'p2p:secrets', secrets: this._secrets() });
    }
  }

  // `isMember`: a friend who proved to be admitted before; `seatHash`: of the reconnect secret it showed
  _handleGuestJoin(conn, msg, isMember = false, seatHash = null) {
    for (const [id, p] of this.leftPlayers) {
      if (Date.now() - p.leftAt < LEFT_KEEP_MS) continue;
      this.leftPlayers.delete(id);
      this.seats.delete(id);
    }
    // Peer ids are chosen by the visitor: an id in use, or one whose progress is waiting, needs its owner's secret
    // (a leaver's secret is enough even after a kick or a new setting changed the room key; a password is still asked below)
    const owns = seatHash !== null && seatHash === this.seats.get(conn.peer) && (isMember || !this.players.has(conn.peer));
    const held = this.players.has(conn.peer) || this.leftPlayers.has(conn.peer);
    if (conn.peer === this.id || (held && !owns)) {
      conn.send({ type: 'p2p:welcome', ok: false, error: 'Could not join this room. Please reload the page.' });
      setTimeout(() => conn.close(), 200);
      return null;
    }
    if (this.players.has(conn.peer)) {
      const old = this.connections.get(conn.peer);
      this.connections.set(conn.peer, conn);
      old?.close();
      conn.send({
        type: 'p2p:welcome',
        ok: true,
        selfId: conn.peer,
        snapshot: this.getSnapshot(true),
        secrets: this._secrets(),
      });
      return conn.peer;
    }
    if (this.players.size >= this.roomMeta.maxPlayers) {
      conn.send({ type: 'p2p:welcome', ok: false, error: 'This room is full.' });
      setTimeout(() => conn.close(), 200);
      return null;
    }
    const offered = String(msg.password || '').trim();
    const now = Date.now();
    this.badPasswordTimes = this.badPasswordTimes.filter((t) => now - t < 60000);
    const guessing = this.badPasswordTimes.length >= 10;
    const passwordOk = !guessing && this.password && offered === this.password;
    const invited = msg.invite === this.inviteToken; // not held up by strangers guessing passwords
    if (this.roomMeta.isPrivate && !isMember && !invited && !passwordOk) {
      if (offered && !guessing) this.badPasswordTimes.push(now);
      const error = guessing
        ? "Too many wrong passwords. Use the host's invite link, or try again in a minute."
        : 'Incorrect room password.';
      conn.send({ type: 'p2p:welcome', ok: false, error, code: 'BAD_PASSWORD' });
      setTimeout(() => conn.close(), 200);
      return null;
    }

    const cleanNick = String(msg.nickname || 'Guest').trim().slice(0, 18) || 'Guest';
    const guestId = conn.peer;
    // A friend whose connection dropped gets the same money, weapons and place back
    const returning = this.leftPlayers.get(guestId);
    const taken = (name) =>
      [...this.players.values()].some((p) => p.nickname.trim().toLowerCase() === name.trim().toLowerCase());
    if (returning) {
      // Someone took the name meanwhile: number it rather than leave the friend outside
      const name = returning.nickname;
      for (let n = 2; taken(returning.nickname); n += 1) returning.nickname = `${name.slice(0, 15)} ${n}`;
      delete returning.leftAt;
      this.leftPlayers.delete(guestId);
    } else if (taken(cleanNick)) {
      conn.send({
        type: 'p2p:welcome',
        ok: false,
        error: 'A player with this nickname is already in this server! Please choose a different nickname.',
        code: 'DUPLICATE_NICKNAME',
      });
      setTimeout(() => conn.close(), 200);
      return null;
    }

    const player =
      returning ||
      this._makePlayer(guestId, cleanNick, msg.outfit || 'vice-white', {
        hairStyle: msg.hairStyle,
        hairColor: msg.hairColor,
        accessory: msg.accessory,
      });
    player.lastActivityAt = Date.now();
    if (returning && !player.alive) this._scheduleRespawn(player);
    this.players.set(guestId, player);
    this.connections.set(guestId, conn);
    this.roomMeta.playerCount = this.players.size;
    this._registerDirectory();

    // A new player gets its own secret, told only to it; the host keeps the hash
    const seat = returning ? undefined : generateHostToken();
    conn.send({
      type: 'p2p:welcome',
      ok: true,
      selfId: guestId,
      snapshot: this.getSnapshot(true),
      secrets: { ...this._secrets(), ...(seat && { seat }) },
    });
    if (seat) {
      proveMember(seat, 'seat').then((hash) => {
        if (!this.players.has(guestId) && !this.leftPlayers.has(guestId)) return; // kicked meanwhile
        this.seats.set(guestId, hash);
        this._shareSecrets();
      });
    }

    this._broadcastAll('chat:system', {
      id: `sys-${Date.now()}`,
      text: `${player.nickname} joined online!`,
      ts: Date.now(),
    });
    this._broadcastAll('room:state', this.getSnapshot(true));
    return guestId;
  }

  _handleIncomingConnection(conn, hello = null) {
    let guestId = null;
    let greeting = null;
    const nonce = generateHostToken();
    const greet = async (msg) => {
      if (greeting) return;
      greeting = msg;
      if (!msg.nonce) {
        guestId = this._handleGuestJoin(conn, msg);
        return;
      }
      // A friend coming back: both sides prove they know the room key. Proofs name the guest, so they cannot be passed on
      const proof = await proveMember(this.roomKey, `host|${conn.peer}|${msg.nonce}`);
      if (conn.open) conn.send({ type: 'p2p:challenge', proof, nonce });
    };
    const checkProof = async (msg) => {
      if (guestId || !greeting?.nonce) return;
      const hello = greeting;
      greeting = {}; // one try per connection
      const isMember = msg.proof === (await proveMember(this.roomKey, `guest|${conn.peer}|${nonce}`));
      const seatHash = typeof msg.seat === 'string' && msg.seat ? await proveMember(msg.seat, 'seat') : null;
      if (conn.open && !this._destroyed) guestId = this._handleGuestJoin(conn, hello, isMember, seatHash);
    };
    if (hello) greet(hello);

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'p2p:hello') {
        greet(msg);
        return;
      }
      if (msg.type === 'p2p:proof') {
        checkProof(msg);
        return;
      }

      if (!guestId) return;

      if (msg.type === 'p2p:event') {
        // Excess is ignored, never a kick: the limits sit far above what play produces
        const event = String(msg.event);
        if (LIMITED_EVENT_RE.test(event)) {
          const chat = event === 'chat:send';
          if (!this._takeToken(`${guestId}:${event}`, chat ? 10 : 30, chat ? 0.002 : 0.01)) {
            if (msg.reqId) conn.send({ type: 'p2p:ack', reqId: msg.reqId, res: { ok: false, error: 'Too fast. Try again.' } });
            return;
          }
        }
        this._handleAction(guestId, msg.event, msg.payload, (res) => {
          if (msg.reqId) {
            conn.send({ type: 'p2p:ack', reqId: msg.reqId, res });
          }
        });
      }
    });

    conn.on('close', () => {
      // A friend who already reconnected keeps the place
      if (guestId && this.connections.get(guestId) === conn) this._dropPlayer(guestId);
    });
  }

  _takeToken(key, capacity, perMs, amount = 1) {
    const now = Date.now();
    const b = this.buckets.get(key) || { left: capacity, at: now };
    b.left = Math.min(capacity, b.left + (now - b.at) * perMs);
    b.at = now;
    this.buckets.set(key, b);
    if (b.left < amount) return false;
    b.left -= amount;
    return true;
  }

  // The claimed spot is always stored: a guest reads it back (leaving a vehicle, being thrown out of one),
  // so holding it back would fling an honest friend across the map. An impossible move costs a pause instead.
  _checkMove(player, from, to) {
    if (player.id === this.id) return;
    const dist = Math.hypot(to.x - from.x, to.z - from.z);
    let pause = ARRIVAL_MS;
    // shortcut: fast travel is not announced, so it looks like a teleport cheat and both pay the same pause;
    // have the client announce fast travel to be stricter
    if (dist > JUMP_M) {
      if (!this._takeToken(`${player.id}:jump`, 2, 1 / JUMP_REFILL_MS)) pause = JUMP_REFILL_MS;
    } else if (this._takeToken(`${player.id}:move`, LAG_CREDIT_M, TOP_SPEED / 1000, dist)) return;
    player.settleUntil = Math.max(player.settleUntil || 0, Date.now() + pause);
  }

  // Credits a story:reward claim; a friend's claim is held to what the game can really pay
  _payReward(player, id, rewardCash) {
    const asked = Math.max(0, Math.round(Number(rewardCash) || 0));
    let cap = 25000;
    let repeatable = false;
    if (player.id !== this.id) {
      const chapter = STORY_CHAPTERS.find((c) => c.id === id);
      const fixed = EASTER_EGGS.find((e) => e.id === id) || HIDDEN_PACKAGES.find((p) => p.id === id);
      const rule = REPEATABLE_REWARDS.find(([prefix]) => id.startsWith(prefix));
      repeatable = !chapter && !fixed && Boolean(rule);
      cap = chapter ? Math.round(chapter.rewardCash * STORY_BONUS) : fixed ? fixed.reward : rule ? rule[1] : 0;
    } else {
      const rule = REPEATABLE_REWARDS.find(([prefix]) => id.startsWith(prefix));
      cap = id.startsWith('pkg-') ? 10 : rule ? rule[1] : 25000;
    }
    const cash = Math.min(cap, asked);
    if (!id || cash <= 0 || player.completedChapters.has(id)) return;
    if (repeatable && !this._takeToken(`${player.id}:cash`, 4000, 2000 / 60000, cash)) return;
    player.completedChapters.add(id);
    player.cash += cash;
  }

  _makePlayer(id, nickname, outfit, { hairStyle, hairColor, accessory } = {}) {
    // Friends start next to the host, not on another island
    const host = this.players.get(this.id);
    const slot = this.players.size * 2.4; // golden-angle ring so joiners do not overlap
    const sp = host
      ? { ...resolveCircleWorldCollision(host.x + Math.cos(slot) * 3, host.z + Math.sin(slot) * 3, 0.6), y: 0, yaw: host.yaw }
      : SAFE_SPAWNS[0];
    const now = Date.now();
    const cleanOutfit = typeof outfit === 'string' && VALID_OUTFIT_IDS.has(outfit) ? outfit : 'tommy-hawaiian';
    const cleanHairStyle = typeof hairStyle === 'string' && VALID_HAIR_STYLES.has(hairStyle) ? hairStyle : 'pompadour';
    const cleanHairColor =
      typeof hairColor === 'string' && VALID_HAIR_COLORS.has(hairColor.trim().toLowerCase())
        ? hairColor.trim().toLowerCase()
        : null;
    const cleanAccessory = typeof accessory === 'string' && VALID_ACCESSORIES.has(accessory) ? accessory : 'aviators';
    const ownedOutfits = new Set(['tommy-hawaiian', cleanOutfit]);
    const ownedHairStyles = new Set(['pompadour', cleanHairStyle]);
    const ownedAccessories = new Set(['aviators', 'none', cleanAccessory]);
    return {
      id,
      nickname: String(nickname || 'Player').slice(0, 18),
      outfit: cleanOutfit,
      hairStyle: cleanHairStyle,
      hairColor: cleanHairColor,
      accessory: cleanAccessory,
      x: sp.x,
      y: sp.y,
      z: sp.z,
      yaw: sp.yaw,
      vx: 0,
      vz: 0,
      anim: 'idle',
      health: 100,
      armor: 25,
      cash: 0,
      wantedStars: 0,
      crimeHeat: 0,
      lastCrimeAt: 0,
      storyChapter: this.roomMeta?.missionMode === 'coop' ? (this.roomMeta?.sharedStoryIndex || 0) : 0,
      completedChapters: new Set(),
      ownedProperties: new Set(),
      ownedWeapons: new Set(['fists']),
      ownedOutfits,
      ownedHairStyles,
      ownedAccessories,
      ownedPerks: new Set(),
      alive: true,
      kills: 0,
      deaths: 0,
      weapon: 'fists',
      vehicleId: null,
      seatRole: null,
      lastHijackAt: 0,
      inRhino: false,
      spawnShieldUntil: now + 2000,
      lastUpdate: now,
      lastActivityAt: now,
    };
  }

  _sendToPlayer(playerId, event, payload) {
    if (playerId === this.id) this._dispatchLocal(event, payload);
    else this.connections.get(playerId)?.send({ type: 'p2p:push', event, payload });
  }

  _sendSystemToPlayer(playerId, text) {
    const ev = { id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, text, ts: Date.now() };
    if (playerId === this.id) this._dispatchLocal('chat:system', ev);
    else this.connections.get(playerId)?.send({ type: 'p2p:push', event: 'chat:system', payload: ev });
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

  _placePlayerAtVehicleExit(player, v, adjustVehicle = false) {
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
      player.x = safeAir.x;
      player.y = agl <= 2.6 ? rooftopY : v.y;
      player.z = safeAir.z;
      if (adjustVehicle) {
        v.y = rooftopY;
        if (agl > 2.6 && rooftopY === 0 && !isPointOnLand(v.x, v.z, 1.5) && v.model !== 'skimmer') {
          const landSpot = clampToNearestLand(v.x, v.z, 2.4);
          v.x = landSpot.x;
          v.z = landSpot.z;
        }
      }
    } else {
      const safe = isBoatModel(v.model) || isPointInWater(exitX, exitZ)
        ? resolveSwimmableWorldCollision(exitX, exitZ, 0.6)
        : resolveCircleWorldCollision(exitX, exitZ, 0.6);
      const exitInWater = isPointInWater(safe.x, safe.z);
      player.x = safe.x;
      player.y = exitInWater ? 0 : Math.max(0, v.y || 0);
      player.z = safe.z;
      if (adjustVehicle && !v.submerged && !isPointInWater(v.x, v.z) && (v.y || 0) < 0) {
        v.y = 0;
      }
    }
  }

  _serializePlayer(p) {
    return {
      ...p,
      hairStyle: p.hairStyle || 'pompadour',
      hairColor: p.hairColor ?? null,
      accessory: p.accessory || 'aviators',
      x: Number((p.x || 0).toFixed(3)),
      y: Number((p.y || 0).toFixed(3)),
      z: Number((p.z || 0).toFixed(3)),
      yaw: Number((p.yaw || 0).toFixed(3)),
      vx: Number((p.vx || 0).toFixed(2)),
      vz: Number((p.vz || 0).toFixed(2)),
      completedChapters: [...(p.completedChapters || [])],
      ownedProperties: [...(p.ownedProperties || [])],
      ownedWeapons: Array.from(p.ownedWeapons || ['fists']),
      ownedOutfits: Array.from(p.ownedOutfits || ['tommy-hawaiian']),
      ownedHairStyles: Array.from(p.ownedHairStyles || ['pompadour']),
      ownedAccessories: Array.from(p.ownedAccessories || ['aviators', 'none']),
      ownedPerks: Array.from(p.ownedPerks || []),
    };
  }

  _serializeVehicle(v) {
    const spec = getVehicleSpec(v.model);
    return {
      ...v,
      fuel: Number((v.fuel ?? 100).toFixed(1)),
      fuelType: v.fuelType || spec.fuelType,
      x: Number((v.x || 0).toFixed(3)),
      y: Number((v.y || 0).toFixed(3)),
      z: Number((v.z || 0).toFixed(3)),
      yaw: Number((v.yaw || 0).toFixed(3)),
      speed: Number((v.speed || 0).toFixed(2)),
      steer: Number((v.steer || 0).toFixed(2)),
      vx: Number((v.vx || 0).toFixed(2)),
      vz: Number((v.vz || 0).toFixed(2)),
      submerged: Boolean(v.submerged),
      turbo: Boolean(v.turbo),
      bulletproofTires: Boolean(v.bulletproofTires),
      customUnderglow: Boolean(v.customUnderglow),
      passengerIds: [...(v.passengerIds || [])],
    };
  }

  _canUseWeapon(player, weaponId) {
    if (weaponId === 'fists') return true;
    if (player.ownedWeapons instanceof Set && player.ownedWeapons.has(weaponId)) return true;
    if (Array.isArray(player.ownedWeapons) && player.ownedWeapons.includes(weaponId)) return true;
    const activeVeh = player.vehicleId ? this.vehicles.get(player.vehicleId) : null;
    const isRhino = Boolean(
      player.inRhino ||
      activeVeh?.model === 'rhino' ||
      String(player.vehicleId || '').startsWith('panzer-')
    );
    if (isRhino && weaponId === 'rpg') return true;
    const isHeli = activeVeh?.model === 'maverick' || activeVeh?.model === 'hunter';
    if (isHeli && (weaponId === 'smg' || weaponId === 'rpg')) return true;
    return false;
  }

  _vacateVehicle(player) {
    if (!player?.vehicleId) return;
    const v = this.vehicles.get(player.vehicleId);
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
    player.inRhino = false;
    player.vx = 0;
    player.vz = 0;
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
  }

  off(event, fn) {
    this.listeners.get(event)?.delete(fn);
  }

  _dispatchLocal(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(payload);
  }

  _broadcastAll(event, payload, excludeId = null) {
    if (excludeId !== this.id) this._dispatchLocal(event, payload);
    for (const [pid, conn] of this.connections.entries()) {
      if (pid === excludeId || !conn.open) continue;
      conn.send({ type: 'p2p:push', event, payload });
    }
  }

  getSnapshot(includePickups = true) {
    const snap = {
      t: Date.now(),
      room: { ...this.roomMeta, playerCount: this.players.size },
      players: [...this.players.values()].map((p) => this._serializePlayer(p)),
      vehicles: [...this.vehicles.values()].map((v) => this._serializeVehicle(v)),
      police: [...this.police.values()].map((c) => ({ ...c })),
      hot: serializeHotPackage(this.hot),
    };
    if (includePickups) {
      snap.pickups = [...this.pickups.values()].map((pk) => ({
        id: pk.id,
        type: pk.type,
        x: pk.x,
        z: pk.z,
        active: pk.active,
      }));
    }
    return snap;
  }

  emit(event, payload, ack) {
    if (typeof payload === 'function') {
      ack = payload;
      payload = {};
    }
    this._handleAction(this.id, event, payload, ack);
  }

  _handleAction(actorId, event, payload, ack) {
    const now = Date.now();
    const player = this.players.get(actorId);

    if (event === 'ping:check') return ack?.(payload);
    if (event === 'room:leave') {
      if (actorId === this.id) this.destroy();
      return ack?.({ ok: true });
    }
    if (!player) return ack?.({ ok: false });

    if (event === 'player:move') {
      if (!player.alive || player.vehicleId) return;
      const rawX = Number(payload?.x);
      const rawZ = Number(payload?.z);
      const rawYaw = Number(payload?.yaw);
      if (![rawX, rawZ, rawYaw].every(Number.isFinite)) return;
      const prevX = player.x;
      const prevZ = player.z;
      const prevYaw = player.yaw;
      const dt = Math.max(0.016, Math.min(0.5, (now - (player.lastUpdate || now)) / 1000));
      const inRhino = Boolean(payload?.inRhino);
      const rawY = Number(payload?.y);
      const nextY = Number.isFinite(rawY) ? Math.max(-6.0, Math.min(72, rawY)) : 0;
      const safe = inRhino
        ? Boolean(payload?.seaways)
          ? resolveOpenWorldCollision(rawX, rawZ, 2.5, nextY)
          : resolveCircleWorldCollision(rawX, rawZ, 2.5)
        : resolveSwimmableWorldCollision(rawX, rawZ, 0.55, nextY);
      this._checkMove(player, player, safe);
      const rawVx = Number(payload?.vx);
      const rawVz = Number(payload?.vz);
      const vx = Number.isFinite(rawVx) ? Math.max(-80, Math.min(80, rawVx)) : (safe.x - prevX) / dt;
      const vz = Number.isFinite(rawVz) ? Math.max(-80, Math.min(80, rawVz)) : (safe.z - prevZ) / dt;
      player.x = safe.x;
      player.y = nextY;
      player.z = safe.z;
      player.yaw = rawYaw;
      player.vx = Number(Math.max(-80, Math.min(80, vx)).toFixed(2));
      player.vz = Number(Math.max(-80, Math.min(80, vz)).toFixed(2));
      player.anim = String(payload.anim || 'idle').slice(0, 16);
      player.inRhino = inRhino;
      player.lastUpdate = now;
      if (Math.hypot(safe.x - prevX, safe.z - prevZ) > 0.08 || Math.abs(rawYaw - prevYaw) > 0.06) {
        player.lastActivityAt = now;
      }
      if (payload.weapon && WEAPON_STATS[payload.weapon] && this._canUseWeapon(player, payload.weapon)) {
        player.weapon = payload.weapon;
      }
      this._checkPickups(player, now);
      return;
    }

    if (event === 'player:weapon') {
      const weaponId = payload?.weapon;
      if (!weaponId || !WEAPON_STATS[weaponId]) {
        return ack?.({ ok: false, error: 'Invalid weapon.' });
      }
      if (!this._canUseWeapon(player, weaponId)) {
        return ack?.({ ok: false, error: 'Buy this weapon at Gulf Outfitters [B] first!' });
      }
      player.weapon = weaponId;
      player.lastActivityAt = now;
      ack?.({ ok: true, weapon: weaponId });
      return;
    }

    if (event === 'player:unlockWeapon' && actorId === this.id) {
      const weaponId = payload?.weapon;
      if (!weaponId || !WEAPON_STATS[weaponId]) {
        return ack?.({ ok: false, error: 'Invalid weapon.' });
      }
      if (!(player.ownedWeapons instanceof Set)) {
        player.ownedWeapons = new Set(['fists']);
      }
      player.ownedWeapons.add(weaponId);
      player.lastActivityAt = now;
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({
        ok: true,
        weapon: weaponId,
        ownedWeapons: Array.from(player.ownedWeapons),
        player: this._serializePlayer(player),
      });
    }

    if (event === 'player:outfit') {
      if (typeof payload?.outfit === 'string' && VALID_OUTFIT_IDS.has(payload.outfit)) {
        player.outfit = payload.outfit;
        player.lastActivityAt = now;
        this._broadcastAll('room:state', this.getSnapshot());
        return ack?.({ ok: true, outfit: player.outfit, player: this._serializePlayer(player) });
      }
      return ack?.({ ok: false, error: 'Invalid outfit.' });
    }

    if (event === 'player:appearance') {
      if (payload?.outfit !== undefined) {
        if (typeof payload.outfit !== 'string' || !VALID_OUTFIT_IDS.has(payload.outfit)) {
          return ack?.({ ok: false, error: 'Invalid outfit.' });
        }
        if (!player.ownedOutfits?.has(payload.outfit)) {
          return ack?.({ ok: false, error: 'Outfit not owned.' });
        }
        player.outfit = payload.outfit;
      }
      if (payload?.hairStyle !== undefined) {
        if (typeof payload.hairStyle !== 'string' || !VALID_HAIR_STYLES.has(payload.hairStyle)) {
          return ack?.({ ok: false, error: 'Invalid hairstyle.' });
        }
        if (!player.ownedHairStyles?.has(payload.hairStyle)) {
          return ack?.({ ok: false, error: 'Hairstyle not owned.' });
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
          return ack?.({ ok: false, error: 'Invalid hair color.' });
        }
      }
      if (payload?.accessory !== undefined) {
        if (typeof payload.accessory !== 'string' || !VALID_ACCESSORIES.has(payload.accessory)) {
          return ack?.({ ok: false, error: 'Invalid accessory.' });
        }
        if (!player.ownedAccessories?.has(payload.accessory)) {
          return ack?.({ ok: false, error: 'Accessory not owned.' });
        }
        player.accessory = payload.accessory;
      }
      player.lastActivityAt = now;
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({
        ok: true,
        outfit: player.outfit,
        hairStyle: player.hairStyle,
        hairColor: player.hairColor,
        accessory: player.accessory,
        player: this._serializePlayer(player),
      });
    }

    if (event === 'vehicle:enter') {
      const v = this.vehicles.get(payload?.vehicleId);
      if (!v || v.hp <= 0 || !player.alive || player.vehicleId) {
        return ack?.({ ok: false, error: 'Cannot enter vehicle right now.' });
      }
      const modelLower = String(v.model || '').toLowerCase();
      const isRhino = modelLower === 'rhino' || String(v.id || '').startsWith('panzer-');
      if (!v.driverId) {
        this._checkMove(player, player, v); // boarding moves the player there, however far that is
        v.driverId = actorId;
        v.hijackProgress = 0;
        player.vehicleId = v.id;
        player.seatRole = 'driver';
        player.x = v.x;
        player.y = v.y || 0;
        player.z = v.z;
        player.yaw = v.yaw;
        player.vx = v.vx || 0;
        player.vz = v.vz || 0;
        player.inRhino = isRhino;
        player.lastUpdate = now;
        player.lastActivityAt = now;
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
        ack?.({
          ok: true,
          role: 'driver',
          seatIndex: 0,
          stolenHeat,
          vehicle: { ...v, passengerIds: [...(v.passengerIds || [])] },
        });
        this._broadcastAll('room:state', this.getSnapshot());
        return;
      }

      if (payload?.asPassenger !== true) {
        return ack?.({ ok: false, error: 'Vehicle already occupied.' });
      }
      if (!Array.isArray(v.passengerIds)) v.passengerIds = [];
      if (v.passengerIds.includes(actorId)) {
        return ack?.({ ok: false, error: 'Already inside this vehicle.' });
      }
      const maxPassengers = getMaxPassengers(v.model);
      if (v.passengerIds.length >= maxPassengers) {
        return ack?.({ ok: false, error: 'No passenger seats available.' });
      }
      this._checkMove(player, player, v);
      v.passengerIds.push(actorId);
      const seatIndex = v.passengerIds.length - 1;
      player.vehicleId = v.id;
      player.seatRole = 'passenger';
      player.x = v.x;
      player.y = v.y || 0;
      player.z = v.z;
      player.yaw = v.yaw;
      player.vx = v.vx || 0;
      player.vz = v.vz || 0;
      player.inRhino = isRhino;
      player.lastUpdate = now;
      player.lastActivityAt = now;
      ack?.({
        ok: true,
        role: 'passenger',
        seatIndex,
        stolenHeat: 0,
        vehicle: { ...v, passengerIds: [...v.passengerIds] },
      });
      this._broadcastAll('room:state', this.getSnapshot());
      return;
    }

    if (event === 'vehicle:exit') {
      const v = this.vehicles.get(player.vehicleId);
      if (v) {
        const isDriver = v.driverId === actorId;
        this._placePlayerAtVehicleExit(player, v, isDriver);
        if (isDriver) {
          v.driverId = null;
          v.speed = 0;
          v.steer = 0;
          v.vx = 0;
          v.vz = 0;
          v.drifting = false;
          v.nitro = false;
          v.hijackProgress = 0;
        } else if (Array.isArray(v.passengerIds)) {
          const idx = v.passengerIds.indexOf(actorId);
          if (idx !== -1) v.passengerIds.splice(idx, 1);
        }
      }
      player.vehicleId = null;
      player.seatRole = null;
      player.inRhino = false;
      player.vx = 0;
      player.vz = 0;
      player.lastUpdate = now;
      player.lastActivityAt = now;
      ack?.({ ok: true, player: this._serializePlayer(player) });
      this._broadcastAll('room:state', this.getSnapshot());
      return;
    }

    if (event === 'vehicle:hijack') {
      if (!player.alive) return ack?.({ ok: false, error: 'Cannot hijack right now.' });
      const v = this.vehicles.get(payload?.vehicleId);
      if (!v || v.hp <= 0) return ack?.({ ok: false, error: 'Vehicle not found or wrecked.' });
      if (!v.driverId) return ack?.({ ok: false, error: 'Vehicle has no driver.' });
      if (v.driverId === actorId) return ack?.({ ok: false, error: 'You are already driving this vehicle.' });

      const isPassengerInside =
        player.vehicleId === v.id && Array.isArray(v.passengerIds) && v.passengerIds.includes(actorId);
      if (!isPassengerInside) {
        if (player.vehicleId) return ack?.({ ok: false, error: 'Exit your current vehicle first.' });
        const dist = Math.hypot(player.x - v.x, player.z - v.z);
        const maxReach = isBoatModel(v.model) ? 11.5 : 7.0;
        if (dist > maxReach) return ack?.({ ok: false, error: 'Move closer to pull the driver out!' });
      }

      if (Math.abs(v.speed || 0) > 7.5) {
        return ack?.({ ok: false, error: 'Too fast to pull the driver out! Slow the vehicle down first.' });
      }

      if (now - (player.lastHijackAt || 0) < 3500) {
        return ack?.({ ok: false, error: 'Recovering from hijack attempt! Wait a moment.' });
      }
      player.lastHijackAt = now;
      player.lastActivityAt = now;

      if (now - (v.lastHijackAttemptAt || 0) > 8000) {
        v.hijackProgress = 0;
      }
      v.lastHijackAttemptAt = now;
      v.hijackProgress = (v.hijackProgress || 0) + 1;

      if (v.hijackProgress < 2) {
        this._sendSystemToPlayer(
          v.driverId,
          `⚠️ ${player.nickname} is trying to pull you out of the driver seat! Hit the gas!`
        );
        return ack?.({
          ok: true,
          hijacked: false,
          stage: 1,
          message: '💪 Driver is resisting! Keep them slow & press [U] again!',
        });
      }

      // Stage 2: Hijack succeeds!
      v.hijackProgress = 0;
      v.lastHijackAttemptAt = 0;
      const oldDriverId = v.driverId;
      const oldDriver = this.players.get(oldDriverId);
      if (oldDriver) {
        this._placePlayerAtVehicleExit(oldDriver, v, false);
        oldDriver.vehicleId = null;
        oldDriver.seatRole = null;
        oldDriver.inRhino = false;
        oldDriver.vx = 0;
        oldDriver.vz = 0;
        oldDriver.lastUpdate = now;
        this._sendSystemToPlayer(oldDriver.id, `🚗 ${player.nickname} pulled you out and hijacked your vehicle!`);
      }

      if (Array.isArray(v.passengerIds)) {
        const idx = v.passengerIds.indexOf(actorId);
        if (idx !== -1) v.passengerIds.splice(idx, 1);
      }
      const modelLower = String(v.model || '').toLowerCase();
      const isRhino = modelLower === 'rhino' || String(v.id || '').startsWith('panzer-');
      v.driverId = actorId;
      v.speed = 0;
      v.vx = 0;
      v.vz = 0;
      v.drifting = false;
      v.nitro = false;
      v.lastUpdate = now;
      player.vehicleId = v.id;
      player.seatRole = 'driver';
      player.x = v.x;
      player.y = v.y || 0;
      player.z = v.z;
      player.yaw = v.yaw;
      player.vx = 0;
      player.vz = 0;
      player.inRhino = isRhino;
      player.lastUpdate = now;
      player.lastActivityAt = now;
      player.wantedStars = Math.min(5, (player.wantedStars || 0) + 1);
      player.crimeHeat = (player.crimeHeat || 0) + 2;
      player.lastCrimeAt = now;

      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({
        ok: true,
        hijacked: true,
        vehicle: this._serializeVehicle(v),
        player: this._serializePlayer(player),
      });
    }

    if (event === 'vehicle:damage') {
      if (!player.alive || !player.vehicleId) return ack?.({ ok: false });
      const v = this.vehicles.get(player.vehicleId);
      if (!v || v.hp <= 0 || (payload?.vehicleId && payload.vehicleId !== v.id) || v.driverId !== actorId) {
        return ack?.({ ok: false });
      }
      const dmg = Math.max(1, Math.min(45, Math.round(Number(payload?.damage) || 1)));
      v.hp = Math.max(0, Math.round(v.hp - dmg));
      const destroyed = v.hp <= 0;
      let ejectedPlayerId = null;
      if (destroyed) {
        if (v.driverId) {
          const drv = this.players.get(v.driverId);
          if (drv) {
            this._placePlayerAtVehicleExit(drv, v, false);
            drv.vehicleId = null;
            drv.seatRole = null;
            drv.inRhino = false;
            drv.vx = 0;
            drv.vz = 0;
            ejectedPlayerId = drv.id;
          }
          v.driverId = null;
        }
        if (Array.isArray(v.passengerIds)) {
          for (const pid of v.passengerIds) {
            const pass = this.players.get(pid);
            if (pass) {
              this._placePlayerAtVehicleExit(pass, v, false);
              pass.vehicleId = null;
              pass.seatRole = null;
              pass.inRhino = false;
              pass.vx = 0;
              pass.vz = 0;
            }
          }
          v.passengerIds = [];
        }
        v.y = 0;
        v.speed = 0;
        v.steer = 0;
        v.vx = 0;
        v.vz = 0;
        v.drifting = false;
        v.nitro = false;
        v.hijackProgress = 0;
        v.lastHijackAttemptAt = 0;
        v.respawnAt = now + 8000;
      }
      this._broadcastAll('vehicle:damaged', {
        vehicleId: v.id,
        hp: v.hp,
        maxHp: v.maxHp,
        destroyed,
        ejectedPlayerId,
      });
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true, hp: v.hp, destroyed });
    }

    if (event === 'vehicle:update') {
      const v = this.vehicles.get(player.vehicleId);
      if (!v || v.driverId !== actorId) return;
      const rawX = Number(payload?.x);
      const rawZ = Number(payload?.z);
      const rawYaw = Number(payload?.yaw);
      if (![rawX, rawZ, rawYaw].every(Number.isFinite)) return;
      const prevX = v.x;
      const prevZ = v.z;
      const prevYaw = v.yaw;
      const dt = Math.max(0.016, Math.min(0.5, (now - (v.lastUpdate || now)) / 1000));
      const isHeli = v.model === 'maverick' || v.model === 'hunter';
      const isPlane = v.model === 'skimmer' || v.model === 'dodo';
      const isBoat = isBoatModel(v.model);
      const isAir = isHeli || isPlane;
      const isRhino = v.model === 'rhino' || String(v.id || '').startsWith('panzer-');
      const rawY = Number(payload?.y);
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
      let resolved;
      let nextY;
      if (isBoat) {
        resolved = clampToNearestWater(rawX, rawZ, 2.6);
        nextY = 0;
        v.submerged = false;
      } else if (isAir) {
        resolved = resolveOpenWorldCollision(rawX, rawZ, radius, Number.isFinite(rawY) ? Math.max(-2.8, Math.min(140, rawY)) : 0);
        const inWater = isPointInWater(resolved.x, resolved.z);
        if (v.model === 'dodo' && inWater && (!Number.isFinite(rawY) || rawY < 0.35)) {
          nextY = Number.isFinite(rawY) ? Math.max(-2.8, Math.min(140, rawY)) : 0;
          v.submerged = Boolean(payload?.submerged || nextY < -0.55);
        } else {
          nextY = Number.isFinite(rawY) ? Math.max(0, Math.min(140, rawY)) : 0;
          v.submerged = false;
        }
      } else {
        const provisionalY = Number.isFinite(rawY) ? Math.max(-2.8, Math.min(90, rawY)) : 0;
        resolved = payload?.seaways
          ? resolveOpenWorldCollision(rawX, rawZ, radius, provisionalY)
          : resolveLandVehicleCollision(rawX, rawZ, radius, provisionalY);
        const inWater = isPointInWater(resolved.x, resolved.z);
        nextY = Number.isFinite(rawY)
          ? Math.max(inWater ? -2.8 : 0, Math.min(90, rawY))
          : 0;
        v.submerged = Boolean(payload?.submerged || (inWater && nextY < -0.55));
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
      const rawVx = Number(payload?.vx);
      const rawVz = Number(payload?.vz);
      const vx = Number.isFinite(rawVx) ? Math.max(-80, Math.min(80, rawVx)) : (resolved.x - prevX) / dt;
      const vz = Number.isFinite(rawVz) ? Math.max(-80, Math.min(80, rawVz)) : (resolved.z - prevZ) / dt;
      this._checkMove(player, v, resolved);
      v.x = resolved.x;
      v.y = nextY;
      v.z = resolved.z;
      v.yaw = rawYaw;
      v.speed = Number.isFinite(Number(payload?.speed)) ? Number(payload.speed) : 0;
      v.steer = Number.isFinite(Number(payload?.steer)) ? Number(payload.steer) : 0;
      v.vx = Number(Math.max(-80, Math.min(80, vx)).toFixed(2));
      v.vz = Number(Math.max(-80, Math.min(80, vz)).toFixed(2));
      v.drifting = Boolean(payload.drifting);
      v.nitro = Boolean(payload.nitro);
      v.lastUpdate = now;
      player.x = v.x;
      player.y = v.y;
      player.z = v.z;
      player.yaw = v.yaw;
      player.vx = v.vx;
      player.vz = v.vz;
      player.inRhino = isRhino;
      player.lastUpdate = now;
      if (
        Math.hypot(resolved.x - prevX, resolved.z - prevZ) > 0.08 ||
        Math.abs(rawYaw - prevYaw) > 0.06 ||
        Math.abs(v.speed) > 0.3 ||
        Math.abs(v.steer) > 0.05
      ) {
        player.lastActivityAt = now;
      }
      if (Array.isArray(v.passengerIds)) {
        for (const pid of v.passengerIds) {
          const pass = this.players.get(pid);
          if (pass) {
            pass.x = v.x;
            pass.y = v.y;
            pass.z = v.z;
            pass.yaw = v.yaw;
            pass.vx = v.vx;
            pass.vz = v.vz;
            pass.inRhino = isRhino;
            pass.lastUpdate = now;
            if (player.settleUntil > (pass.settleUntil || 0)) pass.settleUntil = player.settleUntil;
          }
        }
      }
      this._checkPickups(player, now);
      return;
    }

    if (event === 'vip:refresh') {
      if (!player.alive) return ack?.({ ok: false, error: 'Cannot relax while downed.' });
      const kind = payload?.kind === 'bar' ? 'bar' : 'sofa';
      const ownsMalibu = player.ownedProperties?.has('prop-malibu');
      const cost = kind === 'bar' && !ownsMalibu ? 75 : 0;
      if ((player.cash || 0) < cost) {
        return ack?.({ ok: false, error: `Need $${cost} for a VIP Tropical Mocktail.` });
      }
      player.cash = Math.max(0, (player.cash || 0) - cost);
      player.health = 100;
      if (kind === 'sofa') {
        player.armor = Math.max(player.armor || 0, 50);
      }
      player.lastActivityAt = now;
      this._broadcastAll('room:state', this.getSnapshot());
      ack?.({ ok: true, kind, cost, hp: player.health, armor: player.armor, cash: player.cash });
      return;
    }

    if (event === 'vehicle:tow') {
      if (!player.alive) return;
      const v = this.vehicles.get(payload?.vehicleId);
      if (!v || v.hp <= 0 || (v.driverId && v.driverId !== actorId)) return;
      const isBoat = isBoatModel(v.model);
      const isHeli = v.model === 'maverick' || v.model === 'hunter';
      const isPlane = v.model === 'skimmer' || v.model === 'dodo';
      if (isBoat || isHeli || isPlane) return;
      const nx = Number(payload?.x);
      const ny = Number(payload?.y);
      const nz = Number(payload?.z);
      const nyaw = Number(payload?.yaw);
      if (!Number.isFinite(nx) || !Number.isFinite(nz)) return;
      const distPlayer = Math.hypot((player.x || 0) - nx, (player.z || 0) - nz);
      if (distPlayer > 18) return;
      v.x = Math.max(OCEAN_BOUNDS.minX + 6, Math.min(OCEAN_BOUNDS.maxX - 6, nx));
      v.z = Math.max(OCEAN_BOUNDS.minZ + 6, Math.min(OCEAN_BOUNDS.maxZ - 6, nz));
      v.y = Number.isFinite(ny) ? Math.max(-3.0, Math.min(55, ny)) : v.y;
      if (Number.isFinite(nyaw)) v.yaw = nyaw;
      v.submerged = !isPointOnLand(v.x, v.z, 1.25);
      v.speed = 0;
      v.lastUpdate = now;
      player.lastActivityAt = now;
      return;
    }

    if (event === 'vehicle:salvage') {
      if (!player.alive) return ack?.({ ok: false, error: 'Cannot salvage while downed.' });
      const v = this.vehicles.get(payload?.vehicleId);
      if (!v) return ack?.({ ok: false, error: 'Vehicle not found.' });
      if (v.hp <= 0) return ack?.({ ok: false, error: 'Vehicle is wrecked and respawning.' });
      const isBoat = isBoatModel(v.model);
      const isHeli = v.model === 'maverick' || v.model === 'hunter';
      const isPlane = v.model === 'skimmer' || v.model === 'dodo';
      if (isBoat || isHeli || isPlane) {
        return ack?.({ ok: false, error: 'Only land cars and motorcycles can be salvaged.' });
      }
      if (v.driverId && v.driverId !== actorId) {
        return ack?.({ ok: false, error: 'Vehicle is occupied by another driver.' });
      }
      const isInside = player.vehicleId === v.id;
      const dist = Math.hypot((player.x || 0) - (v.x || 0), (player.z || 0) - (v.z || 0));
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
        Math.hypot((player.x || 0) - reqX, (player.z || 0) - reqZ) <= 16 &&
        isPointOnLand(reqX, reqZ, 1.1);
      const dry = usePulledSpot ? { x: reqX, z: reqZ } : clampToNearestLand(v.x, v.z, 3.2);
      const fee = pulledByPlayer ? 0 : (v.y || 0) < -0.55 && player.cash >= 75 ? 75 : 0;
      player.cash = Math.max(0, player.cash - fee);
      player.lastActivityAt = now;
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
      v.lastUpdate = now;
      if (isInside) {
        player.x = v.x;
        player.y = 0;
        player.z = v.z;
        player.vx = 0;
        player.vz = 0;
      }
      if (Array.isArray(v.passengerIds)) {
        for (const pid of v.passengerIds) {
          const pass = this.players.get(pid);
          if (pass) {
            pass.x = v.x;
            pass.y = 0;
            pass.z = v.z;
            pass.vx = 0;
            pass.vz = 0;
          }
        }
      }
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true, fee, vehicle: this._serializeVehicle(v), cash: player.cash });
    }

    if (event === 'vehicle:customize') {
      if (!player.alive) return ack?.({ ok: false, error: 'Cannot customize vehicle while downed.' });
      if (!player.vehicleId) {
        return ack?.({ ok: false, error: 'Drive a vehicle to customize it at Solmar Customs.' });
      }
      const v = this.vehicles.get(player.vehicleId);
      if (!v) return ack?.({ ok: false, error: 'Vehicle not found.' });
      if (v.hp <= 0) return ack?.({ ok: false, error: 'Vehicle is wrecked and respawning.' });
      if (v.driverId !== actorId) {
        return ack?.({ ok: false, error: 'Only the driver can customize this vehicle.' });
      }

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
      if (player.cash < cost) {
        return ack?.({ ok: false, error: `Not enough cash! Need $${cost}.` });
      }

      player.cash -= cost;
      player.lastActivityAt = now;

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
      v.lastUpdate = now;

      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({
        ok: true,
        upgradeId,
        cost,
        vehicle: this._serializeVehicle(v),
        cash: player.cash,
      });
    }

    if (event === 'vehicle:refuel') {
      if (!player.alive) {
        return ack?.({ ok: false, error: 'Cannot refuel while downed.' });
      }
      const targetVehId =
        typeof payload?.vehicleId === 'string' && payload.vehicleId
          ? payload.vehicleId
          : player.vehicleId;
      const v = targetVehId ? this.vehicles.get(targetVehId) : null;
      if (!v || v.hp <= 0) {
        return ack?.({ ok: false, error: 'No vehicle found to refuel.' });
      }
      if (player.vehicleId !== v.id && Math.hypot((player.x || 0) - v.x, (player.z || 0) - v.z) > 18) {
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
            Math.hypot(v.x - station.x, v.z - station.z),
            Math.hypot((player.x || 0) - station.x, (player.z || 0) - station.z)
          )
        : Infinity;
      if (!station || distToStation > 16) {
        return ack?.({ ok: false, error: 'Drive or stand within 16m of a gas station to refuel!' });
      }
      const currentFuel = Number.isFinite(v.fuel) ? v.fuel : 100;
      const missing = Math.max(0, 100 - currentFuel);
      if (missing < 2) {
        const msg = '⛽ Tank is already full!';
        this._sendToPlayer(actorId, 'toast', msg);
        return ack?.({ ok: false, error: msg, message: msg });
      }
      const fuelType = v.fuelType || getVehicleSpec(v.model).fuelType || 'petrol';
      const cost = computeRefuelCost(fuelType, missing);
      if (player.cash < cost) {
        const msg = `Not enough cash! Need $${cost}.`;
        this._sendToPlayer(actorId, 'shop:result', { ok: false, error: msg, message: msg });
        this._sendToPlayer(actorId, 'toast', msg);
        return ack?.({ ok: false, error: msg, message: msg });
      }
      player.cash -= cost;
      player.lastActivityAt = now;
      v.fuel = 100;
      v.fuelType = fuelType;
      v.lastUpdate = now;
      const refuelEvent = {
        vehicleId: v.id,
        fuel: 100,
        cost,
        fuelType,
        stationName: station.name,
        playerCash: player.cash,
      };
      this._broadcastAll('vehicle:refueled', refuelEvent);
      this._sendToPlayer(actorId, 'toast', `⛽ Tank filled to 100% (-$${cost})`);
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({
        ok: true,
        ...refuelEvent,
        vehicle: this._serializeVehicle(v),
        player: this._serializePlayer(player),
      });
    }

    if (event === 'dealership:buy') {
      if (!player.alive) {
        return ack?.({ ok: false, error: 'Cannot buy vehicles while downed.' });
      }
      player.lastActivityAt = now;
      const model = String(payload?.model || '').toLowerCase();
      const spec = DEALERSHIP_BY_MODEL.get(model);
      if (!spec) {
        const msg = 'Vehicle model is not available at the dealership.';
        this._sendToPlayer(actorId, 'dealership:result', { ok: false, error: msg, message: msg });
        return ack?.({ ok: false, error: msg, message: msg });
      }
      const dealership =
        CAR_DEALERSHIPS.find((d) => d.id === payload?.dealershipId) || CAR_DEALERSHIPS[0];
      if (!dealership) {
        return ack?.({ ok: false, error: 'Dealership unavailable.' });
      }
      if (player.cash < spec.price) {
        const msg = `Need $${spec.price} to buy ${spec.name}.`;
        this._sendToPlayer(actorId, 'dealership:result', { ok: false, error: msg, message: msg });
        return ack?.({ ok: false, error: msg, message: msg });
      }
      player.cash -= spec.price;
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
      const serialized = this._serializeVehicle(veh);
      this._broadcastAll('vehicle:spawned', { vehicle: serialized });
      this._sendToPlayer(actorId, 'dealership:result', {
        ok: true,
        vehicle: serialized,
        cash: player.cash,
        dealershipName: dealership.name,
      });
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({
        ok: true,
        vehicle: serialized,
        cash: player.cash,
        dealershipName: dealership.name,
        player: this._serializePlayer(player),
      });
    }

    if (event === 'combat:fire') {
      const weaponId = payload?.weapon || player.weapon;
      const stats = WEAPON_STATS[weaponId];
      if (!stats || !player.alive) return ack?.({ ok: false, error: 'Cannot attack right now.' });
      if (!this._canUseWeapon(player, weaponId)) {
        return ack?.({ ok: false, error: 'Buy this weapon at Gulf Outfitters [B] first!' });
      }
      const guest = actorId !== this.id;
      if (guest) {
        // Room for the rapid-fire cheat, a tank's extra splash message and 1.5 s of network bunching
        const interval = stats.cooldownMs / 1.6;
        const burst = Math.max(3, Math.ceil(1500 / interval));
        if (!this._takeToken(`${actorId}:fire:${stats.id}`, burst, 1 / interval)) {
          return ack?.({ ok: true, hit: false, killed: false, vehicleHit: null });
        }
      }
      // Margin for the camera standing behind the shooter and for lag
      const from = (player.vehicleId && this.vehicles.get(player.vehicleId)) || player;
      const inReach = (t) =>
        !guest ||
        (now >= (player.settleUntil || 0) &&
          Math.hypot(t.x - from.x, t.z - from.z) <= stats.range + 15 + Math.hypot(t.vx || 0, t.vz || 0) * 0.5);
      const point = (p) => p && { x: Number(p.x) || 0, y: Number(p.y) || 0, z: Number(p.z) || 0 };
      const hitPoint = point(payload.hitPoint);
      const headDamage = payload.headshot && stats.id !== 'fists' ? stats.damage * 2 : stats.damage;
      player.lastActivityAt = now;
      this._broadcastAll('combat:shot', {
        shooterId: actorId,
        weapon: stats.id,
        origin: point(payload.origin),
        hitPoint,
        ts: now,
      }, actorId);

      let hit = false;
      let killed = false;
      let vehicleHit = null;

      const applyPoliceDamage = (copId, dmgAmount) => {
        const cop = this.police.get(copId);
        if (!cop || !cop.alive) return;
        cop.hp = Math.max(0, cop.hp - dmgAmount);
        this._applyCrimeHeat(player, { deltaHeat: 2, minStars: 2 });
        hit = true;
        if (cop.hp <= 0) {
          cop.alive = false;
          cop.sirenOn = false;
          cop.chasingId = null;
          cop.respawnAt = now + (cop.kind === 'boat' ? 20000 : 14000);
          player.cash += cop.kind === 'boat' ? 20 : 5;
          player.kills += 1;
          this._applyCrimeHeat(player, { deltaHeat: 4, minStars: 2 });
          killed = true;
          this._broadcastAll('combat:kill', {
            id: `kill-${now}-${cop.id}`,
            killerId: actorId,
            killerName: player.nickname,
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
      const aimedCop = this.police.get(payload?.policeTargetId);
      if (aimedCop && inReach(aimedCop)) {
        damagedCops.add(payload.policeTargetId);
        const onFoot = aimedCop.kind === 'officer' || aimedCop.kind === 'swat';
        applyPoliceDamage(payload.policeTargetId, onFoot ? headDamage : stats.damage);
      }
      if (stats.explosive && Array.isArray(payload?.splashPoliceIds)) {
        for (const spId of payload.splashPoliceIds) {
          const cop = this.police.get(spId);
          if (!cop || damagedCops.has(spId)) continue;
          if (guest && !(hitPoint && inReach(hitPoint) && Math.hypot(cop.x - hitPoint.x, cop.z - hitPoint.z) <= 20)) continue;
          damagedCops.add(spId);
          applyPoliceDamage(spId, stats.damage);
        }
      }

      if (!payload?.policeTargetId && payload?.targetId && payload.targetId !== actorId) {
        const victim = this.players.get(payload.targetId);
        const victimVeh = victim?.vehicleId ? this.vehicles.get(victim.vehicleId) : null;
        const victimInRhino = Boolean(
          victim?.inRhino ||
          victimVeh?.model === 'rhino' ||
          String(victim?.vehicleId || '').startsWith('panzer-')
        );
        if (victim && victim.alive && now >= victim.spawnShieldUntil && (!victimInRhino || stats.explosive) && inReach(victimVeh || victim)) {
          let rem = headDamage;
          if (victim.armor > 0) {
            const abs = Math.min(victim.armor, rem);
            victim.armor -= abs;
            rem -= abs;
          }
          victim.health = Math.max(0, victim.health - rem);
          this._applyCrimeHeat(player, { deltaHeat: victim.health <= 0 ? 3 : 1, minStars: 1 });
          hit = true;
          this._broadcastAll('combat:hit', { victimId: victim.id, damage: headDamage });
          if (victim.health <= 0) {
            player.kills += 1;
            player.cash += 30;
            killed = true;
            this._eliminatePlayer(victim, player.id, player.nickname, stats.name, false);
          }
        }
      } else if (!payload?.policeTargetId && payload?.vehicleTargetId) {
        const v = this.vehicles.get(payload.vehicleTargetId);
        const isRhinoTarget = v && (v.model === 'rhino' || String(v.id || '').startsWith('panzer-'));
        if (v && v.hp > 0 && (!isRhinoTarget || stats.explosive) && inReach(v)) {
          v.hp = Math.max(0, v.hp - stats.damage);
          hit = true;
          let ejectedPlayerId = null;
          const destroyed = v.hp <= 0;
          if (destroyed) {
            if (v.driverId) {
              const drv = this.players.get(v.driverId);
              if (drv) {
                this._placePlayerAtVehicleExit(drv, v, false);
                drv.vehicleId = null;
                drv.seatRole = null;
                drv.inRhino = false;
                ejectedPlayerId = drv.id;
              }
              v.driverId = null;
            }
            if (Array.isArray(v.passengerIds)) {
              for (const pid of v.passengerIds) {
                const pass = this.players.get(pid);
                if (pass) {
                  this._placePlayerAtVehicleExit(pass, v, false);
                  pass.vehicleId = null;
                  pass.seatRole = null;
                  pass.inRhino = false;
                }
              }
              v.passengerIds = [];
            }
            v.y = 0;
            v.speed = 0;
            v.drifting = false;
            v.nitro = false;
            v.hijackProgress = 0;
            v.lastHijackAttemptAt = 0;
            v.respawnAt = now + 8000;
            this._applyCrimeHeat(player, { deltaHeat: 2, minStars: 1 });
          }
          vehicleHit = { vehicleId: v.id, hp: v.hp, maxHp: v.maxHp, destroyed, ejectedPlayerId };
          this._broadcastAll('vehicle:damaged', vehicleHit);
        }
      }

      ack?.({ ok: true, hit, killed, vehicleHit });
      this._broadcastAll('room:state', this.getSnapshot());
      return;
    }

    if (event === 'world:payNSpray') {
      // The spray shop itself waits 5 s; a little less here for jitter
      if (actorId !== this.id && !this._takeToken(`${actorId}:spray`, 1, 1 / 4000)) return ack?.({ ok: false });
      player.lastActivityAt = now;
      const hadHeat = player.wantedStars > 0;
      const freeSunshine = Boolean(player.ownedProperties?.has('prop-sunshine'));
      player.cash = Math.max(0, player.cash - (freeSunshine ? 0 : hadHeat ? PAY_N_SPRAY.cost : 150));
      player.wantedStars = 0;
      player.crimeHeat = 0;
      player.lastCrimeAt = 0;
      player.health = Math.min(100, player.health + 35);
      if (player.vehicleId) {
        const v = this.vehicles.get(player.vehicleId);
        if (v) {
          const st = RESPRAY_COLORS[Math.floor(Math.random() * RESPRAY_COLORS.length)];
          v.color = st.color;
          v.neon = st.neon;
          v.hp = v.maxHp;
          v.fuel = 100;
        }
      }
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true, clearedHeat: hadHeat, freeSunshine });
    }

    if (event === 'combat:selfDamage') {
      if (!player.alive) return ack?.({ ok: false });
      const activeVeh = player.vehicleId ? this.vehicles.get(player.vehicleId) : null;
      const inBulletproofRhino = Boolean(
        activeVeh?.model === 'rhino' || String(player.vehicleId || '').startsWith('panzer-')
      );
      if (inBulletproofRhino) return ack?.({ ok: true, absorbed: true });
      if (payload?.arrest) {
        this._eliminatePlayer(player, 'npc-hostile', 'SPD', 'Arrested', true);
        this._broadcastAll('room:state', this.getSnapshot());
        return ack?.({ ok: true });
      }
      const maxDmg = payload?.explosive ? 100 : 35;
      const rawDmg = Math.max(1, Math.min(maxDmg, Math.round(Number(payload?.damage) || 7)));
      let rem = rawDmg;
      if (player.armor > 0) {
        const abs = Math.min(player.armor, rem);
        player.armor -= abs;
        rem -= abs;
      }
      player.health = Math.max(0, player.health - rem);
      this._broadcastAll('combat:hit', { victimId: player.id, damage: rawDmg });
      if (player.health <= 0) {
        this._eliminatePlayer(player, 'npc-hostile', String(payload?.source || 'Hostile').slice(0, 32), 'Knocked Out', false);
      }
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true });
    }

    if (event === 'story:reward') {
      player.lastActivityAt = now;
      this._payReward(player, String(payload?.chapterId || '').slice(0, 48), payload?.rewardCash);
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true });
    }

    if (event === 'story:payEntry') {
      player.lastActivityAt = now;
      const chapterId = typeof payload?.chapterId === 'string' ? payload.chapterId.slice(0, 64) : '';
      if (chapterId && chapterId.startsWith('ch-') && player.completedChapters?.has(chapterId)) {
        return ack?.({ ok: false, error: 'Mission already completed! Replay is locked.' });
      }
      const entryCost = Math.max(0, Math.min(5000, Math.round(Number(payload?.entryCost) || 0)));
      if (entryCost === 0) {
        return ack?.({ ok: true, paid: 0, cash: player.cash });
      }
      if (player.cash < entryCost) {
        const label = chapterId.startsWith('race-') ? 'race entry' : 'mission buy-in';
        return ack?.({ ok: false, error: `Need $${entryCost} cash for ${label}!` });
      }
      player.cash -= entryCost;
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true, paid: entryCost, cash: player.cash });
    }

    if (event === 'casino:bet') {
      player.lastActivityAt = now;
      const res = resolveCasinoBet(player, payload);
      if (!res.ok) return ack?.(res);
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.(res);
    }

    if (event === 'story:heat') {
      player.lastActivityAt = now;
      this._applyCrimeHeat(player, payload);
      this._broadcastAll('room:state', this.getSnapshot());
      return;
    }

    if (event === 'story:sync') {
      player.lastActivityAt = now;
      if (this.roomMeta.missionMode !== 'coop') {
        return ack?.({ ok: false, error: 'Co-Op story sync is only active in Co-Op mission mode.' });
      }
      const chapterId = String(payload?.chapterId || '').slice(0, 48);
      const chapterTitle = String(payload?.chapterTitle || '')
        .replace(/[\u0000-\u001F\u007F<>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 64);
      const completed = Boolean(payload?.completed);
      const chapter = STORY_CHAPTERS.find((c) => c.id === chapterId);
      const shared = this.roomMeta.sharedStoryIndex || 0;
      let nextIdx = Number(payload?.storyIndex);
      let maxCash = 25000;
      if (completed && !chapter) return ack?.({ ok: false, error: 'Unknown mission.' });
      if (actorId !== this.id) {
        // A friend may only finish the mission the room is on, so the host's story cannot be skipped
        // The room's mission is the first one from the shared index that the host has not done, saved games included
        const done = new Set([
          ...this.completedCoopChapters,
          ...(this.players.get(this.id)?.completedChapters || []),
          ...(loadSaveData().completedChapters || []),
        ]);
        const openFrom = (i) => {
          while (i < STORY_CHAPTERS.length && done.has(STORY_CHAPTERS[i].id)) i += 1;
          return i;
        };
        const current = openFrom(shared);
        if (!completed || STORY_CHAPTERS[current]?.id !== chapterId || now - this.lastGuestChapterAt < CHAPTER_GAP_MS) {
          return ack?.({ ok: false, error: 'The room is on another mission.' });
        }
        this.lastGuestChapterAt = now;
        nextIdx = openFrom(current + 1);
        maxCash = Math.round(chapter.rewardCash * STORY_BONUS);
      }
      if (Number.isFinite(nextIdx)) {
        this.roomMeta.sharedStoryIndex = Math.max(shared, Math.min(STORY_CHAPTERS.length, Math.round(nextIdx)));
      }

      const requestedCash = Math.max(0, Math.min(maxCash, Math.round(Number(payload?.rewardCash) || 0)));

      let awardedCash = 0;
      if (!this.completedCoopChapters) this.completedCoopChapters = new Set();

      if (completed && chapterId && !this.completedCoopChapters.has(chapterId)) {
        this.completedCoopChapters.add(chapterId);
        if (requestedCash > 0) {
          awardedCash = requestedCash;
        }
        for (const p of this.players.values()) {
          if (awardedCash > 0 && !p.completedChapters.has(chapterId)) {
            p.completedChapters.add(chapterId);
            p.cash += awardedCash;
          }
          p.storyChapter = Math.max(p.storyChapter || 0, this.roomMeta.sharedStoryIndex);
        }
      } else {
        for (const p of this.players.values()) {
          p.storyChapter = Math.max(p.storyChapter || 0, this.roomMeta.sharedStoryIndex);
        }
      }

      const syncEvent = {
        storyIndex: this.roomMeta.sharedStoryIndex,
        chapterId,
        chapterTitle,
        byNickname: player.nickname,
        rewardCash: awardedCash,
        completed,
      };
      this._registerDirectory();
      this._broadcastAll('story:synced', syncEvent);
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true, ...syncEvent });
    }

    if (event === 'shop:buy') {
      player.lastActivityAt = now;
      const itemId = payload?.itemId;
      const weaponItem = WEAPON_SHOP_ITEMS[itemId];
      if (weaponItem) {
        if (!(player.ownedWeapons instanceof Set)) {
          player.ownedWeapons = new Set(
            Array.isArray(player.ownedWeapons) ? player.ownedWeapons : ['fists']
          );
        }
        if (player.ownedWeapons.has(weaponItem.weaponId)) {
          return ack?.({ ok: false, error: 'Weapon already owned.' });
        }
        if (player.cash < weaponItem.cost) {
          return ack?.({ ok: false, error: `Need $${weaponItem.cost}.` });
        }
        player.cash -= weaponItem.cost;
        player.ownedWeapons.add(weaponItem.weaponId);
        player.weapon = weaponItem.weaponId;
        this._broadcastAll('room:state', this.getSnapshot());
        return ack?.({
          ok: true,
          weaponUnlocked: weaponItem.weaponId,
          item: weaponItem,
          player: this._serializePlayer(player),
        });
      }

      const outfitItem = OUTFIT_SHOP_ITEMS[itemId];
      if (outfitItem) {
        if (!(player.ownedOutfits instanceof Set)) {
          player.ownedOutfits = new Set(
            Array.isArray(player.ownedOutfits) ? player.ownedOutfits : ['tommy-hawaiian']
          );
        }
        if (player.ownedOutfits.has(outfitItem.outfitId)) {
          return ack?.({ ok: false, error: 'Outfit already owned.' });
        }
        if (player.cash < outfitItem.cost) {
          return ack?.({ ok: false, error: `Need $${outfitItem.cost}.` });
        }
        player.cash -= outfitItem.cost;
        player.ownedOutfits.add(outfitItem.outfitId);
        player.outfit = outfitItem.outfitId;
        this._broadcastAll('room:state', this.getSnapshot());
        return ack?.({
          ok: true,
          outfitUnlocked: outfitItem.outfitId,
          item: outfitItem,
          player: this._serializePlayer(player),
        });
      }

      const hairItem = HAIR_SHOP_ITEMS[itemId];
      if (hairItem) {
        if (!(player.ownedHairStyles instanceof Set)) {
          player.ownedHairStyles = new Set(
            Array.isArray(player.ownedHairStyles) ? player.ownedHairStyles : ['pompadour']
          );
        }
        if (player.ownedHairStyles.has(hairItem.hairStyle)) {
          return ack?.({ ok: false, error: 'Hairstyle already owned.' });
        }
        if (player.cash < hairItem.cost) {
          return ack?.({ ok: false, error: `Need $${hairItem.cost}.` });
        }
        player.cash -= hairItem.cost;
        player.ownedHairStyles.add(hairItem.hairStyle);
        player.hairStyle = hairItem.hairStyle;
        this._broadcastAll('room:state', this.getSnapshot());
        return ack?.({
          ok: true,
          hairStyleUnlocked: hairItem.hairStyle,
          item: hairItem,
          player: this._serializePlayer(player),
        });
      }

      const hairColorItem = HAIR_COLOR_SHOP_ITEMS[itemId];
      if (hairColorItem) {
        const nextHex = hairColorItem.hairColor.toLowerCase();
        if (String(player.hairColor || '').toLowerCase() === nextHex) {
          return ack?.({ ok: false, error: 'Hair color already equipped.' });
        }
        if (player.cash < hairColorItem.cost) {
          return ack?.({ ok: false, error: `Need $${hairColorItem.cost}.` });
        }
        player.cash -= hairColorItem.cost;
        player.hairColor = nextHex;
        this._broadcastAll('room:state', this.getSnapshot());
        return ack?.({
          ok: true,
          hairColorApplied: nextHex,
          item: hairColorItem,
          player: this._serializePlayer(player),
        });
      }

      const accItem = ACCESSORY_SHOP_ITEMS[itemId];
      if (accItem) {
        if (!(player.ownedAccessories instanceof Set)) {
          player.ownedAccessories = new Set(
            Array.isArray(player.ownedAccessories) ? player.ownedAccessories : ['aviators', 'none']
          );
        }
        if (player.ownedAccessories.has(accItem.accessoryId)) {
          return ack?.({ ok: false, error: 'Accessory already owned.' });
        }
        if (player.cash < accItem.cost) {
          return ack?.({ ok: false, error: `Need $${accItem.cost}.` });
        }
        player.cash -= accItem.cost;
        player.ownedAccessories.add(accItem.accessoryId);
        player.accessory = accItem.accessoryId;
        this._broadcastAll('room:state', this.getSnapshot());
        return ack?.({
          ok: true,
          accessoryUnlocked: accItem.accessoryId,
          item: accItem,
          player: this._serializePlayer(player),
        });
      }

      const perkItem = PERK_SHOP_ITEMS[itemId];
      if (perkItem) {
        if (!(player.ownedPerks instanceof Set)) {
          player.ownedPerks = new Set(
            Array.isArray(player.ownedPerks) ? player.ownedPerks : []
          );
        }
        if (player.ownedPerks.has(perkItem.perkId)) {
          return ack?.({ ok: false, error: 'Perk already owned.' });
        }
        if (player.cash < perkItem.cost) {
          return ack?.({ ok: false, error: `Need $${perkItem.cost}.` });
        }
        player.cash -= perkItem.cost;
        player.ownedPerks.add(perkItem.perkId);
        this._broadcastAll('room:state', this.getSnapshot());
        return ack?.({
          ok: true,
          perkUnlocked: perkItem.perkId,
          item: perkItem,
          player: this._serializePlayer(player),
        });
      }

      const item = TACTICAL_SHOP_ITEMS[itemId] || SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) return ack?.({ ok: false, error: 'Unknown item.' });
      if (item.id === 'jerrycan') {
        if (player.cash < item.cost) {
          const msg = `Need $${item.cost}.`;
          this._sendToPlayer(actorId, 'shop:result', { ok: false, itemId: 'jerrycan', error: msg, message: msg });
          return ack?.({ ok: false, error: msg, message: msg });
        }
        let targetVeh = player.vehicleId ? this.vehicles.get(player.vehicleId) : null;
        if (!targetVeh || targetVeh.hp <= 0) {
          targetVeh = null;
          let bestDist = 14;
          for (const cand of this.vehicles.values()) {
            if (cand.hp <= 0) continue;
            const d = Math.hypot((cand.x || 0) - (player.x || 0), (cand.z || 0) - (player.z || 0));
            if (d <= bestDist) {
              bestDist = d;
              targetVeh = cand;
            }
          }
        }
        if (!targetVeh) {
          const msg = 'Stand near or sit in a vehicle to pour Jerrycan!';
          this._sendToPlayer(actorId, 'shop:result', { ok: false, itemId: 'jerrycan', error: msg, message: msg });
          return ack?.({ ok: false, error: msg, message: msg });
        }
        player.cash -= item.cost;
        targetVeh.fuel = Math.min(100, Math.round(((targetVeh.fuel ?? 100) + 45) * 10) / 10);
        targetVeh.lastUpdate = now;
        const refuelEvent = {
          vehicleId: targetVeh.id,
          fuel: targetVeh.fuel,
          cost: item.cost,
          jerrycan: true,
          playerCash: player.cash,
        };
        const shopResult = {
          ok: true,
          itemId: 'jerrycan',
          cash: player.cash,
          message: '⛽ Poured 20L Jerrycan (+45% Fuel)!',
        };
        this._broadcastAll('vehicle:refueled', refuelEvent);
        this._sendToPlayer(actorId, 'shop:result', shopResult);
        this._broadcastAll('room:state', this.getSnapshot());
        return ack?.({
          ...shopResult,
          item,
          vehicle: this._serializeVehicle(targetVeh),
          player: this._serializePlayer(player),
        });
      }
      if (player.cash < item.cost) return ack?.({ ok: false, error: `Need $${item.cost}.` });
      if (item.id === 'armor' && player.armor >= 100) return ack?.({ ok: false, error: 'Armor already full.' });
      if (item.id === 'heavy_armor' && player.armor >= 150) return ack?.({ ok: false, error: 'Heavy armor already full.' });
      if (item.id === 'medkit' && player.health >= 100) return ack?.({ ok: false, error: 'Health already full.' });
      if (item.id === 'bribe' && player.wantedStars <= 0) return ack?.({ ok: false, error: 'No Wanted Stars.' });
      player.cash -= item.cost;
      if (item.id === 'armor') player.armor = Math.max(player.armor, 100);
      else if (item.id === 'heavy_armor') player.armor = 150;
      else if (item.id === 'medkit') player.health = 100;
      else if (item.id === 'bribe') {
        player.wantedStars = 0;
        player.crimeHeat = 0;
        player.lastCrimeAt = 0;
      }
      this._broadcastAll('room:state', this.getSnapshot());
      if (item.id === 'energy_drink') {
        return ack?.({ ok: true, buff: 'energy_drink', durationSec: 30, item, player: this._serializePlayer(player) });
      }
      if (item.id === 'bodyguard_pager') {
        return ack?.({ ok: true, summonBodyguard: true, durationSec: 90, item, player: this._serializePlayer(player) });
      }
      return ack?.({ ok: true, item, player: this._serializePlayer(player) });
    }

    if (event === 'shop:buyProperty') {
      player.lastActivityAt = now;
      const prop = PROPERTIES.find((p) => p.id === payload?.propId);
      if (!prop) return ack?.({ ok: false, error: 'Unknown property.' });
      if (!player.ownedProperties) player.ownedProperties = new Set();
      if (player.ownedProperties.has(prop.id)) {
        return ack?.({ ok: false, error: 'You already own this property.' });
      }
      if (player.cash < prop.cost) return ack?.({ ok: false, error: `Need $${prop.cost}.` });
      player.cash -= prop.cost;
      player.ownedProperties.add(prop.id);
      const ownedArr = [...player.ownedProperties];
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true, property: prop, ownedProperties: ownedArr });
    }

    if (event === 'shop:buyVipVehicle') {
      player.lastActivityAt = now;
      const vip = VIP_DELIVERIES.find((v) => v.id === payload?.vipId);
      if (!vip) return ack?.({ ok: false, error: 'Unknown VIP vehicle.' });
      if (player.cash < vip.cost) return ack?.({ ok: false, error: `Need $${vip.cost}.` });
      player.cash -= vip.cost;
      const yaw = Number.isFinite(player.yaw) ? player.yaw : 0;
      const rawX = player.x + Math.sin(yaw) * 6.0;
      const rawZ = player.z + Math.cos(yaw) * 6.0;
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
        y: isBoat ? -0.52 : 0,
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
      this.vehicles.set(veh.id, veh);
      this._broadcastAll('room:state', this.getSnapshot());
      return ack?.({ ok: true, vip, vehicle: this._serializeVehicle(veh) });
    }

    if (event === 'chat:send') {
      player.lastActivityAt = now;
      const text = String(payload?.text || '').trim().slice(0, 160);
      if (!text) return ack?.({ ok: false });
      if (text.startsWith('/')) {
        const cmd = text.split(' ')[0].toLowerCase();
        const sendSys = (msgText) => {
          const ev = { id: `sys-${now}-${Math.random().toString(36).slice(2, 5)}`, text: msgText, ts: now };
          if (actorId === this.id) this._dispatchLocal('chat:system', ev);
          else this.connections.get(actorId)?.send({ type: 'p2p:push', event: 'chat:system', payload: ev });
        };
        if (cmd === '/help') {
          sendSys('Commands: /help, /unstuck (safe teleport on foot), /players (room roster), /clear (Host only)');
          return ack?.({ ok: true, command: '/help' });
        }
        if (cmd === '/players') {
          const roster = [...this.players.values()]
            .map((p) => (p.id === this.id ? `${p.nickname} [Host]` : p.nickname))
            .join(', ');
          sendSys(`Active players (${this.players.size}/${this.roomMeta.maxPlayers}): ${roster}`);
          return ack?.({ ok: true, command: '/players' });
        }
        if (cmd === '/unstuck') {
          if (!player.alive) {
            sendSys('Cannot use /unstuck while downed.');
            return ack?.({ ok: false, error: 'Cannot use /unstuck while downed.' });
          }
          if (player.vehicleId) {
            sendSys('Exit your vehicle before using /unstuck.');
            return ack?.({ ok: false, error: 'Exit your vehicle before using /unstuck.' });
          }
          let nearest = SAFE_SPAWNS[0];
          let bestD = Infinity;
          for (const sp of SAFE_SPAWNS) {
            const d = Math.hypot(sp.x - player.x, sp.z - player.z);
            if (d < bestD) { bestD = d; nearest = sp; }
          }
          player.x = nearest.x;
          player.y = nearest.y;
          player.z = nearest.z;
          player.yaw = nearest.yaw;
          player.vx = 0;
          player.vz = 0;
          player.lastUpdate = now;
          this._broadcastAll('player:respawned', { player: this._serializePlayer(player) });
          this._broadcastAll('room:state', this.getSnapshot());
          sendSys(`Teleported to nearest safe spawn (${nearest.x}, ${nearest.z}).`);
          return ack?.({ ok: true, command: '/unstuck' });
        }
        if (cmd === '/clear') {
          if (actorId !== this.id) {
            sendSys('Only the room Host can clear chat history.');
            return ack?.({ ok: false });
          }
          this._broadcastAll('chat:system', { id: `sys-${now}`, text: `${player.nickname} cleared the chat history.`, ts: now, clear: true });
          return ack?.({ ok: true, command: '/clear' });
        }
        sendSys(`Unknown command "${cmd}". Type /help for available commands.`);
        return ack?.({ ok: false });
      }
      this._broadcastAll('chat:message', {
        id: `msg-${now}-${Math.random().toString(36).slice(2, 5)}`,
        senderId: actorId,
        senderName: player.nickname,
        isHost: actorId === this.id,
        text,
        ts: now,
      });
      return ack?.({ ok: true });
    }

    if (event === 'room:kick' && actorId === this.id) {
      player.lastActivityAt = now;
      const targetId = payload?.targetId;
      const conn = this.connections.get(targetId);
      if (conn) {
        conn.send({ type: 'p2p:push', event: 'room:kicked', payload: { reason: 'You were kicked by the Host.' } });
        setTimeout(() => conn.close(), 150);
        this._dropPlayer(targetId);
        this.leftPlayers.delete(targetId); // nothing waits for them: they start over if let in again
        this.seats.delete(targetId);
        this.roomKey = generateHostToken(); // the kicked player's key stops working
        this._newInvite(); // and so does any invite link they hold
        this._shareSecrets();
      }
      return ack?.({ ok: true });
    }

    if (event === 'room:updateSettings' && actorId === this.id) {
      player.lastActivityAt = now;
      if (payload?.roomName) this.roomMeta.name = String(payload.roomName).slice(0, 32);
      if (payload?.maxPlayers) this.roomMeta.maxPlayers = Math.max(2, Math.min(20, Number(payload.maxPlayers)));
      const before = `${this.roomMeta.isPrivate}|${this.password}`;
      if (payload?.isPrivate !== undefined) this.roomMeta.isPrivate = Boolean(payload.isPrivate);
      if (payload?.password) this.password = String(payload.password).trim();
      if (`${this.roomMeta.isPrivate}|${this.password}` !== before) this._newInvite(); // old links stop working
      this.roomKey = generateHostToken(); // friends who left before the change need the new password
      this._shareSecrets();
      this._registerDirectory();
      this._broadcastAll('room:metaUpdated', { room: this.roomMeta });
      return ack?.({ ok: true, room: this.roomMeta });
    }
  }

  _eliminatePlayer(victim, killerId, killerName, weaponName, busted) {
    const now = Date.now();
    const currentCash = Math.max(0, victim.cash || 0);
    const medFee = Math.min(currentCash, 150);
    victim.cash = Math.max(0, currentCash - medFee);

    victim.alive = false;
    victim.deaths += 1;
    victim.wantedStars = 0;
    victim.crimeHeat = 0;
    if (victim.vehicleId) {
      this._vacateVehicle(victim);
    }

    this._broadcastAll('combat:kill', {
      id: `kill-${now}`,
      killerId,
      killerName,
      victimId: victim.id,
      victimName: victim.nickname,
      weapon: weaponName,
      busted: Boolean(busted),
      medicalFee: medFee,
      respawnMs: 3000,
    });

    this._scheduleRespawn(victim);
  }

  _scheduleRespawn(victim) {
    clearTimeout(this.respawnTimers.get(victim.id));
    this.respawnTimers.set(
      victim.id,
      setTimeout(() => {
        const sp = SAFE_SPAWNS[Math.floor(Math.random() * SAFE_SPAWNS.length)];
        victim.x = sp.x;
        victim.y = 0;
        victim.z = sp.z;
        victim.yaw = sp.yaw;
        victim.vx = 0;
        victim.vz = 0;
        victim.health = 100;
        victim.armor = 0;
        victim.alive = true;
        victim.wantedStars = 0;
        victim.crimeHeat = 0;
        victim.seatRole = null;
        victim.spawnShieldUntil = Date.now() + 2000;
        victim.lastUpdate = Date.now();
        this._broadcastAll('player:respawned', { player: this._serializePlayer(victim) });
      }, 3000)
    );
  }

  _checkPickups(player, now) {
    if (now < (player.settleUntil || 0)) return;
    for (const pk of this.pickups.values()) {
      if (!pk.active) continue;
      if (Math.hypot(player.x - pk.x, player.z - pk.z) > 2.5) continue;
      if (pk.type === 'health' && player.health < 100) {
        player.health = Math.min(100, player.health + pk.value);
        pk.active = false;
        pk.respawnAt = now + 22000;
        this._pickupsDirty = true;
      } else if (pk.type === 'armor' && player.armor < 100) {
        player.armor = Math.min(100, player.armor + pk.value);
        pk.active = false;
        pk.respawnAt = now + 22000;
        this._pickupsDirty = true;
      } else if (pk.type === 'cash') {
        player.cash += pk.value;
        pk.active = false;
        pk.respawnAt = now + 22000;
        this._pickupsDirty = true;
      } else if (pk.type === 'bribe' && player.wantedStars > 0) {
        player.wantedStars = Math.max(0, player.wantedStars - 1);
        if (player.wantedStars === 0) player.crimeHeat = 0;
        pk.active = false;
        pk.respawnAt = now + 35000;
        this._pickupsDirty = true;
      } else if (pk.type === 'outfit') {
        const curIdx = VALID_OUTFIT_CYCLE.indexOf(player.outfit);
        player.outfit = VALID_OUTFIT_CYCLE[(curIdx + 1) % VALID_OUTFIT_CYCLE.length];
        pk.active = false;
        pk.respawnAt = now + 12000;
        this._pickupsDirty = true;
      } else if (pk.type === 'weapon') {
        const wId = pk.weapon || pk.weaponId;
        if (wId && WEAPON_STATS[wId]) {
          if (!(player.ownedWeapons instanceof Set)) {
            player.ownedWeapons = new Set(['fists']);
          }
          player.ownedWeapons.add(wId);
          pk.active = false;
          pk.respawnAt = now + 22000;
          this._pickupsDirty = true;
        }
      }
    }
  }

  _tick() {
    if (this._destroyed) return;
    const now = Date.now();
    const dt = Math.max(0.016, Math.min(0.12, (now - this.lastTick) / 1000));
    this.lastTick = now;
    this.hot = tickHotPackage(this.hot, this.players, SAFE_SPAWNS, now);

    if (now - (this._lastAfkCheckAt || 0) >= 1000) {
      this._lastAfkCheckAt = now;
      const allPlayers = [...this.players.values()];
      const afkPlayers = allPlayers.filter(
        (p) => now - (p.lastActivityAt ?? this.lastTick ?? now) >= this.afkTimeoutMs
      );
      if (allPlayers.length > 0 && afkPlayers.length === allPlayers.length) {
        const reason = 'Server closed: all players were inactive (AFK) for 10 minutes.';
        for (const conn of this.connections.values()) {
          try {
            if (conn.open) {
              conn.send({
                type: 'p2p:push',
                event: 'room:kicked',
                payload: { roomName: this.roomMeta.name, reason, code: 'AFK_KICK' },
              });
            }
          } catch {
            // Ignore send errors while closing
          }
        }
        this._dispatchLocal('room:kicked', { roomName: this.roomMeta.name, reason, code: 'AFK_KICK' });
        this.destroy();
        return;
      }
      const idleGuests = afkPlayers.filter((p) => p.id !== this.id);
      if (idleGuests.length > 0) {
        for (const p of idleGuests) {
          if (p.vehicleId) this._vacateVehicle(p);
          this.players.delete(p.id);
          const conn = this.connections.get(p.id);
          this.connections.delete(p.id);
          if (conn) {
            try {
              if (conn.open) {
                conn.send({
                  type: 'p2p:push',
                  event: 'room:kicked',
                  payload: {
                    roomName: this.roomMeta.name,
                    reason: 'You were removed for being inactive (AFK) for 10 minutes.',
                    code: 'AFK_KICK',
                  },
                });
              }
              setTimeout(() => conn.close(), 100);
            } catch {
              // Ignore close errors
            }
          }
          this.roomMeta.playerCount = this.players.size;
          this._broadcastAll('room:playerLeft', { playerId: p.id, room: { ...this.roomMeta } });
          this._broadcastAll('chat:system', {
            id: `sys-${now}-${Math.random().toString(36).slice(2, 5)}`,
            text: `${p.nickname} was removed for being inactive (AFK).`,
            ts: now,
          });
        }
        this._registerDirectory();
      }
    }

    for (const pk of this.pickups.values()) {
      if (!pk.active && now >= pk.respawnAt) {
        pk.active = true;
        this._pickupsDirty = true;
      }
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
        v.steer = 0;
        v.vx = 0;
        v.vz = 0;
        v.driverId = null;
        v.passengerIds = [];
        v.hijackProgress = 0;
        v.lastHijackAttemptAt = 0;
        v.respawnAt = 0;
      }
    }

    const wanted = [];
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      if (p.wantedStars > 0 && now - p.lastCrimeAt >= 28000) {
        p.wantedStars = Math.max(0, p.wantedStars - 1);
        if (p.wantedStars === 0) p.crimeHeat = 0;
        p.lastCrimeAt = p.wantedStars > 0 ? now : 0;
      }
      if (p.wantedStars > 0) wanted.push(p);
    }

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
        let target = null;
        let best = Infinity;
        for (const wp of wanted) {
          const d = Math.hypot(wp.x - cop.x, wp.z - cop.z);
          if (!isPointInWater(wp.x, wp.z, 0.25) && d > 115) continue;
          if (d < best) {
            best = d;
            target = wp;
          }
        }
        if (target) {
          cop.sirenOn = true;
          cop.chasingId = target.id;
          const dx = target.x - cop.x;
          const dz = target.z - cop.z;
          const d = Math.hypot(dx, dz) || 1;
          const starBoost = Math.max(0, Math.min(5, target.wantedStars) - 1);
          const pursuitSpeed = 17.5 + starBoost * 1.4;
          if (d > 16) {
            stepPoliceOnWater(cop, target.x, target.z, pursuitSpeed, dt);
          } else {
            cop.yaw = Math.atan2(dx, dz);
          }
          if (copCanSee(cop, 1.15, target, 48)) {
            target.lastCrimeAt = Math.max(target.lastCrimeAt, now - 16000);
          }
          if (d <= 44 && (target.wantedStars >= 2 || d <= 22) && now - cop.lastAttackAt >= 2200 && copCanSee(cop, 1.15, target, 44)) {
            cop.lastAttackAt = now;
            const targetVeh = target.vehicleId ? this.vehicles.get(target.vehicleId) : null;
            const inBulletproofRhino = Boolean(
              target.inRhino ||
              targetVeh?.model === 'rhino' ||
              String(target.vehicleId || '').startsWith('panzer-')
            );
            if (inBulletproofRhino) {
              this._broadcastAll('combat:shot', {
                shooterId: cop.id,
                weapon: 'smg',
                origin: { x: cop.x, y: 1.15, z: cop.z },
                hitPoint: { x: target.x, y: (target.y || 0) + 1.4, z: target.z },
              });
            } else if (now >= target.spawnShieldUntil) {
              const hitChance = computeCopHitChance(cop, target);
              if (Math.random() <= hitChance) {
                let rem = 6;
                if (target.armor > 0) {
                  const abs = Math.min(target.armor, rem);
                  target.armor -= abs;
                  rem -= abs;
                }
                target.health = Math.max(0, target.health - rem);
                this._broadcastAll('combat:shot', {
                  shooterId: cop.id,
                  weapon: 'smg',
                  origin: { x: cop.x, y: 1.15, z: cop.z },
                  hitPoint: { x: target.x, y: (target.y || 0) + 1.2, z: target.z },
                });
                this._broadcastAll('combat:hit', { victimId: target.id, damage: rem });
                if (target.health <= 0) {
                  this._eliminatePlayer(target, cop.id, 'SPD Barracuda Boat', 'Arrested', true);
                }
              } else {
                this._broadcastAll('combat:shot', {
                  shooterId: cop.id,
                  weapon: 'smg',
                  origin: { x: cop.x, y: 1.15, z: cop.z },
                  hitPoint: computeMissHitPoint(target),
                });
              }
            }
          }
        } else {
          cop.sirenOn = false;
          cop.chasingId = null;
          const route = cop.patrolRoute;
          const goal = route[cop.patrolIndex % route.length];
          const pd = Math.hypot(goal.x - cop.x, goal.z - cop.z);
          if (pd < 4.5) {
            cop.patrolIndex = (cop.patrolIndex + 1) % route.length;
          } else {
            stepPoliceOnWater(cop, goal.x, goal.z, 10.5, dt);
          }
        }
        continue;
      }

      let target = null;
      let best = Infinity;
      for (const wp of wanted) {
        if (cop.kind === 'swat' && wp.wantedStars < 3) continue;
        const d = Math.hypot(wp.x - cop.x, wp.z - cop.z);
        if (d < best) {
          best = d;
          target = wp;
        }
      }
      if (target) {
        cop.sirenOn = true;
        cop.chasingId = target.id;
        const dx = target.x - cop.x;
        const dz = target.z - cop.z;
        const d = Math.hypot(dx, dz) || 1;
        const starBoost = Math.max(0, Math.min(5, target.wantedStars) - 1) * 1.4;
        const baseSpeed = cop.kind === 'swat' ? 15.5 : cop.kind === 'cruiser' ? 13.5 : 6.6;
        const spd = baseSpeed + (cop.kind === 'officer' ? starBoost * 0.45 : starBoost);
        const stopDist = cop.kind === 'officer' ? 10 : 12;
        if (d > stopDist) {
          stepPoliceOnLand(cop, target.x, target.z, spd, dt);
        } else {
          cop.yaw = Math.atan2(dx, dz);
        }
        if (copCanSee(cop, 1.45, target, 42)) {
          target.lastCrimeAt = Math.max(target.lastCrimeAt, now - 16000);
        }
        const fireRange = cop.kind === 'swat' ? 38 : 30;
        const fireCooldown = cop.kind === 'swat' ? 1550 : 2100;
        if (d <= fireRange && (target.wantedStars >= 2 || d < 13) && now - cop.lastAttackAt >= fireCooldown && copCanSee(cop, 1.45, target, fireRange)) {
          cop.lastAttackAt = now;
          const targetVeh = target.vehicleId ? this.vehicles.get(target.vehicleId) : null;
          const inBulletproofRhino = Boolean(
            target.inRhino ||
            targetVeh?.model === 'rhino' ||
            String(target.vehicleId || '').startsWith('panzer-')
          );
          if (inBulletproofRhino) {
            this._broadcastAll('combat:shot', {
              shooterId: cop.id,
              weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
              origin: { x: cop.x, y: 1.45, z: cop.z },
              hitPoint: { x: target.x, y: (target.y || 0) + 1.4, z: target.z },
            });
          } else if (now >= target.spawnShieldUntil) {
            const hitChance = computeCopHitChance(cop, target);
            if (Math.random() <= hitChance) {
              let rem = cop.kind === 'swat' ? 7 : 5;
              if (target.armor > 0) {
                const abs = Math.min(target.armor, rem);
                target.armor -= abs;
                rem -= abs;
              }
              target.health = Math.max(0, target.health - rem);
              this._broadcastAll('combat:shot', {
                shooterId: cop.id,
                weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
                origin: { x: cop.x, y: 1.45, z: cop.z },
                hitPoint: { x: target.x, y: (target.y || 0) + 1.2, z: target.z },
              });
              this._broadcastAll('combat:hit', { victimId: target.id, damage: rem });
              if (target.health <= 0) {
                this._eliminatePlayer(target, cop.id, cop.kind === 'swat' ? 'SPD SWAT' : 'SPD Patrol', 'Arrested', true);
              }
            } else {
              this._broadcastAll('combat:shot', {
                shooterId: cop.id,
                weapon: cop.kind === 'swat' ? 'smg' : 'pistol',
                origin: { x: cop.x, y: 1.45, z: cop.z },
                hitPoint: computeMissHitPoint(target),
              });
            }
          }
        }
      } else {
        cop.sirenOn = false;
        cop.chasingId = null;
        const route = cop.patrolRoute;
        const goal = route[cop.patrolIndex % route.length];
        const d = Math.hypot(goal.x - cop.x, goal.z - cop.z);
        if (d < 3.0) {
          cop.patrolIndex = (cop.patrolIndex + 1) % route.length;
        } else {
          const sp = cop.kind === 'officer' ? 2.4 : 8.5;
          stepPoliceOnLand(cop, goal.x, goal.z, sp, dt);
        }
      }
    }

    this._tickCount = ((this._tickCount || 0) + 1) % 6;
    const includePickups = Boolean(this._pickupsDirty) || this._tickCount === 0;
    this._pickupsDirty = false;
    this._broadcastAll('room:state', this.getSnapshot(includePickups));
  }

  destroy() {
    this._destroyed = true;
    this.stopTicker?.();
    clearInterval(this.heartbeatHandle);
    clearTimeout(this.graceHandle);
    clearTimeout(this.claimHandle);
    if (typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this._onBeforeUnload);
    }
    this._unregisterDirectory(false);
    for (const t of this.respawnTimers.values()) clearTimeout(t);
    for (const conn of this.connections.values()) conn.close();
    this.connections.clear();
    this.peer?.destroy();
    this.listeners.clear();
  }
}

// === P2P CLIENT SOCKET (connects to Host's Room Code over WebRTC DataChannel) ===
export class P2PClientSocket {
  constructor({ roomCode, nickname, outfit, hairStyle, hairColor, accessory, password }) {
    this.isP2P = true;
    // An invite link carries CODE-TOKEN; a plain code works too
    const [code, invite = ''] = String(roomCode || '').trim().toUpperCase().split('-');
    this.roomCode = code;
    this.invite = invite;
    this.nickname = nickname;
    this.outfit = outfit;
    this.hairStyle = hairStyle;
    this.hairColor = hairColor;
    this.accessory = accessory;
    this.password = password || '';
    this.id = null;
    this.peer = null;
    this.conn = null;
    this.listeners = new Map();
    this.pendingAcks = new Map();
    this.reqCounter = 1;
  }

  async connect() {
    await loadRelay();
    return new Promise((resolve, reject) => {
      const peer = new Peer({ debug: 0, config: rtcConfig });
      this.peer = peer;
      const timeout = setTimeout(() => {
        this.destroy();
        reject(new Error('Could not connect to this server. The host may have gone offline.'));
      }, 12000);

      peer.on('open', (myId) => {
        this.id = myId;
        const conn = this._openConnection(`${PEER_PREFIX}${this.roomCode}`, (msg) => {
          clearTimeout(timeout);
          if (!msg.ok) {
            this.destroy();
            reject(Object.assign(new Error(msg.error || 'Join failed'), { code: msg.code }));
            return;
          }
          this._attach(conn, msg);
          resolve({ selfId: msg.selfId, snapshot: msg.snapshot, socket: this });
        });

        conn?.on('error', (err) => {
          clearTimeout(timeout);
          reject(err);
        });
      });

      peer.on('connection', (conn) => this._handleFriendConnection(conn));

      peer.on('error', (err) => {
        clearTimeout(timeout);
        reject(new Error(err?.message || 'Could not reach server. It may have closed.'));
      });
    });
  }

  _openConnection(peerId, onWelcome, credentials = { password: this.password, invite: this.invite }) {
    const conn = this.peer.connect(peerId, { reliable: true });
    if (!conn) return null; // no line to the broker right now
    conn.on('open', () => {
      conn.send({
        type: 'p2p:hello',
        nickname: this.nickname,
        outfit: this.outfit,
        hairStyle: this.hairStyle,
        hairColor: this.hairColor,
        accessory: this.accessory,
        ...credentials,
      });
    });
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'p2p:welcome') {
        onWelcome(msg);
        return;
      }
      if (conn !== this.conn) return;
      this._silentChecks = 0;
      if (msg.type === 'p2p:ack') {
        const cb = this.pendingAcks.get(msg.reqId);
        if (cb) {
          this.pendingAcks.delete(msg.reqId);
          cb(msg.res);
        }
        return;
      }
      if (msg.type === 'p2p:secrets') {
        this._secrets = { ...this._secrets, ...msg.secrets }; // our own secret is only ever sent once
        return;
      }
      if (msg.type === 'p2p:push') {
        if (msg.event === 'room:state') this._remember(msg.payload);
        if (msg.event === 'room:kicked') this._kicked = true;
        this._dispatch(msg.event, msg.payload);
      }
    });
    conn.on('close', () => {
      if (conn === this.conn) this._recover();
    });
    return conn;
  }

  _attach(conn, welcome) {
    this.conn = conn;
    this.id = welcome.selfId;
    this._secrets = { ...this._secrets, ...welcome.secrets };
    this._remember(welcome.snapshot);
    this._watchHost();
  }

  // Most states skip the pickups, so keep the last ones seen
  _remember(state) {
    this._state = { ...state, pickups: state.pickups || this._state?.pickups };
  }

  // Another guest lost the host too and asks whether this one runs the room now
  _handleFriendConnection(conn) {
    let asked = false;
    conn.on('data', async (msg) => {
      if (asked || msg?.type !== 'p2p:hello') return;
      asked = true;
      await this._recovery;
      if (!conn.open) return;
      if (this._host) {
        this._host._handleIncomingConnection(conn, msg);
        return;
      }
      conn.send({ type: 'p2p:welcome', ok: false, error: 'This player is not the host.', code: 'NOT_HOST' });
      setTimeout(() => conn.close(), 200);
    });
  }

  // The host is gone: rejoin it if it is still there, otherwise the longest-staying guest carries the room on
  _recover() {
    if (this._recovery || this._host || this._kicked || this._destroyed) return;
    clearInterval(this._hostWatch);
    this.conn = null;
    for (const cb of this.pendingAcks.values()) cb({ ok: false });
    this.pendingAcks.clear();
    this._dispatch('chat:system', { id: `sys-${Date.now()}`, text: 'The host left. Moving the city to another player...', ts: Date.now() });
    this._recovery = this._findHost().catch(() => false).then((found) => {
      this._recovery = null;
      if (this._destroyed) return;
      if (!found) {
        this._dispatch('room:kicked', { reason: 'The host left and the room could not be moved.' });
        return;
      }
      this._dispatch('room:state', this._host ? this._host.getSnapshot(true) : this._state);
      this._dispatch('chat:system', { id: `sys-${Date.now()}-ok`, text: 'You are back in the city. The game goes on!', ts: Date.now() });
    });
  }

  async _findHost() {
    const { hostId } = this._state.room;
    const guests = this._state.players.map((p) => p.id).filter((id) => id !== hostId);
    // The first host is reached by room code; one who took over also by its own peer id
    const order = [`${PEER_PREFIX}${this.roomCode}`, ...(hostId.startsWith('host-') ? [] : [hostId]), ...guests];
    const deadline = Date.now() + REJOIN_WINDOW_MS;
    while (Date.now() < deadline && !this._destroyed) {
      if (this.peer.disconnected && !this.peer.destroyed) this.peer.reconnect();
      for (const peerId of order) {
        if (this._destroyed) return false;
        if (peerId === this.id) {
          // Our own internet may be the one that failed: then keep looking for the room, not a copy of it
          const online = await fetch(ROOMS_API_URL, { cache: 'no-store', signal: AbortSignal.timeout(4000) }).then(() => true, () => false);
          if (!online) break;
          if (this._destroyed) return false;
          this._promote();
          return true;
        }
        const answer = await this._askHost(peerId);
        if (answer === 'joined') return true;
        // Alive but not hosting (yet): start over instead of passing it by, or the room would split
        if (answer === 'wait') break;
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    return false;
  }

  // Anyone could answer at the room code by now: send no password, and accept only a host that knows the room key
  async _askHost(peerId) {
    const { roomKey } = this._secrets;
    const nonce = generateHostToken();
    const expected = await proveMember(roomKey, `host|${this.id}|${nonce}`);
    return new Promise((resolve) => {
      let timer = null;
      let verified = false;
      const finish = (answer) => {
        clearTimeout(timer);
        this.peer.off('error', onPeerError);
        if (answer !== 'joined') conn?.close();
        resolve(answer);
      };
      const onPeerError = (err) => {
        if (err.type === 'peer-unavailable' && err.message.includes(peerId)) finish('gone');
      };
      this.peer.on('error', onPeerError);
      const conn = this._openConnection(peerId, (msg) => {
        if (!msg.ok || this._destroyed) return finish('wait');
        if (!verified) return finish('gone');
        this._attach(conn, msg);
        finish('joined');
      }, { nonce });
      if (!conn) return finish('gone');
      conn.on('data', async (msg) => {
        if (msg?.type !== 'p2p:challenge' || verified) return;
        if (msg.proof !== expected) {
          finish('gone');
          return;
        }
        verified = true;
        const proof = await proveMember(roomKey, `guest|${this.id}|${msg.nonce}`);
        if (conn.open) conn.send({ type: 'p2p:proof', proof, seat: this._secrets.seat });
      });
      conn.on('close', () => finish('gone'));
      timer = setTimeout(() => finish('gone'), 5000);
      // Once connected, the other side may itself still be looking for the host
      conn.on('open', () => {
        clearTimeout(timer);
        timer = setTimeout(() => finish('gone'), 20000);
      });
    });
  }

  _promote() {
    const { room } = this._state;
    this._host = new P2PHostSocket({ nickname: this.nickname, roomName: room.name, maxPlayers: room.maxPlayers });
    this._host.resume(this._state, {
      selfId: this.id,
      roomCode: this.roomCode,
      secrets: this._secrets,
      listeners: this.listeners,
    });
  }

  // A crashed or offline host never sends 'close', so five silent checks (10 s) count as gone.
  // Counting checks instead of clock time keeps a guest whose own laptop slept in the room.
  _watchHost() {
    this._silentChecks = 0;
    this._hostWatch = setInterval(() => {
      this._silentChecks += 1;
      if (this._silentChecks < 5) return;
      clearInterval(this._hostWatch);
      this._recover();
    }, 2000);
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

  emit(event, payload, ack) {
    if (typeof payload === 'function') {
      ack = payload;
      payload = {};
    }
    if (event === 'room:leave') {
      this.destroy();
      return ack?.({ ok: true });
    }
    if (this._host) return this._host.emit(event, payload, ack);
    if (!this.conn || !this.conn.open) return ack?.({ ok: false });

    const reqId = ack ? this.reqCounter++ : null;
    if (reqId) this.pendingAcks.set(reqId, ack);
    this.conn.send({ type: 'p2p:event', event, payload, reqId });
  }

  destroy() {
    this._destroyed = true;
    this._host?.destroy();
    clearInterval(this._hostWatch);
    this.conn?.close();
    this.peer?.destroy();
    this.listeners.clear();
    this.pendingAcks.clear();
  }
}
