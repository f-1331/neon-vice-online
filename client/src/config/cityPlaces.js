import { BEACH_SOLIDS } from './beachLayout.js';

// Named places to visit. The kind decides both the 3D scene (CityPlaces.js) and what you bump into (SOLIDS).
export const CITY_PLACES = [
  // Windward Key
  { id: 'windfarm', name: 'Windward Wind Farm', kind: 'windfarm', x: 840, z: -885, w: 180, d: 210 },
  { id: 'telescope', name: 'Skywatch Observatory', kind: 'telescope', x: 1040, z: -885, w: 140, d: 200 },
  { id: 'camp', name: 'Pine Camp', kind: 'camp', x: 840, z: -1090, w: 180, d: 124 },
  { id: 'lookout', name: 'Northern Lookout', kind: 'lookout', x: 1040, z: -1090, w: 140, d: 124 },
  // Mangrove Cay
  { id: 'fair', name: 'Starwheel Fair', kind: 'fair', x: 840, z: 895, w: 180, d: 210 },
  { id: 'boardwalk', name: 'Mangrove Boardwalk', kind: 'boardwalk', x: 1040, z: 895, w: 140, d: 210 },
  { id: 'stilts', name: 'Stilt Village', kind: 'stilts', x: 840, z: 1095, w: 180, d: 116 },
  { id: 'waterpark', name: 'Reef Water Park', kind: 'waterpark', x: 1040, z: 1095, w: 140, d: 116 },
  // Harvest Island
  { id: 'farm', name: 'Red Barn Farm', kind: 'farm', x: -1085, z: 909, w: 170, d: 180 },
  { id: 'sunflowers', name: 'Sunflower Fields', kind: 'sunflowers', x: -855, z: 909, w: 210, d: 180 },
  { id: 'millpond', name: 'Millpond', kind: 'millpond', x: -1085, z: 1095, w: 170, d: 116 },
  { id: 'orchard', name: 'Citrus Orchard', kind: 'orchard', x: -855, z: 1095, w: 210, d: 116 },
  // Older islands
  { id: 'market', name: 'Lagoon Market', kind: 'market', x: 832, z: -34, w: 56, d: 52 },
  { id: 'palmhouse', name: 'Palm House Garden', kind: 'palmhouse', x: 896, z: -34, w: 56, d: 52 },
  { id: 'drivein', name: 'Sundown Drive-In', kind: 'drivein', x: 346, z: -970, w: 48, d: 48 },
  { id: 'skatepark', name: 'Slipway Skatepark', kind: 'skatepark', x: 456, z: 310, w: 44, d: 44 },
  { id: 'slides', name: 'Flamingo Slides', kind: 'slides', x: 464, z: 70, w: 52, d: 52 },
  { id: 'containers', name: 'Container Row', kind: 'containers', x: -934, z: -162, w: 52, d: 56 },
  { id: 'solar', name: 'Saltbox Solar Field', kind: 'solar', x: -1326, z: -98, w: 44, d: 48 },
  { id: 'courts', name: 'Court Nine', kind: 'courts', x: -704, z: -570, w: 56, d: 56 },
  { id: 'clock', name: 'Clocktower Square', kind: 'clock', x: -718, z: -2, w: 34, d: 34 },
  { id: 'koi', name: 'Koi Water Garden', kind: 'koi', x: -444, z: 1118, w: 52, d: 56 },
  { id: 'kart', name: 'Tropicana Kart Track', kind: 'kart', x: 440, z: 1118, w: 54, d: 56 },
  { id: 'bandshell', name: 'Bandshell Lawn', kind: 'bandshell', x: 352, z: -1058, w: 56, d: 56 },
];

const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

export const TURBINES = [[-55, -70], [20, -80], [70, -30], [-60, 5], [10, 15], [65, 50], [-45, 75], [20, 85]];
export const COTTAGES = [[-62, -30], [-22, -34], [22, -32], [62, -28], [-48, 24], [0, 28], [48, 26]];
export const TENTS = [[-60, -30], [-30, -40], [5, -34], [38, -42], [66, -20], [-62, 18], [58, 26]];
export const STALLS = [...range(4, (i) => [-20 + i * 13, -14]), ...range(4, (i) => [-20 + i * 13, 12])];
export const FAIR_STALLS = range(6, (i) => [-70 + i * 14, 88]);
export const CONTAINERS = [[-17, -19, 0], [-17, -13, 0], [-17, -19, 1], [-1, -20, 0], [15, -19, 0], [15, -12, 0], [15, -19, 1], [-17, 14, 0], [-17, 21, 0], [0, 20, 0], [0, 20, 1], [16, 13, 0], [16, 20, 0], [16, 20, 1]];

// [dx, dz, width, depth, height] around the middle of the place
const SOLIDS = {
  windfarm: () => TURBINES.map(([x, z]) => [x, z, 3, 3, 34]),
  telescope: () => [[0, -30, 18, 18, 12], [-40, 50, 22, 12, 6], [40, 40, 6, 6, 8], [40, 70, 6, 6, 8]],
  camp: () => [...TENTS.map(([x, z]) => [x, z, 5, 6, 3]), [0, 30, 14, 10, 6]],
  lookout: () => [[0, 0, 7, 7, 26], [-36, 28, 14, 10, 5]],
  fair: () => [[0, -60, 26, 10, 6], [52, 10, 13, 13, 6], [-60, -10, 12, 12, 26], [48, 70, 16, 12, 8], ...FAIR_STALLS.map(([x, z]) => [x, z, 6, 5, 4])],
  boardwalk: () => [[0, 70, 12, 9, 5]],
  stilts: () => COTTAGES.map(([x, z]) => [x, z, 11, 9, 8]),
  waterpark: () => [[-30, -24, 8, 8, 16], [34, -30, 6, 6, 11], [44, 36, 16, 9, 5]],
  farm: () => [[-20, -40, 24, 34, 14], [16, -46, 8, 8, 20], [27, -46, 8, 8, 20], [-50, 40, 16, 12, 8]],
  sunflowers: () => [[80, 70, 9, 9, 16]],
  millpond: () => [[-46, 0, 12, 14, 11]],
  orchard: () => [[88, -40, 14, 10, 6]],
  market: () => STALLS.map(([x, z]) => [x, z, 7, 5, 4]),
  palmhouse: () => [[0, 0, 26, 18, 13]],
  drivein: () => [[0, -21, 30, 2, 14], [0, 14, 8, 6, 4]],
  skatepark: () => [[-20, 0, 3.6, 30, 2.4], [20, 0, 3.6, 30, 2.4]],
  slides: () => [[0, -14, 8, 8, 14], [18, 18, 8, 6, 4]],
  containers: () => CONTAINERS.filter((c) => !c[2]).map(([x, z]) => [x, z, 12.2, 2.6, 2.7]),
  solar: () => range(5, (i) => [0, -18 + i * 9, 36, 2.6, 2]),
  courts: () => [],
  clock: () => [[0, 0, 5, 5, 24]],
  koi: () => [[-18, -20], [-10, -20], [-18, -12], [-10, -12]].map(([x, z]) => [x, z, 0.6, 0.6, 4]),
  kart: () => [[0, 0, 12, 6, 4]],
  bandshell: () => [[0, -18, 22, 9, 10]],
};

// the beach's towers, kiosks and bars are bumped into like any place's solids
export const PLACE_AABBS = CITY_PLACES.flatMap((p) =>
  SOLIDS[p.kind]().map(([dx, dz, w, d, h], i) => ({
    id: `place-${p.id}-${i}`,
    minX: p.x + dx - w / 2,
    maxX: p.x + dx + w / 2,
    minZ: p.z + dz - d / 2,
    maxZ: p.z + dz + d / 2,
    maxY: h,
  }))
).concat(BEACH_SOLIDS);

export function getPlaceAt(x, z) {
  return CITY_PLACES.find((p) => Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2) || null;
}
