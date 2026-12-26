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

function createWindowTexture(baseHex, isSkyscraper) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal Art Deco trim lines
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 3);
  }

  // Stylized evening windows (mix of warm sunset glow, neon cyan, and twilight dark)
  const cols = isSkyscraper ? 8 : 6;
  const rows = 8;
  const padX = 8;
  const padY = 8;
  const cellW = 256 / cols;
  const cellH = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const seed = (r * 31 + c * 17 + baseHex.charCodeAt(1)) % 11;
      if (seed < 3) {
        ctx.fillStyle = '#ffe599'; // Warm interior light
      } else if (seed === 4) {
        ctx.fillStyle = '#5eead4'; // Cool Miami cyan interior
      } else if (seed === 5) {
        ctx.fillStyle = '#f9a8d4'; // Pink neon room reflection
      } else {
        ctx.fillStyle = isSkyscraper ? '#14122b' : '#2a2142';
      }
      ctx.fillRect(c * cellW + padX / 2, r * cellH + padY / 2, cellW - padX, cellH - padY);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Dark sun-baked twilight asphalt
  ctx.fillStyle = '#1c1829';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 400; i++) {
    ctx.fillRect((i * 53) % 256, (i * 97) % 256, 2, 2);
  }

  // Outer shoulder white lines
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(10, 0, 4, 256);
  ctx.fillRect(242, 0, 4, 256);

  // Double yellow center line
  ctx.fillStyle = '#facc15';
  ctx.fillRect(122, 0, 4, 256);
  ctx.fillRect(130, 0, 4, 256);

  // Dashed lane dividers
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let y = 16; y < 256; y += 64) {
    ctx.fillRect(66, y, 3, 30);
    ctx.fillRect(187, y, 3, 30);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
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
    this.hemiLight = null;
    this.sunLight = null;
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
    this._buildRoadsAndSidewalks();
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
    // 1980s Miami Sunset / Twilight Gradient Sky Dome
    const skyGeo = this._track(new THREE.SphereGeometry(520, 32, 20));
    this.skyUniforms = {
      topColor: { value: new THREE.Color('#0c0626') },
      midColor: { value: new THREE.Color('#6a1b78') },
      horizonColor: { value: new THREE.Color('#ff5f8d') },
      glowColor: { value: new THREE.Color('#ffb054') },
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
          uniform vec3 topColor;
          uniform vec3 midColor;
          uniform vec3 horizonColor;
          uniform vec3 glowColor;
          uniform vec3 sunDir;
          varying vec3 vWorldDir;
          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }
          void main() {
            vec3 dir = normalize(vWorldDir);
            float h = clamp(dir.y, 0.0, 1.0);
            vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
            col = mix(col, topColor, smoothstep(0.24, 0.78, h));
            float sunAmt = max(dot(dir, sunDir), 0.0);
            col += glowColor * pow(sunAmt, 7.0) * 0.65;
            // Crisp twilight stars high in the evening sky
            if (h > 0.28) {
              vec2 starUv = floor(dir.xz / (h + 0.1) * 90.0);
              float s = hash(starUv);
              if (s > 0.994) {
                col += vec3(0.95, 0.92, 1.0) * smoothstep(0.28, 0.6, h) * 0.85;
              }
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    this.group.add(new THREE.Mesh(skyGeo, skyMat));

    // Iconic Giant Striped Synthwave Sun over the Ocean
    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 256;
    sunCanvas.height = 256;
    const sctx = sunCanvas.getContext('2d');
    const grad = sctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#fff38a');
    grad.addColorStop(0.5, '#ff8e53');
    grad.addColorStop(1, '#ff2a85');
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(128, 128, 122, 0, Math.PI * 2);
    sctx.fill();
    // Classic 80s horizontal scanline cuts across lower sun
    sctx.globalCompositeOperation = 'destination-out';
    for (let y = 148; y < 252; y += 16) {
      const stripH = 3 + ((y - 148) / 104) * 6;
      sctx.fillRect(0, y, 256, stripH);
    }
    const sunTex = this._track(new THREE.CanvasTexture(sunCanvas));
    sunTex.colorSpace = THREE.SRGBColorSpace;
    const sunMat = this._track(
      new THREE.SpriteMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false })
    );
    const sunSprite = new THREE.Sprite(sunMat);
    sunSprite.position.set(360, 74, -120);
    sunSprite.scale.set(110, 110, 1);
    this.group.add(sunSprite);

    // Warm sunset fog
    this.scene.fog = new THREE.FogExp2('#361547', 0.0026);

    // Hemisphere twilight ambient light
    this.hemiLight = new THREE.HemisphereLight('#ffb8d9', '#231942', 0.95);
    this.group.add(this.hemiLight);

    // Warm golden-pink directional sunset sunlight
    const dir = new THREE.DirectionalLight('#ffb07c', 1.85);
    this.sunLight = dir;
    dir.position.set(140, 88, -60);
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

    // Cool cyan fill light from the city side so shadows glow Miami-style
    const cityFill = new THREE.DirectionalLight('#00d4ff', 0.45);
    cityFill.position.set(-120, 50, 90);
    this.group.add(cityFill);
  }

  _buildTerrainOceanAndBeach() {
    // Base city ground concrete slab (X: -165 to 56)
    const cityGroundGeo = this._track(new THREE.PlaneGeometry(230, 340));
    const cityGroundMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#2b243f', roughness: 0.92 })
    );
    const cityGround = new THREE.Mesh(cityGroundGeo, cityGroundMat);
    cityGround.rotation.x = -Math.PI / 2;
    cityGround.position.set(-59, -0.02, 0);
    cityGround.receiveShadow = true;
    this.group.add(cityGround);

    // Ocean Drive Boardwalk / Promenade (X: 50 to 62)
    const boardwalkGeo = this._track(new THREE.BoxGeometry(12, 0.24, 310));
    const boardwalkMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#d4c3d9', roughness: 0.8 })
    );
    const boardwalk = new THREE.Mesh(boardwalkGeo, boardwalkMat);
    boardwalk.position.set(56, 0.04, 0);
    boardwalk.receiveShadow = true;
    this.group.add(boardwalk);

    // Neon cyan strip running along boardwalk curb
    const curbNeonGeo = this._track(new THREE.BoxGeometry(0.28, 0.14, 300));
    const curbNeonMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.4,
      })
    );
    const curbNeon = new THREE.Mesh(curbNeonGeo, curbNeonMat);
    curbNeon.position.set(61.9, 0.16, 0);
    this.group.add(curbNeon);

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

    // Animated Shimmering Sunset Ocean (X: 105 to 520, plus outer horizon water)
    const oceanGeo = this._track(new THREE.PlaneGeometry(540, 820, 40, 40));
    this.oceanUniforms = {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#0c274d') },
      uShallowColor: { value: new THREE.Color('#00b4d8') },
      uSunReflect: { value: new THREE.Color('#ff5f8d') },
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

    // Classic Pastel Lifeguard Tower & Colorful Beach Umbrellas on the sand
    this._addLifeguardTower(84, -18);
    this._addLifeguardTower(84, 62);
    const umbrellaColors = ['#ff2a85', '#00f0ff', '#ffb347', '#c84bff', '#38bdf8'];
    for (let i = 0; i < 14; i++) {
      const uz = -115 + i * 18;
      const ux = 74 + (i % 3) * 6;
      this._addBeachUmbrella(ux, uz, umbrellaColors[i % umbrellaColors.length]);
    }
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

  _addBeachUmbrella(x, z, hex) {
    const pole = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6)),
      this._track(new THREE.MeshStandardMaterial({ color: '#e2e8f0' }))
    );
    pole.position.set(x, 1.25, z);
    const top = new THREE.Mesh(
      this._track(new THREE.ConeGeometry(1.75, 0.65, 8)),
      this._track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5 }))
    );
    top.position.set(x, 2.55, z);
    top.castShadow = true;
    this.group.add(pole, top);
  }

  _buildRoadsAndSidewalks() {
    const roadTex = this._track(createAsphaltTextures());
    const sidewalkTex = this._track(createSidewalkTexture());
    sidewalkTex.repeat.set(2, 60);
    const sidewalkMat = this._track(
      new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.82 })
    );
    const intersectionMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1d192b', roughness: 0.88 })
    );
    const crosswalkMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.78 })
    );

    // North-South Avenues
    for (const r of ROADS.vertical) {
      const length = r.maxZ - r.minZ;
      const tex = this._track(roadTex.clone());
      tex.needsUpdate = true;
      tex.repeat.set(1, length / 18);

      const mesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(r.width, length)),
        this._track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 }))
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
        this._track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 }))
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

  _buildBuildings() {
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

      // Main building body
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
        // Entrance marquee awning facing Ocean Drive (+X)
        const awning = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(3.2, 0.5, b.d * 0.55)),
          trimMat
        );
        awning.position.set(b.x + b.w / 2 + 1.4, 4.4, b.z);
        this.group.add(awning);
      }

      // Glowing Neon Hotel / Club Sign facing East (+X toward Ocean Drive)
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
        signMesh.position.set(b.x + b.w / 2 + 0.22, Math.min(b.h - 2.6, 14), b.z);
        this.group.add(signMesh);
      }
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

    // Iconic Glowing "WELCOME TO NEON VICE" Archway spanning Ocean Drive at Z = 0
    const archGroup = new THREE.Group();
    archGroup.position.set(40, 0, -2);
    const pillarMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1b1433', metalness: 0.6, roughness: 0.35 })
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
        side: THREE.DoubleSide,
      })
    );
    const banner = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14.5, 2.4)), bannerMat);
    banner.position.set(0, 10.9, 0);

    archGroup.add(pLeft, pRight, topBeam, tubeTop, tubeBot, banner);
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

    // Real 9-Frond Arched Tropical Palm Canopy (no cones!)
    const frondShape = new THREE.Shape();
    frondShape.moveTo(0, 0);
    frondShape.quadraticCurveTo(1.2, 0.48, 2.5, 0.18);
    frondShape.lineTo(3.35, 0);
    frondShape.lineTo(2.5, -0.18);
    frondShape.quadraticCurveTo(1.2, -0.48, 0, 0);

    const singleFrondGeo = new THREE.ShapeGeometry(frondShape, 6);
    // Curve each frond gracefully downward like a real Miami palm leaf
    const fPos = singleFrondGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const x = fPos.getX(i);
      const y = fPos.getY(i);
      const arch = Math.sin((x / 3.35) * Math.PI * 0.82) * 0.65 - (x * x) * 0.13;
      const vFold = -Math.abs(y) * 0.35;
      fPos.setXYZ(i, x, arch + vFold, y);
    }
    singleFrondGeo.computeVertexNormals();

    // Merge 9 radiating fronds + 3 coconuts at trunk tip (0.82, 8.4, 0.18) into one efficient BufferGeometry
    const frondVerts = [];
    const frondNormals = [];
    const frondCount = 9;
    const baseNonIdx = singleFrondGeo.toNonIndexed();
    const bPos = baseNonIdx.attributes.position;
    const bNorm = baseNonIdx.attributes.normal;
    const tmpV = new THREE.Vector3();
    const tmpN = new THREE.Vector3();
    const rotMat = new THREE.Matrix4();

    for (let f = 0; f < frondCount; f++) {
      const angle = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.14;
      const tilt = f % 2 === 0 ? 0.12 : -0.18;
      rotMat.makeRotationY(angle).multiply(new THREE.Matrix4().makeRotationZ(tilt));
      for (let i = 0; i < bPos.count; i++) {
        tmpV.set(bPos.getX(i), bPos.getY(i), bPos.getZ(i)).applyMatrix4(rotMat);
        frondVerts.push(tmpV.x + 0.82, tmpV.y + 8.35, tmpV.z + 0.18);
        tmpN.set(bNorm.getX(i), bNorm.getY(i), bNorm.getZ(i)).applyMatrix4(rotMat).normalize();
        frondNormals.push(tmpN.x, tmpN.y, tmpN.z);
      }
    }
    singleFrondGeo.dispose();
    baseNonIdx.dispose();

    const canopyGeo = this._track(new THREE.BufferGeometry());
    canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(frondVerts, 3));
    canopyGeo.setAttribute('normal', new THREE.Float32BufferAttribute(frondNormals, 3));

    const canopyMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#22b568',
        roughness: 0.62,
        side: THREE.DoubleSide,
      })
    );

    const cocoGeo = this._track(new THREE.SphereGeometry(0.24, 8, 6));
    cocoGeo.translate(0.82, 8.05, 0.18);
    const cocoMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.82 })
    );

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
    const cocos = new THREE.InstancedMesh(cocoGeo, cocoMat, count);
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
      lamps.push({ x: 48.8, z });
      lamps.push({ x: 31.2, z });
      lamps.push({ x: -28.8, z });
      lamps.push({ x: -88.8, z });
    }

    const count = lamps.length;
    const poleGeo = this._track(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6));
    poleGeo.translate(0, 3.1, 0);
    const poleMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#33294d', metalness: 0.65, roughness: 0.35 })
    );

    const bulbGeo = this._track(new THREE.SphereGeometry(0.32, 8, 8));
    bulbGeo.translate(0, 6.35, 0);
    const bulbMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffe8b5',
        emissive: '#ffb347',
        emissiveIntensity: 2.2,
      })
    );

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, count);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, count);

    const dummy = new THREE.Object3D();
    lamps.forEach((p, i) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      bulbs.setMatrixAt(i, dummy.matrix);
    });

    poles.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    this.group.add(poles, bulbs);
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
    const signBack = sign.clone();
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
    const hullMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 }));
    const deckMat = this._track(new THREE.MeshStandardMaterial({ color: '#c49068', roughness: 0.6 }));
    const cabinMat = this._track(new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.25 }));
    const neonMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ff2a85', emissive: '#ff2a85', emissiveIntensity: 1.5 })
    );

    const configs = [
      { x: 148, z: -72, yaw: 0.2, phase: 0 },
      { x: 168, z: 18, yaw: -0.35, phase: 2.1 },
      { x: 152, z: 92, yaw: 0.45, phase: 4.0 },
    ];

    for (const cfg of configs) {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.4, 1.8, 12.5)), hullMat);
      hull.position.y = 0.7;
      const bow = new THREE.Mesh(this._track(new THREE.ConeGeometry(2.8, 4.2, 4)), hullMat);
      bow.rotation.x = Math.PI / 2;
      bow.rotation.z = Math.PI / 4;
      bow.position.set(0, 0.8, 8.2);
      const deck = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.8, 0.25, 10.5)), deckMat);
      deck.position.set(0, 1.7, 0);
      const cabin = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.1, 1.9, 5.4)), hullMat);
      cabin.position.set(0, 2.7, -1.2);
      const windowBand = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.2, 0.65, 4.6)), cabinMat);
      windowBand.position.set(0, 2.8, -1.2);
      const stripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.5, 0.22, 12.2)), neonMat);
      stripe.position.set(0, 1.35, 0);

      boat.add(hull, bow, deck, cabin, windowBand, stripe);
      boat.position.set(cfg.x, -0.15, cfg.z);
      boat.rotation.y = cfg.yaw;
      this.group.add(boat);
      this.yachts.push({ mesh: boat, baseY: -0.15, phase: cfg.phase });
    }
  }

  _buildTrafficLightsAndBenches() {
    // Glowing Neon Traffic Signals at Key Intersections
    const poleMat = this._track(new THREE.MeshStandardMaterial({ color: '#1e1b2e', metalness: 0.7 }));
    const boxMat = this._track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 }));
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
        name: '80s Miami Sunset',
        top: '#0c0626',
        mid: '#6a1b78',
        horizon: '#ff5f8d',
        glow: '#ffb054',
        fog: '#361547',
        sunInt: 1.85,
        hemiInt: 0.95,
      },
      {
        name: 'Midnight Neon Vice',
        top: '#04020f',
        mid: '#150830',
        horizon: '#4a1259',
        glow: '#ff2a85',
        fog: '#120724',
        sunInt: 0.65,
        hemiInt: 0.65,
      },
      {
        name: 'Golden Tropical Day',
        top: '#0284c7',
        mid: '#38bdf8',
        horizon: '#fde68a',
        glow: '#fff7ed',
        fog: '#67b8e3',
        sunInt: 2.25,
        hemiInt: 1.2,
      },
    ];
    const p = presets[this.atmosphereIndex];
    if (this.skyUniforms) {
      this.skyUniforms.topColor.value.set(p.top);
      this.skyUniforms.midColor.value.set(p.mid);
      this.skyUniforms.horizonColor.value.set(p.horizon);
      this.skyUniforms.glowColor.value.set(p.glow);
    }
    if (this.scene.fog) this.scene.fog.color.set(p.fog);
    if (this.sunLight) this.sunLight.intensity = p.sunInt;
    if (this.hemiLight) this.hemiLight.intensity = p.hemiInt;
    return p.name;
  }

  update(elapsedSec, dt = 0.016) {
    if (this.oceanUniforms) {
      this.oceanUniforms.uTime.value = elapsedSec;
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
      y.mesh.position.y = y.baseY + Math.sin(elapsedSec * 1.4 + y.phase) * 0.22;
      y.mesh.rotation.z = Math.sin(elapsedSec * 1.1 + y.phase) * 0.03;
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
