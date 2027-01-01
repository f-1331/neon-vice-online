// Painted and neon lettering made of flat strokes, for shop signs and door numbers.
// A glyph is a list of strokes "x1 y1 x2 y2" on a grid 6 high and mostly 3 wide; bowls have their corners cut.
const GLYPHS = {
  A: '0005 0516 1626 2635 3530 0232', B: '0006 0626 2635 3534 3423 0323 2332 3231 3120 2000',
  C: '3526 2616 1605 0501 0110 1020 2031', D: '0006 0626 2635 3531 3120 2000', E: '3606 0600 0030 0323',
  F: '3606 0600 0323', G: '3526 2616 1605 0501 0110 1020 2031 3133 3323', H: '0006 3036 0333', I: '0006',
  J: '3631 3120 2010 1001', K: '0006 0236 1330', L: '0600 0030', M: '0006 0623 2346 4640', N: '0006 0630 3036',
  O: '0105 0516 1626 2635 3531 3120 2010 1001', P: '0006 0626 2635 3534 3423 2303',
  Q: '0105 0516 1626 2635 3531 3120 2010 1001 2230', R: '0006 0626 2635 3534 3423 2303 1330',
  S: '3526 2616 1605 0504 0413 1323 2332 3231 3120 2010 1001', T: '0646 2620', U: '0601 0110 1020 2031 3136',
  V: '0620 2046', W: '0610 1023 2330 3046', X: '0036 0630', Y: '0623 4623 2320', Z: '0636 3600 0030',
  0: '0105 0516 1626 2635 3531 3120 2010 1001', 1: '0516 1610 0020', 2: '0516 1626 2635 3534 3400 0030',
  3: '0516 1626 2635 3534 3423 2313 2332 3231 3120 2010 1001', 4: '2602 0232 2620',
  5: '3606 0604 0424 2433 3331 3120 2010 1001', 6: '2616 1605 0501 0110 1020 2031 3132 3223 2303', 7: '0636 3610',
  8: '1626 2635 3534 3423 2313 1304 0405 0516 1302 0201 0110 1020 2031 3132 3223',
  9: '1020 2031 3135 3526 2616 1605 0504 0413 1333',
};

const STROKES = {};
for (const [ch, list] of Object.entries(GLYPHS)) STROKES[ch] = list.split(' ').map((p) => [...p].map(Number));

// Width of a letter in grid units; a space has no strokes
const wide = (ch) => (ch === ' ' ? 2 : Math.max(...STROKES[ch].map((p) => Math.max(p[0], p[2]))));
const GAP = 1.6;

// Centred on (x, y, z), facing +z turned by ry. 'max' shrinks a long name to fit its board.
export function write(s, text, x, y, z, height, color, { ry = 0, max = Infinity, ...opts } = {}) {
  const units = [...text].reduce((sum, ch) => sum + wide(ch) + GAP, -GAP);
  const u = Math.min(height / 6, max / units);
  const thick = u * 0.9;
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  let at = -units / 2;
  for (const ch of text) {
    for (const [x1, y1, x2, y2] of STROKES[ch] || []) {
      const dx = (at + (x1 + x2) / 2) * u;
      // a slanting stroke run out as far as a straight one would leave a spur at the joint
      const len = Math.hypot(x2 - x1, y2 - y1) * u + thick * (x1 === x2 || y1 === y2 ? 1 : 0.4);
      const rz = Math.atan2(y2 - y1, x2 - x1);
      s.add('pane', x + dx * cos, y + ((y1 + y2) / 2 - 3) * u, z - dx * sin, len, thick, 1, color, { ...opts, ry, rz, shade: 1 });
    }
    at += wide(ch) + GAP;
  }
}

// Invented names for an 80s beach town
export const SHOP_NAMES = [
  'SEA FOAM CAFE', 'PINK HERON', 'CORAL CORNER', 'TIDE RECORDS', 'LAGOON SURF', 'PALM BAKERY', 'SUNSET OPTICS',
  'NEON NOODLE', 'MANGO MART', 'BLUE MARLIN', 'DUNE BOOKS', 'PELICAN PIZZA', 'SHELL FLOWERS', 'WAVE CUTS',
  'CABANA SHOES', 'ORBIT ARCADE', 'LIME LAUNDRY', 'GULL HARDWARE', 'PASTEL PARLOR', 'COCO ICES', 'MIRAGE PHOTO',
  'REEF PETS', 'KITE SHOP', 'SALTY SPOON', 'HORIZON TRAVEL', 'VELVET VIDEO', 'SANDBAR GRILL', 'MOONTIDE MUSIC',
  'CITRUS GYM', 'PRISM DENIM', 'BREEZE BIKES', 'SUNNY SODA', 'STARFISH GIFTS', 'OCEAN TAILOR',
];
export const HOTEL_NAMES = [
  'THE SOLMAR', 'CORAL CREST', 'BAY LANTERN', 'THE PELICAN', 'AZURE PALMS', 'THE MARIGOLD', 'SEAGLASS INN', 'DRIFTWOOD',
  'CONCH COURT', 'TANGELO ARMS', 'THE SEA GRAPE', 'MOONLIT QUAY', 'HIBISCUS HOUSE', 'COPPER GULL', 'PEARL TIDE', 'THE SANDPIPER',
];
export const DEPOT_NAMES = ['PIER FREIGHT', 'TIDEWATER CO', 'ANCHOR STORAGE', 'GULF ICE WORKS', 'MARLIN CARGO', 'KEEL AND SONS'];
