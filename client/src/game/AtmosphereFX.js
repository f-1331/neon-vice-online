import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SEAGULL_COUNT = 7;
const MOTE_COUNT = 140;
const MOTE_SPAN = 84;
const MOTE_HALF_SPAN = MOTE_SPAN * 0.5;
const MIST_COUNT = 28;
const MIST_SPAN = 96;
const MIST_HALF_SPAN = MIST_SPAN * 0.5;
const BOLT_SEGMENTS = 16;
const BOLT_FLASH_DURATION = 0.14;
const RAIN_COUNT = 500;
const RAIN_SPAN = 78;
const RAIN_HALF_SPAN = RAIN_SPAN * 0.5;
const RAIN_HEIGHT = 34;

function createGlowSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 245, 220, 0.85)');
  grad.addColorStop(0.6, 'rgba(255, 180, 210, 0.28)');
  grad.addColorStop(1, 'rgba(255, 120, 180, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// GPU-light atmospheric VFX: Solmar Beach sunset seagulls, Ocean Drive twilight motes,
// and toggleable tropical Miami neon rain centered smoothly around the player.
export class AtmosphereFX {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'AtmosphereFX';
    this.scene.add(this.root);

    this.disposables = {
      geometries: [],
      materials: [],
      textures: [],
    };

    this.rainEnabled = false;
    this.rainAlpha = 0;
    this.lightningFlash = 0;
    this._boltTimer = 0;
    this._manualNightFactor = null;
    this._nextLightningTimer = 6.5 + Math.random() * 5.5;
    this._atmoResult = { lightningFlash: 0, thunderTriggered: false };
    this._frameCounter = 0;

    this.glowTex = this._trackTex(createGlowSpriteTexture());

    this._initSeagulls();
    this._initDustMotes();
    this._initCoastalMist();
    this._initNeonRain();
    this._initLightningBolt();
  }

  _trackGeo(geo) {
    this.disposables.geometries.push(geo);
    return geo;
  }

  _trackMat(mat) {
    this.disposables.materials.push(mat);
    return mat;
  }

  _trackTex(tex) {
    this.disposables.textures.push(tex);
    return tex;
  }

  _initSeagulls() {
    this.seagullGroup = new THREE.Group();
    this.root.add(this.seagullGroup);

    // One vertex-coloured material: the body is a single mesh, each wing an arm and a hand
    const painted = (geo, hex) => {
      const color = new THREE.Color(hex);
      const count = geo.getAttribute('position').count;
      geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [color.r, color.g, color.b]).flat(), 3));
      return geo;
    };
    const parts = [
      painted(new THREE.SphereGeometry(0.5, 8, 6).scale(0.3, 0.27, 0.82), '#fff6ee'),
      painted(new THREE.SphereGeometry(0.11, 6, 5).translate(0, 0.07, 0.4), '#fffaf4'),
      painted(new THREE.ConeGeometry(0.04, 0.2, 4).rotateX(Math.PI / 2).translate(0, 0.055, 0.57), '#ffa23c'),
      // a fanned tail
      painted(new THREE.CylinderGeometry(0.06, 0.19, 0.34, 4).rotateX(Math.PI / 2).scale(1, 0.2, 1).translate(0, 0.02, -0.52), '#cfd3da'),
    ];
    const bodyGeo = this._trackGeo(mergeGeometries(parts));
    parts.forEach((g) => g.dispose());

    // A wing piece reaching from x=0 outwards along `side`, narrowing and swept back towards its end
    const wing = (side, length, root, end, sweep, hex, tip) => {
      const geo = new THREE.BoxGeometry(length, 0.035, 1, 3, 1, 1).translate(length / 2, 0, 0);
      const pos = geo.getAttribute('position');
      const colors = [];
      const [base, dark] = [new THREE.Color(hex), new THREE.Color(tip)];
      for (let i = 0; i < pos.count; i++) {
        const t = pos.getX(i) / length;
        const chord = root + (end - root) * t * t;
        pos.setXYZ(i, side * pos.getX(i), pos.getY(i), pos.getZ(i) * chord - sweep * t);
        const c = t > 0.66 ? dark : base;
        colors.push(c.r, c.g, c.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      // mirroring turns the faces inside out; turn them back
      if (side < 0) {
        const index = geo.getIndex().array;
        for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
      }
      geo.computeVertexNormals();
      return this._trackGeo(geo);
    };
    const inner = [wing(-1, 0.66, 0.32, 0.25, 0.04, '#eef0f4', '#eef0f4'), wing(1, 0.66, 0.32, 0.25, 0.04, '#eef0f4', '#eef0f4')];
    const outer = [wing(-1, 0.68, 0.25, 0.04, 0.24, '#c3c9d4', '#2f2b3a'), wing(1, 0.68, 0.25, 0.04, 0.24, '#c3c9d4', '#2f2b3a')];
    const birdMat = this._trackMat(
      new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a1620, emissiveIntensity: 0.3 })
    );

    // 7 varied coastal orbits strictly over Solmar Beach (x: 68..130, y: 12..26)
    const configs = [
      { cx: 96, cz: -72, rx: 24, rz: 30, baseY: 16.5, ampY: 2.2, speed: 0.24, phase: 0.0, dir: 1, scale: 1.05, flapRate: 6.2 },
      { cx: 102, cz: -38, rx: 22, rz: 26, baseY: 20.0, ampY: 2.6, speed: 0.21, phase: 1.3, dir: -1, scale: 0.95, flapRate: 5.8 },
      { cx: 92, cz: -4, rx: 20, rz: 34, baseY: 14.8, ampY: 1.8, speed: 0.27, phase: 2.4, dir: 1, scale: 1.1, flapRate: 6.5 },
      { cx: 106, cz: 26, rx: 19, rz: 28, baseY: 22.8, ampY: 2.2, speed: 0.19, phase: 3.6, dir: 1, scale: 0.92, flapRate: 5.4 },
      { cx: 98, cz: 62, rx: 25, rz: 32, baseY: 17.6, ampY: 2.4, speed: 0.23, phase: 4.7, dir: -1, scale: 1.02, flapRate: 6.0 },
      { cx: 88, cz: 18, rx: 16, rz: 42, baseY: 23.4, ampY: 1.9, speed: 0.18, phase: 5.5, dir: 1, scale: 0.88, flapRate: 5.6 },
      { cx: 104, cz: -14, rx: 22, rz: 38, baseY: 15.6, ampY: 2.0, speed: 0.25, phase: 0.85, dir: -1, scale: 1.0, flapRate: 6.3 },
    ];

    this.seagulls = [];
    for (let i = 0; i < SEAGULL_COUNT; i++) {
      const cfg = configs[i];
      const bird = new THREE.Group();
      bird.scale.setScalar(cfg.scale);

      bird.add(new THREE.Mesh(bodyGeo, birdMat));

      const wings = [-1, 1].map((side, k) => {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.08, 0.04, 0.04);
        shoulder.add(new THREE.Mesh(inner[k], birdMat));
        const elbow = new THREE.Group();
        elbow.position.set(side * 0.66, 0, -0.04);
        elbow.add(new THREE.Mesh(outer[k], birdMat));
        shoulder.add(elbow);
        bird.add(shoulder);
        return { shoulder, elbow };
      });
      const [{ shoulder: leftWing, elbow: leftTipPivot }, { shoulder: rightWing, elbow: rightTipPivot }] = wings;

      this.seagullGroup.add(bird);
      this.seagulls.push({
        group: bird,
        leftWing,
        rightWing,
        leftTipPivot,
        rightTipPivot,
        ...cfg,
      });
    }
  }

  _initDustMotes() {
    const positions = new Float32Array(MOTE_COUNT * 3);
    const colors = new Float32Array(MOTE_COUNT * 3);

    this.moteX = new Float32Array(MOTE_COUNT);
    this.moteBaseY = new Float32Array(MOTE_COUNT);
    this.moteZ = new Float32Array(MOTE_COUNT);
    this.moteVelX = new Float32Array(MOTE_COUNT);
    this.moteVelZ = new Float32Array(MOTE_COUNT);
    this.motePhase = new Float32Array(MOTE_COUNT);
    this.moteSpeed = new Float32Array(MOTE_COUNT);
    this.moteDriftY = new Float32Array(MOTE_COUNT);
    this.moteBaseRGB = new Float32Array(MOTE_COUNT * 3);

    const palette = [
      new THREE.Color(0xffd27a), // Golden hour sun gold
      new THREE.Color(0xffb478), // Soft coastal peach
      new THREE.Color(0xff9a8b), // Warm coral dusk
      new THREE.Color(0xff4da6), // Solmar neon pink firefly
      new THREE.Color(0xff7eb6), // Twilight rose shimmer
    ];

    for (let i = 0; i < MOTE_COUNT; i++) {
      // Initial ±42m box around origin; wraps seamlessly around (playerX, playerZ)
      const bx = (Math.random() - 0.5) * MOTE_SPAN;
      const by = 0.3 + Math.random() * 2.2; // fireflies stay in the planting: higher up they read as dots stuck on the sky
      const bz = (Math.random() - 0.5) * MOTE_SPAN;

      this.moteX[i] = bx;
      this.moteBaseY[i] = by;
      this.moteZ[i] = bz;
      this.moteVelX[i] = (Math.random() - 0.5) * 0.75;
      this.moteVelZ[i] = (Math.random() - 0.5) * 0.75;
      this.motePhase[i] = Math.random() * Math.PI * 2;
      this.moteSpeed[i] = 0.4 + Math.random() * 0.7;
      this.moteDriftY[i] = 0.2 + Math.random() * 0.4;

      const idx3 = i * 3;
      positions[idx3] = bx;
      positions[idx3 + 1] = by;
      positions[idx3 + 2] = bz;

      const roll = Math.random();
      const c =
        roll < 0.34
          ? palette[0]
          : roll < 0.58
            ? palette[1]
            : roll < 0.76
              ? palette[2]
              : roll < 0.90
                ? palette[3]
                : palette[4];

      this.moteBaseRGB[idx3] = c.r;
      this.moteBaseRGB[idx3 + 1] = c.g;
      this.moteBaseRGB[idx3 + 2] = c.b;
      colors[idx3] = c.r;
      colors[idx3 + 1] = c.g;
      colors[idx3 + 2] = c.b;
    }

    const geo = this._trackGeo(new THREE.BufferGeometry());
    this.motePosAttr = new THREE.BufferAttribute(positions, 3);
    this.motePosAttr.setUsage(THREE.DynamicDrawUsage);
    this.moteColorAttr = new THREE.BufferAttribute(colors, 3);
    this.moteColorAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.motePosAttr);
    geo.setAttribute('color', this.moteColorAttr);

    this.moteMat = this._trackMat(
      new THREE.PointsMaterial({
        size: 0.32,
        map: this.glowTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );

    this.motes = new THREE.Points(geo, this.moteMat);
    this.motes.frustumCulled = false;
    this.root.add(this.motes);
  }

  _initCoastalMist() {
    const positions = new Float32Array(MIST_COUNT * 3);
    const colors = new Float32Array(MIST_COUNT * 3);

    this.mistX = new Float32Array(MIST_COUNT);
    this.mistY = new Float32Array(MIST_COUNT);
    this.mistZ = new Float32Array(MIST_COUNT);
    this.mistDrift = new Float32Array(MIST_COUNT);

    const mistPalette = [
      new THREE.Color(0xdbeafe),
      new THREE.Color(0xe9d5ff),
      new THREE.Color(0xfce7f3),
    ];

    for (let i = 0; i < MIST_COUNT; i++) {
      const mx = (Math.random() - 0.5) * MIST_SPAN;
      const my = 1.6 + Math.random() * 5.2;
      const mz = (Math.random() - 0.5) * MIST_SPAN;
      this.mistX[i] = mx;
      this.mistY[i] = my;
      this.mistZ[i] = mz;
      this.mistDrift[i] = 0.8 + Math.random() * 1.1;

      const idx3 = i * 3;
      positions[idx3] = mx;
      positions[idx3 + 1] = my;
      positions[idx3 + 2] = mz;

      const c = mistPalette[i % mistPalette.length];
      colors[idx3] = c.r;
      colors[idx3 + 1] = c.g;
      colors[idx3 + 2] = c.b;
    }

    const geo = this._trackGeo(new THREE.BufferGeometry());
    this.mistPosAttr = new THREE.BufferAttribute(positions, 3);
    this.mistPosAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.mistPosAttr);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.mistMat = this._trackMat(
      new THREE.PointsMaterial({
        size: 16.0,
        map: this.glowTex,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );

    this.coastalMist = new THREE.Points(geo, this.mistMat);
    this.coastalMist.visible = false;
    this.coastalMist.frustumCulled = false;
    this.root.add(this.coastalMist);
  }

  _initLightningBolt() {
    this.lightningBoltGroup = new THREE.Group();
    this.lightningBoltGroup.visible = false;
    this.root.add(this.lightningBoltGroup);

    const positions = new Float32Array(BOLT_SEGMENTS * 2 * 3);
    const geo = this._trackGeo(new THREE.BufferGeometry());
    this.boltPosAttr = new THREE.BufferAttribute(positions, 3);
    this.boltPosAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.boltPosAttr);

    this.lightningBoltMat = this._trackMat(
      new THREE.LineBasicMaterial({
        color: 0xece4ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );

    const boltLines = new THREE.LineSegments(geo, this.lightningBoltMat);
    boltLines.frustumCulled = false;
    this.lightningBoltGroup.add(boltLines);

    this.lightningCloudGlowMat = this._trackMat(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xd8b4fe,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.lightningCloudGlow = new THREE.Sprite(this.lightningCloudGlowMat);
    this.lightningCloudGlow.position.set(0, 152, 0);
    this.lightningCloudGlow.scale.set(92, 54, 1);
    this.lightningBoltGroup.add(this.lightningCloudGlow);
  }

  _initNeonRain() {
    const positions = new Float32Array(RAIN_COUNT * 2 * 3);
    const colors = new Float32Array(RAIN_COUNT * 2 * 3);

    this.rainX = new Float32Array(RAIN_COUNT);
    this.rainY = new Float32Array(RAIN_COUNT);
    this.rainZ = new Float32Array(RAIN_COUNT);
    this.rainSpeed = new Float32Array(RAIN_COUNT);
    this.rainLen = new Float32Array(RAIN_COUNT);

    // Tropical slanted rain wind vector
    this.rainWindX = -4.2;
    this.rainWindZ = 1.9;

    const topCyan = new THREE.Color(0x52c8ff);
    const botCyan = new THREE.Color(0xb8f6ff);
    const topPink = new THREE.Color(0xc95bff);
    const botPink = new THREE.Color(0xff9ad5);

    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * RAIN_SPAN;
      const ry = Math.random() * RAIN_HEIGHT;
      const rz = (Math.random() - 0.5) * RAIN_SPAN;

      this.rainX[i] = rx;
      this.rainY[i] = ry;
      this.rainZ[i] = rz;
      this.rainSpeed[i] = 27 + Math.random() * 11;
      this.rainLen[i] = 0.9 + Math.random() * 0.65;

      const neonPink = i % 5 === 0;
      const cTop = neonPink ? topPink : topCyan;
      const cBot = neonPink ? botPink : botCyan;

      const idx6 = i * 6;
      positions[idx6] = rx;
      positions[idx6 + 1] = ry;
      positions[idx6 + 2] = rz;
      positions[idx6 + 3] = rx;
      positions[idx6 + 4] = ry - 1;
      positions[idx6 + 5] = rz;

      // Top vertex softer, bottom streak tip brighter
      colors[idx6] = cTop.r * 0.45;
      colors[idx6 + 1] = cTop.g * 0.45;
      colors[idx6 + 2] = cTop.b * 0.45;
      colors[idx6 + 3] = cBot.r;
      colors[idx6 + 4] = cBot.g;
      colors[idx6 + 5] = cBot.b;
    }

    const geo = this._trackGeo(new THREE.BufferGeometry());
    this.rainPosAttr = new THREE.BufferAttribute(positions, 3);
    this.rainPosAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.rainPosAttr);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.rainMat = this._trackMat(
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    this.rainLines = new THREE.LineSegments(geo, this.rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.root.add(this.rainLines);
  }

  setRain(enabled) {
    this.rainEnabled = Boolean(enabled);
    return this.rainEnabled;
  }

  toggleRain() {
    this.rainEnabled = !this.rainEnabled;
    return this.rainEnabled;
  }

  _updateSeagulls(elapsedSec) {
    for (let i = 0; i < this.seagulls.length; i++) {
      const g = this.seagulls[i];
      const theta = elapsedSec * g.speed * g.dir + g.phase;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Subtle coastal figure-8 sway while staying strictly in x: 68..130, y: 12..26
      const swayX = Math.sin(theta * 2) * 3.5;
      const x = THREE.MathUtils.clamp(g.cx + cosT * g.rx + swayX, 68, 130);
      const z = g.cz + sinT * g.rz;
      const y = THREE.MathUtils.clamp(
        g.baseY + Math.sin(theta * 1.5 + g.phase) * g.ampY,
        12,
        26
      );

      // Analytical velocity tangent for heading, pitch & graceful banking
      const dTheta = g.speed * g.dir;
      const vx = (-sinT * g.rx + Math.cos(theta * 2) * 7.0) * dTheta;
      const vz = cosT * g.rz * dTheta;
      const vy = Math.cos(theta * 1.5 + g.phase) * g.ampY * 1.5 * dTheta;

      const ax = (-cosT * g.rx - Math.sin(theta * 2) * 14.0) * dTheta * dTheta;
      const az = -sinT * g.rz * dTheta * dTheta;

      g.group.position.set(x, y, z);

      const horizSpeed = Math.hypot(vx, vz) || 1;
      const heading = Math.atan2(vx, vz);
      const pitch = -Math.atan2(vy, horizSpeed) * 0.75;

      // Cross product of heading & acceleration gives signed centripetal bank
      const lateralAcc = (vx * az - vz * ax) / horizSpeed;
      const bank = THREE.MathUtils.clamp(lateralAcc * 0.32, -0.58, 0.58);

      g.group.rotation.order = 'YXZ';
      g.group.rotation.y = heading;
      g.group.rotation.x = pitch;
      g.group.rotation.z = bank;

      // Alternate between lively flapping and serene thermal gliding
      const glideCycle = Math.sin(elapsedSec * 0.42 + g.phase * 1.7);
      const flapBlend = THREE.MathUtils.smoothstep(glideCycle, -0.25, 0.35);
      const flapWave = Math.sin(elapsedSec * g.flapRate + g.phase * 3.1);
      const tipWave = Math.sin(elapsedSec * g.flapRate + g.phase * 3.1 - 0.65);

      const innerAngle = 0.14 * (1 - flapBlend) + flapWave * 0.52 * flapBlend;
      const outerAngle = -0.18 * (1 - flapBlend) + (tipWave * 0.48 - 0.12) * flapBlend;

      g.leftWing.rotation.z = -innerAngle;
      g.rightWing.rotation.z = innerAngle;
      g.leftTipPivot.rotation.z = -outerAngle;
      g.rightTipPivot.rotation.z = outerAngle;
    }
  }

  setNightFactor(factor) {
    this._manualNightFactor = Number.isFinite(factor) ? THREE.MathUtils.clamp(factor, 0, 1) : null;
  }

  _computeTimeVisibility() {
    let baseVis = 0.72;
    const fogCol = this.scene?.fog?.color;
    if (fogCol) {
      const lum = 0.299 * fogCol.r + 0.587 * fogCol.g + 0.114 * fogCol.b;
      const goldenWarmth = THREE.MathUtils.clamp((fogCol.r - fogCol.b) * 3.0, 0, 1);
      const twilightDark = THREE.MathUtils.clamp((0.58 - lum) * 2.2, 0, 1);
      baseVis = Math.max(goldenWarmth * 0.9, twilightDark);
    }
    if (this._manualNightFactor !== null) {
      baseVis = Math.max(baseVis, this._manualNightFactor);
    }
    return THREE.MathUtils.clamp(baseVis, 0.05, 1.0);
  }

  _triggerLightningBolt(focusX, focusZ) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 155 + Math.random() * 50; // Distant sky bolt at ±180m
    const bx = focusX + Math.cos(ang) * dist;
    const bz = focusZ + Math.sin(ang) * dist;

    this.lightningBoltGroup.position.set(bx, 0, bz);
    this.lightningBoltGroup.rotation.y = Math.atan2(-Math.cos(ang), -Math.sin(ang));

    const pos = this.boltPosAttr.array;
    const mainSegs = 10;
    let curX = (Math.random() - 0.5) * 14;
    let curY = 160;
    let curZ = 0;

    let branch1OriginX = 0;
    let branch1OriginY = 0;
    let branch2OriginX = 0;
    let branch2OriginY = 0;

    for (let s = 0; s < mainSegs; s++) {
      const nextY = 160 - ((s + 1) / mainSegs) * 138;
      const nextX = curX + (Math.random() - 0.5) * 16;
      const nextZ = curZ + (Math.random() - 0.5) * 5;
      const idx6 = s * 6;
      pos[idx6] = curX;
      pos[idx6 + 1] = curY;
      pos[idx6 + 2] = curZ;
      pos[idx6 + 3] = nextX;
      pos[idx6 + 4] = nextY;
      pos[idx6 + 5] = nextZ;

      if (s === 2) {
        branch1OriginX = nextX;
        branch1OriginY = nextY;
      } else if (s === 5) {
        branch2OriginX = nextX;
        branch2OriginY = nextY;
      }
      curX = nextX;
      curY = nextY;
      curZ = nextZ;
    }

    // Two jagged side fork branches (3 segments each)
    let fx1 = branch1OriginX;
    let fy1 = branch1OriginY;
    const dir1 = Math.random() < 0.5 ? -1 : 1;
    for (let b = 0; b < 3; b++) {
      const nx = fx1 + dir1 * (6 + Math.random() * 8);
      const ny = fy1 - (10 + Math.random() * 6);
      const idx6 = (mainSegs + b) * 6;
      pos[idx6] = fx1;
      pos[idx6 + 1] = fy1;
      pos[idx6 + 2] = 0;
      pos[idx6 + 3] = nx;
      pos[idx6 + 4] = ny;
      pos[idx6 + 5] = (Math.random() - 0.5) * 4;
      fx1 = nx;
      fy1 = ny;
    }

    let fx2 = branch2OriginX;
    let fy2 = branch2OriginY;
    const dir2 = -dir1;
    for (let b = 0; b < 3; b++) {
      const nx = fx2 + dir2 * (5 + Math.random() * 7);
      const ny = fy2 - (9 + Math.random() * 5);
      const idx6 = (mainSegs + 3 + b) * 6;
      pos[idx6] = fx2;
      pos[idx6 + 1] = fy2;
      pos[idx6 + 2] = 0;
      pos[idx6 + 3] = nx;
      pos[idx6 + 4] = ny;
      pos[idx6 + 5] = (Math.random() - 0.5) * 4;
      fx2 = nx;
      fy2 = ny;
    }

    this.boltPosAttr.needsUpdate = true;
    this.lightningCloudGlow.position.set(pos[0], 154, 0);
    this._boltTimer = BOLT_FLASH_DURATION;
    this.lightningBoltGroup.visible = true;
  }

  _updateDustMotes(elapsedSec, dt, focusX, focusZ, timeVis, rainNorm) {
    const targetOpacity = 0.78 * timeVis * (1.0 - rainNorm * 0.82);
    if (targetOpacity <= 0.015) {
      this.motes.visible = false;
      return;
    }
    this.motes.visible = true;
    this.moteMat.opacity = targetOpacity;

    const pos = this.motePosAttr.array;
    const col = this.moteColorAttr.array;

    for (let i = 0; i < MOTE_COUNT; i++) {
      const t = elapsedSec * this.moteSpeed[i] + this.motePhase[i];
      const idx3 = i * 3;

      let mx = this.moteX[i] + this.moteVelX[i] * dt;
      let mz = this.moteZ[i] + this.moteVelZ[i] * dt;

      // Seamless ±42m box wrap around (focusX, focusZ)
      const relX =
        ((((mx - focusX + MOTE_HALF_SPAN) % MOTE_SPAN) + MOTE_SPAN) % MOTE_SPAN) -
        MOTE_HALF_SPAN;
      const relZ =
        ((((mz - focusZ + MOTE_HALF_SPAN) % MOTE_SPAN) + MOTE_SPAN) % MOTE_SPAN) -
        MOTE_HALF_SPAN;

      mx = focusX + relX;
      mz = focusZ + relZ;
      this.moteX[i] = mx;
      this.moteZ[i] = mz;

      pos[idx3] = mx + Math.sin(t * 0.9) * 0.9;
      pos[idx3 + 1] = this.moteBaseY[i] + Math.sin(t * 1.35 + 1.1) * this.moteDriftY[i];
      pos[idx3 + 2] = mz + Math.cos(t * 0.75) * 0.9;

      const pulse = 0.52 + 0.48 * Math.sin(t * 2.4 + i * 0.37);
      col[idx3] = this.moteBaseRGB[idx3] * pulse;
      col[idx3 + 1] = this.moteBaseRGB[idx3 + 1] * pulse;
      col[idx3 + 2] = this.moteBaseRGB[idx3 + 2] * pulse;
    }

    this.motePosAttr.needsUpdate = true;
    this.moteColorAttr.needsUpdate = true;
  }

  _updateCoastalMist(elapsedSec, dt, focusX, focusZ, timeVis, rainNorm) {
    const mistOpacity = 0.045 * timeVis + 0.11 * rainNorm;
    if (mistOpacity <= 0.012) {
      this.coastalMist.visible = false;
      return;
    }
    this.coastalMist.visible = true;
    this.mistMat.opacity = mistOpacity;

    const pos = this.mistPosAttr.array;
    for (let i = 0; i < MIST_COUNT; i++) {
      let mx = this.mistX[i] + (this.rainWindX * 0.35 - 0.3) * this.mistDrift[i] * dt;
      let mz = this.mistZ[i] + (this.rainWindZ * 0.35 + 0.2) * this.mistDrift[i] * dt;

      const relX =
        ((((mx - focusX + MIST_HALF_SPAN) % MIST_SPAN) + MIST_SPAN) % MIST_SPAN) -
        MIST_HALF_SPAN;
      const relZ =
        ((((mz - focusZ + MIST_HALF_SPAN) % MIST_SPAN) + MIST_SPAN) % MIST_SPAN) -
        MIST_HALF_SPAN;

      mx = focusX + relX;
      mz = focusZ + relZ;
      this.mistX[i] = mx;
      this.mistZ[i] = mz;

      const idx3 = i * 3;
      pos[idx3] = mx;
      pos[idx3 + 1] = this.mistY[i] + Math.sin(elapsedSec * 0.4 + i) * 0.45;
      pos[idx3 + 2] = mz;
    }
    this.mistPosAttr.needsUpdate = true;
  }

  _updateNeonRain(dt, focusX, focusZ) {
    const targetAlpha = this.rainEnabled ? 0.58 : 0;
    const fadeStep = dt * 2.4;
    if (this.rainAlpha < targetAlpha) {
      this.rainAlpha = Math.min(targetAlpha, this.rainAlpha + fadeStep);
    } else if (this.rainAlpha > targetAlpha) {
      this.rainAlpha = Math.max(targetAlpha, this.rainAlpha - fadeStep);
    }

    if (this.rainAlpha <= 0.004) {
      this.rainLines.visible = false;
      return;
    }

    this.rainLines.visible = true;
    this.rainMat.opacity = this.rainAlpha;

    const pos = this.rainPosAttr.array;
    const windX = this.rainWindX;
    const windZ = this.rainWindZ;

    for (let i = 0; i < RAIN_COUNT; i++) {
      const spd = this.rainSpeed[i];
      let x = this.rainX[i] + windX * dt;
      let y = this.rainY[i] - spd * dt;
      let z = this.rainZ[i] + windZ * dt;

      if (y < 0) {
        y += RAIN_HEIGHT;
      }

      // Smooth modular wrap centered tightly around (focusX, focusZ)
      const relX =
        ((((x - focusX + RAIN_HALF_SPAN) % RAIN_SPAN) + RAIN_SPAN) % RAIN_SPAN) -
        RAIN_HALF_SPAN;
      const relZ =
        ((((z - focusZ + RAIN_HALF_SPAN) % RAIN_SPAN) + RAIN_SPAN) % RAIN_SPAN) -
        RAIN_HALF_SPAN;

      x = focusX + relX;
      z = focusZ + relZ;

      this.rainX[i] = x;
      this.rainY[i] = y;
      this.rainZ[i] = z;

      // Streak vector aligned with slanted rain velocity
      const lenScale = this.rainLen[i] / spd;
      const dx = windX * lenScale;
      const dy = -this.rainLen[i];
      const dz = windZ * lenScale;

      const idx6 = i * 6;
      pos[idx6] = x;
      pos[idx6 + 1] = y;
      pos[idx6 + 2] = z;
      pos[idx6 + 3] = x + dx;
      pos[idx6 + 4] = Math.max(0.02, y + dy);
      pos[idx6 + 5] = z + dz;
    }

    this.rainPosAttr.needsUpdate = true;
  }

  update(elapsedSec, dt, focusX = 0, focusZ = 0) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    const safeElapsed = Number.isFinite(elapsedSec) ? elapsedSec : 0;
    const fx = Number.isFinite(focusX) ? focusX : 0;
    const fz = Number.isFinite(focusZ) ? focusZ : 0;
    this._frameCounter = (this._frameCounter + 1) | 0;

    // Distance-cull & skip CPU updates for distant Solmar Beach seagulls (x: 68..130, z: -102..94)
    const sgDx = fx - 99;
    const sgDistSq = sgDx * sgDx + fz * fz;
    if (sgDistSq <= 340 * 340) {
      this.seagullGroup.visible = true;
      if (sgDistSq <= 260 * 260 || (this._frameCounter & 1) === 0) {
        this._updateSeagulls(safeElapsed);
      }
    } else {
      this.seagullGroup.visible = false;
    }

    const timeVis = this._computeTimeVisibility();
    this._updateNeonRain(safeDt, fx, fz);
    const rainNorm = THREE.MathUtils.clamp(this.rainAlpha / 0.58, 0, 1);

    this._updateDustMotes(safeElapsed, safeDt, fx, fz, timeVis, rainNorm);
    this._updateCoastalMist(safeElapsed, safeDt, fx, fz, timeVis, rainNorm);

    // Tropical Miami storm lightning flashes, 0.14s vertical sky bolt & rolling thunder cues
    this.lightningFlash = Math.max(0, this.lightningFlash - safeDt * 3.1);
    let thunderTriggered = false;
    if (this.rainEnabled) {
      this._nextLightningTimer -= safeDt;
      if (this._nextLightningTimer <= 0) {
        this.lightningFlash = 0.88;
        thunderTriggered = true;
        this._nextLightningTimer = 8.5 + Math.random() * 7.0;
        this._triggerLightningBolt(fx, fz);
      }
    }

    if (this._boltTimer > 0) {
      this._boltTimer = Math.max(0, this._boltTimer - safeDt);
      const u = this._boltTimer / BOLT_FLASH_DURATION;
      const flicker = u > 0.65 ? 1.0 : u > 0.45 ? 0.35 : u / 0.45;
      this.lightningBoltMat.opacity = flicker;
      this.lightningCloudGlowMat.opacity = flicker * 0.55;
      this.lightningBoltGroup.visible = this._boltTimer > 0;
    } else if (this.lightningBoltGroup.visible) {
      this.lightningBoltGroup.visible = false;
    }

    this._atmoResult.lightningFlash = this.lightningFlash;
    this._atmoResult.thunderTriggered = thunderTriggered;
    return this._atmoResult;
  }

  dispose() {
    this.scene.remove(this.root);
    for (const g of this.disposables.geometries) g.dispose();
    for (const m of this.disposables.materials) m.dispose();
    for (const t of this.disposables.textures) t.dispose();
    this.disposables.geometries = [];
    this.disposables.materials = [];
    this.disposables.textures = [];
    this.seagulls = [];
  }
}
