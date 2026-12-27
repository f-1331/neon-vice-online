import * as THREE from 'three';
import { BUILDINGS, INITIAL_PICKUPS, PAY_N_SPRAY, ROADS } from '../config/worldData';
import { CharacterRig } from './CharacterMesh';
import { OUTFITS } from '../config/outfits';
import {
  createArtDecoFacadeTexture,
  createAsphaltTextures,
  createBeachSandTexture,
  createPalmBarkTexture,
  createSidewalkTexture,
} from './ProceduralTextures';

function createNeonSignTexture(text, neonColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#120826';
  ctx.fillRect(0, 0, 512, 128);

  // Outer glowing border
  ctx.strokeStyle = neonColor;
  ctx.lineWidth = 8;
  ctx.shadowColor = neonColor;
  ctx.shadowBlur = 18;
  ctx.strokeRect(10, 10, 492, 108);

  // Neon text
  ctx.font = '900 50px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = neonColor;
  ctx.shadowBlur = 24;
  ctx.fillText(text, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPalmFrondTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  const midY = 128;

  // Central woody-green palm stem (rachis) tapering from base to feather tip
  const stemGrad = ctx.createLinearGradient(0, midY, 504, midY);
  stemGrad.addColorStop(0, '#6a7d2b');
  stemGrad.addColorStop(0.45, '#4da33b');
  stemGrad.addColorStop(1, '#79d44e');
  ctx.fillStyle = stemGrad;
  ctx.beginPath();
  ctx.moveTo(2, midY - 6);
  ctx.lineTo(498, midY - 1.5);
  ctx.lineTo(504, midY);
  ctx.lineTo(498, midY + 1.5);
  ctx.lineTo(2, midY + 6);
  ctx.closePath();
  ctx.fill();

  // 28 crisp angled tropical leaflets on each side of the stem
  const leafletCount = 28;
  for (let i = 0; i < leafletCount; i++) {
    const t = i / (leafletCount - 1);
    const bx = 18 + t * 468;
    const envelope = Math.pow(Math.sin(t * Math.PI * 0.92 + 0.14), 0.72) * (1 - 0.14 * t);
    const len = 114 * envelope;
    const halfBase = 4.6 * (1 - 0.35 * t);
    // Sweep angle gets tighter toward the frond tip
    const sweep = 0.78 + t * 0.44;

    for (const side of [-1, 1]) {
      const tipX = bx + Math.sin(sweep) * len;
      const tipY = midY + side * Math.cos(sweep) * len;
      const ctrlX = bx + Math.sin(sweep * 0.72) * len * 0.56;
      const ctrlY = midY + side * Math.cos(sweep * 0.65) * len * 0.58;

      const leafGrad = ctx.createLinearGradient(bx, midY, tipX, tipY);
      const warmShift = (i % 3 === 0) ? 1 : 0;
      leafGrad.addColorStop(0, '#166b34');
      leafGrad.addColorStop(0.48, warmShift ? '#2fb84d' : '#249e46');
      leafGrad.addColorStop(0.85, warmShift ? '#78d94c' : '#57c947');
      leafGrad.addColorStop(1, '#a3e65c');

      ctx.fillStyle = leafGrad;
      ctx.beginPath();
      ctx.moveTo(bx - halfBase * 0.65, midY + side * 2);
      ctx.quadraticCurveTo(ctrlX - 3, ctrlY, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX + 4, ctrlY - side * 4, bx + halfBase * 1.15, midY + side * 2);
      ctx.closePath();
      ctx.fill();

      // Subtle sunlit center vein along each leaflet
      ctx.strokeStyle = 'rgba(210, 255, 145, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 1, midY + side * 2);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();
    }
  }

  // Final delicate feathered tip leaflet
  ctx.fillStyle = '#75d64e';
  ctx.beginPath();
  ctx.moveTo(476, midY - 3);
  ctx.lineTo(510, midY);
  ctx.lineTo(476, midY + 3);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createStripedAwningTexture(stripeHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const stripes = 8;
  const w = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeHex : '#fff7ed';
    ctx.fillRect(i * w, 0, w, 128);
  }
  // Subtle woven canvas shading + lower trim shadow
  const shade = ctx.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, 'rgba(255,255,255,0.14)');
  shade.addColorStop(0.78, 'rgba(0,0,0,0.04)');
  shade.addColorStop(1, 'rgba(15,8,35,0.28)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLobbyStorefrontTexture(accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  // Dark Art Deco marble base frame
  ctx.fillStyle = '#1b132e';
  ctx.fillRect(0, 0, 512, 192);

  // Warm glowing hotel lobby interior glass bays
  const bays = 5;
  const pad = 12;
  const bayW = (512 - pad * (bays + 1)) / bays;

  for (let i = 0; i < bays; i++) {
    const x = pad + i * (bayW + pad);
    const isDoor = i === 2;
    const topY = isDoor ? 22 : 28;
    const h = isDoor ? 164 : 132;

    const glow = ctx.createLinearGradient(x, topY, x, topY + h);
    if (isDoor) {
      glow.addColorStop(0, '#fff3c4');
      glow.addColorStop(0.45, '#ffbe6b');
      glow.addColorStop(1, '#d97706');
    } else {
      glow.addColorStop(0, '#ffe8a8');
      glow.addColorStop(0.55, '#f59e42');
      glow.addColorStop(1, '#7c2d12');
    }
    ctx.fillStyle = glow;
    ctx.fillRect(x, topY, bayW, h);

    // Subtle interior silhouette (potted palm / lobby chandelier warmth)
    ctx.fillStyle = 'rgba(42, 18, 58, 0.24)';
    if (!isDoor) {
      ctx.fillRect(x + bayW * 0.14, topY + h * 0.62, bayW * 0.72, h * 0.38);
      ctx.beginPath();
      ctx.arc(x + bayW * 0.5, topY + h * 0.44, bayW * 0.18, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Double brass hotel entrance doors
      ctx.strokeStyle = '#3b1d0f';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 4, topY + 26, bayW - 8, h - 28);
      ctx.beginPath();
      ctx.moveTo(x + bayW / 2, topY + 26);
      ctx.lineTo(x + bayW / 2, topY + h);
      ctx.stroke();
      // Gold door handles
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + bayW / 2 - 8, topY + h * 0.55, 4, 20);
      ctx.fillRect(x + bayW / 2 + 4, topY + h * 0.55, 4, 20);
    }

    // Art Deco brass transom bar & diagonal glass sheen
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(x, topY + 22, bayW, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(x, topY + h);
    ctx.lineTo(x + bayW * 0.38, topY);
    ctx.lineTo(x + bayW * 0.52, topY);
    ctx.lineTo(x + bayW * 0.14, topY + h);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp neon lobby accent trim along transom top
  ctx.fillStyle = accentHex;
  ctx.fillRect(8, 8, 496, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodPlankTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9c714e';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal weathered pier planks with subtle color variation & seam gaps
  const plankH = 24;
  for (let y = 0; y < 256; y += plankH) {
    const shade = ((y * 17) % 24) - 12;
    ctx.fillStyle = `rgb(${156 + shade}, ${112 + Math.round(shade * 0.8)}, ${78 + Math.round(shade * 0.6)})`;
    ctx.fillRect(0, y, 256, plankH - 2);
    // Plank seam
    ctx.fillStyle = 'rgba(32, 18, 10, 0.68)';
    ctx.fillRect(0, y + plankH - 2, 256, 2);
    // Subtle grain streaks
    ctx.fillStyle = 'rgba(255, 232, 205, 0.08)';
    ctx.fillRect(0, y + 4, 256, 2);
    ctx.fillStyle = 'rgba(45, 24, 12, 0.1)';
    ctx.fillRect(0, y + 12, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createUmbrellaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  // Crisp white/tinted wedges that multiply cleanly with per-instance color
  const panels = 8;
  const pw = 256 / panels;
  for (let i = 0; i < panels; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#d8d8e6';
    ctx.fillRect(i * pw, 0, pw, 64);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, 56, 256, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSurfboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Bright base multiplied by per-instance vibrant 80s neon tint
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 256);

  // Classic 80s center racing stripe + twin chevron accents
  ctx.fillStyle = '#fff5cc';
  ctx.fillRect(54, 0, 20, 256);
  ctx.fillStyle = '#1e1336';
  ctx.fillRect(50, 0, 4, 256);
  ctx.fillRect(74, 0, 4, 256);

  // Retro diagonal band across middle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 108);
  ctx.lineTo(128, 76);
  ctx.lineTo(128, 104);
  ctx.lineTo(0, 136);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ViceCityWorld {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.oceanUniforms = null;
    this.skyUniforms = null;
    this.palmUniforms = { uPalmTime: { value: 0 } };
    this.hemiLight = null;
    this.sunLight = null;
    this.neonPointLights = [];
    this.atmosphereIndex = 0; // 0: Sunset, 1: Neon Night, 2: Tropical Day
    this.yachts = [];
    this.citizens = [];
    this.trafficLights = [];
    this.aviationBeacons = [];
    this.pickupMeshes = new Map();
    this.missionBeacon = null;
    this.disposables = [];

    this._buildSkyAndLighting();
    this._buildTerrainOceanAndBeach();
    this._buildOceanPier();
    this._buildRoadsAndSidewalks();
    this._buildNeonStreetGlow();
    this._buildBuildings();
    this._buildCentralPlaza();
    this._buildPayNSprayGarage();
    this._buildOceanYachts();
    this._buildTrafficLightsAndBenches();
    this._buildPickups();
    this._buildAmbientCitizens();
    this._buildMissionBeacon();
    this._buildInstancedPalms();
    this._buildInstancedStreetLamps();
  }

  _track(obj) {
    this.disposables.push(obj);
    return obj;
  }

  _buildSkyAndLighting() {
    // Authentic 1986 GTA Vice City Golden-Hour Tropical Miami Sky Dome with Drifting Sunlit Clouds
    const skyGeo = this._track(new THREE.SphereGeometry(520, 32, 20));
    this.skyUniforms = {
      uTime: { value: 0 },
      topColor: { value: new THREE.Color('#1878be') },
      midColor: { value: new THREE.Color('#ff8f8a') },
      horizonColor: { value: new THREE.Color('#ffd380') },
      glowColor: { value: new THREE.Color('#fff2ba') },
      cloudLight: { value: new THREE.Color('#fff7e2') },
      cloudShade: { value: new THREE.Color('#d26d95') },
      starStrength: { value: 0.0 },
      sunDir: { value: new THREE.Vector3(0.92, 0.18, -0.34).normalize() },
    };
    const skyMat = this._track(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: this.skyUniforms,
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 topColor;
          uniform vec3 midColor;
          uniform vec3 horizonColor;
          uniform vec3 glowColor;
          uniform vec3 cloudLight;
          uniform vec3 cloudShade;
          uniform float starStrength;
          uniform vec3 sunDir;
          varying vec3 vWorldDir;
          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }
          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }
          float fbm(vec2 p) {
            float v = 0.0;
            float a = 0.5;
            for (int i = 0; i < 4; i++) {
              v += a * noise(p);
              p = p * 2.04 + vec2(13.7, 7.3);
              a *= 0.5;
            }
            return v;
          }
          void main() {
            vec3 dir = normalize(vWorldDir);
            float h = clamp(dir.y, 0.0, 1.0);
            vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.26, h));
            col = mix(col, topColor, smoothstep(0.22, 0.72, h));
            float sunAmt = max(dot(dir, sunDir), 0.0);
            col += glowColor * pow(sunAmt, 8.0) * 0.6;
            // Drifting volumetric sunlit Miami coastal clouds (lush cumulus layers)
            if (h > 0.025) {
              vec2 cloudUv = dir.xz / (h + 0.22) * 1.35 + vec2(uTime * 0.008, -uTime * 0.004);
              float n = fbm(cloudUv);
              float detail = fbm(cloudUv * 2.1 - vec2(uTime * 0.012, 0.0));
              float density = n * 0.72 + detail * 0.28;
              float cloudMask = smoothstep(0.43, 0.71, density) * smoothstep(0.025, 0.12, h) * (1.0 - smoothstep(0.58, 0.94, h));
              float sunRim = pow(sunAmt, 2.5) * 0.65 + 0.35;
              vec3 cCol = mix(cloudShade, cloudLight, clamp(density * 0.85 + sunRim * 0.45, 0.0, 1.0));
              col = mix(col, cCol, cloudMask * 0.86);
            }
            // Crisp evening stars (only visible in Twilight / Midnight modes)
            if (starStrength > 0.05 && h > 0.28) {
              vec2 starUv = floor(dir.xz / (h + 0.1) * 90.0);
              float s = hash(starUv);
              if (s > 0.994) {
                col += vec3(0.95, 0.94, 1.0) * smoothstep(0.28, 0.6, h) * starStrength;
              }
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    this.group.add(new THREE.Mesh(skyGeo, skyMat));

    // Warm Golden Miami Coastal Sun over the Atlantic Ocean
    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 256;
    sunCanvas.height = 256;
    const sctx = sunCanvas.getContext('2d');
    const halo = sctx.createRadialGradient(128, 128, 20, 128, 128, 126);
    halo.addColorStop(0.0, 'rgba(255, 252, 224, 1.0)');
    halo.addColorStop(0.36, 'rgba(255, 232, 152, 0.95)');
    halo.addColorStop(0.58, 'rgba(255, 168, 108, 0.52)');
    halo.addColorStop(1.0, 'rgba(255, 120, 130, 0.0)');
    sctx.fillStyle = halo;
    sctx.fillRect(0, 0, 256, 256);
    const sunTex = this._track(new THREE.CanvasTexture(sunCanvas));
    sunTex.colorSpace = THREE.SRGBColorSpace;
    const sunMat = this._track(
      new THREE.SpriteMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false })
    );
    const sunSprite = new THREE.Sprite(sunMat);
    sunSprite.position.set(360, 74, -120);
    sunSprite.scale.set(118, 118, 1);
    this.group.add(sunSprite);

    // Light airy Miami golden-hour coastal haze (NOT dark purple mud!)
    this.scene.fog = new THREE.FogExp2('#f4b496', 0.0021);

    // Bright sky-to-sand Hemisphere ambient light
    this.hemiLight = new THREE.HemisphereLight('#9be0ff', '#d6a87c', 1.15);
    this.group.add(this.hemiLight);

    // Warm golden directional Miami sunlight
    const dir = new THREE.DirectionalLight('#ffebb8', 2.25);
    this.sunLight = dir;
    dir.position.set(140, 96, -55);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 2048;
    dir.shadow.mapSize.height = 2048;
    dir.shadow.camera.near = 20;
    dir.shadow.camera.far = 380;
    const d = 145;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    dir.shadow.bias = -0.0005;
    this.group.add(dir);

    // Soft warm coastal bounce fill from city side
    const cityFill = new THREE.DirectionalLight('#8ce0ff', 0.42);
    cityFill.position.set(-120, 50, 90);
    this.group.add(cityFill);
  }

  _buildTerrainOceanAndBeach() {
    // Base city ground concrete slab (X: -165 to 56) — warm sunlit Miami limestone concrete
    const cityGroundGeo = this._track(new THREE.PlaneGeometry(230, 340));
    const cityGroundMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#9c958b', roughness: 0.92 })
    );
    const cityGround = new THREE.Mesh(cityGroundGeo, cityGroundMat);
    cityGround.rotation.x = -Math.PI / 2;
    cityGround.position.set(-59, -0.02, 0);
    cityGround.receiveShadow = true;
    this.group.add(cityGround);

    // Ocean Beach Sunlit Concrete Promenade + Iconic Tropical Bermuda Grass Park Strip (Lummus Park!)
    const boardwalkGeo = this._track(new THREE.BoxGeometry(6.5, 0.24, 310));
    const boardwalkMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e2d5c1', roughness: 0.85 })
    );
    const boardwalk = new THREE.Mesh(boardwalkGeo, boardwalkMat);
    boardwalk.position.set(53.25, 0.04, 0);
    boardwalk.receiveShadow = true;
    this.group.add(boardwalk);

    // Lush Sunlit Miami Beach Tropical Grass Strip between Promenade & Golden Sand (X: 56.5 to 63.0)
    const grassGeo = this._track(new THREE.BoxGeometry(6.5, 0.22, 310));
    const grassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#4ea242', roughness: 0.92 })
    );
    const grassStrip = new THREE.Mesh(grassGeo, grassMat);
    grassStrip.position.set(59.75, 0.03, 0);
    grassStrip.receiveShadow = true;
    this.group.add(grassStrip);

    // Clean white Art Deco seawall curb along beach edge
    const beachCurb = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(0.45, 0.3, 310)),
      this._track(new THREE.MeshStandardMaterial({ color: '#f3ede2', roughness: 0.78 }))
    );
    beachCurb.position.set(63.1, 0.08, 0);
    beachCurb.receiveShadow = true;
    this.group.add(beachCurb);

    // Golden Miami Beach Sand with Procedural Wind-Swept Ripples (X: 62 to 118)
    const beachGeo = this._track(new THREE.PlaneGeometry(60, 340));
    const sandTex = this._track(createBeachSandTexture());
    const beachMat = this._track(
      new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.92 })
    );
    const beach = new THREE.Mesh(beachGeo, beachMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(91, -0.04, 0);
    beach.receiveShadow = true;
    this.group.add(beach);

    // Animated Caribbean Turquoise Atlantic Ocean (X: 105 to 520)
    const oceanGeo = this._track(new THREE.PlaneGeometry(540, 820, 40, 40));
    this.oceanUniforms = {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#095c8f') },
      uShallowColor: { value: new THREE.Color('#19c6ce') },
      uSunReflect: { value: new THREE.Color('#ffe08a') },
    };
    const oceanMat = this._track(
      new THREE.ShaderMaterial({
        uniforms: this.oceanUniforms,
        vertexShader: `
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float wave = sin(pos.x * 0.12 + uTime * 1.6) * 0.16 + cos(pos.y * 0.1 + uTime * 1.2) * 0.14;
            pos.z += wave;
            vec4 wp = modelMatrix * vec4(pos, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uDeepColor;
          uniform vec3 uShallowColor;
          uniform vec3 uSunReflect;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            float shoreFactor = smoothstep(106.0, 145.0, vWorldPos.x);
            vec3 col = mix(uShallowColor, uDeepColor, shoreFactor);
            // Sunset reflection shimmer path across the water
            float shimmer = sin(vWorldPos.x * 0.35 - uTime * 2.4) * sin(vWorldPos.z * 0.25 + uTime * 1.5);
            float sunBand = exp(-pow((vWorldPos.z + 55.0) * 0.011, 2.0));
            col += uSunReflect * sunBand * (0.28 + max(0.0, shimmer) * 0.35);
            // White shoreline surf foam near x=108
            float foam = (1.0 - smoothstep(105.0, 111.5, vWorldPos.x)) * (0.65 + 0.35 * sin(vWorldPos.z * 0.3 + uTime * 2.5));
            col = mix(col, vec3(0.95, 0.96, 1.0), clamp(foam, 0.0, 0.7));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(374, -0.22, 0);
    this.group.add(ocean);

    // Western Bay Water beyond Bayfront Ave for visual closure
    const bayGeo = this._track(new THREE.PlaneGeometry(320, 820));
    const bayMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#141e46', roughness: 0.25, metalness: 0.4 })
    );
    const bay = new THREE.Mesh(bayGeo, bayMat);
    bay.rotation.x = -Math.PI / 2;
    bay.position.set(-315, -0.28, 0);
    this.group.add(bay);

    // Classic Pastel Lifeguard Towers, Instanced Striped Beach Umbrellas, Lounge Chairs & Upright Surfboards
    this._addLifeguardTower(84, -18);
    this._addLifeguardTower(84, 62);
    this._buildLivelyBeachProps();
  }

  _buildLivelyBeachProps() {
    const umbrellaColors = ['#ff2a85', '#00f0ff', '#ffb347', '#c84bff', '#38bdf8'];
    const placements = [];
    for (let i = 0; i < 14; i++) {
      const uz = -115 + i * 18;
      // Keep clear of the Ocean Beach Pier approach at z = -18
      if (Math.abs(uz + 18) < 8) continue;
      const ux = 74 + (i % 3) * 6;
      placements.push({ x: ux, z: uz, color: umbrellaColors[i % umbrellaColors.length], idx: i });
    }

    const uCount = placements.length;
    const poleGeo = this._track(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 6));
    poleGeo.translate(0, 1.275, 0);
    const poleMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.45, roughness: 0.35 })
    );

    const canopyGeo = this._track(new THREE.ConeGeometry(1.8, 0.62, 10));
    canopyGeo.translate(0, 2.55, 0);
    const umbrellaTex = this._track(createUmbrellaTexture());
    const canopyMat = this._track(
      new THREE.MeshStandardMaterial({ map: umbrellaTex, roughness: 0.55 })
    );

    const poles = this._track(new THREE.InstancedMesh(poleGeo, poleMat, uCount));
    const canopies = this._track(new THREE.InstancedMesh(canopyGeo, canopyMat, uCount));
    canopies.castShadow = true;

    // Paired Beach Lounge Chairs beside each umbrella (2 chairs per umbrella, instanced)
    const chairCount = uCount * 2;
    const chairFrameGeo = this._track(new THREE.BoxGeometry(1.85, 0.12, 0.72));
    chairFrameGeo.translate(0, 0.24, 0);
    const chairFrameMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45, metalness: 0.2 })
    );
    const chairPadGeo = this._track(new THREE.BoxGeometry(1.75, 0.1, 0.64));
    chairPadGeo.translate(0, 0.33, 0);
    const chairBackGeo = this._track(new THREE.BoxGeometry(0.68, 0.1, 0.64));
    chairBackGeo.rotateZ(0.58);
    chairBackGeo.translate(-0.78, 0.56, 0);
    const chairPadMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 })
    );

    const chairFrames = this._track(new THREE.InstancedMesh(chairFrameGeo, chairFrameMat, chairCount));
    const chairPads = this._track(new THREE.InstancedMesh(chairPadGeo, chairPadMat, chairCount));
    const chairBacks = this._track(new THREE.InstancedMesh(chairBackGeo, chairPadMat, chairCount));
    chairFrames.castShadow = true;

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    placements.forEach((p, i) => {
      dummy.position.set(p.x, -0.02, p.z);
      dummy.rotation.set(0.06, (i * 0.85) % (Math.PI * 2), -0.08);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      canopies.setMatrixAt(i, dummy.matrix);
      tmpColor.set(p.color);
      canopies.setColorAt(i, tmpColor);

      // Two lounge chairs nestled beside the umbrella facing the sunset ocean (+X)
      for (let side = 0; side < 2; side++) {
        const ci = i * 2 + side;
        const cz = p.z + (side === 0 ? -1.15 : 1.15);
        const cx = p.x + 0.95;
        dummy.position.set(cx, -0.02, cz);
        dummy.rotation.set(0, (side === 0 ? 0.12 : -0.14) + ((i % 3) - 1) * 0.06, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        chairFrames.setMatrixAt(ci, dummy.matrix);
        chairPads.setMatrixAt(ci, dummy.matrix);
        chairBacks.setMatrixAt(ci, dummy.matrix);
        chairPads.setColorAt(ci, tmpColor);
        chairBacks.setColorAt(ci, tmpColor);
      }
    });

    poles.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    chairFrames.instanceMatrix.needsUpdate = true;
    chairPads.instanceMatrix.needsUpdate = true;
    chairBacks.instanceMatrix.needsUpdate = true;
    if (chairPads.instanceColor) chairPads.instanceColor.needsUpdate = true;
    if (chairBacks.instanceColor) chairBacks.instanceColor.needsUpdate = true;
    this.group.add(poles, canopies, chairFrames, chairPads, chairBacks);

    // Colorful 1980s Surfboards planted upright in the golden sand (InstancedMesh)
    const surfShape = new THREE.Shape();
    surfShape.moveTo(0, 0);
    surfShape.quadraticCurveTo(0.32, 0.55, 0.28, 1.45);
    surfShape.quadraticCurveTo(0.18, 2.05, 0, 2.32);
    surfShape.quadraticCurveTo(-0.18, 2.05, -0.28, 1.45);
    surfShape.quadraticCurveTo(-0.32, 0.55, 0, 0);

    const surfGeo = this._track(
      new THREE.ExtrudeGeometry(surfShape, {
        depth: 0.075,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 2,
      })
    );
    surfGeo.center();
    surfGeo.translate(0, 1.05, 0);

    // Normalize UVs on surfGeo so racing stripe texture wraps cleanly
    const sPos = surfGeo.attributes.position;
    const sUvs = new Float32Array(sPos.count * 2);
    for (let i = 0; i < sPos.count; i++) {
      sUvs[i * 2] = (sPos.getX(i) + 0.34) / 0.68;
      sUvs[i * 2 + 1] = sPos.getY(i) / 2.35;
    }
    surfGeo.setAttribute('uv', new THREE.BufferAttribute(sUvs, 2));

    const surfTex = this._track(createSurfboardTexture());
    const surfMat = this._track(
      new THREE.MeshStandardMaterial({
        map: surfTex,
        roughness: 0.26,
        metalness: 0.1,
      })
    );

    const surfConfigs = [
      { x: 88.2, z: -21.2, ry: 0.4, rz: 0.14, rx: -0.06, color: '#ff2a85' },
      { x: 88.9, z: -20.1, ry: 0.72, rz: -0.11, rx: 0.08, color: '#00f0ff' },
      { x: 89.4, z: -15.4, ry: -0.35, rz: 0.12, rx: 0.05, color: '#ffb347' },
      { x: 96.2, z: -23.5, ry: 0.55, rz: -0.15, rx: -0.07, color: '#facc15' },
      { x: 97.1, z: -22.5, ry: 0.15, rz: 0.09, rx: 0.09, color: '#c84bff' },
      { x: 96.6, z: -12.2, ry: -0.5, rz: -0.12, rx: 0.06, color: '#38bdf8' },
      { x: 87.6, z: 58.6, ry: 0.3, rz: 0.13, rx: -0.05, color: '#ff5f8d' },
      { x: 88.4, z: 59.8, ry: -0.42, rz: -0.1, rx: 0.08, color: '#2dd4bf' },
      { x: 82.0, z: 14.5, ry: 0.62, rz: 0.16, rx: -0.04, color: '#fb923c' },
      { x: 82.8, z: 15.8, ry: -0.2, rz: -0.14, rx: 0.07, color: '#00f0ff' },
      { x: 84.5, z: -64.0, ry: 0.45, rz: 0.11, rx: 0.05, color: '#f43f5e' },
      { x: 85.3, z: -62.8, ry: -0.58, rz: -0.13, rx: -0.06, color: '#fde047' },
    ];

    const surfboards = this._track(new THREE.InstancedMesh(surfGeo, surfMat, surfConfigs.length));
    surfboards.castShadow = true;
    surfConfigs.forEach((sc, i) => {
      dummy.position.set(sc.x, -0.18, sc.z);
      dummy.rotation.set(sc.rx, sc.ry, sc.rz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      surfboards.setMatrixAt(i, dummy.matrix);
      tmpColor.set(sc.color);
      surfboards.setColorAt(i, tmpColor);
    });
    surfboards.instanceMatrix.needsUpdate = true;
    if (surfboards.instanceColor) surfboards.instanceColor.needsUpdate = true;
    this.group.add(surfboards);
  }

  _buildOceanPier() {
    // Wooden Ocean Beach Pier extending into the turquoise surf at (x: 106..148, z: -18)
    const pierZ = -18;
    const deckY = 1.55;
    const g = new THREE.Group();

    const plankTex = this._track(createWoodPlankTexture());
    plankTex.repeat.set(12, 2);
    const deckMat = this._track(
      new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.82 })
    );
    const endPlankTex = this._track(plankTex.clone());
    endPlankTex.needsUpdate = true;
    endPlankTex.repeat.set(3, 4);
    const endDeckMat = this._track(
      new THREE.MeshStandardMaterial({ map: endPlankTex, roughness: 0.82 })
    );
    const pilingMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#5c4030', roughness: 0.92 })
    );
    const railMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#b88c65', roughness: 0.78 })
    );
    const bronzeMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#271e38', metalness: 0.65, roughness: 0.35 })
    );
    const lanternMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#fff0c2',
        emissive: '#ffb347',
        emissiveIntensity: 2.35,
        roughness: 0.2,
      })
    );
    const pierNeonMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.5,
      })
    );

    // Gentle wooden beach approach ramp (x: 99..106) leading up onto the pier deck
    const rampLen = 7.4;
    const ramp = new THREE.Mesh(this._track(new THREE.BoxGeometry(rampLen, 0.28, 7.4)), deckMat);
    ramp.position.set(102.5, deckY * 0.5 - 0.05, pierZ);
    ramp.rotation.z = Math.atan2(deckY, 7.0);
    ramp.receiveShadow = true;
    g.add(ramp);

    // Main pier deck spanning x: 106..142 (length 36, width 7.6)
    const mainDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(36, 0.32, 7.6)), deckMat);
    mainDeck.position.set(124, deckY, pierZ);
    mainDeck.castShadow = true;
    mainDeck.receiveShadow = true;
    g.add(mainDeck);

    // Wider scenic T-head observation deck at seaward tip (x: 141..148, width 13.0)
    const headDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.2, 0.34, 13.0)), endDeckMat);
    headDeck.position.set(144.4, deckY, pierZ);
    headDeck.castShadow = true;
    headDeck.receiveShadow = true;
    g.add(headDeck);

    // Subtle cyan under-deck neon trim facing back toward the beach
    const underNeon = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(35.8, 0.1, 0.14)),
      pierNeonMat
    );
    underNeon.position.set(124, deckY - 0.18, pierZ + 3.82);
    const underNeonNorth = underNeon.clone();
    underNeonNorth.position.z = pierZ - 3.82;
    g.add(underNeon, underNeonNorth);

    // Side wooden handrails along main pier + seaward end
    const sideRailGeo = this._track(new THREE.BoxGeometry(35.6, 0.12, 0.14));
    for (const side of [-1, 1]) {
      const topRail = new THREE.Mesh(sideRailGeo, railMat);
      topRail.position.set(123.8, deckY + 1.05, pierZ + side * 3.65);
      const midRail = new THREE.Mesh(sideRailGeo, railMat);
      midRail.position.set(123.8, deckY + 0.55, pierZ + side * 3.65);
      g.add(topRail, midRail);
    }
    const endRail = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.14, 0.12, 12.7)), railMat);
    endRail.position.set(147.85, deckY + 1.05, pierZ);
    const endMidRail = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.14, 0.12, 12.7)), railMat);
    endMidRail.position.set(147.85, deckY + 0.55, pierZ);
    g.add(endRail, endMidRail);

    // Instanced Timber Pilings descending into the turquoise waves + Railing Posts
    const pilingPositions = [];
    for (let px = 107; px <= 141; px += 5.5) {
      pilingPositions.push({ x: px, z: pierZ - 3.45 });
      pilingPositions.push({ x: px, z: pierZ + 3.45 });
    }
    // T-head corner pilings
    for (const px of [141.5, 147.4]) {
      for (const pz of [pierZ - 6.0, pierZ - 2.6, pierZ + 2.6, pierZ + 6.0]) {
        pilingPositions.push({ x: px, z: pz });
      }
    }

    const pilingGeo = this._track(new THREE.CylinderGeometry(0.22, 0.25, 4.4, 8));
    pilingGeo.translate(0, 0.35, 0);
    const pilings = this._track(new THREE.InstancedMesh(pilingGeo, pilingMat, pilingPositions.length));
    const dummy = new THREE.Object3D();
    pilingPositions.forEach((pt, i) => {
      dummy.position.set(pt.x, -0.5, pt.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pilings.setMatrixAt(i, dummy.matrix);
    });
    pilings.instanceMatrix.needsUpdate = true;
    g.add(pilings);

    // Warm Glowing Pier Lantern Posts (InstancedMesh: poles + warm lantern globes + caps)
    const lanternPositions = [];
    for (let lx = 108.5; lx <= 138.5; lx += 7.5) {
      lanternPositions.push({ x: lx, z: pierZ - 3.65 });
      lanternPositions.push({ x: lx, z: pierZ + 3.65 });
    }
    lanternPositions.push(
      { x: 147.6, z: pierZ - 6.0 },
      { x: 147.6, z: pierZ + 6.0 }
    );

    const lCount = lanternPositions.length;
    const lPoleGeo = this._track(new THREE.CylinderGeometry(0.075, 0.1, 2.75, 6));
    lPoleGeo.translate(0, 1.375, 0);
    const lGlobeGeo = this._track(new THREE.SphereGeometry(0.26, 8, 8));
    lGlobeGeo.translate(0, 2.9, 0);
    const lCapGeo = this._track(new THREE.ConeGeometry(0.36, 0.22, 6));
    lCapGeo.translate(0, 3.22, 0);

    const lPoles = this._track(new THREE.InstancedMesh(lPoleGeo, bronzeMat, lCount));
    const lGlobes = this._track(new THREE.InstancedMesh(lGlobeGeo, lanternMat, lCount));
    const lCaps = this._track(new THREE.InstancedMesh(lCapGeo, bronzeMat, lCount));

    lanternPositions.forEach((pt, i) => {
      dummy.position.set(pt.x, deckY + 0.14, pt.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lPoles.setMatrixAt(i, dummy.matrix);
      lGlobes.setMatrixAt(i, dummy.matrix);
      lCaps.setMatrixAt(i, dummy.matrix);
    });
    lPoles.instanceMatrix.needsUpdate = true;
    lGlobes.instanceMatrix.needsUpdate = true;
    lCaps.instanceMatrix.needsUpdate = true;
    g.add(lPoles, lGlobes, lCaps);

    // Classic Wooden Pier Entrance Sign Banner at x = 106.5
    const pierSignTex = this._track(createNeonSignTexture('OCEAN PIER', '#ffb347'));
    const pierSignMat = this._track(
      new THREE.MeshStandardMaterial({
        map: pierSignTex,
        emissiveMap: pierSignTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.25,
        side: THREE.DoubleSide,
      })
    );
    const signPostGeo = this._track(new THREE.BoxGeometry(0.24, 4.4, 0.24));
    const spL = new THREE.Mesh(signPostGeo, railMat);
    spL.position.set(106.5, deckY + 2.2, pierZ - 3.5);
    const spR = new THREE.Mesh(signPostGeo, railMat);
    spR.position.set(106.5, deckY + 2.2, pierZ + 3.5);
    const pierBanner = new THREE.Mesh(this._track(new THREE.PlaneGeometry(6.6, 1.25)), pierSignMat);
    pierBanner.rotation.y = Math.PI / 2;
    pierBanner.position.set(106.5, deckY + 4.0, pierZ);
    g.add(spL, spR, pierBanner);

    this.group.add(g);
  }

  _addLifeguardTower(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const woodMat = this._track(new THREE.MeshStandardMaterial({ color: '#f4f4f8', roughness: 0.7 }));
    const cabinMat = this._track(new THREE.MeshStandardMaterial({ color: '#00f0ff', roughness: 0.5 }));
    const roofMat = this._track(new THREE.MeshStandardMaterial({ color: '#ff2a85', roughness: 0.5 }));

    const postGeo = this._track(new THREE.BoxGeometry(0.24, 3.2, 0.24));
    for (const [px, pz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
      const p = new THREE.Mesh(postGeo, woodMat);
      p.position.set(px, 1.6, pz);
      g.add(p);
    }
    const deck = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.4, 0.25, 3.4)), woodMat);
    deck.position.y = 3.2;
    g.add(deck);
    const cabin = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.4, 2.2, 2.4)), cabinMat);
    cabin.position.y = 4.4;
    cabin.castShadow = true;
    g.add(cabin);
    const roof = new THREE.Mesh(this._track(new THREE.ConeGeometry(2.4, 1.1, 4)), roofMat);
    roof.position.y = 6.0;
    roof.rotation.y = Math.PI / 4;
    g.add(roof);

    this.group.add(g);
  }

  _buildRoadsAndSidewalks() {
    const roadTex = this._track(createAsphaltTextures());
    const sidewalkTex = this._track(createSidewalkTexture());
    sidewalkTex.repeat.set(2, 60);
    const sidewalkMat = this._track(
      new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.82 })
    );
    const intersectionMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#3c3f47',
        roughness: 0.74,
        metalness: 0.05,
        envMapIntensity: 0.42,
      })
    );
    const crosswalkMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.85 })
    );

    // North-South Avenues (realistic sun-baked Miami asphalt)
    for (const r of ROADS.vertical) {
      const length = r.maxZ - r.minZ;
      const tex = this._track(roadTex.clone());
      tex.needsUpdate = true;
      tex.repeat.set(1, length / 18);

      const mesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(r.width, length)),
        this._track(
          new THREE.MeshStandardMaterial({
            map: tex,
            roughness: 0.74,
            metalness: 0.05,
            envMapIntensity: 0.42,
          })
        )
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(r.x, 0.02, (r.minZ + r.maxZ) / 2);
      mesh.receiveShadow = true;
      this.group.add(mesh);

      // Left & right raised sidewalks
      const swGeo = this._track(new THREE.BoxGeometry(3.5, 0.14, length));
      const swLeft = new THREE.Mesh(swGeo, sidewalkMat);
      swLeft.position.set(r.x - r.width / 2 - 1.75, 0.07, (r.minZ + r.maxZ) / 2);
      swLeft.receiveShadow = true;
      const swRight = new THREE.Mesh(swGeo, sidewalkMat);
      swRight.position.set(r.x + r.width / 2 + 1.75, 0.07, (r.minZ + r.maxZ) / 2);
      swRight.receiveShadow = true;
      this.group.add(swLeft, swRight);
    }

    // East-West Streets
    for (const r of ROADS.horizontal) {
      const length = r.maxX - r.minX;
      const tex = this._track(roadTex.clone());
      tex.needsUpdate = true;
      tex.repeat.set(1, length / 18);

      const mesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(r.width, length)),
        this._track(
          new THREE.MeshStandardMaterial({
            map: tex,
            roughness: 0.74,
            metalness: 0.05,
            envMapIntensity: 0.42,
          })
        )
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set((r.minX + r.maxX) / 2, 0.03, r.z);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    // Clean intersections & crosswalk stripes where roads meet
    const stripeGeo = this._track(new THREE.PlaneGeometry(2.2, 0.55));
    for (const v of ROADS.vertical) {
      for (const h of ROADS.horizontal) {
        const box = new THREE.Mesh(
          this._track(new THREE.PlaneGeometry(v.width + 0.4, h.width + 0.4)),
          intersectionMat
        );
        box.rotation.x = -Math.PI / 2;
        box.position.set(v.x, 0.04, h.z);
        box.receiveShadow = true;
        this.group.add(box);

        // Crosswalk bars on N/S approaches
        for (let s = -4.5; s <= 4.5; s += 2.25) {
          const barN = new THREE.Mesh(stripeGeo, crosswalkMat);
          barN.rotation.x = -Math.PI / 2;
          barN.rotation.z = Math.PI / 2;
          barN.position.set(v.x + s, 0.05, h.z - h.width / 2 - 1.2);
          this.group.add(barN);

          const barS = new THREE.Mesh(stripeGeo, crosswalkMat);
          barS.rotation.x = -Math.PI / 2;
          barS.rotation.z = Math.PI / 2;
          barS.position.set(v.x + s, 0.05, h.z + h.width / 2 + 1.2);
          this.group.add(barS);
        }
      }
    }
  }

  _buildNeonStreetGlow() {
    // 4 strategic low-cost colored PointLights along Ocean Drive & Central Plaza (no shadows for 60 FPS)
    const lightConfigs = [
      { x: 35, y: 7.5, z: -68, color: '#00f0ff', baseIntensity: 36 }, // Ocean Drive North (Coral Bay)
      { x: 38, y: 8.0, z: -6, color: '#ff2a85', baseIntensity: 42 },  // Ocean Drive Center (Ocean View & Arch)
      { x: 36, y: 7.5, z: 54, color: '#ffb347', baseIntensity: 36 },  // Ocean Drive South (Sunset Hotel)
      { x: -38, y: 7.2, z: -6, color: '#ff2a85', baseIntensity: 38 }, // Central Plaza & Pay 'n' Spray
    ];

    for (const cfg of lightConfigs) {
      // Subtle in Vice Golden Hour (0.32x); ramps up automatically in Twilight / Midnight!
      const pt = new THREE.PointLight(cfg.color, cfg.baseIntensity * 0.32, 38, 1.8);
      pt.position.set(cfg.x, cfg.y, cfg.z);
      pt.castShadow = false;
      this.group.add(pt);
      this.neonPointLights.push({ light: pt, baseIntensity: cfg.baseIntensity });
    }
  }

  _buildBuildings() {
    // Shared materials & batched lists for crisp 3D Art Deco hotel architectural details
    const concreteMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f3e8f7', roughness: 0.68 })
    );
    const railMetalMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.65, roughness: 0.28 })
    );
    const skylightGlassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#8be9fd',
        emissive: '#ffb347',
        emissiveIntensity: 0.45,
        roughness: 0.16,
        metalness: 0.45,
      })
    );
    const terraceRimMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#d8cce8', roughness: 0.72 })
    );
    const awningTexCache = new Map();
    const lobbyTexCache = new Map();

    const balconySlabs = [];
    const balconyRails = [];

    for (const b of BUILDINGS) {
      const isSky = b.deco === 'skyscraper';
      const winTex = this._track(createArtDecoFacadeTexture(b.color, isSky));
      winTex.repeat.set(Math.max(1, Math.round(b.w / 14)), Math.max(1, Math.round(b.h / 12)));

      const wallMat = this._track(
        new THREE.MeshStandardMaterial({
          map: winTex,
          roughness: isSky ? 0.28 : 0.62,
          metalness: isSky ? 0.45 : 0.1,
        })
      );
      const roofMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#1b142e', roughness: 0.9 })
      );
      const neonMat = this._track(
        new THREE.MeshStandardMaterial({
          color: b.neon,
          emissive: b.neon,
          emissiveIntensity: 1.8,
          roughness: 0.2,
        })
      );
      const trimMat = this._track(
        new THREE.MeshStandardMaterial({
          color: b.trim,
          emissive: b.trim,
          emissiveIntensity: 1.4,
          roughness: 0.25,
        })
      );

      // Main building body (exact AABB dimensions preserved 1:1)
      const body = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(b.w, b.h, b.d)),
        [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat]
      );
      body.position.set(b.x, b.h / 2, b.z);
      body.castShadow = true;
      body.receiveShadow = true;
      this.group.add(body);

      // Glowing Neon Roofline Band (all 4 edges)
      const bandTop = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(b.w + 0.45, 0.42, b.d + 0.45)),
        neonMat
      );
      bandTop.position.set(b.x, b.h - 0.3, b.z);
      this.group.add(bandTop);

      // Mid-height Art Deco accent stripe
      const bandMid = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(b.w + 0.35, 0.28, b.d + 0.35)),
        trimMat
      );
      bandMid.position.set(b.x, Math.min(5.2, b.h * 0.25), b.z);
      this.group.add(bandMid);

      const eastFaceX = b.x + b.w / 2;
      const signY = Math.min(b.h - 2.6, 14);

      // Iconic 1986 Miami Art Deco Hotel Architectural Details on Ocean Drive & Midtown hotels
      if (!isSky) {
        // 1. Warm Glowing Ground-Floor Hotel Lobby Storefront (flush to east facade)
        let lobbyTex = lobbyTexCache.get(b.neon);
        if (!lobbyTex) {
          lobbyTex = this._track(createLobbyStorefrontTexture(b.neon));
          lobbyTexCache.set(b.neon, lobbyTex);
        }
        const lobbyMat = this._track(
          new THREE.MeshStandardMaterial({
            map: lobbyTex,
            emissiveMap: lobbyTex,
            emissive: new THREE.Color('#ffdfa0'),
            emissiveIntensity: 0.92,
            roughness: 0.25,
            metalness: 0.2,
          })
        );
        const lobbyW = Math.min(b.d * 0.62, 13.5);
        const lobbyMesh = new THREE.Mesh(this._track(new THREE.PlaneGeometry(lobbyW, 3.4)), lobbyMat);
        lobbyMesh.rotation.y = Math.PI / 2;
        lobbyMesh.position.set(eastFaceX + 0.08, 1.75, b.z);
        this.group.add(lobbyMesh);

        // 2. Striped Pastel Entrance Awning above lobby (high enough for unobstructed walk-under)
        let awningTex = awningTexCache.get(b.neon);
        if (!awningTex) {
          awningTex = this._track(createStripedAwningTexture(b.neon));
          awningTex.repeat.set(2, 1);
          awningTexCache.set(b.neon, awningTex);
        }
        const awningMat = this._track(
          new THREE.MeshStandardMaterial({
            map: awningTex,
            roughness: 0.62,
            side: THREE.DoubleSide,
          })
        );
        const awningW = Math.min(b.d * 0.44, 9.2);
        const isOceanView = b.id === 'od-3';
        const awningDepth = isOceanView ? 1.32 : 1.7;
        const awningY = isOceanView ? 4.45 : 4.05;
        const awningSlope = new THREE.Mesh(this._track(new THREE.BoxGeometry(awningDepth, 0.12, awningW)), awningMat);
        awningSlope.position.set(eastFaceX + awningDepth * 0.5, awningY, b.z);
        awningSlope.rotation.z = -0.24;
        awningSlope.castShadow = true;
        this.group.add(awningSlope);

        const awningValance = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(0.08, 0.3, awningW)),
          awningMat
        );
        awningValance.position.set(eastFaceX + awningDepth, awningY - 0.32, b.z);
        this.group.add(awningValance);

        // Signature Ocean Drive Art Deco Vertical Neon Corner Tubes flanking hotel facade
        const cornerTubeGeo = this._track(new THREE.BoxGeometry(0.16, b.h - 2.4, 0.16));
        for (const cSide of [-1, 1]) {
          const tube = new THREE.Mesh(cornerTubeGeo, trimMat);
          tube.position.set(eastFaceX + 0.12, (b.h + 1.2) / 2, b.z + cSide * (b.d / 2 - 0.35));
          this.group.add(tube);
        }

        // 3. Central Art Deco Vertical Stepped Neon Pylon Fin rising past roofline
        const pylonH = b.h - 4.4 + 2.6;
        const pylonBody = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(0.58, pylonH, 1.65)),
          concreteMat
        );
        pylonBody.position.set(eastFaceX + 0.28, 4.4 + pylonH / 2, b.z);
        this.group.add(pylonBody);

        const pylonFinStrip = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(0.18, pylonH + 0.5, 0.22)),
          neonMat
        );
        pylonFinStrip.position.set(eastFaceX + 0.62, 4.5 + pylonH / 2, b.z);
        this.group.add(pylonFinStrip);

        for (const fz of [-0.62, 0.62]) {
          const sideStrip = new THREE.Mesh(
            this._track(new THREE.BoxGeometry(0.12, pylonH - 0.6, 0.14)),
            trimMat
          );
          sideStrip.position.set(eastFaceX + 0.56, 4.4 + pylonH / 2, b.z + fz);
          this.group.add(sideStrip);
        }

        // 4. Real 3D Projecting Concrete Balconies flanking the central pylon (collected for InstancedMesh)
        const wingSpan = Math.max(2.6, b.d / 2 - 2.4);
        const wingOffsetZ = 1.45 + wingSpan / 2;
        for (let by = 7.2; by <= b.h - 3.6; by += 4.2) {
          // Leave breathing room around the glowing hotel marquee sign
          if (b.sign && Math.abs(by - signY) < 2.2) continue;
          for (const side of [-1, 1]) {
            const bz = b.z + side * wingOffsetZ;
            balconySlabs.push({ x: eastFaceX + 0.48, y: by, z: bz, len: wingSpan });
            balconyRails.push({ x: eastFaceX + 0.92, y: by + 0.72, z: bz, len: wingSpan });
          }
        }

        // 5. Rooftop Skylight Atrium & Low Terrace Parapet Structure
        const parapetGeoN = this._track(new THREE.BoxGeometry(b.w - 0.6, 0.65, 0.45));
        const pN = new THREE.Mesh(parapetGeoN, terraceRimMat);
        pN.position.set(b.x, b.h + 0.32, b.z - b.d / 2 + 0.35);
        const pS = new THREE.Mesh(parapetGeoN, terraceRimMat);
        pS.position.set(b.x, b.h + 0.32, b.z + b.d / 2 - 0.35);
        const parapetGeoE = this._track(new THREE.BoxGeometry(0.45, 0.65, b.d - 0.6));
        const pE = new THREE.Mesh(parapetGeoE, terraceRimMat);
        pE.position.set(eastFaceX - 0.35, b.h + 0.32, b.z);
        const pW = new THREE.Mesh(parapetGeoE, terraceRimMat);
        pW.position.set(b.x - b.w / 2 + 0.35, b.h + 0.32, b.z);
        this.group.add(pN, pS, pE, pW);

        // Glowing glass skylight atrium positioned cleanly beside any stepped crown
        const skyOffsetZ = b.deco === 'stepped' ? b.d * 0.32 : 0;
        const skyW = Math.min(b.w * 0.32, 6.2);
        const skyD = Math.min(b.d * 0.22, 4.4);
        const skyBase = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(skyW, 0.75, skyD)),
          terraceRimMat
        );
        skyBase.position.set(b.x - b.w * 0.14, b.h + 0.38, b.z + skyOffsetZ);
        const skyGlass = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(skyW * 0.88, 0.65, skyD * 0.86)),
          skylightGlassMat
        );
        skyGlass.position.set(b.x - b.w * 0.14, b.h + 0.95, b.z + skyOffsetZ);
        this.group.add(skyBase, skyGlass);
      }

      // Art Deco roof crown / penthouse
      if (b.deco === 'stepped' || b.deco === 'skyscraper') {
        const crownH = isSky ? 5.5 : 3.2;
        const crown = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(b.w * 0.58, crownH, b.d * 0.58)),
          this._track(new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.55 }))
        );
        crown.position.set(b.x, b.h + crownH / 2, b.z);
        crown.castShadow = true;
        this.group.add(crown);

        const crownNeon = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(b.w * 0.6, 0.32, b.d * 0.6)),
          trimMat
        );
        crownNeon.position.set(b.x, b.h + crownH - 0.2, b.z);
        this.group.add(crownNeon);
      } else if (b.deco === 'tower') {
        const spire = new THREE.Mesh(
          this._track(new THREE.CylinderGeometry(0.2, 2.2, 6, 6)),
          neonMat
        );
        spire.position.set(b.x + b.w * 0.25, b.h + 3, b.z);
        this.group.add(spire);
      } else if (b.deco === 'marquee') {
        // Classic glowing Art Deco upper marquee canopy facing Ocean Drive (+X)
        const awning = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(2.3, 0.45, b.d * 0.52)),
          trimMat
        );
        awning.position.set(eastFaceX + 1.05, 4.95, b.z);
        this.group.add(awning);
      }

      // Glowing Neon Hotel / Club Sign facing East (+X toward Ocean Drive, clear of pylon)
      if (b.sign) {
        const signTex = this._track(createNeonSignTexture(b.sign, b.neon));
        const signMat = this._track(
          new THREE.MeshStandardMaterial({
            map: signTex,
            emissiveMap: signTex,
            emissive: new THREE.Color('#ffffff'),
            emissiveIntensity: 1.25,
            roughness: 0.3,
          })
        );
        const signW = Math.min(b.d * 0.72, 14);
        const signMesh = new THREE.Mesh(this._track(new THREE.PlaneGeometry(signW, 3.2)), signMat);
        signMesh.rotation.y = Math.PI / 2;
        signMesh.position.set(eastFaceX + (isSky ? 0.22 : 0.78), signY, b.z);
        this.group.add(signMesh);
      }
    }

    // Batch all 3D projecting hotel balconies into 3 ultra-fast InstancedMeshes (slab + Art Deco parapet lip + chrome top rail)
    if (balconySlabs.length > 0) {
      const slabGeo = this._track(new THREE.BoxGeometry(0.96, 0.22, 1.0));
      const lipGeo = this._track(new THREE.BoxGeometry(0.12, 0.46, 1.0));
      const railGeo = this._track(new THREE.BoxGeometry(0.08, 0.08, 1.0));
      const slabsInst = this._track(new THREE.InstancedMesh(slabGeo, concreteMat, balconySlabs.length));
      const lipsInst = this._track(new THREE.InstancedMesh(lipGeo, concreteMat, balconySlabs.length));
      const railsInst = this._track(new THREE.InstancedMesh(railGeo, railMetalMat, balconyRails.length));
      slabsInst.castShadow = true;
      slabsInst.receiveShadow = true;
      lipsInst.castShadow = true;

      const dummy = new THREE.Object3D();
      balconySlabs.forEach((s, i) => {
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, s.len);
        dummy.updateMatrix();
        slabsInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x + 0.42, s.y + 0.34, s.z);
        dummy.updateMatrix();
        lipsInst.setMatrixAt(i, dummy.matrix);
      });
      balconyRails.forEach((r, i) => {
        dummy.position.set(r.x, r.y + 0.08, r.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, r.len);
        dummy.updateMatrix();
        railsInst.setMatrixAt(i, dummy.matrix);
      });
      slabsInst.instanceMatrix.needsUpdate = true;
      lipsInst.instanceMatrix.needsUpdate = true;
      railsInst.instanceMatrix.needsUpdate = true;
      this.group.add(slabsInst, lipsInst, railsInst);
    }
  }

  _buildCentralPlaza() {
    // Open neon hangout courtyard at (-38, -10) between Collins Ave & Vice Arcade
    const base = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(5.5, 6.2, 0.65, 24)),
      this._track(new THREE.MeshStandardMaterial({ color: '#e9d5ff', roughness: 0.6 }))
    );
    base.position.set(-38, 0.32, -10);
    base.receiveShadow = true;
    this.group.add(base);

    const water = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(4.7, 4.7, 0.72, 24)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: '#00f0ff',
          emissive: '#00f0ff',
          emissiveIntensity: 0.9,
          roughness: 0.15,
        })
      )
    );
    water.position.set(-38, 0.34, -10);
    this.group.add(water);

    const centerOrb = new THREE.Mesh(
      this._track(new THREE.OctahedronGeometry(1.4, 0)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: '#ff2a85',
          emissive: '#ff2a85',
          emissiveIntensity: 1.7,
          roughness: 0.2,
          metalness: 0.5,
        })
      )
    );
    centerOrb.position.set(-38, 3.1, -10);
    this.plazaOrb = centerOrb;
    this.group.add(centerOrb);

    // Iconic Sunlit Art Deco "WELCOME TO VICE BEACH" Archway spanning Ocean Drive at Z = 32
    const archGroup = new THREE.Group();
    archGroup.position.set(40, 0, 32);
    const pillarMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.55, metalness: 0.12 })
    );
    const archNeonPink = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ff2a85',
        emissive: '#ff2a85',
        emissiveIntensity: 1.9,
      })
    );
    const archNeonCyan = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.7,
      })
    );
    const pillarGeo = this._track(new THREE.BoxGeometry(0.8, 9.6, 0.8));
    const pLeft = new THREE.Mesh(pillarGeo, pillarMat);
    pLeft.position.set(-8.6, 4.8, 0);
    const pRight = new THREE.Mesh(pillarGeo, pillarMat);
    pRight.position.set(8.6, 4.8, 0);
    const topBeam = new THREE.Mesh(this._track(new THREE.BoxGeometry(18.2, 1.0, 0.9)), pillarMat);
    topBeam.position.set(0, 9.4, 0);
    const tubeTop = new THREE.Mesh(this._track(new THREE.BoxGeometry(18.4, 0.2, 1.05)), archNeonPink);
    tubeTop.position.set(0, 9.95, 0);
    const tubeBot = new THREE.Mesh(this._track(new THREE.BoxGeometry(18.4, 0.18, 1.05)), archNeonCyan);
    tubeBot.position.set(0, 8.85, 0);

    const bannerTex = this._track(createNeonSignTexture('NEON VICE BEACH', '#ff2a85'));
    const bannerMat = this._track(
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        emissiveMap: bannerTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.35,
      })
    );
    const bannerBacking = new THREE.Mesh(this._track(new THREE.BoxGeometry(14.7, 2.55, 0.32)), pillarMat);
    bannerBacking.position.set(0, 10.9, 0);
    const bannerFront = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14.5, 2.4)), bannerMat);
    bannerFront.position.set(0, 10.9, 0.18);
    const bannerBack = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14.5, 2.4)), bannerMat);
    bannerBack.rotation.y = Math.PI;
    bannerBack.position.set(0, 10.9, -0.18);

    archGroup.add(pLeft, pRight, topBeam, tubeTop, tubeBot, bannerBacking, bannerFront, bannerBack);
    this.group.add(archGroup);
  }

  _buildInstancedPalms() {
    // Collect Miami palm tree placements along Ocean Drive, Boardwalk, Collins Ave & Plaza
    const positions = [];
    for (let z = -132; z <= 132; z += 16) {
      // Skip street intersections
      const nearStreet = ROADS.horizontal.some((h) => Math.abs(z - h.z) < 10);
      if (!nearStreet) {
        positions.push({ x: 51.5, z });   // Ocean Drive east side (boardwalk edge)
        positions.push({ x: 30.2, z });   // Ocean Drive west sidewalk
        positions.push({ x: -10.2, z });  // Collins Ave east sidewalk
      }
      // Scatter beach palms along edge of sand
      if (z % 32 === 0) {
        positions.push({ x: 64.5, z: z + 5 });
      }
    }
    // Plaza corner palms (kept clear of Pay 'n' Spray drive-through bay at -36, 4)
    positions.push(
      { x: -31, z: -22 },
      { x: -45, z: -22 },
      { x: -47, z: -2 }
    );

    const count = positions.length;
    const barkTex = this._track(createPalmBarkTexture());

    // Realistic Curved Tapered Miami Palm Trunk (TubeGeometry along gentle curve!)
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.22, 2.8, 0.08),
      new THREE.Vector3(0.55, 5.7, 0.14),
      new THREE.Vector3(0.82, 8.4, 0.18),
    ]);
    const trunkGeo = this._track(new THREE.TubeGeometry(trunkCurve, 10, 0.24, 7, false));
    // Taper trunk smoothly from thicker base to narrower crown
    const tPos = trunkGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const y = tPos.getY(i);
      const frac = Math.max(0, Math.min(1, y / 8.4));
      const scale = 1.45 - frac * 0.72;
      const center = trunkCurve.getPoint(frac);
      tPos.setX(i, center.x + (tPos.getX(i) - center.x) * scale);
      tPos.setZ(i, center.z + (tPos.getZ(i) - center.z) * scale);
    }
    trunkGeo.computeVertexNormals();

    const trunkMat = this._track(
      new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.88 })
    );

    // 11 Gracefully Arched Serrated Tropical Palm Fronds with Alpha-Cutout Texture & GPU Breeze Sway
    const singleFrondGeo = new THREE.PlaneGeometry(3.75, 1.48, 14, 2);
    const fPos = singleFrondGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const fx = fPos.getX(i) + 1.875; // 0 (crown stem) -> 3.75 (feather tip)
      const fw = fPos.getY(i);         // -0.74 -> +0.74 (leaflets across width)
      const t = fx / 3.75;
      const arch = Math.sin(t * Math.PI * 0.78) * 0.85 - t * t * 1.25;
      const vFold = -Math.abs(fw) * (0.22 + 0.36 * t);
      fPos.setXYZ(i, fx, arch + vFold, fw);
    }
    singleFrondGeo.computeVertexNormals();

    // Merge 11 radiating fronds (7 outer sweeping + 4 upper inner crown) around trunk tip (0.82, 8.35, 0.18)
    const frondVerts = [];
    const frondNormals = [];
    const frondUvs = [];
    const baseNonIdx = singleFrondGeo.toNonIndexed();
    const bPos = baseNonIdx.attributes.position;
    const bNorm = baseNonIdx.attributes.normal;
    const bUv = baseNonIdx.attributes.uv;
    const tmpV = new THREE.Vector3();
    const tmpN = new THREE.Vector3();
    const rotMat = new THREE.Matrix4();
    const scaleMat = new THREE.Matrix4();

    const frondDefs = [];
    for (let f = 0; f < 7; f++) {
      frondDefs.push({
        angle: (f / 7) * Math.PI * 2 + (f % 2) * 0.11,
        tilt: f % 2 === 0 ? 0.14 : -0.06,
        scale: 1.0 + (f % 3) * 0.05,
        yOff: 0,
      });
    }
    for (let f = 0; f < 4; f++) {
      frondDefs.push({
        angle: ((f + 0.5) / 4) * Math.PI * 2 + 0.28,
        tilt: 0.44 + (f % 2) * 0.08,
        scale: 0.78 + (f % 2) * 0.06,
        yOff: 0.14,
      });
    }

    for (const fd of frondDefs) {
      rotMat
        .makeRotationY(fd.angle)
        .multiply(new THREE.Matrix4().makeRotationZ(fd.tilt));
      scaleMat.makeScale(fd.scale, fd.scale, fd.scale);
      rotMat.multiply(scaleMat);

      for (let i = 0; i < bPos.count; i++) {
        tmpV.set(bPos.getX(i), bPos.getY(i), bPos.getZ(i)).applyMatrix4(rotMat);
        frondVerts.push(tmpV.x + 0.82, tmpV.y + 8.35 + fd.yOff, tmpV.z + 0.18);
        tmpN.set(bNorm.getX(i), bNorm.getY(i), bNorm.getZ(i)).applyMatrix4(rotMat).normalize();
        frondNormals.push(tmpN.x, tmpN.y, tmpN.z);
        frondUvs.push(bUv.getX(i), bUv.getY(i));
      }
    }
    singleFrondGeo.dispose();
    baseNonIdx.dispose();

    const canopyGeo = this._track(new THREE.BufferGeometry());
    canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(frondVerts, 3));
    canopyGeo.setAttribute('normal', new THREE.Float32BufferAttribute(frondNormals, 3));
    canopyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(frondUvs, 2));

    const frondTex = this._track(createPalmFrondTexture());
    const canopyMat = this._track(
      new THREE.MeshStandardMaterial({
        map: frondTex,
        alphaTest: 0.42,
        roughness: 0.58,
        side: THREE.DoubleSide,
      })
    );

    // Gentle Tropical Sea-Breeze Sway in GPU Vertex Shader (zero per-frame CPU overhead!)
    canopyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uPalmTime = this.palmUniforms.uPalmTime;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uPalmTime;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float distFromCrown = length(position.xz - vec2(0.82, 0.18));
        float swayFactor = smoothstep(0.35, 3.65, distFromCrown);
        #ifdef USE_INSTANCING
          float palmPhase = instanceMatrix[3].x * 0.17 + instanceMatrix[3].z * 0.13;
        #else
          float palmPhase = 0.0;
        #endif
        float breeze = sin(uPalmTime * 1.45 + palmPhase + position.x * 0.35) * 0.17
                     + sin(uPalmTime * 2.65 + palmPhase * 1.6 + position.z * 0.5) * 0.055;
        transformed.y += breeze * swayFactor * 1.15;
        transformed.x += cos(uPalmTime * 1.15 + palmPhase) * 0.11 * swayFactor;
        transformed.z += sin(uPalmTime * 1.3 + palmPhase * 0.85) * 0.09 * swayFactor;`
      );
    };

    // Merged Cluster of 3 Oval Coconuts nestled beneath the palm crown
    const singleCoco = new THREE.SphereGeometry(0.19, 8, 6).toNonIndexed();
    singleCoco.scale(0.92, 1.18, 0.92);
    const cPos = singleCoco.attributes.position;
    const cNorm = singleCoco.attributes.normal;
    const cocoVerts = [];
    const cocoNormals = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.4;
      const ox = 0.82 + Math.cos(a) * 0.21;
      const oy = 7.98 + (k === 0 ? 0.06 : -0.02);
      const oz = 0.18 + Math.sin(a) * 0.21;
      for (let i = 0; i < cPos.count; i++) {
        cocoVerts.push(cPos.getX(i) + ox, cPos.getY(i) + oy, cPos.getZ(i) + oz);
        cocoNormals.push(cNorm.getX(i), cNorm.getY(i), cNorm.getZ(i));
      }
    }
    singleCoco.dispose();

    const cocoGeo = this._track(new THREE.BufferGeometry());
    cocoGeo.setAttribute('position', new THREE.Float32BufferAttribute(cocoVerts, 3));
    cocoGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cocoNormals, 3));
    const cocoMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.78 })
    );

    const trunks = this._track(new THREE.InstancedMesh(trunkGeo, trunkMat, count));
    const canopies = this._track(new THREE.InstancedMesh(canopyGeo, canopyMat, count));
    const cocos = this._track(new THREE.InstancedMesh(cocoGeo, cocoMat, count));
    trunks.castShadow = true;
    canopies.castShadow = true;

    const dummy = new THREE.Object3D();
    positions.forEach((p, i) => {
      const scale = 0.85 + ((i * 19) % 38) / 100;
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      canopies.setMatrixAt(i, dummy.matrix);
      cocos.setMatrixAt(i, dummy.matrix);
    });

    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    cocos.instanceMatrix.needsUpdate = true;
    this.group.add(trunks, canopies, cocos);
  }

  _buildInstancedStreetLamps() {
    const lamps = [];
    for (let z = -124; z <= 124; z += 22) {
      const nearStreet = ROADS.horizontal.some((h) => Math.abs(z - h.z) < 9);
      if (nearStreet) continue;
      lamps.push({ x: 48.8, z, dir: -1 }); // East side arms lean west over Ocean Drive
      lamps.push({ x: 31.2, z, dir: 1 });  // West side arms lean east over Ocean Drive
      lamps.push({ x: -28.8, z, dir: 1 });
      lamps.push({ x: -88.8, z, dir: 1 });
    }

    const count = lamps.length;
    // Iconic 1986 Miami Beach Art Deco Gooseneck Curved Lamp Posts
    const lampCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 5.4, 0),
      new THREE.Vector3(0.35, 6.45, 0),
      new THREE.Vector3(1.15, 6.65, 0),
      new THREE.Vector3(1.55, 6.32, 0),
    ]);
    const poleGeo = this._track(new THREE.TubeGeometry(lampCurve, 12, 0.085, 7, false));
    const baseGeo = this._track(new THREE.CylinderGeometry(0.18, 0.24, 0.65, 8));
    baseGeo.translate(0, 0.32, 0);
    const poleMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#2b5559', metalness: 0.55, roughness: 0.38 })
    );

    const hoodGeo = this._track(new THREE.ConeGeometry(0.36, 0.24, 8));
    hoodGeo.translate(1.55, 6.26, 0);
    const bulbGeo = this._track(new THREE.SphereGeometry(0.22, 8, 8));
    bulbGeo.translate(1.55, 6.08, 0);
    const bulbMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#fff4cf',
        emissive: '#ffbe66',
        emissiveIntensity: 2.3,
      })
    );

    const poles = this._track(new THREE.InstancedMesh(poleGeo, poleMat, count));
    const bases = this._track(new THREE.InstancedMesh(baseGeo, poleMat, count));
    const hoods = this._track(new THREE.InstancedMesh(hoodGeo, poleMat, count));
    const bulbs = this._track(new THREE.InstancedMesh(bulbGeo, bulbMat, count));

    const dummy = new THREE.Object3D();
    lamps.forEach((p, i) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.dir > 0 ? 0 : Math.PI, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      bases.setMatrixAt(i, dummy.matrix);
      hoods.setMatrixAt(i, dummy.matrix);
      bulbs.setMatrixAt(i, dummy.matrix);
    });

    poles.instanceMatrix.needsUpdate = true;
    bases.instanceMatrix.needsUpdate = true;
    hoods.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    this.group.add(poles, bases, hoods, bulbs);

    // Lush Tropical Hibiscus & Palm Planter Boxes lining Ocean Drive Promenade
    const planters = [];
    for (let z = -110; z <= 110; z += 22) {
      if (Math.abs(z + 10) < 10 || Math.abs(z - 32) < 9) continue;
      planters.push({ x: 56.2, z });
    }
    const pBoxGeo = this._track(new THREE.BoxGeometry(1.15, 0.56, 2.2));
    pBoxGeo.translate(0, 0.34, 0);
    const pBushGeo = this._track(new THREE.DodecahedronGeometry(0.68, 1));
    pBushGeo.scale(1.0, 0.72, 1.45);
    pBushGeo.translate(0, 0.84, 0);
    const pBoxMat = this._track(new THREE.MeshStandardMaterial({ color: '#f5ece0', roughness: 0.72 }));
    const pBushMat = this._track(new THREE.MeshStandardMaterial({ color: '#2b8a3e', roughness: 0.82 }));
    const boxInst = this._track(new THREE.InstancedMesh(pBoxGeo, pBoxMat, planters.length));
    const bushInst = this._track(new THREE.InstancedMesh(pBushGeo, pBushMat, planters.length));
    planters.forEach((pt, i) => {
      dummy.position.set(pt.x, 0.08, pt.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      boxInst.setMatrixAt(i, dummy.matrix);
      bushInst.setMatrixAt(i, dummy.matrix);
    });
    boxInst.instanceMatrix.needsUpdate = true;
    bushInst.instanceMatrix.needsUpdate = true;
    this.group.add(boxInst, bushInst);
  }

  _buildPayNSprayGarage() {
    const g = new THREE.Group();
    g.position.set(PAY_N_SPRAY.x, 0, PAY_N_SPRAY.z);

    const frameMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1b1433', metalness: 0.65, roughness: 0.3 })
    );
    const goldMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffb347',
        emissive: '#ffb347',
        emissiveIntensity: 1.8,
      })
    );
    const cyanMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.6,
      })
    );

    // 4 Open Drive-Through Canopy Pillars (easy to drive right through!)
    const postGeo = this._track(new THREE.BoxGeometry(0.55, 5.2, 0.55));
    for (const [px, pz] of [[-4.2, -3.4], [4.2, -3.4], [-4.2, 3.4], [4.2, 3.4]]) {
      const p = new THREE.Mesh(postGeo, frameMat);
      p.position.set(px, 2.6, pz);
      g.add(p);
    }

    // Glowing Canopy Roof & Neon Trim
    const roof = new THREE.Mesh(this._track(new THREE.BoxGeometry(9.6, 0.7, 7.8)), frameMat);
    roof.position.y = 5.3;
    const trim = new THREE.Mesh(this._track(new THREE.BoxGeometry(9.8, 0.22, 8.0)), goldMat);
    trim.position.y = 5.72;
    g.add(roof, trim);

    // Glowing PAY 'N' SPRAY Neon Marquee Sign
    const signTex = this._track(createNeonSignTexture("PAY 'N' SPRAY", '#00f0ff'));
    const signMat = this._track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.5,
        side: THREE.DoubleSide,
      })
    );
    const sign = new THREE.Mesh(this._track(new THREE.PlaneGeometry(8.2, 2.0)), signMat);
    sign.position.set(0, 6.8, 3.9);
    const signBack = new THREE.Mesh(this._track(new THREE.PlaneGeometry(8.2, 2.0)), signMat);
    signBack.rotation.y = Math.PI;
    signBack.position.set(0, 6.8, -3.9);
    g.add(sign, signBack);

    // Pulsing Ground Spray Ring
    const ring = new THREE.Mesh(
      this._track(new THREE.RingGeometry(2.6, 3.2, 28)),
      this._track(
        new THREE.MeshBasicMaterial({
          color: '#00f0ff',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    this.payNSprayRing = ring;
    g.add(ring);

    // Side repair light strip
    const floorStrip = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.2, 0.08, 0.22)), cyanMat);
    floorStrip.position.set(0, 0.05, 3.4);
    g.add(floorStrip);

    this.group.add(g);
  }

  _buildOceanYachts() {
    const hullMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.24, metalness: 0.18 })
    );
    const deckMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#c49068', roughness: 0.58 })
    );
    const glassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#0c2340',
        roughness: 0.12,
        metalness: 0.85,
      })
    );
    const portholeMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffe6a3',
        emissive: '#ffb347',
        emissiveIntensity: 1.9,
      })
    );
    const wakeMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#e0f7ff',
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );

    // Shared yacht geometries across all 4 sleek Miami yachts
    const hullGeo = this._track(new THREE.BoxGeometry(4.4, 1.8, 13.0));
    const bowGeo = this._track(new THREE.ConeGeometry(2.9, 4.8, 4));
    const deckGeo = this._track(new THREE.BoxGeometry(3.9, 0.24, 11.4));
    const cabinGeo = this._track(new THREE.BoxGeometry(3.2, 1.75, 5.8));
    const flybridgeGeo = this._track(new THREE.BoxGeometry(2.5, 0.9, 3.2));
    const windshieldGeo = this._track(new THREE.BoxGeometry(3.32, 0.62, 4.9));
    const archGeo = this._track(new THREE.BoxGeometry(2.8, 0.22, 0.45));
    const archLegGeo = this._track(new THREE.BoxGeometry(0.22, 1.35, 0.35));
    const stripeGeo = this._track(new THREE.BoxGeometry(4.52, 0.2, 12.6));
    const portholeGeo = this._track(new THREE.BoxGeometry(4.48, 0.34, 0.72));
    const wakeGeo = this._track(new THREE.RingGeometry(4.2, 6.2, 20));

    const configs = [
      { x: 150, z: -76, yaw: 0.22, phase: 0, neon: '#ff2a85', scale: 1.0 },
      { x: 170, z: -26, yaw: -0.18, phase: 1.3, neon: '#00f0ff', scale: 1.12 },
      { x: 166, z: 24, yaw: -0.35, phase: 2.6, neon: '#ffb347', scale: 0.95 },
      { x: 152, z: 92, yaw: 0.45, phase: 4.1, neon: '#ff2a85', scale: 1.04 },
    ];

    for (const cfg of configs) {
      const neonMat = this._track(
        new THREE.MeshStandardMaterial({
          color: cfg.neon,
          emissive: cfg.neon,
          emissiveIntensity: 1.65,
        })
      );

      const boat = new THREE.Group();
      const hull = new THREE.Mesh(hullGeo, hullMat);
      hull.position.y = 0.68;

      const bow = new THREE.Mesh(bowGeo, hullMat);
      bow.rotation.x = Math.PI / 2;
      bow.rotation.z = Math.PI / 4;
      bow.position.set(0, 0.76, 8.6);

      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.set(0, 1.66, 0.2);

      const cabin = new THREE.Mesh(cabinGeo, hullMat);
      cabin.position.set(0, 2.55, -1.1);

      const windowBand = new THREE.Mesh(windshieldGeo, glassMat);
      windowBand.position.set(0, 2.7, -0.95);

      const flybridge = new THREE.Mesh(flybridgeGeo, hullMat);
      flybridge.position.set(0, 3.8, -1.5);

      // Swept radar arch over flybridge
      const archTop = new THREE.Mesh(archGeo, hullMat);
      archTop.position.set(0, 4.95, -2.55);
      const archL = new THREE.Mesh(archLegGeo, hullMat);
      archL.position.set(-1.25, 4.32, -2.4);
      archL.rotation.x = -0.25;
      const archR = new THREE.Mesh(archLegGeo, hullMat);
      archR.position.set(1.25, 4.32, -2.4);
      archR.rotation.x = -0.25;

      // Glowing waterline accent stripe + warm cabin portholes
      const stripe = new THREE.Mesh(stripeGeo, neonMat);
      stripe.position.set(0, 1.32, 0.1);

      for (const pz of [-2.8, -0.6, 1.6]) {
        const ph = new THREE.Mesh(portholeGeo, portholeMat);
        ph.position.set(0, 0.85, pz);
        boat.add(ph);
      }

      // Subtle ocean surf wake ring around the hull
      const wake = new THREE.Mesh(wakeGeo, wakeMat);
      wake.rotation.x = -Math.PI / 2;
      wake.scale.set(0.65, 1.45, 1);
      wake.position.set(0, 0.05, 0.8);

      boat.add(hull, bow, deck, cabin, windowBand, flybridge, archTop, archL, archR, stripe, wake);
      boat.position.set(cfg.x, -0.15, cfg.z);
      boat.rotation.y = cfg.yaw;
      boat.scale.setScalar(cfg.scale);
      this.group.add(boat);
      this.yachts.push({ mesh: boat, baseY: -0.15, phase: cfg.phase });
    }
  }

  _buildTrafficLightsAndBenches() {
    // Classic Miami Beach Coastal Teal-Bronze Traffic Signals at Key Intersections
    const poleMat = this._track(new THREE.MeshStandardMaterial({ color: '#2b5559', metalness: 0.55, roughness: 0.38 }));
    const boxMat = this._track(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45 }));
    const poleGeo = this._track(new THREE.CylinderGeometry(0.11, 0.14, 5.8, 6));
    const armGeo = this._track(new THREE.BoxGeometry(4.2, 0.16, 0.16));
    const housingGeo = this._track(new THREE.BoxGeometry(0.42, 1.15, 0.35));
    const bulbGeo = this._track(new THREE.SphereGeometry(0.12, 8, 8));

    const intersections = [
      { x: 48, z: 12 },
      { x: 48, z: -48 },
      { x: -12, z: 12 },
      { x: -12, z: -48 },
    ];

    intersections.forEach((pt, idx) => {
      const g = new THREE.Group();
      g.position.set(pt.x, 0, pt.z);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 2.9;
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.position.set(-2.0, 5.5, 0);
      const housing = new THREE.Mesh(housingGeo, boxMat);
      housing.position.set(-3.4, 5.0, 0);

      const redMat = this._track(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      const greenMat = this._track(new THREE.MeshBasicMaterial({ color: '#22c55e' }));
      const redBulb = new THREE.Mesh(bulbGeo, redMat);
      redBulb.position.set(-3.4, 5.3, 0.18);
      const greenBulb = new THREE.Mesh(bulbGeo, greenMat);
      greenBulb.position.set(-3.4, 4.7, 0.18);

      g.add(pole, arm, housing, redBulb, greenBulb);
      this.group.add(g);
      this.trafficLights.push({ redMat, greenMat, offset: idx * 2.5 });
    });

    // Instanced Boardwalk Benches along Ocean Drive Promenade
    const benchPositions = [];
    for (let z = -110; z <= 110; z += 22) {
      benchPositions.push({ x: 59.5, z });
    }
    const benchGeo = this._track(new THREE.BoxGeometry(0.75, 0.55, 2.4));
    benchGeo.translate(0, 0.32, 0);
    const benchMat = this._track(new THREE.MeshStandardMaterial({ color: '#e9d5ff', roughness: 0.7 }));
    const benches = new THREE.InstancedMesh(benchGeo, benchMat, benchPositions.length);
    const dummy = new THREE.Object3D();
    benchPositions.forEach((p, i) => {
      dummy.position.set(p.x, 0.16, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      benches.setMatrixAt(i, dummy.matrix);
    });
    benches.instanceMatrix.needsUpdate = true;
    this.group.add(benches);

    // Iconic Ocean Drive Sidewalk Cafe Tables & Red Fire Hydrants (zero collision impact, pure Miami vibes)
    const tableSpots = [
      { x: 26.8, z: -22, col: '#ff4d94' },
      { x: 26.8, z: 2, col: '#00d4e8' },
      { x: 26.8, z: 42, col: '#ffb347' },
      { x: 26.8, z: 58, col: '#ff4d94' },
      { x: 26.8, z: -62, col: '#00d4e8' },
      { x: 26.8, z: -78, col: '#ffb347' },
    ];
    const tblTopGeo = this._track(new THREE.CylinderGeometry(0.65, 0.65, 0.06, 12));
    const tblLegGeo = this._track(new THREE.CylinderGeometry(0.05, 0.07, 2.35, 6));
    const tblCanGeo = this._track(new THREE.ConeGeometry(1.25, 0.42, 8));
    const tblWhiteMat = this._track(new THREE.MeshStandardMaterial({ color: '#fff8ee', roughness: 0.48 }));
    for (const ts of tableSpots) {
      const grp = new THREE.Group();
      grp.position.set(ts.x, 0.14, ts.z);
      const top = new THREE.Mesh(tblTopGeo, tblWhiteMat);
      top.position.y = 0.78;
      const leg = new THREE.Mesh(tblLegGeo, tblWhiteMat);
      leg.position.y = 1.18;
      const can = new THREE.Mesh(
        tblCanGeo,
        this._track(new THREE.MeshStandardMaterial({ color: ts.col, roughness: 0.55 }))
      );
      can.position.y = 2.4;
      can.castShadow = true;
      grp.add(top, leg, can);
      this.group.add(grp);
    }

    const hydrantMat = this._track(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42, metalness: 0.25 }));
    const hydGeo = this._track(new THREE.CylinderGeometry(0.14, 0.17, 0.74, 8));
    const hydSpots = [
      { x: 32.1, z: -30 },
      { x: 32.1, z: 10 },
      { x: 32.1, z: 70 },
      { x: -12.1, z: -30 },
      { x: -12.1, z: 30 },
    ];
    const hydInst = this._track(new THREE.InstancedMesh(hydGeo, hydrantMat, hydSpots.length));
    hydSpots.forEach((h, i) => {
      dummy.position.set(h.x, 0.48, h.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hydInst.setMatrixAt(i, dummy.matrix);
    });
    hydInst.instanceMatrix.needsUpdate = true;
    this.group.add(hydInst);

    // Blinking Red Aviation Beacons on Downtown Skyscrapers
    const beaconGeo = this._track(new THREE.SphereGeometry(0.45, 8, 8));
    for (const b of BUILDINGS) {
      if (b.deco !== 'skyscraper') continue;
      const mat = this._track(
        new THREE.MeshBasicMaterial({ color: '#ff1e42' })
      );
      const orb = new THREE.Mesh(beaconGeo, mat);
      orb.position.set(b.x, b.h + 6.2, b.z);
      this.group.add(orb);
      this.aviationBeacons.push({ mat, phase: b.z * 0.1 });
    }
  }

  _buildPickups() {
    for (const pk of INITIAL_PICKUPS) {
      const g = new THREE.Group();
      g.position.set(pk.x, 1.0, pk.z);

      if (pk.type === 'health') {
        const mat = this._track(
          new THREE.MeshStandardMaterial({
            color: '#22c55e',
            emissive: '#22c55e',
            emissiveIntensity: 1.5,
          })
        );
        const hBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.75, 0.24, 0.24)), mat);
        const vBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 0.75, 0.24)), mat);
        g.add(hBar, vBar);
      } else if (pk.type === 'armor') {
        const mat = this._track(
          new THREE.MeshStandardMaterial({
            color: '#00f0ff',
            emissive: '#00f0ff',
            emissiveIntensity: 1.5,
          })
        );
        const shield = new THREE.Mesh(this._track(new THREE.OctahedronGeometry(0.48, 0)), mat);
        g.add(shield);
      } else {
        const mat = this._track(
          new THREE.MeshStandardMaterial({
            color: '#4ade80',
            emissive: '#16a34a',
            emissiveIntensity: 1.4,
          })
        );
        const stack = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.68, 0.28, 0.4)), mat);
        g.add(stack);
      }

      this.group.add(g);
      this.pickupMeshes.set(pk.id, g);
    }
  }

  _buildAmbientCitizens() {
    // 8 Stylized 80s Miami Citizens strolling along Ocean Drive & the Boardwalk
    const routes = [
      { x: 54.5, minZ: -90, maxZ: 90, z: -40, dir: 1, speed: 1.7 },
      { x: 57.5, minZ: -95, maxZ: 95, z: 30, dir: -1, speed: 1.9 },
      { x: 30.8, minZ: -85, maxZ: 85, z: -20, dir: 1, speed: 1.6 },
      { x: 30.8, minZ: -85, maxZ: 85, z: 55, dir: -1, speed: 1.8 },
      { x: 70.0, minZ: -70, maxZ: 70, z: 10, dir: 1, speed: 1.4 },
      { x: -11.5, minZ: -85, maxZ: 85, z: -50, dir: 1, speed: 1.75 },
      { x: -11.5, minZ: -85, maxZ: 85, z: 45, dir: -1, speed: 1.65 },
      { x: -34.0, minZ: -22, maxZ: -2, z: -12, dir: 1, speed: 1.45 },
    ];

    routes.forEach((r, idx) => {
      const outfit = OUTFITS[idx % OUTFITS.length];
      const rig = new CharacterRig({
        nickname: 'Citizen',
        outfitId: outfit.id,
        isLocal: false,
        role: 'citizen',
      });
      rig.group.position.set(r.x, 0, r.z);
      this.group.add(rig.group);
      this.citizens.push({ rig, ...r });
    });
  }

  _buildMissionBeacon() {
    const g = new THREE.Group();
    const beamMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ffb347',
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beam = new THREE.Mesh(this._track(new THREE.CylinderGeometry(2.2, 2.2, 42, 18, 1, true)), beamMat);
    beam.position.y = 21;

    const ringMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff2a85',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    const ring = new THREE.Mesh(this._track(new THREE.RingGeometry(2.0, 2.8, 28)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.14;

    const diamond = new THREE.Mesh(
      this._track(new THREE.OctahedronGeometry(0.9, 0)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: '#ffb347',
          emissive: '#ffb347',
          emissiveIntensity: 2.0,
        })
      )
    );
    diamond.position.y = 2.6;

    g.add(beam, ring, diamond);
    g.visible = false;
    this.missionBeacon = { group: g, diamond, ring };
    this.group.add(g);
  }

  setMissionMarker(target) {
    if (!this.missionBeacon) return;
    if (!target) {
      this.missionBeacon.group.visible = false;
      return;
    }
    this.missionBeacon.group.visible = true;
    this.missionBeacon.group.position.set(target.x, 0, target.z);
  }

  syncPickups(pickupsList) {
    if (!Array.isArray(pickupsList)) return;
    for (const pk of pickupsList) {
      const mesh = this.pickupMeshes.get(pk.id);
      if (mesh) mesh.visible = Boolean(pk.active);
    }
  }

  cycleAtmosphere() {
    this.atmosphereIndex = (this.atmosphereIndex + 1) % 3;
    const presets = [
      {
        name: 'Vice Golden Hour',
        top: '#1878be',
        mid: '#ff8f8a',
        horizon: '#ffd380',
        glow: '#fff2ba',
        cloudLight: '#ffe8c6',
        cloudShade: '#f08ca4',
        fog: '#f4b496',
        stars: 0.0,
        sunInt: 2.25,
        hemiInt: 1.15,
        neonMult: 0.32,
      },
      {
        name: '80s Miami Twilight',
        top: '#120a33',
        mid: '#7a257d',
        horizon: '#ff668c',
        glow: '#ffb65c',
        cloudLight: '#ff8fab',
        cloudShade: '#3d1659',
        fog: '#4a1f57',
        stars: 0.7,
        sunInt: 1.55,
        hemiInt: 0.88,
        neonMult: 1.05,
      },
      {
        name: 'Midnight Neon Vice',
        top: '#04020f',
        mid: '#150830',
        horizon: '#4a1259',
        glow: '#ff2a85',
        cloudLight: '#4e1f6e',
        cloudShade: '#110724',
        fog: '#120724',
        stars: 0.95,
        sunInt: 0.6,
        hemiInt: 0.62,
        neonMult: 1.55,
      },
    ];
    const p = presets[this.atmosphereIndex];
    if (this.skyUniforms) {
      this.skyUniforms.topColor.value.set(p.top);
      this.skyUniforms.midColor.value.set(p.mid);
      this.skyUniforms.horizonColor.value.set(p.horizon);
      this.skyUniforms.glowColor.value.set(p.glow);
      if (this.skyUniforms.cloudLight) this.skyUniforms.cloudLight.value.set(p.cloudLight);
      if (this.skyUniforms.cloudShade) this.skyUniforms.cloudShade.value.set(p.cloudShade);
      if (this.skyUniforms.starStrength) this.skyUniforms.starStrength.value = p.stars;
    }
    if (this.scene.fog) this.scene.fog.color.set(p.fog);
    if (this.sunLight) this.sunLight.intensity = p.sunInt;
    if (this.hemiLight) this.hemiLight.intensity = p.hemiInt;
    for (const np of this.neonPointLights) {
      np.light.intensity = np.baseIntensity * p.neonMult;
    }
    return p.name;
  }

  update(elapsedSec, dt = 0.016) {
    if (this.skyUniforms?.uTime) {
      this.skyUniforms.uTime.value = elapsedSec;
    }
    if (this.oceanUniforms) {
      this.oceanUniforms.uTime.value = elapsedSec;
    }
    if (this.palmUniforms) {
      this.palmUniforms.uPalmTime.value = elapsedSec;
    }
    if (this.plazaOrb) {
      this.plazaOrb.rotation.y = elapsedSec * 0.9;
      this.plazaOrb.position.y = 3.1 + Math.sin(elapsedSec * 2.1) * 0.25;
    }
    if (this.payNSprayRing) {
      const s = 1 + Math.sin(elapsedSec * 3.5) * 0.08;
      this.payNSprayRing.scale.set(s, s, 1);
    }
    for (const y of this.yachts) {
      y.mesh.position.y = y.baseY + Math.sin(elapsedSec * 1.4 + y.phase) * 0.24;
      y.mesh.rotation.z = Math.sin(elapsedSec * 1.1 + y.phase) * 0.036;
      y.mesh.rotation.x = Math.cos(elapsedSec * 0.9 + y.phase) * 0.022;
    }
    for (const tl of this.trafficLights) {
      const green = Math.floor((elapsedSec + tl.offset) / 6) % 2 === 0;
      tl.greenMat.color.set(green ? '#22c55e' : '#143320');
      tl.redMat.color.set(green ? '#3b1014' : '#ef4444');
    }
    for (const ab of this.aviationBeacons) {
      const on = Math.sin(elapsedSec * 4.5 + ab.phase) > 0.2;
      ab.mat.color.set(on ? '#ff1e42' : '#3a0a14');
    }
    for (const mesh of this.pickupMeshes.values()) {
      if (!mesh.visible) continue;
      mesh.rotation.y = elapsedSec * 2.2;
      mesh.position.y = 1.0 + Math.sin(elapsedSec * 3.0) * 0.18;
    }
    if (this.missionBeacon?.group.visible) {
      this.missionBeacon.diamond.rotation.y = elapsedSec * 2.4;
      this.missionBeacon.diamond.position.y = 2.6 + Math.sin(elapsedSec * 3.2) * 0.35;
      const rs = 1 + Math.sin(elapsedSec * 4.0) * 0.1;
      this.missionBeacon.ring.scale.set(rs, rs, 1);
    }
    for (const c of this.citizens) {
      c.z += c.dir * c.speed * dt;
      if (c.z > c.maxZ) {
        c.z = c.maxZ;
        c.dir = -1;
      } else if (c.z < c.minZ) {
        c.z = c.minZ;
        c.dir = 1;
      }
      c.rig.group.position.set(c.x, 0, c.z);
      c.rig.group.rotation.y = c.dir > 0 ? 0 : Math.PI;
      c.rig.updateAnimation('walk', dt);
    }
  }

  dispose() {
    for (const c of this.citizens) c.rig.dispose();
    for (const d of this.disposables) {
      d.dispose?.();
    }
  }
}
