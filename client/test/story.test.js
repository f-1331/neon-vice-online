import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { STORY_CHAPTERS } from '../src/config/storyMissions.js';
import { CAST, SCENES } from '../src/config/storyScenes.js';
import { BUILDING_AABBS, FENCE_AABBS, WORLD_BOUNDS, isPointInWater, isPointOnLand } from '../src/config/worldData.js';
import { PLACE_AABBS } from '../src/config/cityPlaces.js';
import { INITIAL_VEHICLES } from '../src/config/worldData.js';
import { getVehicleSpec } from '../src/config/vehicleSpecs.js';
import { MISSION_STAGES } from '../src/game/missionStages.js';

const WALLS = [...BUILDING_AABBS, ...FENCE_AABBS, ...PLACE_AABBS];
const gap = ({ x, z }, walls = WALLS) =>
  Math.min(...walls.map((a) => Math.hypot(Math.max(a.minX - x, 0, x - a.maxX), Math.max(a.minZ - z, 0, z - a.maxZ))));
const ENGINE_KINDS = ['goto', 'eliminate', 'boss_fight', 'race', 'convoy_destroy', 'destroy_targets', 'hold_zone', 'heat_escape'];

test('every cutscene belongs to a stage, has a known cast and stands on open ground', () => {
  for (const [key, { at, cast, lines, car }] of Object.entries(SCENES)) {
    const [id, part] = key.split(':');
    const chapter = STORY_CHAPTERS.find((c) => c.id === id);
    assert.ok(chapter && (part === 'end' || chapter.stages[Number(part)]), `${key}: no such stage`);
    assert.ok(isPointOnLand(at.x, at.z, 3), `${key}: not on land`);
    assert.ok(gap(at) >= 3.5, `${key}: ${gap(at).toFixed(1)} m from a wall`);
    assert.ok(cast.length >= 2 && cast.length <= 4 && cast.every((who) => CAST[who]), `${key}: cast`);
    if (car) assert.equal(getVehicleSpec(car.model).model, car.model, `${key}: car`);
    for (const [who, words, { act, view } = {}] of lines) {
      assert.ok(CAST[who], `${key}: who is ${who}?`);
      assert.ok(cast.includes(who) || view, `${key}: ${who} talks but is not there`);
      assert.ok(words.length > 2 && words.length < 170, `${key}: "${words}" does not fit the subtitle`);
      assert.ok(!act || ['point', 'angry'].includes(act), `${key}: act ${act}`);
      if (view) assert.ok(view.x > WORLD_BOUNDS.minX && view.x < WORLD_BOUNDS.maxX && view.z > WORLD_BOUNDS.minZ && view.z < WORLD_BOUNDS.maxZ);
    }
  }
  for (const c of STORY_CHAPTERS) assert.ok(Object.keys(SCENES).some((k) => k.startsWith(`${c.id}:`)), `${c.id} has no scene`);
});

test('every stage is a job the game knows, at a place that can be reached', () => {
  for (const c of STORY_CHAPTERS) {
    assert.ok(CAST[c.portrait], `${c.id}: portrait`);
    c.stages.forEach((s, i) => {
      const at = `${c.id} stage ${i}`;
      assert.ok(ENGINE_KINDS.includes(s.kind) || MISSION_STAGES[s.kind], `${at}: kind ${s.kind}`);
      for (const g of [...(s.waves || []).flat(), ...(s.subjects || [])]) {
        assert.ok(isPointOnLand(g.x, g.z, 1) && gap(g) >= 0.5, `${at}: ${g.id || g.name || g.cast} is stuck`);
      }
      for (const p of s.checkpoints || []) {
        if (s.afloat) assert.ok(isPointInWater(p.x, p.z, 4), `${at}: ${p.label} is dry`);
        if (p.y) {
          const below = WALLS.filter((a) => gap(p, [a]) < 9).map((a) => a.maxY || 0);
          assert.ok(p.y > Math.max(0, ...below) + 5 && p.y <= 66, `${at}: ${p.label} cannot be flown through`);
        }
      }
      if (s.craft) {
        const have = INITIAL_VEHICLES.filter((v) => s.craft.kinds.includes(getVehicleSpec(v.model).category));
        assert.ok(have.length > 0, `${at}: the city has no ${s.craft.name}`);
      }
    });
  }
});

// A stand-in for the engine: only what the jobs look at
function play(stage, { model = 'pcj600', x = 0, z = 0 } = {}) {
  const e = {
    log: [],
    localState: { x, y: 0, z, vehicleId: model ? 'v' : null },
    localSeatRole: 'driver',
    carState: { speed: 0 },
    vehicles: new Map([['v', { meta: { model, name: 'Mine' }, current: { x, z } }]]),
    missionTargets: new Map(),
    missionGuards: new Map(),
    stageState: {},
    storyWaypointIdx: 0,
    mouseDown: false,
    _looksAt: () => true,
    _advanceStoryStage: () => e.log.push('done'),
    _failStage: (why) => e.log.push(why),
    _spawnMissionGuard: (g) => e.missionGuards.set(g.id, { ...g, alive: true, rig: { group: { position: g } } }),
  };
  e.tick = (dt = 0.1, n = 1) => {
    for (let i = 0; i < n; i++) MISSION_STAGES[stage.kind].update(e, stage, dt);
    return MISSION_STAGES[stage.kind].hud(e, stage);
  };
  return e;
}
const find = (kind, n = 0) => STORY_CHAPTERS.flatMap((c) => c.stages).filter((s) => s.kind === kind)[n];

test('the new jobs can be won, and lost', () => {
  const fast = play(find('keep_speed'));
  fast.tick(0.1, 30);
  assert.deepEqual(fast.log, [], 'standing still is not fast');
  fast.carState.speed = 20;
  fast.tick(0.1, 205);
  assert.equal(fast.log[0], 'done');

  const fragile = find('deliver', 1);
  assert.ok(fragile.fragile);
  const run = play(fragile, { model: 'admiral', x: 900, z: 900 });
  run.carState.speed = 30;
  run.tick();
  run.carState.speed = 27; // braking hard
  run.tick();
  assert.equal(run.stageState.cargo, 100);
  Object.assign(run, { easedOff: 6 }).carState.speed = 21; // letting go of the nitro
  run.tick();
  assert.equal(run.stageState.cargo, 100);
  run.easedOff = 0;
  for (let i = 0; i < 4; i++) {
    run.carState.speed = 30;
    run.tick();
    run.carState.speed = 4;
    run.tick();
  }
  assert.equal(run.log[0], fragile.fragile);
  const safe = play(fragile, { model: 'admiral' });
  for (const p of fragile.checkpoints) {
    Object.assign(safe.localState, { x: p.x, z: p.z });
    safe.tick();
  }
  assert.deepEqual(safe.log, ['done']);

  const walker = play(find('get_vehicle'), { model: 'admiral' });
  walker.tick();
  assert.deepEqual(walker.log, [], 'a sedan is not a motorbike');

  const shadow = play(find('tail'), { model: 'admiral' });
  const car = { x: 0, z: 40, alive: true, hp: 9, maxHp: 9, waiting: true };
  shadow.missionTargets.set('c', car);
  shadow.tick(0.1, 100);
  assert.equal(car.waiting, false);
  assert.deepEqual(shadow.log, []);
  car.z = 5;
  shadow.tick(0.1, 31);
  assert.equal(shadow.log[0], 'He saw you!');
  shadow.log.length = 0;
  Object.assign(car, { z: 40, arrived: true });
  shadow.tick();
  assert.equal(shadow.log[0], 'done');

  const shots = find('photo');
  const lens = play(shots, { model: null, x: shots.subjects[0].x + 20, z: shots.subjects[0].z });
  for (let i = 0; i < 4; i++) {
    lens.mouseDown = true;
    lens.tick(0.1, 3); // holding the button takes one picture
    lens.mouseDown = false;
    lens.tick();
  }
  assert.ok(lens.log.includes('done'));
  assert.equal(lens.stageState.taken.size, 3);
  const near = play(shots, { model: null, x: shots.subjects[0].x + 20, z: shots.subjects[0].z });
  near.tick();
  near.localState.x = shots.subjects[0].x;
  near.tick();
  near.stageState = {}; // the stage starts again with the player still there
  near.tick(0.1, 50);
  assert.deepEqual(near.log, ['They saw you!']);

  const stand = find('defend');
  const guard = play(stand, { model: null, x: stand.waypoint.x, z: stand.waypoint.z });
  for (const wave of stand.waves) {
    guard.tick(0.5, 9);
    assert.equal([...guard.missionGuards.values()].filter((g) => g.alive).length, wave.length);
    for (const g of guard.missionGuards.values()) g.alive = false;
  }
  guard.tick(0.5, 9);
  assert.equal(guard.log[0], 'done');
});

test('with friends every player sees a closing scene once, then the same next chapter', async () => {
  // the engine's imports leave out '.js', as Vite allows
  registerHooks({ resolve: (name, ctx, next) => next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.js` : name, ctx) });
  const { GameEngine } = await import('../src/game/GameEngine.js');
  const at = STORY_CHAPTERS.findIndex((c) => SCENES[`${c.id}:end`]);
  const { id } = STORY_CHAPTERS[at];
  const player = (mates) => {
    const log = [];
    const e = Object.assign(Object.create(GameEngine.prototype), {
      log, missionMode: 'coop', storyIndex: at, completedChapters: new Set(), sfx: { playMissionChime() {} }, world: { setMissionMarker() {} },
      _clearMissionEntities() {}, _syncCompletedWorldMarkers() {}, _saveProgress() {}, _dropScene() {},
      _findNextUncompletedChapterIndex: (i) => i,
      _playScene(key, then) { log.push(key); then(); },
      _startStoryChapter(i) { clearTimeout(this._chapterNextTimer); this._chapterNextTimer = null; this.storyIndex = i; log.push(i); },
      socket: { emit: (name, ev) => name === 'story:sync' && mates.forEach((m) => m.syncCoopStoryIndex(ev)) }, // the host hears itself at once
    });
    mates.push(e);
    return e;
  };
  const mates = [];
  const host = player(mates);
  const friend = player(mates);
  mock.timers.enable({ apis: ['setTimeout'] });
  host._completeCurrentChapter();
  assert.deepEqual(host.log, [], 'the host is still reading the reward');
  assert.deepEqual(friend.log, [`${id}:end`, at + 1]);
  mock.timers.tick(5300);
  mock.timers.reset();
  assert.deepEqual(host.log, [`${id}:end`, at + 1]);
});
