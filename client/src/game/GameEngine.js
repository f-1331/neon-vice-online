import * as THREE from 'three';
import { ViceCityWorld } from './ViceCityWorld';
import { CollisionSystem } from './CollisionSystem';
import { CharacterRig } from './CharacterMesh';
import { VehicleRig } from './VehicleMesh';
import { CombatEffects } from './CombatEffects';
import { SoundFX } from './SoundFX';
import { WEAPON_STATS, WORLD_BOUNDS } from '../config/worldData';

const WALK_SPEED = 7.2;
const SPRINT_SPEED = 12.6;
const JUMP_VELOCITY = 8.4;
const GRAVITY = 22.0;
const SEND_INTERVAL_MS = 40; // 25Hz client state updates

// Arcade driving parameters
const CAR_MAX_SPEED = 35.0;       // ~126 km/h arcade feel
const CAR_MAX_REVERSE = -12.0;
const CAR_ACCEL = 22.5;
const CAR_BRAKE = 34.0;
const CAR_DRAG = 6.2;
const CAR_STEER_RATE = 2.45;
const CAR_DRIFT_STEER_MULT = 1.48;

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
  }) {
    this.container = container;
    this.selfId = selfId;
    this.socket = socket;
    this.onPointerLockChange = onPointerLockChange;
    this.onHudFrame = onHudFrame;
    this.onHitmarker = onHitmarker;

    this.destroyed = false;
    this.inputEnabled = true;
    this.pointerLocked = false;
    this.mouseDown = false;
    this.keys = new Set();

    // Camera spherical orbit angles
    this.camYaw = 0;
    this.camPitch = 0.24;
    this.camDistance = 5.4;

    // Local player state
    this.localState = {
      x: 30,
      y: 0,
      z: -10,
      vy: 0,
      yaw: 0,
      onGround: true,
      anim: 'idle',
      alive: true,
      weapon: 'fists',
      vehicleId: null,
    };

    // Ammo & reload state
    this.ammo = {
      fists: Infinity,
      pistol: WEAPON_STATS.pistol.magSize,
      smg: WEAPON_STATS.smg.magSize,
    };
    this.reloadingUntil = 0;
    this.lastShotTime = 0;

    // Local driving physics state
    this.carState = {
      id: null,
      x: 0,
      z: 0,
      yaw: 0,
      vx: 0,
      vz: 0,
      speed: 0,
      steer: 0,
      drifting: false,
    };
    this.driftSmokeTimer = 0;
    this.vehicleToggleBusy = false;

    this.remotePlayers = new Map(); // id -> { rig, current, target, meta }
    this.vehicles = new Map();      // id -> { rig, current, target, meta }
    this.hostId = initialSnapshot?.room?.hostId || null;

    // Scene & Renderer
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      65,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      900
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Subsystems
    this.collision = new CollisionSystem();
    this.world = new ViceCityWorld(this.scene);
    this.effects = new CombatEffects(this.scene);
    this.sfx = new SoundFX();

    // Spawn local character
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

    this.clock = new THREE.Clock();
    this.elapsedSec = 0;
    this.lastSendTime = 0;
    this.lastHudEmit = 0;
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
    };

    this._onKeyDown = (e) => {
      if (!this.inputEnabled) return;
      this.keys.add(e.code);

      if (e.repeat) return;

      // Weapon switching (1: Fists, 2: Pistol, 3: SMG)
      if (e.code === 'Digit1') this.selectWeapon('fists');
      else if (e.code === 'Digit2') this.selectWeapon('pistol');
      else if (e.code === 'Digit3') this.selectWeapon('smg');
      else if (e.code === 'KeyR') this._startReload();
      else if (e.code === 'KeyF' || e.code === 'KeyE') this._toggleVehicle();
      else if (e.code === 'KeyH' && this.localState.vehicleId) this.sfx.playHorn();
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
      this.mouseDown = false;
    };

    this._onMouseDown = (e) => {
      if (e.button !== 0 || !this.inputEnabled || !this.pointerLocked) return;
      this.mouseDown = true;
      this._tryFire();
    };

    this._onMouseUp = (e) => {
      if (e.button === 0) this.mouseDown = false;
    };

    this._onWheel = (e) => {
      if (!this.inputEnabled || !this.pointerLocked || this.localState.vehicleId) return;
      const order = ['fists', 'pistol', 'smg'];
      const idx = order.indexOf(this.localState.weapon);
      const nextIdx = (idx + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
      this.selectWeapon(order[nextIdx]);
    };

    this._onMouseMove = (e) => {
      if (!this.pointerLocked || !this.inputEnabled) return;
      const sensitivity = 0.0022;
      this.camYaw -= e.movementX * sensitivity;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + e.movementY * sensitivity,
        -0.22,
        1.02
      );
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
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
  }

  requestPointerLock() {
    if (this.destroyed) return;
    if (document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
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
    }
  }

  setMuted(muted) {
    this.sfx.setMuted(muted);
  }

  setRadio(enabled) {
    this.sfx.setRadio(enabled);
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
    let bestDist = 4.4;
    for (const entry of this.vehicles.values()) {
      if (entry.meta.driverId) continue;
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
      this.vehicleToggleBusy = true;
      this.socket.emit('vehicle:exit', {}, (res) => {
        this.vehicleToggleBusy = false;
        if (res?.ok && res.player) {
          this.localState.vehicleId = null;
          this.localState.x = res.player.x;
          this.localState.y = 0;
          this.localState.z = res.player.z;
          this.localState.vy = 0;
          this.localState.onGround = true;
          this.localRig.group.visible = true;
          this.carState.id = null;
          this.carState.speed = 0;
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
        this.carState.z = res.vehicle.z;
        this.carState.yaw = res.vehicle.yaw;
        this.carState.speed = 0;
        this.carState.vx = 0;
        this.carState.vz = 0;
        this.carState.steer = 0;
        this.carState.drifting = false;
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

    // Face character toward camera aim direction
    const aimDir = new THREE.Vector3();
    this.camera.getWorldDirection(aimDir).normalize();
    this.localState.yaw = Math.atan2(aimDir.x, aimDir.z);
    this.localRig.group.rotation.y = this.localState.yaw;
    this.localRig.triggerAttack();

    // Raycast from camera through crosshair to find aim point (stopping on buildings)
    const camPos = this.camera.position.clone();
    const wallDist = this.collision.raycastBuildings(camPos, aimDir, stats.range + 6);

    // Check ray intersection against remote player capsules (center cylinder approx radius 0.65m, y: 0..1.95m)
    let hitTargetId = null;
    let bestHitT = wallDist;

    for (const [id, entry] of this.remotePlayers.entries()) {
      if (entry.meta.alive === false) continue;
      const px = entry.current.x;
      const py = entry.current.y + 1.05;
      const pz = entry.current.z;

      // Distance from player chest to aim ray
      const toPlayer = new THREE.Vector3(px - camPos.x, py - camPos.y, pz - camPos.z);
      const proj = toPlayer.dot(aimDir);
      if (proj < 0.4 || proj > bestHitT) continue;

      const closestPt = camPos.clone().addScaledVector(aimDir, proj);
      const horizErr = Math.hypot(closestPt.x - px, closestPt.z - pz);
      const vertErr = Math.abs(closestPt.y - py);
      const hitRadius = stats.id === 'fists' ? 1.1 : 0.72;
      const distFromShooter = Math.hypot(px - this.localState.x, pz - this.localState.z);

      if (horizErr <= hitRadius && vertErr <= 1.15 && distFromShooter <= stats.range) {
        bestHitT = proj;
        hitTargetId = id;
      }
    }

    const hitPoint = camPos.clone().addScaledVector(aimDir, Math.min(bestHitT, stats.range + 4));
    const muzzleOrigin = this.localRig.getMuzzleWorldPosition();

    // Immediate crisp local VFX + SFX + subtle weapon recoil pitch kick
    this.effects.spawnTracer(muzzleOrigin, hitPoint, stats.id);
    this.sfx.playShot(stats.id);
    if (stats.id !== 'fists') {
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch - (stats.id === 'pistol' ? 0.018 : 0.009),
        -0.22,
        1.02
      );
    }

    this.socket.emit(
      'combat:fire',
      {
        weapon: stats.id,
        origin: { x: muzzleOrigin.x, y: muzzleOrigin.y, z: muzzleOrigin.z },
        hitPoint: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
        targetId: hitTargetId,
      },
      (res) => {
        if (res?.ok && res.hit) {
          this.sfx.playHitmarker();
          this.onHitmarker?.(Boolean(res.killed));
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
    // Play distant gunshot sound if within 75m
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
  }

  handleLocalEliminated() {
    this.localState.alive = false;
    this.localState.vehicleId = null;
    this.carState.id = null;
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
    if (snapshot.room?.hostId) {
      this.hostId = snapshot.room.hostId;
    }

    // Sync Players
    const activeIds = new Set();
    for (const p of snapshot.players || []) {
      activeIds.add(p.id);
      if (p.id === this.selfId) {
        if (p.alive === false && this.localState.alive) {
          this.handleLocalEliminated();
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

      // Hide remote player body when seated inside a car or dead
      entry.rig.group.visible = p.alive !== false && !p.vehicleId;
    }

    for (const [id, entry] of this.remotePlayers.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.rig.group);
        entry.rig.dispose();
        this.remotePlayers.delete(id);
      }
    }

    // Sync Vehicles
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
          },
          meta: v,
        };
        this.vehicles.set(v.id, entry);
      } else {
        entry.meta = v;
        // Never overwrite our locally simulated car with delayed server echo
        if (v.id !== this.localState.vehicleId) {
          entry.target.x = v.x;
          entry.target.z = v.z;
          entry.target.yaw = v.yaw;
          entry.target.speed = v.speed || 0;
          entry.target.steer = v.steer || 0;
          entry.target.drifting = Boolean(v.drifting);
        }
      }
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

    // Auto-finish reload when timer expires
    if (this.reloadingUntil > 0 && performance.now() >= this.reloadingUntil) {
      const stats = WEAPON_STATS[this.localState.weapon];
      if (stats && stats.magSize > 0) this.ammo[stats.id] = stats.magSize;
      this.reloadingUntil = 0;
    }

    // Continuous full-auto firing for SMG when holding mouse button
    if (this.mouseDown && this.pointerLocked && this.inputEnabled) {
      const stats = WEAPON_STATS[this.localState.weapon];
      if (stats?.auto) this._tryFire();
    }

    let forward = 0;
    let right = 0;
    if (this.inputEnabled) {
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

    if (this.inputEnabled && this.keys.has('Space') && this.localState.onGround) {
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
  }

  _updateLocalDriving(dt) {
    const entry = this.vehicles.get(this.localState.vehicleId);
    if (!entry) return;

    let throttle = 0;
    let steerInput = 0;
    let handbrake = false;

    if (this.inputEnabled) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
      handbrake = this.keys.has('Space');
    }

    // Acceleration / braking / aerodynamic drag
    if (throttle > 0) {
      this.carState.speed += CAR_ACCEL * dt;
    } else if (throttle < 0) {
      const rate = this.carState.speed > 0 ? CAR_BRAKE : CAR_ACCEL * 0.7;
      this.carState.speed -= rate * dt;
    } else {
      const drag = CAR_DRAG * dt;
      if (Math.abs(this.carState.speed) <= drag) this.carState.speed = 0;
      else this.carState.speed -= Math.sign(this.carState.speed) * drag;
    }

    const drifting = handbrake && Math.abs(this.carState.speed) > 7.5;
    if (drifting) {
      this.carState.speed *= Math.max(0, 1 - 1.15 * dt);
    }

    this.carState.speed = THREE.MathUtils.clamp(this.carState.speed, CAR_MAX_REVERSE, CAR_MAX_SPEED);

    // Steering response scaled by speed
    const speedNorm = Math.min(1, Math.abs(this.carState.speed) / 8);
    const reverseSign = this.carState.speed >= 0 ? 1 : -1;
    const turnMult = drifting ? CAR_DRIFT_STEER_MULT : 1.0;
    this.carState.steer = THREE.MathUtils.lerp(this.carState.steer, steerInput, Math.min(1, dt * 11));
    this.carState.yaw += this.carState.steer * CAR_STEER_RATE * turnMult * speedNorm * reverseSign * dt;

    // Arcade drift velocity blending: tighter grip normally, fun lateral slide during handbrake drift
    const fwdX = Math.sin(this.carState.yaw);
    const fwdZ = Math.cos(this.carState.yaw);
    const desiredVx = fwdX * this.carState.speed;
    const desiredVz = fwdZ * this.carState.speed;
    const grip = drifting ? 2.4 : 9.5;
    const blend = 1 - Math.exp(-grip * dt);

    this.carState.vx = THREE.MathUtils.lerp(this.carState.vx, desiredVx, blend);
    this.carState.vz = THREE.MathUtils.lerp(this.carState.vz, desiredVz, blend);

    // Move & resolve building collisions
    let nextX = this.carState.x + this.carState.vx * dt;
    let nextZ = this.carState.z + this.carState.vz * dt;
    const res = this.collision.resolvePlayerCircle(nextX, nextZ, 1.85);
    nextX = res.x;
    nextZ = res.z;

    if (res.collided) {
      this.carState.speed *= 0.45;
      this.carState.vx *= 0.35;
      this.carState.vz *= 0.35;
    }

    // Soft car-to-car bumper collision
    for (const [otherId, other] of this.vehicles.entries()) {
      if (otherId === this.localState.vehicleId) continue;
      const dx = nextX - other.current.x;
      const dz = nextZ - other.current.z;
      const d = Math.hypot(dx, dz);
      const minSep = 3.2;
      if (d > 0.001 && d < minSep) {
        const push = minSep - d;
        nextX += (dx / d) * push;
        nextZ += (dz / d) * push;
        this.carState.speed *= 0.72;
      }
    }

    this.carState.x = nextX;
    this.carState.z = nextZ;
    this.carState.drifting = drifting;

    // Keep local player position attached to car
    this.localState.x = nextX;
    this.localState.y = 0;
    this.localState.z = nextZ;
    this.localState.yaw = this.carState.yaw;

    entry.current.x = nextX;
    entry.current.z = nextZ;
    entry.current.yaw = this.carState.yaw;
    entry.current.speed = this.carState.speed;
    entry.current.steer = this.carState.steer;
    entry.rig.group.position.set(nextX, 0, nextZ);
    entry.rig.group.rotation.y = this.carState.yaw;
    entry.rig.updateVisuals({
      speed: this.carState.speed,
      steer: this.carState.steer,
      drifting,
      occupied: true,
      dt,
    });

    // Gently auto-align chase camera behind car when moving forward
    if (Math.abs(this.carState.speed) > 3.5 && !this.mouseDown) {
      const targetCamYaw = this.carState.yaw + (this.carState.speed >= 0 ? Math.PI : 0);
      this.camYaw = lerpAngle(this.camYaw, targetCamYaw, Math.min(1, dt * 2.1));
    }

    // Spawn neon drift smoke puffs from rear tires when handbrake drifting
    this.driftSmokeTimer -= dt;
    if (drifting && Math.abs(this.carState.steer) > 0.15 && this.driftSmokeTimer <= 0) {
      this.driftSmokeTimer = 0.05;
      const rearX = nextX - fwdX * 1.45;
      const rearZ = nextZ - fwdZ * 1.45;
      const sideX = Math.cos(this.carState.yaw) * 0.9;
      const sideZ = -Math.sin(this.carState.yaw) * 0.9;
      this.effects.spawnDriftPuff(rearX + sideX, rearZ + sideZ, entry.meta.neon);
      this.effects.spawnDriftPuff(rearX - sideX, rearZ - sideZ, '#e2e8f0');
    }

    this.sfx.updateEngine(true, Math.abs(this.carState.speed), drifting);
  }

  _updateRemoteEntities(dt) {
    const alpha = 1 - Math.exp(-15 * dt);

    // Remote Players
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

    // Remote Vehicles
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
        occupied: Boolean(entry.meta.driverId),
        dt,
      });
    }
  }

  _updateCamera(dt) {
    const isDriving = Boolean(this.localState.vehicleId);
    const speedRatio = isDriving ? Math.min(1, Math.abs(this.carState.speed) / CAR_MAX_SPEED) : 0;
    const targetFov = isDriving ? 66 + speedRatio * 13 : 65;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
      this.camera.updateProjectionMatrix();
    }

    const targetDist = isDriving
      ? 7.2 + Math.min(2.4, Math.abs(this.carState.speed) * 0.065)
      : 5.2;
    this.camDistance = THREE.MathUtils.lerp(this.camDistance, targetDist, Math.min(1, dt * 6));

    const pivot = {
      x: this.localState.x,
      y: this.localState.y + (isDriving ? 1.85 : 1.65),
      z: this.localState.z,
    };

    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    const desired = {
      x: pivot.x + Math.sin(this.camYaw) * horizDist,
      y: pivot.y + Math.sin(this.camPitch) * this.camDistance + (isDriving ? 0.85 : 0.48),
      z: pivot.z + Math.cos(this.camYaw) * horizDist,
    };

    const safePos = this.collision.clampCameraPosition(pivot, desired);
    this.camera.position.set(safePos.x, safePos.y, safePos.z);
    this.camera.lookAt(pivot.x, pivot.y + (isDriving ? 0.25 : 0.15), pivot.z);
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
        color: entry.meta.color,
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

    this.onHudFrame?.({
      self: {
        x: this.localState.x,
        y: this.localState.y,
        z: this.localState.z,
        yaw: this.localState.yaw,
        camYaw: this.camYaw,
      },
      others,
      vehicles,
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
            kmh: Math.round(Math.abs(this.carState.speed) * 3.6),
            reverse: this.carState.speed < -0.5,
            drifting: this.carState.drifting,
          }
        : null,
    });
  }

  _loop = () => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this._loop);

    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsedSec += dt;
    const now = performance.now();

    if (this.localState.vehicleId) {
      this._updateLocalDriving(dt);
    } else {
      this._updateLocalOnFoot(dt);
    }

    this._updateRemoteEntities(dt);
    this._updateCamera(dt);
    this.world.update(this.elapsedSec);
    this.effects.update(dt);
    this._emitNetworkState(now);
    this._emitHudSnapshot(now);

    this.renderer.render(this.scene, this.camera);
  };

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    this.exitPointerLock();

    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('wheel', this._onWheel);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);

    this.sfx.dispose();
    this.effects.dispose();
    this.localRig.dispose();
    for (const entry of this.remotePlayers.values()) {
      entry.rig.dispose();
    }
    this.remotePlayers.clear();
    for (const entry of this.vehicles.values()) {
      entry.rig.dispose();
    }
    this.vehicles.clear();
    this.world.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
