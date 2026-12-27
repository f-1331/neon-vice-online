import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ViceCityWorld } from './ViceCityWorld';
import { CollisionSystem } from './CollisionSystem';
import { CharacterRig } from './CharacterMesh';
import { VehicleRig } from './VehicleMesh';
import { PoliceUnitRig } from './PoliceMesh';
import { TrafficSystem } from './TrafficSystem';
import { CombatEffects } from './CombatEffects';
import { CityLandmarks } from './CityLandmarks';
import { AtmosphereFX } from './AtmosphereFX';
import { CameraDirector } from './CameraDirector';
import { StuntSystem } from './StuntRamps';
import { SoundFX } from './SoundFX';
import { createSunsetEnvMap } from './ProceduralTextures';
import { loadSaveData, writeSaveData } from '../net/SaveManager';
import {
  BUILDING_AABBS,
  OCEAN_BOUNDS,
  PAY_N_SPRAY,
  WEAPON_STATS,
  WORLD_BOUNDS,
  clampToNearestLand,
  clampToNearestWater,
  isPointInWater,
  isPointOnLand,
} from '../config/worldData';
import { STORY_CHAPTERS } from '../config/storyMissions';
import { HIDDEN_PACKAGES, STUNT_BONUS_TEXT, STUNT_REWARD } from '../config/sideActivities';
import { EASTER_EGGS } from '../config/easterEggs';
import { MISSION_START_MARKERS, PROPERTIES, VIP_DELIVERIES } from '../config/economy';

const OWNED_PROPS_FALLBACK_KEY = 'neon_vice_owned_props_v1';

const CLASSIC_CHEAT_CODES = [
  'PANZER',
  'SEAWAYS',
  'ASPIRINE',
  'PRECIOUSPROTECTION',
  'LEAVEMEALONE',
  'BIGBANG',
  'COMEFLYWITHME',
  'NUTTERTOOLS',
];

const WALK_SPEED = 7.2;
const SPRINT_SPEED = 12.6;
const JUMP_VELOCITY = 8.4;
const GRAVITY = 22.0;
const SEND_INTERVAL_MS = 40; // 25Hz network sync

const CAR_MAX_SPEED = 35.0;
const CAR_NITRO_SPEED = 47.0; // ~169 km/h with Turbo Nitro!
const CAR_MAX_REVERSE = -12.0;
const CAR_ACCEL = 22.5;
const CAR_BRAKE = 34.0;
const CAR_DRAG = 6.2;
const CAR_STEER_RATE = 2.45;
const CAR_DRIFT_STEER_MULT = 1.48;
const INTRO_DURATION = 5.5;

const TAXI_DESTINATIONS = [
  { name: 'Ocean View Hotel', x: 288, z: 148 },
  { name: 'Malibu Club', x: 286, z: -102 },
  { name: 'North Point Mall', x: 286, z: -355 },
  { name: 'Vercetti Estate', x: 0, z: 68 },
  { name: "Cortez's Yacht Pier", x: 128, z: 256 },
  { name: 'Hyman Stadium', x: -322, z: -355 },
  { name: 'Sunshine Autos', x: -322, z: 148 },
  { name: "Escobar Int'l Airport", x: -340, z: 332 },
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
  // 4 Vice Bay Causeway Bridges (z = -295, -165, 78, 222)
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
  }) {
    this.container = container;
    this.selfId = selfId;
    this.socket = socket;
    this.onPointerLockChange = onPointerLockChange;
    this.onHudFrame = onHudFrame;
    this.onHitmarker = onHitmarker;
    this.onStoryEvent = onStoryEvent;
    this.onToast = onToast;

    this.destroyed = false;
    this.inputEnabled = true;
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

    this.ammo = {
      fists: Infinity,
      pistol: WEAPON_STATS.pistol.magSize,
      smg: WEAPON_STATS.smg.magSize,
      shotgun: WEAPON_STATS.shotgun.magSize,
      rpg: WEAPON_STATS.rpg.magSize,
    };
    this.ammoState = this.ammo;
    this.reloadingUntil = 0;
    this.lastShotTime = 0;
    this.sideJob = null;
    this.sideJobMarker = null;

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
    this.missionGuards = new Map(); // Chapter 4 Syndicate Enforcers
    this.hostId = initialSnapshot?.room?.hostId || null;

    // 7-Chapter Story State
    this.storyIndex = 0;
    this.storyWaypointIdx = 0;
    this.storyTimerLeft = 0;
    this.storyCompletedAll = false;
    this._chapterNextTimer = null;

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
    this.graphicsQuality =
      saved.graphics === 'low' || saved.graphics === 'balanced' || saved.graphics === 'high'
        ? saved.graphics
        : 'balanced';
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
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
    this._initSideJobMarker();
    this._initGpsArrow();
    this.landmarks = new CityLandmarks(this.scene);
    this.atmosphereFX = new AtmosphereFX(this.scene);
    this.collectedPackages = new Set(saved.collectedPackages || []);
    this.discoveredEggs = new Set(Array.isArray(saved.discoveredEggs) ? saved.discoveredEggs : []);
    this.ownedProperties = this._loadOwnedProperties(saved);
    this.stuntCount = saved.stuntsCompleted || 0;
    this.stunts = new StuntSystem(this.scene);
    this.stunts.setCollectedIds(this.collectedPackages);
    this.cameraDirector = new CameraDirector(this.camera, this.collision);
    this.traffic = new TrafficSystem(this.scene);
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

    this.localRig = new CharacterRig({
      nickname: me?.nickname || 'Player',
      outfitId: me?.outfit || 'vice-white',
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
    const startChapter = Math.min(STORY_CHAPTERS.length - 1, saved.storyIndex || 0);
    this._startStoryChapter(startChapter);

    this.clock = new THREE.Clock();
    this.elapsedSec = 0;
    this.timeOfDay = 18.25;
    this._timeSyncAccum = 0;
    this._lastTrafficNight = null;
    this.lastSendTime = 0;
    this.lastHudEmit = 0;
    this.world.setTimeOfDay?.(this.timeOfDay);
    // Render first frame immediately so there is zero black startup flash
    this._updateCamera(0.016);
    this._emitHudSnapshot(performance.now() + 100);
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this._loop);
  }

  _bindEvents() {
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
      this.keys.add(e.code);
      if (e.repeat) return;

      // Classic GTA Vice City typed PC cheat code detector (last 24 uppercase A-Z letters)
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
      else if (e.code === 'KeyR') this._startReload();
      else if (e.code === 'KeyF' || e.code === 'KeyE') this._toggleVehicle();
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
          vName.includes('vcpd') ||
          vName.includes('cruiser') ||
          vName.includes('police') ||
          vName.includes('rhino');
        if (isEmergencyVehicle) {
          if (typeof this.sfx.playPoliceSirenPulse === 'function') {
            this.sfx.playPoliceSirenPulse();
          } else {
            this.sfx.playSirenPulse?.();
          }
        } else {
          this.sfx.playHorn();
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
        const rainOn = this.atmosphereFX.toggleRain();
        this.sfx.setRainAudio(rainOn);
        this.onToast?.(rainOn ? 'Weather: Tropical Neon Rain' : 'Weather: Clear Sunset');
      } else if (e.code === 'KeyL') {
        const modeName = this.world.cycleAtmosphere();
        if (Number.isFinite(this.world.timeOfDay)) {
          this.timeOfDay = this.world.timeOfDay;
        }
        const nf = this.world.nightFactor ?? 0;
        const isNightNow = this.timeOfDay >= 19.5 || this.timeOfDay < 5.75;
        this.landmarks?.setNightFactor?.(nf);
        this.traffic?.setNightMode?.(isNightNow);
        this._lastTrafficNight = isNightNow;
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
      this.cameraDirector.setRearView(false);
    };

    this._onContextMenu = (e) => {
      if (e.target === this.renderer.domElement) e.preventDefault();
    };

    this._onMouseDown = (e) => {
      if (!this.inputEnabled || this.introActive) return;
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
      const order = ['fists', 'pistol', 'smg', 'shotgun', 'rpg'];
      const idx = order.indexOf(this.localState.weapon);
      const nextIdx = (idx + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
      this.selectWeapon(order[nextIdx]);
    };

    this._onMouseMove = (e) => {
      if (!this.inputEnabled) return;
      const sensitivity = 0.0024;
      if (this.pointerLocked) {
        this.camYaw -= e.movementX * sensitivity;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + e.movementY * sensitivity,
          -0.22,
          1.02
        );
      } else if (this.rightDragging) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.camYaw -= dx * 0.0055;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, -0.22, 1.02);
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
    this._emitCurrentChapterBriefing();
    this.lastHudEmit = 0;
    this._emitHudSnapshot(performance.now());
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
    this.onToast?.(`GPS Waypoint set: ${cleanWp.label}`);
    this.lastHudEmit = 0;
    this._emitHudSnapshot(performance.now());
  }

  teleportToPoint(point) {
    if (!point || !Number.isFinite(Number(point.x)) || !Number.isFinite(Number(point.z))) return;
    const isDriving = Boolean(this.localState.vehicleId);
    const activeVeh = isDriving ? this.vehicles.get(this.localState.vehicleId) : null;
    const isBoat = activeVeh?.meta?.model === 'squalo';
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

    if (isDriving) {
      const entry = this.vehicles.get(this.localState.vehicleId);
      this.carState.x = resolved.x;
      this.carState.y = 0;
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
      this.localState.y = 0;
      this.localState.z = resolved.z;

      if (entry) {
        entry.current.x = resolved.x;
        entry.current.z = resolved.z;
        entry.current.speed = 0;
        entry.rig.group.position.set(resolved.x, 0, resolved.z);
        entry.rig.group.rotation.x = 0;
        entry.rig.group.rotation.z = 0;
      }

      if (this._isLocalOnlyVehicle(this.localState.vehicleId)) {
        this.socket.emit('player:move', {
          x: Number(resolved.x.toFixed(3)),
          y: WORLD_BOUNDS.groundY,
          z: Number(resolved.z.toFixed(3)),
          yaw: Number(this.carState.yaw.toFixed(3)),
          anim: 'idle',
          weapon: this.localState.weapon,
        });
      } else {
        this.socket.emit('vehicle:update', {
          x: Number(resolved.x.toFixed(3)),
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
      this.localState.y = WORLD_BOUNDS.groundY;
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

    if (point.label && String(point.label).toLowerCase().includes('vercetti')) {
      this.localState.yaw = Math.PI;
      this.camYaw = 0;
      if (isDriving) this.carState.yaw = Math.PI;
    }

    this._updateCamera(0.016);
    this.sfx.playMissionChime();
    const destLabel = point.label || `(${Math.round(resolved.x)}, ${Math.round(resolved.z)})`;
    this.onToast?.(`Fast Travel: ${destLabel}`);
    this.lastHudEmit = 0;
    this._emitHudSnapshot(performance.now());
  }

  selectStoryChapter(idx) {
    const safeIdx = Math.max(0, Math.min(STORY_CHAPTERS.length - 1, Math.floor(Number(idx) || 0)));
    clearTimeout(this._chapterNextTimer);
    this._chapterNextTimer = null;
    this.storyCompletedAll = false;
    writeSaveData({ storyIndex: safeIdx });
    this._startStoryChapter(safeIdx);
    this.lastHudEmit = 0;
    this._emitHudSnapshot(performance.now());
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
    this.composer.setSize(w, h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
      0.26, // Crisp subtle Miami glow without washing out sunlit Art Deco pastel stucco
      0.42, // Tight clean glow spread
      0.88 // Only emissive neon signs, sun, headlights & tracers bloom!
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  _applyGraphicsPreset(quality) {
    const safeQuality =
      quality === 'low' || quality === 'balanced' || quality === 'high' ? quality : 'balanced';
    this.graphicsQuality = safeQuality;
    this._appliedQuality = safeQuality;

    const dpr = window.devicePixelRatio || 1;
    let pixelRatio = Math.min(dpr, 1.0);
    let shadows = false;
    let camFar = 680;
    let useEnv = true;
    let fogNear = 250;
    let fogFar = 670;
    let fogDensity = 0.00145;

    if (safeQuality === 'low') {
      pixelRatio = Math.min(dpr, 0.85);
      shadows = false;
      camFar = 520;
      useEnv = false;
      fogNear = 180;
      fogFar = 500;
      fogDensity = 0.0020;
    } else if (safeQuality === 'high') {
      pixelRatio = Math.min(dpr, 1.25);
      shadows = true;
      camFar = 1150;
      useEnv = true;
      fogNear = 320;
      fogFar = 1120;
      fogDensity = 0.00085;
    }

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

    if (safeQuality === 'high') {
      this._ensureComposer();
      if (this.composer && this.container) {
        const w = Math.max(1, this.container.clientWidth);
        const h = Math.max(1, this.container.clientHeight);
        this.composer.setPixelRatio?.(pixelRatio);
        this.composer.setSize(w, h);
        this.bloomPass?.resolution.set(
          Math.max(1, Math.floor(w * 0.5)),
          Math.max(1, Math.floor(h * 0.5))
        );
      }
    }
  }

  setGraphicsQuality(quality) {
    const safeQuality =
      quality === 'low' || quality === 'balanced' || quality === 'high' ? quality : 'balanced';
    if (this._appliedQuality === safeQuality) return;
    this._lowFpsSec = 0;
    this._applyGraphicsPreset(safeQuality);
    writeSaveData({ graphics: this.graphicsQuality });
    this.lastHudEmit = 0;
  }

  refillNitro() {
    this.nitroCharge = 100;
  }

  refillAllAmmo() {
    this.ammo.pistol = WEAPON_STATS.pistol.magSize;
    this.ammo.smg = WEAPON_STATS.smg.magSize;
    this.ammo.shotgun = WEAPON_STATS.shotgun.magSize;
    this.ammo.rpg = WEAPON_STATS.rpg.magSize;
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
          const isBoat = vip.model === 'squalo';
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
            const radius = vip.model === 'pcj600' ? 1.15 : vip.model === 'rhino' ? 2.5 : isBoat ? 3.2 : 2.0;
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
      emissiveIntensity: 1.45,
      metalness: 0.35,
      roughness: 0.22,
    });
    const chevron = new THREE.Mesh(geo, mat);

    const haloGeo = new THREE.RingGeometry(0.45, 0.62, 20);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffd84d,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.y = -0.06;

    group.add(chevron, halo);
    this.scene.add(group);
    this.gpsArrow = group;
    this._gpsArrowMat = mat;
    this._gpsArrowHalo = halo;
    this._gpsArrowDisposables = [geo, mat, haloGeo, haloMat];
  }

  _getActiveGpsTarget() {
    if (this.sideJob) {
      return { x: this.sideJob.targetX, z: this.sideJob.targetZ, color: this.sideJob.kind === 'taxi' ? 0xfacc15 : 0xff2a4d };
    }
    if (this.customWaypoint) {
      return { x: this.customWaypoint.x, z: this.customWaypoint.z, color: 0x00f0ff };
    }
    if (!this.storyCompletedAll) {
      const ch = STORY_CHAPTERS[this.storyIndex];
      if (ch) {
        const chType = ch.type || ch.kind;
        if (chType === 'heat_escape' || chType === 'pay_n_spray') {
          return { x: PAY_N_SPRAY.x, z: PAY_N_SPRAY.z, color: 0xffd84d };
        }
        if (chType === 'eliminate' || chType === 'eliminate_guards') {
          let nearest = null;
          let bestD = Infinity;
          for (const g of this.missionGuards.values()) {
            if (!g.alive) continue;
            const pos = g.rig.group.position;
            const d = Math.hypot(pos.x - this.localState.x, pos.z - this.localState.z);
            if (d < bestD) {
              bestD = d;
              nearest = { x: pos.x, z: pos.z, color: 0xffd84d };
            }
          }
          if (nearest) return nearest;
        }
        const wps = this._getChapterWaypoints(ch);
        const wp = wps[this.storyWaypointIdx] || wps[0];
        if (wp) return { x: wp.x, z: wp.z, color: 0xffd84d };
      }
    }
    return null;
  }

  _updateGpsArrow(dt) {
    if (!this.gpsArrow) return;
    if (!this.localState.alive || this.introActive) {
      this.gpsArrow.visible = false;
      return;
    }
    const target = this._getActiveGpsTarget();
    if (!target) {
      this.gpsArrow.visible = false;
      return;
    }
    const dx = target.x - this.localState.x;
    const dz = target.z - this.localState.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 4.5) {
      this.gpsArrow.visible = false;
      return;
    }

    this.gpsArrow.visible = true;
    const baseHeight = this.localState.vehicleId ? 3.8 : 3.0;
    const bob = Math.sin(this.elapsedSec * 4.5) * 0.14;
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
    const minX = Math.max(OCEAN_BOUNDS.minX + 10, -650) + radius;
    const maxX = Math.min(OCEAN_BOUNDS.maxX - 10, 650) - radius;
    const minZ = Math.max(OCEAN_BOUNDS.minZ + 10, -650) + radius;
    const maxZ = Math.min(OCEAN_BOUNDS.maxZ - 10, 650) - radius;
    let nx = Math.max(minX, Math.min(maxX, x));
    let nz = Math.max(minZ, Math.min(maxZ, z));
    let collided = nx !== x || nz !== z;

    // While airborne (y > 0.6), bypass clampToNearestLand so helicopters soar over Vice Bay & oceans!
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
      // Only collide horizontally with buildings when below rooftop clearance
      if (y >= b.maxY + 1.5) continue;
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
      this.onToast?.('Enter a Kaufman Cab (Taxi) or Rhino Tank (PANZER) to start Side Jobs!');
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
      vName.includes('vcpd') ||
      vName.includes('police')
    ) {
      this._startVigilanteJob(1);
    } else {
      this.onToast?.('Press [G] inside a Kaufman Cab (Taxi) or Rhino Tank for Side Jobs!');
    }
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
    const haloGeo = new THREE.TorusGeometry(0.62, 0.08, 8, 20);
    haloGeo.rotateX(Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff2a4d,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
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

  _damageVigilanteTarget(damage, hitX, hitY, hitZ) {
    if (!this.sideJob || this.sideJob.kind !== 'vigilante') return false;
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
      killed ? 'SUSPECT ELIMINATED!' : `-${Math.round(damage)}`,
      killed ? '#ff2a4d' : '#ffd166'
    );

    if (killed) {
      t.alive = false;
      const level = this.sideJob.level;
      const malibuMult = this.ownedProperties?.has('prop-malibu') ? 1.5 : 1.0;
      const reward = Math.round(450 * level * malibuMult);
      this.sfx.playMissionChime();
      this.socket.emit('story:reward', {
        chapterId: `sidejob-vigilante-${Date.now().toString(36)}-${level}`,
        rewardCash: reward,
      });
      this.effects?.spawnFloatingText?.(
        t.x,
        2.5,
        t.z,
        `+$${reward} VIGILANTE!`,
        '#22c55e'
      );
      this.onToast?.(`🚔 VIGILANTE LEVEL ${level} COMPLETE! +$${reward} — Next suspect spotted!`);
      this._startVigilanteJob(level + 1);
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

    if (this.sideJob.kind === 'taxi') {
      const dist = Math.hypot(
        this.localState.x - this.sideJob.targetX,
        this.localState.z - this.sideJob.targetZ
      );
      const activeVeh = this.localState.vehicleId ? this.vehicles.get(this.localState.vehicleId) : null;
      if (dist <= 10 && activeVeh?.meta?.model === 'taxi') {
        const level = this.sideJob.level;
        const speedBonus = Math.round(this.sideJob.timeLeft * 6);
        const kaufmanMult = this.ownedProperties?.has('prop-kaufman') ? 2 : 1;
        const reward = (300 + level * 75 + speedBonus) * kaufmanMult;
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

    if (this.sideJob.kind === 'vigilante' && this.sideJob.target?.alive) {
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
    const minX = Math.max(OCEAN_BOUNDS.minX + 10, -650) + radius;
    const maxX = Math.min(OCEAN_BOUNDS.maxX - 10, 650) - radius;
    const minZ = Math.max(OCEAN_BOUNDS.minZ + 10, -650) + radius;
    const maxZ = Math.min(OCEAN_BOUNDS.maxZ - 10, 650) - radius;
    let nx = Math.max(minX, Math.min(maxX, x));
    let nz = Math.max(minZ, Math.min(maxZ, z));
    let collided = nx !== x || nz !== z;

    const nearby = this.collision._queryNearby
      ? this.collision._queryNearby(nx, nz)
      : this.collision.aabbs || [];
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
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
    const minX = Math.max(OCEAN_BOUNDS.minX + 10, -650) + radius;
    const maxX = Math.min(OCEAN_BOUNDS.maxX - 10, 650) - radius;
    const minZ = Math.max(OCEAN_BOUNDS.minZ + 10, -650) + radius;
    const maxZ = Math.min(OCEAN_BOUNDS.maxZ - 10, 650) - radius;
    let nx = Math.max(minX, Math.min(maxX, x));
    let nz = Math.max(minZ, Math.min(maxZ, z));
    let collided = nx !== x || nz !== z;

    const nearby = this.collision._queryNearby
      ? this.collision._queryNearby(nx, nz)
      : this.collision.aabbs || [];
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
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
    const wantHigher = minStars > this.localWantedStars;
    if (!wantHigher && now - this.lastCrimeReportAt < 3500) return;
    this.lastCrimeReportAt = now;
    const nextStars = Math.min(5, Math.max(minStars, this.localWantedStars + 1));
    this.localWantedStars = nextStars;
    this.socket.emit('story:heat', { stars: nextStars });
  }

  _unlockEasterEgg(eggId) {
    const egg = EASTER_EGGS.find((e) => e.id === eggId);
    if (!egg || this.discoveredEggs.has(egg.id)) return false;

    this.discoveredEggs.add(egg.id);
    writeSaveData({
      discoveredEggs: [...this.discoveredEggs],
      storyIndex: this.storyIndex,
    });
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
      name: spec.name || 'Vice Cruiser',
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
      this.onToast?.('🪖 Bulletproof Rhino Tank: [LMB] Cannon · [G] Start Vigilante Mission!');
    } else if (entry.meta.model === 'taxi') {
      this.onToast?.('🚕 Kaufman Cab: Press [G] anytime to start Taxi Driver Fares!');
    }
    this.lastHudEmit = 0;
  }

  activateCheat(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return false;

    if (code === 'PANZER') {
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
          name: 'Rhino Tank',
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
      this.onToast?.('🪖 CHEAT ACTIVATED: PANZER — Rhino Tank Spawned!');
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'SEAWAYS') {
      this.cheats.seaways = !this.cheats.seaways;
      this.sfx.playCheatChime();
      this.onToast?.(
        this.cheats.seaways
          ? '🌊 CHEAT ACTIVATED: SEAWAYS — Cars Drive On Water!'
          : '🌊 SEAWAYS Disabled'
      );
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'ASPIRINE') {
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
      this.onToast?.('💊 CHEAT ACTIVATED: ASPIRINE — Full Health & Vehicle Repaired!');
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'PRECIOUSPROTECTION') {
      if (this.socket?.isSolo && this.socket.player) {
        this.socket.player.armor = 100;
        this.socket._dispatch?.('room:state', this.socket.getSnapshot());
      } else {
        this.socket.emit('shop:buy', { itemId: 'armor' }, () => {});
      }
      this.sfx.playCheatChime();
      this.onToast?.('🛡️ CHEAT ACTIVATED: PRECIOUSPROTECTION — 100% Body Armor!');
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'LEAVEMEALONE') {
      this.localWantedStars = 0;
      if (this.socket?.isSolo && this.socket.player) {
        this.socket.player.wantedStars = 0;
        this.socket.player.lastCrimeAt = 0;
        this.socket._dispatch?.('room:state', this.socket.getSnapshot());
      } else {
        this.socket.emit('world:payNSpray', {}, () => {});
      }
      this.sfx.playCheatChime();
      this.onToast?.('⭐ CHEAT ACTIVATED: LEAVEMEALONE — Wanted Level Cleared!');
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'BIGBANG') {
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
          ? `💥 CHEAT ACTIVATED: BIGBANG — ${blastList.length} Cars Detonated!`
          : '💥 CHEAT ACTIVATED: BIGBANG!'
      );
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'COMEFLYWITHME') {
      this.cheats.flyingCars = !this.cheats.flyingCars;
      this.sfx.playCheatChime();
      this.onToast?.(
        this.cheats.flyingCars
          ? '✈️ CHEAT ACTIVATED: COMEFLYWITHME — Flying Cars Enabled!'
          : '✈️ COMEFLYWITHME Disabled'
      );
      this.lastHudEmit = 0;
      return true;
    }

    if (code === 'NUTTERTOOLS') {
      this.cheats.nutterTools = true;
      this.ammo.pistol = WEAPON_STATS.pistol.magSize;
      this.ammo.smg = WEAPON_STATS.smg.magSize;
      this.ammo.shotgun = WEAPON_STATS.shotgun.magSize;
      this.ammo.rpg = WEAPON_STATS.rpg.magSize;
      this.reloadingUntil = 0;
      this.sfx.playCheatChime();
      this.onToast?.('🔫 CHEAT ACTIVATED: NUTTERTOOLS — Infinite Ammo & 1.6x Fire Rate!');
      this.lastHudEmit = 0;
      return true;
    }

    return false;
  }

  // === STORY CAMPAIGN SYSTEM ===
  _getChapterWaypoints(chapter) {
    if (!chapter) return [];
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

  _startStoryChapter(index) {
    clearTimeout(this._chapterNextTimer);
    this._chapterNextTimer = null;
    this._clearMissionGuards();
    if (index >= STORY_CHAPTERS.length) {
      this.storyIndex = STORY_CHAPTERS.length;
      this.storyCompletedAll = true;
      this.world.setMissionMarker(null);
      return;
    }

    this.storyCompletedAll = false;
    this.storyIndex = index;
    this.storyWaypointIdx = 0;
    const chapter = STORY_CHAPTERS[index];
    this.storyTimerLeft = chapter.timeLimitSec || 0;

    const heatStars = chapter.grantStars || chapter.triggerStars;
    if (heatStars) {
      this.socket.emit('story:heat', { stars: heatStars });
    }

    const chType = chapter.type || chapter.kind;
    if ((chType === 'eliminate' || chType === 'eliminate_guards') && Array.isArray(chapter.guards)) {
      for (const g of chapter.guards) {
        const safe = this.collision.resolvePlayerCircle(g.x, g.z, 0.55);
        const rig = new CharacterRig({
          nickname: g.name,
          outfitId: 'midnight-purple',
          isLocal: false,
          role: 'syndicate',
        });
        rig.setWeapon('smg');
        rig.group.position.set(safe.x, 0, safe.z);
        this.scene.add(rig.group);
        this.missionGuards.set(g.id, {
          ...g,
          x: safe.x,
          z: safe.z,
          rig,
          hp: 65,
          alive: true,
          angle: Math.random() * Math.PI * 2,
        });
      }
    }

    const wps = this._getChapterWaypoints(chapter);
    const firstWp = wps[0] || null;
    this.world.setMissionMarker(firstWp);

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

  _clearMissionGuards() {
    for (const g of this.missionGuards.values()) {
      this.scene.remove(g.rig.group);
      g.rig.dispose();
    }
    this.missionGuards.clear();
  }

  _completeCurrentChapter() {
    const chapter = STORY_CHAPTERS[this.storyIndex];
    if (!chapter) return;

    const malibuMult = this.ownedProperties?.has('prop-malibu') ? 1.5 : 1.0;
    const totalReward = Math.round((chapter.rewardCash || 0) * malibuMult);
    this.sfx.playMissionChime();
    this.socket.emit('story:reward', {
      chapterId: chapter.id,
      rewardCash: totalReward,
    });

    const nextIdx = this.storyIndex + 1;
    writeSaveData({ storyIndex: Math.min(STORY_CHAPTERS.length, nextIdx) });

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

    clearTimeout(this._chapterNextTimer);
    this._chapterNextTimer = setTimeout(() => {
      if (!this.destroyed) {
        this._startStoryChapter(nextIdx);
      }
    }, 5200);
  }

  _updateStory(dt) {
    if (this.storyCompletedAll || !this.localState.alive) return;
    const chapter = STORY_CHAPTERS[this.storyIndex];
    if (!chapter) return;

    // Timed race countdown
    if (chapter.timeLimitSec && this.storyTimerLeft > 0) {
      this.storyTimerLeft = Math.max(0, this.storyTimerLeft - dt);
      if (this.storyTimerLeft === 0) {
        this.onToast?.(`Time up! Restarting ${chapter.title}...`);
        this._startStoryChapter(this.storyIndex);
        return;
      }
    }

    const chType = chapter.type || chapter.kind;

    // Elimination chapters (Back Alley Brawl & Rub Out)
    if (chType === 'eliminate' || chType === 'eliminate_guards') {
      let aliveCount = 0;
      for (const g of this.missionGuards.values()) {
        if (!g.alive) continue;
        aliveCount += 1;
        g.angle += dt * 0.7;
        const safe = this.collision.resolvePlayerCircle(
          g.x + Math.cos(g.angle) * 2.4,
          g.z + Math.sin(g.angle) * 2.4,
          0.55
        );
        g.rig.group.position.set(safe.x, 0, safe.z);
        g.rig.group.rotation.y = Math.atan2(this.localState.x - safe.x, this.localState.z - safe.z);
        g.rig.updateAnimation('walk', dt);
      }
      if (aliveCount === 0 && this.missionGuards.size > 0) {
        this._clearMissionGuards();
        this._completeCurrentChapter();
      }
      return;
    }

    // Pay 'n' Spray heat escape handled directly in _checkPayNSpray
    if (chType === 'heat_escape' || chType === 'pay_n_spray') return;

    // Waypoint / race checkpoint / vault package reach checks
    const wps = this._getChapterWaypoints(chapter);
    const wp = wps[this.storyWaypointIdx];
    if (!wp) return;

    const dist = Math.hypot(this.localState.x - wp.x, this.localState.z - wp.z);
    const defaultTriggerR = chType === 'race'
      ? (this.localState.vehicleId ? 8.0 : 5.0)
      : (this.localState.vehicleId ? 6.5 : 4.2);
    const triggerR = wp.radius || defaultTriggerR;
    if (dist <= triggerR) {
      if ((chapter.requireVehicle || chType === 'race') && !this.localState.vehicleId) {
        const now = performance.now();
        if (now - this.lastVehicleHintAt > 3500) {
          this.lastVehicleHintAt = now;
          this.onToast?.('Grab a nearby vehicle (press F) to hit this race checkpoint!');
        }
        return;
      }

      this.storyWaypointIdx += 1;
      if (this.storyWaypointIdx >= wps.length) {
        this.world.setMissionMarker(null);
        this._completeCurrentChapter();
      } else {
        this.sfx.playHitmarker();
        const nextWp = wps[this.storyWaypointIdx];
        this.world.setMissionMarker(nextWp);
        const prefix = chType === 'collect' ? 'Vault secured!' : 'Checkpoint!';
        this.onToast?.(`${prefix} Next: ${nextWp.label || chapter.title}`);
      }
    }
  }

  _checkPayNSpray(now) {
    if (!this.localState.alive) return;
    const dist = Math.hypot(this.localState.x - PAY_N_SPRAY.x, this.localState.z - PAY_N_SPRAY.z);
    if (dist <= PAY_N_SPRAY.radius && now - this.lastPayNSprayAt > 5000) {
      this.lastPayNSprayAt = now;
      this.socket.emit('world:payNSpray', {}, (res) => {
        if (res?.ok) {
          this.sfx.playMissionChime();
          this.onToast?.(
            res.clearedHeat
              ? "Pay 'n' Spray: Wanted Stars cleared & fresh neon paint!"
              : "Pay 'n' Spray: Fresh neon paint & +35 HP!"
          );
          const chapter = STORY_CHAPTERS[this.storyIndex];
          const chType = chapter?.type || chapter?.kind;
          if (!this.storyCompletedAll && (chType === 'heat_escape' || chType === 'pay_n_spray')) {
            this.world.setMissionMarker(null);
            this._completeCurrentChapter();
          }
        }
      });
    }
  }

  selectWeapon(weaponId) {
    if (!WEAPON_STATS[weaponId] || !this.localState.alive || this.localState.vehicleId) return;
    if (this.localState.weapon === weaponId) return;
    this.localState.weapon = weaponId;
    this.reloadingUntil = 0;
    this.localRig.setWeapon(weaponId);
    this.socket.emit('player:weapon', { weapon: weaponId });
  }

  _startReload() {
    const stats = WEAPON_STATS[this.localState.weapon];
    if (!stats || stats.magSize === 0 || this.localState.vehicleId || !this.localState.alive) return;
    const now = performance.now();
    if (now < this.reloadingUntil) return;
    if (this.ammo[stats.id] >= stats.magSize) return;
    this.reloadingUntil = now + stats.reloadMs;
  }

  _findNearestEnterableVehicle() {
    let best = null;
    let bestDist = Infinity;
    for (const entry of this.vehicles.values()) {
      if (entry.meta.driverId || (entry.meta.hp ?? 100) <= 0) continue;
      const maxReach = entry.meta.model === 'squalo' ? 10.5 : 5.4;
      const d = Math.hypot(entry.current.x - this.localState.x, entry.current.z - this.localState.z);
      if (d <= maxReach && d < bestDist) {
        bestDist = d;
        best = entry;
      }
    }
    return best;
  }

  _computeBoatExitPosition(boatX, boatZ, boatYaw) {
    // If a pier or shore is within 4m, step cleanly onto land; otherwise swim beside the boat!
    const nearestShore = clampToNearestLand(boatX, boatZ, 0.7);
    const shoreDist = Math.hypot(nearestShore.x - boatX, nearestShore.z - boatZ);
    if (shoreDist <= 4.0 && isPointOnLand(nearestShore.x, nearestShore.z, 0.45)) {
      const safeShore = this.collision.resolvePlayerCircle(nearestShore.x, nearestShore.z, 0.6);
      if (Math.hypot(safeShore.x - boatX, safeShore.z - boatZ) <= 4.6) {
        return { x: safeShore.x, y: 0, z: safeShore.z, swimming: false };
      }
    }
    const sideX = boatX - Math.cos(boatYaw) * 2.8;
    const sideZ = boatZ + Math.sin(boatYaw) * 2.8;
    const openPos = this._resolveOpenOnFootCircle(sideX, sideZ, 0.6);
    const onLand = isPointOnLand(openPos.x, openPos.z, 0.25);
    return { x: openPos.x, y: onLand ? 0 : -0.58, z: openPos.z, swimming: !onLand };
  }

  _toggleVehicle() {
    if (!this.localState.alive || this.vehicleToggleBusy) return;

    if (this.localState.vehicleId) {
      const prevVehicle = this.vehicles.get(this.localState.vehicleId);
      const isBoatExit = prevVehicle?.meta?.model === 'squalo';
      const exitSpeed = this.carState.speed;
      const isBailout =
        !isBoatExit &&
        prevVehicle?.meta?.model !== 'maverick' &&
        Math.abs(exitSpeed) > 16;
      const bailYaw = this.carState.yaw;
      const savedBoatX = this.carState.x;
      const savedBoatZ = this.carState.z;
      const savedBoatYaw = this.carState.yaw;
      if (prevVehicle?.meta?.model === 'maverick') {
        if (this.carState.y >= 2.5) {
          this.onToast?.('Descend with [Shift] before exiting Helicopter!');
          return;
        }
        if (!isPointOnLand(this.carState.x, this.carState.z, 0.5)) {
          this.onToast?.('Fly over land before exiting Helicopter!');
          return;
        }
        // Gently auto-land when exiting low over ground
        this.carState.y = 0;
        this.carState.vy = 0;
        prevVehicle.current.y = 0;
        prevVehicle.rig.group.position.y = 0;
      }
      if (this._isLocalOnlyVehicle(this.localState.vehicleId)) {
        const exitYaw = this.carState.yaw;
        const exitRawX = this.carState.x - Math.cos(exitYaw) * 2.6;
        const exitRawZ = this.carState.z + Math.sin(exitYaw) * 2.6;
        const safeExit = isBoatExit
          ? this._computeBoatExitPosition(savedBoatX, savedBoatZ, savedBoatYaw)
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
          prevVehicle.rig.group.position.y = 0;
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
        this.localState.vy = isBailout ? 3.2 : 0;
        this.localState.onGround = !isBailout;
        this.localState.swimming = Boolean(safeExit.swimming);
        this.localState.anim = safeExit.swimming ? 'swim' : 'idle';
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
        if (isBailout) {
          this.sfx.playBailoutRoll?.();
          this.cameraDirector?.addTrauma?.(0.32);
          this.onToast?.('🤸 Bailed out at high speed!');
        } else {
          this.sfx.playCarDoor();
        }
        this.sfx.stopEngine();
        this.lastHudEmit = 0;
        return;
      }

      this.vehicleToggleBusy = true;
      this.socket.emit('vehicle:exit', {}, (res) => {
        this.vehicleToggleBusy = false;
        if (res?.ok && res.player) {
          if (prevVehicle) {
            prevVehicle.rig.group.position.y = 0;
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
          this.localState.x = boatExit ? boatExit.x : res.player.x;
          this.localState.y = boatExit ? boatExit.y : 0;
          this.localState.z = boatExit ? boatExit.z : res.player.z;
          this.localState.vy = isBailout ? 3.2 : 0;
          this.localState.onGround = !isBailout;
          this.localState.swimming = Boolean(boatExit?.swimming);
          this.localState.anim = boatExit?.swimming ? 'swim' : 'idle';
          this.localRig.group.visible = true;
          this.localRig.group.position.set(this.localState.x, this.localState.y, this.localState.z);
          if (boatExit) {
            this.socket.emit('player:move', {
              x: Number(boatExit.x.toFixed(3)),
              y: Number(boatExit.y.toFixed(3)),
              z: Number(boatExit.z.toFixed(3)),
              yaw: Number(this.localState.yaw.toFixed(3)),
              anim: boatExit.swimming ? 'swim' : 'idle',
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
          if (isBailout) {
            this.sfx.playBailoutRoll?.();
            this.cameraDirector?.addTrauma?.(0.32);
            this.onToast?.('🤸 Bailed out at high speed!');
          } else {
            this.sfx.playCarDoor();
          }
          this.sfx.stopEngine();
        }
      });
      return;
    }

    const nearest = this._findNearestEnterableVehicle();
    if (nearest) {
      if (this._isLocalOnlyVehicle(nearest.meta.id)) {
        if (nearest.meta.model === 'squalo') {
          const waterSafe = this.collision.resolveBoatCircle(nearest.current.x, nearest.current.z, 2.6);
          nearest.current.x = waterSafe.x;
          nearest.current.z = waterSafe.z;
          nearest.rig.group.position.set(waterSafe.x, 0, waterSafe.z);
        }
        this._enterLocalOnlyVehicle(nearest);
        return;
      }

      this.vehicleToggleBusy = true;
      this.socket.emit('vehicle:enter', { vehicleId: nearest.meta.id }, (res) => {
        this.vehicleToggleBusy = false;
        if (res?.ok && res.vehicle) {
          const isBoatEnter = res.vehicle.model === 'squalo';
          const startPos = isBoatEnter
            ? this.collision.resolveBoatCircle(res.vehicle.x, res.vehicle.z, 2.6)
            : { x: res.vehicle.x, z: res.vehicle.z };
          this.localState.vehicleId = res.vehicle.id;
          this.localState.swimming = false;
          this.localRig.group.visible = false;
          const enteredEntry = this.vehicles.get(res.vehicle.id);
          enteredEntry?.rig?.setHeadlights?.(this.headlightsOn);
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
          this.camYaw = res.vehicle.yaw + Math.PI;
          this.sfx.playCarDoor();
          if (res.vehicle.model === 'maverick') {
            this.onToast?.('🚁 Maverick Ready: [Space] Ascend · [Shift] Descend · [WASD] Fly!');
          } else if (isBoatEnter) {
            this.onToast?.('🚤 Squalo Speedboat: Cruise freely across Vice Bay & Atlantic Ocean!');
          } else if (res.vehicle.model === 'taxi') {
            this.onToast?.('🚕 Kaufman Cab: Press [G] anytime to start Taxi Driver Fares!');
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
    const aimDir = new THREE.Vector3();
    this.camera.getWorldDirection(aimDir).normalize();
    const camPos = this.camera.position.clone();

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
          g.hp = 0;
          g.alive = false;
          g.rig.group.visible = false;
          this.onHitmarker?.(true);
          this.onToast?.(`Neutralized ${g.name}!`);
        }
      }

      // Splash damage active Vigilante suspect within 12m (never self-damages tank!)
      if (this.sideJob?.kind === 'vigilante' && this.sideJob.target?.alive) {
        const vt = this.sideJob.target;
        if (Math.hypot(vt.x - hitPoint.x, vt.z - hitPoint.z) <= 12) {
          this._damageVigilanteTarget(200, vt.x, 1.2, vt.z);
        }
      }

      // Splash damage nearest VCPD unit within 12m (use RPG splash so tank cannon is devastating!)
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

    // Drive-By Shooting from Car or PCJ-600 (auto-uses MAC-10 SMG if holding Fists)
    const driveWeapon = this.localState.weapon === 'pistol' ? 'pistol' : 'smg';
    const stats = WEAPON_STATS[driveWeapon];
    if (!stats) return;
    const cooldown = this.cheats.nutterTools ? stats.cooldownMs / 1.6 : stats.cooldownMs;
    if (now - this.lastDriveByShotTime < cooldown) return;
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
    if (this.sideJob?.kind === 'vigilante' && this.sideJob.target?.alive) {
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

    for (const [vid, v] of this.vehicles.entries()) {
      if (vid === this.localState.vehicleId || (v.meta.hp ?? 100) <= 0) continue;
      const t = checkRayHit(v.current.x, 0.9, v.current.z, 2.05, 1.25);
      if (t !== null) {
        bestHitT = t;
        vehicleTargetId = vid;
        policeTargetId = null;
        guardHit = null;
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
      this.onToast?.(`🥚 CLASSIC GTA SECRET: Moon Size x${moonRes.scale}!`);
      this._unlockEasterEgg('egg-shoot-moon');
    }

    const pedShot = this.traffic?.hitPedestriansByShot?.(camPos, aimDir, stats.range, stats.damage);
    if (pedShot?.hit) {
      this.sfx.playPedHit();
      this.onHitmarker?.(Boolean(pedShot.knockedOut || pedShot.killed));
      const sp = pedShot.point || pedShot.hitPos || hitPoint;
      if (this.effects?.spawnSparks) this.effects.spawnSparks(sp.x, sp.y ?? 1.0, sp.z);
      else this.effects?.spawnWallSparks?.(sp.x, sp.y ?? 1.0, sp.z);
      this._reportCrime(1);
    }

    const tcShot = this.traffic?.hitTrafficCarByShot?.(camPos, aimDir, stats.range, stats.damage);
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
      }
    }

    if (guardHit) {
      guardHit.hp -= stats.damage;
      const killed = guardHit.hp <= 0;
      this.sfx.playHitmarker();
      this.onHitmarker?.(killed);
      this.effects.spawnFloatingText(
        hitPoint.x,
        hitPoint.y + 0.55,
        hitPoint.z,
        killed ? 'KO!' : `-${stats.damage}`,
        killed ? '#ff2a85' : '#ffd166'
      );
      if (killed) {
        guardHit.alive = false;
        guardHit.rig.group.visible = false;
        this.onToast?.(`Neutralized ${guardHit.name}!`);
      }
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
    if (this.localState.vehicleId) {
      this._tryDriveByOrTankFire();
      return;
    }

    const stats = WEAPON_STATS[this.localState.weapon];
    if (!stats) return;
    const now = performance.now();

    if (this.reloadingUntil > 0) {
      if (now < this.reloadingUntil) return;
      this.ammo[stats.id] = stats.magSize;
      this.reloadingUntil = 0;
    }

    const effectiveCooldown = this.cheats.nutterTools ? stats.cooldownMs / 1.6 : stats.cooldownMs;
    if (now - this.lastShotTime < effectiveCooldown) return;

    if (stats.magSize > 0) {
      if (this.cheats.nutterTools) {
        this.ammo[stats.id] = stats.magSize;
      } else {
        if (this.ammo[stats.id] <= 0) {
          this._startReload();
          return;
        }
        this.ammo[stats.id] -= 1;
        if (this.ammo[stats.id] <= 0) {
          this.reloadingUntil = now + stats.reloadMs;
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

    // 2. Check VCPD Police Units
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

    // 3b. Check Active Vigilante Side Job Target
    if (this.sideJob?.kind === 'vigilante' && this.sideJob.target?.alive) {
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
        vigilanteHit = false;
      }
    }

    const muzzleOrigin = this.localRig.getMuzzleWorldPosition();

    // === CHROME SHOTGUN (5-pellet tight cone spread + heavy close-range blast!) ===
    if (isShotgun) {
      const hitPoint = camPos.clone().addScaledVector(aimDir, Math.min(bestHitT, stats.range + 2));
      this.sfx.playShotgun();
      this.traffic?.notifyPanic?.(muzzleOrigin.x, muzzleOrigin.z, 32);
      this.cameraDirector.addShake(0.34);
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - 0.03, -0.22, 1.02);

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

        const pedShot = this.traffic?.hitPedestriansByShot?.(camPos, pDir, stats.range, pelletDmg);
        if (pedShot?.hit) {
          pedHitAny = true;
          const sp = pedShot.point || pedShot.hitPos || pEnd;
          if (this.effects?.spawnSparks) this.effects.spawnSparks(sp.x, sp.y ?? 1.0, sp.z);
          else this.effects?.spawnWallSparks?.(sp.x, sp.y ?? 1.0, sp.z);
        }

        const tcShot = this.traffic?.hitTrafficCarByShot?.(camPos, pDir, stats.range, pelletDmg);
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
        this.onToast?.(`🥚 CLASSIC GTA SECRET: Moon Size x${moonRes.scale}!`);
        this._unlockEasterEgg('egg-shoot-moon');
      }

      const guardDmg = Math.round(stats.damage * closeBoost);
      if (guardHit) {
        guardHit.hp -= guardDmg;
        const killed = guardHit.hp <= 0;
        this.sfx.playHitmarker();
        this.onHitmarker?.(killed);
        this.effects.spawnFloatingText(
          hitPoint.x,
          hitPoint.y + 0.55,
          hitPoint.z,
          killed ? 'KO!' : `-${guardDmg}`,
          killed ? '#ff2a85' : '#ffd166'
        );
        if (killed) {
          guardHit.alive = false;
          guardHit.rig.group.visible = false;
          this.onToast?.(`Neutralized ${guardHit.name}!`);
        }
      }
      if (vigilanteHit) {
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
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - 0.044, -0.22, 1.02);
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
          g.hp -= 95;
          const killed = g.hp <= 0;
          this.sfx.playHitmarker();
          this.onHitmarker?.(killed);
          this.effects.spawnFloatingText(
            pos.x,
            1.8,
            pos.z,
            killed ? 'OBLITERATED!' : '-95',
            '#ff2a85'
          );
          if (killed) {
            g.alive = false;
            g.rig.group.visible = false;
            this.onToast?.(`Neutralized ${g.name}!`);
          }
        }
      }

      // Splash damage (95) to active Vigilante target within 13m
      if (this.sideJob?.kind === 'vigilante' && this.sideJob.target?.alive) {
        const vt = this.sideJob.target;
        if (Math.hypot(vt.x - hx, vt.z - hz) <= 13) {
          this._damageVigilanteTarget(95, vt.x, 1.2, vt.z);
        }
      }

      // Splash damage (95) to nearby VCPD Police units within 13m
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
    if (stats.id !== 'fists') {
      this.traffic?.notifyPanic?.(muzzleOrigin.x, muzzleOrigin.z, 26);
      this.cameraDirector.addShake(stats.id === 'pistol' ? 0.2 : 0.11);
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch - (stats.id === 'pistol' ? 0.016 : 0.008),
        -0.22,
        1.02
      );

      // 1. Classic GTA Vice City Moon Size Easter Egg!
      const moonRes = this.world?.hitSkyMoon?.(camPos, aimDir);
      if (moonRes?.hit) {
        this.sfx.playHitmarker();
        this.onToast?.(`🥚 CLASSIC GTA SECRET: Moon Size x${moonRes.scale}!`);
        this._unlockEasterEgg('egg-shoot-moon');
      }

      // 2. Shootable Sidewalk Pedestrians (cash drop + panic + VCPD heat)
      const pedShot = this.traffic?.hitPedestriansByShot?.(camPos, aimDir, stats.range, stats.damage);
      if (pedShot?.hit) {
        this.sfx.playPedHit();
        this.onHitmarker?.(Boolean(pedShot.knockedOut || pedShot.killed));
        const sp = pedShot.point || pedShot.hitPos || hitPoint;
        if (this.effects?.spawnSparks) this.effects.spawnSparks(sp.x, sp.y ?? 1.0, sp.z);
        else this.effects?.spawnWallSparks?.(sp.x, sp.y ?? 1.0, sp.z);
        this._reportCrime(1);
      }

      // 3. Shootable Traffic Cars (metallic sparks + chain-reaction explosion)
      const tcShot = this.traffic?.hitTrafficCarByShot?.(camPos, aimDir, stats.range, stats.damage);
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
        }
      }
    }

    if (guardHit) {
      guardHit.hp -= stats.damage;
      const killed = guardHit.hp <= 0;
      this.sfx.playHitmarker();
      this.onHitmarker?.(killed);
      this.effects.spawnFloatingText(
        hitPoint.x,
        hitPoint.y + 0.55,
        hitPoint.z,
        killed ? 'KO!' : `-${stats.damage}`,
        killed ? '#ff2a85' : '#ffd166'
      );
      if (killed) {
        guardHit.alive = false;
        guardHit.rig.group.visible = false;
        this.onToast?.(`Neutralized ${guardHit.name}!`);
      }
    }
    if (vigilanteHit) {
      this._damageVigilanteTarget(stats.damage, hitPoint.x, hitPoint.y, hitPoint.z);
    }

    this.socket.emit(
      'combat:fire',
      {
        weapon: stats.id,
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
          if (res.vehicleHit) {
            this.effects.spawnWallSparks(hitPoint.x, hitPoint.y, hitPoint.z);
            this.effects.spawnFloatingText(
              hitPoint.x,
              hitPoint.y + 0.65,
              hitPoint.z,
              res.vehicleHit.destroyed ? 'WRECKED!' : `-${stats.damage} HP`,
              res.vehicleHit.destroyed ? '#ff2a85' : '#ffb347'
            );
          } else {
            this.effects.spawnFloatingText(
              hitPoint.x,
              hitPoint.y + 0.55,
              hitPoint.z,
              res.killed ? 'ELIMINATED!' : `-${stats.damage}`,
              res.killed ? '#ff2a85' : '#00f0ff'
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
    this.effects.spawnTracer(shotEvent.origin, shotEvent.hitPoint, shotEvent.weapon);
    const dist = Math.hypot(
      shotEvent.origin.x - this.localState.x,
      shotEvent.origin.z - this.localState.z
    );
    if (dist < 75) {
      this.sfx.playShot(shotEvent.weapon);
    }
  }

  handleLocalHurt() {
    // Bulletproof Rhino Panzer Tank completely ignores small-arms gunfire!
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
    this._cancelSideJob(false);
  }

  handleLocalRespawn(playerData) {
    if (!playerData) return;
    this.localState.x = playerData.x;
    this.localState.y = playerData.y;
    this.localState.z = playerData.z;
    this.localState.yaw = playerData.yaw;
    this.localState.vy = 0;
    this.localState.onGround = true;
    this.localState.swimming = false;
    this.localState.alive = true;
    this.localState.vehicleId = null;
    this.carState.id = null;
    this.camYaw = playerData.yaw + Math.PI;
    this.ammo.pistol = WEAPON_STATS.pistol.magSize;
    this.ammo.smg = WEAPON_STATS.smg.magSize;
    this.ammo.shotgun = WEAPON_STATS.shotgun.magSize;
    this.ammo.rpg = WEAPON_STATS.rpg.magSize;
    this.reloadingUntil = 0;
    this.localRig.group.visible = true;
    this.localRig.group.position.set(playerData.x, playerData.y, playerData.z);
  }

  applySnapshot(snapshot) {
    if (!snapshot || this.destroyed) return;
    if (snapshot.room?.hostId) this.hostId = snapshot.room.hostId;

    // 1. Players
    const activeIds = new Set();
    for (const p of snapshot.players || []) {
      activeIds.add(p.id);
      if (p.id === this.selfId) {
        this.localWantedStars = p.wantedStars || 0;
        if (Array.isArray(p.ownedProperties) && p.ownedProperties.length > 0) {
          for (let i = 0; i < p.ownedProperties.length; i++) {
            this.ownedProperties.add(p.ownedProperties[i]);
          }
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
          target: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, anim: p.anim || 'idle' },
          meta: p,
        };
        this.remotePlayers.set(p.id, entry);
      } else {
        entry.target.x = p.x;
        entry.target.y = p.y;
        entry.target.z = p.z;
        entry.target.yaw = p.yaw;
        entry.target.anim = p.anim || 'idle';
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
        v.model === 'squalo' && !isPointInWater(v.x, v.z, 2.6)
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
            yaw: v.yaw,
            speed: v.speed || 0,
            steer: v.steer || 0,
            drifting: Boolean(v.drifting),
            nitro: Boolean(v.nitro),
          },
          meta: { ...v, x: vx, z: vz },
        };
        this.vehicles.set(v.id, entry);
      } else {
        entry.meta = { ...v, x: vx, z: vz };
        entry.rig.setColors(v.color, v.neon);
        if (v.id !== this.localState.vehicleId) {
          entry.target.x = vx;
          entry.target.y = vy;
          entry.target.z = vz;
          entry.target.yaw = v.yaw;
          entry.target.speed = v.speed || 0;
          entry.target.steer = v.steer || 0;
          entry.target.drifting = Boolean(v.drifting);
          entry.target.nitro = Boolean(v.nitro);
        }
      }
    }

    // 3. VCPD Police Units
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
      if (stats && stats.magSize > 0) this.ammo[stats.id] = stats.magSize;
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
    const sprinting = moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const wasOnLand = isPointOnLand(this.localState.x, this.localState.z, 0.25);
    const speed = wasOnLand
      ? (sprinting ? SPRINT_SPEED : WALK_SPEED)
      : (sprinting ? 10.5 : 7.5);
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
      this.localState.x = resolved.x;
      this.localState.z = resolved.z;

      const targetYaw = Math.atan2(moveX, moveZ);
      this.localState.yaw = lerpAngle(this.localState.yaw, targetYaw, Math.min(1, dt * 14));
    }

    // Vice Beach Keepy-Uppy Beach Ball challenge!
    const bb = this.world?.kickBeachBall?.(this.localState.x, this.localState.z, footVx, footVz);
    if (bb && (bb.bounced || bb.kicked || bb.hit)) {
      this.sfx.playHitmarker();
      const combo = bb.combo || 1;
      this.onToast?.(`🏖️ Beach Ball Keepy-Uppy: ${combo}!`);
      if (combo >= 3) {
        this._unlockEasterEgg('egg-beachball');
      }
    }

    const onLand = isPointOnLand(this.localState.x, this.localState.z, 0.25);
    if (!onLand) {
      // Real 3D swimming in Vice Bay & Atlantic Ocean!
      this.localState.swimming = true;
      this.localState.onGround = true;
      this.localState.vy = 0;
      this.localState.y = THREE.MathUtils.lerp(this.localState.y, -0.58, Math.min(1, dt * 8));
      this.localState.anim = 'swim';

      this.swimRippleTimer -= dt;
      if (this.swimRippleTimer <= 0) {
        this.swimRippleTimer = 0.26;
        this.effects?.spawnSwimRipple?.(this.localState.x, this.localState.z);
      }

      if (moving) {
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
      if (this.localState.y < WORLD_BOUNDS.groundY) {
        // Effortlessly climb back onto Vice Beach, Starfish Island, Pier 2, or any seawall!
        this.localState.y = THREE.MathUtils.lerp(
          this.localState.y,
          WORLD_BOUNDS.groundY,
          Math.min(1, dt * 10)
        );
        if (Math.abs(this.localState.y - WORLD_BOUNDS.groundY) < 0.015) {
          this.localState.y = WORLD_BOUNDS.groundY;
        }
        this.localState.vy = 0;
        this.localState.onGround = true;
      }

      if (this.inputEnabled && !this.introActive && this.keys.has('Space') && this.localState.onGround) {
        this.localState.vy = JUMP_VELOCITY;
        this.localState.onGround = false;
      }

      if (!this.localState.onGround || this.localState.y > WORLD_BOUNDS.groundY) {
        this.localState.vy -= GRAVITY * dt;
        this.localState.y += this.localState.vy * dt;
        if (this.localState.y <= WORLD_BOUNDS.groundY) {
          this.localState.y = WORLD_BOUNDS.groundY;
          this.localState.vy = 0;
          this.localState.onGround = true;
        }
      }

      if (!this.localState.onGround) this.localState.anim = 'jump';
      else if (sprinting) this.localState.anim = 'sprint';
      else if (moving) this.localState.anim = 'walk';
      else this.localState.anim = 'idle';
    }

    this.localRig.group.position.set(this.localState.x, this.localState.y, this.localState.z);
    this.localRig.group.rotation.y = this.localState.yaw;
    this.localRig.updateAnimation(this.localState.anim, dt);
    this.sfx.updateEngine(false, 0, false);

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

    // Smooth vertical collective lift/descent (0 .. 68m)
    if (ascend) {
      this.carState.vy = Math.min(14.0, this.carState.vy + 24.0 * dt);
    } else if (descend) {
      this.carState.vy = Math.max(-13.0, this.carState.vy - 24.0 * dt);
    } else {
      this.carState.vy = THREE.MathUtils.lerp(this.carState.vy, 0, Math.min(1, dt * 4.8));
      if (Math.abs(this.carState.vy) < 0.04) this.carState.vy = 0;
    }

    // Forward/backward cyclic speed (up to 38 m/s forward, gentle air drag when released)
    if (throttle > 0) {
      this.carState.speed = Math.min(38.0, this.carState.speed + 24.0 * dt);
    } else if (throttle < 0) {
      this.carState.speed = Math.max(-16.0, this.carState.speed - 22.0 * dt);
    } else {
      const airDrag = 6.5 * dt;
      if (Math.abs(this.carState.speed) <= airDrag) this.carState.speed = 0;
      else this.carState.speed -= Math.sign(this.carState.speed) * airDrag;
    }

    // Smooth yaw even while hovering in place!
    this.carState.steer = THREE.MathUtils.lerp(this.carState.steer, yawInput, Math.min(1, dt * 9));
    this.carState.yaw += this.carState.steer * 2.15 * dt;

    const fwdX = Math.sin(this.carState.yaw);
    const fwdZ = Math.cos(this.carState.yaw);
    const desiredVx = fwdX * this.carState.speed;
    const desiredVz = fwdZ * this.carState.speed;
    const blend = 1 - Math.exp(-4.2 * dt);
    this.carState.vx = THREE.MathUtils.lerp(this.carState.vx, desiredVx, blend);
    this.carState.vz = THREE.MathUtils.lerp(this.carState.vz, desiredVz, blend);

    let nextY = THREE.MathUtils.clamp(this.carState.y + this.carState.vy * dt, 0, 68);
    let nextX = this.carState.x + this.carState.vx * dt;
    let nextZ = this.carState.z + this.carState.vz * dt;

    // Rooftop landing support + Vice Bay open-water hover floor
    const rooftopY = this._getRooftopHeightAt(nextX, nextZ, this.carState.y);
    const onLand = isPointOnLand(nextX, nextZ, 0.8);
    const minFloorY = rooftopY > 0 ? rooftopY : onLand ? 0 : 0.65;
    if (nextY <= minFloorY) {
      nextY = minFloorY;
      if (this.carState.vy < 0) this.carState.vy = 0;
    }

    const res = this._resolveHelicopterCollision(nextX, nextZ, nextY, 2.4);
    nextX = res.x;
    nextZ = res.z;
    if (res.collided) {
      if (Math.abs(this.carState.speed) > 9) {
        this.sfx.playCrash(Math.min(1.0, Math.abs(this.carState.speed) / 30));
        this.cameraDirector.addShake(0.28);
      }
      this.carState.speed *= 0.45;
      this.carState.vx *= 0.4;
      this.carState.vz *= 0.4;
    }

    this.carState.x = nextX;
    this.carState.y = nextY;
    this.carState.z = nextZ;
    this.carState.drifting = false;
    this.carState.nitroActive = false;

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

    // Smooth helicopter forward pitch tilt & bank angle
    const airborneFactor = Math.min(1, nextY / 1.5);
    const targetPitch = THREE.MathUtils.clamp(this.carState.speed * 0.0075, -0.18, 0.22) * airborneFactor;
    const targetBank = -this.carState.steer * 0.26 * airborneFactor;
    entry.rig.group.rotation.x = THREE.MathUtils.lerp(
      entry.rig.group.rotation.x,
      targetPitch,
      Math.min(1, dt * 6)
    );
    entry.rig.group.rotation.z = THREE.MathUtils.lerp(
      entry.rig.group.rotation.z,
      targetBank,
      Math.min(1, dt * 6)
    );

    entry.rig.updateVisuals({
      speed: Math.max(18, Math.abs(this.carState.speed) + (nextY > 0.25 ? 20 : 0)),
      steer: this.carState.steer,
      drifting: false,
      nitro: false,
      occupied: true,
      headlightsOn: this.headlightsOn,
      altitude: nextY,
      dt,
    });

    if ((Math.abs(this.carState.speed) > 3.5 || Math.abs(this.carState.steer) > 0.2) && !this.mouseDown) {
      const targetCamYaw = this.carState.yaw + (this.carState.speed >= -1.5 ? Math.PI : 0);
      this.camYaw = lerpAngle(this.camYaw, targetCamYaw, Math.min(1, dt * 2.2));
    }

    // Subtle rotor wash dust/spray when hovering low over land or water
    this.waterWakeTimer -= dt;
    if (nextY > 0.3 && nextY < 5.5 && this.waterWakeTimer <= 0) {
      this.waterWakeTimer = 0.09;
      const washColor = onLand ? '#e2e8f0' : '#67e8f9';
      const ang = Math.random() * Math.PI * 2;
      this.effects.spawnDriftPuff(nextX + Math.cos(ang) * 1.8, nextZ + Math.sin(ang) * 1.8, washColor);
    }

    this.sfx.updateEngine(true, Math.max(10, Math.abs(this.carState.speed) * 0.8 + Math.abs(this.carState.vy) * 1.4), ascend);
  }

  _updateLocalDriving(dt) {
    const entry = this.vehicles.get(this.localState.vehicleId);
    if (!entry) return;

    if (entry.meta.model === 'maverick') {
      this._updateHelicopterFlight(dt, entry);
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

    const isBike = entry.meta.model === 'pcj600';
    const isTank = entry.meta.model === 'rhino';
    const isBoat = entry.meta.model === 'squalo';
    const accel = isTank ? CAR_ACCEL * 0.72 : isBoat ? CAR_ACCEL * 1.15 : isBike ? CAR_ACCEL * 1.32 : CAR_ACCEL;
    const brakeRate = isTank ? CAR_BRAKE * 0.9 : isBoat ? CAR_BRAKE * 0.78 : isBike ? CAR_BRAKE * 1.15 : CAR_BRAKE;
    const baseMaxSpd = isTank ? CAR_MAX_SPEED * 0.72 : isBoat ? 42.0 : isBike ? CAR_MAX_SPEED * 1.12 : CAR_MAX_SPEED;
    const nitroMaxSpd = isTank ? CAR_NITRO_SPEED * 0.7 : isBoat ? 54.0 : isBike ? CAR_NITRO_SPEED * 1.06 : CAR_NITRO_SPEED;
    const steerRate = isTank ? CAR_STEER_RATE * 0.72 : isBoat ? 2.35 : isBike ? CAR_STEER_RATE * 1.38 : CAR_STEER_RATE;
    const vehicleRadius = isTank ? 2.5 : isBoat ? 2.6 : isBike ? 1.15 : 1.85;
    const minSepCar = isTank ? 3.8 : isBoat ? 3.8 : isBike ? 2.45 : 3.2;

    if (wantNitro) {
      this.nitroCharge = Math.max(0, this.nitroCharge - dt * 28);
      this.carState.speed += accel * 1.9 * dt;
    } else {
      this.nitroCharge = Math.min(100, this.nitroCharge + dt * 7.5);
      if (throttle > 0) {
        this.carState.speed += accel * dt;
      } else if (throttle < 0) {
        const rate = this.carState.speed > 0 ? brakeRate : accel * 0.7;
        this.carState.speed -= rate * dt;
      } else {
        const drag = CAR_DRAG * dt;
        if (Math.abs(this.carState.speed) <= drag) this.carState.speed = 0;
        else this.carState.speed -= Math.sign(this.carState.speed) * drag;
      }
    }

    const drifting = handbrake && Math.abs(this.carState.speed) > 7.5;
    if (drifting) {
      this.carState.speed *= Math.max(0, 1 - 1.15 * dt);
    }

    const maxSpd = wantNitro ? nitroMaxSpd : baseMaxSpd;
    this.carState.speed = THREE.MathUtils.clamp(this.carState.speed, CAR_MAX_REVERSE, maxSpd);

    const speedNorm = Math.min(1, Math.abs(this.carState.speed) / (isBike ? 6.5 : 8));
    const reverseSign = this.carState.speed >= 0 ? 1 : -1;
    const turnMult = drifting ? CAR_DRIFT_STEER_MULT : 1.0;
    this.carState.steer = THREE.MathUtils.lerp(
      this.carState.steer,
      steerInput,
      Math.min(1, dt * (isBike ? 15 : 11))
    );
    this.carState.yaw += this.carState.steer * steerRate * turnMult * speedNorm * reverseSign * dt;

    const fwdX = Math.sin(this.carState.yaw);
    const fwdZ = Math.cos(this.carState.yaw);
    const desiredVx = fwdX * this.carState.speed;
    const desiredVz = fwdZ * this.carState.speed;
    const grip = drifting ? 2.4 : isBike ? 12.0 : 9.5;
    const blend = 1 - Math.exp(-grip * dt);

    this.carState.vx = THREE.MathUtils.lerp(this.carState.vx, desiredVx, blend);
    this.carState.vz = THREE.MathUtils.lerp(this.carState.vz, desiredVz, blend);

    const prevSpeed = Math.abs(this.carState.speed);
    const candX = this.carState.x + this.carState.vx * dt;
    const candZ = this.carState.z + this.carState.vz * dt;
    const res = isBoat
      ? this.collision.resolveBoatCircle(candX, candZ, 2.6)
      : this.cheats.seaways
        ? this._resolveSeawaysCircle(candX, candZ, vehicleRadius)
        : this.collision.resolvePlayerCircle(candX, candZ, vehicleRadius);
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
        const hitWall = prevSpeed > 11;
        if (hitWall || impactSpeed > 7.5) {
          // Compute front/side bumper scrape point toward wall
          const wallDx = candX - nextX;
          const wallDz = candZ - nextZ;
          const wallLen = Math.hypot(wallDx, wallDz);
          const hitX =
            wallLen > 0.001
              ? nextX + (wallDx / wallLen) * (vehicleRadius * 0.85)
              : nextX + fwdX * (isBike ? 0.95 : 1.75);
          const hitZ =
            wallLen > 0.001
              ? nextZ + (wallDz / wallLen) * (vehicleRadius * 0.85)
              : nextZ + fwdZ * (isBike ? 0.95 : 1.75);
          this.effects?.spawnSparks?.(hitX, this.carState.y + 0.72, hitZ, hitWall ? 9 : 6);
          this.sfx.playCrash(Math.min(1.2, impactSpeed / 26));
          if (hitWall) {
            if (typeof this.cameraDirector?.addTrauma === 'function') {
              this.cameraDirector.addTrauma(0.28);
            } else {
              this.cameraDirector?.addShake?.(Math.max(0.28, Math.min(0.45, impactSpeed * 0.014)));
            }
          } else {
            this.cameraDirector?.addShake?.(Math.min(0.26, impactSpeed * 0.014));
          }
        }
        this.carState.speed *= 0.45;
        this.carState.vx *= 0.35;
        this.carState.vz *= 0.35;
      }
    }

    for (const [otherId, other] of this.vehicles.entries()) {
      if (otherId === this.localState.vehicleId) continue;
      const dx = nextX - other.current.x;
      const dz = nextZ - other.current.z;
      const d = Math.hypot(dx, dz);
      const minSep = minSepCar;
      if (d > 0.001 && d < minSep) {
        const push = minSep - d;
        nextX += (dx / d) * push;
        nextZ += (dz / d) * push;
        if (prevSpeed > 11 || Math.abs(this.carState.speed) > 9) {
          const hitX = nextX - (dx / d) * (vehicleRadius * 0.85);
          const hitZ = nextZ - (dz / d) * (vehicleRadius * 0.85);
          this.effects?.spawnSparks?.(hitX, this.carState.y + 0.72, hitZ, 9);
          this.sfx.playCrash(Math.min(1.1, Math.abs(this.carState.speed) / 26));
          if (typeof this.cameraDirector?.addTrauma === 'function') {
            this.cameraDirector.addTrauma(0.28);
          } else {
            this.cameraDirector?.addShake?.(0.28);
          }
        }
        if (!isTank) this.carState.speed *= 0.72;
      }
    }

    if (isBoat) {
      const waterGuard = this.collision.resolveBoatCircle(nextX, nextZ, 2.6);
      nextX = waterGuard.x;
      nextZ = waterGuard.z;
    }

    // Physical collisions with AI traffic, sidewalk pedestrians & breakable street props (land vehicles only)
    if (!isBoat && this.carState.y < 1.35) {
      const nowBump = performance.now();

      // 1. Pedestrian run-over physics + VCPD crime trigger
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

      // 2. Traffic car collisions, sparks & chain-reaction explosions (Rhino Tank crushes cars!)
      if (typeof this.traffic?.collidePlayerVehicleWithTraffic === 'function') {
        const carRes = this.traffic.collidePlayerVehicleWithTraffic(
          nextX,
          nextZ,
          this.carState.vx,
          this.carState.vz,
          isTank ? 2.8 : 2.0,
          isTank
        );
        if (carRes?.hit) {
          if (!isTank) {
            nextX += carRes.pushX || 0;
            nextZ += carRes.pushZ || 0;
            this.carState.speed *= 0.68;
            this.carState.vx *= 0.62;
            this.carState.vz *= 0.62;
          }
          const sp = carRes.sparkPos || { x: nextX + fwdX * 1.5, z: nextZ + fwdZ * 1.5 };
          if (nowBump - this.lastTrafficBumpAt > 240) {
            this.lastTrafficBumpAt = nowBump;
            this.effects?.spawnSparks?.(sp.x, this.carState.y + 0.72, sp.z, prevSpeed > 11 ? 9 : 6);
            this.sfx.playCrash(Math.min(1.2, Math.max(0.45, prevSpeed / 22)));
            if (prevSpeed > 11 && typeof this.cameraDirector?.addTrauma === 'function') {
              this.cameraDirector.addTrauma(0.28);
            } else {
              this.cameraDirector?.addShake?.(isTank ? 0.36 : 0.28);
            }
          }
          if (Array.isArray(carRes.exploded) && carRes.exploded.length > 0) {
            for (let i = 0; i < carRes.exploded.length; i++) {
              const ex = carRes.exploded[i];
              if (this.effects?.spawnExplosion) this.effects.spawnExplosion(ex.x, 0.8, ex.z);
              else this.effects?.spawnWallSparks?.(ex.x, 0.8, ex.z);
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
      }

      // Physical collision with VCPD police cruisers & SWAT vans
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
    }

    if (wantNitro && !this.wasNitroActive) {
      this.cameraDirector.addShake(0.18);
    }
    this.wasNitroActive = wantNitro;

    // Neon Stunt Ramp elevation & airborne physics (boats stay strictly on water surface)
    const rampInfo = isBoat
      ? { onRamp: false, height: 0, launchVzBoost: 0, rampName: null }
      : this.stunts.sampleRampHeight(nextX, nextZ);
    const speedAbs = Math.abs(this.carState.speed);
    // COMEFLYWITHME cheat: low-gravity flying car lift & glide above 14 speed (cars only)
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
    } else if (rampInfo.onRamp && this.carState.y <= rampInfo.height + 0.4) {
      this.carState.y = rampInfo.height;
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
      if (this.carState.wasOnRamp && this.carState.y > 0.55 && speedAbs > 12 && this.carState.vy <= 0.5) {
        this.carState.vy = Math.min(14, speedAbs * 0.42);
        this.carState.stuntActive = true;
      }
      this.carState.wasOnRamp = false;
      if (this.carState.y > 0 || this.carState.vy > 0) {
        this.carState.airTime += dt;
        const effectiveGravity = this.cheats.flyingCars ? GRAVITY * 0.26 : GRAVITY;
        this.carState.vy -= effectiveGravity * dt;
        if (this.cheats.flyingCars && speedAbs > 11 && this.carState.vy < -2.6) {
          this.carState.vy = -2.6; // Smooth aerodynamic glide
        }
        this.carState.y += this.carState.vy * dt;
        if (this.carState.y <= 0) {
          this.carState.y = 0;
          const impactVy = Math.abs(this.carState.vy);
          this.carState.vy = 0;
          if (impactVy > 5) {
            this.effects.spawnWallSparks(nextX, 0.35, nextZ);
            this.cameraDirector.addShake(Math.min(0.45, impactVy * 0.035));
          }
          if (this.carState.stuntActive && this.carState.airTime >= 0.62) {
            this._awardStuntBonus(this.carState.lastRampName, nextX, nextZ);
          }
          this.carState.airTime = 0;
          this.carState.stuntActive = false;
          this.carState.lastRampName = null;
        }
      }
    }

    // PCJ-600 Wheelie pitch (nose up when popping nitro or hard throttle!)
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

    entry.current.x = nextX;
    entry.current.y = this.carState.y;
    entry.current.z = nextZ;
    entry.current.yaw = this.carState.yaw;
    entry.current.speed = this.carState.speed;
    entry.current.steer = this.carState.steer;
    entry.rig.group.position.set(nextX, this.carState.y, nextZ);
    entry.rig.group.rotation.y = this.carState.yaw;
    entry.rig.group.rotation.x =
      isBoat && this.carState.y <= 0.15
        ? -Math.min(0.14, Math.max(0, this.carState.speed * 0.0042))
        : this.carState.y > 0.06
          ? THREE.MathUtils.clamp(-this.carState.vy * 0.028, -0.34, 0.34)
          : rampInfo.onRamp
            ? -0.24
            : -this.wheeliePitch;
    entry.rig.group.rotation.z = isBike
      ? THREE.MathUtils.lerp(entry.rig.group.rotation.z, -this.carState.steer * speedNorm * 0.32, Math.min(1, dt * 10))
      : isBoat
        ? THREE.MathUtils.lerp(entry.rig.group.rotation.z, -this.carState.steer * speedNorm * 0.16, Math.min(1, dt * 7))
        : 0;
    entry.rig.updateVisuals({
      speed: this.carState.speed,
      steer: this.carState.steer,
      drifting,
      nitro: wantNitro,
      occupied: true,
      headlightsOn: this.headlightsOn,
      altitude: this.carState.y,
      dt,
    });

    if (Math.abs(this.carState.speed) > 3.5 && !this.mouseDown) {
      const targetCamYaw = this.carState.yaw + (this.carState.speed >= 0 ? Math.PI : 0);
      this.camYaw = lerpAngle(this.camYaw, targetCamYaw, Math.min(1, dt * 2.1));
    }

    // Squalo Speedboat & SEAWAYS churning cyan/white water wake sprites across Vice Bay & Atlantic Ocean!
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

    const hardBraking = throttle < 0 && this.carState.speed > 10;
    const isLandVehicle = !isBoat && entry.meta.model !== 'maverick';
    const onAsphalt = this.carState.y < 0.12 && (!this.cheats.seaways || isPointOnLand(nextX, nextZ, 0));

    // Dual rear-tire rubber drift & high-speed cornering skidmarks (every 0.045s)
    this.skidTimer = Math.max(0, this.skidTimer - dt);
    if (
      isLandVehicle &&
      onAsphalt &&
      Math.abs(this.carState.speed) > 7 &&
      (this.carState.drifting ||
        (Math.abs(steerInput) > 0.5 && Math.abs(this.carState.speed) > 16) ||
        hardBraking)
    ) {
      if (this.skidTimer <= 0) {
        this.skidTimer = 0.045;
        const rearOffset = -1.35;
        const halfTrack = isBike ? 0 : 0.78;
        const skidWidth = isBike ? 0.22 : 0.26;
        const rearX = nextX + fwdX * rearOffset;
        const rearZ = nextZ + fwdZ * rearOffset;
        if (halfTrack === 0) {
          this.effects?.spawnSkidmark?.(rearX, rearZ, this.carState.yaw, skidWidth);
        } else {
          const rightX = Math.cos(this.carState.yaw) * halfTrack;
          const rightZ = -Math.sin(this.carState.yaw) * halfTrack;
          this.effects?.spawnSkidmark?.(rearX + rightX, rearZ + rightZ, this.carState.yaw, skidWidth);
          this.effects?.spawnSkidmark?.(rearX - rightX, rearZ - rightZ, this.carState.yaw, skidWidth);
        }
      }
    }

    this.driftSmokeTimer -= dt;
    if ((drifting && Math.abs(this.carState.steer) > 0.15) || wantNitro || hardBraking) {
      if (this.driftSmokeTimer <= 0) {
        this.driftSmokeTimer = 0.05;
        const rearX = nextX - fwdX * 1.45;
        const rearZ = nextZ - fwdZ * 1.45;
        const sideX = Math.cos(this.carState.yaw) * 0.9;
        const sideZ = -Math.sin(this.carState.yaw) * 0.9;
        if (!hardBraking || drifting) {
          this.effects.spawnDriftPuff(rearX + sideX, rearZ + sideZ, wantNitro ? '#00f0ff' : entry.meta.neon);
          this.effects.spawnDriftPuff(rearX - sideX, rearZ - sideZ, wantNitro ? '#ff2a85' : '#e2e8f0');
        }
      }
    }

    this.sfx.updateEngine(true, Math.abs(this.carState.speed), drifting || wantNitro);
  }

  _updateRemoteEntities(dt, now) {
    const alpha = 1 - Math.exp(-15 * dt);

    for (const entry of this.remotePlayers.values()) {
      const c = entry.current;
      const t = entry.target;
      if (Math.hypot(t.x - c.x, t.z - c.z) > 12) {
        c.x = t.x;
        c.y = t.y;
        c.z = t.z;
      } else {
        c.x = THREE.MathUtils.lerp(c.x, t.x, alpha);
        c.y = THREE.MathUtils.lerp(c.y, t.y, alpha);
        c.z = THREE.MathUtils.lerp(c.z, t.z, alpha);
      }
      c.yaw = lerpAngle(c.yaw, t.yaw, alpha);
      entry.rig.group.position.set(c.x, c.y, c.z);
      entry.rig.group.rotation.y = c.yaw;
      entry.rig.updateAnimation(t.anim, dt);
    }

    for (const [id, entry] of this.vehicles.entries()) {
      if (id === this.localState.vehicleId) continue;
      const c = entry.current;
      const t = entry.target;
      const ty = Number.isFinite(Number(t.y)) ? Number(t.y) : 0;
      const cy = Number.isFinite(Number(c.y)) ? Number(c.y) : 0;
      if (Math.hypot(t.x - c.x, t.z - c.z) > 18) {
        c.x = t.x;
        c.y = ty;
        c.z = t.z;
      } else {
        c.x = THREE.MathUtils.lerp(c.x, t.x, alpha);
        c.y = THREE.MathUtils.lerp(cy, ty, alpha);
        c.z = THREE.MathUtils.lerp(c.z, t.z, alpha);
      }
      c.yaw = lerpAngle(c.yaw, t.yaw, alpha);
      c.speed = THREE.MathUtils.lerp(c.speed, t.speed, alpha);
      c.steer = THREE.MathUtils.lerp(c.steer, t.steer, alpha);

      entry.rig.group.position.set(c.x, c.y || 0, c.z);
      entry.rig.group.rotation.y = c.yaw;
      entry.rig.updateVisuals({
        speed: c.speed,
        steer: c.steer,
        drifting: t.drifting,
        nitro: t.nitro,
        occupied: Boolean(entry.meta.driverId),
        altitude: c.y || 0,
        dt,
      });
    }

    // Police Units + Distant Siren Pulse
    let sirenNearby = false;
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
        c.x = THREE.MathUtils.lerp(c.x, t.x, alpha);
        c.z = THREE.MathUtils.lerp(c.z, t.z, alpha);
        c.yaw = lerpAngle(c.yaw, t.yaw, alpha);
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

      if (cop.meta.sirenOn && Math.hypot(c.x - this.localState.x, c.z - this.localState.z) < 65) {
        sirenNearby = true;
      }
    }

    if (sirenNearby && now - this.lastSirenPulseAt > 1100) {
      this.lastSirenPulseAt = now;
      this.sfx.playSirenPulse();
    }
  }

  _awardStuntBonus(rampName, x, z) {
    this.stuntCount += 1;
    writeSaveData({ stuntsCompleted: this.stuntCount });
    this.sfx.playMissionChime();
    this.effects.spawnFloatingText(x, 2.6, z, `+$${STUNT_REWARD} STUNT!`, '#ffb347');
    this.onToast?.(rampName ? `${STUNT_BONUS_TEXT} (${rampName})` : STUNT_BONUS_TEXT);
    this.socket.emit('story:reward', {
      chapterId: `stunt-${Date.now().toString(36)}-${this.stuntCount}`,
      rewardCash: STUNT_REWARD,
    });
  }

  _checkHiddenPackages() {
    if (!this.localState.alive) return;
    const pkg = this.stunts.checkPackagePickup(
      this.localState.x,
      this.localState.z,
      this.collectedPackages
    );
    if (!pkg) return;
    writeSaveData({ collectedPackages: [...this.collectedPackages] });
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
        writeSaveData({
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

    // 6. Iconic Pink GTA Vice City Street-Level Mission Start Markers (3.2m proximity, 8s cooldown)
    if (!this.introActive && now - this.lastMissionMarkerAt > 8000) {
      for (let i = 0; i < MISSION_START_MARKERS.length; i++) {
        const mk = MISSION_START_MARKERS[i];
        if (Math.hypot(px - mk.x, pz - mk.z) < 3.2) {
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

    // 7. 30-Second Vice City Property Empire Passive Income Timer
    if (this.ownedProperties.size > 0) {
      this.empireIncomeTimer -= dt;
      if (this.empireIncomeTimer <= 0) {
        this.empireIncomeTimer = 30.0;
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
          this.onToast?.(`🏢 Vice Empire Payout: +$${totalIncome}!`);
        }
      }
    }
  }

  _updateCamera(dt) {
    // Classic GTA Vice City dramatic slow-mo Wasted / Busted orbit camera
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
    this.cameraDirector.update({
      dt,
      targetPos: this.localState,
      camYaw: this.camYaw,
      camPitch: this.camPitch,
      isDriving,
      speedAbs: isDriving ? Math.abs(this.carState.speed) : 0,
      maxSpeed: CAR_NITRO_SPEED,
      nitroActive: isDriving && this.carState.nitroActive,
    });

    if (!this.introActive) return;

    this.introTime += dt;
    if (this.introTime >= INTRO_DURATION) {
      this.introActive = false;
      this.introTime = INTRO_DURATION;
      this._emitCurrentChapterBriefing();
      this.lastHudEmit = 0;
      return;
    }

    // Capture Tommy's exact third-person follow camera pose to blend cleanly into it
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

    // Smooth quadratic Bezier aerial sweep over Ocean Beach & Atlantic Ocean:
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

    // Look target glides from Ocean View Hotel (250, 14, 148) & the parked Oceanic / Admiral / PCJ-600 down to Tommy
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
    this.lastSendTime = now;
    if (!this.localState.alive) return;

    if (this.localState.vehicleId && !this._isLocalOnlyVehicle(this.localState.vehicleId)) {
      this.socket.emit('vehicle:update', {
        x: Number(this.carState.x.toFixed(3)),
        y: Number(this.carState.y.toFixed(3)),
        z: Number(this.carState.z.toFixed(3)),
        yaw: Number(this.carState.yaw.toFixed(3)),
        speed: Number(this.carState.speed.toFixed(2)),
        steer: Number(this.carState.steer.toFixed(2)),
        drifting: this.carState.drifting,
        nitro: this.carState.nitroActive,
        seaways: this.cheats.seaways,
      });
    } else {
      this.socket.emit('player:move', {
        x: Number(this.localState.x.toFixed(3)),
        y: Number(this.localState.y.toFixed(3)),
        z: Number(this.localState.z.toFixed(3)),
        yaw: Number(this.localState.yaw.toFixed(3)),
        anim: this.localState.vehicleId ? 'idle' : this.localState.anim,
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

    // Active story objective for HUD + Radar blip
    let mission = null;
    if (!this.storyCompletedAll) {
      const ch = STORY_CHAPTERS[this.storyIndex];
      if (ch) {
        const chType = ch.type || ch.kind;
        const wps = this._getChapterWaypoints(ch);
        const wp = wps[this.storyWaypointIdx] || wps[0] || null;
        let subLabel = ch.objective || wp?.label || ch.title;
        if (chType === 'eliminate' || chType === 'eliminate_guards') {
          let aliveG = 0;
          for (const g of this.missionGuards.values()) if (g.alive) aliveG += 1;
          const totalG = ch.guards?.length || 3;
          subLabel = `${ch.objective || 'Eliminate targets'} (${totalG - aliveG}/${totalG})`;
        } else if (wps.length > 1) {
          subLabel = `${wp?.label || ch.objective || ch.title} (${this.storyWaypointIdx}/${wps.length})`;
        }
        const distMeters = wp ? Math.round(Math.hypot(wp.x - this.localState.x, wp.z - this.localState.z)) : 0;
        mission = {
          number: ch.number,
          total: STORY_CHAPTERS.length,
          title: ch.title,
          objective: subLabel,
          distMeters,
          timeLeft: ch.timeLimitSec ? Math.ceil(this.storyTimerLeft) : null,
          waypoint: wp,
        };
      }
    }

    this.onHudFrame?.({
      self: {
        x: this.localState.x,
        y: this.localState.y,
        z: this.localState.z,
        yaw: this.localState.yaw,
        camYaw: this.camYaw,
        swimming: Boolean(this.localState.swimming),
      },
      ownedProperties: [...this.ownedProperties],
      timeOfDay: this.timeOfDay,
      isNight: this.timeOfDay >= 19.5 || this.timeOfDay < 5.75,
      fps: this.currentFps,
      graphicsQuality: this.graphicsQuality,
      wantedStars: this.localWantedStars,
      helicopter: this.lastHelicopter,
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
      storyIndex: this.storyIndex,
      storyCompletedAll: this.storyCompletedAll,
      introActive: this.introActive,
      others,
      vehicles,
      police,
      mission,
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
        magSize: weaponStats.magSize,
        reloading,
        reloadProgress: reloading
          ? Math.max(0, Math.min(1, 1 - (this.reloadingUntil - now) / weaponStats.reloadMs))
          : 0,
      },
      nearbyVehicle: nearby
        ? { id: nearby.meta.id, name: nearby.meta.name }
        : nearTraffic
          ? { id: nearTraffic.id, name: nearTraffic.name || 'Traffic Car', isTraffic: true }
          : null,
      driving: activeVehicle
        ? {
            name: activeVehicle.meta.name,
            model: activeVehicle.meta.model,
            hp: activeVehicle.meta.hp ?? 100,
            maxHp: activeVehicle.meta.maxHp ?? 100,
            kmh: Math.round(Math.abs(this.carState.speed) * 3.6),
            altitude: Math.round(this.carState.y),
            reverse: this.carState.speed < -0.5,
            drifting: this.carState.drifting,
            nitroActive: this.carState.nitroActive,
            nitroPct: Math.round(this.nitroCharge),
            headlightsOn: this.headlightsOn,
          }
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
    if (ry !== 0) this.camPitch = THREE.MathUtils.clamp(this.camPitch + ry * 1.8 * dt, -0.22, 1.02);

    // Map stick directions cleanly onto virtual keys
    const setVirtual = (code, active) => {
      if (active) this.keys.add(code);
      else this.keys.delete(code);
    };
    if (Math.abs(lx) > 0.1 || Math.abs(ly) > 0.1) {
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

    const dt = Math.min(0.05, this.clock.getDelta());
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
            this.setGraphicsQuality('balanced');
            this.onToast?.('⚡ Auto-switched to Balanced (60 FPS) mode!');
          } else if (this.graphicsQuality === 'balanced' && !this._autoDroppedQuality) {
            this._lowFpsSec = 0;
            this._autoDroppedQuality = true;
            this.setGraphicsQuality('low');
            this.onToast?.('⚡ Auto-switched to Ultra-FPS mode for smooth laptop play!');
          }
        }
      } else if (this.currentFps >= 42) {
        this._lowFpsSec = Math.max(0, this._lowFpsSec - dt);
      }
    }

    this._pollGamepad(dt);

    if (this.localState.vehicleId) {
      this._updateLocalDriving(dt);
    } else {
      this._updateLocalOnFoot(dt);
    }

    this._updateRemoteEntities(dt, now);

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

    // Live 24-hour Miami Day / Sunset / Electric Neon Night / Dawn cycle (1 game-minute per real second)
    this.timeOfDay = (this.timeOfDay + dt / 60) % 24;
    this._timeSyncAccum += dt;
    if (this._timeSyncAccum >= 0.1) {
      this._timeSyncAccum = 0;
      const nf = this.world.setTimeOfDay?.(this.timeOfDay) ?? 0;
      this.landmarks?.setNightFactor?.(nf);
      const isNightNow = this.timeOfDay >= 19.5 || this.timeOfDay < 5.75;
      if (isNightNow !== this._lastTrafficNight) {
        this._lastTrafficNight = isNightNow;
        this.traffic?.setNightMode?.(isNightNow);
      }
    }
    const trafficObstacles = this._trafficObstacles;
    trafficObstacles.length = 0;
    for (const v of this.vehicles.values()) {
      trafficObstacles.push({ x: v.current.x, z: v.current.z, parked: !v.meta.driverId });
    }
    for (const cop of this.policeUnits.values()) {
      if (cop.meta.alive && cop.meta.kind !== 'boat') {
        trafficObstacles.push({ x: cop.current.x, z: cop.current.z, parked: false });
      }
    }
    this.traffic.update(dt, this.localState.x, this.localState.z, trafficObstacles);
    this._updateStory(dt);
    this._updateSideJob(dt);
    this._checkPayNSpray(now);
    this._checkHiddenPackages();
    this._checkCustomWaypoint();
    this._updateSandboxInteractions(dt, now);
    this._updateGpsArrow(dt);
    this._updateCamera(dt);
    this.world.update(this.elapsedSec, dt, this.localState.x, this.localState.z, this.camera.position.x, this.camera.position.z);
    if (this.renderer.shadowMap.enabled) {
      this.world.updateShadowTarget?.(this.localState.x, this.localState.z);
    }
    const landmarkState = this.landmarks.update(this.elapsedSec, dt);
    this.lastHelicopter = landmarkState?.helicopter || null;
    this.atmosphereFX.update(this.elapsedSec, dt, this.localState.x, this.localState.z);
    this.stunts.update(this.elapsedSec);
    this.damageSmokeTimer -= dt;
    if (this.damageSmokeTimer <= 0) {
      this.damageSmokeTimer = 0.14;
      for (const v of this.vehicles.values()) {
        const hp = v.meta.hp ?? 100;
        if (hp < 45) {
          const hoodX = v.current.x + Math.sin(v.current.yaw) * 1.45;
          const hoodZ = v.current.z + Math.cos(v.current.yaw) * 1.45;
          const baseY = v.current.y || 0;
          this.effects?.spawnFireSmoke?.(hoodX, baseY + 1.05, hoodZ, false);
          if (hp < 30) {
            this.effects?.spawnFirePuff?.(hoodX, baseY + 0.95, hoodZ);
          }
        }
      }
    }
    this.effects.update(dt);
    this._emitNetworkState(now);
    this._emitHudSnapshot(now);

    if (this.graphicsQuality === 'high' && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  destroy() {
    this.destroyed = true;
    clearTimeout(this._chapterNextTimer);
    cancelAnimationFrame(this.rafId);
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

    this._clearMissionGuards();
    this._cancelSideJob(false);
    if (this.sideJobMarker) {
      this.scene.remove(this.sideJobMarker.group);
      this.sideJobMarker.beamGeo.dispose();
      this.sideJobMarker.beamMat.dispose();
      this.sideJobMarker.ringGeo.dispose();
      this.sideJobMarker.ringMat.dispose();
      this.sideJobMarker = null;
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
    this.landmarks?.dispose();
    this.atmosphereFX?.dispose();
    this.stunts?.dispose();
    this.composer?.dispose();
    this.envRT?.dispose();
    this.sfx.dispose();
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
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
