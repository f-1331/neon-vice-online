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
import { PAY_N_SPRAY, WEAPON_STATS, WORLD_BOUNDS, clampToNearestLand } from '../config/worldData';
import { STORY_CHAPTERS } from '../config/storyMissions';
import { HIDDEN_PACKAGES, STUNT_BONUS_TEXT, STUNT_REWARD } from '../config/sideActivities';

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
    this.gamepadPrevBtn = {};

    this.camYaw = 0;
    this.camPitch = 0.24;
    this.camDistance = 5.2;

    this.localState = {
      x: 122,
      y: 0,
      z: 46,
      vy: 0,
      yaw: Math.PI / 2,
      onGround: true,
      anim: 'idle',
      alive: true,
      weapon: 'fists',
      vehicleId: null,
    };

    this.ammo = {
      fists: Infinity,
      pistol: WEAPON_STATS.pistol.magSize,
      smg: WEAPON_STATS.smg.magSize,
    };
    this.reloadingUntil = 0;
    this.lastShotTime = 0;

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
    this.damageSmokeTimer = 0;
    this.lastTrafficBumpAt = 0;
    this.vehicleToggleBusy = false;
    this.lastPayNSprayAt = 0;
    this.lastSirenPulseAt = 0;
    this.localWantedStars = 0;
    this.lastHelicopter = null;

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

    // Three.js Renderer & Scene
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      65,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      900
    );

    const saved = loadSaveData();
    this.graphicsQuality = saved.graphics || 'high';
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      this.graphicsQuality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1
    );
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // Real Sunset Reflections on clearcoat cars, chrome rims, glass & aviator sunglasses!
    this.envRT = createSunsetEnvMap(this.renderer);
    this.scene.environment = this.envRT.texture;

    // Cinematic 1980s Neon Bloom Post-Processing Pipeline (half-res bloom for 4x fillrate boost!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(container.clientWidth * 0.5)),
        Math.max(1, Math.floor(container.clientHeight * 0.5))
      ),
      0.26, // Crisp subtle Miami glow without washing out sunlit Art Deco pastel stucco
      0.42, // Tight clean glow spread
      0.88  // Only emissive neon signs, sun, headlights & tracers bloom!
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.collision = new CollisionSystem();
    this.world = new ViceCityWorld(this.scene);
    this.landmarks = new CityLandmarks(this.scene);
    this.atmosphereFX = new AtmosphereFX(this.scene);
    this.collectedPackages = new Set(saved.collectedPackages || []);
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
    this.lastSendTime = 0;
    this.lastHudEmit = 0;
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
      if (this.introActive) {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          e.preventDefault();
          this.skipIntro();
        }
        return;
      }
      this.keys.add(e.code);
      if (e.repeat) return;

      if (e.code === 'Digit1') this.selectWeapon('fists');
      else if (e.code === 'Digit2') this.selectWeapon('pistol');
      else if (e.code === 'Digit3') this.selectWeapon('smg');
      else if (e.code === 'KeyR') this._startReload();
      else if (e.code === 'KeyF' || e.code === 'KeyE') this._toggleVehicle();
      else if (e.code === 'KeyH' && this.localState.vehicleId) this.sfx.playHorn();
      else if (e.code === 'KeyV') {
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
      const order = ['fists', 'pistol', 'smg'];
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
    const radius = isDriving ? 2.0 : 0.7;
    const margin = isDriving ? 2.5 : 1.2;
    const rawX = THREE.MathUtils.clamp(
      Number(point.x),
      WORLD_BOUNDS.minX + margin,
      WORLD_BOUNDS.maxX - margin
    );
    const rawZ = THREE.MathUtils.clamp(
      Number(point.z),
      WORLD_BOUNDS.minZ + margin,
      WORLD_BOUNDS.maxZ - margin
    );
    const landed = clampToNearestLand(rawX, rawZ, radius);
    const resolved = this.collision.resolvePlayerCircle(landed.x, landed.z, radius);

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

      this.socket.emit('vehicle:update', {
        x: Number(resolved.x.toFixed(3)),
        z: Number(resolved.z.toFixed(3)),
        yaw: Number(this.carState.yaw.toFixed(3)),
        speed: 0,
        steer: 0,
        drifting: false,
        nitro: false,
      });
    } else {
      this.localState.x = resolved.x;
      this.localState.y = WORLD_BOUNDS.groundY;
      this.localState.z = resolved.z;
      this.localState.vy = 0;
      this.localState.onGround = true;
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

  setGraphicsQuality(quality) {
    this.graphicsQuality = quality === 'balanced' ? 'balanced' : 'high';
    this.renderer.setPixelRatio(
      this.graphicsQuality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1
    );
    this.renderer.shadowMap.enabled = this.graphicsQuality === 'high';
    writeSaveData({ graphics: this.graphicsQuality });
  }

  refillNitro() {
    this.nitroCharge = 100;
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

    this.sfx.playMissionChime();
    this.socket.emit('story:reward', {
      chapterId: chapter.id,
      rewardCash: chapter.rewardCash,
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
      rewardCash: chapter.rewardCash,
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
    let bestDist = 5.4;
    for (const entry of this.vehicles.values()) {
      if (entry.meta.driverId || (entry.meta.hp ?? 100) <= 0) continue;
      const d = Math.hypot(entry.current.x - this.localState.x, entry.current.z - this.localState.z);
      if (d < bestDist) {
        bestDist = d;
        best = entry;
      }
    }
    return best;
  }

  _toggleVehicle() {
    if (!this.localState.alive || this.vehicleToggleBusy) return;

    if (this.localState.vehicleId) {
      const prevVehicle = this.vehicles.get(this.localState.vehicleId);
      this.vehicleToggleBusy = true;
      this.socket.emit('vehicle:exit', {}, (res) => {
        this.vehicleToggleBusy = false;
        if (res?.ok && res.player) {
          if (prevVehicle) {
            prevVehicle.rig.group.position.y = 0;
            prevVehicle.rig.group.rotation.x = 0;
            prevVehicle.rig.group.rotation.z = 0;
          }
          this.localState.vehicleId = null;
          this.localState.x = res.player.x;
          this.localState.y = 0;
          this.localState.z = res.player.z;
          this.localState.vy = 0;
          this.localState.onGround = true;
          this.localRig.group.visible = true;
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
          this.sfx.playCarDoor();
          this.sfx.stopEngine();
        }
      });
      return;
    }

    const nearest = this._findNearestEnterableVehicle();
    if (!nearest) return;

    this.vehicleToggleBusy = true;
    this.socket.emit('vehicle:enter', { vehicleId: nearest.meta.id }, (res) => {
      this.vehicleToggleBusy = false;
      if (res?.ok && res.vehicle) {
        this.localState.vehicleId = res.vehicle.id;
        this.localRig.group.visible = false;
        this.carState.id = res.vehicle.id;
        this.carState.x = res.vehicle.x;
        this.carState.y = 0;
        this.carState.z = res.vehicle.z;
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
        this.camYaw = res.vehicle.yaw + Math.PI;
        this.sfx.playCarDoor();
      }
    });
  }

  _tryFire() {
    if (!this.localState.alive || this.localState.vehicleId) return;

    const stats = WEAPON_STATS[this.localState.weapon];
    if (!stats) return;
    const now = performance.now();

    if (this.reloadingUntil > 0) {
      if (now < this.reloadingUntil) return;
      this.ammo[stats.id] = stats.magSize;
      this.reloadingUntil = 0;
    }

    if (now - this.lastShotTime < stats.cooldownMs) return;

    if (stats.magSize > 0) {
      if (this.ammo[stats.id] <= 0) {
        this._startReload();
        return;
      }
      this.ammo[stats.id] -= 1;
      if (this.ammo[stats.id] <= 0) {
        this.reloadingUntil = now + stats.reloadMs;
      }
    }

    this.lastShotTime = now;

    const aimDir = new THREE.Vector3();
    this.camera.getWorldDirection(aimDir).normalize();
    this.localState.yaw = Math.atan2(aimDir.x, aimDir.z);
    this.localRig.group.rotation.y = this.localState.yaw;
    this.localRig.triggerAttack();

    const camPos = this.camera.position.clone();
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

    // 1. Check Remote Players
    for (const [id, entry] of this.remotePlayers.entries()) {
      if (entry.meta.alive === false) continue;
      const t = checkRayHit(
        entry.current.x,
        entry.current.y + 1.05,
        entry.current.z,
        stats.id === 'fists' ? 1.1 : 0.72,
        1.15
      );
      if (t !== null) {
        bestHitT = t;
        hitTargetId = id;
        policeTargetId = null;
        guardHit = null;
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
        isOfficer ? 0.85 : 2.1,
        isOfficer ? 1.15 : 1.4
      );
      if (t !== null) {
        bestHitT = t;
        policeTargetId = id;
        hitTargetId = null;
        guardHit = null;
      }
    }

    // 3. Check Chapter 4 Syndicate Enforcers
    for (const g of this.missionGuards.values()) {
      if (!g.alive) continue;
      const pos = g.rig.group.position;
      const t = checkRayHit(pos.x, 1.05, pos.z, 0.85, 1.15);
      if (t !== null) {
        bestHitT = t;
        guardHit = g;
        hitTargetId = null;
        policeTargetId = null;
        vehicleTargetId = null;
      }
    }

    // 4. Check Vehicles (shootable chassis with HP, sparks & 0 HP wrecking!)
    for (const [vid, v] of this.vehicles.entries()) {
      if ((v.meta.hp ?? 100) <= 0) continue;
      const t = checkRayHit(v.current.x, 0.9, v.current.z, 2.05, 1.25);
      if (t !== null) {
        bestHitT = t;
        vehicleTargetId = vid;
        hitTargetId = null;
        policeTargetId = null;
        guardHit = null;
      }
    }

    const hitPoint = camPos.clone().addScaledVector(aimDir, Math.min(bestHitT, stats.range + 4));
    const muzzleOrigin = this.localRig.getMuzzleWorldPosition();

    this.effects.spawnTracer(muzzleOrigin, hitPoint, stats.id);
    this.sfx.playShot(stats.id);
    if (stats.id !== 'fists') {
      this.cameraDirector.addShake(stats.id === 'pistol' ? 0.2 : 0.11);
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch - (stats.id === 'pistol' ? 0.016 : 0.008),
        -0.22,
        1.02
      );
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
  }

  handleLocalRespawn(playerData) {
    if (!playerData) return;
    this.localState.x = playerData.x;
    this.localState.y = playerData.y;
    this.localState.z = playerData.z;
    this.localState.yaw = playerData.yaw;
    this.localState.vy = 0;
    this.localState.onGround = true;
    this.localState.alive = true;
    this.localState.vehicleId = null;
    this.carState.id = null;
    this.camYaw = playerData.yaw + Math.PI;
    this.ammo.pistol = WEAPON_STATS.pistol.magSize;
    this.ammo.smg = WEAPON_STATS.smg.magSize;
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
        if (p.alive === false && this.localState.alive) {
          this.handleLocalEliminated();
        } else if (!p.vehicleId && this.localState.vehicleId && !this.vehicleToggleBusy) {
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
      if (!entry) {
        const rig = new VehicleRig(v);
        rig.group.position.set(v.x, 0, v.z);
        rig.group.rotation.y = v.yaw;
        this.scene.add(rig.group);

        entry = {
          rig,
          current: { x: v.x, z: v.z, yaw: v.yaw, speed: v.speed || 0, steer: v.steer || 0 },
          target: {
            x: v.x,
            z: v.z,
            yaw: v.yaw,
            speed: v.speed || 0,
            steer: v.steer || 0,
            drifting: Boolean(v.drifting),
            nitro: Boolean(v.nitro),
          },
          meta: v,
        };
        this.vehicles.set(v.id, entry);
      } else {
        entry.meta = v;
        entry.rig.setColors(v.color, v.neon);
        if (v.id !== this.localState.vehicleId) {
          entry.target.x = v.x;
          entry.target.z = v.z;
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
      let entry = this.policeUnits.get(cop.id);
      if (!entry) {
        const rig = new PoliceUnitRig({ id: cop.id, kind: cop.kind });
        rig.group.position.set(cop.x, 0, cop.z);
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
    const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;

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

      const resolved = this.collision.resolvePlayerCircle(
        this.localState.x + moveX * speed * dt,
        this.localState.z + moveZ * speed * dt,
        0.55
      );
      this.localState.x = resolved.x;
      this.localState.z = resolved.z;

      const targetYaw = Math.atan2(moveX, moveZ);
      this.localState.yaw = lerpAngle(this.localState.yaw, targetYaw, Math.min(1, dt * 14));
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

    this.localRig.group.position.set(this.localState.x, this.localState.y, this.localState.z);
    this.localRig.group.rotation.y = this.localState.yaw;
    this.localRig.updateAnimation(this.localState.anim, dt);
    this.sfx.updateEngine(false, 0, false);

    // Passive nitro recharge
    this.nitroCharge = Math.min(100, this.nitroCharge + dt * 6);
  }

  _updateLocalDriving(dt) {
    const entry = this.vehicles.get(this.localState.vehicleId);
    if (!entry) return;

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

    const isBike = entry.meta.model === 'pcj600';
    const accel = isBike ? CAR_ACCEL * 1.32 : CAR_ACCEL;
    const brakeRate = isBike ? CAR_BRAKE * 1.15 : CAR_BRAKE;
    const baseMaxSpd = isBike ? CAR_MAX_SPEED * 1.12 : CAR_MAX_SPEED;
    const nitroMaxSpd = isBike ? CAR_NITRO_SPEED * 1.06 : CAR_NITRO_SPEED;
    const steerRate = isBike ? CAR_STEER_RATE * 1.38 : CAR_STEER_RATE;
    const vehicleRadius = isBike ? 1.15 : 1.85;
    const minSepCar = isBike ? 2.45 : 3.2;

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

    let nextX = this.carState.x + this.carState.vx * dt;
    let nextZ = this.carState.z + this.carState.vz * dt;
    const res = this.collision.resolvePlayerCircle(nextX, nextZ, vehicleRadius);
    nextX = res.x;
    nextZ = res.z;

    if (res.collided) {
      const impactSpeed = Math.abs(this.carState.speed);
      if (impactSpeed > 7.5) {
        this.effects.spawnWallSparks(nextX, this.carState.y + 0.72, nextZ);
        this.cameraDirector.addShake(Math.min(0.45, impactSpeed * 0.014));
      }
      this.carState.speed *= 0.45;
      this.carState.vx *= 0.35;
      this.carState.vz *= 0.35;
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
        if (Math.abs(this.carState.speed) > 9) {
          this.effects.spawnWallSparks(nextX, this.carState.y + 0.65, nextZ);
          this.cameraDirector.addShake(0.28);
        }
        this.carState.speed *= 0.72;
      }
    }

    // Physical collision with AI boulevard traffic cars (only when low to the road)
    if (this.carState.y < 1.35) {
      const trafficCars = this.traffic.getCarPositions();
      const nowBump = performance.now();
      for (let i = 0; i < trafficCars.length; i++) {
        const tc = trafficCars[i];
        const dx = nextX - tc.x;
        const dz = nextZ - tc.z;
        const d = Math.hypot(dx, dz);
        const minSep = 3.1;
        if (d > 0.001 && d < minSep) {
          const push = minSep - d;
          nextX += (dx / d) * push;
          nextZ += (dz / d) * push;
          tc.ref.curSpeed = 0;
          if (Math.abs(this.carState.speed) > 7.5 && nowBump - this.lastTrafficBumpAt > 450) {
            this.lastTrafficBumpAt = nowBump;
            this.effects.spawnWallSparks(nextX, this.carState.y + 0.65, nextZ);
            this.cameraDirector.addShake(0.26);
            this.sfx.playHorn();
          }
          this.carState.speed *= 0.68;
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
          nextX += (dx / d) * push;
          nextZ += (dz / d) * push;
          if (Math.abs(this.carState.speed) > 8 && nowBump - this.lastTrafficBumpAt > 450) {
            this.lastTrafficBumpAt = nowBump;
            this.effects.spawnWallSparks(nextX, this.carState.y + 0.7, nextZ);
            this.cameraDirector.addShake(0.32);
          }
          this.carState.speed *= 0.62;
        }
      }
    }

    if (wantNitro && !this.wasNitroActive) {
      this.cameraDirector.addShake(0.18);
    }
    this.wasNitroActive = wantNitro;

    // Neon Stunt Ramp elevation & airborne physics
    const rampInfo = this.stunts.sampleRampHeight(nextX, nextZ);
    const speedAbs = Math.abs(this.carState.speed);
    if (rampInfo.onRamp && this.carState.y <= rampInfo.height + 0.4) {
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
        this.carState.vy -= GRAVITY * dt;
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

    this.carState.x = nextX;
    this.carState.z = nextZ;
    this.carState.drifting = drifting;
    this.carState.nitroActive = wantNitro;

    this.localState.x = nextX;
    this.localState.y = this.carState.y;
    this.localState.z = nextZ;
    this.localState.yaw = this.carState.yaw;

    entry.current.x = nextX;
    entry.current.z = nextZ;
    entry.current.yaw = this.carState.yaw;
    entry.current.speed = this.carState.speed;
    entry.current.steer = this.carState.steer;
    entry.rig.group.position.set(nextX, this.carState.y, nextZ);
    entry.rig.group.rotation.y = this.carState.yaw;
    entry.rig.group.rotation.x =
      this.carState.y > 0.06
        ? THREE.MathUtils.clamp(-this.carState.vy * 0.028, -0.34, 0.34)
        : rampInfo.onRamp
          ? -0.24
          : 0;
    entry.rig.group.rotation.z = isBike
      ? THREE.MathUtils.lerp(entry.rig.group.rotation.z, -this.carState.steer * speedNorm * 0.32, Math.min(1, dt * 10))
      : 0;
    entry.rig.updateVisuals({
      speed: this.carState.speed,
      steer: this.carState.steer,
      drifting,
      nitro: wantNitro,
      occupied: true,
      dt,
    });

    if (Math.abs(this.carState.speed) > 3.5 && !this.mouseDown) {
      const targetCamYaw = this.carState.yaw + (this.carState.speed >= 0 ? Math.PI : 0);
      this.camYaw = lerpAngle(this.camYaw, targetCamYaw, Math.min(1, dt * 2.1));
    }

    this.driftSmokeTimer -= dt;
    if ((drifting && Math.abs(this.carState.steer) > 0.15) || wantNitro) {
      if (this.driftSmokeTimer <= 0) {
        this.driftSmokeTimer = 0.05;
        const rearX = nextX - fwdX * 1.45;
        const rearZ = nextZ - fwdZ * 1.45;
        const sideX = Math.cos(this.carState.yaw) * 0.9;
        const sideZ = -Math.sin(this.carState.yaw) * 0.9;
        this.effects.spawnDriftPuff(rearX + sideX, rearZ + sideZ, wantNitro ? '#00f0ff' : entry.meta.neon);
        this.effects.spawnDriftPuff(rearX - sideX, rearZ - sideZ, wantNitro ? '#ff2a85' : '#e2e8f0');
        if (drifting && this.carState.y < 0.08) {
          this.effects.spawnSkidMark(rearX + sideX, rearZ + sideZ, this.carState.yaw);
          this.effects.spawnSkidMark(rearX - sideX, rearZ - sideZ, this.carState.yaw);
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
      if (Math.hypot(t.x - c.x, t.z - c.z) > 18) {
        c.x = t.x;
        c.z = t.z;
      } else {
        c.x = THREE.MathUtils.lerp(c.x, t.x, alpha);
        c.z = THREE.MathUtils.lerp(c.z, t.z, alpha);
      }
      c.yaw = lerpAngle(c.yaw, t.yaw, alpha);
      c.speed = THREE.MathUtils.lerp(c.speed, t.speed, alpha);
      c.steer = THREE.MathUtils.lerp(c.steer, t.steer, alpha);

      entry.rig.group.position.set(c.x, 0, c.z);
      entry.rig.group.rotation.y = c.yaw;
      entry.rig.updateVisuals({
        speed: c.speed,
        steer: c.steer,
        drifting: t.drifting,
        nitro: t.nitro,
        occupied: Boolean(entry.meta.driverId),
        dt,
      });
    }

    // Police Units + Distant Siren Pulse
    let sirenNearby = false;
    for (const cop of this.policeUnits.values()) {
      if (!cop.meta.alive) continue;
      const c = cop.current;
      const t = cop.target;
      const moved = Math.hypot(t.x - c.x, t.z - c.z) > 0.04;
      c.x = THREE.MathUtils.lerp(c.x, t.x, alpha);
      c.z = THREE.MathUtils.lerp(c.z, t.z, alpha);
      c.yaw = lerpAngle(c.yaw, t.yaw, alpha);
      cop.rig.group.position.set(c.x, 0, c.z);
      cop.rig.group.rotation.y = c.yaw;
      cop.rig.updateVisuals({ moving: moved, sirenOn: Boolean(cop.meta.sirenOn), dt });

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

  _updateCamera(dt) {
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

    // Smooth quadratic Bezier aerial sweep over Ocean Beach & Vice Bay:
    // P0: High over Ocean Beach & Atlantic looking across Vice Bay -> P1: Gliding along Ocean Drive past the parked Oceanic/Admiral/PCJ-600 -> P2: Behind Tommy at (122, 46)
    const p0x = 196;
    const p0y = 36;
    const p0z = 98;
    const p1x = 150;
    const p1y = 11.5;
    const p1z = 62;
    const p2x = this._introFollowPos.x + 6;
    const p2y = this._introFollowPos.y + 3.0;
    const p2z = this._introFollowPos.z + 5;

    this._introPos.set(
      inv * inv * p0x + 2 * inv * sweepT * p1x + sweepT * sweepT * p2x,
      inv * inv * p0y + 2 * inv * sweepT * p1y + sweepT * sweepT * p2y,
      inv * inv * p0z + 2 * inv * sweepT * p1z + sweepT * sweepT * p2z
    );

    // Look target glides from Ocean View Hotel (x:102, z:46) & the turquoise Oceanic/Admiral/PCJ-600 down to Tommy
    const lookT = smoothstep(0.14, 0.92, u);
    this._introLook.set(
      THREE.MathUtils.lerp(102, this._introFollowLook.x, lookT),
      THREE.MathUtils.lerp(10.5, this._introFollowLook.y, lookT),
      THREE.MathUtils.lerp(46, this._introFollowLook.z, lookT)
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

    if (this.localState.vehicleId) {
      this.socket.emit('vehicle:update', {
        x: Number(this.carState.x.toFixed(3)),
        z: Number(this.carState.z.toFixed(3)),
        yaw: Number(this.carState.yaw.toFixed(3)),
        speed: Number(this.carState.speed.toFixed(2)),
        steer: Number(this.carState.steer.toFixed(2)),
        drifting: this.carState.drifting,
        nitro: this.carState.nitroActive,
      });
    } else {
      this.socket.emit('player:move', {
        x: Number(this.localState.x.toFixed(3)),
        y: Number(this.localState.y.toFixed(3)),
        z: Number(this.localState.z.toFixed(3)),
        yaw: Number(this.localState.yaw.toFixed(3)),
        anim: this.localState.anim,
        weapon: this.localState.weapon,
      });
    }
  }

  _emitHudSnapshot(now) {
    if (now - this.lastHudEmit < 50) return;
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
        x: cop.current.x,
        z: cop.current.z,
        sirenOn: Boolean(cop.meta.sirenOn),
      });
    }

    const nearby = !this.localState.vehicleId && this.localState.alive
      ? this._findNearestEnterableVehicle()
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
      },
      fps: this.currentFps,
      wantedStars: this.localWantedStars,
      helicopter: this.lastHelicopter,
      packages: {
        collected: this.collectedPackages.size,
        total: HIDDEN_PACKAGES.length,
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
      nearbyVehicle: nearby ? { id: nearby.meta.id, name: nearby.meta.name } : null,
      driving: activeVehicle
        ? {
            name: activeVehicle.meta.name,
            hp: activeVehicle.meta.hp ?? 100,
            maxHp: activeVehicle.meta.maxHp ?? 100,
            kmh: Math.round(Math.abs(this.carState.speed) * 3.6),
            reverse: this.carState.speed < -0.5,
            drifting: this.carState.drifting,
            nitroActive: this.carState.nitroActive,
            nitroPct: Math.round(this.nitroCharge),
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
    if (justPressed(0) && this.localState.onGround && !this.localState.vehicleId) {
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

    this._pollGamepad(dt);

    if (this.localState.vehicleId) {
      this._updateLocalDriving(dt);
    } else {
      this._updateLocalOnFoot(dt);
    }

    this._updateRemoteEntities(dt, now);
    const trafficObstacles = [];
    for (const v of this.vehicles.values()) {
      trafficObstacles.push({ x: v.current.x, z: v.current.z, parked: !v.meta.driverId });
    }
    for (const cop of this.policeUnits.values()) {
      if (cop.meta.alive) trafficObstacles.push({ x: cop.current.x, z: cop.current.z, parked: false });
    }
    this.traffic.update(dt, this.localState.x, this.localState.z, trafficObstacles);
    this._updateStory(dt);
    this._checkPayNSpray(now);
    this._checkHiddenPackages();
    this._checkCustomWaypoint();
    this._updateCamera(dt);
    this.world.update(this.elapsedSec, dt);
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
          this.effects.spawnDriftPuff(hoodX, hoodZ, hp <= 20 ? '#ff5722' : '#94a3b8');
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
