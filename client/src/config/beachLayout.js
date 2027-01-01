// Where the sea meets the sand and where the big things on the beaches stand. Pure data with no imports,
// so collisions (cityPlaces.js) and drawing (BeachLife.js) read the same numbers on every machine.

// The Atlantic beach's waterline, north to south
export const SHORE_LINE = [
  [482, -715], [500, -560], [505, -340], [505, -120], [502, 40], [498, 200], [492, 360], [486, 520], [468, 655],
];

export function shoreX(z) {
  let i = 0;
  while (i < SHORE_LINE.length - 2 && z > SHORE_LINE[i + 1][1]) i++;
  const [[x0, z0], [x1, z1]] = [SHORE_LINE[i], SHORE_LINE[i + 1]];
  return x0 + (x1 - x0) * Math.max(0, Math.min(1, (z - z0) / (z1 - z0)));
}

// Sand laid on top of the lawn of the other islands
export const COVES = [
  // Paradise Island's sunrise side
  [[1192, -230], [1243, -230], [1248, 40], [1233, 306], [1192, 306]],
  // Orchid Key, south shore
  [[-24, 134], [24, 134], [24, 143], [0, 147], [-24, 143]],
];

// Yards, trees and verge grass stay off these
export const onSand = (x, z) =>
  (x > 1190 && x < 1252 && z > -232 && z < 308) ||
  (x > -26 && x < 26 && z > 132 && z < 150) ||
  (z > -700 && z < 660 && x > shoreX(z) - 20 && x < shoreX(z) + 12);

// [kind, x, z, name]: everything you bump into. The pier's x is where it starts on the sand.
export const BEACH_STRUCTURES = [
  // lifeguard towers along the water, and the four on the town side
  ...[-672, -340, -256, -126, -44, 24, 128, 258, 362].map((z) => ['tower', Math.round(shoreX(z) - 14), z]),
  ...[[376, -230], [380, -102], [378, 148], [370, 290]].map(([x, z]) => ['tower', x, z]),
  ['tower', 1232, -120], ['tower', 1232, 150],
  // the sea side of the boulevard
  ['surfschool', 452, -354, 'RIPTIDE SURF SCHOOL'],
  ['bar', 458, -312, 'TIDEPOOL BAR'],
  ['kiosk', 441, -196, 'SUNKISS SNACKS'],
  ['kiosk', 441, -133, 'MANGO ICES'],
  ['bar', 458, -32, 'REEF HUT'],
  ['rental', 468, 18, 'TWIN SAIL RENTAL'],
  ['kiosk', 442, 172, 'CORAL CONES'],
  ['bar', 456, 262, 'SUNSET SHACK'],
  ['kiosk', 442, 366, 'PINEAPPLE POP'],
  // the town side
  ['bar', 392, -264, 'PAPAYA BAR'],
  ['kiosk', 397, -60, 'LEMON FIZZ'],
  ['kiosk', 397, 116, 'WAVE TREATS'],
  ['bar', 390, 318, 'BANANA BOAT'],
  // Paradise Island
  ['kiosk', 1199, 20, 'PARADISE POPS'],
  ['pier', 500, -216, 'PELICAN POINT'],
];

// shortcut: the pier is scenery, fenced off by its own box; to walk on it, it needs a land zone on every side of the game
export const PIER_LENGTH = 40;
const SIZE = { tower: [3.6, 3.6, 6], kiosk: [4.4, 3.8, 3.2], bar: [6, 6, 3.4], surfschool: [5.4, 4.4, 3.2], rental: [5.4, 4.4, 3.2] };

export const BEACH_SOLIDS = BEACH_STRUCTURES.map(([kind, x, z], i) => {
  const [w, d, h] = SIZE[kind] || [];
  const box = kind === 'pier'
    ? { minX: x, maxX: x + PIER_LENGTH, minZ: z - 2, maxZ: z + 2, maxY: 1.3 }
    : { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, maxY: h };
  return { id: `beach-${kind}-${i}`, ...box };
});
