import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TRACER_POOL_SIZE = 24;
const FLASH_ORB_POOL_SIZE = 16;
const CASING_POOL_SIZE = 24;
const EXPLOSION_LIGHT_POOL_SIZE = 2;
const SPARK_POOL_SIZE = 128;
const SMOKE_POOL_SIZE = 48;
const FIRE_SMOKE_POOL_SIZE = 72;
const FLAME_POOL_SIZE = 64;
const SKID_POOL_SIZE = 96; // Ring buffer of 96 flat dark rubber asphalt quads
const FLOAT_TEXT_POOL_SIZE = 16;
const EXPLOSION_POOL_SIZE = 6;
const GEYSER_POOL_SIZE = 6;
const WATER_DROPLET_POOL_SIZE = 64;
const SWIM_RIPPLE_POOL_SIZE = 20;
const PED_IMPACT_POOL_SIZE = 48;
const WATER_BUBBLE_POOL_SIZE = 32;
const EXHAUST_POP_POOL_SIZE = 16;

const CASING_LIFE = 1.4;
const CASING_FLOOR = 0.03;
const EXPLOSION_LIGHT_DURATION = 0.52;
const EXPLOSION_SHOCKWAVE_DURATION = 0.42;
const SKID_HOLD_DURATION = 7.0; // Stays visible at 0.62 opacity for 7s
const SKID_FADE_DURATION = 3.0; // Smoothly fades to 0 over 3s
const SKID_Y = 0.068;
const GEYSER_DURATION = 6.0;
const SWIM_RIPPLE_DURATION = 0.85;
const SWIM_RIPPLE_Y = -0.15;

function normalizeColorHex(colorHex, fallback = '#ffd166') {
  if (typeof colorHex === 'number' && Number.isFinite(colorHex)) {
    return `#${(colorHex & 0xffffff).toString(16).padStart(6, '0')}`;
  }
  if (typeof colorHex === 'string' && colorHex.trim()) {
    return colorHex.trim();
  }
  return fallback;
}

function createSkidTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // Soft vertical alpha gradient (white RGB tinted by #111318 material color)
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.16, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.84, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  // Twin subtle rubber tread bands
  ctx.fillRect(6, 0, 22, 64);
  ctx.fillRect(36, 0, 22, 64);

  // Inner faint smear between treads
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fillRect(28, 6, 8, 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftPuffTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.48)');
  grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createImpactStarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, 64, 64);

  // Soft bright core glow
  const glow = ctx.createRadialGradient(32, 32, 1, 32, 32, 22);
  glow.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  glow.addColorStop(0.4, 'rgba(255, 240, 175, 0.72)');
  glow.addColorStop(1.0, 'rgba(255, 240, 175, 0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);

  // Crisp 4-point arcade impact star silhouette
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  const cx = 32;
  const cy = 32;
  const spikes = 4;
  const outerR = 29;
  const innerR = 7.5;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / spikes - Math.PI / 2;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintedTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d', { willReadFrequently: true }), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// A soft round dab; stops are [where, colour]
function dab(ctx, x, y, r, stops) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// Jagged tongues of flame around a white-hot middle
const createMuzzleTexture = () =>
  paintedTexture(128, (ctx) => {
    dab(ctx, 64, 64, 60, [[0, 'rgba(255,235,170,0.85)'], [0.45, 'rgba(255,150,40,0.3)'], [1, 'rgba(255,120,20,0)']]);
    for (const [spikes, long, short, color] of [[7, 62, 16, '#ffb13b'], [5, 40, 12, '#ffe27a'], [4, 24, 9, '#ffffff']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 ? short : long * (i % 4 ? 0.7 : 1);
        const a = (i * Math.PI) / spikes;
        ctx.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
      }
      ctx.fill();
    }
  });

// Clumps of dabs, so smoke and fire have ragged, rolling edges. White, to be tinted.
const createCloudTexture = (core, edge, firm = 0.65, shade = 0.22) =>
  paintedTexture(128, (ctx) => {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 36;
      const x = 64 + Math.cos(a) * d;
      const y = 64 + Math.sin(a) * d;
      dab(ctx, x, y, 14 + rnd() * 12, [[0, core], [firm, edge], [1, 'rgba(255,255,255,0)']]);
      // a darker underside gives each clump some body
      dab(ctx, x + 3, y + 7, 9, [[0, `rgba(120,110,120,${shade})`], [1, 'rgba(120,110,120,0)']]);
    }
  });

// A crisp drop with a bright rim, plus stray specks
const createSplashTexture = () =>
  paintedTexture(64, (ctx) => {
    dab(ctx, 30, 34, 20, [[0, 'rgba(255,255,255,0.45)'], [0.7, 'rgba(255,255,255,0.8)'], [0.85, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']]);
    dab(ctx, 24, 28, 7, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]);
    for (const [x, y, r] of [[52, 16, 6], [12, 12, 4], [50, 50, 5], [10, 48, 3], [34, 6, 3]]) {
      dab(ctx, x, y, r, [[0, '#ffffff'], [0.6, 'rgba(255,255,255,0.85)'], [1, 'rgba(255,255,255,0)']]);
    }
  });

// Falling ropes of water with gaps between them
const createStreakTexture = () => {
  const tex = paintedTexture(64, (ctx) => {
    ctx.fillStyle = 'rgba(190,235,255,0.35)';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 26; i++) {
      const x = (i * 23) % 62;
      const y = (i * 41) % 64;
      ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.95)' : 'rgba(120,200,240,0.8)';
      for (const oy of [-64, 0]) ctx.fillRect(x, y + oy, 2 + (i % 3), 14 + (i % 5) * 5);
      ctx.clearRect((x + 11) % 60, (y + 30) % 60, 3, 9);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
};

// Fully pooled GPU-light 60 FPS combat, explosion & Solmar sandbox VFX:
// neon tracers, muzzle flash stars, ejected casings, impact/bumper/wall sparks,
// cloud-textured explosions + additive ground flash discs (ZERO PointLights),
// vehicle fire & dark smoke, hydrant water geysers,
// drift smoke puffs, fading twin asphalt skid marks, and floating arcade popups.
export class CombatEffects {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'CombatEffects';
    this.scene.add(this.root);

    // Shared geometries & textures
    this.muzzleTex = createMuzzleTexture();
    this.smokeTex = createCloudTexture('rgba(255,255,255,0.75)', 'rgba(255,255,255,0.3)');
    this.fireTex = createCloudTexture('rgba(255,255,255,1)', 'rgba(255,225,170,0.95)', 0.84, 0.5);
    this.splashTex = createSplashTexture();
    this.streakTex = createStreakTexture();
    // A pointed sliver, thinner than a box and fewer triangles
    this.sparkGeo = new THREE.OctahedronGeometry(1, 0);
    this.sparkGeo.scale(0.032, 0.032, 0.22);
    this.casingGeo = new THREE.CylinderGeometry(0.013, 0.015, 0.055, 6);
    this.casingGeo.rotateZ(Math.PI / 2);
    this.puffTex = createSoftPuffTexture();
    this.impactStarTex = createImpactStarTexture();
    this.skidGeo = new THREE.PlaneGeometry(1, 1);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidTex = createSkidTexture();
    this._fireColorOrange = new THREE.Color(0xff5e00);
    this._fireColorYellow = new THREE.Color(0xffe047);
    this._tint = new THREE.Color();
    const ripple = new THREE.RingGeometry(0.44, 0.54, 24);
    const echo = new THREE.RingGeometry(0.29, 0.33, 24);
    this.swimRippleGeo = mergeGeometries([ripple, echo]);
    this.swimRippleGeo.rotateX(-Math.PI / 2);
    ripple.dispose();
    echo.dispose();
    this.waterBubbleGeo = new THREE.SphereGeometry(0.11, 8, 6);

    // Shared Explosion & Water Geyser geometries
    this.shockwaveGeo = new THREE.RingGeometry(0.91, 1.0, 32);
    this.shockwaveGeo.rotateX(-Math.PI / 2);
    this.explosionFlashDiscGeo = new THREE.CircleGeometry(1.0, 20);
    this.explosionFlashDiscGeo.rotateX(-Math.PI / 2);

    // Geyser column geometries with pivot at y = 0 (base on street)
    this.geyserOuterGeo = new THREE.CylinderGeometry(0.2, 0.36, 1.0, 10, 1, true);
    this.geyserOuterGeo.translate(0, 0.5, 0);
    this.geyserInnerGeo = new THREE.CylinderGeometry(0.08, 0.17, 1.0, 8, 1, true);
    this.geyserInnerGeo.translate(0, 0.5, 0);
    this.geyserRingGeo = new THREE.RingGeometry(0.18, 0.92, 16);
    this.geyserRingGeo.rotateX(-Math.PI / 2);

    this._initExplosionLights();
    this._initTracerPool();
    this._initFlashOrbPool();
    this._initSparkPool();
    this._initCasingPool();
    this._initSmokePool();
    this._initFireSmokePool();
    this._initFlamePool();
    this._initSkidPool();
    this._initFloatingTextPool();
    this._initExplosionPool();
    this._initWaterGeyserPool();
    this._initWaterDropletPool();
    this._initSwimRipplePool();
    this._initPedImpactPool();
    this._initWaterBubblePool();
    this._initExhaustPopPool();
  }

  _initExplosionLights() {
    // Zero-PointLight additive ground glow discs + bloom flash sprites for explosions
    this.explosionLights = [];
    this.explosionLightCursor = 0;

    for (let i = 0; i < EXPLOSION_LIGHT_POOL_SIZE; i++) {
      const discMat = new THREE.MeshBasicMaterial({
        map: this.puffTex,
        color: 0xff8c2b,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const disc = new THREE.Mesh(this.explosionFlashDiscGeo, discMat);
      disc.visible = false;
      this.root.add(disc);

      const haloMat = new THREE.SpriteMaterial({
        map: this.puffTex,
        color: 0xffb347,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.visible = false;
      this.root.add(halo);

      this.explosionLights.push({
        disc,
        discMat,
        halo,
        haloMat,
        active: false,
        life: 0,
        maxLife: EXPLOSION_LIGHT_DURATION,
      });
    }
  }

  _initTracerPool() {
    this.tracers = [];
    this.tracerCursor = 0;

    for (let i = 0; i < TRACER_POOL_SIZE; i++) {
      const positions = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      const posAttr = new THREE.BufferAttribute(positions, 3);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', posAttr);

      const mat = new THREE.LineBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.root.add(line);

      this.tracers.push({
        mesh: line,
        geo,
        posAttr,
        mat,
        active: false,
        life: 0,
        maxLife: 0.09,
      });
    }
  }

  _initFlashOrbPool() {
    this.flashes = [];
    this.flashCursor = 0;

    for (let i = 0; i < FLASH_ORB_POOL_SIZE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.muzzleTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Sprite(mat);
      mesh.visible = false;
      this.root.add(mesh);

      this.flashes.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 0.06,
      });
    }
  }

  _initSparkPool() {
    this.sparks = [];
    this.sparkCursor = 0;

    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);

      this.sparks.push({
        mesh,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 15,
        bounce: 0.35,
        baseScale: 1,
        life: 0,
        maxLife: 0.25,
      });
    }
  }

  _initCasingPool() {
    this.casingMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.5, emissive: 0x241a08 });
    // One draw for all of them, and none while nothing is flying
    this.casingMesh = new THREE.InstancedMesh(this.casingGeo, this.casingMat, CASING_POOL_SIZE);
    this.casingMesh.frustumCulled = false;
    this.casingMesh.visible = false;
    this.casings = [];
    this.casingCursor = 0;
    this._casingDummy = new THREE.Object3D();
    this._casingColor = new THREE.Color();
    this._casingDummy.scale.setScalar(0);
    this._casingDummy.updateMatrix();
    for (let i = 0; i < CASING_POOL_SIZE; i++) {
      this.casingMesh.setMatrixAt(i, this._casingDummy.matrix);
      this.casingMesh.setColorAt(i, this._casingColor.set(0xd9a93f));
      this.casings.push({ active: false, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, turn: 0, size: 1 });
    }
    this.root.add(this.casingMesh);
  }

  // Thrown out to the right of the line of fire, a little behind the muzzle
  _ejectCasing(origin, hitPoint, weaponId) {
    if (weaponId === 'rpg') return;
    const dx = hitPoint.x - origin.x;
    const dz = hitPoint.z - origin.z;
    const len = Math.hypot(dx, dz) || 1;
    const fx = dx / len;
    const fz = dz / len;
    const i = this.casingCursor;
    this.casingCursor = (i + 1) % CASING_POOL_SIZE;
    const k = this.casings[i];
    const back = weaponId === 'pistol' ? 0.18 : 0.42;
    const speed = 1.6 + Math.random();
    k.x = origin.x - fx * back;
    k.y = origin.y;
    k.z = origin.z - fz * back;
    k.vx = -fz * speed;
    k.vz = fx * speed;
    k.vy = 1.6 + Math.random() * 0.8;
    k.spin = Math.random() * Math.PI;
    k.turn = 14 + Math.random() * 10;
    k.size = weaponId === 'shotgun' ? 1.5 : weaponId === 'sniper' ? 1.25 : 1;
    k.life = CASING_LIFE;
    k.active = true;
    this.casingMesh.setColorAt(i, this._casingColor.set(weaponId === 'shotgun' ? 0xd8402e : 0xd9a93f));
    this.casingMesh.instanceColor.needsUpdate = true;
  }

  _updateCasings(dt) {
    let live = false;
    let changed = false;
    const d = this._casingDummy;
    for (let i = 0; i < CASING_POOL_SIZE; i++) {
      const k = this.casings[i];
      if (!k.active) continue;
      changed = true;
      k.life -= dt;
      if (k.life <= 0) {
        k.active = false;
        d.scale.setScalar(0);
      } else {
        live = true;
        k.vy -= 12 * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.z += k.vz * dt;
        k.spin += k.turn * dt;
        if (k.y < CASING_FLOOR) {
          k.y = CASING_FLOOR;
          k.vy = k.vy < -0.8 ? -k.vy * 0.35 : 0;
          k.vx *= 0.6;
          k.vz *= 0.6;
          k.turn *= 0.5;
        }
        d.position.set(k.x, k.y, k.z);
        d.rotation.set(0, k.spin * 0.6, k.vy ? k.spin : 0);
        d.scale.setScalar(k.size);
      }
      d.updateMatrix();
      this.casingMesh.setMatrixAt(i, d.matrix);
    }
    if (changed) this.casingMesh.instanceMatrix.needsUpdate = true;
    this.casingMesh.visible = live;
  }

  _initSmokePool() {
    this.smokes = [];
    this.smokeCursor = 0;

    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.root.add(sprite);

      this.smokes.push({
        mesh: sprite,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        startOpacity: 0.42,
        life: 0,
        maxLife: 0.36,
      });
    }
  }

  _initFireSmokePool() {
    this.fireSmokes = [];
    this.fireSmokeCursor = 0;

    for (let i = 0; i < FIRE_SMOKE_POOL_SIZE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: 0x334155,
        transparent: true,
        opacity: 0,
        blending: THREE.NormalBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.root.add(sprite);

      this.fireSmokes.push({
        mesh: sprite,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        startScale: 0.7,
        endScale: 2.4,
        startOpacity: 0.72,
        life: 0,
        maxLife: 1.15,
      });
    }
  }

  _initFlamePool() {
    this.flames = [];
    this.flameCursor = 0;

    for (let i = 0; i < FLAME_POOL_SIZE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.fireTex,
        color: 0xff6b00,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 1; // flames lick out in front of the smoke
      this.root.add(sprite);

      this.flames.push({
        mesh: sprite,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        baseScale: 0.9,
        phase: 0,
        isFirePuff: false,
        life: 0,
        maxLife: 0.55,
      });
    }
  }

  _initSkidPool() {
    this.skids = [];
    this.skidCursor = 0;

    for (let i = 0; i < SKID_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.skidTex,
        color: 0x111318,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(this.skidGeo, mat);
      mesh.visible = false;
      mesh.position.y = SKID_Y;
      this.root.add(mesh);

      this.skids.push({
        mesh,
        mat,
        active: false,
        age: 0,
        holdTime: SKID_HOLD_DURATION,
        fadeTime: SKID_FADE_DURATION,
      });
    }
  }

  _initFloatingTextPool() {
    this.floatingTexts = [];
    this.floatingTextCursor = 0;

    for (let i = 0; i < FLOAT_TEXT_POOL_SIZE; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;

      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 25;
      this.root.add(sprite);

      this.floatingTexts.push({
        sprite,
        canvas,
        ctx,
        tex,
        mat,
        active: false,
        vy: 1.9,
        baseScaleX: 2.3,
        baseScaleY: 0.86,
        life: 0,
        maxLife: 1.05,
      });
    }
  }

  _initExplosionPool() {
    this.explosions = [];
    this.explosionCursor = 0;

    const lobeColors = [0xff7b00, 0xff3b1f, 0xffb300];
    const lobeDirs = [
      { x: 0.55, y: 0.72, z: 0.35 },
      { x: -0.58, y: 0.65, z: 0.42 },
      { x: 0.08, y: 0.92, z: -0.56 },
    ];

    for (let i = 0; i < EXPLOSION_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const coreMat = new THREE.SpriteMaterial({
        map: this.muzzleTex,
        color: 0xfff8c4,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const core = new THREE.Sprite(coreMat);
      core.renderOrder = 2;
      group.add(core);

      const lobes = [];
      for (let j = 0; j < 3; j++) {
        const mat = new THREE.SpriteMaterial({
          map: this.fireTex,
          color: lobeColors[j],
          rotation: j * 2.1,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          // the first cloud is the glowing heart of the fireball
          blending: j === 0 ? THREE.AdditiveBlending : THREE.NormalBlending,
        });
        const mesh = new THREE.Sprite(mat);
        mesh.renderOrder = 1; // the fire shows in front of its own black smoke
        group.add(mesh);
        lobes.push({ mesh, mat, dir: lobeDirs[j] });
      }

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xff9f1c,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(this.shockwaveGeo, ringMat);
      ring.position.y = 0.14;
      group.add(ring);

      this.root.add(group);
      this.explosions.push({
        group,
        core,
        coreMat,
        lobes,
        ring,
        ringMat,
        active: false,
        scale: 1,
        life: 0,
        maxLife: 0.88,
        ringLife: 0,
        ringMaxLife: EXPLOSION_SHOCKWAVE_DURATION,
      });
    }
  }

  _initWaterGeyserPool() {
    this.geysers = [];
    this.geyserCursor = 0;

    for (let i = 0; i < GEYSER_POOL_SIZE; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const outerMat = new THREE.MeshBasicMaterial({
        map: this.streakTex,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const outer = new THREE.Mesh(this.geyserOuterGeo, outerMat);
      group.add(outer);

      const innerMat = new THREE.MeshBasicMaterial({
        map: this.streakTex,
        color: 0xf0f9ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const inner = new THREE.Mesh(this.geyserInnerGeo, innerMat);
      group.add(inner);

      // ragged foam where the water comes down
      const ringMat = new THREE.MeshBasicMaterial({
        map: this.smokeTex,
        color: 0xdff4ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(this.geyserRingGeo, ringMat);
      ring.position.y = 0.08;
      group.add(ring);

      const crownMat = new THREE.SpriteMaterial({
        map: this.splashTex,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const crown = new THREE.Sprite(crownMat);
      group.add(crown);

      this.root.add(group);
      this.geysers.push({
        group,
        outer,
        outerMat,
        inner,
        innerMat,
        ring,
        ringMat,
        crown,
        crownMat,
        x: 0,
        z: 0,
        active: false,
        life: 0,
        maxLife: GEYSER_DURATION,
        sprayAccum: 0,
        phase: 0,
      });
    }
  }

  _initWaterDropletPool() {
    this.waterDroplets = [];
    this.waterDropletCursor = 0;

    for (let i = 0; i < WATER_DROPLET_POOL_SIZE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.splashTex,
        color: 0x67e8f9,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.root.add(sprite);

      this.waterDroplets.push({
        mesh: sprite,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        baseScale: 0.45,
        life: 0,
        maxLife: 0.72,
      });
    }
  }

  _initSwimRipplePool() {
    this.swimRipples = [];
    this.swimRippleCursor = 0;

    for (let i = 0; i < SWIM_RIPPLE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xe0f9ff : 0x38e8ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.swimRippleGeo, mat);
      mesh.visible = false;
      mesh.position.y = SWIM_RIPPLE_Y;
      this.root.add(mesh);

      this.swimRipples.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: SWIM_RIPPLE_DURATION,
      });
    }
  }

  _initPedImpactPool() {
    this.pedImpacts = [];
    this.pedImpactCursor = 0;

    for (let i = 0; i < PED_IMPACT_POOL_SIZE; i++) {
      const isStar = i % 2 === 0;
      const mat = new THREE.SpriteMaterial({
        map: isStar ? this.impactStarTex : this.puffTex,
        color: isStar ? 0xffe066 : 0xf5e6d3,
        transparent: true,
        opacity: 0,
        blending: isStar ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.root.add(sprite);

      this.pedImpacts.push({
        mesh: sprite,
        mat,
        isStar,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 4.5,
        startScale: 0.36,
        endScale: 0.78,
        startOpacity: 0.9,
        life: 0,
        maxLife: 0.32,
      });
    }
  }

  _initWaterBubblePool() {
    this.waterBubbles = [];
    this.waterBubbleCursor = 0;

    const bubblePalette = [0x99f6e4, 0x67e8f9, 0xe0f9ff];
    for (let i = 0; i < WATER_BUBBLE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: bubblePalette[i % bubblePalette.length],
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.waterBubbleGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);

      this.waterBubbles.push({
        mesh,
        mat,
        active: false,
        baseX: 0,
        baseZ: 0,
        vy: 1.5,
        wobblePhase: 0,
        wobbleAmp: 0.08,
        baseScale: 0.8,
        life: 0,
        maxLife: 1.1,
      });
    }
  }

  _initExhaustPopPool() {
    this.exhaustPops = [];
    this.exhaustPopCursor = 0;

    for (let i = 0; i < EXHAUST_POP_POOL_SIZE; i++) {
      const outerMat = new THREE.SpriteMaterial({
        map: this.puffTex,
        color: 0xff7b00,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outer = new THREE.Sprite(outerMat);
      outer.visible = false;
      this.root.add(outer);

      const innerMat = new THREE.SpriteMaterial({
        map: this.puffTex,
        color: 0x00f0ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const inner = new THREE.Sprite(innerMat);
      inner.visible = false;
      this.root.add(inner);

      this.exhaustPops.push({
        outer,
        outerMat,
        inner,
        innerMat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.15,
      });
    }
  }

  _flash(origin, weaponId) {
    const slot = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % FLASH_ORB_POOL_SIZE;
    slot.mesh.position.set(origin.x, origin.y, origin.z);
    slot.size = weaponId === 'shotgun' || weaponId === 'rpg' ? 1.35 : weaponId === 'pistol' ? 0.75 : 0.95;
    slot.mesh.scale.setScalar(slot.size);
    slot.mat.color.setHex(weaponId === 'smg' ? 0xbff6ff : 0xffffff);
    slot.mat.rotation = Math.random() * Math.PI * 2;
    slot.mat.opacity = 1;
    slot.mesh.visible = true;
    slot.life = 0.07;
    slot.maxLife = 0.07;
    slot.active = true;
  }

  _triggerExplosionLight(x, y, z, scale = 1) {
    const slot = this.explosionLights[this.explosionLightCursor];
    this.explosionLightCursor = (this.explosionLightCursor + 1) % EXPLOSION_LIGHT_POOL_SIZE;
    const sc = Number.isFinite(scale) && scale > 0 ? scale : 1;

    slot.discMat.color.setHex(0xff8c2b);
    slot.discMat.opacity = 0.88;
    slot.disc.position.set(x, 0.11, z);
    slot.disc.scale.setScalar(4.0 * sc);
    slot.disc.visible = true;

    slot.haloMat.color.setHex(0xffc966);
    slot.haloMat.opacity = 0.95;
    slot.halo.position.set(x, y + 1.4 * sc, z);
    slot.halo.scale.set(5.5 * sc, 5.5 * sc, 1);
    slot.halo.visible = true;

    slot.scale = sc;
    slot.life = EXPLOSION_LIGHT_DURATION;
    slot.maxLife = EXPLOSION_LIGHT_DURATION;
    slot.active = true;
  }

  _spawnSparkInternal(x, y, z, vx, vy, vz, colorHex, life, gravity, bounce, scale) {
    const slot = this.sparks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % SPARK_POOL_SIZE;

    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.set(scale, scale, scale * 1.45);
    slot.mesh.visible = true;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 1;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.gravity = gravity;
    slot.bounce = bounce;
    slot.baseScale = scale;
    slot.life = life;
    slot.maxLife = life;
    slot.active = true;
  }

  _spawnFireSmokeSprite(x, y, z, vx, vy, vz, colorHex, startScale, endScale, startOpacity, maxLife) {
    const slot = this.fireSmokes[this.fireSmokeCursor];
    this.fireSmokeCursor = (this.fireSmokeCursor + 1) % FIRE_SMOKE_POOL_SIZE;

    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.set(startScale, startScale, 1);
    slot.mat.color.setHex(colorHex);
    slot.mat.rotation = Math.random() * Math.PI * 2;
    slot.mat.opacity = startOpacity;
    slot.mesh.visible = true;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.startOpacity = startOpacity;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.active = true;
  }

  _spawnFlameSprite(x, y, z, vx, vy, vz, colorHex, baseScale, maxLife) {
    const slot = this.flames[this.flameCursor];
    this.flameCursor = (this.flameCursor + 1) % FLAME_POOL_SIZE;

    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.set(baseScale, baseScale * 1.2, 1);
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.92;
    slot.mesh.visible = true;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.baseScale = baseScale;
    slot.phase = Math.random() * Math.PI * 2;
    slot.isFirePuff = false;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.active = true;
  }

  _spawnWaterDroplet(x, y, z, vx, vy, vz, isWhite, scale, maxLife) {
    const slot = this.waterDroplets[this.waterDropletCursor];
    this.waterDropletCursor = (this.waterDropletCursor + 1) % WATER_DROPLET_POOL_SIZE;

    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.set(scale, scale, 1);
    slot.mat.color.setHex(isWhite ? 0xf0f9ff : 0x38bdf8);
    slot.mat.opacity = 0.85;
    slot.mesh.visible = true;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.baseScale = scale;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.active = true;
  }

  _spawnSkidPlane(x, z, yaw, width = 0.28, length = 1.35, holdTime = SKID_HOLD_DURATION, fadeTime = SKID_FADE_DURATION) {
    const slot = this.skids[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % SKID_POOL_SIZE;

    slot.mesh.position.set(x, SKID_Y, z);
    slot.mesh.rotation.set(0, yaw, 0);
    slot.mesh.scale.set(width, 1, length);
    slot.mat.opacity = 0.62;
    slot.mesh.visible = true;
    slot.age = 0;
    slot.holdTime = holdTime;
    slot.fadeTime = fadeTime;
    slot.active = true;
  }

  // =========================================================================
  // EXISTING + COMPATIBLE PUBLIC METHODS
  // =========================================================================

  spawnTracer(origin, hitPoint, weaponId) {
    if (weaponId === 'fists' || !origin || !hitPoint) return;

    const isSmg = weaponId === 'smg';
    const tracerColor = isSmg ? 0x00f0ff : 0xffd166;

    // 1. Pooled glowing tracer line
    const tSlot = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % TRACER_POOL_SIZE;
    const arr = tSlot.posAttr.array;
    arr[0] = origin.x;
    arr[1] = origin.y;
    arr[2] = origin.z;
    arr[3] = hitPoint.x;
    arr[4] = hitPoint.y;
    arr[5] = hitPoint.z;
    tSlot.posAttr.needsUpdate = true;
    tSlot.mat.color.setHex(tracerColor);
    tSlot.mat.opacity = 0.95;
    tSlot.mesh.visible = true;
    tSlot.life = 0.09;
    tSlot.maxLife = 0.09;
    tSlot.active = true;

    // 2. Muzzle flash at the barrel, 3. the spent case
    this._flash(origin, weaponId);
    this._ejectCasing(origin, hitPoint, weaponId);

    // 4. Pooled impact sparks at hitPoint
    for (let i = 0; i < 4; i++) {
      this._spawnSparkInternal(
        hitPoint.x,
        hitPoint.y,
        hitPoint.z,
        (Math.random() - 0.5) * 6,
        1.5 + Math.random() * 4,
        (Math.random() - 0.5) * 6,
        i % 2 === 0 ? 0xff2a85 : 0xffd166,
        0.24,
        14,
        0.25,
        0.95
      );
    }
  }

  spawnShot(origin, hitPoint, weaponId) {
    this.spawnTracer(origin, hitPoint, weaponId);
  }

  spawnMuzzleFlash(origin, weaponId) {
    if (!origin) return;
    this._flash(origin, weaponId);
  }

  spawnImpact(x, y = 0.9, z = 0) {
    if (x && typeof x === 'object') {
      this.spawnSparks(x.x, Number.isFinite(x.y) ? x.y : 0.9, x.z);
      return;
    }
    this.spawnSparks(x, y, z);
  }

  spawnDriftPuff(x, z, neonHex = '#ff2a85', size = 1, alpha = 0.8, tint = 0.3) {
    const slot = this.smokes[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % SMOKE_POOL_SIZE;

    // a big cloud starts higher, or the ground cuts half of it off
    slot.mesh.position.set(x, 0.2 + Math.max(0, size - 1) * 0.35, z);
    slot.mesh.scale.set(0.48, 0.48, 1);
    // Smoke only takes a tint of the colour, dust all but keeps it
    slot.mat.color.set(0xe8e4ee).lerp(this._tint.set(neonHex), tint);
    slot.mat.rotation = Math.random() * Math.PI * 2;
    slot.mat.opacity = alpha;
    slot.size = size;
    slot.mesh.visible = true;
    slot.vx = (Math.random() - 0.5) * 1.1;
    slot.vy = 0.42 + Math.random() * 0.35;
    slot.vz = (Math.random() - 0.5) * 1.1;
    slot.startOpacity = alpha;
    // A bigger cloud hangs longer
    slot.life = 0.5 * Math.max(1, size * 0.65);
    slot.maxLife = slot.life;
    slot.active = true;
  }

  spawnDriftSmoke(x, z, neonHex = '#ff2a85') {
    this.spawnDriftPuff(x, z, neonHex);
  }

  spawnSkidmark(x, z, yaw = 0, width = 0.28) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const w = Number.isFinite(width) && width > 0 ? width : 0.28;
    this._spawnSkidPlane(x, z, yaw, w, 1.35, SKID_HOLD_DURATION, SKID_FADE_DURATION);
  }

  spawnSkidMark(x, z, yaw = 0, width = 0.36) {
    this.spawnSkidmark(x, z, yaw, width);
  }

  spawnWallSparks(x, y = 0.65, z = 0) {
    const sy = Number.isFinite(y) ? y : 0.65;
    const palette = [0xff7b00, 0xffaa22, 0xfff0a8, 0x00f0ff, 0x7ef9ff];
    const count = 14;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const horiz = 3.2 + Math.random() * 7.8;
      const vx = Math.cos(angle) * horiz;
      const vz = Math.sin(angle) * horiz;
      const vy = 2.4 + Math.random() * 6.2;
      // Predominantly hot metallic orange/gold with crisp neon cyan glints
      const color = i % 4 === 0 ? palette[3 + (i % 2)] : palette[i % 3];
      const life = 0.26 + Math.random() * 0.2;
      const scale = 0.75 + Math.random() * 0.65;

      this._spawnSparkInternal(x, sy, z, vx, vy, vz, color, life, 18, 0.44, scale);
    }
  }

  spawnFloatingText(x, y, z, text, colorHex = '#ffd166') {
    const label = String(text ?? '').trim();
    if (!label) return;

    const slot = this.floatingTexts[this.floatingTextCursor];
    this.floatingTextCursor = (this.floatingTextCursor + 1) % FLOAT_TEXT_POOL_SIZE;

    const cssColor = normalizeColorHex(colorHex, '#ffd166');
    const { ctx, canvas } = slot;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Auto-fit bold arcade typography for short numbers ("-25") or callouts ("HEADSHOT", "+$250")
    const fontSize = label.length > 9 ? 34 : label.length > 6 ? 40 : 48;
    ctx.font = `900 italic ${fontSize}px Orbitron, Impact, "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    // Crisp dark rim for readability over bright Miami bloom
    ctx.shadowColor = 'rgba(10, 4, 22, 0.95)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.lineWidth = 8;
    const maxTextW = canvas.width - 28;
    ctx.strokeStyle = '#120824';
    ctx.strokeText(label, canvas.width * 0.5, canvas.height * 0.52, maxTextW);

    // Bright neon fill
    ctx.shadowColor = cssColor;
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = cssColor;
    ctx.fillText(label, canvas.width * 0.5, canvas.height * 0.52, maxTextW);

    // Subtle white inner specular highlight
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillText(label, canvas.width * 0.5, canvas.height * 0.5, maxTextW);

    slot.tex.needsUpdate = true;

    const jitterX = (Math.random() - 0.5) * 0.45;
    const jitterZ = (Math.random() - 0.5) * 0.45;
    slot.sprite.position.set(x + jitterX, y, z + jitterZ);

    const widthFactor = label.length > 6 ? 2.8 : 2.2;
    slot.baseScaleX = widthFactor;
    slot.baseScaleY = widthFactor * (canvas.height / canvas.width);
    slot.sprite.scale.set(slot.baseScaleX * 0.65, slot.baseScaleY * 0.65, 1);
    slot.mat.opacity = 1;
    slot.sprite.visible = true;
    slot.vy = 2.05;
    slot.life = 1.05;
    slot.maxLife = 1.05;
    slot.active = true;
  }

  // =========================================================================
  // NEW 60 FPS SOLMAR ARCADE MAYHEM VFX METHODS
  // =========================================================================

  spawnExplosion(x, y = 0.9, z = 0, scale = 1) {
    const sy = Number.isFinite(y) ? y : 0.9;
    const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;

    // 1. Multi-layered 3D fireball + fast-expanding golden-orange ground shockwave ring (0.42s)
    const slot = this.explosions[this.explosionCursor];
    this.explosionCursor = (this.explosionCursor + 1) % EXPLOSION_POOL_SIZE;

    slot.group.position.set(x, Math.max(0.2, sy), z);
    slot.group.rotation.y = Math.random() * Math.PI * 2;
    slot.group.visible = true;
    slot.scale = safeScale;
    slot.core.scale.setScalar(safeScale);
    slot.coreMat.opacity = 1.0;

    for (let i = 0; i < slot.lobes.length; i++) {
      const lobe = slot.lobes[i];
      lobe.mesh.position.set(0, 0, 0);
      lobe.mesh.scale.setScalar(1.5 * safeScale);
      lobe.mat.opacity = 0.95;
    }

    slot.ring.position.y = Math.max(0.14 - sy, -sy + 0.14);
    slot.ring.scale.setScalar(0.8 * safeScale);
    slot.ringMat.color.setHex(0xff9f1c);
    slot.ringMat.opacity = 0.98;
    slot.ring.visible = true;

    slot.life = slot.maxLife;
    slot.ringLife = EXPLOSION_SHOCKWAVE_DURATION;
    slot.ringMaxLife = EXPLOSION_SHOCKWAVE_DURATION;
    slot.active = true;

    // 2. Brief intense orange additive ground flash disc + halo sprite (zero PointLights)
    this._triggerExplosionLight(x, sy, z, safeScale);

    // 3. Rising dark charcoal smoke plumes
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
      const spread = (0.8 + Math.random() * 1.4) * safeScale;
      this._spawnFireSmokeSprite(
        x + Math.cos(ang) * spread * 0.55,
        sy + 0.4 + Math.random() * 0.8,
        z + Math.sin(ang) * spread * 0.55,
        Math.cos(ang) * (1.2 + Math.random() * 1.4),
        2.8 + Math.random() * 2.2,
        Math.sin(ang) * (1.2 + Math.random() * 1.4),
        i % 2 === 0 ? 0x1c1917 : 0x334155,
        (1.25 + Math.random() * 0.45) * safeScale,
        (3.8 + Math.random() * 1.2) * safeScale,
        0.78,
        1.35 + Math.random() * 0.5
      );
    }

    // 4. Flying hot embers & sparks
    const emberColors = [0xfff8c4, 0xffd166, 0xff7b00, 0xff3b1f];
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      const horiz = (4.5 + Math.random() * 10.5) * Math.sqrt(safeScale);
      const vy = (4.2 + Math.random() * 9.0) * Math.sqrt(safeScale);
      this._spawnSparkInternal(
        x + (Math.random() - 0.5) * 0.8 * safeScale,
        sy + 0.3 + Math.random() * 0.6,
        z + (Math.random() - 0.5) * 0.8 * safeScale,
        Math.cos(ang) * horiz,
        vy,
        Math.sin(ang) * horiz,
        emberColors[i % emberColors.length],
        0.48 + Math.random() * 0.38,
        17,
        0.42,
        (1.15 + Math.random() * 0.65) * Math.min(1.8, safeScale)
      );
    }
  }

  spawnFireSmoke(x, y = 1.1, z = 0, burning = false) {
    const sy = Number.isFinite(y) ? y : 1.1;

    // Soft rising gray/charcoal smoke sprite
    this._spawnFireSmokeSprite(
      x + (Math.random() - 0.5) * 0.55,
      sy + (Math.random() - 0.5) * 0.2,
      z + (Math.random() - 0.5) * 0.55,
      (Math.random() - 0.5) * 0.9,
      1.85 + Math.random() * 1.2,
      (Math.random() - 0.5) * 0.9,
      burning ? 0x1f2937 : 0x64748b,
      0.58 + Math.random() * 0.25,
      2.15 + Math.random() * 0.65,
      burning ? 0.68 : 0.48,
      0.95 + Math.random() * 0.35
    );

    // Flickering bright orange/gold flames when burning
    if (burning) {
      const count = 2;
      for (let i = 0; i < count; i++) {
        this._spawnFlameSprite(
          x + (Math.random() - 0.5) * 0.65,
          sy - 0.1 + Math.random() * 0.35,
          z + (Math.random() - 0.5) * 0.65,
          (Math.random() - 0.5) * 0.6,
          1.6 + Math.random() * 1.3,
          (Math.random() - 0.5) * 0.6,
          i === 0 ? 0xff5500 : 0xffbe0b,
          0.85 + Math.random() * 0.45,
          0.32 + Math.random() * 0.16
        );
      }
    }
  }

  spawnSparks(x, y = 0.65, z = 0, count = 8) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const sy = Number.isFinite(y) ? y : 0.65;
    const n = Math.max(1, Math.min(32, Math.floor(Number(count) || 8)));
    const palette = [0xffd84d, 0xff8c1a, 0xffe680, 0xffa62b];

    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const horiz = 3.6 + Math.random() * 6.8;
      const vy = 2.6 + Math.random() * 5.0;
      this._spawnSparkInternal(
        x + (Math.random() - 0.5) * 0.22,
        sy,
        z + (Math.random() - 0.5) * 0.22,
        Math.cos(angle) * horiz,
        vy,
        Math.sin(angle) * horiz,
        palette[i % palette.length],
        0.34 + Math.random() * 0.08,
        18,
        0.45,
        0.85 + Math.random() * 0.45
      );
    }
  }

  spawnFirePuff(x, y = 0.95, z = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const sy = Number.isFinite(y) ? y : 0.95;
    const slot = this.flames[this.flameCursor];
    this.flameCursor = (this.flameCursor + 1) % FLAME_POOL_SIZE;

    const baseScale = 0.88 + Math.random() * 0.32;
    slot.mesh.position.set(
      x + (Math.random() - 0.5) * 0.42,
      sy + (Math.random() - 0.5) * 0.14,
      z + (Math.random() - 0.5) * 0.42
    );
    slot.mesh.scale.set(baseScale * 0.52, baseScale * 0.62, 1);
    slot.mat.color.copy(this._fireColorOrange);
    slot.mat.opacity = 0.92;
    slot.mesh.visible = true;
    slot.vx = (Math.random() - 0.5) * 0.55;
    slot.vy = 2.6 + (Math.random() - 0.5) * 0.35;
    slot.vz = (Math.random() - 0.5) * 0.55;
    slot.baseScale = baseScale;
    slot.phase = Math.random() * Math.PI * 2;
    slot.isFirePuff = true;
    slot.life = 0.55;
    slot.maxLife = 0.55;
    slot.active = true;
  }

  spawnWaterGeyser(x, z) {
    const slot = this.geysers[this.geyserCursor];
    this.geyserCursor = (this.geyserCursor + 1) % GEYSER_POOL_SIZE;

    slot.x = x;
    slot.z = z;
    slot.group.position.set(x, 0, z);
    slot.group.visible = true;
    slot.outer.scale.set(1, 0.2, 1);
    slot.inner.scale.set(1, 0.2, 1);
    slot.outerMat.opacity = 0.65;
    slot.innerMat.opacity = 0.85;
    slot.ring.scale.setScalar(0.5);
    slot.ringMat.opacity = 0.72;
    slot.crown.position.set(0, 0.4, 0);
    slot.crown.scale.set(1.2, 1.2, 1);
    slot.crownMat.opacity = 0.85;
    slot.life = GEYSER_DURATION;
    slot.maxLife = GEYSER_DURATION;
    slot.sprayAccum = 0;
    slot.phase = Math.random() * Math.PI * 2;
    slot.active = true;

    // Immediate opening burst of turquoise/white hydrant spray
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 1.6 + Math.random() * 2.4;
      this._spawnWaterDroplet(
        x,
        1.2 + Math.random() * 2.5,
        z,
        Math.cos(ang) * spd,
        5.5 + Math.random() * 3.8,
        Math.sin(ang) * spd,
        i % 2 === 0,
        0.42 + Math.random() * 0.28,
        0.65 + Math.random() * 0.25
      );
    }
  }

  spawnTireSkid(x, z, yaw = 0) {
    // Twin left & right rear tire marks (7s hold + 3s smooth fade in 96-quad ring buffer)
    const trackHalf = 0.78;
    const sideX = Math.cos(yaw) * trackHalf;
    const sideZ = -Math.sin(yaw) * trackHalf;
    this.spawnSkidmark(x + sideX, z + sideZ, yaw, 0.26);
    this.spawnSkidmark(x - sideX, z - sideZ, yaw, 0.26);
  }

  spawnSwimRipple(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const slot = this.swimRipples[this.swimRippleCursor];
    this.swimRippleCursor = (this.swimRippleCursor + 1) % SWIM_RIPPLE_POOL_SIZE;

    slot.mesh.position.set(x, SWIM_RIPPLE_Y, z);
    slot.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
    slot.mesh.scale.setScalar(0.55);
    slot.mat.color.setHex(this.swimRippleCursor % 2 === 0 ? 0xe0f9ff : 0x45e8e0);
    slot.mat.opacity = 0.68;
    slot.mesh.visible = true;
    slot.life = SWIM_RIPPLE_DURATION;
    slot.maxLife = SWIM_RIPPLE_DURATION;
    slot.active = true;
  }

  spawnPedImpactBurst(x, y = 1.0, z = 0) {
    let px = x;
    let py = y;
    let pz = z;
    if (x && typeof x === 'object') {
      px = x.x;
      py = Number.isFinite(x.y) ? x.y : 1.0;
      pz = x.z;
    }
    if (!Number.isFinite(px) || !Number.isFinite(pz)) return;
    const sy = Number.isFinite(py) ? py : 1.0;

    // 6 fast fading arcade particles: 3 crisp impact stars + 3 soft dust puffs
    const starColors = [0xffffff, 0xffd166, 0xff6b9e];
    const dustColors = [0xf8ede3, 0xe2d5c8, 0xfef3c7];
    const baseAngle = Math.random() * Math.PI * 2;

    for (let i = 0; i < 6; i++) {
      const slot = this.pedImpacts[this.pedImpactCursor];
      this.pedImpactCursor = (this.pedImpactCursor + 1) % PED_IMPACT_POOL_SIZE;

      const ang = baseAngle + (i / 6) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const isStar = slot.isStar;
      const spd = isStar ? 2.8 + Math.random() * 2.6 : 1.5 + Math.random() * 1.9;
      const life = isStar ? 0.24 + Math.random() * 0.1 : 0.3 + Math.random() * 0.12;

      slot.mesh.position.set(
        px + (Math.random() - 0.5) * 0.25,
        sy + (Math.random() - 0.5) * 0.25,
        pz + (Math.random() - 0.5) * 0.25
      );
      slot.vx = Math.cos(ang) * spd;
      slot.vy = isStar ? 1.5 + Math.random() * 2.2 : 0.8 + Math.random() * 1.4;
      slot.vz = Math.sin(ang) * spd;
      slot.gravity = isStar ? 7.5 : 2.2;
      slot.startScale = isStar ? 0.34 + Math.random() * 0.14 : 0.42 + Math.random() * 0.16;
      slot.endScale = isStar ? 0.12 : 1.05 + Math.random() * 0.25;
      slot.startOpacity = isStar ? 0.96 : 0.65;
      slot.mat.color.setHex(
        isStar ? starColors[i % starColors.length] : dustColors[i % dustColors.length]
      );
      slot.mat.opacity = slot.startOpacity;
      slot.mesh.scale.set(slot.startScale, slot.startScale, 1);
      slot.mesh.visible = true;
      slot.life = life;
      slot.maxLife = life;
      slot.active = true;
    }
  }

  spawnWaterBubbles(x, y = -0.8, z = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const sy = Number.isFinite(y) ? Math.min(-0.08, y) : -0.8;
    const count = 3 + Math.floor(Math.random() * 3); // 3-5 bubbles per burst

    for (let i = 0; i < count; i++) {
      const slot = this.waterBubbles[this.waterBubbleCursor];
      this.waterBubbleCursor = (this.waterBubbleCursor + 1) % WATER_BUBBLE_POOL_SIZE;

      const bx = x + (Math.random() - 0.5) * 0.85;
      const by = sy + (Math.random() - 0.5) * 0.25;
      const bz = z + (Math.random() - 0.5) * 0.85;
      const sc = 0.65 + Math.random() * 0.75;
      const life = 0.85 + Math.random() * 0.55;

      slot.baseX = bx;
      slot.baseZ = bz;
      slot.mesh.position.set(bx, by, bz);
      slot.mesh.scale.setScalar(sc);
      slot.mat.opacity = 0.78;
      slot.mesh.visible = true;
      slot.vy = 1.25 + Math.random() * 0.95;
      slot.wobblePhase = Math.random() * Math.PI * 2;
      slot.wobbleAmp = 0.06 + Math.random() * 0.08;
      slot.baseScale = sc;
      slot.life = life;
      slot.maxLife = life;
      slot.active = true;
    }
  }

  spawnExhaustPop(x, y = 0.35, z = 0, yaw = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const sy = Number.isFinite(y) ? y : 0.35;
    const safeYaw = Number.isFinite(yaw) ? yaw : 0;

    // Behind tailpipe (-Z in local space rotated by yaw)
    const backX = -Math.sin(safeYaw);
    const backZ = -Math.cos(safeYaw);

    const slot = this.exhaustPops[this.exhaustPopCursor];
    this.exhaustPopCursor = (this.exhaustPopCursor + 1) % EXHAUST_POP_POOL_SIZE;

    slot.outer.position.set(x, sy, z);
    slot.outer.scale.set(0.65, 0.65, 1);
    slot.outerMat.opacity = 0.95;
    slot.outer.visible = true;

    slot.inner.position.set(x + backX * 0.08, sy, z + backZ * 0.08);
    slot.inner.scale.set(0.42, 0.42, 1);
    slot.innerMat.opacity = 1.0;
    slot.inner.visible = true;

    slot.vx = backX * 4.8;
    slot.vy = 0.35 + Math.random() * 0.35;
    slot.vz = backZ * 4.8;
    slot.life = 0.15;
    slot.maxLife = 0.15;
    slot.active = true;

    // Snappy orange + neon cyan backfire sparks kicking behind tailpipe
    const popColors = [0xff7b00, 0x00f0ff, 0xffd166, 0x7ef9ff];
    for (let i = 0; i < 4; i++) {
      const spreadAngle = safeYaw + Math.PI + (Math.random() - 0.5) * 0.65;
      const spd = 4.2 + Math.random() * 4.4;
      this._spawnSparkInternal(
        x,
        sy,
        z,
        Math.sin(spreadAngle) * spd,
        0.5 + Math.random() * 1.4,
        Math.cos(spreadAngle) * spd,
        popColors[i % popColors.length],
        0.16 + Math.random() * 0.1,
        12,
        0.2,
        0.72 + Math.random() * 0.35
      );
    }
  }

  // =========================================================================
  // MAIN VFX UPDATE LOOP (60 FPS, ZERO PER-FRAME ALLOCATION)
  // =========================================================================

  update(dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    if (safeDt <= 0) return;

    // 1b. Additive Explosion Ground Flash Discs + Bloom Halos
    for (let i = 0; i < EXPLOSION_LIGHT_POOL_SIZE; i++) {
      const l = this.explosionLights[i];
      if (!l.active) continue;
      l.life -= safeDt;
      if (l.life <= 0) {
        l.active = false;
        l.disc.visible = false;
        l.halo.visible = false;
      } else {
        const ratio = l.life / l.maxLife;
        const expand = 1 - ratio;
        const sc = l.scale || 1;
        l.discMat.opacity = 0.88 * ratio * ratio;
        l.disc.scale.setScalar((4.0 + expand * 10.5) * sc);
        l.haloMat.opacity = 0.95 * ratio * ratio;
        const hs = (5.5 + expand * 9.0) * sc;
        l.halo.scale.set(hs, hs, 1);
      }
    }

    // 2. Tracers
    for (let i = 0; i < TRACER_POOL_SIZE; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      t.life -= safeDt;
      if (t.life <= 0) {
        t.active = false;
        t.mesh.visible = false;
      } else {
        t.mat.opacity = (t.life / t.maxLife) * 0.95;
      }
    }

    // 3. Muzzle flash orbs
    for (let i = 0; i < FLASH_ORB_POOL_SIZE; i++) {
      const f = this.flashes[i];
      if (!f.active) continue;
      f.life -= safeDt;
      if (f.life <= 0) {
        f.active = false;
        f.mesh.visible = false;
      } else {
        const ratio = f.life / f.maxLife;
        f.mat.opacity = Math.min(1, ratio * 1.6);
        f.mesh.scale.setScalar(f.size * (1.25 - ratio * 0.45));
      }
    }

    // 4. Bullet impact + bumper + explosion sparks
    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      s.life -= safeDt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }

      const ratio = s.life / s.maxLife;
      s.vy -= s.gravity * safeDt;
      s.mesh.position.x += s.vx * safeDt;
      s.mesh.position.y += s.vy * safeDt;
      s.mesh.position.z += s.vz * safeDt;

      // Asphalt spark bounce
      if (s.mesh.position.y <= 0.05) {
        s.mesh.position.y = 0.05;
        if (s.vy < -0.6) {
          s.vy = -s.vy * s.bounce;
          s.vx *= 0.76;
          s.vz *= 0.76;
        } else {
          s.vy = 0;
        }
      }

      // Align elongated spark shard along its velocity vector
      s.mesh.rotation.y = Math.atan2(s.vx, s.vz);
      s.mesh.rotation.x = -Math.atan2(s.vy, Math.hypot(s.vx, s.vz) || 1);

      const sc = s.baseScale * (0.35 + ratio * 0.65);
      s.mesh.scale.set(sc, sc, sc * (1.2 + ratio * 1.1));
      s.mat.opacity = ratio;
    }

    this._updateCasings(safeDt);

    // 5. Drift puffs
    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      const p = this.smokes[i];
      if (!p.active) continue;
      p.life -= safeDt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const ratio = p.life / p.maxLife;
      p.mesh.position.x += p.vx * safeDt;
      p.mesh.position.y += p.vy * safeDt;
      p.mesh.position.z += p.vz * safeDt;
      const sc = (0.48 + (1 - ratio) * 0.85) * (p.size || 1);
      p.mesh.scale.set(sc, sc, 1);
      p.mat.opacity = ratio * ratio * p.startOpacity;
    }

    // 5b. Vehicle & Explosion Dark Smoke Plumes (NormalBlending)
    for (let i = 0; i < FIRE_SMOKE_POOL_SIZE; i++) {
      const p = this.fireSmokes[i];
      if (!p.active) continue;
      p.life -= safeDt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const progress = 1 - p.life / p.maxLife;
      p.mesh.position.x += p.vx * safeDt;
      p.mesh.position.y += p.vy * safeDt;
      p.mesh.position.z += p.vz * safeDt;
      p.vx *= Math.max(0, 1 - 1.2 * safeDt);
      p.vz *= Math.max(0, 1 - 1.2 * safeDt);
      const sc = p.startScale + (p.endScale - p.startScale) * progress;
      p.mesh.scale.set(sc, sc, 1);
      p.mat.opacity = p.startOpacity * (1 - progress) * (1 - progress * 0.4);
    }

    // 5c. Burning Flickering Flame Sprites & Hood Fire Puffs (AdditiveBlending)
    for (let i = 0; i < FLAME_POOL_SIZE; i++) {
      const fl = this.flames[i];
      if (!fl.active) continue;
      fl.life -= safeDt;
      if (fl.life <= 0) {
        fl.active = false;
        fl.mesh.visible = false;
        continue;
      }
      const ratio = fl.life / fl.maxLife;
      fl.mesh.position.x += fl.vx * safeDt;
      fl.mesh.position.y += fl.vy * safeDt;
      fl.mesh.position.z += fl.vz * safeDt;
      const flicker = 0.86 + Math.sin(fl.life * 45 + fl.phase) * 0.2;
      if (fl.isFirePuff) {
        const p = 1 - ratio;
        fl.mat.color.lerpColors(this._fireColorOrange, this._fireColorYellow, Math.min(1, p * 1.35));
        const expand = Math.sin(p * Math.PI * 0.78);
        const sc = fl.baseScale * (0.52 + expand * 0.92) * flicker;
        fl.mesh.scale.set(sc, sc * 1.22, 1);
        fl.mat.opacity = p < 0.16 ? (p / 0.16) * 0.92 : Math.max(0, (1 - (p - 0.16) / 0.84) * 0.92);
      } else {
        const sc = fl.baseScale * (0.45 + ratio * 0.75) * flicker;
        fl.mesh.scale.set(sc, sc * 1.25, 1);
        fl.mat.opacity = ratio * 0.92;
      }
    }

    // 6. Tire skid marks (0.62 opacity for 7s, then smooth 3s fade to 0)
    for (let i = 0; i < SKID_POOL_SIZE; i++) {
      const k = this.skids[i];
      if (!k.active) continue;
      k.age += safeDt;
      if (k.age >= k.holdTime + k.fadeTime) {
        k.active = false;
        k.mesh.visible = false;
        continue;
      }
      if (k.age <= k.holdTime) {
        k.mat.opacity = 0.62;
      } else {
        const fadeT = (k.age - k.holdTime) / k.fadeTime;
        k.mat.opacity = 0.62 * Math.max(0, 1 - fadeT);
      }
    }

    // 7. Floating text popups
    for (let i = 0; i < FLOAT_TEXT_POOL_SIZE; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      ft.life -= safeDt;
      if (ft.life <= 0) {
        ft.active = false;
        ft.sprite.visible = false;
        continue;
      }

      const progress = 1 - ft.life / ft.maxLife;
      ft.sprite.position.y += ft.vy * safeDt;
      ft.vy *= Math.max(0, 1 - 1.65 * safeDt);

      // Snappy arcade pop-in over first 14%, then steady slight settle
      let popScale = 1;
      if (progress < 0.14) {
        const u = progress / 0.14;
        popScale = 0.6 + Math.sin(u * Math.PI * 0.65) * 0.58;
      } else if (progress < 0.28) {
        const u = (progress - 0.14) / 0.14;
        popScale = 1.12 - u * 0.12;
      }
      ft.sprite.scale.set(ft.baseScaleX * popScale, ft.baseScaleY * popScale, 1);

      // Crisp hold then smooth fade out in last 40%
      ft.mat.opacity = progress < 0.6 ? 1 : Math.max(0, (1 - progress) / 0.4);
    }

    // 8. Multi-layered 3D Fireball Explosions
    for (let i = 0; i < EXPLOSION_POOL_SIZE; i++) {
      const ex = this.explosions[i];
      if (!ex.active) continue;
      ex.life -= safeDt;
      if (ex.life <= 0) {
        ex.active = false;
        ex.group.visible = false;
        continue;
      }

      const p = 1 - ex.life / ex.maxLife; // 0 -> 1
      const exScale = ex.scale || 1;

      // Bright yellow-white core expands & burns out quickly (first 50%)
      const coreP = Math.min(1, p / 0.5);
      const coreEase = 1 - Math.pow(1 - coreP, 2.5);
      ex.core.scale.setScalar((1.4 + coreEase * 6) * exScale);
      ex.coreMat.opacity = Math.max(0, (1 - coreP) * (1 - coreP));

      // 3 billowing orange/red flame spheres expand & rise
      const lobeEase = 1 - Math.pow(1 - p, 2.2);
      for (let j = 0; j < ex.lobes.length; j++) {
        const lobe = ex.lobes[j];
        const dist = lobeEase * 2.15 * exScale;
        lobe.mesh.position.set(
          lobe.dir.x * dist,
          lobe.dir.y * dist * 1.15,
          lobe.dir.z * dist
        );
        const sc = (1.6 + lobeEase * (4.6 + j * 0.6)) * exScale;
        lobe.mesh.scale.setScalar(sc);
        lobe.mat.opacity = Math.max(0, 1 - p * p);
        lobe.mat.color.setHex(0xffe070).lerp(this._tint.setHex(j === 1 ? 0x8a2408 : 0xe0560c), Math.min(1, p * 1.5));
      }

      // Fast-expanding glowing golden-orange ground shockwave ring over 0.42s
      if (ex.ringLife > 0) {
        ex.ringLife = Math.max(0, ex.ringLife - safeDt);
        const ringP = 1 - ex.ringLife / (ex.ringMaxLife || EXPLOSION_SHOCKWAVE_DURATION);
        const ringEase = 1 - Math.pow(1 - ringP, 2.2);
        ex.ring.scale.setScalar((0.9 + ringEase * 12.2) * exScale);
        ex.ringMat.opacity = Math.max(0, (1 - ringP) * 0.95);
        ex.ring.visible = ex.ringLife > 0;
      } else {
        ex.ring.visible = false;
      }
    }

    // 9. Persistent Fire Hydrant Water Geysers (6s roaring vertical column)
    this.streakTex.offset.y = (this.streakTex.offset.y - safeDt * 4) % 1;
    for (let i = 0; i < GEYSER_POOL_SIZE; i++) {
      const g = this.geysers[i];
      if (!g.active) continue;
      g.life -= safeDt;
      if (g.life <= 0) {
        g.active = false;
        g.group.visible = false;
        continue;
      }

      const elapsed = g.maxLife - g.life;
      const rampUp = Math.min(1, elapsed / 0.24);
      const rampDown = Math.min(1, g.life / 0.85);
      const pressure = rampUp * rampDown;
      const shimmer = 0.92 + Math.sin(elapsed * 26 + g.phase) * 0.1;
      const colHeight = (6.8 * pressure + 0.35) * shimmer;
      const widthPulse = 1.3 + Math.cos(elapsed * 20 + g.phase) * 0.18;

      g.outer.scale.set(widthPulse * pressure, colHeight, widthPulse * pressure);
      g.inner.scale.set(widthPulse * pressure, colHeight * 1.04, widthPulse * pressure);
      g.outer.rotation.y += safeDt * 6.5;
      g.inner.rotation.y -= safeDt * 9.0;

      g.outerMat.opacity = 0.7 * pressure;
      g.innerMat.opacity = 0.82 * pressure;

      const ringScale = 0.75 + (0.45 + Math.sin(elapsed * 16 + g.phase) * 0.2) * pressure;
      g.ring.scale.setScalar(ringScale);
      g.ringMat.opacity = 0.68 * pressure;

      g.crown.position.set(0, colHeight, 0);
      const crownScale = (2.1 + Math.sin(elapsed * 18 + g.phase) * 0.4) * pressure;
      g.crown.scale.set(crownScale * 1.25, crownScale, 1);
      g.crownMat.opacity = 0.85 * pressure;

      // Emit continuous spraying water droplet sprites from geyser apex
      g.sprayAccum += safeDt;
      if (g.sprayAccum >= 0.065 && pressure > 0.25) {
        g.sprayAccum = 0;
        for (let k = 0; k < 2; k++) {
          const ang = Math.random() * Math.PI * 2;
          const horiz = 1.2 + Math.random() * 2.5;
          this._spawnWaterDroplet(
            g.x + (Math.random() - 0.5) * 0.25,
            colHeight * (0.85 + Math.random() * 0.18),
            g.z + (Math.random() - 0.5) * 0.25,
            Math.cos(ang) * horiz,
            1.8 + Math.random() * 2.8,
            Math.sin(ang) * horiz,
            k === 0,
            0.38 + Math.random() * 0.3,
            0.7 + Math.random() * 0.28
          );
        }
      }
    }

    // 10. Hydrant Spray Water Droplet Sprites
    for (let i = 0; i < WATER_DROPLET_POOL_SIZE; i++) {
      const d = this.waterDroplets[i];
      if (!d.active) continue;
      d.life -= safeDt;
      if (d.life <= 0) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      const ratio = d.life / d.maxLife;
      d.vy -= 14.5 * safeDt;
      d.mesh.position.x += d.vx * safeDt;
      d.mesh.position.y += d.vy * safeDt;
      d.mesh.position.z += d.vz * safeDt;
      if (d.mesh.position.y < 0.08) {
        d.mesh.position.y = 0.08;
        d.vy = Math.abs(d.vy) * 0.18;
        d.vx *= 0.65;
        d.vz *= 0.65;
      }
      const sc = d.baseScale * (0.65 + (1 - ratio) * 0.75);
      d.mesh.scale.set(sc, sc, 1);
      d.mat.opacity = ratio * 0.8;
    }

    // 11. Translucent White/Turquoise Swim Water Ripples (0.85s smooth expand & fade)
    for (let i = 0; i < SWIM_RIPPLE_POOL_SIZE; i++) {
      const r = this.swimRipples[i];
      if (!r.active) continue;
      r.life -= safeDt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const easeOut = 1 - (1 - p) * (1 - p);
      const sc = 0.55 + easeOut * 2.85;
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = (1 - p) * (1 - p * 0.35) * 0.68;
    }

    // 12. Arcade Pedestrian & Melee Dust/Star Impact Bursts
    for (let i = 0; i < PED_IMPACT_POOL_SIZE; i++) {
      const b = this.pedImpacts[i];
      if (!b.active) continue;
      b.life -= safeDt;
      if (b.life <= 0) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }
      const p = 1 - b.life / b.maxLife;
      b.vy -= b.gravity * safeDt;
      b.mesh.position.x += b.vx * safeDt;
      b.mesh.position.y += b.vy * safeDt;
      b.mesh.position.z += b.vz * safeDt;
      const drag = Math.max(0, 1 - 3.6 * safeDt);
      b.vx *= drag;
      b.vz *= drag;
      const sc = b.startScale + (b.endScale - b.startScale) * p;
      b.mesh.scale.set(sc, sc, 1);
      b.mat.opacity = b.startOpacity * (1 - p) * (1 - p * 0.3);
    }

    // 13. Rising Underwater Turquoise-White Bubbles (sunken vehicles in Solmar Bay)
    for (let i = 0; i < WATER_BUBBLE_POOL_SIZE; i++) {
      const wb = this.waterBubbles[i];
      if (!wb.active) continue;
      wb.life -= safeDt;
      wb.mesh.position.y += wb.vy * safeDt;
      if (wb.life <= 0 || wb.mesh.position.y >= 0.02) {
        wb.active = false;
        wb.mesh.visible = false;
        continue;
      }
      const elapsed = wb.maxLife - wb.life;
      const ratio = wb.life / wb.maxLife;
      wb.mesh.position.x = wb.baseX + Math.sin(elapsed * 6.5 + wb.wobblePhase) * wb.wobbleAmp;
      wb.mesh.position.z = wb.baseZ + Math.cos(elapsed * 5.2 + wb.wobblePhase) * wb.wobbleAmp;
      const sc = wb.baseScale * (0.75 + (1 - ratio) * 0.55);
      wb.mesh.scale.setScalar(sc);
      wb.mat.opacity = 0.78 * Math.min(1, ratio * 2.2);
    }

    // 14. Snappy Orange-Blue Exhaust Backfire Pops
    for (let i = 0; i < EXHAUST_POP_POOL_SIZE; i++) {
      const ep = this.exhaustPops[i];
      if (!ep.active) continue;
      ep.life -= safeDt;
      if (ep.life <= 0) {
        ep.active = false;
        ep.outer.visible = false;
        ep.inner.visible = false;
        continue;
      }
      const ratio = ep.life / ep.maxLife;
      const expand = 1 - ratio;
      ep.outer.position.x += ep.vx * safeDt;
      ep.outer.position.y += ep.vy * safeDt;
      ep.outer.position.z += ep.vz * safeDt;
      ep.inner.position.x += ep.vx * 1.15 * safeDt;
      ep.inner.position.y += ep.vy * safeDt;
      ep.inner.position.z += ep.vz * 1.15 * safeDt;

      const osc = 0.55 + expand * 0.85;
      ep.outer.scale.set(osc, osc, 1);
      ep.outerMat.opacity = 0.95 * ratio;
      const isc = 0.35 + ratio * 0.45;
      ep.inner.scale.set(isc, isc, 1);
      ep.innerMat.opacity = ratio;
    }
  }

  dispose() {
    this.scene.remove(this.root);

    for (const l of this.explosionLights) {
      l.discMat.dispose();
      l.haloMat.dispose();
    }
    this.explosionLights = [];

    for (const t of this.tracers) {
      t.geo.dispose();
      t.mat.dispose();
    }
    this.tracers = [];

    for (const f of this.flashes) f.mat.dispose();
    this.flashes = [];

    for (const s of this.sparks) s.mat.dispose();
    this.sparks = [];

    for (const p of this.smokes) p.mat.dispose();
    this.smokes = [];

    for (const p of this.fireSmokes) p.mat.dispose();
    this.fireSmokes = [];

    for (const fl of this.flames) fl.mat.dispose();
    this.flames = [];

    for (const k of this.skids) k.mat.dispose();
    this.skids = [];

    for (const ft of this.floatingTexts) {
      ft.tex.dispose();
      ft.mat.dispose();
    }
    this.floatingTexts = [];

    for (const ex of this.explosions) {
      ex.coreMat.dispose();
      for (const lobe of ex.lobes) lobe.mat.dispose();
      ex.ringMat.dispose();
    }
    this.explosions = [];

    for (const g of this.geysers) {
      g.outerMat.dispose();
      g.innerMat.dispose();
      g.ringMat.dispose();
      g.crownMat.dispose();
    }
    this.geysers = [];

    for (const d of this.waterDroplets) d.mat.dispose();
    this.waterDroplets = [];

    for (const r of this.swimRipples) r.mat.dispose();
    this.swimRipples = [];

    for (const b of this.pedImpacts) b.mat.dispose();
    this.pedImpacts = [];

    for (const wb of this.waterBubbles) wb.mat.dispose();
    this.waterBubbles = [];

    for (const ep of this.exhaustPops) {
      ep.outerMat.dispose();
      ep.innerMat.dispose();
    }
    this.exhaustPops = [];

    this.casingMesh.dispose();
    this.casingGeo.dispose();
    this.casingMat.dispose();
    this.muzzleTex.dispose();
    this.smokeTex.dispose();
    this.fireTex.dispose();
    this.splashTex.dispose();
    this.streakTex.dispose();
    this.sparkGeo.dispose();
    this.puffTex.dispose();
    this.impactStarTex.dispose();
    this.skidGeo.dispose();
    this.skidTex.dispose();
    this.swimRippleGeo.dispose();
    this.waterBubbleGeo.dispose();
    this.shockwaveGeo.dispose();
    this.explosionFlashDiscGeo.dispose();
    this.geyserOuterGeo.dispose();
    this.geyserInnerGeo.dispose();
    this.geyserRingGeo.dispose();
  }
}
