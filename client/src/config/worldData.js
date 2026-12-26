// Deterministic Vice City world geometry, weapons, vehicles, police & landmarks (mirrors server 1:1)

export const WORLD_BOUNDS = {
  minX: -145,
  maxX: 108,
  minZ: -145,
  maxZ: 145,
  groundY: 0,
};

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

export const PAY_N_SPRAY = {
  x: -36,
  z: 4,
  radius: 5.5,
  cost: 150,
};

export const SHOP_ITEMS = [
  { id: 'armor', cost: 300, name: 'Neon Armor Vest', desc: 'Restores 100 Blue Armor Shield' },
  { id: 'medkit', cost: 200, name: 'Full Medkit', desc: 'Restores 100% Health immediately' },
  { id: 'bribe', cost: 400, name: 'VCPD Police Bribe', desc: 'Removes 2 Wanted Stars instantly' },
  { id: 'nitro', cost: 250, name: 'Turbo Nitro Refill', desc: 'Refills 100% Vehicle Nitro boost' },
];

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
  { id: 'od-1', x: 10, z: -124, w: 28, d: 18, h: 18, color: '#ffd8d0', trim: '#22d3ee', neon: '#ff4d94', sign: 'PALM PLAZA', deco: 'stepped' },
  { id: 'od-2', x: 10, z: -70, w: 28, d: 24, h: 22, color: '#d4f3ea', trim: '#ff6b9e', neon: '#00e5ff', sign: 'CORAL BAY', deco: 'tower' },
  { id: 'od-3', x: 10, z: -10, w: 30, d: 26, h: 26, color: '#fff3e4', trim: '#ff70a6', neon: '#ff2a85', sign: 'OCEAN VIEW', deco: 'stepped' },
  { id: 'od-4', x: 10, z: 50, w: 28, d: 24, h: 20, color: '#ffe8c2', trim: '#ff6b9e', neon: '#ffb347', sign: 'SUNSET HOTEL', deco: 'marquee' },
  { id: 'od-5', x: 10, z: 112, w: 28, d: 22, h: 24, color: '#d9ecff', trim: '#00e5ff', neon: '#ff4d94', sign: 'COLONY HOTEL', deco: 'tower' },

  { id: 'mt-1', x: -50, z: -124, w: 28, d: 20, h: 26, color: '#e3ecf5', trim: '#38bdf8', neon: '#00e5ff', sign: 'VCPD HQ', deco: 'stepped' },
  { id: 'mt-2', x: -50, z: -70, w: 28, d: 24, h: 30, color: '#ffe0e8', trim: '#ffb347', neon: '#ff2a85', sign: 'MALIBU CLUB', deco: 'marquee' },
  { id: 'mt-3a', x: -58, z: -10, w: 14, d: 26, h: 28, color: '#d8f5ec', trim: '#ff4d94', neon: '#00e5ff', sign: 'VICE ARCADE', deco: 'stepped' },
  { id: 'mt-4', x: -50, z: 50, w: 28, d: 24, h: 24, color: '#fce2ef', trim: '#00e5ff', neon: '#ff2a85', sign: 'CHERRY POP', deco: 'tower' },
  { id: 'mt-5', x: -50, z: 112, w: 28, d: 22, h: 32, color: '#ffebd2', trim: '#ff4d94', neon: '#ffb347', sign: 'CLUB TROPIC', deco: 'stepped' },

  { id: 'dt-1', x: -107, z: -124, w: 24, d: 22, h: 48, color: '#506478', trim: '#00e5ff', neon: '#00e5ff', sign: 'VICE TOWER', deco: 'skyscraper' },
  { id: 'dt-2', x: -107, z: -70, w: 24, d: 24, h: 42, color: '#615d73', trim: '#ff4d94', neon: '#ff4d94', sign: 'HYMAN CONDO', deco: 'skyscraper' },
  { id: 'dt-3', x: -107, z: -10, w: 24, d: 26, h: 56, color: '#475c74', trim: '#ffb347', neon: '#00e5ff', sign: 'MIAMI BANK', deco: 'skyscraper' },
  { id: 'dt-4', x: -107, z: 50, w: 24, d: 24, h: 44, color: '#5c6678', trim: '#00e5ff', neon: '#ff4d94', sign: 'OMNI PLAZA', deco: 'skyscraper' },
  { id: 'dt-5', x: -107, z: 112, w: 24, d: 22, h: 38, color: '#525f70', trim: '#ff4d94', neon: '#c84bff', sign: 'BAYSIDE', deco: 'skyscraper' },
];

export const BUILDING_AABBS = BUILDINGS.map((b) => ({
  id: b.id,
  minX: b.x - b.w / 2,
  maxX: b.x + b.w / 2,
  minZ: b.z - b.d / 2,
  maxZ: b.z + b.d / 2,
  maxY: b.h,
}));

export const INITIAL_VEHICLES = [
  { id: 'car-1', model: 'infernus', name: 'Infernus GT', color: '#f8fafc', neon: '#00f0ff', x: 35.2, z: -5, yaw: 0 },
  { id: 'car-11', model: 'oceanic', name: 'Oceanic', color: '#22c1c3', neon: '#ff2a85', x: 35.2, z: -15.5, yaw: 0 },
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

export const INITIAL_PICKUPS = [
  { id: 'pk-med-1', type: 'health', x: 28, z: -22, active: true },
  { id: 'pk-med-2', type: 'health', x: 78, z: -18, active: true },
  { id: 'pk-med-3', type: 'health', x: -32, z: -68, active: true },
  { id: 'pk-arm-1', type: 'armor', x: -46, z: -10, active: true },
  { id: 'pk-arm-2', type: 'armor', x: -88, z: -10, active: true },
  { id: 'pk-cash-1', type: 'cash', x: 56, z: 20, active: true },
  { id: 'pk-cash-2', type: 'cash', x: 75, z: 58, active: true },
  { id: 'pk-cash-3', type: 'cash', x: -28, z: -115, active: true },
  { id: 'pk-cash-4', type: 'cash', x: -90, z: 78, active: true },
];
