// Shared deterministic Vice City world geometry, vehicles, police, pickups & story landmarks (matches client 1:1)

export const WORLD_BOUNDS = {
  minX: -145,
  maxX: 108,
  minZ: -145,
  maxZ: 145,
  groundY: 0,
};

export const OUTFIT_IDS = [
  'vice-white',
  'tommy-hawaiian',
  'neon-pink',
  'miami-cyan',
  'sunset-gold',
  'midnight-purple',
];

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
    name: 'Vice 9mm',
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
    name: 'Neon SMG',
    damage: 13,
    range: 56,
    cooldownMs: 105,
    magSize: 30,
    reloadMs: 1350,
    auto: true,
  },
};

export const WEAPON_IDS = Object.keys(WEAPON_STATS);

export const ROADS = {
  vertical: [
    { x: 40, width: 14, minZ: -145, maxZ: 145, name: 'Ocean Drive' },
    { x: -20, width: 14, minZ: -145, maxZ: 145, name: 'Collins Ave' },
    { x: -80, width: 14, minZ: -145, maxZ: 145, name: 'Washington Blvd' },
    { x: -135, width: 12, minZ: -145, maxZ: 145, name: 'Bayfront Ave' },
  ],
  horizontal: [
    { z: -100, width: 14, minX: -142, maxX: 48, name: 'North Beach Blvd' },
    { z: -40, width: 14, minX: -142, maxX: 48, name: 'Starfish Ave' },
    { z: 20, width: 14, minX: -142, maxX: 48, name: 'Malibu St' },
    { z: 80, width: 14, minX: -142, maxX: 48, name: 'South Point Dr' },
  ],
};

export const BUILDINGS = [
  // === OCEAN DRIVE STRIP (X: -8 to 28, facing East toward the Beach) ===
  { id: 'od-1', x: 10, z: -124, w: 28, d: 18, h: 18, color: '#f7b2d9', trim: '#00f0ff', neon: '#ff2a85', sign: 'PALM PLAZA', deco: 'stepped' },
  { id: 'od-2', x: 10, z: -70, w: 28, d: 24, h: 22, color: '#9ef2e8', trim: '#ff2a85', neon: '#00f0ff', sign: 'CORAL BAY', deco: 'tower' },
  { id: 'od-3', x: 10, z: -10, w: 30, d: 26, h: 26, color: '#ffd6e8', trim: '#00f0ff', neon: '#ff2a85', sign: 'OCEAN VIEW', deco: 'stepped' },
  { id: 'od-4', x: 10, z: 50, w: 28, d: 24, h: 20, color: '#ffe0b5', trim: '#ff2a85', neon: '#ffb347', sign: 'SUNSET HOTEL', deco: 'marquee' },
  { id: 'od-5', x: 10, z: 112, w: 28, d: 22, h: 24, color: '#d6c2ff', trim: '#00f0ff', neon: '#c84bff', sign: 'NEON PALACE', deco: 'tower' },

  // === MIDTOWN STRIP (X: -68 to -32) ===
  { id: 'mt-1', x: -50, z: -124, w: 28, d: 20, h: 26, color: '#b5e8ff', trim: '#ff2a85', neon: '#00f0ff', sign: 'VCPD HQ', deco: 'stepped' },
  { id: 'mt-2', x: -50, z: -70, w: 28, d: 24, h: 30, color: '#ffc2d4', trim: '#ffb347', neon: '#ff2a85', sign: 'MALIBU CLUB', deco: 'marquee' },
  { id: 'mt-3a', x: -58, z: -10, w: 14, d: 26, h: 28, color: '#c4f5ec', trim: '#ff2a85', neon: '#00f0ff', sign: 'VICE ARCADE', deco: 'stepped' },
  { id: 'mt-4', x: -50, z: 50, w: 28, d: 24, h: 24, color: '#f5d0fe', trim: '#00f0ff', neon: '#ff2a85', sign: 'CHERRY POP', deco: 'tower' },
  { id: 'mt-5', x: -50, z: 112, w: 28, d: 22, h: 32, color: '#fed7aa', trim: '#ff2a85', neon: '#ffb347', sign: 'CLUB TROPIC', deco: 'stepped' },

  // === DOWNTOWN SKYLINE (X: -122 to -92) ===
  { id: 'dt-1', x: -107, z: -124, w: 24, d: 22, h: 48, color: '#2b244d', trim: '#00f0ff', neon: '#00f0ff', sign: 'VICE TOWER', deco: 'skyscraper' },
  { id: 'dt-2', x: -107, z: -70, w: 24, d: 24, h: 42, color: '#3a2254', trim: '#ff2a85', neon: '#ff2a85', sign: 'SYNTH CORP', deco: 'skyscraper' },
  { id: 'dt-3', x: -107, z: -10, w: 24, d: 26, h: 56, color: '#20264a', trim: '#ffb347', neon: '#00f0ff', sign: 'MIAMI BANK', deco: 'skyscraper' },
  { id: 'dt-4', x: -107, z: 50, w: 24, d: 24, h: 44, color: '#382147', trim: '#00f0ff', neon: '#ff2a85', sign: 'OMNI PLAZA', deco: 'skyscraper' },
  { id: 'dt-5', x: -107, z: 112, w: 24, d: 22, h: 38, color: '#29294d', trim: '#ff2a85', neon: '#c84bff', sign: 'BAYSIDE', deco: 'skyscraper' },
];

export const BUILDING_AABBS = BUILDINGS.map((b) => ({
  id: b.id,
  minX: b.x - b.w / 2,
  maxX: b.x + b.w / 2,
  minZ: b.z - b.d / 2,
  maxZ: b.z + b.d / 2,
  maxY: b.h,
}));

// Drive-through Pay 'n' Spray Garage in the open South-Central Plaza lot (clears wanted stars & repaints car)
export const PAY_N_SPRAY = {
  x: -36,
  z: 4,
  radius: 5.5,
  cost: 150,
};

// 10 Stylized 1980s Retro Sports Cars & Convertibles
export const INITIAL_VEHICLES = [
  { id: 'car-1', model: 'infernus', name: 'Infernus GT', color: '#f8fafc', neon: '#00f0ff', x: 36.5, z: -6, yaw: 0 },
  { id: 'car-11', model: 'oceanic', name: 'Oceanic', color: '#22c1c3', neon: '#ff2a85', x: 36.5, z: -15.5, yaw: 0 },
  { id: 'car-2', model: 'cheetah', name: 'Cheetah Spider', color: '#ff2a85', neon: '#ffb347', x: 43.5, z: 48, yaw: Math.PI },
  { id: 'car-3', model: 'stinger', name: 'Stinger Turbo', color: '#00d9ff', neon: '#ff2a85', x: 36.5, z: -68, yaw: 0 },
  { id: 'car-4', model: 'infernus', name: 'Infernus GT', color: '#ffb347', neon: '#ff2a85', x: 43.5, z: 108, yaw: Math.PI },
  { id: 'car-5', model: 'cheetah', name: 'Cheetah Spider', color: '#a855f7', neon: '#00f0ff', x: -16.5, z: -12, yaw: 0 },
  { id: 'car-6', model: 'stinger', name: 'Stinger Turbo', color: '#ff4d5a', neon: '#00f0ff', x: -23.5, z: 54, yaw: Math.PI },
  { id: 'car-7', model: 'infernus', name: 'Infernus GT', color: '#2dd4bf', neon: '#ff2a85', x: -16.5, z: -72, yaw: 0 },
  { id: 'car-8', model: 'cheetah', name: 'Cheetah Spider', color: '#fde047', neon: '#ff2a85', x: -76.5, z: 18, yaw: Math.PI / 2 },
  { id: 'car-9', model: 'stinger', name: 'Stinger Turbo', color: '#3b82f6', neon: '#00f0ff', x: -83.5, z: -42, yaw: -Math.PI / 2 },
  { id: 'car-10', model: 'infernus', name: 'Infernus GT', color: '#ec4899', neon: '#00f0ff', x: 12, z: 23.5, yaw: Math.PI / 2 },
];

// VCPD Police Patrol spawn anchors around the city
export const POLICE_PATROL_SPAWNS = [
  { id: 'vcpd-1', kind: 'cruiser', x: -20, z: -105, yaw: 0 },
  { id: 'vcpd-2', kind: 'cruiser', x: 40, z: 75, yaw: Math.PI },
  { id: 'vcpd-3', kind: 'officer', x: 30, z: 24, yaw: 0 },
  { id: 'vcpd-4', kind: 'swat', x: -80, z: -100, yaw: 0 },
];

// World Pickups (Medkits, Armor Vests, Neon Cash Stacks)
export const INITIAL_PICKUPS = [
  { id: 'pk-med-1', type: 'health', x: 28, z: -22, value: 50 },
  { id: 'pk-med-2', type: 'health', x: 78, z: -18, value: 50 },
  { id: 'pk-med-3', type: 'health', x: -32, z: -68, value: 50 },
  { id: 'pk-arm-1', type: 'armor', x: -46, z: -10, value: 100 },
  { id: 'pk-arm-2', type: 'armor', x: -88, z: -10, value: 100 },
  { id: 'pk-cash-1', type: 'cash', x: 56, z: 20, value: 300 },
  { id: 'pk-cash-2', type: 'cash', x: 75, z: 58, value: 350 },
  { id: 'pk-cash-3', type: 'cash', x: -28, z: -115, value: 400 },
  { id: 'pk-cash-4', type: 'cash', x: -90, z: 78, value: 450 },
];

export const SAFE_SPAWNS = [
  { x: 30, y: 0, z: -10, yaw: Math.PI / 2 },
  { x: 30, y: 0, z: 48, yaw: Math.PI / 2 },
  { x: 30, y: 0, z: -68, yaw: Math.PI / 2 },
  { x: 56, y: 0, z: -10, yaw: -Math.PI / 2 },
  { x: 56, y: 0, z: 50, yaw: -Math.PI / 2 },
  { x: 56, y: 0, z: -70, yaw: -Math.PI / 2 },
  { x: -38, y: 0, z: -10, yaw: 0 },
  { x: -10, y: 0, z: 20, yaw: Math.PI },
  { x: -10, y: 0, z: -40, yaw: 0 },
  { x: -70, y: 0, z: 20, yaw: Math.PI / 2 },
  { x: -70, y: 0, z: -40, yaw: Math.PI / 2 },
  { x: 74, y: 0, z: 15, yaw: -Math.PI / 2 },
];

export const SHOP_ITEMS = {
  armor: { id: 'armor', cost: 300, name: 'Neon Armor Vest' },
  medkit: { id: 'medkit', cost: 200, name: 'Full Medkit' },
  bribe: { id: 'bribe', cost: 400, name: 'VCPD Police Bribe' },
  nitro: { id: 'nitro', cost: 250, name: 'Turbo Nitro Refill' },
};

export const RESPRAY_COLORS = [
  { color: '#00f0ff', neon: '#ff2a85' },
  { color: '#ff2a85', neon: '#00f0ff' },
  { color: '#ffb347', neon: '#c84bff' },
  { color: '#a855f7', neon: '#00f0ff' },
  { color: '#f8fafc', neon: '#ff2a85' },
  { color: '#2dd4bf', neon: '#ffb347' },
];

export function resolveCircleWorldCollision(x, z, radius = 0.55) {
  let nx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
  let nz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));

  for (let i = 0; i < BUILDING_AABBS.length; i++) {
    const b = BUILDING_AABBS[i];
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
