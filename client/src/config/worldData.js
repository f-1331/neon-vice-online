// Authentic 1986 GTA Vice City Two-Island + Starfish Island + Leaf Links + Prawn Island World Geometry
// Mirrors server/src/worldData.js 1:1

export const WORLD_BOUNDS = {
  minX: -202,
  maxX: 202,
  minZ: -194,
  maxZ: 194,
  groundY: 0,
};

// Driveable islands, beach, pier & 4 causeway bridges over Vice Bay
export const LAND_ZONES = [
  // East Island (Vice Beach / Vice Point / Washington Beach / Ocean Beach)
  { id: 'east-island', minX: 52, maxX: 198, minZ: -190, maxZ: 190 },
  // Ocean Beach Marina Pier 2 (Colonel Cortez's Yacht Dock)
  { id: 'cortez-pier', minX: 24, maxX: 56, minZ: 132, maxZ: 148 },
  // West Island (Downtown / Little Haiti / Little Havana / Viceport / Escobar Int'l)
  { id: 'west-island', minX: -198, maxX: -52, minZ: -190, maxZ: 190 },
  // Center Bay Islands
  { id: 'starfish-island', minX: -38, maxX: 38, minZ: -26, maxZ: 56 },
  { id: 'leaf-links', minX: -32, maxX: 32, minZ: -116, maxZ: -54 },
  { id: 'prawn-island', minX: -28, maxX: 28, minZ: -182, maxZ: -138 },
  // 4 Driveable Causeway Bridges across Vice Bay
  { id: 'bridge-north', minX: -62, maxX: 62, minZ: -168, maxZ: -152 },
  { id: 'bridge-links', minX: -62, maxX: 62, minZ: -93, maxZ: -77 },
  { id: 'bridge-starfish', minX: -62, maxX: 62, minZ: 7, maxZ: 23 },
  { id: 'bridge-south', minX: -62, maxX: 62, minZ: 102, maxZ: 118 },
];

export const BRIDGES = [
  { id: 'bridge-north', name: 'North Prawn Causeway', z: -160, width: 16, minX: -54, maxX: 54 },
  { id: 'bridge-links', name: 'Leaf Links Bridge', z: -85, width: 16, minX: -54, maxX: 54 },
  { id: 'bridge-starfish', name: 'Starfish Island Bridge', z: 15, width: 16, minX: -54, maxX: 54 },
  { id: 'bridge-south', name: 'Viceport Causeway', z: 110, width: 16, minX: -54, maxX: 54 },
];

export function isPointOnLand(x, z, margin = 0) {
  for (let i = 0; i < LAND_ZONES.length; i++) {
    const lz = LAND_ZONES[i];
    if (
      x >= lz.minX + margin &&
      x <= lz.maxX - margin &&
      z >= lz.minZ + margin &&
      z <= lz.maxZ - margin
    ) {
      return true;
    }
  }
  return false;
}

export function clampToNearestLand(x, z, margin = 0.6) {
  if (isPointOnLand(x, z, margin)) return { x, z };
  let bestX = x;
  let bestZ = z;
  let bestDistSq = Infinity;
  for (let i = 0; i < LAND_ZONES.length; i++) {
    const lz = LAND_ZONES[i];
    const cx = Math.max(lz.minX + margin, Math.min(lz.maxX - margin, x));
    const cz = Math.max(lz.minZ + margin, Math.min(lz.maxZ - margin, z));
    const dx = x - cx;
    const dz = z - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestZ = cz;
    }
  }
  return { x: bestX, z: bestZ };
}

export function getDistrictAt(x, z) {
  if (x >= 152) return 'Vice Beach';
  if (x >= 52) {
    if (z < -95) return 'North Point';
    if (z < -18) return 'Vice Point';
    if (z < 92) return 'Ocean Beach';
    return 'Washington Beach';
  }
  if (x >= -46 && x <= 46) {
    if (z >= -28 && z <= 58) return 'Starfish Island';
    if (z >= -118 && z <= -52) return 'Leaf Links';
    if (z <= -135) return 'Prawn Island';
    if (z >= 125 && x > 18) return 'Ocean Beach Marina';
    return 'Vice Bay Bridge';
  }
  if (z < -70 || (x >= -124 && z < 12)) return 'Downtown';
  if (z < 12) return 'Little Haiti';
  if (z < 105) return 'Little Havana';
  if (x < -124) return "Escobar Int'l Airport";
  return 'Viceport';
}

export const WEAPON_STATS = {
  fists: {
    id: 'fists',
    slot: 1,
    name: 'Fists',
    damage: 22,
    range: 3.4,
    cooldownMs: 400,
    magSize: 0,
    reloadMs: 0,
    auto: false,
  },
  pistol: {
    id: 'pistol',
    slot: 2,
    name: 'Colt .45',
    damage: 25,
    range: 70,
    cooldownMs: 300,
    magSize: 12,
    reloadMs: 1150,
    auto: false,
  },
  smg: {
    id: 'smg',
    slot: 3,
    name: 'MAC-10 SMG',
    damage: 13,
    range: 56,
    cooldownMs: 105,
    magSize: 30,
    reloadMs: 1350,
    auto: true,
  },
  shotgun: {
    id: 'shotgun',
    slot: 4,
    name: 'Chrome Shotgun',
    damage: 48,
    range: 28,
    cooldownMs: 760,
    magSize: 8,
    reloadMs: 1500,
    auto: false,
    pellets: 5,
  },
  rpg: {
    id: 'rpg',
    slot: 5,
    name: 'RPG Launcher',
    damage: 95,
    range: 95,
    cooldownMs: 1350,
    magSize: 4,
    reloadMs: 1900,
    auto: false,
    explosive: true,
  },
};

// Classic Ocean Beach / Washington Beach Pay 'n' Spray Drive-Through Garage (open lot west of Washington Ave)
export const PAY_N_SPRAY = {
  x: 60,
  z: 58,
  radius: 6.0,
  cost: 150,
};

export const SHOP_ITEMS = [
  { id: 'armor', cost: 300, name: 'Body Armor Vest', desc: 'Restores 100 Blue Armor Shield' },
  { id: 'medkit', cost: 200, name: 'Hospital Medkit', desc: 'Restores 100% Health immediately' },
  { id: 'bribe', cost: 400, name: 'Police Bribe Star', desc: 'Removes 2 VCPD Wanted Stars instantly' },
  { id: 'nitro', cost: 250, name: 'Turbo Nitro Refill', desc: 'Refills 100% Vehicle Nitro boost' },
];

export const ROADS = {
  vertical: [
    { x: 132, width: 14, minZ: -186, maxZ: 186, name: 'Ocean Drive' },
    { x: 72, width: 14, minZ: -186, maxZ: 186, name: 'Washington Ave' },
    { x: -72, width: 14, minZ: -186, maxZ: 186, name: 'Bayshore Blvd' },
    { x: -132, width: 14, minZ: -186, maxZ: 186, name: 'Mainland Ave' },
  ],
  horizontal: [
    { z: -160, width: 14, minX: -186, maxX: 140, name: 'North Prawn Causeway' },
    { z: -85, width: 14, minX: -186, maxX: 140, name: 'Leaf Links Bridge Blvd' },
    { z: 15, width: 14, minX: -186, maxX: 140, name: 'Starfish Island Causeway' },
    { z: 110, width: 14, minX: -186, maxX: 140, name: 'South Viceport Bridge' },
  ],
};

// 22 Iconic 1986 GTA Vice City Buildings & Landmarks (strictly clear of all roads & bridges)
export const BUILDINGS = [
  // === EAST ISLAND: VICE POINT, WASHINGTON BEACH & OCEAN BEACH (X: 86..118) ===
  { id: 'ei-northpoint', x: 102, z: -124, w: 32, d: 28, h: 20, color: '#ffe6d8', trim: '#00e5ff', neon: '#ff4d94', sign: 'NORTH POINT MALL', deco: 'mall', district: 'North Point' },
  { id: 'ei-malibu', x: 102, z: -55, w: 30, d: 26, h: 18, color: '#ffe0ea', trim: '#ffb347', neon: '#ff2a85', sign: 'MALIBU CLUB', deco: 'malibu', district: 'Vice Point' },
  { id: 'ei-washmall', x: 102, z: -16, w: 30, d: 24, h: 24, color: '#d4f3ea', trim: '#ff6b9e', neon: '#00e5ff', sign: 'WASHINGTON MALL', deco: 'tower', district: 'Vice Point' },
  { id: 'ei-oceanview', x: 102, z: 46, w: 30, d: 26, h: 26, color: '#fff3e4', trim: '#ff70a6', neon: '#ff2a85', sign: 'OCEAN VIEW', deco: 'oceanview', district: 'Ocean Beach' },
  { id: 'ei-kenoffice', x: 102, z: 82, w: 28, d: 22, h: 16, color: '#ffe9c6', trim: '#22d3ee', neon: '#ffb347', sign: 'K. ROSENBERG & CO', deco: 'stepped', district: 'Washington Beach' },
  { id: 'ei-polepos', x: 102, z: 136, w: 28, d: 22, h: 14, color: '#f8d2eb', trim: '#ff2a85', neon: '#ff2a85', sign: 'POLE POSITION', deco: 'club', district: 'Ocean Beach' },
  { id: 'ei-ammunation', x: 102, z: 168, w: 26, d: 18, h: 12, color: '#e6dcc8', trim: '#ef4444', neon: '#ffd84d', sign: 'AMMU-NATION', deco: 'commercial', district: 'Ocean Beach' },

  // === STARFISH ISLAND: VERCETTI ESTATE (DIAZ'S MANSION) & WATERFRONT VILLAS ===
  { id: 'si-vercetti', x: 0, z: -11, w: 34, d: 22, h: 20, color: '#fff4eb', trim: '#ff94b8', neon: '#ffd84d', sign: 'VERCETTI ESTATE', deco: 'mansion', district: 'Starfish Island' },
  { id: 'si-villa-sw', x: -22, z: 38, w: 18, d: 16, h: 11, color: '#ffdfd0', trim: '#d97757', neon: '#00f0ff', sign: 'STARFISH VILLA', deco: 'villa', district: 'Starfish Island' },
  { id: 'si-villa-se', x: 22, z: 38, w: 18, d: 16, h: 11, color: '#d7f4ec', trim: '#d97757', neon: '#ff5fa2', sign: 'STARFISH VILLA', deco: 'villa', district: 'Starfish Island' },

  // === PRAWN ISLAND: INTERGLOBAL FILM STUDIOS ===
  { id: 'pi-studio', x: 0, z: -145, w: 28, d: 10, h: 12, color: '#f5d6c6', trim: '#ff4d94', neon: '#ffd84d', sign: 'INTERGLOBAL FILMS', deco: 'commercial', district: 'Prawn Island' },

  // === WEST ISLAND — BAYSHORE STRIP: DOWNTOWN, LITTLE HAVANA, VICEPORT (X: -117..-87) ===
  { id: 'wi-vcpd', x: -102, z: -126, w: 30, d: 24, h: 24, color: '#edf5f0', trim: '#1c7c54', neon: '#22c55e', sign: 'VCPD HQ', deco: 'vcpd', district: 'Downtown' },
  { id: 'wi-banco', x: -102, z: -55, w: 28, d: 26, h: 48, color: '#4c5f76', trim: '#ffb347', neon: '#00e5ff', sign: 'EL BANCO', deco: 'skyscraper', district: 'Downtown' },
  { id: 'wi-vcn', x: -102, z: -16, w: 26, d: 24, h: 56, color: '#45546a', trim: '#ff4d94', neon: '#ff4d94', sign: 'VCN TOWER', deco: 'skyscraper', district: 'Downtown' },
  { id: 'wi-robina', x: -102, z: 46, w: 26, d: 22, h: 13, color: '#ffe4b5', trim: '#ef4444', neon: '#ffb347', sign: 'CAFE ROBINA', deco: 'commercial', district: 'Little Havana' },
  { id: 'wi-cherry', x: -102, z: 82, w: 26, d: 20, h: 14, color: '#ffd9ec', trim: '#ff2a85', neon: '#ff5fa2', sign: 'CHERRY POPPER', deco: 'commercial', district: 'Little Havana' },
  { id: 'wi-viceport', x: -102, z: 140, w: 28, d: 24, h: 18, color: '#64748b', trim: '#f59e0b', neon: '#38bdf8', sign: 'VICEPORT', deco: 'warehouse', district: 'Viceport' },

  // === WEST ISLAND — MAINLAND WEST: HYMAN STADIUM, LITTLE HAITI, SUNSHINE AUTOS, ESCOBAR INT'L ===
  { id: 'wi-stadium', x: -166, z: -124, w: 38, d: 34, h: 26, color: '#e2e8f0', trim: '#0284c7', neon: '#00f0ff', sign: 'HYMAN STADIUM', deco: 'stadium', district: 'Downtown' },
  { id: 'wi-kaufman', x: -166, z: -48, w: 30, d: 24, h: 14, color: '#fef08a', trim: '#0f172a', neon: '#facc15', sign: 'KAUFMAN CABS', deco: 'commercial', district: 'Little Haiti' },
  { id: 'wi-printworks', x: -166, z: -14, w: 30, d: 22, h: 18, color: '#d8b4a0', trim: '#38bdf8', neon: '#ff4d94', sign: 'PRINT WORKS', deco: 'warehouse', district: 'Little Haiti' },
  { id: 'wi-sunshine', x: -166, z: 62, w: 32, d: 26, h: 16, color: '#fce7f3', trim: '#00f0ff', neon: '#ff2a85', sign: 'SUNSHINE AUTOS', deco: 'showroom', district: 'Little Havana' },
  { id: 'wi-airport', x: -166, z: 136, w: 34, d: 20, h: 18, color: '#e2e8f0', trim: '#0ea5e9', neon: '#00f0ff', sign: 'ESCOBAR INTL', deco: 'airport', district: "Escobar Int'l Airport" },
];

export const BUILDING_AABBS = BUILDINGS.map((b) => ({
  id: b.id,
  minX: b.x - b.w / 2,
  maxX: b.x + b.w / 2,
  minZ: b.z - b.d / 2,
  maxZ: b.z + b.d / 2,
  maxY: b.h,
}));

// 14 Authentic 1986 GTA Vice City Vehicles across East Island, Starfish Island & West Island!
export const INITIAL_VEHICLES = [
  // Iconic Ocean View Hotel curb spawns (Oceanic + White Admiral + PCJ-600!)
  { id: 'car-1', model: 'oceanic', name: 'Oceanic', color: '#22c1c3', neon: '#ff2a85', x: 127.2, z: 41.5, yaw: 0 },
  { id: 'car-2', model: 'admiral', name: 'Admiral', color: '#f8fafc', neon: '#00f0ff', x: 127.2, z: 52.5, yaw: 0 },
  { id: 'car-3', model: 'pcj600', name: 'PCJ-600', color: '#ff2a85', neon: '#00f0ff', x: 126.5, z: 33.5, yaw: 0 },
  // Vice Point / Malibu Club
  { id: 'car-4', model: 'infernus', name: 'Infernus', color: '#f8fafc', neon: '#00f0ff', x: 127.5, z: -55, yaw: 0 },
  { id: 'car-5', model: 'stinger', name: 'Stinger', color: '#ff3b7f', neon: '#ffb347', x: 135.5, z: -120, yaw: Math.PI },
  // Washington Beach / Ken's Office & Pole Position
  { id: 'car-6', model: 'cheetah', name: 'Cheetah', color: '#dc2626', neon: '#ffb347', x: 127.5, z: 86, yaw: 0 },
  { id: 'car-7', model: 'taxi', name: 'Kaufman Cab', color: '#facc15', neon: '#ffb347', x: 75.5, z: 82, yaw: Math.PI },
  { id: 'car-8', model: 'pcj600', name: 'PCJ-600', color: '#00e5ff', neon: '#ff2a85', x: 127.5, z: 138, yaw: Math.PI },
  // Starfish Island — Vercetti Estate Driveway (Infernus + Cheetah!)
  { id: 'car-9', model: 'infernus', name: 'Infernus', color: '#fde047', neon: '#ff2a85', x: -8, z: 4.5, yaw: Math.PI / 2 },
  { id: 'car-10', model: 'cheetah', name: 'Cheetah', color: '#f8fafc', neon: '#00f0ff', x: 8, z: 4.5, yaw: -Math.PI / 2 },
  // West Island — Downtown, Little Haiti, Sunshine Autos & Escobar Airport
  { id: 'car-11', model: 'admiral', name: 'Admiral', color: '#1e3a5f', neon: '#00f0ff', x: -75.5, z: -55, yaw: 0 },
  { id: 'car-12', model: 'taxi', name: 'Kaufman Cab', color: '#facc15', neon: '#facc15', x: -135.5, z: -48, yaw: 0 },
  { id: 'car-13', model: 'stinger', name: 'Stinger', color: '#00d9ff', neon: '#ff2a85', x: -135.5, z: 62, yaw: 0 },
  { id: 'car-14', model: 'cheetah', name: 'Cheetah', color: '#a855f7', neon: '#00f0ff', x: -135.5, z: 136, yaw: Math.PI },
  // Iconic Flyable Vice City Maverick Helicopters & Squalo Speedboat!
  { id: 'heli-1', model: 'maverick', name: 'Vercetti Maverick', color: '#f8fafc', neon: '#ff2a85', x: 28, z: -10, yaw: Math.PI },
  { id: 'heli-2', model: 'maverick', name: 'Vice News Maverick', color: '#0ea5e9', neon: '#00f0ff', x: -146, z: 158, yaw: Math.PI / 2 },
  { id: 'boat-1', model: 'squalo', name: 'Squalo Speedboat', color: '#ff2a85', neon: '#00f0ff', x: 26, z: 140, yaw: -Math.PI / 2 },
];

export const INITIAL_PICKUPS = [
  { id: 'pk-med-1', type: 'health', x: 122, z: 32, active: true },
  { id: 'pk-med-2', type: 'health', x: 162, z: 46, active: true },
  { id: 'pk-med-3', type: 'health', x: 122, z: -55, active: true },
  { id: 'pk-arm-1', type: 'armor', x: 0, z: 6, active: true },
  { id: 'pk-arm-2', type: 'armor', x: -82, z: -126, active: true },
  { id: 'pk-cash-1', type: 'cash', x: 42, z: 140, active: true },
  { id: 'pk-cash-2', type: 'cash', x: 168, z: 168, active: true },
  { id: 'pk-cash-3', type: 'cash', x: -144, z: -124, active: true },
  { id: 'pk-cash-4', type: 'cash', x: -144, z: 62, active: true },
];
