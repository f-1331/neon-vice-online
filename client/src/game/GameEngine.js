import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { drawSeen, hideTinyMeshes, resolutionGovernor } from './renderCost.js';
import { FarCars } from './FarCars.js';
import { FarPeople } from './FarPeople.js';

// 1986 Solmar Cinema Color Grading LUT Shader (Video Technique 6/6: Filmic contrast + teal/amber split-tone + subtle vignette)
const VICE_CINEMA_LUT_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uNight: { value: 0.0 },
    uVignette: { value: 0.22 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uNight;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 c = tex.rgb;
      // Crisp filmic S-curve contrast
      c = clamp((c - 0.5) * 1.07 + 0.5, 0.0, 2.0);
      // Warm golden-amber highlights + deep teal-indigo shadows (1986 Solmar cinema palette)
      float luma = dot(c, vec3(0.299, 0.587, 0.114));
      vec3 shadowTint = mix(vec3(0.94, 0.99, 1.06), vec3(0.86, 0.96, 1.12), uNight);
      vec3 hiTint = mix(vec3(1.06, 1.01, 0.95), vec3(1.08, 0.95, 1.06), uNight);
      c *= mix(shadowTint, hiTint, smoothstep(0.18, 0.82, luma));
      // Subtle saturation lift
      float l2 = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l2), c, 1.10);
      // Soft optical cinema lens vignette
      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * uVignette * 2.1;
      c *= clamp(vig, 0.72, 1.0);
      gl_FragColor = vec4(c, tex.a);
    }
  `,
};
import { drawCity, ViceCityWorld } from './ViceCityWorld';
import { drawBeach } from './BeachLife';
import { refill } from './cardLoss';
import { CollisionSystem, resolveVehicleBody } from './CollisionSystem';
import { CharacterRig, getSharedCharacterShadowMaterial, prebuildStreetPeople, streetLook } from './CharacterMesh';
import { VehicleRig } from './VehicleMesh';
import { PoliceUnitRig } from './PoliceMesh';
import { TrafficSystem } from './TrafficSystem';
import { steerRate, enginePull, slideAlong, onRoad, bodyGap, halfLength, halfWidth } from './handling.js';
import { CombatEffects } from './CombatEffects';
import { groundHaloGeometry, targetArrowGeometry, targetHaloGeometry } from './PickupModels.js';
import { CityLandmarks } from './CityLandmarks';
import { MALIBU_VIP_CONFIG, MalibuVipLounge } from './MalibuVipLounge';
import { AtmosphereFX } from './AtmosphereFX';
import { CameraDirector } from './CameraDirector';
import { StuntSystem } from './StuntRamps';
import { SoundFX } from './SoundFX';
import { computeShortestRoadRoute, sampleRouteChevrons } from './RoadNavigator';
import { createSunsetEnvMap } from './ProceduralTextures';
import { loadSaveData, writeSaveData } from '../net/SaveManager';
import * as WorldData from '../config/worldData';
import {
  BUILDING_AABBS,
  CAR_DEALERSHIPS,
  GAS_STATIONS,
  OCEAN_BOUNDS,
  PAY_N_SPRAY,
  SAFE_SPAWNS,
  WEAPON_STATS,
  WORLD_BOUNDS,
  clampToNearestLand,
  clampToNearestWater,
  isPointInWater,
  isPointOnLand,
} from '../config/worldData';
import { getFuelTypeInfo, getVehicleSpec, isBikeModel, isBoatModel } from '../config/vehicleSpecs';

const isHeliModel = (m) => m === 'maverick' || m === 'hunter';
const isPlaneModel = (m) => m === 'skimmer' || m === 'dodo';
const isAircraftModel = (m) => isHeliModel(m) || isPlaneModel(m);
import { STORY_CHAPTERS } from '../config/storyMissions';
import { CAST, SCENES } from '../config/storyScenes';
import { Cutscene } from './Cutscene';
import { MISSION_STAGES } from './missionStages';
import * as SideActivities from '../config/sideActivities';
import { EASTER_EGGS } from '../config/easterEggs';
import * as Economy from '../config/economy';
import { MISSION_START_MARKERS, PROPERTIES, VIP_DELIVERIES } from '../config/economy';

const _vehicleGap = { x: 0, z: 0, d: 0 };

const HIDDEN_PACKAGES = SideActivities.HIDDEN_PACKAGES || [];
const STUNT_BONUS_TEXT = SideActivities.STUNT_BONUS_TEXT || 'UNIQUE STUNT BONUS +$400!';
const STUNT_REWARD = SideActivities.STUNT_REWARD ?? 400;
const RAMPAGE_MISSIONS = SideActivities.RAMPAGE_MISSIONS || [];
const STREET_RACES = SideActivities.STREET_RACES || [];

const OWNED_PROPS_FALLBACK_KEY = 'neon_vice_owned_props_v1';

const CLASSIC_CHEAT_CODES = [
  'IRONTIDE',
  'DRYWHEELS',
  'PATCHMEUP',
  'THICKSKIN',
  'COOLDOWN',
  'FIREWORKS',
  'SKYTRAFFIC',
  'FULLCLIP',
];

const WALK_SPEED = 7.2;
const SPRINT_SPEED = 17.5; // Classic Solmar fast sprint (~63 km/h)
const SUPER_SPRINT_SPEED = 24.0; // Tap-Shift burst faster than city traffic (~86 km/h!)
const EXHAUSTED_SPEED = 5.0; // Winded / zadihatsa slow jog
const JUMP_VELOCITY = 8.4;
const GRAVITY = 22.0;
const SEND_INTERVAL_MS = 33; // Silky 30Hz velocity-synced multiplayer updates

const CAR_MAX_SPEED = 35.0;
const CAR_NITRO_SPEED = 47.0; // ~169 km/h with Turbo Nitro!
const CAR_ACCEL = 22.5;
const CAR_BRAKE = 34.0;
const CAR_DRAG = 6.2;
const CAR_STEER_RATE = 2.45;
const CAR_DRIFT_STEER_MULT = 1.35;
const INTRO_DURATION = 5.5;

const TAXI_DESTINATIONS = [
  { name: 'Ocean View Hotel', x: 288, z: 148 },
  { name: 'Club Meridian', x: 286, z: -102 },
  { name: 'Northgate Mall', x: 286, z: -355 },
  { name: 'Marlow House', x: 0, z: 68 },
  { name: "Marina Yacht Pier", x: 128, z: 256 },
  { name: 'Gulfstream Stadium', x: -322, z: -355 },
  { name: 'Gulfside Motors', x: -322, z: 148 },
  { name: "Halloran Int'l Airport", x: -340, z: 332 },
];

const VIGILANTE_ROADS = [
  // Ocean Drive (x = 305)
  { x: 305, z: -340 },
  { x: 305, z: -220 },
  { x: 305, z: -102 },
  { x: 305, z: 20 },
  { x: 305, z: 148 },
  { x: 305, z: 274 },
  // Washington Ave (x = 195)
  { x: 195, z: -320 },
  { x: 195, z: -165 },
  { x: 195, z: -38 },
  { x: 195, z: 78 },
  { x: 195, z: 222 },
  { x: 195, z: 330 },
  // 4 Solmar Bay Causeway Bridges (z = -295, -165, 78, 222)
  { x: 0, z: -295 },
  { x: 0, z: -165 },
  { x: 0, z: 78 },
  { x: 0, z: 222 },
  // Bayshore Blvd (x = -195)
  { x: -195, z: -320 },
  { x: -195, z: -165 },
  { x: -195, z: -38 },
  { x: -195, z: 78 },
  { x: -195, z: 222 },
  // Mainland Ave (x = -305)
  { x: -305, z: -340 },
  { x: -305, z: -220 },
  { x: -305, z: -102 },
  { x: -305, z: 20 },
  { x: -305, z: 148 },
  { x: -305, z: 278 },
];

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class GameEngine {
  constructor({
    container,
    selfId,
    initialSnapshot,
    socket,
    onPointerLockChange,
    onHudFrame,
    onHitmarker,
    onStoryEvent,
    onToast,
    onOpenShop,
    onOpenCasino,
    onCycleRadio,
    onReady,
    onCardLost,
  }) {
    this.container = container;
    this.selfId = selfId;
    this.socket = socket;
    this.onPointerLockChange = onPointerLockChange;
    this.onHudFrame = onHudFrame;
    this.onHitmarker = onHitmarker;
    this.onStoryEvent = onStoryEvent;
    this.onToast = onToast;
    this.onOpenShop = onOpenShop;
    this.onOpenCasino = onOpenCasino;
    this.onCycleRadio = onCycleRadio;
    this.onReady = onReady;
    this.onCardLost = onCardLost;

    this.destroyed = false;
    this.inputEnabled = true;
    this.simPaused = false;
    this.localSeatRole = null;
    this._crimeHeat = 0;
    this._engineFireDamageTimer = 0;
    this._planePitch = 0;
    this._planeStall = false;
    this._lastCrashDmgAt = 0;
    this.pointerLocked = false;
    this.mouseDown = false;
    this.rightDragging = false;
    this.lastDragX = 0;
    this.lastDragY = 0;
    this.keys = new Set();
    this.lastVehicleHintAt = 0;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.currentFps = 60;
    this._lowFpsSec = 0;
    this._autoDroppedQuality = false;
    this._appliedQuality = null;
    this._trafficObstacles = [];
    this.gamepadPrevBtn = {};

    this.camYaw = Math.PI * 1.5;
    this.camPitch = 0.24;
    this.camDistance = 5.2;

    this.localState = {
      x: 288,
      y: 0,
      z: 148,
      vy: 0,
      yaw: Math.PI / 2,
      onGround: true,
      swimming: false,
      anim: 'idle',
      alive: true,
      weapon: 'fists',
      vehicleId: null,
    };
    this.swimRippleTimer = 0;
    this.swimSplashTimer = 0;
    this.headlightsOn = true;
    this.lastMissionMarkerAt = 0;
    this.empireIncomeTimer = 30.0;
    this.gpsArrow = null;
    this._gpsArrowDisposables = [];
    this.activeGpsRoute = null;
    this._gpsRouteNextAt = 0;
    this._gpsRouteLastKey = '';
    this._gpsRoadMesh = null;
    this._gpsRoadMat = null;
    this._gpsRoadDummy = new THREE.Object3D();

    this.ammo = {
      fists: Infinity,
      pistol: WEAPON_STATS.pistol.magSize,
      smg: WEAPON_STATS.smg.magSize,
      shotgun: WEAPON_STATS.shotgun.magSize,
      rpg: WEAPON_STATS.rpg.magSize,
      sniper: WEAPON_STATS.sniper.magSize,
    };
    this.reserveAmmo = {
      fists: Infinity,
      pistol: 48,
      smg: 96,
      shotgun: 24,
      rpg: 6,
      sniper: 18,
    };
    this.ammoState = this.ammo;
    this.reloadingUntil = 0;
    this.lastShotTime = 0;
    this.sniperScopeToggle = false;
    this.playerSirenOn = false;
    this._playerSirenTimer = 0;
    this._prevWantedStars = 0;
    this.flatTireTimer = 0;
    this._flatSparkTimer = 0;
    this._spikeStrips = [];
    this._nextRoadblockAt = 0;
    this.sideJob = null;
    this.sideJobMarker = null;
    this.nearPayphone = null;
    this.nearHealKiosk = null;
    this.nearAmmuNation = null;
    this.nearCasino = null;
    this.nearGasStation = null;
    this.nearDealership = null;
    this.inMalibuVip = false;
    this.nearVipAction = null;
    this.nearStreetRace = null;
    this._lastAirborneMissionHintAt = 0;
    this._lastFootMissionHintAt = 0;
    this._lastDriveByNoGunAt = 0;
    this._lastEmptyFuelToastAt = 0;
    this._lastPoleSnapAt = 0;
    this._driveByReloadWeapon = null;
    this.stamina = 100;
    this.staminaExhausted = false;
    this.superSprinting = false;
    this._shiftTapBoostSec = 0;
    this._lastShiftTapAt = 0;
    this._pantCooldown = 0;
    this._sprintStepTimer = 0;
    this.nearSubmergedVehicle = null;
    this.towingVehicleId = null;
    this._towCableMesh = null;
    this._towEmitTimer = 0;
    this._towShoreTimer = 0;
    this._towDistToShore = null;
    this._towVecStart = new THREE.Vector3();
    this._towVecEnd = new THREE.Vector3();
    this._towVecDir = new THREE.Vector3();
    this._towUpAxis = new THREE.Vector3(0, 1, 0);
    this.ownedWeapons = new Set(['fists']);
    this.ownedOutfits = new Set(['tommy-hawaiian']);
    this.ownedHairStyles = new Set(['pompadour']);
    this.ownedAccessories = new Set(['aviators', 'none']);
    this.localHairStyle = 'pompadour';
    this.localHairColor = null;
    this.localAccessory = 'aviators';
    this.ownedPerks = new Set();
    this.swimOxygen = 100;
    this._drownDmgTimer = 0;
    this.colaBuffSec = 0;
    this.bodyguard = null; // Live 3D hired Bram Okafor AI Bodyguard!
    this.challengeIndex = 0;
    this.challengeProgress = 0;
    this.heliHeat = 0;
    this._heliOverheated = false;
    this._aaMissileTimer = 2.8;
    this._submergedSec = 0;
    this._lastExplosionSelfDmgAt = 0;
    this.bustProgress = 0;
    this._stallAlarmTimer = 0;
    this._wasThrottlingFast = false;
    this._bubbleTimer = 0;
    this.activeCutscene = null;
    this._seenScenes = new Set();
    this.stageState = {}; // what the running stage remembers, see missionStages.js
    this._stageProps = [];
    this._sceneHides = [];
    this.missionMode = initialSnapshot?.room?.missionMode === 'individual' ? 'individual' : 'coop';
    this._lastLocalX = 288;
    this._lastLocalZ = 148;
    this._localVelX = 0;
    this._localVelZ = 0;
    this._lastPayphoneRingAt = 0;
    this._hitContractCount = 0;
    this.stuntSlowMo = false;
    this.heliRotorSpin = 0;
    this.heliMode = 'GROUND';
    this.heliAgl = 0;
    this.heliCanLand = true;
    this.heliLandingRing = null;
    this._heliShotCount = 0;
    this.parachuteActive = false;
    this.parachuteRig = null;

    // Vehicle + Nitro + Stunt state
    this.carState = {
      id: null,
      x: 0,
      y: 0,
      z: 0,
      vy: 0,
      yaw: 0,
      vx: 0,
      vz: 0,
      speed: 0,
      steer: 0,
      drifting: false,
      nitroActive: false,
      airTime: 0,
      stuntActive: false,
      wasOnRamp: false,
      lastRampName: null,
    };
    this.nitroCharge = 100; // 0..100%
    this.wasNitroActive = false;
    this.driftSmokeTimer = 0;
    this.skidTimer = 0;
    this.damageSmokeTimer = 0;
    this.lastTrafficBumpAt = 0;
    this.vehicleToggleBusy = false;
    this.lastPayNSprayAt = 0;
    this.lastSirenPulseAt = 0;
    this.localWantedStars = 0;
    this.lastHelicopter = null;
    this._heliFireCooldown = 2.4;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.lightningFlash = 0;
    this.lastTankShotTime = 0;
    this.lastDriveByShotTime = 0;
    this.lastCrimeReportAt = 0;
    this.lastSaveCassetteAt = 0;
    this.trafficSmokeTimer = 0;
    this.waterWakeTimer = 0;
    this.wheeliePitch = 0;
    this._cheatBuffer = '';
    this.cheats = {
      seaways: false,
      flyingCars: false,
      nutterTools: false,
    };

    this.remotePlayers = new Map();
    this.vehicles = new Map();
    this.policeUnits = new Map();
    this.missionGuards = new Map(); // Active story, boss, SWAT & rampage enemies
    this.missionTargets = new Map(); // Active convoy & destructible mission target vehicles
    this.raceRivals = []; // Live 3D AI street racing supercars
    this.hostId = initialSnapshot?.room?.hostId || null;

    // 7-Chapter Multi-Stage Story + Open-World Rampage & Street Race State
    this.storyIndex = 0;
    this.storyStageIdx = 0;
    this.storyWaypointIdx = 0;
    this.storyHoldSec = 0;
    this.storyTimerLeft = 0;
    this.storyCompletedAll = false;
    this._chapterNextTimer = null;
    this._holdOutToastAt = 0;
    this.activeRampage = null;
    this.activeStreetRace = null;
    this._rampageCooldownUntil = 0;
    this._streetRaceCooldownUntil = 0;
    this._aiOrigin = new THREE.Vector3();
    this._aiDir = new THREE.Vector3();
    this._aiHit = new THREE.Vector3();

    // 3D Cinematic Intro Cutscene & Custom GPS Waypoint
    this.introActive = true;
    this.introTime = 0;
    this.customWaypoint = null;
    this._introPos = new THREE.Vector3();
    this._introLook = new THREE.Vector3();
    this._introFollowPos = new THREE.Vector3();
    this._introFollowLook = new THREE.Vector3();
    this._deathCamPos = new THREE.Vector3();
    this._deathCamLook = new THREE.Vector3();

    // Three.js Renderer & Scene
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      65,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      1500
    );

    const saved = loadSaveData();
    this.localHairStyle = saved.hairStyle || 'pompadour';
    this.localHairColor = saved.hairColor || null;
    this.localAccessory = saved.accessory || 'aviators';
    this.ownedOutfits = new Set(['tommy-hawaiian', ...(Array.isArray(saved.ownedOutfits) ? saved.ownedOutfits : [])]);
    this.ownedHairStyles = new Set(['pompadour', ...(Array.isArray(saved.ownedHairStyles) ? saved.ownedHairStyles : [])]);
    this.ownedAccessories = new Set(['aviators', 'none', ...(Array.isArray(saved.ownedAccessories) ? saved.ownedAccessories : [])]);
    this.ownedPerks = new Set(Array.isArray(saved.ownedPerks) ? saved.ownedPerks : []);
    this.graphicsQuality =
      saved.graphics === 'low' || saved.graphics === 'balanced' || saved.graphics === 'high'
        ? saved.graphics
        : 'balanced';
    this.renderer = new THREE.WebGLRenderer({
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    // Reading shader logs forces a synchronous compile of every program (froze the tab for ~30s)
    this.renderer.debug.checkShaderErrors = false;
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // Real Sunset Reflections on clearcoat cars, chrome rims, glass & aviator sunglasses!
    this.envRT = createSunsetEnvMap(this.renderer);

    // Lazy Cinematic 1980s Neon Bloom Post-Processing Pipeline (only created on 'high'!)
    this.composer = null;
    this.bloomPass = null;

    this.collision = new CollisionSystem();
    this.world = new ViceCityWorld(this.scene);
    this._applyGraphicsPreset(this.graphicsQuality);
    this._orderShaders(); // the graphics card works on the city's while the rest is being built here
    this._initSideJobMarker();
    this._initGpsArrow();
    this._initHeliLandingRing();
    this.landmarks = new CityLandmarks(this.scene);
    this.malibuVip = new MalibuVipLounge(this.scene);
    this.atmosphereFX = new AtmosphereFX(this.scene);
    this.collectedPackages = new Set(saved.collectedPackages || []);
    this.discoveredEggs = new Set(Array.isArray(saved.discoveredEggs) ? saved.discoveredEggs : []);
    this.ownedProperties = this._loadOwnedProperties(saved);
    this.completedChapters = new Set(Array.isArray(saved.completedChapters) ? saved.completedChapters : []);
    this.completedRampages = new Set(Array.isArray(saved.completedRampages) ? saved.completedRampages : []);
    this._syncCompletedWorldMarkers();
    this.stuntCount = saved.stuntsCompleted || 0;
    this.stunts = new StuntSystem(this.scene);
    this.stunts.setCollectedIds(this.collectedPackages);
    this.cameraDirector = new CameraDirector(this.camera, this.collision);
    this.traffic = new TrafficSystem(this.scene);
    this.traffic.signals = this.world.trafficLights;
    this.traffic.camera = this.camera;
    this.farCars = new FarCars(this.scene);
    this.farPeople = new FarPeople(this.scene, getSharedCharacterShadowMaterial());
    this.effects = new CombatEffects(this.scene);
    this.sfx = new SoundFX();

    const me = initialSnapshot?.players?.find((p) => p.id === selfId);
    if (me) {
      this.localState.x = me.x;
      this.localState.y = me.y;
      this.localState.z = me.z;
      this.localState.yaw = me.yaw;
      this.localState.weapon = me.weapon || 'fists';
      this.localState.alive = me.alive !== false;
      this.camYaw = me.yaw + Math.PI;
    }

    this.localNickname = me?.nickname || 'Player';
    this.localOutfitId = me?.outfit || 'vice-white';
    this.localRig = new CharacterRig({
      nickname: this.localNickname,
      outfitId: this.localOutfitId,
      isLocal: true,
      isHost: this.hostId === selfId,
    });
    this.localRig.group.position.set(this.localState.x, this.localState.y, this.localState.z);
    this.localRig.group.rotation.y = this.localState.yaw;
    this.localRig.setWeapon(this.localState.weapon);
    this.scene.add(this.localRig.group);

    if (initialSnapshot) {
      this.applySnapshot(initialSnapshot);
    }

    this._bindEvents();
    const roomSharedIdx = Number.isFinite(Number(initialSnapshot?.room?.sharedStoryIndex))
      ? Number(initialSnapshot.room.sharedStoryIndex)
      : null;
    const initialStory =
      this.missionMode === 'coop' && roomSharedIdx !== null
        ? roomSharedIdx
        : saved.storyIndex || 0;
    const nextUnfinished = this._findNextUncompletedChapterIndex(initialStory);
    if (nextUnfinished === -1) {
      this._startStoryChapter(STORY_CHAPTERS.length);
    } else {
      this._startStoryChapter(nextUnfinished);
    }

    this.clock = new THREE.Clock();
    this.elapsedSec = 0;
    this.timeOfDay = 9.5; // a full bright day first, sunset about nine minutes in
    this._timeSyncAccum = 0;
    this._lastTrafficNight = null;
    this.lastSendTime = 0;
    this.lastHudEmit = 0;
    this.world.setTimeOfDay?.(this.timeOfDay);
    this._updateCamera(0.016);
    this._emitHudSnapshot(performance.now() + 100);
    this.farCars.prebuild([...this.vehicles.values(), ...this.traffic.cars]);
    this.sfx._ctx(); // opening the sound device takes half a second: now, not at the first sound of the first mission
    this._orderShaders('compileAsync')
      .catch((err) => console.warn('Shader precompile failed, compiling on first frame', err))
      .then(async () => {
        // Every passer-by's shapes are made now, one at a time, so none is built in the middle of play
        // (a hidden tab's timers run once a second, so it does not wait between them)
        for (const _ of prebuildStreetPeople(this.renderer)) if (!document.hidden) await new Promise((r) => setTimeout(r));
        if (this.destroyed) return;
        this.clock.getDelta();
        this._loop();
        if (!this._cardLost) onReady?.();
      });
  }

  // Compiles shaders in parallel off the main thread so the tab keeps answering the server while loading
  // (compileAsync asks at once whether they are done, and that question waits for the graphics card)
  _orderShaders(how = 'compile') {
    // The composer draws into its own target, which needs different shader variants than the screen
    if (this.composer) this.renderer.setRenderTarget(this.composer.readBuffer);
    const { materialHighPassFilter, separableBlurMaterials, compositeMaterial, blendMaterial } = this.bloomPass || {};
    const passes = new THREE.Scene();
    for (const m of [materialHighPassFilter, ...(separableBlurMaterials || []), compositeMaterial, blendMaterial, this.colorGradePass?.material]) {
      if (m) passes.add(new THREE.Mesh(undefined, m));
    }
    this.renderer.compile(passes, this.camera);
    const compiled = this.renderer[how](this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.getContext().flush();
    return compiled;
  }

  // The browser restarts a graphics card that hangs, and all that was on it is gone. Three.js sends its shapes again,
  // except the city's, whose copies were let go: those come from a second city, built unseen
  async _refillCard(turn) {
    this._orderShaders();
    let since = performance.now();
    for (const job of [drawCity, drawBeach]) {
      for (const _ of job.ahead()) {
        if (performance.now() - since < 60 || document.hidden) continue;
        await new Promise((r) => setTimeout(r)); // or the other players would take this tab for gone
        if (this.destroyed || turn !== this._cardTurn) return;
        since = performance.now();
      }
    }
    refill(this.world.group, new ViceCityWorld(new THREE.Scene()).group);
    this.world.setTimeOfDay(this.timeOfDay); // the second city was built by day, and they share the night's light
    this.envRT?.dispose();
    this.envRT = createSunsetEnvMap(this.renderer);
    if (this.scene.environment) this.scene.environment = this.envRT.texture;
    await this._orderShaders('compileAsync');
  }

  _bindEvents() {
    this._onCardLost = () => {
      if (this.destroyed) return;
      this._cardLost = true;
      this._cardTurn = (this._cardTurn || 0) + 1; // a refill under way is for nothing now
      this.socket?.setPaused?.(true); // nobody shoots at a player who sees nothing
      this.onCardLost?.(false);
      clearTimeout(this._cardTimer);
      this._cardTimer = setTimeout(() => this.onCardLost?.(true), 8000);
    };
    this._onCardBack = () => {
      clearTimeout(this._cardTimer);
      if (this.destroyed) return;
      this.onCardLost?.(false);
      const turn = this._cardTurn;
      this._refillCard(turn).then(
        () => {
          if (this.destroyed || turn !== this._cardTurn) return;
          this._cardLost = false;
          this.socket?.setPaused?.(Boolean(this.simPaused || this.activeCutscene));
          this.onReady?.();
        },
        (err) => {
          console.error('The city could not be drawn again', err);
          if (!this.destroyed && turn === this._cardTurn) this.onCardLost?.(true);
        }
      );
    };
    this._onResize = () => {
      if (this.destroyed || !this.container) return;
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer?.setSize(w, h);
      this.bloomPass?.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    };

    this._onKeyDown = (e) => {
      if (!this.inputEnabled) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (this.introActive) {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          e.preventDefault();
          this.skipIntro();
        }
        return;
      }
      if (this.activeCutscene) {
        if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') && !e.repeat) {
          e.preventDefault();
          if (e.code === 'Space') this.activeCutscene.next();
          else this.skipCutscene();
        }
        return;
      }
      this.keys.add(e.code);
      if (e.repeat) return;

      // Classic Solmar rapid-tap [Shift] Super-Sprint burst (outruns street cars, drains stamina fast!)
      if (
        (e.code === 'ShiftLeft' || e.code === 'ShiftRight') &&
        !this.localState.vehicleId &&
        !this.staminaExhausted &&
        this.localState.alive
      ) {
        const nowTap = performance.now();
        if (nowTap - this._lastShiftTapAt < 450) {
          this._shiftTapBoostSec = 0.72;
        }
        this._lastShiftTapAt = nowTap;
      }

      // Classic Solmar typed PC cheat code detector (last 24 uppercase A-Z letters)
      if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key && e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        this._cheatBuffer = (this._cheatBuffer + e.key.toUpperCase()).slice(-24);
        for (let i = 0; i < CLASSIC_CHEAT_CODES.length; i++) {
          const code = CLASSIC_CHEAT_CODES[i];
          if (this._cheatBuffer.endsWith(code)) {
            this._cheatBuffer = '';
            this.activateCheat(code);
            break;
          }
        }
      }

      if (e.code === 'Digit1') this.selectWeapon('fists');
      else if (e.code === 'Digit2') this.selectWeapon('pistol');
      else if (e.code === 'Digit3') this.selectWeapon('smg');
      else if (e.code === 'Digit4') this.selectWeapon('shotgun');
      else if (e.code === 'Digit5') this.selectWeapon('rpg');
      else if (e.code === 'Digit6') this.selectWeapon('sniper');
      else if (e.code === 'KeyZ' && !this.localState.vehicleId && this.localState.weapon === 'sniper') {
        this.sniperScopeToggle = !this.sniperScopeToggle;
        this.sfx.playSwitchClick?.();
        this.lastHudEmit = 0;
      }
      else if (e.code === 'KeyO' && !this.localState.vehicleId && this.localState.alive) {
        const outfitOrder = [
          'tommy-hawaiian',
          'vice-white',
          'neon-pink',
          'miami-cyan',
          'sunset-gold',
          'midnight-purple',
        ];
        const idx = outfitOrder.indexOf(this.localOutfitId);
        const nextOutfit = outfitOrder[(idx + 1) % outfitOrder.length];
        this._applyOutfitHotSwap(nextOutfit, true);
        this.socket.emit('player:outfit', { outfit: nextOutfit });
      }
      else if (e.code === 'KeyR') {
        if (this.nearGasStation && (this.localState.vehicleId || this._findNearestEnterableVehicle())) {
          this.refuelAtGasStation();
        } else if (!this.localState.vehicleId && this.towingVehicleId) {
          this._releaseTowRope(true);
        } else if (!this.localState.vehicleId && this.nearSubmergedVehicle) {
          this._attachTowRope(this.nearSubmergedVehicle);
        } else {
          this._startReload();
        }
      }
      else if (e.code === 'KeyE') {
        if (this.nearGasStation && this.localState.vehicleId) {
          this.refuelAtGasStation();
        } else if (this.nearDealership && (!this.localState.vehicleId || Math.abs(this.carState.speed) < 3.0)) {
          this.exitPointerLock();
          this.onOpenShop?.('dealership', this.nearDealership);
          this.onToast?.(`🚗 Welcome to ${this.nearDealership.name}!`);
        } else {
          this._toggleVehicle();
        }
      }
      else if (e.code === 'KeyF') {
        if (!this.localState.vehicleId && this.nearDealership) {
          this.exitPointerLock();
          this.onOpenShop?.('dealership', this.nearDealership);
          this.onToast?.(`🚗 Welcome to ${this.nearDealership.name}!`);
        } else {
          this._toggleVehicle();
        }
      }
      else if (e.code === 'KeyU') this._attemptHijackVehicle();
      else if (e.code === 'KeyG') this._toggleSideJob();
      else if (e.code === 'KeyH' && this.localState.vehicleId) {
        const entry = this.vehicles.get(this.localState.vehicleId);
        const model = String(entry?.meta?.model || '').toLowerCase();
        const vName = String(entry?.meta?.name || '').toLowerCase();
        const isEmergencyVehicle =
          model === 'vcpd' ||
          model === 'cruiser' ||
          model === 'police' ||
          model === 'rhino' ||
          model === 'enforcer' ||
          vName.includes('spd') ||
          vName.includes('cruiser') ||
          vName.includes('police') ||
          vName.includes('bulwark');
        if (isEmergencyVehicle) {
          this.playerSirenOn = !this.playerSirenOn;
          this._playerSirenTimer = 0;
          if (this.playerSirenOn) {
            if (typeof this.sfx.playPoliceSirenPulse === 'function') {
              this.sfx.playPoliceSirenPulse();
            } else {
              this.sfx.playSirenPulse?.();
            }
            this._playerSirenTimer = 1.15;
          }
          this.onToast?.(this.playerSirenOn ? '🚨 SPD Siren: ON [H]' : '🔇 SPD Siren: OFF');
          this.lastHudEmit = 0;
        } else {
          this.sfx.playHorn(getVehicleSpec(this.vehicles.get(this.localState.vehicleId)?.meta.model).soundProfile);
        }
        this.traffic?.reactToHorn?.(this.carState.x, this.carState.z);
      }
      else if (e.code === 'KeyX' && this.localState.vehicleId) {
        this.headlightsOn = !this.headlightsOn;
        const entry = this.vehicles.get(this.localState.vehicleId);
        entry?.rig?.setHeadlights?.(this.headlightsOn);
        this.sfx.playSwitchClick();
        this.onToast?.(this.headlightsOn ? '💡 Headlights: ON' : '🌙 Headlights: OFF');
        this.lastHudEmit = 0;
      } else if (e.code === 'KeyV') {
        const camMode = this.cameraDirector.cycleMode();
        this.onToast?.(`Camera: ${camMode}`);
      } else if (e.code === 'KeyC') {
        this.cameraDirector.setRearView(true);
      } else if (e.code === 'KeyK') {
        if (!this.localState.vehicleId && this.nearCasino) {
          this.exitPointerLock();
          this.onOpenCasino?.(this.nearCasino);
          return;
        }
        const rainOn = this.atmosphereFX.toggleRain();
        this.sfx.setRainAudio(rainOn);
        this.world?.setRainWetness?.(rainOn ? 1.0 : 0.0);
        this.onToast?.(rainOn ? 'Weather: Tropical Neon Rain (Wet Mirror Roads)' : 'Weather: Clear Sunset');
      } else if (e.code === 'KeyL') {
        const modeName = this.world.cycleAtmosphere();
        if (Number.isFinite(this.world.timeOfDay)) {
          this.timeOfDay = this.world.timeOfDay;
        }
        const nf = this.world.nightFactor ?? 0;
        this.landmarks?.setNightFactor?.(nf);
        this.lastHudEmit = 0;
        this.onToast?.(`Atmosphere: ${modeName}`);
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyC') this.cameraDirector.setRearView(false);
    };
    this._onBlur = () => {
      this.keys.clear();
      this.mouseDown = false;
      this.rightDragging = false;
      this.sniperScopeToggle = false;
      this.cameraDirector.setRearView(false);
    };

    this._onContextMenu = (e) => {
      if (e.target === this.renderer.domElement) e.preventDefault();
    };

    this._onMouseDown = (e) => {
      if (!this.inputEnabled || this.introActive || this._cardLost) return;
      if (this.activeCutscene) {
        if (e.button === 0) this.activeCutscene.next();
        return;
      }
      if (e.button === 2 && e.target === this.renderer.domElement) {
        this.rightDragging = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        return;
      }
      if (e.button !== 0) return;
      // Allow shooting both when Pointer Locked AND directly on canvas click!
      if (this.pointerLocked || e.target === this.renderer.domElement) {
        this.mouseDown = true;
        this._tryFire();
      }
    };

    this._onMouseUp = (e) => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.rightDragging = false;
    };

    this._onWheel = (e) => {
      if (!this.inputEnabled || this.localState.vehicleId) return;
      const order = ['fists', 'pistol', 'smg', 'shotgun', 'rpg', 'sniper'];
      const idx = order.indexOf(this.localState.weapon);
      const nextIdx = (idx + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
      this.selectWeapon(order[nextIdx]);
    };

    this._onMouseMove = (e) => {
      if (!this.inputEnabled) return;
      const isScoped =
        !this.localState.vehicleId &&
        this.localState.weapon === 'sniper' &&
        (this.sniperScopeToggle || this.rightDragging);
      const sensitivity = isScoped ? 0.00085 : 0.0024;
      if (this.pointerLocked) {
        this.camYaw -= e.movementX * sensitivity;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + e.movementY * sensitivity,
          -1.15,
          1.02
        );
      } else if (this.rightDragging) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        const dragSensX = isScoped ? 0.0018 : 0.0055;
        const dragSensY = isScoped ? 0.0015 : 0.0045;
        this.camYaw -= dx * dragSensX;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * dragSensY, -1.15, 1.02);
      }
    };

    this._onPointerLockChange = () => {
      const locked = document.pointerLockElement === this.renderer.domElement;
      this.pointerLocked = locked;
      if (!locked) {
        this.keys.clear();
        this.mouseDown = false;
      }
      this.onPointerLockChange?.(locked);
    };

    this.renderer.domElement.addEventListener('webglcontextlost', this._onCardLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this._onCardBack);
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
  }

  requestPointerLock() {
    if (this.destroyed || !this.renderer?.domElement?.isConnected) return;
    if (document.pointerLockElement !== this.renderer.domElement) {
      try {
        const res = this.renderer.domElement.requestPointerLock?.();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Gracefully fall back to Right-Click Drag look + direct Left-Click shooting
          });
        }
      } catch {
        // ignore pointer lock restrictions in embedded frames
      }
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  setInputEnabled(enabled) {
    this.inputEnabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.mouseDown = false;
      this.cameraDirector?.setRearView(false);
    }
  }

  setPaused(isPaused) {
    this.setInputEnabled(!isPaused);
    const soloPause = Boolean(isPaused && typeof this.socket?.setPaused === 'function');
    this.simPaused = soloPause;
    this.socket?.setPaused?.(Boolean(isPaused || this._cardLost || this.activeCutscene));
    if (isPaused) {
      this.sfx?.stopEngine?.();
      this.sfx?.stopHelicopterAudio?.();
    }
  }

  _emitCurrentChapterBriefing() {
    const chapter = STORY_CHAPTERS[this.storyIndex];
    if (!chapter || this.storyCompletedAll) return;
    this.onStoryEvent?.({
      type: 'started',
      chapter,
      speaker: chapter.giver,
      speakerColor: chapter.giverColor,
      giverRole: chapter.giverRole,
      portrait: chapter.portrait,
      text: chapter.briefing,
    });
  }

  skipIntro() {
    if (!this.introActive) return;
    this.introActive = false;
    this.introTime = INTRO_DURATION;
    this.keys.clear();
    this.mouseDown = false;
    this._updateCamera(0.016);
    this._playStageScene(() => this._emitCurrentChapterBriefing());
    this.lastHudEmit = 0;
    this._emitHudSnapshot(performance.now());
  }

  // Plays one of the story's scenes and calls `then` when it is over; without a scene, at once
  _playScene(key, then = () => {}) {
    const spec = SCENES[key];
    const { x, z, vehicleId } = this.localState;
    const flying = vehicleId && !this._isGroundedForTrigger(x, z, 3.2);
    if (!spec || flying || this._seenScenes.has(key)) return then();
    this._dropScene();
    this._seenScenes.add(key);
    const chapter = STORY_CHAPTERS.find((c) => key.startsWith(`${c.id}:`));
    this.activeCutscene = new Cutscene(this.scene, spec, {
      title: `Chapter ${chapter.number}: ${chapter.title}`,
      me: { outfitId: this.localOutfitId, hairStyle: this.localHairStyle, hairColor: this.localHairColor, accessory: this.localAccessory },
      groundY: this._getTerrainY(spec.at.x, spec.at.z),
      clearView: (from, to) => this.collision.clampCameraPosition(from, to),
      onLine: () => {
        this.sfx.playSwitchClick?.();
        this.lastHudEmit = 0;
      },
    });
    // markers have no place in a film, nor have cars and pick-ups left on the spot
    const near = (x1, z1) => Math.hypot(x1 - spec.at.x, z1 - spec.at.z) < 9;
    const parked = [...this.vehicles.values()].filter((v) => near(v.current.x, v.current.z)).map((v) => v.rig.group);
    const loot = [...this.world.pickupMeshes.values(), ...this.stunts.packageEntries.map((p) => p.group)].filter((g) => near(g.position.x, g.position.z));
    const markers = [this.world.missionBeacon, ...this.world.missionStartMarkers].map((m) => m.group);
    for (const group of [...markers, ...parked, ...loot]) {
      if (!group.visible) continue;
      group.visible = false;
      this._sceneHides.push(group);
    }
    this._afterScene = then;
    this.keys.clear();
    this.mouseDown = false;
    this.sniperScopeToggle = false;
    this.carState.speed = 0;
    this.socket?.setPaused?.(true); // a solo world waits while people talk
    return undefined;
  }

  _dropScene() {
    this.activeCutscene?.dispose();
    this.activeCutscene = null;
    for (const group of this._sceneHides.splice(0)) group.visible = true;
  }

  skipCutscene() {
    if (!this.activeCutscene) return;
    this._dropScene();
    this.socket?.setPaused?.(Boolean(this.simPaused || this._cardLost));
    this.keys.clear();
    this.mouseDown = false;
    const then = this._afterScene;
    this._afterScene = null;
    then?.();
    this.lastHudEmit = 0;
    this._emitHudSnapshot(performance.now());
  }

  // Is the camera aimed at this point, with no wall in between?
  _looksAt(x, y, z, angle) {
    const to = this._aimTo || (this._aimTo = new THREE.Vector3());
    const ahead = this._aimAhead || (this._aimAhead = new THREE.Vector3());
    to.set(x, y, z).sub(this.camera.position);
    if (this.camera.getWorldDirection(ahead).angleTo(to) > angle) return false;
    const seen = this.collision.clampCameraPosition(this.camera.position, { x, y, z });
    return Math.hypot(seen.x - x, seen.z - z) < 1.5;
  }

  syncCoopStoryIndex(ev) {
    if (!ev || this.missionMode !== 'coop') return;
    const nextIdx = Math.max(0, Math.min(STORY_CHAPTERS.length, Number(ev.storyIndex) || 0));
    if (ev.completed && ev.chapterId && !this.completedChapters.has(ev.chapterId)) {
      this.completedChapters.add(ev.chapterId);
      this._syncCompletedWorldMarkers();
      this._saveProgress({ completedChapters: [...this.completedChapters] }, Number(ev.rewardCash) || 0);
    }
    // The news of our own success comes back: the closing scene is on its way already
    if (this._chapterNextTimer && ev.chapterId === STORY_CHAPTERS[this.storyIndex]?.id) return;
    if (nextIdx > this.storyIndex) {
      this.sfx.playMissionPassed?.() || this.sfx.playMissionChime();
      this.onToast?.(
        `🤝 CO-OP SQUAD: ${ev.byNickname || 'Teammate'} completed ${ev.chapterTitle || 'Chapter'}!${
          ev.rewardCash ? ` +$${ev.rewardCash.toLocaleString()}` : ''
        }`
      );
      this._saveProgress({ storyIndex: nextIdx });
      if (this.introActive) return this._startStoryChapter(nextIdx);
      this._afterScene = null;
      this._dropScene();
      this._clearMissionEntities(false);
      this._playScene(`${ev.chapterId}:end`, () => this._startStoryChapter(nextIdx));
    }
  }

  replayIntro() {
    this.introActive = true;
    this.introTime = 0;
    this.keys.clear();
    this.mouseDown = false;
    this.cameraDirector?.setRearView(false);
    this._updateCamera(0.016);
    this.lastHudEmit = 0;
    this._emitHudSnapshot(performance.now());
  }

  setCustomWaypoint(wp) {
    if (!wp || !Number.isFinite(Number(wp.x)) || !Number.isFinite(Number(wp.z))) {
      this.customWaypoint = null;
      this.activeGpsRoute = null;
      this._gpsRouteNextAt = 0;
      this._gpsRouteLastKey = '';
      this.world?.setCustomWaypoint?.(null);
      this.lastHudEmit = 0;
      this._emitHudSnapshot(performance.now());
      return;
    }
    const cleanWp = {
      x: Math.round(Number(wp.x)),
      z: Math.round(Number(wp.z)),
      label: wp.label || `GPS (${Math.round(Number(wp.x))}, ${Math.round(Number(wp.z))})`,
    };
    this.customWaypoint = cleanWp;
    this.world?.setCustomWaypoint?.(cleanWp);
    this._gpsRouteNextAt = 0;
    this._gpsRouteLastKey = '';
    this._recomputeGpsRoute(true);
    const distTag = this.activeGpsRoute?.totalMeters ? ` • ${this.activeGpsRoute.totalMeters}m` : '';
    this.onToast?.(`GPS Route: ${cleanWp.label}${distTag}`);
    this.lastHudEmit = 0;
    this._emitHudSnapshot(performance.now());
  }

  teleportToPoint(point) {
    if (!point || !Number.isFinite(Number(point.x)) || !Number.isFinite(Number(point.z))) return;
    const isDriving = Boolean(this.localState.vehicleId);
    const activeVeh = isDriving ? this.vehicles.get(this.localState.vehicleId) : null;
    const isBoat = isBoatModel(activeVeh?.meta?.model);
    const radius = isBoat ? 2.6 : isDriving ? 2.0 : 0.7;
    const margin = isBoat ? 3.2 : isDriving ? 2.5 : 1.2;
    const bounds = isBoat ? OCEAN_BOUNDS : WORLD_BOUNDS;
    const rawX = THREE.MathUtils.clamp(
      Number(point.x),
      bounds.minX + margin,
      bounds.maxX - margin
    );
    const rawZ = THREE.MathUtils.clamp(
      Number(point.z),
      bounds.minZ + margin,
      bounds.maxZ - margin
    );
    const resolved = isBoat
      ? this.collision.resolveBoatCircle(rawX, rawZ, 2.6)
      : (() => {
          const landed = clampToNearestLand(rawX, rawZ, radius);
          return this.collision.resolvePlayerCircle(landed.x, landed.z, radius);
        })();

    if (this.introActive) {
      this.introActive = false;
      this.introTime = INTRO_DURATION;
    }
    if (this.parachuteActive) {
      this._setParachuteActive(false);
    }

    const destY = this._getTerrainY(resolved.x, resolved.z);

    if (isDriving) {
      const entry = this.vehicles.get(this.localState.vehicleId);
      this.carState.x = resolved.x;
      this.carState.y = destY;
      this.carState.z = resolved.z;
      this.carState.vy = 0;
      this.carState.speed = 0;
      this.carState.vx = 0;
      this.carState.vz = 0;
      this.carState.airTime = 0;
      this.carState.stuntActive = false;
      this.carState.wasOnRamp = false;
      this.carState.lastRampName = null;

      this.localState.x = resolved.x;
      this.localState.y = destY;
      this.localState.z = resolved.z;

      if (entry) {
        entry.current.x = resolved.x;
        entry.current.y = destY;
        entry.current.z = resolved.z;
        entry.current.speed = 0;
        entry.rig.group.position.set(resolved.x, destY, resolved.z);
        entry.rig.group.rotation.x = 0;
        entry.rig.group.rotation.z = 0;
      }

      if (this._isLocalOnlyVehicle(this.localState.vehicleId)) {
        this.socket.emit('player:move', {
          x: Number(resolved.x.toFixed(3)),
          y: Number(destY.toFixed(3)),
          z: Number(resolved.z.toFixed(3)),
          yaw: Number(this.carState.yaw.toFixed(3)),
          anim: 'idle',
          weapon: this.localState.weapon,
        });
      } else {
        this.socket.emit('vehicle:update', {
          x: Number(resolved.x.toFixed(3)),
          y: Number(destY.toFixed(3)),
          z: Number(resolved.z.toFixed(3)),
          yaw: Number(this.carState.yaw.toFixed(3)),
          speed: 0,
          steer: 0,
          drifting: false,
          nitro: false,
        });
      }
    } else {
      this.localState.x = resolved.x;
      this.localState.y = destY;
      this.localState.z = resolved.z;
      this.localState.vy = 0;
      this.localState.onGround = true;
      this.localState.swimming = false;
      this.localState.anim = 'idle';
      this.localRig.group.position.set(resolved.x, WORLD_BOUNDS.groundY, resolved.z);

      this.socket.emit('player:move', {
        x: Number(resolved.x.toFixed(3)),
        y: WORLD_BOUNDS.groundY,
        z: Number(resolved.z.toFixed(3)),
        yaw: Number(this.localState.yaw.toFixed(3)),
        anim: 'idle',
        weapon: this.localState.weapon,
      });
    }

    if (point.label && String(point.label).toLowerCase().includes('marlow house')) {
      this.localState.yaw = Math.PI;
      this.camYaw = 0;
      if (isDriving) this.carState.yaw = Math.PI;
    } else if (point.label && String(point.label).toLowerCase().includes('calder')) {
      // Face South from just outside z=324 straight through the "FORT CALDER AIR BASE" entrance gate arch (z=341)!
      this.localState.yaw = 0;
      this.camYaw = Math.PI;
      if (isDriving) this.carState.yaw = 0;
    }

    this._updateCamera(0.016);
    this.sfx.playMissionChime();
    const destLabel = point.label || `(${Math.round(resolved.x)}, ${Math.round(resolved.z)})`;
    this.onToast?.(`Fast Travel: ${destLabel}`);
    this.lastHudEmit = 0;
    this._emitHudSnapshot(performance.now());
  }

  _syncCompletedWorldMarkers() {
    const doneIndexes = [];
    for (let i = 0; i < STORY_CHAPTERS.length; i++) {
      if (this.completedChapters?.has(STORY_CHAPTERS[i].id)) {
        doneIndexes.push(i);
      }
    }
    this.world?.setCompletedActivities?.(doneIndexes, Array.from(this.completedRampages || []));
  }

  _findNextUncompletedChapterIndex(preferredIdx = 0) {
    const start = Math.max(0, Math.min(STORY_CHAPTERS.length - 1, Math.floor(Number(preferredIdx) || 0)));
    for (let i = start; i < STORY_CHAPTERS.length; i++) {
      if (!this.completedChapters?.has(STORY_CHAPTERS[i].id)) return i;
    }
    for (let i = 0; i < start; i++) {
      if (!this.completedChapters?.has(STORY_CHAPTERS[i].id)) return i;
    }
    return -1;
  }

  _isGroundedForTrigger(x, z, maxAgl = 3.0) {
    if (this.parachuteActive) return false;
    const activeVeh = this.localState.vehicleId ? this.vehicles.get(this.localState.vehicleId) : null;
    const vModel = activeVeh?.meta?.model || '';
    const floorY = this._getTerrainY(x, z);
    const agl = (this.localState.y || 0) - floorY;
    if (isAircraftModel(vModel)) {
      return agl <= 2.0 && Math.abs(this.carState?.vy || 0) < 1.5;
    }
    return agl <= maxAgl;
  }

  // Online money lasts only for the session, so a reward that is ticked off for good is also paid into the save
  _saveProgress(patch, reward = 0) {
    if (this.socket?.isSolo) writeSaveData(patch);
    else writeSaveData({ ...patch, cash: loadSaveData().cash + reward });
  }

  selectStoryChapter(idx) {
    const safeIdx = Math.max(0, Math.min(STORY_CHAPTERS.length - 1, Math.floor(Number(idx) || 0)));
    const chapter = STORY_CHAPTERS[safeIdx];
    if (!chapter) return;
    if (this.completedChapters?.has(chapter.id)) {
      this.sfx.playSwitchClick?.();
      this.onToast?.(`🔒 "${chapter.title}" is already completed! Missions cannot be replayed.`);
      return;
    }
    const entryCost = Math.max(0, Number(chapter?.entryCost) || 0);
    const launch = () => {
      clearTimeout(this._chapterNextTimer);
      this._chapterNextTimer = null;
      this.storyCompletedAll = false;
      this._seenScenes.clear();
      this._saveProgress({ storyIndex: safeIdx });
      this._startStoryChapter(safeIdx);
      this.lastHudEmit = 0;
      this._emitHudSnapshot(performance.now());
    };
    const restarting = !this.storyCompletedAll && safeIdx === this.storyIndex; // already paid for
    if (entryCost > 0 && !restarting) {
      this.socket.emit('story:payEntry', { chapterId: chapter.id, entryCost }, (res) => {
        if (res && res.ok === false) {
          this.sfx.playSwitchClick?.();
          this.onToast?.(`💵 Need $${entryCost.toLocaleString()} mission buy-in! Work Courier [G], Taxi [G], or Casino [K].`);
          return;
        }
        if (res?.paid > 0) {
          this.onToast?.(`💵 Paid $${res.paid.toLocaleString()} prep buy-in for ${chapter.title}!`);
        }
        launch();
      });
      return;
    }
    launch();
  }

  setMuted(muted) {
    this.sfx.setMuted(muted);
  }

  setRadioStation(index) {
    return this.sfx.setStationIndex(index);
  }

  _ensureComposer() {
    if (this.composer || !this.renderer || !this.container) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio?.(this.renderer.getPixelRatio());
    // The scene is drawn into this target; only it needs smooth edges, the other one just carries the picture
    this.composer.renderTarget2.samples = 2;
    this.composer.setSize(w, h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloomScale = this.graphicsQuality === 'high' ? 0.5 : 0.35;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * bloomScale)), Math.max(1, Math.floor(h * bloomScale))),
      0.34, // Crisp neon cinema bloom (Video Upgrade 4/6)
      0.44,
      0.82
    );
    this.composer.addPass(this.bloomPass);
    this.colorGradePass = new ShaderPass(VICE_CINEMA_LUT_SHADER);
    this.composer.addPass(this.colorGradePass);
    this.composer.addPass(new OutputPass());
  }

  _applyGraphicsPreset(quality) {
    const safeQuality =
      quality === 'low' || quality === 'balanced' || quality === 'high' ? quality : 'balanced';
    this.graphicsQuality = safeQuality;
    this._appliedQuality = safeQuality;

    const dpr = window.devicePixelRatio || 1;
    let pixelRatio = Math.min(dpr, 1.25);
    let shadows = false;
    let camFar = 680;
    let useEnv = true;
    let fogNear = 250;
    let fogFar = 670;
    let fogDensity = 0.00125;

    if (safeQuality === 'low') {
      pixelRatio = Math.min(dpr, 1);
      shadows = false;
      camFar = 520;
      fogNear = 180;
      fogFar = 500;
      fogDensity = 0.0020;
    } else if (safeQuality === 'high') {
      pixelRatio = Math.min(dpr, 1.5);
      shadows = true;
      camFar = 1150;
      useEnv = true;
      fogNear = 320;
      fogFar = 1120;
      fogDensity = 0.00085;
    }

    this._presetPixelRatio = pixelRatio;
    this._governResolution = resolutionGovernor(); // a fresh preset starts sharp again
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.shadowMap.enabled = shadows;
    this.camera.far = camFar;
    this.camera.updateProjectionMatrix();
    this.scene.environment = useEnv && this.envRT ? this.envRT.texture : null;

    if (typeof this.world?.setFogRange === 'function') {
      this.world.setFogRange(fogNear, fogFar);
    } else if (this.scene.fog) {
      if ('near' in this.scene.fog && 'far' in this.scene.fog) {
        this.scene.fog.near = fogNear;
        this.scene.fog.far = fogFar;
      } else if ('density' in this.scene.fog) {
        this.scene.fog.density = fogDensity;
      }
    }

    // All presets share the composer and environment map: changing either would recompile every shader mid-game
    {
      this._ensureComposer();
      if (this.bloomPass) this.bloomPass.enabled = safeQuality !== 'low';
      if (this.composer && this.container) {
        const w = Math.max(1, this.container.clientWidth);
        const h = Math.max(1, this.container.clientHeight);
        const bloomScale = safeQuality === 'high' ? 0.5 : 0.35;
        this.composer.setPixelRatio?.(pixelRatio);
        this.composer.setSize(w, h);
        this.bloomPass?.resolution.set(
          Math.max(1, Math.floor(w * bloomScale)),
          Math.max(1, Math.floor(h * bloomScale))
        );
      }
    }
  }

  setGraphicsQuality(quality, chosen = true) {
    const safeQuality =
      quality === 'low' || quality === 'balanced' || quality === 'high' ? quality : 'balanced';
    if (this._appliedQuality === safeQuality) return;
    this._lowFpsSec = 0;
    this._applyGraphicsPreset(safeQuality);
    if (chosen) writeSaveData({ graphics: this.graphicsQuality, graphicsChosen: true });
    this.lastHudEmit = 0;
  }

  refillNitro() {
    this.nitroCharge = 100;
  }

  addPistolAmmo() {
    this.reserveAmmo.pistol = Math.min(240, (this.reserveAmmo.pistol || 0) + 48);
    this.sfx.playHitmarker();
    this.lastHudEmit = 0;
  }

  refillAllAmmo() {
    this.ammo.pistol = WEAPON_STATS.pistol.magSize;
    this.ammo.smg = WEAPON_STATS.smg.magSize;
    this.ammo.shotgun = WEAPON_STATS.shotgun.magSize;
    this.ammo.rpg = WEAPON_STATS.rpg.magSize;
    this.ammo.sniper = WEAPON_STATS.sniper.magSize;
    this.reserveAmmo.pistol = Math.max(72, this.reserveAmmo.pistol || 0);
    this.reserveAmmo.smg = Math.max(160, this.reserveAmmo.smg || 0);
    this.reserveAmmo.shotgun = Math.max(40, this.reserveAmmo.shotgun || 0);
    this.reserveAmmo.rpg = Math.max(10, this.reserveAmmo.rpg || 0);
    this.reserveAmmo.sniper = Math.max(30, this.reserveAmmo.sniper || 0);
    this.reloadingUntil = 0;
    this.sfx.playHitmarker();
    this.lastHudEmit = 0;
  }

  _loadOwnedProperties(saved) {
    const validIds = new Set(PROPERTIES.map((p) => p.id));
    const set = new Set();
    if (Array.isArray(saved?.ownedProperties)) {
      for (const id of saved.ownedProperties) {
        if (validIds.has(id)) set.add(id);
      }
    }
    try {
      const raw = localStorage.getItem(OWNED_PROPS_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (validIds.has(id)) set.add(id);
          }
        }
      }
    } catch {
      // ignore storage errors
    }
    return set;
  }

  _persistOwnedProperties() {
    const arr = [...this.ownedProperties];
    try {
      localStorage.setItem(OWNED_PROPS_FALLBACK_KEY, JSON.stringify(arr));
    } catch {
      // ignore storage errors
    }
    writeSaveData({ ownedProperties: arr });
    return arr;
  }

  buyProperty(propId) {
    const prop = PROPERTIES.find((p) => p.id === propId);
    if (!prop) return Promise.resolve({ ok: false, error: 'Unknown property.' });
    if (this.ownedProperties.has(prop.id)) {
      return Promise.resolve({ ok: false, error: 'Already owned.' });
    }
    return new Promise((resolve) => {
      this.socket.emit('shop:buyProperty', { propId: prop.id }, (res) => {
        if (res?.ok) {
          this.ownedProperties.add(prop.id);
          this._persistOwnedProperties();
          this.sfx.playMissionChime();
          this.onToast?.(`🏢 Purchased ${prop.name}! Passive income active!`);
          this.lastHudEmit = 0;
          this._emitHudSnapshot(performance.now());
        }
        resolve(res || { ok: false, error: 'Purchase unavailable.' });
      });
    });
  }

  buyVipVehicle(vipId) {
    const vip = VIP_DELIVERIES.find((v) => v.id === vipId);
    if (!vip) return Promise.resolve({ ok: false, error: 'Unknown VIP vehicle.' });
    return new Promise((resolve) => {
      this.socket.emit('shop:buyVipVehicle', { vipId: vip.id }, (res) => {
        if (res?.ok) {
          const isBoat = isBoatModel(vip.model);
          const spawned = res.vehicle;
          let fx = this.localState.x + Math.sin(this.localState.yaw) * 6.0;
          let fz = this.localState.z + Math.cos(this.localState.yaw) * 6.0;

          if (spawned) {
            if (isBoat) {
              const waterPos = clampToNearestWater(spawned.x, spawned.z, 3.2);
              spawned.x = waterPos.x;
              spawned.z = waterPos.z;
            }
            if (!this.vehicles.has(spawned.id)) {
              this._spawnLocalVehicle(spawned, false);
            } else if (isBoat) {
              const existing = this.vehicles.get(spawned.id);
              if (existing) {
                existing.current.x = spawned.x;
                existing.current.z = spawned.z;
                existing.target.x = spawned.x;
                existing.target.z = spawned.z;
                existing.meta.x = spawned.x;
                existing.meta.z = spawned.z;
                existing.rig.group.position.set(spawned.x, 0, spawned.z);
              }
            }
            fx = spawned.x;
            fz = spawned.z;
          } else {
            const yaw = this.localState.vehicleId ? this.carState.yaw : this.localState.yaw;
            const rawX = this.localState.x + Math.sin(yaw) * 6.0;
            const rawZ = this.localState.z + Math.cos(yaw) * 6.0;
            const radius = isBikeModel(vip.model) ? 1.15 : vip.model === 'rhino' ? 2.5 : isBoat ? 3.2 : 2.0;
            const pos = isBoat
              ? clampToNearestWater(rawX, rawZ, 3.2)
              : this.collision.resolvePlayerCircle(rawX, rawZ, radius);
            this._spawnLocalVehicle(
              {
                id: `vip-${vip.model}-${Date.now()}`,
                model: vip.model,
                name: vip.name,
                color: vip.color,
                neon: vip.neon,
                x: pos.x,
                z: pos.z,
                yaw,
                hp: vip.model === 'rhino' ? 500 : 100,
                maxHp: vip.model === 'rhino' ? 500 : 100,
              },
              false
            );
            fx = pos.x;
            fz = pos.z;
          }
          this.sfx.playCheatChime();
          this.effects?.spawnDriftPuff?.(fx, fz, vip.neon || '#ffd84d');
          this.onToast?.(
            isBoat
              ? `🚤 VIP Delivery: ${vip.name} moored in nearest open water!`
              : `🚘 VIP Delivery: ${vip.name} arrived curbside!`
          );
          this.lastHudEmit = 0;
          this._emitHudSnapshot(performance.now());
        }
        resolve(res || { ok: false, error: 'Delivery unavailable.' });
      });
    });
  }

  _initGpsArrow() {
    const group = new THREE.Group();
    group.visible = false;

    // Sleek 3D Neon Gold Chevron pointing cleanly along +Z
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.72);
    shape.lineTo(0.56, -0.44);
    shape.lineTo(0.22, -0.44);
    shape.lineTo(0, -0.06);
    shape.lineTo(-0.22, -0.44);
    shape.lineTo(-0.56, -0.44);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0.07, 0);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd84d,
      emissive: 0xffae00,
      emissiveIntensity: 1.35,
      metalness: 0.35,
      roughness: 0.22,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const chevron = new THREE.Mesh(geo, mat);

    const haloGeo = new THREE.RingGeometry(0.45, 0.62, 20);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffd84d,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.y = -0.06;

    group.add(chevron, halo);
    group.scale.setScalar(0.56);
    this.scene.add(group);
    this.gpsArrow = group;
    this._gpsArrowMat = mat;
    this._gpsArrowHalo = halo;

    // 3D Street-Surface Animated Neon GPS Chevrons (1 InstancedMesh draw call, 0 PointLights!)
    const roadChevShape = new THREE.Shape();
    roadChevShape.moveTo(0, 1.35);
    roadChevShape.lineTo(1.25, -0.55);
    roadChevShape.lineTo(0.68, -0.55);
    roadChevShape.lineTo(0, 0.45);
    roadChevShape.lineTo(-0.68, -0.55);
    roadChevShape.lineTo(-1.25, -0.55);
    roadChevShape.closePath();

    const roadChevGeo = new THREE.ShapeGeometry(roadChevShape);
    roadChevGeo.rotateX(Math.PI / 2);
    const roadChevMat = new THREE.MeshBasicMaterial({
      color: 0xff2e97,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const roadChevMesh = new THREE.InstancedMesh(roadChevGeo, roadChevMat, 24);
    roadChevMesh.count = 0;
    roadChevMesh.frustumCulled = false;
    roadChevMesh.visible = false;
    this.scene.add(roadChevMesh);
    this._gpsRoadMesh = roadChevMesh;
    this._gpsRoadMat = roadChevMat;

    // 3D Taut Amber Tow-Rope Mesh for manually swimming & pulling sunken cars ashore (0 PointLights!)
    const towGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 6);
    const towMat = new THREE.MeshBasicMaterial({
      color: 0xffd84d,
      transparent: true,
      opacity: 0.92,
    });
    const towMesh = new THREE.Mesh(towGeo, towMat);
    towMesh.visible = false;
    towMesh.frustumCulled = false;
    this.scene.add(towMesh);
    this._towCableMesh = towMesh;

    this._gpsArrowDisposables = [geo, mat, haloGeo, haloMat, roadChevGeo, roadChevMat, towGeo, towMat];
  }

  _initHeliLandingRing() {
    const group = new THREE.Group();
    group.visible = false;
    const outerGeo = new THREE.RingGeometry(2.1, 2.55, 28);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const outerRing = new THREE.Mesh(outerGeo, outerMat);

    const discGeo = new THREE.CircleGeometry(1.9, 24);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x050814,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(discGeo, discMat);
    shadowDisc.position.y = -0.02;

    const crossGeoA = new THREE.PlaneGeometry(1.4, 0.22);
    crossGeoA.rotateX(-Math.PI / 2);
    const crossGeoB = new THREE.PlaneGeometry(0.22, 1.4);
    crossGeoB.rotateX(-Math.PI / 2);
    const crossA = new THREE.Mesh(crossGeoA, outerMat);
    const crossB = new THREE.Mesh(crossGeoB, outerMat);
    crossA.position.y = 0.01;
    crossB.position.y = 0.01;

    group.add(shadowDisc, outerRing, crossA, crossB);
    this.scene.add(group);
    this.heliLandingRing = { group, outerMat, discMat };
  }

  _ensureParachuteRig() {
    if (this.parachuteRig) return this.parachuteRig;
    const chute = new THREE.Group();
    chute.visible = false;

    const canopyGeo = new THREE.SphereGeometry(2.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const canopyMat = new THREE.MeshBasicMaterial({
      color: 0xff2a85,
      side: THREE.DoubleSide,
    });
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.y = 3.05;
    canopy.scale.set(1.18, 0.72, 0.92);

    const stripeGeo = new THREE.SphereGeometry(2.18, 16, 10, -0.45, 0.9, 0, Math.PI * 0.47);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide });
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.y = 3.06;
    stripe.scale.set(1.18, 0.72, 0.92);

    const goldGeo = new THREE.SphereGeometry(2.18, 16, 10, Math.PI - 0.45, 0.9, 0, Math.PI * 0.47);
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xffd84d, side: THREE.DoubleSide });
    const goldStripe = new THREE.Mesh(goldGeo, goldMat);
    goldStripe.position.y = 3.06;
    goldStripe.scale.set(1.18, 0.72, 0.92);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const lineGeo = new THREE.CylinderGeometry(0.018, 0.018, 2.55, 4);
    for (const [lx, lz, rx, rz] of [
      [-1.05, 0.55, 0.2, 0.36],
      [1.05, 0.55, 0.2, -0.36],
      [-1.05, -0.55, -0.2, 0.36],
      [1.05, -0.55, -0.2, -0.36],
    ]) {
      const line = new THREE.Mesh(lineGeo, lineMat);
      line.position.set(lx * 0.65, 2.65, lz * 0.65);
      line.rotation.set(rx, 0, rz);
      chute.add(line);
    }

    chute.add(canopy, stripe, goldStripe);
    this.localRig?.group?.add(chute);
    this.parachuteRig = chute;
    return chute;
  }

  _setParachuteActive(active, playSfx = false) {
    const next = Boolean(active);
    this.parachuteActive = next;
    const rig = this._ensureParachuteRig();
    if (rig) rig.visible = next;
    if (next && playSfx) {
      this.sfx.playParachuteDeploy?.();
    }
  }

  _getActiveGpsTarget() {
    if (this.activeStreetRace) {
      const cp = this.activeStreetRace.checkpoints[this.activeStreetRace.cpIdx];
      if (cp) return { x: cp.x, z: cp.z, color: 0x00f0ff };
    }
    if (this.activeRampage) {
      let nearest = null;
      let bestD = Infinity;
      for (const g of this.missionGuards.values()) {
        if (!g.alive || !g.rampage) continue;
        const pos = g.rig.group.position;
        const d = Math.hypot(pos.x - this.localState.x, pos.z - this.localState.z);
        if (d < bestD) {
          bestD = d;
          nearest = { x: pos.x, z: pos.z, color: 0xff2a4d };
        }
      }
      if (nearest) return nearest;
    }
    if (this.sideJob) {
      return {
        x: this.sideJob.targetX,
        z: this.sideJob.targetZ,
        color:
          this.sideJob.kind === 'taxi'
            ? 0xfacc15
            : this.sideJob.kind === 'hit'
              ? 0x00f0ff
              : 0xff2a4d,
      };
    }
    if (this.customWaypoint) {
      return {
        x: this.customWaypoint.x,
        z: this.customWaypoint.z,
        color: 0xff2e97,
        colorHex: '#ff2e97',
        label: this.customWaypoint.label || 'GPS Pin',
        isCustom: true,
      };
    }
    if (!this.storyCompletedAll) {
      const ch = STORY_CHAPTERS[this.storyIndex];
      const stage = this._getCurrentStoryStage(ch);
      if (ch && stage) {
        const kind = stage.kind || ch.type || ch.kind;
        const job = MISSION_STAGES[kind]?.hud(this, stage).point;
        if (job) return { x: job.x, z: job.z, color: 0xffd84d };
        if (kind === 'heat_escape' || kind === 'pay_n_spray') {
          const wp = stage.waypoint || PAY_N_SPRAY;
          return { x: wp.x, z: wp.z, color: 0xffd84d };
        }
        if (kind === 'convoy_destroy' || kind === 'destroy_targets') {
          let nearest = null;
          let bestD = Infinity;
          for (const t of this.missionTargets.values()) {
            if (!t.alive) continue;
            const d = Math.hypot(t.x - this.localState.x, t.z - this.localState.z);
            if (d < bestD) {
              bestD = d;
              nearest = { x: t.x, z: t.z, color: 0xff2a4d };
            }
          }
          if (nearest) return nearest;
        }
        if (kind === 'eliminate' || kind === 'eliminate_guards' || kind === 'boss_fight') {
          let nearest = null;
          let bestD = Infinity;
          for (const g of this.missionGuards.values()) {
            if (!g.alive || g.rampage) continue;
            const pos = g.rig.group.position;
            const d = Math.hypot(pos.x - this.localState.x, pos.z - this.localState.z);
            if (d < bestD) {
              bestD = d;
              nearest = { x: pos.x, z: pos.z, color: g.isBoss ? 0xff2a4d : 0xffd84d };
            }
          }
          if (nearest) return nearest;
        }
        const wps = this._getStageWaypoints(stage, ch);
        const wp = wps[this.storyWaypointIdx] || wps[0];
        if (wp) return { x: wp.x, z: wp.z, color: 0xffd84d };
      }
    }
    return null;
  }

  _recomputeGpsRoute(force = false) {
    const now = performance.now();
    const target = this._getActiveGpsTarget();
    if (!target) {
      this.activeGpsRoute = null;
      this._gpsRouteLastKey = '';
      return null;
    }
    const targetKey = `${Math.round(target.x)},${Math.round(target.z)},${target.isCustom ? 1 : 0}`;
    if (!force && now < this._gpsRouteNextAt && targetKey === this._gpsRouteLastKey) {
      return this.activeGpsRoute;
    }
    this._gpsRouteNextAt = now + 320;
    this._gpsRouteLastKey = targetKey;

    const activeVeh = this.localState.vehicleId ? this.vehicles.get(this.localState.vehicleId) : null;
    const model = activeVeh?.meta?.model || '';
    const isBoatOrAir = isBoatModel(model) || isAircraftModel(model);
    const speedMps = activeVeh
      ? Math.max(18, Math.abs(this.vehicleSpeed || 0) || 26)
      : 7.5;
    const headingYaw = activeVeh ? activeVeh.current.yaw : this.localState.yaw;

    const route = computeShortestRoadRoute(
      this.localState.x,
      this.localState.z,
      target.x,
      target.z,
      { speedMps, headingYaw, isBoatOrAir }
    );
    if (!route) {
      this.activeGpsRoute = null;
      return null;
    }
    const colorHex =
      target.colorHex ||
      (target.color === 0xff2e97
        ? '#ff2e97'
        : target.color === 0x00f0ff
          ? '#00f0ff'
          : target.color === 0xfacc15
            ? '#facc15'
            : target.color === 0xff2a4d
              ? '#ff2a4d'
              : '#ffd84d');
    this.activeGpsRoute = {
      ...route,
      label: target.label || (target.isCustom ? 'GPS Pin' : 'Mission Objective'),
      isCustom: Boolean(target.isCustom),
      color: target.color || 0xffd84d,
      colorHex,
      destX: target.x,
      destZ: target.z,
    };
    return this.activeGpsRoute;
  }

  _updateGpsArrow(dt) {
    if (!this.gpsArrow) return;
    if (!this.localState.alive || this.introActive || this.activeCutscene) {
      this.gpsArrow.visible = false;
      if (this._gpsRoadMesh) this._gpsRoadMesh.visible = false;
      return;
    }
    const target = this._getActiveGpsTarget();
    if (!target) {
      this.gpsArrow.visible = false;
      if (this._gpsRoadMesh) this._gpsRoadMesh.visible = false;
      this.activeGpsRoute = null;
      return;
    }
    const directDist = Math.hypot(target.x - this.localState.x, target.z - this.localState.z);
    if (directDist < 4.5) {
      this.gpsArrow.visible = false;
      if (this._gpsRoadMesh) this._gpsRoadMesh.visible = false;
      return;
    }

    const route = this._recomputeGpsRoute(false);
    const aimPt = route?.nextPoint || target;
    const dx = aimPt.x - this.localState.x;
    const dz = aimPt.z - this.localState.z;

    this.gpsArrow.visible = true;
    const baseHeight = this.localState.vehicleId ? 3.45 : 2.72;
    const bob = Math.sin(this.elapsedSec * 4.2) * 0.09;
    this.gpsArrow.position.set(
      this.localState.x,
      (this.localState.y || 0) + baseHeight + bob,
      this.localState.z
    );
    const desiredYaw = Math.atan2(dx, dz);
    this.gpsArrow.rotation.y = lerpAngle(this.gpsArrow.rotation.y, desiredYaw, Math.min(1, dt * 12));
    if (this._gpsArrowMat) {
      this._gpsArrowMat.color.setHex(target.color || 0xffd84d);
      this._gpsArrowMat.emissive.setHex(target.color || 0xffae00);
    }
    if (this._gpsArrowHalo) {
      const pulse = 0.92 + Math.sin(this.elapsedSec * 5.2) * 0.14;
      this._gpsArrowHalo.scale.set(pulse, pulse, 1);
      this._gpsArrowHalo.material.color.setHex(target.color || 0xffd84d);
    }

    // Update 3D Street-Surface Animated GPS Chevrons along the shortest road route
    if (this._gpsRoadMesh && route && route.points && route.points.length >= 2 && !route.isDirect) {
      const spacing = 11.5;
      const phaseOffset = (this.elapsedSec * 14.0) % spacing;
      const chevrons = sampleRouteChevrons(route.points, {
        spacing,
        maxCount: 22,
        phaseOffset,
        startOffset: this.localState.vehicleId ? 8.5 : 5.5,
      });
      const dummy = this._gpsRoadDummy;
      let count = 0;
      for (let i = 0; i < chevrons.length && count < 24; i++) {
        const c = chevrons[i];
        const fadeScale = 1.0 - c.progress * 0.35;
        dummy.position.set(c.x, c.y + 0.34, c.z);
        dummy.rotation.set(0, c.yaw, 0);
        dummy.scale.set(fadeScale, 1, fadeScale);
        dummy.updateMatrix();
        this._gpsRoadMesh.setMatrixAt(count, dummy.matrix);
        count++;
      }
      this._gpsRoadMesh.count = count;
      this._gpsRoadMesh.visible = count > 0;
      if (count > 0) {
        this._gpsRoadMesh.instanceMatrix.needsUpdate = true;
        if (this._gpsRoadMat) {
          this._gpsRoadMat.color.setHex(target.isCustom ? 0xff2e97 : target.color || 0x00f0ff);
          this._gpsRoadMat.opacity = 0.56 + 0.18 * Math.sin(this.elapsedSec * 5.0);
        }
      }
    } else if (this._gpsRoadMesh) {
      this._gpsRoadMesh.visible = false;
    }
  }

  _isLocalOnlyVehicle(vehicleId) {
    if (typeof vehicleId !== 'string') return false;
    if (vehicleId.startsWith('hijack-') || vehicleId.startsWith('panzer-')) return true;
    return Boolean(this.vehicles.get(vehicleId)?.meta?.localOnly);
  }

  _isDrivingRhino() {
    if (!this.localState.vehicleId) return false;
    const entry = this.vehicles.get(this.localState.vehicleId);
    return entry?.meta?.model === 'rhino' || String(this.localState.vehicleId).startsWith('panzer-');
  }

  _getRooftopHeightAt(x, z, currentY) {
    let bestY = 0;
    for (let i = 0; i < BUILDING_AABBS.length; i++) {
      const b = BUILDING_AABBS[i];
      if (
        x >= b.minX - 0.8 &&
        x <= b.maxX + 0.8 &&
        z >= b.minZ - 0.8 &&
        z <= b.maxZ + 0.8 &&
        currentY >= b.maxY - 1.25
      ) {
        if (b.maxY > bestY) bestY = b.maxY;
      }
    }
    return bestY;
  }

  _resolveHelicopterCollision(x, z, y, radius = 2.4) {
    const minX = OCEAN_BOUNDS.minX + 12 + radius;
    const maxX = OCEAN_BOUNDS.maxX - 12 - radius;
    const minZ = OCEAN_BOUNDS.minZ + 12 + radius;
    const maxZ = OCEAN_BOUNDS.maxZ - 12 - radius;
    let nx = Math.max(minX, Math.min(maxX, x));
    let nz = Math.max(minZ, Math.min(maxZ, z));
    let collided = nx !== x || nz !== z;

    // While airborne (y > 0.6), bypass clampToNearestLand so helicopters soar over Solmar Bay & oceans!
    if (y <= 0.6) {
      const landed = clampToNearestLand(nx, nz, radius);
      if (landed.x !== nx || landed.z !== nz) {
        collided = true;
        nx = landed.x;
        nz = landed.z;
      }
    }

    const nearby = this.collision._queryNearby
      ? this.collision._queryNearby(nx, nz)
      : BUILDING_AABBS;
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      // Only collide horizontally with buildings when strictly below rooftop slab (-0.65m tolerance for clean rooftop landings!)
      if (y >= b.maxY - 0.65) continue;
      const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 0.000001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        } else {
          const dLeft = Math.abs(nx - b.minX);
          const dRight = Math.abs(b.maxX - nx);
          const dTop = Math.abs(nz - b.minZ);
          const dBottom = Math.abs(b.maxZ - nz);
          const minEdge = Math.min(dLeft, dRight, dTop, dBottom);
          if (minEdge === dLeft) nx = b.minX - radius;
          else if (minEdge === dRight) nx = b.maxX + radius;
          else if (minEdge === dTop) nz = b.minZ - radius;
          else nz = b.maxZ + radius;
        }
      }
    }
    return { x: nx, z: nz, collided };
  }

  _initSideJobMarker() {
    const group = new THREE.Group();
    group.visible = false;

    const beamGeo = new THREE.CylinderGeometry(0.95, 1.35, 24, 16, 1, true);
    beamGeo.translate(0, 12, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);

    const ringGeo = new THREE.RingGeometry(2.4, 3.3, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.14;

    group.add(beam, ring);
    this.scene.add(group);
    this.sideJobMarker = {
      group,
      beam,
      ring,
      beamGeo,
      beamMat,
      ringGeo,
      ringMat,
    };
  }

  _setSideJobMarkerStyle(colorHex, x, z) {
    if (!this.sideJobMarker) return;
    this.sideJobMarker.beamMat.color.setHex(colorHex);
    this.sideJobMarker.ringMat.color.setHex(colorHex);
    this.sideJobMarker.group.position.set(x, 0, z);
    this.sideJobMarker.group.visible = true;
  }

  _cleanupVigilanteTarget() {
    const t = this.sideJob?.target;
    if (t?.rig) {
      this.scene.remove(t.rig.group);
      t.rig.dispose();
    }
    if (t?.haloGeo) t.haloGeo.dispose();
    if (t?.haloMat) t.haloMat.dispose();
  }

  _cancelSideJob(showToast = false) {
    if (!this.sideJob) return;
    const prevKind = this.sideJob.kind;
    this._cleanupVigilanteTarget();
    this.sideJob = null;
    if (this.sideJobMarker) this.sideJobMarker.group.visible = false;
    if (showToast) {
      this.onToast?.(
        prevKind === 'taxi'
          ? '🚕 Taxi Driver Mission cancelled.'
          : prevKind === 'hit'
            ? '☎ The Operator Contract cancelled.'
            : '🚔 Vigilante Mission cancelled.'
      );
    }
    this.lastHudEmit = 0;
  }

  _toggleSideJob() {
    if (!this.localState.alive) return;
    if (this.sideJob) {
      this._cancelSideJob(true);
      return;
    }
    if (!this.localState.vehicleId) {
      this._startCourierJob(1);
      return;
    }
    const entry = this.vehicles.get(this.localState.vehicleId);
    const model = entry?.meta?.model || '';
    const vName = String(entry?.meta?.name || '').toLowerCase();
    if (model === 'taxi') {
      this._startTaxiJob(1);
    } else if (
      model === 'rhino' ||
      model === 'police' ||
      model === 'vcpd' ||
      model === 'enforcer' ||
      vName.includes('spd') ||
      vName.includes('police')
    ) {
      this._startVigilanteJob(1);
    } else {
      this._startCourierJob(1);
    }
  }

  _startCourierJob(level = 1) {
    this._cleanupVigilanteTarget();
    const candidates = TAXI_DESTINATIONS.filter((lm) => {
      const d = Math.hypot(lm.x - this.localState.x, lm.z - this.localState.z);
      return d >= 65 && d <= 260;
    });
    const fallback = TAXI_DESTINATIONS.filter(
      (lm) => Math.hypot(lm.x - this.localState.x, lm.z - this.localState.z) >= 55
    );
    const pool = candidates.length > 0 ? candidates : fallback.length > 0 ? fallback : TAXI_DESTINATIONS;
    const picked = pool[Math.floor(Math.random() * pool.length)];

    this.sideJob = {
      kind: 'courier',
      level,
      label: `Pizza / Express Delivery: ${picked.name}`,
      targetX: picked.x,
      targetZ: picked.z,
      timeLeft: 70,
      target: null,
    };
    this._setSideJobMarkerStyle(0x22c55e, picked.x, picked.z);
    this.sfx.playHitmarker();
    this.onToast?.(`🍕 DELIVERY #${level}: Deliver order to ${picked.name} for modest honest pay (+$95-$145)!`);
    this.lastHudEmit = 0;
  }

  _startTaxiJob(level = 1) {
    this._cleanupVigilanteTarget();
    const candidates = TAXI_DESTINATIONS.filter(
      (lm) => Math.hypot(lm.x - this.localState.x, lm.z - this.localState.z) >= 90
    );
    const pool = candidates.length > 0 ? candidates : TAXI_DESTINATIONS;
    const picked = pool[Math.floor(Math.random() * pool.length)];

    this.sideJob = {
      kind: 'taxi',
      level,
      label: picked.name,
      targetX: picked.x,
      targetZ: picked.z,
      timeLeft: 75,
      target: null,
    };
    this._setSideJobMarkerStyle(0xfacc15, picked.x, picked.z);
    this.sfx.playHitmarker();
    this.onToast?.(`🚕 TAXI FARE #${level}: Drop passenger at ${picked.name}!`);
    this.lastHudEmit = 0;
  }

  _startVigilanteJob(level = 1) {
    this._cleanupVigilanteTarget();
    const candidates = VIGILANTE_ROADS.filter((pt) => {
      const d = Math.hypot(pt.x - this.localState.x, pt.z - this.localState.z);
      return d >= 80 && d <= 280;
    });
    const fallback = VIGILANTE_ROADS.filter(
      (pt) => Math.hypot(pt.x - this.localState.x, pt.z - this.localState.z) >= 50
    );
    const pool = candidates.length > 0 ? candidates : fallback.length > 0 ? fallback : VIGILANTE_ROADS;
    const spot = pool[Math.floor(Math.random() * pool.length)];
    const safe = this.collision.resolvePlayerCircle(spot.x, spot.z, 0.65);

    const rig = new CharacterRig({
      nickname: `SUSPECT LVL ${level}`,
      outfitId: 'midnight-purple',
      isLocal: false,
      role: 'syndicate',
    });
    rig.setWeapon('smg');
    rig.group.position.set(safe.x, 0, safe.z);

    // Glowing red criminal target halo above suspect's head
    const haloGeo = targetHaloGeometry(0.62);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff2a4d,
      transparent: true,
      opacity: 0.92,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.y = 2.55;
    rig.group.add(halo);
    this.scene.add(rig.group);

    this.sideJob = {
      kind: 'vigilante',
      level,
      label: `Level ${level} Suspect`,
      targetX: safe.x,
      targetZ: safe.z,
      timeLeft: 65,
      target: {
        rig,
        halo,
        haloGeo,
        haloMat,
        baseX: safe.x,
        baseZ: safe.z,
        x: safe.x,
        z: safe.z,
        hp: 100,
        alive: true,
        angle: Math.random() * Math.PI * 2,
      },
    };
    this._setSideJobMarkerStyle(0xff2a4d, safe.x, safe.z);
    this.sfx.playHitmarker();
    this.onToast?.(`🚔 VIGILANTE LEVEL ${level}: Eliminate the criminal suspect!`);
    this.lastHudEmit = 0;
  }

  _startPayphoneContract(booth) {
    this._cleanupVigilanteTarget();
    this._hitContractCount += 1;
    const contracts = [
      { codename: 'Road Kill', name: 'Carl Pearson', x: 245, z: -245 },
      { codename: 'Waste the Wife', name: 'Mrs. Dawson', x: 6, z: 76 },
      { codename: 'Autocide', name: 'Mike Griffin', x: -318, z: -205 },
      { codename: 'Check Out at the Check In', name: 'Syndicate Courier', x: -338, z: 298 },
      { codename: 'Loose Ends', name: 'Nick Kong', x: 268, z: -348 },
    ];
    const farContracts = contracts.filter(
      (c) => Math.hypot(c.x - this.localState.x, c.z - this.localState.z) >= 120
    );
    const pool = farContracts.length > 0 ? farContracts : contracts;
    const picked = pool[(this._hitContractCount - 1) % pool.length];
    const safe = this.collision.resolvePlayerCircle(picked.x, picked.z, 0.75);

    const rig = new CharacterRig({
      nickname: `VIP: ${picked.name}`,
      outfitId: 'crimson-suit',
      isLocal: false,
      role: 'syndicate',
    });
    rig.setWeapon('smg');
    rig.group.position.set(safe.x, 0, safe.z);

    const haloGeo = targetHaloGeometry(0.68);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.94,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.y = 2.6;
    rig.group.add(halo);
    this.scene.add(rig.group);

    this.sideJob = {
      kind: 'hit',
      level: this._hitContractCount,
      codename: picked.codename,
      label: `${picked.codename} — ${picked.name}`,
      targetX: safe.x,
      targetZ: safe.z,
      timeLeft: 105,
      target: {
        rig,
        halo,
        haloGeo,
        haloMat,
        baseX: safe.x,
        baseZ: safe.z,
        x: safe.x,
        z: safe.z,
        hp: 140,
        alive: true,
        angle: Math.random() * Math.PI * 2,
      },
    };
    this._setSideJobMarkerStyle(0x00f0ff, safe.x, safe.z);
    this.sfx.playMissionChime();
    this.onToast?.(`☎ THE OPERATOR ("${picked.codename}"): Eliminate ${picked.name} for +$${this._jobReward(40)}! (${booth?.name || 'Payphone'})`);
    this.lastHudEmit = 0;
  }

  _jobReward(base) {
    const malibuMult = this.ownedProperties?.has('prop-malibu') ? 1.5 : 1.0;
    const hustlerMult = this.ownedPerks?.has('perk_hustler') ? 1.25 : 1.0;
    return Math.round(base * malibuMult * hustlerMult);
  }

  _updatePayphoneProximity(now) {
    // Always detect Gas Stations (driving or on foot!) & Car Dealership Showrooms!
    if (this.localState.alive) {
      const px = this.localState.vehicleId ? this.carState.x : this.localState.x;
      const pz = this.localState.vehicleId ? this.carState.z : this.localState.z;
      let closestGas = null;
      let bestGD = Infinity;
      for (let i = 0; i < GAS_STATIONS.length; i++) {
        const gs = GAS_STATIONS[i];
        const d = Math.hypot(gs.x - px, gs.z - pz);
        if (d <= (gs.radius || 11.5) + 1.5 && d < bestGD) {
          bestGD = d;
          closestGas = gs;
        }
      }
      if (closestGas) {
        const activeVeh = this.localState.vehicleId
          ? this.vehicles.get(this.localState.vehicleId)
          : this._findNearestEnterableVehicle?.();
        const spec = activeVeh ? getVehicleSpec(activeVeh.meta.model) : null;
        const fuelVal = activeVeh ? (activeVeh.meta.fuel ?? 100) : 100;
        const missing = Math.max(0, 100 - fuelVal);
        const fuelType = spec?.fuelType || 'petrol';
        const fuelInfo = getFuelTypeInfo(fuelType);
        const estCost =
          missing < 2
            ? 0
            : fuelType === 'gas'
              ? Math.max(24, Math.round(missing * 0.56))
              : fuelType === 'diesel'
                ? Math.max(40, Math.round(missing * 1.04))
                : fuelType === 'avfuel'
                  ? Math.max(60, Math.round(missing * 1.7))
                  : Math.max(36, Math.round(missing * 0.9));
        this.nearGasStation = {
          id: closestGas.id,
          name: closestGas.name,
          fuelType,
          fuelLabel: fuelInfo.label || fuelInfo.short || 'FUEL',
          fuelPct: Math.round(fuelVal),
          estCost,
          hasVehicle: Boolean(activeVeh),
          vehicleId: activeVeh?.meta?.id || null,
        };
      } else {
        this.nearGasStation = null;
      }

      let closestDealer = null;
      let bestDD = Infinity;
      for (let i = 0; i < CAR_DEALERSHIPS.length; i++) {
        const dl = CAR_DEALERSHIPS[i];
        const d = Math.hypot(dl.x - px, dl.z - pz);
        if (d <= (dl.radius || 8.5) + 1.5 && d < bestDD) {
          bestDD = d;
          closestDealer = dl;
        }
      }
      this.nearDealership = closestDealer
        ? { id: closestDealer.id, name: closestDealer.name, district: closestDealer.district }
        : null;
    } else {
      this.nearGasStation = null;
      this.nearDealership = null;
    }

    if (!this.world?.getPayphoneBooths || !this.localState.alive || this.localState.vehicleId) {
      this.nearPayphone = null;
      this.nearHealKiosk = null;
      this.nearAmmuNation = null;
      return;
    }
    const booths = this.world.getPayphoneBooths();
    let closest = null;
    let bestD = Infinity;
    for (let i = 0; i < booths.length; i++) {
      const b = booths[i];
      const d = Math.hypot(b.x - this.localState.x, b.z - this.localState.z);
      if (d < bestD) {
        bestD = d;
        closest = b;
      }
    }
    if (closest && bestD <= 15 && this.sideJob?.kind !== 'hit' && now - this._lastPayphoneRingAt > 4800) {
      this._lastPayphoneRingAt = now;
      this.sfx.playPayphoneRing?.();
    }
    this.nearPayphone = closest && bestD <= 4.4 ? closest : null;

    // Check Snack / Pizza Heal Kiosk proximity
    let closestKiosk = null;
    let bestKD = Infinity;
    const kiosks = this.world.getHealKiosks?.() || [];
    for (let i = 0; i < kiosks.length; i++) {
      const k = kiosks[i];
      const d = Math.hypot(k.x - this.localState.x, k.z - this.localState.z);
      if (d < bestKD) {
        bestKD = d;
        closestKiosk = k;
      }
    }
    this.nearHealKiosk = closestKiosk && bestKD <= 3.6 ? closestKiosk : null;

    // Check 3D Gulf Outfitters Weapon Storefront proximity
    let closestAmmu = null;
    let bestAD = Infinity;
    const ammus = this.world.getAmmuNationShops?.() || [];
    for (let i = 0; i < ammus.length; i++) {
      const a = ammus[i];
      const d = Math.hypot(a.x - this.localState.x, a.z - this.localState.z);
      if (d < bestAD) {
        bestAD = d;
        closestAmmu = a;
      }
    }
    this.nearAmmuNation = closestAmmu && bestAD <= 4.6 ? closestAmmu : null;

    // Check 1986 Neon Casino Entrance proximity
    let closestCasino = null;
    let bestCD = Infinity;
    const casinos = Economy.CASINO_LOCATIONS || [];
    for (let i = 0; i < casinos.length; i++) {
      const c = casinos[i];
      const d = Math.hypot(c.x - this.localState.x, c.z - this.localState.z);
      if (d < bestCD) {
        bestCD = d;
        closestCasino = c;
      }
    }
    this.nearCasino = closestCasino && bestCD <= 8.5 ? closestCasino : null;

    // Club Meridian 3D VIP Penthouse Lounge proximity (street entrance & interior stations)
    const vipBounds = MALIBU_VIP_CONFIG.bounds;
    const isInsideVip =
      !this.localState.vehicleId &&
      (this.localState.y || 0) >= 18.5 &&
      this.localState.x >= vipBounds.minX - 2.5 &&
      this.localState.x <= vipBounds.maxX + 2.5 &&
      this.localState.z >= vipBounds.minZ - 2.5 &&
      this.localState.z <= vipBounds.maxZ + 2.5;
    this.inMalibuVip = isInsideVip;

    if (this.localState.vehicleId) {
      this.nearVipAction = null;
    } else if (isInsideVip) {
      let bestStation = null;
      let bestDist = Infinity;
      const stations = Object.values(MALIBU_VIP_CONFIG.stations);
      for (let i = 0; i < stations.length; i++) {
        const st = stations[i];
        const d = Math.hypot(st.x - this.localState.x, st.z - this.localState.z);
        if (d <= st.radius && d < bestDist) {
          bestDist = d;
          bestStation = st;
        }
      }
      this.nearVipAction = bestStation;
    } else {
      const ent = MALIBU_VIP_CONFIG.entrance;
      const dEnt = Math.hypot(ent.x - this.localState.x, ent.z - this.localState.z);
      this.nearVipAction =
        dEnt <= ent.radius && (this.localState.y || 0) < 4
          ? { id: 'enter', label: 'Enter Club Meridian VIP Lounge' }
          : null;
    }

    // Check nearby submerged car/motorcycle that can be salvaged back to dry shore with [R]
    let closestSub = null;
    let bestSD = Infinity;
    for (const entry of this.vehicles.values()) {
      const m = entry.meta.model;
      if (isBoatModel(m) || isAircraftModel(m)) continue;
      if ((entry.meta.hp ?? 100) <= 0) continue;
      const inWater = Boolean(entry.meta.submerged) || (isPointInWater(entry.current.x, entry.current.z, 0.2) && (entry.current.y || 0) < -0.15);
      if (!inWater) continue;
      const d = Math.hypot(entry.current.x - this.localState.x, entry.current.z - this.localState.z);
      if (d < bestSD) {
        bestSD = d;
        closestSub = entry;
      }
    }
    this.nearSubmergedVehicle =
      closestSub && bestSD <= 13.5
        ? { id: closestSub.meta.id, name: closestSub.meta.name, deep: (closestSub.current.y || 0) < -0.55 }
        : null;
  }

  refuelAtGasStation() {
    if (!this.localState.alive || !this.nearGasStation) return;
    const gs = this.nearGasStation;
    const targetEntry = this.localState.vehicleId
      ? this.vehicles.get(this.localState.vehicleId)
      : gs.vehicleId
        ? this.vehicles.get(gs.vehicleId)
        : this._findNearestEnterableVehicle?.();
    if (!targetEntry) {
      this.onToast?.('⛽ Drive or bring a vehicle under the Solmar Petrol canopy to refuel!');
      return;
    }
    const curFuel = Number.isFinite(targetEntry.meta.fuel) ? targetEntry.meta.fuel : 100;
    if (curFuel >= 98) {
      this.sfx.playSwitchClick?.();
      this.onToast?.('⛽ Tank is already full!');
      return;
    }
    if (this._isLocalOnlyVehicle(targetEntry.meta.id)) {
      const cost = gs.estCost || 25;
      targetEntry.meta.fuel = 100;
      this.sfx.playFuelPump?.();
      this.effects?.spawnFloatingText?.(targetEntry.current.x, (targetEntry.current.y || 0) + 2.3, targetEntry.current.z, '⛽ 100% FULL!', '#4ade80');
      this.onToast?.(`⛽ ${gs.name}: Filled ${gs.fuelLabel} to 100%!`);
      this.lastHudEmit = 0;
      return;
    }
    this.socket.emit(
      'vehicle:refuel',
      { vehicleId: targetEntry.meta.id, stationId: gs.id },
      (res) => {
        if (res?.ok) {
          targetEntry.meta.fuel = 100;
          this.sfx.playFuelPump?.();
          this.effects?.spawnFloatingText?.(
            targetEntry.current.x,
            (targetEntry.current.y || 0) + 2.3,
            targetEntry.current.z,
            `⛽ FULL (-$${res.cost})`,
            '#4ade80'
          );
          this.lastHudEmit = 0;
        } else if (res?.error) {
          this.sfx.playSwitchClick?.();
          this.onToast?.(res.error);
        }
      }
    );
  }

  buyDealershipVehicle(model, color = null, dealershipId = null) {
    const dlId = dealershipId || this.nearDealership?.id || CAR_DEALERSHIPS[0]?.id || 'dealer-sunshine';
    return new Promise((resolve) => {
      this.socket.emit('dealership:buy', { model, dealershipId: dlId, color }, (res) => {
        if (res?.ok && res.vehicle) {
          const v = res.vehicle;
          if (!this.vehicles.has(v.id)) {
            const rig = new VehicleRig(v);
            rig.group.position.set(v.x, v.y || 0, v.z);
            rig.group.rotation.y = v.yaw || 0;
            this.scene.add(rig.group);
            this.vehicles.set(v.id, {
              rig,
              current: { x: v.x, y: v.y || 0, z: v.z, yaw: v.yaw || 0, speed: 0, steer: 0 },
              target: { x: v.x, y: v.y || 0, z: v.z, vx: 0, vz: 0, yaw: v.yaw || 0, speed: 0, steer: 0, drifting: false, nitro: false, receivedAt: performance.now() },
              meta: { ...v, fuel: 100 },
            });
          }
          this.sfx.playMissionChime?.();
          this.effects?.spawnDriftPuff?.(v.x, v.z, '#00f0ff');
          this.onToast?.(`🚗 Bought ${v.name}! Delivered right outside ${res.dealershipName || 'the Showroom'}!`);
          this.lastHudEmit = 0;
        }
        resolve(res || { ok: false, error: 'Dealership unavailable.' });
      });
    });
  }

  _updateVehicleFuel(dt, entry, throttleAbs = 0, wantNitro = false, isAir = false) {
    if (!entry?.meta) return false;
    if (!Number.isFinite(entry.meta.fuel)) entry.meta.fuel = 100;
    const spec = getVehicleSpec(entry.meta.model);
    const burnBase = spec.fuelBurnPerSec ?? 0.55;
    const activeFactor = isAir
      ? 0.45 + 0.75 * Math.min(1, throttleAbs)
      : throttleAbs > 0.05
        ? 0.35 + 0.65 * Math.min(1, throttleAbs)
        : 0.06;
    const nitroMult = wantNitro ? 2.2 : 1.0;
    entry.meta.fuel = Math.max(0, entry.meta.fuel - burnBase * activeFactor * nitroMult * dt);
    const isEmpty = entry.meta.fuel <= 0.05;
    if (isEmpty && throttleAbs > 0.1) {
      const now = performance.now();
      if (now - this._lastEmptyFuelToastAt > 4200) {
        this._lastEmptyFuelToastAt = now;
        const fi = getFuelTypeInfo(spec.fuelType);
        this.onToast?.(`⛽ OUT OF ${fi.label || fi.short || 'FUEL'}! Refuel at any ⛽ Gas Station or buy a $180 Jerrycan in Shop [B]!`);
      }
    }
    return isEmpty;
  }

  _getTerrainY(x, z) {
    return typeof WorldData.getTerrainHeight === 'function' ? WorldData.getTerrainHeight(x, z) : 0;
  }

  _applyExplosionDamageToPlayer(bx, by, bz, maxRadius = 11.5, maxDamage = 92, source = 'Explosion') {
    if (!this.localState.alive) return;
    const now = performance.now();
    if (now - this._lastExplosionSelfDmgAt < 220) return;
    const px = this.localState.vehicleId ? this.carState.x : this.localState.x;
    const py = (this.localState.vehicleId ? this.carState.y : this.localState.y) + 0.9;
    const pz = this.localState.vehicleId ? this.carState.z : this.localState.z;
    const dist = Math.hypot(px - bx, py - (by || 0.8), pz - bz);
    if (dist > maxRadius) return;

    this._lastExplosionSelfDmgAt = now;
    const falloff = Math.max(0.28, 1 - dist / maxRadius);
    const inRhino = this._isDrivingRhino();
    const rawDmg = Math.round(maxDamage * falloff * (inRhino ? 0.42 : 1.0));
    const dmg = Math.max(8, Math.min(100, rawDmg));

    this.sfx.playHurt?.();
    this.cameraDirector?.addShake?.(Math.min(1.0, 0.45 + falloff * 0.55));
    this.effects?.spawnFloatingText?.(px, py + 1.4, pz, `💥 -${dmg} HP`, '#ff2a4d');
    this.socket.emit('combat:selfDamage', { damage: dmg, source, explosive: true });
  }

  handleVehicleExplosion(info) {
    if (!info || this.destroyed) return;
    const entry = info.vehicleId ? this.vehicles.get(info.vehicleId) : null;
    const ex = Number.isFinite(info.x) ? info.x : entry?.current?.x;
    const ey = Number.isFinite(info.y) ? info.y : (entry?.current?.y || 0) + 0.85;
    const ez = Number.isFinite(info.z) ? info.z : entry?.current?.z;
    if (!Number.isFinite(ex) || !Number.isFinite(ez)) return;
    this.effects?.spawnExplosion?.(ex, ey, ez, 2.2);
    this.sfx.playExplosion?.();
    this._applyExplosionDamageToPlayer(ex, ey, ez, 11.5, 95, `${entry?.meta?.name || 'Vehicle'} Explosion`);
  }

  _attachTowRope(target) {
    if (!target || this.localState.vehicleId) return;
    const entry = this.vehicles.get(target.id);
    if (!entry || (entry.meta.hp ?? 100) <= 0) return;
    if (entry.meta.driverId && entry.meta.driverId !== this.selfId) {
      this.onToast?.('Cannot hook tow rope while someone is driving it.');
      return;
    }
    this.towingVehicleId = target.id;
    this._towEmitTimer = 0;
    this.sfx.playTowWinch?.();
    this.onToast?.(
      `🪝 Tow rope hooked to ${target.name}! Swim & pull it to dry shore ([WASD] + [SPACE]) • [R] Release`
    );
    this.lastHudEmit = 0;
  }

  _releaseTowRope(notify = false) {
    if (!this.towingVehicleId) return;
    this.towingVehicleId = null;
    this._towDistToShore = null;
    if (this._towCableMesh) this._towCableMesh.visible = false;
    if (notify) {
      this.onToast?.('🪝 Tow rope released.');
    }
    this.lastHudEmit = 0;
  }

  _completePulledSalvage(entry) {
    if (!entry || this.vehicleToggleBusy) return;
    const targetId = entry.meta.id;
    const targetName = entry.meta.name || 'Vehicle';
    const shoreY = this._getTerrainY(entry.current.x, entry.current.z);
    this.vehicleToggleBusy = true;
    this._releaseTowRope(false);
    this.socket.emit(
      'vehicle:salvage',
      {
        vehicleId: targetId,
        x: Number(entry.current.x.toFixed(2)),
        z: Number(entry.current.z.toFixed(2)),
        yaw: Number((entry.current.yaw || 0).toFixed(3)),
        pulledByPlayer: true,
      },
      (res) => {
        this.vehicleToggleBusy = false;
        if (res?.ok && res.vehicle) {
          entry.current.x = res.vehicle.x;
          entry.current.y = res.vehicle.y ?? shoreY;
          entry.current.z = res.vehicle.z;
          entry.target.x = entry.current.x;
          entry.target.y = entry.current.y;
          entry.target.z = entry.current.z;
          entry.meta.submerged = false;
          entry.rig.group.position.set(entry.current.x, entry.current.y, entry.current.z);
          this.sfx.playTowWinch?.();
          this.sfx.playMissionChime?.();
          this.effects?.spawnSparks?.(entry.current.x, entry.current.y + 0.85, entry.current.z, 12);
          this.onToast?.(`🪝 ${targetName} pulled onto dry shore! Engine drained — ready to drive!`);
          this.nearSubmergedVehicle = null;
          this.lastHudEmit = 0;
        } else {
          this.onToast?.(res?.error || 'Could not recover vehicle on shore.');
        }
      }
    );
  }

  _updateTowingVehicle(dt) {
    if (!this.towingVehicleId) {
      if (this._towCableMesh) this._towCableMesh.visible = false;
      this._towDistToShore = null;
      return;
    }
    if (!this.localState.alive || this.localState.vehicleId) {
      this._releaseTowRope(false);
      return;
    }
    const entry = this.vehicles.get(this.towingVehicleId);
    if (!entry || (entry.meta.hp ?? 100) <= 0 || (entry.meta.driverId && entry.meta.driverId !== this.selfId)) {
      this._releaseTowRope(false);
      return;
    }

    const px = this.localState.x;
    const py = this.localState.y;
    const pz = this.localState.z;
    const vx = entry.current.x;
    const vz = entry.current.z;
    const dx = px - vx;
    const dz = pz - vz;
    const dist = Math.hypot(dx, dz);

    if (dist > 28) {
      this._releaseTowRope(true);
      return;
    }

    const ROPE_LEN = 5.2;
    let pulled = false;
    if (dist > ROPE_LEN) {
      const pullExcess = dist - ROPE_LEN;
      const pullStep = Math.min(pullExcess, Math.max(2.6, pullExcess * 4.2) * dt);
      const nx = vx + (dx / dist) * pullStep;
      const nz = vz + (dz / dist) * pullStep;
      const resolved = this.collision.resolveVehicleBuildingOnly(nx, nz, 1.9);
      entry.current.x = resolved.x;
      entry.current.z = resolved.z;
      const pullYaw = Math.atan2(dx, dz);
      entry.current.yaw = lerpAngle(entry.current.yaw || 0, pullYaw, Math.min(1, dt * 4.5));
      pulled = true;
    }

    // Throttled (4 Hz) distance to nearest dry shore for silky 60 FPS while pulling!
    this._towShoreTimer = (this._towShoreTimer || 0) - dt;
    if (this._towShoreTimer <= 0 || this._towDistToShore === null) {
      this._towShoreTimer = 0.25;
      const nearestShore = clampToNearestLand(entry.current.x, entry.current.z, 2.0);
      this._towDistToShore = Math.round(
        Math.hypot(nearestShore.x - entry.current.x, nearestShore.z - entry.current.z)
      );
    }
    const distToShore = this._towDistToShore ?? 12;

    const onDryLand = isPointOnLand(entry.current.x, entry.current.z, 1.35);
    const shoreFloorY = onDryLand ? this._getTerrainY(entry.current.x, entry.current.z) : 0;
    const desiredCarY = onDryLand
      ? shoreFloorY
      : distToShore < 8
        ? THREE.MathUtils.lerp(-0.12, -1.05, Math.min(1, distToShore / 8))
        : -1.12;
    entry.current.y = THREE.MathUtils.lerp(entry.current.y ?? -1.1, desiredCarY, Math.min(1, dt * 3.8));
    entry.target.x = entry.current.x;
    entry.target.y = entry.current.y;
    entry.target.z = entry.current.z;
    entry.target.yaw = entry.current.yaw;
    entry.rig.group.position.set(entry.current.x, entry.current.y, entry.current.z);
    entry.rig.group.rotation.y = entry.current.yaw || 0;

    if (pulled && !onDryLand && Math.random() < 0.35) {
      this.effects?.spawnSwimRipple?.(entry.current.x, entry.current.z);
      this.effects?.spawnWaterBubbles?.(entry.current.x, entry.current.y + 0.5, entry.current.z);
    }

    // Position 3D taut tow rope from player's torso/hands to vehicle's front bumper hook
    if (this._towCableMesh) {
      const hookDist = 1.9;
      const vehYaw = entry.current.yaw || 0;
      const hookX = entry.current.x + Math.sin(vehYaw) * hookDist;
      const hookZ = entry.current.z + Math.cos(vehYaw) * hookDist;
      const hookY = entry.current.y + 0.55;
      const playerHookY = py + (this.localState.swimming ? 1.15 : 0.98);

      this._towVecStart.set(px, playerHookY, pz);
      this._towVecEnd.set(hookX, hookY, hookZ);
      this._towVecDir.subVectors(this._towVecEnd, this._towVecStart);
      const cableLen = this._towVecDir.length();
      if (cableLen > 0.15) {
        this._towCableMesh.visible = true;
        this._towCableMesh.position
          .copy(this._towVecStart)
          .addScaledVector(this._towVecDir, 0.5);
        this._towCableMesh.scale.set(1, cableLen, 1);
        this._towVecDir.normalize();
        this._towCableMesh.quaternion.setFromUnitVectors(this._towUpAxis, this._towVecDir);
      } else {
        this._towCableMesh.visible = false;
      }
    }

    // Sync dragged vehicle position to Solo / P2P / Online server (~10 Hz)
    this._towEmitTimer -= dt;
    if (pulled && this._towEmitTimer <= 0) {
      this._towEmitTimer = 0.1;
      this.socket.emit('vehicle:tow', {
        vehicleId: entry.meta.id,
        x: Number(entry.current.x.toFixed(2)),
        y: Number(entry.current.y.toFixed(2)),
        z: Number(entry.current.z.toFixed(2)),
        yaw: Number((entry.current.yaw || 0).toFixed(3)),
      });
    }

    // Once YOU pull the vehicle onto dry land, it recovers right there on the shore!
    if (onDryLand) {
      this._completePulledSalvage(entry);
    }
  }

  _detonateExplosiveBarrel(bx, bz, depth = 0) {
    if (this.effects?.spawnExplosion) this.effects.spawnExplosion(bx, 0.8, bz);
    else this.effects?.spawnWallSparks?.(bx, 0.8, bz);
    this.sfx.playExplosion();
    this.cameraDirector.addShake(0.58);
    this._registerCombo?.('Fuel Barrel Blast');
    this.effects?.spawnFloatingText?.(bx, 2.2, bz, '💥 BOOM!', '#ff7043');
    this._applyExplosionDamageToPlayer(bx, 0.8, bz, 10.5, 82, 'Fuel Barrel Explosion');

    // Blast nearby Syndicate guards & Boss
    for (const g of this.missionGuards.values()) {
      if (!g.alive) continue;
      const gp = g.rig.group.position;
      if (Math.hypot(gp.x - bx, gp.z - bz) <= 11) {
        this._damageMissionGuard(g, 115, gp.x, 1.1, gp.z);
      }
    }
    // Blast nearby Mission Target vehicles
    for (const tVeh of this.missionTargets.values()) {
      if (!tVeh.alive) continue;
      if (Math.hypot(tVeh.x - bx, tVeh.z - bz) <= 12) {
        this._damageMissionTarget(tVeh, 120, tVeh.x, 1.0, tVeh.z);
      }
    }
    // Blast active Vigilante or The Operator target
    if ((this.sideJob?.kind === 'vigilante' || this.sideJob?.kind === 'hit') && this.sideJob.target?.alive) {
      const vt = this.sideJob.target;
      if (Math.hypot(vt.x - bx, vt.z - bz) <= 11) {
        this._damageVigilanteTarget(115, vt.x, 1.1, vt.z);
      }
    }
    // Chain-detonate adjacent fuel barrels within 4.8m!
    if (depth < 3) {
      const chained = this.world?.hitExplosiveBarrelByCircle?.(bx, bz, 4.8) || [];
      for (const cb of chained) {
        this._detonateExplosiveBarrel(cb.x, cb.z, depth + 1);
      }
    }
  }

  _damageVigilanteTarget(damage, hitX, hitY, hitZ) {
    if (!this.sideJob || (this.sideJob.kind !== 'vigilante' && this.sideJob.kind !== 'hit')) return false;
    const t = this.sideJob.target;
    if (!t || !t.alive) return false;

    t.hp = Math.max(0, t.hp - damage);
    const killed = t.hp <= 0;
    this.sfx.playHitmarker();
    this.onHitmarker?.(killed);
    this.effects?.spawnFloatingText?.(
      hitX ?? t.x,
      (hitY ?? 1.4) + 0.6,
      hitZ ?? t.z,
      killed ? (this.sideJob.kind === 'hit' ? 'CONTRACT COMPLETE!' : 'SUSPECT ELIMINATED!') : `-${Math.round(damage)}`,
      killed ? (this.sideJob.kind === 'hit' ? '#00f0ff' : '#ff2a4d') : '#ffd166'
    );

    if (killed) {
      t.alive = false;
      const isHit = this.sideJob.kind === 'hit';
      const level = this.sideJob.level;
      const codename = this.sideJob.codename || 'Contract';
      const reward = this._jobReward(isHit ? 40 : 14 + Math.min(18, level * 3));
      this.sfx.playMissionPassed?.() || this.sfx.playMissionChime();
      this.socket.emit('story:reward', {
        chapterId: isHit
          ? `payphone-hit-${Date.now().toString(36)}-${level}`
          : `sidejob-vigilante-${Date.now().toString(36)}-${level}`,
        rewardCash: reward,
      });
      this._registerCombo?.(isHit ? 'The Operator Hit' : 'Vigilante Takedown');
      this.effects?.spawnFloatingText?.(
        t.x,
        2.5,
        t.z,
        isHit ? `+$${reward} THE OPERATOR!` : `+$${reward} VIGILANTE!`,
        '#22c55e'
      );
      if (isHit) {
        this.onCinematicBanner?.({
          type: 'mission_passed',
          title: 'CONTRACT COMPLETE!',
          subtitle: `THE OPERATOR — ${codename.toUpperCase()}`,
          reward: `+$${reward.toLocaleString()}`,
        });
        this.onToast?.(`☎ THE OPERATOR CONTRACT "${codename}" PASSED! +$${reward.toLocaleString()}`);
        this._cancelSideJob(false);
      } else {
        this.onToast?.(`🚔 VIGILANTE LEVEL ${level} COMPLETE! +$${reward} — Next suspect spotted!`);
        this._startVigilanteJob(level + 1);
      }
    }
    return true;
  }

  _updateSideJob(dt) {
    if (!this.sideJob) return;
    if (!this.localState.alive) {
      this._cancelSideJob(false);
      return;
    }

    this.sideJob.timeLeft = Math.max(0, this.sideJob.timeLeft - dt);
    if (this.sideJob.timeLeft === 0) {
      const msg =
        this.sideJob.kind === 'taxi'
          ? '🚕 Taxi Fare time expired! Mission ended.'
          : this.sideJob.kind === 'hit'
            ? '☎ Target slipped away! The Operator contract expired.'
            : '🚔 Suspect escaped! Vigilante Mission ended.';
      this._cancelSideJob(false);
      this.onToast?.(msg);
      return;
    }

    if (this.sideJobMarker) {
      this.sideJobMarker.ring.rotation.z += dt * 1.8;
      const pulse = 1 + Math.sin(this.elapsedSec * 5.2) * 0.14;
      this.sideJobMarker.ring.scale.set(pulse, pulse, 1);
    }

    if (this.sideJob.kind === 'courier') {
      const dist = Math.hypot(
        this.localState.x - this.sideJob.targetX,
        this.localState.z - this.sideJob.targetZ
      );
      if (dist <= 8.5) {
        const level = this.sideJob.level;
        const speedBonus = Math.min(4, Math.round(this.sideJob.timeLeft * 0.06));
        const hustlerMult = this.ownedPerks?.has('perk_hustler') ? 1.25 : 1.0;
        const reward = Math.round((8 + Math.min(7, level) + speedBonus) * hustlerMult);
        this.sfx.playMissionChime();
        this.socket.emit('story:reward', {
          chapterId: `sidejob-courier-${Date.now().toString(36)}-${level}`,
          rewardCash: reward,
        });
        this.effects?.spawnFloatingText?.(
          this.sideJob.targetX,
          2.6,
          this.sideJob.targetZ,
          `+$${reward} DELIVERY #${level}!`,
          '#4ade80'
        );
        this.onToast?.(`🍕 DELIVERY #${level} COMPLETE! +$${reward} (Next drop-off marked on radar)`);
        this._startCourierJob(level + 1);
      }
      return;
    }

    if (this.sideJob.kind === 'taxi') {
      const dist = Math.hypot(
        this.localState.x - this.sideJob.targetX,
        this.localState.z - this.sideJob.targetZ
      );
      const activeVeh = this.localState.vehicleId ? this.vehicles.get(this.localState.vehicleId) : null;
      if (dist <= 10 && activeVeh?.meta?.model === 'taxi') {
        const level = this.sideJob.level;
        const speedBonus = Math.min(6, Math.round(this.sideJob.timeLeft * 0.09));
        const kaufmanMult = this.ownedProperties?.has('prop-kaufman') ? 1.5 : 1;
        const hustlerMult = this.ownedPerks?.has('perk_hustler') ? 1.25 : 1.0;
        const reward = Math.round((10 + Math.min(9, level) + speedBonus) * kaufmanMult * hustlerMult);
        this.sfx.playMissionChime();
        this.socket.emit('story:reward', {
          chapterId: `sidejob-taxi-${Date.now().toString(36)}-${level}`,
          rewardCash: reward,
        });
        this.effects?.spawnFloatingText?.(
          this.sideJob.targetX,
          2.6,
          this.sideJob.targetZ,
          `+$${reward} FARE #${level}!`,
          '#facc15'
        );
        this.onToast?.(`🚕 FARE #${level} COMPLETE! +$${reward} (Speed Bonus +$${speedBonus})`);
        this._startTaxiJob(level + 1);
      }
      return;
    }

    if ((this.sideJob.kind === 'vigilante' || this.sideJob.kind === 'hit') && this.sideJob.target?.alive) {
      const t = this.sideJob.target;
      t.angle += dt * 0.85;
      const safe = this.collision.resolvePlayerCircle(
        t.baseX + Math.cos(t.angle) * 3.8,
        t.baseZ + Math.sin(t.angle) * 3.8,
        0.55
      );
      t.x = safe.x;
      t.z = safe.z;
      t.rig.group.position.set(safe.x, 0, safe.z);
      t.rig.group.rotation.y = Math.atan2(this.localState.x - safe.x, this.localState.z - safe.z);
      t.rig.updateAnimation('walk', dt);
      if (t.halo) {
        t.halo.position.y = 2.55 + Math.sin(this.elapsedSec * 6.0) * 0.14;
      }
      this.sideJob.targetX = safe.x;
      this.sideJob.targetZ = safe.z;
      if (this.sideJobMarker) {
        this.sideJobMarker.group.position.set(safe.x, 0, safe.z);
      }

      // Check vehicle run-over elimination!
      if (this.localState.vehicleId && this.carState.y < 1.5) {
        const isTank = this._isDrivingRhino();
        const hitDist = Math.hypot(this.carState.x - t.x, this.carState.z - t.z);
        if (hitDist <= (isTank ? 3.5 : 2.6) && Math.abs(this.carState.speed) > (isTank ? 1.0 : 3.2)) {
          this.sfx.playPedHit();
          this.cameraDirector?.addShake(0.32);
          this._damageVigilanteTarget(200, t.x, 1.2, t.z);
        }
      }
    }
  }

  _resolveOpenOnFootCircle(x, z, radius = 0.55) {
    const minX = OCEAN_BOUNDS.minX + 12 + radius;
    const maxX = OCEAN_BOUNDS.maxX - 12 - radius;
    const minZ = OCEAN_BOUNDS.minZ + 12 + radius;
    const maxZ = OCEAN_BOUNDS.maxZ - 12 - radius;
    let nx = Math.max(minX, Math.min(maxX, x));
    let nz = Math.max(minZ, Math.min(maxZ, z));
    let collided = nx !== x || nz !== z;

    const py = this.localState.y || 0;
    const nearby = this.collision._queryNearby
      ? this.collision._queryNearby(nx, nz)
      : this.collision.aabbs || [];
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      if (b.maxY && py >= b.maxY - 0.6) continue;
      const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 0.000001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        } else {
          const dLeft = Math.abs(nx - b.minX);
          const dRight = Math.abs(b.maxX - nx);
          const dTop = Math.abs(nz - b.minZ);
          const dBottom = Math.abs(b.maxZ - nz);
          const minEdge = Math.min(dLeft, dRight, dTop, dBottom);
          if (minEdge === dLeft) nx = b.minX - radius;
          else if (minEdge === dRight) nx = b.maxX + radius;
          else if (minEdge === dTop) nz = b.minZ - radius;
          else nz = b.maxZ + radius;
        }
      }
    }
    return { x: nx, z: nz, collided };
  }

  _resolveSeawaysCircle(x, z, radius = 1.85) {
    const minX = OCEAN_BOUNDS.minX + 12 + radius;
    const maxX = OCEAN_BOUNDS.maxX - 12 - radius;
    const minZ = OCEAN_BOUNDS.minZ + 12 + radius;
    const maxZ = OCEAN_BOUNDS.maxZ - 12 - radius;
    let nx = Math.max(minX, Math.min(maxX, x));
    let nz = Math.max(minZ, Math.min(maxZ, z));
    let collided = nx !== x || nz !== z;

    const py = this.localState.y || 0;
    const nearby = this.collision._queryNearby
      ? this.collision._queryNearby(nx, nz)
      : this.collision.aabbs || [];
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      if (b.maxY && py >= b.maxY - 0.6) continue;
      const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 0.000001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        } else {
          const dLeft = Math.abs(nx - b.minX);
          const dRight = Math.abs(b.maxX - nx);
          const dTop = Math.abs(nz - b.minZ);
          const dBottom = Math.abs(b.maxZ - nz);
          const minEdge = Math.min(dLeft, dRight, dTop, dBottom);
          if (minEdge === dLeft) nx = b.minX - radius;
          else if (minEdge === dRight) nx = b.maxX + radius;
          else if (minEdge === dTop) nz = b.minZ - radius;
          else nz = b.maxZ + radius;
        }
      }
    }
    return { x: nx, z: nz, collided };
  }

  _reportCrime(minStars = 1) {
    const now = performance.now();
    if (this.localWantedStars === 0) this._crimeHeat = 0;
    const wantHigher = minStars > this.localWantedStars;
    if (!wantHigher && now - this.lastCrimeReportAt < 3800) return;
    this.lastCrimeReportAt = now;
    const deltaHeat = minStars >= 2 ? 2 : 1;
    this._crimeHeat = Math.min(30, (this._crimeHeat || 0) + deltaHeat);
    const heatTier =
      this._crimeHeat >= 22 ? 5 : this._crimeHeat >= 14 ? 4 : this._crimeHeat >= 8 ? 3 : this._crimeHeat >= 4 ? 2 : 1;
    const nextStars = Math.min(5, Math.max(this.localWantedStars, minStars, heatTier));
    this.localWantedStars = nextStars;
    this.socket.emit('story:heat', { stars: nextStars, deltaHeat, minStars });
  }

  _unlockEasterEgg(eggId) {
    const egg = EASTER_EGGS.find((e) => e.id === eggId);
    if (!egg || this.discoveredEggs.has(egg.id)) return false;

    this.discoveredEggs.add(egg.id);
    this._saveProgress({
      discoveredEggs: [...this.discoveredEggs],
      storyIndex: this.storyIndex,
    }, egg.reward);
    this.sfx.playCheatChime();
    this.socket.emit('story:reward', {
      chapterId: egg.id,
      rewardCash: egg.reward,
    });
    this.effects?.spawnFloatingText?.(
      this.localState.x,
      (this.localState.y || 0) + 2.5,
      this.localState.z,
      `EGG ${this.discoveredEggs.size}/${EASTER_EGGS.length} +$${egg.reward}`,
      '#ffd166'
    );
    this.onToast?.(`🥚 EASTER EGG (${this.discoveredEggs.size}/${EASTER_EGGS.length}): ${egg.name} +$${egg.reward}!`);
    this.lastHudEmit = 0;
    return true;
  }

  _spawnLocalVehicle(spec, autoEnter = false) {
    const meta = {
      id: spec.id,
      model: spec.model || 'oceanic',
      name: spec.name || 'Solmar Cruiser',
      color: spec.color || '#22c1c3',
      neon: spec.neon || '#00f0ff',
      x: spec.x,
      z: spec.z,
      yaw: spec.yaw ?? 0,
      hp: spec.hp ?? 100,
      maxHp: spec.maxHp ?? 100,
      driverId: autoEnter ? this.selfId : null,
      localOnly: true,
    };
    const rig = new VehicleRig(meta);
    rig.group.position.set(meta.x, 0, meta.z);
    rig.group.rotation.y = meta.yaw;
    this.scene.add(rig.group);

    const entry = {
      rig,
      current: { x: meta.x, y: 0, z: meta.z, yaw: meta.yaw, speed: 0, steer: 0 },
      target: {
        x: meta.x,
        y: 0,
        z: meta.z,
        yaw: meta.yaw,
        speed: 0,
        steer: 0,
        drifting: false,
        nitro: false,
      },
      meta,
    };
    this.vehicles.set(meta.id, entry);

    if (autoEnter) {
      this._enterLocalOnlyVehicle(entry);
    }
    return entry;
  }

  _enterLocalOnlyVehicle(entry) {
    if (!entry) return;
    entry.meta.driverId = this.selfId;
    this.localState.vehicleId = entry.meta.id;
    this.localState.swimming = false;
    this.localRig.group.visible = false;
    entry.rig.setHeadlights?.(this.headlightsOn);
    this.carState.id = entry.meta.id;
    this.carState.x = entry.current.x;
    this.carState.y = 0;
    this.carState.z = entry.current.z;
    this.carState.vy = 0;
    this.carState.yaw = entry.current.yaw;
    this.carState.speed = 0;
    this.carState.vx = 0;
    this.carState.vz = 0;
    this.carState.steer = 0;
    this.carState.drifting = false;
    this.carState.nitroActive = false;
    this.carState.airTime = 0;
    this.carState.stuntActive = false;
    this.carState.wasOnRamp = false;
    this.carState.lastRampName = null;
    this.wasNitroActive = false;
    this.wheeliePitch = 0;
    this.camYaw = entry.current.yaw + Math.PI;
    this.sfx.playCarDoor();
    if (entry.meta.model === 'rhino') {
      this.onToast?.('🪖 Bulletproof Bulwark Tank: [LMB] Cannon · [G] Start Vigilante Mission!');
    } else if (entry.meta.model === 'taxi') {
      this.onToast?.('🚕 Bluebird Cab: Press [G] anytime to start Taxi Driver Fares!');
    }
    this.lastHudEmit = 0;
  }

  activateCheat(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return false;

    if (code === 'IRONTIDE') {
      const yaw = this.localState.vehicleId ? this.carState.yaw : this.localState.yaw;
      const rawX = this.localState.x + Math.sin(yaw) * 6.0;
      const rawZ = this.localState.z + Math.cos(yaw) * 6.0;
      const pos = this.cheats.seaways
        ? this._resolveSeawaysCircle(rawX, rawZ, 2.6)
        : this.collision.resolvePlayerCircle(rawX, rawZ, 2.6);
      const id = `panzer-${Date.now()}`;
      this._spawnLocalVehicle(
        {
          id,
          model: 'rhino',
          name: 'Bulwark Tank',
          color: '#4b5b3c',
          neon: '#ffb347',
          x: pos.x,
          z: pos.z,
          yaw,
          hp: 500,
          maxHp: 500,
        },
        false
      );
      this.sfx.playCheatChime();
      this.cameraDirector?.addShake(0.28);
      this.effects?.spawnDriftPuff?.(pos.x, pos.z, '#ffb347');
      this.onToast?.('🪖 CHEAT ACTIVATED: IRONTIDE — Bulwark Tank Spawned!');
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'DRYWHEELS') {
      this.cheats.seaways = !this.cheats.seaways;
      this.sfx.playCheatChime();
      this.onToast?.(
        this.cheats.seaways
          ? '🌊 CHEAT ACTIVATED: DRYWHEELS — Cars Drive On Water!'
          : '🌊 DRYWHEELS Disabled'
      );
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'PATCHMEUP') {
      if (this.socket?.isSolo && this.socket.player) {
        this.socket.player.health = 100;
        if (this.localState.vehicleId && this.socket.vehicles?.has(this.localState.vehicleId)) {
          const sv = this.socket.vehicles.get(this.localState.vehicleId);
          sv.hp = sv.maxHp ?? 100;
        }
        this.socket._dispatch?.('room:state', this.socket.getSnapshot());
      } else {
        this.socket.emit('shop:buy', { itemId: 'medkit' }, () => {});
      }
      if (this.localState.vehicleId) {
        const entry = this.vehicles.get(this.localState.vehicleId);
        if (entry) {
          entry.meta.hp = entry.meta.maxHp ?? 100;
          entry.meta.burning = false;
          entry.meta.smoking = false;
        }
      }
      this.sfx.playCheatChime();
      this.onToast?.('💊 CHEAT ACTIVATED: PATCHMEUP — Full Health & Vehicle Repaired!');
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'THICKSKIN') {
      if (this.socket?.isSolo && this.socket.player) {
        this.socket.player.armor = 100;
        this.socket._dispatch?.('room:state', this.socket.getSnapshot());
      } else {
        this.socket.emit('shop:buy', { itemId: 'armor' }, () => {});
      }
      this.sfx.playCheatChime();
      this.onToast?.('🛡️ CHEAT ACTIVATED: THICKSKIN — 100% Body Armor!');
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'COOLDOWN') {
      this.localWantedStars = 0;
      if (this.socket?.isSolo && this.socket.player) {
        this.socket.player.wantedStars = 0;
        this.socket.player.lastCrimeAt = 0;
        this.socket._dispatch?.('room:state', this.socket.getSnapshot());
      } else {
        this.socket.emit('world:payNSpray', {}, () => {});
      }
      this.sfx.playCheatChime();
      this.onToast?.('⭐ CHEAT ACTIVATED: COOLDOWN — Wanted Level Cleared!');
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'FIREWORKS') {
      const res = this.traffic?.triggerBigBang?.(this.localState.x, this.localState.z, 95);
      const blastList = Array.isArray(res) ? res : Array.isArray(res?.exploded) ? res.exploded : [];
      for (let i = 0; i < blastList.length; i++) {
        const ex = blastList[i];
        if (this.effects?.spawnExplosion) {
          this.effects.spawnExplosion(ex.x, 0.9, ex.z);
        } else {
          this.effects?.spawnWallSparks?.(ex.x, 0.9, ex.z);
        }
      }
      if (blastList.length === 0) {
        if (this.effects?.spawnExplosion) {
          this.effects.spawnExplosion(this.localState.x + 6, 0.9, this.localState.z + 6);
        } else {
          this.effects?.spawnWallSparks?.(this.localState.x + 6, 0.9, this.localState.z + 6);
        }
      }
      this.sfx.playExplosion();
      this.sfx.playCheatChime();
      this.cameraDirector?.addShake(0.75);
      this.onToast?.(
        blastList.length > 0
          ? `💥 CHEAT ACTIVATED: FIREWORKS — ${blastList.length} Cars Detonated!`
          : '💥 CHEAT ACTIVATED: FIREWORKS!'
      );
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'SKYTRAFFIC') {
      this.cheats.flyingCars = !this.cheats.flyingCars;
      this.sfx.playCheatChime();
      this.onToast?.(
        this.cheats.flyingCars
          ? '✈️ CHEAT ACTIVATED: SKYTRAFFIC — Flying Cars Enabled!'
          : '✈️ SKYTRAFFIC Disabled'
      );
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'FULLCLIP') {
      this.cheats.nutterTools = true;
      this.ammo.pistol = WEAPON_STATS.pistol.magSize;
      this.ammo.smg = WEAPON_STATS.smg.magSize;
      this.ammo.shotgun = WEAPON_STATS.shotgun.magSize;
      this.ammo.rpg = WEAPON_STATS.rpg.magSize;
      this.ammo.sniper = WEAPON_STATS.sniper.magSize;
      this.reloadingUntil = 0;
      this.sfx.playCheatChime();
      this.onToast?.('🔫 CHEAT ACTIVATED: FULLCLIP — Infinite Ammo & 1.6x Fire Rate!');
      this.lastHudEmit = 0;
      return true;
    }

    return false;
  }

  // === MULTI-STAGE STORY CAMPAIGN, LIVE AI COMBAT, CONVOY, RAMPAGE & STREET RACING ===
  _getCurrentStoryStage(chapter) {
    if (!chapter) return null;
    if (Array.isArray(chapter.stages) && chapter.stages.length > 0) {
      const idx = Math.max(0, Math.min(chapter.stages.length - 1, this.storyStageIdx));
      return chapter.stages[idx];
    }
    return {
      kind: chapter.type || chapter.kind || 'goto',
      objective: chapter.objective,
      waypoint: chapter.waypoint,
      checkpoints: chapter.checkpoints,
      packages: chapter.packages,
      guards: chapter.guards,
      timeLimitSec: chapter.timeLimitSec,
      grantStars: chapter.grantStars || chapter.triggerStars,
      requireVehicle: chapter.requireVehicle,
    };
  }

  _getStageWaypoints(stage, chapter) {
    if (!stage) return this._getChapterWaypoints(chapter);
    if (Array.isArray(stage.checkpoints) && stage.checkpoints.length > 0) {
      return stage.checkpoints;
    }
    if (Array.isArray(stage.packages) && stage.packages.length > 0) {
      return stage.packages;
    }
    if (Array.isArray(stage.waypoints) && stage.waypoints.length > 0) {
      return stage.waypoints;
    }
    if (stage.waypoint) {
      return [{ ...stage.waypoint, label: stage.objective || chapter?.title }];
    }
    return [];
  }

  _getChapterWaypoints(chapter) {
    if (!chapter) return [];
    const stage = this._getCurrentStoryStage(chapter);
    if (stage) {
      const swps = this._getStageWaypoints(stage, chapter);
      if (swps.length > 0) return swps;
    }
    if (Array.isArray(chapter.checkpoints) && chapter.checkpoints.length > 0) {
      return chapter.checkpoints;
    }
    if (Array.isArray(chapter.packages) && chapter.packages.length > 0) {
      return chapter.packages;
    }
    if (Array.isArray(chapter.waypoints) && chapter.waypoints.length > 0) {
      return chapter.waypoints;
    }
    if (chapter.waypoint) {
      return [{ ...chapter.waypoint, label: chapter.objective || chapter.title }];
    }
    return [];
  }

  _createFloatingTargetMarker(colorHex = 0xff2a4d, yOffset = 2.65) {
    const group = new THREE.Group();
    group.position.y = yOffset;

    const coneGeo = targetArrowGeometry();
    const coneMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.y = 0.75;

    // built upright and laid flat by the mesh, so that turning it about z spins it in place
    const ringGeo = groundHaloGeometry().rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1; // clear of the name tag below

    group.add(cone, ring);
    return {
      group,
      cone,
      ring,
      baseY: yOffset,
      disposables: [coneGeo, coneMat, ringGeo, ringMat],
    };
  }

  _spawnMissionGuard(g, { rampage = false } = {}) {
    let rawX = g.x;
    let rawZ = g.z;
    // Enforce >= 26m safe standoff from the player so bandits NEVER spawn right in front of your face!
    const px = this.localState?.x;
    const pz = this.localState?.z;
    if (Number.isFinite(px) && Number.isFinite(pz)) {
      const dx = rawX - px;
      const dz = rawZ - pz;
      const d = Math.hypot(dx, dz);
      const minStandoff = rampage ? 24 : 26;
      if (d < minStandoff) {
        const ang = d > 0.25 ? Math.atan2(dz, dx) : Math.random() * Math.PI * 2;
        const pushDist = minStandoff + 3.5;
        let bestX = px + Math.cos(ang) * pushDist;
        let bestZ = pz + Math.sin(ang) * pushDist;
        if (!isPointOnLand(bestX, bestZ, 1.0)) {
          for (let k = 1; k <= 7; k++) {
            const altAng = ang + (k * Math.PI) / 4;
            const cx = px + Math.cos(altAng) * pushDist;
            const cz = pz + Math.sin(altAng) * pushDist;
            if (isPointOnLand(cx, cz, 1.0)) {
              bestX = cx;
              bestZ = cz;
              break;
            }
          }
        }
        rawX = bestX;
        rawZ = bestZ;
      }
    }
    const landed = clampToNearestLand(rawX, rawZ, 0.8);
    const safe = this.collision.resolvePlayerCircle(landed.x, landed.z, 0.55);
    const isBoss = Boolean(g.isBoss);
    const weapon = g.weapon || 'smg';
    const maxHp = Math.max(25, Number(g.hp) || (isBoss ? 360 : 65));

    const rig = new CharacterRig({
      nickname: g.name || (rampage ? 'Gangster' : 'Syndicate Guard'),
      outfitId: g.outfit || (isBoss ? 'vice-white' : 'midnight-purple'),
      isLocal: false,
      role: 'syndicate',
      look: CAST[g.cast]?.look || null,
    });
    rig.setWeapon(['shotgun', 'pistol', 'smg', 'bat'].includes(weapon) ? weapon : 'smg');
    const gy = this._getTerrainY(safe.x, safe.z);
    rig.group.position.set(safe.x, gy, safe.z);
    if (isBoss) {
      rig.group.scale.setScalar(1.12);
    }

    let bossMarker = null;
    if (isBoss) {
      bossMarker = this._createFloatingTargetMarker(0xff2a4d, 2.65);
      rig.group.add(bossMarker.group);
    }

    this.scene.add(rig.group);
    const guardEntry = {
      ...g,
      id: g.id || `guard-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: g.name || (rampage ? 'Rival Gangster' : 'Syndicate Guard'),
      weapon,
      isBoss,
      rampage: Boolean(rampage),
      x: safe.x,
      z: safe.z,
      anchorX: safe.x,
      anchorZ: safe.z,
      rig,
      bossMarker,
      hp: maxHp,
      maxHp,
      alive: true,
      angle: Math.random() * Math.PI * 2,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.4 + Math.random() * 2.0,
      // 1.8s grace reaction delay on spawn so bandits never insta-laser the player!
      fireCooldown: 1.8 + Math.random() * 0.8,
      lastRamAt: 0,
    };
    this.missionGuards.set(guardEntry.id, guardEntry);
    return guardEntry;
  }

  _spawnMissionTargetVehicle(spec, isConvoy = false) {
    const startPt = isConvoy && Array.isArray(spec.route) && spec.route.length > 0
      ? spec.route[0]
      : { x: spec.x ?? 0, z: spec.z ?? 0 };
    const nextPt = isConvoy && Array.isArray(spec.route) && spec.route.length > 1
      ? spec.route[1]
      : null;
    const initYaw = nextPt
      ? Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z)
      : spec.yaw ?? 0;

    const landed = clampToNearestLand(startPt.x, startPt.z, 2.2);
    const safe = this.collision.resolvePlayerCircle(landed.x, landed.z, 2.0);
    const id = spec.id || `target-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const maxHp = Math.max(40, Number(spec.hp) || 120);

    const rig = new VehicleRig({
      id,
      model: spec.model || 'stinger',
      name: spec.name || 'Syndicate Target',
      color: spec.color || '#111827',
      neon: spec.neon || '#ef4444',
    });
    rig.group.position.set(safe.x, 0, safe.z);
    rig.group.rotation.y = initYaw;
    rig.setHeadlights?.(true);

    const marker = this._createFloatingTargetMarker(0xff2a4d, 2.65);
    rig.group.add(marker.group);
    this.scene.add(rig.group);

    const targetEntry = {
      id,
      name: spec.name || 'Syndicate Vehicle',
      model: spec.model || 'stinger',
      rig,
      marker,
      x: safe.x,
      z: safe.z,
      yaw: initYaw,
      hp: maxHp,
      maxHp,
      speed: isConvoy ? Number(spec.speed) || 18.5 : 0,
      route: isConvoy && Array.isArray(spec.route) ? spec.route : null,
      routeIdx: isConvoy ? 1 : 0,
      isConvoy: Boolean(isConvoy),
      alive: true,
      fireCooldown: 1.6,
      smokeTimer: 0,
      lastRamAt: 0,
    };
    this.missionTargets.set(id, targetEntry);
    return targetEntry;
  }

  _clearRaceRivals(onlyStory = false) {
    for (let i = this.raceRivals.length - 1; i >= 0; i--) {
      const r = this.raceRivals[i];
      if (onlyStory && r.isOpenWorld) continue;
      if (r.marker) {
        for (const d of r.marker.disposables) d.dispose?.();
      }
      this.scene.remove(r.rig.group);
      r.rig.dispose();
      this.raceRivals.splice(i, 1);
    }
  }

  _spawnRaceRivals(rivalsSpec, checkpoints, originX, originZ, originYaw, isOpenWorld = false) {
    this._clearRaceRivals(!isOpenWorld);
    if (!Array.isArray(rivalsSpec) || !Array.isArray(checkpoints) || checkpoints.length === 0) return;

    const firstCp = checkpoints[0];
    const heading = Number.isFinite(originYaw)
      ? originYaw
      : Math.atan2(firstCp.x - originX, firstCp.z - originZ);
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);

    for (let i = 0; i < rivalsSpec.length; i++) {
      const spec = rivalsSpec[i];
      const lateral = (i % 2 === 0 ? -1 : 1) * (3.4 + Math.floor(i / 2) * 2.2);
      const ahead = 4.5 + i * 3.8;
      const rawX = originX + fwdX * ahead + rightX * lateral;
      const rawZ = originZ + fwdZ * ahead + rightZ * lateral;
      const landed = clampToNearestLand(rawX, rawZ, 2.0);
      const safe = this.collision.resolvePlayerCircle(landed.x, landed.z, 1.9);

      const rig = new VehicleRig({
        id: `rival-${isOpenWorld ? 'sr' : 'st'}-${i}-${Date.now().toString(36)}`,
        model: spec.model || 'cheetah',
        name: spec.name || `Rival ${i + 1}`,
        color: spec.color || '#ff2a85',
        neon: spec.neon || '#00f0ff',
      });
      rig.group.position.set(safe.x, 0, safe.z);
      rig.group.rotation.y = heading;
      rig.setHeadlights?.(true);

      const markerColor = i === 0 ? 0xff2a85 : i === 1 ? 0xfacc15 : 0x00f0ff;
      const marker = this._createFloatingTargetMarker(markerColor, 2.35);
      marker.group.scale.setScalar(0.72);
      rig.group.add(marker.group);
      this.scene.add(rig.group);

      this.raceRivals.push({
        name: spec.name || `Rival ${i + 1}`,
        model: spec.model || 'cheetah',
        rig,
        marker,
        x: safe.x,
        z: safe.z,
        yaw: heading,
        speed: 0,
        baseSpeed: Number(spec.speed) || (24.5 + i * 1.4),
        laneOffset: (i - (rivalsSpec.length - 1) / 2) * 2.4,
        cpIdx: 0,
        finished: false,
        finishTime: 0,
        isOpenWorld: Boolean(isOpenWorld),
      });
    }
  }

  _clearMissionEntities(includeOpenWorld = false) {
    for (const [id, g] of this.missionGuards.entries()) {
      if (!includeOpenWorld && g.rampage) continue;
      if (g.bossMarker) {
        for (const d of g.bossMarker.disposables) d.dispose?.();
      }
      this.scene.remove(g.rig.group);
      g.rig.dispose();
      this.missionGuards.delete(id);
    }

    for (const t of this.missionTargets.values()) {
      if (t.marker) {
        for (const d of t.marker.disposables) d.dispose?.();
      }
      this.scene.remove(t.rig.group);
      t.rig.dispose();
    }
    this.missionTargets.clear();

    for (const prop of this._stageProps.splice(0)) {
      this.scene.remove(prop.object);
      prop.dispose();
    }

    this._clearRaceRivals(!includeOpenWorld);

    if (includeOpenWorld) {
      this.activeRampage = null;
      this.activeStreetRace = null;
    }
  }

  _clearMissionGuards() {
    this._clearMissionEntities(false);
  }

  _restoreStoryMarker() {
    if (this.storyCompletedAll) {
      this.world.setMissionMarker(null);
      return;
    }
    const ch = STORY_CHAPTERS[this.storyIndex];
    const stage = this._getCurrentStoryStage(ch);
    if (!ch || !stage) {
      this.world.setMissionMarker(null);
      return;
    }
    const kind = stage.kind || ch.type || ch.kind;
    if (kind === 'convoy_destroy' || kind === 'destroy_targets') {
      for (const t of this.missionTargets.values()) {
        if (t.alive) {
          this.world.setMissionMarker({ x: t.x, z: t.z });
          return;
        }
      }
    }
    if (kind === 'heat_escape' || kind === 'pay_n_spray') {
      this.world.setMissionMarker(stage.waypoint || PAY_N_SPRAY);
      return;
    }
    const wps = this._getStageWaypoints(stage, ch);
    this.world.setMissionMarker(wps[this.storyWaypointIdx] || wps[0] || null);
  }

  _startStoryStage(stageIdx) {
    const chapter = STORY_CHAPTERS[this.storyIndex];
    if (!chapter) return;

    this._clearMissionEntities(false);
    this.stageState = {};
    this.storyStageIdx = stageIdx;
    this.storyWaypointIdx = 0;
    this.storyHoldSec = 0;
    this.storyTimerLeft = 0;

    const stage = this._getCurrentStoryStage(chapter);
    if (!stage) return;

    if (stage.timeLimitSec) {
      this.storyTimerLeft = stage.timeLimitSec;
    }

    const heatStars = stage.grantStars || stage.triggerStars;
    if (heatStars) {
      this.localWantedStars = Math.max(this.localWantedStars, heatStars);
      this.socket.emit('story:heat', { stars: heatStars });
    }

    const kind = stage.kind || chapter.type || chapter.kind;

    if ((kind === 'eliminate' || kind === 'eliminate_guards' || kind === 'boss_fight' || kind === 'hold_zone') && Array.isArray(stage.guards)) {
      for (let i = 0; i < stage.guards.length; i++) {
        this._spawnMissionGuard(stage.guards[i], { rampage: false });
      }
    }

    if (kind === 'convoy_destroy' && stage.convoy) {
      this._spawnMissionTargetVehicle(stage.convoy, true);
    }

    if (kind === 'tail') {
      // unarmed, and it waits until somebody follows
      Object.assign(this._spawnMissionTargetVehicle(stage.convoy, true), { quiet: true, waiting: true });
    }

    for (const [i, person] of (stage.subjects || []).entries()) this._spawnBystander(person, stage.subjects[(i + 1) % stage.subjects.length]);
    if (stage.afloat || stage.checkpoints?.some((c) => c.y)) this._spawnStops(stage.checkpoints, stage.afloat);

    if (kind === 'destroy_targets' && Array.isArray(stage.targets)) {
      for (let i = 0; i < stage.targets.length; i++) {
        this._spawnMissionTargetVehicle(stage.targets[i], false);
      }
    }

    if (kind === 'race' && Array.isArray(stage.checkpoints) && stage.checkpoints.length > 0) {
      if (this.activeStreetRace) {
        this._cancelStreetRace(false);
      }
      if (Array.isArray(stage.rivals) && stage.rivals.length > 0) {
        this._spawnRaceRivals(
          stage.rivals,
          stage.checkpoints,
          this.localState.x,
          this.localState.z,
          undefined,
          false
        );
      }
    }

    if (!this.activeStreetRace) {
      this._restoreStoryMarker();
    }

    this._playStageScene(() => {
      if (stage.toast) this.onToast?.(stage.toast);
    });
    this.lastHudEmit = 0;
  }

  _playStageScene(then) {
    if (this.introActive) return;
    this._playScene(`${STORY_CHAPTERS[this.storyIndex]?.id}:${this.storyStageIdx}`, then);
  }

  // The job went wrong: the same stage again, from its start
  _failStage(why) {
    this.sfx.playSwitchClick?.();
    this.onToast?.(`❌ ${why} Try again!`);
    this._startStoryStage(this.storyStageIdx);
  }

  // Somebody who only stands there talking
  _spawnBystander(person, other) {
    const rig = new CharacterRig({ nickname: person.name || '', outfitId: 'vice-white', role: 'contact', look: CAST[person.cast]?.look || streetLook(person.name) });
    rig.group.position.set(person.x, this._getTerrainY(person.x, person.z), person.z);
    rig.group.rotation.y = Math.atan2(other.x - person.x, other.z - person.z);
    this.scene.add(rig.group);
    this._stageProps.push({ object: rig.group, update: (dt) => rig.updateAnimation('idle', dt, 0), dispose: () => rig.dispose() });
  }

  // Stops off the road can be seen: rings in the air, crates on the water
  _spawnStops(stops, afloat) {
    const shape = afloat ? new THREE.BoxGeometry(2.2, 1.6, 2.2) : new THREE.TorusGeometry(9, 0.45, 8, 40);
    const paint = afloat ? new THREE.MeshLambertMaterial({ color: '#b9783f' }) : new THREE.MeshBasicMaterial({ color: '#00f0ff' });
    const next = afloat ? new THREE.MeshLambertMaterial({ color: '#ff8a3c' }) : new THREE.MeshBasicMaterial({ color: '#ffd84d' });
    const group = new THREE.Group();
    stops.forEach((stop, i) => {
      const mesh = new THREE.Mesh(shape, paint);
      mesh.position.set(stop.x, stop.y || 0, stop.z);
      const from = stops[i - 1] || stops[i + 1];
      mesh.rotation.y = Math.atan2(stop.x - from.x, stop.z - from.z);
      group.add(mesh);
    });
    this.scene.add(group);
    this._stageProps.push({
      object: group,
      update: () => group.children.forEach((mesh, i) => {
        mesh.visible = i >= this.storyWaypointIdx;
        mesh.material = i === this.storyWaypointIdx ? next : paint;
        if (!afloat) return;
        mesh.position.y = 0.35 + Math.sin(this.elapsedSec * 1.7 + i) * 0.14;
        mesh.rotation.z = Math.sin(this.elapsedSec * 1.1 + i * 2) * 0.12;
      }),
      dispose: () => [shape, paint, next].forEach((d) => d.dispose()),
    });
  }

  _advanceStoryStage() {
    const chapter = STORY_CHAPTERS[this.storyIndex];
    if (!chapter) return;
    const totalStages = Array.isArray(chapter.stages) ? chapter.stages.length : 1;
    const nextStageIdx = this.storyStageIdx + 1;
    if (nextStageIdx < totalStages) {
      this.sfx.playMissionChime();
      this.effects?.spawnFloatingText?.(
        this.localState.x,
        (this.localState.y || 0) + 2.5,
        this.localState.z,
        'STAGE COMPLETE!',
        '#00f0ff'
      );
      this._startStoryStage(nextStageIdx);
    } else {
      this._clearMissionEntities(false);
      this.world.setMissionMarker(null);
      this._completeCurrentChapter();
    }
  }

  _startStoryChapter(index) {
    clearTimeout(this._chapterNextTimer);
    this._chapterNextTimer = null;
    if (this.activeCutscene) { // a teammate moved the story on
      this._afterScene = null;
      this.skipCutscene();
    }
    this._clearMissionEntities(false);
    if (index >= STORY_CHAPTERS.length) {
      this.storyIndex = STORY_CHAPTERS.length;
      this.storyStageIdx = 0;
      this.storyCompletedAll = true;
      this.world.setMissionMarker(null);
      return;
    }

    this.storyCompletedAll = false;
    this.storyIndex = index;
    this.storyStageIdx = 0;
    this.storyWaypointIdx = 0;
    this.storyHoldSec = 0;
    const chapter = STORY_CHAPTERS[index];

    this._startStoryStage(0);
    if (this.activeCutscene) return; // the scene has said it all

    this.onStoryEvent?.({
      type: 'briefing',
      chapter,
      speaker: chapter.giver,
      speakerColor: chapter.giverColor,
      giverRole: chapter.giverRole,
      portrait: chapter.portrait,
      text: chapter.briefing,
    });
  }

  _completeCurrentChapter() {
    // Standing in Quick Coat re-fires its stage every 5 s; without this the 5.2 s next-chapter timer never ends
    if (this._chapterNextTimer) return;
    const chapter = STORY_CHAPTERS[this.storyIndex];
    if (!chapter) return;

    this._clearMissionEntities(false);
    // Lock this chapter permanently so it cannot be replayed/farmed!
    const alreadyDone = this.completedChapters?.has(chapter.id);
    this.completedChapters.add(chapter.id);
    this._syncCompletedWorldMarkers();

    const malibuMult = this.ownedProperties?.has('prop-malibu') ? 1.5 : 1.0;
    const hustlerMult = this.ownedPerks?.has('perk_hustler') ? 1.25 : 1.0;
    const totalReward = alreadyDone ? 0 : Math.round((chapter.rewardCash || 0) * malibuMult * hustlerMult);
    this.sfx.playMissionChime();
    if (totalReward > 0) {
      this.socket.emit('story:reward', {
        chapterId: chapter.id,
        rewardCash: totalReward,
      });
    }

    const nextUnfinished = this._findNextUncompletedChapterIndex(this.storyIndex + 1);
    const nextIdx = nextUnfinished === -1 ? STORY_CHAPTERS.length : nextUnfinished;
    clearTimeout(this._chapterNextTimer);
    this._chapterNextTimer = setTimeout(() => {
      if (!this.destroyed) this._playScene(`${chapter.id}:end`, () => this._startStoryChapter(nextIdx));
    }, 5200);
    if (this.missionMode === 'coop') {
      this.socket.emit('story:sync', {
        storyIndex: nextIdx,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        rewardCash: totalReward,
        completed: true,
      });
    }
    this._saveProgress({
      storyIndex: Math.min(STORY_CHAPTERS.length, nextIdx),
      completedChapters: [...this.completedChapters],
    }, totalReward);

    this.onStoryEvent?.({
      type: 'completed',
      chapter,
      speaker: chapter.giver,
      speakerColor: chapter.giverColor,
      giverRole: chapter.giverRole,
      portrait: chapter.portrait,
      text: chapter.completion || chapter.outro,
      rewardCash: totalReward,
    });
  }

  _damageMissionGuard(g, damage, hitX, hitY, hitZ, killLabel = null) {
    if (!g || !g.alive) return false;
    const dmg = Math.max(1, Math.round(Number(damage) || 20));
    g.hp = Math.max(0, g.hp - dmg);
    const killed = g.hp <= 0;
    const pos = g.rig.group.position;
    const fx = hitX ?? pos.x;
    const fy = (hitY ?? 1.2) + 0.55;
    const fz = hitZ ?? pos.z;

    this.sfx.playHitmarker();
    this.onHitmarker?.(killed);
    this.effects?.spawnFloatingText?.(
      fx,
      fy,
      fz,
      killed ? (killLabel || (g.isBoss ? 'BOSS DEFEATED!' : 'KO!')) : `-${dmg}`,
      killed ? '#ff2a85' : '#ffd166'
    );

    if (killed) {
      g.alive = false;
      g.deadTimer = 5.5;
      if (g.bossMarker?.group) g.bossMarker.group.visible = false;
      this.sfx.playBodyThud?.();
      // Drop glowing cash bundle on street when neutralizing guards/boss!
      if (typeof this.traffic?._spawnCashDrop === 'function') {
        this.traffic._spawnCashDrop(pos.x, pos.z);
        if (g.isBoss) {
          this.traffic._spawnCashDrop(pos.x + 0.9, pos.z + 0.6);
          this.traffic._spawnCashDrop(pos.x - 0.9, pos.z - 0.6);
        }
      }
      if (g.rampage && this.activeRampage) {
        this.activeRampage.kills += 1;
        this.lastHudEmit = 0;
        if (this.activeRampage.kills >= this.activeRampage.targetKills) {
          this._completeRampage();
        }
      } else if (g.isBoss) {
        this.sfx.playExplosion?.();
        this.cameraDirector?.addShake?.(0.55);
        this.onToast?.(`👑 ${g.name} DEFEATED!`);
      } else {
        this.onToast?.(`Neutralized ${g.name}!`);
      }
      this._registerCombo(g.isBoss ? g.name : 'Takedown');
    }
    return true;
  }

  _damageMissionTarget(t, damage, hitX, hitY, hitZ) {
    if (!t || !t.alive) return false;
    const dmg = Math.max(1, Math.round(Number(damage) || 20));
    t.hp = Math.max(0, t.hp - dmg);
    const destroyed = t.hp <= 0;
    const fx = hitX ?? t.x;
    const fy = (hitY ?? 0.95) + 0.5;
    const fz = hitZ ?? t.z;

    this.sfx.playHitmarker();
    this.onHitmarker?.(destroyed);
    this.effects?.spawnSparks?.(fx, Math.max(0.65, fy - 0.35), fz, destroyed ? 14 : 7);
    this.effects?.spawnFloatingText?.(
      fx,
      fy + 0.45,
      fz,
      destroyed ? 'DESTROYED!' : `-${dmg} HP`,
      destroyed ? '#ff2a4d' : '#ffb347'
    );

    if (destroyed) {
      t.alive = false;
      t.rig.group.visible = false;
      this.effects?.spawnExplosion?.(t.x, 0.95, t.z);
      this.sfx.playExplosion();
      this.cameraDirector?.addShake?.(0.75);
      this.traffic?.notifyPanic?.(t.x, t.z, 40);
      this.onToast?.(`💥 Destroyed ${t.name}!`);
      this._registerCombo(t.name);
      this.lastHudEmit = 0;
    }
    return true;
  }

  _updateMissionGuards(dt) {
    if (this.missionGuards.size === 0) return;
    const px = this.localState.x;
    const py = this.localState.y || 0;
    const pz = this.localState.z;
    const playerAlive = Boolean(this.localState.alive);
    const inRhino = this._isDrivingRhino();
    const playerSpeed = this.localState.vehicleId
      ? Math.abs(this.carState.speed)
      : this.localState.anim === 'sprint'
        ? SPRINT_SPEED
        : this.localState.anim === 'walk'
          ? WALK_SPEED
          : 0;

    for (const g of this.missionGuards.values()) {
      if (!g.alive) {
        if ((g.deadTimer || 0) > 0) {
          g.deadTimer = Math.max(0, g.deadTimer - dt);
          g.rig.updateAnimation('dead', dt);
          if (g.deadTimer < 0.7) {
            g.rig.group.position.y = -(0.7 - g.deadTimer) * 0.45;
          }
          if (g.deadTimer <= 0) {
            g.rig.group.visible = false;
          }
        }
        continue;
      }

      const pos = g.rig.group.position;
      const dx = px - pos.x;
      const dz = pz - pos.z;
      const dist = Math.hypot(dx, dz);

      if (g.bossMarker) {
        g.bossMarker.group.position.y = g.bossMarker.baseY + Math.sin(this.elapsedSec * 5.2) * 0.16;
        g.bossMarker.ring.rotation.z += dt * 2.2;
      }

      if (playerAlive && dist <= 65) {
        const dirX = dist > 0.001 ? dx / dist : 0;
        const dirZ = dist > 0.001 ? dz / dist : 1;

        g.strafeTimer -= dt;
        if (g.strafeTimer <= 0) {
          g.strafeTimer = 1.4 + Math.random() * 1.8;
          g.strafeDir = -g.strafeDir;
        }

        let moveX = 0;
        let moveZ = 0;
        let moveSpeed = 0;

        const hasBat = g.weapon === 'bat';
        if (hasBat) {
          // Walks up to the player, slowly enough to be outrun
          if (dist > 1.7) {
            moveX = dirX;
            moveZ = dirZ;
            moveSpeed = 3.8;
          }
        } else if (dist > 16) {
          // Close distance aggressively toward Courier
          moveX = dirX;
          moveZ = dirZ;
          moveSpeed = g.isBoss ? 5.6 : 4.7;
        } else if (dist > 6.5) {
          // Tactical combat strafe around Courier
          const perpX = -dirZ * g.strafeDir;
          const perpZ = dirX * g.strafeDir;
          moveX = perpX * 0.85 + dirX * 0.2;
          moveZ = perpZ * 0.85 + dirZ * 0.2;
          moveSpeed = g.isBoss ? 3.8 : 3.2;
        } else {
          // Step back slightly while maintaining aim
          moveX = -dirX * 0.65 - dirZ * g.strafeDir * 0.55;
          moveZ = -dirZ * 0.65 + dirX * g.strafeDir * 0.55;
          moveSpeed = 2.6;
        }

        const mLen = Math.hypot(moveX, moveZ);
        if (mLen > 0.01 && moveSpeed > 0) {
          const candX = pos.x + (moveX / mLen) * moveSpeed * dt;
          const candZ = pos.z + (moveZ / mLen) * moveSpeed * dt;
          const safe = this.collision.resolvePlayerCircle(candX, candZ, 0.55);
          g.x = safe.x;
          g.z = safe.z;
          pos.set(safe.x, 0, safe.z);
        }

        g.rig.group.rotation.y = Math.atan2(dx, dz);
        g.rig.updateAnimation(hasBat && moveSpeed === 0 ? 'idle' : dist > 18 ? 'sprint' : 'walk', dt);

        // Live hostile gunfire with real tracers & player damage!
        g.fireCooldown -= dt;
        if (hasBat) {
          if (g.fireCooldown <= 0 && dist <= 2.3 && !this.localState.vehicleId && Math.abs(py - pos.y) < 2) {
            g.fireCooldown = 1.6 + Math.random() * 0.6;
            g.rig.triggerAttack();
            this.sfx.playPedHit();
            this.handleLocalHurt();
            this.effects?.spawnFloatingText?.(px, py + 2.25, pz, '-6 HP', '#ff2a4d');
            this.socket.emit('combat:selfDamage', { damage: 6, source: g.name });
          }
          continue;
        }
        const fireRange = g.weapon === 'shotgun' ? 28 : 54;
        if (g.fireCooldown <= 0 && dist <= fireRange) {
          g.fireCooldown = g.isBoss
            ? 1.0 + Math.random() * 0.35
            : 1.05 + Math.random() * 0.45;

          const origin = this._aiOrigin.set(pos.x, 1.38, pos.z);
          const aimDist = Math.max(0.5, Math.hypot(px - pos.x, (py + 1.05) - 1.38, pz - pos.z));
          const dir = this._aiDir.set(
            (px - pos.x) / aimDist,
            (py + 1.05 - 1.38) / aimDist,
            (pz - pos.z) / aimDist
          );
          const wallDist = this.collision.raycastBuildings(origin, dir, aimDist);
          if (wallDist >= aimDist - 1.2) {
            g.rig.triggerAttack?.();
            // Realistic accuracy: harder to hit Courier when driving fast or sprinting
            const baseAcc = g.isBoss ? 0.68 : g.weapon === 'shotgun' ? 0.62 : 0.52;
            const speedPenalty = Math.min(0.32, playerSpeed * 0.011);
            const distPenalty = Math.min(0.24, (dist / fireRange) * 0.24);
            const hitPlayer = Math.random() < Math.max(0.18, baseAcc - speedPenalty - distPenalty);

            const spread = hitPlayer ? 0.22 : 1.45;
            const hitTarget = this._aiHit.set(
              px + (Math.random() - 0.5) * spread,
              py + 1.05 + (Math.random() - 0.5) * (spread * 0.5),
              pz + (Math.random() - 0.5) * spread
            );

            const shotWeapon = g.weapon === 'shotgun' ? 'pistol' : g.weapon || 'pistol';
            if (typeof this.effects?.spawnShot === 'function') {
              this.effects.spawnShot(origin, hitTarget, shotWeapon);
            } else {
              this.effects?.spawnTracer?.(origin, hitTarget, shotWeapon);
            }
            if (dist < 60) {
              this.sfx.playShot(shotWeapon);
            }

            if (hitPlayer && !inRhino && this.localState.alive) {
              const dmg = g.isBoss
                ? 11
                : g.weapon === 'shotgun'
                  ? 12
                  : g.weapon === 'smg'
                    ? 8
                    : 6;
              this.handleLocalHurt();
              this.effects?.spawnFloatingText?.(
                px,
                py + 2.25,
                pz,
                `-${dmg} HP`,
                '#ff2a4d'
              );
              this.socket.emit('combat:selfDamage', { damage: dmg, source: g.name });
            }
          }
        }
      } else {
        // Patrol smoothly around spawn anchor when player is far away
        g.angle += dt * 0.65;
        const safe = this.collision.resolvePlayerCircle(
          g.anchorX + Math.cos(g.angle) * 2.2,
          g.anchorZ + Math.sin(g.angle) * 2.2,
          0.55
        );
        g.x = safe.x;
        g.z = safe.z;
        pos.set(safe.x, 0, safe.z);
        g.rig.group.rotation.y = Math.atan2(dx, dz);
        g.rig.updateAnimation('walk', dt);
      }
    }
  }

  _updateMissionTargets(dt) {
    if (this.missionTargets.size === 0) return;
    const px = this.localState.x;
    const py = this.localState.y || 0;
    const pz = this.localState.z;
    const inRhino = this._isDrivingRhino();

    for (const t of this.missionTargets.values()) {
      if (!t.alive) continue;

      if (t.marker) {
        t.marker.group.position.y = t.marker.baseY + Math.sin(this.elapsedSec * 5.8) * 0.22;
        t.marker.cone.rotation.y += dt * 3.0;
        t.marker.ring.rotation.z -= dt * 2.4;
      }

      let steer = 0;
      if (t.isConvoy && !t.waiting && !t.arrived && Array.isArray(t.route) && t.route.length > 1) {
        const wp = t.route[t.routeIdx % t.route.length];
        const dx = wp.x - t.x;
        const dz = wp.z - t.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 10) {
          if (t.quiet && t.routeIdx === t.route.length - 1) t.arrived = true;
          t.routeIdx = (t.routeIdx + 1) % t.route.length;
        } else {
          const desiredYaw = Math.atan2(dx, dz);
          let diff = ((desiredYaw - t.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          steer = THREE.MathUtils.clamp(diff * 1.4, -1, 1);
          t.yaw = lerpAngle(t.yaw, desiredYaw, Math.min(1, dt * 4.5));

          const curSpeed = t.hp < t.maxHp * 0.35 ? t.speed * 0.85 : t.speed;
          const candX = t.x + Math.sin(t.yaw) * curSpeed * dt;
          const candZ = t.z + Math.cos(t.yaw) * curSpeed * dt;
          const landed = clampToNearestLand(candX, candZ, 2.0);
          const safe = this.collision.resolvePlayerCircle(landed.x, landed.z, 1.9);
          t.x = safe.x;
          t.z = safe.z;
        }
        t.rig.group.position.set(t.x, 0, t.z);
        t.rig.group.rotation.y = t.yaw;
        t.rig.updateVisuals({
          speed: t.speed,
          steer,
          drifting: Math.abs(steer) > 0.65,
          nitro: false,
          occupied: true,
          headlightsOn: true,
          dt,
        });

        // Convoy escort fires drive-by bursts back at Courier when pursuing closely!
        const pDist = Math.hypot(px - t.x, pz - t.z);
        t.fireCooldown -= dt;
        if (!t.quiet && this.localState.alive && pDist <= 38 && t.fireCooldown <= 0) {
          t.fireCooldown = 1.55 + Math.random() * 0.6;
          const origin = this._aiOrigin.set(t.x, 1.35, t.z);
          const hitPlayer = Math.random() < 0.42;
          const spread = hitPlayer ? 0.35 : 1.8;
          const hitTarget = this._aiHit.set(
            px + (Math.random() - 0.5) * spread,
            py + 1.0,
            pz + (Math.random() - 0.5) * spread
          );
          if (typeof this.effects?.spawnShot === 'function') {
            this.effects.spawnShot(origin, hitTarget, 'smg');
          } else {
            this.effects?.spawnTracer?.(origin, hitTarget, 'smg');
          }
          this.sfx.playShot('smg');
          if (hitPlayer && !inRhino && this.localState.alive) {
            this.handleLocalHurt();
            this.effects?.spawnFloatingText?.(px, py + 2.25, pz, '-6 HP', '#ff2a4d');
            this.socket.emit('combat:selfDamage', { damage: 6, source: t.name });
          }
        }
      } else {
        t.rig.updateVisuals({ speed: 0, steer: 0, occupied: false, headlightsOn: true, dt });
      }

      // Damaged smoke & flame cues on target vehicles
      if (t.hp < t.maxHp * 0.6) {
        t.smokeTimer -= dt;
        if (t.smokeTimer <= 0) {
          t.smokeTimer = 0.14;
          const hoodX = t.x + Math.sin(t.yaw) * 1.45;
          const hoodZ = t.z + Math.cos(t.yaw) * 1.45;
          this.effects?.spawnFireSmoke?.(hoodX, 1.05, hoodZ, t.hp < t.maxHp * 0.3);
          if (t.hp < t.maxHp * 0.3) {
            this.effects?.spawnFirePuff?.(hoodX, 0.95, hoodZ);
          }
        }
      }
    }
  }

  _updateRaceRivals(dt, checkpoints, playerCpIdx, onlyOpenWorld = false) {
    if (this.raceRivals.length === 0 || !Array.isArray(checkpoints) || checkpoints.length === 0) return;

    for (let i = 0; i < this.raceRivals.length; i++) {
      const r = this.raceRivals[i];
      if (onlyOpenWorld && !r.isOpenWorld) continue;
      if (!onlyOpenWorld && r.isOpenWorld) continue;

      if (r.marker) {
        r.marker.group.position.y = r.marker.baseY + Math.sin(this.elapsedSec * 5.2 + i) * 0.16;
        r.marker.cone.rotation.y += dt * 2.5;
      }

      if (r.finished) {
        r.speed = Math.max(0, r.speed - 22 * dt);
        r.rig.updateVisuals({ speed: r.speed, steer: 0, occupied: true, headlightsOn: true, dt });
        continue;
      }

      const cp = checkpoints[r.cpIdx];
      if (!cp) {
        r.finished = true;
        r.finishTime = performance.now();
        continue;
      }

      const tx = cp.x + Math.cos(r.yaw) * (r.laneOffset * 0.45);
      const tz = cp.z - Math.sin(r.yaw) * (r.laneOffset * 0.45);
      const dx = tx - r.x;
      const dz = tz - r.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 10.5) {
        r.cpIdx += 1;
        if (r.cpIdx >= checkpoints.length) {
          r.finished = true;
          r.finishTime = performance.now();
        }
        continue;
      }

      const desiredYaw = Math.atan2(dx, dz);
      let diff = ((desiredYaw - r.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      const steer = THREE.MathUtils.clamp(diff * 1.4, -1, 1);
      r.yaw = lerpAngle(r.yaw, desiredYaw, Math.min(1, dt * 5.2));

      // Gentle arcade rubber-banding so races stay close & competitive
      const leadDelta = r.cpIdx - playerCpIdx;
      const paceMult = leadDelta >= 2 ? 0.86 : leadDelta <= -2 ? 1.12 : 1.0;
      const cornerFactor = Math.max(0.68, 1 - Math.abs(diff) * 0.32);
      const targetSpeed = r.baseSpeed * paceMult * cornerFactor;
      r.speed = THREE.MathUtils.lerp(r.speed, targetSpeed, Math.min(1, dt * 2.8));

      const candX = r.x + Math.sin(r.yaw) * r.speed * dt;
      const candZ = r.z + Math.cos(r.yaw) * r.speed * dt;
      const landed = clampToNearestLand(candX, candZ, 2.0);
      const safe = this.collision.resolvePlayerCircle(landed.x, landed.z, 1.85);
      r.x = safe.x;
      r.z = safe.z;

      const rY = this._getTerrainY(r.x, r.z);
      const rAheadY = this._getTerrainY(r.x + Math.sin(r.yaw) * 1.8, r.z + Math.cos(r.yaw) * 1.8);
      r.rig.group.position.set(r.x, rY, r.z);
      r.rig.group.rotation.y = r.yaw;
      r.rig.group.rotation.x = -THREE.MathUtils.clamp(Math.atan2(rAheadY - rY, 1.8), -0.32, 0.32);
      r.rig.updateVisuals({
        speed: r.speed,
        steer,
        drifting: Math.abs(steer) > 0.72,
        nitro: paceMult > 1.05,
        occupied: true,
        headlightsOn: true,
        dt,
      });
    }
  }

  _computeRaceStanding(checkpoints, playerCpIdx, onlyOpenWorld = false) {
    const activeRivals = this.raceRivals.filter((r) => Boolean(r.isOpenWorld) === Boolean(onlyOpenWorld));
    const total = activeRivals.length + 1;
    const pCp = checkpoints[Math.min(checkpoints.length - 1, playerCpIdx)];
    const playerDist = pCp ? Math.hypot(this.localState.x - pCp.x, this.localState.z - pCp.z) : 0;

    let ahead = 0;
    for (let i = 0; i < activeRivals.length; i++) {
      const r = activeRivals[i];
      if (r.finished) {
        ahead += 1;
      } else if (r.cpIdx > playerCpIdx) {
        ahead += 1;
      } else if (r.cpIdx === playerCpIdx) {
        const rCp = checkpoints[Math.min(checkpoints.length - 1, r.cpIdx)];
        const rDist = rCp ? Math.hypot(r.x - rCp.x, r.z - rCp.z) : 0;
        if (rDist < playerDist) ahead += 1;
      }
    }
    return { place: ahead + 1, total };
  }

  // === OPEN-WORLD RAMPAGE FRENZY & AI STREET RACING ===
  _startRampage(rm) {
    if (!rm) return;
    this._cancelRampage(false);

    const weaponId = WEAPON_STATS[rm.weapon] ? rm.weapon : 'smg';
    this.selectWeapon(weaponId);
    if (WEAPON_STATS[weaponId]?.magSize > 0) {
      this.ammo[weaponId] = WEAPON_STATS[weaponId].magSize;
      // Lend enough to finish the frenzy, now that reloading really spends the reserve
      this.reserveAmmo[weaponId] = Math.max(this.reserveAmmo[weaponId] || 0, WEAPON_STATS[weaponId].magSize * 2);
    }
    this.reloadingUntil = 0;

    const targetKills = Math.max(3, Number(rm.targetKills) || 8);
    for (let i = 0; i < targetKills; i++) {
      const ang = (i / targetKills) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = 13 + (i % 3) * 5.5;
      this._spawnMissionGuard(
        {
          id: `rampage-${rm.id}-${i}-${Date.now().toString(36)}`,
          x: rm.x + Math.cos(ang) * dist,
          z: rm.z + Math.sin(ang) * dist,
          name: 'Rival Gangster',
          weapon: i % 3 === 0 ? 'smg' : 'pistol',
          hp: 55,
          outfit: 'midnight-purple',
        },
        { rampage: true }
      );
    }

    this.activeRampage = {
      id: rm.id,
      name: rm.name || 'Solmar Rampage',
      weapon: weaponId,
      targetKills,
      kills: 0,
      timeLimitSec: Number(rm.timeLimitSec) || 90,
      timeLeft: Number(rm.timeLimitSec) || 90,
      reward: Number(rm.reward) || 2000,
      area: rm.area || 'Solmar',
      x: rm.x,
      z: rm.z,
    };

    this.sfx.playMissionChime();
    this.effects?.spawnFloatingText?.(rm.x, 2.5, rm.z, '💀 RAMPAGE STARTED!', '#ff2a85');
    this.onToast?.(
      `💀 RAMPAGE: ${this.activeRampage.name}! Eliminate ${targetKills} gangsters in ${this.activeRampage.timeLimitSec}s!`
    );
    this.lastHudEmit = 0;
  }

  _clearRampageGuards() {
    for (const [id, g] of this.missionGuards.entries()) {
      if (!g.rampage) continue;
      if (g.bossMarker) {
        for (const d of g.bossMarker.disposables) d.dispose?.();
      }
      this.scene.remove(g.rig.group);
      g.rig.dispose();
      this.missionGuards.delete(id);
    }
  }

  _completeRampage() {
    const rm = this.activeRampage;
    if (!rm) return;
    this._clearRampageGuards();
    this.activeRampage = null;
    this._rampageCooldownUntil = performance.now() + 15000;
    this.completedRampages.add(rm.id);
    this._syncCompletedWorldMarkers();
    this._saveProgress({ completedRampages: [...this.completedRampages] }, rm.reward);

    const malibuMult = this.ownedProperties?.has('prop-malibu') ? 1.5 : 1.0;
    const hustlerMult = this.ownedPerks?.has('perk_hustler') ? 1.25 : 1.0;
    const totalReward = Math.round(rm.reward * malibuMult * hustlerMult);
    this.sfx.playMissionChime();
    this.socket.emit('story:reward', {
      chapterId: `rampage-${rm.id}-${Date.now().toString(36)}`,
      rewardCash: totalReward,
    });
    this.effects?.spawnFloatingText?.(
      this.localState.x,
      (this.localState.y || 0) + 2.6,
      this.localState.z,
      `RAMPAGE PASSED! +$${totalReward}`,
      '#22c55e'
    );
    this.onStoryEvent?.({
      type: 'completed',
      chapter: {
        id: rm.id,
        number: '★',
        title: `RAMPAGE: ${rm.name}`,
        giver: 'RAMPAGE FRENZY',
        giverRole: rm.area,
        giverColor: '#ff2a85',
        portrait: 'courier',
        rewardCash: totalReward,
      },
      speaker: 'RAMPAGE FRENZY',
      speakerColor: '#ff2a85',
      giverRole: rm.area,
      portrait: 'courier',
      text: `RAMPAGE PASSED! All ${rm.targetKills} gangsters eliminated — +$${totalReward}!`,
      rewardCash: totalReward,
    });
    this.lastHudEmit = 0;
  }

  _cancelRampage(showFailedToast = false) {
    if (!this.activeRampage) return;
    const name = this.activeRampage.name;
    this._clearRampageGuards();
    this.activeRampage = null;
    this._rampageCooldownUntil = performance.now() + 10000;
    if (showFailedToast) {
      this.onToast?.(`💀 RAMPAGE FAILED: ${name}`);
    }
    this.lastHudEmit = 0;
  }

  _startStreetRace(sr) {
    if (!sr || !Array.isArray(sr.checkpoints) || sr.checkpoints.length === 0) return;
    const entryFee = Math.max(0, Number(sr.entryFee) || 0);
    if (entryFee > 0 && !sr._entryPaid) {
      this.socket.emit('story:payEntry', { chapterId: sr.id, entryCost: entryFee }, (res) => {
        if (res && res.ok === false) {
          this.sfx.playSwitchClick?.();
          this.onToast?.(`💵 Need $${entryFee} race buy-in for ${sr.name}! Work Courier [G] or Taxi [G].`);
          return;
        }
        if (res?.paid > 0) {
          this.onToast?.(`💵 Paid $${res.paid} street race stake for ${sr.name}!`);
        }
        this._startStreetRace({ ...sr, _entryPaid: true });
      });
      return;
    }
    this._cancelStreetRace(false);
    this.nearStreetRace = null;

    const gx = Number.isFinite(sr.gridX) ? sr.gridX : sr.startX;
    const gz = Number.isFinite(sr.gridZ) ? sr.gridZ : sr.startZ;
    const gYaw = Number.isFinite(sr.gridYaw) ? sr.gridYaw : sr.startYaw || 0;
    const gy = this._getTerrainY(gx, gz);

    // Teleport player (+ their land car, or provide a Race Falcata if on foot!) cleanly onto the separate Starting Grid!
    const curVeh = this.localState.vehicleId ? this.vehicles.get(this.localState.vehicleId) : null;
    const curModel = curVeh?.meta?.model || '';
    const isLandCar = Boolean(curVeh && !isBoatModel(curModel) && !isAircraftModel(curModel));

    if (isLandCar) {
      this.carState.x = gx;
      this.carState.y = gy;
      this.carState.z = gz;
      this.carState.yaw = gYaw;
      this.carState.vx = 0;
      this.carState.vz = 0;
      this.carState.speed = 0;
      this.carState.vy = 0;
      this.carState.steer = 0;
      this.carState.drifting = false;
      this.carState.nitroActive = false;
      this.carState.airTime = 0;
      this.carState.stuntActive = false;
      this.localState.x = gx;
      this.localState.y = gy;
      this.localState.z = gz;
      this.localState.yaw = gYaw;
      this.camYaw = gYaw + Math.PI;
      curVeh.current.x = gx;
      curVeh.current.y = gy;
      curVeh.current.z = gz;
      curVeh.current.yaw = gYaw;
      curVeh.rig.group.position.set(gx, gy, gz);
      curVeh.rig.group.rotation.y = gYaw;
      this.socket.emit('vehicle:update', {
        x: gx,
        y: gy,
        z: gz,
        yaw: gYaw,
        speed: 0,
        steer: 0,
        drifting: false,
        nitro: false,
      });
    } else {
      // Spawn a dedicated 1986 Race Falcata supercar on the starting grid & seat the player in it!
      if (this.localState.vehicleId) {
        this.socket.emit('vehicle:exit', {}, () => {});
        this.localState.vehicleId = null;
      }
      const raceCarId = `hijack-race-${Date.now().toString(36)}`;
      const spec = {
        id: raceCarId,
        model: 'cheetah',
        name: 'Solmar GP Falcata',
        color: '#ff2a85',
        neon: '#00f0ff',
        x: gx,
        y: gy,
        z: gz,
        yaw: gYaw,
        hp: 100,
        driverId: this.selfId,
        localOnly: true,
      };
      const rig = new VehicleRig(spec);
      rig.group.position.set(gx, gy, gz);
      rig.group.rotation.y = gYaw;
      rig.setHeadlights?.(true);
      this.scene.add(rig.group);
      this.vehicles.set(raceCarId, {
        rig,
        current: { x: gx, y: gy, z: gz, yaw: gYaw, speed: 0, steer: 0 },
        target: { x: gx, y: gy, z: gz, yaw: gYaw, speed: 0, steer: 0, drifting: false, nitro: false },
        meta: spec,
      });
      this.localState.vehicleId = raceCarId;
      this.localSeatRole = 'driver';
      this.localState.x = gx;
      this.localState.y = gy;
      this.localState.z = gz;
      this.localState.yaw = gYaw;
      this.localState.swimming = false;
      this.localRig.group.visible = false;
      Object.assign(this.carState, {
        id: raceCarId,
        x: gx,
        y: gy,
        z: gz,
        vy: 0,
        yaw: gYaw,
        vx: 0,
        vz: 0,
        speed: 0,
        steer: 0,
        drifting: false,
        nitroActive: false,
        airTime: 0,
        stuntActive: false,
        wasOnRamp: false,
        lastRampName: null,
      });
      this.camYaw = gYaw + Math.PI;
    }

    const rivalsSpec = [
      { name: 'Neon Vulcano', model: 'infernus', color: '#00f0ff', neon: '#00f0ff', speed: 27.5 },
      { name: 'Solmar Falcata', model: 'cheetah', color: '#ff2a85', neon: '#ff2a85', speed: 25.8 },
      { name: 'Gold Mistral', model: 'stinger', color: '#facc15', neon: '#ffb347', speed: 24.4 },
    ];
    this._spawnRaceRivals(rivalsSpec, sr.checkpoints, gx, gz, gYaw, true);

    this.activeStreetRace = {
      id: sr.id,
      name: sr.name || 'Solmar Street Race',
      reward: Number(sr.reward) || 3500,
      checkpoints: sr.checkpoints,
      cpIdx: 0,
      startedAt: performance.now(),
      countdownSec: 3.0,
    };
    this.world.setMissionMarker(sr.checkpoints[0]);
    this.sfx.playMissionChime();
    this.effects?.spawnFloatingText?.(gx, gy + 2.6, gz, '🏁 TELEPORTED TO STARTING GRID!', '#00f0ff');
    this.onToast?.(`🏁 ${this.activeStreetRace.name}: Teleported to ${sr.gridLabel || 'Starting Grid'}! 3... 2... 1... GO!`);
    this.lastHudEmit = 0;
  }

  _finishStreetRace() {
    const sr = this.activeStreetRace;
    if (!sr) return;
    const { place } = this._computeRaceStanding(sr.checkpoints, sr.checkpoints.length, true);
    this._clearRaceRivals(false);
    this.activeStreetRace = null;
    this._streetRaceCooldownUntil = performance.now() + 15000;
    this._restoreStoryMarker();

    const rawReward = place === 1 ? sr.reward : place <= 3 ? sr.entryFee || 0 : 0;
    const malibuMult = this.ownedProperties?.has('prop-malibu') ? 1.5 : 1.0;
    // Second and third place only get their stake back
    const hustlerMult = place === 1 && this.ownedPerks?.has('perk_hustler') ? 1.25 : 1.0;
    const totalReward = Math.round(rawReward * malibuMult * hustlerMult);
    const ordinal = place === 1 ? '1st' : place === 2 ? '2nd' : place === 3 ? '3rd' : `${place}th`;

    if (totalReward > 0) {
      this.sfx.playMissionChime();
      this.socket.emit('story:reward', {
        chapterId: `race-${sr.id}-${Date.now().toString(36)}`,
        rewardCash: totalReward,
      });
    }

    if (place === 1) {
      this.onStoryEvent?.({
        type: 'completed',
        chapter: {
          id: sr.id,
          number: '🏁',
          title: sr.name,
          giver: 'STREET RACING',
          giverRole: 'Solmar Underground',
          giverColor: '#00f0ff',
          portrait: 'courier',
          rewardCash: totalReward,
        },
        speaker: 'STREET RACING',
        speakerColor: '#00f0ff',
        giverRole: '1ST PLACE VICTORY',
        portrait: 'courier',
        text: `1ST PLACE IN ${sr.name.toUpperCase()}! You crushed the rival supercars for +$${totalReward}!`,
        rewardCash: totalReward,
      });
    } else if (totalReward > 0) {
      this.onToast?.(`🏁 Finished ${ordinal} in ${sr.name}! Consolation prize +$${totalReward}!`);
    } else {
      this.onToast?.(`🏁 Finished ${ordinal} in ${sr.name}! Better luck next run!`);
    }
    this.lastHudEmit = 0;
  }

  _cancelStreetRace(showToast = false) {
    if (!this.activeStreetRace) return;
    const name = this.activeStreetRace.name;
    for (let i = this.raceRivals.length - 1; i >= 0; i--) {
      if (!this.raceRivals[i].isOpenWorld) continue;
      const r = this.raceRivals[i];
      if (r.marker) for (const d of r.marker.disposables) d.dispose?.();
      this.scene.remove(r.rig.group);
      r.rig.dispose();
      this.raceRivals.splice(i, 1);
    }
    this.activeStreetRace = null;
    this._streetRaceCooldownUntil = performance.now() + 10000;
    this._restoreStoryMarker();
    if (showToast) {
      this.onToast?.(`🏁 Street Race cancelled: ${name}`);
    }
    this.lastHudEmit = 0;
  }

  _updateOpenWorldActivities(dt, now) {
    if (!this.localState.alive || this.introActive) return;
    const px = this.localState.x;
    const pz = this.localState.z;

    // 1. Active Rampage countdown & on-foot ground-only trigger check (never inside vehicles or from sky!)
    if (this.activeRampage) {
      this.activeRampage.timeLeft = Math.max(0, this.activeRampage.timeLeft - dt);
      if (this.activeRampage.timeLeft === 0) {
        this._cancelRampage(true);
      }
    } else if (
      !this.activeStreetRace &&
      now >= this._rampageCooldownUntil &&
      this._isGroundedForTrigger(px, pz, 2.5)
    ) {
      for (let i = 0; i < RAMPAGE_MISSIONS.length; i++) {
        const rm = RAMPAGE_MISSIONS[i];
        if (this.completedRampages?.has(rm.id)) continue;
        if (Math.hypot(px - rm.x, pz - rm.z) <= 3.2) {
          if (this.localState.vehicleId) {
            if (now - this._lastFootMissionHintAt > 3500) {
              this._lastFootMissionHintAt = now;
              this.onToast?.('🚪 Exit your vehicle [F] on foot to start this Rampage!');
            }
          } else {
            this._startRampage(rm);
          }
          break;
        }
      }
    }

    // 2. Active Open-World Street Race progress OR off-road Roadside Race Kiosk proximity check!
    if (this.activeStreetRace) {
      this.nearStreetRace = null;
      const sr = this.activeStreetRace;
      if ((sr.countdownSec || 0) > 0) {
        const prevSec = Math.ceil(sr.countdownSec);
        sr.countdownSec = Math.max(0, sr.countdownSec - dt);
        const nextSec = Math.ceil(sr.countdownSec);
        if (nextSec !== prevSec) {
          this.sfx.playHitmarker();
          this.onToast?.(nextSec > 0 ? `🏁 ${nextSec}...` : '🏁 GO! FLOOR IT!');
        }
        if (this.localState.vehicleId) {
          this.carState.speed = 0;
        }
        return;
      }
      this._updateRaceRivals(dt, sr.checkpoints, sr.cpIdx, true);
      const cp = sr.checkpoints[sr.cpIdx];
      if (cp) {
        const dist = Math.hypot(px - cp.x, pz - cp.z);
        if (dist <= (this.localState.vehicleId ? 11.0 : 5.5) && this._isGroundedForTrigger(cp.x, cp.z, 3.6)) {
          sr.cpIdx += 1;
          if (sr.cpIdx >= sr.checkpoints.length) {
            this._finishStreetRace();
          } else {
            this.sfx.playHitmarker();
            const nextCp = sr.checkpoints[sr.cpIdx];
            this.world.setMissionMarker(nextCp);
            this.onToast?.(`🏁 Checkpoint ${sr.cpIdx}/${sr.checkpoints.length}!`);
          }
        }
      }
    } else if (!this.activeRampage && now >= this._streetRaceCooldownUntil) {
      const activeVeh = this.localState.vehicleId ? this.vehicles.get(this.localState.vehicleId) : null;
      const vModel = activeVeh?.meta?.model || '';
      const isAircraftOrBoat = isBoatModel(vModel) || isAircraftModel(vModel);
      const curCh = !this.storyCompletedAll ? STORY_CHAPTERS[this.storyIndex] : null;
      const curStage = this._getCurrentStoryStage(curCh);
      const inStoryRace = (curStage?.kind || curCh?.type) === 'race';
      let nearSr = null;
      let bestDist = Infinity;
      if (!isAircraftOrBoat && !inStoryRace && !this.localState.swimming && this._isGroundedForTrigger(px, pz, 2.8)) {
        for (let i = 0; i < STREET_RACES.length; i++) {
          const sr = STREET_RACES[i];
          const d = Math.hypot(px - sr.startX, pz - sr.startZ);
          if (d <= 7.0 && d < bestDist) {
            bestDist = d;
            nearSr = sr;
          }
        }
      }
      this.nearStreetRace = nearSr;
    } else {
      this.nearStreetRace = null;
    }
  }

  _updateStory(dt) {
    if (this.activeCutscene) {
      if (!this.localState.alive) this.skipCutscene(); // online the city does not wait
      return;
    }
    for (const prop of this._stageProps) prop.update(dt);
    // Always tick live enemy AI & target vehicles (including Rampage enemies even if story is complete!)
    this._updateMissionGuards(dt);
    this._updateMissionTargets(dt);

    if (this.storyCompletedAll || !this.localState.alive) return;
    const chapter = STORY_CHAPTERS[this.storyIndex];
    if (!chapter) return;
    const stage = this._getCurrentStoryStage(chapter);
    if (!stage) return;

    // Timed race countdown
    if (stage.timeLimitSec && this.storyTimerLeft > 0) {
      this.storyTimerLeft = Math.max(0, this.storyTimerLeft - dt);
      if (this.storyTimerLeft === 0) {
        this.onToast?.(`Time up! Restarting stage in ${chapter.title}...`);
        this._startStoryStage(this.storyStageIdx);
        return;
      }
    }

    const kind = stage.kind || chapter.type || chapter.kind;

    const job = MISSION_STAGES[kind];
    if (job) {
      if (this._chapterNextTimer) return; // already paid out
      const state = this.stageState;
      job.update(this, stage, dt);
      if (state === this.stageState && state.point && !this.activeStreetRace) this.world.setMissionMarker(state.point);
      return;
    }

    // Stage kind: Eliminate guards / Boss Fight
    if (kind === 'eliminate' || kind === 'eliminate_guards' || kind === 'boss_fight') {
      let aliveCount = 0;
      let totalStoryGuards = 0;
      for (const g of this.missionGuards.values()) {
        if (g.rampage) continue;
        totalStoryGuards += 1;
        if (g.alive) aliveCount += 1;
      }
      if (totalStoryGuards > 0 && aliveCount === 0) {
        this._advanceStoryStage();
      }
      return;
    }

    // Stage kind: Convoy Chase / Destroy Target Vehicles
    if (kind === 'convoy_destroy' || kind === 'destroy_targets') {
      let aliveTargets = 0;
      let firstAlive = null;
      for (const t of this.missionTargets.values()) {
        if (t.alive) {
          aliveTargets += 1;
          if (!firstAlive) firstAlive = t;
        }
      }
      if (firstAlive && !this.activeStreetRace) {
        this.world.setMissionMarker({ x: firstAlive.x, z: firstAlive.z });
      }
      if (this.missionTargets.size > 0 && aliveTargets === 0) {
        this._advanceStoryStage();
      }
      return;
    }

    // Stage kind: Hold Zone under SWAT fire (Ch. 6 Bank Vault)
    if (kind === 'hold_zone') {
      const wp = stage.waypoint;
      const holdReq = Number(stage.holdSec) || 8;
      if (!wp) return;
      const dist = Math.hypot(this.localState.x - wp.x, this.localState.z - wp.z);
      const radius = wp.radius || 9.5;
      const grounded = this._isGroundedForTrigger(wp.x, wp.z, 3.0);
      if (dist <= radius && grounded) {
        if (this.localState.vehicleId) {
          const now = performance.now();
          if (now - this._lastFootMissionHintAt > 3500) {
            this._lastFootMissionHintAt = now;
            this.onToast?.('🚪 Exit your vehicle [F] on foot to hold this mission zone!');
          }
          return;
        }
        this.storyHoldSec = Math.min(holdReq, this.storyHoldSec + dt);
        if (this.storyHoldSec >= holdReq) {
          this.sfx.playMissionChime();
          this._advanceStoryStage();
        }
      } else if (dist <= radius && !grounded) {
        const now = performance.now();
        if (now - this._lastAirborneMissionHintAt > 3500) {
          this._lastAirborneMissionHintAt = now;
          this.onToast?.('🚁 Land on the ground to hold the mission zone!');
        }
      } else if (this.storyHoldSec > 0) {
        const now = performance.now();
        if (now - this._holdOutToastAt > 3500) {
          this._holdOutToastAt = now;
          this.onToast?.('Return to the gold zone to finish the job!');
        }
      }
      return;
    }

    // Stage kind: Quick Coat heat escape handled directly in _checkPayNSpray
    if (kind === 'heat_escape' || kind === 'pay_n_spray') return;

    // Stage kind: Race with live AI rivals OR Goto / Collect
    const wps = this._getStageWaypoints(stage, chapter);
    if (kind === 'race' && wps.length > 0) {
      this._updateRaceRivals(dt, wps, this.storyWaypointIdx, false);
    }

    const wp = wps[this.storyWaypointIdx];
    if (!wp) return;

    const dist = Math.hypot(this.localState.x - wp.x, this.localState.z - wp.z);
    const defaultTriggerR = kind === 'race'
      ? (this.localState.vehicleId ? 10.5 : 5.5)
      : (this.localState.vehicleId ? 7.5 : 4.5);
    const triggerR = wp.radius || defaultTriggerR;
    if (dist <= triggerR) {
      if (!this._isGroundedForTrigger(wp.x, wp.z, 3.2)) {
        const now = performance.now();
        if (now - this._lastAirborneMissionHintAt > 3500) {
          this._lastAirborneMissionHintAt = now;
          this.onToast?.('🚁 Land on the ground to enter this mission zone!');
        }
        return;
      }
      if ((stage.requireVehicle || kind === 'race') && !this.localState.vehicleId) {
        const now = performance.now();
        if (now - this.lastVehicleHintAt > 3500) {
          this.lastVehicleHintAt = now;
          this.onToast?.('Grab a nearby vehicle (press F) to hit this race checkpoint!');
        }
        return;
      }
      if (!stage.requireVehicle && kind !== 'race' && this.localState.vehicleId) {
        const now = performance.now();
        if (now - this._lastFootMissionHintAt > 3500) {
          this._lastFootMissionHintAt = now;
          this.onToast?.('🚪 Exit your vehicle [F] on foot to enter this mission!');
        }
        return;
      }

      this.storyWaypointIdx += 1;
      if (this.storyWaypointIdx >= wps.length) {
        if (kind === 'race' && this.raceRivals.some((r) => !r.isOpenWorld)) {
          const { place } = this._computeRaceStanding(wps, wps.length, false);
          if (place > 1) {
            this.onToast?.(`Rival beat you (${place === 2 ? '2nd' : '3rd'} place)! Restarting race — use [Shift] Nitro!`);
            this._startStoryStage(this.storyStageIdx);
            return;
          }
          this.onToast?.('🏆 1ST PLACE! You smoked the rival supercars!');
        }
        this._advanceStoryStage();
      } else {
        this.sfx.playHitmarker();
        const nextWp = wps[this.storyWaypointIdx];
        if (!this.activeStreetRace) {
          this.world.setMissionMarker(nextWp);
        }
        const prefix = kind === 'collect' ? 'Vault secured!' : 'Checkpoint!';
        this.onToast?.(`${prefix} Next: ${nextWp.label || chapter.title}`);
      }
    }
  }

  _checkPayNSpray(now) {
    if (!this.localState.alive) return;
    if (!this._isGroundedForTrigger(PAY_N_SPRAY.x, PAY_N_SPRAY.z, 2.8)) return;
    const dist = Math.hypot(this.localState.x - PAY_N_SPRAY.x, this.localState.z - PAY_N_SPRAY.z);
    if (dist <= PAY_N_SPRAY.radius && now - this.lastPayNSprayAt > 5000) {
      this.lastPayNSprayAt = now;
      this.socket.emit('world:payNSpray', {}, (res) => {
        if (res?.ok) {
          this.flatTireTimer = 0;
          this.sfx.playMissionChime();
          this.onToast?.(
            res.clearedHeat
              ? "Quick Coat: Wanted Stars cleared & fresh neon paint!"
              : "Quick Coat: Fresh neon paint & +35 HP!"
          );
          const chapter = STORY_CHAPTERS[this.storyIndex];
          const stage = this._getCurrentStoryStage(chapter);
          const stageKind = stage?.kind || chapter?.type || chapter?.kind;
          if (!this.storyCompletedAll && (stageKind === 'heat_escape' || stageKind === 'pay_n_spray')) {
            this._advanceStoryStage();
          }
        }
      });
    }
  }

  selectWeapon(weaponId) {
    if (!WEAPON_STATS[weaponId] || !this.localState.alive || this.localState.vehicleId) return;
    if (weaponId !== 'fists' && !this.cheats.nutterTools && !this.ownedWeapons.has(weaponId)) {
      const shopItem = (Economy.WEAPON_SHOP_ITEMS || []).find((w) => w.weaponId === weaponId);
      const priceStr = shopItem ? ` ($${shopItem.cost.toLocaleString()})` : '';
      this.sfx.playSwitchClick?.();
      this.onToast?.(`🔒 ${WEAPON_STATS[weaponId].name} locked! Buy at GULF OUTFITTERS [B]${priceStr}.`);
      return;
    }
    if (this.localState.weapon === weaponId) return;
    this.localState.weapon = weaponId;
    if (weaponId !== 'sniper') this.sniperScopeToggle = false;
    this.reloadingUntil = 0;
    this.localRig.setWeapon(weaponId);
    this.socket.emit('player:weapon', { weapon: weaponId });
    this.lastHudEmit = 0;
  }

  _startReload() {
    const stats = WEAPON_STATS[this.localState.weapon];
    if (!stats || stats.magSize === 0 || this.localState.vehicleId || !this.localState.alive) return;
    const now = performance.now();
    if (now < this.reloadingUntil) return;
    if (this.ammo[stats.id] >= stats.magSize) return;
    if (!this.cheats.nutterTools && (this.reserveAmmo[stats.id] || 0) <= 0) {
      this.onToast?.(`🔫 ${stats.name}: Out of reserve ammo! Buy Ammo Pack at GULF OUTFITTERS [B].`);
      return;
    }
    const reloadMult = this.ownedPerks?.has('perk_gunsmith') ? 0.65 : 1.0;
    this.reloadingUntil = now + Math.round(stats.reloadMs * reloadMult);
    this.sfx.playReload?.();
  }

  _finishReload(stats) {
    if (!stats || stats.magSize <= 0) return;
    if (this.cheats.nutterTools) {
      this.ammo[stats.id] = stats.magSize;
      return;
    }
    const need = Math.max(0, stats.magSize - (this.ammo[stats.id] || 0));
    const avail = Math.max(0, this.reserveAmmo[stats.id] || 0);
    const load = Math.min(need, avail);
    this.ammo[stats.id] = (this.ammo[stats.id] || 0) + load;
    this.reserveAmmo[stats.id] = avail - load;
  }

  _findNearestEnterableVehicle() {
    if (this.parachuteActive) return null;
    let best = null;
    let bestDist = Infinity;
    for (const entry of this.vehicles.values()) {
      if ((entry.meta.hp ?? 100) <= 0) continue;
      if (Math.abs((entry.current.y || 0) - (this.localState.y || 0)) > 4.2) continue;
      const isOccupied = Boolean(entry.meta.driverId && entry.meta.driverId !== this.selfId);
      const passengers = Array.isArray(entry.meta.passengerIds) ? entry.meta.passengerIds : [];
      const maxPass =
        isBikeModel(entry.meta.model) || isBoatModel(entry.meta.model) || isAircraftModel(entry.meta.model) ? 1 : 3;
      if (isOccupied && (passengers.length >= maxPass || passengers.includes(this.selfId))) continue;
      const maxReach = isBoatModel(entry.meta.model) ? 10.5 : isAircraftModel(entry.meta.model) ? 7.2 : 5.4;
      const d = Math.hypot(entry.current.x - this.localState.x, entry.current.z - this.localState.z);
      if (d <= maxReach && d < bestDist) {
        bestDist = d;
        best = entry;
      }
    }
    return best;
  }

  _attemptHijackVehicle() {
    if (!this.localState.alive || this.vehicleToggleBusy) return;
    let targetId = null;
    if (this.localState.vehicleId && this.localSeatRole === 'passenger') {
      targetId = this.localState.vehicleId;
    } else if (!this.localState.vehicleId) {
      let bestDist = 5.6;
      for (const entry of this.vehicles.values()) {
        if (!entry.meta.driverId || entry.meta.driverId === this.selfId || (entry.meta.hp ?? 100) <= 0) continue;
        const d = Math.hypot(entry.current.x - this.localState.x, entry.current.z - this.localState.z);
        if (d < bestDist) {
          bestDist = d;
          targetId = entry.meta.id;
        }
      }
    }
    if (!targetId) {
      this.onToast?.('Move close to a player-driven vehicle (or ride as Passenger) and press [U] to hijack!');
      return;
    }
    this.vehicleToggleBusy = true;
    this.socket.emit('vehicle:hijack', { vehicleId: targetId }, (res) => {
      this.vehicleToggleBusy = false;
      if (res?.ok && res.hijacked && res.vehicle) {
        this.localState.vehicleId = res.vehicle.id;
        this.localSeatRole = 'driver';
        this.localRig.group.visible = false;
        this.carState.id = res.vehicle.id;
        this.carState.x = res.vehicle.x;
        this.carState.y = res.vehicle.y || 0;
        this.carState.z = res.vehicle.z;
        this.carState.yaw = res.vehicle.yaw;
        this.carState.speed = 0;
        this.sfx.playCarDoor?.();
        this.cameraDirector.addShake(0.28);
        this.onToast?.('🚗 HIJACKED! Pulled driver out & took the wheel! (+1 Wanted Star)');
        this.lastHudEmit = 0;
      } else if (res?.ok && res.stage === 1) {
        this.sfx.playPedHit?.();
        this.cameraDirector.addShake(0.18);
        this.onToast?.(res.message || '💪 Driver is resisting! Keep them slow & press [U] again!');
      } else {
        this.onToast?.(res?.error || 'Could not pull driver out!');
      }
    });
  }

  _computeBoatExitPosition(boatX, boatZ, boatYaw) {
    // If a pier or shore is near, step cleanly onto land; otherwise swim beside the boat!
    // The reach covers a trawler nosed in to the shore, its centre a bow's length out
    const nearestShore = clampToNearestLand(boatX, boatZ, 0.7);
    const shoreDist = Math.hypot(nearestShore.x - boatX, nearestShore.z - boatZ);
    if (shoreDist <= 5.6 && isPointOnLand(nearestShore.x, nearestShore.z, 0.45)) {
      const safeShore = this.collision.resolvePlayerCircle(nearestShore.x, nearestShore.z, 0.6);
      if (Math.hypot(safeShore.x - boatX, safeShore.z - boatZ) <= 6.2) {
        return { x: safeShore.x, y: 0, z: safeShore.z, swimming: false };
      }
    }
    const sideX = boatX - Math.cos(boatYaw) * 2.8;
    const sideZ = boatZ + Math.sin(boatYaw) * 2.8;
    const openPos = this._resolveOpenOnFootCircle(sideX, sideZ, 0.6);
    const onLand = isPointOnLand(openPos.x, openPos.z, 0.25);
    return { x: openPos.x, y: onLand ? 0 : -2.05, z: openPos.z, swimming: !onLand };
  }

  _handleMalibuVipAction(action) {
    if (!action || this.localState.vehicleId) return;
    if (action.id === 'enter') {
      const sp = MALIBU_VIP_CONFIG.spawnInside;
      this.localState.x = sp.x;
      this.localState.y = sp.y;
      this.localState.z = sp.z;
      this.localState.vy = 0;
      this.localState.onGround = true;
      this.localState.swimming = false;
      this.localState.yaw = sp.yaw;
      this.camYaw = 0;
      this.inMalibuVip = true;
      this.localRig.group.position.set(sp.x, sp.y, sp.z);
      this.localRig.group.rotation.y = sp.yaw;
      this.socket.emit('player:move', {
        x: sp.x,
        y: sp.y,
        z: sp.z,
        yaw: sp.yaw,
        anim: 'idle',
        weapon: this.localState.weapon,
      });
      this.sfx.playMissionChime?.();
      this.effects?.spawnSparks?.(sp.x, sp.y + 1.1, sp.z, 14);
      this.onToast?.('✨ Welcome to Club Meridian VIP Lounge! Bar • Velvet Sofa • DJ Deck • Wardrobe Mirror');
      this.lastHudEmit = 0;
      return;
    }

    if (action.id === 'exit') {
      const ex = MALIBU_VIP_CONFIG.exitReturn;
      this.localState.x = ex.x;
      this.localState.y = ex.y;
      this.localState.z = ex.z;
      this.localState.vy = 0;
      this.localState.onGround = true;
      this.localState.yaw = ex.yaw;
      this.inMalibuVip = false;
      this.localRig.group.position.set(ex.x, ex.y, ex.z);
      this.localRig.group.rotation.y = ex.yaw;
      this.socket.emit('player:move', {
        x: ex.x,
        y: ex.y,
        z: ex.z,
        yaw: ex.yaw,
        anim: 'idle',
        weapon: this.localState.weapon,
      });
      this.sfx.playPackagePickup?.();
      this.onToast?.('🚪 Exited Meridian VIP Lounge — Ocean Drive');
      this.lastHudEmit = 0;
      return;
    }

    if (action.id === 'bar') {
      this.socket.emit('vip:refresh', { kind: 'bar' }, (res) => {
        if (res?.ok) {
          this.colaBuffSec = Math.max(this.colaBuffSec || 0, 25);
          this.sfx.playMissionChime?.();
          this.effects?.spawnSparks?.(this.localState.x, this.localState.y + 1.2, this.localState.z, 10);
          const costTag = res.cost > 0 ? ` (-$${res.cost})` : ' (VIP Owner Free)';
          this.onToast?.(`🍸 Solmar Sunset Mocktail! Full 100 HP + 25s Speed Boost${costTag}`);
          this.lastHudEmit = 0;
        } else {
          this.onToast?.(res?.error || 'Need $75 for a VIP Tropical Mocktail.');
        }
      });
      return;
    }

    if (action.id === 'sofa') {
      this.socket.emit('vip:refresh', { kind: 'sofa' }, (res) => {
        if (res?.ok) {
          this.sfx.playMissionChime?.();
          this.effects?.spawnSparks?.(this.localState.x, this.localState.y + 1.1, this.localState.z, 12);
          this.onToast?.('🛋️ Relaxed in the Meridian VIP Booth — 100 HP & 50+ Armor Restored!');
          this.lastHudEmit = 0;
        }
      });
      return;
    }

    if (action.id === 'jukebox') {
      this.onCycleRadio?.();
      this.malibuVip?.triggerStrobeBoost?.(5.0);
      this.sfx.playPackagePickup?.();
      this.onToast?.('🎧 Meridian DJ Synthwave Deck — Track Switched & Disco Strobe Boost!');
      return;
    }

    if (action.id === 'mirror') {
      this.exitPointerLock();
      this.onOpenShop?.();
      return;
    }
  }

  _toggleVehicle() {
    if (!this.localState.alive || this.vehicleToggleBusy) return;
    if (this.towingVehicleId) this._releaseTowRope(false);
    this.sniperScopeToggle = false;
    this.playerSirenOn = false;
    this._playerSirenTimer = 0;

    // Enter an Off-Road Street Race Kiosk -> Teleports player & car cleanly to the separate Starting Grid!
    if (this.nearStreetRace && !this.activeStreetRace && !this.nearPayphone) {
      this._startStreetRace(this.nearStreetRace);
      return;
    }

    // Answer ringing The Operator Payphone when standing beside a booth on foot!
    if (!this.localState.vehicleId && this.nearPayphone) {
      this._startPayphoneContract(this.nearPayphone);
      return;
    }

    // Enter 3D Gulf Outfitters Weapon Storefront when standing beside one on foot!
    if (!this.localState.vehicleId && this.nearAmmuNation && !this.nearPayphone) {
      this.exitPointerLock();
      this.onOpenShop?.();
      this.onToast?.(`🔫 Welcome to ${this.nearAmmuNation.name}!`);
      return;
    }

    // Enter or interact inside the 3D Club Meridian VIP Penthouse Lounge!
    if (!this.localState.vehicleId && this.nearVipAction && !this.nearPayphone) {
      this._handleMalibuVipAction(this.nearVipAction);
      return;
    }

    // Enter 1986 Neon Casino when standing at a Casino Entrance on foot!
    if (!this.localState.vehicleId && this.nearCasino && !this.nearPayphone) {
      this.exitPointerLock();
      this.onOpenCasino?.(this.nearCasino);
      return;
    }

    // Grab a quick meal & Full HP refill at Well Stacked Pizza / Palmetto Beach Snack Bar!
    if (!this.localState.vehicleId && this.nearHealKiosk) {
      const kiosk = this.nearHealKiosk;
      this.socket.emit('shop:buy', { itemId: 'medkit' }, (res) => {
        if (res?.ok) {
          this.sfx.playHeal?.();
          this.effects?.spawnFloatingText?.(this.localState.x, 2.2, this.localState.z, '+100 HP 🍕', '#4ade80');
          this.onToast?.(`🍕 ${kiosk.name}: Full 100 HP restored! (-$${res.item?.cost ?? 360})`);
        } else {
          this.onToast?.(res?.error || `${kiosk.name}: Already at full health or need $360.`);
        }
      });
      return;
    }

    if (this.localState.vehicleId) {
      const prevVehicle = this.vehicles.get(this.localState.vehicleId);
      const isBoatExit = isBoatModel(prevVehicle?.meta?.model);
      const exitSpeed = this.carState.speed;
      const isBailout =
        !isBoatExit &&
        !isAircraftModel(prevVehicle?.meta?.model) &&
        Math.abs(exitSpeed) > 16;
      const bailYaw = this.carState.yaw;
      const savedBoatX = this.carState.x;
      const savedBoatZ = this.carState.z;
      const savedBoatYaw = this.carState.yaw;
      const isHeliExit = isAircraftModel(prevVehicle?.meta?.model);
      let heliLandY = 0;
      let heliRestY = 0; // where an abandoned aircraft ends up
      let heliParachuteBail = false;
      if (isHeliExit) {
        const groundY = this._getTerrainY(this.carState.x, this.carState.z);
        const rooftopY = Math.max(groundY, this._getRooftopHeightAt(this.carState.x, this.carState.z, this.carState.y));
        const agl = Math.max(0, this.carState.y - rooftopY);
        heliRestY = groundY;
        const onSafeSurface = rooftopY > 0 || isPointOnLand(this.carState.x, this.carState.z, 0.5);
        if (agl > 2.8) {
          // Mid-air Heron Bailout -> Deploy 3D 1986 Neon Parachute!
          heliParachuteBail = true;
          heliLandY = this.carState.y;
        } else if (!onSafeSurface) {
          // Low over water -> allow clean splash exit into swimming!
          heliParachuteBail = false;
          heliLandY = 0;
        } else {
          // Smooth rooftop or ground landing — NEVER snap through building floor to y = 0!
          heliLandY = rooftopY;
          this.carState.y = rooftopY;
          this.carState.vy = 0;
          prevVehicle.current.y = rooftopY;
          prevVehicle.rig.group.position.y = rooftopY;
        }
        this.heliRotorSpin = 0;
        if (this.heliLandingRing) this.heliLandingRing.group.visible = false;
        this.sfx.stopHelicopterAudio?.();
      }
      if (this._isLocalOnlyVehicle(this.localState.vehicleId)) {
        const exitYaw = this.carState.yaw;
        const exitRawX = this.carState.x - Math.cos(exitYaw) * (isHeliExit ? 2.8 : 2.6);
        const exitRawZ = this.carState.z + Math.sin(exitYaw) * (isHeliExit ? 2.8 : 2.6);
        const safeExit = isBoatExit
          ? this._computeBoatExitPosition(savedBoatX, savedBoatZ, savedBoatYaw)
          : isHeliExit
            ? {
                ...this._resolveHelicopterCollision(exitRawX, exitRawZ, heliLandY, 0.65),
                y: heliLandY,
                swimming: !heliParachuteBail && heliLandY <= 0.1 && !isPointOnLand(exitRawX, exitRawZ, 0.25),
              }
            : { ...this.collision.resolvePlayerCircle(exitRawX, exitRawZ, 0.6), y: 0, swimming: false };
        if (prevVehicle) {
          prevVehicle.meta.driverId = null;
          prevVehicle.current.speed = isBailout ? exitSpeed : 0;
          prevVehicle.target.x = prevVehicle.current.x;
          prevVehicle.target.z = prevVehicle.current.z;
          prevVehicle.target.yaw = prevVehicle.current.yaw;
          prevVehicle.target.speed = 0;
          prevVehicle.target.drifting = false;
          prevVehicle.target.nitro = false;
          const settledHeliY = !isHeliExit ? 0 : heliParachuteBail ? heliRestY : heliLandY;
          prevVehicle.current.y = settledHeliY;
          prevVehicle.rig.group.position.y = settledHeliY;
          prevVehicle.rig.group.rotation.x = 0;
          prevVehicle.rig.group.rotation.z = 0;
          if (isBailout) {
            prevVehicle.coastVelX = Math.sin(bailYaw) * exitSpeed;
            prevVehicle.coastVelZ = Math.cos(bailYaw) * exitSpeed;
            prevVehicle.coastTimer = 1.8;
          }
        }
        this.localState.vehicleId = null;
        this.localState.x = safeExit.x;
        this.localState.y = safeExit.y;
        this.localState.z = safeExit.z;
        this.localState.vy = heliParachuteBail ? -2.0 : isBailout ? 3.2 : 0;
        this.localState.onGround = !isBailout && !heliParachuteBail;
        this.localState.swimming = Boolean(safeExit.swimming);
        this.localState.anim = safeExit.swimming ? 'swim' : heliParachuteBail ? 'jump' : 'idle';
        this.localRig.group.visible = true;
        this.localRig.group.position.set(safeExit.x, safeExit.y, safeExit.z);
        this.carState.id = null;
        this.carState.y = 0;
        this.carState.vy = 0;
        this.carState.airTime = 0;
        this.carState.stuntActive = false;
        this.carState.wasOnRamp = false;
        this.carState.lastRampName = null;
        this.carState.speed = 0;
        this.carState.nitroActive = false;
        this.wasNitroActive = false;
        this.wheeliePitch = 0;
        if (heliParachuteBail) {
          this._setParachuteActive(true, true);
          this.onToast?.('🪂 Parachute Deployed! Steer with [WASD] to glide safely!');
        } else if (isBailout) {
          this.sfx.playBailoutRoll?.();
          this.cameraDirector?.addTrauma?.(0.32);
          this.onToast?.('🤸 Bailed out at high speed!');
        } else {
          this.sfx.playCarDoor();
        }
        this.sfx.stopEngine();
        this.sfx.stopHelicopterAudio?.();
        this.lastHudEmit = 0;
        return;
      }

      this.vehicleToggleBusy = true;
      this.socket.emit('vehicle:exit', {}, (res) => {
        this.vehicleToggleBusy = false;
        if (res?.ok && res.player) {
          if (prevVehicle) {
            const settledY = !isHeliExit ? 0 : heliParachuteBail ? heliRestY : heliLandY;
            prevVehicle.current.y = settledY;
            prevVehicle.rig.group.position.y = settledY;
            prevVehicle.rig.group.rotation.x = 0;
            prevVehicle.rig.group.rotation.z = 0;
            if (isBailout) {
              prevVehicle.coastVelX = Math.sin(bailYaw) * exitSpeed;
              prevVehicle.coastVelZ = Math.cos(bailYaw) * exitSpeed;
              prevVehicle.coastTimer = 1.8;
            }
          }
          const boatExit = isBoatExit
            ? this._computeBoatExitPosition(savedBoatX, savedBoatZ, savedBoatYaw)
            : null;
          this.localState.vehicleId = null;
          this.localSeatRole = null;
          this.localState.x = boatExit ? boatExit.x : res.player.x;
          this.localState.y = boatExit ? boatExit.y : isHeliExit ? heliLandY : 0;
          this.localState.z = boatExit ? boatExit.z : res.player.z;
          this.localState.vy = heliParachuteBail ? -2.0 : isBailout ? 3.2 : 0;
          this.localState.onGround = !isBailout && !heliParachuteBail;
          this.localState.swimming = Boolean(boatExit?.swimming);
          this.localState.anim = boatExit?.swimming ? 'swim' : heliParachuteBail ? 'jump' : 'idle';
          this.localRig.group.visible = true;
          this.localRig.group.position.set(this.localState.x, this.localState.y, this.localState.z);
          if (boatExit || isHeliExit) {
            this.socket.emit('player:move', {
              x: Number(this.localState.x.toFixed(3)),
              y: Number(this.localState.y.toFixed(3)),
              z: Number(this.localState.z.toFixed(3)),
              yaw: Number(this.localState.yaw.toFixed(3)),
              anim: this.localState.anim,
              weapon: this.localState.weapon,
            });
          }
          this.carState.id = null;
          this.carState.y = 0;
          this.carState.vy = 0;
          this.carState.airTime = 0;
          this.carState.stuntActive = false;
          this.carState.wasOnRamp = false;
          this.carState.lastRampName = null;
          this.carState.speed = 0;
          this.carState.nitroActive = false;
          this.wasNitroActive = false;
          this.wheeliePitch = 0;
          if (heliParachuteBail) {
            this._setParachuteActive(true, true);
            this.onToast?.('🪂 Parachute Deployed! Steer with [WASD] to glide safely!');
          } else if (isBailout) {
            this.sfx.playBailoutRoll?.();
            this.cameraDirector?.addTrauma?.(0.32);
            this.onToast?.('🤸 Bailed out at high speed!');
          } else {
            this.sfx.playCarDoor();
          }
          this.sfx.stopEngine();
          this.sfx.stopHelicopterAudio?.();
        }
      });
      return;
    }

    const nearest = this._findNearestEnterableVehicle();
    if (nearest) {
      if (this._isLocalOnlyVehicle(nearest.meta.id)) {
        if (isBoatModel(nearest.meta.model)) {
          const waterSafe = this.collision.resolveBoatCircle(nearest.current.x, nearest.current.z, 2.6);
          nearest.current.x = waterSafe.x;
          nearest.current.z = waterSafe.z;
          nearest.rig.group.position.set(waterSafe.x, 0, waterSafe.z);
        }
        this._enterLocalOnlyVehicle(nearest);
        return;
      }

      this.vehicleToggleBusy = true;
      const asPassenger = Boolean(nearest.meta.driverId && nearest.meta.driverId !== this.selfId);
      this.socket.emit('vehicle:enter', { vehicleId: nearest.meta.id, asPassenger }, (res) => {
        this.vehicleToggleBusy = false;
        if (res?.ok && res.vehicle) {
          const isBoatEnter = isBoatModel(res.vehicle.model);
          const isPlaneEnter = isPlaneModel(res.vehicle.model);
          const isHeliEnter = isHeliModel(res.vehicle.model);
          const startPos = isBoatEnter
            ? this.collision.resolveBoatCircle(res.vehicle.x, res.vehicle.z, 2.6)
            : { x: res.vehicle.x, z: res.vehicle.z };
          this.localState.vehicleId = res.vehicle.id;
          this.localSeatRole = res.role === 'passenger' ? 'passenger' : 'driver';
          this.localState.swimming = false;
          this.localRig.group.visible = false;
          const enteredEntry = this.vehicles.get(res.vehicle.id);
          if (this.localSeatRole === 'driver') {
            enteredEntry?.rig?.setHeadlights?.(this.headlightsOn);
          }
          this.carState.id = res.vehicle.id;
          this.carState.x = startPos.x;
          this.carState.y = isBoatEnter ? 0 : res.vehicle.y || 0;
          this.carState.z = startPos.z;
          this.carState.vy = 0;
          this.carState.yaw = res.vehicle.yaw;
          this.carState.speed = 0;
          this.carState.vx = 0;
          this.carState.vz = 0;
          this.carState.steer = 0;
          this.carState.drifting = false;
          this.carState.nitroActive = false;
          this.carState.airTime = 0;
          this.carState.stuntActive = false;
          this.carState.wasOnRamp = false;
          this.carState.lastRampName = null;
          this.wasNitroActive = false;
          this.wheeliePitch = 0;
          this._planePitch = 0;
          this._planeStall = false;
          this.camYaw = res.vehicle.yaw + Math.PI;
          this.sfx.playCarDoor();
          if (this.localSeatRole === 'passenger') {
            this.onToast?.(`🤝 Riding Passenger in ${res.vehicle.name}! [Click] Drive-By · [U] Hijack Wheel · [F] Exit`);
          } else if (res.stolenHeat > 0) {
            this.localWantedStars = Math.max(this.localWantedStars, res.stolenHeat);
            this.onToast?.(
              res.stolenHeat >= 2
                ? `🚨 MILITARY VEHICLE STOLEN (${res.vehicle.name})! +${res.stolenHeat} Wanted Stars!`
                : `🚨 SPD VEHICLE STOLEN (${res.vehicle.name})! +1 Wanted Star!`
            );
          } else if (isPlaneEnter) {
            this.onToast?.(
              res.vehicle.model === 'dodo'
                ? '✈️ SOLMAR PUFFIN PROP PLANE: Build 94+ KM/H on runway [W], then [Space] Pitch Up! Land runway only!'
                : '✈️ PELICAN SEAPLANE: Build 80+ KM/H on runway [W], then [Space] Pitch Up! Watch for STALL!'
            );
          } else if (isHeliEnter) {
            this.heliRotorSpin = 0.25;
            this._setParachuteActive(false);
            this.onToast?.(
              res.vehicle.model === 'hunter'
                ? '🚁 KESTREL GUNSHIP: Rockets & 30mm cannon [Click]! [Space] Climb · [Shift] Land · [F] Parachute'
                : '🚁 Heron (Hard Flight): Counter wind & torque! [Space] Climb · [Shift] Land · [F] Parachute'
            );
          } else if (isBoatEnter) {
            this.onToast?.('🚤 Marlin Speedboat: Cruise freely across Solmar Bay & Eastern Sea!');
          } else if (res.vehicle.model === 'taxi') {
            this.onToast?.('🚕 Bluebird Cab: Press [G] anytime to start Taxi Driver Fares!');
          }
        }
      });
      return;
    }

    // Carjack ANY passing traffic car!
    const nearTraffic = this.traffic?.findNearestHijackableTrafficCar?.(
      this.localState.x,
      this.localState.z,
      4.8
    );
    if (!nearTraffic) return;
    const stolen = this.traffic?.hijackTrafficCar?.(nearTraffic.id);
    if (!stolen) return;

    const hijackId = `hijack-${Date.now()}`;
    const stolenName = stolen.name || nearTraffic.name || 'Traffic Car';
    this._spawnLocalVehicle(
      {
        id: hijackId,
        model: stolen.model || nearTraffic.model || 'oceanic',
        name: stolenName,
        color: stolen.color || nearTraffic.color || '#facc15',
        neon: stolen.neon || nearTraffic.neon || '#00f0ff',
        x: stolen.x ?? nearTraffic.x ?? this.localState.x,
        z: stolen.z ?? nearTraffic.z ?? this.localState.z,
        yaw: stolen.yaw ?? nearTraffic.yaw ?? this.localState.yaw,
        hp: stolen.hp ?? 100,
        maxHp: stolen.maxHp ?? 100,
      },
      true
    );
    if (stolen.driverHostile) {
      this.effects?.spawnFloatingText?.(
        stolen.x ?? nearTraffic.x ?? this.localState.x,
        2.35,
        stolen.z ?? nearTraffic.z ?? this.localState.z,
        'HEY! MY CAR!',
        '#ff2a4d'
      );
      this.onToast?.('👊 Angry driver is fighting back!');
    } else {
      this.onToast?.(`Carjacked ${stolenName}!`);
    }
    this._reportCrime(1);
  }

  _tryDriveByOrTankFire() {
    if (!this.localState.alive || !this.localState.vehicleId) return;
    const entry = this.vehicles.get(this.localState.vehicleId);
    if (!entry) return;

    const now = performance.now();
    const isTank = entry.meta.model === 'rhino';
    const isHeli = isHeliModel(entry.meta.model);
    const aimDir = new THREE.Vector3();
    this.camera.getWorldDirection(aimDir).normalize();
    const camPos = this.camera.position.clone();

    if (isHeli) {
      if (now - this.lastShotTime < 130) return;
      this.lastShotTime = now;
      this._heliShotCount += 1;
      const isHunter = entry.meta.model === 'hunter';
      const isMilitaryChopper =
        isHunter ||
        entry.meta.id === 'heli-4' ||
        entry.meta.id === 'heli-6' ||
        String(entry.meta.name || '').toLowerCase().includes('military') ||
        String(entry.meta.name || '').toLowerCase().includes('naval');
      const fireRocket = isMilitaryChopper && this._heliShotCount % (isHunter ? 3 : 5) === 0;
      const sideSign = this._heliShotCount % 2 === 0 ? 1 : -1;
      const fwdX = Math.sin(this.carState.yaw);
      const fwdZ = Math.cos(this.carState.yaw);
      const rightX = Math.cos(this.carState.yaw);
      const rightZ = -Math.sin(this.carState.yaw);
      const muzzle = new THREE.Vector3(
        this.carState.x + fwdX * 2.1 + rightX * (sideSign * 0.95),
        this.carState.y + 0.65,
        this.carState.z + fwdZ * 2.1 + rightZ * (sideSign * 0.95)
      );
      const range = 135;
      const wallD = Math.min(range, this.collision.raycastBuildings(camPos, aimDir, range));
      const hitPoint = camPos.clone().addScaledVector(aimDir, wallD);
      this.effects?.spawnTracer?.(muzzle, hitPoint, fireRocket ? 'rpg' : 'smg');
      this.sfx.playShot(fireRocket ? 'rpg' : 'smg');
      this.cameraDirector?.addShake(fireRocket ? 0.25 : 0.06);

      const dmg = fireRocket ? 110 : 22;
      const barrelShot = this.world?.hitExplosiveBarrelByRay?.(camPos, aimDir, wallD);
      if (barrelShot) this._detonateExplosiveBarrel(barrelShot.x, barrelShot.z);
      this._tryHitVcpdHelicopter(camPos, aimDir, range, dmg);
      const tcShot = this.traffic?.hitTrafficCarByShot?.(camPos, aimDir, wallD, dmg);
      if (tcShot?.exploded) {
        const ex = typeof tcShot.exploded === 'object' ? tcShot.exploded : hitPoint;
        this.effects?.spawnExplosion?.(ex.x, 0.85, ex.z);
        this.sfx.playExplosion();
        this._reportCrime(2);
      }
      if (fireRocket) {
        this.effects?.spawnExplosion?.(hitPoint.x, Math.max(0.5, hitPoint.y), hitPoint.z);
        this.sfx.playExplosion();
        for (const g of this.missionGuards.values()) {
          if (g.alive && Math.hypot(g.rig.group.position.x - hitPoint.x, g.rig.group.position.z - hitPoint.z) <= 11) {
            this._damageMissionGuard(g, 110, g.rig.group.position.x, 1.2, g.rig.group.position.z);
          }
        }
        for (const t of this.missionTargets.values()) {
          if (t.alive && Math.hypot(t.x - hitPoint.x, t.z - hitPoint.z) <= 12) {
            this._damageMissionTarget(t, 115, t.x, 1.0, t.z);
          }
        }
        if ((this.sideJob?.kind === 'vigilante' || this.sideJob?.kind === 'hit') && this.sideJob.target?.alive) {
          const vt = this.sideJob.target;
          if (Math.hypot(vt.x - hitPoint.x, vt.z - hitPoint.z) <= 11) {
            this._damageVigilanteTarget(110, vt.x, 1.2, vt.z);
          }
        }
      } else {
        for (const g of this.missionGuards.values()) {
          if (!g.alive) continue;
          const pos = g.rig.group.position;
          const toG = new THREE.Vector3(pos.x - camPos.x, 1.05 - camPos.y, pos.z - camPos.z);
          const proj = toG.dot(aimDir);
          if (proj > 1 && proj < wallD) {
            const cp = camPos.clone().addScaledVector(aimDir, proj);
            if (Math.hypot(cp.x - pos.x, cp.z - pos.z) <= 1.5 && Math.abs(cp.y - 1.05) <= 1.6) {
              this._damageMissionGuard(g, dmg, pos.x, 1.2, pos.z);
              break;
            }
          }
        }
      }
      return;
    }

    if (isTank) {
      if (now - this.lastTankShotTime < 1000) return;
      this.lastTankShotTime = now;

      const tankFwdX = Math.sin(this.carState.yaw);
      const tankFwdZ = Math.cos(this.carState.yaw);
      const muzzle = new THREE.Vector3(
        this.carState.x + tankFwdX * 2.4,
        this.carState.y + 1.85,
        this.carState.z + tankFwdZ * 2.4
      );
      const maxRange = 38;
      let hitDist = Math.min(maxRange, this.collision.raycastBuildings(muzzle, aimDir, maxRange));

      const pedHit = this.traffic?.hitPedestriansByShot?.(muzzle, aimDir, hitDist, 200);
      if (pedHit?.hit && pedHit.point) {
        const dPed = Math.hypot(
          pedHit.point.x - muzzle.x,
          pedHit.point.y - muzzle.y,
          pedHit.point.z - muzzle.z
        );
        if (dPed < hitDist) hitDist = dPed;
      }
      const tcHit = this.traffic?.hitTrafficCarByShot?.(muzzle, aimDir, hitDist, 250);
      if (tcHit?.hit && tcHit.point) {
        const dTc = Math.hypot(
          tcHit.point.x - muzzle.x,
          tcHit.point.y - muzzle.y,
          tcHit.point.z - muzzle.z
        );
        if (dTc < hitDist) hitDist = dTc;
      }

      const hitPoint = muzzle.clone().addScaledVector(aimDir, hitDist);
      this.effects?.spawnTracer?.(muzzle, hitPoint, 'pistol');
      this.sfx.playTankCannon();
      if (this.effects?.spawnExplosion) {
        this.effects.spawnExplosion(hitPoint.x, Math.max(0.5, hitPoint.y), hitPoint.z);
      } else {
        this.effects?.spawnWallSparks?.(hitPoint.x, Math.max(0.5, hitPoint.y), hitPoint.z);
      }
      this.sfx.playExplosion();
      this.cameraDirector?.addShake(0.68);
      this.traffic?.notifyPanic?.(hitPoint.x, hitPoint.z, 36);

      const blastRes = this.traffic?.triggerBigBang?.(hitPoint.x, hitPoint.z, 12);
      const blastList = Array.isArray(blastRes)
        ? blastRes
        : Array.isArray(blastRes?.exploded)
          ? blastRes.exploded
          : [];
      for (let i = 0; i < blastList.length; i++) {
        const ex = blastList[i];
        if (this.effects?.spawnExplosion) {
          this.effects.spawnExplosion(ex.x, 0.85, ex.z);
        } else {
          this.effects?.spawnWallSparks?.(ex.x, 0.85, ex.z);
        }
      }

      // Splash damage mission guards within 12m
      for (const g of this.missionGuards.values()) {
        if (!g.alive) continue;
        const pos = g.rig.group.position;
        if (Math.hypot(pos.x - hitPoint.x, pos.z - hitPoint.z) <= 12) {
          this._damageMissionGuard(g, g.isBoss ? 140 : 250, pos.x, 1.3, pos.z, 'OBLITERATED!');
        }
      }

      // Splash damage mission target vehicles (convoy / supply trucks) within 13m
      for (const t of this.missionTargets.values()) {
        if (!t.alive) continue;
        if (Math.hypot(t.x - hitPoint.x, t.z - hitPoint.z) <= 13) {
          this._damageMissionTarget(t, 160, t.x, 1.1, t.z);
        }
      }

      // Splash damage active Vigilante or The Operator Contract target within 12m (never self-damages tank!)
      if ((this.sideJob?.kind === 'vigilante' || this.sideJob?.kind === 'hit') && this.sideJob.target?.alive) {
        const vt = this.sideJob.target;
        if (Math.hypot(vt.x - hitPoint.x, vt.z - hitPoint.z) <= 12) {
          this._damageVigilanteTarget(200, vt.x, 1.2, vt.z);
        }
      }

      // Splash damage nearest SPD unit within 12m (use RPG splash so tank cannon is devastating!)
      const splashPoliceIds = [];
      for (const [copId, cop] of this.policeUnits.entries()) {
        if (!cop.meta.alive) continue;
        if (Math.hypot(cop.current.x - hitPoint.x, cop.current.z - hitPoint.z) <= 12) {
          splashPoliceIds.push(copId);
        }
      }
      if (splashPoliceIds.length > 0) {
        this.socket.emit('combat:fire', {
          weapon: 'rpg',
          origin: { x: muzzle.x, y: muzzle.y, z: muzzle.z },
          hitPoint: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
          targetId: null,
          policeTargetId: splashPoliceIds[0],
          splashPoliceIds: splashPoliceIds.slice(1),
          vehicleTargetId: null,
        });
        this.onHitmarker?.(true);
      }

      this._reportCrime(2);
      return;
    }

    // Drive-By Shooting from Car / Bike / Boat: STRICTLY requires owning Colt .45 or MAC-10 SMG & consumes REAL ammo!
    const hasInfinite = Boolean(this.cheats.nutterTools);
    const ownsSmg = hasInfinite || this.ownedWeapons?.has('smg');
    const ownsPistol = hasInfinite || this.ownedWeapons?.has('pistol');
    let driveWeapon = null;
    if (this.localState.weapon === 'pistol' && ownsPistol) driveWeapon = 'pistol';
    else if (this.localState.weapon === 'smg' && ownsSmg) driveWeapon = 'smg';
    else if (ownsSmg) driveWeapon = 'smg';
    else if (ownsPistol) driveWeapon = 'pistol';

    if (!driveWeapon) {
      if (now - this._lastDriveByNoGunAt > 2600) {
        this._lastDriveByNoGunAt = now;
        this.sfx.playSwitchClick?.();
        this.onToast?.('🔒 Buy Harbor .45 or Rattler SMG at GULF OUTFITTERS [B] to shoot from vehicles!');
      }
      return;
    }

    const stats = WEAPON_STATS[driveWeapon];
    if (!stats) return;

    // Wait for ongoing reload to finish
    if (this.reloadingUntil > 0) {
      if (now < this.reloadingUntil) return;
      const rw = this._driveByReloadWeapon || driveWeapon;
      const rStats = WEAPON_STATS[rw];
      if (rStats && rStats.magSize > 0) {
        const curMag = this.ammo[rw] ?? 0;
        const need = Math.max(0, rStats.magSize - curMag);
        const take = Math.min(need, this.reserveAmmo[rw] ?? 0);
        this.ammo[rw] = curMag + take;
        this.reserveAmmo[rw] = Math.max(0, (this.reserveAmmo[rw] ?? 0) - take);
      }
      this.reloadingUntil = 0;
      this._driveByReloadWeapon = null;
    }

    const cooldown = hasInfinite ? stats.cooldownMs / 1.6 : stats.cooldownMs;
    if (now - this.lastDriveByShotTime < cooldown) return;

    // Real magazine + reserve ammo enforcement for drive-by shooting!
    if (!hasInfinite && stats.magSize > 0) {
      const curMag = this.ammo[driveWeapon] ?? 0;
      if (curMag <= 0) {
        const resAmmo = this.reserveAmmo[driveWeapon] ?? 0;
        if (resAmmo > 0) {
          this.reloadingUntil = now + stats.reloadMs;
          this._driveByReloadWeapon = driveWeapon;
          this.sfx.playReload?.();
          this.onToast?.(`🔄 Reloading ${stats.name}...`);
          this.lastHudEmit = 0;
        } else if (now - this._lastDriveByNoGunAt > 2600) {
          this._lastDriveByNoGunAt = now;
          this.sfx.playSwitchClick?.();
          this.onToast?.(`🔫 Out of ${stats.name} ammo! Buy ammo at GULF OUTFITTERS [B].`);
        }
        return;
      }
      this.ammo[driveWeapon] = Math.max(0, curMag - 1);
      if (this.ammo[driveWeapon] === 0 && (this.reserveAmmo[driveWeapon] ?? 0) > 0) {
        this.reloadingUntil = now + stats.reloadMs;
        this._driveByReloadWeapon = driveWeapon;
        this.sfx.playReload?.();
      }
      this.lastHudEmit = 0;
    }
    this.lastDriveByShotTime = now;

    const muzzleOrigin = new THREE.Vector3(
      this.carState.x + aimDir.x * 1.1,
      this.carState.y + 1.28,
      this.carState.z + aimDir.z * 1.1
    );

    const wallDist = this.collision.raycastBuildings(camPos, aimDir, stats.range + 6);
    let hitTargetId = null;
    let policeTargetId = null;
    let vehicleTargetId = null;
    let guardHit = null;
    let missionTargetHit = null;
    let bestHitT = wallDist;

    const checkRayHit = (tx, ty, tz, radius, heightTolerance) => {
      const toT = new THREE.Vector3(tx - camPos.x, ty - camPos.y, tz - camPos.z);
      const proj = toT.dot(aimDir);
      if (proj < 0.4 || proj > bestHitT) return null;
      const closestPt = camPos.clone().addScaledVector(aimDir, proj);
      const hErr = Math.hypot(closestPt.x - tx, closestPt.z - tz);
      const vErr = Math.abs(closestPt.y - ty);
      const distShooter = Math.hypot(tx - this.localState.x, tz - this.localState.z);
      if (hErr <= radius && vErr <= heightTolerance && distShooter <= stats.range) {
        return proj;
      }
      return null;
    };

    for (const [id, entry] of this.remotePlayers.entries()) {
      // Own passengers sit on the camera ray
      if (entry.meta.alive === false || entry.meta.vehicleId === this.localState.vehicleId) continue;
      const t = checkRayHit(entry.current.x, entry.current.y + 1.05, entry.current.z, 0.72, 1.15);
      if (t !== null) {
        bestHitT = t;
        hitTargetId = id;
      }
    }

    for (const [id, cop] of this.policeUnits.entries()) {
      if (!cop.meta.alive) continue;
      const isOfficer = cop.meta.kind === 'officer';
      const t = checkRayHit(
        cop.current.x,
        isOfficer ? 1.05 : 0.95,
        cop.current.z,
        isOfficer ? 0.9 : 2.1,
        isOfficer ? 1.2 : 1.4
      );
      if (t !== null) {
        bestHitT = t;
        policeTargetId = id;
        hitTargetId = null;
        guardHit = null;
        vehicleTargetId = null;
      }
    }

    for (const g of this.missionGuards.values()) {
      if (!g.alive) continue;
      const pos = g.rig.group.position;
      const t = checkRayHit(pos.x, 1.05, pos.z, 0.9, 1.2);
      if (t !== null) {
        bestHitT = t;
        guardHit = g;
        policeTargetId = null;
        hitTargetId = null;
        vehicleTargetId = null;
      }
    }

    let vigilanteHit = false;
    if ((this.sideJob?.kind === 'vigilante' || this.sideJob?.kind === 'hit') && this.sideJob.target?.alive) {
      const vt = this.sideJob.target;
      const t = checkRayHit(vt.x, 1.05, vt.z, 1.0, 1.25);
      if (t !== null) {
        bestHitT = t;
        vigilanteHit = true;
        guardHit = null;
        policeTargetId = null;
        hitTargetId = null;
        vehicleTargetId = null;
      }
    }

    for (const tVeh of this.missionTargets.values()) {
      if (!tVeh.alive) continue;
      const t = checkRayHit(tVeh.x, 0.95, tVeh.z, 2.35, 1.45);
      if (t !== null) {
        bestHitT = t;
        missionTargetHit = tVeh;
        guardHit = null;
        vigilanteHit = false;
        policeTargetId = null;
        hitTargetId = null;
        vehicleTargetId = null;
      }
    }

    for (const [vid, v] of this.vehicles.entries()) {
      if (vid === this.localState.vehicleId || (v.meta.hp ?? 100) <= 0) continue;
      const t = checkRayHit(v.current.x, 0.9, v.current.z, 2.05, 1.25);
      if (t !== null) {
        bestHitT = t;
        vehicleTargetId = vid;
        policeTargetId = null;
        guardHit = null;
        missionTargetHit = null;
        hitTargetId = null;
      }
    }

    const hitPoint = camPos.clone().addScaledVector(aimDir, Math.min(bestHitT, stats.range + 4));
    this.effects.spawnTracer(muzzleOrigin, hitPoint, driveWeapon);
    this.sfx.playShot(driveWeapon);
    this.cameraDirector?.addShake(0.08);
    this.traffic?.notifyPanic?.(muzzleOrigin.x, muzzleOrigin.z, 26);

    const moonRes = this.world?.hitSkyMoon?.(camPos, aimDir);
    if (moonRes?.hit) {
      this.sfx.playHitmarker();
      this.onToast?.(`🥚 CLASSIC arcade SECRET: Moon Size x${moonRes.scale}!`);
      this._unlockEasterEgg('egg-shoot-moon');
    }

    const clearRange = Math.min(stats.range, wallDist);
    const pedShot = this.traffic?.hitPedestriansByShot?.(camPos, aimDir, clearRange, stats.damage);
    if (pedShot?.hit) {
      this.sfx.playPedHit();
      this.onHitmarker?.(Boolean(pedShot.knockedOut || pedShot.killed));
      const sp = pedShot.point || pedShot.hitPos || hitPoint;
      if (this.effects?.spawnSparks) this.effects.spawnSparks(sp.x, sp.y ?? 1.0, sp.z);
      else this.effects?.spawnWallSparks?.(sp.x, sp.y ?? 1.0, sp.z);
      this._reportCrime(1);
    }

    const tcShot = this.traffic?.hitTrafficCarByShot?.(camPos, aimDir, clearRange, stats.damage);
    if (tcShot?.hit) {
      const sp = tcShot.point || tcShot.hitPos || hitPoint;
      this.sfx.playHitmarker();
      this.onHitmarker?.(Boolean(tcShot.exploded));
      if (this.effects?.spawnSparks) this.effects.spawnSparks(sp.x, sp.y ?? 0.9, sp.z);
      else this.effects?.spawnWallSparks?.(sp.x, sp.y ?? 0.9, sp.z);
      if (tcShot.exploded) {
        const ex = typeof tcShot.exploded === 'object' ? tcShot.exploded : sp;
        if (this.effects?.spawnExplosion) this.effects.spawnExplosion(ex.x, 0.85, ex.z);
        else this.effects?.spawnWallSparks?.(ex.x, 0.85, ex.z);
        this.sfx.playExplosion();
        this.cameraDirector?.addShake(0.55);
        this._reportCrime(2);
        if (tcShot.isSecuricar || ex.isSecuricar) {
          this.onToast?.('💰 SOLMAR VAULTLINE BREACHED! Grab the cash bundles on the road!');
          this._registerCombo('Vaultline Heist');
        }
      }
    }

    this._tryHitVcpdHelicopter(camPos, aimDir, stats.range, stats.damage);

    if (guardHit) {
      this._damageMissionGuard(guardHit, stats.damage, hitPoint.x, hitPoint.y, hitPoint.z);
    }
    if (missionTargetHit) {
      this._damageMissionTarget(missionTargetHit, stats.damage, hitPoint.x, hitPoint.y, hitPoint.z);
    }
    if (vigilanteHit) {
      this._damageVigilanteTarget(stats.damage, hitPoint.x, hitPoint.y, hitPoint.z);
    }

    if (policeTargetId || vehicleTargetId || hitTargetId) {
      this.socket.emit(
        'combat:fire',
        {
          weapon: driveWeapon,
          origin: { x: muzzleOrigin.x, y: muzzleOrigin.y, z: muzzleOrigin.z },
          hitPoint: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
          targetId: hitTargetId,
          policeTargetId,
          vehicleTargetId,
        },
        (res) => {
          if (res?.ok && res.hit) {
            this.sfx.playHitmarker();
            this.onHitmarker?.(Boolean(res.killed || res.vehicleHit?.destroyed));
          }
        }
      );
    }
  }

  _tryFire() {
    if (!this.localState.alive) return;
    if (this.stageState.aimed >= 0) { // the click takes a picture, see missionStages.js
      this.stageState.clicked = true;
      return;
    }
    if (this.localState.vehicleId) {
      this._tryDriveByOrTankFire();
      return;
    }

    const stats = WEAPON_STATS[this.localState.weapon];
    if (!stats) return;
    const now = performance.now();

    if (this.reloadingUntil > 0) {
      if (now < this.reloadingUntil) return;
      this._finishReload(stats);
      this.reloadingUntil = 0;
    }

    const effectiveCooldown = this.cheats.nutterTools ? stats.cooldownMs / 1.6 : stats.cooldownMs;
    if (now - this.lastShotTime < effectiveCooldown) return;

    if (stats.magSize > 0) {
      if (this.cheats.nutterTools) {
        this.ammo[stats.id] = stats.magSize;
      } else {
        if (this.ammo[stats.id] <= 0) {
          if ((this.reserveAmmo[stats.id] || 0) > 0) {
            this._startReload();
          } else {
            this.onToast?.(`🔫 ${stats.name}: Empty! Restock at GULF OUTFITTERS [B] or switch weapons.`);
          }
          return;
        }
        this.ammo[stats.id] -= 1;
        if (this.ammo[stats.id] <= 0 && (this.reserveAmmo[stats.id] || 0) > 0) {
          this.reloadingUntil = now + stats.reloadMs;
          this.sfx.playReload?.();
        }
      }
    }

    this.lastShotTime = now;

    const aimDir = new THREE.Vector3();
    this.camera.getWorldDirection(aimDir).normalize();
    this.localState.yaw = Math.atan2(aimDir.x, aimDir.z);
    this.localRig.group.rotation.y = this.localState.yaw;
    this.localRig.triggerAttack();

    const camPos = this.camera.position.clone();
    const isShotgun = stats.id === 'shotgun';
    const isRpg = stats.id === 'rpg';
    const maxRayRange = isRpg ? Math.min(75, stats.range) : stats.range + 6;
    const wallDist = this.collision.raycastBuildings(camPos, aimDir, maxRayRange);

    let hitTargetId = null;
    let policeTargetId = null;
    let vehicleTargetId = null;
    let guardHit = null;
    let missionTargetHit = null;
    let vigilanteHit = false;
    let bestHitT = wallDist;

    const checkRayHit = (tx, ty, tz, radius, heightTolerance, rayDir = aimDir, limitT = bestHitT) => {
      const toT = new THREE.Vector3(tx - camPos.x, ty - camPos.y, tz - camPos.z);
      const proj = toT.dot(rayDir);
      if (proj < 0.4 || proj > limitT) return null;
      const closestPt = camPos.clone().addScaledVector(rayDir, proj);
      const hErr = Math.hypot(closestPt.x - tx, closestPt.z - tz);
      const vErr = Math.abs(closestPt.y - ty);
      const distShooter = Math.hypot(tx - this.localState.x, tz - this.localState.z);
      if (hErr <= radius && vErr <= heightTolerance && distShooter <= (isRpg ? 75 : stats.range)) {
        return proj;
      }
      return null;
    };

    const hitRadiusBoost = isShotgun ? 0.55 : isRpg ? 0.45 : 0;

    // 1. Check Remote Players
    for (const [id, entry] of this.remotePlayers.entries()) {
      if (entry.meta.alive === false) continue;
      const t = checkRayHit(
        entry.current.x,
        entry.current.y + 1.05,
        entry.current.z,
        (stats.id === 'fists' ? 1.1 : 0.72) + hitRadiusBoost,
        1.15 + hitRadiusBoost * 0.4
      );
      if (t !== null) {
        bestHitT = t;
        hitTargetId = id;
        policeTargetId = null;
        guardHit = null;
        vigilanteHit = false;
        vehicleTargetId = null;
      }
    }

    // 2. Check SPD Police Units
    for (const [id, cop] of this.policeUnits.entries()) {
      if (!cop.meta.alive) continue;
      const isOfficer = cop.meta.kind === 'officer';
      const t = checkRayHit(
        cop.current.x,
        isOfficer ? 1.05 : 0.95,
        cop.current.z,
        (isOfficer ? 0.85 : 2.1) + hitRadiusBoost,
        isOfficer ? 1.15 : 1.4
      );
      if (t !== null) {
        bestHitT = t;
        policeTargetId = id;
        hitTargetId = null;
        guardHit = null;
        vigilanteHit = false;
        vehicleTargetId = null;
      }
    }

    // 3. Check Chapter 4 Syndicate Enforcers
    for (const g of this.missionGuards.values()) {
      if (!g.alive) continue;
      const pos = g.rig.group.position;
      const t = checkRayHit(pos.x, 1.05, pos.z, 0.85 + hitRadiusBoost, 1.15 + hitRadiusBoost * 0.4);
      if (t !== null) {
        bestHitT = t;
        guardHit = g;
        hitTargetId = null;
        policeTargetId = null;
        vigilanteHit = false;
        vehicleTargetId = null;
      }
    }

    // 3b. Check Active Vigilante or The Operator Contract Target
    if ((this.sideJob?.kind === 'vigilante' || this.sideJob?.kind === 'hit') && this.sideJob.target?.alive) {
      const vt = this.sideJob.target;
      const t = checkRayHit(vt.x, 1.05, vt.z, 0.95 + hitRadiusBoost, 1.2 + hitRadiusBoost * 0.4);
      if (t !== null) {
        bestHitT = t;
        vigilanteHit = true;
        guardHit = null;
        hitTargetId = null;
        policeTargetId = null;
        vehicleTargetId = null;
      }
    }

    // 3c. Check Destructible Mission Target Vehicles (Convoy & Supply Trucks)
    for (const tVeh of this.missionTargets.values()) {
      if (!tVeh.alive) continue;
      const t = checkRayHit(tVeh.x, 0.95, tVeh.z, 2.35 + hitRadiusBoost * 0.4, 1.45);
      if (t !== null) {
        bestHitT = t;
        missionTargetHit = tVeh;
        hitTargetId = null;
        policeTargetId = null;
        guardHit = null;
        vigilanteHit = false;
        vehicleTargetId = null;
      }
    }

    // 4. Check Vehicles (shootable chassis with HP, sparks & 0 HP wrecking!)
    for (const [vid, v] of this.vehicles.entries()) {
      if ((v.meta.hp ?? 100) <= 0) continue;
      const t = checkRayHit(v.current.x, (v.current.y || 0) + 0.9, v.current.z, 2.05, 1.25);
      if (t !== null) {
        bestHitT = t;
        vehicleTargetId = vid;
        hitTargetId = null;
        policeTargetId = null;
        guardHit = null;
        missionTargetHit = null;
        vigilanteHit = false;
      }
    }

    const muzzleOrigin = this.localRig.getMuzzleWorldPosition();

    // Only people have heads, and the height counts from their own feet (roofs, balconies)
    const headTarget = policeTargetId ? this.policeUnits.get(policeTargetId) : null;
    const feetY = hitTargetId
      ? this.remotePlayers.get(hitTargetId).current.y
      : headTarget?.meta.kind === 'officer'
        ? headTarget.current.y || 0
        : guardHit
          ? guardHit.rig.group.position.y
          : vigilanteHit
            ? this.sideJob.target.y || 0
            : null;
    const isHeadHit =
      stats.id !== 'fists' && feetY !== null && camPos.y + aimDir.y * bestHitT - feetY >= 1.38;

    // === CHROME SHOTGUN (5-pellet tight cone spread + heavy close-range blast!) ===
    if (isShotgun) {
      const hitPoint = camPos.clone().addScaledVector(aimDir, Math.min(bestHitT, stats.range + 2));
      this.sfx.playShotgun();
      this.traffic?.notifyPanic?.(muzzleOrigin.x, muzzleOrigin.z, 32);
      this.cameraDirector.addShake(0.34);
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - 0.03, -1.15, 1.02);

      // Build perpendicular basis vectors for the 5-pellet tight cone
      const worldUp = Math.abs(aimDir.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const rightVec = new THREE.Vector3().crossVectors(aimDir, worldUp).normalize();
      const upVec = new THREE.Vector3().crossVectors(rightVec, aimDir).normalize();
      const pelletOffsets = [
        [0, 0],
        [0.044, 0.022],
        [-0.044, 0.022],
        [0.028, -0.038],
        [-0.028, -0.038],
      ];

      let pedHitAny = false;
      let tcHitAny = false;
      const closeBoost = bestHitT < 12 ? 1.35 : 1.0;
      const pelletDmg = Math.round((stats.damage * closeBoost) / 2.2);

      for (let i = 0; i < pelletOffsets.length; i++) {
        const [ox, oy] = pelletOffsets[i];
        const pDir = aimDir
          .clone()
          .addScaledVector(rightVec, ox)
          .addScaledVector(upVec, oy)
          .normalize();
        const pWall = this.collision.raycastBuildings(camPos, pDir, stats.range + 2);
        const pDist = Math.min(i === 0 ? bestHitT : pWall, stats.range);
        const pEnd = camPos.clone().addScaledVector(pDir, pDist);
        this.effects.spawnTracer(muzzleOrigin, pEnd, 'pistol');

        const pedShot = this.traffic?.hitPedestriansByShot?.(camPos, pDir, Math.min(stats.range, pWall), pelletDmg);
        if (pedShot?.hit) {
          pedHitAny = true;
          const sp = pedShot.point || pedShot.hitPos || pEnd;
          if (this.effects?.spawnSparks) this.effects.spawnSparks(sp.x, sp.y ?? 1.0, sp.z);
          else this.effects?.spawnWallSparks?.(sp.x, sp.y ?? 1.0, sp.z);
        }

        const tcShot = this.traffic?.hitTrafficCarByShot?.(camPos, pDir, Math.min(stats.range, pWall), pelletDmg);
        if (tcShot?.hit) {
          tcHitAny = true;
          const sp = tcShot.point || tcShot.hitPos || pEnd;
          if (this.effects?.spawnSparks) this.effects.spawnSparks(sp.x, sp.y ?? 0.9, sp.z);
          else this.effects?.spawnWallSparks?.(sp.x, sp.y ?? 0.9, sp.z);
          if (tcShot.exploded) {
            const ex = typeof tcShot.exploded === 'object' ? tcShot.exploded : sp;
            if (this.effects?.spawnExplosion) this.effects.spawnExplosion(ex.x, 0.85, ex.z);
            else this.effects?.spawnWallSparks?.(ex.x, 0.85, ex.z);
            this.sfx.playExplosion();
            this.cameraDirector.addShake(0.55);
            this._reportCrime(2);
          }
        }
      }

      if (pedHitAny) {
        this.sfx.playPedHit();
        this.onHitmarker?.(true);
        this._reportCrime(1);
      }
      if (tcHitAny) {
        this.sfx.playHitmarker();
        this.onHitmarker?.(false);
      }

      const moonRes = this.world?.hitSkyMoon?.(camPos, aimDir);
      if (moonRes?.hit) {
        this.sfx.playHitmarker();
        this.onToast?.(`🥚 CLASSIC arcade SECRET: Moon Size x${moonRes.scale}!`);
        this._unlockEasterEgg('egg-shoot-moon');
      }

      const barrelShot = this.world?.hitExplosiveBarrelByRay?.(camPos, aimDir, Math.min(stats.range, wallDist));
      if (barrelShot) {
        this._detonateExplosiveBarrel(barrelShot.x, barrelShot.z);
      }

      const isHeadshotSg = isHeadHit;
      const guardDmg = Math.round(stats.damage * closeBoost * (isHeadshotSg ? 2 : 1));
      if (guardHit) {
        if (isHeadshotSg) {
          this.sfx.playHeadshot?.();
          this.effects?.spawnFloatingText?.(hitPoint.x, hitPoint.y + 0.85, hitPoint.z, '⚡ HEADSHOT! 2x', '#00f0ff');
        }
        this._damageMissionGuard(guardHit, guardDmg, hitPoint.x, hitPoint.y, hitPoint.z);
      }
      if (missionTargetHit) {
        this._damageMissionTarget(missionTargetHit, Math.round(stats.damage * closeBoost), hitPoint.x, hitPoint.y, hitPoint.z);
      }
      if (vigilanteHit) {
        if (isHeadshotSg) {
          this.sfx.playHeadshot?.();
          this.effects?.spawnFloatingText?.(hitPoint.x, hitPoint.y + 0.85, hitPoint.z, '⚡ HEADSHOT! 2x', '#00f0ff');
        }
        this._damageVigilanteTarget(guardDmg, hitPoint.x, hitPoint.y, hitPoint.z);
      }

      this.socket.emit(
        'combat:fire',
        {
          weapon: 'shotgun',
          origin: { x: muzzleOrigin.x, y: muzzleOrigin.y, z: muzzleOrigin.z },
          hitPoint: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
          targetId: hitTargetId,
          policeTargetId,
          vehicleTargetId,
        },
        (res) => {
          if (res?.ok && res.hit) {
            this.sfx.playHitmarker();
            this.onHitmarker?.(Boolean(res.killed || res.vehicleHit?.destroyed));
            this.effects.spawnFloatingText(
              hitPoint.x,
              hitPoint.y + 0.55,
              hitPoint.z,
              res.killed ? 'ELIMINATED!' : res.vehicleHit?.destroyed ? 'WRECKED!' : `-${stats.damage}`,
              res.killed || res.vehicleHit?.destroyed ? '#ff2a85' : '#ffd166'
            );
          }
        }
      );
      return;
    }

    // === RPG LAUNCHER (Fiery rocket tracer + massive 13m explosive blast & splash!) ===
    if (isRpg) {
      let rpgHitT = Math.min(bestHitT, 75);

      const pedHit = this.traffic?.hitPedestriansByShot?.(camPos, aimDir, rpgHitT, stats.damage);
      if (pedHit?.hit && (pedHit.point || pedHit.hitPos)) {
        const sp = pedHit.point || pedHit.hitPos;
        const dPed = Math.hypot(sp.x - camPos.x, (sp.y ?? 1) - camPos.y, sp.z - camPos.z);
        if (dPed < rpgHitT) rpgHitT = dPed;
      }
      const tcHit = this.traffic?.hitTrafficCarByShot?.(camPos, aimDir, rpgHitT, 250);
      if (tcHit?.hit && (tcHit.point || tcHit.hitPos)) {
        const sp = tcHit.point || tcHit.hitPos;
        const dTc = Math.hypot(sp.x - camPos.x, (sp.y ?? 1) - camPos.y, sp.z - camPos.z);
        if (dTc < rpgHitT) rpgHitT = dTc;
      }

      const impact = camPos.clone().addScaledVector(aimDir, rpgHitT);
      const hx = impact.x;
      const hy = Math.max(0.5, impact.y);
      const hz = impact.z;

      this.sfx.playRpgLaunch();

      // Thick fiery rocket tracer (3 tight parallel fiery lines + smoke trail puffs)
      const worldUp = Math.abs(aimDir.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const rightVec = new THREE.Vector3().crossVectors(aimDir, worldUp).normalize();
      const upVec = new THREE.Vector3().crossVectors(rightVec, aimDir).normalize();
      this.effects.spawnTracer(muzzleOrigin, impact, 'rpg');
      this.effects.spawnTracer(
        muzzleOrigin.clone().addScaledVector(rightVec, 0.08),
        impact.clone().addScaledVector(rightVec, 0.08),
        'rpg'
      );
      this.effects.spawnTracer(
        muzzleOrigin.clone().addScaledVector(upVec, 0.08),
        impact.clone().addScaledVector(upVec, 0.08),
        'rpg'
      );
      const trailSteps = Math.min(6, Math.max(2, Math.floor(rpgHitT / 10)));
      for (let s = 1; s <= trailSteps; s++) {
        const frac = s / (trailSteps + 1);
        const px = THREE.MathUtils.lerp(muzzleOrigin.x, hx, frac);
        const py = THREE.MathUtils.lerp(muzzleOrigin.y, hy, frac);
        const pz = THREE.MathUtils.lerp(muzzleOrigin.z, hz, frac);
        if (this.effects?.spawnFireSmoke) {
          this.effects.spawnFireSmoke(px, py, pz, s <= 2);
        } else {
          this.effects?.spawnDriftPuff?.(px, pz, '#ff7b29');
        }
      }

      // Massive RPG Detonation at (hx, hy, hz)
      if (this.effects?.spawnExplosion) {
        this.effects.spawnExplosion(hx, hy, hz);
      } else {
        this.effects?.spawnWallSparks?.(hx, hy, hz);
      }
      this.sfx.playExplosion();
      this.cameraDirector.addShake(0.82);
      this._applyExplosionDamageToPlayer(hx, hy, hz, 11.0, 88, 'RPG Blast');
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - 0.044, -1.15, 1.02);
      this.traffic?.notifyPanic?.(hx, hz, 44);

      const blastRes = this.traffic?.triggerBigBang?.(hx, hz, 13);
      const blastList = Array.isArray(blastRes)
        ? blastRes
        : Array.isArray(blastRes?.exploded)
          ? blastRes.exploded
          : [];
      for (let i = 0; i < blastList.length; i++) {
        const ex = blastList[i];
        if (this.effects?.spawnExplosion) this.effects.spawnExplosion(ex.x, 0.85, ex.z);
        else this.effects?.spawnWallSparks?.(ex.x, 0.85, ex.z);
      }

      // Splash damage (95) to nearby Mission Guards within 13m
      for (const g of this.missionGuards.values()) {
        if (!g.alive) continue;
        const pos = g.rig.group.position;
        if (Math.hypot(pos.x - hx, pos.z - hz) <= 13) {
          this._damageMissionGuard(g, 95, pos.x, 1.25, pos.z, 'OBLITERATED!');
        }
      }

      // Splash damage (140) to nearby Mission Target Vehicles within 13m
      for (const tVeh of this.missionTargets.values()) {
        if (!tVeh.alive) continue;
        if (Math.hypot(tVeh.x - hx, tVeh.z - hz) <= 13) {
          this._damageMissionTarget(tVeh, 140, tVeh.x, 1.0, tVeh.z);
        }
      }

      // Splash damage (95) to active Vigilante or The Operator target within 13m
      if ((this.sideJob?.kind === 'vigilante' || this.sideJob?.kind === 'hit') && this.sideJob.target?.alive) {
        const vt = this.sideJob.target;
        if (Math.hypot(vt.x - hx, vt.z - hz) <= 13) {
          this._damageVigilanteTarget(95, vt.x, 1.2, vt.z);
        }
      }

      // Splash damage (140) to hostile SPD Helicopter within 20m of RPG blast
      if (this.lastHelicopter?.alive) {
        const hDist = Math.hypot(
          this.lastHelicopter.x - hx,
          (this.lastHelicopter.y || 30) - hy,
          this.lastHelicopter.z - hz
        );
        if (hDist <= 20) {
          this._applyHelicopterDamage(140);
        }
      }

      // Splash damage (95) to nearby SPD Police units within 13m
      const splashPoliceIds = [];
      for (const [copId, cop] of this.policeUnits.entries()) {
        if (!cop.meta.alive) continue;
        if (Math.hypot(cop.current.x - hx, cop.current.z - hz) <= 13) {
          splashPoliceIds.push(copId);
        }
      }
      if (!policeTargetId && splashPoliceIds.length > 0) {
        policeTargetId = splashPoliceIds.shift();
      }
      // Nearby vehicle splash fallback if no direct vehicle hit
      if (!vehicleTargetId && !policeTargetId && !hitTargetId) {
        for (const [vid, v] of this.vehicles.entries()) {
          if ((v.meta.hp ?? 100) <= 0) continue;
          if (Math.hypot(v.current.x - hx, v.current.z - hz) <= 13) {
            vehicleTargetId = vid;
            break;
          }
        }
      }

      this._reportCrime(2);

      this.socket.emit(
        'combat:fire',
        {
          weapon: 'rpg',
          origin: { x: muzzleOrigin.x, y: muzzleOrigin.y, z: muzzleOrigin.z },
          hitPoint: { x: hx, y: hy, z: hz },
          targetId: hitTargetId,
          policeTargetId,
          splashPoliceIds,
          vehicleTargetId,
        },
        (res) => {
          if (res?.ok && res.hit) {
            this.sfx.playHitmarker();
            this.onHitmarker?.(Boolean(res.killed || res.vehicleHit?.destroyed));
            this.effects.spawnFloatingText(
              hx,
              hy + 0.9,
              hz,
              res.killed ? 'BOOM!' : res.vehicleHit?.destroyed ? 'WRECKED!' : '-95',
              '#ff2a85'
            );
          }
        }
      );
      return;
    }

    const hitPoint = camPos.clone().addScaledVector(aimDir, Math.min(bestHitT, stats.range + 4));

    this.effects.spawnTracer(muzzleOrigin, hitPoint, stats.id);
    this.sfx.playShot(stats.id);
    if (stats.id === 'fists') {
      // Dedicated close-quarters 1986 Solmar street-brawl fist hit detection on ALL nearby pedestrians & drivers!
      const meleeHit = this.traffic?.hitPedestriansByMelee?.(
        this.localState.x,
        this.localState.y,
        this.localState.z,
        Math.sin(this.localState.yaw),
        Math.cos(this.localState.yaw),
        3.3,
        stats.damage
      );
      if (meleeHit?.hit) {
        this.sfx.playPedHit?.();
        this.onHitmarker?.(Boolean(meleeHit.knockedOut));
        this.cameraDirector.addShake(0.16);
        const mp = meleeHit.point || hitPoint;
        this.effects?.spawnWallSparks?.(mp.x, mp.y ?? 1.2, mp.z);
        this.effects?.spawnFloatingText?.(
          mp.x,
          (mp.y ?? 1.2) + 0.55,
          mp.z,
          meleeHit.knockedOut ? '👊 KO!' : `-${stats.damage}`,
          meleeHit.knockedOut ? '#ff2a85' : '#ffd84d'
        );
        if (meleeHit.knockedOut) {
          this._reportCrime(1);
          this._advanceChallenge('ko', 1);
          if (meleeHit.cashDrop > 0) {
            const drop = Math.max(3, Math.min(9, Math.round(meleeHit.cashDrop * 0.15)));
            this.socket.emit('story:reward', {
              chapterId: `combo-ko-${Date.now().toString(36)}`,
              rewardCash: drop,
            });
            this.effects?.spawnFloatingText?.(mp.x, (mp.y ?? 1.2) + 1.05, mp.z, `+$${drop}`, '#4ade80');
          }
        } else if (meleeHit.foughtBack) {
          this.onToast?.('🥊 Watch out! Local street brawler is fighting back!');
        }
      }
    } else {
      this.traffic?.notifyPanic?.(muzzleOrigin.x, muzzleOrigin.z, stats.id === 'sniper' ? 38 : 26);
      this.cameraDirector.addShake(stats.id === 'sniper' ? 0.34 : stats.id === 'pistol' ? 0.2 : 0.11);
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch - (stats.id === 'sniper' ? 0.022 : stats.id === 'pistol' ? 0.016 : 0.008),
        -1.15,
        1.02
      );

      // 1. Classic Solmar Moon Size Easter Egg!
      const moonRes = this.world?.hitSkyMoon?.(camPos, aimDir);
      if (moonRes?.hit) {
        this.sfx.playHitmarker();
        this.onToast?.(`🥚 CLASSIC arcade SECRET: Moon Size x${moonRes.scale}!`);
        this._unlockEasterEgg('egg-shoot-moon');
      }

      // 2. Shootable Sidewalk Pedestrians (cash drop + panic + SPD heat)
      const clearRange = Math.min(stats.range, wallDist);
      const pedShot = this.traffic?.hitPedestriansByShot?.(camPos, aimDir, clearRange, stats.damage);
      if (pedShot?.hit) {
        this.sfx.playPedHit();
        this.onHitmarker?.(Boolean(pedShot.knockedOut || pedShot.killed));
        const sp = pedShot.point || pedShot.hitPos || hitPoint;
        if (this.effects?.spawnSparks) this.effects.spawnSparks(sp.x, sp.y ?? 1.0, sp.z);
        else this.effects?.spawnWallSparks?.(sp.x, sp.y ?? 1.0, sp.z);
        if ((pedShot.knockedOut || pedShot.killed) && pedShot.cashDrop > 0) {
          this._advanceChallenge('ko', 1);
          const drop = Math.max(3, Math.min(9, Math.round(pedShot.cashDrop * 0.15)));
          this.socket.emit('story:reward', {
            chapterId: `combo-ko-${Date.now().toString(36)}`,
            rewardCash: drop,
          });
          this.effects?.spawnFloatingText?.(sp.x, (sp.y ?? 1.0) + 1.05, sp.z, `+$${drop}`, '#4ade80');
        }
        this._reportCrime(1);
      }

      // 3. Shootable Traffic Cars (metallic sparks + chain-reaction explosion)
      const tcShot = this.traffic?.hitTrafficCarByShot?.(camPos, aimDir, clearRange, stats.damage);
      if (tcShot?.hit) {
        const sp = tcShot.point || tcShot.hitPos || hitPoint;
        this.sfx.playHitmarker();
        this.onHitmarker?.(Boolean(tcShot.exploded));
        if (this.effects?.spawnSparks) this.effects.spawnSparks(sp.x, sp.y ?? 0.9, sp.z);
        else this.effects?.spawnWallSparks?.(sp.x, sp.y ?? 0.9, sp.z);
        if (tcShot.exploded) {
          const ex = typeof tcShot.exploded === 'object' ? tcShot.exploded : sp;
          if (this.effects?.spawnExplosion) this.effects.spawnExplosion(ex.x, 0.85, ex.z);
          else this.effects?.spawnWallSparks?.(ex.x, 0.85, ex.z);
          this.sfx.playExplosion();
          this.cameraDirector.addShake(0.55);
          this._reportCrime(2);
          if (tcShot.isSecuricar || ex.isSecuricar) {
            this.onToast?.('💰 SOLMAR VAULTLINE BREACHED! Grab the cash bundles on the road!');
            this._registerCombo('Vaultline Heist');
          }
        }
      }

      this._tryHitVcpdHelicopter(camPos, aimDir, stats.range, stats.damage);

      const barrelShot = this.world?.hitExplosiveBarrelByRay?.(camPos, aimDir, clearRange);
      if (barrelShot) {
        this._detonateExplosiveBarrel(barrelShot.x, barrelShot.z);
      }
    }

    const isHeadshot = isHeadHit;
    const hitDmg = isHeadshot ? stats.damage * 2 : stats.damage;
    if (guardHit) {
      if (isHeadshot) {
        this.sfx.playHeadshot?.();
        this.effects?.spawnFloatingText?.(hitPoint.x, hitPoint.y + 0.85, hitPoint.z, '⚡ HEADSHOT! 2x', '#00f0ff');
      }
      this._damageMissionGuard(guardHit, hitDmg, hitPoint.x, hitPoint.y, hitPoint.z);
    }
    if (missionTargetHit) {
      this._damageMissionTarget(missionTargetHit, stats.damage, hitPoint.x, hitPoint.y, hitPoint.z);
    }
    if (vigilanteHit) {
      if (isHeadshot) {
        this.sfx.playHeadshot?.();
        this.effects?.spawnFloatingText?.(hitPoint.x, hitPoint.y + 0.85, hitPoint.z, '⚡ HEADSHOT! 2x', '#00f0ff');
      }
      this._damageVigilanteTarget(hitDmg, hitPoint.x, hitPoint.y, hitPoint.z);
    }

    // Compute localized vehicle hit zone (tires / hood / trunk / left / right) when shooting a vehicle!
    let hitZone = null;
    if (vehicleTargetId) {
      const tv = this.vehicles.get(vehicleTargetId);
      if (tv) {
        const relX = hitPoint.x - tv.current.x;
        const relZ = hitPoint.z - tv.current.z;
        const cosY = Math.cos(tv.current.yaw || 0);
        const sinY = Math.sin(tv.current.yaw || 0);
        const localX = relX * cosY - relZ * sinY;
        const localZ = relX * sinY + relZ * cosY;
        if (hitPoint.y < (tv.current.y || 0) + 0.56) {
          hitZone = 'tires';
        } else if (localZ > 0.95) {
          hitZone = 'hood';
        } else if (localZ < -0.95) {
          hitZone = 'trunk';
        } else {
          hitZone = localX < 0 ? 'left' : 'right';
        }
        tv.rig?.applyZoneDamage?.(hitZone, hitZone === 'hood' ? 2 : 1);
      }
    }

    this.socket.emit(
      'combat:fire',
      {
        weapon: stats.id,
        headshot: isHeadshot,
        hitZone,
        origin: { x: muzzleOrigin.x, y: muzzleOrigin.y, z: muzzleOrigin.z },
        hitPoint: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
        targetId: hitTargetId,
        policeTargetId,
        vehicleTargetId,
      },
      (res) => {
        if (res?.ok && res.hit) {
          if (isHeadshot && !res.vehicleHit) {
            this.sfx.playHeadshot?.();
          } else {
            this.sfx.playHitmarker();
          }
          this.onHitmarker?.(Boolean(res.killed || res.vehicleHit?.destroyed));
          if (res.vehicleHit) {
            this.effects.spawnWallSparks(hitPoint.x, hitPoint.y, hitPoint.z);
            if (hitZone === 'tires') this.sfx.playTireBlowout?.();
            if (hitZone === 'hood') this.effects?.spawnFireSmoke?.(hitPoint.x, hitPoint.y + 0.2, hitPoint.z, false);
            const zoneLabel =
              hitZone === 'tires'
                ? 'TIRE BLOWN!'
                : hitZone === 'hood'
                  ? `ENGINE HIT -${stats.damage}`
                  : hitZone === 'trunk'
                    ? `TRUNK -${stats.damage}`
                    : hitZone === 'left'
                      ? `LEFT DOOR -${stats.damage}`
                      : hitZone === 'right'
                        ? `RIGHT DOOR -${stats.damage}`
                        : `-${stats.damage} HP`;
            if (res.vehicleHit.destroyed) {
              this.effects?.spawnExplosion?.(hitPoint.x, hitPoint.y + 0.6, hitPoint.z);
              this.sfx.playExplosion?.();
              this.cameraDirector.addShake(0.65);
            }
            this.effects.spawnFloatingText(
              hitPoint.x,
              hitPoint.y + 0.65,
              hitPoint.z,
              res.vehicleHit.destroyed ? '💥 VEHICLE EXPLODED!' : zoneLabel,
              res.vehicleHit.destroyed ? '#ff2a85' : hitZone === 'tires' ? '#ffd84d' : '#ffb347'
            );
          } else {
            this.effects.spawnFloatingText(
              hitPoint.x,
              hitPoint.y + 0.55,
              hitPoint.z,
              res.killed
                ? isHeadshot
                  ? '⚡ HEADSHOT KILL!'
                  : 'ELIMINATED!'
                : isHeadshot
                  ? `⚡ HEADSHOT! -${hitDmg}`
                  : `-${stats.damage}`,
              res.killed ? '#ff2a85' : isHeadshot ? '#ffd84d' : '#00f0ff'
            );
          }
        }
      }
    );
  }

  handleRemoteShot(shotEvent) {
    if (!shotEvent || this.destroyed) return;
    const entry = this.remotePlayers.get(shotEvent.shooterId);
    if (entry) {
      entry.rig.setWeapon(shotEvent.weapon);
      entry.rig.triggerAttack();
    }
    // Another player's browser sends these, so they may be missing
    if (!shotEvent.origin || !shotEvent.hitPoint) return;
    this.effects.spawnTracer(shotEvent.origin, shotEvent.hitPoint, shotEvent.weapon);
    const dist = Math.hypot(
      shotEvent.origin.x - this.localState.x,
      shotEvent.origin.z - this.localState.z
    );
    this.sfx.playScaled(1 - dist / 90, () => this.sfx.playShot(shotEvent.weapon));
    if (shotEvent.weapon === 'rpg') {
      const blastDist = Math.hypot(
        shotEvent.hitPoint.x - this.localState.x,
        shotEvent.hitPoint.z - this.localState.z
      );
      this.sfx.playScaled(1 - blastDist / 90, () => this.sfx.playExplosion());
    }
  }

  handleLocalHurt() {
    // Bulletproof Bulwark Bulwark Tank completely ignores small-arms gunfire!
    if (this._isDrivingRhino()) return;
    this.sfx.playHurt();
    this.cameraDirector?.addShake(0.32);
  }

  handleLocalEliminated() {
    this.localState.alive = false;
    this.localState.vehicleId = null;
    this.carState.id = null;
    this.carState.nitroActive = false;
    this.localRig.group.visible = false;
    this.mouseDown = false;
    this.sfx.stopEngine();
    this.sfx.stopHelicopterAudio?.();
    this._cancelSideJob(false);
    this._cancelRampage(true);
    this._cancelStreetRace(false);
  }

  handleLocalRespawn(playerData) {
    if (!playerData) return;
    let rx = playerData.x;
    let ry = playerData.y || 0;
    let rz = playerData.z;
    let ryaw = playerData.yaw || 0;

    // Guarantee player NEVER respawns near active mission guards, rampage bandits, or hostile drivers!
    const hostiles = [];
    for (const g of this.missionGuards.values()) {
      if (g.alive) hostiles.push({ x: g.rig.group.position.x, z: g.rig.group.position.z });
    }
    for (const d of this.traffic?.ejectedDrivers || []) {
      if (d.alive && d.angry) hostiles.push({ x: d.x, z: d.z });
    }
    const minDistAt = (cx, cz) => {
      let best = Infinity;
      for (let i = 0; i < hostiles.length; i++) {
        const dist = Math.hypot(cx - hostiles[i].x, cz - hostiles[i].z);
        if (dist < best) best = dist;
      }
      return best;
    };
    if (hostiles.length > 0 && minDistAt(rx, rz) < 48) {
      let safest = SAFE_SPAWNS[0];
      let safestDist = -1;
      for (let i = 0; i < SAFE_SPAWNS.length; i++) {
        const sp = SAFE_SPAWNS[i];
        const md = minDistAt(sp.x, sp.z);
        if (md > safestDist) {
          safestDist = md;
          safest = sp;
        }
      }
      rx = safest.x;
      ry = safest.y || 0;
      rz = safest.z;
      ryaw = safest.yaw || 0;
      this.socket.emit('player:move', {
        x: rx,
        y: ry,
        z: rz,
        yaw: ryaw,
        anim: 'idle',
        weapon: this.localState.weapon,
      });
    }

    this.localState.x = rx;
    this.localState.y = ry;
    this.localState.z = rz;
    this.localState.yaw = ryaw;
    this.localState.vy = 0;
    this.localState.onGround = true;
    this.localState.swimming = false;
    this.swimOxygen = 100;
    this._drownDmgTimer = 0;
    this._releaseTowRope(false);
    this.localState.alive = true;
    this.localState.vehicleId = null;
    this.carState.id = null;
    this.camYaw = ryaw + Math.PI;
    // Bought ammo survives death; only a pistol floor so a broke player is never stuck
    this.reserveAmmo.pistol = Math.max(this.reserveAmmo.pistol, 48);
    this.sniperScopeToggle = false;
    this.playerSirenOn = false;
    this._playerSirenTimer = 0;
    this.reloadingUntil = 0;
    this.localRig.group.visible = true;
    this.localRig.group.position.set(rx, ry, rz);
  }

  _applyOutfitHotSwap(nextOutfitId, notify = true) {
    if (!nextOutfitId || nextOutfitId === this.localOutfitId) return;
    this._rebuildLocalAppearance({ outfit: nextOutfitId }, notify);
  }

  _rebuildLocalAppearance({ outfit, hairStyle, hairColor, accessory } = {}, notify = true) {
    const nextOutfit = outfit || this.localOutfitId || 'tommy-hawaiian';
    const nextHair = hairStyle || this.localHairStyle || 'pompadour';
    const nextHairColor = hairColor !== undefined ? hairColor : this.localHairColor;
    const nextAccessory = accessory || this.localAccessory || 'aviators';
    if (
      nextOutfit === this.localOutfitId &&
      nextHair === this.localHairStyle &&
      nextHairColor === this.localHairColor &&
      nextAccessory === this.localAccessory
    ) {
      return;
    }
    this.localOutfitId = nextOutfit;
    this.localHairStyle = nextHair;
    this.localHairColor = nextHairColor;
    this.localAccessory = nextAccessory;

    const prevVisible = this.localRig?.group ? this.localRig.group.visible : true;
    if (this.localRig) {
      this.scene.remove(this.localRig.group);
      this.localRig.dispose();
    }
    this.localRig = new CharacterRig({
      nickname: this.localNickname,
      outfitId: nextOutfit,
      hairStyle: nextHair,
      hairColor: nextHairColor,
      accessory: nextAccessory,
      isLocal: true,
      isHost: this.hostId === this.selfId,
    });
    this.localRig.group.position.set(this.localState.x, this.localState.y, this.localState.z);
    this.localRig.group.rotation.y = this.localState.yaw;
    this.localRig.setWeapon(this.localState.weapon);
    this.localRig.group.visible = prevVisible;
    this.scene.add(this.localRig.group);
    if (notify) {
      this.sfx.playPackagePickup?.();
      this.effects?.spawnSparks?.(this.localState.x, this.localState.y + 1.1, this.localState.z, 10);
      this.onToast?.(`💈 Style Updated: ${nextOutfit} • ${nextHair} • ${nextAccessory}`);
    }
    this.lastHudEmit = 0;
  }

  equipAppearance({ outfit, hairStyle, hairColor, accessory } = {}) {
    this._rebuildLocalAppearance({ outfit, hairStyle, hairColor, accessory }, true);
    this.socket.emit('player:appearance', {
      outfit: this.localOutfitId,
      hairStyle: this.localHairStyle,
      hairColor: this.localHairColor,
      accessory: this.localAccessory,
    });
  }

  _applyHotPackage(hot, players) {
    const prev = this.hotPackage;
    if (!hot) {
      this.hotPackage = null;
      if (this.hotBeacon) this.hotBeacon.visible = false;
      return;
    }
    if (!this.hotBeacon) {
      this.hotBeacon = new THREE.Group();
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.7, 120, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, fog: false })
      );
      beam.position.y = 62;
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.5), new THREE.MeshBasicMaterial({ color: '#ffb000' }));
      box.position.y = 2.9;
      this.hotBeacon.add(beam, box);
      this.scene.add(this.hotBeacon);
    }
    const nameOf = (id) => (id === this.selfId ? 'You' : players.find((p) => p.id === id)?.nickname || 'Someone');
    const mine = hot.holderId === this.selfId;
    this.hotBeacon.visible = hot.phase !== 'won';
    this.hotBeacon.position.set(mine ? this.localState.x : hot.x, 0, mine ? this.localState.z : hot.z);
    this.hotBeacon.children[1].rotation.y += 0.08;

    if (prev?.phase !== hot.phase || prev?.holderId !== hot.holderId) {
      if (hot.phase === 'held') {
        this.sfx.playMissionChime();
        this.onToast?.(mine ? 'You have the package. Keep moving!' : `${nameOf(hot.holderId)} took the package. Get it back!`);
      } else if (hot.phase === 'loose') {
        this.onToast?.(prev?.phase === 'held' ? 'The package was dropped!' : 'A hot package is in the city. Grab it before your friends!');
      } else if (prev) {
        this.sfx.playMissionChime();
        this.onToast?.(hot.winnerId === this.selfId ? 'You win the round! +$500' : `${nameOf(hot.winnerId)} wins the round!`);
      }
    }
    this.hotPackage = {
      ...hot,
      mine,
      title:
        hot.phase === 'won'
          ? hot.winnerId === this.selfId
            ? 'You won! Next round soon'
            : `${nameOf(hot.winnerId)} won. Next round soon`
          : mine
            ? 'You have the package. Run!'
            : hot.holderId
              ? `${nameOf(hot.holderId)} has the package`
              : 'Grab the hot package',
      board: players
        .map((p) => ({ id: p.id, name: nameOf(p.id), score: hot.scores[p.id] || 0 }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 4),
    };
  }

  applySnapshot(snapshot) {
    if (!snapshot || this.destroyed) return;
    if (snapshot.room?.hostId) this.hostId = snapshot.room.hostId;
    this._applyHotPackage(snapshot.hot || null, snapshot.players || []);

    // 1. Players
    const activeIds = new Set();
    for (const p of snapshot.players || []) {
      activeIds.add(p.id);
      if (p.id === this.selfId) {
        this.localWantedStars = p.wantedStars || 0;
        if (
          (p.outfit && p.outfit !== this.localOutfitId) ||
          (p.hairStyle && p.hairStyle !== this.localHairStyle) ||
          (p.hairColor !== undefined && p.hairColor !== this.localHairColor) ||
          (p.accessory && p.accessory !== this.localAccessory)
        ) {
          this._rebuildLocalAppearance(
            {
              outfit: p.outfit || this.localOutfitId,
              hairStyle: p.hairStyle || this.localHairStyle,
              hairColor: p.hairColor !== undefined ? p.hairColor : this.localHairColor,
              accessory: p.accessory || this.localAccessory,
            },
            true
          );
        }
        if (Array.isArray(p.ownedProperties) && p.ownedProperties.length > 0) {
          for (let i = 0; i < p.ownedProperties.length; i++) {
            this.ownedProperties.add(p.ownedProperties[i]);
          }
        }
        if (Array.isArray(p.ownedWeapons) && p.ownedWeapons.length > 0) {
          const nextW = new Set(['fists']);
          for (let i = 0; i < p.ownedWeapons.length; i++) {
            if (WEAPON_STATS[p.ownedWeapons[i]]) nextW.add(p.ownedWeapons[i]);
          }
          this.ownedWeapons = nextW;
          if (!this.cheats.nutterTools && !this.ownedWeapons.has(this.localState.weapon)) {
            this.localState.weapon = 'fists';
            this.localRig?.setWeapon?.('fists');
          }
        }
        if (Array.isArray(p.ownedOutfits) && p.ownedOutfits.length > 0) {
          this.ownedOutfits = new Set(['tommy-hawaiian', ...p.ownedOutfits]);
        }
        if (Array.isArray(p.ownedHairStyles) && p.ownedHairStyles.length > 0) {
          this.ownedHairStyles = new Set(['pompadour', ...p.ownedHairStyles]);
        }
        if (Array.isArray(p.ownedAccessories) && p.ownedAccessories.length > 0) {
          this.ownedAccessories = new Set(['aviators', 'none', ...p.ownedAccessories]);
        }
        if (Array.isArray(p.ownedPerks)) {
          this.ownedPerks = new Set(p.ownedPerks);
        }
        if (p.alive === false && this.localState.alive) {
          this.handleLocalEliminated();
        } else if (
          !p.vehicleId &&
          this.localState.vehicleId &&
          !this.vehicleToggleBusy &&
          !this._isLocalOnlyVehicle(this.localState.vehicleId)
        ) {
          // Server ejected player (e.g. vehicle reached 0 HP)
          const oldV = this.vehicles.get(this.localState.vehicleId);
          if (oldV) {
            oldV.rig.group.position.y = 0;
            oldV.rig.group.rotation.x = 0;
            oldV.rig.group.rotation.z = 0;
          }
          this.localState.vehicleId = null;
          this.localState.x = p.x;
          this.localState.y = 0;
          this.localState.z = p.z;
          this.localRig.group.visible = true;
          this.carState.id = null;
          this.carState.y = 0;
          this.carState.vy = 0;
          this.carState.speed = 0;
          this.carState.nitroActive = false;
          this.sfx.stopEngine();
        }
        continue;
      }

      let entry = this.remotePlayers.get(p.id);
      if (!entry) {
        const rig = new CharacterRig({
          nickname: p.nickname,
          outfitId: p.outfit,
          hairStyle: p.hairStyle || 'pompadour',
          hairColor: p.hairColor || null,
          accessory: p.accessory || 'aviators',
          isLocal: false,
          isHost: p.id === this.hostId,
        });
        rig.group.position.set(p.x, p.y, p.z);
        rig.group.rotation.y = p.yaw;
        rig.setWeapon(p.weapon || 'fists');
        this.scene.add(rig.group);

        entry = {
          rig,
          current: { x: p.x, y: p.y, z: p.z, yaw: p.yaw },
          target: {
            x: p.x,
            y: p.y,
            z: p.z,
            vx: Number(p.vx) || 0,
            vz: Number(p.vz) || 0,
            yaw: p.yaw,
            anim: p.anim || 'idle',
            receivedAt: performance.now(),
          },
          meta: p,
        };
        this.remotePlayers.set(p.id, entry);
      } else {
        if (
          (p.outfit && entry.meta?.outfit && p.outfit !== entry.meta.outfit) ||
          (p.hairStyle && p.hairStyle !== entry.meta?.hairStyle) ||
          (p.hairColor !== undefined && p.hairColor !== entry.meta?.hairColor) ||
          (p.accessory && p.accessory !== entry.meta?.accessory)
        ) {
          this.scene.remove(entry.rig.group);
          entry.rig.dispose();
          const newRig = new CharacterRig({
            nickname: p.nickname,
            outfitId: p.outfit,
            hairStyle: p.hairStyle || 'pompadour',
            hairColor: p.hairColor || null,
            accessory: p.accessory || 'aviators',
            isLocal: false,
            isHost: p.id === this.hostId,
          });
          newRig.group.position.set(entry.current.x, entry.current.y, entry.current.z);
          newRig.group.rotation.y = entry.current.yaw;
          this.scene.add(newRig.group);
          entry.rig = newRig;
        }
        const nowMs = performance.now();
        const segDt = Math.max(0.02, Math.min(0.25, (nowMs - (entry.target.receivedAt || nowMs - 33)) / 1000));
        const estVx = Number.isFinite(Number(p.vx)) ? Number(p.vx) : (p.x - entry.target.x) / segDt;
        const estVz = Number.isFinite(Number(p.vz)) ? Number(p.vz) : (p.z - entry.target.z) / segDt;
        entry.target.x = p.x;
        entry.target.y = p.y;
        entry.target.z = p.z;
        entry.target.vx = THREE.MathUtils.clamp(estVx, -25, 25);
        entry.target.vz = THREE.MathUtils.clamp(estVz, -25, 25);
        entry.target.yaw = p.yaw;
        entry.target.anim = p.anim || 'idle';
        entry.target.receivedAt = nowMs;
        entry.meta = p;
        entry.rig.setHost(p.id === this.hostId);
        entry.rig.setWeapon(p.weapon || 'fists');
      }

      entry.rig.group.visible = p.alive !== false && !p.vehicleId;
    }

    for (const [id, entry] of this.remotePlayers.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.rig.group);
        entry.rig.dispose();
        this.remotePlayers.delete(id);
      }
    }

    // 2. Vehicles
    for (const v of snapshot.vehicles || []) {
      let entry = this.vehicles.get(v.id);
      const vy = Number.isFinite(Number(v.y)) ? Number(v.y) : 0;
      const safeBoatPos =
        isBoatModel(v.model) && !isPointInWater(v.x, v.z, 2.6)
          ? clampToNearestWater(v.x, v.z, 2.6)
          : { x: v.x, z: v.z };
      const vx = safeBoatPos.x;
      const vz = safeBoatPos.z;
      if (!entry) {
        const rig = new VehicleRig({ ...v, x: vx, z: vz });
        rig.group.position.set(vx, vy, vz);
        rig.group.rotation.y = v.yaw;
        this.scene.add(rig.group);

        entry = {
          rig,
          current: { x: vx, y: vy, z: vz, yaw: v.yaw, speed: v.speed || 0, steer: v.steer || 0 },
          target: {
            x: vx,
            y: vy,
            z: vz,
            vx: Number(v.vx) || 0,
            vz: Number(v.vz) || 0,
            yaw: v.yaw,
            speed: v.speed || 0,
            steer: v.steer || 0,
            drifting: Boolean(v.drifting),
            nitro: Boolean(v.nitro),
            receivedAt: performance.now(),
          },
          meta: { ...v, x: vx, z: vz },
        };
        this.vehicles.set(v.id, entry);
      } else {
        const isLocalDriven = v.id === this.localState.vehicleId && this.localSeatRole === 'driver';
        const prevFuel = entry.meta?.fuel;
        const incomingFuel = Number.isFinite(Number(v.fuel)) ? Number(v.fuel) : 100;
        const nextFuel =
          isLocalDriven && Number.isFinite(prevFuel) && incomingFuel <= prevFuel + 1.5
            ? Math.min(prevFuel, incomingFuel)
            : incomingFuel;
        entry.meta = { ...v, x: vx, z: vz, fuel: nextFuel };
        entry.rig.setColors(v.color, v.neon);
        if (v.id !== this.localState.vehicleId && v.id !== this.towingVehicleId) {
          const nowMs = performance.now();
          const segDt = Math.max(0.02, Math.min(0.25, (nowMs - (entry.target.receivedAt || nowMs - 33)) / 1000));
          const estVx = Number.isFinite(Number(v.vx)) ? Number(v.vx) : (vx - entry.target.x) / segDt;
          const estVz = Number.isFinite(Number(v.vz)) ? Number(v.vz) : (vz - entry.target.z) / segDt;
          entry.target.x = vx;
          entry.target.y = vy;
          entry.target.z = vz;
          entry.target.vx = THREE.MathUtils.clamp(estVx, -75, 75);
          entry.target.vz = THREE.MathUtils.clamp(estVz, -75, 75);
          entry.target.yaw = v.yaw;
          entry.target.speed = v.speed || 0;
          entry.target.steer = v.steer || 0;
          entry.target.drifting = Boolean(v.drifting);
          entry.target.nitro = Boolean(v.nitro);
          entry.target.receivedAt = nowMs;
        }
      }
    }

    // 3. SPD Police Units
    for (const cop of snapshot.police || []) {
      const copY = cop.kind === 'boat' ? -0.52 : 0;
      let entry = this.policeUnits.get(cop.id);
      if (!entry) {
        const rig = new PoliceUnitRig({ id: cop.id, kind: cop.kind });
        rig.group.position.set(cop.x, copY, cop.z);
        rig.group.rotation.y = cop.yaw;
        this.scene.add(rig.group);
        entry = {
          rig,
          current: { x: cop.x, z: cop.z, yaw: cop.yaw },
          target: { x: cop.x, z: cop.z, yaw: cop.yaw },
          meta: cop,
        };
        this.policeUnits.set(cop.id, entry);
      } else {
        entry.meta = cop;
        entry.target.x = cop.x;
        entry.target.z = cop.z;
        entry.target.yaw = cop.yaw;
      }
      entry.rig.group.visible = Boolean(cop.alive);
    }

    // 4. Pickups
    if (snapshot.pickups) {
      this.world.syncPickups(snapshot.pickups);
    }
  }

  removeRemotePlayer(playerId) {
    const entry = this.remotePlayers.get(playerId);
    if (!entry) return;
    this.scene.remove(entry.rig.group);
    entry.rig.dispose();
    this.remotePlayers.delete(playerId);
  }

  _updateLocalOnFoot(dt) {
    if (!this.localState.alive) return;

    if (this.reloadingUntil > 0 && performance.now() >= this.reloadingUntil) {
      const stats = WEAPON_STATS[this.localState.weapon];
      if (stats) this._finishReload(stats);
      this.reloadingUntil = 0;
    }

    if (this.mouseDown && this.inputEnabled && !this.introActive) {
      const stats = WEAPON_STATS[this.localState.weapon];
      if (stats?.auto) this._tryFire();
    }

    let forward = 0;
    let right = 0;
    if (this.inputEnabled && !this.introActive) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;
    }

    const moving = forward !== 0 || right !== 0;
    const wantSprint = moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    this._shiftTapBoostSec = Math.max(0, (this._shiftTapBoostSec || 0) - dt);
    this._pantCooldown = Math.max(0, (this._pantCooldown || 0) - dt);
    const hasCardio = Boolean(this.ownedPerks?.has('perk_stamina'));
    const hasCola = (this.colaBuffSec || 0) > 0;
    const drainMult = hasCola ? 0 : hasCardio ? 0.65 : 1.0;

    // Classic Solmar Super-Sprint (outruns street cars!) + Stamina Exhaustion (zadihatsa!)
    const canSprint = wantSprint && !this.staminaExhausted;
    const isSuperSprint = canSprint && this._shiftTapBoostSec > 0;
    const sprinting = canSprint;
    this.superSprinting = Boolean(isSuperSprint);

    if (canSprint) {
      const drainRate = isSuperSprint ? 36.0 : 22.0;
      this.stamina = Math.max(0, (this.stamina ?? 100) - drainRate * drainMult * dt);
      if (this.stamina <= 0.1) {
        this.stamina = 0;
        this.staminaExhausted = true;
        this.superSprinting = false;
        this._shiftTapBoostSec = 0;
        this.sfx.playPanting?.(true);
        this._pantCooldown = 1.6;
        this.onToast?.('😮‍💨 OUT OF BREATH! Catch your breath before sprinting again!');
        this.lastHudEmit = 0;
      } else {
        this._sprintStepTimer = (this._sprintStepTimer || 0) - dt;
        if (this._sprintStepTimer <= 0) {
          this._sprintStepTimer = isSuperSprint ? 0.22 : 0.30;
          if (this.localState.onGround && !this.localState.swimming && !this.parachuteActive) {
            this.sfx.playSprintStep?.(isSuperSprint);
          }
        }
      }
    } else {
      const recRate = this.staminaExhausted
        ? (moving ? 7.5 : 13.0)
        : (moving ? 11.5 : 21.0);
      this.stamina = Math.min(100, (this.stamina ?? 100) + recRate * dt);
      if (this.staminaExhausted) {
        if (this._pantCooldown <= 0) {
          this._pantCooldown = 1.65;
          this.sfx.playPanting?.(false);
        }
        if (this.stamina >= 32) {
          this.staminaExhausted = false;
          this.lastHudEmit = 0;
        }
      }
    }

    const wasOnLand = isPointOnLand(this.localState.x, this.localState.z, 0.25);
    const sprintMult =
      (hasCardio ? 1.15 : 1.0) * (hasCola ? 1.2 : 1.0);
    const towMult = this.towingVehicleId ? (sprinting ? 0.78 : 0.65) : 1.0;
    const landSpeed = this.staminaExhausted
      ? EXHAUSTED_SPEED
      : isSuperSprint
        ? SUPER_SPRINT_SPEED * sprintMult
        : sprinting
          ? SPRINT_SPEED * sprintMult
          : WALK_SPEED;
    const speed =
      (wasOnLand
        ? landSpeed
        : (sprinting ? 10.6 * sprintMult : this.staminaExhausted ? 5.0 : 7.2)) * towMult;
    let footVx = 0;
    let footVz = 0;

    if (moving) {
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      let moveX = fwdX * forward + rightX * right;
      let moveZ = fwdZ * forward + rightZ * right;
      const len = Math.hypot(moveX, moveZ) || 1;
      moveX /= len;
      moveZ /= len;
      footVx = moveX * speed;
      footVz = moveZ * speed;

      // Open-world on-foot collision: allows seamless 3D swimming off beaches/seawalls while enforcing WORLD_BOUNDS & BUILDING_AABBS!
      const resolved = this._resolveOpenOnFootCircle(
        this.localState.x + footVx * dt,
        this.localState.z + footVz * dt,
        0.55
      );
      if (this.inMalibuVip) {
        const vb = MALIBU_VIP_CONFIG.bounds;
        this.localState.x = Math.max(vb.minX, Math.min(vb.maxX, resolved.x));
        this.localState.z = Math.max(vb.minZ, Math.min(vb.maxZ, resolved.z));
      } else {
        this.localState.x = resolved.x;
        this.localState.z = resolved.z;
        this.world?.resolveFootPoleCollision?.(this.localState, 0.55);
      }

      const targetYaw = Math.atan2(moveX, moveZ);
      this.localState.yaw = lerpAngle(this.localState.yaw, targetYaw, Math.min(1, dt * 14));
    }

    // Solmar Beach Keepy-Uppy Beach Ball challenge!
    const bb = this.world?.kickBeachBall?.(this.localState.x, this.localState.z, footVx, footVz);
    if (bb && (bb.bounced || bb.kicked || bb.hit)) {
      this.sfx.playHitmarker();
      const combo = bb.combo || 1;
      this.onToast?.(`🏖️ Beach Ball Keepy-Uppy: ${combo}!`);
      if (combo >= 3) {
        this._unlockEasterEgg('egg-beachball');
      }
    }

    const wasSwimming = Boolean(this.localState.swimming);
    const terrainY = this._getTerrainY(this.localState.x, this.localState.z);
    const rooftopFloorY = this._getRooftopHeightAt(this.localState.x, this.localState.z, this.localState.y);
    const onLand = rooftopFloorY > 0 || terrainY > 0.05 || isPointOnLand(this.localState.x, this.localState.z, 0.25);
    const floorY = rooftopFloorY > 0 ? Math.max(rooftopFloorY, terrainY) : terrainY > 0 ? terrainY : WORLD_BOUNDS.groundY;

    if (this.parachuteActive) {
      // Smooth 1986 Neon Parachute Skydiving Glide!
      this.localState.swimming = false;
      this.localState.onGround = false;
      this.localState.vy = THREE.MathUtils.lerp(this.localState.vy, -4.8, Math.min(1, dt * 6));
      this.localState.y += this.localState.vy * dt;
      if (moving) {
        const glideRes = this._resolveHelicopterCollision(
          this.localState.x + footVx * 0.45 * dt,
          this.localState.z + footVz * 0.45 * dt,
          this.localState.y,
          0.55
        );
        this.localState.x = glideRes.x;
        this.localState.z = glideRes.z;
      }
      if (this.localState.y <= floorY + 0.08) {
        this.localState.y = onLand ? floorY : -2.05;
        this.localState.vy = 0;
        this.localState.onGround = true;
        this._setParachuteActive(false);
        this.onToast?.(onLand ? '🪂 Safe Parachute Landing!' : '🌊 Splashed down safely in Solmar Bay!');
      }
      this.localState.anim = 'jump';
    } else if (!onLand && this.localState.y <= 0.35) {
      // TRUE Button-Controlled Swimming calibrated to the -0.78m ocean surface!
      // Ocean surface = -0.78m -> Breathing waterline for character = -2.02m.
      // Standing IDLE stops swimming (anim='sink') and SINKS straight underwater down to -5.2m!
      if (!wasSwimming) {
        this.sfx.playSplash?.();
        this.localState.y = Math.min(this.localState.y, -2.05);
      }
      this.localState.swimming = true;
      this.localState.onGround = true;
      this.localState.vy = 0;

      const treading = this.inputEnabled && !this.introActive && this.keys.has('Space');
      const diving =
        this.inputEnabled &&
        !this.introActive &&
        (this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.keys.has('KeyC'));

      if (treading) {
        // Active [SPACE] upward kick toward the breathing waterline (-2.02m, head at -0.78m ocean surface)!
        const riseRate = this.towingVehicleId ? 2.55 : 3.25;
        this.localState.y = Math.min(-2.02, this.localState.y + riseRate * dt);
        this.localState.anim = 'swim';
      } else if (diving) {
        // Active [C / Ctrl] dive downward to seabed (-5.2m)
        this.localState.y = Math.max(-5.2, this.localState.y - 2.6 * dt);
        this.localState.anim = 'swim';
      } else if (moving) {
        // Active [WASD] swim strokes move forward with gentle water gravity (tap/hold [SPACE] to stay on top!)
        const swimSink = this.towingVehicleId ? 0.42 : 0.28;
        this.localState.y = Math.max(-5.2, this.localState.y - swimSink * dt);
        this.localState.anim = 'swim';
      } else {
        // IDLE IN WATER -> NO automatic swimming! Body goes heavy upright ('sink') and SINKS underwater fast!
        const idleSink = this.towingVehicleId ? 1.85 : 1.55;
        this.localState.y = Math.max(-5.2, this.localState.y - idleSink * dt);
        this.localState.anim = 'sink';
      }

      // Underwater Oxygen (O2) & Drowning Damage (head goes fully below -0.78m water surface when y < -2.35!)
      if (this.localState.y < -2.35) {
        this.swimOxygen = Math.max(0, (this.swimOxygen ?? 100) - dt * 14.0);
        if (Math.random() < 0.32) {
          this.effects?.spawnWaterBubbles?.(this.localState.x, this.localState.y + 1.55, this.localState.z);
        }
        if (this.swimOxygen <= 0) {
          this._drownDmgTimer = (this._drownDmgTimer || 0) - dt;
          if (this._drownDmgTimer <= 0) {
            this._drownDmgTimer = 0.9;
            this.handleLocalHurt();
            this.effects?.spawnFloatingText?.(this.localState.x, this.localState.y + 2.1, this.localState.z, '🫧 -14 O2', '#38bdf8');
            this.onToast?.('🫧 DROWNING! Hold [SPACE] to swim up for air!');
            this.socket.emit('combat:selfDamage', { damage: 14, source: 'Drowning' });
          }
        }
      } else {
        this.swimOxygen = Math.min(100, (this.swimOxygen ?? 100) + dt * 42);
        this._drownDmgTimer = 0;
      }

      this.swimRippleTimer -= dt;
      if (this.swimRippleTimer <= 0 && this.localState.y > -2.55) {
        this.swimRippleTimer = 0.26;
        this.effects?.spawnSwimRipple?.(this.localState.x, this.localState.z);
      }

      if (moving || treading) {
        this.swimSplashTimer -= dt;
        if (this.swimSplashTimer <= 0) {
          this.swimSplashTimer = sprinting ? 0.42 : 0.56;
          this.sfx.playWaterSplash();
        }
      } else {
        this.swimSplashTimer = Math.min(this.swimSplashTimer, 0.18);
      }
    } else {
      this.localState.swimming = false;
      this.swimOxygen = Math.min(100, (this.swimOxygen ?? 100) + dt * 50);
      this._drownDmgTimer = 0;
      if (onLand && this.localState.y < floorY) {
        // Effortlessly climb onto Solmar Beach, seawalls, or Mt. Solmar Highland slopes!
        this.localState.y = THREE.MathUtils.lerp(
          this.localState.y,
          floorY,
          Math.min(1, dt * 12)
        );
        if (Math.abs(this.localState.y - floorY) < 0.02) {
          this.localState.y = floorY;
        }
        this.localState.vy = 0;
        this.localState.onGround = true;
      }

      if (this.inputEnabled && !this.introActive && this.keys.has('Space') && this.localState.onGround) {
        this.localState.vy = JUMP_VELOCITY;
        this.localState.onGround = false;
      }

      if (!this.localState.onGround || this.localState.y > floorY) {
        this.localState.vy -= GRAVITY * dt;
        this.localState.y += this.localState.vy * dt;
        // Auto-deploy neon parachute if leaping off a tall Solmar skyscraper!
        if (this.localState.y - floorY > 8.0 && this.localState.vy < -7.5) {
          this._setParachuteActive(true, true);
          this.onToast?.('🪂 Skyscraper Base Jump — Parachute Auto-Deployed!');
        } else if (this.localState.y <= floorY) {
          this.localState.y = onLand ? floorY : -2.05;
          this.localState.vy = 0;
          this.localState.onGround = true;
        }
      }

      if (!this.localState.onGround) this.localState.anim = 'jump';
      else if (sprinting) this.localState.anim = 'sprint';
      else if (moving) this.localState.anim = 'walk';
      else this.localState.anim = 'idle';
    }

    this._updateTowingVehicle(dt);

    this.localRig.group.position.set(this.localState.x, this.localState.y, this.localState.z);
    this.localRig.group.rotation.y = this.localState.yaw;
    this.localRig.updateAnimation(this.localState.anim, dt);
    this.sfx.updateEngine(false, 0, false);
    this.sfx.stopHelicopterAudio?.();
    if (this.heliLandingRing) this.heliLandingRing.group.visible = false;

    // Passive nitro recharge
    this.nitroCharge = Math.min(100, this.nitroCharge + dt * 6);
  }

  _updateHelicopterFlight(dt, entry) {
    let throttle = 0;
    let yawInput = 0;
    let ascend = false;
    let descend = false;

    if (this.inputEnabled && !this.introActive) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) yawInput += 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) yawInput -= 1;
      ascend = this.keys.has('Space');
      descend =
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.keys.has('ControlLeft');
    }

    if (this.mouseDown && this.inputEnabled && !this.introActive) {
      this._tryDriveByOrTankFire();
    }

    const heliSpec = getVehicleSpec(entry.meta.model);
    const heliOutOfFuel = this._updateVehicleFuel(
      dt,
      entry,
      ascend ? 1.0 : Math.abs(throttle) > 0 ? 0.8 : 0.25,
      false,
      true
    );
    if (heliOutOfFuel) {
      ascend = false;
      throttle *= 0.25;
    }

    // Smooth turbine + main rotor spool-up (0 -> 1 in ~0.9s)
    const wantPower = ascend || Math.abs(throttle) > 0 || this.carState.y > 0.35;
    this.heliRotorSpin = THREE.MathUtils.clamp(
      this.heliRotorSpin + (wantPower ? 1.15 : -0.35) * dt,
      0.32,
      1.0
    );

    const curTerrainY = this._getTerrainY(this.carState.x, this.carState.z);
    const curRooftopY = this._getRooftopHeightAt(this.carState.x, this.carState.z, this.carState.y);
    const curOnLand = curTerrainY > 0.05 || isPointOnLand(this.carState.x, this.carState.z, 0.8);
    const curFloorY = curRooftopY > 0 ? Math.max(curRooftopY, curTerrainY) : curOnLand ? curTerrainY : 0.75;
    const curAgl = Math.max(0, this.carState.y - curFloorY);
    const isGrounded = curAgl <= 0.35;

    // Hardcore Heron Rotor Heat & Overheat Management (prevents infinite effortless sky-camping!)
    const hardLoad = (ascend ? 21 : 0) + (Math.abs(throttle) > 0 && !isGrounded ? 8 : 0) - (isGrounded ? 26 : 12);
    this.heliHeat = THREE.MathUtils.clamp((this.heliHeat || 0) + hardLoad * dt, 0, 100);
    if (this.heliHeat >= 98 && !this._heliOverheated) {
      this._heliOverheated = true;
      this.onToast?.('🔥 ROTOR OVERHEAT! Release [Space] & descend to cool turbines!');
      this._applyVehicleSelfDamage(entry, 12, 'hood');
    } else if (this._heliOverheated && this.heliHeat <= 58) {
      this._heliOverheated = false;
    }

    // Hardcore collective lift/descent: NO free auto-takeoff, delayed heavy inertia & gravity pull!
    if (ascend && !this._heliOverheated) {
      const liftRate = 19.5 * this.heliRotorSpin;
      this.carState.vy = Math.min(13.5, this.carState.vy + liftRate * dt);
    } else if (descend) {
      this.carState.vy = Math.max(-18.5, this.carState.vy - 26.0 * dt);
    } else if (!isGrounded) {
      // Real helicopter gravity sink when collective is released — pilot must feather [Space] to hold hover!
      const sinkTarget = this._heliOverheated ? -7.5 : -2.6;
      this.carState.vy = THREE.MathUtils.lerp(this.carState.vy, sinkTarget, Math.min(1, dt * 2.2));
    } else {
      this.carState.vy = 0;
    }

    // Forward/backward cyclic speed (heavy inertia — slow to brake once moving!)
    if (isGrounded && !ascend) {
      this.carState.speed = THREE.MathUtils.lerp(this.carState.speed, 0, Math.min(1, dt * 8));
      if (Math.abs(this.carState.speed) < 0.1) this.carState.speed = 0;
    } else if (throttle > 0) {
      this.carState.speed = Math.min(heliSpec.maxSpeed || 38.0, this.carState.speed + (heliSpec.accel || 18.5) * dt);
    } else if (throttle < 0) {
      this.carState.speed = Math.max(-14.0, this.carState.speed - 16.0 * dt);
    } else {
      const airDrag = (2.5 + Math.abs(this.carState.speed) * 0.45) * dt;
      if (Math.abs(this.carState.speed) <= airDrag) this.carState.speed = 0;
      else this.carState.speed -= Math.sign(this.carState.speed) * airDrag;
    }

    // Hardcore Heron flight physics: strong tail-rotor torque pull + gusting crosswinds + heavy cyclic drift!
    const torqueDrift = isGrounded ? 0 : Math.sin(this.elapsedSec * 1.35) * 0.04;
    this.carState.steer = THREE.MathUtils.lerp(this.carState.steer, yawInput, Math.min(1, dt * 4.2));
    this.carState.yaw += (this.carState.steer * (isGrounded ? 0.45 : 1.95) + torqueDrift) * dt;

    const fwdX = Math.sin(this.carState.yaw);
    const fwdZ = Math.cos(this.carState.yaw);
    const altWind = 0.6 + Math.min(1.2, this.carState.y * 0.015);
    const windX = isGrounded ? 0 : (Math.sin(this.elapsedSec * 0.72) + Math.cos(this.elapsedSec * 1.9) * 0.45) * altWind;
    const windZ = isGrounded ? 0 : (Math.cos(this.elapsedSec * 0.58) + Math.sin(this.elapsedSec * 1.6) * 0.45) * altWind;
    const desiredVx = fwdX * this.carState.speed + windX;
    const desiredVz = fwdZ * this.carState.speed + windZ;
    const blend = 1 - Math.exp(-1.55 * dt);
    this.carState.vx = THREE.MathUtils.lerp(this.carState.vx, desiredVx, blend);
    this.carState.vz = THREE.MathUtils.lerp(this.carState.vz, desiredVz, blend);

    const prevVy = this.carState.vy;
    let nextY = THREE.MathUtils.clamp(this.carState.y + this.carState.vy * dt, 0, 140);
    // 2-step swept building collision at radius=3.8m so helicopters NEVER clip through buildings!
    let curX = this.carState.x;
    let curZ = this.carState.z;
    let collidedAny = false;
    const steps = Math.hypot(this.carState.vx * dt, this.carState.vz * dt) > 1.2 ? 2 : 1;
    for (let s = 0; s < steps; s++) {
      const stepRes = this._resolveHelicopterCollision(
        curX + (this.carState.vx * dt) / steps,
        curZ + (this.carState.vz * dt) / steps,
        nextY,
        3.8
      );
      curX = stepRes.x;
      curZ = stepRes.z;
      if (stepRes.collided) collidedAny = true;
    }
    let nextX = curX;
    let nextZ = curZ;

    // Rooftop & Mountain Terrain landing support + harsh hard-landing rotor/skid damage!
    const nextTerrainY = this._getTerrainY(nextX, nextZ);
    const rooftopY = this._getRooftopHeightAt(nextX, nextZ, Math.max(this.carState.y, nextY));
    const onLand = nextTerrainY > 0.05 || isPointOnLand(nextX, nextZ, 0.8);
    const minFloorY = rooftopY > 0 ? Math.max(rooftopY, nextTerrainY) : onLand ? nextTerrainY : 0.75;
    if (nextY <= minFloorY) {
      if (prevVy < -6.2) {
        const crashDmg = Math.round(Math.abs(prevVy) * 3.1);
        this.sfx.playCrash?.(Math.min(1.2, Math.abs(prevVy) / 14));
        this.cameraDirector.addShake(0.45);
        this._applyVehicleSelfDamage(entry, crashDmg, 'hood');
      }
      nextY = minFloorY;
      if (this.carState.vy < 0) this.carState.vy = 0;
    }

    if (collidedAny) {
      if (Math.abs(this.carState.speed) > 7) {
        this.sfx.playCrash(Math.min(1.0, Math.abs(this.carState.speed) / 26));
        this.effects?.spawnWallSparks?.(nextX, nextY + 1.2, nextZ);
        this.cameraDirector.addShake(0.32);
        this._applyVehicleSelfDamage(entry, Math.round(Math.max(8, Math.abs(this.carState.speed) * 0.7)), 'hood');
      }
      this.carState.speed *= 0.3;
      this.carState.vx *= -0.25;
      this.carState.vz *= -0.25;
    }

    this.carState.x = nextX;
    this.carState.y = nextY;
    this.carState.z = nextZ;
    this.carState.drifting = false;
    this.carState.nitroActive = false;

    const agl = Math.max(0, nextY - minFloorY);
    this.heliAgl = Math.round(agl);
    this.heliCanLand = rooftopY > 0 || onLand;
    this.heliMode =
      agl <= 0.35
        ? 'LANDED'
        : this.carState.vy > 1.5
          ? 'CLIMB'
          : this.carState.vy < -1.5
            ? 'DESCEND'
            : Math.abs(this.carState.speed) > 6
              ? 'CRUISE'
              : 'HOVER';

    this.localState.x = nextX;
    this.localState.y = nextY;
    this.localState.z = nextZ;
    this.localState.yaw = this.carState.yaw;

    entry.current.x = nextX;
    entry.current.y = nextY;
    entry.current.z = nextZ;
    entry.current.yaw = this.carState.yaw;
    entry.current.speed = this.carState.speed;
    entry.current.steer = this.carState.steer;
    entry.rig.group.position.set(nextX, nextY, nextZ);
    entry.rig.group.rotation.y = this.carState.yaw;

    // Smooth helicopter forward pitch tilt & coordinated bank angle (auto-levels cleanly on touchdown!)
    const airborneFactor = Math.min(1, agl / 1.8);
    const targetPitch = THREE.MathUtils.clamp(this.carState.speed * 0.0068, -0.20, 0.26) * airborneFactor;
    const targetBank = -this.carState.steer * 0.30 * airborneFactor;
    entry.rig.group.rotation.x = THREE.MathUtils.lerp(
      entry.rig.group.rotation.x,
      targetPitch,
      Math.min(1, dt * 6.5)
    );
    entry.rig.group.rotation.z = THREE.MathUtils.lerp(
      entry.rig.group.rotation.z,
      targetBank,
      Math.min(1, dt * 6.5)
    );

    entry.rig.updateVisuals({
      speed: this.heliRotorSpin * (20 + Math.abs(this.carState.speed) * 0.65),
      steer: this.carState.steer,
      drifting: false,
      nitro: false,
      occupied: true,
      headlightsOn: this.headlightsOn,
      altitude: nextY,
      dt,
    });

    // Update downward-projected ground/rooftop Landing Reticle Ring!
    if (this.heliLandingRing) {
      const showRing = agl > 0.35;
      this.heliLandingRing.group.visible = showRing;
      if (showRing) {
        this.heliLandingRing.group.position.set(nextX, minFloorY + 0.08, nextZ);
        const s = 1 + Math.min(0.65, agl * 0.012);
        this.heliLandingRing.group.scale.set(s, 1, s);
        this.heliLandingRing.outerMat.color.setHex(this.heliCanLand ? 0x4ade80 : 0xf59e0b);
        this.heliLandingRing.outerMat.opacity = Math.max(0.22, 0.78 - agl * 0.004);
      }
    }

    if ((Math.abs(this.carState.speed) > 3.5 || Math.abs(this.carState.steer) > 0.2) && !this.mouseDown) {
      const targetCamYaw = this.carState.yaw + (this.carState.speed >= -1.5 ? Math.PI : 0);
      this.camYaw = lerpAngle(this.camYaw, targetCamYaw, Math.min(1, dt * 2.2));
    }

    // Rotor downwash dust/spray when hovering low over land or water
    this.waterWakeTimer -= dt;
    if (agl > 0.25 && agl < 6.5 && this.waterWakeTimer <= 0) {
      this.waterWakeTimer = 0.085;
      const washColor = this.heliCanLand ? '#e2e8f0' : '#67e8f9';
      const ang = Math.random() * Math.PI * 2;
      this.effects.spawnDriftPuff(nextX + Math.cos(ang) * 2.1, nextZ + Math.sin(ang) * 2.1, washColor);
    }

    // Authentic rhythmic helicopter turbine + rotor chop sound!
    const liftLoad = ascend ? 1.0 : Math.abs(throttle) > 0 ? 0.65 : agl > 0.35 ? 0.4 : 0.15;
    this.sfx.updateEngine(true, Math.min(1, this.heliRotorSpin * (0.4 + liftLoad * 0.6)), false, 'heli');
    this.sfx.updateHelicopterAudio?.(true, this.heliRotorSpin, liftLoad, this.carState.speed);
  }

  _updateLocalDriving(dt) {
    const entry = this.vehicles.get(this.localState.vehicleId);
    if (!entry) return;

    // Complete pending drive-by reload seamlessly while driving/riding
    if (this.reloadingUntil > 0 && performance.now() >= this.reloadingUntil) {
      const rw = this._driveByReloadWeapon || (this.localState.weapon === 'pistol' ? 'pistol' : 'smg');
      const rStats = WEAPON_STATS[rw];
      if (rStats && rStats.magSize > 0) {
        const curMag = this.ammo[rw] ?? 0;
        const need = Math.max(0, rStats.magSize - curMag);
        const take = Math.min(need, this.reserveAmmo[rw] ?? 0);
        this.ammo[rw] = curMag + take;
        this.reserveAmmo[rw] = Math.max(0, (this.reserveAmmo[rw] ?? 0) - take);
      }
      this.reloadingUntil = 0;
      this._driveByReloadWeapon = null;
      this.lastHudEmit = 0;
    }

    // Co-Op Passenger mode: follow vehicle position smoothly & allow Drive-By shooting!
    if (this.localSeatRole === 'passenger') {
      this.carState.x = entry.current.x;
      this.carState.y = entry.current.y || 0;
      this.carState.z = entry.current.z;
      this.carState.yaw = entry.current.yaw;
      this.carState.speed = entry.current.speed || 0;
      this.localState.x = entry.current.x;
      this.localState.y = entry.current.y || 0;
      this.localState.z = entry.current.z;
      this.localState.yaw = entry.current.yaw;
      if (this.mouseDown && this.inputEnabled && !this.introActive) {
        this._tryDriveByOrTankFire();
      }
      const ride = getVehicleSpec(entry.meta.model);
      const isHeliRide = isHeliModel(entry.meta.model);
      const profile = isHeliRide ? 'heli' : isPlaneModel(entry.meta.model) ? 'prop' : ride.soundProfile || 'sedan';
      const revs = Math.min(1, Math.abs(this.carState.speed) / Math.max(12, ride.maxSpeed || 32));
      this.sfx.updateEngine(true, revs, false, profile);
      if (isHeliRide) this.sfx.updateHelicopterAudio?.(true, 1, 0, this.carState.speed);
      return;
    }

    if (isHeliModel(entry.meta.model)) {
      this._updateHelicopterFlight(dt, entry);
      return;
    }
    if (isPlaneModel(entry.meta.model)) {
      this._updateAirplaneFlight(dt, entry);
      return;
    }

    let throttle = 0;
    let steerInput = 0;
    let handbrake = false;
    let wantNitro = false;

    if (this.inputEnabled && !this.introActive) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
      handbrake = this.keys.has('Space');
      wantNitro = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && throttle > 0 && this.nitroCharge > 2;
    }

    if (this.mouseDown && this.inputEnabled && !this.introActive) {
      this._tryDriveByOrTankFire();
    }

    const spec = getVehicleSpec(entry.meta.model);
    const outOfFuel = this._updateVehicleFuel(dt, entry, Math.abs(throttle), wantNitro, false);
    if (outOfFuel) wantNitro = false;

    const isBike = isBikeModel(entry.meta.model);
    const isTank = entry.meta.model === 'rhino';
    const isBoat = isBoatModel(entry.meta.model);
    const playerMass = spec.mass || (isTank ? 18000 : isBike ? 220 : 1450);
    const turboMult = entry.meta.turbo ? 1.14 : 1.0;
    const accel = (spec.accel || CAR_ACCEL) * turboMult * (outOfFuel ? 0.25 : 1.0);
    const brakeRate = spec.brake || CAR_BRAKE;
    const baseMaxSpd = outOfFuel ? 3.5 : (spec.maxSpeed || CAR_MAX_SPEED) * turboMult;
    const nitroMaxSpd = outOfFuel ? 3.5 : (spec.nitroSpeed || (spec.maxSpeed || CAR_MAX_SPEED) * 1.18) * turboMult;
    const maxRev = outOfFuel ? 3.5 : (spec.reverseSpeed || 12) * turboMult;
    const turnRate = spec.turnRate || CAR_STEER_RATE;
    const vehicleRadius = spec.radius || (isTank ? 2.5 : isBoat ? 2.6 : isBike ? 1.15 : 1.85);
    const minSepCar = vehicleRadius + 1.55;

    if (wantNitro) {
      this.nitroCharge = Math.max(0, this.nitroCharge - dt * 28);
      this.carState.speed += accel * 1.9 * dt;
    } else {
      const nitroRate = this.ownedPerks?.has('perk_driver') ? 15.0 : 7.5;
      this.nitroCharge = Math.min(100, this.nitroCharge + dt * nitroRate);
      if (throttle > 0) {
        this.carState.speed += (this.carState.speed < 0 ? brakeRate : enginePull(accel, this.carState.speed, baseMaxSpd)) * dt;
      } else if (throttle < 0) {
        this.carState.speed -= (this.carState.speed > 0 ? brakeRate : enginePull(accel * 0.7, -this.carState.speed, maxRev)) * dt;
      } else {
        // Water stops a hull much sooner at speed than at a crawl
        const drag = (isBoat ? 1.5 + Math.abs(this.carState.speed) * 0.35 : CAR_DRAG) * dt;
        if (Math.abs(this.carState.speed) <= drag) this.carState.speed = 0;
        else this.carState.speed -= Math.sign(this.carState.speed) * drag;
      }
    }

    const drifting = handbrake && Math.abs(this.carState.speed) > 7.5;
    if (drifting) {
      this.carState.speed *= Math.max(0, 1 - 0.6 * dt);
      if (!isBoat && this.carState.y < 0.35 && onRoad(this.carState.x, this.carState.z)) {
        this.sfx.playTireScreech?.();
      }
    } else if (handbrake) {
      // At a crawl the handbrake simply holds the car
      this.carState.speed -= Math.sign(this.carState.speed) * Math.min(Math.abs(this.carState.speed), brakeRate * dt);
    }

    const maxSpd = (wantNitro ? nitroMaxSpd : baseMaxSpd) * (this.flatTireTimer > 0 && !isBoat ? 0.66 : 1.0);
    const wasSpeed = Math.abs(this.carState.speed);
    this.carState.speed = THREE.MathUtils.clamp(this.carState.speed, -maxRev, maxSpd);
    this.easedOff = wasSpeed - Math.abs(this.carState.speed); // nitro let go or an empty tank: not a crash

    const speedNorm = Math.min(1, Math.abs(this.carState.speed) / (isBike ? 6.5 : 8));
    const reverseSign = this.carState.speed >= 0 ? 1 : -1;
    const turnMult = drifting ? CAR_DRIFT_STEER_MULT : 1.0;
    const flatWobble =
      this.flatTireTimer > 0 && !isBoat && Math.abs(this.carState.speed) > 4
        ? Math.sin(this.elapsedSec * 14) * 0.24
        : 0;
    // Heavy bodies answer the wheel later
    this.carState.steer = THREE.MathUtils.lerp(
      this.carState.steer,
      steerInput + flatWobble,
      Math.min(1, dt * (isBike ? 15 : playerMass > 3000 ? 5 : playerMass > 2000 ? 8 : 11))
    );
    let turn = this.carState.steer * steerRate(turnRate, this.carState.speed, drifting || isBoat, isBike ? 5 : 6) * turnMult * reverseSign;
    if (drifting) {
      // A slide can be held but never becomes a spin: the nose stops pulling away past about 50 degrees
      const slip = Math.atan2(this.carState.vx, this.carState.vz) - this.carState.yaw;
      const angle = Math.atan2(Math.sin(slip), Math.cos(slip));
      if (turn * angle < 0) turn *= THREE.MathUtils.clamp((0.95 - Math.abs(angle)) / 0.35, 0, 1);
    }
    this.carState.yaw += turn * dt;

    const fwdX = Math.sin(this.carState.yaw);
    const fwdZ = Math.cos(this.carState.yaw);
    const desiredVx = fwdX * this.carState.speed;
    const desiredVz = fwdZ * this.carState.speed;
    // Hulls skate wide on water; tyres hold
    const baseGrip = isBoat ? (spec.grip || 0.85) * 3 : spec.grip && spec.grip <= 2 ? 7.2 + spec.grip * 4.2 : (spec.grip || (isBike ? 11.5 : 9.5));
    // Grip comes back over a few tenths after a slide, so letting go of the handbrake does not snap the car straight
    const grip = drifting ? Math.max(2.1, baseGrip * 0.28) : Math.min(baseGrip, (this.carState.grip ?? baseGrip) + baseGrip * 1.8 * dt);
    this.carState.grip = grip;
    const blend = 1 - Math.exp(-grip * dt);

    this.carState.vx = THREE.MathUtils.lerp(this.carState.vx, desiredVx, blend);
    this.carState.vz = THREE.MathUtils.lerp(this.carState.vz, desiredVz, blend);

    const prevSpeed = Math.abs(this.carState.speed);
    const candX = this.carState.x + this.carState.vx * dt;
    const candZ = this.carState.z + this.carState.vz * dt;
    const solid = (x, z, r) =>
      isBoat
        ? this.collision.resolveBoatCircle(x, z, r)
        : this.cheats.seaways
          ? this._resolveSeawaysCircle(x, z, r)
          : this.collision.resolveVehicleBuildingOnly(x, z, r);
    const bodyRadius = isBoat ? 2.6 : vehicleRadius;
    const res = resolveVehicleBody(entry.meta.model, candX, candZ, this.carState.yaw, bodyRadius, solid);
    let nextX = res.x;
    let nextZ = res.z;

    if (res.collided) {
      const impactSpeed = Math.abs(this.carState.speed);
      if (isBoat) {
        // Strict water-only shoreline/seawall/pier bounce: gently damp speed & slide cleanly along the water edge!
        const pushX = nextX - candX;
        const pushZ = nextZ - candZ;
        const pushLen = Math.hypot(pushX, pushZ);
        if (pushLen > 0.0001) {
          const nx = pushX / pushLen;
          const nz = pushZ / pushLen;
          const vn = this.carState.vx * nx + this.carState.vz * nz;
          if (vn < 0) {
            this.carState.vx -= vn * nx * 1.12;
            this.carState.vz -= vn * nz * 1.12;
          }
        }
        if (impactSpeed > 8.5) {
          this.effects?.spawnDriftPuff?.(nextX, nextZ, '#a5f3fc');
          this.sfx.playWaterSplash?.();
          this.cameraDirector.addShake(Math.min(0.22, impactSpeed * 0.0075));
        }
        this.carState.speed *= 0.8;
        this.carState.vx *= 0.86;
        this.carState.vz *= 0.86;
      } else {
        const push = Math.hypot(nextX - candX, nextZ - candZ);
        const nx = push > 1e-4 ? (nextX - candX) / push : -fwdX;
        const nz = push > 1e-4 ? (nextZ - candZ) / push : -fwdZ;
        const into = slideAlong(this.carState, nx, nz, dt);
        const hitX = nextX - nx * vehicleRadius * 0.85;
        const hitZ = nextZ - nz * vehicleRadius * 0.85;
        if (into > 7.5) {
          // Real crash damage + localized hood damage on hard impacts!
          if (into > 13.5) {
            this._applyVehicleSelfDamage(entry, Math.round((into - 11.5) * 1.45), 'hood');
          }
          const hitWall = into > 11;
          this.effects?.spawnSparks?.(hitX, this.carState.y + 0.72, hitZ, hitWall ? 9 : 6);
          this.sfx.playCrash(Math.min(1.2, into / 26));
          if (hitWall) {
            if (typeof this.cameraDirector?.addTrauma === 'function') {
              this.cameraDirector.addTrauma(0.28);
            } else {
              this.cameraDirector?.addShake?.(Math.max(0.28, Math.min(0.45, into * 0.014)));
            }
          } else {
            this.cameraDirector?.addShake?.(Math.min(0.26, into * 0.014));
          }
        } else if (Math.abs(this.carState.speed) > 8 && this.elapsedSec - (this._scrapeAt || 0) > 0.09) {
          this._scrapeAt = this.elapsedSec;
          this.effects?.spawnSparks?.(hitX, this.carState.y + 0.5, hitZ, 2);
        }
      }
    }

    for (const [otherId, other] of this.vehicles.entries()) {
      if (otherId === this.localState.vehicleId) continue;
      const otherSpec = getVehicleSpec(other.meta.model);
      if (Math.abs(nextX - other.current.x) + Math.abs(nextZ - other.current.z) > 14) continue;
      // Body to body, so a parked car can be passed as close as it looks
      const wide = halfWidth(entry.meta.model);
      const otherWide = halfWidth(other.meta.model);
      const gap = bodyGap(
        other.current.x, other.current.z, other.current.yaw || 0, halfLength(other.meta.model) - otherWide,
        nextX, nextZ, this.carState.yaw, halfLength(entry.meta.model) - wide, _vehicleGap
      );
      const dx = gap.x;
      const dz = gap.z;
      const d = gap.d;
      const minSep = wide + otherWide;
      if (d > 0.001 && d < minSep) {
        const nx = dx / d;
        const nz = dz / d;
        const otherMass = otherSpec.mass || 1450;
        const massRatio = otherMass / (playerMass + otherMass);
        nextX += nx * (minSep - d);
        nextZ += nz * (minSep - d);
        const impactSpd = -(this.carState.vx * nx + this.carState.vz * nz);
        if (impactSpd > 7.5) {
          const hitX = nextX - nx * (vehicleRadius * 0.85);
          const hitZ = nextZ - nz * (vehicleRadius * 0.85);
          const intensity = Math.min(1.0, (impactSpd / 24) * (0.55 + massRatio));
          this.effects?.spawnSparks?.(hitX, this.carState.y + 0.72, hitZ, impactSpd > 11 ? 10 : 6);
          if (typeof this.sfx.playHeavyCrash === 'function') this.sfx.playHeavyCrash(intensity);
          else this.sfx.playCrash(intensity);
          if (!isTank && impactSpd > 11.5) {
            this._applyVehicleSelfDamage(entry, Math.max(3, Math.round((impactSpd - 9) * massRatio * 1.45)), 'hood');
          }
          if (typeof this.cameraDirector?.addTrauma === 'function') {
            this.cameraDirector.addTrauma(Math.min(0.45, 0.18 + intensity * 0.28));
          } else {
            this.cameraDirector?.addShake?.(0.28);
          }
          if (!isTank) {
            const keepSpd = Math.max(0.28, 1 - massRatio * 0.72);
            this.carState.speed *= keepSpd;
            this.carState.vx = this.carState.vx * keepSpd + nx * impactSpd * massRatio * 0.38;
            this.carState.vz = this.carState.vz * keepSpd + nz * impactSpd * massRatio * 0.38;
          }
        } else if (!isTank) {
          slideAlong(this.carState, nx, nz, dt);
        }
      }
    }

    if (isBoat) {
      const waterGuard = resolveVehicleBody(entry.meta.model, nextX, nextZ, this.carState.yaw, bodyRadius, solid);
      nextX = waterGuard.x;
      nextZ = waterGuard.z;
    }

    // Physical collisions with AI traffic, sidewalk pedestrians & breakable street props (land vehicles only)
    if (!isBoat && this.carState.y < 1.35) {
      const nowBump = performance.now();

      // 1. Pedestrian run-over physics + SPD crime trigger
      if (Math.abs(this.carState.speed) > 1.8) {
        const pedRes = this.traffic?.hitPedestriansByVehicle?.(
          nextX,
          nextZ,
          this.carState.yaw,
          this.carState.speed,
          isTank ? 2.6 : 1.9
        );
        const pedHits = Array.isArray(pedRes)
          ? pedRes.length
          : pedRes?.hits || pedRes?.count || (pedRes?.hit ? 1 : 0);
        if (pedHits > 0) {
          this.sfx.playPedHit();
          this.cameraDirector.addShake(Math.min(0.4, 0.16 + pedHits * 0.08));
          this._reportCrime(1);
        }
      }

      // 2. Real Mass-Based Newton's 3rd Law Traffic Car Collisions (no paper-light flying cars!)
      if (typeof this.traffic?.collidePlayerVehicleWithTraffic === 'function') {
        const carRes = this.traffic.collidePlayerVehicleWithTraffic(
          nextX,
          nextZ,
          this.carState.vx,
          this.carState.vz,
          vehicleRadius,
          isTank,
          playerMass,
          this.carState.yaw,
          entry.meta.model
        );
        if (carRes?.hit) {
          if (!isTank) {
            nextX += carRes.pushX || 0;
            nextZ += carRes.pushZ || 0;
            const otherMass = carRes.otherMass || 1450;
            const massRatio = otherMass / (playerMass + otherMass);
            const keepFactor = Math.max(0.25, 1 - massRatio * 0.72);
            this.carState.speed *= keepFactor;
            if (Number.isFinite(carRes.recoilVx) && Number.isFinite(carRes.recoilVz)) {
              this.carState.vx = this.carState.vx * keepFactor + carRes.recoilVx * 0.65;
              this.carState.vz = this.carState.vz * keepFactor + carRes.recoilVz * 0.65;
            } else {
              this.carState.vx *= keepFactor;
              this.carState.vz *= keepFactor;
            }
          }
          const sp = carRes.sparkPos || { x: nextX + fwdX * 1.5, z: nextZ + fwdZ * 1.5 };
          const relSpd = carRes.relSpeed ?? prevSpeed;
          const intensity = carRes.crashIntensity ?? Math.min(1.0, Math.max(0.35, relSpd / 22));
          if (nowBump - this.lastTrafficBumpAt > 240) {
            this.lastTrafficBumpAt = nowBump;
            this.effects?.spawnSparks?.(sp.x, this.carState.y + 0.72, sp.z, relSpd > 11 ? 10 : 6);
            if (typeof this.sfx.playHeavyCrash === 'function') {
              this.sfx.playHeavyCrash(intensity);
            } else {
              this.sfx.playCrash(Math.min(1.2, intensity));
            }
            if (!isTank && relSpd > 10.5) {
              const otherMass = carRes.otherMass || 1450;
              const massRatio = otherMass / (playerMass + otherMass);
              this._applyVehicleSelfDamage(entry, Math.max(3, Math.round((relSpd - 8.5) * massRatio * 1.55)), 'hood');
            }
            if (relSpd > 10 && typeof this.cameraDirector?.addTrauma === 'function') {
              this.cameraDirector.addTrauma(Math.min(0.48, 0.22 + intensity * 0.26));
            } else {
              this.cameraDirector?.addShake?.(isTank ? 0.36 : 0.28);
            }
          }
          if (Array.isArray(carRes.exploded) && carRes.exploded.length > 0) {
            for (let i = 0; i < carRes.exploded.length; i++) {
              const ex = carRes.exploded[i];
              if (this.effects?.spawnExplosion) this.effects.spawnExplosion(ex.x, 0.8, ex.z);
              else this.effects?.spawnWallSparks?.(ex.x, 0.8, ex.z);
              this._applyExplosionDamageToPlayer(ex.x, 0.8, ex.z, 10.5, 82, 'Vehicle Explosion');
              if (ex.isSecuricar) {
                this.onToast?.('💰 SOLMAR VAULTLINE BREACHED! Grab the cash bundles on the road!');
                this._registerCombo('Vaultline Heist');
              }
            }
            this.sfx.playExplosion();
            this.cameraDirector.addShake(0.62);
            this._reportCrime(2);
          }
        }
      } else {
        const trafficCars = this.traffic?.getCarPositions?.() || [];
        for (let i = 0; i < trafficCars.length; i++) {
          const tc = trafficCars[i];
          const dx = nextX - tc.x;
          const dz = nextZ - tc.z;
          const d = Math.hypot(dx, dz);
          const minSep = 3.1;
          if (d > 0.001 && d < minSep) {
            const push = minSep - d;
            if (!isTank) {
              nextX += (dx / d) * push;
              nextZ += (dz / d) * push;
            }
            tc.ref.curSpeed = 0;
            if ((prevSpeed > 11 || Math.abs(this.carState.speed) > 7.5) && nowBump - this.lastTrafficBumpAt > 450) {
              this.lastTrafficBumpAt = nowBump;
              const hitX = nextX - (dx / d) * (vehicleRadius * 0.85);
              const hitZ = nextZ - (dz / d) * (vehicleRadius * 0.85);
              this.effects?.spawnSparks?.(hitX, this.carState.y + 0.72, hitZ, 9);
              this.sfx.playCrash(0.75);
              if (typeof this.cameraDirector?.addTrauma === 'function') {
                this.cameraDirector.addTrauma(0.28);
              } else {
                this.cameraDirector?.addShake?.(0.28);
              }
            }
            if (!isTank) this.carState.speed *= 0.68;
          }
        }
      }

      // 2b. Breakable Street Lamp Poles (stalbalar!) — snap & tumble on speed impact, solid when creeping!
      const poleHit = this.world?.hitBreakablePoles?.(
        nextX,
        nextZ,
        this.carState.vx,
        this.carState.vz,
        vehicleRadius,
        playerMass
      );
      if (poleHit?.hitCount > 0) {
        const loss = THREE.MathUtils.clamp(poleHit.speedLossFactor ?? 0.18, 0.04, 0.42);
        const keep = 1 - loss;
        this.carState.speed *= keep;
        this.carState.vx *= keep;
        this.carState.vz *= keep;
        if (nowBump - this._lastPoleSnapAt > 120) {
          this._lastPoleSnapAt = nowBump;
          this.sfx.playPoleSnap?.();
          this.effects?.spawnSparks?.(poleHit.hitX ?? nextX, this.carState.y + 0.9, poleHit.hitZ ?? nextZ, 8);
          this.cameraDirector?.addShake?.(Math.min(0.32, 0.14 + loss * 0.6));
          if (!isTank) {
            this._applyVehicleSelfDamage(entry, Math.max(2, Math.round(loss * 26)), 'hood');
          }
        }
      } else if (poleHit && (poleHit.pushX || poleHit.pushZ)) {
        nextX += poleHit.pushX;
        nextZ += poleHit.pushZ;
        this.carState.speed *= 0.6;
      }

      // 3. Smashable Fire Hydrants (water geysers!) & street props
      if (Math.abs(this.carState.speed) > 3.2) {
        const broken = this.world?.hitBreakableProps?.(nextX, nextZ, isTank ? 2.7 : 2.1);
        const brokenList = Array.isArray(broken)
          ? broken
          : Array.isArray(broken?.hydrants)
            ? broken.hydrants
            : [];
        if (brokenList.length > 0) {
          for (let i = 0; i < brokenList.length; i++) {
            const h = brokenList[i];
            const isHydrant = !h.type || h.type === 'hydrant' || h.kind === 'hydrant';
            if (isHydrant) {
              this.effects?.spawnWaterGeyser?.(h.x, h.z);
              this.sfx.playHydrantSplash();
              this.onToast?.('💦 Hydrant Smashed!');
            } else {
              if (this.effects?.spawnSparks) this.effects.spawnSparks(h.x, 0.7, h.z);
              else this.effects?.spawnWallSparks?.(h.x, 0.7, h.z);
              this.sfx.playCrash(0.45);
            }
          }
          this.cameraDirector.addShake(0.2);
        }

        // 3b. Explosive Red Fuel Barrels rammed at speed
        if (Math.abs(this.carState.speed) > 6.5 || isTank) {
          const hitBarrels = this.world?.hitExplosiveBarrelByCircle?.(nextX, nextZ, isTank ? 2.8 : 2.1) || [];
          for (const hb of hitBarrels) {
            this._detonateExplosiveBarrel(hb.x, hb.z);
          }
        }
      }

      // Physical collision with SPD police cruisers & SWAT vans
      for (const cop of this.policeUnits.values()) {
        if (!cop.meta.alive || cop.meta.kind === 'officer') continue;
        const dx = nextX - cop.current.x;
        const dz = nextZ - cop.current.z;
        const d = Math.hypot(dx, dz);
        const minSep = 3.2;
        if (d > 0.001 && d < minSep) {
          const push = minSep - d;
          if (!isTank) {
            nextX += (dx / d) * push;
            nextZ += (dz / d) * push;
          }
          if ((prevSpeed > 11 || Math.abs(this.carState.speed) > 8) && nowBump - this.lastTrafficBumpAt > 450) {
            this.lastTrafficBumpAt = nowBump;
            const hitX = nextX - (dx / d) * (vehicleRadius * 0.85);
            const hitZ = nextZ - (dz / d) * (vehicleRadius * 0.85);
            this.effects?.spawnSparks?.(hitX, this.carState.y + 0.72, hitZ, 9);
            this.sfx.playCrash(0.8);
            if (typeof this.cameraDirector?.addTrauma === 'function') {
              this.cameraDirector.addTrauma(0.28);
            } else {
              this.cameraDirector?.addShake?.(0.32);
            }
          }
          if (!isTank) this.carState.speed *= 0.62;
        }
      }

      // 4. Run over Mission Guards, Boss Thorne, SWAT & Rampage Gangsters with cars!
      const curSpdAbs = Math.abs(this.carState.speed);
      if (this.missionGuards.size > 0 && curSpdAbs > (isTank ? 2.0 : 9.0)) {
        const hitRadius = isTank ? 3.2 : 2.4;
        for (const g of this.missionGuards.values()) {
          if (!g.alive) continue;
          const gPos = g.rig.group.position;
          const d = Math.hypot(nextX - gPos.x, nextZ - gPos.z);
          if (d <= hitRadius && nowBump - (g.lastRamAt || 0) > 420) {
            g.lastRamAt = nowBump;
            const ramDmg = Math.round(Math.max(isTank ? 180 : 0, curSpdAbs * 3.8));
            this.sfx.playPedHit();
            this.effects?.spawnPedImpactBurst?.(gPos.x, 1.0, gPos.z);
            this.cameraDirector?.addShake?.(Math.min(0.42, 0.18 + curSpdAbs * 0.008));
            this._damageMissionGuard(g, ramDmg, gPos.x, 1.2, gPos.z, 'ROADKILL!');
          }
        }
      }

      // 5. High-speed vehicle ramming against Mission Target Vehicles (Convoy & Supply Trucks)
      if (this.missionTargets.size > 0) {
        const targetSep = minSepCar + 0.35;
        for (const tVeh of this.missionTargets.values()) {
          if (!tVeh.alive) continue;
          const dx = nextX - tVeh.x;
          const dz = nextZ - tVeh.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.001 && d < targetSep) {
            const push = targetSep - d;
            if (!isTank) {
              nextX += (dx / d) * push;
              nextZ += (dz / d) * push;
            }
            const impactSpd = Math.max(prevSpeed, curSpdAbs);
            if (impactSpd > (isTank ? 2.0 : 8.0) && nowBump - (tVeh.lastRamAt || 0) > 360) {
              tVeh.lastRamAt = nowBump;
              const hitX = nextX - (dx / d) * (vehicleRadius * 0.85);
              const hitZ = nextZ - (dz / d) * (vehicleRadius * 0.85);
              const ramDmg = Math.round(isTank ? 110 : impactSpd * 2.2);
              this.sfx.playCrash(Math.min(1.2, impactSpd / 20));
              this.cameraDirector?.addShake?.(Math.min(0.48, impactSpd * 0.015));
              this._damageMissionTarget(tVeh, ramDmg, hitX, 0.9, hitZ);
            }
            if (!isTank) this.carState.speed *= 0.74;
          }
        }
      }

      // 6. Physical side-by-side contact with Live AI Street Racing Rivals
      for (let i = 0; i < this.raceRivals.length; i++) {
        const rv = this.raceRivals[i];
        const dx = nextX - rv.x;
        const dz = nextZ - rv.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < minSepCar) {
          const push = (minSepCar - d) * 0.65;
          if (!isTank) {
            nextX += (dx / d) * push;
            nextZ += (dz / d) * push;
            this.carState.speed *= 0.88;
          }
          if (curSpdAbs > 9 && nowBump - this.lastTrafficBumpAt > 350) {
            this.lastTrafficBumpAt = nowBump;
            const hitX = nextX - (dx / d) * (vehicleRadius * 0.85);
            const hitZ = nextZ - (dz / d) * (vehicleRadius * 0.85);
            this.effects?.spawnSparks?.(hitX, this.carState.y + 0.72, hitZ, 7);
            this.sfx.playCrash(0.6);
            this.cameraDirector?.addShake?.(0.2);
          }
        }
      }
    }

    if (wantNitro && !this.wasNitroActive) {
      this.cameraDirector.addShake(0.18);
      if (!isBoat && !isTank) {
        const exX = nextX - fwdX * (isBike ? 1.15 : 2.15);
        const exZ = nextZ - fwdZ * (isBike ? 1.15 : 2.15);
        this.effects?.spawnExhaustPop?.(exX, this.carState.y + 0.44, exZ, this.carState.yaw);
        this.sfx.playExhaustPop?.();
      }
    }
    const throttlingFastNow = throttle > 0 && Math.abs(this.carState.speed) > 19;
    if (this._wasThrottlingFast && throttle <= 0 && !isBoat && !isTank && Math.abs(this.carState.speed) > 17) {
      const exX = nextX - fwdX * (isBike ? 1.15 : 2.15);
      const exZ = nextZ - fwdZ * (isBike ? 1.15 : 2.15);
      this.effects?.spawnExhaustPop?.(exX, this.carState.y + 0.44, exZ, this.carState.yaw);
      this.sfx.playExhaustPop?.();
    }
    this._wasThrottlingFast = throttlingFastNow;
    this.wasNitroActive = wantNitro;

    // Neon Stunt Ramp + Mt. Solmar Highlands Terrain Elevation + Water Immersion & Sinking Physics!
    const rampInfo = isBoat
      ? { onRamp: false, height: 0, launchVzBoost: 0, rampName: null }
      : this.stunts.sampleRampHeight(nextX, nextZ);
    const terrainFloorY = isBoat ? 0 : this._getTerrainY(nextX, nextZ);
    const inOpenWater = !isBoat && !this.cheats.seaways && terrainFloorY <= 0.02 && isPointInWater(nextX, nextZ, 0.2);
    const speedAbs = Math.abs(this.carState.speed);
    // SKYTRAFFIC cheat: low-gravity flying car lift & glide above 14 speed (cars only)
    if (!isBoat && this.cheats.flyingCars && speedAbs > 14 && throttle > 0 && this.carState.y < 32) {
      this.carState.vy = Math.min(11.5, this.carState.vy + 16.5 * dt);
    }

    if (isBoat) {
      this.carState.y = 0;
      this.carState.vy = 0;
      this.carState.airTime = 0;
      this.carState.stuntActive = false;
      this.carState.wasOnRamp = false;
      this.carState.lastRampName = null;
      this._submergedSec = 0;
    } else if (inOpenWater && this.carState.y <= 0.45) {
      // Cars & motorcycles CAN drive straight into water! Heavy drag, splashing & sinking physics!
      this.carState.speed *= Math.max(0, 1 - 2.6 * dt);
      this.carState.vx *= Math.max(0, 1 - 2.4 * dt);
      this.carState.vz *= Math.max(0, 1 - 2.4 * dt);
      this.carState.y = THREE.MathUtils.lerp(this.carState.y, -2.15, Math.min(1, dt * 1.15));
      this.carState.vy = 0;
      this.carState.wasOnRamp = false;
      this.carState.stuntActive = false;
      if (this.waterWakeTimer <= 0) {
        this.waterWakeTimer = 0.09;
        this.effects?.spawnDriftPuff?.(nextX, nextZ, '#67e8f9');
        this.sfx.playWaterSplash?.();
      }
      if (this.carState.y < -0.58) {
        entry.meta.submerged = true;
        this._submergedSec = (this._submergedSec || 0) + dt;
        if (this._submergedSec >= 1.55) {
          this._submergedSec = 0;
          this.onToast?.('🌊 Vehicle flooded & sunk! Swim near it & press [R] to salvage it back onto shore!');
          this._toggleVehicle();
          return;
        }
      }
    } else if (rampInfo.onRamp && this.carState.y <= Math.max(terrainFloorY, rampInfo.height) + 0.4) {
      this._submergedSec = 0;
      entry.meta.submerged = false;
      this.carState.y = Math.max(terrainFloorY, rampInfo.height);
      this.carState.vy = 0;
      this.carState.airTime = 0;
      this.carState.wasOnRamp = true;
      this.carState.lastRampName = rampInfo.rampName;
      if (rampInfo.launchVzBoost > 0 && speedAbs > 13.5) {
        this.carState.vy = Math.max(
          this.carState.vy,
          rampInfo.launchVzBoost * Math.min(1.25, speedAbs / 24)
        );
        this.carState.stuntActive = true;
      }
    } else {
      this._submergedSec = 0;
      entry.meta.submerged = false;
      if (this.carState.wasOnRamp && this.carState.y > terrainFloorY + 0.55 && speedAbs > 12 && this.carState.vy <= 0.5) {
        this.carState.vy = Math.min(14, speedAbs * 0.42);
        this.carState.stuntActive = true;
      }
      this.carState.wasOnRamp = false;
      if (this.carState.y > terrainFloorY + 0.08 || this.carState.vy > 0) {
        this.carState.airTime += dt;
        const effectiveGravity = this.cheats.flyingCars ? GRAVITY * 0.26 : GRAVITY;
        this.carState.vy -= effectiveGravity * dt;
        if (this.cheats.flyingCars && speedAbs > 11 && this.carState.vy < -2.6) {
          this.carState.vy = -2.6; // Smooth aerodynamic glide
        }
        this.carState.y += this.carState.vy * dt;
        if (this.carState.y <= terrainFloorY) {
          this.carState.y = terrainFloorY;
          const impactVy = Math.abs(this.carState.vy);
          this.carState.vy = 0;
          if (impactVy > 5) {
            this.effects.spawnWallSparks(nextX, terrainFloorY + 0.35, nextZ);
            this.cameraDirector.addShake(Math.min(0.45, impactVy * 0.035));
          }
          if (this.carState.stuntActive && this.carState.airTime >= 0.62) {
            this._awardStuntBonus(this.carState.lastRampName, nextX, nextZ);
          }
          this.carState.airTime = 0;
          this.carState.stuntActive = false;
          this.carState.lastRampName = null;
        }
      } else {
        // Smoothly hug rising/falling Mt. Solmar Highland mountain road elevation!
        this.carState.y = THREE.MathUtils.lerp(this.carState.y, terrainFloorY, Math.min(1, dt * 14));
        if (Math.abs(this.carState.y - terrainFloorY) < 0.02) this.carState.y = terrainFloorY;
      }
    }

    // RZ-6 Wheelie pitch (nose up when popping nitro or hard throttle!)
    const wheelieTarget =
      isBike &&
      !drifting &&
      this.carState.y < 0.12 &&
      (wantNitro || (throttle > 0 && this.carState.speed > 7 && this.carState.speed < 28))
        ? wantNitro
          ? 0.38
          : 0.25
        : 0;
    this.wheeliePitch = THREE.MathUtils.lerp(this.wheeliePitch, wheelieTarget, Math.min(1, dt * 8));

    this.carState.x = nextX;
    this.carState.z = nextZ;
    this.carState.drifting = drifting;
    this.carState.nitroActive = wantNitro;

    this.localState.x = nextX;
    this.localState.y = this.carState.y;
    this.localState.z = nextZ;
    this.localState.yaw = this.carState.yaw;

    // Mt. Solmar Highlands terrain slope pitch/roll + realistic uphill gravity resistance & downhill coast!
    let slopePitch = 0;
    let slopeRoll = 0;
    if (!isBoat && !inOpenWater && terrainFloorY > 0.05 && this.carState.y <= terrainFloorY + 0.35) {
      const yAhead = this._getTerrainY(nextX + fwdX * 1.8, nextZ + fwdZ * 1.8);
      const yBehind = this._getTerrainY(nextX - fwdX * 1.8, nextZ - fwdZ * 1.8);
      const sideX = Math.cos(this.carState.yaw);
      const sideZ = -Math.sin(this.carState.yaw);
      const yRight = this._getTerrainY(nextX + sideX * 1.2, nextZ + sideZ * 1.2);
      const yLeft = this._getTerrainY(nextX - sideX * 1.2, nextZ - sideZ * 1.2);
      slopePitch = THREE.MathUtils.clamp(Math.atan2(yAhead - yBehind, 3.6), -0.34, 0.34);
      slopeRoll = THREE.MathUtils.clamp(Math.atan2(yRight - yLeft, 2.4), -0.26, 0.26);
      this.carState.speed = THREE.MathUtils.clamp(
        this.carState.speed - Math.sin(slopePitch) * 9.5 * dt,
        -maxRev,
        maxSpd
      );
    }

    entry.current.x = nextX;
    entry.current.y = this.carState.y;
    entry.current.z = nextZ;
    entry.current.yaw = this.carState.yaw;
    entry.current.speed = this.carState.speed;
    entry.current.steer = this.carState.steer;
    entry.rig.group.position.set(nextX, this.carState.y, nextZ);
    entry.rig.group.rotation.y = this.carState.yaw;
    const targetRotX =
      isBoat && this.carState.y <= 0.15
        ? -Math.min(0.14, Math.max(0, this.carState.speed * 0.0042))
        : this.carState.y > terrainFloorY + 0.25
          ? THREE.MathUtils.clamp(-this.carState.vy * 0.028, -0.34, 0.34)
          : rampInfo.onRamp
            ? -0.24
            : -slopePitch - this.wheeliePitch;
    entry.rig.group.rotation.x = THREE.MathUtils.lerp(entry.rig.group.rotation.x, targetRotX, Math.min(1, dt * 11));
    entry.rig.group.rotation.z = isBike
      ? THREE.MathUtils.lerp(entry.rig.group.rotation.z, -this.carState.steer * speedNorm * 0.32 + slopeRoll * 0.5, Math.min(1, dt * 10))
      : isBoat
        ? THREE.MathUtils.lerp(entry.rig.group.rotation.z, -this.carState.steer * speedNorm * 0.16, Math.min(1, dt * 7))
        : THREE.MathUtils.lerp(entry.rig.group.rotation.z, slopeRoll, Math.min(1, dt * 9));
    const isBrakingNow = Boolean((throttle < 0 && this.carState.speed > 0.5) || handbrake);
    const isReversingNow = this.carState.speed < -0.5;
    entry.rig.updateVisuals({
      speed: this.carState.speed,
      steer: this.carState.steer,
      drifting,
      nitro: wantNitro,
      occupied: true,
      headlightsOn: this.headlightsOn,
      altitude: this.carState.y,
      braking: isBrakingNow,
      reversing: isReversingNow,
      submerged: Boolean(entry.meta.submerged),
      customUnderglow: Boolean(entry.meta.customUnderglow),
      dt,
    });

    if (speedAbs > 3.5 && !this.mouseDown) {
      // Only a long, fast reverse swings the view round: a three-point turn must not
      this._reverseSec = this.carState.speed < -7 ? (this._reverseSec || 0) + dt : 0;
      const targetCamYaw = this.carState.yaw + (this._reverseSec > 1.4 ? 0 : Math.PI);
      this.camYaw = lerpAngle(this.camYaw, targetCamYaw, Math.min(1, dt * (2.4 + Math.min(2, speedAbs * 0.06))));
    }

    // Marlin Speedboat & DRYWHEELS churning cyan/white water wake sprites across Solmar Bay & Atlantic Ocean!
    this.waterWakeTimer -= dt;
    if (
      (isBoat || (this.cheats.seaways && !isPointOnLand(nextX, nextZ, 0))) &&
      this.carState.y < 0.35 &&
      Math.abs(this.carState.speed) > (isBoat ? 1.8 : 2.2)
    ) {
      if (this.waterWakeTimer <= 0) {
        this.waterWakeTimer = isBoat ? 0.045 : 0.055;
        const rearX = nextX - fwdX * (isBoat ? 2.1 : 1.55);
        const rearZ = nextZ - fwdZ * (isBoat ? 2.1 : 1.55);
        const sideX = Math.cos(this.carState.yaw) * (isBoat ? 1.05 : 0.95);
        const sideZ = -Math.sin(this.carState.yaw) * (isBoat ? 1.05 : 0.95);
        this.effects.spawnDriftPuff(rearX + sideX, rearZ + sideZ, '#00f0ff');
        this.effects.spawnDriftPuff(rearX - sideX, rearZ - sideZ, isBoat ? '#f8fafc' : '#a5f3fc');
      }
    }

    const hardBraking = (throttle < 0 && this.carState.speed > 10) || (handbrake && speedAbs > 6);
    const isLandVehicle = !isBoat && !isAircraftModel(entry.meta.model);
    const onGround = isLandVehicle && this.carState.y < 0.12 && (!this.cheats.seaways || isPointOnLand(nextX, nextZ, 0));
    const tarmac = onGround && onRoad(nextX, nextZ);

    // Marks lie along the way the car is really going, one piece for each metre covered
    const mark = (this._skidAt ||= { x: 0, z: 0 });
    if (tarmac && speedAbs > 7 && (drifting || hardBraking || (Math.abs(steerInput) > 0.5 && speedAbs > 26))) {
      const mx = nextX - mark.x;
      const mz = nextZ - mark.z;
      const moved = Math.hypot(mx, mz);
      if (moved >= 1.1) {
        if (moved < 3) {
          const way = Math.atan2(mx, mz);
          const rearX = (mark.x + nextX) / 2 - fwdX * 1.35;
          const rearZ = (mark.z + nextZ) / 2 - fwdZ * 1.35;
          const sideX = fwdZ * (isBike ? 0 : 0.78);
          const sideZ = -fwdX * (isBike ? 0 : 0.78);
          this.effects?.spawnSkidmark?.(rearX + sideX, rearZ + sideZ, way, isBike ? 0.22 : 0.26);
          if (!isBike) this.effects?.spawnSkidmark?.(rearX - sideX, rearZ - sideZ, way, 0.26);
        }
        mark.x = nextX;
        mark.z = nextZ;
      }
    }

    this.driftSmokeTimer -= dt;
    if (onGround && this.driftSmokeTimer <= 0) {
      const rearX = nextX - fwdX * (isBike ? 0.9 : 1.45);
      const rearZ = nextZ - fwdZ * (isBike ? 0.9 : 1.45);
      const sideX = fwdZ * (isBike ? 0 : 0.9);
      const sideZ = -fwdX * (isBike ? 0 : 0.9);
      const smoking = (drifting && Math.abs(this.carState.steer) > 0.15) || wantNitro || (hardBraking && speedAbs > 16);
      const dusty = !tarmac && speedAbs > 6;
      if (smoking || dusty) {
        this.driftSmokeTimer = smoking ? 0.05 : 0.09;
        // Off the tarmac it is dust: paler than the sand, bigger and thicker, so it shows against it
        const dust = !wantNitro && !tarmac;
        const tone = wantNitro ? '#00f0ff' : dust ? '#f0d3a0' : '#e2e8f0';
        const size = dust ? 3 : 1;
        const tint = dust ? 0.6 : 0.3;
        const thick = dust ? 0.95 : 0.8;
        this.effects.spawnDriftPuff(rearX + sideX, rearZ + sideZ, tone, size, thick, tint);
        if (!isBike) this.effects.spawnDriftPuff(rearX - sideX, rearZ - sideZ, wantNitro ? '#ff2a85' : tone, size, thick, tint);
      } else if (throttle > 0 && this.carState.speed >= 0 && this.carState.speed < 7 && !outOfFuel) {
        // A breath from the exhaust when pulling away
        this.driftSmokeTimer = 0.14;
        this.effects.spawnDriftPuff(rearX + sideX * 0.6, rearZ + sideZ * 0.6, '#7b8190', 0.45, 0.4);
      }
    }

    this.sfx.updateEngine(
      !outOfFuel,
      Math.min(1, Math.abs(this.carState.speed) / Math.max(12, spec.maxSpeed || 32)),
      drifting || wantNitro,
      spec.soundProfile || 'sedan',
      isBoat || throttle * this.carState.speed > 0 || wantNitro ? 1 : 0
    );
  }

  _updateRemoteEntities(dt, now) {
    // Silky 60 FPS anti-stutter dead-reckoning + spring interpolation for multiplayer friends & cars!
    const alphaPos = 1 - Math.exp(-12.5 * dt);
    const alphaRot = 1 - Math.exp(-14.0 * dt);

    for (const entry of this.remotePlayers.values()) {
      const c = entry.current;
      const t = entry.target;
      const ageSec = Math.min(0.18, Math.max(0, (now - (t.receivedAt || now)) / 1000));
      const predX = t.x + (t.vx || 0) * ageSec;
      const predZ = t.z + (t.vz || 0) * ageSec;
      if (Math.hypot(predX - c.x, predZ - c.z) > 22) {
        c.x = t.x;
        c.y = t.y;
        c.z = t.z;
      } else {
        c.x = THREE.MathUtils.lerp(c.x, predX, alphaPos);
        c.y = THREE.MathUtils.lerp(c.y, t.y, alphaPos);
        c.z = THREE.MathUtils.lerp(c.z, predZ, alphaPos);
      }
      c.yaw = lerpAngle(c.yaw, t.yaw, alphaRot);
      entry.rig.group.position.set(c.x, c.y, c.z);
      entry.rig.group.rotation.y = c.yaw;
      const moveSpeed = Math.hypot(t.vx || 0, t.vz || 0);
      entry.rig.updateAnimation(t.anim, dt, moveSpeed);
    }

    this._visFrame = ((this._visFrame || 0) + 1) | 0;
    for (const [id, entry] of this.vehicles.entries()) {
      if (
        (id === this.localState.vehicleId && this.localSeatRole === 'driver') ||
        id === this.towingVehicleId
      ) {
        continue;
      }
      const c = entry.current;
      const t = entry.target;
      const ty = Number.isFinite(Number(t.y)) ? Number(t.y) : 0;
      const cy = Number.isFinite(Number(c.y)) ? Number(c.y) : 0;
      const ageSec = Math.min(0.18, Math.max(0, (now - (t.receivedAt || now)) / 1000));
      const predX = t.x + (t.vx || 0) * ageSec;
      const predZ = t.z + (t.vz || 0) * ageSec;
      if (Math.hypot(predX - c.x, predZ - c.z) > 28) {
        c.x = t.x;
        c.y = ty;
        c.z = t.z;
      } else {
        c.x = THREE.MathUtils.lerp(c.x, predX, alphaPos);
        c.y = THREE.MathUtils.lerp(cy, ty, alphaPos);
        c.z = THREE.MathUtils.lerp(c.z, predZ, alphaPos);
      }
      c.yaw = lerpAngle(c.yaw, t.yaw, alphaRot);
      c.speed = THREE.MathUtils.lerp(c.speed, t.speed, alphaPos);
      c.steer = THREE.MathUtils.lerp(c.steer, t.steer, alphaRot);

      const group = entry.rig.group;
      group.position.set(c.x, c.y || 0, c.z);
      if (group.rotation.y !== c.yaw) group.rotation.y = c.yaw; // setting it rebuilds the quaternion, even with the same number
      // Nobody sees a rig that was left out of the last picture, so it moves its parts every 4th frame
      entry.visDt = (entry.visDt || 0) + dt;
      if (group._unseen && (this._visFrame + group.id) % 4) continue;
      const visDt = entry.visDt;
      entry.visDt = 0;
      entry.rig.updateVisuals({
        speed: c.speed,
        steer: c.steer,
        drifting: t.drifting,
        nitro: t.nitro,
        occupied: Boolean(entry.meta.driverId),
        altitude: c.y || 0,
        submerged: Boolean(entry.meta.submerged),
        customUnderglow: Boolean(entry.meta.customUnderglow),
        dt: visDt,
      });
    }

    // Police Units + Distant Siren Pulse
    let sirenDist = Infinity;
    for (const cop of this.policeUnits.values()) {
      if (!cop.meta.alive) continue;
      const c = cop.current;
      const t = cop.target;
      const dist = Math.hypot(t.x - c.x, t.z - c.z);
      const prevX = c.x;
      const prevZ = c.z;
      if (dist > 28) {
        c.x = t.x;
        c.z = t.z;
        c.yaw = t.yaw;
      } else {
        c.x = THREE.MathUtils.lerp(c.x, t.x, alphaPos);
        c.z = THREE.MathUtils.lerp(c.z, t.z, alphaPos);
        c.yaw = lerpAngle(c.yaw, t.yaw, alphaRot);
      }
      const stepDist = dist > 28 ? 0 : Math.hypot(c.x - prevX, c.z - prevZ);
      const speed = dt > 0.0001 ? stepDist / dt : 0;
      const moved = dist > 0.04 || speed > 0.35;
      const copY = cop.meta.kind === 'boat' ? -0.52 : 0;
      cop.rig.group.position.set(c.x, copY, c.z);
      cop.rig.group.rotation.y = c.yaw;
      cop.rig.updateVisuals({
        dt,
        speed,
        moving: moved,
        sirenOn: Boolean(cop.meta.sirenOn),
      });

      if (cop.meta.sirenOn) {
        sirenDist = Math.min(sirenDist, Math.hypot(c.x - this.localState.x, c.z - this.localState.z));
      }
    }

    if (sirenDist < 65 && now - this.lastSirenPulseAt > 1100) {
      this.lastSirenPulseAt = now;
      this.sfx.playScaled(1 - sirenDist / 65, () => this.sfx.playSirenPulse());
    }
  }

  _awardStuntBonus(rampName, x, z) {
    this.stuntCount += 1;
    this._saveProgress({ stuntsCompleted: this.stuntCount });
    this.sfx.playMissionChime();
    this._registerCombo('Unique Stunt');
    this.effects.spawnFloatingText(x, 2.6, z, `+$${STUNT_REWARD} STUNT!`, '#ffb347');
    this.onToast?.(rampName ? `${STUNT_BONUS_TEXT} (${rampName})` : STUNT_BONUS_TEXT);
    this.socket.emit('story:reward', {
      chapterId: `stunt-${Date.now().toString(36)}-${this.stuntCount}`,
      rewardCash: STUNT_REWARD,
    });
  }

  _checkHiddenPackages() {
    if (!this.localState.alive) return;
    if (!this._isGroundedForTrigger(this.localState.x, this.localState.z, 3.5)) return;
    const pkg = this.stunts.checkPackagePickup(
      this.localState.x,
      this.localState.z,
      this.collectedPackages
    );
    if (!pkg) return;
    this._saveProgress({ collectedPackages: [...this.collectedPackages] }, pkg.reward);
    this.sfx.playMissionChime();
    this.effects.spawnFloatingText(
      this.localState.x,
      this.localState.y + 2.4,
      this.localState.z,
      `+$${pkg.reward}`,
      '#ff4da6'
    );
    this.onToast?.(`Hidden Package ${pkg.collectedCount}/${pkg.total} (${pkg.area})! +$${pkg.reward}`);
    this.socket.emit('story:reward', {
      chapterId: pkg.id,
      rewardCash: pkg.reward,
    });
  }

  _checkCustomWaypoint() {
    if (!this.customWaypoint || !this.localState.alive) return;
    const dist = Math.hypot(
      this.localState.x - this.customWaypoint.x,
      this.localState.z - this.customWaypoint.z
    );
    if (dist <= 10) {
      this.customWaypoint = null;
      this.activeGpsRoute = null;
      this._gpsRouteNextAt = 0;
      this._gpsRouteLastKey = '';
      this.world?.setCustomWaypoint?.(null);
      this.sfx.playMissionChime();
      this.onToast?.('ARRIVED AT GPS WAYPOINT');
      this.lastHudEmit = 0;
    }
  }

  _updateSandboxInteractions(dt, now) {
    if (!this.localState.alive) return;
    const px = this.localState.x;
    const pz = this.localState.z;

    // 1. Collect dropped pedestrian cash stacks (on foot or driving!)
    const cashHit = this.traffic?.collectDroppedCash?.(px, pz, 2.7);
    if (cashHit && cashHit.amount > 0) {
      cashHit.amount = Math.min(STUNT_REWARD, cashHit.amount); // the host never pays more for street cash
      this.sfx.playMissionChime();
      this.socket.emit('story:reward', {
        chapterId: `stunt-ped-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`,
        rewardCash: cashHit.amount,
      });
      this.effects?.spawnFloatingText?.(
        px,
        (this.localState.y || 0) + 2.2,
        pz,
        `+$${cashHit.amount}`,
        '#22c55e'
      );
      this.onToast?.(`+$${cashHit.amount}`);
    }

    // 2. Ocean View Hotel Pink Save Cassette (cooldown 12s)
    const savePos = this.world?.getSaveCassettePos?.();
    if (savePos && now - this.lastSaveCassetteAt > 12000) {
      if (Math.hypot(px - savePos.x, pz - savePos.z) <= 2.6) {
        this.lastSaveCassetteAt = now;
        this._saveProgress({
          storyIndex: this.storyIndex,
          collectedPackages: [...this.collectedPackages],
          stuntsCompleted: this.stuntCount,
          discoveredEggs: [...this.discoveredEggs],
        });
        if (this.socket?.isSolo && this.socket.player) {
          this.socket.player.health = 100;
          this.socket._dispatch?.('room:state', this.socket.getSnapshot());
        }
        this.sfx.playMissionChime();
        this.effects?.spawnFloatingText?.(savePos.x, 2.2, savePos.z, 'GAME SAVED!', '#ff2a85');
        this.onToast?.('💾 Game Saved at Ocean View Hotel!');
      }
    }

    // 3. 7 Easter Egg Proximity Discovery Tracker
    for (let i = 0; i < EASTER_EGGS.length; i++) {
      const egg = EASTER_EGGS[i];
      if (egg.trigger !== 'proximity' || this.discoveredEggs.has(egg.id)) continue;
      if (Math.hypot(px - egg.x, pz - egg.z) <= egg.radius) {
        this._unlockEasterEgg(egg.id);
      }
    }

    // 4. Smoke & Fire VFX on damaged traffic cars (~8Hz)
    this.trafficSmokeTimer -= dt;
    if (this.trafficSmokeTimer <= 0) {
      this.trafficSmokeTimer = 0.125;
      const smokeList = this.traffic?.getSmokeAndFirePositions?.();
      if (Array.isArray(smokeList)) {
        for (let i = 0; i < smokeList.length; i++) {
          const item = smokeList[i];
          const isFire = Boolean(item.burning || item.fire || item.onFire || item.type === 'fire');
          if (this.effects?.spawnFireSmoke) {
            this.effects.spawnFireSmoke(item.x, item.y ?? 1.1, item.z, isFire);
          } else {
            this.effects.spawnDriftPuff(item.x, item.z, isFire ? '#ff5722' : '#94a3b8');
          }
        }
      }
    }

    // 5. Angry Carjacked NPC Drivers Fighting Back!
    const isRhino = this._isDrivingRhino();
    const angryHit = this.traffic?.updateHostileDrivers?.(
      dt,
      px,
      pz,
      Boolean(this.localState.vehicleId),
      isRhino
    );
    if (angryHit && angryHit.hit !== false && Number(angryHit.damage) > 0) {
      const dmg = Math.max(1, Math.round(Number(angryHit.damage) || 7));
      this.sfx.playPedHit();
      this.effects?.spawnPedImpactBurst?.(px, (this.localState.y || 0) + 1.1, pz);
      if (!isRhino) {
        this.handleLocalHurt();
        this.effects?.spawnFloatingText?.(
          px,
          (this.localState.y || 0) + 2.25,
          pz,
          `-${dmg} HP`,
          '#ff2a4d'
        );
        this.socket.emit('combat:selfDamage', { damage: dmg, source: 'Angry Driver' });
      }
    }

    // 6. Iconic Pink Solmar Street-Level Mission Start Markers (ON FOOT ONLY, ground-only, skips completed!)
    if (!this.introActive && now - this.lastMissionMarkerAt > 8000 && this._isGroundedForTrigger(px, pz, 2.8)) {
      for (let i = 0; i < MISSION_START_MARKERS.length; i++) {
        const mk = MISSION_START_MARKERS[i];
        const targetCh = STORY_CHAPTERS[mk.chapterIndex];
        if (targetCh && this.completedChapters?.has(targetCh.id)) continue;
        if (!this.storyCompletedAll && mk.chapterIndex === this.storyIndex) continue; // already being played
        if (Math.hypot(px - mk.x, pz - mk.z) < 3.2) {
          if (this.localState.vehicleId) {
            if (now - this._lastFootMissionHintAt > 3500) {
              this._lastFootMissionHintAt = now;
              this.onToast?.('🚪 Exit your vehicle [F] on foot to enter this mission!');
            }
            break;
          }
          this.lastMissionMarkerAt = now;
          this.sfx.playMissionChime();
          this.effects?.spawnFloatingText?.(
            mk.x,
            2.6,
            mk.z,
            `★ ${mk.label.toUpperCase()}`,
            mk.color || '#ff2a85'
          );
          this.onToast?.(`🎬 MISSION START: ${mk.label}!`);
          this.selectStoryChapter(mk.chapterIndex);
          break;
        }
      }
    }

    // 7. 60-Second Solmar Property Empire Passive Income Timer (tight gritty economy)
    if (this.ownedProperties.size > 0) {
      this.empireIncomeTimer -= dt;
      if (this.empireIncomeTimer <= 0) {
        this.empireIncomeTimer = 60.0;
        let totalIncome = 0;
        for (let i = 0; i < PROPERTIES.length; i++) {
          if (this.ownedProperties.has(PROPERTIES[i].id)) {
            totalIncome += PROPERTIES[i].incomePerCycle;
          }
        }
        if (totalIncome > 0) {
          this.socket.emit('story:reward', {
            chapterId: `empire-income-${Date.now().toString(36)}`,
            rewardCash: totalIncome,
          });
          this.sfx.playMissionChime();
          this.effects?.spawnFloatingText?.(
            px,
            (this.localState.y || 0) + 2.5,
            pz,
            `+$${totalIncome} EMPIRE`,
            '#ffd84d'
          );
          this.onToast?.(`🏢 Solmar Empire Payout: +$${totalIncome}!`);
        }
      }
    }
  }

  _updateCamera(dt) {
    // Classic Solmar dramatic slow-mo Knocked Out / Arrested orbit camera
    if (!this.localState.alive && !this.introActive) {
      this.camYaw += dt * 0.45;
      const px = this.localState.x;
      const py = this.localState.y || 0;
      const pz = this.localState.z;
      const orbitDist = 8.5;
      const desiredX = px + Math.sin(this.camYaw) * orbitDist;
      const desiredY = py + 1.6 + 3.2;
      const desiredZ = pz + Math.cos(this.camYaw) * orbitDist;

      const clamped = this.collision?.clampCameraPosition
        ? this.collision.clampCameraPosition(
            { x: px, y: py + 1.2, z: pz },
            { x: desiredX, y: desiredY, z: desiredZ }
          )
        : { x: desiredX, y: desiredY, z: desiredZ };

      this._deathCamPos.set(clamped.x, Math.max(1.2, clamped.y), clamped.z);
      const blend = 1 - Math.exp(-3.2 * dt);
      this.camera.position.lerp(this._deathCamPos, blend);
      this._deathCamLook.set(px, py + 0.85, pz);
      this.camera.lookAt(this._deathCamLook);
      return;
    }

    const isDriving = Boolean(this.localState.vehicleId);
    const activeVeh = isDriving ? this.vehicles.get(this.localState.vehicleId) : null;
    const isHelicopter = isHeliModel(activeVeh?.meta?.model);
    const sniperZoom =
      !isDriving &&
      this.localState.alive &&
      !this.introActive &&
      this.localState.weapon === 'sniper' &&
      (this.sniperScopeToggle || this.rightDragging);
    if (this.localRig?.group) {
      this.localRig.group.visible = !isDriving && !sniperZoom;
    }
    this.cameraDirector.update({
      dt,
      targetPos: this.localState,
      camYaw: this.camYaw,
      camPitch: this.camPitch,
      isDriving,
      isHelicopter,
      model: activeVeh?.meta?.model,
      sniperZoom,
      speedAbs: isDriving ? Math.abs(this.carState.speed) : 0,
      velX: isDriving && this.localSeatRole === 'driver' ? this.carState.vx : 0,
      velZ: isDriving && this.localSeatRole === 'driver' ? this.carState.vz : 0,
      maxSpeed: CAR_NITRO_SPEED,
      nitroActive: isDriving && this.carState.nitroActive,
    });

    if (!this.introActive && this.activeCutscene) {
      this.localRig.group.visible = false;
      this.activeCutscene.update(dt, this.camera);
      if (this.activeCutscene.done) this.skipCutscene();
      return;
    }

    if (!this.introActive) return;

    this.introTime += dt;
    if (this.introTime >= INTRO_DURATION) {
      this.introActive = false;
      this.introTime = INTRO_DURATION;
      this._playStageScene(() => this._emitCurrentChapterBriefing());
      this.lastHudEmit = 0;
      return;
    }

    // Capture Courier's exact third-person follow camera pose to blend cleanly into it
    const followFov = this.camera.fov;
    this._introFollowPos.copy(this.camera.position);
    this._introFollowLook.set(
      this.localState.x,
      (this.localState.y || 0) + 1.81,
      this.localState.z
    );

    const u = THREE.MathUtils.clamp(this.introTime / INTRO_DURATION, 0, 1);
    const sweepT = smoothstep(0.0, 0.85, u);
    const inv = 1 - sweepT;

    // Smooth quadratic Bezier aerial sweep over Palmetto Beach & Atlantic Ocean:
    // P0(395, 42, 220) -> P1(338, 15, 178) -> P2(followPos)
    const p0x = 395;
    const p0y = 42;
    const p0z = 220;
    const p1x = 338;
    const p1y = 15;
    const p1z = 178;
    const p2x = this._introFollowPos.x;
    const p2y = this._introFollowPos.y;
    const p2z = this._introFollowPos.z;

    this._introPos.set(
      inv * inv * p0x + 2 * inv * sweepT * p1x + sweepT * sweepT * p2x,
      inv * inv * p0y + 2 * inv * sweepT * p1y + sweepT * sweepT * p2y,
      inv * inv * p0z + 2 * inv * sweepT * p1z + sweepT * sweepT * p2z
    );

    // Look target glides from Ocean View Hotel (250, 14, 148) & the parked Coastline / Regent / RZ-6 down to Courier
    const lookT = smoothstep(0.14, 0.92, u);
    this._introLook.set(
      THREE.MathUtils.lerp(250, this._introFollowLook.x, lookT),
      THREE.MathUtils.lerp(14, this._introFollowLook.y, lookT),
      THREE.MathUtils.lerp(148, this._introFollowLook.z, lookT)
    );

    // Final blend into exact third-person follow camera for zero jump when cutscene completes
    const blend = smoothstep(0.68, 1.0, u);
    this._introPos.lerp(this._introFollowPos, blend);
    this._introLook.lerp(this._introFollowLook, blend);

    this.camera.position.copy(this._introPos);
    this.camera.lookAt(this._introLook);

    const introFov = THREE.MathUtils.lerp(56, followFov, smoothstep(0.55, 1.0, u));
    if (Math.abs(this.camera.fov - introFov) > 0.05) {
      this.camera.fov = introFov;
      this.camera.updateProjectionMatrix();
    }
  }

  _emitNetworkState(now) {
    if (now - this.lastSendTime < SEND_INTERVAL_MS) return;
    const stepSec = Math.max(0.02, (now - this.lastSendTime) / 1000);
    this.lastSendTime = now;
    if (!this.localState.alive) return;

    if (
      this.localState.vehicleId &&
      this.localSeatRole === 'driver' &&
      !this._isLocalOnlyVehicle(this.localState.vehicleId)
    ) {
      const drivenEntry = this.vehicles.get(this.localState.vehicleId);
      this.socket.emit('vehicle:update', {
        x: Number(this.carState.x.toFixed(3)),
        y: Number(this.carState.y.toFixed(3)),
        z: Number(this.carState.z.toFixed(3)),
        vx: Number((this.carState.vx || 0).toFixed(2)),
        vz: Number((this.carState.vz || 0).toFixed(2)),
        yaw: Number(this.carState.yaw.toFixed(3)),
        speed: Number(this.carState.speed.toFixed(2)),
        steer: Number(this.carState.steer.toFixed(2)),
        drifting: this.carState.drifting,
        nitro: this.carState.nitroActive,
        seaways: this.cheats.seaways,
        fuel: Number((drivenEntry?.meta?.fuel ?? 100).toFixed(1)),
      });
    } else if (!this.localState.vehicleId || this._isLocalOnlyVehicle(this.localState.vehicleId)) {
      const vx = (this.localState.x - this._lastLocalX) / stepSec;
      const vz = (this.localState.z - this._lastLocalZ) / stepSec;
      this._lastLocalX = this.localState.x;
      this._lastLocalZ = this.localState.z;
      this.socket.emit('player:move', {
        x: Number(this.localState.x.toFixed(3)),
        y: Number(this.localState.y.toFixed(3)),
        z: Number(this.localState.z.toFixed(3)),
        vx: Number(THREE.MathUtils.clamp(vx, -80, 80).toFixed(2)),
        vz: Number(THREE.MathUtils.clamp(vz, -80, 80).toFixed(2)),
        yaw: Number((this.localState.vehicleId ? this.carState : this.localState).yaw.toFixed(3)),
        anim: this.localState.anim,
        weapon: this.localState.weapon,
        inRhino: this._isDrivingRhino(),
        seaways: this.cheats.seaways,
      });
    }
  }

  _emitHudSnapshot(now) {
    if (now - this.lastHudEmit < 100) return;
    this.lastHudEmit = now;

    const others = [];
    for (const [id, entry] of this.remotePlayers.entries()) {
      if (entry.meta.alive === false) continue;
      others.push({
        id,
        x: entry.current.x,
        z: entry.current.z,
        color: entry.rig.outfit.accent,
        isHost: id === this.hostId,
      });
    }

    const vehicles = [];
    for (const entry of this.vehicles.values()) {
      vehicles.push({
        id: entry.meta.id,
        x: entry.current.x,
        z: entry.current.z,
        occupied: Boolean(entry.meta.driverId),
      });
    }

    const police = [];
    for (const cop of this.policeUnits.values()) {
      if (!cop.meta.alive) continue;
      police.push({
        id: cop.meta.id,
        kind: cop.meta.kind || 'cruiser',
        x: cop.current.x,
        z: cop.current.z,
        yaw: cop.current.yaw,
        sirenOn: Boolean(cop.meta.sirenOn),
      });
    }

    const nearby = !this.localState.vehicleId && this.localState.alive
      ? this._findNearestEnterableVehicle()
      : null;
    const nearTraffic = !nearby && !this.localState.vehicleId && this.localState.alive
      ? this.traffic?.findNearestHijackableTrafficCar?.(this.localState.x, this.localState.z, 4.8)
      : null;

    const activeVehicle = this.localState.vehicleId
      ? this.vehicles.get(this.localState.vehicleId)
      : null;

    const weaponStats = WEAPON_STATS[this.localState.weapon];
    const reloading = this.reloadingUntil > now;

    // Active story objective for HUD + Radar blip + rich multi-stage missionHud
    let mission = null;
    let missionHud = {
      stageIndex: 0,
      totalStages: 1,
      stageObjective: null,
      actionTag: null,
      boss: null,
      holdProgress: null,
      rampage: null,
      race: null,
    };

    if (!this.storyCompletedAll) {
      const ch = STORY_CHAPTERS[this.storyIndex];
      const stage = this._getCurrentStoryStage(ch);
      if (ch && stage) {
        const kind = stage.kind || ch.type || ch.kind;
        const totalStages = Array.isArray(ch.stages) && ch.stages.length > 0 ? ch.stages.length : 1;
        const wps = this._getStageWaypoints(stage, ch);
        let wp = wps[this.storyWaypointIdx] || wps[0] || null;
        let subLabel = stage.objective || ch.objective || wp?.label || ch.title;

        const job = MISSION_STAGES[kind]?.hud(this, stage);
        if (job) {
          subLabel = job.label;
          wp = job.point || null;
          missionHud.holdProgress = job.progress ?? null;
          missionHud.holdName = job.progressName || null;
        } else if (kind === 'eliminate' || kind === 'eliminate_guards' || kind === 'boss_fight') {
          let aliveG = 0;
          let totalG = 0;
          let nearestG = null;
          let nearestGD = Infinity;
          for (const g of this.missionGuards.values()) {
            if (g.rampage) continue;
            totalG += 1;
            if (g.alive) {
              aliveG += 1;
              const pos = g.rig.group.position;
              const d = Math.hypot(pos.x - this.localState.x, pos.z - this.localState.z);
              if (d < nearestGD) {
                nearestGD = d;
                nearestG = { x: pos.x, z: pos.z };
              }
              if (g.isBoss) {
                missionHud.boss = { name: g.name, hp: Math.ceil(g.hp), maxHp: g.maxHp };
              }
            }
          }
          const denom = totalG || stage.guards?.length || 1;
          subLabel = `${stage.objective || 'Eliminate targets'} (${denom - aliveG}/${denom})`;
          if (nearestG) wp = nearestG;
        } else if (kind === 'convoy_destroy' || kind === 'destroy_targets') {
          let aliveT = 0;
          let totalT = this.missionTargets.size;
          let nearestT = null;
          let nearestTD = Infinity;
          for (const t of this.missionTargets.values()) {
            if (t.alive) {
              aliveT += 1;
              const d = Math.hypot(t.x - this.localState.x, t.z - this.localState.z);
              if (d < nearestTD) {
                nearestTD = d;
                nearestT = t;
              }
            }
          }
          if (nearestT) {
            wp = { x: nearestT.x, z: nearestT.z, label: nearestT.name };
            if (kind === 'convoy_destroy') {
              const pct = Math.max(0, Math.round((nearestT.hp / nearestT.maxHp) * 100));
              subLabel = `${stage.objective} (${pct}% HP)`;
              missionHud.boss = { name: nearestT.name, hp: Math.ceil(nearestT.hp), maxHp: nearestT.maxHp };
            } else {
              subLabel = `${stage.objective} (${totalT - aliveT}/${totalT})`;
            }
          }
        } else if (kind === 'hold_zone') {
          const holdReq = Number(stage.holdSec) || 8;
          const pct = Math.min(100, Math.round((this.storyHoldSec / holdReq) * 100));
          missionHud.holdProgress = pct;
          subLabel = `${stage.objective} (${pct}%)`;
        } else if (kind === 'heat_escape' || kind === 'pay_n_spray') {
          wp = stage.waypoint || PAY_N_SPRAY;
        } else if (wps.length > 1) {
          subLabel = `${wp?.label || stage.objective || ch.title} (${this.storyWaypointIdx}/${wps.length})`;
          if (kind === 'race' && this.raceRivals.some((r) => !r.isOpenWorld)) {
            const standing = this._computeRaceStanding(wps, this.storyWaypointIdx, false);
            missionHud.race = {
              name: ch.title,
              place: standing.place,
              total: standing.total,
              cp: this.storyWaypointIdx,
              totalCp: wps.length,
            };
          }
        }

        missionHud.stageIndex = this.storyStageIdx;
        missionHud.totalStages = totalStages;
        missionHud.stageObjective = subLabel;
        missionHud.actionTag = ch.actionTag || null;

        const distMeters = wp ? Math.round(Math.hypot(wp.x - this.localState.x, wp.z - this.localState.z)) : 0;
        mission = {
          number: ch.number,
          total: STORY_CHAPTERS.length,
          title: ch.title,
          actionTag: ch.actionTag || null,
          stageIndex: this.storyStageIdx,
          totalStages,
          objective: subLabel,
          distMeters,
          timeLeft: stage.timeLimitSec ? Math.ceil(this.storyTimerLeft) : null,
          waypoint: wp,
        };
      }
    }

    if (this.activeRampage) {
      missionHud.rampage = {
        name: this.activeRampage.name,
        kills: this.activeRampage.kills,
        target: this.activeRampage.targetKills,
        timeLeft: Math.ceil(this.activeRampage.timeLeft),
      };
    }

    if (this.activeStreetRace) {
      const sr = this.activeStreetRace;
      const standing = this._computeRaceStanding(sr.checkpoints, sr.cpIdx, true);
      missionHud.race = {
        name: sr.name,
        place: standing.place,
        total: standing.total,
        cp: sr.cpIdx,
        totalCp: sr.checkpoints.length,
      };
    }

    const isSniperScoped = Boolean(
      !activeVehicle &&
        this.localState.alive &&
        !this.introActive &&
        this.localState.weapon === 'sniper' &&
        (this.sniperScopeToggle || this.rightDragging)
    );
    let sniperRangefinder = null;
    if (isSniperScoped) {
      const aimDir = this._aiDir;
      this.camera.getWorldDirection(aimDir).normalize();
      const camPos = this.camera.position;
      let bestDist = this.collision.raycastBuildings(camPos, aimDir, 195);
      let targetLabel = 'CLEAR';
      const checkAimTarget = (tx, ty, tz, rad, label) => {
        const dx = tx - camPos.x;
        const dy = ty - camPos.y;
        const dz = tz - camPos.z;
        const proj = dx * aimDir.x + dy * aimDir.y + dz * aimDir.z;
        if (proj < 1.5 || proj > bestDist) return;
        const cx = camPos.x + aimDir.x * proj;
        const cy = camPos.y + aimDir.y * proj;
        const cz = camPos.z + aimDir.z * proj;
        if (Math.hypot(cx - tx, cz - tz) <= rad && Math.abs(cy - ty) <= 1.35) {
          bestDist = proj;
          targetLabel = label;
        }
      };
      for (const g of this.missionGuards.values()) {
        if (g.alive) checkAimTarget(g.rig.group.position.x, 1.15, g.rig.group.position.z, 1.1, g.isBoss ? 'BOSS' : 'ENEMY');
      }
      for (const cop of this.policeUnits.values()) {
        if (cop.meta.alive) checkAimTarget(cop.current.x, 1.1, cop.current.z, cop.meta.kind === 'officer' ? 1.1 : 2.3, 'SPD');
      }
      for (const v of this.vehicles.values()) {
        if ((v.meta.hp ?? 100) > 0) checkAimTarget(v.current.x, (v.current.y || 0) + 1.0, v.current.z, 2.2, 'VEHICLE');
      }
      sniperRangefinder = {
        meters: Math.round(Math.min(195, bestDist)),
        targetLabel,
      };
    }

    this.onHudFrame?.({
      self: {
        x: this.localState.x,
        y: this.localState.y,
        z: this.localState.z,
        yaw: this.localState.yaw,
        camYaw: this.camYaw,
        swimming: Boolean(this.localState.swimming),
        parachute: Boolean(this.parachuteActive),
      },
      ownedProperties: [...this.ownedProperties],
      hot: this.hotPackage
        ? { ...this.hotPackage, dist: Math.round(Math.hypot(this.hotPackage.x - this.localState.x, this.hotPackage.z - this.localState.z)) }
        : null,
      timeOfDay: this.timeOfDay,
      isNight: this.timeOfDay >= 19.5 || this.timeOfDay < 5.75,
      fps: this.currentFps,
      graphicsQuality: this.graphicsQuality,
      wantedStars: this.localWantedStars,
      sniperZoom: isSniperScoped,
      sniperRangefinder,
      helicopter: this.lastHelicopter,
      securicar: this.traffic?.getSecuricarState?.() || null,
      payphones: this.world?.getPayphoneBooths?.() || [],
      nearPayphone: this.nearPayphone,
      nearHealKiosk: this.nearHealKiosk,
      nearAmmuNation: this.nearAmmuNation,
      nearCasino: this.nearCasino,
      nearGasStation: this.nearGasStation,
      nearDealership: this.nearDealership,
      inMalibuVip: Boolean(this.inMalibuVip),
      nearVipAction: this.nearVipAction,
      nearStreetRace: this.nearStreetRace
        ? {
            id: this.nearStreetRace.id,
            name: this.nearStreetRace.name,
            reward: this.nearStreetRace.reward,
            entryFee: this.nearStreetRace.entryFee || 0,
            gridLabel: this.nearStreetRace.gridLabel || 'Starting Grid',
          }
        : null,
      stamina: Math.round(this.stamina ?? 100),
      staminaExhausted: Boolean(this.staminaExhausted),
      superSprinting: Boolean(this.superSprinting && !this.localState.vehicleId),
      completedChapters: Array.from(this.completedChapters || []),
      completedRampages: Array.from(this.completedRampages || []),
      nearSubmergedVehicle: this.nearSubmergedVehicle,
      towingVehicle: this.towingVehicleId
        ? {
            id: this.towingVehicleId,
            name: this.vehicles.get(this.towingVehicleId)?.meta?.name || 'Vehicle',
            distToShore: this._towDistToShore ?? 0,
          }
        : null,
      bustProgress: Number((this.bustProgress || 0).toFixed(2)),
      swimOxygen: Math.round(this.swimOxygen ?? 100),
      isSubmerged: Boolean(this.localState.swimming && this.localState.y < -2.35),
      isSinking: Boolean(
        this.localState.swimming &&
          (this.localState.anim === 'sink' || this.localState.y < -2.35)
      ),
      colaBuffSec: Math.ceil(this.colaBuffSec || 0),
      bodyguardSec: this.bodyguard ? Math.ceil(this.bodyguard.timeLeft || 0) : 0,
      challenge: this._getActiveChallengeHud(),
      ownedOutfits: Array.from(this.ownedOutfits || ['tommy-hawaiian']),
      ownedHairStyles: Array.from(this.ownedHairStyles || ['pompadour']),
      ownedAccessories: Array.from(this.ownedAccessories || ['aviators', 'none']),
      appearance: {
        outfit: this.localOutfitId,
        hairStyle: this.localHairStyle,
        hairColor: this.localHairColor,
        accessory: this.localAccessory,
      },
      ownedPerks: Array.from(this.ownedPerks || []),
      submergedVehicles: Array.from(this.vehicles.values())
        .filter((v) => v.meta.submerged && (v.meta.hp ?? 100) > 0)
        .map((v) => ({ id: v.meta.id, name: v.meta.name, x: v.current.x, z: v.current.z })),
      ownedWeapons: Array.from(this.ownedWeapons || ['fists']),
      cutscene: this.activeCutscene?.hud() || null,
      stuntSlowMo: Boolean(this.stuntSlowMo),
      lightningFlash: this.lightningFlash,
      combo: this.comboCount >= 2 ? { count: this.comboCount, timeLeft: this.comboTimer } : null,
      packages: {
        collected: this.collectedPackages.size,
        total: HIDDEN_PACKAGES.length,
      },
      secrets: {
        found: this.discoveredEggs.size,
        total: EASTER_EGGS.length,
        ids: [...this.discoveredEggs],
      },
      activeCheats: {
        seaways: this.cheats.seaways,
        flyingCars: this.cheats.flyingCars,
        nutterTools: this.cheats.nutterTools,
      },
      cameraMode: this.cameraDirector.getModeName(),
      rainEnabled: this.atmosphereFX.rainEnabled,
      customWaypoint: this.customWaypoint,
      gpsRoute: this.activeGpsRoute
        ? {
            points: this.activeGpsRoute.points.map((p) => ({
              x: Math.round(p.x),
              z: Math.round(p.z),
            })),
            totalMeters: this.activeGpsRoute.totalMeters,
            etaSec: this.activeGpsRoute.etaSec,
            nextTurn: this.activeGpsRoute.nextTurn,
            label: this.activeGpsRoute.label,
            isCustom: this.activeGpsRoute.isCustom,
            colorHex: this.activeGpsRoute.colorHex,
            destX: this.activeGpsRoute.destX,
            destZ: this.activeGpsRoute.destZ,
          }
        : null,
      storyIndex: this.storyIndex,
      storyCompletedAll: this.storyCompletedAll,
      introActive: this.introActive,
      others,
      vehicles,
      police,
      mission,
      missionHud,
      sideJob: this.sideJob
        ? {
            kind: this.sideJob.kind,
            level: this.sideJob.level,
            label: this.sideJob.label,
            targetX: this.sideJob.targetX,
            targetZ: this.sideJob.targetZ,
            distMeters: Math.round(
              Math.hypot(this.sideJob.targetX - this.localState.x, this.sideJob.targetZ - this.localState.z)
            ),
            timeLeft: Math.ceil(this.sideJob.timeLeft),
          }
        : null,
      weapon: {
        id: this.localState.weapon,
        name: weaponStats.name,
        slot: weaponStats.slot,
        ammo: this.ammo[this.localState.weapon],
        reserve: this.reserveAmmo[this.localState.weapon] ?? 0,
        infinite: Boolean(this.cheats.nutterTools),
        magSize: weaponStats.magSize,
        reloading,
        reloadProgress: reloading
          ? Math.max(0, Math.min(1, 1 - (this.reloadingUntil - now) / weaponStats.reloadMs))
          : 0,
      },
      nearbyVehicle: nearby
        ? {
            id: nearby.meta.id,
            name: nearby.meta.name,
            occupied: Boolean(nearby.meta.driverId && nearby.meta.driverId !== this.selfId),
          }
        : nearTraffic
          ? { id: nearTraffic.id, name: nearTraffic.name || 'Traffic Car', isTraffic: true }
          : null,
      driving: activeVehicle
        ? (() => {
            const dSpec = getVehicleSpec(activeVehicle.meta.model);
            const dFuelInfo = getFuelTypeInfo(dSpec.fuelType);
            return {
              id: activeVehicle.meta.id,
              name: activeVehicle.meta.name,
              model: activeVehicle.meta.model,
              hp: activeVehicle.meta.hp ?? 100,
              maxHp: activeVehicle.meta.maxHp ?? 100,
              fuel: Math.round(Number.isFinite(activeVehicle.meta.fuel) ? activeVehicle.meta.fuel : 100),
              fuelType: dSpec.fuelType,
              fuelLabel: dFuelInfo.short || dFuelInfo.label || 'FUEL',
              mass: dSpec.mass,
              soundProfile: dSpec.soundProfile,
              turbo: Boolean(activeVehicle.meta.turbo),
              bulletproofTires: Boolean(activeVehicle.meta.bulletproofTires),
              customUnderglow: Boolean(activeVehicle.meta.customUnderglow),
              kmh: Math.round(Math.abs(this.carState.speed) * 3.6),
              altitude: Math.round(this.carState.y),
              agl: this.heliAgl,
              rotorPct: Math.round(this.heliRotorSpin * 100),
              heliHeat: Math.round(this.heliHeat || 0),
              heliOverheated: Boolean(this._heliOverheated),
              submerged: Boolean(activeVehicle.meta.submerged),
              heliMode: this.heliMode,
              canLand: this.heliCanLand,
              reverse: this.carState.speed < -0.5,
              drifting: this.carState.drifting,
              nitroActive: this.carState.nitroActive,
              nitroPct: Math.round(this.nitroCharge),
              headlightsOn: this.headlightsOn,
              sirenOn: Boolean(this.playerSirenOn),
              flatTires: this.flatTireTimer > 0,
              seatRole: this.localSeatRole || 'driver',
              planeStall: Boolean(this._planeStall && isPlaneModel(activeVehicle.meta.model)),
              radioName: this.sfx.getCurrentStation?.()?.name || 'Radio Off',
              radioTrack: this.sfx.getCurrentStation?.()?.trackTitle || '',
              radioColor: this.sfx.getCurrentStation?.()?.color || '#ff5fa2',
            };
          })()
        : null,
    });
  }

  _pollGamepad(dt) {
    if (!this.inputEnabled || this.introActive || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pad = navigator.getGamepads()[0];
    if (!pad) return;

    const dead = (v) => (Math.abs(v) > 0.18 ? v : 0);
    const lx = dead(pad.axes[0] || 0);
    const ly = dead(pad.axes[1] || 0);
    const rx = dead(pad.axes[2] || 0);
    const ry = dead(pad.axes[3] || 0);

    if (rx !== 0) this.camYaw -= rx * 2.6 * dt;
    if (ry !== 0) this.camPitch = THREE.MathUtils.clamp(this.camPitch + ry * 1.8 * dt, -1.15, 1.02);

    // Map stick directions cleanly onto virtual keys
    const setVirtual = (code, active) => {
      if (active) this.keys.add(code);
      else this.keys.delete(code);
    };
    const stick = Math.abs(lx) > 0.1 || Math.abs(ly) > 0.1;
    if (stick || this._padStick) {
      this._padStick = stick;
      setVirtual('ArrowUp', ly < -0.25);
      setVirtual('ArrowDown', ly > 0.25);
      setVirtual('ArrowLeft', lx < -0.25);
      setVirtual('ArrowRight', lx > 0.25);
    }

    const pressed = (idx) => Boolean(pad.buttons[idx]?.pressed);
    const justPressed = (idx) => {
      const p = pressed(idx);
      const prev = Boolean(this.gamepadPrevBtn[idx]);
      this.gamepadPrevBtn[idx] = p;
      return p && !prev;
    };

    if (justPressed(3)) this._toggleVehicle(); // Y / Triangle -> Enter/Exit Car
    if (pressed(7)) this._tryFire();           // RT / R2 -> Shoot
    if (justPressed(0) && this.localState.onGround && !this.localState.vehicleId && !this.localState.swimming) {
      this.localState.vy = JUMP_VELOCITY;
      this.localState.onGround = false;
    }
  }

  _loop = () => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this._loop);
    if (this._cardLost) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.simPaused) {
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      return;
    }
    this.elapsedSec += dt;
    const now = performance.now();

    // Smoothed FPS counter
    this.fpsAccum += dt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    // Automatic Dynamic FPS Governor (keeps laptops silky-smooth at 55-60 FPS)
    if (!this.introActive && this.elapsedSec > 4.0) {
      if (this.currentFps > 0 && this.currentFps < 34) {
        this._lowFpsSec += dt;
        if (this._lowFpsSec >= 3.5) {
          if (this.graphicsQuality === 'high') {
            this._lowFpsSec = 0;
            this.setGraphicsQuality('balanced', false);
            this.onToast?.('⚡ Switched to Balanced graphics so the game runs smoother.');
          }
        }
      } else if (this.currentFps >= 42) {
        this._lowFpsSec = Math.max(0, this._lowFpsSec - dt);
      }
      // Below the chosen quality only the resolution gives way: the drawing targets shrink and the picture is stretched
      // over the same canvas (resizing the canvas itself stalls the game; no shader is rebuilt either way)
      const scale = this.graphicsQuality !== 'high' && this.currentFps > 0 ? this._governResolution?.(this.currentFps, dt) : null;
      if (scale) this.composer?.setPixelRatio?.(this._presetPixelRatio * scale);
    }

    this._pollGamepad(dt);

    // Classic 1986 Solmar Unique Stunt Slow-Motion (0.55x) when launching airborne off stunt ramps!
    const stuntSlowMo = Boolean(
      this.localState.vehicleId &&
      this.carState.stuntActive &&
      this.carState.y > 1.35 &&
      !this.introActive
    );
    this.stuntSlowMo = stuntSlowMo;
    const simDt = stuntSlowMo ? dt * 0.55 : dt;

    if (this.localState.vehicleId) {
      this._updateLocalDriving(simDt);
    } else {
      this._updateLocalOnFoot(dt);
    }

    this._updateRemoteEntities(simDt, now);

    // Update bailed-out coasting empty cars (keep rolling with momentum & hit peds/hydrants!)
    for (const v of this.vehicles.values()) {
      if (!v.coastTimer || v.coastTimer <= 0 || v.meta.driverId) continue;
      v.coastTimer = Math.max(0, v.coastTimer - dt);
      const decay = Math.exp(-1.55 * dt);
      v.coastVelX *= decay;
      v.coastVelZ *= decay;
      const cSpd = Math.hypot(v.coastVelX, v.coastVelZ);
      if (cSpd < 0.4 || v.coastTimer <= 0) {
        v.coastTimer = 0;
        v.current.speed = 0;
        continue;
      }
      const res = this.collision.resolvePlayerCircle(
        v.current.x + v.coastVelX * dt,
        v.current.z + v.coastVelZ * dt,
        1.9
      );
      v.current.x = res.x;
      v.current.z = res.z;
      v.target.x = res.x;
      v.target.z = res.z;
      v.current.speed = cSpd;
      v.rig.group.position.set(res.x, 0, res.z);
      v.rig.updateVisuals({ dt, speed: cSpd, steer: 0, drifting: false, nitro: false, occupied: false, headlightsOn: this.headlightsOn });
      const pedHit = this.traffic?.hitPedestriansByVehicle?.(res.x, res.z, v.current.yaw, cSpd, 1.9);
      if (pedHit?.hits > 0) this.sfx.playPedHit?.();
      const broken = this.world?.hitBreakableProps?.(res.x, res.z, 2.0);
      if (broken?.length) {
        for (const h of broken) this.effects?.spawnWaterGeyser?.(h.x, h.z);
        this.sfx.playHydrantSplash?.();
      }
    }

    // Live 24-hour Solmar Day / Sunset / Electric Neon Night / Dawn cycle (1 game-minute per real second)
    this.timeOfDay = (this.timeOfDay + dt / 60) % 24;
    this._timeSyncAccum += dt;
    if (this._timeSyncAccum >= 0.1) {
      this._timeSyncAccum = 0;
      const nf = this.world.setTimeOfDay?.(this.timeOfDay) ?? 0;
      // Glow belongs to the neon night; in daylight it only washes the white city out
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.87, 1.08, Math.min(1, nf * 2));
      if (this.bloomPass) {
        this.bloomPass.strength = 0.34 * Math.min(1, nf * 2);
        this.bloomPass.enabled = nf > 0 && this.graphicsQuality !== 'low';
      }
      if (this.colorGradePass?.uniforms?.uNight) {
        this.colorGradePass.uniforms.uNight.value = nf;
      }
      this.landmarks?.setNightFactor?.(nf);
      const isNightNow = this.timeOfDay >= 19.5 || this.timeOfDay < 5.75;
      if (isNightNow !== this._lastTrafficNight) {
        this._lastTrafficNight = isNightNow;
        this.traffic?.setNightMode?.(isNightNow);
        this.headlightsOn = isNightNow;
        // also the car already being driven: dusk used to leave it dark until the driver got out and in again
        if (this.localSeatRole === 'driver') this.vehicles.get(this.localState.vehicleId)?.rig?.setHeadlights?.(isNightNow);
      }
    }
    const trafficObstacles = this._trafficObstacles;
    trafficObstacles.length = 0;
    for (const v of this.vehicles.values()) {
      const ob = (v.obstacle ||= { x: 0, z: 0, parked: false });
      ob.x = v.current.x;
      ob.z = v.current.z;
      ob.parked = !v.meta.driverId;
      trafficObstacles.push(ob);
    }
    for (const cop of this.policeUnits.values()) {
      if (cop.meta.alive && cop.meta.kind !== 'boat') {
        trafficObstacles.push({ x: cop.current.x, z: cop.current.z, parked: false });
      }
    }
    this.traffic.update(simDt, this.localState.x, this.localState.z, trafficObstacles);
    // Process furious carjacked NPC melee fight-back hits!
    const aggroHits = this.traffic?.consumeAggroHits?.() || [];
    for (let i = 0; i < aggroHits.length; i++) {
      const ah = aggroHits[i];
      if (!this.localState.alive || this.activeCutscene || this._isDrivingRhino()) continue;
      const dmg = Math.max(4, Math.min(15, Number(ah.damage) || 7));
      this.handleLocalHurt();
      this.effects?.spawnFloatingText?.(this.localState.x, this.localState.y + 2.1, this.localState.z, `👊 -${dmg} HP`, '#ff5fa2');
      this.socket.emit('combat:selfDamage', { damage: dmg, source: ah.attackerName || 'Angry Driver' });
    }
    if (!this.activeCutscene) this._updatePoliceBusting(dt);
    this._updateBuffsBodyguardAndChallenges(dt);
    // Cockpit Stall / Overheat Warning Audio
    const needStallBeep =
      Boolean(this.localState.vehicleId) && (Boolean(this._planeStall) || Boolean(this._heliOverheated));
    if (needStallBeep) {
      this._stallAlarmTimer = (this._stallAlarmTimer || 0) - dt;
      if (this._stallAlarmTimer <= 0) {
        this._stallAlarmTimer = 0.65;
        this.sfx.playStallAlarm?.();
      }
    } else {
      this._stallAlarmTimer = 0;
    }
    this._updateStory(dt);
    this._updateOpenWorldActivities(dt, now);
    if (!this.activeCutscene) this._updateSideJob(dt);
    this._updatePayphoneProximity(now);
    this._checkPayNSpray(now);
    this._updateSpikeStrips(dt, now);
    this._checkHiddenPackages();
    this._checkCustomWaypoint();
    this._updateSandboxInteractions(dt, now);
    this._updateGpsArrow(dt);
    this.malibuVip?.update?.(simDt, this.elapsedSec, this.localState.x, this.localState.z, this.inMalibuVip);
    this._updateCamera(dt);
    // 1986 SPD VHF Police Dispatch audio whenever Wanted Stars escalate
    if (this.localWantedStars > this._prevWantedStars) {
      this.sfx.playPoliceDispatch?.();
    }
    this._prevWantedStars = this.localWantedStars;
    // Continuous Playable SPD Siren loop when toggled ON via [H]
    if (this.playerSirenOn && this.localState.vehicleId) {
      this._playerSirenTimer -= dt;
      if (this._playerSirenTimer <= 0) {
        this._playerSirenTimer = 1.15;
        this.sfx.playSirenPulse?.();
        this.traffic?.reactToHorn?.(this.carState.x, this.carState.z);
      }
    } else if (this.playerSirenOn) {
      this.playerSirenOn = false;
    }
    this.world.update(this.elapsedSec, dt, this.localState.x, this.localState.z, this.camera.position.x, this.camera.position.z);
    if (this.renderer.shadowMap.enabled) {
      const { x, z } = this.activeCutscene?.at || this.localState;
      this.world.updateShadowTarget?.(x, z);
    }
    const landmarkState = this.landmarks.update(
      this.elapsedSec,
      dt,
      this.localState.x,
      this.localState.z,
      this.localWantedStars
    );
    this.lastHelicopter = landmarkState?.helicopter || null;
    if (!this.activeCutscene) this._updateHostileHelicopterFire(dt);
    const atmoState = this.atmosphereFX.update(this.elapsedSec, dt, this.localState.x, this.localState.z);
    this.lightningFlash = atmoState?.lightningFlash || 0;
    if (atmoState?.thunderTriggered) {
      this.sfx.playThunder?.();
    }
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboCount = 0;
    }
    this.stunts.update(this.elapsedSec);
    this.damageSmokeTimer -= dt;
    if (this.damageSmokeTimer <= 0) {
      this.damageSmokeTimer = 0.14;
      for (const v of this.vehicles.values()) {
        const hp = v.meta.hp ?? 100;
        if (hp > 0 && hp < 60) {
          const hoodX = v.current.x + Math.sin(v.current.yaw) * 1.45;
          const hoodZ = v.current.z + Math.cos(v.current.yaw) * 1.45;
          const baseY = v.current.y || 0;
          // Progressive Solmar smoke -> thick black smoke -> roaring engine fire!
          this.effects?.spawnFireSmoke?.(hoodX, baseY + 1.05, hoodZ, hp >= 35);
          if (hp < 22) {
            this.effects?.spawnFirePuff?.(hoodX, baseY + 0.98, hoodZ);
          }
        }
        if (v.meta.submerged && hp > 0 && Math.random() < 0.55) {
          this.effects?.spawnWaterBubbles?.(v.current.x, (v.current.y || -1.2) + 0.6, v.current.z);
        }
      }
    }
    // Engine Fire Burn-Down (< 18% HP): drains vehicle HP until catastrophic explosion!
    if (this.localState.vehicleId && this.localSeatRole === 'driver') {
      const curV = this.vehicles.get(this.localState.vehicleId);
      const curHp = curV?.meta?.hp ?? 100;
      if (curV && curHp > 0 && curHp <= 18) {
        this._engineFireDamageTimer -= dt;
        if (this._engineFireDamageTimer <= 0) {
          this._engineFireDamageTimer = 0.75;
          this._applyVehicleSelfDamage(curV, 4, 'hood');
        }
      }
    }
    this.effects.update(dt);
    this._emitNetworkState(now);
    this._emitHudSnapshot(now);
    // The whole scene takes several ms to judge, so a round is spread over 8 frames instead of stalling one
    const tiny = (this._tinyQueue ||= []);
    if (!tiny.length && now >= (this._nextTinyCullAt || 0)) {
      this._nextTinyCullAt = now + 400;
      for (const o of this.scene.children) {
        if (!o.isMesh && o.children.length > 40) for (const child of o.children) tiny.push(child);
        else tiny.push(o);
      }
      this._tinyStep = Math.ceil(tiny.length / 8);
    }
    for (let n = 0; n < this._tinyStep && tiny.length; n++) {
      const o = tiny.pop();
      // what is not drawn needs no judging: drawSeen judges it afresh on the frame it comes back
      if (!o._unseen && !o.parent?._unseen) hideTinyMeshes(o, this.camera);
    }

    const rigs = (this._drawRigs ||= []);
    rigs.length = 0;
    for (const list of [this.vehicles.values(), this.remotePlayers.values(), this.traffic.cars, this.traffic.pedestrians]) {
      for (const o of list) {
        if (o.rig?.group?.parent !== this.scene) continue;
        this.farCars.offer(o);
        this.farPeople.offer(o);
        rigs.push(o.rig.group);
      }
    }
    drawSeen(rigs, this.camera, () => (this.composer ? this.composer.render() : this.renderer.render(this.scene, this.camera)), this.farCars, this.farPeople);
  };

  _clearSpikeStrips() {
    for (let i = 0; i < this._spikeStrips.length; i++) {
      const st = this._spikeStrips[i];
      if (st.group) this.scene.remove(st.group);
      for (let j = 0; j < st.disposables.length; j++) {
        st.disposables[j].dispose?.();
      }
    }
    this._spikeStrips.length = 0;
  }

  _spawnVcpdSpikeStrip(cx, cz, roadYaw) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = roadYaw;
    const disposables = [];
    const track = (r) => {
      disposables.push(r);
      return r;
    };

    // Center metal SPD Spike Strip bar + 10 gleaming steel tire spikes
    const baseMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.8 }));
    const spikeMat = track(new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#ffd84d', emissiveIntensity: 0.85, roughness: 0.18, metalness: 0.95 }));
    const stripBase = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 0.08, 0.55)), baseMat);
    stripBase.position.y = 0.04;
    g.add(stripBase);
    const spikeGeo = track(new THREE.ConeGeometry(0.065, 0.24, 5));
    for (let i = -4; i <= 4; i++) {
      const sp = new THREE.Mesh(spikeGeo, spikeMat);
      sp.position.set(i * 0.68, 0.18, 0);
      g.add(sp);
    }

    // Twin iconic 1986 Red/White SPD Roadblock Sawhorses flanking the spike strip
    const redBarMat = track(new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.55, roughness: 0.45 }));
    const whiteBarMat = track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 }));
    const beaconMat = track(new THREE.MeshBasicMaterial({ color: '#ff2a4d' }));
    const boardGeo = track(new THREE.BoxGeometry(2.3, 0.34, 0.14));
    const legGeo = track(new THREE.BoxGeometry(0.14, 1.05, 0.14));
    const beaconGeo = track(new THREE.SphereGeometry(0.13, 8, 6));
    for (const side of [-4.6, 4.6]) {
      const topBoard = new THREE.Mesh(boardGeo, redBarMat);
      topBoard.position.set(side, 0.92, 0);
      const midBoard = new THREE.Mesh(boardGeo, whiteBarMat);
      midBoard.position.set(side, 0.56, 0);
      const legL = new THREE.Mesh(legGeo, baseMat);
      legL.position.set(side - 0.85, 0.52, 0);
      const legR = new THREE.Mesh(legGeo, baseMat);
      legR.position.set(side + 0.85, 0.52, 0);
      const lamp = new THREE.Mesh(beaconGeo, beaconMat);
      lamp.position.set(side, 1.18, 0);
      g.add(topBoard, midBoard, legL, legR, lamp);
    }

    this.scene.add(g);
    this._spikeStrips.push({
      x: cx,
      z: cz,
      yaw: roadYaw,
      group: g,
      disposables,
      spawnedAt: performance.now(),
      triggered: false,
    });
  }

  _updateSpikeStrips(dt, now) {
    // Decrement active flat-tire timer & emit metallic rim sparks on land cars
    if (this.flatTireTimer > 0) {
      this.flatTireTimer = Math.max(0, this.flatTireTimer - dt);
      if (this.localState.vehicleId && Math.abs(this.carState.speed) > 4) {
        this._flatSparkTimer -= dt;
        if (this._flatSparkTimer <= 0) {
          this._flatSparkTimer = 0.16;
          this.effects?.spawnWallSparks?.(this.carState.x, 0.25, this.carState.z);
        }
      }
      if (this.flatTireTimer === 0 && this.localState.vehicleId) {
        this.onToast?.('🔧 Run-Flat Tires Stabilized!');
        this.lastHudEmit = 0;
      }
    }

    // Spawn a 3+ Star SPD Roadblock & Spike Strip ahead of fast-driving wanted players
    if (
      this.localWantedStars >= 3 &&
      this.localState.vehicleId &&
      this.localState.alive &&
      now >= this._nextRoadblockAt &&
      this._spikeStrips.length < 2
    ) {
      const activeVeh = this.vehicles.get(this.localState.vehicleId);
      const model = activeVeh?.meta?.model || '';
      const isGroundCar = !isAircraftModel(model) && !isBoatModel(model) && model !== 'rhino';
      if (isGroundCar && this.carState.speed >= 11) {
        const aheadX = this.carState.x + Math.sin(this.carState.yaw) * 72;
        const aheadZ = this.carState.z + Math.cos(this.carState.yaw) * 72;
        if (isPointOnLand(aheadX, aheadZ, 3.0)) {
          this._spawnVcpdSpikeStrip(aheadX, aheadZ, this.carState.yaw);
          this._nextRoadblockAt = now + 15000;
          this.sfx.playPoliceDispatch?.();
          this.onToast?.('🚧 SPD ROADBLOCK & SPIKE STRIP AHEAD!');
        }
      }
    }

    // Evaluate collisions & cleanup expired/distant roadblocks
    for (let i = this._spikeStrips.length - 1; i >= 0; i--) {
      const st = this._spikeStrips[i];
      const dist = Math.hypot(this.localState.x - st.x, this.localState.z - st.z);
      if (dist > 140 || now - st.spawnedAt > 24000 || this.localWantedStars < 2) {
        this.scene.remove(st.group);
        for (let j = 0; j < st.disposables.length; j++) st.disposables[j].dispose?.();
        this._spikeStrips.splice(i, 1);
        continue;
      }

      if (!st.triggered && this.localState.vehicleId && dist < 7.2 && (this.carState.y || 0) < 1.2) {
        const activeVeh = this.vehicles.get(this.localState.vehicleId);
        const model = activeVeh?.meta?.model || '';
        if (isAircraftModel(model) || isBoatModel(model)) continue;
        // Project car position into roadblock local frame (fwd vs lateral)
        const dx = this.carState.x - st.x;
        const dz = this.carState.z - st.z;
        const sinY = Math.sin(st.yaw);
        const cosY = Math.cos(st.yaw);
        const fwdDist = Math.abs(dx * sinY + dz * cosY);
        const latDist = Math.abs(dx * cosY - dz * sinY);
        if (fwdDist < 2.2 && latDist < 6.4) {
          st.triggered = true;
          if (latDist < 3.4 && model !== 'rhino') {
            if (activeVeh?.meta?.bulletproofTires) {
              this.sfx.playCrash?.(0.75);
              this.effects?.spawnWallSparks?.(st.x, 0.35, st.z);
              this.cameraDirector.addShake(0.22);
              this.onToast?.('🛡️ BULLETPROOF KEVLAR TIRES shredded the SPD Spike Strip!');
              this._registerCombo('Armor-Weave Breach');
            } else {
              this.flatTireTimer = 6.5;
              this.sfx.playTireBlowout?.();
              this.effects?.spawnWallSparks?.(st.x, 0.35, st.z);
              this.cameraDirector.addShake(0.45);
              this.onToast?.("🚨 SPD SPIKE STRIP! TIRES BLOWN — Hit Quick Coat or wait 6s!");
              this.lastHudEmit = 0;
            }
          } else {
            this.sfx.playCrash?.(1.0);
            this.effects?.spawnWallSparks?.(this.carState.x, 0.85, this.carState.z);
            this.cameraDirector.addShake(0.32);
            this._registerCombo('Roadblock Breach');
          }
          this.scene.remove(st.group);
          for (let j = 0; j < st.disposables.length; j++) st.disposables[j].dispose?.();
          this._spikeStrips.splice(i, 1);
        }
      }
    }
  }

  _registerCombo(label = 'Action') {
    this.comboCount = Math.min(20, (this.comboCount || 0) + 1);
    this.comboTimer = 9.0;
    if (this.comboCount >= 2) {
      const bonus = Math.min(20, this.comboCount * 3);
      this.sfx.playComboChime?.(this.comboCount);
      this.socket.emit('story:reward', {
        chapterId: `combo-${this.comboCount}-${Date.now()}`,
        rewardCash: bonus,
      });
      this.onToast?.(`🔥 ${this.comboCount}x SOLMAR COMBO (${label})! +$${bonus}`);
    }
  }

  _applyHelicopterDamage(amount) {
    const res = this.landmarks?.damageHelicopter?.(amount);
    if (!res) return false;
    this.sfx.playHitmarker();
    this.onHitmarker?.(res.destroyed);
    this.effects?.spawnSparks?.(res.x, res.y, res.z, 8);
    if (res.destroyed) {
      this.effects?.spawnExplosion?.(res.x, res.y, res.z, 2.0);
      this.sfx.playExplosion();
      this.cameraDirector?.addShake?.(0.65);
      this.socket.emit('story:reward', {
        chapterId: `vcpd-air1-${Date.now()}`,
        rewardCash: 250,
      });
      this.onToast?.('🚁 SPD AIR 1 SHOT DOWN! +$250!');
      this._registerCombo('SPD Air 1');
    }
    return true;
  }

  _applyVehicleSelfDamage(entry, amount, zone = 'hood') {
    if (!entry || !amount || amount <= 0) return;
    const now = performance.now();
    if (now - this._lastCrashDmgAt < 450) return;
    this._lastCrashDmgAt = now;
    const dmg = Math.max(1, Math.min(45, Math.round(amount)));
    entry.rig?.applyZoneDamage?.(zone, dmg > 18 ? 2 : 1);
    if (this._isLocalOnlyVehicle(entry.meta.id)) {
      entry.meta.hp = Math.max(0, (entry.meta.hp ?? 100) - dmg);
      if (entry.meta.hp <= 0) this._explodeLocalVehicle(entry);
      return;
    }
    this.socket.emit('vehicle:damage', { vehicleId: entry.meta.id, damage: dmg, zone }, (res) => {
      if (res?.ok && typeof res.hp === 'number') {
        entry.meta.hp = res.hp;
        if (res.destroyed) {
          this._explodeLocalVehicle(entry);
        } else if (res.hp <= 18 && res.hp + dmg > 18) {
          this.onToast?.('🔥 ENGINE ON FIRE! Press [F] to BAIL OUT before it blows!');
        }
      }
    });
  }

  _explodeLocalVehicle(entry) {
    if (!entry) return;
    const ex = entry.current.x;
    const ey = (entry.current.y || 0) + 0.85;
    const ez = entry.current.z;
    this.effects?.spawnExplosion?.(ex, ey, ez, 2.2);
    this.sfx.playExplosion?.();
    this.cameraDirector.addShake(0.85);
    this.onToast?.(`💥 ${entry.meta.name} EXPLODED!`);
    this._applyExplosionDamageToPlayer(ex, ey, ez, 11.5, 95, `${entry.meta.name} Explosion`);
  }

  _updateAirplaneFlight(dt, entry) {
    let throttle = 0;
    let steerInput = 0;
    let pitchUp = false;
    let pitchDown = false;
    if (this.inputEnabled && !this.introActive) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
      pitchUp = this.keys.has('Space');
      pitchDown = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    }

    const planeSpec = getVehicleSpec(entry.meta.model);
    const planeOutOfFuel = this._updateVehicleFuel(dt, entry, throttle > 0 ? 1.0 : 0.35, false, true);
    if (planeOutOfFuel) throttle = Math.min(0, throttle);

    // Hardcore propeller thrust + air drag + steep climb energy bleed!
    if (throttle > 0) {
      this.carState.speed = Math.min(planeSpec.maxSpeed || 52.0, this.carState.speed + (planeSpec.accel || 14.5) * dt);
    } else if (throttle < 0) {
      this.carState.speed = Math.max(-3.0, this.carState.speed - 14.5 * dt);
    } else {
      this.carState.speed = Math.max(0, this.carState.speed - (this.carState.y > 0.6 ? 6.4 : 7.5) * dt);
    }

    const groundY = this._getTerrainY(this.carState.x, this.carState.z);
    const airborne = this.carState.y > groundY + 0.65;
    const stall = airborne && this.carState.speed < 20.5;
    this._planeStall = stall;

    // Hardcore aerodynamics: MUST reach >= 26.0 m/s (~94 km/h) to liftoff! Stall causes violent nose dive & wing drop!
    const targetPitch = stall
      ? -0.56
      : pitchUp && (airborne || this.carState.speed >= 26.0)
        ? 0.36
        : pitchDown
          ? -0.34
          : airborne
            ? -0.04
            : 0;
    this._planePitch = THREE.MathUtils.lerp(this._planePitch || 0, targetPitch, Math.min(1, dt * 2.6));
    if (airborne) {
      this.carState.speed = THREE.MathUtils.clamp(this.carState.speed - Math.sin(this._planePitch) * 19.5 * dt, 5, 68);
    }

    const bankSink = airborne ? Math.abs(this.carState.steer) * 4.2 : 0;
    const liftVy = stall
      ? -18.5
      : airborne || this.carState.speed >= 26.0
        ? Math.sin(this._planePitch) * this.carState.speed * 0.62 - bankSink
        : 0;
    this.carState.vy = THREE.MathUtils.lerp(this.carState.vy, liftVy, Math.min(1, dt * 3.4));

    const yawRate = airborne ? 1.25 : Math.min(1, Math.abs(this.carState.speed) / 12) * 0.95;
    const windYaw = airborne ? (Math.sin(this.elapsedSec * 1.15) * 0.05 + (stall ? 0.45 : 0)) : 0;
    this.carState.steer = THREE.MathUtils.lerp(this.carState.steer, steerInput, Math.min(1, dt * 3.8));
    this.carState.yaw += (this.carState.steer * yawRate + windYaw) * dt;

    const fwdX = Math.sin(this.carState.yaw);
    const fwdZ = Math.cos(this.carState.yaw);
    this.carState.vx = fwdX * this.carState.speed;
    this.carState.vz = fwdZ * this.carState.speed;

    const prevVy = this.carState.vy;
    let nextY = THREE.MathUtils.clamp(this.carState.y + this.carState.vy * dt, groundY, 155);
    let curX = this.carState.x;
    let curZ = this.carState.z;
    let collided = false;
    for (let s = 0; s < 2; s++) {
      const r = this._resolveHelicopterCollision(
        curX + (this.carState.vx * dt) / 2,
        curZ + (this.carState.vz * dt) / 2,
        nextY,
        4.6
      );
      curX = r.x;
      curZ = r.z;
      if (r.collided) collided = true;
    }

    const nextGroundY = this._getTerrainY(curX, curZ);
    const isDodoInWater = entry.meta.model === 'dodo' && nextGroundY <= 0.05 && !isPointOnLand(curX, curZ, 0.4) && nextY <= 0.45;
    if (isDodoInWater) {
      this.carState.speed *= Math.max(0, 1 - 2.8 * dt);
      nextY = THREE.MathUtils.lerp(nextY, -1.8, Math.min(1, dt * 1.4));
      if (nextY < -0.65) {
        this.onToast?.('🌊 Solmar Puffin is a runway plane — it flooded in Solmar Bay!');
        this._toggleVehicle();
        return;
      }
    } else if (nextY <= nextGroundY) {
      if (prevVy < -5.8) {
        this.sfx.playCrash?.(1.1);
        this.cameraDirector.addShake(0.55);
        this._applyVehicleSelfDamage(entry, Math.round(Math.abs(prevVy) * 4.0), 'hood');
      }
      nextY = nextGroundY;
      if (this.carState.vy < 0) this.carState.vy = 0;
    }

    if (collided) {
      if (this.carState.speed > 9) {
        this.sfx.playCrash(1.0);
        this.effects?.spawnWallSparks?.(curX, nextY + 1.0, curZ);
        this.cameraDirector.addShake(0.52);
        this._applyVehicleSelfDamage(entry, Math.round(this.carState.speed * 1.35), 'hood');
      }
      this.carState.speed *= 0.2;
    }

    this.carState.x = curX;
    this.carState.y = nextY;
    this.carState.z = curZ;
    this.localState.x = curX;
    this.localState.y = nextY;
    this.localState.z = curZ;
    this.localState.yaw = this.carState.yaw;

    entry.current.x = curX;
    entry.current.y = nextY;
    entry.current.z = curZ;
    entry.current.yaw = this.carState.yaw;
    entry.current.speed = this.carState.speed;
    entry.rig.group.position.set(curX, nextY, curZ);
    entry.rig.group.rotation.y = this.carState.yaw;
    entry.rig.group.rotation.x = -this._planePitch;
    entry.rig.group.rotation.z = airborne ? this.carState.steer * 0.52 + (stall ? 0.65 : 0) : 0;
    entry.rig.updateVisuals({
      speed: this.carState.speed,
      steer: this.carState.steer,
      drifting: false,
      nitro: false,
      occupied: true,
      headlightsOn: this.headlightsOn,
      altitude: nextY,
      dt,
    });

    if (this.carState.speed > 4) {
      this.camYaw = lerpAngle(this.camYaw, this.carState.yaw + Math.PI, Math.min(1, dt * 2.5));
    }
    this.sfx.updateEngine(
      !planeOutOfFuel,
      Math.min(1, Math.abs(this.carState.speed) / Math.max(20, planeSpec.maxSpeed || 52)),
      false,
      'prop'
    );
  }

  _tryHitVcpdHelicopter(origin, dir, range, damage) {
    const h = this.landmarks?.getHelicopterState?.();
    if (!h || !h.alive) return false;
    // Long reach for looking up, but never through a wall
    const maxR = this.collision.raycastBuildings(origin, dir, Math.max(range || 120, 175));
    const meshes = this.landmarks?.getHelicopterHitMeshes?.();
    if (meshes && meshes.length > 0) {
      const rc = new THREE.Raycaster(origin, dir, 0.5, maxR);
      if (rc.intersectObjects(meshes, false).length > 0) {
        return this._applyHelicopterDamage(damage);
      }
    }
    // Generous analytical ray-to-sphere check against SPD Air 1 fuselage/rotors so looking up reliably hits!
    const toH = new THREE.Vector3(h.x - origin.x, (h.y || 40) - origin.y, h.z - origin.z);
    const proj = toH.dot(dir);
    if (proj > 2 && proj <= maxR) {
      const closest = origin.clone().addScaledVector(dir, proj);
      if (closest.distanceTo(new THREE.Vector3(h.x, h.y || 40, h.z)) <= 4.8) {
        return this._applyHelicopterDamage(damage);
      }
    }
    return false;
  }

  activateEnergyDrink(durationSec = 30) {
    this.colaBuffSec = Math.max(this.colaBuffSec || 0, Number(durationSec) || 30);
    this.stamina = 100;
    this.staminaExhausted = false;
    this.sfx.playHeal?.();
    this.onToast?.('⚡ 1986 SOLMAR COLA TURBO! Full Stamina + Infinite Sprint for 30s!');
    this.lastHudEmit = 0;
  }

  equipOutfit(outfitId) {
    if (!outfitId) return;
    if (!this.ownedOutfits?.has(outfitId) && outfitId !== 'tommy-hawaiian') {
      this.onToast?.('👔 Buy this Designer Outfit in Shop [B] -> STYLE & PERKS first!');
      return;
    }
    this._applyOutfitHotSwap(outfitId, true);
    this.socket.emit('player:outfit', { outfit: outfitId });
  }

  summonBodyguard(durationSec = 90) {
    this._dismissBodyguard();
    const rig = new CharacterRig({
      nickname: 'Bram Okafor (Bodyguard)',
      outfitId: 'vice-white',
      isLocal: false,
      isHost: false,
    });
    rig.setWeapon('smg');
    const spawnX = this.localState.x + 2.4;
    const spawnZ = this.localState.z + 2.4;
    const spawnY = this._getTerrainY(spawnX, spawnZ);
    rig.group.position.set(spawnX, spawnY, spawnZ);
    this.scene.add(rig.group);
    this.bodyguard = {
      rig,
      x: spawnX,
      y: spawnY,
      z: spawnZ,
      yaw: this.localState.yaw,
      timeLeft: Number(durationSec) || 90,
      fireCooldown: 0.4,
    };
    this.sfx.playMissionChime?.();
    this.onToast?.('🕶️ BRAM OKAFOR BODYGUARD ON DUTY! Armed with Rattler SMG for 90s!');
    this.lastHudEmit = 0;
  }

  _dismissBodyguard() {
    if (!this.bodyguard) return;
    this.scene.remove(this.bodyguard.rig.group);
    this.bodyguard.rig.dispose?.();
    this.bodyguard = null;
  }

  _getChallengeList() {
    return (
      Economy.VICE_CHALLENGES || [
        { id: 'ch-drift', title: 'Solmar Drift King', kind: 'drift', goal: 300, unit: 'm', reward: 120 },
        { id: 'ch-speed', title: 'Ocean Drive 150 KM/H', kind: 'speed', goal: 150, unit: 'km/h', reward: 95 },
        { id: 'ch-summit', title: 'Climb Mt. Solmar Highlands', kind: 'altitude', goal: 35, unit: 'm', reward: 140 },
        { id: 'ch-casino', title: 'High Roller Casino Win', kind: 'casino', goal: 1, unit: 'win', reward: 110 },
        { id: 'ch-brawl', title: 'Street Brawl Knockouts', kind: 'ko', goal: 3, unit: 'KOs', reward: 130 },
      ]
    );
  }

  _getActiveChallengeHud() {
    const list = this._getChallengeList();
    if (!list.length) return null;
    const c = list[this.challengeIndex % list.length];
    return {
      id: c.id,
      title: c.title,
      progress: Math.min(c.goal, Math.floor(this.challengeProgress || 0)),
      goal: c.goal,
      unit: c.unit || '',
      reward: c.reward || 100,
    };
  }

  _advanceChallenge(kind, amount, absolute = false) {
    const list = this._getChallengeList();
    if (!list.length) return;
    const c = list[this.challengeIndex % list.length];
    if (!c || (c.type || c.kind) !== kind) return;
    this.challengeProgress = absolute
      ? Math.max(this.challengeProgress || 0, amount)
      : (this.challengeProgress || 0) + amount;
    if (this.challengeProgress >= c.goal) {
      const hustlerMult = this.ownedPerks?.has('perk_hustler') ? 1.25 : 1.0;
      const payout = Math.round((c.reward || 100) * hustlerMult);
      this.challengeProgress = 0;
      this.challengeIndex = (this.challengeIndex + 1) % list.length;
      this.sfx.playMissionPassed?.() || this.sfx.playMissionChime();
      this.socket.emit('story:reward', {
        chapterId: `combo-challenge-${c.id}-${Date.now().toString(36)}`,
        rewardCash: payout,
      });
      this.onToast?.(`🏆 CHALLENGE PASSED: ${c.title}! +$${payout} Bonus!`);
      this.lastHudEmit = 0;
    }
  }

  notifyCasinoWin() {
    this._advanceChallenge('casino', 1);
  }

  _updateBuffsBodyguardAndChallenges(dt) {
    if (this.colaBuffSec > 0) {
      this.colaBuffSec = Math.max(0, this.colaBuffSec - dt);
    }

    // Track live addictive Solmar Challenges!
    if (this.localState.vehicleId) {
      const kmh = Math.abs(this.carState.speed) * 3.6;
      if (this.carState.drifting && Math.abs(this.carState.speed) > 6) {
        this._advanceChallenge('drift', Math.abs(this.carState.speed) * dt);
      }
      if (kmh >= 150) {
        this._advanceChallenge('speed', kmh, true);
      }
    }
    const curY = this.localState.vehicleId ? this.carState.y : this.localState.y;
    if (curY >= 35 && this._getTerrainY(this.localState.x, this.localState.z) >= 32) {
      this._advanceChallenge('altitude', curY, true);
    }

    // Update Hired 3D AI Bodyguard (Bram Okafor)
    if (this.bodyguard) {
      const bg = this.bodyguard;
      bg.timeLeft -= dt;
      if (bg.timeLeft <= 0 || !this.localState.alive) {
        this._dismissBodyguard();
        this.onToast?.('🕶️ Bram Okafor Bodyguard shift ended. Call again in Shop [B]!');
        return;
      }

      const tx = (this.localState.vehicleId ? this.carState.x : this.localState.x) - Math.cos(this.localState.yaw) * 2.6;
      const tz = (this.localState.vehicleId ? this.carState.z : this.localState.z) + Math.sin(this.localState.yaw) * 2.6;
      const dx = tx - bg.x;
      const dz = tz - bg.z;
      const dist = Math.hypot(dx, dz);

      let anim = 'idle';
      if (dist > 34) {
        bg.x = tx;
        bg.z = tz;
      } else if (dist > 3.2) {
        const moveSpd = dist > 10 ? 13.0 : 8.2;
        bg.x += (dx / dist) * moveSpd * dt;
        bg.z += (dz / dist) * moveSpd * dt;
        bg.yaw = lerpAngle(bg.yaw, Math.atan2(dx, dz), Math.min(1, dt * 10));
        anim = dist > 10 ? 'sprint' : 'walk';
      }
      bg.y = this._getTerrainY(bg.x, bg.z);
      bg.rig.group.visible = !this.localState.vehicleId;
      bg.rig.group.position.set(bg.x, bg.y, bg.z);
      bg.rig.group.rotation.y = bg.yaw;
      bg.rig.updateAnimation(anim, dt);

      // Engage nearest hostile mission guard or chasing SPD officer within 38m!
      bg.fireCooldown -= dt;
      if (!this.localState.vehicleId && bg.fireCooldown <= 0) {
        let targetGuard = null;
        let bestGD = 38;
        for (const g of this.missionGuards.values()) {
          if (!g.alive) continue;
          const gp = g.rig.group.position;
          const d = Math.hypot(gp.x - bg.x, gp.z - bg.z);
          if (d < bestGD) {
            bestGD = d;
            targetGuard = g;
          }
        }
        if (targetGuard) {
          bg.fireCooldown = 0.42;
          const gp = targetGuard.rig.group.position;
          bg.yaw = Math.atan2(gp.x - bg.x, gp.z - bg.z);
          bg.rig.group.rotation.y = bg.yaw;
          bg.rig.triggerAttack?.();
          this.effects?.spawnTracer?.(
            { x: bg.x, y: bg.y + 1.4, z: bg.z },
            { x: gp.x, y: (gp.y || 0) + 1.2, z: gp.z },
            'smg'
          );
          this.sfx.playShot?.('smg');
          this._damageMissionGuard(targetGuard, 22, gp.x, (gp.y || 0) + 1.2, gp.z, 'BRAM HIT!');
        } else if (this.localWantedStars >= 1) {
          for (const cop of this.policeUnits.values()) {
            if (!cop.meta.alive) continue;
            const d = Math.hypot(cop.current.x - bg.x, cop.current.z - bg.z);
            if (d <= 36) {
              bg.fireCooldown = 0.55;
              bg.yaw = Math.atan2(cop.current.x - bg.x, cop.current.z - bg.z);
              bg.rig.group.rotation.y = bg.yaw;
              bg.rig.triggerAttack?.();
              this.effects?.spawnTracer?.(
                { x: bg.x, y: bg.y + 1.4, z: bg.z },
                { x: cop.current.x, y: 1.2, z: cop.current.z },
                'smg'
              );
              this.sfx.playShot?.('smg');
              break;
            }
          }
        }
      }
    }
  }

  _updatePoliceBusting(dt) {
    if (!this.localState.alive || this.localWantedStars < 1 || this._isDrivingRhino()) {
      this.bustProgress = Math.max(0, (this.bustProgress || 0) - dt * 2.5);
      return;
    }
    const { x: px, y: py, z: pz } = this.localState.vehicleId ? this.carState : this.localState;
    const stoppedOrOnFoot = !this.localState.vehicleId || Math.abs(this.carState.speed) < 2.2;
    let copGrabbing = false;
    if (stoppedOrOnFoot && (py || 0) - this._getTerrainY(px, pz) <= 2.5) {
      for (const cop of this.policeUnits.values()) {
        if (!cop.meta.alive || cop.meta.kind === 'boat') continue;
        const reach = cop.meta.kind === 'officer' || cop.meta.kind === 'swat' ? 2.85 : 3.2;
        if (Math.hypot(cop.current.x - px, cop.current.z - pz) <= reach) {
          copGrabbing = true;
          break;
        }
      }
    }
    if (copGrabbing) {
      this.bustProgress = Math.min(1, (this.bustProgress || 0) + dt / 1.95);
      if (this.bustProgress >= 1) {
        this.bustProgress = 0;
        this.onToast?.('🚨 ARRESTED BY SPD! Released at Flamingo Row Precinct.');
        this.socket.emit('combat:selfDamage', { damage: 100, source: 'SPD Arrest (Arrested)', explosive: true, arrest: true });
      }
    } else {
      this.bustProgress = Math.max(0, (this.bustProgress || 0) - dt * 1.6);
    }
  }

  _updateHostileHelicopterFire(dt) {
    // Balance nerf for flying helicopters/planes: 2+ Star SPD Anti-Air flak & lock-on tracers hammer sky-campers!
    const activeVeh = this.localState.vehicleId ? this.vehicles.get(this.localState.vehicleId) : null;
    const flyingAircraft =
      activeVeh && isAircraftModel(activeVeh.meta.model) && this.carState.y > 4.5;
    if (flyingAircraft && this.localWantedStars >= 2 && this.localState.alive) {
      this._aaMissileTimer = (this._aaMissileTimer ?? 2.8) - dt;
      if (this._aaMissileTimer <= 0) {
        this._aaMissileTimer = Math.max(1.7, 3.6 - this.localWantedStars * 0.35);
        const aaOrigin = { x: this.carState.x + (Math.random() - 0.5) * 45, y: 1.5, z: this.carState.z + (Math.random() - 0.5) * 45 };
        this.effects?.spawnShot?.(aaOrigin, { x: this.carState.x, y: this.carState.y, z: this.carState.z }, 'rpg');
        if (Math.random() < 0.58) {
          const aaDmg = 12 + this.localWantedStars * 3;
          this.effects?.spawnSparks?.(this.carState.x, this.carState.y, this.carState.z, 8);
          this.cameraDirector.addShake(0.42);
          this._applyVehicleSelfDamage(activeVeh, aaDmg, 'hood');
          this.onToast?.(`🚨 SPD ANTI-AIR HIT! (-${aaDmg} Aircraft HP — Evade or Bail [F]!)`);
        }
      }
    }

    const h = this.lastHelicopter;
    if (!h?.hostile || !h.alive || !this.localState.alive) {
      this._heliFireCooldown = 2.0;
      return;
    }
    const tx = this.localState.vehicleId ? this.carState.x : this.localState.x;
    const ty = this.localState.vehicleId ? this.carState.y : this.localState.y;
    const tz = this.localState.vehicleId ? this.carState.z : this.localState.z;
    const dist = Math.hypot(h.x - tx, h.z - tz);
    if (dist > 68) return;
    this._heliFireCooldown -= dt;
    if (this._heliFireCooldown > 0) return;
    this._heliFireCooldown = 3.4;
    const heliHitChance = this.localState.vehicleId ? 0.18 : 0.25;
    const landedHit = Math.random() <= heliHitChance;
    const spread = landedHit ? 0.9 : 4.8;
    this.effects?.spawnShot?.(
      { x: h.x, y: (h.y || 30) - 1.4, z: h.z },
      { x: tx + (Math.random() - 0.5) * spread, y: ty + 0.9, z: tz + (Math.random() - 0.5) * spread },
      'smg'
    );
    this.effects?.spawnSparks?.(tx + (Math.random() - 0.5) * spread, ty + 0.5, tz + (Math.random() - 0.5) * spread, 5);
    const inRhino = Boolean(
      this.localState.vehicleId &&
        (this.vehicles.get(this.localState.vehicleId)?.meta?.model === 'rhino' ||
          String(this.localState.vehicleId).startsWith('panzer-'))
    );
    if (landedHit && !inRhino && this.localState.alive) {
      this.handleLocalHurt();
      this.effects?.spawnFloatingText?.(tx, ty + 2.25, tz, '-5 HP', '#ff2a4d');
      this.socket.emit('combat:selfDamage', { damage: 5, source: 'SPD Air 1' });
    }
  }

  destroy() {
    this.destroyed = true;
    clearTimeout(this._chapterNextTimer);
    cancelAnimationFrame(this.rafId);
    clearTimeout(this._cardTimer);
    this.exitPointerLock();

    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('contextmenu', this._onContextMenu);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('wheel', this._onWheel);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);

    this._clearMissionEntities(true);
    this._clearSpikeStrips();
    this._dropScene();
    this._dismissBodyguard();
    this._cancelSideJob(false);
    if (this.sideJobMarker) {
      this.scene.remove(this.sideJobMarker.group);
      this.sideJobMarker.beamGeo.dispose();
      this.sideJobMarker.beamMat.dispose();
      this.sideJobMarker.ringGeo.dispose();
      this.sideJobMarker.ringMat.dispose();
      this.sideJobMarker = null;
    }
    if (this._towCableMesh) {
      this.scene.remove(this._towCableMesh);
      this._towCableMesh = null;
    }
    if (this._gpsRoadMesh) {
      this.scene.remove(this._gpsRoadMesh);
      this._gpsRoadMesh = null;
      this._gpsRoadMat = null;
    }
    if (this.gpsArrow) {
      this.scene.remove(this.gpsArrow);
      for (let i = 0; i < this._gpsArrowDisposables.length; i++) {
        this._gpsArrowDisposables[i].dispose?.();
      }
      this._gpsArrowDisposables = [];
      this.gpsArrow = null;
    }
    this.traffic.dispose();
    this.farCars.dispose();
    this.farPeople.dispose();
    this.landmarks?.dispose();
    this.malibuVip?.dispose?.();
    this.atmosphereFX?.dispose();
    this.stunts?.dispose();
    this.composer?.dispose();
    this.envRT?.dispose();
    this.sfx.dispose();
    if (this.heliLandingRing) {
      this.scene.remove(this.heliLandingRing.group);
      this.heliLandingRing = null;
    }
    this.effects.dispose();
    this.localRig.dispose();
    for (const entry of this.remotePlayers.values()) entry.rig.dispose();
    this.remotePlayers.clear();
    for (const entry of this.vehicles.values()) entry.rig.dispose();
    this.vehicles.clear();
    for (const cop of this.policeUnits.values()) cop.rig.dispose();
    this.policeUnits.clear();
    this.world.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss(); // shared shapes still point at it, so the browser would keep its memory
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
