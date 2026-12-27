import * as THREE from 'three';

// 100% original procedural 1986 GTA Vice City animated landmarks aligned 1:1 with 1km worldData.js:
// 1. Authentic 1986 VCPD Green & White (#1c7c54 + #f8fafc) Patrol Helicopter ("VCPD AIR 1")
// 2. Malibu Club Outdoor Synthwave Neon Dancefloor Patio & Skyward Lasers (at ei-malibu: x=276, z=-102)
// 3. Giant Animated Downtown & Ocean Beach Rooftop Neon Billboards (wi-banco, wi-vcn, ei-washmall)
// 4. Hyman Memorial Stadium Sweeping Skyward Searchlights ((-322, -372) & (-322, -338))
// 5. Ocean Beach Marina South Finger Slips & Bobbing 1986 Pastel Speedboats (near x=142, z=290..312)
// 6. Circling Coastal Seagulls over Vice Beach & Vice Bay

const ROOFTOP_BILLBOARDS = [
  {
    id: 'wi-banco',
    x: -250,
    z: -102,
    w: 42,
    d: 38,
    h: 56,
    title: 'VICE BEACH 86',
    subtitle: 'WELCOME TO NEON PARADISE',
    accent: '#ff2a85',
    secondary: '#00f0ff',
    theme: 'sunset',
  },
  {
    id: 'wi-vcn',
    x: -250,
    z: -230,
    w: 40,
    d: 38,
    h: 66,
    title: 'SUNSET EXPRESS',
    subtitle: 'OCEAN DRIVE NIGHT CRUISERS',
    accent: '#ffb347',
    secondary: '#ff2a85',
    theme: 'express',
  },
  {
    id: 'ei-washmall',
    x: 250,
    z: 20,
    w: 44,
    d: 36,
    h: 26,
    title: 'VICE FM 98.6',
    subtitle: '24/7 SYNTHWAVE & CLASSIC HITS',
    accent: '#00f0ff',
    secondary: '#c84bff',
    theme: 'radio',
  },
];

const DANCE_PALETTE = ['#ff2a85', '#00f0ff', '#ffb347'];

export class CityLandmarks {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'CityLandmarks';
    this.scene.add(this.group);

    this.disposables = [];

    // Pre-allocated scratch objects to ensure zero GC pressure in update()
    this._tmpColor = new THREE.Color();
    this._tmpVecA = new THREE.Vector3();
    this._tmpVecB = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._heliResult = {
      helicopter: { x: 260, y: 58, z: 0, yaw: 0, alive: true, hp: 220, maxHp: 220, hostile: false },
    };
    this.heliHp = 220;
    this.heliMaxHp = 220;
    this.heliRespawnTimer = 0;
    this.heliHostile = false;
    this._heliX = 260;
    this._heliY = 58;
    this._heliZ = 0;
    this._heliYaw = 0;
    this._heliHitMeshes = [];

    // Animated landmark handles
    this.helicopter = null;
    this.malibu = null;
    this.billboards = [];
    this.stadiumSearchlights = [];
    this.mooredBoats = [];
    this.seagulls = [];
    this._beamMats = [];
    this.nightFactor = 0.15;
    this._frameCounter = 0;

    this._buildHelicopter();
    this._buildMalibuDancefloorPatio();
    this._buildRooftopBillboards();
    this._buildStadiumSearchlights();
    this._buildMarinaSouthSlipsAndBoats();
    this._buildCoastalSeagulls();
  }

  _track(resource) {
    if (resource) this.disposables.push(resource);
    return resource;
  }

  getHelicopterState() {
    return this._heliResult.helicopter;
  }

  getHelicopterHitMeshes() {
    if (!this.helicopter || this.heliHp <= 0) return [];
    return this._heliHitMeshes;
  }

  damageHelicopter(amount = 25) {
    if (!this.helicopter || this.heliHp <= 0) return null;
    const dmg = Math.max(1, Number(amount) || 25);
    this.heliHp = Math.max(0, this.heliHp - dmg);
    const destroyed = this.heliHp <= 0;
    if (destroyed) {
      this.heliRespawnTimer = 26;
      this.heliHostile = false;
      this.helicopter.root.visible = false;
      this.helicopter.groundPool.visible = false;
      this._heliResult.helicopter.alive = false;
      this._heliResult.helicopter.hp = 0;
      this._heliResult.helicopter.hostile = false;
    } else {
      this._heliResult.helicopter.hp = this.heliHp;
    }
    return {
      destroyed,
      x: this._heliX,
      y: this._heliY,
      z: this._heliZ,
      hp: this.heliHp,
      maxHp: this.heliMaxHp,
    };
  }

  setNightFactor(factor = 0) {
    const nf = THREE.MathUtils.clamp(Number(factor) || 0, 0, 1);
    this.nightFactor = nf;
    const mult = 1.0 + nf * 1.45;
    for (let i = 0; i < this._beamMats.length; i++) {
      const entry = this._beamMats[i];
      if (entry.mat?.uniforms?.uOpacity) {
        entry.mat.uniforms.uOpacity.value = Math.min(0.72, entry.baseOpacity * mult);
      }
    }
  }

  _createVolumetricBeamMaterial(hexColor, opacity = 0.24, softPower = 1.6) {
    const mat = this._track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(hexColor) },
          uOpacity: { value: opacity },
          uSoftPower: { value: softPower },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPosition.xyz);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uSoftPower;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), uSoftPower);
            float lengthFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
            float coreBoost = 0.65 + 0.55 * vUv.y;
            float alpha = fresnel * lengthFade * uOpacity * coreBoost;
            gl_FragColor = vec4(uColor * (1.1 + 0.45 * vUv.y), alpha);
          }
        `,
      })
    );
    this._beamMats.push({ mat, baseOpacity: opacity });
    return mat;
  }

  _createRadialGlowTexture(innerHex, outerHex = '#000000') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.28, innerHex);
    grad.addColorStop(0.68, outerHex);
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = this._track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createVcpdHelicopterLiveryTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    // Authentic 1986 Vice City Police Green & Crisp White patrol livery
    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 5, 256, 7);
    ctx.fillRect(0, 52, 256, 7);

    // Classic gold badge accent stripe
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 13, 256, 3);

    ctx.font = '900 24px Orbitron, Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = '#0a3d27';
    ctx.shadowBlur = 6;
    ctx.fillText('VCPD AIR 1', 128, 34);

    const tex = this._track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createVcpdTailMarkingTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(0, 40, 128, 48);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 36, 128, 4);
    ctx.fillRect(0, 88, 128, 4);

    ctx.font = '900 32px Orbitron, Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('VCPD', 64, 65);

    const tex = this._track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createWoodDockTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#8b6242';
    ctx.fillRect(0, 0, 256, 256);

    const plankW = 24;
    for (let x = 0; x < 256; x += plankW) {
      const shade = ((x * 13) % 24) - 12;
      ctx.fillStyle = `rgb(${144 + shade}, ${102 + Math.round(shade * 0.75)}, ${68 + Math.round(shade * 0.55)})`;
      ctx.fillRect(x, 0, plankW - 2, 256);
      ctx.fillStyle = 'rgba(24, 13, 8, 0.72)';
      ctx.fillRect(x + plankW - 2, 0, 2, 256);
    }

    const tex = this._track(new THREE.CanvasTexture(canvas));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createDanceTileTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#18102b';
    ctx.fillRect(0, 0, 128, 128);
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.62, '#e8e8ff');
    grad.addColorStop(0.92, '#8a8ab8');
    grad.addColorStop(1.0, '#2a1d44');
    ctx.fillStyle = grad;
    ctx.fillRect(8, 8, 112, 112);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(13, 13, 102, 102);

    const tex = this._track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBillboardTexture(cfg) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    if (cfg.theme === 'sunset') {
      bg.addColorStop(0, '#12052e');
      bg.addColorStop(0.55, '#4c1166');
      bg.addColorStop(1, '#1a0a36');
    } else if (cfg.theme === 'express') {
      bg.addColorStop(0, '#1a0626');
      bg.addColorStop(0.5, '#590d4d');
      bg.addColorStop(1, '#180a2b');
    } else {
      bg.addColorStop(0, '#07142e');
      bg.addColorStop(0.55, '#250e52');
      bg.addColorStop(1, '#0b0c26');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    if (cfg.theme === 'sunset') {
      const sunGrad = ctx.createLinearGradient(512, 70, 512, 340);
      sunGrad.addColorStop(0, '#fff275');
      sunGrad.addColorStop(0.5, '#ff8e53');
      sunGrad.addColorStop(1, '#ff2a85');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(512, 220, 145, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#330c4d';
      for (let y = 225; y < 365; y += 22) {
        ctx.fillRect(355, y, 314, 7 + (y - 225) * 0.05);
      }

      ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
      ctx.lineWidth = 2.5;
      for (let y = 356; y <= 490; y += 26) {
        ctx.beginPath();
        ctx.moveTo(28, y);
        ctx.lineTo(996, y);
        ctx.stroke();
      }
      for (let i = -7; i <= 7; i++) {
        ctx.beginPath();
        ctx.moveTo(512 + i * 42, 356);
        ctx.lineTo(512 + i * 110, 492);
        ctx.stroke();
      }
    } else if (cfg.theme === 'express') {
      for (let i = 0; i < 8; i++) {
        const y = 78 + i * 48;
        const streakGrad = ctx.createLinearGradient(40, y, 984, y);
        streakGrad.addColorStop(0, 'rgba(255, 42, 133, 0)');
        streakGrad.addColorStop(0.45, i % 2 === 0 ? 'rgba(255, 179, 71, 0.32)' : 'rgba(255, 42, 133, 0.28)');
        streakGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
        ctx.fillStyle = streakGrad;
        ctx.fillRect(40, y, 944, 14);
      }
    } else {
      const barCount = 24;
      const barW = 900 / barCount;
      for (let i = 0; i < barCount; i++) {
        const h = 65 + Math.abs(Math.sin(i * 0.65)) * 180 + (i % 3) * 28;
        const eqGrad = ctx.createLinearGradient(0, 465 - h, 0, 465);
        eqGrad.addColorStop(0, '#00f0ff');
        eqGrad.addColorStop(0.55, '#c84bff');
        eqGrad.addColorStop(1, '#ff2a85');
        ctx.fillStyle = eqGrad;
        ctx.globalAlpha = 0.42;
        ctx.fillRect(62 + i * barW + 6, 465 - h, barW - 12, h);
      }
      ctx.globalAlpha = 1.0;
    }

    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 14;
    ctx.shadowColor = cfg.accent;
    ctx.shadowBlur = 28;
    ctx.strokeRect(20, 20, 984, 472);

    ctx.strokeStyle = cfg.secondary;
    ctx.lineWidth = 5;
    ctx.shadowColor = cfg.secondary;
    ctx.shadowBlur = 18;
    ctx.strokeRect(38, 38, 948, 436);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 94px Orbitron, Impact, "Arial Black", sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#120624';
    ctx.shadowColor = cfg.accent;
    ctx.shadowBlur = 34;
    ctx.strokeText(cfg.title, 512, 232);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(cfg.title, 512, 232);

    ctx.font = '800 32px Orbitron, Impact, "Arial Black", sans-serif';
    ctx.shadowColor = cfg.secondary;
    ctx.shadowBlur = 22;
    ctx.fillStyle = cfg.secondary;
    ctx.fillText(cfg.subtitle, 512, 336);

    const tex = this._track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // =========================================================================
  // 1. AUTHENTIC 1986 VCPD GREEN & WHITE PATROL HELICOPTER ("VCPD AIR 1")
  //    Orbits East Island, Starfish Island, Vice Bay & Downtown cleanly!
  // =========================================================================
  _buildHelicopter() {
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';

    // Authentic 1986 GTA Vice City Police Department Green (#1c7c54) & Crisp White (#f8fafc)!
    const vcpdGreenMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1c7c54', roughness: 0.34, metalness: 0.32 })
    );
    const vcpdWhiteMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.2 })
    );
    const goldStripeMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#eab308',
        emissiveIntensity: 0.65,
        roughness: 0.28,
      })
    );
    const canopyMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#0f293a',
        emissive: '#083344',
        emissiveIntensity: 0.45,
        roughness: 0.1,
        metalness: 0.88,
      })
    );
    const chromeMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 })
    );
    const rotorMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.65 })
    );

    // Sculpted Green & White Fuselage (local +Z = nose, -Z = tail, +Y = up)
    const cabinLower = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.15, 1.35, 3.6)), vcpdGreenMat);
    cabinLower.position.set(0, -0.05, 0.2);
    root.add(cabinLower);

    const cabinUpper = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.92, 0.76, 2.8)), vcpdWhiteMat);
    cabinUpper.position.set(0, 0.88, -0.15);
    root.add(cabinUpper);

    // Tapered green nose cone
    const noseCone = new THREE.Mesh(this._track(new THREE.ConeGeometry(1.06, 1.85, 8)), vcpdGreenMat);
    noseCone.rotation.x = Math.PI / 2;
    noseCone.rotation.z = Math.PI / 8;
    noseCone.scale.set(1.02, 1.0, 0.72);
    noseCone.position.set(0, -0.22, 2.75);
    root.add(noseCone);

    // Wraparound cockpit canopy glass
    const canopyFront = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.88, 1.02, 1.55)), canopyMat);
    canopyFront.position.set(0, 0.42, 1.65);
    canopyFront.rotation.x = 0.38;
    root.add(canopyFront);

    const sideWindows = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.22, 0.72, 1.75)), canopyMat);
    sideWindows.position.set(0, 0.32, 0.75);
    root.add(sideWindows);

    // Green & White "VCPD AIR 1" Side Livery Badges
    const liveryTex = this._createVcpdHelicopterLiveryTexture();
    const liveryMat = this._track(
      new THREE.MeshStandardMaterial({
        map: liveryTex,
        emissiveMap: liveryTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.45,
        roughness: 0.32,
      })
    );
    const badgeGeo = this._track(new THREE.PlaneGeometry(2.25, 0.58));
    const badgeLeft = new THREE.Mesh(badgeGeo, liveryMat);
    badgeLeft.rotation.y = Math.PI / 2;
    badgeLeft.position.set(1.09, -0.12, -0.25);
    const badgeRight = new THREE.Mesh(badgeGeo, liveryMat);
    badgeRight.rotation.y = -Math.PI / 2;
    badgeRight.position.set(-1.09, -0.12, -0.25);
    root.add(badgeLeft, badgeRight);

    // Crisp White & Gold Police Patrol Trim Band
    const stripeWhite = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.22, 0.14, 3.35)), vcpdWhiteMat);
    stripeWhite.position.set(0, -0.54, 0.22);
    const stripeGold = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.23, 0.06, 3.32)), goldStripeMat);
    stripeGold.position.set(0, -0.43, 0.22);
    root.add(stripeWhite, stripeGold);

    // White turbine engine cowling + twin chrome exhaust pipes
    const turbine = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.46, 0.58, 2.25, 10)), vcpdWhiteMat);
    turbine.rotation.x = Math.PI / 2;
    turbine.position.set(0, 1.32, -0.55);
    root.add(turbine);

    const exhaustGeo = this._track(new THREE.CylinderGeometry(0.11, 0.14, 0.65, 8));
    exhaustGeo.rotateX(Math.PI / 2);
    for (const ex of [-0.36, 0.36]) {
      const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
      pipe.position.set(ex, 1.35, -1.78);
      root.add(pipe);
    }

    // VCPD Green Tail Boom + White Stabilizer + VCPD Marked Vertical Tail Fin
    const tailBoom = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.18, 0.44, 5.1, 10)), vcpdGreenMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 0.35, -4.1);
    root.add(tailBoom);

    const hStab = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.3, 0.1, 0.65)), vcpdWhiteMat);
    hStab.position.set(0, 0.38, -4.55);
    root.add(hStab);

    const tailTex = this._createVcpdTailMarkingTexture();
    const tailFinMat = this._track(
      new THREE.MeshStandardMaterial({
        map: tailTex,
        emissiveMap: tailTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.35,
        roughness: 0.32,
      })
    );
    const vFin = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.16, 1.85, 0.96)), tailFinMat);
    vFin.position.set(0, 0.92, -6.35);
    vFin.rotation.x = -0.32;
    root.add(vFin);

    // Chrome tubular landing skids & struts
    const skidGeo = this._track(new THREE.CylinderGeometry(0.065, 0.065, 4.1, 8));
    skidGeo.rotateX(Math.PI / 2);
    const skidTipGeo = this._track(new THREE.CylinderGeometry(0.065, 0.065, 0.6, 8));
    const strutGeo = this._track(new THREE.CylinderGeometry(0.048, 0.048, 1.05, 6));
    for (const side of [-1, 1]) {
      const skid = new THREE.Mesh(skidGeo, chromeMat);
      skid.position.set(side * 1.18, -1.35, 0.35);
      const skidTip = new THREE.Mesh(skidTipGeo, chromeMat);
      skidTip.rotation.x = 0.85;
      skidTip.position.set(side * 1.18, -1.16, 2.55);
      root.add(skid, skidTip);
      for (const sz of [-0.8, 1.3]) {
        const strut = new THREE.Mesh(strutGeo, chromeMat);
        strut.position.set(side * 0.98, -0.88, sz);
        strut.rotation.z = side * 0.32;
        root.add(strut);
      }
    }

    // Fast-spinning 4-blade Main Rotor + rotor disc blur
    const rotorMast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.12, 0.16, 0.85, 10)), chromeMat);
    rotorMast.position.set(0, 1.82, -0.05);
    root.add(rotorMast);

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.22, -0.05);
    const hub = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.26, 0.3, 0.24, 10)), chromeMat);
    const bladeGeo = this._track(new THREE.BoxGeometry(0.24, 0.045, 9.4));
    const blade1 = new THREE.Mesh(bladeGeo, rotorMat);
    const blade2 = new THREE.Mesh(bladeGeo, rotorMat);
    blade2.rotation.y = Math.PI / 2;
    const rotorDisc = new THREE.Mesh(
      this._track(new THREE.RingGeometry(0.45, 4.7, 32)),
      this._track(
        new THREE.MeshBasicMaterial({
          color: '#d1fae5',
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    rotorDisc.rotation.x = -Math.PI / 2;
    mainRotor.add(hub, blade1, blade2, rotorDisc);
    root.add(mainRotor);

    // Fast-spinning Tail Rotor
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.22, 0.52, -6.38);
    const tailBladeGeo = this._track(new THREE.BoxGeometry(0.04, 1.35, 0.14));
    const tb1 = new THREE.Mesh(tailBladeGeo, rotorMat);
    const tb2 = new THREE.Mesh(tailBladeGeo, rotorMat);
    tb2.rotation.x = Math.PI / 2;
    tailRotor.add(tb1, tb2);
    root.add(tailRotor);

    // Alternating VCPD Red & Blue Patrol Strobes + Halo Sprites
    const strobeGeo = this._track(new THREE.SphereGeometry(0.16, 8, 8));
    const redStrobeMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff1e42' }));
    const blueStrobeMat = this._track(new THREE.MeshBasicMaterial({ color: '#00a8ff' }));
    const redHaloMat = this._track(
      new THREE.SpriteMaterial({
        map: this._createRadialGlowTexture('#ff1e42', 'rgba(255, 30, 66, 0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.9,
      })
    );
    const blueHaloMat = this._track(
      new THREE.SpriteMaterial({
        map: this._createRadialGlowTexture('#00b4ff', 'rgba(0, 180, 255, 0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.9,
      })
    );

    const redStrobe = new THREE.Mesh(strobeGeo, redStrobeMat);
    redStrobe.position.set(1.16, -0.68, 0.65);
    const redHalo = new THREE.Sprite(redHaloMat);
    redHalo.scale.set(2.8, 2.8, 1);
    redStrobe.add(redHalo);

    const blueStrobe = new THREE.Mesh(strobeGeo, blueStrobeMat);
    blueStrobe.position.set(-1.16, -0.68, 0.65);
    const blueHalo = new THREE.Sprite(blueHaloMat);
    blueHalo.scale.set(2.8, 2.8, 1);
    blueStrobe.add(blueHalo);

    const tailStrobe = new THREE.Mesh(strobeGeo, redStrobeMat);
    tailStrobe.position.set(0, 1.88, -6.62);
    const tailHalo = new THREE.Sprite(redHaloMat);
    tailHalo.scale.set(2.2, 2.2, 1);
    tailStrobe.add(tailHalo);
    root.add(redStrobe, blueStrobe, tailStrobe);

    // Gimbaled Nose Spotlight Turret + Translucent Searchlight Cone
    const searchlightPivot = new THREE.Group();
    searchlightPivot.position.set(0, -0.82, 2.15);
    const turret = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.24, 10, 8)), chromeMat);
    const lens = new THREE.Mesh(
      this._track(new THREE.CircleGeometry(0.18, 12)),
      this._track(new THREE.MeshBasicMaterial({ color: '#ecfeff' }))
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.y = -0.22;
    searchlightPivot.add(turret, lens);

    const coneLen = 68;
    const searchConeGeo = this._track(new THREE.CylinderGeometry(0.28, 7.2, coneLen, 20, 1, true));
    searchConeGeo.translate(0, -coneLen / 2, 0);
    const searchCone = new THREE.Mesh(searchConeGeo, this._createVolumetricBeamMaterial('#cffafe', 0.24, 1.5));
    searchlightPivot.add(searchCone);
    root.add(searchlightPivot);

    const poolTex = this._createRadialGlowTexture('#00f0ff', 'rgba(0, 240, 255, 0.08)');
    const groundPool = new THREE.Mesh(
      this._track(new THREE.CircleGeometry(8.2, 24)),
      this._track(
        new THREE.MeshBasicMaterial({
          map: poolTex,
          transparent: true,
          opacity: 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );
    groundPool.rotation.x = -Math.PI / 2;
    groundPool.position.set(260, 0.08, 0);
    this.group.add(groundPool);

    this.group.add(root);
    // Collect raycast hit meshes (excluding volumetric searchlight cone & halos)
    this._heliHitMeshes = [];
    root.traverse((obj) => {
      if (obj.isMesh && obj !== searchCone) {
        this._heliHitMeshes.push(obj);
      }
    });
    // Grand scenic 1km patrol orbit over Vice Bay, Starfish Island, Ocean Beach & Downtown (altitude 58)
    this.helicopter = {
      root,
      mainRotor,
      tailRotor,
      searchlightPivot,
      groundPool,
      redStrobeMat,
      blueStrobeMat,
      redHaloMat,
      blueHaloMat,
      cx: 20,
      cz: 0,
      rx: 240,
      rz: 220,
      altitude: 58,
      omega: 0.11,
    };
  }

  // =========================================================================
  // 2. MALIBU CLUB OUTDOOR NEON DANCEFLOOR PATIO (at ei-malibu: x=276, z=-102)
  // =========================================================================
  _buildMalibuDancefloorPatio() {
    const patio = new THREE.Group();
    patio.position.set(276, 0, -102);
    this.group.add(patio);

    const frameMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#18102b', roughness: 0.45, metalness: 0.55 })
    );
    const pinkTrimMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ff2a85', emissive: '#ff2a85', emissiveIntensity: 1.8 })
    );
    const cyanTrimMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00f0ff', emissiveIntensity: 1.75 })
    );

    const baseDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(6.0, 0.14, 14.0)), frameMat);
    baseDeck.position.y = 0.09;
    baseDeck.receiveShadow = true;
    patio.add(baseDeck);

    const stripNSGeo = this._track(new THREE.BoxGeometry(6.06, 0.07, 0.1));
    const stripN = new THREE.Mesh(stripNSGeo, pinkTrimMat);
    stripN.position.set(0, 0.15, -7.02);
    const stripS = new THREE.Mesh(stripNSGeo, pinkTrimMat);
    stripS.position.set(0, 0.15, 7.02);
    const stripEWGeo = this._track(new THREE.BoxGeometry(0.1, 0.07, 14.06));
    const stripW = new THREE.Mesh(stripEWGeo, cyanTrimMat);
    stripW.position.set(-3.02, 0.15, 0);
    const stripE = new THREE.Mesh(stripEWGeo, cyanTrimMat);
    stripE.position.set(3.02, 0.15, 0);
    patio.add(stripN, stripS, stripW, stripE);

    // Instanced 4x10 Synthwave Checkerboard Neon Tiles
    const cols = 4;
    const rows = 10;
    const tileCount = cols * rows;
    const tileTex = this._createDanceTileTexture();
    const tileGeo = this._track(new THREE.PlaneGeometry(1.38, 1.32));
    tileGeo.rotateX(-Math.PI / 2);
    const tileMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#ffffff', map: tileTex, toneMapped: false })
    );

    const tileMesh = this._track(new THREE.InstancedMesh(tileGeo, tileMat, tileCount));
    const dummy = new THREE.Object3D();
    const tileMeta = [];
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dummy.position.set(-2.13 + c * 1.42, 0.168, -6.08 + r * 1.35);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tileMesh.setMatrixAt(idx, dummy.matrix);

        const baseHex = DANCE_PALETTE[(r + c) % DANCE_PALETTE.length];
        this._tmpColor.set(baseHex);
        tileMesh.setColorAt(idx, this._tmpColor);
        tileMeta.push({ r, c, baseColor: new THREE.Color(baseHex) });
        idx++;
      }
    }
    tileMesh.instanceMatrix.needsUpdate = true;
    tileMesh.instanceColor.needsUpdate = true;
    patio.add(tileMesh);

    // Twin Retro 80s DJ Speaker Stacks at NW & SW corners (against Malibu Club east wall)
    const speakerCabMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#14111f', roughness: 0.72, metalness: 0.25 })
    );
    const wooferConeMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#262138', roughness: 0.5, metalness: 0.35 })
    );
    const wooferGlowMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ff2a85', emissive: '#ff2a85', emissiveIntensity: 1.6 })
    );
    const speakerSubGeo = this._track(new THREE.BoxGeometry(1.05, 1.55, 0.95));
    const speakerTopGeo = this._track(new THREE.BoxGeometry(0.92, 0.92, 0.82));
    const wooferRingGeo = this._track(new THREE.TorusGeometry(0.3, 0.04, 8, 18));
    const wooferDiscGeo = this._track(new THREE.CylinderGeometry(0.27, 0.18, 0.08, 14));
    wooferDiscGeo.rotateZ(Math.PI / 2);

    const wooferRings = [];
    for (const [sx, sz, yaw] of [[-2.35, -6.15, -0.45], [-2.35, 6.15, 0.45]]) {
      const stack = new THREE.Group();
      stack.position.set(sx, 0.16, sz);
      stack.rotation.y = yaw;
      const sub = new THREE.Mesh(speakerSubGeo, speakerCabMat);
      sub.position.y = 0.78;
      const top = new THREE.Mesh(speakerTopGeo, speakerCabMat);
      top.position.y = 2.04;
      for (const wy of [0.46, 1.12, 2.02]) {
        const ring = new THREE.Mesh(wooferRingGeo, wooferGlowMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.53 - (wy > 1.5 ? 0.06 : 0), wy, 0);
        const cone = new THREE.Mesh(wooferDiscGeo, wooferConeMat);
        cone.position.set(0.5 - (wy > 1.5 ? 0.06 : 0), wy, 0);
        stack.add(ring, cone);
        wooferRings.push(ring);
      }
      const crest = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.96, 0.08, 0.86)), cyanTrimMat);
      crest.position.y = 2.52;
      stack.add(sub, top, crest);
      patio.add(stack);
    }

    // 4 Sweeping Skyward Pink/Cyan Malibu Club Laser Beams
    const laserHeight = 62;
    const laserBeamGeo = this._track(new THREE.CylinderGeometry(0.08, 1.45, laserHeight, 12, 1, true));
    laserBeamGeo.rotateX(Math.PI);
    laserBeamGeo.translate(0, laserHeight / 2, 0);
    const pinkLaserMat = this._createVolumetricBeamMaterial('#ff2a85', 0.25, 1.35);
    const cyanLaserMat = this._createVolumetricBeamMaterial('#00f0ff', 0.24, 1.35);
    const podGeo = this._track(new THREE.CylinderGeometry(0.22, 0.28, 0.34, 10));

    const laserSpecs = [
      { x: -2.68, z: -6.68, mat: pinkLaserMat, phase: 0.0, dirX: 1, dirZ: 1 },
      { x: 2.68, z: -6.68, mat: cyanLaserMat, phase: 1.55, dirX: -1, dirZ: 1 },
      { x: -2.68, z: 6.68, mat: cyanLaserMat, phase: 3.1, dirX: 1, dirZ: -1 },
      { x: 2.68, z: 6.68, mat: pinkLaserMat, phase: 4.65, dirX: -1, dirZ: -1 },
    ];
    const lasers = [];
    for (const ls of laserSpecs) {
      const pod = new THREE.Mesh(podGeo, frameMat);
      pod.position.set(ls.x, 0.3, ls.z);
      const pivot = new THREE.Group();
      pivot.position.set(ls.x, 0.44, ls.z);
      pivot.add(new THREE.Mesh(laserBeamGeo, ls.mat));
      patio.add(pod, pivot);
      lasers.push({ pivot, phase: ls.phase, dirX: ls.dirX, dirZ: ls.dirZ });
    }

    this.malibu = { x: 276, z: -102, tileMesh, tileMeta, wooferGlowMat, wooferRings, lasers };
  }

  // =========================================================================
  // 3. GIANT ANIMATED ROOFTOP NEON BILLBOARDS (wi-banco, wi-vcn, ei-washmall)
  // =========================================================================
  _buildRooftopBillboards() {
    const steelMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1f2338', roughness: 0.48, metalness: 0.72 })
    );
    const backingMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#121024', roughness: 0.78, metalness: 0.4 })
    );
    const bulbGeo = this._track(new THREE.SphereGeometry(0.24, 6, 6));

    for (let bIdx = 0; bIdx < ROOFTOP_BILLBOARDS.length; bIdx++) {
      const cfg = ROOFTOP_BILLBOARDS[bIdx];
      const boardW = Math.min(cfg.d - 4.0, 24.0);
      const boardH = 11.2;
      // Mount cleanly on East rooftop edge, strictly clear of center helipads & spires
      const mountX = cfg.x + cfg.w * 0.36;
      const roofY = cfg.h;
      const boardCenterY = roofY + 9.6;

      const bbGroup = new THREE.Group();
      bbGroup.position.set(mountX, 0, cfg.z);

      const colHeight = 14.8;
      const colGeo = this._track(new THREE.BoxGeometry(0.45, colHeight, 0.45));
      const braceGeo = this._track(new THREE.BoxGeometry(0.28, 11.4, 0.28));
      const legOffsetsZ = [-boardW * 0.42, -boardW * 0.14, boardW * 0.14, boardW * 0.42];

      for (const lz of legOffsetsZ) {
        const col = new THREE.Mesh(colGeo, steelMat);
        col.position.set(-0.25, roofY + colHeight / 2, lz);
        const brace = new THREE.Mesh(braceGeo, steelMat);
        brace.position.set(-1.55, roofY + 5.2, lz);
        brace.rotation.z = -0.25;
        bbGroup.add(col, brace);
      }

      const backing = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(0.42, boardH + 0.3, boardW + 0.3)),
        backingMat
      );
      backing.position.set(-0.08, boardCenterY, 0);
      bbGroup.add(backing);

      const tex = this._createBillboardTexture(cfg);
      const faceMat = this._track(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 1.35,
          roughness: 0.28,
        })
      );
      const face = new THREE.Mesh(this._track(new THREE.PlaneGeometry(boardW, boardH)), faceMat);
      face.rotation.y = Math.PI / 2;
      face.position.set(0.18, boardCenterY, 0);
      bbGroup.add(face);

      const accentTubeMat = this._track(
        new THREE.MeshStandardMaterial({ color: cfg.accent, emissive: cfg.accent, emissiveIntensity: 2.0 })
      );
      const secTubeMat = this._track(
        new THREE.MeshStandardMaterial({ color: cfg.secondary, emissive: cfg.secondary, emissiveIntensity: 1.85 })
      );

      const hTubeGeo = this._track(new THREE.BoxGeometry(0.22, 0.26, boardW + 0.55));
      const vTubeGeo = this._track(new THREE.BoxGeometry(0.22, boardH + 0.55, 0.26));
      const topTube = new THREE.Mesh(hTubeGeo, accentTubeMat);
      topTube.position.set(0.24, boardCenterY + boardH / 2 + 0.14, 0);
      const botTube = new THREE.Mesh(hTubeGeo, secTubeMat);
      botTube.position.set(0.24, boardCenterY - boardH / 2 - 0.14, 0);
      const northTube = new THREE.Mesh(vTubeGeo, accentTubeMat);
      northTube.position.set(0.24, boardCenterY, -boardW / 2 - 0.14);
      const southTube = new THREE.Mesh(vTubeGeo, secTubeMat);
      southTube.position.set(0.24, boardCenterY, boardW / 2 + 0.14);
      bbGroup.add(topTube, botTube, northTube, southTube);

      // 24 Instanced Perimeter Chase Bulbs
      const bulbCoords = [];
      const topCount = 8;
      for (let i = 0; i < topCount; i++) {
        bulbCoords.push({ y: boardCenterY + boardH / 2 + 0.42, z: -boardW / 2 + (i / (topCount - 1)) * boardW });
      }
      for (let i = 1; i <= 4; i++) {
        bulbCoords.push({ y: boardCenterY + boardH / 2 - (i / 5) * boardH, z: boardW / 2 + 0.42 });
      }
      for (let i = topCount - 1; i >= 0; i--) {
        bulbCoords.push({ y: boardCenterY - boardH / 2 - 0.42, z: -boardW / 2 + (i / (topCount - 1)) * boardW });
      }
      for (let i = 1; i <= 4; i++) {
        bulbCoords.push({ y: boardCenterY - boardH / 2 + (i / 5) * boardH, z: -boardW / 2 - 0.42 });
      }

      const bulbsInst = this._track(
        new THREE.InstancedMesh(
          bulbGeo,
          this._track(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })),
          bulbCoords.length
        )
      );
      const dummy = new THREE.Object3D();
      const accentCol = new THREE.Color(cfg.accent);
      const secCol = new THREE.Color(cfg.secondary);
      for (let i = 0; i < bulbCoords.length; i++) {
        dummy.position.set(0.32, bulbCoords[i].y, bulbCoords[i].z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bulbsInst.setMatrixAt(i, dummy.matrix);
        bulbsInst.setColorAt(i, i % 2 === 0 ? accentCol : secCol);
      }
      bulbsInst.instanceMatrix.needsUpdate = true;
      bulbsInst.instanceColor.needsUpdate = true;
      bbGroup.add(bulbsInst);

      this.group.add(bbGroup);
      this.billboards.push({
        x: mountX,
        z: cfg.z,
        faceMat,
        accentTubeMat,
        secTubeMat,
        bulbsInst,
        bulbCount: bulbCoords.length,
        accentCol,
        secCol,
        phase: bIdx * 2.1,
      });
    }
  }

  // =========================================================================
  // 4. HYMAN MEMORIAL STADIUM SWEEPING SKYWARD SEARCHLIGHTS
  // =========================================================================
  _buildStadiumSearchlights() {
    const baseMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.65 })
    );
    const beamH = 96;
    const beamGeo = this._track(new THREE.CylinderGeometry(0.32, 4.4, beamH, 14, 1, true));
    beamGeo.rotateX(Math.PI);
    beamGeo.translate(0, beamH / 2, 0);
    const cyanBeamMat = this._createVolumetricBeamMaterial('#00f0ff', 0.22, 1.45);
    const goldBeamMat = this._createVolumetricBeamMaterial('#ffd84d', 0.22, 1.45);

    const spots = [
      { x: -322, z: -372, mat: cyanBeamMat, phase: 0.0 },
      { x: -322, z: -338, mat: goldBeamMat, phase: 2.4 },
    ];
    for (const sp of spots) {
      const g = new THREE.Group();
      g.position.set(sp.x, 0, sp.z);
      const pod = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.82, 1.05, 1.15, 10)), baseMat);
      pod.position.y = 0.575;
      const pivot = new THREE.Group();
      pivot.position.y = 1.15;
      pivot.add(new THREE.Mesh(beamGeo, sp.mat));
      g.add(pod, pivot);
      this.group.add(g);
      this.stadiumSearchlights.push({ pivot, phase: sp.phase });
    }
  }

  // =========================================================================
  // 5. OCEAN BEACH MARINA SOUTH FINGER SLIPS & MOORED PASTEL SPEEDBOATS
  //    Tucked neatly off East Island west seawall (near X: 130..148, Z: 290..312)
  // =========================================================================
  _buildMarinaSouthSlipsAndBoats() {
    const woodTex = this._createWoodDockTexture();
    woodTex.repeat.set(5, 1.4);
    const woodMat = this._track(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.84 }));
    const pilingMat = this._track(new THREE.MeshStandardMaterial({ color: '#473225', roughness: 0.92 }));

    // Two finger piers extending west from East Island seawall (X: 148 -> 130) south of Pier 2!
    const pilingGeo = this._track(new THREE.CylinderGeometry(0.18, 0.21, 2.4, 8));
    for (const dz of [292, 308]) {
      const dock = new THREE.Mesh(this._track(new THREE.BoxGeometry(18.0, 0.24, 2.8)), woodMat);
      dock.position.set(139.0, -0.04, dz);
      this.group.add(dock);

      for (const px of [130.8, 136.8, 142.8, 147.2]) {
        for (const side of [-1, 1]) {
          const p = new THREE.Mesh(pilingGeo, pilingMat);
          p.position.set(px, -0.85, dz + side * 1.25);
          this.group.add(p);
        }
      }
    }

    // 3 Moored Pastel 1986 Speedboats bobbing cleanly in the marina south finger slips
    const deckMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.28 }));
    const glassMat = this._track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.85 }));
    const hullGeo = this._track(new THREE.BoxGeometry(2.3, 0.72, 6.0));
    const bowGeo = this._track(new THREE.ConeGeometry(1.42, 2.4, 4));
    bowGeo.rotateY(Math.PI / 4);
    bowGeo.rotateX(Math.PI / 2);
    bowGeo.scale(1.12, 0.52, 1.0);

    const boats = [
      { x: 136.0, z: 286.2, hull: '#6fffe9', stripe: '#ff2a85', phase: 0.3 },
      { x: 136.0, z: 300.0, hull: '#ff5c8a', stripe: '#00f0ff', phase: 2.1 },
      { x: 136.0, z: 313.8, hull: '#ffd166', stripe: '#ff2a85', phase: 4.0 },
    ];
    for (const cfg of boats) {
      const boat = new THREE.Group();
      boat.position.set(cfg.x, -0.58, cfg.z);
      boat.rotation.y = -Math.PI / 2;

      const hullMat = this._track(new THREE.MeshStandardMaterial({ color: cfg.hull, roughness: 0.28 }));
      const stripeMat = this._track(
        new THREE.MeshStandardMaterial({ color: cfg.stripe, emissive: cfg.stripe, emissiveIntensity: 1.1 })
      );
      const hull = new THREE.Mesh(hullGeo, hullMat);
      hull.position.set(0, 0.28, -0.4);
      const bow = new THREE.Mesh(bowGeo, hullMat);
      bow.position.set(0, 0.34, 3.65);
      const deck = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.0, 0.16, 5.5)), deckMat);
      deck.position.set(0, 0.68, -0.35);
      const stripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.38, 0.14, 5.7)), stripeMat);
      stripe.position.set(0, 0.48, -0.4);
      const ws = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.72, 0.54, 0.78)), glassMat);
      ws.position.set(0, 0.96, 0.85);
      ws.rotation.x = -0.48;

      boat.add(hull, bow, deck, stripe, ws);
      this.group.add(boat);
      this.mooredBoats.push({ mesh: boat, baseY: -0.58, phase: cfg.phase });
    }
  }

  // =========================================================================
  // 6. CIRCLING COASTAL SEAGULLS OVER 1KM VICE BEACH, STARFISH ISLAND & VICE BAY
  // =========================================================================
  _buildCoastalSeagulls() {
    const bodyMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 }));
    const wingMat = this._track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.62 }));
    const bodyGeo = this._track(new THREE.ConeGeometry(0.16, 0.95, 6));
    bodyGeo.rotateX(Math.PI / 2);
    const wingGeo = this._track(new THREE.BoxGeometry(1.15, 0.05, 0.32));
    wingGeo.translate(0.575, 0, 0);

    const flock = [
      { cx: 382, cz: 148, rx: 42, rz: 68, y: 26, speed: 0.32, phase: 0.0 },
      { cx: 392, cz: -120, rx: 38, rz: 62, y: 30, speed: 0.28, phase: 1.3 },
      { cx: 368, cz: -310, rx: 36, rz: 52, y: 25, speed: 0.34, phase: 2.6 },
      { cx: 356, cz: 355, rx: 34, rz: 48, y: 24, speed: 0.36, phase: 3.8 },
      { cx: 15, cz: 68, rx: 64, rz: 58, y: 29, speed: 0.26, phase: 4.7 },
      { cx: 0, cz: -135, rx: 56, rz: 52, y: 27, speed: 0.3, phase: 5.4 },
      { cx: 95, cz: 255, rx: 40, rz: 44, y: 22, speed: 0.37, phase: 0.8 },
      { cx: -92, cz: 310, rx: 42, rz: 46, y: 25, speed: 0.31, phase: 2.1 },
      { cx: -85, cz: -20, rx: 48, rz: 56, y: 28, speed: 0.29, phase: 3.3 },
      { cx: 92, cz: -240, rx: 44, rz: 50, y: 26, speed: 0.33, phase: 5.9 },
    ];

    for (const fg of flock) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const wingL = new THREE.Group();
      wingL.add(new THREE.Mesh(wingGeo, wingMat));
      const wingR = new THREE.Group();
      const wMeshR = new THREE.Mesh(wingGeo, wingMat);
      wMeshR.scale.x = -1;
      wingR.add(wMeshR);
      bird.add(body, wingL, wingR);
      this.group.add(bird);
      this.seagulls.push({ root: bird, wingL, wingR, ...fg });
    }
  }

  // =========================================================================
  // PER-FRAME ANIMATION (Zero allocations, 60 FPS)
  // Returns { helicopter: { x, z, yaw } } for radar tracking!
  // =========================================================================
  update(elapsedSec, dt = 0.016, playerX = null, playerZ = null, wantedStars = 0) {
    this._frameCounter = (this._frameCounter + 1) | 0;
    const hasPlayer = Number.isFinite(playerX) && Number.isFinite(playerZ);

    // 1. VCPD Green & White Helicopter (Routine patrol OR 3★+ Hostile Pursuit!)
    if (this.helicopter) {
      const h = this.helicopter;
      if (this.heliHp <= 0) {
        this.heliRespawnTimer -= dt;
        if (this.heliRespawnTimer <= 0) {
          this.heliHp = this.heliMaxHp;
          h.root.visible = true;
        }
        this._heliResult.helicopter.alive = this.heliHp > 0;
        this._heliResult.helicopter.hp = this.heliHp;
        this._heliResult.helicopter.hostile = false;
      } else {
        const hostile = hasPlayer && Number(wantedStars) >= 3;
        this.heliHostile = hostile;
        let hx = this._heliX;
        let hy = this._heliY;
        let hz = this._heliZ;
        let yaw = this._heliYaw;

        if (hostile) {
          const orbitAng = elapsedSec * 0.55;
          const goalX = playerX + Math.cos(orbitAng) * 28;
          const goalZ = playerZ + Math.sin(orbitAng) * 28;
          const goalY = 29 + Math.sin(elapsedSec * 1.4) * 1.6;
          const dx = goalX - hx;
          const dz = goalZ - hz;
          const dist = Math.hypot(dx, dz) || 1;
          const maxStep = Math.min(dist, 36 * dt);
          hx += (dx / dist) * maxStep;
          hz += (dz / dist) * maxStep;
          hy += (goalY - hy) * Math.min(1, dt * 2.2);
          yaw = Math.atan2(playerX - hx, playerZ - hz);
          h.root.rotation.x = 0.14;
          h.root.rotation.z = Math.sin(orbitAng) * 0.12;
        } else {
          const angle = elapsedSec * h.omega;
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const targetX = h.cx + cosA * h.rx;
          const targetZ = h.cz + sinA * h.rz;
          const targetY = h.altitude + Math.sin(elapsedSec * 1.15) * 0.6;
          const lerpT = Math.min(1, dt * 2.4);
          hx += (targetX - hx) * lerpT;
          hz += (targetZ - hz) * lerpT;
          hy += (targetY - hy) * lerpT;
          const vx = -sinA * h.rx * h.omega;
          const vz = cosA * h.rz * h.omega;
          yaw = Math.atan2(vx, vz);
          h.root.rotation.x = 0.08 + Math.sin(elapsedSec * 0.9) * 0.025;
          h.root.rotation.z = 0.16 + Math.sin(angle * 2.0) * 0.04;
        }

        this._heliX = hx;
        this._heliY = hy;
        this._heliZ = hz;
        this._heliYaw = yaw;

        h.root.position.set(hx, hy, hz);
        h.root.rotation.y = yaw;
        h.mainRotor.rotation.y += dt * 24.0;
        h.tailRotor.rotation.x += dt * 36.0;

        const strobeFreq = hostile ? 15.0 : 10.5;
        const redPulse = Math.sin(elapsedSec * strobeFreq) > 0.35;
        if (redPulse !== h._lastRedPulse) {
          h._lastRedPulse = redPulse;
          h.redStrobeMat.color.setHex(redPulse ? 0xff1e42 : 0x3a0a14);
          h.redHaloMat.opacity = redPulse ? 0.92 : 0.12;
        }
        const bluePulse = Math.sin(elapsedSec * strobeFreq + Math.PI) > 0.35;
        if (bluePulse !== h._lastBluePulse) {
          h._lastBluePulse = bluePulse;
          h.blueStrobeMat.color.setHex(bluePulse ? 0x00b4ff : 0x082038);
          h.blueHaloMat.opacity = bluePulse ? 0.92 : 0.12;
        }

        if (hostile) {
          // Lock searchlight directly onto Tommy!
          const toDist = Math.hypot(playerX - hx, playerZ - hz);
          const aimPitch = Math.atan2(toDist, Math.max(8, hy - 1));
          h.searchlightPivot.rotation.set(Math.min(1.05, aimPitch), 0, 0);
          h.groundPool.visible = true;
          h.groundPool.position.set(playerX, 0.08, playerZ);
        } else {
          const scanPitch = 0.24 + Math.sin(elapsedSec * 0.85) * 0.16;
          const scanRoll = Math.sin(elapsedSec * 1.18) * 0.26;
          h.searchlightPivot.rotation.set(scanPitch, 0, scanRoll);

          h.root.updateMatrixWorld(false);
          h.searchlightPivot.getWorldPosition(this._tmpVecA);
          h.searchlightPivot.getWorldQuaternion(this._tmpQuat);
          this._tmpVecB.set(0, -1, 0).applyQuaternion(this._tmpQuat).normalize();
          if (this._tmpVecB.y < -0.1) {
            const tGround = (0.08 - this._tmpVecA.y) / this._tmpVecB.y;
            h.groundPool.visible = true;
            h.groundPool.position.set(
              this._tmpVecA.x + this._tmpVecB.x * tGround,
              0.08,
              this._tmpVecA.z + this._tmpVecB.z * tGround
            );
          } else {
            h.groundPool.visible = false;
          }
        }

        this._heliResult.helicopter.x = hx;
        this._heliResult.helicopter.y = hy;
        this._heliResult.helicopter.z = hz;
        this._heliResult.helicopter.yaw = yaw;
        this._heliResult.helicopter.alive = true;
        this._heliResult.helicopter.hp = this.heliHp;
        this._heliResult.helicopter.maxHp = this.heliMaxHp;
        this._heliResult.helicopter.hostile = hostile;
      }
    }

    // 2. Malibu Club Outdoor Neon Dancefloor pulsing checkerboard + skyward lasers
    if (this.malibu) {
      const m = this.malibu;
      let malibuNear = true;
      if (hasPlayer) {
        const dx = m.x - playerX;
        const dz = m.z - playerZ;
        malibuNear = dx * dx + dz * dz <= 240 * 240;
      }

      if (malibuNear) {
        const beat = 0.5 + 0.5 * Math.sin(elapsedSec * Math.PI * 4.0);
        const beatSharp = Math.pow(beat, 2.2);

        m._tileAccum = (m._tileAccum || 0) + dt;
        if (m._tileAccum >= 0.05) {
          m._tileAccum = 0;
          for (let i = 0; i < m.tileMeta.length; i++) {
            const tm = m.tileMeta[i];
            const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 3.8 - tm.r * 0.55 - tm.c * 0.8);
            const checker = (tm.r + tm.c) % 2 === 0 ? beatSharp : 1.0 - beatSharp * 0.65;
            const brightness = 0.42 + wave * 0.68 + checker * 0.55;
            this._tmpColor.copy(tm.baseColor).multiplyScalar(brightness);
            m.tileMesh.setColorAt(i, this._tmpColor);
          }
          m.tileMesh.instanceColor.needsUpdate = true;
        }

        m.wooferGlowMat.emissiveIntensity = 1.0 + beatSharp * 1.35;
        const wooferScale = 1.0 + beatSharp * 0.07;
        for (let i = 0; i < m.wooferRings.length; i++) {
          m.wooferRings[i].scale.set(wooferScale, wooferScale, 1);
        }
      }

      // Always keep iconic Malibu Club skyward lasers sweeping smoothly
      for (let i = 0; i < m.lasers.length; i++) {
        const ls = m.lasers[i];
        ls.pivot.rotation.z = (0.16 + Math.sin(elapsedSec * 0.95 + ls.phase) * 0.22) * ls.dirX;
        ls.pivot.rotation.x = (0.14 + Math.cos(elapsedSec * 0.78 + ls.phase) * 0.2) * ls.dirZ;
      }
    }

    // 3. Giant Animated Rooftop Neon Billboards
    for (let i = 0; i < this.billboards.length; i++) {
      const bb = this.billboards[i];
      if (hasPlayer) {
        const dx = bb.x - playerX;
        const dz = bb.z - playerZ;
        if (dx * dx + dz * dz > 420 * 420) continue;
      }
      const wave = Math.sin(elapsedSec * 2.4 + bb.phase);
      bb.faceMat.emissiveIntensity = 1.28 + wave * 0.14;
      bb.accentTubeMat.emissiveIntensity = 1.75 + Math.sin(elapsedSec * 4.2 + bb.phase) * 0.45;
      bb.secTubeMat.emissiveIntensity = 1.75 + Math.cos(elapsedSec * 4.2 + bb.phase) * 0.45;

      const chaseStep = Math.floor(elapsedSec * 6.5 + bb.phase * 2);
      if (chaseStep !== bb.lastChaseStep) {
        bb.lastChaseStep = chaseStep;
        for (let k = 0; k < bb.bulbCount; k++) {
          const lit = (k + chaseStep) % 3 === 0;
          const baseCol = k % 2 === 0 ? bb.accentCol : bb.secCol;
          this._tmpColor.copy(baseCol).multiplyScalar(lit ? 1.85 : 0.28);
          bb.bulbsInst.setColorAt(k, this._tmpColor);
        }
        bb.bulbsInst.instanceColor.needsUpdate = true;
      }
    }

    // 4. Hyman Memorial Stadium Sweeping Searchlights
    for (let i = 0; i < this.stadiumSearchlights.length; i++) {
      const sl = this.stadiumSearchlights[i];
      sl.pivot.rotation.z = Math.sin(elapsedSec * 0.65 + sl.phase) * 0.35;
      sl.pivot.rotation.x = Math.cos(elapsedSec * 0.52 + sl.phase) * 0.3;
    }

    // 5. Bobbing Ocean Beach Marina Speedboats (skip when far or alternate frames)
    const updateBoats = hasPlayer
      ? (136 - playerX) * (136 - playerX) + (300 - playerZ) * (300 - playerZ) <= 260 * 260
      : (this._frameCounter & 1) === 0;
    if (updateBoats) {
      for (let i = 0; i < this.mooredBoats.length; i++) {
        const b = this.mooredBoats[i];
        b.mesh.position.y = b.baseY + Math.sin(elapsedSec * 1.65 + b.phase) * 0.11;
        b.mesh.rotation.z = Math.sin(elapsedSec * 1.35 + b.phase) * 0.04;
        b.mesh.rotation.x = Math.cos(elapsedSec * 1.1 + b.phase) * 0.025;
      }
    }

    // 6. Circling Coastal Seagulls with Flapping Wings (distance-culled / throttled)
    const evenFrame = (this._frameCounter & 1) === 0;
    for (let i = 0; i < this.seagulls.length; i++) {
      const sg = this.seagulls[i];
      if (hasPlayer) {
        const dx = sg.cx - playerX;
        const dz = sg.cz - playerZ;
        if (dx * dx + dz * dz > 320 * 320) continue;
      } else if (!evenFrame) {
        continue;
      }
      const a = elapsedSec * sg.speed + sg.phase;
      const sx = sg.cx + Math.cos(a) * sg.rx;
      const sz = sg.cz + Math.sin(a) * sg.rz;
      const sy = sg.y + Math.sin(elapsedSec * 1.4 + sg.phase) * 1.1;
      const vx = -Math.sin(a) * sg.rx;
      const vz = Math.cos(a) * sg.rz;
      sg.root.position.set(sx, sy, sz);
      sg.root.rotation.y = Math.atan2(vx, vz);
      const flap = Math.sin(elapsedSec * 7.5 + sg.phase * 2.0) * 0.42;
      sg.wingL.rotation.z = flap;
      sg.wingR.rotation.z = -flap;
    }

    return this._heliResult;
  }

  dispose() {
    if (this.group && this.scene) {
      this.scene.remove(this.group);
    }
    for (let i = 0; i < this.disposables.length; i++) {
      const d = this.disposables[i];
      if (d && typeof d.dispose === 'function') {
        d.dispose();
      }
    }
    this.disposables.length = 0;
    this.mooredBoats.length = 0;
    this.billboards.length = 0;
    this.stadiumSearchlights.length = 0;
    this.seagulls.length = 0;
    this.helicopter = null;
    this.malibu = null;
  }
}
