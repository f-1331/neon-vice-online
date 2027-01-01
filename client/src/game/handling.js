// The pure parts of how vehicles drive, so they can be tested without a scene
import { ROADS } from '../config/worldData.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Yaw rate in rad/s at full lock: nothing at a standstill, quickest in town, calmer the faster you go */
export function steerRate(turnRate, speed, drifting = false, fullAt = 6) {
  const v = Math.abs(speed);
  const calm = 1 / (1 + Math.max(0, v - 12) * (drifting ? 0.012 : 0.045));
  return turnRate * Math.min(1, v / fullAt) * calm;
}

/** Strong off the line, tapering towards top speed, so gears and weight can be felt */
export const enginePull = (accel, speed, maxSpeed) => accel * (0.8 - 0.5 * clamp01(speed / maxSpeed) ** 2);

/**
 * A body touching something whose surface faces (nx, nz): lose only the speed that points into it and
 * turn the nose along it, so a glancing hit slides instead of sticking. `into` is the impact speed.
 */
export function slideAlong(car, nx, nz, dt) {
  const vn = car.vx * nx + car.vz * nz;
  const into = Math.max(0, -vn);
  if (into > 0) {
    const bounce = into > 7 ? 1.25 : 1;
    car.vx -= vn * nx * bounce;
    car.vz -= vn * nz * bounce;
  }
  const dir = car.speed < 0 ? -1 : 1;
  const fx = Math.sin(car.yaw);
  const fz = Math.cos(car.yaw);
  const facing = (fx * nx + fz * nz) * dir; // -1 nose first, 0 alongside
  if (facing >= 0) return into;
  if (facing > -0.97) {
    // Turn the nose towards the way along the wall that it already leans to
    const side = (fz * nx - fx * nz) * dir;
    car.yaw += (side > 0 ? 1 : -1) * Math.min(Math.asin(-facing), dt * 3);
    car.speed *= Math.max(0, 1 - (0.3 - 1.2 * facing) * dt);
    if (into > 3) car.speed = dir * Math.min(Math.abs(car.speed), Math.hypot(car.vx, car.vz) * 0.9 + 1);
  } else {
    car.speed = car.vx * fx + car.vz * fz;
  }
  return into;
}

// Half length and half width of a body: its collision radius is far too short for the long ones and far too fat at the sides
const LONG = { bus: 5.1, firetruck: 4.2, limo: 3.7, boxtruck: 3.5, rhino: 3.3, trawler: 4.8, ambulance: 2.7, scooter: 1, chopper: 1.3, pcj600: 1.1, maverick: 3, hunter: 3.6, dodo: 3.4, skimmer: 3.4 };
const WIDE = { rhino: 1.7, trawler: 1.6, maverick: 2.4, hunter: 2.7, dodo: 2.8, skimmer: 2.8 };
export const halfLength = (model) => LONG[model] || 2.4;
export const halfWidth = (model) => WIDE[model] || (halfLength(model) < 1.5 ? 0.45 : halfLength(model) > 3 ? 1.2 : 0.95);

/**
 * From body A to body B, each a line down its middle (heading `yaw`, half `h` long): the shortest way between the
 * two lines, written into `out`. Long narrow cars touch where they look like touching, not where circles round them would.
 */
export function bodyGap(ax, az, ayaw, ah, bx, bz, byaw, bh, out) {
  const ux = Math.sin(ayaw), uz = Math.cos(ayaw), vx = Math.sin(byaw), vz = Math.cos(byaw);
  const dx = bx - ax, dz = bz - az;
  out.d = Infinity;
  // The nearest pair always has an end of one line in it (crossed lines count as touching where an end is nearest)
  for (let i = 0; i < 4; i++) {
    const end = i & 1 ? 1 : -1;
    let s, t;
    if (i < 2) {
      s = end * ah;
      t = Math.max(-bh, Math.min(bh, (ux * s - dx) * vx + (uz * s - dz) * vz));
    } else {
      t = end * bh;
      s = Math.max(-ah, Math.min(ah, (dx + vx * t) * ux + (dz + vz * t) * uz));
    }
    const x = dx + vx * t - ux * s, z = dz + vz * t - uz * s;
    const d = Math.hypot(x, z);
    if (d < out.d) {
      out.d = d;
      out.x = x;
      out.z = z;
    }
  }
  return out;
}

/** A gearbox for the ear: revs climb inside each gear and drop at the change */
const GEARS = [0, 0.16, 0.33, 0.52, 0.74, 1.01];
export function gearRevs(speedNorm) {
  const s = clamp01(speedNorm);
  const g = GEARS.findIndex((top) => s < top) || 1;
  const into = (s - GEARS[g - 1]) / (GEARS[g] - GEARS[g - 1]);
  return g === 1 ? into * 0.8 : 0.3 + g * 0.06 + into * (0.7 - g * 0.06);
}

/** Speed a traffic car wants with something `ahead` metres in front that it must stop `stopAt` metres short of */
export const followSpeed = (cruise, ahead, stopAt) => cruise * clamp01((ahead - stopAt) / (4 + cruise * 0.55));

/**
 * Metres to the stop line of a red light in front of a car at `pos` in lane `line`, or Infinity. A lamp
 * (`_lastGreen`, at the middle of its crossing) shows the north-south colour; the crossing road has the other.
 */
export function redAhead(signals, axis, line, pos, dir) {
  for (const s of signals) {
    if ((axis === 'z') === (s._lastGreen !== false)) continue;
    if (Math.abs(line - (axis === 'z' ? s.x : s.z)) > 9) continue;
    const ahead = ((axis === 'z' ? s.z : s.x) - pos) * dir - 13;
    // a car that rolls a little over the line must stay held, not drive off
    if (ahead > -2.5 && ahead < 30) return ahead;
  }
  return Infinity;
}

/** Where a car is on its way round a corner: a cubic from where it left the lane to where it joins the next, `t` 0..1 */
export function bendPoint(b, t, out) {
  const u = 1 - t;
  const [a, c, d, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  out.x = a * b.x0 + c * b.x1 + d * b.x2 + e * b.x3;
  out.z = a * b.z0 + c * b.z1 + d * b.z2 + e * b.z3;
  return out;
}

/** A bend from (x0, z0) heading (fx, fz) to (x3, z3) heading (gx, gz); `reach` is how far the handles stick out */
export function makeBend(x0, z0, fx, fz, x3, z3, gx, gz, reach) {
  const bend = { x0, z0, x1: x0 + fx * reach, z1: z0 + fz * reach, x2: x3 - gx * reach, z2: z3 - gz * reach, x3, z3, t: 0, len: 0 };
  const p = { x: x0, z: z0 };
  for (let i = 1, px = x0, pz = z0; i <= 8; i++, px = p.x, pz = p.z) {
    bendPoint(bend, i / 8, p);
    bend.len += Math.hypot(p.x - px, p.z - pz);
  }
  return bend;
}

/** On tarmac or the kerb beside it (skid marks and white smoke there, dust elsewhere) */
export function onRoad(x, z) {
  return (
    ROADS.vertical.some((r) => Math.abs(x - r.x) < r.width / 2 + 3 && z > r.minZ && z < r.maxZ) ||
    ROADS.horizontal.some((r) => Math.abs(z - r.z) < r.width / 2 + 3 && x > r.minX && x < r.maxX)
  );
}
