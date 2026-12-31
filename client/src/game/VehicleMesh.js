import * as THREE from 'three';
import { copyRig, mergeStaticMeshes } from './renderCost.js';
import { createLicensePlateTexture, createOutfitFabricTexture } from './ProceduralTextures.js';
import { SMALL_CRAFT, buildLandVehicle, buildSmallCraft, landWheelRadius } from './LandVehicles.js';
import { isBikeModel, isBoatModel } from '../config/vehicleSpecs.js';

// Aircraft, tank and speedboat are built here; every other vehicle comes from LandVehicles.js
// (+Z is vehicle forward, +Y is up, X is width)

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
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const data = img.data;

  // PlaneGeometry rotated -PI/2 maps UV v=1 (canvas y=0) near bumper -> v=0 (canvas y=255) far ahead
  for (let py = 0; py < h; py++) {
    const t = py / (h - 1);
    const halfW = 0.24 + 0.72 * Math.pow(t, 0.82);
    const nearFade = t <= 0.04 ? 0 : t >= 0.16 ? 1 : ((t - 0.04) / 0.12) * ((t - 0.04) / 0.12) * (3 - 2 * ((t - 0.04) / 0.12));
    const farFade = Math.pow(Math.max(0, 1 - Math.max(0, t - 0.12) / 0.88), 1.65);
    const longFade = nearFade * farFade;

    for (let px = 0; px < w; px++) {
      const nx = (px / (w - 1) - 0.5) * 2;
      const lat = Math.abs(nx) / halfW;
      let alpha = 0;
      let core = 0;
      if (lat < 1) {
        const latFalloff = Math.pow(1 - lat * lat, 2.0);
        const latCore = Math.abs(nx) / (halfW * 0.45);
        core = latCore < 1 ? Math.pow(1 - latCore * latCore, 2.2) * Math.pow(1 - t, 1.35) : 0;
        alpha = longFade * (latFalloff * 0.78 + core * 0.52);
      }
      const idx = (py * w + px) * 4;
      data[idx] = 255;
      data[idx + 1] = Math.min(255, Math.round(248 + 7 * core));
      data[idx + 2] = Math.min(255, Math.round(212 + 34 * core));
      data[idx + 3] = Math.max(0, Math.min(255, Math.round(alpha * 255)));
    }
  }
  ctx.putImageData(img, 0, 0);

  sharedBeamTex = new THREE.CanvasTexture(c);
  return sharedBeamTex;
}

let sharedRadialGlowTex = null;
function getRadialGlowTexture() {
  if (sharedRadialGlowTex) return sharedRadialGlowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
  g.addColorStop(0.75, 'rgba(255, 255, 255, 0.12)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  sharedRadialGlowTex = new THREE.CanvasTexture(c);
  return sharedRadialGlowTex;
}

let sharedTireTreadTex = null;
// Bluebird Cabs 1986 Black-and-White Checkered Cab Side Stripe Texture
let sharedTaxiStripeCanvas = null;
function createTaxiCheckerTexture() {
  if (!sharedTaxiStripeCanvas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');

    // Taxi yellow base
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 512, 128);

    // Classic 2-row black & white checkered cab stripe across top band
    const sq = 16;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 32; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#111827' : '#f8fafc';
        ctx.fillRect(col * sq, 12 + row * sq, sq, sq);
      }
    }
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 8, 512, 4);
    ctx.fillRect(0, 44, 512, 4);

    // Bold Bluebird Cabs door badge lettering
    ctx.fillStyle = '#111827';
    ctx.font = '900 30px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BLUEBIRD CABS', 256, 76);

    ctx.fillStyle = '#1e293b';
    ctx.font = '800 18px Inter, system-ui, sans-serif';
    ctx.fillText('SOLMAR TAXI  •  555-CAB86', 256, 108);

    sharedTaxiStripeCanvas = c;
  }
  const tex = new THREE.CanvasTexture(sharedTaxiStripeCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Illuminated Yellow "TAXI" Roof Light Box Texture
let sharedTaxiSignCanvas = null;
// Iconic 1986 Solmar Police Department (SPD) White & Mint-Green (#1c7c54) Side Stripe Texture
let sharedVcpdStripeCanvas = null;
// Military Olive-Drab Armored Plate Texture with crisp white "SOLMAR ARMY" & 5-Point Star Insignia
let sharedRhinoInsigniaCanvas = null;
function createRhinoInsigniaTexture() {
  if (!sharedRhinoInsigniaCanvas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#4b5b3c';
    ctx.fillRect(0, 0, 512, 128);

    // Subtle steel armor seam lines & rivets
    ctx.strokeStyle = 'rgba(20, 28, 16, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 120);
    ctx.beginPath();
    ctx.moveTo(148, 4);
    ctx.lineTo(148, 124);
    ctx.moveTo(392, 4);
    ctx.lineTo(392, 124);
    ctx.stroke();

    ctx.fillStyle = 'rgba(28, 36, 22, 0.72)';
    for (let rx = 18; rx <= 496; rx += 32) {
      ctx.beginPath();
      ctx.arc(rx, 16, 3.2, 0, Math.PI * 2);
      ctx.arc(rx, 112, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp White 5-Point Military Star Insignia
    const drawStar = (cx, cy, outerR, innerR) => {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };
    drawStar(78, 64, 34, 14);

    // Stenciled white "SOLMAR ARMY" & serial number
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 42px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SOLMAR ARMY', 270, 58);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 18px Orbitron, monospace';
    ctx.fillText('BULWARK • 86-VC', 270, 96);

    // Tactical white chevron markings on rear plate
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(426, 86);
    ctx.lineTo(452, 42);
    ctx.lineTo(478, 86);
    ctx.stroke();

    sharedRhinoInsigniaCanvas = c;
  }
  const tex = new THREE.CanvasTexture(sharedRhinoInsigniaCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Sculpted Sloped Armored Bulwark Bulwark Hull (+Z forward, +Y up)
function createRhinoHullGeometry() {
  const s = new THREE.Shape();
  // Side profile in (Z, Y) -> rotated so Shape +X becomes local +Z forward
  s.moveTo(-2.42, 0.56); // Rear lower hull
  s.lineTo(2.12, 0.56);  // Flat armored belly pan
  s.lineTo(2.58, 0.96);  // Sloped lower glacis chin
  s.lineTo(1.72, 1.46);  // Heavy sloped upper front glacis armor plate
  s.lineTo(-1.38, 1.46); // Flat turret deck
  s.lineTo(-1.62, 1.54); // Slightly raised rear engine deck
  s.lineTo(-2.46, 1.44); // Rear engine hood
  s.lineTo(-2.54, 0.92); // Rear armored transom
  s.closePath();

  const w = 1.92;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: w,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.translate(0, 0, -w / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Beveled Polygonal Bulwark Armored Turret (+Z forward, +Y up)
function createRhinoTurretGeometry() {
  const s = new THREE.Shape();
  // Plan-view turret outline in (X, Z), extruded upward along Y
  s.moveTo(-0.56, 1.05);   // Front mantlet left cheek
  s.lineTo(0.56, 1.05);    // Front mantlet right cheek
  s.lineTo(0.96, 0.42);    // Angled right front cheek
  s.lineTo(0.94, -0.78);   // Right armor flank
  s.lineTo(0.68, -1.36);   // Rear right bustle taper
  s.lineTo(-0.68, -1.36);  // Rear ammo bustle
  s.lineTo(-0.94, -0.78);  // Left armor flank
  s.lineTo(-0.96, 0.42);   // Angled left front cheek
  s.closePath();

  const h = 0.72;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.rotateX(-Math.PI / 2); // Extrusion along +Y, Shape +Y -> -Z, so rotate Y PI for +Z front
  geo.rotateY(Math.PI);

  // Subtle upward inward slope (armored turret tumblehome)
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0.08) {
      const t = THREE.MathUtils.clamp(y / (h + 0.14), 0, 1);
      pos.setX(i, pos.getX(i) * (1 - 0.13 * t));
      pos.setZ(i, pos.getZ(i) * (1 - 0.08 * t));
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Contoured 1986 Sport Bucket Seat Profile (+Z forward, +Y up)
function createSportBucketSeatGeometry(width = 0.44) {
  const s = new THREE.Shape();
  s.moveTo(-0.22, -0.02);
  s.lineTo(0.24, -0.02);
  s.quadraticCurveTo(0.27, 0.06, 0.21, 0.11); // Thigh bolster
  s.lineTo(-0.04, 0.10);
  s.lineTo(-0.14, 0.40); // Reclined backrest
  s.quadraticCurveTo(-0.18, 0.50, -0.24, 0.49); // Integrated sport headrest
  s.lineTo(-0.26, 0.36);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.024,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Rounded 1986 Dashboard Cowl with Driver Binnacle (+Z forward, +Y up)
function createSculptedDashGeometry(width = 1.50) {
  const s = new THREE.Shape();
  s.moveTo(-0.18, -0.08);
  s.lineTo(0.18, -0.08);
  s.lineTo(0.18, 0.06);
  s.quadraticCurveTo(0.06, 0.12, -0.14, 0.10);
  s.quadraticCurveTo(-0.20, 0.04, -0.18, -0.08);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Realistic 1980s rounded-shoulder tire geometry via LatheGeometry (ordered bottom-to-top -> outward normals!)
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

// Sculpted 1986 Bell 206 JetRanger / Solmar Heron Lower Cabin Hull & Aft Turbine Cowling (+Z forward, +Y up)
function createMaverickLowerHullGeometry() {
  const s = new THREE.Shape();
  // Side profile in (Z, Y) -> rotated so Shape +X becomes local +Z forward
  s.moveTo(-1.72, 1.12); // Aft fuselage lower taper into tail boom
  s.quadraticCurveTo(-1.18, 0.64, -0.45, 0.62); // Curved belly fairing
  s.lineTo(1.52, 0.64); // Flat lower cabin belly
  s.quadraticCurveTo(2.18, 0.68, 2.48, 0.94); // Rounded Bell 206 lower nose chin
  s.quadraticCurveTo(2.50, 1.12, 2.18, 1.22); // Sleek aerodynamic nose brow
  s.lineTo(1.55, 1.24); // Lower windshield cowl lip
  s.lineTo(0.88, 1.14); // Cockpit door sill
  s.lineTo(-0.34, 1.14); // Rear cockpit door sill
  s.lineTo(-0.42, 2.02); // Aft cabin rear bulkhead pillar
  s.lineTo(-1.26, 2.02); // Upper aft engine cowling top
  s.quadraticCurveTo(-1.66, 1.94, -1.82, 1.66); // Taper into tail boom collar
  s.lineTo(-1.72, 1.12);

  const width = 1.46;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.08,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);

  // Smooth aerodynamic teardrop nose taper, rear tail-boom pinch & rounded cabin tumblehome
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    let xScale = 1.0;
    if (z > 1.15) {
      const t = THREE.MathUtils.clamp((z - 1.15) / 1.42, 0, 1);
      xScale -= 0.48 * Math.pow(t, 1.55);
    } else if (z < -0.65) {
      const t = THREE.MathUtils.clamp((-0.65 - z) / 1.25, 0, 1);
      xScale -= 0.44 * Math.pow(t, 1.35);
    }
    if (y > 1.55) {
      const ty = THREE.MathUtils.clamp((y - 1.55) / 0.65, 0, 1);
      xScale -= 0.16 * ty * ty;
    } else if (y < 0.85) {
      const ty = THREE.MathUtils.clamp((0.85 - y) / 0.30, 0, 1);
      xScale -= 0.12 * ty * ty;
    }
    pos.setX(i, x * xScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Panoramic Bubble Cockpit Canopy Glass for Solmar Heron (+Z forward, +Y up)
function createMaverickCanopyGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.42, 1.12);
  s.lineTo(1.88, 1.16);
  s.quadraticCurveTo(1.78, 1.48, 1.22, 1.84); // Sweeping panoramic JetRanger windshield curve
  s.quadraticCurveTo(0.84, 2.04, 0.34, 2.06); // Bubble roof brow
  s.lineTo(-0.42, 2.04);
  s.closePath();

  const width = 1.40;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.10,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let xScale = 1.0;
    if (z > 0.72) {
      const t = THREE.MathUtils.clamp((z - 0.72) / 1.32, 0, 1);
      xScale -= 0.36 * Math.pow(t, 1.45);
    }
    if (y > 1.32) {
      const ty = THREE.MathUtils.clamp((y - 1.32) / 0.82, 0, 1);
      xScale -= 0.22 * Math.pow(ty, 1.2);
    }
    pos.setX(i, x * xScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Swept Vertical Tail Fin for Heron Helicopter (+Z forward, +Y up)
function createMaverickTailFinGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-5.32, 1.56); // Upper leading root
  s.lineTo(-5.78, 2.64); // Swept top fin tip front
  s.lineTo(-6.12, 2.60); // Top fin tip rear
  s.lineTo(-5.86, 1.48); // Tail boom junction
  s.lineTo(-6.02, 0.92); // Ventral lower stabilizer fin tip
  s.lineTo(-5.72, 0.94);
  s.lineTo(-5.42, 1.48);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.04);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Multi-Station 1986 80s Cigarette Racing Deep-V Hull ('squalo')
// Watertight manifold BufferGeometry with sharp pointed needle bow, 24° offshore deep-V deadrise,
// raised side gunwales, crowned racing foredeck, and true recessed open cockpit well (+Z bow, +Y up).
function createSqualoHullGeometry() {
  // Longitudinal hull stations from stern transom (-3.12) to razor-sharp needle bow (+3.68)
  const stations = [
    // [z, halfBeam, yKeel, yChine, ySheer, yDeck, wellDrop]
    [-3.12, 1.00, 0.04, 0.38, 0.84, 0.90, 0.0],
    [-2.50, 1.04, 0.03, 0.39, 0.87, 0.94, 0.0],
    [-1.78, 1.06, 0.02, 0.40, 0.90, 0.96, 0.0],
    [-1.62, 1.06, 0.02, 0.40, 0.90, 0.96, 0.36], // Aft cockpit bulkhead drop
    [-0.95, 1.06, 0.02, 0.41, 0.91, 0.97, 0.38], // Cockpit lounge bay
    [-0.25, 1.04, 0.02, 0.42, 0.92, 0.98, 0.38], // Cockpit helm
    [0.32, 1.00, 0.03, 0.43, 0.93, 0.99, 0.34],  // Forward cockpit dash bulkhead
    [0.52, 0.98, 0.04, 0.44, 0.94, 1.02, 0.0],   // Foredeck crown rises cleanly forward of windscreen
    [1.25, 0.86, 0.08, 0.48, 0.95, 1.04, 0.0],
    [2.05, 0.64, 0.17, 0.56, 0.96, 1.03, 0.0],
    [2.80, 0.36, 0.34, 0.68, 0.97, 1.02, 0.0],
    [3.38, 0.12, 0.58, 0.81, 0.98, 1.00, 0.0],
    [3.68, 0.015, 0.88, 0.94, 0.98, 0.99, 0.0],  // Razor-sharp flared Cigarette racing prow!
  ];

  // 15 profile points per station ordered strictly for outward right-hand normals:
  // keel(0) -> stbd deadrise(1) -> stbd chine(2) -> stbd upper(3) -> stbd sheer(4)
  // -> stbd inner lip(5) -> stbd well(6) -> center deck/well(7) -> port well(8)
  // -> port inner lip(9) -> port sheer(10) -> port upper(11) -> port chine(12)
  // -> port deadrise(13) -> keel seam(14)
  const ringLen = 15;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let si = 0; si < stations.length; si++) {
    const [z, w, yKeel, yChine, ySheer, yDeck, drop] = stations[si];
    const wChine = w * (z > 2.0 ? 0.78 : 0.88);
    const yWell = drop > 0 ? ySheer - drop : yDeck - 0.01;
    const yCenter = drop > 0 ? ySheer - drop - 0.01 : yDeck;
    const yLip = drop > 0 ? ySheer + 0.015 : ySheer + 0.025;
    const vCoord = (z + 3.12) / 6.80;

    const ring = [
      [0, yKeel],
      [wChine * 0.52, yKeel + (yChine - yKeel) * 0.46],
      [wChine, yChine],
      [w, ySheer - 0.055],
      [w * 0.96, ySheer],
      [w * 0.78, yLip],
      [w * 0.72, yWell],
      [0, yCenter],
      [-w * 0.72, yWell],
      [-w * 0.78, yLip],
      [-w * 0.96, ySheer],
      [-w, ySheer - 0.055],
      [-wChine, yChine],
      [-wChine * 0.52, yKeel + (yChine - yKeel) * 0.46],
      [0, yKeel],
    ];

    for (let pi = 0; pi < ringLen; pi++) {
      positions.push(ring[pi][0], ring[pi][1], z);
      uvs.push(pi / (ringLen - 1), vCoord);
    }
  }

  // Loft quads between consecutive stations (verified strictly outward winding!)
  for (let si = 0; si < stations.length - 1; si++) {
    const rowA = si * ringLen;
    const rowB = (si + 1) * ringLen;
    for (let pi = 0; pi < ringLen - 1; pi++) {
      const a = rowA + pi;
      const b = rowA + pi + 1;
      const c = rowB + pi + 1;
      const d = rowB + pi;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Watertight Stern Transom Cap at station 0 (facing -Z outward!)
  const sternCenterIdx = positions.length / 3;
  positions.push(0, 0.48, stations[0][0]);
  uvs.push(0.5, 0);
  for (let pi = 0; pi < ringLen - 1; pi++) {
    indices.push(sternCenterIdx, pi + 1, pi);
  }

  // Sharp Bow Tip Cap at final station (facing +Z outward!)
  const lastRow = (stations.length - 1) * ringLen;
  const bowCenterIdx = positions.length / 3;
  positions.push(0, 0.95, stations[stations.length - 1][0] + 0.02);
  uvs.push(0.5, 1);
  for (let pi = 0; pi < ringLen - 1; pi++) {
    indices.push(bowCenterIdx, lastRow + pi, lastRow + pi + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Sleek Outboard Lower-Unit Gearcase Bullet (LatheGeometry strictly bottom-to-top -> outward normals!)
function createOutboardBulletGeometry() {
  const pts = [
    new THREE.Vector2(0.002, -0.22), // Sharp hydro nose tip (lowest Y)
    new THREE.Vector2(0.044, -0.15),
    new THREE.Vector2(0.068, -0.04),
    new THREE.Vector2(0.066, 0.12),
    new THREE.Vector2(0.052, 0.19),
    new THREE.Vector2(0.002, 0.198), // Rear prop hub face (highest Y)
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.rotateX(-Math.PI / 2); // Tip points +Z forward, prop face at -Z stern
  geo.computeVertexNormals();
  return geo;
}

// 1986 80s Marlin Racing Hull Side Graphic ("MARLIN • SOLMAR 86" + Hot-Pink & Cyan Lightning Stripes)
let sharedSqualoSideCanvas = null;
function createSqualoSideGraphicTexture() {
  if (!sharedSqualoSideCanvas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);

    // Sweeping hot-pink & electric-cyan offshore racing stripes
    ctx.fillStyle = '#ff2a85';
    ctx.beginPath();
    ctx.moveTo(16, 44);
    ctx.lineTo(496, 30);
    ctx.lineTo(476, 52);
    ctx.lineTo(16, 62);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(28, 68);
    ctx.lineTo(466, 58);
    ctx.lineTo(448, 76);
    ctx.lineTo(28, 84);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'italic 900 32px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MARLIN  •  SOLMAR 86', 240, 104);

    sharedSqualoSideCanvas = c;
  }
  const tex = new THREE.CanvasTexture(sharedSqualoSideCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Sculpted 1986 Solmar Pelican / Cuban Puffin Seaplane Fuselage (~6.8m length, +Z forward, +Y up)
function createSkimmerFuselageGeometry() {
  const s = new THREE.Shape();
  // Side profile in (Z, Y) -> rotated so Shape +X becomes local +Z forward
  s.moveTo(-3.22, 1.44); // Rear tail cone bottom
  s.lineTo(-1.05, 0.92); // Aft lower fuselage belly
  s.lineTo(1.72, 0.88);  // Cabin lower belly
  s.quadraticCurveTo(2.58, 0.92, 3.24, 1.12); // Lower engine cowling chin
  s.lineTo(3.28, 1.24);  // Cowling front lower lip
  s.lineTo(3.28, 1.54);  // Cowling front upper lip
  s.quadraticCurveTo(2.68, 1.64, 1.72, 1.58); // Upper engine cowling & windshield base
  s.lineTo(1.42, 1.32);  // Cut-down cabin side window sill front
  s.lineTo(-0.32, 1.34); // Cabin side window sill rear
  s.lineTo(-0.46, 2.04); // Aft cabin bulkhead roof junction
  s.lineTo(-2.55, 1.64); // Rear upper fuselage spine
  s.lineTo(-3.22, 1.58); // Rear tail cone top
  s.closePath();

  const width = 1.34;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.10,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);

  // Smooth radial nose cowling taper, slim rear fuselage taper & cabin tumblehome
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    let xScale = 1.0;
    if (z > 1.70) {
      const t = THREE.MathUtils.clamp((z - 1.70) / 1.62, 0, 1);
      xScale -= 0.44 * Math.pow(t, 1.35);
    } else if (z < -0.50) {
      const t = THREE.MathUtils.clamp((-0.50 - z) / 2.75, 0, 1);
      xScale -= 0.80 * Math.pow(t, 1.15);
    }
    if (y > 1.55) {
      const ty = THREE.MathUtils.clamp((y - 1.55) / 0.55, 0, 1);
      xScale -= 0.14 * ty * ty;
    } else if (y < 1.05) {
      const ty = THREE.MathUtils.clamp((1.05 - y) / 0.25, 0, 1);
      xScale -= 0.14 * ty * ty;
    }
    pos.setX(i, x * xScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Cambered High-Wing Airfoil for Pelican Seaplane (9.2m core span, +Z leading edge)
function createSkimmerWingGeometry() {
  const s = new THREE.Shape();
  // Airfoil cross-section in (Z, Y) -> rotated so Shape +X becomes +Z forward
  s.moveTo(-0.70, 0.0);
  s.lineTo(0.42, -0.02);
  s.quadraticCurveTo(0.68, 0.01, 0.68, 0.065); // Rounded leading edge
  s.quadraticCurveTo(0.42, 0.145, 0.0, 0.145); // Upper airfoil camber
  s.lineTo(-0.70, 0.025); // Tapered trailing edge
  s.closePath();

  const span = 9.2;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -span / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Swept Vertical Tail Fin for Pelican Seaplane (+Z forward, +Y up)
function createSkimmerTailFinGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-2.12, 1.56); // Dorsal fin leading root
  s.lineTo(-2.82, 2.64); // Swept top fin leading corner
  s.lineTo(-3.32, 2.62); // Top fin trailing corner
  s.lineTo(-3.36, 1.48); // Rudder trailing edge bottom
  s.lineTo(-2.45, 1.46); // Tail cone base
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.0375);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Stepped Planing Pontoon Float for Pelican Seaplane (4.0m length, bottom at y = 0)
function createSkimmerPontoonGeometry() {
  const stations = [
    // [z, halfW, yKeel, yChine, yDeck]
    [-1.65, 0.14, 0.10, 0.22, 0.42],
    [-1.05, 0.21, 0.04, 0.17, 0.44],
    [-0.20, 0.22, 0.03, 0.16, 0.45],
    [-0.14, 0.22, 0.00, 0.14, 0.45], // Authentic floatplane hydrodynamic step
    [0.75, 0.22, 0.00, 0.14, 0.46],
    [1.55, 0.18, 0.04, 0.19, 0.46],
    [2.08, 0.10, 0.16, 0.28, 0.45],
    [2.35, 0.015, 0.35, 0.39, 0.43], // Pointed upturned bow tip
  ];
  const ringLen = 7;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let si = 0; si < stations.length; si++) {
    const [z, w, yKeel, yChine, yDeck] = stations[si];
    const vCoord = (z + 1.65) / 4.0;
    const ring = [
      [0, yKeel],
      [w * 0.88, yChine],
      [w, yDeck],
      [0, yDeck + 0.025],
      [-w, yDeck],
      [-w * 0.88, yChine],
      [0, yKeel],
    ];
    for (let pi = 0; pi < ringLen; pi++) {
      positions.push(ring[pi][0], ring[pi][1], z);
      uvs.push(pi / (ringLen - 1), vCoord);
    }
  }

  for (let si = 0; si < stations.length - 1; si++) {
    const rowA = si * ringLen;
    const rowB = (si + 1) * ringLen;
    for (let pi = 0; pi < ringLen - 1; pi++) {
      const a = rowA + pi;
      const b = rowA + pi + 1;
      const c = rowB + pi + 1;
      const d = rowB + pi;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Stern cap (-Z outward)
  const sternCenterIdx = positions.length / 3;
  positions.push(0, 0.26, stations[0][0]);
  uvs.push(0.5, 0);
  for (let pi = 0; pi < ringLen - 1; pi++) {
    indices.push(sternCenterIdx, pi + 1, pi);
  }

  // Bow tip cap (+Z outward)
  const lastRow = (stations.length - 1) * ringLen;
  const bowCenterIdx = positions.length / 3;
  positions.push(0, 0.40, stations[stations.length - 1][0] + 0.015);
  uvs.push(0.5, 1);
  for (let pi = 0; pi < ringLen - 1; pi++) {
    indices.push(bowCenterIdx, lastRow + pi, lastRow + pi + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 4. Fort Calder Kestrel Military Attack Helicopter Fuselage (+Z forward, +Y up)
function createHunterFuselageGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-2.05, 1.18); // Aft fuselage junction with tail boom
  s.lineTo(-1.12, 0.72); // Sloped belly fairing
  s.lineTo(1.78, 0.74);  // Flat armored underside
  s.lineTo(2.68, 0.96);  // Sharp nose sensor chin
  s.lineTo(2.74, 1.16);  // Nose avionics tip
  s.lineTo(2.05, 1.28);  // Front gunner windscreen cowl
  s.lineTo(1.12, 1.28);  // Gunner cockpit sill
  s.lineTo(0.84, 1.44);  // Stepped pilot sill rise
  s.lineTo(-0.36, 1.44); // Rear pilot cockpit sill
  s.lineTo(-0.48, 2.08); // Aft rotor mast fairing
  s.lineTo(-1.45, 2.02); // Engine deck top
  s.lineTo(-2.10, 1.62); // Taper into tail boom
  s.closePath();

  const width = 1.14;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let xScale = 1.0;
    if (z > 1.35) {
      const t = THREE.MathUtils.clamp((z - 1.35) / 1.45, 0, 1);
      xScale -= 0.44 * Math.pow(t, 1.2);
    } else if (z < -0.85) {
      const t = THREE.MathUtils.clamp((-0.85 - z) / 1.30, 0, 1);
      xScale -= 0.36 * Math.pow(t, 1.15);
    }
    if (y > 1.50) {
      const ty = THREE.MathUtils.clamp((y - 1.50) / 0.65, 0, 1);
      xScale -= 0.14 * ty;
    }
    pos.setX(i, x * xScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Stepped Armored Tandem Canopy Glass for Fort Calder Kestrel (+Z forward, +Y up)
function createHunterCanopyGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.44, 1.42);
  s.lineTo(0.86, 1.42);
  s.lineTo(1.14, 1.26);
  s.lineTo(2.04, 1.26);
  s.lineTo(1.56, 1.72); // Front gunner angled armored glass
  s.lineTo(0.98, 1.76); // Gunner roof step
  s.lineTo(0.76, 2.08); // Pilot steep armored front glass
  s.lineTo(-0.44, 2.08); // Pilot canopy roof
  s.closePath();

  const width = 0.96;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let xScale = 1.0;
    if (z > 0.85) {
      const t = THREE.MathUtils.clamp((z - 0.85) / 1.25, 0, 1);
      xScale -= 0.28 * t;
    }
    if (y > 1.40) {
      const ty = THREE.MathUtils.clamp((y - 1.40) / 0.72, 0, 1);
      xScale -= 0.24 * ty;
    }
    pos.setX(i, x * xScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Tall Swept Armored Tail Fin for Kestrel Gunship (+Z forward, +Y up)
function createHunterTailFinGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-4.72, 1.44);
  s.lineTo(-5.42, 2.74);
  s.lineTo(-5.92, 2.70);
  s.lineTo(-5.68, 1.38);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.translate(0, 0, -0.07);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// 5. Halloran Solmar Puffin High-Wing Runway Prop Plane Fuselage (+Z forward, +Y up)
function createDodoFuselageGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-3.16, 1.34); // Tail cone bottom
  s.lineTo(-1.02, 0.84); // Aft lower fuselage
  s.lineTo(1.70, 0.80);  // Cabin belly
  s.quadraticCurveTo(2.55, 0.84, 3.16, 1.04); // Engine cowl chin
  s.lineTo(3.22, 1.18);  // Nose lower lip
  s.lineTo(3.22, 1.48);  // Nose upper lip
  s.quadraticCurveTo(2.62, 1.58, 1.72, 1.52); // Upper engine cowling
  s.lineTo(1.38, 1.24);  // Windshield base / door sill
  s.lineTo(-0.34, 1.28); // Rear cabin window sill
  s.lineTo(-0.48, 1.98); // Cabin wing saddle rear bulkhead
  s.lineTo(-2.48, 1.56); // Dorsal spine
  s.lineTo(-3.16, 1.48); // Tail cone top
  s.closePath();

  const width = 1.26;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.055,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let xScale = 1.0;
    if (z > 1.65) {
      const t = THREE.MathUtils.clamp((z - 1.65) / 1.60, 0, 1);
      xScale -= 0.44 * Math.pow(t, 1.35);
    } else if (z < -0.45) {
      const t = THREE.MathUtils.clamp((-0.45 - z) / 2.72, 0, 1);
      xScale -= 0.80 * Math.pow(t, 1.15);
    }
    if (y > 1.48) {
      const ty = THREE.MathUtils.clamp((y - 1.48) / 0.52, 0, 1);
      xScale -= 0.14 * ty * ty;
    } else if (y < 0.98) {
      const ty = THREE.MathUtils.clamp((0.98 - y) / 0.24, 0, 1);
      xScale -= 0.14 * ty * ty;
    }
    pos.setX(i, x * xScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Default model color fallbacks when caller omits color
function getDefaultModelColor(model) {
  switch (model) {
    case 'dodo':
      return '#f8fafc';
    case 'hunter':
      return '#3f4f36';
    case 'rancher':
      return '#2d6a4f';
    case 'comet':
      return '#facc15';
    case 'sabre':
      return '#dc2626';
    case 'skimmer':
      return '#f8fafc';
    case 'maverick':
      return '#f8fafc';
    case 'squalo':
      return '#f8fafc';
    case 'rhino':
      return '#4b5b3c';
    case 'taxi':
      return '#facc15';
    case 'vcpd':
      return '#f8fafc';
    case 'admiral':
      return '#c8c2b4';
    case 'oceanic':
      return '#22d3ee';
    case 'pcj600':
      return '#e11d48';
    case 'cheetah':
      return '#e11d48';
    case 'stinger':
      return '#ff2a85';
    default:
      return '#ff2a85';
  }
}

// Sculpting one vehicle takes far longer than copying it, so each model is sculpted once.
const vehicleTemplates = new Map();

export class VehicleRig {
  constructor({ id, model = 'infernus', name = 'Vulcano GT', color, neon = '#00f0ff', isTemplate = false }) {
    if (!isTemplate) {
      if (!vehicleTemplates.has(model)) vehicleTemplates.set(model, new VehicleRig({ model, isTemplate: true }));
      copyRig(vehicleTemplates.get(model), this);
      this.id = id;
      this.name = name;
      this._waveTime = Math.random() * Math.PI * 2;
      this._roadPhase = Math.random() * Math.PI * 2;
      this.setColors(color, neon);
      return;
    }
    this.id = id;
    this.model = model;
    this.name = name;
    this.color = color || getDefaultModelColor(model);
    this.neon = neon;
    this.disposables = [];

    this.group = new THREE.Group();
    this.chassisGroup = new THREE.Group();
    this.group.add(this.chassisGroup);

    this.wheelMeshes = [];
    this.wheels = this.wheelMeshes; // Alias for full backwards compatibility
    this.frontWheelPivots = [];
    this.popupPivots = [];
    this.turretPivot = null;
    this.mainRotor = null;
    this.tailRotor = null;
    this.rotorBlurMat = null;
    this.boatProps = [];
    this.waterJetFoam = null;
    this.propellerGroup = null;
    this.propBlurMat = null;
    this._prevAltitude = null;
    this.zoneDamage = { hood: 0, trunk: 0, left: 0, right: 0, tires: 0 };
    this._damageOverlays = new Map();
    this.policeBeaconLMat = null;
    this.policeBeaconRMat = null;
    this._sirenFlashTime = 0;
    this._waveTime = Math.random() * Math.PI * 2;
    this._prevSpeed = 0;
    this._suspPitch = 0;
    this._suspRoll = 0;
    this._suspBounce = 0;
    this._roadPhase = Math.random() * Math.PI * 2;
    this.wheelSpin = 0;
    this.headlightsOn = true;
    this.headlightMats = [];
    this.headlightMeshes = [];
    this.taillightMats = [];
    this.brakeLightMats = [];
    this.reverseLightMats = [];
    this.taillightGlows = [];
    this.policeBeaconGlowLMat = null;
    this.policeBeaconGlowRMat = null;
    this.beamMeshes = [];

    const track = (d) => {
      this.disposables.push(d);
      return d;
    };

    const isOceanic = model === 'oceanic';
    const isAdmiral = model === 'admiral';
    const isTaxi = model === 'taxi';
    const isVcpd = model === 'vcpd';
    const isSedan = isAdmiral || isTaxi || isVcpd;
    const isStinger = model === 'stinger';
    const isCheetah = model === 'cheetah';
    const isSabre = model === 'sabre';
    const isComet = model === 'comet';
    const isRancher = model === 'rancher';
    const isBike = model === 'pcj600';
    const isTank = model === 'rhino';
    const isHunter = model === 'hunter';
    const isHeli = model === 'maverick' || isHunter;
    const isBoat = model === 'squalo';
    const isDodo = model === 'dodo';
    const isPlane = model === 'skimmer' || isDodo;
    const isMilitary = isTank || isHunter;

    // === PREMIUM 1986 AUTOMOTIVE METALLIC CLEARCOAT MATERIALS ===
    const paintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: this.color,
        roughness: isMilitary ? 0.56 : isBoat || isHeli || isPlane ? 0.16 : 0.24,
        metalness: isMilitary ? 0.24 : isBoat ? 0.26 : isHeli || isPlane ? 0.36 : 0.48,
        clearcoat: isMilitary ? 0.12 : 1.0,
        clearcoatRoughness: isMilitary ? 0.55 : isBoat || isPlane ? 0.08 : 0.10,
        envMapIntensity: isMilitary ? 0.85 : 1.85,
        reflectivity: isMilitary ? 0.35 : 1.0,
      })
    );
    this.paintMat = paintMat;
    this._basePaintRoughness = paintMat.roughness;
    this._basePaintClearcoat = paintMat.clearcoat;

    // Two-tone crisp cream-white clearcoat for the iconic Ocean View Hotel Coastline
    const creamPaintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#f6f1e3',
        roughness: 0.22,
        metalness: 0.32,
        clearcoat: 1.0,
        clearcoatRoughness: 0.10,
        envMapIntensity: 1.7,
      })
    );

    const darkTrimMat = track(
      new THREE.MeshStandardMaterial({ color: '#14131c', roughness: 0.48, metalness: 0.36, envMapIntensity: 1.2 })
    );
    const wheelWellMat = track(
      new THREE.MeshStandardMaterial({ color: '#07070c', roughness: 0.94, metalness: 0.04 })
    );
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#081424',
        roughness: 0.12,
        metalness: 0.72,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.9,
        transparent: true,
        opacity: isSedan ? 0.72 : 0.78,
      })
    );
    const mirrorGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#d8e6f5',
        roughness: 0.04,
        metalness: 0.96,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 2.0,
      })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.16, metalness: 0.88, envMapIntensity: 1.9 })
    );
    const alloyMat = track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.18, metalness: 0.86, envMapIntensity: 1.65 })
    );
    const leatherMat = track(
      new THREE.MeshStandardMaterial({
        color: isStinger ? '#d49463' : isOceanic ? '#e5d8c0' : isAdmiral ? '#8c6b48' : '#241c2c',
        roughness: 0.68,
        metalness: 0.06,
      })
    );
    const dashMat = track(
      new THREE.MeshStandardMaterial({ color: isOceanic ? '#243038' : '#181524', roughness: 0.72, metalness: 0.15 })
    );
    const gaugeMat = track(
      new THREE.MeshStandardMaterial({
        color: isOceanic || isSedan ? '#ffe6a3' : '#00f0ff',
        emissive: isOceanic || isSedan ? '#ffd166' : '#00f0ff',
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
        emissiveIntensity: 0.15,
        roughness: 0.2,
      })
    );
    this.reverseLightMat = reverseLightMat;
    this.reverseLightMats.push(reverseLightMat);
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
        emissiveIntensity: 1.8,
      })
    );
    this.headlightMats.push(this.headlightMat);
    this.taillightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff183f',
        emissive: '#ff1238',
        emissiveIntensity: 0.85,
      })
    );
    this.taillightMats.push(this.taillightMat);
    this.brakeLightMats.push(this.taillightMat);
    this.taillightGlowMat = track(
      new THREE.MeshBasicMaterial({
        color: '#ff1a3c',
        map: getRadialGlowTexture(),
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    // Optional subtle Nitro-ONLY neon underglow (invisible during normal sunny cruising!)
    this.underglowMat = track(
      new THREE.MeshBasicMaterial({
        color: this.neon,
        map: getSoftUnderglowTexture(),
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const contactShadowMat = track(
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        opacity: isBike ? 0.78 : 0.94,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );

    const craftCtx = {
      track, paintMat, creamPaintMat, darkTrimMat, wheelWellMat, glassMat, mirrorGlassMat, chromeMat, alloyMat,
      leatherMat, dashMat, gaugeMat, amberMat, reverseLightMat, caliperMat, rotorMat, contactShadowMat,
    };
    const craftTex = {
      beam: getHeadlightBeamTexture(),
      glow: getRadialGlowTexture(),
      plate: track(createLicensePlateTexture('SOLMAR 86')),
      checker: isTaxi ? track(createTaxiCheckerTexture()) : null,
    };
    if (SMALL_CRAFT.includes(model)) {
      buildSmallCraft(this, craftCtx, craftTex);
      this._registerLightMeshes();
      return;
    }

    // =========================================================================
    // DEDICATED DRIVEABLE 3D 1986 BULWARK IRONTIDE TANK BUILDER
    // =========================================================================
    if (isTank) {
      this._buildRhinoTank({
        track,
        paintMat,
        darkTrimMat,
        wheelWellMat,
        chromeMat,
        alloyMat,
        amberMat,
        contactShadowMat,
      });
      this._registerLightMeshes();
      return;
    }

    // =========================================================================
    // DEDICATED FLYABLE 1986 SOLMAR HERON & FORT CALDER KESTREL HELICOPTERS
    // =========================================================================
    if (isHeli) {
      if (isHunter) {
        this._buildHunterGunship({
          track,
          paintMat,
          darkTrimMat,
          wheelWellMat,
          chromeMat,
          alloyMat,
          leatherMat,
          dashMat,
          gaugeMat,
          amberMat,
          contactShadowMat,
        });
      } else {
        this._buildMaverickHelicopter({
          track,
          paintMat,
          darkTrimMat,
          wheelWellMat,
          chromeMat,
          alloyMat,
          leatherMat,
          dashMat,
          gaugeMat,
          amberMat,
          contactShadowMat,
        });
      }
      this._registerLightMeshes();
      return;
    }

    // =========================================================================
    // DEDICATED DRIVEABLE 1986 MIAMI SOLMAR MARLIN SPEEDBOAT BUILDER
    // =========================================================================
    if (isBoat) {
      this._buildSqualoSpeedboat({
        track,
        paintMat,
        darkTrimMat,
        wheelWellMat,
        glassMat,
        chromeMat,
        alloyMat,
        dashMat,
        gaugeMat,
        contactShadowMat,
      });
      this._registerLightMeshes();
      return;
    }

    // =========================================================================
    // DEDICATED FLYABLE 1986 PELICAN SEAPLANE & HALLORAN SOLMAR PUFFIN PROP PLANE
    // =========================================================================
    if (isPlane) {
      if (isDodo) {
        this._buildDodoAirplane({
          track,
          paintMat,
          darkTrimMat,
          wheelWellMat,
          chromeMat,
          alloyMat,
          leatherMat,
          dashMat,
          gaugeMat,
          contactShadowMat,
        });
      } else {
        this._buildSkimmerSeaplane({
          track,
          paintMat,
          darkTrimMat,
          wheelWellMat,
          chromeMat,
          alloyMat,
          leatherMat,
          dashMat,
          gaugeMat,
          contactShadowMat,
        });
      }
      this._registerLightMeshes();
      return;
    }

    // Every road vehicle
    buildLandVehicle(this, craftCtx, craftTex);
    this._registerLightMeshes();
  }


  // ===========================================================================
  // DEDICATED 3D DRIVEABLE BULWARK IRONTIDE TANK BUILDER (model === 'rhino')
  // ===========================================================================
  _buildRhinoTank({
    track,
    paintMat,
    darkTrimMat,
    wheelWellMat,
    chromeMat,
    alloyMat,
    amberMat,
    contactShadowMat,
  }) {
    this.steeringWheelPivot = null;
    this.driverArmsGroup = null;

    const darkOliveMat = track(
      new THREE.MeshStandardMaterial({ color: '#39462d', roughness: 0.64, metalness: 0.25 })
    );
    const gunSteelMat = track(
      new THREE.MeshStandardMaterial({ color: '#2b3228', roughness: 0.36, metalness: 0.72 })
    );
    const treadMat = track(
      new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.88, metalness: 0.28 })
    );
    const cleatMat = track(
      new THREE.MeshStandardMaterial({ color: '#2e3238', roughness: 0.72, metalness: 0.45 })
    );
    const insigniaTex = track(createRhinoInsigniaTexture());
    const insigniaMat = track(
      new THREE.MeshStandardMaterial({ map: insigniaTex, roughness: 0.54, metalness: 0.22 })
    );

    // === 1. SLOPED ARMORED HULL, GLACIS PLATE & SOLMAR ARMY SIDE SKIRTS ===
    const hull = new THREE.Mesh(track(createRhinoHullGeometry()), paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    this.chassisGroup.add(hull);

    // Heavy sloped front glacis armor reinforcement slab + driver periscope visor
    const glacisPlate = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.1, 0.88)), darkOliveMat);
    glacisPlate.position.set(0, 1.24, 2.16);
    glacisPlate.rotation.x = 0.54;
    const driverVisor = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.14, 0.22)), gunSteelMat);
    driverVisor.position.set(0, 1.50, 1.54);
    const driverSlit = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.04, 0.24)), wheelWellMat);
    driverSlit.position.set(0, 1.50, 1.56);

    // Heavy steel front ram bumper & twin tow hooks
    const frontRam = new THREE.Mesh(track(new THREE.BoxGeometry(2.68, 0.22, 0.22)), gunSteelMat);
    frontRam.position.set(0, 0.78, 2.58);
    const towHookGeo = track(new THREE.TorusGeometry(0.11, 0.032, 8, 14));
    for (const sx of [-0.68, 0.68]) {
      const hook = new THREE.Mesh(towHookGeo, gunSteelMat);
      hook.rotation.y = Math.PI / 2;
      hook.position.set(sx, 0.84, 2.66);
      this.chassisGroup.add(hook);
    }

    // Rear engine deck cooling louver vents & twin armored exhaust mufflers
    const louverMat = wheelWellMat;
    for (let i = 0; i < 4; i++) {
      const vent = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.05, 0.14)), louverMat);
      vent.position.set(0, 1.55, -1.66 - i * 0.22);
      this.chassisGroup.add(vent);
    }
    const exhaustGeo = track(new THREE.CylinderGeometry(0.11, 0.12, 0.62, 10));
    exhaustGeo.rotateX(Math.PI / 2);
    for (const sx of [-0.68, 0.68]) {
      const ex = new THREE.Mesh(exhaustGeo, gunSteelMat);
      ex.position.set(sx, 1.18, -2.56);
      this.chassisGroup.add(ex);
    }

    // Side armored mudguard fenders & crisp "SOLMAR ARMY" + White Star side skirt panels
    const fenderGeo = track(new THREE.BoxGeometry(0.66, 0.14, 4.92));
    const skirtBackGeo = track(new THREE.BoxGeometry(0.1, 0.56, 4.42));
    const insigniaPlaneGeo = track(new THREE.PlaneGeometry(4.2, 0.52));
    for (const side of [-1, 1]) {
      const fender = new THREE.Mesh(fenderGeo, paintMat);
      fender.position.set(side * 1.28, 1.14, 0.02);

      const skirt = new THREE.Mesh(skirtBackGeo, darkOliveMat);
      skirt.position.set(side * 1.56, 0.88, 0.0);

      const decal = new THREE.Mesh(insigniaPlaneGeo, insigniaMat);
      decal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      decal.position.set(side * 1.615, 0.88, 0.0);

      this.chassisGroup.add(fender, skirt, decal);
    }

    this.chassisGroup.add(glacisPlate, driverVisor, driverSlit, frontRam);

    // === 2. DUAL WIDE ARMORED TANK TREADS & 16 SPINNING ROAD WHEELS ===
    const roadWheelGeo = track(new THREE.CylinderGeometry(0.34, 0.34, 0.44, 16));
    roadWheelGeo.rotateZ(Math.PI / 2);
    const hubCapGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.48, 10));
    hubCapGeo.rotateZ(Math.PI / 2);
    const lugGeo = track(new THREE.BoxGeometry(0.49, 0.08, 0.08));
    const sprocketGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.46, 12));
    sprocketGeo.rotateZ(Math.PI / 2);

    const trackTopGeo = track(new THREE.BoxGeometry(0.56, 0.11, 4.26));
    const trackBotGeo = track(new THREE.BoxGeometry(0.56, 0.11, 3.68));
    const trackRampGeo = track(new THREE.BoxGeometry(0.56, 0.11, 0.88));
    const cleatGeo = track(new THREE.BoxGeometry(0.59, 0.04, 0.11));

    const roadWheelZs = [-1.52, -0.92, -0.32, 0.28, 0.88, 1.48];
    for (const side of [-1, 1]) {
      const tx = side * 1.28;

      // Top, bottom, and angled front/rear continuous armored track runs
      const topRun = new THREE.Mesh(trackTopGeo, treadMat);
      topRun.position.set(tx, 1.02, 0.0);
      const botRun = new THREE.Mesh(trackBotGeo, treadMat);
      botRun.position.set(tx, 0.06, 0.0);
      const frontRamp = new THREE.Mesh(trackRampGeo, treadMat);
      frontRamp.position.set(tx, 0.34, 2.02);
      frontRamp.rotation.x = -0.68;
      const rearRamp = new THREE.Mesh(trackRampGeo, treadMat);
      rearRamp.position.set(tx, 0.34, -2.02);
      rearRamp.rotation.x = 0.68;
      this.chassisGroup.add(topRun, botRun, frontRamp, rearRamp);

      // Molded 3D track cleat ribs along bottom & top tread runs
      for (let cz = -1.75; cz <= 1.75; cz += 0.35) {
        const cBot = new THREE.Mesh(cleatGeo, cleatMat);
        cBot.position.set(tx, 0.02, cz);
        const cTop = new THREE.Mesh(cleatGeo, cleatMat);
        cTop.position.set(tx, 1.07, cz);
        this.chassisGroup.add(cBot, cTop);
      }

      // 6 Armored Road Wheels per side
      for (const wz of roadWheelZs) {
        const wGroup = new THREE.Group();
        wGroup.position.set(tx, 0.38, wz);
        const rim = new THREE.Mesh(roadWheelGeo, darkOliveMat);
        const tireBand = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.355, 0.355, 0.42, 16)),
          treadMat
        );
        tireBand.rotation.z = Math.PI / 2;
        const hub = new THREE.Mesh(hubCapGeo, gunSteelMat);
        const lug = new THREE.Mesh(lugGeo, alloyMat);
        wGroup.add(tireBand, rim, hub, lug);
        this.chassisGroup.add(wGroup);
        this.wheelMeshes.push(wGroup);
      }

      // Elevated Front Idler & Rear Drive Sprocket per side
      for (const sz of [2.14, -2.14]) {
        const spGroup = new THREE.Group();
        spGroup.position.set(tx, 0.72, sz);
        const sp = new THREE.Mesh(sprocketGeo, gunSteelMat);
        const spHub = new THREE.Mesh(hubCapGeo, darkOliveMat);
        const spBar = new THREE.Mesh(lugGeo, cleatMat);
        spGroup.add(sp, spHub, spBar);
        this.chassisGroup.add(spGroup);
        this.wheelMeshes.push(spGroup);
      }
    }

    // === 3. BRIGHT DUAL MILITARY HEADLIGHTS & RED TAILLIGHTS ===
    const headHousingGeo = track(new THREE.CylinderGeometry(0.14, 0.15, 0.22, 12));
    headHousingGeo.rotateX(Math.PI / 2);
    const headLensGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12));
    headLensGeo.rotateX(Math.PI / 2);
    const tailGeo = track(new THREE.BoxGeometry(0.30, 0.14, 0.10));
    const markerGeo = track(new THREE.BoxGeometry(0.14, 0.10, 0.14));

    for (const side of [-1, 1]) {
      const hHousing = new THREE.Mesh(headHousingGeo, gunSteelMat);
      hHousing.position.set(side * 1.18, 1.32, 2.38);
      const hLens = new THREE.Mesh(headLensGeo, this.headlightMat);
      hLens.position.set(side * 1.18, 1.32, 2.48);
      const marker = new THREE.Mesh(markerGeo, amberMat);
      marker.position.set(side * 1.52, 1.24, 2.36);

      const tLight = new THREE.Mesh(tailGeo, this.taillightMat);
      tLight.position.set(side * 1.18, 1.28, -2.52);

      this.chassisGroup.add(hHousing, hLens, marker, tLight);
    }

    // === 4. TOP ROTATING TURRET PIVOT (BEVELED TURRET + CUPOLA + CANNON & MUZZLE BRAKE!) ===
    this.turretPivot = new THREE.Group();
    this.turretPivot.position.set(0, 1.48, -0.08);
    this.chassisGroup.add(this.turretPivot);

    const turretRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.96, 1.02, 0.12, 20)), gunSteelMat);
    turretRing.position.y = 0.04;

    const turretBody = new THREE.Mesh(track(createRhinoTurretGeometry()), paintMat);
    turretBody.position.y = 0.08;
    turretBody.receiveShadow = true;

    // Turret rear stowage rack & twin side smoke-grenade launchers
    const bustleRack = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.38, 0.34)), darkOliveMat);
    bustleRack.position.set(0, 0.50, -1.48);
    const smokeGeo = track(new THREE.CylinderGeometry(0.042, 0.042, 0.24, 8));
    smokeGeo.rotateX(Math.PI / 2 - 0.35);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const tube = new THREE.Mesh(smokeGeo, gunSteelMat);
        tube.position.set(side * 0.94, 0.54, 0.36 - i * 0.12);
        tube.rotation.y = side * 0.28;
        this.turretPivot.add(tube);
      }
      // Side turret mini armor plate with SOLMAR ARMY star insignia
      const tPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(1.18, 0.34)), insigniaMat);
      tPlate.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      tPlate.position.set(side * 0.94, 0.46, -0.18);
      this.turretPivot.add(tPlate);
    }

    // Commander Cupola Hatch Ring + Whip Radio Antenna + Pintle MG
    const cupola = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.40, 0.20, 14)), darkOliveMat);
    cupola.position.set(-0.34, 0.92, -0.22);
    const hatchLid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 14)), paintMat);
    hatchLid.position.set(-0.34, 1.04, -0.46);
    hatchLid.rotation.x = -1.25;
    const loaderHatch = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.30, 0.12, 12)), darkOliveMat);
    loaderHatch.position.set(0.36, 0.88, -0.26);

    const antenna = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.022, 1.65, 6)), darkTrimMat);
    antenna.position.set(0.58, 1.62, -1.08);
    antenna.rotation.x = -0.12;

    const mgBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.028, 0.88, 8)), gunSteelMat);
    mgBarrel.rotation.x = Math.PI / 2;
    mgBarrel.position.set(0.32, 1.14, 0.36);
    const mgPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.03, 0.28, 8)), gunSteelMat);
    mgPost.position.set(0.32, 1.0, 0.04);

    // Armored Gun Mantlet + Long Thick Steel Tank Cannon Barrel + Bore Evacuator + Muzzle Brake!
    const mantlet = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.44, 0.46)), darkOliveMat);
    mantlet.position.set(0, 0.48, 1.08);

    const barrelRoot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.165, 0.85, 14)), gunSteelMat);
    barrelRoot.rotation.x = Math.PI / 2;
    barrelRoot.position.set(0, 0.48, 1.56);

    const mainBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.128, 2.65, 16)), gunSteelMat);
    mainBarrel.rotation.x = Math.PI / 2;
    mainBarrel.position.set(0, 0.48, 2.88);

    const boreEvacuator = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.16, 0.62, 14)), darkOliveMat);
    boreEvacuator.rotation.x = Math.PI / 2;
    boreEvacuator.position.set(0, 0.48, 2.52);

    const muzzleBrake = new THREE.Mesh(track(new THREE.BoxGeometry(0.30, 0.26, 0.46)), gunSteelMat);
    muzzleBrake.position.set(0, 0.48, 4.24);
    const muzzleBore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.088, 0.08, 12)), wheelWellMat);
    muzzleBore.rotation.x = Math.PI / 2;
    muzzleBore.position.set(0, 0.48, 4.46);

    this.turretPivot.add(
      turretRing,
      turretBody,
      bustleRack,
      cupola,
      hatchLid,
      loaderHatch,
      antenna,
      mgBarrel,
      mgPost,
      mantlet,
      barrelRoot,
      mainBarrel,
      boreEvacuator,
      muzzleBrake,
      muzzleBore
    );

    // === 5. NIGHT COURIER PEEKING FROM COMMANDER CUPOLA WHEN OCCUPIED ===
    this.seatedDriver = new THREE.Group();
    this.seatedDriver.position.set(-0.34, 1.0, -0.22);
    const courierTex = track(createOutfitFabricTexture('#2b2f3a', '#ffb020', true));
    const courierMat = track(new THREE.MeshStandardMaterial({ map: courierTex, roughness: 0.56 }));
    const skinMat = track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.54 }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: '#1b1411', roughness: 0.54 }));

    const shoulders = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.09, 0.22, 6, 10)), courierMat);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.y = 0.08;
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.064, 0.09, 8)), skinMat);
    neck.position.y = 0.16;

    this.driverHeadGroup = new THREE.Group();
    this.driverHeadGroup.position.set(0, 0.28, 0);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 12, 10)), skinMat);
    head.scale.set(0.92, 1.05, 0.98);
    const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.136, 12, 10)), hairMat);
    hair.scale.set(0.96, 0.76, 1.08);
    hair.position.set(0, 0.062, -0.016);
    const shades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.195, 0.046, 0.022)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.94, roughness: 0.08 }))
    );
    shades.position.set(0, 0.01, 0.118);
    const browBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.20, 0.009, 0.024)), chromeMat);
    browBar.position.set(0, 0.034, 0.122);
    this.driverHeadGroup.add(head, hair, shades, browBar);

    this.seatedDriver.add(shoulders, neck, this.driverHeadGroup);
    this.seatedDriver.visible = false;
    this.turretPivot.add(this.seatedDriver);

    // === 6. NITRO EXHAUST FLAMES, WIDE TANK CONTACT SHADOW, UNDERGLOW & HEADLIGHT BEAMS ===
    const outerFlameGeo = track(new THREE.ConeGeometry(0.16, 1.25, 10));
    outerFlameGeo.rotateX(-Math.PI / 2);
    const innerFlameGeo = track(new THREE.ConeGeometry(0.08, 0.78, 8));
    innerFlameGeo.rotateX(-Math.PI / 2);
    const outerFlameMat = track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.88,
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
    for (const sx of [-0.68, 0.68]) {
      const outer = new THREE.Mesh(outerFlameGeo, outerFlameMat);
      outer.position.set(sx, 1.18, -3.45);
      const inner = new THREE.Mesh(innerFlameGeo, innerFlameMat);
      inner.position.set(sx, 1.18, -3.22);
      this.nitroFlames.add(outer, inner);
    }
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    const shadowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(3.45, 5.65)), contactShadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.03;
    this.contactShadow = shadowPlane;
    this.group.add(shadowPlane);

    const glowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 5.2)), this.underglowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.038;
    glowPlane.visible = false;
    this.underglowPlane = glowPlane;
    this.group.add(glowPlane);

    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fff9db',
        map: getHeadlightBeamTexture(),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const headFlareGeo = track(new THREE.PlaneGeometry(0.42, 0.30));
    const headFlareMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fff9d6',
        map: getRadialGlowTexture(),
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        depthWrite: false,
      })
    );

    this.headlightBeams = new THREE.Group();
    const beamGeo = track(new THREE.PlaneGeometry(1.9, 7.2));
    for (const side of [-1, 1]) {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(side * 1.12, 0.068, 6.05);
      const lensFlare = new THREE.Mesh(headFlareGeo, headFlareMat);
      lensFlare.position.set(side * 1.18, 1.32, 2.54);
      this.headlightBeams.add(beam, lensFlare);
    }
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);
  }

  // ===========================================================================
  // DEDICATED FLYABLE 1986 SOLMAR HERON HELICOPTER BUILDER ('maverick')
  // ===========================================================================
  _buildMaverickHelicopter({
    track,
    paintMat,
    darkTrimMat,
    wheelWellMat,
    chromeMat,
    alloyMat,
    leatherMat,
    dashMat,
    gaugeMat,
    amberMat,
    contactShadowMat,
  }) {
    this.steeringWheelPivot = null;

    const accentStripeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#ff2a85',
        roughness: 0.16,
        metalness: 0.35,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
      })
    );
    const cyanAccentMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#00d8ff',
        roughness: 0.16,
        metalness: 0.35,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
      })
    );
    const canopyGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0e253b',
        roughness: 0.04,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.75,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    const skidSteelMat = track(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.28, metalness: 0.86 })
    );
    const bladeMat = track(
      new THREE.MeshStandardMaterial({ color: '#181c26', roughness: 0.48, metalness: 0.38 })
    );
    const bladeTipMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.32, metalness: 0.15 })
    );
    const navRedMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff1a3c',
        emissive: '#ff1a3c',
        emissiveIntensity: 2.4,
      })
    );
    const navGreenMat = track(
      new THREE.MeshStandardMaterial({
        color: '#10ff6a',
        emissive: '#10ff6a',
        emissiveIntensity: 2.4,
      })
    );
    const strobeWhiteMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#e0f2fe',
        emissiveIntensity: 2.2,
      })
    );

    // === 1. STREAMLINED BELL 206 CABIN FUSELAGE + RACING STRIPE + TURBINE DOGHOUSE ===
    const lowerFuselage = new THREE.Mesh(track(createMaverickLowerHullGeometry()), paintMat);
    lowerFuselage.castShadow = true;
    lowerFuselage.receiveShadow = true;
    this.chassisGroup.add(lowerFuselage);

    // Sleek Roof Canopy Cap & Turbine Engine Doghouse
    const roofCap = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.12, 1.56)), paintMat);
    roofCap.position.set(0, 2.08, -0.34);
    const doghouse = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.36, 1.88)), paintMat);
    doghouse.position.set(0, 2.24, -0.58);
    const doghouseNose = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.36, 0.56, 12)), paintMat);
    doghouseNose.rotation.x = Math.PI / 2;
    doghouseNose.scale.set(1.15, 1.0, 0.52);
    doghouseNose.position.set(0, 2.20, 0.52);
    const doghouseTail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.16, 0.62, 12)), paintMat);
    doghouseTail.rotation.x = Math.PI / 2;
    doghouseTail.scale.set(1.12, 1.0, 0.56);
    doghouseTail.position.set(0, 2.20, -1.72);

    // Side Turbine Air Intakes & Twin Chrome Jet Exhaust Nozzles
    const intakeGeo = track(new THREE.BoxGeometry(0.08, 0.18, 0.52));
    const exhaustGeo = track(new THREE.CylinderGeometry(0.085, 0.095, 0.42, 12));
    exhaustGeo.rotateX(Math.PI / 2 - 0.16);
    const exhaustInnerGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 10));
    exhaustInnerGeo.rotateX(Math.PI / 2 - 0.16);
    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(intakeGeo, wheelWellMat);
      intake.position.set(side * 0.44, 2.26, -0.55);
      const ex = new THREE.Mesh(exhaustGeo, chromeMat);
      ex.position.set(side * 0.24, 2.20, -1.68);
      ex.rotation.y = side * 0.14;
      const exIn = new THREE.Mesh(exhaustInnerGeo, wheelWellMat);
      exIn.position.set(side * 0.27, 2.23, -1.89);
      this.chassisGroup.add(intake, ex, exIn);
    }

    // Iconic Solmar Dual Accent Racing Stripes sweeping along fuselage sides & nose
    const sideStripeGeo = track(new THREE.BoxGeometry(0.04, 0.11, 2.72));
    const subStripeGeo = track(new THREE.BoxGeometry(0.042, 0.048, 2.58));
    for (const side of [-1, 1]) {
      const stripeMain = new THREE.Mesh(sideStripeGeo, accentStripeMat);
      stripeMain.position.set(side * 0.84, 0.96, 0.22);
      const stripeSub = new THREE.Mesh(subStripeGeo, cyanAccentMat);
      stripeSub.position.set(side * 0.845, 0.85, 0.24);
      // Side cabin door outline & chrome handle
      const doorHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.025, 0.14)), chromeMat);
      doorHandle.position.set(side * 0.86, 1.08, 0.18);
      this.chassisGroup.add(stripeMain, stripeSub, doorHandle);
    }
    const noseStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.09, 0.16)), accentStripeMat);
    noseStripe.position.set(0, 1.02, 2.42);
    this.chassisGroup.add(roofCap, doghouse, doghouseNose, doghouseTail, noseStripe);

    // === 2. DETAILED COCKPIT INTERIOR & SEATED NIGHT COURIER PILOT ===
    const cockpitFloor = new THREE.Mesh(track(new THREE.BoxGeometry(1.32, 0.08, 1.82)), dashMat);
    cockpitFloor.position.set(0, 0.94, 0.56);
    const avionicsConsole = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.34, 0.62)), dashMat);
    avionicsConsole.position.set(0, 1.15, 1.38);
    avionicsConsole.rotation.x = 0.26;
    const avionicsScreen = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.16, 0.04)), gaugeMat);
    avionicsScreen.position.set(0, 1.24, 1.14);
    avionicsScreen.rotation.x = -0.35;
    const centerPedestal = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.22, 0.92)), darkTrimMat);
    centerPedestal.position.set(0, 1.05, 0.86);

    // Dual Helicopter Pilot Bucket Seats + Cyclic Control Stick
    for (const sx of [-0.36, 0.36]) {
      const seatBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.10, 0.44)), leatherMat);
      seatBase.position.set(sx, 1.03, 0.44);
      const seatBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.40, 0.46, 0.10)), leatherMat);
      seatBack.position.set(sx, 1.27, 0.24);
      seatBack.rotation.x = -0.14;
      const headrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.12, 0.09)), leatherMat);
      headrest.position.set(sx, 1.54, 0.21);
      this.chassisGroup.add(seatBase, seatBack, headrest);
    }
    const cyclicStick = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.018, 0.34, 8)), darkTrimMat);
    cyclicStick.position.set(0.36, 1.16, 0.78);
    cyclicStick.rotation.x = -0.18;
    const cyclicGrip = new THREE.Mesh(track(new THREE.SphereGeometry(0.03, 8, 8)), accentStripeMat);
    cyclicGrip.position.set(0.36, 1.33, 0.75);
    this.chassisGroup.add(cockpitFloor, avionicsConsole, avionicsScreen, centerPedestal, cyclicStick, cyclicGrip);

    // Seated Night Courier Pilot (visible cleanly through panoramic bubble glass when occupied!)
    this.seatedDriver = new THREE.Group();
    const pilotX = 0.36;
    const courierTex = track(createOutfitFabricTexture('#2b2f3a', '#ffb020', true));
    const courierMat = track(
      new THREE.MeshStandardMaterial({ map: courierTex, roughness: 0.56, metalness: 0.04 })
    );
    const pilotSkinMat = track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.54 }));
    const pilotHairMat = track(new THREE.MeshStandardMaterial({ color: '#1b1411', roughness: 0.54, metalness: 0.08 }));
    const pilotGoldMat = track(new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.18 }));

    const pilotTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 12)), courierMat);
    pilotTorso.scale.set(1.14, 1.0, 0.72);
    pilotTorso.position.set(pilotX, 1.24, 0.42);
    const pilotShoulders = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.09, 0.24, 6, 10)), courierMat);
    pilotShoulders.rotation.z = Math.PI / 2;
    pilotShoulders.position.set(pilotX, 1.38, 0.42);
    const pilotChestV = new THREE.Mesh(track(new THREE.ConeGeometry(0.064, 0.13, 8)), pilotSkinMat);
    pilotChestV.rotation.x = Math.PI;
    pilotChestV.scale.set(1.0, 1.0, 0.45);
    pilotChestV.position.set(pilotX, 1.38, 0.52);
    const pilotChain = new THREE.Mesh(track(new THREE.TorusGeometry(0.058, 0.008, 6, 14, Math.PI)), pilotGoldMat);
    pilotChain.rotation.z = Math.PI;
    pilotChain.position.set(pilotX, 1.42, 0.53);
    const pilotNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.065, 0.10, 10)), pilotSkinMat);
    pilotNeck.position.set(pilotX, 1.46, 0.43);

    this.driverHeadGroup = new THREE.Group();
    this.driverHeadGroup.position.set(pilotX, 1.56, 0.44);
    const pHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.124, 12, 10)), pilotSkinMat);
    pHead.scale.set(0.92, 1.05, 0.98);
    const pHairCrown = new THREE.Mesh(track(new THREE.SphereGeometry(0.135, 12, 10)), pilotHairMat);
    pHairCrown.scale.set(0.96, 0.76, 1.08);
    pHairCrown.position.set(0, 0.06, -0.015);
    const pHairWave = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.042, 0.12, 5, 8)), pilotHairMat);
    pHairWave.rotation.set(0.14, 0.15, Math.PI / 2 + 0.08);
    pHairWave.position.set(0.01, 0.104, 0.054);
    const pShades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.195, 0.046, 0.022)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.94, roughness: 0.08 }))
    );
    pShades.position.set(0, 0.01, 0.118);
    const pBrowBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.20, 0.009, 0.024)), chromeMat);
    pBrowBar.position.set(0, 0.034, 0.122);
    // Pilot aviation headset over ears!
    const headsetBand = new THREE.Mesh(track(new THREE.TorusGeometry(0.135, 0.012, 6, 16, Math.PI)), darkTrimMat);
    headsetBand.position.set(0, 0.02, 0);
    const earCupGeo = track(new THREE.CylinderGeometry(0.042, 0.042, 0.028, 10));
    earCupGeo.rotateZ(Math.PI / 2);
    const cupL = new THREE.Mesh(earCupGeo, darkTrimMat);
    cupL.position.set(-0.13, 0.0, 0);
    const cupR = new THREE.Mesh(earCupGeo, darkTrimMat);
    cupR.position.set(0.13, 0.0, 0);
    this.driverHeadGroup.add(pHead, pHairCrown, pHairWave, pShades, pBrowBar, headsetBand, cupL, cupR);

    this.driverArmsGroup = new THREE.Group();
    this.driverArmsGroup.position.set(pilotX, 1.32, 0.74);
    const pArmGeo = track(new THREE.CapsuleGeometry(0.038, 0.24, 4, 8));
    pArmGeo.rotateX(Math.PI / 2 - 0.18);
    const rArm = new THREE.Mesh(pArmGeo, pilotSkinMat);
    rArm.position.set(0.09, -0.02, -0.14);
    rArm.rotation.y = -0.32;
    const lArm = new THREE.Mesh(pArmGeo, pilotSkinMat);
    lArm.position.set(-0.16, -0.08, -0.18);
    lArm.rotation.y = 0.12;
    this.driverArmsGroup.add(rArm, lArm);

    this.seatedDriver.add(
      pilotTorso,
      pilotShoulders,
      pilotChestV,
      pilotChain,
      pilotNeck,
      this.driverHeadGroup,
      this.driverArmsGroup
    );
    this.seatedDriver.visible = false;
    this.chassisGroup.add(this.seatedDriver);

    // === 3. PANORAMIC TINTED BUBBLE COCKPIT CANOPY GLASS & MULLION FRAMES ===
    const canopyGlass = new THREE.Mesh(track(createMaverickCanopyGeometry()), canopyGlassMat);
    this.chassisGroup.add(canopyGlass);

    // Sleek center windshield mullion & side door B-pillars
    const centerMullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.92, 0.055)), darkTrimMat);
    centerMullion.position.set(0, 1.62, 1.44);
    centerMullion.rotation.x = -0.78;
    const bPillarGeo = track(new THREE.BoxGeometry(0.055, 0.94, 0.065));
    for (const side of [-1, 1]) {
      const bp = new THREE.Mesh(bPillarGeo, paintMat);
      bp.position.set(side * 0.72, 1.58, 0.24);
      bp.rotation.z = side * 0.14;
      this.chassisGroup.add(bp);
    }
    this.chassisGroup.add(centerMullion);

    // === 4. TWIN TUBULAR STEEL LANDING SKIDS + STRUTS CLEANLY GROUNDED AT y = 0 ===
    const skidRadius = 0.048;
    for (const side of [-1, 1]) {
      const sx = side * 0.92;
      const skidCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, skidRadius, -1.56),
        new THREE.Vector3(sx, skidRadius, -0.45),
        new THREE.Vector3(sx, skidRadius, 0.75),
        new THREE.Vector3(sx, skidRadius, 1.48),
        new THREE.Vector3(sx, 0.11, 1.78),
        new THREE.Vector3(sx, 0.28, 2.02), // Iconic upturned Bell 206 front skid tip!
      ]);
      const skidTube = new THREE.Mesh(
        track(new THREE.TubeGeometry(skidCurve, 22, skidRadius, 10, false)),
        skidSteelMat
      );

      // Rear skid cap & boarding step plate
      const endCap = new THREE.Mesh(track(new THREE.SphereGeometry(skidRadius, 8, 8)), chromeMat);
      endCap.position.set(sx, skidRadius, -1.56);
      const stepPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.025, 0.56)), alloyMat);
      stepPlate.position.set(sx - side * 0.06, 0.34, 0.24);
      this.chassisGroup.add(skidTube, endCap, stepPlate);
    }

    // Twin Fore & Aft Tubular Steel Cross-Tube Struts connecting Skids to Fuselage Belly
    const strutGeo = track(new THREE.CylinderGeometry(0.036, 0.040, 0.76, 10));
    const crossBarGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 1.32, 10));
    crossBarGeo.rotateZ(Math.PI / 2);
    for (const sz of [0.84, -0.82]) {
      const crossBar = new THREE.Mesh(crossBarGeo, skidSteelMat);
      crossBar.position.set(0, 0.66, sz);
      this.chassisGroup.add(crossBar);
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(strutGeo, skidSteelMat);
        leg.position.set(side * 0.77, 0.36, sz);
        leg.rotation.z = side * 0.44;
        const clamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.062, 0.062, 0.11, 10)), chromeMat);
        clamp.rotation.x = Math.PI / 2;
        clamp.position.set(side * 0.92, skidRadius, sz);
        this.chassisGroup.add(leg, clamp);
      }
    }

    // === 5. SLIM TAPERED TAIL BOOM + HORIZONTAL STABILIZERS + VERTICAL FIN + SPINNING TAIL ROTOR ===
    const tailBoom = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.31, 4.35, 14)), paintMat);
    tailBoom.rotation.x = Math.PI / 2 - 0.022;
    tailBoom.position.set(0, 1.56, -3.72);

    // Solmar racing accent stripe rings wrapping around the tail boom
    const boomBand1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.242, 0.252, 0.24, 14)), accentStripeMat);
    boomBand1.rotation.x = Math.PI / 2 - 0.022;
    boomBand1.position.set(0, 1.54, -2.56);
    const boomBand2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.228, 0.236, 0.14, 14)), cyanAccentMat);
    boomBand2.rotation.x = Math.PI / 2 - 0.022;
    boomBand2.position.set(0, 1.55, -2.84);

    // Horizontal Stabilizer Wings + Twin Bell 206 Endplate Winglets
    const hStab = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.055, 0.44)), paintMat);
    hStab.position.set(0, 1.59, -4.22);
    const wingletGeo = track(new THREE.BoxGeometry(0.045, 0.46, 0.42));
    for (const side of [-1, 1]) {
      const wl = new THREE.Mesh(wingletGeo, accentStripeMat);
      wl.position.set(side * 0.96, 1.62, -4.22);
      this.chassisGroup.add(wl);
    }

    // Swept Vertical Tail Fin + Protective Wire Tail Bumper + Red Top Strobe Beacon
    const tailFin = new THREE.Mesh(track(createMaverickTailFinGeometry()), paintMat);
    const finAccent = new THREE.Mesh(track(new THREE.BoxGeometry(0.125, 0.24, 0.42)), accentStripeMat);
    finAccent.position.set(0, 2.38, -5.88);
    const tailSkidGuard = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 6)), chromeMat);
    tailSkidGuard.position.set(0, 0.80, -5.82);
    tailSkidGuard.rotation.x = 0.48;
    const topBeacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 10, 8)), navRedMat);
    topBeacon.position.set(0, 2.67, -5.94);

    // Spinning Tail Rotor Assembly (`this.tailRotor` rotates around local X!)
    const tailGearbox = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 12)), darkTrimMat);
    tailGearbox.rotation.z = Math.PI / 2;
    tailGearbox.position.set(-0.08, 1.61, -5.76);

    this.tailRotor = new THREE.Group();
    this.tailRotor.position.set(-0.22, 1.61, -5.76);
    const tailHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.058, 0.08, 10)), chromeMat);
    tailHub.rotation.z = Math.PI / 2;
    const tBladeGeo = track(new THREE.BoxGeometry(0.024, 0.46, 0.085));
    const tTipGeo = track(new THREE.BoxGeometry(0.026, 0.11, 0.087));
    for (const dir of [-1, 1]) {
      const tb = new THREE.Mesh(tBladeGeo, bladeMat);
      tb.position.set(0, dir * 0.26, 0);
      tb.rotation.y = 0.18;
      const tt = new THREE.Mesh(tTipGeo, bladeTipMat);
      tt.position.set(0, dir * 0.48, 0);
      tt.rotation.y = 0.18;
      this.tailRotor.add(tb, tt);
    }
    this.tailRotor.add(tailHub);
    this.chassisGroup.add(
      tailBoom,
      boomBand1,
      boomBand2,
      hStab,
      tailFin,
      finAccent,
      tailSkidGuard,
      topBeacon,
      tailGearbox,
      this.tailRotor
    );

    // === 6. TOP ROTOR MAST + SWASHPLATE + TWIN LONG SPINNING MAIN ROTOR BLADES (`this.mainRotor`) ===
    const mastZ = -0.10;
    const rotorMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.085, 0.56, 12)), chromeMat);
    rotorMast.position.set(0, 2.58, mastZ);
    const swashplate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.18, 0.08, 14)), darkTrimMat);
    swashplate.position.set(0, 2.54, mastZ);
    const mastCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.16, 0.12, 14)), alloyMat);
    mastCollar.position.set(0, 2.40, mastZ);

    this.mainRotor = new THREE.Group();
    this.mainRotor.position.set(0, 2.86, mastZ);

    const hubYoke = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.11, 0.72)), darkTrimMat);
    const hubCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.16, 0.13, 14)), chromeMat);
    hubCap.position.y = 0.06;
    const mainBladeGeo = track(new THREE.BoxGeometry(0.26, 0.032, 3.85));
    const mainTipGeo = track(new THREE.BoxGeometry(0.265, 0.034, 0.38));
    for (const dir of [-1, 1]) {
      const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8)), alloyMat);
      grip.rotation.x = Math.PI / 2;
      grip.position.set(0, 0, dir * 0.36);

      const blade = new THREE.Mesh(mainBladeGeo, bladeMat);
      blade.position.set(0, 0, dir * 2.26);
      blade.rotation.z = dir * 0.06; // Authentic collective airfoil pitch angle

      const tip = new THREE.Mesh(mainTipGeo, bladeTipMat);
      tip.position.set(0, 0, dir * 4.24);
      tip.rotation.z = dir * 0.06;

      this.mainRotor.add(grip, blade, tip);
    }
    this.mainRotor.add(hubYoke, hubCap);

    // Subtle Translucent Motion-Blur Rotor Disc (fades in smoothly during high-RPM flight!)
    this.rotorBlurMat = track(
      new THREE.MeshBasicMaterial({
        color: '#cbd5e1',
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const blurDisc = new THREE.Mesh(track(new THREE.CircleGeometry(4.38, 32)), this.rotorBlurMat);
    blurDisc.rotation.x = -Math.PI / 2;
    blurDisc.position.y = -0.01;
    this.mainRotor.add(blurDisc);

    this.chassisGroup.add(rotorMast, swashplate, mastCollar, this.mainRotor);

    // === 7. RED/GREEN WINGTIP NAVIGATION LIGHTS + WHITE BELLY SEARCHLIGHT + SHADOW ===
    const navBulbGeo = track(new THREE.SphereGeometry(0.058, 10, 8));
    const portLightWing = new THREE.Mesh(navBulbGeo, navRedMat);
    portLightWing.position.set(-0.98, 1.62, -4.02);
    const stbdLightWing = new THREE.Mesh(navBulbGeo, navGreenMat);
    stbdLightWing.position.set(0.98, 1.62, -4.02);
    const portLightSide = new THREE.Mesh(navBulbGeo, navRedMat);
    portLightSide.position.set(-0.88, 1.18, 0.12);
    const stbdLightSide = new THREE.Mesh(navBulbGeo, navGreenMat);
    stbdLightSide.position.set(0.88, 1.18, 0.12);
    const tailWhiteLight = new THREE.Mesh(navBulbGeo, strobeWhiteMat);
    tailWhiteLight.position.set(0, 1.62, -6.02);

    // White Gimbaled Belly Searchlight under Nose Chin
    const searchBracket = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 8)), darkTrimMat);
    searchBracket.position.set(0, 0.62, 1.98);
    const searchHousing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.15, 0.24, 14)), chromeMat);
    searchHousing.rotation.x = Math.PI / 2 + 0.34;
    searchHousing.position.set(0, 0.54, 2.02);
    const searchLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 14)), this.headlightMat);
    searchLens.rotation.x = Math.PI / 2 + 0.34;
    searchLens.position.set(0, 0.50, 2.13);

    this.chassisGroup.add(
      portLightWing,
      stbdLightWing,
      portLightSide,
      stbdLightSide,
      tailWhiteLight,
      searchBracket,
      searchHousing,
      searchLens
    );

    // Turbine Nitro Boost Plumes from Twin Upper Exhausts
    const outerFlameGeo = track(new THREE.ConeGeometry(0.10, 0.85, 10));
    outerFlameGeo.rotateX(-Math.PI / 2);
    const innerFlameGeo = track(new THREE.ConeGeometry(0.05, 0.50, 8));
    innerFlameGeo.rotateX(-Math.PI / 2);
    const outerFlameMat = track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const innerFlameMat = track(
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.nitroFlames = new THREE.Group();
    for (const side of [-1, 1]) {
      const outer = new THREE.Mesh(outerFlameGeo, outerFlameMat);
      outer.position.set(side * 0.28, 2.24, -2.35);
      const inner = new THREE.Mesh(innerFlameGeo, innerFlameMat);
      inner.position.set(side * 0.28, 2.24, -2.18);
      this.nitroFlames.add(outer, inner);
    }
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    const shadowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 7.4)), contactShadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.02, -1.2);
    this.contactShadow = shadowPlane;
    this.group.add(shadowPlane);

    const glowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.6, 5.2)), this.underglowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.03;
    glowPlane.visible = false;
    this.underglowPlane = glowPlane;
    this.group.add(glowPlane);

    // White Belly Searchlight Cone Beam
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: '#f8fafc',
        map: getHeadlightBeamTexture(),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const headFlareGeo = track(new THREE.PlaneGeometry(0.42, 0.30));
    const headFlareMat = track(
      new THREE.MeshBasicMaterial({
        color: '#f8fafc',
        map: getRadialGlowTexture(),
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        depthWrite: false,
      })
    );

    this.headlightBeams = new THREE.Group();
    const searchBeam = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 9.2)), beamMat);
    searchBeam.rotation.x = -Math.PI / 2;
    searchBeam.position.set(0, 0.068, 6.45);
    const lensFlare = new THREE.Mesh(headFlareGeo, headFlareMat);
    lensFlare.position.set(0, 0.48, 2.17);
    this.headlightBeams.add(searchBeam, lensFlare);
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);
  }

  // ===========================================================================
  // DEDICATED DRIVEABLE 1986 MIAMI SOLMAR MARLIN SPEEDBOAT BUILDER ('squalo')
  // ===========================================================================
  _buildSqualoSpeedboat({
    track,
    paintMat,
    darkTrimMat,
    wheelWellMat,
    glassMat,
    chromeMat,
    alloyMat,
    dashMat,
    gaugeMat,
    contactShadowMat,
  }) {
    const pinkStripeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#ff2a85',
        roughness: 0.14,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    const cyanStripeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#00f0ff',
        roughness: 0.14,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    const marineVinylMat = track(
      new THREE.MeshStandardMaterial({ color: '#f5f0e6', roughness: 0.56, metalness: 0.04 })
    );
    const marineAccentMat = track(
      new THREE.MeshStandardMaterial({ color: '#ff2a85', roughness: 0.52, metalness: 0.06 })
    );
    const deckFloorMat = track(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78, metalness: 0.08 })
    );
    const outboardCowlMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#111827',
        roughness: 0.16,
        metalness: 0.48,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    const navRedMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff1a3c',
        emissive: '#ff1a3c',
        emissiveIntensity: 2.3,
      })
    );
    const navGreenMat = track(
      new THREE.MeshStandardMaterial({
        color: '#10ff6a',
        emissive: '#10ff6a',
        emissiveIntensity: 2.3,
      })
    );

    // === 1. SCULPTED POINTED FIBERGLASS DEEP-V RACING HULL + HOT-PINK & CYAN DECK STRIPES ===
    const hull = new THREE.Mesh(track(createSqualoHullGeometry()), paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    this.chassisGroup.add(hull);

    // Iconic Hot-Pink & Electric-Cyan Racing Foredeck Stripes sweeping toward the sharp bow!
    const buildDeckChevron = (mat, width, len, y, z) => {
      const s = new THREE.Shape();
      s.moveTo(-width * 0.5, 0);
      s.lineTo(width * 0.5, 0);
      s.lineTo(0, len);
      s.closePath();
      const geo = track(
        new THREE.ExtrudeGeometry(s, {
          depth: 0.022,
          bevelEnabled: false,
        })
      );
      geo.rotateX(-Math.PI / 2); // Shape +Y -> local -Z, so rotateY PI to point +Z bow
      geo.rotateY(Math.PI);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(0, y, z);
      return m;
    };
    const deckStripePink = buildDeckChevron(pinkStripeMat, 0.86, 2.75, 1.032, 0.62);
    const deckStripeCyan = buildDeckChevron(cyanStripeMat, 0.46, 2.20, 1.042, 0.68);
    const aftSunpadStripeL = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.024, 1.24)), pinkStripeMat);
    aftSunpadStripeL.position.set(-0.34, 0.985, -2.38);
    const aftSunpadStripeR = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.024, 1.24)), cyanStripeMat);
    aftSunpadStripeR.position.set(0.34, 0.985, -2.38);

    // Crisp "MARLIN • SOLMAR 86" Offshore Racing Graphics along both hull flanks
    const sideGraphicTex = track(createSqualoSideGraphicTexture());
    const sideGraphicMat = track(
      new THREE.MeshPhysicalMaterial({
        map: sideGraphicTex,
        transparent: true,
        roughness: 0.18,
        metalness: 0.2,
        clearcoat: 0.9,
      })
    );
    const sideGraphicGeo = track(new THREE.PlaneGeometry(3.2, 0.42));
    for (const side of [-1, 1]) {
      const decal = new THREE.Mesh(sideGraphicGeo, sideGraphicMat);
      decal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      decal.position.set(side * 1.045, 0.66, -0.78);
      this.chassisGroup.add(decal);
    }

    // Gleaming Stainless Rub-Rail Trim hugging the sheer gunwale lines
    for (const side of [-1, 1]) {
      const railCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.00, 0.84, -3.10),
        new THREE.Vector3(side * 1.06, 0.90, -1.65),
        new THREE.Vector3(side * 1.04, 0.92, -0.15),
        new THREE.Vector3(side * 0.97, 0.94, 0.65),
        new THREE.Vector3(side * 0.72, 0.955, 1.85),
        new THREE.Vector3(side * 0.34, 0.97, 2.86),
        new THREE.Vector3(0, 0.985, 3.68),
      ]);
      const rubRail = new THREE.Mesh(track(new THREE.TubeGeometry(railCurve, 22, 0.026, 8, false)), chromeMat);
      this.chassisGroup.add(rubRail);
    }

    // Low-Profile Stainless Bow Grab Rails + Foredeck Cleat
    for (const side of [-1, 1]) {
      const grabBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.015, 1.48, 8)), chromeMat);
      grabBar.rotation.x = Math.PI / 2;
      grabBar.rotation.z = side * 0.22;
      grabBar.position.set(side * 0.60, 1.06, 1.68);
      this.chassisGroup.add(grabBar);
    }
    const bowCleat = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.04, 0.06)), chromeMat);
    bowCleat.position.set(0, 1.03, 3.04);

    this.chassisGroup.add(deckStripePink, deckStripeCyan, aftSunpadStripeL, aftSunpadStripeR, bowCleat);

    // === 2. SLEEK WRAPAROUND LOW-PROFILE TINTED RACING WINDSCREEN ===
    const wsFront = new THREE.Mesh(track(new THREE.BoxGeometry(1.62, 0.36, 0.045)), glassMat);
    wsFront.position.set(0, 1.10, 0.42);
    wsFront.rotation.x = -0.82;
    const wsTopTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.64, 0.032, 0.055)), chromeMat);
    wsTopTrim.position.set(0, 1.22, 0.28);
    wsTopTrim.rotation.x = -0.82;
    const wsSideGeo = track(new THREE.BoxGeometry(0.045, 0.32, 0.92));
    const wsSideTrimGeo = track(new THREE.BoxGeometry(0.052, 0.028, 0.92));
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wsSideGeo, glassMat);
      wing.position.set(side * 0.80, 1.08, -0.10);
      wing.rotation.set(-0.22, side * 0.06, -side * 0.22);
      const wingTrim = new THREE.Mesh(wsSideTrimGeo, chromeMat);
      wingTrim.position.set(side * 0.77, 1.21, -0.10);
      wingTrim.rotation.set(-0.22, side * 0.06, 0);
      this.chassisGroup.add(wing, wingTrim);
    }
    this.chassisGroup.add(wsFront, wsTopTrim);

    // === 3. OPEN RECESSED COCKPIT, PADDED LOUNGE BENCH, MARINE HELM & SEATED COURIER ===
    const cockpitSole = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.04, 1.88)), deckFloorMat);
    cockpitSole.position.set(0, 0.56, -0.66);

    // Aft Padded Sunpad Cushion & Wraparound Marine Vinyl Lounge Bench
    const sunpad = new THREE.Mesh(track(new THREE.BoxGeometry(1.46, 0.09, 1.18)), marineVinylMat);
    sunpad.position.set(0, 0.97, -2.38);
    const rearBenchSeat = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.14, 0.46)), marineVinylMat);
    rearBenchSeat.position.set(0, 0.67, -1.34);
    const rearBenchBack = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.34, 0.14)), marineVinylMat);
    rearBenchBack.position.set(0, 0.88, -1.56);
    rearBenchBack.rotation.x = -0.16;
    const rearBenchPiping = new THREE.Mesh(track(new THREE.BoxGeometry(1.44, 0.055, 0.15)), marineAccentMat);
    rearBenchPiping.position.set(0, 1.02, -1.58);

    // Twin Offshore Bolster Racing Seats (Port Co-Pilot & Starboard Captain Helm!)
    for (const sx of [-0.38, 0.38]) {
      const sBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.14, 0.44)), marineVinylMat);
      sBase.position.set(sx, 0.68, -0.62);
      const sBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.42, 0.12)), marineVinylMat);
      sBack.position.set(sx, 0.92, -0.82);
      sBack.rotation.x = -0.18;
      const sTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.08, 0.13)), marineAccentMat);
      sTrim.position.set(sx, 1.08, -0.85);
      this.chassisGroup.add(sBase, sBack, sTrim);
    }

    // Marine Helm Dashboard, Glowing Cyan Tachometer Cluster, Dual Throttles & Steering Wheel
    const helmDash = new THREE.Mesh(track(new THREE.BoxGeometry(1.46, 0.30, 0.42)), dashMat);
    helmDash.position.set(0, 0.88, 0.24);
    const gaugePanel = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.12, 0.05)), gaugeMat);
    gaugePanel.position.set(0.38, 0.98, 0.04);
    const throttleBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.08, 0.22)), chromeMat);
    throttleBase.position.set(0.02, 0.92, -0.02);
    for (const tx of [-0.03, 0.07]) {
      const lever = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.18, 6)), chromeMat);
      lever.position.set(tx, 1.02, -0.02);
      lever.rotation.x = 0.28;
      const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 8, 8)), pinkStripeMat);
      knob.position.set(tx, 1.11, 0.01);
      this.chassisGroup.add(lever, knob);
    }

    const helmX = 0.38;
    const steerCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.04, 0.22, 10)), chromeMat);
    steerCol.rotation.x = Math.PI / 2 - 0.28;
    steerCol.position.set(helmX, 0.95, -0.04);

    this.steeringWheelPivot = new THREE.Group();
    this.steeringWheelPivot.position.set(helmX, 0.98, -0.16);
    this.steeringWheelPivot.rotation.order = 'XYZ';
    this.steeringWheelPivot.rotation.x = -0.28;
    const steerRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.155, 0.018, 10, 22)), chromeMat);
    const steerHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 12)), darkTrimMat);
    steerHub.rotation.x = Math.PI / 2;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      const sp = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.145, 0.014)), chromeMat);
      sp.position.set(Math.sin(a) * 0.072, Math.cos(a) * 0.072, 0);
      sp.rotation.z = -a;
      this.steeringWheelPivot.add(sp);
    }
    this.steeringWheelPivot.add(steerRim, steerHub);

    this.chassisGroup.add(
      cockpitSole,
      sunpad,
      rearBenchSeat,
      rearBenchBack,
      rearBenchPiping,
      helmDash,
      gaugePanel,
      throttleBase,
      steerCol,
      this.steeringWheelPivot
    );

    // Seated Night Courier Behind the Marlin Helm Wheel when occupied!
    this.seatedDriver = new THREE.Group();
    const courierTex = track(createOutfitFabricTexture('#2b2f3a', '#ffb020', true));
    const courierMat = track(
      new THREE.MeshStandardMaterial({ map: courierTex, roughness: 0.56, metalness: 0.04 })
    );
    const driverSkinMat = track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.54 }));
    const driverHairMat = track(
      new THREE.MeshStandardMaterial({ color: '#1b1411', roughness: 0.54, metalness: 0.08 })
    );
    const driverGoldMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.18 })
    );

    const bTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.165, 0.145, 0.34, 12)), courierMat);
    bTorso.scale.set(1.16, 1.0, 0.72);
    bTorso.position.set(helmX, 0.92, -0.64);
    const bShoulders = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.092, 0.25, 6, 10)), courierMat);
    bShoulders.rotation.z = Math.PI / 2;
    bShoulders.position.set(helmX, 1.06, -0.64);
    const bChestV = new THREE.Mesh(track(new THREE.ConeGeometry(0.068, 0.14, 8)), driverSkinMat);
    bChestV.rotation.x = Math.PI;
    bChestV.scale.set(1.0, 1.0, 0.45);
    bChestV.position.set(helmX, 1.06, -0.53);
    const bChain = new THREE.Mesh(track(new THREE.TorusGeometry(0.062, 0.008, 6, 14, Math.PI)), driverGoldMat);
    bChain.rotation.z = Math.PI;
    bChain.position.set(helmX, 1.10, -0.52);
    const bNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.068, 0.10, 10)), driverSkinMat);
    bNeck.position.set(helmX, 1.14, -0.63);

    this.driverHeadGroup = new THREE.Group();
    this.driverHeadGroup.position.set(helmX, 1.25, -0.62);
    const bHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 12, 10)), driverSkinMat);
    bHead.scale.set(0.92, 1.05, 0.98);
    const bHairCrown = new THREE.Mesh(track(new THREE.SphereGeometry(0.136, 12, 10)), driverHairMat);
    bHairCrown.scale.set(0.96, 0.76, 1.08);
    bHairCrown.position.set(0, 0.062, -0.016);
    const bHairWave = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.044, 0.12, 5, 8)), driverHairMat);
    bHairWave.rotation.set(0.14, 0.15, Math.PI / 2 + 0.08);
    bHairWave.position.set(0.01, 0.105, 0.055);
    const bShades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.195, 0.046, 0.022)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.94, roughness: 0.08 }))
    );
    bShades.position.set(0, 0.01, 0.118);
    const bBrowBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.20, 0.009, 0.024)), chromeMat);
    bBrowBar.position.set(0, 0.034, 0.122);
    this.driverHeadGroup.add(bHead, bHairCrown, bHairWave, bShades, bBrowBar);

    this.driverArmsGroup = new THREE.Group();
    this.driverArmsGroup.position.set(helmX, 0.98, -0.16);
    const bSleeveGeo = track(new THREE.CapsuleGeometry(0.048, 0.16, 4, 8));
    bSleeveGeo.rotateX(Math.PI / 2 - 0.10);
    const bForearmGeo = track(new THREE.CapsuleGeometry(0.036, 0.24, 4, 8));
    bForearmGeo.rotateX(Math.PI / 2 - 0.04);
    const bHandGeo = track(new THREE.SphereGeometry(0.036, 8, 8));
    for (const side of [-1, 1]) {
      const sl = new THREE.Mesh(bSleeveGeo, courierMat);
      sl.position.set(side * 0.17, 0.04, -0.34);
      sl.rotation.y = -side * 0.14;
      const fa = new THREE.Mesh(bForearmGeo, driverSkinMat);
      fa.position.set(side * 0.16, 0.02, -0.15);
      fa.rotation.y = -side * 0.16;
      const ha = new THREE.Mesh(bHandGeo, driverSkinMat);
      ha.position.set(side * 0.145, 0.01, -0.01);
      this.driverArmsGroup.add(sl, fa, ha);
    }

    this.seatedDriver.add(
      bTorso,
      bShoulders,
      bChestV,
      bChain,
      bNeck,
      this.driverHeadGroup,
      this.driverArmsGroup
    );
    this.seatedDriver.visible = false;
    this.chassisGroup.add(this.seatedDriver);

    // === 4. TWIN CHROME V8 STERN OUTBOARD ENGINES + SPINNING PROPELLERS + EXHAUSTS ===
    const bulletGeo = track(createOutboardBulletGeometry());
    const bladeGeo = track(new THREE.BoxGeometry(0.042, 0.13, 0.018));
    const thruPipeGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12));
    thruPipeGeo.rotateX(Math.PI / 2);

    for (const sx of [-0.42, 0.42]) {
      const ob = new THREE.Group();
      ob.position.set(sx, 0.56, -3.32);

      // Transom chrome clamp bracket
      const clamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.34, 0.24)), chromeMat);
      clamp.position.set(0, 0.10, 0.14);

      // Sculpted V8 Outboard Cowling Hood + Chrome Accent & Hot-Pink/Cyan Racing Band
      const cowl = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.52, 0.54)), outboardCowlMat);
      cowl.position.set(0, 0.52, -0.04);
      const cowlCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.08, 0.48)), chromeMat);
      cowlCap.position.set(0, 0.80, -0.04);
      const cowlBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.37, 0.075, 0.55)), pinkStripeMat);
      cowlBand.position.set(0, 0.58, -0.04);
      const cowlSubBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.372, 0.04, 0.552)), cyanStripeMat);
      cowlSubBand.position.set(0, 0.50, -0.04);

      // Gleaming Chrome V8 Midsection Leg + Anti-Cavitation Plate + Lower Torpedo Gearcase
      const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.62, 0.24)), chromeMat);
      leg.position.set(0, -0.02, -0.02);
      const cavPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.30, 0.028, 0.34)), chromeMat);
      cavPlate.position.set(0, -0.24, -0.04);
      const bullet = new THREE.Mesh(bulletGeo, chromeMat);
      bullet.position.set(0, -0.34, -0.04);
      const skeg = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.18, 0.18)), chromeMat);
      skeg.position.set(0, -0.45, -0.02);

      // 3-Blade Polished Stainless Spinning Propeller
      const propGroup = new THREE.Group();
      propGroup.position.set(0, -0.34, -0.26);
      const propHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.028, 0.10, 10)), alloyMat);
      propHub.rotation.x = Math.PI / 2;
      propGroup.add(propHub);
      for (let b = 0; b < 3; b++) {
        const a = (b * Math.PI * 2) / 3;
        const bl = new THREE.Mesh(bladeGeo, chromeMat);
        bl.position.set(Math.sin(a) * 0.085, Math.cos(a) * 0.085, 0);
        bl.rotation.z = -a;
        bl.rotation.x = 0.35;
        propGroup.add(bl);
      }
      this.boatProps.push(propGroup);

      ob.add(clamp, cowl, cowlCap, cowlBand, cowlSubBand, leg, cavPlate, bullet, skeg, propGroup);
      this.chassisGroup.add(ob);

      // Twin Chrome V8 Thru-Hull Stern Exhaust Pipes
      const exPipe = new THREE.Mesh(thruPipeGeo, chromeMat);
      exPipe.position.set(sx * 1.85, 0.56, -3.14);
      this.chassisGroup.add(exPipe);
    }

    // === 5. GLOWING CYAN WATER-JET PROP FOAM AT STERN (`this.waterJetFoam`) ===
    this.waterJetFoam = new THREE.Group();
    const foamOuterGeo = track(new THREE.ConeGeometry(0.34, 2.15, 12));
    foamOuterGeo.rotateX(-Math.PI / 2);
    const foamCoreGeo = track(new THREE.ConeGeometry(0.18, 1.55, 10));
    foamCoreGeo.rotateX(-Math.PI / 2);
    const foamOuterMat = track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const foamCoreMat = track(
      new THREE.MeshBasicMaterial({
        color: '#e0faff',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    for (const sx of [-0.42, 0.42]) {
      const fOuter = new THREE.Mesh(foamOuterGeo, foamOuterMat);
      fOuter.position.set(sx, 0.18, -4.58);
      fOuter.rotation.x = -0.10; // Slight upward rooster-tail spray arc!
      const fCore = new THREE.Mesh(foamCoreGeo, foamCoreMat);
      fCore.position.set(sx, 0.20, -4.28);
      fCore.rotation.x = -0.10;
      this.waterJetFoam.add(fOuter, fCore);
    }
    this.waterJetFoam.scale.set(0.45, 0.45, 0.35);
    this.chassisGroup.add(this.waterJetFoam);

    // === 6. NAVIGATION BOW LIGHTS, STERN ANCHOR LIGHT & NITRO ROOSTER-TAIL ===
    const bowLightHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.075, 0.22)), chromeMat);
    bowLightHousing.position.set(0, 1.03, 3.24);
    const bowPortRed = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.055, 0.14)), navRedMat);
    bowPortRed.position.set(-0.075, 1.035, 3.26);
    const bowStbdGreen = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.055, 0.14)), navGreenMat);
    bowStbdGreen.position.set(0.075, 1.035, 3.26);

    const sternMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.015, 0.56, 8)), chromeMat);
    sternMast.position.set(-0.76, 1.18, -2.92);
    sternMast.rotation.x = -0.22;
    const sternBeacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 8, 8)), this.headlightMat);
    sternBeacon.position.set(-0.76, 1.45, -2.98);

    // Flush Bow Docking Headlights
    const dockLampGeo = track(new THREE.BoxGeometry(0.14, 0.075, 0.06));
    for (const side of [-1, 1]) {
      const dl = new THREE.Mesh(dockLampGeo, this.headlightMat);
      dl.position.set(side * 0.28, 0.84, 3.04);
      dl.rotation.y = side * 0.38;
      this.chassisGroup.add(dl);
    }
    this.chassisGroup.add(bowLightHousing, bowPortRed, bowStbdGreen, sternMast, sternBeacon);

    // Extra Nitro Overdrive Cyan Jet Flames
    const nitroJetGeo = track(new THREE.ConeGeometry(0.24, 1.65, 10));
    nitroJetGeo.rotateX(-Math.PI / 2);
    const nitroJetMat = track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.nitroFlames = new THREE.Group();
    for (const sx of [-0.42, 0.42]) {
      const jet = new THREE.Mesh(nitroJetGeo, nitroJetMat);
      jet.position.set(sx, 0.24, -4.75);
      this.nitroFlames.add(jet);
    }
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    const shadowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.6, 6.8)), contactShadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.02, 0.2);
    this.contactShadow = shadowPlane;
    this.group.add(shadowPlane);

    const glowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.4, 6.4)), this.underglowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.set(0, 0.03, 0.2);
    glowPlane.visible = false;
    this.underglowPlane = glowPlane;
    this.group.add(glowPlane);

    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: '#e0f7ff',
        map: getHeadlightBeamTexture(),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const headFlareGeo = track(new THREE.PlaneGeometry(0.42, 0.30));
    const headFlareMat = track(
      new THREE.MeshBasicMaterial({
        color: '#e0f7ff',
        map: getRadialGlowTexture(),
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        depthWrite: false,
      })
    );

    this.headlightBeams = new THREE.Group();
    const beam = new THREE.Mesh(track(new THREE.PlaneGeometry(2.6, 7.2)), beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.068, 6.95);
    this.headlightBeams.add(beam);
    for (const side of [-1, 1]) {
      const lensFlare = new THREE.Mesh(headFlareGeo, headFlareMat);
      lensFlare.position.set(side * 0.28, 0.84, 3.09);
      lensFlare.rotation.y = side * 0.38;
      this.headlightBeams.add(lensFlare);
    }
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);
  }

  // ===========================================================================
  // DEDICATED FLYABLE 1986 PELICAN / CUBAN PUFFIN PROP SEAPLANE BUILDER ('skimmer')
  // ===========================================================================
  _buildSkimmerSeaplane({
    track,
    paintMat,
    darkTrimMat,
    wheelWellMat,
    chromeMat,
    alloyMat,
    leatherMat,
    dashMat,
    gaugeMat,
    contactShadowMat,
  }) {
    const pinkStripeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#ff2a85',
        roughness: 0.16,
        metalness: 0.30,
        clearcoat: 1.0,
        clearcoatRoughness: 0.09,
      })
    );
    const cyanStripeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#00f0ff',
        roughness: 0.16,
        metalness: 0.30,
        clearcoat: 1.0,
        clearcoatRoughness: 0.09,
      })
    );
    const coralMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#ff4f5e',
        roughness: 0.20,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.10,
      })
    );
    const canopyGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0e253b',
        roughness: 0.04,
        metalness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.75,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      })
    );
    const strutSteelMat = track(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.28, metalness: 0.84 })
    );
    const bladeMat = track(
      new THREE.MeshStandardMaterial({ color: '#181c26', roughness: 0.42, metalness: 0.44 })
    );
    const bladeTipMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.30, metalness: 0.18 })
    );
    const navRedMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff1a3c',
        emissive: '#ff1a3c',
        emissiveIntensity: 2.3,
      })
    );
    const navGreenMat = track(
      new THREE.MeshStandardMaterial({
        color: '#10ff6a',
        emissive: '#10ff6a',
        emissiveIntensity: 2.3,
      })
    );
    const strobeWhiteMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#e0f2fe',
        emissiveIntensity: 2.1,
      })
    );

    // Shared unit cylinder for exact endpoint-to-endpoint strut alignment
    const unitStrutGeo = track(new THREE.CylinderGeometry(1, 1, 1, 8));
    const upVec = new THREE.Vector3(0, 1, 0);
    const addStrut = (p1, p2, radius, mat) => {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const len = dir.length();
      if (len < 0.001) return;
      const strut = new THREE.Mesh(unitStrutGeo, mat);
      strut.position.copy(p1).addScaledVector(dir, 0.5);
      strut.scale.set(radius, len, radius);
      strut.quaternion.setFromUnitVectors(upVec, dir.normalize());
      this.chassisGroup.add(strut);
    };

    // === 1. SCULPTED 1986 PROP SEAPLANE FUSELAGE (~6.8m LENGTH) + NOSE COWLING ===
    const fuselage = new THREE.Mesh(track(createSkimmerFuselageGeometry()), paintMat);
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    this.chassisGroup.add(fuselage);

    // Cabin roof wing saddle & upper fuselage dorsal spine
    const cabinRoof = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.12, 1.54)), paintMat);
    cabinRoof.position.set(0, 2.05, 0.28);
    this.chassisGroup.add(cabinRoof);

    // Solmar Neon Pink & Cyan Fuselage Racing Stripes + Coral Cowling Trim Ring
    const fusePinkGeo = track(new THREE.BoxGeometry(0.035, 0.085, 4.45));
    const fuseCyanGeo = track(new THREE.BoxGeometry(0.038, 0.045, 4.25));
    for (const side of [-1, 1]) {
      const pStripe = new THREE.Mesh(fusePinkGeo, pinkStripeMat);
      pStripe.position.set(side * 0.72, 1.18, 0.18);
      pStripe.rotation.y = side * -0.055;
      const cStripe = new THREE.Mesh(fuseCyanGeo, cyanStripeMat);
      cStripe.position.set(side * 0.725, 1.09, 0.18);
      cStripe.rotation.y = side * -0.055;
      this.chassisGroup.add(pStripe, cStripe);
    }

    const cowlRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.39, 0.44, 0.24, 16)), coralMat);
    cowlRing.rotation.x = Math.PI / 2;
    cowlRing.scale.set(1.10, 1.0, 0.96);
    cowlRing.position.set(0, 1.38, 3.16);
    const cowlIntake = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.16, 0.08)), wheelWellMat);
    cowlIntake.position.set(0, 1.21, 3.31);
    const cowlIntakeLip = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.03, 0.09)), chromeMat);
    cowlIntakeLip.position.set(0, 1.13, 3.31);
    this.chassisGroup.add(cowlRing, cowlIntake, cowlIntakeLip);

    // Twin Chrome Boxer Exhaust Pipes tucked beneath engine cowling
    const exhaustPipeGeo = track(new THREE.CylinderGeometry(0.045, 0.052, 0.56, 10));
    exhaustPipeGeo.rotateX(Math.PI / 2 + 0.18);
    for (const side of [-1, 1]) {
      const ex = new THREE.Mesh(exhaustPipeGeo, chromeMat);
      ex.position.set(side * 0.26, 0.94, 2.34);
      ex.rotation.y = side * 0.12;
      this.chassisGroup.add(ex);
    }

    // Flush Nose Landing Lamp beneath Engine Cowling
    const landingLampHousing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 12)), chromeMat);
    landingLampHousing.rotation.x = Math.PI / 2 + 0.16;
    landingLampHousing.position.set(0, 1.04, 3.22);
    const landingLampLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 12)), this.headlightMat);
    landingLampLens.rotation.x = Math.PI / 2 + 0.16;
    landingLampLens.position.set(0, 1.03, 3.29);
    this.chassisGroup.add(landingLampHousing, landingLampLens);

    // === 2. HIGH-WING MONOPLANE (9.6m WINGSPAN) WITH NEON PINK/CYAN WINGTIP STRIPES ===
    const wingY = 2.13;
    const wingZ = 0.28;
    const mainWing = new THREE.Mesh(track(createSkimmerWingGeometry()), paintMat);
    mainWing.position.set(0, wingY, wingZ);
    mainWing.castShadow = true;
    mainWing.receiveShadow = true;
    this.chassisGroup.add(mainWing);

    // Rounded Wingtip Fairings bringing total wingspan to 9.6m (x = -4.80..+4.80)
    const tipCapGeo = track(new THREE.SphereGeometry(0.24, 12, 10));
    tipCapGeo.scale(0.86, 0.34, 2.75);
    const wingPinkBandGeo = track(new THREE.BoxGeometry(0.28, 0.175, 1.38));
    const wingCyanBandGeo = track(new THREE.BoxGeometry(0.16, 0.178, 1.38));
    const flapTrimGeo = track(new THREE.BoxGeometry(3.4, 0.032, 0.12));

    for (const side of [-1, 1]) {
      const tipCap = new THREE.Mesh(tipCapGeo, coralMat);
      tipCap.position.set(side * 4.62, wingY + 0.04, wingZ);
      const wPink = new THREE.Mesh(wingPinkBandGeo, pinkStripeMat);
      wPink.position.set(side * 4.28, wingY + 0.06, wingZ);
      const wCyan = new THREE.Mesh(wingCyanBandGeo, cyanStripeMat);
      wCyan.position.set(side * 4.02, wingY + 0.06, wingZ);
      const flapTrim = new THREE.Mesh(flapTrimGeo, darkTrimMat);
      flapTrim.position.set(side * 2.45, wingY + 0.025, wingZ - 0.66);

      // Wingtip Red (Port) / Green (Starboard) Navigation Light
      const navBulb = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.055, 8, 8)),
        side < 0 ? navRedMat : navGreenMat
      );
      navBulb.position.set(side * 4.80, wingY + 0.04, wingZ + 0.25);

      // Angled High-Wing Lift Struts connecting Cabin Sill to Mid-Wing Underside
      addStrut(
        new THREE.Vector3(side * 0.66, 1.02, 0.56),
        new THREE.Vector3(side * 2.38, wingY, wingZ + 0.22),
        0.034,
        strutSteelMat
      );
      addStrut(
        new THREE.Vector3(side * 0.66, 1.02, 0.02),
        new THREE.Vector3(side * 2.38, wingY, wingZ - 0.24),
        0.030,
        strutSteelMat
      );

      this.chassisGroup.add(tipCap, wPink, wCyan, flapTrim, navBulb);
    }

    // === 3. TWIN WHITE/CORAL PONTOON FLOATS CONNECTED BY ANGLED STRUTS ===
    const pontoonGeo = track(createSkimmerPontoonGeometry());
    const pontoonDeckGeo = track(new THREE.BoxGeometry(0.28, 0.035, 3.32));
    const waterRudderGeo = track(new THREE.BoxGeometry(0.028, 0.24, 0.16));

    for (const side of [-1, 1]) {
      const px = side * 1.04;
      const pontoon = new THREE.Mesh(pontoonGeo, paintMat);
      pontoon.position.set(px, 0, 0);
      pontoon.castShadow = true;
      pontoon.receiveShadow = true;

      const deckCoral = new THREE.Mesh(pontoonDeckGeo, coralMat);
      deckCoral.position.set(px, 0.465, 0.22);

      const waterRudder = new THREE.Mesh(waterRudderGeo, chromeMat);
      waterRudder.position.set(px, 0.22, -1.72);

      this.chassisGroup.add(pontoon, deckCoral, waterRudder);

      // Angled Float Struts from Pontoon Deck up to Fuselage Lower Belly + Diagonal Bracing
      addStrut(
        new THREE.Vector3(px, 0.44, 1.06),
        new THREE.Vector3(side * 0.54, 0.96, 1.06),
        0.036,
        strutSteelMat
      );
      addStrut(
        new THREE.Vector3(px, 0.44, -0.62),
        new THREE.Vector3(side * 0.54, 0.96, -0.62),
        0.036,
        strutSteelMat
      );
      addStrut(
        new THREE.Vector3(px, 0.44, -0.62),
        new THREE.Vector3(side * 0.54, 0.96, 1.06),
        0.022,
        alloyMat
      );
      addStrut(
        new THREE.Vector3(px, 0.44, 1.06),
        new THREE.Vector3(side * 0.54, 0.96, -0.62),
        0.022,
        alloyMat
      );
    }
    // Horizontal Spreader Crossbars tying the twin pontoons rigidly together
    addStrut(new THREE.Vector3(-1.04, 0.45, 1.06), new THREE.Vector3(1.04, 0.45, 1.06), 0.032, strutSteelMat);
    addStrut(new THREE.Vector3(-1.04, 0.45, -0.62), new THREE.Vector3(1.04, 0.45, -0.62), 0.032, strutSteelMat);

    // === 4. TAIL VERTICAL FIN + HORIZONTAL ELEVATOR STABILIZER ===
    const tailFin = new THREE.Mesh(track(createSkimmerTailFinGeometry()), paintMat);
    tailFin.castShadow = true;
    const finCoralCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.10, 0.14, 0.54)), coralMat);
    finCoralCap.position.set(0, 2.60, -3.08);
    const finStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.102, 0.10, 0.52)), cyanStripeMat);
    finStripe.position.set(0, 2.44, -3.04);
    const topStrobe = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 8, 8)), navRedMat);
    topStrobe.position.set(0, 2.71, -3.14);

    // Horizontal Elevator Stabilizer
    const hStab = new THREE.Mesh(track(new THREE.BoxGeometry(2.96, 0.075, 0.66)), paintMat);
    hStab.position.set(0, 1.56, -2.96);
    hStab.castShadow = true;
    const hStabTipGeo = track(new THREE.BoxGeometry(0.24, 0.082, 0.67));
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(hStabTipGeo, pinkStripeMat);
      tip.position.set(side * 1.38, 1.56, -2.96);
      this.chassisGroup.add(tip);
    }
    const tailStrobe = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 8, 8)), strobeWhiteMat);
    tailStrobe.position.set(0, 1.58, -3.38);

    this.chassisGroup.add(tailFin, finCoralCap, finStripe, topStrobe, hStab, tailStrobe);

    // === 5. COCKPIT CANOPY GLASS, INSTRUMENT PANEL & SEATED NIGHT COURIER ===
    const cockpitFloor = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.06, 1.72)), dashMat);
    cockpitFloor.position.set(0, 1.00, 0.54);
    const avionicsPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.06, 0.34, 0.42)), dashMat);
    avionicsPanel.position.set(0, 1.36, 1.24);
    const gaugeStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.14, 0.04)), gaugeMat);
    gaugeStrip.position.set(0, 1.42, 1.02);

    // Dual Seaplane Seats
    for (const sx of [-0.30, 0.30]) {
      const sBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.40, 0.09, 0.42)), leatherMat);
      sBase.position.set(sx, 1.08, 0.42);
      const sBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.44, 0.09)), leatherMat);
      sBack.position.set(sx, 1.32, 0.22);
      sBack.rotation.x = -0.14;
      this.chassisGroup.add(sBase, sBack);
    }

    // Pilot Control Yoke (rotates with steering!)
    const yokeStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8)), darkTrimMat);
    yokeStem.rotation.x = Math.PI / 2;
    yokeStem.position.set(-0.30, 1.35, 0.90);
    this.steeringWheelPivot = new THREE.Group();
    this.steeringWheelPivot.position.set(-0.30, 1.35, 0.78);
    const yokeCross = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.036, 0.03)), darkTrimMat);
    const yokeGripGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8));
    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(yokeGripGeo, darkTrimMat);
      grip.position.set(side * 0.125, 0.04, 0);
      this.steeringWheelPivot.add(grip);
    }
    this.steeringWheelPivot.add(yokeCross);
    this.chassisGroup.add(cockpitFloor, avionicsPanel, gaugeStrip, yokeStem, this.steeringWheelPivot);

    // Seated Night Courier Pilot (left seat x = -0.30)
    this.seatedDriver = new THREE.Group();
    const pilotX = -0.30;
    const courierTex = track(createOutfitFabricTexture('#2b2f3a', '#ffb020', true));
    const courierMat = track(
      new THREE.MeshStandardMaterial({ map: courierTex, roughness: 0.56, metalness: 0.04 })
    );
    const pilotSkinMat = track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.54 }));
    const pilotHairMat = track(new THREE.MeshStandardMaterial({ color: '#1b1411', roughness: 0.54, metalness: 0.08 }));
    const pilotGoldMat = track(new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.18 }));

    const pilotTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.155, 0.135, 0.34, 12)), courierMat);
    pilotTorso.scale.set(1.12, 1.0, 0.72);
    pilotTorso.position.set(pilotX, 1.29, 0.40);
    const pilotShoulders = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.088, 0.23, 6, 10)), courierMat);
    pilotShoulders.rotation.z = Math.PI / 2;
    pilotShoulders.position.set(pilotX, 1.43, 0.40);
    const pilotChestV = new THREE.Mesh(track(new THREE.ConeGeometry(0.06, 0.12, 8)), pilotSkinMat);
    pilotChestV.rotation.x = Math.PI;
    pilotChestV.scale.set(1.0, 1.0, 0.45);
    pilotChestV.position.set(pilotX, 1.43, 0.50);
    const pilotChain = new THREE.Mesh(track(new THREE.TorusGeometry(0.056, 0.008, 6, 14, Math.PI)), pilotGoldMat);
    pilotChain.rotation.z = Math.PI;
    pilotChain.position.set(pilotX, 1.47, 0.51);
    const pilotNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.062, 0.09, 10)), pilotSkinMat);
    pilotNeck.position.set(pilotX, 1.51, 0.41);

    this.driverHeadGroup = new THREE.Group();
    this.driverHeadGroup.position.set(pilotX, 1.61, 0.42);
    const pHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 12, 10)), pilotSkinMat);
    pHead.scale.set(0.92, 1.05, 0.98);
    const pHairCrown = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 12, 10)), pilotHairMat);
    pHairCrown.scale.set(0.96, 0.76, 1.08);
    pHairCrown.position.set(0, 0.058, -0.015);
    const pShades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.19, 0.044, 0.022)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.94, roughness: 0.08 }))
    );
    pShades.position.set(0, 0.01, 0.114);
    const headsetBand = new THREE.Mesh(track(new THREE.TorusGeometry(0.132, 0.012, 6, 16, Math.PI)), darkTrimMat);
    headsetBand.position.set(0, 0.02, 0);
    const earCupGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 0.026, 10));
    earCupGeo.rotateZ(Math.PI / 2);
    const cupL = new THREE.Mesh(earCupGeo, darkTrimMat);
    cupL.position.set(-0.126, 0, 0);
    const cupR = new THREE.Mesh(earCupGeo, darkTrimMat);
    cupR.position.set(0.126, 0, 0);
    this.driverHeadGroup.add(pHead, pHairCrown, pShades, headsetBand, cupL, cupR);

    this.driverArmsGroup = new THREE.Group();
    this.driverArmsGroup.position.set(pilotX, 1.37, 0.72);
    const pArmGeo = track(new THREE.CapsuleGeometry(0.036, 0.24, 4, 8));
    pArmGeo.rotateX(Math.PI / 2 - 0.14);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(pArmGeo, pilotSkinMat);
      arm.position.set(side * 0.12, -0.02, -0.15);
      arm.rotation.y = side * -0.18;
      this.driverArmsGroup.add(arm);
    }

    this.seatedDriver.add(
      pilotTorso,
      pilotShoulders,
      pilotChestV,
      pilotChain,
      pilotNeck,
      this.driverHeadGroup,
      this.driverArmsGroup
    );
    this.seatedDriver.visible = false;
    this.chassisGroup.add(this.seatedDriver);

    // Tinted Panoramic Front Windshield & Side Cabin Windows + Mullions
    const frontWindshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.72, 0.045)), canopyGlassMat);
    frontWindshield.position.set(0, 1.79, 1.34);
    frontWindshield.rotation.x = -0.88;
    const centerMullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.74, 0.055)), darkTrimMat);
    centerMullion.position.set(0, 1.79, 1.35);
    centerMullion.rotation.x = -0.88;

    const sideWindowGeo = track(new THREE.BoxGeometry(0.035, 0.62, 1.48));
    const aPillarGeo = track(new THREE.BoxGeometry(0.055, 0.74, 0.06));
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(sideWindowGeo, canopyGlassMat);
      win.position.set(side * 0.64, 1.66, 0.34);
      win.rotation.z = side * 0.10;
      const pillar = new THREE.Mesh(aPillarGeo, paintMat);
      pillar.position.set(side * 0.59, 1.78, 1.34);
      pillar.rotation.x = -0.88;
      this.chassisGroup.add(win, pillar);
    }
    this.chassisGroup.add(frontWindshield, centerMullion);

    // === 6. SPINNING 2-BLADE PROPELLER GROUP (`this.propellerGroup`) AT NOSE z = +3.45 ===
    this.propellerGroup = new THREE.Group();
    this.propellerGroup.position.set(0, 1.38, 3.45);

    // Sculpted Parabolic Propeller Spinner (LatheGeometry rotated to +Z forward)
    const spinnerPts = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(0.145, 0.0),
      new THREE.Vector2(0.125, 0.10),
      new THREE.Vector2(0.075, 0.21),
      new THREE.Vector2(0.002, 0.28),
    ];
    const spinnerGeo = track(new THREE.LatheGeometry(spinnerPts, 16));
    spinnerGeo.rotateX(Math.PI / 2);
    const spinnerMesh = new THREE.Mesh(spinnerGeo, coralMat);
    spinnerMesh.position.z = -0.06;
    const hubRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.148, 0.148, 0.05, 16)), chromeMat);
    hubRing.rotation.x = Math.PI / 2;
    hubRing.position.z = -0.08;

    const pBladeGeo = track(new THREE.BoxGeometry(0.135, 0.78, 0.026));
    const pTipGeo = track(new THREE.BoxGeometry(0.138, 0.16, 0.028));
    for (const dir of [-1, 1]) {
      const blade = new THREE.Mesh(pBladeGeo, bladeMat);
      blade.position.set(0, dir * 0.46, -0.03);
      blade.rotation.y = dir * 0.24;
      const tip = new THREE.Mesh(pTipGeo, bladeTipMat);
      tip.position.set(0, dir * 0.88, -0.03);
      tip.rotation.y = dir * 0.24;
      this.propellerGroup.add(blade, tip);
    }

    // Translucent Spinning Prop-Blur Disc (fades in smoothly during engine run / flight!)
    this.propBlurMat = track(
      new THREE.MeshBasicMaterial({
        color: '#e2e8f0',
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const propBlurDisc = new THREE.Mesh(track(new THREE.CircleGeometry(0.95, 28)), this.propBlurMat);
    propBlurDisc.position.z = -0.035;

    this.propellerGroup.add(spinnerMesh, hubRing, propBlurDisc);
    this.chassisGroup.add(this.propellerGroup);

    // === 7. NITRO PLUMES, SHADOW & LANDING LIGHT (underglowPlane = null, ZERO ConeGeometry!) ===
    const nitroOuterGeo = track(new THREE.CylinderGeometry(0.01, 0.08, 0.72, 8));
    nitroOuterGeo.rotateX(Math.PI / 2);
    const nitroMat = track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.nitroFlames = new THREE.Group();
    for (const side of [-1, 1]) {
      const flame = new THREE.Mesh(nitroOuterGeo, nitroMat);
      flame.position.set(side * 0.27, 0.90, 1.88);
      this.nitroFlames.add(flame);
    }
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    const shadowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(3.4, 7.2)), contactShadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.02, 0.1);
    this.contactShadow = shadowPlane;
    this.group.add(shadowPlane);

    this.underglowPlane = null;

    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fff9db',
        map: getHeadlightBeamTexture(),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const headFlareGeo = track(new THREE.PlaneGeometry(0.44, 0.32));
    const headFlareMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fff9d6',
        map: getRadialGlowTexture(),
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        depthWrite: false,
      })
    );

    this.headlightBeams = new THREE.Group();
    const landingPool = new THREE.Mesh(track(new THREE.PlaneGeometry(2.8, 8.6)), beamMat);
    landingPool.rotation.x = -Math.PI / 2;
    landingPool.position.set(0, 0.068, 7.6);
    const lensFlare = new THREE.Mesh(headFlareGeo, headFlareMat);
    lensFlare.position.set(0, 1.03, 3.33);
    this.headlightBeams.add(landingPool, lensFlare);
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);
  }

  // Shared helper for seated Night Courier driver + interior cockpit on new custom cars
  _addNewCarInteriorAndDriver({
    track,
    darkTrimMat,
    chromeMat,
    mirrorGlassMat,
    leatherMat,
    dashMat,
    gaugeMat,
    seatY = 0.65,
    seatZ = -0.20,
    dashY = 0.91,
    dashZ = 0.56,
    driverX = -0.42,
    driverYOffset = 0.0,
    rvY = 1.22,
    rvZ = 0.30,
    isSUV = false,
  }) {
    const interior = new THREE.Group();
    const tub = new THREE.Mesh(track(new THREE.BoxGeometry(1.54, 0.22, 1.48)), dashMat);
    tub.position.set(0, seatY + 0.08, seatZ + 0.14);

    const dashboard = new THREE.Mesh(track(createSculptedDashGeometry(1.5)), dashMat);
    dashboard.position.set(0, dashY, dashZ);
    const dashBinnacle = new THREE.Mesh(track(createSculptedDashGeometry(0.54)), dashMat);
    dashBinnacle.scale.set(1.0, 1.32, 0.92);
    dashBinnacle.position.set(driverX, dashY + 0.05, dashZ - 0.03);
    const gaugeCluster = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.08, 0.04)), gaugeMat);
    gaugeCluster.position.set(driverX, dashY + 0.04, dashZ - 0.19);

    const steerCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.036, 0.24, 10)), darkTrimMat);
    steerCol.rotation.x = Math.PI / 2 - 0.32;
    steerCol.position.set(driverX, dashY + 0.02, dashZ - 0.22);

    const steerRadius = isSUV ? 0.155 : 0.142;
    this.steeringWheelPivot = new THREE.Group();
    this.steeringWheelPivot.position.set(driverX, dashY + 0.06, dashZ - 0.34);
    this.steeringWheelPivot.rotation.order = 'XYZ';
    this.steeringWheelPivot.rotation.x = -0.32;

    const steerRim = new THREE.Mesh(track(new THREE.TorusGeometry(steerRadius, 0.018, 10, 22)), darkTrimMat);
    const steerHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.048, 0.034, 12)), darkTrimMat);
    steerHub.rotation.x = Math.PI / 2;
    const steerCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 0.038, 10)), chromeMat);
    steerCap.rotation.x = Math.PI / 2;
    steerCap.position.z = -0.004;
    const spokeH = new THREE.Mesh(track(new THREE.BoxGeometry(steerRadius * 1.88, 0.022, 0.014)), chromeMat);
    spokeH.position.set(0, -0.008, 0.004);
    const spokeV = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, steerRadius * 0.92, 0.014)), chromeMat);
    spokeV.position.set(0, -steerRadius * 0.48, 0.004);
    this.steeringWheelPivot.add(steerRim, steerHub, steerCap, spokeH, spokeV);

    const rvGroup = new THREE.Group();
    rvGroup.position.set(0, rvY, rvZ);
    const rvStalk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.01, 0.068, 6)), darkTrimMat);
    rvStalk.position.set(0, 0.032, 0.015);
    rvStalk.rotation.x = 0.25;
    const rvBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.21, 0.054, 0.024)), darkTrimMat);
    rvBody.rotation.y = -0.14;
    const rvGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.194, 0.042)), mirrorGlassMat);
    rvGlass.rotation.y = Math.PI - 0.14;
    rvGlass.position.set(-0.002, 0, -0.013);
    rvGroup.add(rvStalk, rvBody, rvGlass);

    const consoleBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.14, 1.02)), dashMat);
    consoleBox.position.set(0, seatY + 0.18, seatZ + 0.24);
    const shifter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.15, 6)), chromeMat);
    shifter.position.set(0, seatY + 0.29, seatZ + 0.38);
    const shiftKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.026, 8, 8)), chromeMat);
    shiftKnob.position.set(0, seatY + 0.37, seatZ + 0.38);

    const bucketSeatGeo = track(createSportBucketSeatGeometry(0.44));
    const bolsterGeo = track(new THREE.CapsuleGeometry(0.045, 0.30, 4, 8));
    bolsterGeo.rotateX(Math.PI / 2 - 0.22);
    for (const sx of [-0.44, 0.44]) {
      const sg = new THREE.Group();
      sg.position.set(sx, seatY, seatZ);
      const body = new THREE.Mesh(bucketSeatGeo, leatherMat);
      const bL = new THREE.Mesh(bolsterGeo, leatherMat);
      bL.position.set(-0.20, 0.22, -0.06);
      const bR = new THREE.Mesh(bolsterGeo, leatherMat);
      bR.position.set(0.20, 0.22, -0.06);
      sg.add(body, bL, bR);
      interior.add(sg);
    }
    if (isSUV) {
      const rearBench = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.34, 0.44)), leatherMat);
      rearBench.position.set(0, seatY + 0.16, seatZ - 0.78);
      interior.add(rearBench);
    }

    interior.add(
      tub,
      dashboard,
      dashBinnacle,
      gaugeCluster,
      steerCol,
      this.steeringWheelPivot,
      rvGroup,
      consoleBox,
      shifter,
      shiftKnob
    );
    this.chassisGroup.add(interior);

    // Seated Night Courier driver aligned to steering wheel
    this.seatedDriver = new THREE.Group();
    const courierTex = track(createOutfitFabricTexture('#2b2f3a', '#ffb020', true));
    const courierMat = track(
      new THREE.MeshStandardMaterial({ map: courierTex, roughness: 0.56, metalness: 0.04 })
    );
    const driverSkinMat = track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.54 }));
    const driverHairMat = track(new THREE.MeshStandardMaterial({ color: '#1b1411', roughness: 0.54, metalness: 0.08 }));
    const driverGoldMat = track(new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.18 }));

    const driverTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.165, 0.145, 0.28, 12)), courierMat);
    driverTorso.scale.set(1.18, 1.0, 0.72);
    driverTorso.position.set(driverX, 0.87 + driverYOffset, seatZ);
    const driverShoulders = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.095, 0.25, 6, 10)), courierMat);
    driverShoulders.rotation.z = Math.PI / 2;
    driverShoulders.position.set(driverX, 0.98 + driverYOffset, seatZ);
    const driverChestV = new THREE.Mesh(track(new THREE.ConeGeometry(0.068, 0.14, 8)), driverSkinMat);
    driverChestV.rotation.x = Math.PI;
    driverChestV.scale.set(1.0, 1.0, 0.45);
    driverChestV.position.set(driverX, 0.98 + driverYOffset, seatZ + 0.105);
    const driverChain = new THREE.Mesh(track(new THREE.TorusGeometry(0.062, 0.008, 6, 14, Math.PI)), driverGoldMat);
    driverChain.rotation.z = Math.PI;
    driverChain.position.set(driverX, 1.02 + driverYOffset, seatZ + 0.115);

    this.driverArmsGroup = new THREE.Group();
    this.driverArmsGroup.position.set(driverX, dashY + 0.06, dashZ - 0.34);
    const sleeveGeo = track(new THREE.CapsuleGeometry(0.048, 0.14, 4, 8));
    sleeveGeo.rotateX(Math.PI / 2 - 0.12);
    const forearmGeo = track(new THREE.CapsuleGeometry(0.036, 0.22, 4, 8));
    forearmGeo.rotateX(Math.PI / 2 - 0.04);
    const handGeo = track(new THREE.SphereGeometry(0.036, 8, 8));
    const gripX = isSUV ? 0.145 : 0.132;
    for (const side of [-1, 1]) {
      const sleeve = new THREE.Mesh(sleeveGeo, courierMat);
      sleeve.position.set(side * 0.175, -0.02, -0.30);
      sleeve.rotation.y = -side * 0.16;
      const forearm = new THREE.Mesh(forearmGeo, driverSkinMat);
      forearm.position.set(side * (gripX + 0.02), 0.01, -0.14);
      forearm.rotation.y = -side * 0.18;
      const hand = new THREE.Mesh(handGeo, driverSkinMat);
      hand.scale.set(0.95, 0.88, 1.15);
      hand.position.set(side * gripX, 0.02, -0.01);
      this.driverArmsGroup.add(sleeve, forearm, hand);
    }

    const driverNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.068, 0.10, 10)), driverSkinMat);
    driverNeck.position.set(driverX, 1.05 + driverYOffset, seatZ + 0.01);
    this.driverHeadGroup = new THREE.Group();
    this.driverHeadGroup.position.set(driverX, 1.155 + driverYOffset, seatZ + 0.015);
    const dHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 12, 10)), driverSkinMat);
    dHead.scale.set(0.92, 1.05, 0.98);
    const dHairCrown = new THREE.Mesh(track(new THREE.SphereGeometry(0.136, 12, 10)), driverHairMat);
    dHairCrown.scale.set(0.96, 0.76, 1.08);
    dHairCrown.position.set(0, 0.062, -0.016);
    const dHairWave = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.044, 0.12, 5, 8)), driverHairMat);
    dHairWave.rotation.set(0.14, 0.15, Math.PI / 2 + 0.08);
    dHairWave.position.set(0.01, 0.105, 0.055);
    const dShades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.195, 0.046, 0.022)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.94, roughness: 0.08 }))
    );
    dShades.position.set(0, 0.01, 0.118);
    const dBrowBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.20, 0.009, 0.024)), chromeMat);
    dBrowBar.position.set(0, 0.034, 0.122);
    this.driverHeadGroup.add(dHead, dHairCrown, dHairWave, dShades, dBrowBar);

    this.seatedDriver.add(
      driverTorso,
      driverShoulders,
      driverChestV,
      driverChain,
      driverNeck,
      this.driverArmsGroup,
      this.driverHeadGroup
    );
    this.seatedDriver.visible = false;
    this.chassisGroup.add(this.seatedDriver);
  }




  // ===========================================================================
  // 4. FORT CALDER KESTREL MILITARY ATTACK HELICOPTER ('hunter')
  // ===========================================================================
  _buildHunterGunship({
    track,
    paintMat,
    darkTrimMat,
    wheelWellMat,
    chromeMat,
    alloyMat,
    leatherMat,
    dashMat,
    gaugeMat,
    amberMat,
    contactShadowMat,
  }) {
    this.steeringWheelPivot = null;

    const gunmetalMat = track(
      new THREE.MeshStandardMaterial({ color: '#1f2421', roughness: 0.48, metalness: 0.62 })
    );
    const canopyGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0a161c',
        roughness: 0.08,
        metalness: 0.36,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      })
    );
    const bladeMat = track(
      new THREE.MeshStandardMaterial({ color: '#171b18', roughness: 0.52, metalness: 0.36 })
    );
    const bladeTipMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.36, metalness: 0.14 })
    );
    const missileBodyMat = track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.32, metalness: 0.25 })
    );
    const navRedMat = track(
      new THREE.MeshStandardMaterial({ color: '#ff1a3c', emissive: '#ff1a3c', emissiveIntensity: 2.3 })
    );
    const navGreenMat = track(
      new THREE.MeshStandardMaterial({ color: '#10ff6a', emissive: '#10ff6a', emissiveIntensity: 2.3 })
    );

    // 1. Armored Gunship Fuselage + Side Avionics Cheek Sponsons + Twin Engine Nacelles
    const fuselage = new THREE.Mesh(track(createHunterFuselageGeometry()), paintMat);
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    this.chassisGroup.add(fuselage);

    for (const side of [-1, 1]) {
      const sponson = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.38, 2.35)), paintMat);
      sponson.position.set(side * 0.64, 1.04, 0.35);
      // Twin High-Mounted Turboshaft Engine Nacelles
      const nacelle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.23, 0.25, 1.85, 12)), paintMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 0.58, 1.84, -0.58);
      const intake = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10)), wheelWellMat);
      intake.rotation.x = Math.PI / 2;
      intake.position.set(side * 0.58, 1.84, 0.36);
      // Upturned IR-suppressor exhaust shroud
      const exhaust = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.16, 0.52, 10)), gunmetalMat);
      exhaust.rotation.x = Math.PI / 2 - 0.35;
      exhaust.position.set(side * 0.58, 1.92, -1.62);
      this.chassisGroup.add(sponson, nacelle, intake, exhaust);
    }

    // 2. Stepped Armored Tandem Cockpit Canopy + Seated Night Courier Pilot
    const canopy = new THREE.Mesh(track(createHunterCanopyGeometry()), canopyGlassMat);
    this.chassisGroup.add(canopy);
    for (const frameZ of [1.96, 1.08, 0.68, -0.44]) {
      const strut = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.045, 0.055)), gunmetalMat);
      strut.position.set(0, frameZ > 1.2 ? 1.46 : 1.88, frameZ);
      this.chassisGroup.add(strut);
    }

    // Tandem Gunner & Pilot Seats + Avionics
    for (const [sy, sz] of [
      [1.30, 1.48],
      [1.48, 0.32],
    ]) {
      const sBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.09, 0.42)), leatherMat);
      sBase.position.set(0, sy, sz);
      const sBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.40, 0.44, 0.09)), leatherMat);
      sBack.position.set(0, sy + 0.24, sz - 0.20);
      this.chassisGroup.add(sBase, sBack);
    }
    const hudPanel = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.16, 0.04)), gaugeMat);
    hudPanel.position.set(0, 1.66, 0.82);
    this.chassisGroup.add(hudPanel);

    // Seated Night Courier in elevated rear pilot seat
    this.seatedDriver = new THREE.Group();
    const courierTex = track(createOutfitFabricTexture('#2b2f3a', '#ffb020', true));
    const courierMat = track(
      new THREE.MeshStandardMaterial({ map: courierTex, roughness: 0.56, metalness: 0.04 })
    );
    const pSkinMat = track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.54 }));
    const pHairMat = track(new THREE.MeshStandardMaterial({ color: '#1b1411', roughness: 0.54, metalness: 0.08 }));
    const pTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.155, 0.135, 0.32, 12)), courierMat);
    pTorso.position.set(0, 1.68, 0.30);
    this.driverHeadGroup = new THREE.Group();
    this.driverHeadGroup.position.set(0, 1.94, 0.32);
    const pHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 12, 10)), pSkinMat);
    const pHair = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 12, 10)), pHairMat);
    pHair.scale.set(0.96, 0.75, 1.08);
    pHair.position.set(0, 0.06, -0.015);
    const pShades = new THREE.Mesh(track(new THREE.BoxGeometry(0.19, 0.044, 0.02)), darkTrimMat);
    pShades.position.set(0, 0.01, 0.114);
    this.driverHeadGroup.add(pHead, pHair, pShades);
    this.driverArmsGroup = new THREE.Group();
    this.driverArmsGroup.position.set(0, 1.72, 0.62);
    const armGeo = track(new THREE.CapsuleGeometry(0.036, 0.24, 4, 8));
    armGeo.rotateX(Math.PI / 2 - 0.16);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, pSkinMat);
      arm.position.set(side * 0.14, -0.04, -0.15);
      this.driverArmsGroup.add(arm);
    }
    this.seatedDriver.add(pTorso, this.driverHeadGroup, this.driverArmsGroup);
    this.seatedDriver.visible = false;
    this.chassisGroup.add(this.seatedDriver);

    // 3. Stub Wings with Twin Rocket Pods + 4 Mounted Tactical Missiles
    for (const side of [-1, 1]) {
      const stubWing = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.12, 0.68)), paintMat);
      stubWing.position.set(side * 1.28, 1.24, 0.18);
      stubWing.rotation.z = side * -0.06;
      stubWing.castShadow = true;

      // Inner pylon: 19-tube Hydra Rocket Pod
      const pylonIn = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.24, 0.42)), gunmetalMat);
      pylonIn.position.set(side * 1.12, 1.08, 0.18);
      const rocketPod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.19, 1.18, 14)), gunmetalMat);
      rocketPod.rotation.x = Math.PI / 2;
      rocketPod.position.set(side * 1.12, 0.94, 0.24);
      const podFace = new THREE.Mesh(track(new THREE.CylinderGeometry(0.175, 0.175, 0.04, 14)), wheelWellMat);
      podFace.rotation.x = Math.PI / 2;
      podFace.position.set(side * 1.12, 0.94, 0.84);

      // Outer pylon: Dual Rail-Mounted Tactical Missiles
      const pylonOut = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.24, 0.44)), gunmetalMat);
      pylonOut.position.set(side * 1.72, 1.06, 0.18);
      const railBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.045, 0.48)), gunmetalMat);
      railBar.position.set(side * 1.72, 0.94, 0.18);
      for (const mx of [-0.11, 0.11]) {
        const mBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.052, 1.26, 10)), missileBodyMat);
        mBody.rotation.x = Math.PI / 2;
        mBody.position.set(side * 1.72 + mx, 0.87, 0.28);
        const mHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.052, 10, 8)), wheelWellMat);
        mHead.position.set(side * 1.72 + mx, 0.87, 0.91);
        const mBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.054, 0.054, 0.09, 10)), amberMat);
        mBand.rotation.x = Math.PI / 2;
        mBand.position.set(side * 1.72 + mx, 0.87, 0.72);
        this.chassisGroup.add(mBody, mHead, mBand);
      }

      const navBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 8, 8)), side < 0 ? navRedMat : navGreenMat);
      navBulb.position.set(side * 2.04, 1.20, 0.34);

      this.chassisGroup.add(stubWing, pylonIn, rocketPod, podFace, pylonOut, railBar, navBulb);
    }

    // 4. Nose FLIR Sensor Turret + Chin-Mounted Rotating 30mm Chain Gun (`this.turretPivot`)
    const flirTurret = new THREE.Mesh(track(new THREE.CylinderGeometry(0.20, 0.22, 0.28, 12)), gunmetalMat);
    flirTurret.position.set(0, 1.06, 2.74);
    const flirOptic = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 12)), gaugeMat);
    flirOptic.rotation.x = Math.PI / 2;
    flirOptic.position.set(0, 1.06, 2.94);
    this.chassisGroup.add(flirTurret, flirOptic);

    this.turretPivot = new THREE.Group();
    this.turretPivot.position.set(0, 0.68, 1.72);
    const gunCradle = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.18, 0.36)), gunmetalMat);
    const gunShroud = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.07, 0.42, 10)), darkTrimMat);
    gunShroud.rotation.x = Math.PI / 2;
    gunShroud.position.set(0, -0.02, 0.28);
    const gunBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.032, 0.92, 10)), gunmetalMat);
    gunBarrel.rotation.x = Math.PI / 2;
    gunBarrel.position.set(0, -0.02, 0.72);
    const muzzleBrake = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.042, 0.10, 10)), darkTrimMat);
    muzzleBrake.rotation.x = Math.PI / 2;
    muzzleBrake.position.set(0, -0.02, 1.18);
    this.turretPivot.add(gunCradle, gunShroud, gunBarrel, muzzleBrake);
    this.chassisGroup.add(this.turretPivot);

    // 5. Tall Armored Tail Boom + High T-Stabilizer + Spinning 4-Blade Tail Rotor
    const tailBoom = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.44, 3.85)), paintMat);
    tailBoom.position.set(0, 1.54, -3.72);
    tailBoom.castShadow = true;
    const tailFin = new THREE.Mesh(track(createHunterTailFinGeometry()), paintMat);
    tailFin.castShadow = true;
    // High T-Stabilizer Horizontal Tailplane near top of vertical fin
    const tStab = new THREE.Mesh(track(new THREE.BoxGeometry(2.14, 0.085, 0.46)), paintMat);
    tStab.position.set(0, 2.66, -5.66);
    tStab.castShadow = true;

    const tailGearbox = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 12)), gunmetalMat);
    tailGearbox.rotation.z = Math.PI / 2;
    tailGearbox.position.set(-0.10, 2.38, -5.58);

    this.tailRotor = new THREE.Group();
    this.tailRotor.position.set(-0.24, 2.38, -5.58);
    const tHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 10)), gunmetalMat);
    tHub.rotation.z = Math.PI / 2;
    const tBladeGeo = track(new THREE.BoxGeometry(0.024, 0.96, 0.09));
    for (const rotX of [0, Math.PI / 2]) {
      const tb = new THREE.Mesh(tBladeGeo, bladeMat);
      tb.rotation.x = rotX;
      this.tailRotor.add(tb);
    }
    this.tailRotor.add(tHub);
    this.chassisGroup.add(tailBoom, tailFin, tStab, tailGearbox, this.tailRotor);

    // 6. Heavy 4-Blade Main Rotor (`this.mainRotor`) + Motion-Blur Disc
    const mastZ = -0.10;
    const rotorMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.54, 12)), gunmetalMat);
    rotorMast.position.set(0, 2.32, mastZ);
    this.mainRotor = new THREE.Group();
    this.mainRotor.position.set(0, 2.62, mastZ);
    const mastCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.26, 0.18, 14)), gunmetalMat);
    const mBladeGeo = track(new THREE.BoxGeometry(0.28, 0.036, 4.10));
    const mTipGeo = track(new THREE.BoxGeometry(0.285, 0.038, 0.34));
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = (i * Math.PI) / 2;
      const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 8)), gunmetalMat);
      grip.rotation.x = Math.PI / 2;
      grip.position.set(0, 0, 0.34);
      const blade = new THREE.Mesh(mBladeGeo, bladeMat);
      blade.position.set(0, 0, 2.40);
      blade.rotation.z = 0.06;
      const tip = new THREE.Mesh(mTipGeo, bladeTipMat);
      tip.position.set(0, 0, 4.46);
      tip.rotation.z = 0.06;
      arm.add(grip, blade, tip);
      this.mainRotor.add(arm);
    }
    this.mainRotor.add(mastCap);

    this.rotorBlurMat = track(
      new THREE.MeshBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    const blurDisc = new THREE.Mesh(track(new THREE.CircleGeometry(4.60, 32)), this.rotorBlurMat);
    blurDisc.rotation.x = -Math.PI / 2;
    blurDisc.position.y = -0.01;
    this.mainRotor.add(blurDisc);
    this.chassisGroup.add(rotorMast, this.mainRotor);

    // 7. Armored Trailing-Arm Wheeled Landing Gear grounded at y = 0
    const tireMat = track(new THREE.MeshStandardMaterial({ color: '#171720', roughness: 0.88, metalness: 0.04 }));
    const mainGearTireGeo = track(createTireGeometry(0.28, 0.22));
    const tailGearTireGeo = track(createTireGeometry(0.16, 0.14));
    for (const side of [-1, 1]) {
      const gearArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.055, 0.96, 10)), gunmetalMat);
      gearArm.position.set(side * 0.72, 0.56, 0.82);
      gearArm.rotation.z = side * -0.34;
      gearArm.rotation.x = 0.22;
      const mWheel = new THREE.Mesh(mainGearTireGeo, tireMat);
      mWheel.position.set(side * 0.88, 0.28, 0.94);
      const mHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.14, 0.23, 12)), gunmetalMat);
      mHub.rotation.z = Math.PI / 2;
      mHub.position.copy(mWheel.position);
      this.chassisGroup.add(gearArm, mWheel, mHub);
    }
    const tailGearStrut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.038, 1.32, 8)), gunmetalMat);
    tailGearStrut.position.set(0, 0.80, -4.92);
    tailGearStrut.rotation.x = 0.18;
    const tailWheel = new THREE.Mesh(tailGearTireGeo, tireMat);
    tailWheel.position.set(0, 0.16, -5.04);
    this.chassisGroup.add(tailGearStrut, tailWheel);

    // 8. Searchlight, Nitro Plumes, Ground Shadow & Headlight Beams (ZERO PointLights!)
    const searchHousing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 12)), gunmetalMat);
    searchHousing.rotation.x = Math.PI / 2 + 0.34;
    searchHousing.position.set(0, 0.76, 2.25);
    const searchLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.105, 0.04, 12)), this.headlightMat);
    searchLens.rotation.x = Math.PI / 2 + 0.34;
    searchLens.position.set(0, 0.72, 2.35);
    this.chassisGroup.add(searchHousing, searchLens);

    const outerFlameGeo = track(new THREE.ConeGeometry(0.12, 0.88, 10));
    outerFlameGeo.rotateX(-Math.PI / 2);
    const outerFlameMat = track(
      new THREE.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.nitroFlames = new THREE.Group();
    for (const side of [-1, 1]) {
      const f = new THREE.Mesh(outerFlameGeo, outerFlameMat);
      f.position.set(side * 0.58, 1.98, -2.18);
      this.nitroFlames.add(f);
    }
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    const shadowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(3.6, 7.6)), contactShadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.02, -1.2);
    this.contactShadow = shadowPlane;
    this.group.add(shadowPlane);

    const glowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.8, 5.4)), this.underglowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.03;
    glowPlane.visible = false;
    this.underglowPlane = glowPlane;
    this.group.add(glowPlane);

    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: '#f8fafc',
        map: getHeadlightBeamTexture(),
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const headFlareGeo = track(new THREE.PlaneGeometry(0.42, 0.30));
    const headFlareMat = track(
      new THREE.MeshBasicMaterial({ color: '#f8fafc', map: getRadialGlowTexture(), transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, side: THREE.FrontSide, depthWrite: false })
    );
    this.headlightBeams = new THREE.Group();
    const searchBeam = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 9.4)), beamMat);
    searchBeam.rotation.x = -Math.PI / 2;
    searchBeam.position.set(0, 0.068, 6.75);
    const lensFlare = new THREE.Mesh(headFlareGeo, headFlareMat);
    lensFlare.position.set(0, 0.70, 2.39);
    this.headlightBeams.add(searchBeam, lensFlare);
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);
  }

  // ===========================================================================
  // 5. HALLORAN SOLMAR PUFFIN HIGH-WING RUNWAY PROP PLANE ('dodo')
  // ===========================================================================
  _buildDodoAirplane({
    track,
    paintMat,
    darkTrimMat,
    wheelWellMat,
    chromeMat,
    alloyMat,
    leatherMat,
    dashMat,
    gaugeMat,
    contactShadowMat,
  }) {
    const pinkStripeMat = track(
      new THREE.MeshPhysicalMaterial({ color: '#ff2a85', roughness: 0.16, metalness: 0.30, clearcoat: 1.0, clearcoatRoughness: 0.09 })
    );
    const cyanStripeMat = track(
      new THREE.MeshPhysicalMaterial({ color: '#00f0ff', roughness: 0.16, metalness: 0.30, clearcoat: 1.0, clearcoatRoughness: 0.09 })
    );
    const canopyGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0e253b',
        roughness: 0.04,
        metalness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      })
    );
    const strutSteelMat = track(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.28, metalness: 0.84 })
    );
    const bladeMat = track(new THREE.MeshStandardMaterial({ color: '#181c26', roughness: 0.42, metalness: 0.44 }));
    const bladeTipMat = track(new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.30, metalness: 0.18 }));
    const navRedMat = track(new THREE.MeshStandardMaterial({ color: '#ff1a3c', emissive: '#ff1a3c', emissiveIntensity: 2.3 }));
    const navGreenMat = track(new THREE.MeshStandardMaterial({ color: '#10ff6a', emissive: '#10ff6a', emissiveIntensity: 2.3 }));
    const strobeWhiteMat = track(new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e0f2fe', emissiveIntensity: 2.1 }));

    const unitStrutGeo = track(new THREE.CylinderGeometry(1, 1, 1, 8));
    const upVec = new THREE.Vector3(0, 1, 0);
    const addStrut = (p1, p2, radius, mat) => {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const len = dir.length();
      if (len < 0.001) return;
      const strut = new THREE.Mesh(unitStrutGeo, mat);
      strut.position.copy(p1).addScaledVector(dir, 0.5);
      strut.scale.set(radius, len, radius);
      strut.quaternion.setFromUnitVectors(upVec, dir.normalize());
      this.chassisGroup.add(strut);
    };

    // 1. Sleek Land-Plane Fuselage + Solmar Side Stripes + Cowling
    const fuselage = new THREE.Mesh(track(createDodoFuselageGeometry()), paintMat);
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    this.chassisGroup.add(fuselage);

    const cabinRoof = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.12, 1.50)), paintMat);
    cabinRoof.position.set(0, 1.98, 0.28);
    this.chassisGroup.add(cabinRoof);

    for (const side of [-1, 1]) {
      const pStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.085, 4.35)), pinkStripeMat);
      pStripe.position.set(side * 0.68, 1.12, 0.16);
      pStripe.rotation.y = side * -0.055;
      const cStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.045, 4.15)), cyanStripeMat);
      cStripe.position.set(side * 0.685, 1.03, 0.16);
      cStripe.rotation.y = side * -0.055;
      this.chassisGroup.add(pStripe, cStripe);
    }

    const cowlRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.42, 0.24, 16)), pinkStripeMat);
    cowlRing.rotation.x = Math.PI / 2;
    cowlRing.position.set(0, 1.32, 3.10);
    const cowlIntake = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.14, 0.08)), wheelWellMat);
    cowlIntake.position.set(0, 1.15, 3.24);
    const exhaustPipeGeo = track(new THREE.CylinderGeometry(0.042, 0.048, 0.52, 10));
    exhaustPipeGeo.rotateX(Math.PI / 2 + 0.18);
    for (const side of [-1, 1]) {
      const ex = new THREE.Mesh(exhaustPipeGeo, chromeMat);
      ex.position.set(side * 0.24, 0.86, 2.28);
      ex.rotation.y = side * 0.12;
      this.chassisGroup.add(ex);
    }

    const lampHousing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.10, 0.11, 0.14, 12)), chromeMat);
    lampHousing.rotation.x = Math.PI / 2 + 0.16;
    lampHousing.position.set(0, 0.98, 3.16);
    const lampLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.088, 0.04, 12)), this.headlightMat);
    lampLens.rotation.x = Math.PI / 2 + 0.16;
    lampLens.position.set(0, 0.97, 3.23);
    this.chassisGroup.add(cowlRing, cowlIntake, lampHousing, lampLens);

    // 2. High-Mounted Wide Main Wing + Diagonal Left/Right Wing Struts
    const wingY = 2.06;
    const wingZ = 0.28;
    const mainWing = new THREE.Mesh(track(createSkimmerWingGeometry()), paintMat);
    mainWing.position.set(0, wingY, wingZ);
    mainWing.castShadow = true;
    mainWing.receiveShadow = true;
    this.chassisGroup.add(mainWing);

    const tipCapGeo = track(new THREE.SphereGeometry(0.24, 12, 10));
    tipCapGeo.scale(0.86, 0.34, 2.75);
    for (const side of [-1, 1]) {
      const tipCap = new THREE.Mesh(tipCapGeo, pinkStripeMat);
      tipCap.position.set(side * 4.62, wingY + 0.04, wingZ);
      const wCyan = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.175, 1.38)), cyanStripeMat);
      wCyan.position.set(side * 4.18, wingY + 0.06, wingZ);
      const flapTrim = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.032, 0.12)), darkTrimMat);
      flapTrim.position.set(side * 2.45, wingY + 0.025, wingZ - 0.66);
      const navBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 8, 8)), side < 0 ? navRedMat : navGreenMat);
      navBulb.position.set(side * 4.80, wingY + 0.04, wingZ + 0.25);

      // Diagonal Wing Struts (left & right)
      addStrut(new THREE.Vector3(side * 0.62, 0.94, 0.54), new THREE.Vector3(side * 2.38, wingY, wingZ + 0.22), 0.034, strutSteelMat);
      addStrut(new THREE.Vector3(side * 0.62, 0.94, 0.02), new THREE.Vector3(side * 2.38, wingY, wingZ - 0.24), 0.030, strutSteelMat);
      this.chassisGroup.add(tipCap, wCyan, flapTrim, navBulb);
    }

    // 3. Fixed Tricycle Landing Gear with 3 Wheels (NO pontoons — pure runway land plane!)
    const mainWheelR = 0.26;
    const noseWheelR = 0.22;
    const tireMat = track(new THREE.MeshStandardMaterial({ color: '#171720', roughness: 0.86, metalness: 0.05 }));
    const mainTireGeo = track(createTireGeometry(mainWheelR, 0.20));
    const noseTireGeo = track(createTireGeometry(noseWheelR, 0.17));
    const wheelPantGeo = track(new THREE.SphereGeometry(0.24, 12, 10));
    wheelPantGeo.scale(0.55, 0.82, 1.55);

    // Nose landing gear strut + steerable nose wheel
    addStrut(new THREE.Vector3(0, 0.92, 2.26), new THREE.Vector3(0, noseWheelR, 2.38), 0.036, strutSteelMat);
    const nosePivot = new THREE.Group();
    nosePivot.position.set(0, noseWheelR, 2.38);
    const noseWheelGroup = new THREE.Group();
    const noseTire = new THREE.Mesh(noseTireGeo, tireMat);
    const noseHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 12)), alloyMat);
    noseHub.rotation.z = Math.PI / 2;
    noseWheelGroup.add(noseTire, noseHub);
    nosePivot.add(noseWheelGroup);
    this.chassisGroup.add(nosePivot);
    this.wheelMeshes.push(noseWheelGroup);
    this.frontWheelPivots.push(nosePivot);

    // Left & Right main landing gear spring legs + wheel pants + 2 main wheels
    for (const side of [-1, 1]) {
      addStrut(new THREE.Vector3(side * 0.46, 0.86, 0.06), new THREE.Vector3(side * 0.98, mainWheelR, -0.02), 0.042, strutSteelMat);
      const mainPivot = new THREE.Group();
      mainPivot.position.set(side * 0.98, mainWheelR, -0.02);
      const mainWheelGroup = new THREE.Group();
      const mainTire = new THREE.Mesh(mainTireGeo, tireMat);
      const mainHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.13, 0.21, 12)), alloyMat);
      mainHub.rotation.z = Math.PI / 2;
      mainWheelGroup.add(mainTire, mainHub);
      mainPivot.add(mainWheelGroup);
      this.chassisGroup.add(mainPivot);
      this.wheelMeshes.push(mainWheelGroup);

      const pant = new THREE.Mesh(wheelPantGeo, paintMat);
      pant.position.set(side * 0.98, mainWheelR + 0.06, -0.02);
      this.chassisGroup.add(pant);
    }

    // 4. Crisp Tailplane + Rudder
    const tailFin = new THREE.Mesh(track(createSkimmerTailFinGeometry()), paintMat);
    tailFin.position.y = -0.08;
    tailFin.castShadow = true;
    const rudderTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, 0.88, 0.18)), pinkStripeMat);
    rudderTrim.position.set(0, 1.98, -3.26);
    rudderTrim.rotation.x = 0.08;
    const topStrobe = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 8, 8)), navRedMat);
    topStrobe.position.set(0, 2.63, -3.14);

    const hStab = new THREE.Mesh(track(new THREE.BoxGeometry(2.96, 0.075, 0.66)), paintMat);
    hStab.position.set(0, 1.48, -2.96);
    hStab.castShadow = true;
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.082, 0.67)), cyanStripeMat);
      tip.position.set(side * 1.38, 1.48, -2.96);
      this.chassisGroup.add(tip);
    }
    const tailStrobe = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 8, 8)), strobeWhiteMat);
    tailStrobe.position.set(0, 1.50, -3.38);
    this.chassisGroup.add(tailFin, rudderTrim, topStrobe, hStab, tailStrobe);

    // 5. Cabin Interior, Windows, Yoke & Seated Night Courier
    const cockpitFloor = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.06, 1.66)), dashMat);
    cockpitFloor.position.set(0, 0.92, 0.54);
    const avionicsPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.02, 0.34, 0.42)), dashMat);
    avionicsPanel.position.set(0, 1.28, 1.24);
    const gaugeStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.14, 0.04)), gaugeMat);
    gaugeStrip.position.set(0, 1.34, 1.02);
    for (const sx of [-0.28, 0.28]) {
      const sBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.09, 0.40)), leatherMat);
      sBase.position.set(sx, 1.00, 0.42);
      const sBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.42, 0.09)), leatherMat);
      sBack.position.set(sx, 1.24, 0.22);
      sBack.rotation.x = -0.14;
      this.chassisGroup.add(sBase, sBack);
    }

    const yokeStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8)), darkTrimMat);
    yokeStem.rotation.x = Math.PI / 2;
    yokeStem.position.set(-0.28, 1.28, 0.90);
    this.steeringWheelPivot = new THREE.Group();
    this.steeringWheelPivot.position.set(-0.28, 1.28, 0.78);
    const yokeCross = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.034, 0.03)), darkTrimMat);
    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8)), darkTrimMat);
      grip.position.set(side * 0.115, 0.04, 0);
      this.steeringWheelPivot.add(grip);
    }
    this.steeringWheelPivot.add(yokeCross);
    this.chassisGroup.add(cockpitFloor, avionicsPanel, gaugeStrip, yokeStem, this.steeringWheelPivot);

    this.seatedDriver = new THREE.Group();
    const pilotX = -0.28;
    const courierTex = track(createOutfitFabricTexture('#2b2f3a', '#ffb020', true));
    const courierMat = track(new THREE.MeshStandardMaterial({ map: courierTex, roughness: 0.56, metalness: 0.04 }));
    const pSkinMat = track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.54 }));
    const pHairMat = track(new THREE.MeshStandardMaterial({ color: '#1b1411', roughness: 0.54, metalness: 0.08 }));
    const pTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.13, 0.32, 12)), courierMat);
    pTorso.position.set(pilotX, 1.22, 0.40);
    this.driverHeadGroup = new THREE.Group();
    this.driverHeadGroup.position.set(pilotX, 1.54, 0.42);
    const pHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.118, 12, 10)), pSkinMat);
    const pHair = new THREE.Mesh(track(new THREE.SphereGeometry(0.128, 12, 10)), pHairMat);
    pHair.scale.set(0.96, 0.76, 1.08);
    pHair.position.set(0, 0.056, -0.015);
    const pShades = new THREE.Mesh(track(new THREE.BoxGeometry(0.185, 0.042, 0.02)), darkTrimMat);
    pShades.position.set(0, 0.01, 0.112);
    this.driverHeadGroup.add(pHead, pHair, pShades);
    this.driverArmsGroup = new THREE.Group();
    this.driverArmsGroup.position.set(pilotX, 1.30, 0.72);
    const armGeo = track(new THREE.CapsuleGeometry(0.036, 0.24, 4, 8));
    armGeo.rotateX(Math.PI / 2 - 0.14);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, pSkinMat);
      arm.position.set(side * 0.12, -0.02, -0.15);
      this.driverArmsGroup.add(arm);
    }
    this.seatedDriver.add(pTorso, this.driverHeadGroup, this.driverArmsGroup);
    this.seatedDriver.visible = false;
    this.chassisGroup.add(this.seatedDriver);

    const frontWindshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.70, 0.045)), canopyGlassMat);
    frontWindshield.position.set(0, 1.72, 1.32);
    frontWindshield.rotation.x = -0.88;
    const centerMullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.72, 0.052)), darkTrimMat);
    centerMullion.position.set(0, 1.72, 1.33);
    centerMullion.rotation.x = -0.88;
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.58, 1.44)), canopyGlassMat);
      win.position.set(side * 0.61, 1.60, 0.34);
      win.rotation.z = side * 0.10;
      const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.72, 0.056)), paintMat);
      pillar.position.set(side * 0.57, 1.71, 1.32);
      pillar.rotation.x = -0.88;
      this.chassisGroup.add(win, pillar);
    }
    this.chassisGroup.add(frontWindshield, centerMullion);

    // 6. Nose Spinning 2-Blade Propeller (`this.propellerGroup`)
    this.propellerGroup = new THREE.Group();
    this.propellerGroup.position.set(0, 1.32, 3.38);
    const spinnerPts = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(0.145, 0.0),
      new THREE.Vector2(0.125, 0.10),
      new THREE.Vector2(0.075, 0.21),
      new THREE.Vector2(0.002, 0.28),
    ];
    const spinnerGeo = track(new THREE.LatheGeometry(spinnerPts, 16));
    spinnerGeo.rotateX(Math.PI / 2);
    const spinnerMesh = new THREE.Mesh(spinnerGeo, pinkStripeMat);
    spinnerMesh.position.z = -0.06;
    const hubRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.148, 0.148, 0.05, 16)), chromeMat);
    hubRing.rotation.x = Math.PI / 2;
    hubRing.position.z = -0.08;
    const pBladeGeo = track(new THREE.BoxGeometry(0.135, 0.78, 0.026));
    const pTipGeo = track(new THREE.BoxGeometry(0.138, 0.16, 0.028));
    for (const dir of [-1, 1]) {
      const blade = new THREE.Mesh(pBladeGeo, bladeMat);
      blade.position.set(0, dir * 0.46, -0.03);
      blade.rotation.y = dir * 0.24;
      const tip = new THREE.Mesh(pTipGeo, bladeTipMat);
      tip.position.set(0, dir * 0.88, -0.03);
      tip.rotation.y = dir * 0.24;
      this.propellerGroup.add(blade, tip);
    }
    this.propBlurMat = track(
      new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    const propBlurDisc = new THREE.Mesh(track(new THREE.CircleGeometry(0.95, 28)), this.propBlurMat);
    propBlurDisc.position.z = -0.035;
    this.propellerGroup.add(spinnerMesh, hubRing, propBlurDisc);
    this.chassisGroup.add(this.propellerGroup);

    // 7. Nitro Plumes, Shadow & Landing Light Beam (ZERO PointLights!)
    const nitroOuterGeo = track(new THREE.CylinderGeometry(0.01, 0.08, 0.72, 8));
    nitroOuterGeo.rotateX(Math.PI / 2);
    const nitroMat = track(
      new THREE.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.nitroFlames = new THREE.Group();
    for (const side of [-1, 1]) {
      const flame = new THREE.Mesh(nitroOuterGeo, nitroMat);
      flame.position.set(side * 0.24, 0.82, 1.82);
      this.nitroFlames.add(flame);
    }
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    const shadowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(3.4, 7.2)), contactShadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.02, 0.1);
    this.contactShadow = shadowPlane;
    this.group.add(shadowPlane);

    this.underglowPlane = null;

    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fff9db',
        map: getHeadlightBeamTexture(),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const headFlareGeo = track(new THREE.PlaneGeometry(0.42, 0.30));
    const headFlareMat = track(
      new THREE.MeshBasicMaterial({ color: '#fff9d6', map: getRadialGlowTexture(), transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, side: THREE.FrontSide, depthWrite: false })
    );
    this.headlightBeams = new THREE.Group();
    const landingPool = new THREE.Mesh(track(new THREE.PlaneGeometry(2.8, 8.6)), beamMat);
    landingPool.rotation.x = -Math.PI / 2;
    landingPool.position.set(0, 0.068, 7.6);
    const lensFlare = new THREE.Mesh(headFlareGeo, headFlareMat);
    lensFlare.position.set(0, 0.97, 3.27);
    this.headlightBeams.add(landingPool, lensFlare);
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);
  }

  _registerLightMeshes() {
    mergeStaticMeshes(this, this.group);
    this.headlightMeshes = [];
    this.beamMeshes = [];
    this.group.traverse((obj) => {
      if (!obj.isMesh) return;
      if (this.headlightMats.includes(obj.material)) {
        this.headlightMeshes.push(obj);
      }
    });
    if (this.headlightBeams) {
      this.headlightBeams.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.material && obj.material.userData._baseOpacity === undefined) {
            obj.material.userData._baseOpacity = obj.material.opacity;
          }
          this.beamMeshes.push(obj);
        }
      });
    }

    // Standard userData references (wheels, rotors, propellers, lights, damageZones)
    this.group.userData.wheels = this.wheelMeshes;
    this.group.userData.headlights = this.headlightMeshes;
    this.group.userData.headlightCones = this.beamMeshes;
    this.group.userData.damageZones = this.zoneDamage;
    if (this.model === 'maverick' || this.model === 'hunter') {
      this.group.userData.isHelicopter = true;
      this.group.userData.mainRotor = this.mainRotor;
      this.group.userData.tailRotor = this.tailRotor;
    }
    if (this.model === 'skimmer' || this.model === 'dodo') {
      this.group.userData.isAirplane = true;
      this.group.userData.propeller = this.propellerGroup;
    }
  }

  setHeadlights(on) {
    const active = Boolean(on);
    this.headlightsOn = active;

    if (this.headlightBeams) {
      this.headlightBeams.visible = active;
    }
    for (const bm of this.beamMeshes) {
      bm.visible = active;
    }
    for (const mat of this.headlightMats) {
      if (active) {
        mat.color.set('#fffce8');
        mat.emissive.set('#fff2b0');
        mat.emissiveIntensity = 2.2;
      } else {
        mat.color.set('#475569');
        mat.emissive.set('#1e293b');
        mat.emissiveIntensity = 0.05;
      }
    }
    for (const mat of this.taillightMats) {
      if (active) {
        mat.color.set('#ff183f');
        mat.emissive.set('#ff1238');
        mat.emissiveIntensity = 1.5;
      } else {
        mat.color.set('#5c1020');
        mat.emissive.set('#ff1238');
        mat.emissiveIntensity = 0.15;
      }
    }
    if (this.taillightGlowMat) {
      this.taillightGlowMat.opacity = active ? 0.42 : 0.04;
    }
  }

  setColors(color, neon) {
    if (color && this.color !== color) {
      this.color = color;
      this.paintMat.color.set(color);
    }
    if (neon && this.neon !== neon) {
      this.neon = neon;
      this.underglowMat.color.set(neon);
      if (this.neonStripMat) {
        this.neonStripMat.color.set(neon);
        this.neonStripMat.emissive.set(neon);
      }
    }
  }

  setDriverVisual(occupied) {
    this.seatedDriver.visible = Boolean(occupied);
  }

  setNitroActive(active) {
    const on = Boolean(active);
    if (this.underglowPlane) {
      this.underglowPlane.visible = on;
    }
    if (this.underglowMat) {
      this.underglowMat.opacity = on ? 0.5 : 0.0;
    }
    if (this.nitroFlames && this.seatedDriver) {
      this.nitroFlames.visible = on && this.seatedDriver.visible;
    }
  }

  setDamageState(damage = 0) {
    const d = THREE.MathUtils.clamp(Number(damage) || 0, 0, 1);
    const maxClearcoat = this._basePaintClearcoat ?? 1.0;
    this.paintMat.roughness = THREE.MathUtils.lerp(this._basePaintRoughness, Math.max(0.42, this._basePaintRoughness + 0.18), d);
    this.paintMat.clearcoat = THREE.MathUtils.lerp(maxClearcoat, Math.min(maxClearcoat, 0.35), d);
  }

  _getOrCreateDamageOverlay(zone) {
    if (this._damageOverlays.has(zone)) {
      return this._damageOverlays.get(zone);
    }

    const isHorizontalPanel = zone === 'hood' || zone === 'trunk';
    const geo = isHorizontalPanel
      ? new THREE.BoxGeometry(1.18, 0.055, 0.88, 6, 1, 6)
      : new THREE.BoxGeometry(0.065, 0.42, 1.48, 1, 4, 8);

    // Deterministic crumpled-metal dent & scorch relief
    const pos = geo.attributes.position;
    const seed = zone === 'hood' ? 1.3 : zone === 'trunk' ? 3.7 : zone === 'left' ? 5.1 : 7.9;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (isHorizontalPanel) {
        const crease = Math.sin(x * 7.4 + z * 5.8 + seed) * 0.022 + Math.cos(x * 13.0 - z * 9.5) * 0.012;
        pos.setY(i, y + crease);
      } else {
        const dent = Math.sin(z * 6.4 + y * 9.2 + seed) * 0.024 + Math.cos(z * 11.5) * 0.010;
        pos.setX(i, x + dent);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: '#262229',
      roughness: 0.88,
      metalness: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.disposables.push(geo, mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this._damageOverlays.set(zone, mesh);
    return mesh;
  }

  applyZoneDamage(zone, level = 1) {
    if (!Object.prototype.hasOwnProperty.call(this.zoneDamage, zone)) {
      return;
    }
    const clamped = THREE.MathUtils.clamp(Number(level) || 1, 1, 3);
    const nextLevel = Math.max(this.zoneDamage[zone] || 0, clamped);
    this.zoneDamage[zone] = nextLevel;

    if (zone === 'tires') {
      for (let i = 0; i < this.wheelMeshes.length; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        this.wheelMeshes[i].rotation.z = dir * (0.18 + (nextLevel - 1) * 0.04);
      }
      return;
    }

    const overlay = this._getOrCreateDamageOverlay(zone);
    if (overlay.parent !== this.chassisGroup) {
      this.chassisGroup.add(overlay);
    }
    overlay.visible = true;

    const scorchColors = ['#2e2932', '#1d1920', '#0f0c11'];
    const tierIdx = Math.min(2, Math.max(0, Math.round(nextLevel) - 1));
    overlay.material.color.set(scorchColors[tierIdx]);
    overlay.material.roughness = 0.82 + nextLevel * 0.05;

    if (zone === 'hood') {
      overlay.position.set(0, 0.86, 1.55);
      overlay.rotation.set(-0.14 * nextLevel, 0, nextLevel >= 2 ? 0.03 : 0);
      overlay.scale.set(0.92 + nextLevel * 0.04, 1, 0.90 + nextLevel * 0.05);
    } else if (zone === 'trunk') {
      overlay.position.set(0, 0.86, -1.65);
      overlay.rotation.set(0.14 * nextLevel, 0, nextLevel >= 2 ? -0.03 : 0);
      overlay.scale.set(0.92 + nextLevel * 0.04, 1, 0.90 + nextLevel * 0.05);
    } else if (zone === 'left') {
      overlay.position.set(-0.96, 0.62, 0.0);
      overlay.rotation.set(0, 0, 0.04 * nextLevel);
      overlay.scale.set(1 + (nextLevel - 1) * 0.14, 0.88 + nextLevel * 0.06, 0.84 + nextLevel * 0.08);
    } else if (zone === 'right') {
      overlay.position.set(0.96, 0.62, 0.0);
      overlay.rotation.set(0, 0, -0.04 * nextLevel);
      overlay.scale.set(1 + (nextLevel - 1) * 0.14, 0.88 + nextLevel * 0.06, 0.84 + nextLevel * 0.08);
    }
  }

  resetDamageVisuals() {
    this.zoneDamage = { hood: 0, trunk: 0, left: 0, right: 0, tires: 0 };
    for (const overlay of this._damageOverlays.values()) {
      overlay.visible = false;
      if (overlay.parent) {
        overlay.parent.remove(overlay);
      }
    }
    for (const w of this.wheelMeshes) {
      w.rotation.z = 0;
    }
  }

  update(params = {}) {
    this.updateVisuals(params);
  }

  updateVisuals({
    speed = 0,
    steer = 0,
    drifting = false,
    nitro = false,
    occupied = false,
    headlightsOn,
    airborne = false,
    pitch,
    climb = 0,
    altitude,
    braking = false,
    reversing = false,
    submerged = false,
    customUnderglow = false,
    dt = 0.016,
  } = {}) {
    if (typeof headlightsOn === 'boolean' && headlightsOn !== this.headlightsOn) {
      this.setHeadlights(headlightsOn);
    }
    const safeDt = THREE.MathUtils.clamp(Number(dt) || 0.016, 0.001, 0.08);
    const accel = dt > 0.0001 ? THREE.MathUtils.clamp((speed - this._prevSpeed) / safeDt, -22, 22) : 0;
    this._prevSpeed = speed;
    this._roadPhase += safeDt * (6 + Math.min(Math.abs(speed), 45) * 0.85);

    const isBike = isBikeModel(this.model);
    const isTank = this.model === 'rhino';
    const isHeli = this.model === 'maverick' || this.model === 'hunter';
    const isBoat = isBoatModel(this.model);
    const isDodo = this.model === 'dodo';
    const isPlane = this.model === 'skimmer' || isDodo;
    const isAirborne = Boolean(airborne);
    const wheelR = isDodo ? 0.25 : isBike ? 0.34 : isTank ? 0.36 : landWheelRadius(this.model);

    this.wheelSpin += (speed * dt) / wheelR;
    for (let i = 0; i < this.wheelMeshes.length; i++) {
      const w = this.wheelMeshes[i];
      w.rotation.x = this.wheelSpin;
      if (this.zoneDamage.tires > 0) {
        const dir = i % 2 === 0 ? 1 : -1;
        const wobble = Math.abs(speed) > 0.25 ? Math.sin(this.wheelSpin * 1.5 + i) * 0.04 * this.zoneDamage.tires : 0;
        w.rotation.z = dir * (0.18 + (this.zoneDamage.tires - 1) * 0.04) + wobble;
      }
    }

    // Pelican / Cuban Puffin Prop Seaplane spinning nose propeller + translucent prop-blur disc
    if (isPlane) {
      this._waveTime += safeDt * (1.8 + Math.min(Math.abs(speed) * 0.08, 2.2));
      if (this.propellerGroup && (occupied || isAirborne)) {
        this.propellerGroup.rotation.z += safeDt * (12 + Math.abs(speed) * 1.4);
      }
      if (this.propBlurMat) {
        this.propBlurMat.opacity = THREE.MathUtils.lerp(
          this.propBlurMat.opacity,
          occupied || isAirborne ? 0.24 : 0.0,
          Math.min(1, safeDt * 6)
        );
      }
    }

    // Heron Helicopter spinning main rotor & tail rotor + motion-blur rotor disc
    if (isHeli) {
      if (this.mainRotor) {
        this.mainRotor.rotation.y += dt * (occupied ? 24 : 2.5);
      }
      if (this.tailRotor) {
        this.tailRotor.rotation.x += dt * (occupied ? 36 : 4.0);
      }
      if (this.rotorBlurMat) {
        this.rotorBlurMat.opacity = THREE.MathUtils.lerp(
          this.rotorBlurMat.opacity,
          occupied ? 0.22 : 0.0,
          Math.min(1, dt * 6)
        );
      }
    }

    // Marlin Speedboat spinning V8 outboard propellers, dynamic water-jet foam & tropical wave bobbing
    if (isBoat) {
      this._waveTime += dt * (2.2 + Math.min(Math.abs(speed) * 0.1, 2.8));
      const propSpin = dt * (occupied ? 14 + Math.abs(speed) * 1.4 : 0);
      for (const prop of this.boatProps) {
        prop.rotation.z += propSpin;
      }
      if (this.waterJetFoam) {
        const speedNorm = THREE.MathUtils.clamp(Math.abs(speed) / 26, 0, 1.35);
        const activeJet = occupied || speedNorm > 0.05;
        this.waterJetFoam.visible = activeJet;
        if (activeJet) {
          const pulse = 0.9 + Math.sin(this._waveTime * 7.5) * 0.12;
          const lengthScale = (0.35 + speedNorm * (nitro ? 1.25 : 0.85)) * pulse;
          const widthScale = 0.5 + speedNorm * 0.65;
          this.waterJetFoam.scale.set(widthScale, widthScale, lengthScale);
        }
      }
      const waveBob = Math.sin(this._waveTime) * 0.055 + Math.cos(this._waveTime * 0.65) * 0.025;
      this.chassisGroup.position.y = THREE.MathUtils.lerp(
        this.chassisGroup.position.y,
        waveBob,
        Math.min(1, dt * 8)
      );
    }

    const steerLerp = Math.min(1, dt * 14);
    for (const p of this.frontWheelPivots) {
      p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steer * (isBike ? 0.38 : 0.45), steerLerp);
    }

    // Bulwark Bulwark Tank turret pivots smoothly slightly toward steering
    if (this.turretPivot) {
      this.turretPivot.rotation.y = THREE.MathUtils.lerp(
        this.turretPivot.rotation.y,
        steer * 0.45,
        Math.min(1, dt * 6)
      );
    }

    // Animated rotating 3D steering wheel + seated Courier hands & head following the turn
    if (this.steeringWheelPivot) {
      this.steeringWheelPivot.rotation.z = THREE.MathUtils.lerp(
        this.steeringWheelPivot.rotation.z,
        -steer * 1.45,
        steerLerp
      );
    }
    if (this.driverArmsGroup) {
      if (isBike) {
        this.driverArmsGroup.rotation.y = THREE.MathUtils.lerp(
          this.driverArmsGroup.rotation.y,
          steer * 0.28,
          steerLerp
        );
      } else if (isHeli || isPlane) {
        this.driverArmsGroup.rotation.z = THREE.MathUtils.lerp(
          this.driverArmsGroup.rotation.z,
          -steer * (isPlane ? 0.32 : 0.18),
          steerLerp
        );
      } else {
        this.driverArmsGroup.rotation.z = THREE.MathUtils.lerp(
          this.driverArmsGroup.rotation.z,
          -steer * 0.42,
          steerLerp
        );
      }
    }
    if (this.driverHeadGroup) {
      this.driverHeadGroup.rotation.y = THREE.MathUtils.lerp(
        this.driverHeadGroup.rotation.y,
        steer * 0.26,
        Math.min(1, dt * 10)
      );
    }

    // Smooth 1986 pop-up headlights open when occupied AND headlights are ON, close flush when OFF or parked
    const lightsActive = Boolean(occupied && this.headlightsOn);
    const targetPopup = lightsActive ? -0.36 : 0.0;
    for (const pu of this.popupPivots) {
      pu.rotation.x = THREE.MathUtils.lerp(pu.rotation.x, targetPopup, Math.min(1, dt * 9));
    }

    // Dynamic suspension weight-transfer pitch, cornering roll & road-vibration bounce
    // - Heron Helicopter: subtle aerodynamic bank roll & forward pitch tilt during flight!
    // - Marlin Speedboat: bows lifts smoothly onto plane with speed + gentle tropical wave roll!
    // - RZ-6 sportbike leans smoothly into turns: roll = -steer * 0.28 + damped accel/brake pitch!
    // - Bulwark Bulwark Tank has ZERO body-roll / pitch wobble so it feels massive & unstoppable!
    // - Cars: nose lifts on acceleration/nitro, dives on braking, body rolls outward in turns/drifts, subtle high-speed road bounce!
    const suspTarget = this.chassisGroup || this.bodyGroup || this.group;
    const absSpeed = Math.abs(speed);
    const speedVib = !isAirborne && absSpeed > 2 ? THREE.MathUtils.clamp((absSpeed - 2) / 30, 0, 1) : 0;

    if (isTank) {
      this._suspRoll = THREE.MathUtils.lerp(this._suspRoll, 0, Math.min(1, safeDt * 10));
      this._suspPitch = THREE.MathUtils.lerp(this._suspPitch, 0, Math.min(1, safeDt * 10));
      this._suspBounce = THREE.MathUtils.lerp(this._suspBounce, 0, Math.min(1, safeDt * 10));
      suspTarget.rotation.z = this._suspRoll;
      suspTarget.rotation.x = this._suspPitch;
      suspTarget.position.y = this._suspBounce;
    } else if (isHeli) {
      const targetRoll = occupied ? THREE.MathUtils.clamp(-steer * 0.24, -0.26, 0.26) : 0;
      const targetPitch = occupied ? THREE.MathUtils.clamp((speed / 30) * 0.16, -0.14, 0.22) : 0;
      this._suspRoll = THREE.MathUtils.lerp(this._suspRoll, targetRoll, Math.min(1, safeDt * 6));
      this._suspPitch = THREE.MathUtils.lerp(this._suspPitch, targetPitch, Math.min(1, safeDt * 5.5));
      this._suspBounce = 0;
      suspTarget.rotation.z = this._suspRoll;
      suspTarget.rotation.x = this._suspPitch;
    } else if (isBoat) {
      const targetRoll =
        THREE.MathUtils.clamp(-steer * (0.12 + absSpeed * 0.005), -0.22, 0.22) +
        Math.cos(this._waveTime * 0.85) * 0.028;
      const targetPitch =
        -THREE.MathUtils.clamp((absSpeed / 26) * 0.13 + (nitro && occupied ? 0.04 : 0), 0, 0.18) +
        Math.sin(this._waveTime) * 0.022;
      this._suspRoll = THREE.MathUtils.lerp(this._suspRoll, targetRoll, Math.min(1, safeDt * 6));
      this._suspPitch = THREE.MathUtils.lerp(this._suspPitch, targetPitch, Math.min(1, safeDt * 5.5));
      suspTarget.rotation.z = this._suspRoll;
      suspTarget.rotation.x = this._suspPitch;
    } else if (isPlane) {
      let climbPitch = 0;
      if (typeof pitch === 'number' && Number.isFinite(pitch)) {
        climbPitch = THREE.MathUtils.clamp(pitch, -0.35, 0.35);
      } else if (climb) {
        climbPitch = THREE.MathUtils.clamp(-climb * 0.035, -0.28, 0.28);
      } else if (typeof altitude === 'number' && Number.isFinite(altitude)) {
        const climbRate = this._prevAltitude !== null ? (altitude - this._prevAltitude) / safeDt : 0;
        climbPitch = THREE.MathUtils.clamp(-climbRate * 0.025, -0.26, 0.26);
      }
      if (typeof altitude === 'number' && Number.isFinite(altitude)) {
        this._prevAltitude = altitude;
      }

      // The Puffin stays level on its wheels while it taxis, or a turn would push one into the ground
      const taxiing = isDodo && !isAirborne && !(altitude > 0.65);
      const targetRoll = taxiing
        ? 0
        : occupied || isAirborne
          ? THREE.MathUtils.clamp(-steer * 0.34, -0.38, 0.38)
          : isDodo
            ? 0
            : Math.cos(this._waveTime * 0.85) * 0.022;
      const targetPitch =
        occupied || isAirborne
          ? climbPitch + (isAirborne ? -0.025 : THREE.MathUtils.clamp(-speed * 0.0025, -0.08, 0.04))
          : isDodo
            ? 0
            : Math.sin(this._waveTime) * 0.018;
      const targetBounce = isAirborne || isDodo ? 0 : Math.sin(this._waveTime) * 0.042 + Math.cos(this._waveTime * 0.65) * 0.018;

      this._suspRoll = THREE.MathUtils.lerp(this._suspRoll, targetRoll, Math.min(1, safeDt * 6));
      this._suspPitch = THREE.MathUtils.lerp(this._suspPitch, targetPitch, Math.min(1, safeDt * 5.5));
      this._suspBounce = THREE.MathUtils.lerp(this._suspBounce, targetBounce, Math.min(1, safeDt * 8));
      suspTarget.rotation.z = this._suspRoll;
      suspTarget.rotation.x = this._suspPitch;
      suspTarget.position.y = this._suspBounce;
    } else if (isBike) {
      // The whole bike leans as one piece; the engine already leans the local rider's group by some of it
      const targetRoll = -steer * 0.32 * Math.min(1, Math.abs(speed) / 6.5) - this.group.rotation.z;
      const targetPitch = isAirborne
        ? 0
        : THREE.MathUtils.clamp(
            -accel * 0.002 + (nitro && occupied ? -0.032 : drifting ? 0.014 : 0),
            -0.065,
            0.055
          );
      const targetBounce = isAirborne
        ? 0
        : THREE.MathUtils.clamp(
            Math.sin(this._roadPhase) * (0.008 * speedVib) - Math.abs(accel) * 0.0004,
            -0.016,
            0.014
          );
      this._suspRoll = THREE.MathUtils.lerp(this._suspRoll, targetRoll, Math.min(1, safeDt * 10));
      this._suspPitch = THREE.MathUtils.lerp(this._suspPitch, targetPitch, Math.min(1, safeDt * 8.5));
      this._suspBounce = THREE.MathUtils.lerp(this._suspBounce, targetBounce, Math.min(1, safeDt * 12));
      suspTarget.rotation.z = this._suspRoll;
      suspTarget.rotation.x = this._suspPitch;
      suspTarget.position.y = this._suspBounce;
      for (const pivot of [this.frontWheelPivots[0], this.rearWheelPivot]) {
        if (!pivot) continue;
        pivot.userData.axle ??= pivot.position.y;
        pivot.rotation.order = 'ZYX';
        pivot.rotation.z = this._suspRoll;
        pivot.position.x = -Math.sin(this._suspRoll) * pivot.userData.axle;
        pivot.position.y = Math.cos(this._suspRoll) * pivot.userData.axle;
      }
    } else {
      const speedFactor = THREE.MathUtils.clamp(speed / 26, -1.1, 1.15);
      const targetPitch = isAirborne
        ? 0
        : THREE.MathUtils.clamp(
            -accel * 0.0024 + (nitro && occupied ? -0.022 : 0) + (drifting ? 0.014 : 0),
            -0.058,
            0.062
          );
      const targetRoll = isAirborne
        ? 0
        : THREE.MathUtils.clamp(
            steer * speedFactor * (drifting ? 0.068 : 0.048),
            -0.075,
            0.075
          );
      const targetBounce = isAirborne
        ? 0
        : THREE.MathUtils.clamp(
            (Math.sin(this._roadPhase) * 0.65 + Math.sin(this._roadPhase * 2.35) * 0.35) * (0.011 * speedVib) -
              Math.abs(accel) * 0.00055 +
              (drifting ? Math.sin(this._roadPhase * 1.6) * 0.006 : 0),
            -0.024,
            0.020
          );
      const suspLerp = Math.min(1, safeDt * 8.5);
      this._suspPitch = THREE.MathUtils.lerp(this._suspPitch, targetPitch, suspLerp);
      this._suspRoll = THREE.MathUtils.lerp(this._suspRoll, targetRoll, suspLerp);
      this._suspBounce = THREE.MathUtils.lerp(this._suspBounce, targetBounce, Math.min(1, safeDt * 12));
      suspTarget.rotation.x = this._suspPitch;
      suspTarget.rotation.z = this._suspRoll;
      suspTarget.position.y = this._suspBounce;
    }

    // Respect player headlight toggle (`setHeadlights(on)`) across lenses, beams, brake & reverse lights
    const isSubmerged = Boolean(submerged);
    const subDim = isSubmerged ? 0.35 : 1.0;
    const isBraking = Boolean(braking || drifting);
    const isReversing = Boolean(reversing) || speed < -0.5;

    for (const mat of this.headlightMats) {
      if (lightsActive) {
        mat.color.set('#fffce8');
        mat.emissive.set('#fff2b0');
        mat.emissiveIntensity = 2.2 * subDim;
      } else if (!this.headlightsOn) {
        mat.color.set('#475569');
        mat.emissive.set('#1e293b');
        mat.emissiveIntensity = 0.05 * subDim;
      } else {
        // Parked & unoccupied with headlights switch left on: subtle ambient glass glint
        mat.color.set('#cbd5e1');
        mat.emissive.set('#fff2b0');
        mat.emissiveIntensity = 0.25 * subDim;
      }
    }
    for (const mat of this.taillightMats) {
      if (isBraking) {
        mat.color.set('#ff1e38');
        mat.emissive.set('#ff1e38');
        mat.emissiveIntensity = 3.2 * subDim;
      } else if (lightsActive) {
        mat.color.set('#ff183f');
        mat.emissive.set('#ff1238');
        mat.emissiveIntensity = 0.85 * subDim;
      } else if (!this.headlightsOn) {
        mat.color.set('#5c1020');
        mat.emissive.set('#ff1238');
        mat.emissiveIntensity = 0.15 * subDim;
      } else {
        mat.color.set('#991b1b');
        mat.emissive.set('#ff1238');
        mat.emissiveIntensity = 0.4 * subDim;
      }
    }
    for (const mat of this.brakeLightMats) {
      if (this.taillightMats.includes(mat)) continue;
      if (isBraking) {
        mat.color.set('#ff1e38');
        mat.emissive.set('#ff1e38');
        mat.emissiveIntensity = 3.2 * subDim;
      } else {
        mat.color.set('#ff183f');
        mat.emissive.set('#ff1238');
        mat.emissiveIntensity = (lightsActive ? 0.85 : 0.15) * subDim;
      }
    }
    for (const mat of this.reverseLightMats) {
      if (isReversing) {
        mat.color.set('#f8fafc');
        mat.emissive.set('#f8fafc');
        mat.emissiveIntensity = 2.6 * subDim;
      } else {
        mat.color.set('#f8fafc');
        mat.emissive.set('#e2e8f0');
        mat.emissiveIntensity = 0.15 * subDim;
      }
    }
    if (this.taillightGlowMat) {
      const baseGlow = isBraking ? 0.85 : lightsActive ? 0.42 : !this.headlightsOn ? 0.03 : 0.14;
      this.taillightGlowMat.opacity = baseGlow * subDim;
    }

    // Sleek neon underglow illuminates during Nitro boost OR permanently when Solmar Customs Neon Underglow Kit is installed!
    const nitroGlow = Boolean(nitro);
    const permanentGlow = Boolean(customUnderglow) && !isSubmerged;
    if (this.underglowPlane) {
      this.underglowPlane.visible = nitroGlow || permanentGlow;
    }
    if (this.underglowMat) {
      this.underglowMat.opacity = nitroGlow ? 0.56 : permanentGlow ? 0.38 : 0.0;
    }

    if (this.headlightBeams) {
      this.headlightBeams.visible = lightsActive;
    }
    for (const bm of this.beamMeshes) {
      bm.visible = lightsActive;
      if (bm.material && typeof bm.material.userData?._baseOpacity === 'number') {
        bm.material.opacity = bm.material.userData._baseOpacity * subDim;
      }
    }
    this.seatedDriver.visible = occupied;
    this.nitroFlames.visible = Boolean(nitro && occupied);
    if (this.nitroFlames.visible) {
      const flicker = 0.8 + Math.random() * 0.55;
      this.nitroFlames.scale.set(0.92 + Math.random() * 0.16, 0.92 + Math.random() * 0.16, flicker);
    }

    // Playable SPD Police Cruiser alternating flashing red & blue roof beacons when occupied!
    if (this.policeBeaconLMat && this.policeBeaconRMat) {
      if (occupied) {
        this._sirenFlashTime += dt * 10.5;
        const redOn = Math.sin(this._sirenFlashTime) >= 0;
        this.policeBeaconLMat.emissiveIntensity = redOn ? 4.2 : 0.35;
        this.policeBeaconRMat.emissiveIntensity = redOn ? 0.35 : 4.2;
        if (this.policeBeaconGlowLMat && this.policeBeaconGlowRMat) {
          this.policeBeaconGlowLMat.opacity = redOn ? 0.72 : 0.06;
          this.policeBeaconGlowRMat.opacity = redOn ? 0.06 : 0.72;
        }
      } else {
        this.policeBeaconLMat.emissiveIntensity = 0.55;
        this.policeBeaconRMat.emissiveIntensity = 0.55;
        if (this.policeBeaconGlowLMat && this.policeBeaconGlowRMat) {
          this.policeBeaconGlowLMat.opacity = 0.12;
          this.policeBeaconGlowRMat.opacity = 0.12;
        }
      }
    }
  }

  _addSeatedCarInteriorAndDriver({
    track,
    darkTrimMat,
    chromeMat,
    mirrorGlassMat,
    leatherMat,
    dashMat,
    gaugeMat,
    seatY = 0.66,
    seatZ = -0.20,
    dashY = 0.92,
    dashZ = 0.56,
    driverYOffset = 0.0,
    rvY = 1.26,
    rvZ = 0.28,
    isSUV = false,
    kx = 1,
  }) {
    const interior = new THREE.Group();

    const dash = new THREE.Mesh(
      track(new THREE.BoxGeometry(isSUV ? 1.56 : 1.44, 0.22, 0.34)),
      dashMat || darkTrimMat
    );
    dash.position.set(0, dashY, dashZ);
    const gauge = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.46, 0.11)),
      gaugeMat || darkTrimMat
    );
    gauge.position.set(-0.42, dashY + 0.03, dashZ - 0.175);
    gauge.rotation.y = Math.PI;
    interior.add(dash, gauge);

    // Steering wheel
    this.steeringWheelPivot = new THREE.Group();
    this.steeringWheelPivot.position.set(-0.42, dashY + 0.03, dashZ - 0.30);
    this.steeringWheelPivot.rotation.order = 'XYZ';
    this.steeringWheelPivot.rotation.x = -0.32;
    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.15, 0.018, 8, 16)), darkTrimMat);
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 10)), chromeMat);
    hub.rotation.x = Math.PI / 2;
    this.steeringWheelPivot.add(rim, hub);
    interior.add(this.steeringWheelPivot);

    // Rearview mirror
    const rvStem = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.08, 0.025)), darkTrimMat);
    rvStem.position.set(0, rvY + 0.04, rvZ);
    const rvHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.06, 0.03)), darkTrimMat);
    rvHousing.position.set(0, rvY, rvZ);
    const rvGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.22, 0.048)), mirrorGlassMat || chromeMat);
    rvGlass.position.set(0, rvY, rvZ - 0.016);
    rvGlass.rotation.y = Math.PI;
    interior.add(rvStem, rvHousing, rvGlass);

    // Bucket seats
    const bucketGeo = track(createSportBucketSeatGeometry(isSUV ? 0.48 : 0.44));
    for (const sx of [-0.43, 0.43]) {
      const seat = new THREE.Mesh(bucketGeo, leatherMat || darkTrimMat);
      seat.position.set(sx, seatY - 0.12, seatZ);
      interior.add(seat);
    }
    interior.scale.x = kx;
    this.chassisGroup.add(interior);

    // Seated 1986 Night Courier Driver Bust
    this.seatedDriver = new THREE.Group();
    const courierTex = track(createOutfitFabricTexture('#2b2f3a', '#ffb020', true));
    const courierMat = track(
      new THREE.MeshStandardMaterial({ map: courierTex, roughness: 0.56, metalness: 0.04 })
    );
    const driverSkinMat = track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.54 }));
    const driverHairMat = track(
      new THREE.MeshStandardMaterial({ color: '#1b1411', roughness: 0.54, metalness: 0.08 })
    );
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.14, 0.28, 10)), courierMat);
    torso.scale.set(1.16, 1.0, 0.72);
    torso.position.set(-0.42, 0.87 + driverYOffset, seatZ + 0.02);

    this.driverHeadGroup = new THREE.Group();
    this.driverHeadGroup.position.set(-0.42, 1.15 + driverYOffset, seatZ + 0.03);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 10, 8)), driverSkinMat);
    head.scale.set(0.92, 1.05, 0.98);
    const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.135, 10, 8)), driverHairMat);
    hair.scale.set(0.96, 0.76, 1.08);
    hair.position.set(0, 0.06, -0.015);
    const shades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.19, 0.045, 0.02)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.92, roughness: 0.1 }))
    );
    shades.position.set(0, 0.01, 0.115);
    this.driverHeadGroup.add(head, hair, shades);

    this.driverArmsGroup = new THREE.Group();
    this.driverArmsGroup.position.set(-0.42, dashY + 0.03, dashZ - 0.30);
    const armGeo = track(new THREE.CapsuleGeometry(0.036, 0.24, 4, 8));
    armGeo.rotateX(Math.PI / 2 - 0.08);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, driverSkinMat);
      arm.position.set(side * 0.14, 0.0, -0.15);
      this.driverArmsGroup.add(arm);
    }

    this.seatedDriver.add(torso, this.driverHeadGroup, this.driverArmsGroup);
    this.seatedDriver.visible = false;
    this.seatedDriver.scale.x = kx;
    this.chassisGroup.add(this.seatedDriver);
    this._registerLightMeshes();
  }

  getHitMeshes() {
    const meshes = [];
    this.chassisGroup.traverse((obj) => {
      if (obj.isMesh && obj !== this.contactShadow && obj !== this.underglowPlane) {
        meshes.push(obj);
      }
    });
    return meshes;
  }

  dispose() {
    for (const d of this.disposables) {
      d.dispose?.();
    }
  }
}

export function createVehicleRig(options) {
  return new VehicleRig(options);
}
