import * as THREE from 'three';

const CAMERA_MODES = [
  {
    id: 0,
    name: 'Standard TPS',
    foot: {
      dist: 5.15,
      pivotY: 1.65,
      heightBoost: 0.48,
      lookYOffset: 0.16,
      shoulderX: 0.34,
      fov: 65,
    },
    drive: {
      dist: 7.2,
      speedDistGain: 2.6,
      pivotY: 1.85,
      heightBoost: 0.85,
      lookYOffset: 0.25,
      shoulderX: 0.0,
      fov: 66,
      speedFovGain: 13,
      nitroFovGain: 20,
    },
  },
  {
    id: 1,
    name: 'Close Aim',
    foot: {
      dist: 3.15,
      pivotY: 1.68,
      heightBoost: 0.24,
      lookYOffset: 0.12,
      shoulderX: 0.68,
      fov: 56,
    },
    drive: {
      dist: 5.25,
      speedDistGain: 1.65,
      pivotY: 1.66,
      heightBoost: 0.56,
      lookYOffset: 0.18,
      shoulderX: 0.0,
      fov: 62,
      speedFovGain: 11,
      nitroFovGain: 17,
    },
  },
  {
    id: 2,
    name: 'Cinematic Wide',
    foot: {
      dist: 7.45,
      pivotY: 1.82,
      heightBoost: 0.92,
      lookYOffset: 0.22,
      shoulderX: 0.0,
      fov: 72,
    },
    drive: {
      dist: 9.8,
      speedDistGain: 3.4,
      pivotY: 2.25,
      heightBoost: 1.45,
      lookYOffset: 0.3,
      shoulderX: 0.0,
      fov: 72,
      speedFovGain: 15,
      nitroFovGain: 22,
    },
  },
];

// Extra metres back and up for the bodies that would otherwise fill the screen, closer in for the bikes that got lost in it
const CHASE_ROOM = {
  bus: [4, 1.5], firetruck: [3.2, 1.3], boxtruck: [2.6, 1.6], trawler: [4, 2.6], limo: [2, 0.3],
  rhino: [2.6, 1.3], icecream: [1.8, 1.5], ambulance: [1.5, 0.8], camper: [1.2, 0.8], van: [1.2, 0.8],
  squalo: [1.6, 0.2], skimmer: [2.6, 0.6], dodo: [2.6, 0.6], rancher: [0.6, 0.4],
  pcj600: [-2.1, -0.4], chopper: [-1.9, -0.35], scooter: [-2.4, -0.45],
};
const NO_ROOM = [0, 0];

// Framerate-independent exponential smoothing helper
function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

// Critically-damped spring step for silky arcade-style chase distance & height transitions
function springStep(state, target, stiffness, damping, dt) {
  const force = (target - state.value) * stiffness;
  state.velocity += (force - state.velocity * damping) * dt;
  state.value += state.velocity * dt;
  return state.value;
}

export class CameraDirector {
  constructor(camera, collisionSystem) {
    this.camera = camera;
    this.collisionSystem = collisionSystem;

    this.modeIndex = 0;
    this.rearView = false;
    this._prevRearView = false;

    const initial = CAMERA_MODES[0].foot;
    this._distSpring = { value: initial.dist, velocity: 0 };
    this._pivotYSpring = { value: initial.pivotY, velocity: 0 };
    this._heightBoost = initial.heightBoost;
    this._lookYOffset = initial.lookYOffset;
    this._shoulderX = initial.shoulderX;
    this._currentFov = camera?.fov || initial.fov;
    this._safeDist = initial.dist;
    this._free = 1;
    this._leadX = 0;
    this._leadZ = 0;

    // Trauma-based smooth damped camera shake
    this._trauma = 0;
    this._shakeClock = 0;

    // Reusable scratch vectors/objects to keep 60 FPS GC-free
    this._basePivot = { x: 0, y: 0, z: 0 };
    this._shoulderTarget = { x: 0, y: 0, z: 0 };
    this._desired = { x: 0, y: 0, z: 0 };
    this._initialized = false;
  }

  getModeName() {
    return CAMERA_MODES[this.modeIndex].name;
  }

  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    return CAMERA_MODES[this.modeIndex].name;
  }

  setRearView(active) {
    this.rearView = Boolean(active);
  }

  addShake(intensity = 0.25) {
    if (!Number.isFinite(intensity) || intensity <= 0) return;
    this._trauma = Math.min(1.0, this._trauma + intensity);
  }

  update({
    dt = 1 / 60,
    targetPos,
    camYaw = 0,
    camPitch = 0.24,
    isDriving = false,
    isHelicopter = false,
    model = null,
    sniperZoom = false,
    speedAbs = 0,
    velX = 0,
    velZ = 0,
    maxSpeed = 47,
    nitroActive = false,
  }) {
    if (!this.camera || !targetPos) return;

    const stepDt = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0.0001, 0.05) : 1 / 60;
    const mode = CAMERA_MODES[this.modeIndex];
    const preset = isDriving ? mode.drive : mode.foot;

    const safeMaxSpeed = maxSpeed > 0 ? maxSpeed : 47;
    const absSpeed = Math.max(0, Math.abs(speedAbs || 0));
    const speedRatio = isDriving ? Math.min(1, absSpeed / safeMaxSpeed) : 0;
    const [back, up] = (isDriving && CHASE_ROOM[model]) || NO_ROOM;

    // 1. Dynamic FOV (ramps smoothly with speed + extra surge under Turbo Nitro / Aviation / 24° PSG-1 Sniper Scope!)
    const targetFov = sniperZoom && !isDriving
      ? 24
      : isDriving
        ? preset.fov + (isHelicopter ? 5 : 0) + speedRatio * (nitroActive ? preset.nitroFovGain : preset.speedFovGain)
        : preset.fov;

    // 2. Chase distance & pivot height targets (tight over-shoulder for Sniper Scope, wide clearance for Heron!)
    const targetDist = sniperZoom && !isDriving
      ? 1.45
      : isDriving
        ? preset.dist + back + (isHelicopter ? 4.6 : 0) + speedRatio * preset.speedDistGain + (nitroActive ? 0.45 : 0)
        : preset.dist;
    const targetPivotY = preset.pivotY + up + (isHelicopter ? 1.15 : 0);
    const targetHeightBoost = sniperZoom && !isDriving ? 0.08 : preset.heightBoost + (isHelicopter ? 1.35 : 0);
    const targetLookYOffset = preset.lookYOffset;
    const targetShoulderX = this.rearView ? 0 : preset.shoulderX;

    const rearViewFlipped = this.rearView !== this._prevRearView;
    this._prevRearView = this.rearView;

    if (!this._initialized) {
      this._initialized = true;
      this._distSpring.value = targetDist;
      this._distSpring.velocity = 0;
      this._pivotYSpring.value = targetPivotY;
      this._pivotYSpring.velocity = 0;
      this._heightBoost = targetHeightBoost;
      this._lookYOffset = targetLookYOffset;
      this._shoulderX = targetShoulderX;
      this._currentFov = targetFov;
      this._safeDist = targetDist;
    } else {
      // Critically damped springs (damping = 2 * sqrt(stiffness)) -> zero overshoot bounce
      springStep(this._distSpring, targetDist, 64, 16, stepDt);
      springStep(this._pivotYSpring, targetPivotY, 72, 17, stepDt);
      this._heightBoost = damp(this._heightBoost, targetHeightBoost, 9.5, stepDt);
      this._lookYOffset = damp(this._lookYOffset, targetLookYOffset, 10, stepDt);
      this._shoulderX = rearViewFlipped
        ? targetShoulderX
        : damp(this._shoulderX, targetShoulderX, 12, stepDt);
      this._currentFov = damp(this._currentFov, targetFov, nitroActive ? 8.5 : 6.5, stepDt);
    }

    if (Math.abs(this.camera.fov - this._currentFov) > 0.02) {
      this.camera.fov = this._currentFov;
      this.camera.updateProjectionMatrix();
    }

    // 3. Rear-view 180-degree flip (classic arcade look-behind while escaping SPD)
    const effectiveYaw = this.rearView ? camYaw + Math.PI : camYaw;
    const effectivePitch = this.rearView
      ? THREE.MathUtils.clamp(camPitch, -0.06, 0.48)
      : camPitch;

    const sinYaw = Math.sin(effectiveYaw);
    const cosYaw = Math.cos(effectiveYaw);
    // Camera right vector orthogonal to forward (-sinYaw, -cosYaw)
    const rightX = cosYaw;
    const rightZ = -sinYaw;

    // 4. Pivot with wall-safe over-the-shoulder offset
    const ty = targetPos.y ?? 0;
    this._basePivot.x = targetPos.x;
    this._basePivot.y = ty + this._pivotYSpring.value;
    this._basePivot.z = targetPos.z;

    let pivot = this._basePivot;
    if (Math.abs(this._shoulderX) > 0.005) {
      this._shoulderTarget.x = this._basePivot.x + rightX * this._shoulderX;
      this._shoulderTarget.y = this._basePivot.y;
      this._shoulderTarget.z = this._basePivot.z + rightZ * this._shoulderX;
      pivot = this.collisionSystem
        ? this.collisionSystem.clampCameraPosition(this._basePivot, this._shoulderTarget)
        : this._shoulderTarget;
    }

    // 5. Compute desired orbit position & clamp cleanly against buildings
    const chaseDist = Math.max(1.4, this._distSpring.value);
    const horizDist = Math.cos(effectivePitch) * chaseDist;
    this._desired.x = pivot.x + sinYaw * horizDist;
    this._desired.y = pivot.y + Math.sin(effectivePitch) * chaseDist + this._heightBoost;
    this._desired.z = pivot.z + cosYaw * horizDist;

    const clamped = this.collisionSystem
      ? this.collisionSystem.clampCameraPosition(pivot, this._desired)
      : this._desired;

    // Pull in immediately on building collision, ease smoothly back out when unobstructed
    let finalX = clamped.x;
    let finalY = clamped.y;
    let finalZ = clamped.z;
    if (isDriving) {
      // Backed against a wall the camera goes up and over at the same distance, not down into the car
      const rise = this._desired.y - pivot.y;
      const free = horizDist > 0.01 ? Math.min(1, Math.hypot(finalX - pivot.x, finalZ - pivot.z) / horizDist) : 1;
      this._free = rearViewFlipped || free < this._free ? free : damp(this._free, free, 5, stepDt);
      let up = rise;
      if (this._free < 0.999) {
        const back = horizDist * this._free;
        finalX = pivot.x + (this._desired.x - pivot.x) * this._free;
        finalZ = pivot.z + (this._desired.z - pivot.z) * this._free;
        up = Math.min(Math.sqrt(horizDist * horizDist + rise * rise - back * back), Math.max(back, 0.8) * 4.5);
        // (eased, so a building corner crossing the view is not a jump)
        this._up = damp(this._up ?? up, up, 14, stepDt);
        finalY = pivot.y + this._up;
      } else {
        this._up = up;
        finalY = pivot.y + rise;
      }
      this._safeDist = Math.hypot(finalX - pivot.x, finalY - pivot.y, finalZ - pivot.z);
    } else {
      this._free = 1;
      this._up = undefined;
      const dx = clamped.x - pivot.x;
      const dy = clamped.y - pivot.y;
      const dz = clamped.z - pivot.z;
      const clampedDist = Math.hypot(dx, dy, dz);

      if (rearViewFlipped || clampedDist < this._safeDist) {
        this._safeDist = clampedDist;
      } else {
        this._safeDist = damp(this._safeDist, clampedDist, 10, stepDt);
      }

      if (clampedDist > 0.0001 && this._safeDist < clampedDist) {
        const ratio = this._safeDist / clampedDist;
        finalX = pivot.x + dx * ratio;
        finalY = Math.max(0.45, pivot.y + dy * ratio);
        finalZ = pivot.z + dz * ratio;
      }
    }

    // 6. Smooth damped trauma shake + subtle high-speed nitro micro-rumble
    this._shakeClock += stepDt;
    if (this._trauma > 0) {
      this._trauma = Math.max(0, this._trauma - stepDt * 1.95);
    }

    const traumaSq = this._trauma * this._trauma;
    const nitroRumble = isDriving && nitroActive ? 0.032 * (0.45 + 0.55 * speedRatio) : 0;
    const shakeAmp = traumaSq * 0.24 + nitroRumble;

    let posShakeRight = 0;
    let posShakeUp = 0;
    let lookShakeRight = 0;
    let lookShakeUp = 0;

    if (shakeAmp > 0.0004) {
      const t = this._shakeClock;
      const n1 = Math.sin(t * 47.3) * 0.62 + Math.sin(t * 91.7 + 1.1) * 0.38;
      const n2 = Math.cos(t * 53.9 + 0.7) * 0.6 + Math.sin(t * 107.1 + 2.4) * 0.4;
      const n3 = Math.sin(t * 39.1 + 2.1) * 0.65 + Math.cos(t * 83.3) * 0.35;

      posShakeRight = n1 * shakeAmp * 0.7;
      posShakeUp = n2 * shakeAmp * 0.55;
      lookShakeRight = n3 * shakeAmp * 0.95;
      lookShakeUp = -n2 * shakeAmp * 0.75;
    }

    this.camera.position.set(
      finalX + rightX * posShakeRight,
      Math.max(0.45, finalY + posShakeUp),
      finalZ + rightZ * posShakeRight
    );

    // Look a little ahead of where the vehicle is going, so a bend opens up before you are in it
    const lead = isDriving && !this.rearView ? 0.085 : 0;
    this._leadX = damp(this._leadX, THREE.MathUtils.clamp(velX * lead, -3.5, 3.5), 3, stepDt);
    this._leadZ = damp(this._leadZ, THREE.MathUtils.clamp(velZ * lead, -3.5, 3.5), 3, stepDt);

    this.camera.lookAt(
      pivot.x + this._leadX + rightX * lookShakeRight,
      pivot.y + this._lookYOffset + lookShakeUp,
      pivot.z + this._leadZ + rightZ * lookShakeRight
    );
  }
}
