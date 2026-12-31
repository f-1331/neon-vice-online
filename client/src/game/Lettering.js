// Painted and neon lettering made of flat strokes, for shop signs and door numbers.
// A glyph is a list of strokes "x1 y1 x2 y2" on a grid 4 high and mostly 2 wide.
const GLYPHS = {
  A: '0003 0314 1423 2320 0222', B: '0004 0414 1423 2312 0212 1221 2110 1000', C: '2404 0400 0020',
  D: '0004 0414 1423 2321 2110 1000', E: '2404 0400 0020 0212', F: '2404 0400 0212', G: '2404 0400 0020 2022 2212',
  H: '0004 2024 0222', I: '0004', J: '2421 2110 1001', K: '0004 0224 0220', L: '0400 0020', M: '0004 0422 2244 4440',
  N: '0004 0420 2024', O: '0004 0424 2420 2000', P: '0004 0424 2422 2202', Q: '0004 0424 2420 2000 1120',
  R: '0004 0424 2422 2202 1220', S: '2404 0402 0222 2220 2000', T: '0424 1410', U: '0400 0020 2024', V: '0410 1024',
  W: '0410 1022 2230 3044', X: '0024 0420', Y: '0412 2412 1210', Z: '0424 2400 0020',
  0: '0004 0424 2420 2000', 1: '0314 1410', 2: '0424 2422 2202 0200 0020', 3: '0424 2420 2000 1222',
  4: '0402 0222 2420', 5: '2404 0402 0222 2220 2000', 6: '2404 0400 0020 2022 2202', 7: '0424 2410',
  8: '0004 0424 2420 2000 0222', 9: '2024 2404 0402 0222',
};

const STROKES = {};
for (const [ch, list] of Object.entries(GLYPHS)) STROKES[ch] = list.split(' ').map((p) => [...p].map(Number));

// Width of a letter in grid units; a space has no strokes
const wide = (ch) => (ch === ' ' ? 1 : Math.max(...STROKES[ch].map((p) => Math.max(p[0], p[2]))));

// Centred on (x, y, z), facing +z turned by ry. 'max' shrinks a long name to fit its board.
export function write(s, text, x, y, z, height, color, { ry = 0, max = Infinity, ...opts } = {}) {
  const units = [...text].reduce((sum, ch) => sum + wide(ch) + 1, -1);
  const u = Math.min(height / 4, max / units);
  const thick = u * 0.6;
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  let at = -units / 2;
  for (const ch of text) {
    for (const [x1, y1, x2, y2] of STROKES[ch] || []) {
      const dx = (at + (x1 + x2) / 2) * u;
      const len = Math.hypot(x2 - x1, y2 - y1) * u + thick;
      const rz = Math.atan2(y2 - y1, x2 - x1);
      s.add('pane', x + dx * cos, y + ((y1 + y2) / 2 - 2) * u, z - dx * sin, len, thick, 1, color, { ...opts, ry, rz, shade: 1 });
    }
    at += wide(ch) + 1;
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
];
export const DEPOT_NAMES = ['PIER FREIGHT', 'TIDEWATER CO', 'ANCHOR STORAGE', 'GULF ICE WORKS', 'MARLIN CARGO', 'KEEL AND SONS'];
