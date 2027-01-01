// MASSIVE 3.2km x 3.2km Authentic 1986 Solmar 10-Island, 14-Bridge Mega-Archipelago Geometry
// Core 6 Islands (East Island, West Island, Orchid, Fairway Cay, Studio Cay, Key Solmar)
// + 4 Giant Expansion Islands: Paradise Island (East Atlantic), West Industrial Peninsula, North Bay Resort Keys & South Solmar Keys!
// + Massive 3.9km Open Ocean (OCEAN_BOUNDS) for Water-Only Boats, Helicopters & Swimming!
// Mirrors server/src/worldData.js 1:1

import { CITY_PLACES, PLACE_AABBS, getPlaceAt } from './cityPlaces.js';
import { blocksArrival, landmarkPosts } from './landmarkPosts.js';
import { CITY_HOUSES, PARKED_VEHICLES } from './cityHouses.js';
import { isTower, towerBoxes } from './towerShapes.js';
import { VEHICLE_SPECS } from './vehicleSpecs.js';

export const WORLD_BOUNDS = {
  minX: -1520,
  maxX: 1520,
  minZ: -1460,
  maxZ: 1460,
  groundY: 0,
};

// Wide open Atlantic Ocean & Solmar Bay bounds for Boats, Helicopters & Swimming!
export const OCEAN_BOUNDS = {
  minX: -1950,
  maxX: 1950,
  minZ: -1900,
  maxZ: 1900,
};

// Authentic organic 1986 Solmar 6-Island Polygons (clockwise [x, z] points)
export const ISLAND_POLYGONS = [
  {
    id: 'east-island',
    name: 'Solmar Beach Island',
    kind: 'city',
    points: [
      [158, -775],
      [285, -790],
      [420, -778],
      [482, -715],
      [500, -560],
      [505, -340],
      [505, -120],
      [502, 40],
      [498, 200],
      [492, 360],
      [486, 520],
      [468, 655],
      [385, 712],
      [268, 720],
      [172, 692],
      [148, 595],
      [144, 480],
      [148, 320],
      [142, 232], // Palmetto Beach Marina bay notch
      [158, 195],
      [145, 70],
      [142, -90],
      [146, -245],
      [138, -360],
      [142, -520],
      [146, -660],
    ],
  },
  {
    id: 'cortez-pier',
    name: 'Palmetto Beach Marina Pier 2',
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
    name: 'Solmar Mainland',
    kind: 'city',
    points: [
      [-695, -768],
      [-450, -790],
      [-225, -782],
      [-148, -730],
      [-144, -560],
      [-148, -385],
      [-142, -265],
      [-146, -110],
      [-142, 65],
      [-145, 195],
      [-122, 285], // Port Solmar shipping dock headland
      [-132, 368],
      [-144, 480],
      [-146, 590],
      [-175, 695],
      [-285, 735],
      [-520, 740], // Halloran Mega-Runway & Fort Calder South
      [-688, 712],
      [-740, 620],
      [-745, 360], // Fort Calder Air Base West Coast
      [-742, 80],
      [-745, -240],
      [-740, -560],
      [-732, -700],
    ],
  },
  {
    id: 'starfish-island',
    name: 'Orchid Key',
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
    name: 'Fairway Cay North',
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
    name: 'Fairway Cay South',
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
    name: 'Studio Cay',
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
  {
    id: 'key-vice-island',
    name: 'Key Solmar Island',
    kind: 'estate',
    points: [
      [-58, 504],
      [0, 495],
      [58, 504],
      [88, 532],
      [92, 560],
      [86, 592],
      [54, 618],
      [0, 625],
      [-54, 618],
      [-86, 592],
      [-92, 560],
      [-88, 532],
    ],
  },
  // === 4 MASSIVE EXPANSION ISLANDS (10-ISLAND 3.2KM MEGA-SOLMAR!) ===
  {
    id: 'atlantic-paradise-key',
    name: 'Paradise Island',
    kind: 'resort',
    points: [
      [710, -455],
      [960, -485],
      [1185, -430],
      [1245, -240],
      [1250, 40],
      [1235, 310],
      [1155, 455],
      [920, 480],
      [720, 440],
      [692, 260],
      [696, 0],
      [692, -260],
    ],
  },
  {
    id: 'west-industrial-island',
    name: 'West Industrial Peninsula',
    kind: 'industrial',
    points: [
      [-1330, -540],
      [-1080, -575],
      [-910, -530],
      [-892, -310],
      [-896, 0],
      [-892, 310],
      [-915, 535],
      [-1120, 575],
      [-1340, 520],
      [-1365, 220],
      [-1360, -220],
    ],
  },
  {
    id: 'north-bay-keys',
    name: 'North Bay Resort Keys',
    kind: 'resort',
    points: [
      [-480, -1290],
      [-210, -1330],
      [210, -1330],
      [480, -1290],
      [520, -1120],
      [480, -945],
      [240, -922],
      [0, -935],
      [-240, -922],
      [-480, -945],
      [-520, -1120],
    ],
  },
  {
    id: 'south-vice-keys',
    name: 'South Solmar Keys',
    kind: 'estate',
    points: [
      [-455, 965],
      [-210, 955],
      [210, 955],
      [455, 965],
      [490, 1120],
      [445, 1285],
      [180, 1320],
      [-180, 1320],
      [-445, 1285],
      [-490, 1120],
    ],
  },
  // Three outer islands that close the road loop around the bay
  {
    id: 'windward-key',
    name: 'Windward Key',
    kind: 'estate',
    points: [[668, -1190], [800, -1240], [1010, -1252], [1170, -1215], [1228, -1080], [1236, -900], [1180, -735], [1040, -668], [880, -652], [735, -690], [660, -800], [640, -1000]],
  },
  {
    id: 'mangrove-cay',
    name: 'Mangrove Cay',
    kind: 'estate',
    points: [[720, 700], [880, 655], [1050, 664], [1190, 730], [1240, 900], [1225, 1090], [1165, 1215], [1000, 1250], [800, 1238], [672, 1180], [640, 1010], [652, 830]],
  },
  {
    id: 'harvest-island',
    name: 'Harvest Island',
    kind: 'estate',
    points: [[-1180, 712], [-1010, 690], [-840, 696], [-700, 745], [-655, 880], [-650, 1040], [-690, 1190], [-820, 1244], [-1020, 1252], [-1200, 1205], [-1262, 1040], [-1255, 850]],
  },
];

// 14 Sweeping Causeway & Skyway Bridges connecting all 10 Islands across the 3.2km Mega-Archipelago
export const BRIDGES = [
  // Core 6 Solmar Bay Causeways
  { id: 'bridge-far-north', name: 'North Bay Expressway', z: -560, width: 18, minX: -165, maxX: 165 },
  { id: 'bridge-north', name: 'North Prawn Causeway', z: -295, width: 18, minX: -158, maxX: 158 },
  { id: 'bridge-links', name: 'Fairway Cay Bridge', z: -165, width: 18, minX: -158, maxX: 158 },
  { id: 'bridge-starfish', name: 'Orchid Key Bridge', z: 78, width: 20, minX: -158, maxX: 158 },
  { id: 'bridge-south', name: 'Port Solmar Ocean Bridge', z: 222, width: 18, minX: -158, maxX: 158 },
  { id: 'bridge-far-south', name: 'Key Solmar Causeway', z: 560, width: 18, minX: -165, maxX: 165 },
  // 2 Eastern Atlantic Bridges -> Paradise Island
  { id: 'bridge-paradise-north', name: 'Paradise North Causeway', z: -165, width: 18, minX: 488, maxX: 718 },
  { id: 'bridge-paradise-south', name: 'Paradise South Causeway', z: 222, width: 18, minX: 482, maxX: 718 },
  // 2 Western Industrial Bridges -> West Industrial Peninsula
  { id: 'bridge-west-north', name: 'Sunshine West Causeway', z: -295, width: 18, minX: -918, maxX: -725 },
  { id: 'bridge-west-south', name: 'Megaport West Causeway', z: 222, width: 18, minX: -918, maxX: -725 },
  // 2 Northern Skyway Bridges -> North Bay Resort Keys (Vertical N-S)
  { id: 'bridge-north-west-skyway', name: 'Financial Skyway', orientation: 'vertical', x: -305, width: 18, minZ: -950, maxZ: -768 },
  { id: 'bridge-north-east-skyway', name: 'Ocean Drive Skyway', orientation: 'vertical', x: 305, width: 18, minZ: -950, maxZ: -768 },
  // 2 Southern Overseas Highway Bridges -> South Solmar Keys (Vertical N-S)
  { id: 'bridge-south-west-keys', name: 'Baxter Overseas Bridge', orientation: 'vertical', x: -305, width: 18, minZ: 712, maxZ: 975 },
  { id: 'bridge-south-east-keys', name: 'Marina Overseas Bridge', orientation: 'vertical', x: 305, width: 18, minZ: 698, maxZ: 975 },
  // Outer ring bridges
  { id: 'bridge-windward-west', name: 'Windward Bridge', z: -1010, width: 18, minX: 488, maxX: 662 },
  { id: 'bridge-windward-south', name: 'Trade Wind Bridge', orientation: 'vertical', x: 950, width: 18, minZ: -672, maxZ: -470 },
  { id: 'bridge-mangrove-west', name: 'Heron Bridge', z: 1020, width: 18, minX: 455, maxX: 660 },
  { id: 'bridge-mangrove-north', name: 'Lagoon Bridge', orientation: 'vertical', x: 950, width: 18, minZ: 466, maxZ: 672 },
  { id: 'bridge-harvest-east', name: 'Orchard Bridge', z: 1020, width: 18, minX: -668, maxX: -455 },
  { id: 'bridge-harvest-north', name: 'Silo Bridge', orientation: 'vertical', x: -980, width: 18, minZ: 535, maxZ: 706 },
];

// Where each bridge is over water (rails, piers and their collision)
export const BRIDGE_SPANS = {
  'bridge-far-north': [[-158, 158]],
  'bridge-north': [[-152, -62], [62, 150]],
  'bridge-links': [[-152, -52], [58, 150]],
  'bridge-starfish': [[-150, -92], [92, 150]],
  'bridge-south': [[-148, 148]],
  'bridge-far-south': [[-158, -88], [88, 158]],
  'bridge-paradise-north': [[498, 704]],
  'bridge-paradise-south': [[492, 704]],
  'bridge-west-north': [[-904, -736]],
  'bridge-west-south': [[-904, -736]],
  'bridge-north-west-skyway': [[-936, -776]],
  'bridge-north-east-skyway': [[-936, -776]],
  'bridge-south-west-keys': [[724, 966]],
  'bridge-south-east-keys': [[710, 966]],
  'bridge-windward-west': [[506, 636]],
  'bridge-windward-south': [[-650, -488]],
  'bridge-mangrove-west': [[474, 636]],
  'bridge-mangrove-north': [[482, 652]],
  'bridge-harvest-east': [[-646, -474]],
  'bridge-harvest-north': [[556, 686]],
};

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
  // All 14 Bridges (horizontal & vertical) + Fairway Cay connector footbridge as land rectangles
  ...BRIDGES.map((b) =>
    b.orientation === 'vertical'
      ? {
          id: b.id,
          minX: b.x - b.width / 2,
          maxX: b.x + b.width / 2,
          minZ: b.minZ,
          maxZ: b.maxZ,
          points: [
            [b.x - b.width / 2, b.minZ],
            [b.x + b.width / 2, b.minZ],
            [b.x + b.width / 2, b.maxZ],
            [b.x - b.width / 2, b.maxZ],
          ],
        }
      : {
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
        }
  ),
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
  // Drivable Mt. Solmar Highlands northern peninsula directly north of West Island Downtown
  {
    id: 'mt-vice-highlands',
    minX: -690,
    maxX: -210,
    minZ: -1360,
    maxZ: -755,
    points: [
      [-690, -1360],
      [-210, -1360],
      [-210, -755],
      [-690, -755],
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
  'key-vice-island': 'key-vice',
  'leaf-links-north': 'leaf',
  'leaf-links-south': 'leaf',
  'leaf-links-connector': 'leaf',
  'prawn-island': 'prawn',
  'atlantic-paradise-key': 'paradise',
  'west-industrial-island': 'industrial',
  'north-bay-keys': 'north-keys',
  'south-vice-keys': 'south-keys',
  'mt-vice-highlands': 'highlands',
  'windward-key': 'windward',
  'mangrove-cay': 'mangrove',
  'harvest-island': 'harvest',
  'bridge-far-north': 'bridge',
  'bridge-north': 'bridge',
  'bridge-links': 'bridge',
  'bridge-starfish': 'bridge',
  'bridge-south': 'bridge',
  'bridge-far-south': 'bridge',
  'bridge-paradise-north': 'bridge',
  'bridge-paradise-south': 'bridge',
  'bridge-west-north': 'bridge',
  'bridge-west-south': 'bridge',
  'bridge-north-west-skyway': 'bridge',
  'bridge-north-east-skyway': 'bridge',
  'bridge-south-west-keys': 'bridge',
  'bridge-south-east-keys': 'bridge',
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
      const d =
        b.orientation === 'vertical'
          ? Math.abs(refX - b.x) + (refZ < b.minZ ? b.minZ - refZ : refZ > b.maxZ ? refZ - b.maxZ : 0)
          : Math.abs(refZ - b.z) + (refX < b.minX ? b.minX - refX : refX > b.maxX ? refX - b.maxX : 0);
      if (d < bestD) {
        bestD = d;
        bestBridge = b;
      }
    }
    if (bestBridge.orientation === 'vertical') {
      const bz = Math.max(bestBridge.minZ + margin, Math.min(bestBridge.maxZ - margin, z));
      return { x: bestBridge.x, z: bz };
    }
    const bx = Math.max(bestBridge.minX + margin, Math.min(bestBridge.maxX - margin, x));
    return { x: bx, z: bestBridge.z };
  }
  const zonePolys = LAND_POLY_CACHE.filter((p) => POLY_ID_TO_ZONE[p.id] === zone);
  if (zonePolys.length === 0) return clampToNearestLand(x, z, margin);
  if (getLandZone(x, z) === zone && isPointOnLand(x, z, margin)) return { x, z };
  return clampToPolys(x, z, zonePolys, margin);
}

// Strict Water-Only Clamping for Boats (`squalo` & SPD `boat` NEVER drive up onto land or roads!)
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

function _smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Deterministic terrain elevation heightfield (0m on all flat city islands, bridges, roads & Stunt Park)
export function getTerrainHeight(x, z) {
  if (x < -690 || x > -210 || z < -1360 || z > -775) return 0;

  // Smooth coastal taper back to 0m along outer shoreline (x=-690, x=-210, z=-1360) and Downtown edge (z=-775)
  const envW = _smoothstep(-690, -635, x);
  const envE = _smoothstep(-210, -250, x);
  const envN = _smoothstep(-1360, -1285, z);
  const envS = _smoothstep(-775, -812, z);
  const coastEnv = envW * envE * envN * envS;

  // Gentle drivable ascent corridor from Downtown north edge (z=-775) up to Summit Plaza (cz=-1140)
  const rampS = _smoothstep(-775, -1095, z);
  const rampN = _smoothstep(-1360, -1255, z);
  const ridgeX = Math.exp(-Math.pow((x + 450) / 180, 2));
  const baseHeight = 46 * rampS * rampN * (0.42 + 0.58 * ridgeX);

  // Scenic northern summit crest peaking at ~52m behind the Observatory Plaza
  const dRim2 = Math.pow((x + 450) / 70, 2) + Math.pow((z + 1218) / 36, 2);
  const rimPeak = 6.2 * Math.exp(-dRim2);

  // Dramatic flanking twin peaks: West Peak (-590, -1180) ~72m & East Waterfall Peak (-295, -1080) ~64m
  const dWest2 = (x + 590) * (x + 590) + (z + 1180) * (z + 1180);
  const westPeak = 40.5 * Math.exp(-dWest2 / (66 * 66));

  const dEast2 = (x + 295) * (x + 295) + (z + 1080) * (z + 1080);
  const eastPeak = 33.2 * Math.exp(-dEast2 / (60 * 60));

  // Subtle organic ridge sculpting kept strictly outside the central switchback ascent corridor
  const roadCorridorMask = 1 - _smoothstep(52, 90, Math.abs(x + 450));
  const undulation =
    (1 - roadCorridorMask) *
    (2.4 * Math.sin(x * 0.045) * Math.cos(z * 0.042) + 1.3 * Math.cos((x + z) * 0.07));

  const rawHeight = Math.max(0, (baseHeight + rimPeak + westPeak + eastPeak + undulation) * coastEnv);

  // Flat Mt. Solmar Summit Observatory Plaza (cx=-450, cz=-1140, radius 52m at y=46m)
  const distSummit = Math.hypot(x + 450, z + 1140);
  if (distSummit <= 52) return 46;
  const plateauBlend = 1 - _smoothstep(52, 82, distSummit);
  return rawHeight * (1 - plateauBlend) + 46 * plateauBlend;
}

export function getDistrictAt(x, z) {
  if (!isRawPointOnLand(x, z)) {
    if (x > 500) return 'Eastern Sea';
    if (x < -740) return 'West Sea';
    if (z < -810) return 'North Solmar Bay';
    if (z > 750) return 'Solmar Straits';
    return 'Solmar Bay';
  }
  const place = getPlaceAt(x, z);
  if (place) return place.name;
  if (x >= -690 && x <= -210 && z <= -780 && z >= -1360) {
    return 'Mt. Solmar Highlands';
  }
  if (x >= 600 && z <= -600) return 'Windward Key';
  if (x >= 600 && z >= 600) return 'Mangrove Cay';
  if (x <= -640 && z >= 680) return 'Harvest Island';
  // The two outer bridges start where Paradise Island's coast ends
  if (Math.abs(x - 950) <= 9 && Math.abs(z) > 486) return z > 0 ? 'Lagoon Bridge' : 'Trade Wind Bridge';
  if (x >= 685) {
    if (x >= 1110) return 'Paradise Beach';
    if (z < -120) return 'Paradise Casino Strip';
    return 'Paradise Island';
  }
  if (x <= -885) {
    if (z < -120) return 'Solmar Oil Refinery';
    if (z > 190) return 'Westside Megaport';
    return 'Sunshine Motorway';
  }
  if (z <= -915) {
    if (x < -120) return 'Sunset Arena District';
    if (x > 120) return 'North Bay Marina';
    return 'North Bay Resort Keys';
  }
  if (z >= 940) {
    if (x < -120) return 'Solmar Keys Naval Atoll';
    if (x > 120) return 'Tropicana Keys';
    return 'South Solmar Keys';
  }
  if (x >= 135) {
    if (x >= 428) return 'Solmar Beach';
    if (z < -410) return 'North Lantern Point';
    if (z < -310) return 'Northgate';
    if (z < -70) return 'Lantern Point';
    if (z < 110) return 'Flamingo Row';
    if (x < 165 && z >= 230 && z <= 285) return 'Palmetto Beach Marina';
    if (z >= 435) return 'South Marina';
    return 'Palmetto Beach';
  }
  if (x >= -105 && x <= 105) {
    if (z >= 485 && z <= 635) return 'Key Solmar Island';
    if (z >= 0 && z <= 155) return 'Orchid Key';
    if (z >= -215 && z <= -35) return 'Fairway Cay';
    if (z <= -245 && z >= -360) return 'Studio Cay';
    return 'Solmar Bay Causeway';
  }
  if (z < -410) return 'Financial District';
  if (x < -465 && z >= 230) return 'Fort Calder Air Base';
  if (x < -465 && z >= -260 && z < -45) return 'Saffron Quarter';
  if (z < -215) return 'Downtown';
  if (z < -45) return 'Saffron Quarter';
  if (z < 175) return 'Tamarind Heights';
  if (x < -235) return "Halloran Int'l Airport";
  return 'Port Solmar';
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
    name: 'Harbor .45',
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
    name: 'Rattler SMG',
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
  sniper: {
    id: 'sniper',
    slot: 6,
    name: 'Longreach Sniper',
    damage: 85,
    range: 195,
    cooldownMs: 920,
    magSize: 6,
    reloadMs: 1750,
    auto: false,
    scoped: true,
  },
};

// Classic Palmetto Beach Quick Coat Drive-Through Garage (west of Palmetto Beach Ave)
export const PAY_N_SPRAY = {
  x: 170,
  z: 185,
  radius: 6.5,
  cost: 450,
};

// Weapon and ammo stores, on land and clear of roads and buildings
export const GUN_SHOPS = [
  { id: 'ammu-ocean', name: 'Palmetto Beach Gulf Outfitters', x: 278, z: 186, rotY: Math.PI / 2 },
  { id: 'ammu-downtown', name: 'Downtown Gulf Outfitters', x: -214, z: -195, rotY: Math.PI / 2 },
  { id: 'ammu-vicepoint', name: 'Lantern Point Gulf Outfitters', x: 284, z: -345, rotY: Math.PI / 2 },
];

// 10 Solmar Petrol, Metan-Gaz, Diesel & Avia-Kerosen Refueling Stations across ALL 10 Islands!
export const GAS_STATIONS = [
  { id: 'gas-ocean-beach', name: 'Palmetto Beach Petrol & Gas', x: 172, z: 120, radius: 11.5, yaw: Math.PI / 2, district: 'Palmetto Beach' },
  { id: 'gas-vice-point', name: 'Lantern Point Neon Fuel & Gas', x: 169, z: -182, radius: 11.5, yaw: Math.PI / 2, district: 'Lantern Point' },
  { id: 'gas-north-point', name: 'Northgate Expressway Petrol', x: 350, z: -517, radius: 11.5, yaw: 0, district: 'North Lantern Point' },
  { id: 'gas-downtown', name: 'Downtown SBN Petrol & Gas', x: -172, z: -345, radius: 11.5, yaw: -Math.PI / 2, district: 'Downtown' },
  { id: 'gas-havana', name: 'Tamarind Heights Sunshine Fuel', x: -348, z: 48, radius: 11.5, yaw: Math.PI / 2, district: 'Tamarind Heights' },
  { id: 'gas-airport', name: "Halloran Int'l Aviation & Petrol Hub", x: -325, z: 249, radius: 13.0, yaw: 0, district: "Halloran Int'l Airport" },
  { id: 'gas-paradise', name: 'Paradise Island Exotic Petrol', x: 752, z: 120, radius: 11.5, yaw: Math.PI / 2, district: 'Paradise Island' },
  { id: 'gas-industrial', name: 'Westside Refinery Diesel & Gas', x: -948, z: -120, radius: 11.5, yaw: Math.PI / 2, district: 'West Industrial Peninsula' },
  { id: 'gas-north-keys', name: 'North Bay Skyway Fuel Plaza', x: 240, z: -975, radius: 11.5, yaw: 0, district: 'North Bay Resort Keys' },
  { id: 'gas-south-keys', name: 'South Keys Overseas Fuel', x: 240, z: 1068, radius: 11.5, yaw: 0, district: 'South Solmar Keys' },
];

// 2 Dedicated 3D Walk-Up / Drive-Up Car Dealership Showrooms!
export const CAR_DEALERSHIPS = [
  {
    id: 'dealer-sunshine',
    name: 'Gulfside Motors Car Dealership',
    x: -322,
    z: 148,
    deliveryX: -311,
    deliveryZ: 162,
    deliveryYaw: 0,
    radius: 8.5,
    district: 'Tamarind Heights',
  },
  {
    id: 'dealer-ocean-exotics',
    name: 'Ocean Drive Exotic Motors',
    x: 284,
    z: -230,
    deliveryX: 298.5,
    deliveryZ: -215,
    deliveryYaw: 0,
    radius: 8.5,
    district: 'Lantern Point',
  },
];

export const SHOP_ITEMS = [
  { id: 'armor', cost: 900, name: 'Body Armor Vest', desc: 'Restores 100 Blue Armor Shield' },
  { id: 'medkit', cost: 600, name: 'Hospital Medkit', desc: 'Restores 100% Health immediately' },
  { id: 'bribe', cost: 1200, name: 'Police Bribe Star', desc: 'Removes 2 SPD Wanted Stars instantly' },
  { id: 'nitro', cost: 750, name: 'Turbo Nitro Refill', desc: 'Refills 100% Vehicle Nitro boost' },
];

// Expansive Multi-Avenue 3.2km Solmar Road Network across ALL 10 Islands & 14 Bridges!
export const ROADS = {
  vertical: [
    // East Island (Collins Beach Blvd / Ocean Drive / Washington Ave) + North/South Skyways
    { x: 415, width: 14, minZ: -720, maxZ: 640, name: 'Collins Beach Blvd' },
    { x: 305, width: 16, minZ: -1240, maxZ: 1240, name: 'Ocean Drive Skyway' },
    { x: 195, width: 16, minZ: -740, maxZ: 660, name: 'Washington Ave' },
    // West Island Mainland (Bayshore Blvd / Mainland Ave / Westside Ave / Fort Calder Hwy) + North/South Skyways
    { x: -195, width: 16, minZ: -740, maxZ: 660, name: 'Bayshore Blvd' },
    { x: -305, width: 16, minZ: -1240, maxZ: 1240, name: 'Mainland Skyway' },
    { x: -460, width: 16, minZ: -740, maxZ: 660, name: 'Westside Ave' },
    { x: -620, width: 16, minZ: -720, maxZ: 660, name: 'Fort Calder Hwy' },
    // Paradise Island (East Atlantic Resort Key)
    { x: 785, width: 16, minZ: -410, maxZ: 410, name: 'Paradise Lagoon Blvd' },
    { x: 950, width: 16, minZ: -1177, maxZ: 1177, name: 'Casino Strip Ave' },
    { x: 1110, width: 14, minZ: -380, maxZ: 380, name: 'Sea Palms Dr' },
    // West Industrial Peninsula
    { x: -980, width: 16, minZ: -490, maxZ: 1177, name: 'Industrial Wharf Rd' },
    { x: -1210, width: 16, minZ: -490, maxZ: 490, name: 'Sunshine Motorway' },
    // North Bay & South Keys Central Avenues
    { x: 0, width: 16, minZ: -1240, maxZ: -965, name: 'Royal Casino Blvd' },
    { x: 0, width: 16, minZ: 985, maxZ: 1240, name: 'Overseas Keys Hwy' },
    // Outer islands
    { x: 730, width: 14, minZ: -1177, maxZ: -753, name: 'Windmill Rd' },
    { x: 1130, width: 14, minZ: -1177, maxZ: -753, name: 'Lookout Dr' },
    { x: 730, width: 14, minZ: 763, maxZ: 1177, name: 'Boardwalk Rd' },
    { x: 1130, width: 14, minZ: 763, maxZ: 1177, name: 'Pelican Dr' },
    { x: -730, width: 14, minZ: 793, maxZ: 1177, name: 'Orchard Ln' },
    { x: -1190, width: 14, minZ: 793, maxZ: 1177, name: 'Barn Rd' },
  ],
  horizontal: [
    // 6 Core Causeway Crossings & Crosstown Expressways (extended onto Paradise Island & West Industrial!)
    { z: -560, width: 18, minX: -660, maxX: 425, name: 'North Bay Expressway' },
    { z: -295, width: 16, minX: -1260, maxX: 425, name: 'North Prawn & Sunshine Causeway' },
    { z: -165, width: 16, minX: -660, maxX: 1140, name: 'Fairway Cay & Paradise North Causeway' },
    { z: 78, width: 18, minX: -660, maxX: 425, name: 'Orchid Key Causeway' },
    { z: 222, width: 16, minX: -1260, maxX: 1140, name: 'Grand Trans-Solmar Mega-Causeway' },
    { z: 560, width: 18, minX: -660, maxX: 425, name: 'South Bay Causeway' },
    // Extra Crosstown Boulevards & Rim Loops on Core Islands
    { z: -700, width: 14, minX: -660, maxX: -187, name: 'North Rim Blvd' },
    { z: -700, width: 14, minX: 187, maxX: 425, name: 'Northgate Loop' },
    { z: -38, width: 14, minX: 187, maxX: 313, name: 'Meridian Crosstown St' },
    { z: 330, width: 14, minX: 187, maxX: 313, name: 'Palmetto Beach South Loop' },
    { z: 450, width: 14, minX: 187, maxX: 425, name: 'Ocean South Blvd' },
    { z: -38, width: 14, minX: -660, maxX: -187, name: 'Saffron Boulevard' },
    { z: 450, width: 14, minX: -660, maxX: -187, name: 'Airport / Marina Blvd' },
    // Paradise Island Cross Boulevards
    { z: -380, width: 14, minX: 775, maxX: 1120, name: 'Paradise North Loop' },
    { z: 380, width: 14, minX: 775, maxX: 1120, name: 'Paradise South Loop' },
    // West Industrial Peninsula Cross Boulevards
    { z: -475, width: 14, minX: -1220, maxX: -970, name: 'Refinery North Rd' },
    { z: -38, width: 14, minX: -1220, maxX: -970, name: 'Speedway Blvd' },
    { z: 475, width: 14, minX: -1220, maxX: -970, name: 'Megaport South Rd' },
    // North Bay Resort Keys Boulevards
    { z: -1010, width: 16, minX: -430, maxX: 1138, name: 'North Bay Promenade' },
    { z: -1220, width: 14, minX: -430, maxX: 430, name: 'Coral Keys Northern Pkwy' },
    // South Solmar Keys Boulevards
    { z: 1020, width: 16, minX: -1198, maxX: 1138, name: 'Overseas Keys Promenade' },
    { z: 1225, width: 14, minX: -410, maxX: 410, name: 'Southern Atoll Rim Rd' },
    // Outer islands
    { z: -760, width: 14, minX: 723, maxX: 1137, name: 'Trade Wind Loop' },
    { z: -1170, width: 14, minX: 723, maxX: 1137, name: 'Northern Lookout Loop' },
    { z: 770, width: 14, minX: 723, maxX: 1137, name: 'Lagoon Loop' },
    { z: 1170, width: 14, minX: 723, maxX: 1137, name: 'Reef Loop' },
    { z: 800, width: 14, minX: -1197, maxX: -723, name: 'Harvest Loop' },
    { z: 1170, width: 14, minX: -1197, maxX: -723, name: 'Millpond Loop' },
  ],
};

// 40 Iconic 1986 Solmar Landmarks across the massive 1.8km 6-Island Mega-Archipelago (strictly clear of roads!)
export const BUILDINGS = [
  // === EAST ISLAND CORE (28 EXISTING LANDMARKS PRESERVED 100%!) ===
  { id: 'ei-northpoint', x: 250, z: -355, w: 58, d: 44, h: 24, color: '#ffe6d8', trim: '#00e5ff', neon: '#ff4d94', sign: 'NORTHGATE MALL', deco: 'mall', district: 'Northgate' },
  { id: 'ei-vp-hotel', x: 250, z: -230, w: 44, d: 38, h: 28, color: '#d4f3ea', trim: '#ff6b9e', neon: '#00e5ff', sign: 'CORAL BAY RESORT', deco: 'tower', district: 'Lantern Point' },
  { id: 'ei-malibu', x: 250, z: -102, w: 46, d: 36, h: 20, color: '#ffe0ea', trim: '#ffb347', neon: '#ff2a85', sign: 'CLUB MERIDIAN', deco: 'malibu', district: 'Lantern Point' },
  { id: 'ei-washmall', x: 250, z: 20, w: 44, d: 36, h: 26, color: '#d8f5ec', trim: '#ff6b9e', neon: '#00e5ff', sign: 'FLAMINGO MALL', deco: 'tower', district: 'Flamingo Row' },
  { id: 'ei-oceanview', x: 250, z: 148, w: 44, d: 36, h: 28, color: '#fff3e4', trim: '#ff70a6', neon: '#ff2a85', sign: 'OCEAN VIEW', deco: 'oceanview', district: 'Palmetto Beach' },
  { id: 'ei-kenoffice', x: 250, z: 274, w: 42, d: 32, h: 18, color: '#ffe9c6', trim: '#22d3ee', neon: '#ffb347', sign: 'NIGHTJAR FM', deco: 'stepped', district: 'Palmetto Beach' },
  { id: 'ei-polepos', x: 225, z: 376, w: 36, d: 26, h: 15, color: '#f8d2eb', trim: '#ff2a85', neon: '#ff2a85', sign: 'VELVET ROOM', deco: 'club', district: 'Palmetto Beach' },
  { id: 'ei-ammunation', x: 278, z: 376, w: 34, d: 24, h: 13, color: '#e6dcc8', trim: '#ef4444', neon: '#ffd84d', sign: 'GULF OUTFITTERS', deco: 'commercial', district: 'Palmetto Beach' },
  { id: 'ei-bayhotel-n', x: 168, z: -230, w: 26, d: 34, h: 22, color: '#fce2ef', trim: '#00e5ff', neon: '#ff5fa2', sign: 'PALM PLAZA', deco: 'stepped', district: 'Lantern Point' },
  { id: 'ei-washpd', x: 168, z: 20, w: 28, d: 32, h: 20, color: '#edf5f0', trim: '#1c7c54', neon: '#22c55e', sign: 'SPD BEACH', deco: 'vcpd', district: 'Flamingo Row' },

  // === ORCHID KEY: MARLOW HOUSE & 4 WATERFRONT VILLAS ===
  { id: 'si-vercetti', x: 0, z: 38, w: 48, d: 30, h: 24, color: '#fff4eb', trim: '#ff94b8', neon: '#ffd84d', sign: 'MARLOW HOUSE', deco: 'mansion', district: 'Orchid Key' },
  { id: 'si-villa-nw', x: -58, z: 42, w: 24, d: 20, h: 12, color: '#ffdfd0', trim: '#d97757', neon: '#00f0ff', sign: 'ORCHID VILLA', deco: 'villa', district: 'Orchid Key' },
  { id: 'si-villa-ne', x: 58, z: 42, w: 24, d: 20, h: 12, color: '#d7f4ec', trim: '#d97757', neon: '#ff5fa2', sign: 'ORCHID VILLA', deco: 'villa', district: 'Orchid Key' },
  { id: 'si-villa-sw', x: -48, z: 112, w: 24, d: 20, h: 12, color: '#ffe8c8', trim: '#d97757', neon: '#ffb347', sign: 'ORCHID VILLA', deco: 'villa', district: 'Orchid Key' },
  { id: 'si-villa-se', x: 48, z: 112, w: 24, d: 20, h: 12, color: '#e2d9ff', trim: '#d97757', neon: '#00f0ff', sign: 'ORCHID VILLA', deco: 'villa', district: 'Orchid Key' },

  // === STUDIO CAY: LANTERNLIGHT FILM STUDIOS & MANSION ===
  { id: 'pi-studio', x: 0, z: -268, w: 42, d: 18, h: 14, color: '#f5d6c6', trim: '#ff4d94', neon: '#ffd84d', sign: 'LANTERNLIGHT FILMS', deco: 'commercial', district: 'Studio Cay' },
  { id: 'pi-mansion', x: -24, z: -324, w: 26, d: 18, h: 14, color: '#d9ccb8', trim: '#94a3b8', neon: '#c084fc', sign: 'MENDEZ MANSION', deco: 'villa', district: 'Studio Cay' },

  // === WEST ISLAND — BAYSHORE STRIP: DOWNTOWN, SAFFRON QUARTER, TAMARIND HEIGHTS, PORT SOLMAR ===
  { id: 'wi-vcpd', x: -250, z: -355, w: 44, d: 34, h: 28, color: '#edf5f0', trim: '#1c7c54', neon: '#22c55e', sign: 'SPD HQ', deco: 'vcpd', district: 'Downtown' },
  { id: 'wi-vcn', x: -250, z: -230, w: 40, d: 38, h: 66, color: '#45546a', trim: '#ff4d94', neon: '#ff4d94', sign: 'SBN TOWER', deco: 'skyscraper', district: 'Downtown' },
  { id: 'wi-banco', x: -250, z: -102, w: 42, d: 38, h: 56, color: '#4c5f76', trim: '#ffb347', neon: '#00e5ff', sign: 'BANCO MARISOL', deco: 'skyscraper', district: 'Saffron Quarter' },
  { id: 'wi-robina', x: -250, z: 20, w: 40, d: 32, h: 15, color: '#ffe4b5', trim: '#ef4444', neon: '#ffb347', sign: 'CAFE PALOMA', deco: 'commercial', district: 'Tamarind Heights' },
  { id: 'wi-cherry', x: -250, z: 148, w: 40, d: 32, h: 16, color: '#ffd9ec', trim: '#ff2a85', neon: '#ff5fa2', sign: 'FROSTY CONE', deco: 'commercial', district: 'Tamarind Heights' },
  { id: 'wi-viceport', x: -220, z: 295, w: 50, d: 40, h: 20, color: '#64748b', trim: '#f59e0b', neon: '#38bdf8', sign: 'PORT SOLMAR', deco: 'warehouse', district: 'Port Solmar' },

  // === WEST ISLAND — MAINLAND WEST: GULFSTREAM STADIUM, BLUEBIRD CABS, PRESS HOUSE, GULFSIDE MOTORS, HALLORAN INT'L ===
  { id: 'wi-stadium', x: -362, z: -355, w: 66, d: 56, h: 32, color: '#e2e8f0', trim: '#0284c7', neon: '#00f0ff', sign: 'GULFSTREAM STADIUM', deco: 'stadium', district: 'Downtown' },
  { id: 'wi-kaufman', x: -362, z: -102, w: 46, d: 36, h: 16, color: '#fef08a', trim: '#0f172a', neon: '#facc15', sign: 'BLUEBIRD CABS', deco: 'commercial', district: 'Saffron Quarter' },
  { id: 'wi-printworks', x: -362, z: 20, w: 46, d: 34, h: 20, color: '#d8b4a0', trim: '#38bdf8', neon: '#ff4d94', sign: 'PRESS HOUSE', deco: 'warehouse', district: 'Tamarind Heights' },
  { id: 'wi-sunshine', x: -362, z: 148, w: 50, d: 38, h: 18, color: '#fce7f3', trim: '#00f0ff', neon: '#ff2a85', sign: 'GULFSIDE MOTORS', deco: 'showroom', district: 'Tamarind Heights' },
  { id: 'wi-airport', x: -362, z: 278, w: 58, d: 32, h: 22, color: '#e2e8f0', trim: '#0ea5e9', neon: '#00f0ff', sign: 'HALLORAN INTL', deco: 'airport', district: "Halloran Int'l Airport" },

  // === 12 NEW ICONIC MEGA-ARCHIPELAGO DISTRICT LANDMARKS ===
  { id: 'ei-bayshore-tower', x: 250, z: -490, w: 46, d: 38, h: 42, color: '#dff5ff', trim: '#ff4d94', neon: '#00f0ff', sign: 'BAYSHORE TOWER', deco: 'skyscraper', district: 'North Lantern Point' },
  { id: 'ei-north-resort', x: 250, z: -630, w: 52, d: 40, h: 32, color: '#ffe8d8', trim: '#ffb347', neon: '#ff2a85', sign: 'SUNSET PALMS RESORT', deco: 'tower', district: 'North Lantern Point' },
  { id: 'ei-collins-hotel', x: 360, z: -490, w: 38, d: 36, h: 30, color: '#fce2ef', trim: '#00e5ff', neon: '#ff6ec7', sign: 'CORMORANT GRAND', deco: 'stepped', district: 'North Lantern Point' },
  { id: 'ei-south-marina', x: 250, z: 505, w: 46, d: 34, h: 22, color: '#d8f5ec', trim: '#ff2a85', neon: '#00f0ff', sign: 'SOUTH MARINA CLUB', deco: 'club', district: 'South Marina' },
  { id: 'ei-cape-hotel', x: 250, z: 625, w: 44, d: 34, h: 26, color: '#fff3e4', trim: '#ff70a6', neon: '#ffb347', sign: 'CAPE SOLMAR HOTEL', deco: 'oceanview', district: 'South Marina' },
  { id: 'kv-resort', x: 0, z: 525, w: 48, d: 30, h: 18, color: '#fff4eb', trim: '#00e5ff', neon: '#ffd84d', sign: 'KEY SOLMAR RESORT', deco: 'mansion', district: 'Key Solmar Island' },
  { id: 'wi-fin-tower1', x: -250, z: -490, w: 44, d: 40, h: 78, color: '#3b4d63', trim: '#00f0ff', neon: '#00f0ff', sign: 'SOLMAR FINANCIAL', deco: 'skyscraper', district: 'Financial District' },
  { id: 'wi-fin-tower2', x: -250, z: -630, w: 44, d: 40, h: 88, color: '#334155', trim: '#ff2a85', neon: '#ff4d94', sign: 'SOLMAR APEX TOWER', deco: 'skyscraper', district: 'Financial District' },
  { id: 'wi-west-mall', x: -382, z: -490, w: 52, d: 40, h: 28, color: '#f1e4dc', trim: '#ff2a85', neon: '#00f0ff', sign: 'DOWNTOWN PLAZA', deco: 'mall', district: 'Financial District' },
  { id: 'wi-baxter-hq', x: -540, z: 365, w: 56, d: 36, h: 20, color: '#55624e', trim: '#facc15', neon: '#facc15', sign: 'FORT CALDER HQ', deco: 'vcpd', district: 'Fort Calder Air Base' },
  { id: 'wi-baxter-hangar', x: -540, z: 505, w: 62, d: 42, h: 22, color: '#64748b', trim: '#f59e0b', neon: '#38bdf8', sign: 'BAXTER HANGAR 86', deco: 'warehouse', district: 'Fort Calder Air Base' },
  { id: 'wi-west-tower', x: -540, z: -230, w: 46, d: 38, h: 52, color: '#4c5f76', trim: '#ffb347', neon: '#ff2a85', sign: 'TAMARIND SKY TOWER', deco: 'skyscraper', district: 'Saffron Quarter' },

  // === 16 BRAND-NEW 3.2KM MEGA-ARCHIPELAGO LANDMARKS ACROSS ALL 4 EXPANSION ISLANDS! ===
  // Paradise Island (East Atlantic Resort Key)
  { id: 'pk-grand-casino', x: 865, z: -275, w: 56, d: 42, h: 48, color: '#ffe6f2', trim: '#ffd84d', neon: '#ff2a85', sign: 'SOLMAR GRAND CASINO', deco: 'mall', district: 'Paradise Casino Strip' },
  { id: 'pk-paradise-resort', x: 865, z: 20, w: 52, d: 40, h: 36, color: '#d8f5ec', trim: '#00f0ff', neon: '#00f0ff', sign: 'PARADISE RESORT', deco: 'tower', district: 'Paradise Island' },
  { id: 'pk-dolphin-club', x: 865, z: 300, w: 46, d: 34, h: 20, color: '#fff3e4', trim: '#ff5fa2', neon: '#ffb347', sign: 'DOLPHIN BEACH CLUB', deco: 'club', district: 'Paradise Island' },
  { id: 'pk-palm-tower', x: 1030, z: -20, w: 44, d: 38, h: 58, color: '#e0f2fe', trim: '#ff4d94', neon: '#00f0ff', sign: 'GOLDEN PALM TOWER', deco: 'skyscraper', district: 'Paradise Island' },
  // West Industrial Peninsula
  { id: 'wi-west-pd', x: -1095, z: -390, w: 46, d: 34, h: 24, color: '#edf5f0', trim: '#1c7c54', neon: '#22c55e', sign: 'WESTSIDE SPD', deco: 'vcpd', district: 'Solmar Oil Refinery' },
  { id: 'wi-refinery', x: -1095, z: -175, w: 58, d: 42, h: 28, color: '#64748b', trim: '#f59e0b', neon: '#facc15', sign: 'SOLMAR OIL REFINERY', deco: 'warehouse', district: 'Solmar Oil Refinery' },
  { id: 'wi-speedway', x: -1095, z: 85, w: 68, d: 56, h: 26, color: '#e2e8f0', trim: '#ff2a85', neon: '#00f0ff', sign: 'SUNSHINE SPEEDWAY', deco: 'stadium', district: 'Sunshine Motorway' },
  { id: 'wi-megaport', x: -1095, z: 350, w: 60, d: 44, h: 24, color: '#526071', trim: '#38bdf8', neon: '#f59e0b', sign: 'WESTSIDE MEGAPORT', deco: 'warehouse', district: 'Westside Megaport' },
  // North Bay Resort Keys
  { id: 'nb-royal-casino', x: 140, z: -1115, w: 54, d: 42, h: 64, color: '#fce7f3', trim: '#ffd84d', neon: '#ff2a85', sign: 'ROYAL SOLMAR CASINO', deco: 'skyscraper', district: 'North Bay Resort Keys' },
  { id: 'nb-sunset-dome', x: -155, z: -1115, w: 64, d: 52, h: 32, color: '#e2e8f0', trim: '#00f0ff', neon: '#c084fc', sign: 'SUNSET ARENA', deco: 'stadium', district: 'Sunset Arena District' },
  { id: 'nb-marina-hotel', x: 395, z: -1115, w: 44, d: 36, h: 30, color: '#fff3e4', trim: '#ff70a6', neon: '#00f0ff', sign: 'NORTH BAY MARINA', deco: 'oceanview', district: 'North Bay Marina' },
  { id: 'nb-bay-plaza', x: -395, z: -1115, w: 44, d: 36, h: 26, color: '#d8f5ec', trim: '#ffb347', neon: '#ff4d94', sign: 'CORAL KEYS PLAZA', deco: 'mall', district: 'Sunset Arena District' },
  // South Solmar Keys
  { id: 'sk-smuggler-hangar', x: 145, z: 1120, w: 56, d: 38, h: 20, color: '#d8cbb8', trim: '#0ea5e9', neon: '#00f0ff', sign: 'SMUGGLER COVE HANGAR', deco: 'airport', district: 'South Solmar Keys' },
  { id: 'sk-naval-hq', x: -155, z: 1120, w: 52, d: 38, h: 24, color: '#55624e', trim: '#facc15', neon: '#facc15', sign: 'SOLMAR KEYS NAVAL HQ', deco: 'vcpd', district: 'Solmar Keys Naval Atoll' },
  { id: 'sk-tropicana', x: 385, z: 1120, w: 42, d: 36, h: 28, color: '#ffe6d8', trim: '#ff5fa2', neon: '#ffd84d', sign: 'PAPAYA PALMS', deco: 'oceanview', district: 'Tropicana Keys' },
  { id: 'sk-coral-tower', x: -385, z: 1120, w: 42, d: 36, h: 42, color: '#3b4d63', trim: '#00f0ff', neon: '#ff2a85', sign: 'SOUTH KEYS TOWER', deco: 'skyscraper', district: 'Solmar Keys Naval Atoll' },
];

// 26 Iconic 1986 Solmar Vehicles (Cars, RZ-6 Bikes, SPD Cruiser, Fort Calder Bulwark Tank, 4 Flyable Mavericks, AND 4 WATER-SPAWNED Boats!)
export const INITIAL_VEHICLES = [
  // Ocean View Hotel Curb Spawns (Coastline, White Regent, RZ-6!)
  { id: 'car-1', model: 'oceanic', name: 'Coastline', color: '#22c1c3', neon: '#ff2a85', x: 298.5, z: 142, yaw: 0 },
  { id: 'car-2', model: 'admiral', name: 'Regent', color: '#f8fafc', neon: '#00f0ff', x: 298.5, z: 156, yaw: 0 },
  { id: 'car-3', model: 'pcj600', name: 'RZ-6', color: '#ff2a85', neon: '#00f0ff', x: 296.5, z: 128, yaw: 0 },
  // Lantern Point / Club Meridian / Northgate Mall
  { id: 'car-4', model: 'infernus', name: 'Vulcano', color: '#f8fafc', neon: '#00f0ff', x: 298.5, z: -102, yaw: 0 },
  { id: 'car-5', model: 'stinger', name: 'Mistral', color: '#ff3b7f', neon: '#ffb347', x: 311, z: -345, yaw: Math.PI },
  // Palmetto Beach / K. Nightjar & Velvet Room
  { id: 'car-6', model: 'cheetah', name: 'Falcata', color: '#dc2626', neon: '#ffb347', x: 298.5, z: 274, yaw: 0 },
  { id: 'car-7', model: 'taxi', name: 'Bluebird Cab', color: '#facc15', neon: '#ffb347', x: 201, z: 274, yaw: Math.PI },
  { id: 'car-8', model: 'pcj600', name: 'RZ-6', color: '#00e5ff', neon: '#ff2a85', x: 298.5, z: 360, yaw: Math.PI },
  // Orchid Key — Marlow House Grand Driveway
  { id: 'car-9', model: 'infernus', name: 'Vulcano', color: '#fde047', neon: '#ff2a85', x: -16, z: 62, yaw: Math.PI / 2 },
  { id: 'car-10', model: 'cheetah', name: 'Falcata', color: '#f8fafc', neon: '#00f0ff', x: 16, z: 62, yaw: -Math.PI / 2 },
  // West Island — Downtown, Saffron Quarter, Gulfside Motors & Airport
  { id: 'car-11', model: 'admiral', name: 'Regent', color: '#1e3a5f', neon: '#00f0ff', x: -201, z: -230, yaw: 0 },
  { id: 'car-12', model: 'taxi', name: 'Bluebird Cab', color: '#facc15', neon: '#facc15', x: -311, z: -102, yaw: 0 },
  { id: 'car-13', model: 'stinger', name: 'Mistral', color: '#00d9ff', neon: '#ff2a85', x: -311, z: 148, yaw: 0 },
  { id: 'car-14', model: 'cheetah', name: 'Falcata', color: '#a855f7', neon: '#00f0ff', x: -311, z: 278, yaw: Math.PI },
  // 3 Flyable Core Heron Helicopters!
  { id: 'heli-1', model: 'maverick', name: 'Marlow Heron', color: '#f8fafc', neon: '#ff2a85', x: 34, z: 18, yaw: Math.PI },
  { id: 'heli-2', model: 'maverick', name: 'Solmar News Heron', color: '#0ea5e9', neon: '#00f0ff', x: -340, z: 332, yaw: Math.PI / 2 },
  { id: 'heli-3', model: 'maverick', name: 'Downtown Heron', color: '#ff2a85', neon: '#ffd84d', x: -305, z: -355, yaw: 0 },
  // 3 Core WATER-SPAWNED Offshore Speedboats floating in Turquoise Solmar Bay (NEVER on land!)
  { id: 'boat-1', model: 'squalo', name: 'Marlin Speedboat', color: '#ff2a85', neon: '#00f0ff', x: 96, z: 256, yaw: -Math.PI / 2 },
  { id: 'boat-2', model: 'squalo', name: 'Orchid Marlin', color: '#00e5ff', neon: '#ff2a85', x: 0, z: 158, yaw: Math.PI },
  { id: 'boat-3', model: 'squalo', name: 'Port Solmar Speeder', color: '#fde047', neon: '#00f0ff', x: -102, z: 285, yaw: Math.PI / 2 },
  // 6 NEW Mega-Archipelago Vehicles (SPD Cruiser, North Lantern Point Vulcano, Financial Falcata, Fort Calder Bulwark Tank + Chopper, Key Solmar Marlin!)
  { id: 'car-15', model: 'vcpd', name: 'SPD Cruiser', color: '#f8fafc', neon: '#00f0ff', x: 186, z: 20, yaw: 0 },
  { id: 'car-16', model: 'infernus', name: 'Vulcano', color: '#ff2a85', neon: '#00f0ff', x: 298.5, z: -490, yaw: 0 },
  { id: 'car-17', model: 'cheetah', name: 'Falcata', color: '#facc15', neon: '#ff2a85', x: -311, z: -490, yaw: 0 },
  { id: 'tank-baxter', model: 'rhino', name: 'Fort Calder Bulwark', color: '#4b5a36', neon: '#facc15', x: -540, z: 425, yaw: Math.PI / 2 },
  { id: 'heli-4', model: 'maverick', name: 'Baxter Military Chopper', color: '#3f4f2f', neon: '#facc15', x: -600, z: 510, yaw: 0 },
  { id: 'boat-4', model: 'squalo', name: 'Key Solmar Marlin', color: '#00f0ff', neon: '#ff2a85', x: 0, z: 645, yaw: Math.PI },
  // 10 BRAND-NEW Vehicles across Paradise Island, West Industrial, North Bay Keys & South Solmar Keys!
  { id: 'car-18', model: 'infernus', name: 'Paradise Vulcano', color: '#ff2a85', neon: '#00f0ff', x: 944, z: -275, yaw: 0 },
  { id: 'car-19', model: 'cheetah', name: 'Lagoon Falcata', color: '#00f0ff', neon: '#ff2a85', x: 792, z: 20, yaw: 0 },
  { id: 'car-20', model: 'stinger', name: 'Speedway Mistral', color: '#facc15', neon: '#ff2a85', x: -1202, z: 85, yaw: 0 },
  { id: 'car-21', model: 'vcpd', name: 'Westside SPD', color: '#f8fafc', neon: '#00f0ff', x: -988, z: -390, yaw: 0 },
  { id: 'car-22', model: 'pcj600', name: 'Refinery RZ-6', color: '#22c55e', neon: '#facc15', x: -988, z: 350, yaw: Math.PI },
  { id: 'car-23', model: 'infernus', name: 'Royal Casino Vulcano', color: '#f8fafc', neon: '#ffd84d', x: 305, z: -1010, yaw: -Math.PI / 2 },
  { id: 'heli-5', model: 'maverick', name: 'North Bay Heron', color: '#c084fc', neon: '#00f0ff', x: 0, z: -1010, yaw: 0 },
  { id: 'car-24', model: 'cheetah', name: 'Overseas Falcata', color: '#ef4444', neon: '#ffd84d', x: 305, z: 1020, yaw: -Math.PI / 2 },
  { id: 'heli-6', model: 'maverick', name: 'Solmar Keys Naval Heli', color: '#3f4f2f', neon: '#00f0ff', x: 0, z: 1020, yaw: Math.PI },
  { id: 'plane-1', model: 'skimmer', name: 'Halloran Pelican Seaplane', color: '#f8fafc', neon: '#ff2a85', x: -345, z: 365, yaw: Math.PI / 2 },
  { id: 'boat-5', model: 'squalo', name: 'Sunny Lagoon Marlin', color: '#ff5fa2', neon: '#ffd84d', x: 605, z: 40, yaw: 0 },
  { id: 'boat-6', model: 'squalo', name: 'South Keys Offshore', color: '#22d3ee', neon: '#ff2a85', x: 0, z: 920, yaw: Math.PI },
  // 16 Additional Enterable Parked Vehicles across Ocean Drive, Meridian, Orchid, Downtown, Tamarind Heights, Mt. Solmar Highlands, Paradise, Stunt Park & North Bay Keys!
  { id: 'car-ocean-bike', model: 'pcj600', name: 'Ocean Drive RZ-6', color: '#ff2a85', neon: '#00f0ff', x: 298.5, z: 185, yaw: 0 },
  { id: 'car-ocean-deluxo', model: 'deluxo', name: 'Palmetto Beach Argento', color: '#cbd5e1', neon: '#ff2a85', x: 311, z: 215, yaw: Math.PI },
  { id: 'car-wash-banshee', model: 'banshee', name: 'Flamingo Corsario', color: '#00d9ff', neon: '#ff2a85', x: 201, z: -32, yaw: 0 },
  { id: 'car-malibu-infernus', model: 'infernus', name: 'Club Meridian Vulcano', color: '#f8fafc', neon: '#ff2a85', x: 201, z: -120, yaw: 0 },
  { id: 'car-vp-cheetah', model: 'cheetah', name: 'Lantern Point Falcata', color: '#dc2626', neon: '#ffd84d', x: 298.5, z: -245, yaw: 0 },
  { id: 'car-starfish-banshee', model: 'banshee', name: 'Orchid Corsario', color: '#f8fafc', neon: '#00f0ff', x: -24, z: 92, yaw: Math.PI / 2 },
  { id: 'car-dt-pcj', model: 'pcj600', name: 'Downtown RZ-6', color: '#fde047', neon: '#00f0ff', x: -311, z: -365, yaw: Math.PI },
  { id: 'car-dt-taxi', model: 'taxi', name: 'Downtown Bluebird Cab', color: '#facc15', neon: '#ffb347', x: -201, z: -355, yaw: 0 },
  { id: 'car-havana-admiral', model: 'admiral', name: 'Tamarind Heights Regent', color: '#fde68a', neon: '#ffb347', x: -201, z: 135, yaw: 0 },
  { id: 'car-airport-cheetah', model: 'cheetah', name: 'Halloran Falcata', color: '#38bdf8', neon: '#ff2a85', x: -338, z: 318, yaw: Math.PI / 2 },
  { id: 'car-mtvice-base-bike', model: 'pcj600', name: 'Mt. Solmar Trail RZ-6', color: '#22c55e', neon: '#00f0ff', x: -444, z: -782, y: getTerrainHeight(-444, -782), yaw: Math.PI },
  { id: 'car-mtvice-summit-cheetah', model: 'cheetah', name: 'Mt. Solmar Summit Falcata', color: '#ff2a85', neon: '#ffd84d', x: -435, z: -1125, y: getTerrainHeight(-435, -1125), yaw: -Math.PI / 4 },
  { id: 'car-mtvice-summit-bike', model: 'pcj600', name: 'Mt. Solmar Summit RZ-6', color: '#00f0ff', neon: '#ff2a85', x: -464, z: -1125, y: getTerrainHeight(-464, -1125), yaw: Math.PI / 4 },
  { id: 'car-paradise-infernus', model: 'infernus', name: 'Paradise Strip Vulcano', color: '#fde047', neon: '#ff2a85', x: 944, z: -195, yaw: 0 },
  { id: 'car-stunt-pcj', model: 'pcj600', name: 'Stunt Park RZ-6', color: '#ff2a85', neon: '#ffd84d', x: 30, z: -1060, yaw: Math.PI / 2 },
  { id: 'car-northkeys-deluxo', model: 'deluxo', name: 'North Bay Argento', color: '#e2e8f0', neon: '#00f0ff', x: -18, z: -1024, yaw: Math.PI / 2 },
  // 5 Brand-New Distinct 1986 Vehicle Models (Brawler Turbo V8, Halcyon Targa, Prospector 4x4, Kestrel Attack Chopper & Puffin Prop Plane!)
  { id: 'car-sabre-1', model: 'sabre', name: 'Brawler Turbo V8', color: '#dc2626', neon: '#ffd84d', x: 298.5, z: 36, yaw: 0 },
  { id: 'car-comet-1', model: 'comet', name: 'Halcyon Targa 86', color: '#facc15', neon: '#00f0ff', x: 298.5, z: -206, yaw: 0 },
  { id: 'car-rancher-1', model: 'rancher', name: 'Solmar Prospector 4x4', color: '#2d6a4f', neon: '#ffd84d', x: -468, z: -760, yaw: Math.PI },
  { id: 'heli-hunter-1', model: 'hunter', name: 'Fort Calder Kestrel', color: '#3f4f36', neon: '#ef4444', x: -524, z: 531, yaw: 0 },
  { id: 'plane-dodo-1', model: 'dodo', name: 'Halloran Solmar Puffin', color: '#f8fafc', neon: '#ff2a85', x: -395, z: 365, yaw: Math.PI / 2 },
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
  // 5 NEW Expanded 1.8km District Pickups (Fort Calder, Key Solmar, Financial District, North Lantern Point, South Marina)
  { id: 'pk-arm-3', type: 'armor', x: -526, z: 412, active: true },
  { id: 'pk-med-4', type: 'health', x: 0, z: 548, active: true },
  { id: 'pk-cash-5', type: 'cash', x: -216, z: -490, active: true },
  { id: 'pk-cash-6', type: 'cash', x: 288, z: -490, active: true },
  { id: 'pk-med-5', type: 'health', x: 288, z: 505, active: true },
  // Iconic 1986 Solmar Spinning Golden Police Bribe Stars (-1 Wanted Star!)
  { id: 'pk-bribe-1', type: 'bribe', x: 274, z: 222, active: true },
  { id: 'pk-bribe-2', type: 'bribe', x: 192, z: -60, active: true },
  { id: 'pk-bribe-3', type: 'bribe', x: -182, z: -165, active: true },
  { id: 'pk-bribe-4', type: 'bribe', x: 0, z: 108, active: true },
  { id: 'pk-bribe-5', type: 'bribe', x: -320, z: 260, active: true },
  { id: 'pk-bribe-6', type: 'bribe', x: 320, z: -420, active: true },
  // Iconic 1986 Solmar Spinning Neon Shirt Wardrobe Pickups (Instant In-Game Outfit Swap!)
  { id: 'pk-outfit-1', type: 'outfit', x: 278, z: 152, active: true },
  { id: 'pk-outfit-2', type: 'outfit', x: 284, z: -92, active: true },
  { id: 'pk-outfit-3', type: 'outfit', x: 18, z: 68, active: true },
  { id: 'pk-outfit-4', type: 'outfit', x: -216, z: -248, active: true },
  // Something to pick up at the named places (cityPlaces.js); cash stays rare so money is still earned
  ...[
    ['windfarm', 'health', 813, -845], ['telescope', 'armor', 1050, -895], ['camp', 'health', 848, -1072], ['fair', 'cash', 902, 865],
    ['boardwalk', 'health', 1049, 956], ['stilts', 'health', 843, 1103], ['waterpark', 'armor', 1048, 1088], ['farm', 'health', -1125, 929],
    ['millpond', 'armor', -1035, 1065], ['orchard', 'cash', -915, 1115], ['market', 'health', 833, -31], ['palmhouse', 'health', 876, -16],
    ['drivein', 'cash', 362, -984], ['skatepark', 'health', 456, 310], ['slides', 'health', 467, 92], ['containers', 'armor', -941, -167],
    ['courts', 'health', -703, -570], ['koi', 'health', -452, 1102], ['bandshell', 'armor', 366, -1066],
  ].map(([place, type, x, z]) => ({ id: `pk-${place}`, type, x, z, active: true })),
];

export const POLICE_PATROL_SPAWNS = [
  { id: 'vcpd-1', kind: 'cruiser', x: 305, z: 20, yaw: 0 },
  { id: 'vcpd-2', kind: 'cruiser', x: -195, z: -260, yaw: 0 },
  { id: 'vcpd-3', kind: 'officer', x: 286, z: 242, yaw: 0 },
  { id: 'vcpd-4', kind: 'swat', x: -195, z: 80, yaw: Math.PI },
  { id: 'vcpd-5', kind: 'cruiser', x: 305, z: -560, yaw: -Math.PI / 2 },
  { id: 'vcpd-6', kind: 'cruiser', x: -305, z: 560, yaw: Math.PI / 2 },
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
  'vcpd-5': [
    { x: 305, z: -560 },
    { x: 0, z: -560 },
    { x: -305, z: -560 },
    { x: -305, z: -295 },
    { x: 0, z: -295 },
    { x: 305, z: -295 },
  ],
  'vcpd-6': [
    { x: -305, z: 560 },
    { x: 0, z: 560 },
    { x: 305, z: 560 },
    { x: 305, z: 222 },
    { x: 0, z: 222 },
    { x: -305, z: 222 },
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
  { x: 288, y: 0, z: 148, yaw: Math.PI / 2 }, // Right outside Ocean View Hotel! (bandit-free)
  { x: 332, y: 0, z: 148, yaw: -Math.PI / 2 }, // Lummus Park Palmetto Beach Boardwalk
  { x: 288, y: 0, z: 20, yaw: Math.PI / 2 }, // Washington Mall Front Plaza
  { x: 344, y: 0, z: -10, yaw: -Math.PI / 2 }, // Solmar Beach Palm Promenade
  { x: 288, y: 0, z: -230, yaw: Math.PI / 2 }, // Coral Bay Resort Entrance
  { x: 168, y: 0, z: -280, yaw: Math.PI / 2 }, // Lantern Point Bayfront Plaza
  { x: 288, y: 0, z: 415, yaw: Math.PI / 2 }, // Palmetto Beach South Marina
  { x: 0, y: 0, z: 548, yaw: 0 }, // Key Solmar Island Tropical Plaza
  { x: -322, y: 0, z: -230, yaw: Math.PI / 2 }, // Downtown Civic Center Plaza
  { x: 1130, y: 0, z: 0, yaw: -Math.PI / 2 }, // Paradise Beach Boardwalk
];

// Deterministic 1986 Art Deco Block Filler Generator (115+ Dense Solmar Condos, Hotels, Towers & Storefronts)
// Synchronized 1:1 between client & server; strictly filtered against water, roads, landmarks, spawns, ramps & missions!
// Every house in the city, worked out once by scripts/buildCity.mjs (it takes seconds, so not in the browser)
export const CITY_FILLER_BUILDINGS = CITY_HOUSES.map(([id, x, z, w, d, h, color, neon, style, face]) => ({ id, x, z, w, d, h, color, neon, style, ...(face && { face }) }))
  .filter((b) => !blocksArrival(BUILDINGS, b.x, b.z, b.w / 2, b.d / 2)); // no house hides a landmark's front door

// (a tower is several boxes: its crown, helipad and terraces are solid at the heights they are drawn)
export const BUILDING_AABBS = [...BUILDINGS, ...CITY_FILLER_BUILDINGS].flatMap((b, i) => (i >= BUILDINGS.length && isTower(b) ? towerBoxes(b) : {
  id: b.id,
  minX: b.x - b.w / 2,
  maxX: b.x + b.w / 2,
  minZ: b.z - b.d / 2,
  maxZ: b.z + b.d / 2,
  maxY: b.h,
})).concat(PLACE_AABBS);

const afloat = [
  ['jetski', 509, -20], ['jetski', 1250, 148], ['jetski', 145, 127], ['jetski', 645, 1068], ['jetski', 646, -880],
  ['trawler', -752, 330], ['trawler', 1243, 960], ['trawler', -645, 960],
].map(([model, x, z], i) => ({ id: `boat-new-${i + 1}`, model, name: VEHICLE_SPECS[model].name, color: VEHICLE_SPECS[model].color, neon: VEHICLE_SPECS[model].neon, x, z, yaw: 0 }));

// Cars left at the named places, each one fitting where it stands
const atPlaces = [
  ['windfarm', 'van', 863, -818, 0], ['telescope', 'wagon', 1012, -821, 0], ['camp', 'camper', 864, -1076, 1.5708],
  ['lookout', 'buggy', 1052, -1046, 0], ['fair', 'icecream', 815, 965, 1.5708], ['stilts', 'pickup', 773, 1102, 0],
  ['waterpark', 'bus', 1012, 1135, 1.5708], ['farm', 'pickup', -1085, 919, 1.5708], ['farm2', 'rancher', -1048, 920, 0],
  ['sunflowers', 'buggy', -912, 988, 0], ['millpond', 'wagon', -1145, 1125, 0], ['orchard', 'boxtruck', -784, 1077, 0],
  ['market', 'van', 840, -14, 1.5708], ['drivein', 'hotrod', 338, -962, 3.1416], ['skatepark', 'scooter', 466, 326, 0],
  ['containers', 'boxtruck', -922, -156, 0], ['courts', 'chopper', -684, -550, 0], ['clock', 'scooter', -707, 10, 0],
  ['kart', 'buggy', 420, 1141, 1.5708], ['bandshell', 'limo', 369, -1041, 1.5708],
].map(([place, model, x, z, yaw]) => ({ id: `car-${place}`, model, name: VEHICLE_SPECS[model].name, color: VEHICLE_SPECS[model].color, neon: VEHICLE_SPECS[model].neon, x, z, yaw }));

INITIAL_VEHICLES.push(...atPlaces, ...PARKED_VEHICLES.map(([model, x, z, yaw, color], i) => ({ id: `park-${i + 1}`, model, name: VEHICLE_SPECS[model].name, color, neon: VEHICLE_SPECS[model].neon, x, z, yaw })), ...afloat);

function generateFenceAabbs() {
  const fences = [
    // Fort Calder Air Base 6 Perimeter Steel Fences (North Entrance Gate x: -551..-529, z: 341 open)
    { id: 'fence-baxter-nw', minX: -605.5, maxX: -551.0, minZ: 340.5, maxZ: 341.5, maxY: 3.3 },
    { id: 'fence-baxter-ne', minX: -529.0, maxX: -474.5, minZ: 340.5, maxZ: 341.5, maxY: 3.3 },
    { id: 'fence-baxter-s', minX: -606.5, maxX: -473.5, minZ: 548.5, maxZ: 549.5, maxY: 3.3 },
    { id: 'fence-baxter-w', minX: -606.5, maxX: -605.5, minZ: 341.0, maxZ: 549.0, maxY: 3.3 },
    { id: 'fence-baxter-e1', minX: -474.5, maxX: -473.5, minZ: 341.0, maxZ: 443.0, maxY: 3.3 },
    { id: 'fence-baxter-e2', minX: -474.5, maxX: -473.5, minZ: 463.0, maxZ: 549.0, maxY: 3.3 },
    // Fairway Cay Connector Bridge Railings
    { id: 'rail-leaf-w', minX: -16.2, maxX: -15.2, minZ: -145, maxZ: -112, maxY: 1.4 },
    { id: 'rail-leaf-e', minX: 15.2, maxX: 16.2, minZ: -145, maxZ: -112, maxY: 1.4 },
  ];

  for (const br of BRIDGES) {
    const spans = BRIDGE_SPANS[br.id] || [[-150, 150]];
    const halfW = br.width / 2;
    spans.forEach(([s0, s1], idx) => {
      for (const side of [-1, 1]) {
        const sideTag = br.orientation === 'vertical' ? (side < 0 ? 'w' : 'e') : (side < 0 ? 'n' : 's');
        const id = `rail-${br.id}-${idx}-${sideTag}`;
        if (br.orientation === 'vertical') {
          const rx = br.x + side * (halfW + 0.18);
          fences.push({
            id,
            minX: rx - 0.42,
            maxX: rx + 0.42,
            minZ: s0,
            maxZ: s1,
            maxY: 1.5,
          });
        } else {
          const rz = br.z + side * (halfW + 0.18);
          fences.push({
            id,
            minX: s0,
            maxX: s1,
            minZ: rz - 0.42,
            maxZ: rz + 0.42,
            maxY: 1.5,
          });
        }
      }
    });
  }

  return fences;
}

export const FENCE_AABBS = [...generateFenceAabbs(), ...landmarkPosts(BUILDINGS)];
