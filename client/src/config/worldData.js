// Deterministic Vice City world geometry, weapons & vehicles (mirrors server/src/worldData.js 1:1)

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
  { id: 'mt-1', x: -50, z: -124, w: 28, d: 20, h: 26, color: '#b5e8ff', trim: '#ff2a85', neon: '#00f0ff', sign: 'STARLIGHT', deco: 'stepped' },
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
