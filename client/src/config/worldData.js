// MASSIVE 1km x 1km Authentic 1986 GTA Vice City Organic Archipelago Geometry
// Exact East Island (Vice Beach / Vice Point / Washington / Ocean Beach),
// Central Vice Bay (Prawn Island, 3 Leaf Links Golf Islets, Oval Starfish Island),
// West Island Mainland (Downtown, Little Haiti, Little Havana, Viceport, Escobar Int'l Airport)
// + Huge Open Ocean (OCEAN_BOUNDS) for Water-Only Boats, Helicopters & Swimming!
// Mirrors server/src/worldData.js 1:1

export const WORLD_BOUNDS = {
  minX: -455,
  maxX: 455,
  minZ: -455,
  maxZ: 455,
  groundY: 0,
};

// Wide open Atlantic Ocean & Vice Bay bounds for Boats, Helicopters & Swimming!
export const OCEAN_BOUNDS = {
  minX: -660,
  maxX: 660,
  minZ: -660,
  maxZ: 660,
};

// Authentic organic 1986 GTA Vice City Island Polygons (clockwise [x, z] points)
export const ISLAND_POLYGONS = [
  {
    id: 'east-island',
    name: 'Vice City Beach Island',
    kind: 'city',
    points: [
      [158, -425],
      [285, -432],
      [372, -395],
      [405, -280],
      [415, -120],
      [412, 40],
      [402, 200],
      [388, 335],
      [352, 422],
      [268, 435],
      [172, 412],
      [148, 320],
      [142, 232], // Ocean Beach Marina bay notch
      [158, 195],
      [145, 70],
      [142, -90],
      [146, -245],
      [138, -360],
    ],
  },
  {
    id: 'cortez-pier',
    name: 'Ocean Beach Marina Pier 2',
    kind: 'pier',
    points: [
      [104, 244],
      [156, 244],
      [156, 268],
      [104, 268],
    ],
  },
  {
    id: 'west-island',
    name: 'Vice City Mainland',
    kind: 'city',
    points: [
      [-410, -425],
      [-235, -435],
      [-148, -385],
      [-142, -265],
      [-146, -110],
      [-142, 65],
      [-145, 195],
      [-122, 285], // Viceport shipping dock headland
      [-132, 368],
      [-196, 392],
      [-248, 432], // Escobar Int'l Airport southwest peninsula
      [-398, 435],
      [-435, 365],
      [-438, 195],
      [-418, 60],
      [-416, -125],
      [-424, -295],
    ],
  },
  {
    id: 'starfish-island',
    name: 'Starfish Island',
    kind: 'estate',
    points: [
      [-62, 12],
      [0, 2],
      [62, 12],
      [92, 44],
      [96, 82],
      [84, 122],
      [44, 142],
      [0, 148],
      [-44, 142],
      [-84, 122],
      [-96, 82],
      [-92, 44],
    ],
  },
  {
    id: 'leaf-links-north',
    name: 'Leaf Links North',
    kind: 'golf',
    points: [
      [-42, -205],
      [12, -212],
      [56, -192],
      [62, -148],
      [20, -132],
      [-36, -138],
      [-58, -168],
    ],
  },
  {
    id: 'leaf-links-south',
    name: 'Leaf Links South',
    kind: 'golf',
    points: [
      [-46, -118],
      [26, -122],
      [64, -95],
      [52, -48],
      [-12, -42],
      [-54, -64],
      [-62, -96],
    ],
  },
  {
    id: 'prawn-island',
    name: 'Prawn Island',
    kind: 'studio',
    points: [
      [-54, -342],
      [0, -352],
      [56, -340],
      [68, -295],
      [54, -252],
      [-52, -252],
      [-68, -295],
    ],
  },
];

// 4 Sweeping Causeway Bridges spanning turquoise Vice Bay (plus Leaf Links fairway link)
export const BRIDGES = [
  { id: 'bridge-north', name: 'North Prawn Causeway', z: -295, width: 18, minX: -158, maxX: 158 },
  { id: 'bridge-links', name: 'Leaf Links Bridge', z: -165, width: 18, minX: -158, maxX: 158 },
  { id: 'bridge-starfish', name: 'Starfish Island Bridge', z: 78, width: 20, minX: -158, maxX: 158 },
  { id: 'bridge-south', name: 'Viceport Ocean Bridge', z: 222, width: 18, minX: -158, maxX: 158 },
];

// Fast bounding-box pre-check + polygon ray-casting for 60 FPS land/water detection
const LAND_POLY_CACHE = [
  ...ISLAND_POLYGONS.map((p) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [px, pz] of p.points) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    return { id: p.id, points: p.points, minX, maxX, minZ, maxZ };
  }),
  // 4 Bridges + Leaf Links connector footbridge as land rectangles
  ...BRIDGES.map((b) => ({
    id: b.id,
    minX: b.minX,
    maxX: b.maxX,
    minZ: b.z - b.width / 2,
    maxZ: b.z + b.width / 2,
    points: [
      [b.minX, b.z - b.width / 2],
      [b.maxX, b.z - b.width / 2],
      [b.maxX, b.z + b.width / 2],
      [b.minX, b.z + b.width / 2],
    ],
  })),
  {
    id: 'leaf-links-connector',
    minX: -16,
    maxX: 16,
    minZ: -145,
    maxZ: -112,
    points: [
      [-16, -145],
      [16, -145],
      [16, -112],
      [-16, -112],
    ],
  },
];

// Compatibility export for tests & map overlays
export const LAND_ZONES = LAND_POLY_CACHE.map(({ id, minX, maxX, minZ, maxZ }) => ({
  id,
  minX,
  maxX,
  minZ,
  maxZ,
}));

function pointInPolygon(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], zi = pts[i][1];
    const xj = pts[j][0], zj = pts[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function closestPointOnSegment(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq)) : 0;
  return { x: ax + abx * t, z: az + abz * t };
}

function isRawPointOnLand(x, z) {
  for (let i = 0; i < LAND_POLY_CACHE.length; i++) {
    const poly = LAND_POLY_CACHE[i];
    if (x < poly.minX || x > poly.maxX || z < poly.minZ || z > poly.maxZ) continue;
    if (pointInPolygon(x, z, poly.points)) return true;
  }
  return false;
}

const POLY_ID_TO_ZONE = {
  'east-island': 'east',
  'cortez-pier': 'east',
  'west-island': 'west',
  'starfish-island': 'starfish',
  'leaf-links-north': 'leaf',
  'leaf-links-south': 'leaf',
  'leaf-links-connector': 'leaf',
  'prawn-island': 'prawn',
  'bridge-north': 'bridge',
  'bridge-links': 'bridge',
  'bridge-starfish': 'bridge',
  'bridge-south': 'bridge',
};

export function getLandZone(x, z) {
  for (let i = 0; i < LAND_POLY_CACHE.length; i++) {
    const poly = LAND_POLY_CACHE[i];
    if (x < poly.minX || x > poly.maxX || z < poly.minZ || z > poly.maxZ) continue;
    if (pointInPolygon(x, z, poly.points)) {
      return POLY_ID_TO_ZONE[poly.id] || 'bridge';
    }
  }
  return 'water';
}

export function isPointOnLand(x, z, margin = 0) {
  if (!isRawPointOnLand(x, z)) return false;
  if (margin <= 0.05) return true;
  const diag = margin * 0.70710678;
  return (
    isRawPointOnLand(x + margin, z) &&
    isRawPointOnLand(x - margin, z) &&
    isRawPointOnLand(x, z + margin) &&
    isRawPointOnLand(x, z - margin) &&
    isRawPointOnLand(x + diag, z + diag) &&
    isRawPointOnLand(x + diag, z - diag) &&
    isRawPointOnLand(x - diag, z + diag) &&
    isRawPointOnLand(x - diag, z - diag)
  );
}

export function isPointInWater(x, z, margin = 0) {
  if (isRawPointOnLand(x, z)) return false;
  if (margin <= 0.05) return true;
  const diag = margin * 0.70710678;
  return (
    !isRawPointOnLand(x + margin, z) &&
    !isRawPointOnLand(x - margin, z) &&
    !isRawPointOnLand(x, z + margin) &&
    !isRawPointOnLand(x, z - margin) &&
    !isRawPointOnLand(x + diag, z + diag) &&
    !isRawPointOnLand(x + diag, z - diag) &&
    !isRawPointOnLand(x - diag, z + diag) &&
    !isRawPointOnLand(x - diag, z - diag)
  );
}

function clampToPolys(x, z, polys, margin = 0.6) {
  let bestX = x;
  let bestZ = z;
  let bestDistSq = Infinity;
  let bestPoly = null;
  let bestAx = 0;
  let bestAz = 0;
  let bestBx = 0;
  let bestBz = 0;

  for (let i = 0; i < polys.length; i++) {
    const poly = polys[i];
    const pts = poly.points;
    for (let j = 0; j < pts.length; j++) {
      const a = pts[j];
      const b = pts[(j + 1) % pts.length];
      const c = closestPointOnSegment(x, z, a[0], a[1], b[0], b[1]);
      const dx = x - c.x;
      const dz = z - c.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = c.x;
        bestZ = c.z;
        bestPoly = poly;
        bestAx = a[0];
        bestAz = a[1];
        bestBx = b[0];
        bestBz = b[1];
      }
    }
  }

  // Nudge inward so entity stays cleanly inside margin even on bridges & corners
  if (bestPoly && margin > 0) {
    const ex = bestBx - bestAx;
    const ez = bestBz - bestAz;
    const el = Math.hypot(ex, ez) || 1;
    const n1x = -ez / el;
    const n1z = ex / el;
    const push = margin + 0.2;
    const c1x = bestX + n1x * push;
    const c1z = bestZ + n1z * push;
    const c2x = bestX - n1x * push;
    const c2z = bestZ - n1z * push;
    if (isPointOnLand(c1x, c1z, margin)) return { x: c1x, z: c1z };
    if (isPointOnLand(c2x, c2z, margin)) return { x: c2x, z: c2z };

    const cx = (bestPoly.minX + bestPoly.maxX) * 0.5;
    const cz = (bestPoly.minZ + bestPoly.maxZ) * 0.5;
    const ix = cx - bestX;
    const iz = cz - bestZ;
    const il = Math.hypot(ix, iz) || 1;
    for (const mult of [1.15, 1.6, 2.2]) {
      const candX = bestX + (ix / il) * (margin * mult + 0.15);
      const candZ = bestZ + (iz / il) * (margin * mult + 0.15);
      if (isPointOnLand(candX, candZ, margin)) {
        return { x: candX, z: candZ };
      }
    }
    const candX = bestX + (ix / il) * (margin + 0.15);
    const candZ = bestZ + (iz / il) * (margin + 0.15);
    if (isRawPointOnLand(candX, candZ)) {
      return { x: candX, z: candZ };
    }
  }
  return { x: bestX, z: bestZ };
}

export function clampToNearestLand(x, z, margin = 0.6) {
  if (isPointOnLand(x, z, margin)) return { x, z };
  return clampToPolys(x, z, LAND_POLY_CACHE, margin);
}

export function clampToLandZone(x, z, zone, margin = 0.6, refX = x, refZ = z) {
  if (zone === 'bridge') {
    let bestBridge = BRIDGES[0];
    let bestD = Infinity;
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      const d = Math.abs(refZ - b.z);
      if (d < bestD) {
        bestD = d;
        bestBridge = b;
      }
    }
    const bx = Math.max(bestBridge.minX + margin, Math.min(bestBridge.maxX - margin, x));
    return { x: bx, z: bestBridge.z };
  }
  const zonePolys = LAND_POLY_CACHE.filter((p) => POLY_ID_TO_ZONE[p.id] === zone);
  if (zonePolys.length === 0) return clampToNearestLand(x, z, margin);
  if (getLandZone(x, z) === zone && isPointOnLand(x, z, margin)) return { x, z };
  return clampToPolys(x, z, zonePolys, margin);
}

// Strict Water-Only Clamping for Boats (`squalo` & VCPD `boat` NEVER drive up onto land or roads!)
export function clampToNearestWater(x, z, margin = 2.6) {
  const cx = Math.max(OCEAN_BOUNDS.minX + margin, Math.min(OCEAN_BOUNDS.maxX - margin, x));
  const cz = Math.max(OCEAN_BOUNDS.minZ + margin, Math.min(OCEAN_BOUNDS.maxZ - margin, z));
  if (isPointInWater(cx, cz, margin)) return { x: cx, z: cz };

  let bestStrictX = cx;
  let bestStrictZ = cz;
  let bestStrictDistSq = Infinity;
  let bestFallbackX = cx;
  let bestFallbackZ = cz;
  let bestFallbackDistSq = Infinity;

  // Find nearest coastline edge and push outward into open water!
  for (let i = 0; i < LAND_POLY_CACHE.length; i++) {
    const poly = LAND_POLY_CACHE[i];
    const pts = poly.points;
    const polyCx = (poly.minX + poly.maxX) * 0.5;
    const polyCz = (poly.minZ + poly.maxZ) * 0.5;
    for (let j = 0; j < pts.length; j++) {
      const a = pts[j];
      const b = pts[(j + 1) % pts.length];
      const pt = closestPointOnSegment(cx, cz, a[0], a[1], b[0], b[1]);
      // Outward normal from segment
      const ex = b[0] - a[0];
      const ez = b[1] - a[1];
      const el = Math.hypot(ex, ez) || 1;
      let nx = ez / el;
      let nz = -ex / el;
      if ((pt.x + nx * 2 - polyCx) ** 2 + (pt.z + nz * 2 - polyCz) ** 2 < (pt.x - polyCx) ** 2 + (pt.z - polyCz) ** 2) {
        nx = -nx;
        nz = -nz;
      }
      const wx = pt.x + nx * (margin + 0.8);
      const wz = pt.z + nz * (margin + 0.8);
      if (
        wx < OCEAN_BOUNDS.minX + margin ||
        wx > OCEAN_BOUNDS.maxX - margin ||
        wz < OCEAN_BOUNDS.minZ + margin ||
        wz > OCEAN_BOUNDS.maxZ - margin
      ) {
        continue;
      }
      const dSq = (cx - wx) ** 2 + (cz - wz) ** 2;
      if (isPointInWater(wx, wz, margin)) {
        if (dSq < bestStrictDistSq) {
          bestStrictDistSq = dSq;
          bestStrictX = wx;
          bestStrictZ = wz;
        }
      } else if (!isRawPointOnLand(wx, wz) && dSq < bestFallbackDistSq) {
        bestFallbackDistSq = dSq;
        bestFallbackX = wx;
        bestFallbackZ = wz;
      }
    }
  }
  if (bestStrictDistSq < Infinity) return { x: bestStrictX, z: bestStrictZ };
  if (bestFallbackDistSq < Infinity) return { x: bestFallbackX, z: bestFallbackZ };
  return { x: cx, z: cz };
}

export function getDistrictAt(x, z) {
  if (!isRawPointOnLand(x, z)) {
    if (x > 400) return 'Atlantic Ocean';
    if (x < -420) return 'West Sea';
    return 'Vice Bay';
  }
  if (x >= 325) return 'Vice Beach';
  if (x >= 135) {
    if (z < -310) return 'North Point';
    if (z < -70) return 'Vice Point';
    if (z < 110) return 'Washington Beach';
    if (x < 165 && z >= 230 && z <= 285) return 'Ocean Beach Marina';
    return 'Ocean Beach';
  }
  if (x >= -105 && x <= 105) {
    if (z >= 0 && z <= 155) return 'Starfish Island';
    if (z >= -215 && z <= -35) return 'Leaf Links';
    if (z <= -245) return 'Prawn Island';
    return 'Vice Bay Causeway';
  }
  if (z < -215) return 'Downtown';
  if (z < -45) return 'Little Haiti';
  if (z < 175) return 'Little Havana';
  if (x < -235) return "Escobar Int'l Airport";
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

// Classic Ocean Beach Pay 'n' Spray Drive-Through Garage (west of Ocean Beach Ave)
export const PAY_N_SPRAY = {
  x: 170,
  z: 185,
  radius: 6.5,
  cost: 150,
};

export const SHOP_ITEMS = [
  { id: 'armor', cost: 300, name: 'Body Armor Vest', desc: 'Restores 100 Blue Armor Shield' },
  { id: 'medkit', cost: 200, name: 'Hospital Medkit', desc: 'Restores 100% Health immediately' },
  { id: 'bribe', cost: 400, name: 'Police Bribe Star', desc: 'Removes 2 VCPD Wanted Stars instantly' },
  { id: 'nitro', cost: 250, name: 'Turbo Nitro Refill', desc: 'Refills 100% Vehicle Nitro boost' },
];

// Expansive Multi-Avenue Vice City Road Network across East Island, Starfish/Bay Bridges & West Island!
export const ROADS = {
  vertical: [
    // East Island (Vice Beach / Ocean Drive / Washington Ave)
    { x: 305, width: 16, minZ: -380, maxZ: 385, name: 'Ocean Drive' },
    { x: 195, width: 16, minZ: -380, maxZ: 385, name: 'Washington Ave' },
    // West Island Mainland (Bayshore Blvd / Mainland Highway / Airport Blvd)
    { x: -195, width: 16, minZ: -380, maxZ: 350, name: 'Bayshore Blvd' },
    { x: -305, width: 16, minZ: -380, maxZ: 380, name: 'Mainland Ave' },
  ],
  horizontal: [
    // 4 Sweeping Causeway Crossings & Crosstown Boulevards
    { z: -295, width: 16, minX: -390, maxX: 315, name: 'North Prawn Causeway' },
    { z: -165, width: 16, minX: -390, maxX: 315, name: 'Leaf Links Bridge Blvd' },
    { z: 78, width: 18, minX: -390, maxX: 315, name: 'Starfish Island Causeway' },
    { z: 222, width: 16, minX: -390, maxX: 315, name: 'Viceport Ocean Causeway' },
    // Extra Crosstown Streets on East & West Islands
    { z: -38, width: 14, minX: 187, maxX: 313, name: 'Malibu Crosstown St' },
    { z: 330, width: 14, minX: 187, maxX: 313, name: 'Ocean Beach South Loop' },
    { z: -38, width: 14, minX: -390, maxX: -187, name: 'Haiti / Havana Blvd' },
  ],
};

// 28 Iconic 1986 GTA Vice City Landmarks across the massive 1km Archipelago (strictly clear of roads!)
export const BUILDINGS = [
  // === EAST ISLAND: NORTH POINT, VICE POINT, WASHINGTON BEACH & OCEAN BEACH (X: 220..280) ===
  { id: 'ei-northpoint', x: 250, z: -355, w: 58, d: 44, h: 24, color: '#ffe6d8', trim: '#00e5ff', neon: '#ff4d94', sign: 'NORTH POINT MALL', deco: 'mall', district: 'North Point' },
  { id: 'ei-vp-hotel', x: 250, z: -230, w: 44, d: 38, h: 28, color: '#d4f3ea', trim: '#ff6b9e', neon: '#00e5ff', sign: 'CORAL BAY RESORT', deco: 'tower', district: 'Vice Point' },
  { id: 'ei-malibu', x: 250, z: -102, w: 46, d: 36, h: 20, color: '#ffe0ea', trim: '#ffb347', neon: '#ff2a85', sign: 'MALIBU CLUB', deco: 'malibu', district: 'Vice Point' },
  { id: 'ei-washmall', x: 250, z: 20, w: 44, d: 36, h: 26, color: '#d8f5ec', trim: '#ff6b9e', neon: '#00e5ff', sign: 'WASHINGTON MALL', deco: 'tower', district: 'Washington Beach' },
  { id: 'ei-oceanview', x: 250, z: 148, w: 44, d: 36, h: 28, color: '#fff3e4', trim: '#ff70a6', neon: '#ff2a85', sign: 'OCEAN VIEW', deco: 'oceanview', district: 'Ocean Beach' },
  { id: 'ei-kenoffice', x: 250, z: 274, w: 42, d: 32, h: 18, color: '#ffe9c6', trim: '#22d3ee', neon: '#ffb347', sign: 'K. ROSENBERG & CO', deco: 'stepped', district: 'Ocean Beach' },
  { id: 'ei-polepos', x: 225, z: 376, w: 36, d: 26, h: 15, color: '#f8d2eb', trim: '#ff2a85', neon: '#ff2a85', sign: 'POLE POSITION', deco: 'club', district: 'Ocean Beach' },
  { id: 'ei-ammunation', x: 278, z: 376, w: 34, d: 24, h: 13, color: '#e6dcc8', trim: '#ef4444', neon: '#ffd84d', sign: 'AMMU-NATION', deco: 'commercial', district: 'Ocean Beach' },
  // Extra Ocean Drive Pastel Art Deco Hotels (West of Washington Ave / Coastal Bayfront)
  { id: 'ei-bayhotel-n', x: 168, z: -230, w: 26, d: 34, h: 22, color: '#fce2ef', trim: '#00e5ff', neon: '#ff5fa2', sign: 'PALM PLAZA', deco: 'stepped', district: 'Vice Point' },
  { id: 'ei-washpd', x: 168, z: 20, w: 28, d: 32, h: 20, color: '#edf5f0', trim: '#1c7c54', neon: '#22c55e', sign: 'VCPD BEACH', deco: 'vcpd', district: 'Washington Beach' },

  // === STARFISH ISLAND: VERCETTI ESTATE (DIAZ'S MANSION) & 4 WATERFRONT VILLAS ===
  { id: 'si-vercetti', x: 0, z: 38, w: 48, d: 30, h: 24, color: '#fff4eb', trim: '#ff94b8', neon: '#ffd84d', sign: 'VERCETTI ESTATE', deco: 'mansion', district: 'Starfish Island' },
  { id: 'si-villa-nw', x: -58, z: 42, w: 24, d: 20, h: 12, color: '#ffdfd0', trim: '#d97757', neon: '#00f0ff', sign: 'STARFISH VILLA', deco: 'villa', district: 'Starfish Island' },
  { id: 'si-villa-ne', x: 58, z: 42, w: 24, d: 20, h: 12, color: '#d7f4ec', trim: '#d97757', neon: '#ff5fa2', sign: 'STARFISH VILLA', deco: 'villa', district: 'Starfish Island' },
  { id: 'si-villa-sw', x: -48, z: 112, w: 24, d: 20, h: 12, color: '#ffe8c8', trim: '#d97757', neon: '#ffb347', sign: 'STARFISH VILLA', deco: 'villa', district: 'Starfish Island' },
  { id: 'si-villa-se', x: 48, z: 112, w: 24, d: 20, h: 12, color: '#e2d9ff', trim: '#d97757', neon: '#00f0ff', sign: 'STARFISH VILLA', deco: 'villa', district: 'Starfish Island' },

  // === PRAWN ISLAND: INTERGLOBAL FILM STUDIOS & MANSION ===
  { id: 'pi-studio', x: 0, z: -268, w: 42, d: 18, h: 14, color: '#f5d6c6', trim: '#ff4d94', neon: '#ffd84d', sign: 'INTERGLOBAL FILMS', deco: 'commercial', district: 'Prawn Island' },
  { id: 'pi-mansion', x: -24, z: -324, w: 26, d: 18, h: 14, color: '#d9ccb8', trim: '#94a3b8', neon: '#c084fc', sign: 'MENDEZ MANSION', deco: 'villa', district: 'Prawn Island' },

  // === WEST ISLAND — BAYSHORE STRIP: DOWNTOWN, LITTLE HAITI, LITTLE HAVANA, VICEPORT (X: -250) ===
  { id: 'wi-vcpd', x: -250, z: -355, w: 44, d: 34, h: 28, color: '#edf5f0', trim: '#1c7c54', neon: '#22c55e', sign: 'VCPD HQ', deco: 'vcpd', district: 'Downtown' },
  { id: 'wi-vcn', x: -250, z: -230, w: 40, d: 38, h: 66, color: '#45546a', trim: '#ff4d94', neon: '#ff4d94', sign: 'VCN TOWER', deco: 'skyscraper', district: 'Downtown' },
  { id: 'wi-banco', x: -250, z: -102, w: 42, d: 38, h: 56, color: '#4c5f76', trim: '#ffb347', neon: '#00e5ff', sign: 'EL BANCO', deco: 'skyscraper', district: 'Little Haiti' },
  { id: 'wi-robina', x: -250, z: 20, w: 40, d: 32, h: 15, color: '#ffe4b5', trim: '#ef4444', neon: '#ffb347', sign: 'CAFE ROBINA', deco: 'commercial', district: 'Little Havana' },
  { id: 'wi-cherry', x: -250, z: 148, w: 40, d: 32, h: 16, color: '#ffd9ec', trim: '#ff2a85', neon: '#ff5fa2', sign: 'CHERRY POPPER', deco: 'commercial', district: 'Little Havana' },
  { id: 'wi-viceport', x: -220, z: 295, w: 50, d: 40, h: 20, color: '#64748b', trim: '#f59e0b', neon: '#38bdf8', sign: 'VICEPORT', deco: 'warehouse', district: 'Viceport' },

  // === WEST ISLAND — MAINLAND WEST: HYMAN STADIUM, KAUFMAN CABS, PRINT WORKS, SUNSHINE AUTOS, ESCOBAR INT'L ===
  { id: 'wi-stadium', x: -362, z: -355, w: 66, d: 56, h: 32, color: '#e2e8f0', trim: '#0284c7', neon: '#00f0ff', sign: 'HYMAN STADIUM', deco: 'stadium', district: 'Downtown' },
  { id: 'wi-kaufman', x: -362, z: -102, w: 46, d: 36, h: 16, color: '#fef08a', trim: '#0f172a', neon: '#facc15', sign: 'KAUFMAN CABS', deco: 'commercial', district: 'Little Haiti' },
  { id: 'wi-printworks', x: -362, z: 20, w: 46, d: 34, h: 20, color: '#d8b4a0', trim: '#38bdf8', neon: '#ff4d94', sign: 'PRINT WORKS', deco: 'warehouse', district: 'Little Havana' },
  { id: 'wi-sunshine', x: -362, z: 148, w: 50, d: 38, h: 18, color: '#fce7f3', trim: '#00f0ff', neon: '#ff2a85', sign: 'SUNSHINE AUTOS', deco: 'showroom', district: 'Little Havana' },
  { id: 'wi-airport', x: -362, z: 278, w: 58, d: 32, h: 22, color: '#e2e8f0', trim: '#0ea5e9', neon: '#00f0ff', sign: 'ESCOBAR INTL', deco: 'airport', district: "Escobar Int'l Airport" },
];

export const BUILDING_AABBS = BUILDINGS.map((b) => ({
  id: b.id,
  minX: b.x - b.w / 2,
  maxX: b.x + b.w / 2,
  minZ: b.z - b.d / 2,
  maxZ: b.z + b.d / 2,
  maxY: b.h,
}));

// 20 Iconic 1986 GTA Vice City Vehicles (Cars, PCJ-600 Bikes, 3 Flyable Mavericks, AND 3 WATER-SPAWNED Boats!)
export const INITIAL_VEHICLES = [
  // Ocean View Hotel Curb Spawns (Oceanic, White Admiral, PCJ-600!)
  { id: 'car-1', model: 'oceanic', name: 'Oceanic', color: '#22c1c3', neon: '#ff2a85', x: 298.5, z: 142, yaw: 0 },
  { id: 'car-2', model: 'admiral', name: 'Admiral', color: '#f8fafc', neon: '#00f0ff', x: 298.5, z: 156, yaw: 0 },
  { id: 'car-3', model: 'pcj600', name: 'PCJ-600', color: '#ff2a85', neon: '#00f0ff', x: 296.5, z: 128, yaw: 0 },
  // Vice Point / Malibu Club / North Point Mall
  { id: 'car-4', model: 'infernus', name: 'Infernus', color: '#f8fafc', neon: '#00f0ff', x: 298.5, z: -102, yaw: 0 },
  { id: 'car-5', model: 'stinger', name: 'Stinger', color: '#ff3b7f', neon: '#ffb347', x: 311, z: -345, yaw: Math.PI },
  // Ocean Beach / K. Rosenberg & Pole Position
  { id: 'car-6', model: 'cheetah', name: 'Cheetah', color: '#dc2626', neon: '#ffb347', x: 298.5, z: 274, yaw: 0 },
  { id: 'car-7', model: 'taxi', name: 'Kaufman Cab', color: '#facc15', neon: '#ffb347', x: 201, z: 274, yaw: Math.PI },
  { id: 'car-8', model: 'pcj600', name: 'PCJ-600', color: '#00e5ff', neon: '#ff2a85', x: 298.5, z: 360, yaw: Math.PI },
  // Starfish Island — Vercetti Estate Grand Driveway
  { id: 'car-9', model: 'infernus', name: 'Infernus', color: '#fde047', neon: '#ff2a85', x: -16, z: 62, yaw: Math.PI / 2 },
  { id: 'car-10', model: 'cheetah', name: 'Cheetah', color: '#f8fafc', neon: '#00f0ff', x: 16, z: 62, yaw: -Math.PI / 2 },
  // West Island — Downtown, Little Haiti, Sunshine Autos & Airport
  { id: 'car-11', model: 'admiral', name: 'Admiral', color: '#1e3a5f', neon: '#00f0ff', x: -201, z: -230, yaw: 0 },
  { id: 'car-12', model: 'taxi', name: 'Kaufman Cab', color: '#facc15', neon: '#facc15', x: -311, z: -102, yaw: 0 },
  { id: 'car-13', model: 'stinger', name: 'Stinger', color: '#00d9ff', neon: '#ff2a85', x: -311, z: 148, yaw: 0 },
  { id: 'car-14', model: 'cheetah', name: 'Cheetah', color: '#a855f7', neon: '#00f0ff', x: -311, z: 278, yaw: Math.PI },
  // 3 Flyable Vice City Maverick Helicopters!
  { id: 'heli-1', model: 'maverick', name: 'Vercetti Maverick', color: '#f8fafc', neon: '#ff2a85', x: 34, z: 18, yaw: Math.PI },
  { id: 'heli-2', model: 'maverick', name: 'Vice News Maverick', color: '#0ea5e9', neon: '#00f0ff', x: -340, z: 332, yaw: Math.PI / 2 },
  { id: 'heli-3', model: 'maverick', name: 'Downtown Maverick', color: '#ff2a85', neon: '#ffd84d', x: -305, z: -355, yaw: 0 },
  // 3 WATER-SPAWNED Offshore Speedboats floating in Turquoise Vice Bay (NEVER on land!)
  { id: 'boat-1', model: 'squalo', name: 'Squalo Speedboat', color: '#ff2a85', neon: '#00f0ff', x: 96, z: 256, yaw: -Math.PI / 2 },
  { id: 'boat-2', model: 'squalo', name: 'Starfish Squalo', color: '#00e5ff', neon: '#ff2a85', x: 0, z: 158, yaw: Math.PI },
  { id: 'boat-3', model: 'squalo', name: 'Viceport Speeder', color: '#fde047', neon: '#00f0ff', x: -102, z: 285, yaw: Math.PI / 2 },
];

export const INITIAL_PICKUPS = [
  { id: 'pk-med-1', type: 'health', x: 288, z: 122, active: true },
  { id: 'pk-med-2', type: 'health', x: 358, z: 148, active: true },
  { id: 'pk-med-3', type: 'health', x: 288, z: -102, active: true },
  { id: 'pk-arm-1', type: 'armor', x: 0, z: 62, active: true },
  { id: 'pk-arm-2', type: 'armor', x: -214, z: -355, active: true },
  { id: 'pk-cash-1', type: 'cash', x: 124, z: 256, active: true },
  { id: 'pk-cash-2', type: 'cash', x: 356, z: 375, active: true },
  { id: 'pk-cash-3', type: 'cash', x: -318, z: -355, active: true },
  { id: 'pk-cash-4', type: 'cash', x: -322, z: 148, active: true },
];

export const POLICE_PATROL_SPAWNS = [
  { id: 'vcpd-1', kind: 'cruiser', x: 305, z: 20, yaw: 0 },
  { id: 'vcpd-2', kind: 'cruiser', x: -195, z: -260, yaw: 0 },
  { id: 'vcpd-3', kind: 'officer', x: 286, z: 242, yaw: 0 },
  { id: 'vcpd-4', kind: 'swat', x: -195, z: 80, yaw: Math.PI },
  { id: 'vcpd-boat-1', kind: 'boat', x: 102, z: 130, yaw: 0 },
  { id: 'vcpd-boat-2', kind: 'boat', x: 106, z: -95, yaw: Math.PI },
];

export const VCPD_PATROL_ROUTES = {
  'vcpd-1': [
    { x: 305, z: 78 },
    { x: 305, z: 222 },
    { x: 195, z: 222 },
    { x: 195, z: 78 },
    { x: 195, z: -165 },
    { x: 305, z: -165 },
  ],
  'vcpd-2': [
    { x: -195, z: -165 },
    { x: -195, z: 78 },
    { x: 0, z: 78 },
    { x: 195, z: 78 },
    { x: 195, z: -165 },
    { x: 0, z: -165 },
  ],
  'vcpd-3': [
    { x: 286, z: 172 },
    { x: 286, z: 256 },
  ],
  'vcpd-4': [
    { x: -195, z: 222 },
    { x: -195, z: 78 },
    { x: -195, z: -165 },
    { x: -195, z: -295 },
  ],
  'vcpd-boat-1': [
    { x: 108, z: 130 },
    { x: 116, z: 185 },
    { x: 0, z: 188 },
    { x: -108, z: 176 },
    { x: 0, z: 168 },
    { x: 106, z: 162 },
  ],
  'vcpd-boat-2': [
    { x: 106, z: -95 },
    { x: 110, z: -20 },
    { x: 0, z: -18 },
    { x: -104, z: -20 },
    { x: -104, z: -105 },
    { x: -104, z: -20 },
    { x: 0, z: -22 },
    { x: 106, z: -22 },
  ],
};

export const SAFE_SPAWNS = [
  { x: 288, y: 0, z: 148, yaw: Math.PI / 2 }, // Right outside Ocean View Hotel!
  { x: 288, y: 0, z: 274, yaw: Math.PI / 2 }, // Outside K. Rosenberg & Co.
  { x: 288, y: 0, z: -102, yaw: Math.PI / 2 }, // Outside Malibu Club
  { x: 332, y: 0, z: 148, yaw: -Math.PI / 2 }, // Lummus Park Ocean Beach
  { x: 0, y: 0, z: 62, yaw: 0 }, // Starfish Island Vercetti Estate Courtyard
  { x: -32, y: 0, z: 78, yaw: Math.PI / 2 }, // Starfish Causeway
  { x: -216, y: 0, z: -230, yaw: Math.PI / 2 }, // Downtown VCN Tower
  { x: -216, y: 0, z: 20, yaw: Math.PI / 2 }, // Little Havana Cafe Robina
  { x: -322, y: 0, z: 148, yaw: Math.PI / 2 }, // Sunshine Autos
  { x: 355, y: 0, z: 78, yaw: -Math.PI / 2 }, // Vice Beach
];
