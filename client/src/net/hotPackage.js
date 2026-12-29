// Party game for rooms with 2+ players: grab the package, keep it, first to HOT_GOAL seconds wins.
// Identical copies live in server/src and client/src/net, so both room hosts follow the same rules.
export const HOT_GOAL = 60;
export const HOT_PRIZE = 500;
const REACH = 5;
const BREAK_MS = 15000;
const LOST_MS = 60000;

function freshRound(players, spots, now, random) {
  // Close enough to drive to quickly, too far to be standing on already
  const from = [...players.values()][0];
  const near = spots.filter((s) => {
    const d = Math.hypot(s.x - from.x, s.z - from.z);
    return d > 40 && d < 320;
  });
  const pool = near.length > 0 ? near : spots;
  const spot = pool[Math.floor(random() * pool.length)];
  return { phase: 'loose', x: spot.x, z: spot.z, holderId: null, winnerId: null, goal: HOT_GOAL, scores: {}, since: now, last: now };
}

export function tickHotPackage(hot, players, spots, now, random = Math.random) {
  if (players.size < 2) return null;
  if (!hot || (hot.phase === 'won' && now - hot.since >= BREAK_MS)) {
    hot = freshRound(players, spots, now, random);
    for (const p of players.values()) {
      if (!(p.ownedWeapons instanceof Set)) p.ownedWeapons = new Set(['fists']);
      p.ownedWeapons.add('pistol');
    }
  }
  const dt = Math.max(0, Math.min(0.25, (now - hot.last) / 1000));
  hot.last = now;
  if (hot.phase === 'won') return hot;

  if (hot.phase === 'held') {
    const holder = players.get(hot.holderId);
    if (!holder || !holder.alive) {
      hot.phase = 'loose';
      hot.holderId = null;
      hot.since = now;
      return hot;
    }
    hot.x = holder.x;
    hot.z = holder.z;
    hot.scores[holder.id] = (hot.scores[holder.id] || 0) + dt;
    if (hot.scores[holder.id] >= HOT_GOAL) {
      hot.phase = 'won';
      hot.winnerId = holder.id;
      hot.since = now;
      holder.cash = (holder.cash || 0) + HOT_PRIZE;
    }
    return hot;
  }

  let best = REACH;
  for (const p of players.values()) {
    const d = Math.hypot(p.x - hot.x, p.z - hot.z);
    if (p.alive && (p.y || 0) < 6 && d < best) {
      best = d;
      hot.phase = 'held';
      hot.holderId = p.id;
      hot.since = now;
    }
  }
  if (hot.phase === 'loose' && now - hot.since > LOST_MS) {
    return { ...freshRound(players, spots, now, random), scores: hot.scores };
  }
  return hot;
}

export function serializeHotPackage(hot) {
  if (!hot) return null;
  const scores = {};
  for (const id of Object.keys(hot.scores)) scores[id] = Math.floor(hot.scores[id]);
  return { phase: hot.phase, x: hot.x, z: hot.z, holderId: hot.holderId, winnerId: hot.winnerId, goal: hot.goal, scores };
}
