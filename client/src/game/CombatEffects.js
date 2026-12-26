import * as THREE from 'three';

const TRACER_POOL_SIZE = 24;
const FLASH_ORB_POOL_SIZE = 16;
const MUZZLE_LIGHT_POOL_SIZE = 2;
const SPARK_POOL_SIZE = 96;
const SMOKE_POOL_SIZE = 48;
const SKID_POOL_SIZE = 90;
const FLOAT_TEXT_POOL_SIZE = 16;

const MUZZLE_LIGHT_INTENSITY = 16;
const MUZZLE_LIGHT_DISTANCE = 12;
const MUZZLE_LIGHT_DURATION = 0.07; // 70ms crisp muzzle flash illumination
const SKID_LIFETIME = 8.0; // Fades smoothly over 8s
const SKID_Y = 0.055;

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
  const ctx = canvas.getContext('2d');

  // Soft vertical alpha gradient so adjacent drift segments blend cleanly
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(18, 14, 22, 0)');
  grad.addColorStop(0.18, 'rgba(16, 13, 20, 0.92)');
  grad.addColorStop(0.82, 'rgba(16, 13, 20, 0.92)');
  grad.addColorStop(1, 'rgba(18, 14, 22, 0)');

  ctx.fillStyle = grad;
  // Twin subtle rubber tread bands
  ctx.fillRect(6, 0, 22, 64);
  ctx.fillRect(36, 0, 22, 64);

  // Inner faint smear between treads
  ctx.fillStyle = 'rgba(20, 16, 26, 0.42)';
  ctx.fillRect(28, 6, 8, 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftPuffTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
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

// Fully pooled GPU-light 60 FPS combat & vehicle VFX:
// neon tracers, muzzle flash orbs + real PointLight illumination, impact & wall scrape sparks,
// drift smoke puffs, fading asphalt skid marks, and rising CanvasTexture floating text popups.
export class CombatEffects {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'CombatEffects';
    this.scene.add(this.root);

    // Shared geometries & textures
    this.flashGeo = new THREE.SphereGeometry(0.24, 6, 6);
    this.sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.24);
    this.puffTex = createSoftPuffTexture();
    this.skidGeo = new THREE.PlaneGeometry(0.42, 1.38);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidTex = createSkidTexture();

    this._initMuzzleLights();
    this._initTracerPool();
    this._initFlashOrbPool();
    this._initSparkPool();
    this._initSmokePool();
    this._initSkidPool();
    this._initFloatingTextPool();
  }

  _initMuzzleLights() {
    this.muzzleLights = [];
    this.muzzleLightCursor = 0;

    for (let i = 0; i < MUZZLE_LIGHT_POOL_SIZE; i++) {
      const light = new THREE.PointLight(0xffd166, 0, MUZZLE_LIGHT_DISTANCE, 2);
      light.position.set(0, -100, 0);
      this.scene.add(light);
      this.muzzleLights.push({
        light,
        active: false,
        life: 0,
        maxLife: MUZZLE_LIGHT_DURATION,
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
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe484,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.flashGeo, mat);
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

  _initSmokePool() {
    this.smokes = [];
    this.smokeCursor = 0;

    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.puffTex,
        color: 0xff2a85,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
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

  _initSkidPool() {
    this.skids = [];
    this.skidCursor = 0;

    for (let i = 0; i < SKID_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.skidTex,
        color: 0x18141e,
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
        life: 0,
        maxLife: SKID_LIFETIME,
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
      const ctx = canvas.getContext('2d');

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

  _triggerMuzzleLight(origin, weaponId) {
    const slot = this.muzzleLights[this.muzzleLightCursor];
    this.muzzleLightCursor = (this.muzzleLightCursor + 1) % MUZZLE_LIGHT_POOL_SIZE;

    const hex = weaponId === 'smg' ? 0x00f0ff : 0xffd166;
    slot.light.color.setHex(hex);
    slot.light.position.set(origin.x, origin.y, origin.z);
    slot.light.distance = MUZZLE_LIGHT_DISTANCE;
    slot.light.intensity = MUZZLE_LIGHT_INTENSITY;
    slot.life = MUZZLE_LIGHT_DURATION;
    slot.maxLife = MUZZLE_LIGHT_DURATION;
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

    // 2. Pooled muzzle flash orb at barrel
    const fSlot = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % FLASH_ORB_POOL_SIZE;
    fSlot.mesh.position.set(origin.x, origin.y, origin.z);
    fSlot.mesh.scale.setScalar(1.5);
    fSlot.mat.color.setHex(isSmg ? 0x7ef9ff : 0xffe484);
    fSlot.mat.opacity = 0.95;
    fSlot.mesh.visible = true;
    fSlot.life = 0.06;
    fSlot.maxLife = 0.06;
    fSlot.active = true;

    // 3. Pooled dynamic Muzzle Flash PointLight (gold/cyan, intensity 16, distance 12, 70ms fade)
    this._triggerMuzzleLight(origin, weaponId);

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

  spawnDriftPuff(x, z, neonHex = '#ff2a85') {
    const slot = this.smokes[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % SMOKE_POOL_SIZE;

    slot.mesh.position.set(x, 0.2, z);
    slot.mesh.scale.set(0.48, 0.48, 1);
    slot.mat.color.set(neonHex);
    slot.mat.opacity = 0.42;
    slot.mesh.visible = true;
    slot.vx = (Math.random() - 0.5) * 1.1;
    slot.vy = 0.42 + Math.random() * 0.35;
    slot.vz = (Math.random() - 0.5) * 1.1;
    slot.startOpacity = 0.42;
    slot.life = 0.34;
    slot.maxLife = 0.34;
    slot.active = true;
  }

  spawnSkidMark(x, z, yaw = 0) {
    const slot = this.skids[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % SKID_POOL_SIZE;

    slot.mesh.position.set(x, SKID_Y, z);
    slot.mesh.rotation.set(0, yaw, 0);
    slot.mat.opacity = 0.62;
    slot.mesh.visible = true;
    slot.life = SKID_LIFETIME;
    slot.maxLife = SKID_LIFETIME;
    slot.active = true;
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
    ctx.strokeStyle = '#120824';
    ctx.strokeText(label, canvas.width * 0.5, canvas.height * 0.52);

    // Bright neon fill
    ctx.shadowColor = cssColor;
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = cssColor;
    ctx.fillText(label, canvas.width * 0.5, canvas.height * 0.52);

    // Subtle white inner specular highlight
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillText(label, canvas.width * 0.5, canvas.height * 0.50);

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

  update(dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    if (safeDt <= 0) return;

    // 1. Muzzle Flash PointLights (70ms rapid attenuation)
    for (let i = 0; i < MUZZLE_LIGHT_POOL_SIZE; i++) {
      const m = this.muzzleLights[i];
      if (!m.active) continue;
      m.life -= safeDt;
      if (m.life <= 0) {
        m.active = false;
        m.light.intensity = 0;
      } else {
        const ratio = m.life / m.maxLife;
        m.light.intensity = MUZZLE_LIGHT_INTENSITY * ratio * ratio;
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
        f.mat.opacity = ratio;
        const s = 0.6 + ratio * 1.1;
        f.mesh.scale.setScalar(s);
      }
    }

    // 4. Bullet impact + wall scrape sparks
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
      const sc = 0.48 + (1 - ratio) * 0.85;
      p.mesh.scale.set(sc, sc, 1);
      p.mat.opacity = ratio * ratio * p.startOpacity;
    }

    // 6. Tire skid marks (fade smoothly over 8s)
    for (let i = 0; i < SKID_POOL_SIZE; i++) {
      const k = this.skids[i];
      if (!k.active) continue;
      k.life -= safeDt;
      if (k.life <= 0) {
        k.active = false;
        k.mesh.visible = false;
        continue;
      }
      const ratio = k.life / k.maxLife;
      // Hold strong rubber contrast briefly, then fade smoothly to 0
      const fade = ratio > 0.75 ? 1 : ratio / 0.75;
      k.mat.opacity = 0.62 * fade;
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
  }

  dispose() {
    this.scene.remove(this.root);

    for (const m of this.muzzleLights) {
      this.scene.remove(m.light);
    }
    this.muzzleLights = [];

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

    for (const k of this.skids) k.mat.dispose();
    this.skids = [];

    for (const ft of this.floatingTexts) {
      ft.tex.dispose();
      ft.mat.dispose();
    }
    this.floatingTexts = [];

    this.flashGeo.dispose();
    this.sparkGeo.dispose();
    this.puffTex.dispose();
    this.skidGeo.dispose();
    this.skidTex.dispose();
  }
}
