// Works out where every house and parked car stands and writes src/config/cityHouses.js.
// Run after changing roads, islands, landmarks or places:  node scripts/buildCity.mjs
import fs from 'node:fs';
import { CITY_PLACES, PLACE_AABBS } from '../src/config/cityPlaces.js';
import { KEEP_CLEAR } from '../src/config/keepClear.js';
import { VEHICLE_SPECS } from '../src/config/vehicleSpecs.js';
import * as world from '../src/config/worldData.js';

const { BRIDGES, BUILDINGS, CAR_DEALERSHIPS, GAS_STATIONS, INITIAL_PICKUPS, PAY_N_SPRAY, POLICE_PATROL_SPAWNS, ROADS, SAFE_SPAWNS, getTerrainHeight, isPointOnLand } = world;
const placed = world.INITIAL_VEHICLES.filter((v) => !v.id.startsWith('park-'));

function generateCityFillerBuildings() {
  const results = [];

  // Stunt ramps, hidden packages, rampages, races, story markers & easter eggs kept 100% clear
  const protectedPoints = [
    // Quick Coat + 10 Gas/Metan Stations + 2 Car Dealerships (ZERO building overlap!)
    { x: PAY_N_SPRAY.x, z: PAY_N_SPRAY.z, r: 14 },
    ...GAS_STATIONS.map((g) => ({ x: g.x, z: g.z, r: 19 })),
    ...CAR_DEALERSHIPS.map((d) => ({ x: d.x, z: d.z, r: 16 })),
    // Safe spawns
    ...SAFE_SPAWNS.map((p) => ({ x: p.x, z: p.z, r: 12 })),
    // Initial vehicles
    ...placed.map((v) => ({ x: v.x, z: v.z, r: 10 })),
    // Initial pickups
    ...INITIAL_PICKUPS.map((p) => ({ x: p.x, z: p.z, r: 8 })),
    // Police patrol spawns
    ...POLICE_PATROL_SPAWNS.map((p) => ({ x: p.x, z: p.z, r: 10 })),
    // Stunt ramps (8)
    { x: 322, z: 78, r: 14 },
    { x: 362, z: -95, r: 14 },
    { x: 48, z: 78, r: 14 },
    { x: 0, z: -92, r: 14 },
    { x: -195, z: -180, r: 14 },
    { x: -348, z: 378, r: 14 },
    { x: 195, z: -60, r: 14 },
    { x: -305, z: 78, r: 14 },
    // Hidden packages (20)
    { x: 332, z: 396, r: 10 },
    { x: 366, z: -315, r: 10 },
    { x: 374, z: -102, r: 10 },
    { x: 372, z: 148, r: 10 },
    { x: 360, z: 280, r: 10 },
    { x: 114, z: 256, r: 10 },
    { x: 286, z: -355, r: 10 },
    { x: 284, z: -102, r: 10 },
    { x: 284, z: 180, r: 10 },
    { x: 278, z: 356, r: 10 },
    { x: 0, z: 62, r: 10 },
    { x: 0, z: 132, r: 10 },
    { x: 28, z: -85, r: 10 },
    { x: 0, z: -338, r: 10 },
    { x: -322, z: -355, r: 10 },
    { x: -216, z: -355, r: 10 },
    { x: -216, z: -102, r: 10 },
    { x: -324, z: -102, r: 10 },
    { x: -324, z: 148, r: 10 },
    { x: -395, z: 392, r: 12 },
    // Rampage icons (5)
    { x: 326, z: 18, r: 12 },
    { x: -216, z: -490, r: 12 },
    { x: 288, z: -490, r: 12 },
    { x: 292, z: -1010, r: 12 },
    { x: 145, z: 1020, r: 12 },
    // Off-road Street Race Registration Kiosks & Starting Grids (5)
    { x: 326, z: 48, r: 14 },
    { x: 326, z: 315, r: 14 },
    { x: 924, z: -132, r: 14 },
    { x: -1184, z: -262, r: 14 },
    { x: -418, z: -772, r: 14 },
    // Expansion Hidden Packages (21..30) & Meridian VIP Portal + Solmar Stunt Park
    { x: 936, z: -275, r: 12 },
    { x: 1148, z: 0, r: 12 },
    { x: 798, z: 300, r: 12 },
    { x: -1194, z: 85, r: 12 },
    { x: -996, z: -390, r: 12 },
    { x: -996, z: 350, r: 12 },
    { x: 305, z: -1115, r: 12 },
    { x: -290, z: -1115, r: 12 },
    { x: 305, z: 1120, r: 12 },
    { x: -290, z: 1120, r: 12 },
    { x: 276.5, z: -102, r: 12 },
    { x: 68, z: -1124, r: 85 },
    // Story waypoints, guards, mission markers & Easter eggs
    { x: 282, z: 274, r: 10 },
    { x: 132, z: 256, r: 10 },
    { x: 282, z: -102, r: 10 },
    { x: 0, z: 68, r: 10 },
    { x: -16, z: 68, r: 10 },
    { x: 286, z: -116, r: 10 },
    { x: 286, z: -88, r: 10 },
    { x: 214, z: -102, r: 10 },
    { x: -224, z: -230, r: 10 },
    { x: 24, z: -325, r: 10 },
    { x: 356, z: 148, r: 12 },
    { x: 282, z: 200, r: 10 },
    { x: 0, z: 14, r: 10 },
    { x: 912, z: -275, r: 16 },
    { x: -540, z: 445, r: 105 }, // Keep Fort Calder Air Base courtyard & helipads open
    { x: -345, z: 375, r: 82 }, // Keep Halloran Int'l runways open
  ];

  const hash = (a, b) => {
    let n = Math.imul(a * 73856093 ^ b * 19349663, 2654435761) >>> 0;
    n ^= n >>> 16;
    return (n >>> 0) / 4294967295;
  };

  // 14 Authentic 1986 Miami Architectural Hues (mint cream, coral peach, flamingo rose, turquoise pastel,
  // warm buttercream, dusty lavender, seafoam, sunset apricot, champagne ivory, sky cerulean,
  // terracotta blush, coastal teal, warm limestone, dusk indigo)
  const miamiHues = [
    '#d8f5ec',
    '#ffd4c2',
    '#ffd6e7',
    '#bff2ef',
    '#fff2be',
    '#e2d7fb',
    '#cdeee0',
    '#ffd9b3',
    '#fff5e4',
    '#cbe8ff',
    '#f2c6b6',
    '#7ec4cf',
    '#e6dcc8',
    '#546587',
  ];
  const eastColors = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map((i) => miamiHues[i]);
  const eastNeons = ['#ff2a85', '#00f0ff', '#ffb347', '#ff6ec7', '#38bdf8', '#c084fc'];
  const finColors = [9, 11, 12, 13, 5, 8, 3].map((i) => miamiHues[i]);
  const finNeons = ['#00f0ff', '#ff2a85', '#ffb347', '#38bdf8', '#a855f7'];
  const havanaColors = [1, 2, 4, 6, 7, 8, 10, 12].map((i) => miamiHues[i]);
  const havanaNeons = ['#ffb347', '#ff4d94', '#00e5ff', '#facc15', '#22c55e'];
  const portColors = [10, 11, 12, 13, 6, 8].map((i) => miamiHues[i]);
  const portNeons = ['#facc15', '#38bdf8', '#f59e0b', '#22c55e'];

  function pickDistinct(pool, seed, cIdx, rIdx, prevVal) {
    let idxPick = (cIdx * 5 + rIdx * 3 + Math.floor(seed * pool.length)) % pool.length;
    if (pool[idxPick] === prevVal && pool.length > 1) {
      idxPick = (idxPick + 1) % pool.length;
    }
    return pool[idxPick];
  }

  function overlapsRoad(minX, maxX, minZ, maxZ, pad = 6) {
    for (const r of ROADS.vertical) {
      const rMinX = r.x - r.width / 2 - pad;
      const rMaxX = r.x + r.width / 2 + pad;
      const rMinZ = r.minZ - pad;
      const rMaxZ = r.maxZ + pad;
      if (maxX > rMinX && minX < rMaxX && maxZ > rMinZ && minZ < rMaxZ) return true;
    }
    for (const r of ROADS.horizontal) {
      const rMinX = r.minX - pad;
      const rMaxX = r.maxX + pad;
      const rMinZ = r.z - r.width / 2 - pad;
      const rMaxZ = r.z + r.width / 2 + pad;
      if (maxX > rMinX && minX < rMaxX && maxZ > rMinZ && minZ < rMaxZ) return true;
    }
    return false;
  }

  function overlapsBoxList(minX, maxX, minZ, maxZ, list, pad) {
    for (const b of list) {
      const bMinX = b.x - b.w / 2 - pad;
      const bMaxX = b.x + b.w / 2 + pad;
      const bMinZ = b.z - b.d / 2 - pad;
      const bMaxZ = b.z + b.d / 2 + pad;
      if (maxX > bMinX && minX < bMaxX && maxZ > bMinZ && minZ < bMaxZ) return true;
    }
    return false;
  }

  function overlapsProtectedPoint(minX, maxX, minZ, maxZ) {
    for (const p of protectedPoints) {
      const cx = Math.max(minX, Math.min(p.x, maxX));
      const cz = Math.max(minZ, Math.min(p.z, maxZ));
      const dx = p.x - cx;
      const dz = p.z - cz;
      if (dx * dx + dz * dz < p.r * p.r) return true;
    }
    return false;
  }

  function fitsStrictlyOnLand(x, z, w, d, margin = 5) {
    const hw = w / 2;
    const hd = d / 2;
    const checks = [
      [x, z],
      [x - hw, z - hd],
      [x + hw, z - hd],
      [x - hw, z + hd],
      [x + hw, z + hd],
      [x, z - hd],
      [x, z + hd],
      [x - hw, z],
      [x + hw, z],
    ];
    for (const [cx, cz] of checks) {
      if (!isPointOnLand(cx, cz, margin)) return false;
    }
    return true;
  }

  // Dense 1986 Urban City Block Columns across ALL 10 Islands (tight Miami blocks, zero sparse empty lots!)
  const columns = [
    // East Island (Bayfront -> Washington Ave -> Ocean Drive -> Collins Beach)
    { x: 168, minW: 18, maxW: 22, island: 'east' },
    { x: 228, minW: 26, maxW: 32, island: 'east' },
    { x: 272, minW: 24, maxW: 30, island: 'east' },
    { x: 250, minW: 34, maxW: 44, island: 'east' },
    { x: 342, minW: 26, maxW: 34, island: 'east' },
    { x: 384, minW: 26, maxW: 32, island: 'east' },
    { x: 454, minW: 26, maxW: 34, island: 'east' },
    // West Island Mainland (Bayshore -> Downtown -> Tamarind Heights -> Westside -> Far West)
    { x: -168, minW: 18, maxW: 22, island: 'west' },
    { x: -250, minW: 34, maxW: 44, island: 'west' },
    { x: -354, minW: 32, maxW: 40, island: 'west' },
    { x: -414, minW: 32, maxW: 40, island: 'west' },
    { x: -508, minW: 34, maxW: 44, island: 'west' },
    { x: -572, minW: 34, maxW: 44, island: 'west' },
    { x: -678, minW: 34, maxW: 44, island: 'west' },
    // Paradise Island (East Atlantic Resort Key)
    { x: 740, minW: 24, maxW: 32, island: 'east' },
    { x: 834, minW: 30, maxW: 38, island: 'east' },
    { x: 894, minW: 30, maxW: 38, island: 'east' },
    { x: 1002, minW: 30, maxW: 38, island: 'east' },
    { x: 1062, minW: 30, maxW: 38, island: 'east' },
    { x: 1168, minW: 28, maxW: 36, island: 'east' },
    // West Industrial Peninsula
    { x: -935, minW: 24, maxW: 32, island: 'west' },
    { x: -1034, minW: 32, maxW: 42, island: 'west' },
    { x: -1096, minW: 32, maxW: 42, island: 'west' },
    { x: -1158, minW: 32, maxW: 40, island: 'west' },
    { x: -1278, minW: 34, maxW: 44, island: 'west' },
    // North Bay Keys & South Solmar Keys central columns
    { x: -405, minW: 32, maxW: 42, island: 'keys' },
    { x: -235, minW: 32, maxW: 42, island: 'keys' },
    { x: -145, minW: 30, maxW: 38, island: 'keys' },
    { x: -65, minW: 30, maxW: 38, island: 'keys' },
    { x: 65, minW: 30, maxW: 38, island: 'keys' },
    { x: 145, minW: 30, maxW: 38, island: 'keys' },
    { x: 235, minW: 32, maxW: 42, island: 'keys' },
    { x: 405, minW: 32, maxW: 42, island: 'keys' },
  ];

  // Tightly-spaced urban Z rows (~36-42m pitch) spanning -1272..+1272 across ALL 10 Islands!
  const zRows = [
    -1268, -1168, -1112, -1060, -962,
    -742, -662, -622, -598, -518, -478, -438, -398, -352,
    -256, -214, -124, -84, -4, 34, 118, 158, 186,
    264, 302, 366, 408, 496, 524, 600, 642, 682,
    1068, 1116, 1168, 1272,
  ];

  let idx = 1;
  for (let c = 0; c < columns.length; c++) {
    const col = columns[c];
    let prevColor = null;
    let prevStyle = null;
    for (let r = 0; r < zRows.length; r++) {
      const z = zRows[r];
      // Preserve iconic unobstructed 1986 Ocean View -> Solmar Beach -> Atlantic Ocean vista!
      if (col.x > 315 && col.x < 680 && z > -375 && z < 395) continue;
      // Keep North/South Keys filler columns strictly on North Bay Keys & South Solmar Keys!
      if (col.island === 'keys' && z > -940 && z < 960) continue;
      if (col.island !== 'keys' && (z < -800 || z > 800)) continue;
      const h1 = hash(col.x + 17, z + 31);
      const h2 = hash(col.x + 97, z + 53);
      const h3 = hash(col.x + 193, z + 79);

      const w = Math.round(col.minW + h1 * (col.maxW - col.minW));
      const d = Math.round(24 + h2 * 10);
      const minX = col.x - w / 2;
      const maxX = col.x + w / 2;
      const minZ = z - d / 2;
      const maxZ = z + d / 2;

      if (!fitsStrictlyOnLand(col.x, z, w, d, 4)) continue;
      if (overlapsRoad(minX, maxX, minZ, maxZ, 5)) continue;
      if (overlapsBoxList(minX, maxX, minZ, maxZ, BUILDINGS, 4)) continue;
      if (overlapsBoxList(minX, maxX, minZ, maxZ, CITY_PLACES, 3)) continue;
      if (overlapsProtectedPoint(minX, maxX, minZ, maxZ)) continue;
      if (overlapsBoxList(minX, maxX, minZ, maxZ, results, 3)) continue;

      let color, neon, style, h;
      if (col.island === 'east' || col.island === 'keys') {
        color = pickDistinct(eastColors, h1, c, r, prevColor);
        neon = eastNeons[Math.floor(h2 * eastNeons.length)];
        const eastStyles =
          z < -410 || col.x > 700
            ? ['art-deco-hotel', 'deco-cinema-tower', 'tropical-resort-condo', 'mirror-skyscraper', 'neon-strip-mall']
            : ['art-deco-hotel', 'deco-cinema-tower', 'tropical-resort-condo', 'neon-strip-mall', 'spanish-villa'];
        style = pickDistinct(eastStyles, h3, c, r, prevStyle);
        h = z < -410 || col.x > 700 ? Math.round(22 + h3 * 24) : Math.round(14 + h3 * 20);
      } else if (z < -410) {
        color = pickDistinct(finColors, h1, c, r, prevColor);
        neon = finNeons[Math.floor(h2 * finNeons.length)];
        const finStyles = ['mirror-skyscraper', 'brutalist-office', 'deco-cinema-tower', 'tropical-resort-condo'];
        style = pickDistinct(finStyles, h3, c, r, prevStyle);
        h = Math.round(38 + h3 * 42);
      } else if (z < -215) {
        color = pickDistinct(finColors, h1, c, r, prevColor);
        neon = finNeons[Math.floor(h2 * finNeons.length)];
        const dtStyles = ['mirror-skyscraper', 'brutalist-office', 'neon-strip-mall', 'art-deco-hotel'];
        style = pickDistinct(dtStyles, h3, c, r, prevStyle);
        h = Math.round(26 + h3 * 30);
      } else if (z < 175) {
        color = pickDistinct(havanaColors, h1, c, r, prevColor);
        neon = havanaNeons[Math.floor(h2 * havanaNeons.length)];
        const havStyles = ['spanish-villa', 'neon-strip-mall', 'tropical-resort-condo', 'art-deco-hotel'];
        style = pickDistinct(havStyles, h3, c, r, prevStyle);
        h = Math.round(12 + h3 * 14);
      } else {
        color = pickDistinct(portColors, h1, c, r, prevColor);
        neon = portNeons[Math.floor(h2 * portNeons.length)];
        const portStyles = col.x < -465
          ? ['harbor-warehouse', 'brutalist-office', 'neon-strip-mall']
          : ['harbor-warehouse', 'neon-strip-mall', 'brutalist-office'];
        style = pickDistinct(portStyles, h3, c, r, prevStyle);
        h = Math.round(12 + h3 * 12);
      }
      prevColor = color;
      prevStyle = style;

      results.push({
        id: `filler-${String(idx++).padStart(3, '0')}`,
        x: col.x,
        z,
        w,
        d,
        h,
        color,
        neon,
        style,
      });
    }
  }

  // Street fronts: small shops, town houses and bungalows line both sides of every road
  const small = {
    bungalow: { w: [11, 15], d: [10, 13], h: [4.2, 5], colors: eastColors },
    townhouse: { w: [9, 13], d: [11, 14], h: [7.5, 11], colors: havanaColors },
    'shop-row': { w: [13, 20], d: [11, 15], h: [5, 9], colors: eastColors },
    'art-deco-hotel': { w: [14, 19], d: [12, 16], h: [11, 18], colors: eastColors },
    'harbor-warehouse': { w: [16, 24], d: [13, 18], h: [7, 10], colors: portColors },
    'brutalist-office': { w: [15, 21], d: [14, 18], h: [16, 30], colors: finColors },
  };
  const mixFor = (x, z) => {
    if (Math.abs(x) > 600 && Math.abs(z) > 640) return ['bungalow', 'bungalow', 'townhouse'];
    if (x < -885) return ['harbor-warehouse', 'shop-row', 'harbor-warehouse', 'brutalist-office'];
    if (z < -410 && x < -150 && z > -760) return ['brutalist-office', 'shop-row', 'art-deco-hotel'];
    if (z > 230 && x < -150 && z < 760) return ['harbor-warehouse', 'shop-row', 'townhouse'];
    if (z > 940) return ['bungalow', 'shop-row', 'bungalow', 'townhouse'];
    if (x < -150) return ['townhouse', 'shop-row', 'townhouse', 'art-deco-hotel'];
    return ['art-deco-hotel', 'shop-row', 'townhouse', 'shop-row'];
  };
  const front = (alongX, line, half, from, to) => {
    for (const side of [-1, 1]) {
      for (let at = from + 14; at < to - 14; ) {
        const seed = hash(Math.round(at) + line * 3 + side, line + 7);
        const seed2 = hash(Math.round(at) + 51, line * side + 13);
        const px = alongX ? at : line;
        const pz = alongX ? line : at;
        const mix = mixFor(px, pz);
        const style = mix[Math.floor(seed * mix.length)];
        const k = small[style];
        const span = (r, t) => Math.round((r[0] + t * (r[1] - r[0])) * 10) / 10;
        const w = span(k.w, seed2);
        const d = span(k.d, seed);
        const off = side * (half + (style === 'bungalow' ? 9 : 6) + d / 2);
        const x = alongX ? at + w / 2 : line + off;
        const z = alongX ? line + off : at + w / 2;
        const bw = alongX ? w : d;
        const bd = alongX ? d : w;
        const box = [x - bw / 2, x + bw / 2, z - bd / 2, z + bd / 2];
        const beach = x > 315 && x < 680 && z > -375 && z < 395;
        const hills = x > -700 && x < -200 && z < -745;
        const blocked =
          beach ||
          hills ||
          !fitsStrictlyOnLand(x, z, bw, bd, 4) ||
          overlapsRoad(...box, 5) ||
          overlapsBoxList(...box, BUILDINGS, 3) ||
          overlapsBoxList(...box, results, 2.2) ||
          overlapsBoxList(...box, CITY_PLACES, 3) ||
          overlapsProtectedPoint(...box) ||
          KEEP_CLEAR.some(([kx, kz]) => kx > box[0] - 5 && kx < box[1] + 5 && kz > box[2] - 5 && kz < box[3] + 5);
        if (blocked) {
          at += 5;
          continue;
        }
        results.push({
          id: `front-${results.length}`,
          x,
          z,
          w: bw,
          d: bd,
          h: span(k.h, seed2),
          color: k.colors[Math.floor(seed2 * k.colors.length)],
          neon: eastNeons[Math.floor(seed * eastNeons.length)],
          style,
          face: alongX ? (side > 0 ? '-z' : '+z') : side > 0 ? '-x' : '+x',
        });
        at += w + 3 + seed * 7;
      }
    }
  };
  for (const r of ROADS.vertical) front(false, r.x, r.width / 2, r.minZ, r.maxZ);
  for (const r of ROADS.horizontal) front(true, r.z, r.width / 2, r.minX, r.maxX);

  // Inside the blocks: what is left between the buildings is built up too, biggest plots first
  const streets = results.length;
  const nearby = new Map();
  const squares = (b, pad, fn) => {
    for (let i = Math.floor((b.x - b.w / 2 - pad) / 40); i <= Math.floor((b.x + b.w / 2 + pad) / 40); i++)
      for (let j = Math.floor((b.z - b.d / 2 - pad) / 40); j <= Math.floor((b.z + b.d / 2 + pad) / 40); j++) if (fn(`${i},${j}`)) return true;
    return false;
  };
  const note = (b) => squares(b, 0, (k) => void (nearby.get(k) || nearby.set(k, []).get(k)).push(b));
  [...BUILDINGS, ...results].forEach(note);
  const airfields = [[-740, -460, 330, 700], [-480, -230, 230, 700]];
  // Free middles first, so the slow land checks run on a few thousand spots only
  const open = [];
  for (let x = -1270; x < 1160; x += 5) {
    for (let z = -1250; z < 1255; z += 5) {
      if (Math.abs(x) > 600 && Math.abs(z) > 640) continue; // the green islands stay open
      if (x > 312 && x < 680 && z > -380 && z < 400) continue;
      if (x > -700 && x < -200 && z < -745) continue;
      if (airfields.some(([a, b, c, e]) => x > a && x < b && z > c && z < e)) continue;
      const taken = nearby.get(`${Math.floor(x / 40)},${Math.floor(z / 40)}`);
      if (taken && overlapsBoxList(x - 4, x + 4, z - 4, z + 4, taken, 3)) continue;
      if (overlapsRoad(x - 4, x + 4, z - 4, z + 4, 5) || !isPointOnLand(x, z, 8) || getTerrainHeight(x, z) > 0) continue;
      open.push([x, z]);
    }
  }
  for (const [w, d] of [[22, 18], [18, 22], [15, 12], [12, 15], [9, 8]]) {
    for (const [x, z] of open) {
      const box = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
      if (squares({ x, z, w, d }, 3, (k) => nearby.has(k) && overlapsBoxList(...box, nearby.get(k), 3))) continue;
      if (overlapsRoad(...box, 5) || overlapsBoxList(...box, CITY_PLACES, 3) || overlapsProtectedPoint(...box)) continue;
      if (KEEP_CLEAR.some(([kx, kz]) => kx > box[0] - 5 && kx < box[1] + 5 && kz > box[2] - 5 && kz < box[3] + 5)) continue;
      if (!fitsStrictlyOnLand(x, z, w, d, 4)) continue;
      const seed = hash(x + 3, z + 11);
      const seed2 = hash(z + 5, x + 29);
      const mix = mixFor(x, z);
      const style = w * d < 100 ? 'townhouse' : mix[Math.floor(seed * mix.length)];
      const k = small[style];
      const b = {
        id: `yard-${results.length - streets}`, x, z, w, d,
        h: Math.round((k.h[0] + seed2 * (k.h[1] - k.h[0])) * 10) / 10,
        color: k.colors[Math.floor(seed2 * k.colors.length)],
        neon: eastNeons[Math.floor(seed * eastNeons.length)],
        style,
      };
      results.push(b);
      note(b);
    }
  }

  return results;
}

// Parked vehicles along the kerbs, so every street has something to drive
function generateParkedVehicles() {
  const mix = [
    'hatch', 'wagon', 'scooter', 'pickup', 'van', 'sabre', 'hatch', 'admiral', 'chopper', 'camper', 'comet', 'taxi',
    'hotrod', 'buggy', 'oceanic', 'icecream', 'banshee', 'limo', 'boxtruck', 'deluxo', 'scooter', 'rancher', 'bus',
    'ambulance', 'stinger', 'firetruck', 'wagon', 'pcj600',
  ];
  const paints = ['#e4572e', '#2e86ab', '#f6ae2d', '#7cb518', '#f7f7f2', '#33415c', '#9d4edd', '#ff7096', '#2a9d8f', '#8d6e63'];
  const own = ['taxi', 'icecream', 'ambulance', 'firetruck', 'limo', 'bus'];
  const crossings = (r, vertical) => (vertical ? ROADS.horizontal.map((h) => h.z) : ROADS.vertical.map((v) => v.x));
  const out = [];
  const add = (x, z, yaw) => {
    if (!isPointOnLand(x, z, 3) || getTerrainHeight(x, z) > 0) return false;
    if (BRIDGES.some((b) => (b.orientation === 'vertical' ? Math.abs(x - b.x) < 12 && z > b.minZ - 6 && z < b.maxZ + 6 : Math.abs(z - b.z) < 14 && x > b.minX - 6 && x < b.maxX + 6))) return false;
    if (solids.some((b) => x > b.minX - 3 && x < b.maxX + 3 && z > b.minZ - 3 && z < b.maxZ + 3)) return false;
    if ([...placed, ...out].some((v) => Math.hypot(v.x - x, v.z - z) < 26)) return false;
    if ([PAY_N_SPRAY, ...GAS_STATIONS, ...CAR_DEALERSHIPS, ...INITIAL_PICKUPS, ...SAFE_SPAWNS].some((p) => Math.hypot(p.x - x, p.z - z) < 16)) return false;
    const model = mix[out.length % mix.length];
    const spec = VEHICLE_SPECS[model];
    const color = own.includes(model) ? spec.color : paints[(out.length * 7) % paints.length];
    out.push({ id: `park-${out.length + 1}`, model, name: spec.name, color, neon: spec.neon, x, z, yaw });
    return true;
  };
  const roads = [...ROADS.vertical.map((r) => [r, true]), ...ROADS.horizontal.map((r) => [r, false])];
  roads.forEach(([r, vertical], i) => {
    const from = vertical ? r.minZ : r.minX;
    const to = vertical ? r.maxZ : r.maxX;
    const cross = crossings(r, vertical);
    let left = Math.min(4, Math.max(1, Math.round((to - from) / 330)));
    const step = (to - from) / (left + 1);
    for (let k = 1; left > 0 && k <= 24; k++) {
      const at = from + ((k * step * 0.62 + i * 31) % (to - from));
      if (cross.some((c) => Math.abs(c - at) < 24)) continue;
      const side = k % 2 ? 1 : -1;
      const edge = r.width / 2 - 1.5;
      const ok = vertical ? add(r.x - side * edge, at, side > 0 ? 0 : Math.PI) : add(at, r.z + side * edge, side > 0 ? Math.PI / 2 : -Math.PI / 2);
      if (ok) left--;
    }
  });
  return out;
}

const houses = generateCityFillerBuildings();
const solids = [...BUILDINGS, ...houses].map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 })).concat(PLACE_AABBS);
const parked = generateParkedVehicles();
const round = (n) => Math.round(n * 100) / 100;
const rows = (list) => list.map((row) => `  ${JSON.stringify(row)},`).join('\n');
fs.writeFileSync(
  new URL('../src/config/cityHouses.js', import.meta.url),
  `// Written by scripts/buildCity.mjs. Do not edit by hand.
// id, x, z, width, depth, height, colour, neon, style, side with the door
export const CITY_HOUSES = [
${rows(houses.map((b) => [b.id, round(b.x), round(b.z), b.w, b.d, b.h, b.color, b.neon, b.style, ...(b.face ? [b.face] : [])]))}
];

// model, x, z, yaw, colour
export const PARKED_VEHICLES = [
${rows(parked.map((v) => [v.model, round(v.x), round(v.z), Math.round(v.yaw * 1e4) / 1e4, v.color]))}
];
`
);
console.log(houses.length, 'houses', parked.length, 'parked');
