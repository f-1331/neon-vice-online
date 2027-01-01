// The free-standing things in front of landmarks that the full-footprint box does not cover:
// canopy posts, porch columns, fountains, pier posts. Kept as data so every machine gets the same solids.

// Which way a landmark's door looks
export function facing(b) {
  if (b.deco === 'mansion') return 0;
  if (b.deco === 'villa') return (b.id.startsWith('si-') && b.z < 78) || b.id === 'pi-mansion' ? 0 : Math.PI;
  return Math.abs(b.x) > 50 ? Math.PI / 2 : Math.PI;
}

// [across the front, out from the face, radius, height] for one building
function inFront(b) {
  const pairs = (us, out, r, h) => us.flatMap((u) => [[-u, out, r, h], [u, out, r, h]]);
  if (b.id === 'pk-grand-casino' || b.id === 'nb-royal-casino') return [...pairs([4, 8], 4.1, 0.3, 6), ...pairs([11.5], 3, 1.7, 2)];
  if (b.id === 'wi-banco') return pairs([2.6, 5.8, 9], 1.8, 0.4, 5);
  if (b.deco === 'vcpd') return pairs([4], 1.1, 0.36, 5.6);
  if (b.deco === 'stadium') return pairs([3, 7], 1.4, 0.3, 6.2);
  if (b.deco === 'airport' && b.id !== 'sk-smuggler-hangar') return pairs([9], 4.6, 0.3, 5);
  if (['oceanview', 'tower', 'stepped'].includes(b.deco) && b.id !== 'ei-washmall' && b.id !== 'ei-kenoffice') {
    const width = Math.abs(Math.sin(facing(b))) > 0.5 ? b.d : b.w;
    const porch = Math.min(17, width - (b.deco === 'oceanview' ? 15 : 11));
    return pairs([porch / 2 - 0.15], 2.2, 0.12, 4.5);
  }
  return [];
}

// Doors that open almost straight onto a road: what stands across it hides nothing
const ON_ROAD = { 'ei-ammunation': 2, 'ei-washpd': 2, 'ei-bayhotel-n': 2, 'wi-viceport': 2 };

// Does a footprint reach into the view from the road to a landmark's front door? Houses and trees stay out
export function blocksArrival(buildings, x, z, halfW = 0, halfD = 0) {
  return buildings.some((b) => {
    const [dx, dz] = [x - b.x, z - b.z];
    const far = 30 + Math.max(b.w, b.d) / 2 + halfW + halfD;
    if (Math.abs(dx) > far || Math.abs(dz) > far) return false; // asked tens of thousands of times while loading
    const [sin, cos] = [Math.round(Math.sin(facing(b))), Math.round(Math.cos(facing(b)))];
    const u = dx * cos - dz * sin;
    const out = dx * sin + dz * cos - (sin ? b.w : b.d) / 2;
    const [hu, ho] = sin ? [halfD, halfW] : [halfW, halfD];
    const reach = Math.min(13, (sin ? b.d : b.w) * 0.35);
    return Math.abs(u) - hu < reach && out + ho > 0 && out - ho < (ON_ROAD[b.id] ?? 30);
  });
}

// Villa garden walls, a gate gap in the middle: id -> metres from the front face, just inside the pavement
const WALL_AT = { 'si-villa-nw': 12, 'si-villa-ne': 12, 'si-villa-sw': 10, 'si-villa-se': 10, 'pi-mansion': 7 };
export const gardenWalls = (b) => (WALL_AT[b.id] ? [-5.3, 5.3].map((u) => ({ u, out: WALL_AT[b.id], len: 6.2 })) : []);

const box = (id, x, z, r, maxY) => ({ id, minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, maxY });

export function landmarkPosts(buildings) {
  const list = buildings.flatMap((b) => {
    const [sin, cos] = [Math.round(Math.sin(facing(b))), Math.round(Math.cos(facing(b)))];
    const half = (sin ? b.w : b.d) / 2;
    return inFront(b).map(([u, out, r, h], i) => box(`post-${b.id}-${i}`, b.x + u * cos + (half + out) * sin, b.z - u * sin + (half + out) * cos, r, h));
  });
  for (const b of buildings) {
    // villas look along z, so a wall runs along x
    const cos = Math.round(Math.cos(facing(b)));
    gardenWalls(b).forEach(({ u, out, len }, i) => {
      const [x, z] = [b.x + u * cos, b.z + (b.d / 2 + out) * cos];
      list.push({ id: `wall-${b.id}-${i}`, minX: x - len / 2, maxX: x + len / 2, minZ: z - 0.25, maxZ: z + 0.25, maxY: 1.2 });
    });
  }
  // Marina Pier 2: lamp posts along both edges and the two legs of its arch
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) list.push(box(`post-pier-${side}-${i}`, 130 - 23.5 + i * 6.2, 256 + side * 11.2, 0.25, 1.2));
    list.push(box(`post-pier-arch-${side}`, 152, 256 + side * 11.4, 0.45, 7));
  }
  // festoon poles round the dance floor of Club Meridian
  for (const x of [-2.9, 2.9]) for (const z of [-6.9, 6.9]) list.push(box(`post-patio-${x}-${z}`, 276 + x, -102 + z, 0.12, 3.4));
  return list;
}
