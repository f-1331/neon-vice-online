import { getVehicleSpec } from '../config/vehicleSpecs.js';

// The jobs that are more than driving to a place or clearing it out. Each has update(engine, stage, dt) and
// hud(engine, stage); `engine.stageState` is the stage's own memory and starts empty.

const KMH = 3.6;
const PHOTO = { near: 7, far: 48, aim: 0.11 };
const TAIL = { near: 14, far: 95, start: 60 };

const gapTo = (e, p) => Math.hypot(e.localState.x - p.x, e.localState.z - p.z);

export function myCraft(e) {
  return e.localState.vehicleId ? e.vehicles.get(e.localState.vehicleId)?.meta?.model || null : null;
}

// Is the player at the wheel of what the stage asks for?
export function inCraft(e, stage) {
  if (!stage.craft) return true;
  const model = myCraft(e);
  return Boolean(model) && e.localSeatRole === 'driver' && stage.craft.kinds.includes(getVehicleSpec(model).category);
}

// The nearest free one, for the map and the marker
export function nearestCraft(e, stage) {
  let best = null;
  let bestGap = Infinity;
  for (const v of e.vehicles.values()) {
    const { model, driverId, submerged, hp } = v.meta;
    if (driverId || submerged || (hp ?? 100) <= 0 || !stage.craft.kinds.includes(getVehicleSpec(model).category)) continue;
    const gap = gapTo(e, v.current);
    if (gap < bestGap) [best, bestGap] = [v, gap];
  }
  return best && { x: best.current.x, z: best.current.z, label: best.meta.name };
}

function needCraft(e, stage) {
  if (inCraft(e, stage)) return false;
  e.stageState.speed = null; // getting out is not a crash
  e.stageState.point = nearestCraft(e, stage);
  return true;
}

const getIn = (stage) => `Get in ${stage.craft.name}`;

const get_vehicle = {
  update(e, stage) {
    if (!needCraft(e, stage)) e._advanceStoryStage();
  },
  hud: (e, stage) => ({ label: stage.objective, point: e.stageState.point }),
};

const keep_speed = {
  update(e, stage, dt) {
    const s = e.stageState;
    if (needCraft(e, stage)) return;
    s.point = null;
    const fast = Math.abs(e.carState.speed) * KMH >= stage.minKmh;
    s.held = Math.max(0, (s.held || 0) + (fast ? dt : -dt * 0.8));
    if (s.held >= stage.holdSec) e._advanceStoryStage();
  },
  hud(e, stage) {
    if (!inCraft(e, stage)) return { label: getIn(stage), point: e.stageState.point };
    return { label: stage.objective, progress: Math.min(100, Math.round(((e.stageState.held || 0) / stage.holdSec) * 100)) };
  },
};

// Places to pass in order: on the road, on the water or through the air; `fragile` cargo breaks in crashes
const deliver = {
  update(e, stage) {
    const s = e.stageState;
    const stops = stage.checkpoints;
    s.cargo ??= 100;
    if (needCraft(e, stage)) return;
    const stop = stops[e.storyWaypointIdx];
    s.point = stop;
    if (stage.fragile) {
      const speed = Math.abs(e.carState.speed);
      const jolt = s.speed == null ? 0 : s.speed - speed - (e.easedOff || 0);
      s.speed = speed;
      if (jolt > 4) { // no brake takes this much off in one frame
        s.cargo = Math.max(0, s.cargo - jolt * 2);
        e.onToast?.(s.cargo > 0 ? `Careful! Cargo at ${Math.round(s.cargo)}%` : stage.fragile);
        if (s.cargo <= 0) return e._failStage(stage.fragile);
      }
    }
    const high = stop.y ? Math.abs((e.localState.y || 0) - stop.y) : 0;
    if (gapTo(e, stop) > (stop.y ? 15 : 11) || high > 13) return;
    e.storyWaypointIdx += 1;
    e.sfx?.playMissionChime?.();
    const next = stops[e.storyWaypointIdx];
    if (!next) return e._advanceStoryStage();
    s.point = next;
    e.onToast?.(`${stop.label}: done! Next: ${next.label}`);
  },
  hud(e, stage) {
    if (!inCraft(e, stage)) return { label: getIn(stage), point: e.stageState.point };
    const i = Math.min(e.storyWaypointIdx, stage.checkpoints.length - 1);
    const stop = stage.checkpoints[i];
    const extra = stop.y ? ` at ${stop.y} m, you are at ${Math.round(e.localState.y || 0)} m` : '';
    return {
      label: `${stop.label}${extra} (${i}/${stage.checkpoints.length})`,
      point: stop,
      progress: stage.fragile ? Math.round(e.stageState.cargo ?? 100) : null,
      progressName: 'Cargo',
    };
  },
};

// Keep a car in sight without being noticed
const tail = {
  update(e, stage, dt) {
    const s = e.stageState;
    const car = [...e.missionTargets.values()][0];
    if (!car) return;
    s.point = { x: car.x, z: car.z };
    s.alarm ??= 0;
    if (!car.alive || car.hp < car.maxHp) return e._failStage('He saw you!');
    const gap = gapTo(e, car);
    if (car.waiting) {
      if (gap > TAIL.start || !e.localState.vehicleId) return;
      car.waiting = false;
      e.onToast?.('There he goes. Keep your distance!');
    }
    if (car.arrived) return gap < TAIL.far ? e._advanceStoryStage() : e._failStage('You lost him!');
    s.near = gap < TAIL.near;
    s.far = gap > TAIL.far;
    s.alarm = Math.max(0, Math.min(100, s.alarm + dt * (s.near ? 34 : s.far ? 11 : -14)));
    if (s.alarm >= 100) e._failStage(s.near ? 'He saw you!' : 'You lost him!');
  },
  hud(e, stage) {
    const { near, far, alarm = 0, point } = e.stageState;
    return {
      label: near ? 'Too close! Drop back' : far ? 'Too far! Catch up' : stage.objective,
      point,
      progress: Math.round(alarm),
      progressName: 'Suspicion',
    };
  },
};

// Three faces, one picture each: on foot, from a distance, with nothing in between
const photo = {
  update(e, stage) {
    const s = e.stageState;
    s.taken ||= new Set();
    const left = stage.subjects.filter((p, i) => !s.taken.has(i));
    if (!left.length) return e._advanceStoryStage();
    s.point = left[0];
    const { clicked } = s; // noted by the engine at the click itself: a quick one can fall between two slow frames
    s.clicked = false;
    const nearest = Math.min(...stage.subjects.map((p) => gapTo(e, p)));
    const close = nearest < PHOTO.near;
    if (close && s.hidden) return e._failStage('They saw you!');
    s.hidden ||= !close; // after that, no second warning until the player has stepped back
    s.tooClose = close;
    s.aimed = close || e.localState.vehicleId ? -1 : stage.subjects.findIndex((p, i) => !s.taken.has(i) && gapTo(e, p) < PHOTO.far && e._looksAt(p.x, 1.5, p.z, PHOTO.aim));
    if (!clicked || s.aimed < 0) return;
    s.taken.add(s.aimed);
    e.sfx?.playSwitchClick?.();
    e.onToast?.(`📸 Got it! ${s.taken.size}/${stage.subjects.length}`);
  },
  hud(e, stage) {
    const { aimed = -1, taken, point, tooClose } = e.stageState;
    const count = `(${taken?.size || 0}/${stage.subjects.length})`;
    if (tooClose) return { label: 'Too close! Step back before they see you', point: null };
    return { label: aimed >= 0 ? `Click to take the picture ${count}` : `${stage.objective} ${count}`, point };
  },
};

// Waves of attackers; the place is lost if the player stays away from it
const defend = {
  update(e, stage, dt) {
    const s = e.stageState;
    s.wave ??= -1;
    s.pause ??= 2;
    s.away = gapTo(e, stage.waypoint) > stage.waypoint.radius ? (s.away || 0) + dt : 0;
    if (s.away > 15) return e._failStage('You left the studio alone!');
    if ([...e.missionGuards.values()].some((g) => !g.rampage && g.alive)) return;
    s.pause -= dt;
    if (s.pause > 0) return;
    s.wave += 1;
    s.pause = 3.5;
    if (s.wave >= stage.waves.length) return e._advanceStoryStage();
    for (const g of stage.waves[s.wave]) e._spawnMissionGuard(g);
    e.onToast?.(`Wave ${s.wave + 1} of ${stage.waves.length}!`);
  },
  hud(e, stage) {
    const { wave = 0, away = 0 } = e.stageState;
    let left = 0;
    let point = stage.waypoint;
    for (const g of e.missionGuards.values()) {
      if (g.rampage || !g.alive) continue;
      if (!left) point = g.rig.group.position;
      left += 1;
    }
    if (away > 0) return { label: `Go back! ${Math.max(0, Math.ceil(15 - away))} s`, point: stage.waypoint };
    return { label: `${stage.objective}: wave ${Math.max(1, Math.min(stage.waves.length, wave + 1))}/${stage.waves.length}, ${left} left`, point: { x: point.x, z: point.z } };
  },
};

export const MISSION_STAGES = { get_vehicle, keep_speed, deliver, tail, photo, defend };
