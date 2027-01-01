// The HUD's timing rules, kept out of the components so they can be tested without a browser
export const FEED_TTL = 8000;

// A message is stamped the first time it can be seen, and leaves FEED_TTL later
export function freshFeed(items, seen, now, ttl = FEED_TTL, max = 4) {
  for (const item of items) if (!seen.has(item.id)) seen.set(item.id, now);
  return items.filter((item) => now - seen.get(item.id) < ttl).slice(-max);
}

// The first-steps card has done its job once the player has walked a few metres or taken a wheel
export const hasFoundFeet = (from, self, driving) =>
  Boolean(driving) || Boolean(from && self && Math.hypot(self.x - from.x, self.z - from.z) > 10);

// A map name steps up or down rather than print across another one; null means no room
export function placeLabel(placed, x, y, w, px = 1) {
  for (const dy of [0, -16, 16, -32, 32]) {
    const ly = y + dy * px;
    if (placed.every((o) => Math.abs(o.y - ly) >= 15 * px || Math.abs(o.x - x) >= (o.w + w) / 2 + 5 * px)) {
      placed.push({ x, y: ly, w });
      return ly;
    }
  }
  return null;
}
