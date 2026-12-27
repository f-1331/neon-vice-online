import * as THREE from 'three';
import { createLicensePlateTexture } from './ProceduralTextures';

// 100% Procedural Sculpted 1986 GTA Vice City Classics:
//   - 'infernus': Lamborghini Countach / Ferrari Testarossa wedge supercar
//   - 'cheetah' : Open-top Ferrari 308 / Testarossa Spider convertible
//   - 'stinger' : 1986 Muscle Fastback GT Coupe with hood scoop & rear louvers
//   - 'oceanic' : Classic Ocean View Hotel 1950s/80s Two-Tone Miami Cruiser with tailfins & whitewalls
//
// Features: realistic soft AO ground contact shadow (neon underglow ONLY during Nitro boost),
// wide 1980s rounded-shoulder tires & deep-dish chrome rims / whitewalls, continuous tapered
// wraparound tinted greenhouses with zero pillar/window gaps, chrome-trimmed wraparound bumpers,
// recessed glowing taillights, glowing 'VICE 86' plates, and full backwards-compatible VehicleRig API.
// (+Z is car forward, +Y is up, X is width)

let sharedContactShadowTex = null;
function getContactShadowTexture() {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);

  // Soft elliptical automotive ambient-occlusion penumbra
  ctx.save();
  ctx.scale(1, 2);
  const outer = ctx.createRadialGradient(128, 128, 32, 128, 128, 120);
  outer.addColorStop(0.0, 'rgba(8, 8, 14, 0.72)');
  outer.addColorStop(0.46, 'rgba(8, 8, 14, 0.50)');
  outer.addColorStop(0.74, 'rgba(8, 8, 14, 0.18)');
  outer.addColorStop(1.0, 'rgba(8, 8, 14, 0.0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, 256, 256);
  ctx.restore();

  // Deeper core shadow footprint beneath chassis sills and overhangs
  ctx.save();
  ctx.filter = 'blur(14px)';
  ctx.fillStyle = 'rgba(6, 6, 12, 0.54)';
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(48, 56, 160, 400, 44);
  } else {
    ctx.rect(48, 56, 160, 400);
  }
  ctx.fill();
  ctx.restore();

  // Subtle darker tire-to-asphalt contact patches at all four corners
  for (const [wx, wy] of [
    [60, 124],
    [196, 124],
    [60, 388],
    [196, 388],
  ]) {
    const wg = ctx.createRadialGradient(wx, wy, 4, wx, wy, 36);
    wg.addColorStop(0.0, 'rgba(4, 4, 10, 0.44)');
    wg.addColorStop(1.0, 'rgba(4, 4, 10, 0.0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(wx, wy, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  sharedContactShadowTex = new THREE.CanvasTexture(c);
  return sharedContactShadowTex;
}

let sharedUnderglowTex = null;
function getSoftUnderglowTexture() {
  if (sharedUnderglowTex) return sharedUnderglowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 128, 12, 64, 128, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.90)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.38)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.scale(1, 2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();
  sharedUnderglowTex = new THREE.CanvasTexture(c);
  return sharedUnderglowTex;
}

let sharedBeamTex = null;
function getHeadlightBeamTexture() {
  if (sharedBeamTex) return sharedBeamTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);

  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, 'rgba(255, 248, 210, 0.68)');
  grad.addColorStop(0.35, 'rgba(255, 240, 185, 0.32)');
  grad.addColorStop(0.75, 'rgba(255, 235, 175, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 235, 175, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(46, 256);
  ctx.lineTo(82, 256);
  ctx.lineTo(126, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();

  sharedBeamTex = new THREE.CanvasTexture(c);
  return sharedBeamTex;
}

// Helper: creates a closed 2D THREE.Shape with evenly subdivided edges so non-linear
// automotive tumblehome & plan-view curvature deform glass, roof, and pillars identically.
function createSubdividedShape(pts, steps = 4) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      s.lineTo(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    }
  }
  return s;
}

// Applies smooth automotive tumblehome (inward lean toward roof) and gentle plan-view taper
// in vehicle local space (+Z forward, +Y up, X width). Using the exact same function on the
// tinted glass core, roof skin, A/B/C-pillars, and chrome trim guarantees ZERO gaps!
function applyGreenhouseDeform(geo, cfg) {
  const {
    yBelt,
    yRoof,
    tumblehome = 0.2,
    zPinchFront = 0.07,
    zPinchRear = 0.06,
    zFront = 0.95,
    zRear = -1.65,
  } = cfg;
  const pos = geo.attributes.position;
  const spanY = Math.max(0.01, yRoof - yBelt);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const ty = THREE.MathUtils.clamp((y - yBelt) / spanY, 0, 1);
    const roofScale = 1.0 - tumblehome * Math.pow(ty, 1.06);

    let zScale = 1.0;
    if (z > 0 && zFront > 0) {
      const tz = THREE.MathUtils.clamp(z / zFront, 0, 1);
      zScale -= zPinchFront * tz * tz;
    } else if (z < 0 && zRear < 0) {
      const tz = THREE.MathUtils.clamp(z / zRear, 0, 1);
      zScale -= zPinchRear * tz * tz;
    }

    pos.setX(i, x * roofScale * zScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Extrudes a symmetric centered greenhouse part (glass core or roof cap) and applies deform.
function createGreenhouseVolume(shape, width, bevelOpts, deformCfg) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevelOpts.thickness ?? 0.045,
    bevelSize: bevelOpts.size ?? 0.032,
    bevelSegments: bevelOpts.segments ?? 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2); // Shape +X -> car +Z forward
  return applyGreenhouseDeform(geo, deformCfg);
}

// Extrudes a matched left & right flush pillar / sail-panel / chrome molding pair on the exact
// outer surface of the tapered greenhouse (zero gaps, zero negative-scale inverted normals).
function createFlushSidePair(shape, xInner, xOuter, deformCfg, bevel = 0.008) {
  const depth = Math.max(0.012, xOuter - xInner);
  const extrudeOpts = {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  };

  // Right (+X): rotateY(-PI/2) maps extrude z -> -x, so z in [-xOuter, -xInner] -> x in [xInner, xOuter]
  const geoR = new THREE.ExtrudeGeometry(shape, extrudeOpts);
  geoR.translate(0, 0, -xOuter);
  geoR.rotateY(-Math.PI / 2);
  applyGreenhouseDeform(geoR, deformCfg);

  // Left (-X): z in [xInner, xOuter] -> x in [-xOuter, -xInner]
  const geoL = new THREE.ExtrudeGeometry(shape, extrudeOpts);
  geoL.translate(0, 0, xInner);
  geoL.rotateY(-Math.PI / 2);
  applyGreenhouseDeform(geoL, deformCfg);

  return [geoL, geoR];
}

// Sculpted lower body ExtrudeGeometry with real arched wheel-well cutouts & subtle automotive
// fender-crown and front/rear plan-view rounding (so bodies read like real cars, not extruded bricks).
function createLowerBodyGeometry(model) {
  const s = new THREE.Shape();
  const isOceanic = model === 'oceanic';
  const rearArchZ = isOceanic ? -1.38 : -1.34;
  const frontArchZ = isOceanic ? 1.42 : 1.38;
  const archY = 0.375;
  const archR = 0.43;

  const rearEnd = isOceanic ? -2.32 : -2.2;
  const frontEnd = isOceanic ? 2.3 : 2.22;

  // Bottom rocker line with crisp carved wheel arches
  s.moveTo(rearEnd, 0.34);
  s.lineTo(rearArchZ - archR, 0.34);
  s.absarc(rearArchZ, archY, archR, Math.PI * 1.03, -0.03, true);
  s.lineTo(frontArchZ - archR, 0.33);
  s.absarc(frontArchZ, archY, archR, Math.PI * 1.03, -0.03, true);
  s.lineTo(frontEnd, 0.34);

  if (model === 'infernus') {
    // Razor-sharp 1986 Countach / Testarossa wedge lower hull
    s.lineTo(2.22, 0.52);
    s.quadraticCurveTo(2.14, 0.65, 1.98, 0.70);
    s.lineTo(1.18, 0.86);   // Low sloped wedge hood
    s.lineTo(0.88, 0.89);   // Cowl
    s.lineTo(-0.52, 0.89);  // Cockpit beltline
    s.quadraticCurveTo(-0.88, 0.94, -1.24, 0.96); // Mid-engine haunch rise
    s.lineTo(-2.14, 0.91);  // Tail deck
    s.lineTo(-2.2, 0.34);
  } else if (model === 'cheetah') {
    // Curvaceous 1986 Miami Ferrari 308 / Testarossa Spider hull
    s.lineTo(2.2, 0.58);
    s.quadraticCurveTo(2.04, 0.76, 1.42, 0.85); // Flowing curved front fender
    s.lineTo(0.82, 0.89);   // Windshield cowl
    s.quadraticCurveTo(0.66, 0.83, 0.48, 0.83); // Open-top door beltline dip
    s.lineTo(-0.76, 0.83);
    s.quadraticCurveTo(-0.96, 0.92, -1.16, 0.93); // Speedster rear deck haunch
    s.lineTo(-2.12, 0.87);
    s.lineTo(-2.2, 0.34);
  } else if (model === 'oceanic') {
    // Iconic 1957-style GTA Vice City Oceanic cruiser hull (classic rounded nose + flat deck;
    // sculpted left/right sweeping tailfins rise cleanly above the rear quarters!)
    s.lineTo(2.3, 0.72);
    s.quadraticCurveTo(2.26, 0.88, 2.02, 0.91); // Vintage hooded fender brow
    s.lineTo(1.06, 0.93);   // Long stately classic hood
    s.lineTo(-1.12, 0.92);  // Classic horizontal beltline
    s.quadraticCurveTo(-1.82, 0.91, -2.26, 0.89); // Classic trunk deck
    s.lineTo(-2.32, 0.34);
  } else {
    // Stinger GT — Aggressive 1986 Muscle Fastback Coupe hull
    s.lineTo(2.22, 0.65);
    s.quadraticCurveTo(2.14, 0.78, 1.96, 0.81); // Bold muscle front nose
    s.lineTo(0.96, 0.91);   // Long muscular hood
    s.lineTo(-0.66, 0.91);  // Beltline
    s.quadraticCurveTo(-0.94, 0.97, -1.24, 0.97); // Muscular rear quarter kick-up
    s.lineTo(-2.14, 0.90);  // Rear deck
    s.lineTo(-2.2, 0.34);
  }

  const width = isOceanic ? 1.88 : 1.86;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.055,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2); // Shape +X -> local +Z (car front)

  // Subtle automotive surface sculpting: slight nose/tail plan-view taper & waist barrel crown
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    let xScale = 1.0;
    // Gentle nose & tail plan-view rounding (avoids brick corners)
    const noseStart = isOceanic ? 1.88 : 1.8;
    const tailStart = isOceanic ? -1.92 : -1.84;
    if (z > noseStart) {
      const t = THREE.MathUtils.clamp((z - noseStart) / 0.5, 0, 1);
      xScale -= (isOceanic ? 0.045 : 0.065) * t * t;
    } else if (z < tailStart) {
      const t = THREE.MathUtils.clamp((tailStart - z) / 0.48, 0, 1);
      xScale -= (isOceanic ? 0.03 : 0.045) * t * t;
    }

    // Subtle upper-shoulder automotive tumblehome above waist
    if (y > 0.72) {
      const ty = THREE.MathUtils.clamp((y - 0.72) / 0.28, 0, 1);
      xScale -= 0.032 * ty * ty;
    } else if (y > 0.44 && y <= 0.72) {
      // Slight barrel fullness at door mid-waist for rich clearcoat reflections
      const mid = 1.0 - Math.abs((y - 0.58) / 0.14);
      xScale += 0.014 * mid;
    }

    pos.setX(i, x * xScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Realistic 1980s rounded-shoulder wide tire geometry via LatheGeometry (no sharp puck edges!)
function createTireGeometry(radius = 0.37, width = 0.27) {
  const hw = width / 2;
  const rBead = radius * 0.64;
  const rSidewall = radius * 0.84;
  const rShoulder = radius * 0.962;
  const pts = [
    new THREE.Vector2(rBead, -hw * 0.84),
    new THREE.Vector2(rSidewall, -hw * 1.02),
    new THREE.Vector2(rShoulder, -hw * 0.95),
    new THREE.Vector2(radius, -hw * 0.72),
    new THREE.Vector2(radius, hw * 0.72),
    new THREE.Vector2(rShoulder, hw * 0.95),
    new THREE.Vector2(rSidewall, hw * 1.02),
    new THREE.Vector2(rBead, hw * 0.84),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Stepped deep-dish metallic alloy outer rim barrel (LatheGeometry, facing +X before side flip)
function createDeepDishRimGeometry(rRim = 0.242, width = 0.27) {
  const hw = width / 2;
  const pts = [
    new THREE.Vector2(rRim * 0.84, hw * 0.18),
    new THREE.Vector2(rRim * 0.89, hw * 0.36),
    new THREE.Vector2(rRim * 0.94, hw * 0.78),
    new THREE.Vector2(rRim * 1.02, hw * 0.92),
    new THREE.Vector2(rRim * 0.98, hw * 0.98),
    new THREE.Vector2(rRim * 0.88, hw * 0.94),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(-Math.PI / 2); // Revolve +Y -> local +X outward face
  geo.computeVertexNormals();
  return geo;
}

// Vintage domed chrome hubcap geometry for the classic Oceanic cruiser (faces +X)
function createVintageHubcapGeometry(rCap = 0.185) {
  const pts = [
    new THREE.Vector2(0.001, 0.056),
    new THREE.Vector2(rCap * 0.35, 0.052),
    new THREE.Vector2(rCap * 0.72, 0.036),
    new THREE.Vector2(rCap * 0.94, 0.012),
    new THREE.Vector2(rCap, 0.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export class VehicleRig {
  constructor({ id, model = 'infernus', name = 'Infernus GT', color = '#ff2a85', neon = '#00f0ff' }) {
    this.id = id;
    this.model = model;
    this.name = name;
    this.color = color;
    this.neon = neon;
    this.disposables = [];

    const isOceanic = model === 'oceanic';

    this.group = new THREE.Group();
    this.chassisGroup = new THREE.Group();
    this.group.add(this.chassisGroup);

    this.wheelMeshes = [];
    this.wheels = this.wheelMeshes; // Alias for full backwards compatibility
    this.frontWheelPivots = [];
    this.popupPivots = [];
    this.wheelSpin = 0;

    const track = (d) => {
      this.disposables.push(d);
      return d;
    };

    // === PREMIUM 1986 AUTOMOTIVE MATERIALS ===
    const paintMat = track(
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: isOceanic ? 0.16 : 0.13,
        metalness: isOceanic ? 0.36 : 0.54,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    this.paintMat = paintMat;

    // Two-tone crisp cream-white clearcoat for the iconic Ocean View Hotel Oceanic
    const creamPaintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#f6f1e3',
        roughness: 0.15,
        metalness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );

    const darkTrimMat = track(
      new THREE.MeshStandardMaterial({ color: '#14131c', roughness: 0.56, metalness: 0.28 })
    );
    const wheelWellMat = track(
      new THREE.MeshStandardMaterial({ color: '#07070c', roughness: 0.94, metalness: 0.04 })
    );
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0a1424',
        roughness: 0.04,
        metalness: 0.26,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.72,
      })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#f3f6fa', roughness: 0.09, metalness: 0.97 })
    );
    const alloyMat = track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.16, metalness: 0.92 })
    );
    const leatherMat = track(
      new THREE.MeshStandardMaterial({
        color: model === 'cheetah' ? '#d49463' : isOceanic ? '#e5d8c0' : '#241c2c',
        roughness: 0.68,
        metalness: 0.06,
      })
    );
    const dashMat = track(
      new THREE.MeshStandardMaterial({ color: isOceanic ? '#243038' : '#181524', roughness: 0.72, metalness: 0.15 })
    );
    const gaugeMat = track(
      new THREE.MeshStandardMaterial({
        color: isOceanic ? '#ffe6a3' : '#00f0ff',
        emissive: isOceanic ? '#ffd166' : '#00f0ff',
        emissiveIntensity: 1.25,
      })
    );
    const amberMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff9500',
        emissive: '#ff7b00',
        emissiveIntensity: 0.95,
      })
    );
    const reverseLightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#e2e8f0',
        emissiveIntensity: 0.35,
        roughness: 0.2,
      })
    );
    const caliperMat = track(
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.32, metalness: 0.42 })
    );
    const rotorMat = track(
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.34, metalness: 0.85 })
    );

    this.headlightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#fffce8',
        emissive: '#fff2b0',
        emissiveIntensity: 0.9,
      })
    );
    this.taillightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff183f',
        emissive: '#ff1238',
        emissiveIntensity: 1.2,
      })
    );

    // Optional subtle Nitro-ONLY neon underglow (invisible during normal sunny cruising!)
    this.underglowMat = track(
      new THREE.MeshBasicMaterial({
        color: neon,
        map: getSoftUnderglowTexture(),
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    // Realistic dark soft-edged automotive ground contact shadow (always grounded on sunlit asphalt!)
    const contactShadowMat = track(
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );

    // === 1. SCULPTED LOWER BODY WITH CARVED WHEEL ARCHES & FENDER FLARE LIPS ===
    const lowerHull = new THREE.Mesh(track(createLowerBodyGeometry(model)), paintMat);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    this.chassisGroup.add(lowerHull);

    const frontAxleZ = isOceanic ? 1.42 : 1.38;
    const rearAxleZ = isOceanic ? -1.38 : -1.34;

    // Dark recessed wheel-well liners behind all 4 arches + subtle sculpted fender flare arches
    const archLinerGeo = track(new THREE.CylinderGeometry(0.422, 0.422, 0.38, 16, 1, false, 0, Math.PI));
    archLinerGeo.rotateZ(Math.PI / 2);
    const fenderLipGeo = track(new THREE.TorusGeometry(0.432, 0.022, 8, 18, Math.PI));
    fenderLipGeo.rotateY(Math.PI / 2);
    const fenderLipMat = isOceanic ? chromeMat : paintMat;

    for (const [side, az] of [
      [-1, frontAxleZ],
      [1, frontAxleZ],
      [-1, rearAxleZ],
      [1, rearAxleZ],
    ]) {
      const liner = new THREE.Mesh(archLinerGeo, wheelWellMat);
      liner.position.set(side * 0.81, 0.375, az);
      const lip = new THREE.Mesh(fenderLipGeo, fenderLipMat);
      lip.position.set(side * 0.995, 0.375, az);
      this.chassisGroup.add(liner, lip);
    }

    // Underbody pan & rocker sills
    const underPan = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.66, 0.14, isOceanic ? 3.85 : 3.62)),
      wheelWellMat
    );
    underPan.position.set(0, 0.36, 0);
    this.chassisGroup.add(underPan);

    const skirtGeo = track(new THREE.BoxGeometry(0.08, 0.095, isOceanic ? 1.84 : 1.72));
    const skirtMat = isOceanic ? chromeMat : darkTrimMat;
    const skirtL = new THREE.Mesh(skirtGeo, skirtMat);
    skirtL.position.set(-0.99, 0.34, 0.02);
    const skirtR = new THREE.Mesh(skirtGeo, skirtMat);
    skirtR.position.set(0.99, 0.34, 0.02);
    this.chassisGroup.add(skirtL, skirtR);

    // === 2. DETAILED INTERIOR COCKPIT (Tucked cleanly inside beltline) ===
    const interior = new THREE.Group();
    const tub = new THREE.Mesh(track(new THREE.BoxGeometry(1.54, 0.22, 1.48)), dashMat);
    tub.position.set(0, 0.76, -0.04);

    const dashboard = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.2, 0.36)), dashMat);
    dashboard.position.set(0, 0.91, 0.56);
    const gaugeCluster = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.08, 0.04)), gaugeMat);
    gaugeCluster.position.set(-0.42, 0.94, 0.38);

    // Steering column + retro 3-spoke steering wheel (chrome horn ring on Oceanic)
    const steerCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8)), darkTrimMat);
    steerCol.rotation.x = Math.PI / 2 - 0.32;
    steerCol.position.set(-0.42, 0.93, 0.34);
    const steerRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(isOceanic ? 0.16 : 0.14, 0.017, 8, 16)),
      isOceanic ? creamPaintMat : darkTrimMat
    );
    steerRim.position.set(-0.42, 0.97, 0.22);
    steerRim.rotation.x = -0.32;
    const steerHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.042, 0.025, 10)), chromeMat);
    steerHub.rotation.x = Math.PI / 2 - 0.32;
    steerHub.position.set(-0.42, 0.97, 0.22);

    const consoleBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.14, 1.02)), dashMat);
    consoleBox.position.set(0, 0.84, 0.04);
    const shifter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.15, 6)), chromeMat);
    shifter.position.set(0, 0.95, 0.18);
    const shiftKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.026, 8, 8)), chromeMat);
    shiftKnob.position.set(0, 1.03, 0.18);

    if (isOceanic) {
      // Classic 1950s wide front & rear bench seats
      const benchCushion = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.14, 0.48)), leatherMat);
      benchCushion.position.set(0, 0.80, -0.14);
      const benchBack = new THREE.Mesh(track(new THREE.BoxGeometry(1.40, 0.34, 0.12)), leatherMat);
      benchBack.position.set(0, 0.98, -0.36);
      benchBack.rotation.x = -0.18;
      const rearBench = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.30, 0.44)), leatherMat);
      rearBench.position.set(0, 0.86, -0.82);
      interior.add(benchCushion, benchBack, rearBench);
    } else {
      // Sculpted sport leather bucket seats
      const buildSeat = (sx) => {
        const sg = new THREE.Group();
        sg.position.set(sx, model === 'cheetah' ? 0.78 : 0.65, -0.2);
        const cushion = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.12, 0.44)), leatherMat);
        cushion.position.set(0, 0.03, 0.08);
        const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.35, 0.10)), leatherMat);
        backrest.position.set(0, 0.21, -0.13);
        backrest.rotation.x = -0.22;
        const headrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.10, 0.085)), leatherMat);
        headrest.position.set(0, 0.39, -0.17);
        headrest.rotation.x = -0.16;
        sg.add(cushion, backrest, headrest);
        return sg;
      };
      interior.add(buildSeat(-0.44), buildSeat(0.44));
    }

    interior.add(tub, dashboard, gaugeCluster, steerCol, steerRim, steerHub, consoleBox, shifter, shiftKnob);
    this.chassisGroup.add(interior);

    // === 3. SIDE MIRRORS & DOOR HANDLES ===
    if (isOceanic) {
      // Classic round vintage chrome side mirrors & push-button chrome door handles
      const stemGeo = track(new THREE.CylinderGeometry(0.014, 0.018, 0.13, 8));
      stemGeo.rotateZ(Math.PI / 2);
      const mirDiscGeo = track(new THREE.CylinderGeometry(0.068, 0.062, 0.036, 12));
      mirDiscGeo.rotateX(Math.PI / 2);
      const handleGeo = track(new THREE.BoxGeometry(0.035, 0.035, 0.18));
      for (const side of [-1, 1]) {
        const stem = new THREE.Mesh(stemGeo, chromeMat);
        stem.position.set(side * 1.0, 0.95, 0.62);
        const head = new THREE.Mesh(mirDiscGeo, chromeMat);
        head.position.set(side * 1.09, 0.99, 0.6);
        const handle = new THREE.Mesh(handleGeo, chromeMat);
        handle.position.set(side * 1.005, 0.83, -0.24);
        this.chassisGroup.add(stem, head, handle);
      }
    } else {
      const mirStemGeo = track(new THREE.BoxGeometry(0.13, 0.038, 0.055));
      const mirHeadGeo = track(new THREE.BoxGeometry(0.17, 0.088, 0.13));
      const handleGeo = track(new THREE.BoxGeometry(0.028, 0.04, 0.17));
      for (const side of [-1, 1]) {
        const stem = new THREE.Mesh(mirStemGeo, darkTrimMat);
        stem.position.set(side * 0.99, 0.92, 0.62);
        const head = new THREE.Mesh(mirHeadGeo, paintMat);
        head.position.set(side * 1.09, 0.95, 0.6);
        const handle = new THREE.Mesh(handleGeo, darkTrimMat);
        handle.position.set(side * 0.995, 0.80, -0.32);
        this.chassisGroup.add(stem, head, handle);
      }
    }

    // === 4. FRONT FASCIA, HEADLIGHTS & WRAPAROUND CHROME-TRIMMED BUMPERS ===
    if (isOceanic) {
      // VINTAGE 1957 OCEANIC FRONT END: Twin round chrome-bezel headlights, vertical-tooth chrome grille,
      // heavy gleaming wraparound chrome front bumper with twin bumper guards!
      const bumperBar = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.16, 0.24)), chromeMat);
      bumperBar.position.set(0, 0.44, 2.34);
      const bumperWrapGeo = track(new THREE.BoxGeometry(0.14, 0.15, 0.46));
      const bwL = new THREE.Mesh(bumperWrapGeo, chromeMat);
      bwL.position.set(-0.98, 0.44, 2.18);
      const bwR = new THREE.Mesh(bumperWrapGeo, chromeMat);
      bwR.position.set(0.98, 0.44, 2.18);

      // Twin classic chrome bumper overriders ("dagmars")
      const guardGeo = track(new THREE.CapsuleGeometry(0.052, 0.14, 6, 10));
      const gL = new THREE.Mesh(guardGeo, chromeMat);
      gL.position.set(-0.56, 0.48, 2.45);
      const gR = new THREE.Mesh(guardGeo, chromeMat);
      gR.position.set(0.56, 0.48, 2.45);

      // Classic recessed dark grille mouth + gleaming vertical chrome grille teeth & frame
      const grilleMouth = new THREE.Mesh(track(new THREE.BoxGeometry(1.38, 0.22, 0.10)), wheelWellMat);
      grilleMouth.position.set(0, 0.64, 2.30);
      const grilleTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.46, 0.036, 0.12)), chromeMat);
      grilleTop.position.set(0, 0.76, 2.31);
      const grilleBot = new THREE.Mesh(track(new THREE.BoxGeometry(1.46, 0.036, 0.12)), chromeMat);
      grilleBot.position.set(0, 0.53, 2.31);
      const toothGeo = track(new THREE.BoxGeometry(0.026, 0.21, 0.06));
      for (let i = -5; i <= 5; i++) {
        const tooth = new THREE.Mesh(toothGeo, chromeMat);
        tooth.position.set(i * 0.122, 0.64, 2.34);
        this.chassisGroup.add(tooth);
      }
      const grilleCenterBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.032, 0.06)), chromeMat);
      grilleCenterBar.position.set(0, 0.64, 2.35);

      // Twin round chrome-bezel hooded headlights (quad vintage lamps!)
      const bezelGeo = track(new THREE.TorusGeometry(0.092, 0.018, 8, 16));
      const hoodBrowGeo = track(new THREE.CylinderGeometry(0.108, 0.108, 0.12, 14, 1, true, -Math.PI * 0.45, Math.PI * 0.9));
      hoodBrowGeo.rotateZ(Math.PI / 2);
      hoodBrowGeo.rotateY(Math.PI / 2);
      const lampLensGeo = track(new THREE.CylinderGeometry(0.084, 0.084, 0.04, 14));
      lampLensGeo.rotateX(Math.PI / 2);
      for (const hx of [-0.79, -0.58, 0.58, 0.79]) {
        const bezel = new THREE.Mesh(bezelGeo, chromeMat);
        bezel.position.set(hx, 0.78, 2.32);
        const lens = new THREE.Mesh(lampLensGeo, this.headlightMat);
        lens.position.set(hx, 0.78, 2.31);
        const brow = new THREE.Mesh(hoodBrowGeo, chromeMat);
        brow.position.set(hx, 0.79, 2.31);
        this.chassisGroup.add(bezel, lens, brow);
      }

      // Vintage round amber front parking lamps & chrome hood nose ornament
      const parkGeo = track(new THREE.CylinderGeometry(0.048, 0.048, 0.05, 10));
      parkGeo.rotateX(Math.PI / 2);
      const pkL = new THREE.Mesh(parkGeo, amberMat);
      pkL.position.set(-0.82, 0.58, 2.31);
      const pkR = new THREE.Mesh(parkGeo, amberMat);
      pkR.position.set(0.82, 0.58, 2.31);
      const hoodSpear = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.025, 0.78)), chromeMat);
      hoodSpear.position.set(0, 0.94, 1.66);

      this.chassisGroup.add(bumperBar, bwL, bwR, gL, gR, grilleMouth, grilleTop, grilleBot, grilleCenterBar, pkL, pkR, hoodSpear);
    } else {
      // 1986 SPORTS CAR POP-UP HEADLIGHTS + INTEGRATED CHROME-TRIMMED WRAPAROUND FRONT BUMPER
      const buildPopupLight = (px) => {
        const pivot = new THREE.Group();
        pivot.position.set(px, 0.73, 1.94);

        const lid = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.05, 0.34)), paintMat);
        lid.position.set(0, 0.05, -0.02);
        const housing = new THREE.Mesh(track(new THREE.BoxGeometry(0.40, 0.125, 0.28)), darkTrimMat);
        housing.position.set(0, -0.01, -0.02);
        const lamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.09, 0.05)), this.headlightMat);
        lamp.position.set(0, 0.0, 0.12);

        pivot.add(lid, housing, lamp);
        this.popupPivots.push(pivot);
        this.chassisGroup.add(pivot);
      };
      buildPopupLight(-0.64);
      buildPopupLight(0.64);

      // Integrated wraparound front bumper + sleek chrome bumper molding strip + splitter
      const frontBumper = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.13, 0.22)), darkTrimMat);
      frontBumper.position.set(0, 0.37, 2.20);
      const frontWrapGeo = track(new THREE.BoxGeometry(0.11, 0.125, 0.40));
      const fwL = new THREE.Mesh(frontWrapGeo, darkTrimMat);
      fwL.position.set(-0.96, 0.37, 2.04);
      const fwR = new THREE.Mesh(frontWrapGeo, darkTrimMat);
      fwR.position.set(0.96, 0.37, 2.04);
      const frontChromeStrip = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.026, 0.05)), chromeMat);
      frontChromeStrip.position.set(0, 0.40, 2.30);

      // Lower front air intake grille + horizontal slats + twin amber Miami fog/turn lamps
      const frontGrille = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.15, 0.08)), wheelWellMat);
      frontGrille.position.set(0, 0.50, 2.22);
      const grilleSlat = new THREE.Mesh(track(new THREE.BoxGeometry(1.14, 0.022, 0.05)), chromeMat);
      grilleSlat.position.set(0, 0.50, 2.25);
      const fogGeo = track(new THREE.BoxGeometry(0.28, 0.082, 0.06));
      const fogL = new THREE.Mesh(fogGeo, amberMat);
      fogL.position.set(-0.74, 0.50, 2.22);
      const fogR = new THREE.Mesh(fogGeo, amberMat);
      fogR.position.set(0.74, 0.50, 2.22);

      this.chassisGroup.add(frontBumper, fwL, fwR, frontChromeStrip, frontGrille, grilleSlat, fogL, fogR);
    }

    // === 5. MODEL-SPECIFIC FLUSH WRAPAROUND GREENHOUSES & ICONIC BODYWORK (ZERO GAPS!) ===
    if (model === 'cheetah') {
      // OPEN-TOP FERRARI SPIDER CONVERTIBLE:
      // Continuous curved wraparound tinted windshield + exact-fit chrome frame + vent quarter windows
      const deformCfg = {
        yBelt: 0.82,
        yRoof: 1.27,
        tumblehome: 0.16,
        zPinchFront: 0.08,
        zPinchRear: 0.05,
        zFront: 0.92,
        zRear: -1.4,
      };
      const glassW = 1.62;
      const halfGlassOuter = glassW / 2 + 0.038;

      // Flush curved wraparound windshield pane (tucked into cowl at bottom)
      const wsShape = createSubdividedShape(
        [
          [0.84, 0.80],
          [0.44, 1.25],
          [0.37, 1.25],
          [0.74, 0.80],
        ],
        5
      );
      const wsGeo = track(
        createGreenhouseVolume(wsShape, glassW, { thickness: 0.038, size: 0.015, segments: 2 }, deformCfg)
      );
      const windshield = new THREE.Mesh(wsGeo, glassMat);

      // Exact-fit chrome A-pillars wrapping the outer windshield edges seamlessly
      const aPillarShape = createSubdividedShape(
        [
          [0.87, 0.79],
          [0.46, 1.275],
          [0.36, 1.275],
          [0.74, 0.79],
        ],
        5
      );
      const [aGeoL, aGeoR] = createFlushSidePair(
        aPillarShape,
        halfGlassOuter - 0.055,
        halfGlassOuter + 0.016,
        deformCfg,
        0.008
      );
      const aL = new THREE.Mesh(track(aGeoL), chromeMat);
      const aR = new THREE.Mesh(track(aGeoR), chromeMat);

      // Flush chrome windshield top header bar (computed through exact same deform!)
      const headerShape = createSubdividedShape(
        [
          [0.465, 1.24],
          [0.465, 1.282],
          [0.36, 1.282],
          [0.36, 1.24],
        ],
        3
      );
      const topFrame = new THREE.Mesh(
        track(
          createGreenhouseVolume(headerShape, glassW + 0.02, { thickness: 0.044, size: 0.012, segments: 2 }, deformCfg)
        ),
        chromeMat
      );

      // Small triangular flush side vent windows behind the A-pillars
      const ventShape = createSubdividedShape(
        [
          [0.74, 0.81],
          [0.40, 1.19],
          [0.30, 0.81],
        ],
        4
      );
      const [vGeoL, vGeoR] = createFlushSidePair(
        ventShape,
        halfGlassOuter - 0.045,
        halfGlassOuter + 0.004,
        deformCfg,
        0.004
      );
      const ventL = new THREE.Mesh(track(vGeoL), glassMat);
      const ventR = new THREE.Mesh(track(vGeoR), glassMat);

      // Twin Chrome Spider Roll-Hoops & sculpted painted speedster tonneau fairings
      const hoopGeo = track(new THREE.TorusGeometry(0.26, 0.032, 8, 18, Math.PI));
      const hoopL = new THREE.Mesh(hoopGeo, chromeMat);
      hoopL.position.set(-0.44, 0.91, -0.78);
      const hoopR = new THREE.Mesh(hoopGeo, chromeMat);
      hoopR.position.set(0.44, 0.91, -0.78);

      const humpGeo = track(new THREE.CapsuleGeometry(0.22, 0.62, 6, 12));
      humpGeo.rotateX(Math.PI / 2);
      const humpL = new THREE.Mesh(humpGeo, paintMat);
      humpL.scale.set(1.0, 0.48, 1.0);
      humpL.position.set(-0.44, 0.94, -1.26);
      const humpR = humpL.clone();
      humpR.position.x = 0.44;

      // Recessed center engine cooling slats between the speedster humps
      for (let i = 0; i < 4; i++) {
        const vent = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.025, 0.10)), darkTrimMat);
        vent.position.set(0, 0.935 - i * 0.01, -1.16 - i * 0.16);
        this.chassisGroup.add(vent);
      }

      // Sculpted side Testarossa-inspired intake cove with twin strakes
      const coveGeo = track(new THREE.BoxGeometry(0.05, 0.24, 0.94));
      const coveL = new THREE.Mesh(coveGeo, wheelWellMat);
      coveL.position.set(-0.98, 0.62, -0.34);
      const coveR = new THREE.Mesh(coveGeo, wheelWellMat);
      coveR.position.set(0.98, 0.62, -0.34);
      for (let i = 0; i < 2; i++) {
        const strake = new THREE.Mesh(track(new THREE.BoxGeometry(2.02, 0.032, 0.92)), paintMat);
        strake.position.set(0, 0.56 + i * 0.11, -0.34);
        this.chassisGroup.add(strake);
      }

      this.chassisGroup.add(windshield, aL, aR, topFrame, ventL, ventR, hoopL, hoopR, humpL, humpR, coveL, coveR);
    } else if (model === 'infernus') {
      // 1986 COUNTACH / TESTAROSSA WEDGE SUPERCAR:
      // Watertight tapered wraparound tinted greenhouse + flush roof + A-pillars + flying C-buttresses!
      const deformCfg = {
        yBelt: 0.85,
        yRoof: 1.29,
        tumblehome: 0.21,
        zPinchFront: 0.075,
        zPinchRear: 0.05,
        zFront: 0.95,
        zRear: -1.65,
      };
      const glassW = 1.60;
      const halfGlassOuter = glassW / 2 + 0.04;

      // 1) Continuous watertight wraparound tinted glass canopy (ZERO gaps!)
      const glassShape = createSubdividedShape(
        [
          [-0.86, 0.82],
          [0.90, 0.82],
          [0.24, 1.28],
          [-0.58, 1.28],
        ],
        5
      );
      const glassMesh = new THREE.Mesh(
        track(
          createGreenhouseVolume(glassShape, glassW, { thickness: 0.04, size: 0.025, segments: 3 }, deformCfg)
        ),
        glassMat
      );

      // 2) Flush painted roof skin conforming 100% to the glass canopy
      const roofShape = createSubdividedShape(
        [
          [-0.64, 1.245],
          [0.27, 1.245],
          [0.23, 1.31],
          [-0.60, 1.31],
        ],
        4
      );
      const roofMesh = new THREE.Mesh(
        track(
          createGreenhouseVolume(roofShape, glassW + 0.024, { thickness: 0.045, size: 0.022, segments: 3 }, deformCfg)
        ),
        paintMat
      );
      roofMesh.castShadow = true;

      // 3) Flush painted A-pillars & sleek dark B-pillars on exact greenhouse surface
      const aShape = createSubdividedShape(
        [
          [0.91, 0.81],
          [0.26, 1.295],
          [0.16, 1.295],
          [0.78, 0.81],
        ],
        5
      );
      const [aGeoL, aGeoR] = createFlushSidePair(aShape, halfGlassOuter - 0.06, halfGlassOuter + 0.015, deformCfg);
      const aL = new THREE.Mesh(track(aGeoL), paintMat);
      const aR = new THREE.Mesh(track(aGeoR), paintMat);

      const bShape = createSubdividedShape(
        [
          [-0.14, 0.82],
          [-0.14, 1.28],
          [-0.22, 1.28],
          [-0.22, 0.82],
        ],
        4
      );
      const [bGeoL, bGeoR] = createFlushSidePair(bShape, halfGlassOuter - 0.05, halfGlassOuter + 0.01, deformCfg, 0.004);
      const bL = new THREE.Mesh(track(bGeoL), darkTrimMat);
      const bR = new THREE.Mesh(track(bGeoR), darkTrimMat);

      // 4) Iconic Countach / Testarossa wide flying C-pillar buttresses sweeping to the rear haunches
      const cShape = createSubdividedShape(
        [
          [-0.56, 1.30],
          [-0.44, 1.30],
          [-0.68, 0.84],
          [-1.68, 0.90],
        ],
        5
      );
      const [cGeoL, cGeoR] = createFlushSidePair(cShape, halfGlassOuter - 0.16, halfGlassOuter + 0.022, deformCfg, 0.012);
      const cL = new THREE.Mesh(track(cGeoL), paintMat);
      const cR = new THREE.Mesh(track(cGeoR), paintMat);
      cL.castShadow = true;
      cR.castShadow = true;

      // Recessed louvered black mid-engine deck cover nestled between the flying buttresses
      const engineRecess = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.06, 0.96)), wheelWellMat);
      engineRecess.position.set(0, 1.03, -1.20);
      engineRecess.rotation.x = -0.26;
      this.chassisGroup.add(engineRecess);
      for (let i = 0; i < 6; i++) {
        const louver = new THREE.Mesh(track(new THREE.BoxGeometry(1.14, 0.03, 0.13)), darkTrimMat);
        louver.position.set(0, 1.21 - i * 0.05, -0.76 - i * 0.19);
        louver.rotation.x = -0.24;
        this.chassisGroup.add(louver);
      }

      // Iconic Ferrari Testarossa Triple Side Strakes (dark scoop cavity + 3 painted aero blades)
      const scoopBackGeo = track(new THREE.BoxGeometry(0.06, 0.29, 1.12));
      const scoopL = new THREE.Mesh(scoopBackGeo, wheelWellMat);
      scoopL.position.set(-0.97, 0.64, -0.34);
      const scoopR = new THREE.Mesh(scoopBackGeo, wheelWellMat);
      scoopR.position.set(0.97, 0.64, -0.34);
      this.chassisGroup.add(scoopL, scoopR);
      for (let i = 0; i < 3; i++) {
        const strake = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.034, 1.14)), paintMat);
        strake.position.set(0, 0.54 + i * 0.092, -0.34);
        this.chassisGroup.add(strake);
      }

      // Iconic Tall Countach Rear Wing Spoiler
      const wingBlade = new THREE.Mesh(track(new THREE.BoxGeometry(2.08, 0.07, 0.42)), paintMat);
      wingBlade.position.set(0, 1.32, -1.96);
      wingBlade.rotation.x = -0.06;
      wingBlade.castShadow = true;

      const endPlateGeo = track(new THREE.BoxGeometry(0.055, 0.26, 0.46));
      const epL = new THREE.Mesh(endPlateGeo, paintMat);
      epL.position.set(-1.04, 1.27, -1.96);
      const epR = new THREE.Mesh(endPlateGeo, paintMat);
      epR.position.set(1.04, 1.27, -1.96);

      const strutGeo = track(new THREE.BoxGeometry(0.075, 0.38, 0.22));
      const stL = new THREE.Mesh(strutGeo, darkTrimMat);
      stL.position.set(-0.60, 1.10, -1.96);
      const stR = new THREE.Mesh(strutGeo, darkTrimMat);
      stR.position.set(0.60, 1.10, -1.96);

      this.chassisGroup.add(
        glassMesh,
        roofMesh,
        aL,
        aR,
        bL,
        bR,
        cL,
        cR,
        wingBlade,
        epL,
        epR,
        stL,
        stR
      );
    } else if (model === 'oceanic') {
      // CLASSIC OCEAN VIEW HOTEL TWO-TONE MIAMI CRUISER (1957 Bel Air / GTA Vice City Oceanic):
      // Wide curved panoramic wraparound greenhouse + cream-white roof + sweeping two-tone side spear
      // panels + gleaming chrome trim strips + dramatic sculpted rear tailfins!
      const deformCfg = {
        yBelt: 0.89,
        yRoof: 1.41,
        tumblehome: 0.16,
        zPinchFront: 0.06,
        zPinchRear: 0.065,
        zFront: 0.92,
        zRear: -1.45,
      };
      const glassW = 1.66;
      const halfGlassOuter = glassW / 2 + 0.042;

      // 1) Wide panoramic wraparound curved tinted greenhouse (ZERO gaps!)
      const glassShape = createSubdividedShape(
        [
          [-1.26, 0.86],
          [0.86, 0.86],
          [0.44, 1.38],
          [-0.86, 1.38],
        ],
        5
      );
      const glassMesh = new THREE.Mesh(
        track(
          createGreenhouseVolume(glassShape, glassW, { thickness: 0.042, size: 0.028, segments: 3 }, deformCfg)
        ),
        glassMat
      );

      // 2) Classic overhanging cream-white two-tone rounded roof cap
      const roofShape = createSubdividedShape(
        [
          [-0.96, 1.345],
          [0.54, 1.345],
          [0.46, 1.435],
          [-0.88, 1.435],
        ],
        5
      );
      const roofMesh = new THREE.Mesh(
        track(
          createGreenhouseVolume(roofShape, glassW + 0.045, { thickness: 0.05, size: 0.026, segments: 3 }, deformCfg)
        ),
        creamPaintMat
      );
      roofMesh.castShadow = true;

      // 3) Gleaming chrome roof drip-rail & beltline window surround trim
      const dripShape = createSubdividedShape(
        [
          [-0.94, 1.335],
          [0.52, 1.335],
          [0.51, 1.362],
          [-0.93, 1.362],
        ],
        4
      );
      const [drL, drR] = createFlushSidePair(dripShape, halfGlassOuter - 0.03, halfGlassOuter + 0.028, deformCfg, 0.005);
      const dripL = new THREE.Mesh(track(drL), chromeMat);
      const dripR = new THREE.Mesh(track(drR), chromeMat);

      const beltTrimShape = createSubdividedShape(
        [
          [-1.28, 0.88],
          [0.88, 0.88],
          [0.88, 0.915],
          [-1.28, 0.915],
        ],
        4
      );
      const [btL, btR] = createFlushSidePair(beltTrimShape, halfGlassOuter - 0.03, halfGlassOuter + 0.024, deformCfg, 0.004);
      const beltL = new THREE.Mesh(track(btL), chromeMat);
      const beltR = new THREE.Mesh(track(btR), chromeMat);

      // 4) Vintage chrome-trimmed A-pillars, slim chrome B-pillars & graceful cream-white C-pillars
      const aShape = createSubdividedShape(
        [
          [0.87, 0.86],
          [0.47, 1.39],
          [0.39, 1.39],
          [0.77, 0.86],
        ],
        5
      );
      const [aGeoL, aGeoR] = createFlushSidePair(aShape, halfGlassOuter - 0.05, halfGlassOuter + 0.018, deformCfg, 0.006);
      const aL = new THREE.Mesh(track(aGeoL), chromeMat);
      const aR = new THREE.Mesh(track(aGeoR), chromeMat);

      const bShape = createSubdividedShape(
        [
          [-0.14, 0.87],
          [-0.14, 1.38],
          [-0.21, 1.38],
          [-0.21, 0.87],
        ],
        4
      );
      const [bGeoL, bGeoR] = createFlushSidePair(bShape, halfGlassOuter - 0.045, halfGlassOuter + 0.015, deformCfg, 0.005);
      const bL = new THREE.Mesh(track(bGeoL), chromeMat);
      const bR = new THREE.Mesh(track(bGeoR), chromeMat);

      const cShape = createSubdividedShape(
        [
          [-0.86, 1.39],
          [-0.68, 1.39],
          [-0.98, 0.86],
          [-1.24, 0.86],
        ],
        5
      );
      const [cGeoL, cGeoR] = createFlushSidePair(cShape, halfGlassOuter - 0.07, halfGlassOuter + 0.022, deformCfg, 0.008);
      const cL = new THREE.Mesh(track(cGeoL), creamPaintMat);
      const cR = new THREE.Mesh(track(cGeoR), creamPaintMat);

      // 5) Iconic Sweeping 1950s Rear Tailfins (flanking the trunk deck!) + Chrome Fin-Crest Moldings
      const finShape = new THREE.Shape();
      finShape.moveTo(-0.52, 0.87);
      finShape.quadraticCurveTo(-1.35, 0.96, -2.30, 1.07); // Sweeping upward tailfin crest!
      finShape.lineTo(-2.33, 0.84);
      finShape.lineTo(-0.52, 0.82);
      finShape.closePath();

      const finGeo = track(
        new THREE.ExtrudeGeometry(finShape, {
          depth: 0.14,
          bevelEnabled: true,
          bevelThickness: 0.032,
          bevelSize: 0.022,
          bevelSegments: 3,
          curveSegments: 10,
        })
      );
      finGeo.translate(0, 0, -0.07);
      finGeo.rotateY(-Math.PI / 2);

      const finL = new THREE.Mesh(finGeo, paintMat);
      finL.position.set(-0.88, 0, 0);
      finL.castShadow = true;
      const finR = new THREE.Mesh(finGeo, paintMat);
      finR.position.set(0.88, 0, 0);
      finR.castShadow = true;

      // Gleaming chrome spears running along the crest of both tailfins
      const finTrimGeo = track(new THREE.BoxGeometry(0.038, 0.026, 1.72));
      const ftL = new THREE.Mesh(finTrimGeo, chromeMat);
      ftL.position.set(-0.88, 0.99, -1.44);
      ftL.rotation.x = 0.095;
      const ftR = new THREE.Mesh(finTrimGeo, chromeMat);
      ftR.position.set(0.88, 0.99, -1.44);
      ftR.rotation.x = 0.095;

      // 6) Classic Two-Tone Cream-White Side Spear Panels + Gleaming Upper & Lower Chrome Side Trim
      const spearPanelGeo = track(new THREE.BoxGeometry(0.036, 0.21, 2.38));
      const spL = new THREE.Mesh(spearPanelGeo, creamPaintMat);
      spL.position.set(-0.995, 0.67, -0.96);
      const spR = new THREE.Mesh(spearPanelGeo, creamPaintMat);
      spR.position.set(0.995, 0.67, -0.96);

      const fullSideChromeGeo = track(new THREE.BoxGeometry(0.044, 0.032, 4.18));
      const scTopL = new THREE.Mesh(fullSideChromeGeo, chromeMat);
      scTopL.position.set(-1.005, 0.785, -0.06);
      const scTopR = new THREE.Mesh(fullSideChromeGeo, chromeMat);
      scTopR.position.set(1.005, 0.785, -0.06);

      const lowerChromeGeo = track(new THREE.BoxGeometry(0.044, 0.028, 2.42));
      const scBotL = new THREE.Mesh(lowerChromeGeo, chromeMat);
      scBotL.position.set(-1.005, 0.56, -0.96);
      const scBotR = new THREE.Mesh(lowerChromeGeo, chromeMat);
      scBotR.position.set(1.005, 0.56, -0.96);

      this.chassisGroup.add(
        glassMesh,
        roofMesh,
        dripL,
        dripR,
        beltL,
        beltR,
        aL,
        aR,
        bL,
        bR,
        cL,
        cR,
        finL,
        finR,
        ftL,
        ftR,
        spL,
        spR,
        scTopL,
        scTopR,
        scBotL,
        scBotR
      );
    } else {
      // STINGER GT — 1986 MUSCLE FASTBACK COUPE:
      // Continuous watertight tapered fastback greenhouse + flush roof + muscular C-pillar sail panels
      // + hood scoop + twin white racing stripes + slatted rear window louvers + ducktail spoiler!
      const deformCfg = {
        yBelt: 0.88,
        yRoof: 1.35,
        tumblehome: 0.19,
        zPinchFront: 0.07,
        zPinchRear: 0.06,
        zFront: 0.92,
        zRear: -1.78,
      };
      const glassW = 1.62;
      const halfGlassOuter = glassW / 2 + 0.04;

      // 1) Continuous watertight wraparound fastback glass canopy (ZERO gaps!)
      const glassShape = createSubdividedShape(
        [
          [-1.72, 0.86],
          [0.88, 0.86],
          [0.28, 1.34],
          [-0.56, 1.34],
        ],
        5
      );
      const glassMesh = new THREE.Mesh(
        track(
          createGreenhouseVolume(glassShape, glassW, { thickness: 0.04, size: 0.026, segments: 3 }, deformCfg)
        ),
        glassMat
      );

      // 2) Flush painted roof panel
      const roofShape = createSubdividedShape(
        [
          [-0.64, 1.305],
          [0.31, 1.305],
          [0.27, 1.375],
          [-0.58, 1.375],
        ],
        4
      );
      const roofMesh = new THREE.Mesh(
        track(
          createGreenhouseVolume(roofShape, glassW + 0.024, { thickness: 0.045, size: 0.022, segments: 3 }, deformCfg)
        ),
        paintMat
      );
      roofMesh.castShadow = true;

      // 3) Flush painted A-pillars, dark B-pillars, and muscular fastback C-pillar sail panels
      const aShape = createSubdividedShape(
        [
          [0.89, 0.85],
          [0.30, 1.36],
          [0.20, 1.36],
          [0.77, 0.85],
        ],
        5
      );
      const [aGeoL, aGeoR] = createFlushSidePair(aShape, halfGlassOuter - 0.06, halfGlassOuter + 0.016, deformCfg);
      const aL = new THREE.Mesh(track(aGeoL), paintMat);
      const aR = new THREE.Mesh(track(aGeoR), paintMat);

      const bShape = createSubdividedShape(
        [
          [-0.12, 0.86],
          [-0.12, 1.34],
          [-0.20, 1.34],
          [-0.20, 0.86],
        ],
        4
      );
      const [bGeoL, bGeoR] = createFlushSidePair(bShape, halfGlassOuter - 0.05, halfGlassOuter + 0.01, deformCfg, 0.004);
      const bL = new THREE.Mesh(track(bGeoL), darkTrimMat);
      const bR = new THREE.Mesh(track(bGeoR), darkTrimMat);

      const cShape = createSubdividedShape(
        [
          [-0.54, 1.36],
          [-0.42, 1.36],
          [-0.84, 0.86],
          [-1.74, 0.86],
        ],
        5
      );
      const [cGeoL, cGeoR] = createFlushSidePair(cShape, halfGlassOuter - 0.14, halfGlassOuter + 0.02, deformCfg, 0.01);
      const cL = new THREE.Mesh(track(cGeoL), paintMat);
      const cR = new THREE.Mesh(track(cGeoR), paintMat);
      cL.castShadow = true;
      cR.castShadow = true;

      // Aggressive 80s Racing Hood Scoop + dark air intake mouth
      const scoopBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.105, 0.78)), paintMat);
      scoopBody.position.set(0, 0.94, 1.26);
      scoopBody.rotation.x = 0.08;
      const scoopMouth = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.07, 0.06)), wheelWellMat);
      scoopMouth.position.set(0, 0.92, 1.65);

      // Twin crisp white racing stripes down hood & roof
      const stripeMat = track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.24 }));
      const hoodStripeGeo = track(new THREE.BoxGeometry(0.16, 0.014, 1.08));
      const hsL = new THREE.Mesh(hoodStripeGeo, stripeMat);
      hsL.position.set(-0.23, 0.905, 1.46);
      hsL.rotation.x = 0.1;
      const hsR = new THREE.Mesh(hoodStripeGeo, stripeMat);
      hsR.position.set(0.23, 0.905, 1.46);
      hsR.rotation.x = 0.1;
      const roofStripeGeo = track(new THREE.BoxGeometry(0.16, 0.014, 0.84));
      const rsL = new THREE.Mesh(roofStripeGeo, stripeMat);
      rsL.position.set(-0.22, 1.40, -0.16);
      const rsR = new THREE.Mesh(roofStripeGeo, stripeMat);
      rsR.position.set(0.22, 1.40, -0.16);

      // Iconic 1980s Fastback Black Slatted Rear Window Louvers hugging the fastback slope
      for (let i = 0; i < 6; i++) {
        const slat = new THREE.Mesh(track(new THREE.BoxGeometry(1.24 + i * 0.03, 0.03, 0.15)), darkTrimMat);
        slat.position.set(0, 1.30 - i * 0.068, -0.74 - i * 0.17);
        slat.rotation.x = -0.36;
        this.chassisGroup.add(slat);
      }

      // Integrated Painted Ducktail Rear Lip Spoiler
      const ducktail = new THREE.Mesh(track(new THREE.BoxGeometry(1.90, 0.135, 0.22)), paintMat);
      ducktail.position.set(0, 0.98, -2.08);
      ducktail.rotation.x = 0.30;

      this.chassisGroup.add(
        glassMesh,
        roofMesh,
        aL,
        aR,
        bL,
        bR,
        cL,
        cR,
        scoopBody,
        scoopMouth,
        hsL,
        hsR,
        rsL,
        rsR,
        ducktail
      );
    }

    // === 6. REAR BUMPERS, RECESSED TAILLIGHTS, 'VICE 86' PLATE & EXHAUSTS ===
    const plateTex = track(createLicensePlateTexture('VICE 86'));
    const plateMat = track(
      new THREE.MeshStandardMaterial({
        map: plateTex,
        emissive: '#ffffff',
        emissiveMap: plateTex,
        emissiveIntensity: 0.42,
        roughness: 0.28,
        metalness: 0.2,
      })
    );

    if (isOceanic) {
      // Heavy gleaming vintage wraparound chrome rear bumper + overrider guards
      const rearBumper = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.16, 0.22)), chromeMat);
      rearBumper.position.set(0, 0.44, -2.35);
      const rbWrapGeo = track(new THREE.BoxGeometry(0.14, 0.15, 0.46));
      const rbwL = new THREE.Mesh(rbWrapGeo, chromeMat);
      rbwL.position.set(-0.98, 0.44, -2.18);
      const rbwR = new THREE.Mesh(rbWrapGeo, chromeMat);
      rbwR.position.set(0.98, 0.44, -2.18);
      const rGuardGeo = track(new THREE.CapsuleGeometry(0.048, 0.13, 6, 10));
      const rgL = new THREE.Mesh(rGuardGeo, chromeMat);
      rgL.position.set(-0.52, 0.48, -2.44);
      const rgR = new THREE.Mesh(rGuardGeo, chromeMat);
      rgR.position.set(0.52, 0.48, -2.44);

      // Iconic Tailfin Bullet Red Taillights housed in gleaming chrome cones!
      const podBezelGeo = track(new THREE.CylinderGeometry(0.088, 0.105, 0.16, 14));
      podBezelGeo.rotateX(Math.PI / 2);
      const bulletLensGeo = track(new THREE.ConeGeometry(0.072, 0.13, 14));
      bulletLensGeo.rotateX(-Math.PI / 2);
      for (const tx of [-0.88, 0.88]) {
        const pod = new THREE.Mesh(podBezelGeo, chromeMat);
        pod.position.set(tx, 0.90, -2.30);
        const bullet = new THREE.Mesh(bulletLensGeo, this.taillightMat);
        bullet.position.set(tx, 0.90, -2.40);
        this.chassisGroup.add(pod, bullet);
      }

      // Chrome trunk deck V-emblem & recessed chrome-framed 'VICE 86' license plate
      const trunkEmblem = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.04, 0.04)), chromeMat);
      trunkEmblem.position.set(0, 0.78, -2.35);
      const plateFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.50, 0.26, 0.04)), chromeMat);
      plateFrame.position.set(0, 0.59, -2.36);
      const plateMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.45, 0.22)), plateMat);
      plateMesh.rotation.y = Math.PI;
      plateMesh.position.set(0, 0.59, -2.385);

      // Dual classic chrome exhaust tips
      const pipeGeo = track(new THREE.CylinderGeometry(0.048, 0.048, 0.28, 10));
      pipeGeo.rotateX(Math.PI / 2);
      const pipeInnerGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 0.29, 8));
      pipeInnerGeo.rotateX(Math.PI / 2);
      for (const px of [-0.62, 0.62]) {
        const pipe = new THREE.Mesh(pipeGeo, chromeMat);
        pipe.position.set(px, 0.33, -2.34);
        const inner = new THREE.Mesh(pipeInnerGeo, wheelWellMat);
        inner.position.set(px, 0.33, -2.345);
        this.chassisGroup.add(pipe, inner);
      }

      this.chassisGroup.add(rearBumper, rbwL, rbwR, rgL, rgR, trunkEmblem, plateFrame, plateMesh);
    } else {
      // 1986 SPORTS CAR INTEGRATED WRAPAROUND REAR BUMPER + RECESSED MULTI-SEGMENT TAILLIGHTS
      const rearBumper = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.17, 0.22)), darkTrimMat);
      rearBumper.position.set(0, 0.40, -2.21);
      const rearWrapGeo = track(new THREE.BoxGeometry(0.11, 0.16, 0.38));
      const rwL = new THREE.Mesh(rearWrapGeo, darkTrimMat);
      rwL.position.set(-0.96, 0.40, -2.06);
      const rwR = new THREE.Mesh(rearWrapGeo, darkTrimMat);
      rwR.position.set(0.96, 0.40, -2.06);
      const rearChromeStrip = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.026, 0.045)), chromeMat);
      rearChromeStrip.position.set(0, 0.45, -2.31);

      // Recessed dark taillight housing + chrome bezel + bright glowing ruby brake bars + amber & reverse accents
      const tailHousing = new THREE.Mesh(track(new THREE.BoxGeometry(1.88, 0.24, 0.09)), wheelWellMat);
      tailHousing.position.set(0, 0.72, -2.22);
      const tailFrameTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.90, 0.024, 0.11)), chromeMat);
      tailFrameTop.position.set(0, 0.84, -2.23);
      const tailFrameBot = new THREE.Mesh(track(new THREE.BoxGeometry(1.90, 0.024, 0.11)), chromeMat);
      tailFrameBot.position.set(0, 0.60, -2.23);

      const tailBarL = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.145, 0.075)), this.taillightMat);
      tailBarL.position.set(-0.56, 0.72, -2.24);
      const tailBarR = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.145, 0.075)), this.taillightMat);
      tailBarR.position.set(0.56, 0.72, -2.24);
      const tailCenterBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.055, 0.07)), this.taillightMat);
      tailCenterBar.position.set(0, 0.77, -2.235);

      const revGeo = track(new THREE.BoxGeometry(0.13, 0.07, 0.076));
      const revL = new THREE.Mesh(revGeo, reverseLightMat);
      revL.position.set(-0.28, 0.69, -2.242);
      const revR = new THREE.Mesh(revGeo, reverseLightMat);
      revR.position.set(0.28, 0.69, -2.242);

      const turnGeo = track(new THREE.BoxGeometry(0.11, 0.14, 0.076));
      const turnL = new THREE.Mesh(turnGeo, amberMat);
      turnL.position.set(-0.88, 0.72, -2.242);
      const turnR = new THREE.Mesh(turnGeo, amberMat);
      turnR.position.set(0.88, 0.72, -2.242);

      // Testarossa-style dark horizontal louver slats over Infernus taillights
      if (model === 'infernus') {
        for (const ly of [0.68, 0.72, 0.76]) {
          const fin = new THREE.Mesh(track(new THREE.BoxGeometry(1.86, 0.015, 0.03)), darkTrimMat);
          fin.position.set(0, ly, -2.275);
          this.chassisGroup.add(fin);
        }
      }

      // Recessed 'VICE 86' Rear License Plate
      const plateMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.46, 0.22)), plateMat);
      plateMesh.rotation.y = Math.PI;
      plateMesh.position.set(0, 0.56, -2.275);

      // Quad Chrome Exhaust Tips
      const pipeGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 10));
      pipeGeo.rotateX(Math.PI / 2);
      const pipeInnerGeo = track(new THREE.CylinderGeometry(0.038, 0.038, 0.27, 8));
      pipeInnerGeo.rotateX(Math.PI / 2);
      for (const px of [-0.66, -0.52, 0.52, 0.66]) {
        const pipe = new THREE.Mesh(pipeGeo, chromeMat);
        pipe.position.set(px, 0.35, -2.28);
        const inner = new THREE.Mesh(pipeInnerGeo, wheelWellMat);
        inner.position.set(px, 0.35, -2.285);
        this.chassisGroup.add(pipe, inner);
      }

      this.chassisGroup.add(
        rearBumper,
        rwL,
        rwR,
        rearChromeStrip,
        tailHousing,
        tailFrameTop,
        tailFrameBot,
        tailBarL,
        tailBarR,
        tailCenterBar,
        revL,
        revR,
        turnL,
        turnR,
        plateMesh
      );
    }

    // Twin Multi-Layered Glowing Nitro Plasma Flames (visible ONLY during Nitro boost!)
    const outerFlameGeo = track(new THREE.ConeGeometry(0.15, 1.06, 10));
    outerFlameGeo.rotateX(-Math.PI / 2);
    const innerFlameGeo = track(new THREE.ConeGeometry(0.08, 0.64, 8));
    innerFlameGeo.rotateX(-Math.PI / 2);
    const outerFlameMat = track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const innerFlameMat = track(
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.nitroFlames = new THREE.Group();
    const flameZ = isOceanic ? -2.94 : -2.88;
    for (const fx of [-0.59, 0.59]) {
      const outer = new THREE.Mesh(outerFlameGeo, outerFlameMat);
      outer.position.set(fx, 0.35, flameZ);
      const inner = new THREE.Mesh(innerFlameGeo, innerFlameMat);
      inner.position.set(fx, 0.35, flameZ + 0.2);
      this.nitroFlames.add(outer, inner);
    }
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    // === 7. REALISTIC SOFT AO GROUND CONTACT SHADOW, HEADLIGHT CONES & NITRO-ONLY UNDERGLOW ===
    const shadowPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2.68, isOceanic ? 5.25 : 4.95)),
      contactShadowMat
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.022;
    this.contactShadow = shadowPlane;
    this.group.add(shadowPlane);

    // Optional subtle neon underglow — invisible during normal cruising, illuminates ONLY during Nitro!
    const glowPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2.45, isOceanic ? 4.85 : 4.60)),
      this.underglowMat
    );
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.032;
    glowPlane.visible = false;
    this.underglowPlane = glowPlane;
    this.group.add(glowPlane);

    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fff6cc',
        map: getHeadlightBeamTexture(),
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beamGeo = track(new THREE.PlaneGeometry(2.1, 6.2));
    this.headlightBeams = new THREE.Group();
    const bL = new THREE.Mesh(beamGeo, beamMat);
    bL.rotation.x = -Math.PI / 2;
    bL.position.set(-0.68, 0.048, isOceanic ? 5.38 : 5.25);
    const bR = bL.clone();
    bR.position.x = 0.68;
    this.headlightBeams.add(bL, bR);
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);

    // === 8. BEEFY 1980s WIDE TIRES (r=0.37, w=0.27+) & DEEP-DISH CHROME RIMS / WHITEWALLS ===
    const wheelRadius = 0.37;
    const frontTireW = 0.27;
    const rearTireW = isOceanic ? 0.27 : 0.295; // Classic staggered wider rear rubber on 80s supercars!

    const frontTireGeo = track(createTireGeometry(wheelRadius, frontTireW));
    const rearTireGeo = isOceanic ? frontTireGeo : track(createTireGeometry(wheelRadius, rearTireW));
    const tireMat = track(
      new THREE.MeshStandardMaterial({ color: '#17171e', roughness: 0.88, metalness: 0.04 })
    );

    const barrelFrontGeo = track(new THREE.CylinderGeometry(0.242, 0.242, frontTireW * 0.84, 18));
    barrelFrontGeo.rotateZ(Math.PI / 2);
    const barrelRearGeo = isOceanic
      ? barrelFrontGeo
      : track(new THREE.CylinderGeometry(0.242, 0.242, rearTireW * 0.84, 18));
    if (!isOceanic) barrelRearGeo.rotateZ(Math.PI / 2);

    const dishFrontGeo = track(createDeepDishRimGeometry(0.242, frontTireW));
    const dishRearGeo = isOceanic ? dishFrontGeo : track(createDeepDishRimGeometry(0.242, rearTireW));

    const spokeGeo = track(new THREE.BoxGeometry(0.032, 0.205, 0.05));
    const hubGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.055, 14));
    hubGeo.rotateZ(Math.PI / 2);
    const lugGeo = track(new THREE.CylinderGeometry(0.011, 0.011, 0.025, 6));
    lugGeo.rotateZ(Math.PI / 2);
    const rotorGeo = track(new THREE.CylinderGeometry(0.185, 0.185, 0.032, 16));
    rotorGeo.rotateZ(Math.PI / 2);
    const caliperGeo = track(new THREE.BoxGeometry(0.07, 0.13, 0.082));

    // Vintage Oceanic whitewall ring & domed chrome hubcap geometries
    const whitewallGeo = isOceanic ? track(new THREE.RingGeometry(0.238, 0.302, 24)) : null;
    if (whitewallGeo) whitewallGeo.rotateY(Math.PI / 2);
    const whitewallMat = isOceanic
      ? track(new THREE.MeshStandardMaterial({ color: '#f3efe3', roughness: 0.6, metalness: 0.04, side: THREE.DoubleSide }))
      : null;
    const hubcapGeo = isOceanic ? track(createVintageHubcapGeometry(0.195)) : null;
    const rimTrimRingGeo = isOceanic ? track(new THREE.TorusGeometry(0.236, 0.016, 8, 22)) : null;
    if (rimTrimRingGeo) rimTrimRingGeo.rotateY(Math.PI / 2);

    // Flush stance inside carved wheel arches (outer tire face aligns right with sculpted fender lip!)
    const frontX = isOceanic ? 0.875 : 0.885;
    const rearX = isOceanic ? 0.875 : 0.885;
    const wheelPositions = [
      { x: -frontX, y: wheelRadius, z: frontAxleZ, front: true, side: -1, w: frontTireW },
      { x: frontX, y: wheelRadius, z: frontAxleZ, front: true, side: 1, w: frontTireW },
      { x: -rearX, y: wheelRadius, z: rearAxleZ, front: false, side: -1, w: rearTireW },
      { x: rearX, y: wheelRadius, z: rearAxleZ, front: false, side: 1, w: rearTireW },
    ];

    for (const wp of wheelPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(wp.x, wp.y, wp.z);

      // Non-spinning brake rotor & red brake caliper visible behind 5-spoke supercar alloys
      if (!isOceanic) {
        const rotor = new THREE.Mesh(rotorGeo, rotorMat);
        rotor.position.x = wp.side * 0.015;
        const caliper = new THREE.Mesh(caliperGeo, caliperMat);
        caliper.position.set(wp.side * 0.038, 0.07, wp.front ? -0.11 : 0.11);
        pivot.add(rotor, caliper);
      }

      const wheelGroup = new THREE.Group();
      const tire = new THREE.Mesh(wp.front ? frontTireGeo : rearTireGeo, tireMat);
      tire.castShadow = true;
      const barrel = new THREE.Mesh(wp.front ? barrelFrontGeo : barrelRearGeo, isOceanic ? paintMat : darkTrimMat);
      wheelGroup.add(tire, barrel);

      if (isOceanic) {
        // Classic 1950s Whitewall Ring + Chrome Rim Ring + Full Domed Chrome Hubcap
        const ww = new THREE.Mesh(whitewallGeo, whitewallMat);
        ww.position.x = wp.side * (wp.w * 0.505);
        const trimRing = new THREE.Mesh(rimTrimRingGeo, chromeMat);
        trimRing.position.x = wp.side * (wp.w * 0.45);
        const cap = new THREE.Mesh(hubcapGeo, chromeMat);
        cap.position.x = wp.side * (wp.w * 0.41);
        if (wp.side < 0) cap.rotation.y = Math.PI;
        wheelGroup.add(ww, trimRing, cap);
      } else {
        // Deep-Dish Metallic Chrome/Alloy 5-Spoke Rim with recessed center hub & 5 lug nuts
        const dish = new THREE.Mesh(wp.front ? dishFrontGeo : dishRearGeo, chromeMat);
        if (wp.side < 0) dish.rotation.y = Math.PI;
        const hub = new THREE.Mesh(hubGeo, chromeMat);
        hub.position.x = wp.side * (wp.w * 0.29);
        wheelGroup.add(dish, hub);

        for (let sIdx = 0; sIdx < 5; sIdx++) {
          const angle = (sIdx * Math.PI * 2) / 5;
          const spoke = new THREE.Mesh(spokeGeo, alloyMat);
          spoke.position.set(wp.side * (wp.w * 0.30), Math.cos(angle) * 0.12, Math.sin(angle) * 0.12);
          spoke.rotation.x = angle;
          const lug = new THREE.Mesh(lugGeo, darkTrimMat);
          lug.position.set(wp.side * (wp.w * 0.37), Math.cos(angle) * 0.042, Math.sin(angle) * 0.042);
          wheelGroup.add(spoke, lug);
        }
      }

      pivot.add(wheelGroup);
      this.group.add(pivot);

      this.wheelMeshes.push(wheelGroup);
      if (wp.front) this.frontWheelPivots.push(pivot);
    }

    // === 9. SEATED 1986 TOMMY VERCETTI DRIVER SILHOUETTE (Visible when occupied) ===
    this.seatedDriver = new THREE.Group();
    const driverYOffset = isOceanic ? 0.08 : 0.0;
    const hawaiianMat = track(
      new THREE.MeshStandardMaterial({ color: '#14b2d4', roughness: 0.58 })
    );
    const driverSkinMat = track(
      new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.56 })
    );
    const driverShoulders = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.11, 0.24, 6, 8)),
      hawaiianMat
    );
    driverShoulders.rotation.z = Math.PI / 2;
    driverShoulders.position.set(-0.44, 0.96 + driverYOffset, -0.2);

    // Tanned arms reaching forward to grip the steering wheel
    const armGeo = track(new THREE.CapsuleGeometry(0.042, 0.28, 4, 6));
    armGeo.rotateX(Math.PI / 2 - 0.18);
    const armL = new THREE.Mesh(armGeo, driverSkinMat);
    armL.position.set(-0.56, 0.96 + driverYOffset, 0.02);
    const armR = new THREE.Mesh(armGeo, driverSkinMat);
    armR.position.set(-0.32, 0.96 + driverYOffset, 0.02);

    const driverHead = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.13, 10, 10)),
      driverSkinMat
    );
    driverHead.scale.set(0.92, 1.04, 0.98);
    driverHead.position.set(-0.44, 1.15 + driverYOffset, -0.18);

    const driverHair = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.138, 10, 8)),
      track(new THREE.MeshStandardMaterial({ color: '#1f1612', roughness: 0.65 }))
    );
    driverHair.scale.set(0.95, 0.72, 1.05);
    driverHair.position.set(-0.44, 1.22 + driverYOffset, -0.2);

    const driverShades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.20, 0.05, 0.04)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.94, roughness: 0.08 }))
    );
    driverShades.position.set(-0.44, 1.16 + driverYOffset, -0.06);

    this.seatedDriver.add(driverShoulders, armL, armR, driverHead, driverHair, driverShades);
    this.seatedDriver.visible = false;
    this.chassisGroup.add(this.seatedDriver);
  }

  setColors(color, neon) {
    if (color && this.color !== color) {
      this.color = color;
      this.paintMat.color.set(color);
    }
    if (neon && this.neon !== neon) {
      this.neon = neon;
      this.underglowMat.color.set(neon);
    }
  }

  updateVisuals({ speed = 0, steer = 0, drifting = false, nitro = false, occupied = false, dt = 0.016 }) {
    this.wheelSpin += (speed * dt) / 0.37;
    for (const w of this.wheelMeshes) {
      w.rotation.x = this.wheelSpin;
    }
    for (const p of this.frontWheelPivots) {
      p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steer * 0.45, Math.min(1, dt * 14));
    }

    // Smooth 1986 pop-up headlights open when occupied, close flush when parked
    const targetPopup = occupied ? -0.36 : 0.0;
    for (const pu of this.popupPivots) {
      pu.rotation.x = THREE.MathUtils.lerp(pu.rotation.x, targetPopup, Math.min(1, dt * 9));
    }

    // Dynamic body roll & acceleration/braking pitch
    const targetRoll = THREE.MathUtils.clamp(-steer * (speed / 30) * 0.068, -0.085, 0.085);
    this.chassisGroup.rotation.z = THREE.MathUtils.lerp(
      this.chassisGroup.rotation.z,
      targetRoll,
      Math.min(1, dt * 10)
    );
    const targetPitch = nitro && occupied ? -0.025 : drifting ? 0.018 : 0;
    this.chassisGroup.rotation.x = THREE.MathUtils.lerp(
      this.chassisGroup.rotation.x,
      targetPitch,
      Math.min(1, dt * 8)
    );

    this.headlightMat.emissiveIntensity = occupied ? 2.4 : 0.5;
    this.taillightMat.emissiveIntensity = drifting ? 4.2 : occupied ? 2.1 : 0.75;

    // Sleek neon underglow illuminates ONLY during Nitro boost; invisible during normal cruising!
    const nitroGlow = Boolean(nitro);
    this.underglowPlane.visible = nitroGlow;
    this.underglowMat.opacity = nitroGlow ? 0.5 : 0.0;

    this.headlightBeams.visible = occupied;
    this.seatedDriver.visible = occupied;
    this.nitroFlames.visible = Boolean(nitro && occupied);
    if (this.nitroFlames.visible) {
      const flicker = 0.8 + Math.random() * 0.55;
      this.nitroFlames.scale.set(0.92 + Math.random() * 0.16, 0.92 + Math.random() * 0.16, flicker);
    }
  }

  dispose() {
    for (const d of this.disposables) {
      d.dispose?.();
    }
  }
}
