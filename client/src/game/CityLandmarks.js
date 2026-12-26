import * as THREE from 'three';

// 100% original procedural 1986 Vice City landmarks:
// 1. VCPD / Vice News Patrol Helicopter with volumetric cyan searchlight
// 2. Bayfront Marina & Rotating Neon Lighthouse on West Bay
// 3. Malibu Club Outdoor Synthwave Neon Dancefloor Patio & Skyward Lasers
// 4. Giant Animated Downtown Rooftop Neon Billboards (dt-1, dt-3, dt-4)

const DOWNTOWN_BILLBOARDS = [
  {
    id: 'dt-1',
    x: -107,
    z: -124,
    w: 24,
    d: 22,
    h: 48,
    title: 'VICE BEACH 86',
    subtitle: 'WELCOME TO NEON PARADISE',
    accent: '#ff2a85',
    secondary: '#00f0ff',
    theme: 'sunset',
  },
  {
    id: 'dt-3',
    x: -107,
    z: -10,
    w: 24,
    d: 26,
    h: 56,
    title: 'SUNSET EXPRESS',
    subtitle: 'OCEAN DRIVE NIGHT CRUISERS',
    accent: '#ffb347',
    secondary: '#ff2a85',
    theme: 'express',
  },
  {
    id: 'dt-4',
    x: -107,
    z: 50,
    w: 24,
    d: 24,
    h: 44,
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
    this._heliResult = { helicopter: { x: 54, z: -2, yaw: 0 } };

    // Animated landmark handles
    this.helicopter = null;
    this.bayWaterUniforms = null;
    this.lighthouse = null;
    this.mooredBoats = [];
    this.malibu = null;
    this.billboards = [];

    this._buildHelicopter();
    this._buildBayfrontMarinaAndLighthouse();
    this._buildMalibuDancefloorPatio();
    this._buildDowntownRooftopBillboards();
  }

  _track(resource) {
    if (resource) this.disposables.push(resource);
    return resource;
  }

  // Soft-edged volumetric beam shader (fresnel rim fade + smooth axial attenuation)
  _createVolumetricBeamMaterial(hexColor, opacity = 0.24, softPower = 1.6) {
    return this._track(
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

  _createHelicopterLiveryTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 64);

    // Classic 80s Vice City patrol stripe
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(0, 6, 256, 8);
    ctx.fillStyle = '#ff2a85';
    ctx.fillRect(0, 50, 256, 6);

    ctx.font = '900 26px Orbitron, Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 10;
    ctx.fillText('VCPD AIR 1', 128, 32);

    const tex = this._track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createLighthouseStripeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const bands = 6;
    const bandH = 512 / bands;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e11d48' : '#f8f4ec';
      ctx.fillRect(0, i * bandH, 512, bandH);

      // Subtle painted masonry band shadow
      const g = ctx.createLinearGradient(0, i * bandH, 0, (i + 1) * bandH);
      g.addColorStop(0, 'rgba(255,255,255,0.12)');
      g.addColorStop(0.85, 'rgba(0,0,0,0.02)');
      g.addColorStop(1, 'rgba(20,10,30,0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(0, i * bandH, 512, bandH);
    }

    // Subtle horizontal masonry seams
    ctx.fillStyle = 'rgba(24, 16, 36, 0.08)';
    for (let y = 0; y < 512; y += 16) {
      ctx.fillRect(0, y, 512, 1.5);
    }

    // Warm lit maritime porthole windows on alternating white stripes
    const portholeY = [128, 298, 426];
    for (let p = 0; p < portholeY.length; p++) {
      const py = portholeY[p];
      for (const px of [96, 256, 416]) {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(px, py, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe28a';
        ctx.beginPath();
        ctx.arc(px, py, 8.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = this._track(new THREE.CanvasTexture(canvas));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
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
      // Plank seam
      ctx.fillStyle = 'rgba(24, 13, 8, 0.72)';
      ctx.fillRect(x + plankW - 2, 0, 2, 256);
      // Grain highlights
      ctx.fillStyle = 'rgba(255, 228, 198, 0.08)';
      ctx.fillRect(x + 4, 0, 3, 256);
      // Nail pairs
      ctx.fillStyle = 'rgba(28, 18, 12, 0.55)';
      for (let ny = 18; ny < 256; ny += 64) {
        ctx.fillRect(x + 5, ny, 2.5, 2.5);
        ctx.fillRect(x + plankW - 9, ny, 2.5, 2.5);
      }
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

    // Dark brushed metal tile bezel
    ctx.fillStyle = '#18102b';
    ctx.fillRect(0, 0, 128, 128);

    // Bright frosted glass center (multiplied by per-instance synthwave color)
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.62, '#e8e8ff');
    grad.addColorStop(0.92, '#8a8ab8');
    grad.addColorStop(1.0, '#2a1d44');
    ctx.fillStyle = grad;
    ctx.fillRect(8, 8, 112, 112);

    // Crisp inner neon tube rim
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

    // Deep 1986 twilight synthwave backdrop gradient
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

    // Theme-specific 1980s Miami backdrop motif
    if (cfg.theme === 'sunset') {
      // Iconic striped synthwave sun behind text
      const sunGrad = ctx.createLinearGradient(512, 70, 512, 340);
      sunGrad.addColorStop(0, '#fff275');
      sunGrad.addColorStop(0.5, '#ff8e53');
      sunGrad.addColorStop(1, '#ff2a85');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(512, 220, 145, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal retro sun cutouts
      ctx.fillStyle = '#330c4d';
      for (let y = 225; y < 365; y += 22) {
        ctx.fillRect(355, y, 314, 7 + (y - 225) * 0.05);
      }

      // Perspective neon horizon grid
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

      // Flanking silhouette palm trees
      const drawPalm = (px, dir) => {
        ctx.strokeStyle = '#0c041e';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(px, 492);
        ctx.quadraticCurveTo(px + dir * 24, 340, px + dir * 48, 210);
        ctx.stroke();
        const cx = px + dir * 48;
        const cy = 210;
        ctx.lineWidth = 9;
        for (let a = 0; a < 6; a++) {
          const ang = -Math.PI * 0.9 + a * 0.62;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(
            cx + Math.cos(ang) * 58,
            cy + Math.sin(ang) * 42 - 14,
            cx + Math.cos(ang) * 96,
            cy + Math.sin(ang) * 72 + 24
          );
          ctx.stroke();
        }
      };
      drawPalm(118, 1);
      drawPalm(906, -1);
    } else if (cfg.theme === 'express') {
      // Dynamic diagonal 80s speed streaks & Art Deco chevrons
      for (let i = 0; i < 8; i++) {
        const y = 78 + i * 48;
        const streakGrad = ctx.createLinearGradient(40, y, 984, y);
        streakGrad.addColorStop(0, 'rgba(255, 42, 133, 0)');
        streakGrad.addColorStop(0.45, i % 2 === 0 ? 'rgba(255, 179, 71, 0.32)' : 'rgba(255, 42, 133, 0.28)');
        streakGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
        ctx.fillStyle = streakGrad;
        ctx.fillRect(40, y, 944, 14);
      }
      // Twin Art Deco corner chevrons
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 6;
      for (const side of [-1, 1]) {
        const bx = side < 0 ? 78 : 946;
        ctx.beginPath();
        ctx.moveTo(bx, 110);
        ctx.lineTo(bx - side * 34, 256);
        ctx.lineTo(bx, 402);
        ctx.stroke();
      }
    } else {
      // Synthwave FM radio equalizer bars & broadcast arcs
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

      // "ON AIR" glowing pill badge
      ctx.fillStyle = '#ff2a85';
      ctx.shadowColor = '#ff2a85';
      ctx.shadowBlur = 18;
      ctx.fillRect(422, 62, 180, 44);
      ctx.shadowBlur = 0;
      ctx.font = '900 24px Orbitron, Impact, "Arial Black", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('● ON AIR', 512, 84);
    }

    // Double outer neon border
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

    // Main bold neon billboard headline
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

    // Secondary glowing neon subtitle
    ctx.font = '800 32px Orbitron, Impact, "Arial Black", sans-serif';
    ctx.shadowColor = cfg.secondary;
    ctx.shadowBlur = 22;
    ctx.fillStyle = cfg.secondary;
    ctx.fillText(cfg.subtitle, 512, 336);

    // Subtle CRT/billboard scanline overlay for retro 80s authenticity
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(10, 4, 24, 0.14)';
    for (let y = 0; y < 512; y += 6) {
      ctx.fillRect(0, y, 1024, 2);
    }

    const tex = this._track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // =========================================================================
  // 1. 3D VCPD / VICE NEWS PATROL HELICOPTER (altitude y=34, rx=58, rz=78)
  // =========================================================================
  _buildHelicopter() {
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';

    const bodyNavyMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#141c38', roughness: 0.34, metalness: 0.45 })
    );
    const bodyWhiteMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.32, metalness: 0.25 })
    );
    const cyanStripeMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.4,
        roughness: 0.25,
      })
    );
    const pinkStripeMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ff2a85',
        emissive: '#ff2a85',
        emissiveIntensity: 1.25,
        roughness: 0.25,
      })
    );
    const canopyMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#164e63',
        emissive: '#063b52',
        emissiveIntensity: 0.55,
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

    // Sculpted fuselage (local +Z = nose, -Z = tail, +Y = up)
    const cabinLower = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.15, 1.35, 3.6)), bodyNavyMat);
    cabinLower.position.set(0, -0.05, 0.2);
    root.add(cabinLower);

    const cabinUpper = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.9, 0.72, 2.75)), bodyWhiteMat);
    cabinUpper.position.set(0, 0.88, -0.15);
    root.add(cabinUpper);

    // Tapered nose cone & chin radome
    const noseCone = new THREE.Mesh(this._track(new THREE.ConeGeometry(1.06, 1.85, 8)), bodyNavyMat);
    noseCone.rotation.x = Math.PI / 2;
    noseCone.rotation.z = Math.PI / 8;
    noseCone.scale.set(1.02, 1.0, 0.72);
    noseCone.position.set(0, -0.22, 2.75);
    root.add(noseCone);

    // Tinted wraparound cockpit canopy glass
    const canopyFront = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.88, 1.02, 1.55)), canopyMat);
    canopyFront.position.set(0, 0.42, 1.65);
    canopyFront.rotation.x = 0.38;
    root.add(canopyFront);

    const sideWindowGeo = this._track(new THREE.BoxGeometry(2.22, 0.72, 1.75));
    const sideWindows = new THREE.Mesh(sideWindowGeo, canopyMat);
    sideWindows.position.set(0, 0.32, 0.75);
    root.add(sideWindows);

    // Livery side badges ("VCPD AIR 1")
    const liveryTex = this._createHelicopterLiveryTexture();
    const liveryMat = this._track(
      new THREE.MeshStandardMaterial({
        map: liveryTex,
        emissiveMap: liveryTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.75,
        roughness: 0.3,
      })
    );
    const badgeGeo = this._track(new THREE.PlaneGeometry(2.2, 0.55));
    const badgeLeft = new THREE.Mesh(badgeGeo, liveryMat);
    badgeLeft.rotation.y = Math.PI / 2;
    badgeLeft.position.set(1.09, -0.12, -0.25);
    const badgeRight = new THREE.Mesh(badgeGeo, liveryMat);
    badgeRight.rotation.y = -Math.PI / 2;
    badgeRight.position.set(-1.09, -0.12, -0.25);
    root.add(badgeLeft, badgeRight);

    // Neon cyan & pink patrol stripes along fuselage
    const stripeGeo = this._track(new THREE.BoxGeometry(2.2, 0.12, 3.3));
    const stripeCyan = new THREE.Mesh(stripeGeo, cyanStripeMat);
    stripeCyan.position.set(0, -0.52, 0.22);
    root.add(stripeCyan);

    // Top turbine engine cowling + twin exhaust pipes
    const turbine = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.46, 0.58, 2.25, 10)), bodyWhiteMat);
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

    // Tapered tail boom + stabilizers + vertical fin
    const tailBoom = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.18, 0.44, 5.1, 10)), bodyNavyMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 0.35, -4.1);
    root.add(tailBoom);

    const hStab = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.3, 0.1, 0.65)), bodyWhiteMat);
    hStab.position.set(0, 0.38, -4.55);
    root.add(hStab);

    const vFin = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.14, 1.85, 0.92)), bodyWhiteMat);
    vFin.position.set(0, 0.92, -6.35);
    vFin.rotation.x = -0.32;
    root.add(vFin);

    const vFinStripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.18, 0.24, 0.88)), pinkStripeMat);
    vFinStripe.position.set(0, 1.25, -6.46);
    vFinStripe.rotation.x = -0.32;
    root.add(vFinStripe);

    // Chrome tubular landing skids & struts
    const skidGeo = this._track(new THREE.CylinderGeometry(0.065, 0.065, 4.1, 8));
    skidGeo.rotateX(Math.PI / 2);
    const skidTipGeo = this._track(new THREE.CylinderGeometry(0.065, 0.065, 0.6, 8));
    const strutGeo = this._track(new THREE.CylinderGeometry(0.048, 0.048, 1.05, 6));
    for (const side of [-1, 1]) {
      const skid = new THREE.Mesh(skidGeo, chromeMat);
      skid.position.set(side * 1.18, -1.35, 0.35);
      root.add(skid);

      const skidTip = new THREE.Mesh(skidTipGeo, chromeMat);
      skidTip.rotation.x = 0.85;
      skidTip.position.set(side * 1.18, -1.16, 2.55);
      root.add(skidTip);

      for (const sz of [-0.8, 1.3]) {
        const strut = new THREE.Mesh(strutGeo, chromeMat);
        strut.position.set(side * 0.98, -0.88, sz);
        strut.rotation.z = side * 0.32;
        root.add(strut);
      }
    }

    // Fast-spinning 4-blade Main Rotor + subtle motion-blur rotor disc
    const rotorMast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.12, 0.16, 0.85, 10)), chromeMat);
    rotorMast.position.set(0, 1.82, -0.05);
    root.add(rotorMast);

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.22, -0.05);
    const hub = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.26, 0.3, 0.24, 10)), chromeMat);
    mainRotor.add(hub);

    const bladeGeo = this._track(new THREE.BoxGeometry(0.24, 0.045, 9.4));
    const blade1 = new THREE.Mesh(bladeGeo, rotorMat);
    const blade2 = new THREE.Mesh(bladeGeo, rotorMat);
    blade2.rotation.y = Math.PI / 2;
    mainRotor.add(blade1, blade2);

    const rotorDisc = new THREE.Mesh(
      this._track(new THREE.RingGeometry(0.45, 4.7, 32)),
      this._track(
        new THREE.MeshBasicMaterial({
          color: '#a5f3fc',
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    rotorDisc.rotation.x = -Math.PI / 2;
    mainRotor.add(rotorDisc);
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

    // Flashing Red & Blue VCPD Patrol Strobes + Halo Sprites
    const strobeGeo = this._track(new THREE.SphereGeometry(0.16, 8, 8));
    const redStrobeMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff1e42' }));
    const blueStrobeMat = this._track(new THREE.MeshBasicMaterial({ color: '#00a8ff' }));

    const redGlowTex = this._createRadialGlowTexture('#ff1e42', 'rgba(255, 30, 66, 0)');
    const blueGlowTex = this._createRadialGlowTexture('#00b4ff', 'rgba(0, 180, 255, 0)');

    const redHaloMat = this._track(
      new THREE.SpriteMaterial({
        map: redGlowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.9,
      })
    );
    const blueHaloMat = this._track(
      new THREE.SpriteMaterial({
        map: blueGlowTex,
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

    // Gimbaled Nose Spotlight Turret + Translucent Cyan Volumetric Searchlight Cone
    const searchlightPivot = new THREE.Group();
    searchlightPivot.position.set(0, -0.82, 2.15);

    const turret = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.24, 10, 8)), chromeMat);
    const lens = new THREE.Mesh(
      this._track(new THREE.CircleGeometry(0.18, 12)),
      this._track(new THREE.MeshBasicMaterial({ color: '#c0ffff' }))
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.y = -0.22;
    searchlightPivot.add(turret, lens);

    const coneLen = 40;
    const searchConeGeo = this._track(new THREE.CylinderGeometry(0.24, 5.4, coneLen, 22, 1, true));
    searchConeGeo.translate(0, -coneLen / 2, 0);
    const searchConeMat = this._createVolumetricBeamMaterial('#00f0ff', 0.26, 1.5);
    const searchCone = new THREE.Mesh(searchConeGeo, searchConeMat);
    searchlightPivot.add(searchCone);
    root.add(searchlightPivot);

    // Sweeping Cyan Ground Light Pool projected on the streets below
    const poolTex = this._createRadialGlowTexture('#00f0ff', 'rgba(0, 240, 255, 0.08)');
    const poolMat = this._track(
      new THREE.MeshBasicMaterial({
        map: poolTex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const groundPool = new THREE.Mesh(this._track(new THREE.CircleGeometry(6.6, 24)), poolMat);
    groundPool.rotation.x = -Math.PI / 2;
    groundPool.position.set(54, 0.08, -2);
    this.group.add(groundPool);

    this.group.add(root);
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
      cx: -4,
      cz: -2,
      rx: 58,
      rz: 78,
      altitude: 34,
      omega: 0.24,
    };
  }

  // =========================================================================
  // 2. BAYFRONT MARINA & ROTATING NEON LIGHTHOUSE (West Bay)
  // =========================================================================
  _buildBayfrontMarinaAndLighthouse() {
    const marinaGroup = new THREE.Group();
    this.group.add(marinaGroup);

    // Concrete Bayfront Seawall edge at x = -146.2 separating Bayfront Ave from West Bay cove
    const seawallMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#9f95b5', roughness: 0.78 })
    );
    const seawall = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.6, 0.56, 304)), seawallMat);
    seawall.position.set(-146.2, 0.24, 0);
    seawall.receiveShadow = true;
    marinaGroup.add(seawall);

    const seawallNeon = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(0.18, 0.14, 300)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: '#00f0ff',
          emissive: '#00f0ff',
          emissiveIntensity: 1.45,
        })
      )
    );
    seawallNeon.position.set(-146.98, 0.44, 0);
    marinaGroup.add(seawallNeon);

    // Shimmering Animated West Bay Marina Cove Water (x: -146.8 to -198)
    this.bayWaterUniforms = {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#0c1c42') },
      uShallow: { value: new THREE.Color('#0b5e82') },
      uNeonPink: { value: new THREE.Color('#ff2a85') },
      uNeonGold: { value: new THREE.Color('#ffb347') },
    };
    const bayCoveMat = this._track(
      new THREE.ShaderMaterial({
        uniforms: this.bayWaterUniforms,
        vertexShader: `
          uniform float uTime;
          varying vec3 vWorldPos;
          void main() {
            vec3 pos = position;
            pos.z += sin(pos.x * 0.22 + uTime * 1.5) * 0.06 + cos(pos.y * 0.18 + uTime * 1.1) * 0.05;
            vec4 wp = modelMatrix * vec4(pos, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uDeep;
          uniform vec3 uShallow;
          uniform vec3 uNeonPink;
          uniform vec3 uNeonGold;
          varying vec3 vWorldPos;
          void main() {
            float shore = smoothstep(-146.8, -172.0, vWorldPos.x);
            vec3 col = mix(uShallow, uDeep, shore);
            float ripple = sin(vWorldPos.x * 0.55 + uTime * 2.1) * cos(vWorldPos.z * 0.42 - uTime * 1.6);
            col += uNeonPink * max(0.0, ripple) * 0.12 * (1.0 - shore * 0.6);
            float goldGlint = pow(max(0.0, sin(vWorldPos.z * 0.25 + uTime * 1.8) * cos(vWorldPos.x * 0.35 - uTime * 1.3)), 4.0);
            col += uNeonGold * goldGlint * 0.22;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    const bayCove = new THREE.Mesh(this._track(new THREE.PlaneGeometry(54, 316, 18, 42)), bayCoveMat);
    bayCove.rotation.x = -Math.PI / 2;
    bayCove.position.set(-173.8, 0.02, 0);
    marinaGroup.add(bayCove);

    // -----------------------------------------------------------------------
    // 2A. Rotating Neon Lighthouse at (x: -158, z: -115)
    // -----------------------------------------------------------------------
    const lhGroup = new THREE.Group();
    lhGroup.position.set(-158, 0, -115);

    const stoneMat = this._track(new THREE.MeshStandardMaterial({ color: '#5c5870', roughness: 0.88 }));
    const darkMetalMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e1b33', roughness: 0.38, metalness: 0.72 })
    );
    const roofRedMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.42, metalness: 0.2 })
    );
    const cyanNeonMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.75,
        roughness: 0.2,
      })
    );

    // Stepped octagonal breakwater islet
    const isletLower = new THREE.Mesh(this._track(new THREE.CylinderGeometry(6.8, 8.2, 0.95, 10)), stoneMat);
    isletLower.position.y = 0.32;
    const isletDeck = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(5.5, 6.1, 0.48, 10)),
      this._track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.76 }))
    );
    isletDeck.position.y = 0.96;
    lhGroup.add(isletLower, isletDeck);

    // Perimeter breakwater rocks
    const rockGeo = this._track(new THREE.DodecahedronGeometry(1.05, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const rock = new THREE.Mesh(rockGeo, stoneMat);
      rock.position.set(Math.cos(a) * 7.2, 0.35, Math.sin(a) * 7.2);
      rock.scale.set(1.15, 0.65 + (i % 3) * 0.16, 0.95);
      rock.rotation.set(i * 0.4, i * 0.9, 0.2);
      lhGroup.add(rock);
    }

    // Classic Red-White Striped Tapered Cylinder Tower
    const stripeTex = this._createLighthouseStripeTexture();
    const towerMat = this._track(
      new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.62, metalness: 0.08 })
    );
    const tower = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.85, 3.0, 22.5, 24)), towerMat);
    tower.position.y = 12.4;
    tower.castShadow = true;
    lhGroup.add(tower);

    // Keeper entrance arch facing East (+X toward Vice City)
    const entryBox = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.2, 3.0, 1.9)), stoneMat);
    entryBox.position.set(2.95, 2.5, 0);
    const entryDoor = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(0.18, 2.2, 1.15)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: '#ffb347',
          emissive: '#ff8c24',
          emissiveIntensity: 0.85,
        })
      )
    );
    entryDoor.position.set(3.52, 2.2, 0);
    lhGroup.add(entryBox, entryDoor);

    // Observation gallery platform + glowing cyan neon collar + iron rail
    const galleryDeck = new THREE.Mesh(this._track(new THREE.CylinderGeometry(2.85, 2.35, 0.72, 24)), darkMetalMat);
    galleryDeck.position.y = 23.85;
    const galleryNeon = new THREE.Mesh(this._track(new THREE.TorusGeometry(2.88, 0.1, 8, 32)), cyanNeonMat);
    galleryNeon.rotation.x = Math.PI / 2;
    galleryNeon.position.y = 24.0;
    const galleryRail = new THREE.Mesh(this._track(new THREE.TorusGeometry(2.72, 0.06, 6, 28)), darkMetalMat);
    galleryRail.rotation.x = Math.PI / 2;
    galleryRail.position.y = 24.92;
    lhGroup.add(galleryDeck, galleryNeon, galleryRail);

    // Glass Lantern Room + Mullions + Glowing Warm-Gold Fresnel Lamp
    const lanternGlass = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(1.92, 1.92, 3.1, 18)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: '#a5f3fc',
          emissive: '#ffb347',
          emissiveIntensity: 0.4,
          transparent: true,
          opacity: 0.42,
          roughness: 0.12,
          metalness: 0.65,
        })
      )
    );
    lanternGlass.position.y = 25.75;
    lhGroup.add(lanternGlass);

    const mullionGeo = this._track(new THREE.CylinderGeometry(0.055, 0.055, 3.15, 6));
    for (let m = 0; m < 8; m++) {
      const ma = (m / 8) * Math.PI * 2;
      const mullion = new THREE.Mesh(mullionGeo, darkMetalMat);
      mullion.position.set(Math.cos(ma) * 1.94, 25.75, Math.sin(ma) * 1.94);
      lhGroup.add(mullion);
    }

    const lampCore = new THREE.Mesh(
      this._track(new THREE.OctahedronGeometry(0.88, 1)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: '#fff4b8',
          emissive: '#ffd166',
          emissiveIntensity: 2.4,
          roughness: 0.15,
        })
      )
    );
    lampCore.position.y = 25.75;
    lhGroup.add(lampCore);

    // Red cupola roof + finial spire + blinking aviation tip
    const cupola = new THREE.Mesh(this._track(new THREE.ConeGeometry(2.22, 2.25, 18)), roofRedMat);
    cupola.position.y = 28.4;
    const finial = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.06, 0.12, 1.8, 6)), darkMetalMat);
    finial.position.y = 30.2;
    const tipBeaconMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff2a55' }));
    const tipBeacon = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.24, 8, 8)), tipBeaconMat);
    tipBeacon.position.y = 31.15;
    lhGroup.add(cupola, finial, tipBeacon);

    // Rotating Warm-Gold Volumetric Beacon Cone (dual opposing sweeping cones)
    const beaconPivot = new THREE.Group();
    beaconPivot.position.y = 25.75;

    const beaconLen = 68;
    const beaconGeo = this._track(new THREE.CylinderGeometry(0.52, 8.2, beaconLen, 22, 1, true));
    // Shift so narrow apex starts at local origin and opens outward along +Z
    beaconGeo.rotateX(-Math.PI / 2);
    beaconGeo.translate(0, 0, beaconLen / 2 + 1.1);

    const beaconMat = this._createVolumetricBeamMaterial('#ffd166', 0.23, 1.55);
    const beamForward = new THREE.Mesh(beaconGeo, beaconMat);
    const beamReverse = new THREE.Mesh(beaconGeo, beaconMat);
    beamReverse.rotation.y = Math.PI;
    beaconPivot.add(beamForward, beamReverse);
    lhGroup.add(beaconPivot);

    marinaGroup.add(lhGroup);
    this.lighthouse = { beaconPivot, lampCore, tipBeaconMat };

    // -----------------------------------------------------------------------
    // 2B. Wooden Marina Docks at z = -40 & z = 20 (x: -147..-164)
    //     + Moored Pastel Speedboats + Glowing Dock Bollards
    // -----------------------------------------------------------------------
    const woodTex = this._createWoodDockTexture();
    woodTex.repeat.set(6, 1.6);
    const woodMat = this._track(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.84 }));
    const pilingMat = this._track(new THREE.MeshStandardMaterial({ color: '#473225', roughness: 0.92 }));
    const bollardBodyMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.65 })
    );
    const bollardAmberMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffd166',
        emissive: '#ffb347',
        emissiveIntensity: 1.9,
      })
    );
    const bollardCyanMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#7bf1ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.75,
      })
    );

    const pilingGeo = this._track(new THREE.CylinderGeometry(0.18, 0.21, 2.2, 8));
    const bollardBaseGeo = this._track(new THREE.CylinderGeometry(0.14, 0.18, 0.68, 8));
    const bollardLampGeo = this._track(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 8));
    const bollardCapGeo = this._track(new THREE.ConeGeometry(0.18, 0.14, 8));

    const dockCentersZ = [-40, 20];
    const boatConfigs = [
      { x: -156.5, z: -45.2, hull: '#6fffe9', stripe: '#ff2a85', yaw: Math.PI * 0.5, phase: 0.2 },
      { x: -156.5, z: -34.8, hull: '#ff5c8a', stripe: '#00f0ff', yaw: Math.PI * 0.5, phase: 1.9 },
      { x: -156.5, z: 14.8, hull: '#ffd166', stripe: '#ff2a85', yaw: Math.PI * 0.5, phase: 3.4 },
      { x: -156.5, z: 25.2, hull: '#c77dff', stripe: '#00f0ff', yaw: Math.PI * 0.5, phase: 4.8 },
    ];

    for (let dIdx = 0; dIdx < dockCentersZ.length; dIdx++) {
      const dz = dockCentersZ[dIdx];
      const dockG = new THREE.Group();
      dockG.position.set(0, 0, dz);

      // Main pier deck spanning x = -147 to -164 (17m long, 3.6m wide)
      const mainDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(17.2, 0.24, 3.6)), woodMat);
      mainDeck.position.set(-155.5, 0.68, 0);
      mainDeck.receiveShadow = true;
      dockG.add(mainDeck);

      // Twin side finger piers creating sheltered boat slips
      const fingerGeo = this._track(new THREE.BoxGeometry(1.4, 0.2, 8.6));
      for (const fx of [-152.2, -162.8]) {
        const fingerN = new THREE.Mesh(fingerGeo, woodMat);
        fingerN.position.set(fx, 0.64, -6.1);
        const fingerS = new THREE.Mesh(fingerGeo, woodMat);
        fingerS.position.set(fx, 0.64, 6.1);
        dockG.add(fingerN, fingerS);
      }

      // Submerged wooden dock pilings
      for (let px = -147.8; px >= -163.5; px -= 3.9) {
        for (const pz of [-1.65, 1.65]) {
          const piling = new THREE.Mesh(pilingGeo, pilingMat);
          piling.position.set(px, 0.15, pz);
          dockG.add(piling);
        }
      }
      // Corner mooring pilings at finger tips
      for (const fx of [-152.2, -162.8]) {
        for (const fz of [-10.1, 10.1]) {
          const tipPiling = new THREE.Mesh(pilingGeo, pilingMat);
          tipPiling.position.set(fx, 0.42, fz);
          dockG.add(tipPiling);
        }
      }

      // Glowing Dock Bollards along pier edges
      const lampMat = dIdx === 0 ? bollardAmberMat : bollardCyanMat;
      for (const bx of [-148.0, -153.2, -158.4, -163.4]) {
        for (const bz of [-1.52, 1.52]) {
          const post = new THREE.Mesh(bollardBaseGeo, bollardBodyMat);
          post.position.set(bx, 1.12, bz);
          const glow = new THREE.Mesh(bollardLampGeo, lampMat);
          glow.position.set(bx, 1.56, bz);
          const cap = new THREE.Mesh(bollardCapGeo, bollardBodyMat);
          cap.position.set(bx, 1.72, bz);
          dockG.add(post, glow, cap);
        }
      }

      // Sleek Neon Marina Pier Entrance Frame at x = -147.2
      const postGeo = this._track(new THREE.BoxGeometry(0.22, 3.3, 0.22));
      const pN = new THREE.Mesh(postGeo, bollardBodyMat);
      pN.position.set(-147.2, 2.35, -1.65);
      const pS = new THREE.Mesh(postGeo, bollardBodyMat);
      pS.position.set(-147.2, 2.35, 1.65);
      const header = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.26, 0.28, 3.65)), bollardBodyMat);
      header.position.set(-147.2, 3.92, 0);
      const headerNeon = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(0.32, 0.1, 3.5)),
        dIdx === 0 ? cyanNeonMat : bollardAmberMat
      );
      headerNeon.position.set(-147.2, 3.74, 0);
      dockG.add(pN, pS, header, headerNeon);

      marinaGroup.add(dockG);
    }

    // Build 4 Moored Pastel 1986 Speedboats
    const boatDeckMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.28, metalness: 0.15 })
    );
    const boatGlassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: '#06334a',
        emissiveIntensity: 0.4,
        roughness: 0.12,
        metalness: 0.85,
      })
    );
    const chromeOutboardMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 })
    );

    const hullBodyGeo = this._track(new THREE.BoxGeometry(2.35, 0.72, 6.2));
    const bowConeGeo = this._track(new THREE.ConeGeometry(1.48, 2.55, 4));
    bowConeGeo.rotateY(Math.PI / 4);
    bowConeGeo.rotateX(Math.PI / 2);
    bowConeGeo.scale(1.12, 0.52, 1.0);

    for (const cfg of boatConfigs) {
      const boat = new THREE.Group();
      boat.position.set(cfg.x, 0.24, cfg.z);
      boat.rotation.y = cfg.yaw;

      const hullMat = this._track(
        new THREE.MeshStandardMaterial({ color: cfg.hull, roughness: 0.28, metalness: 0.22 })
      );
      const stripeMat = this._track(
        new THREE.MeshStandardMaterial({
          color: cfg.stripe,
          emissive: cfg.stripe,
          emissiveIntensity: 1.15,
          roughness: 0.25,
        })
      );

      const hull = new THREE.Mesh(hullBodyGeo, hullMat);
      hull.position.set(0, 0.28, -0.4);
      const bow = new THREE.Mesh(bowConeGeo, hullMat);
      bow.position.set(0, 0.34, 3.85);
      const deck = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.05, 0.16, 5.7)), boatDeckMat);
      deck.position.set(0, 0.68, -0.35);

      const stripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.42, 0.14, 5.9)), stripeMat);
      stripe.position.set(0, 0.48, -0.4);

      const windshield = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.78, 0.56, 0.82)), boatGlassMat);
      windshield.position.set(0, 0.98, 0.85);
      windshield.rotation.x = -0.48;

      const seat = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.65, 0.42, 1.6)), hullMat);
      seat.position.set(0, 0.86, -1.65);

      const motor = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.48, 0.68, 0.55)), chromeOutboardMat);
      motor.position.set(0, 0.52, -3.55);

      boat.add(hull, bow, deck, stripe, windshield, seat, motor);
      marinaGroup.add(boat);
      this.mooredBoats.push({ mesh: boat, baseY: 0.24, phase: cfg.phase });
    }
  }

  // =========================================================================
  // 3. MALIBU CLUB OUTDOOR NEON DANCEFLOOR PATIO (x: -31, z: -70, 6m x 14m)
  // =========================================================================
  _buildMalibuDancefloorPatio() {
    const patio = new THREE.Group();
    patio.position.set(-31, 0, -70);
    this.group.add(patio);

    // Base stage slab centered at y = 0.09 (top at 0.16, clears sidewalk at 0.14 cleanly, zero collision block)
    const frameMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#18102b', roughness: 0.45, metalness: 0.55 })
    );
    const pinkTrimMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ff2a85',
        emissive: '#ff2a85',
        emissiveIntensity: 1.8,
      })
    );
    const cyanTrimMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.75,
      })
    );

    const baseDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(6.0, 0.14, 14.0)), frameMat);
    baseDeck.position.y = 0.09;
    baseDeck.receiveShadow = true;
    patio.add(baseDeck);

    // Glowing perimeter neon curb strips around the 6m x 14m dancefloor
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

    // Instanced 4x10 Synthwave Checkerboard Neon Tiles (40 glowing tiles in 1 draw call!)
    const cols = 4;
    const rows = 10;
    const tileCount = cols * rows;
    const tileW = 1.38;
    const tileD = 1.32;
    const tileTex = this._createDanceTileTexture();
    const tileGeo = this._track(new THREE.PlaneGeometry(tileW, tileD));
    tileGeo.rotateX(-Math.PI / 2);

    const tileMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        map: tileTex,
        toneMapped: false,
      })
    );

    const tileMesh = this._track(new THREE.InstancedMesh(tileGeo, tileMat, tileCount));
    const dummy = new THREE.Object3D();
    const tileMeta = [];

    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tx = -2.13 + c * 1.42;
        const tz = -6.08 + r * 1.35;
        dummy.position.set(tx, 0.168, tz);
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

    // Twin Retro 80s DJ Speaker Stacks at NW & SW patio corners
    const speakerCabMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#14111f', roughness: 0.72, metalness: 0.25 })
    );
    const wooferConeMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#262138', roughness: 0.5, metalness: 0.35 })
    );
    const wooferGlowMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ff2a85',
        emissive: '#ff2a85',
        emissiveIntensity: 1.6,
      })
    );
    const speakerSubGeo = this._track(new THREE.BoxGeometry(1.05, 1.55, 0.95));
    const speakerTopGeo = this._track(new THREE.BoxGeometry(0.92, 0.92, 0.82));
    const wooferRingGeo = this._track(new THREE.TorusGeometry(0.3, 0.04, 8, 18));
    const wooferDiscGeo = this._track(new THREE.CylinderGeometry(0.27, 0.18, 0.08, 14));
    wooferDiscGeo.rotateZ(Math.PI / 2);

    const wooferRings = [];
    for (const [sx, sz, yaw] of [
      [-2.35, -6.15, -0.45],
      [-2.35, 6.15, 0.45],
    ]) {
      const stack = new THREE.Group();
      stack.position.set(sx, 0.16, sz);
      stack.rotation.y = yaw;

      const sub = new THREE.Mesh(speakerSubGeo, speakerCabMat);
      sub.position.y = 0.78;
      sub.castShadow = true;

      const top = new THREE.Mesh(speakerTopGeo, speakerCabMat);
      top.position.y = 2.04;
      top.castShadow = true;

      for (const wy of [0.46, 1.12, 2.02]) {
        const ring = new THREE.Mesh(wooferRingGeo, wooferGlowMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.53 - (wy > 1.5 ? 0.06 : 0), wy, 0);
        const cone = new THREE.Mesh(wooferDiscGeo, wooferConeMat);
        cone.position.set(0.5 - (wy > 1.5 ? 0.06 : 0), wy, 0);
        stack.add(ring, cone);
        wooferRings.push(ring);
      }

      // Glowing neon top crest strip
      const crest = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.96, 0.08, 0.86)), cyanTrimMat);
      crest.position.y = 2.52;
      stack.add(sub, top, crest);
      patio.add(stack);
    }

    // Brass VIP Stanchion Bollards & Draped Velvet Ropes (leaving wide center VIP opening)
    const brassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f5c542', roughness: 0.25, metalness: 0.88 })
    );
    const velvetMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#b91c5c',
        emissive: '#5c0a2c',
        emissiveIntensity: 0.45,
        roughness: 0.75,
      })
    );
    const postBaseGeo = this._track(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 12));
    const postShaftGeo = this._track(new THREE.CylinderGeometry(0.035, 0.04, 0.96, 8));
    const postBallGeo = this._track(new THREE.SphereGeometry(0.075, 10, 8));

    const ropeSpans = [
      // North flank
      [
        [-1.3, -6.78],
        [0.8, -6.78],
        [2.82, -6.78],
        [2.82, -3.2],
      ],
      // South flank
      [
        [-1.3, 6.78],
        [0.8, 6.78],
        [2.82, 6.78],
        [2.82, 3.2],
      ],
    ];

    for (const chain of ropeSpans) {
      for (let i = 0; i < chain.length; i++) {
        const [bx, bz] = chain[i];
        const base = new THREE.Mesh(postBaseGeo, brassMat);
        base.position.set(bx, 0.2, bz);
        const shaft = new THREE.Mesh(postShaftGeo, brassMat);
        shaft.position.set(bx, 0.68, bz);
        const ball = new THREE.Mesh(postBallGeo, brassMat);
        ball.position.set(bx, 1.18, bz);
        patio.add(base, shaft, ball);

        if (i < chain.length - 1) {
          const [nx, nz] = chain[i + 1];
          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(bx, 1.04, bz),
            new THREE.Vector3((bx + nx) / 2, 0.72, (bz + nz) / 2),
            new THREE.Vector3(nx, 1.04, nz)
          );
          const ropeGeo = this._track(new THREE.TubeGeometry(curve, 10, 0.032, 6, false));
          patio.add(new THREE.Mesh(ropeGeo, velvetMat));
        }
      }
    }

    // 4 Translucent Skyward Pink/Cyan Laser Beams gently sweeping the twilight sky
    const laserHeight = 58;
    // Narrow emitter apex (vUv.y = 1) rotated to y = 0, widening & fading upward into the twilight sky (vUv.y = 0)
    const laserBeamGeo = this._track(new THREE.CylinderGeometry(0.08, 1.45, laserHeight, 12, 1, true));
    laserBeamGeo.rotateX(Math.PI);
    laserBeamGeo.translate(0, laserHeight / 2, 0);

    const pinkLaserMat = this._createVolumetricBeamMaterial('#ff2a85', 0.26, 1.35);
    const cyanLaserMat = this._createVolumetricBeamMaterial('#00f0ff', 0.25, 1.35);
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
      patio.add(pod);

      const pivot = new THREE.Group();
      pivot.position.set(ls.x, 0.44, ls.z);
      const beam = new THREE.Mesh(laserBeamGeo, ls.mat);
      pivot.add(beam);
      patio.add(pivot);
      lasers.push({ pivot, phase: ls.phase, dirX: ls.dirX, dirZ: ls.dirZ });
    }

    this.malibu = {
      tileMesh,
      tileMeta,
      wooferGlowMat,
      wooferRings,
      lasers,
    };
  }

  // =========================================================================
  // 4. GIANT ANIMATED DOWNTOWN ROOFTOP NEON BILLBOARDS (dt-1, dt-3, dt-4)
  // =========================================================================
  _buildDowntownRooftopBillboards() {
    const steelMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1f2338', roughness: 0.48, metalness: 0.72 })
    );
    const backingMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#121024', roughness: 0.78, metalness: 0.4 })
    );
    const bulbGeo = this._track(new THREE.SphereGeometry(0.24, 6, 6));

    for (let bIdx = 0; bIdx < DOWNTOWN_BILLBOARDS.length; bIdx++) {
      const cfg = DOWNTOWN_BILLBOARDS[bIdx];
      const boardW = Math.min(cfg.d - 2.0, 20.5);
      const boardH = 10.0;
      // Mount cleanly on East rooftop edge (x = -96.5), strictly clear of stepped crown (-100.04) & beacon (-107)
      const mountX = cfg.x + cfg.w / 2 - 1.5;
      const roofY = cfg.h;
      const boardCenterY = roofY + 9.2;

      const bbGroup = new THREE.Group();
      bbGroup.position.set(mountX, 0, cfg.z);

      // Steel truss vertical columns & rear A-frame support struts
      const colHeight = 14.0;
      const colGeo = this._track(new THREE.BoxGeometry(0.45, colHeight, 0.45));
      const braceGeo = this._track(new THREE.BoxGeometry(0.28, 12.2, 0.28));
      const legOffsetsZ = [-boardW * 0.42, -boardW * 0.14, boardW * 0.14, boardW * 0.42];

      for (const lz of legOffsetsZ) {
        const col = new THREE.Mesh(colGeo, steelMat);
        col.position.set(-0.25, roofY + colHeight / 2, lz);
        bbGroup.add(col);

        // Angled rear strut anchored to rooftop slab at local x = -3.0 (world x = -99.5, clear of crown!)
        const brace = new THREE.Mesh(braceGeo, steelMat);
        brace.position.set(-1.65, roofY + 5.6, lz);
        brace.rotation.z = -0.25;
        bbGroup.add(brace);
      }

      // Horizontal steel truss cross-beams & maintenance catwalk
      const crossBeamGeo = this._track(new THREE.BoxGeometry(0.36, 0.36, boardW + 0.6));
      for (const cy of [roofY + 2.2, roofY + 4.2, roofY + 14.2]) {
        const beam = new THREE.Mesh(crossBeamGeo, steelMat);
        beam.position.set(-0.25, cy, 0);
        bbGroup.add(beam);
      }
      const catwalk = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.5, 0.18, boardW + 0.8)), steelMat);
      catwalk.position.set(0.65, roofY + 4.05, 0);
      bbGroup.add(catwalk);

      // Rear steel backing box so billboard looks solid from West / Bayfront Ave
      const backing = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.42, boardH + 0.3, boardW + 0.3)), backingMat);
      backing.position.set(-0.08, boardCenterY, 0);
      bbGroup.add(backing);

      // Glowing procedural CanvasTexture billboard face facing East (+X toward Ocean Drive)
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

      // Glowing Animated Outer Neon Border Tubes
      const accentTubeMat = this._track(
        new THREE.MeshStandardMaterial({
          color: cfg.accent,
          emissive: cfg.accent,
          emissiveIntensity: 2.0,
          roughness: 0.2,
        })
      );
      const secTubeMat = this._track(
        new THREE.MeshStandardMaterial({
          color: cfg.secondary,
          emissive: cfg.secondary,
          emissiveIntensity: 1.85,
          roughness: 0.2,
        })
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

      // 24 Instanced Animated Perimeter Marquee Chase Bulbs
      const bulbCoords = [];
      const topCount = 8;
      for (let i = 0; i < topCount; i++) {
        const z = -boardW / 2 + (i / (topCount - 1)) * boardW;
        bulbCoords.push({ y: boardCenterY + boardH / 2 + 0.42, z });
      }
      for (let i = 1; i <= 4; i++) {
        const y = boardCenterY + boardH / 2 - (i / 5) * boardH;
        bulbCoords.push({ y, z: boardW / 2 + 0.42 });
      }
      for (let i = topCount - 1; i >= 0; i--) {
        const z = -boardW / 2 + (i / (topCount - 1)) * boardW;
        bulbCoords.push({ y: boardCenterY - boardH / 2 - 0.42, z });
      }
      for (let i = 1; i <= 4; i++) {
        const y = boardCenterY - boardH / 2 + (i / 5) * boardH;
        bulbCoords.push({ y, z: -boardW / 2 - 0.42 });
      }

      const bulbMat = this._track(
        new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
      );
      const bulbsInst = this._track(new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCoords.length));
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
  // PER-FRAME ANIMATION (Zero allocations, 60 FPS)
  // Returns { helicopter: { x, z } } for radar tracking!
  // =========================================================================
  update(elapsedSec, dt = 0.016) {
    // 1. VCPD / Vice News Helicopter patrol loop + rotors + strobes + searchlight
    if (this.helicopter) {
      const h = this.helicopter;
      const angle = elapsedSec * h.omega;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      const hx = h.cx + cosA * h.rx;
      const hz = h.cz + sinA * h.rz;
      const hy = h.altitude + Math.sin(elapsedSec * 1.15) * 0.55;

      const vx = -sinA * h.rx * h.omega;
      const vz = cosA * h.rz * h.omega;
      const yaw = Math.atan2(vx, vz);

      h.root.position.set(hx, hy, hz);
      h.root.rotation.y = yaw;
      h.root.rotation.x = 0.08 + Math.sin(elapsedSec * 0.9) * 0.025;
      h.root.rotation.z = 0.19 + Math.sin(angle * 2.0) * 0.04;

      // High-RPM spinning main & tail rotors
      h.mainRotor.rotation.y += dt * 24.0;
      h.tailRotor.rotation.x += dt * 36.0;

      // Crisp alternating VCPD Red / Blue strobe pulse
      const redPulse = Math.sin(elapsedSec * 10.5) > 0.35;
      const bluePulse = Math.sin(elapsedSec * 10.5 + Math.PI) > 0.35;
      h.redStrobeMat.color.set(redPulse ? '#ff1e42' : '#3a0a14');
      h.blueStrobeMat.color.set(bluePulse ? '#00b4ff' : '#082038');
      h.redHaloMat.opacity = redPulse ? 0.92 : 0.12;
      h.blueHaloMat.opacity = bluePulse ? 0.92 : 0.12;

      // Sweeping volumetric cyan searchlight cone & projected street pool
      const scanPitch = 0.24 + Math.sin(elapsedSec * 0.85) * 0.16;
      const scanRoll = Math.sin(elapsedSec * 1.18) * 0.26;
      h.searchlightPivot.rotation.set(scanPitch, 0, scanRoll);

      // Project searchlight axis (0, -1, 0) into world space to position ground pool on street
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

      this._heliResult.helicopter.x = hx;
      this._heliResult.helicopter.z = hz;
      this._heliResult.helicopter.yaw = yaw;
    }

    // 2. Bayfront Marina water shimmer, Lighthouse rotating beacon, and bobbing speedboats
    if (this.bayWaterUniforms) {
      this.bayWaterUniforms.uTime.value = elapsedSec;
    }
    if (this.lighthouse) {
      this.lighthouse.beaconPivot.rotation.y = elapsedSec * 0.65;
      this.lighthouse.lampCore.rotation.y = elapsedSec * 1.3;
      const tipOn = Math.sin(elapsedSec * 4.2) > 0.15;
      this.lighthouse.tipBeaconMat.color.set(tipOn ? '#ff2a55' : '#3d0a18');
    }
    for (let i = 0; i < this.mooredBoats.length; i++) {
      const b = this.mooredBoats[i];
      b.mesh.position.y = b.baseY + Math.sin(elapsedSec * 1.65 + b.phase) * 0.11;
      b.mesh.rotation.z = Math.sin(elapsedSec * 1.35 + b.phase) * 0.042;
      b.mesh.rotation.x = Math.cos(elapsedSec * 1.1 + b.phase) * 0.025;
    }

    // 3. Malibu Club Outdoor Neon Dancefloor pulsing checkerboard + skyward lasers
    if (this.malibu) {
      const m = this.malibu;
      const beat = 0.5 + 0.5 * Math.sin(elapsedSec * Math.PI * 4.0); // 120 BPM synthwave pulse
      const beatSharp = Math.pow(beat, 2.2);

      m._tileAccum = (m._tileAccum || 0) + dt;
      if (m._tileAccum >= 0.033) {
        m._tileAccum = 0;
        for (let i = 0; i < m.tileMeta.length; i++) {
          const tm = m.tileMeta[i];
          const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 3.8 - tm.r * 0.55 - tm.c * 0.8);
          const checker = ((tm.r + tm.c) % 2 === 0 ? beatSharp : 1.0 - beatSharp * 0.65);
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

      for (let i = 0; i < m.lasers.length; i++) {
        const ls = m.lasers[i];
        ls.pivot.rotation.z = (0.16 + Math.sin(elapsedSec * 0.95 + ls.phase) * 0.22) * ls.dirX;
        ls.pivot.rotation.x = (0.14 + Math.cos(elapsedSec * 0.78 + ls.phase) * 0.2) * ls.dirZ;
      }
    }

    // 4. Giant Animated Downtown Rooftop Neon Billboards (marquee chase + neon hum)
    for (let i = 0; i < this.billboards.length; i++) {
      const bb = this.billboards[i];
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
    this.helicopter = null;
    this.lighthouse = null;
    this.malibu = null;
  }
}
