import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { copyRig } from './renderCost.js';
import { NIGHT } from './NightLight.js';
import { bakeParts, rbox } from './VehicleParts.js';
import { addHalos, bladeDisc, curve, foamTexture, shell, wakeGeometry, wakeMaterial } from './CraftShapes.js';
import { detailCraft } from './CraftDetails.js';
import { createLicensePlateTexture } from './ProceduralTextures.js';
import { SMALL_CRAFT, buildLandVehicle, buildSmallCraft, landWheelRadius } from './LandVehicles.js';
import { isBikeModel, isBoatModel, getVehicleSpec } from '../config/vehicleSpecs.js';

// Aircraft, tank and speedboat are built here; every other vehicle comes from LandVehicles.js
// (+Z is vehicle forward, +Y is up, X is width)

let sharedContactShadowTex = null;
function getContactShadowTexture() {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d', { willReadFrequently: true });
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
  const ctx = c.getContext('2d', { willReadFrequently: true });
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
  const ctx = c.getContext('2d', { willReadFrequently: true });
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
  const ctx = c.getContext('2d', { willReadFrequently: true });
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
    const ctx = c.getContext('2d', { willReadFrequently: true });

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
    const ctx = c.getContext('2d', { willReadFrequently: true });

    ctx.clearRect(0, 0, 512, 128); // only the markings: the camouflage shows round them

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
    ctx.fillText('BULWARK • 86-SM', 270, 96);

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
  return toCreasedNormals(geo, 0.8);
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
  return toCreasedNormals(geo, 0.8);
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
  return toCreasedNormals(geo, 0.8);
}

// Sculpted 1986 Bell 206 JetRanger / Solmar Heron Lower Cabin Hull & Aft Turbine Cowling (+Z forward, +Y up)
// Smooth bodies as rows of [z, halfWidth, bottom, top]
const HERON_BODY = shell([[-1.82, 0.12, 1.45, 1.72], [-1.35, 0.5, 0.92, 2.0], [-0.8, 0.68, 0.66, 2.04], [-0.44, 0.73, 0.63, 2.02], [-0.3, 0.73, 0.62, 1.16], [0.9, 0.72, 0.62, 1.14], [1.55, 0.64, 0.64, 1.24], [2.1, 0.46, 0.72, 1.22], [2.45, 0.22, 0.88, 1.14], [2.56, 0.03, 1.0, 1.1]], { top: 3.4, bottom: 2.8 });
const HERON_CANOPY = shell([[-0.44, 0.72, 1.1, 2.04], [0.3, 0.71, 1.1, 2.07], [0.95, 0.66, 1.1, 1.98], [1.5, 0.55, 1.18, 1.68], [1.95, 0.36, 1.18, 1.28]], { top: 2.4, half: true });
const HERON_ENGINE = shell([[-2.05, 0.14, 2.05, 2.3], [-1.4, 0.4, 2.0, 2.42], [-0.2, 0.44, 2.0, 2.42], [0.45, 0.3, 2.0, 2.34], [0.8, 0.06, 2.03, 2.14]], { top: 2.8, bottom: 4 });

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
  return toCreasedNormals(geo, 0.8);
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

  // Sections every 20 cm on smooth curves through the stations, so the hull has no flat panels
  const zs = stations.map((st) => st[0]);
  const lines = [1, 2, 3, 4, 5].map((k) => curve(zs, stations.map((st) => st[k])));
  const rows = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const [a, b] = [stations[i], stations[i + 1]];
    const n = Math.max(1, Math.round((b[0] - a[0]) / 0.2));
    for (let j = 0; j < n; j++) {
      const z = a[0] + ((b[0] - a[0]) * j) / n;
      rows.push([z, ...lines.map((f) => f(z)), a[6] + ((b[6] - a[6]) * j) / n]);
    }
  }
  rows.push(stations.at(-1));

  // Profile points per section, ordered for outward right-hand normals:
  // keel -> stbd deadrise -> chine -> topside -> sheer -> inner lip -> well -> centre, then port
  const ringLen = 17;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (const [z, w, yKeel, yChine, ySheer, yDeck, drop] of rows) {
    const wChine = w * (0.88 - 0.1 * THREE.MathUtils.smoothstep(z, 1.3, 2.7)); // a step here pinched the bow
    const yWell = drop > 0 ? ySheer - drop : yDeck - 0.01;
    const yCenter = drop > 0 ? ySheer - drop - 0.01 : yDeck;
    const yLip = drop > 0 ? ySheer + 0.015 : ySheer + 0.025;
    const vCoord = (z + 3.12) / 6.80;

    const side = [
      [wChine * 0.52, yKeel + (yChine - yKeel) * 0.46],
      [wChine, yChine],
      [(wChine + w) / 2, (yChine + ySheer) / 2 - 0.03],
      [w, ySheer - 0.055],
      [w * 0.96, ySheer],
      [w * 0.78, yLip],
      [w * 0.72, yWell],
    ];
    const ring = [[0, yKeel], ...side, [0, yCenter], ...side.slice().reverse().map(([x, y]) => [-x, y]), [0, yKeel]];

    for (let pi = 0; pi < ringLen; pi++) {
      positions.push(ring[pi][0], ring[pi][1], z);
      uvs.push(pi / (ringLen - 1), vCoord);
    }
  }

  // Loft quads between consecutive sections (outward winding)
  for (let si = 0; si < rows.length - 1; si++) {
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
  const lastRow = (rows.length - 1) * ringLen;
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
  return toCreasedNormals(geo, 0.55); // the chine must stay a crisp line from stern to bow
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
  return toCreasedNormals(geo, 0.8);
}

// 1986 80s Marlin Racing Hull Side Graphic ("MARLIN • SOLMAR 86" + Hot-Pink & Cyan Lightning Stripes)
let sharedSqualoSideCanvas = null;
function createSqualoSideGraphicTexture() {
  if (!sharedSqualoSideCanvas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d', { willReadFrequently: true });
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
// Both propeller planes share a body; the land plane sits a little lower
const PELICAN_BODY = shell([[-3.24, 0.06, 1.42, 1.58], [-2.5, 0.22, 1.3, 1.66], [-1.05, 0.52, 0.92, 1.88], [-0.46, 0.66, 0.88, 2.04], [-0.32, 0.67, 0.88, 1.34], [1.42, 0.66, 0.88, 1.32], [1.72, 0.62, 0.88, 1.58], [2.6, 0.52, 0.94, 1.64], [3.28, 0.36, 1.14, 1.56]], { top: 3, bottom: 3 });
const PELICAN_CANOPY = shell([[-0.46, 0.64, 1.3, 2.05], [0.9, 0.62, 1.3, 2.04], [1.3, 0.6, 1.32, 1.86], [1.75, 0.5, 1.48, 1.58]], { top: 3.5, half: true });
// Float with the hydrodynamic step of a real one
const PELICAN_FLOAT = shell([[-1.65, 0.14, 0.1, 0.42], [-1.05, 0.21, 0.04, 0.44], [-0.2, 0.22, 0.03, 0.45], [-0.14, 0.22, 0.0, 0.45], [0.75, 0.22, 0.0, 0.46], [1.55, 0.18, 0.04, 0.46], [2.08, 0.1, 0.16, 0.45], [2.36, 0.015, 0.35, 0.43]], { top: 5, bottom: 1.4 });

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
  return toCreasedNormals(geo, 0.8);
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
  return toCreasedNormals(geo, 0.8);
}

// 4. Fort Calder Kestrel Military Attack Helicopter Fuselage (+Z forward, +Y up)
const KESTREL_BODY = shell([[-2.1, 0.25, 1.2, 1.65], [-1.4, 0.5, 0.85, 2.02], [-0.5, 0.57, 0.74, 2.08], [-0.36, 0.57, 0.74, 1.44], [0.84, 0.56, 0.74, 1.44], [1.12, 0.54, 0.74, 1.28], [2.05, 0.4, 0.8, 1.28], [2.74, 0.14, 0.98, 1.18]], { top: 4.5, bottom: 4 });
const KESTREL_CANOPY = shell([[-0.44, 0.47, 1.4, 2.08], [0.7, 0.45, 1.4, 2.08], [0.98, 0.43, 1.4, 1.78], [1.15, 0.42, 1.25, 1.76], [1.56, 0.38, 1.25, 1.72], [2.04, 0.3, 1.25, 1.29]], { top: 3.4, half: true });
const KESTREL_BOOM = shell([[-5.66, 0.1, 1.44, 1.66], [-3.6, 0.15, 1.36, 1.74], [-1.75, 0.21, 1.3, 1.8]], { top: 3.4, bottom: 3.4 });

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
  return toCreasedNormals(geo, 0.8);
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

const BLINKER_MAT = new THREE.MeshBasicMaterial({ color: '#ffae1f', toneMapped: false });
const blinkers = new Map(); // model -> [right side, left side] lamp pairs, shared by every car of that model

// Where the body ends at lamp height, felt for once per model with four rays against the body itself
function blinkerGeometry(rig, side) {
  let pair = blinkers.get(rig.model);
  if (!pair) {
    const inverse = rig.chassisGroup.matrixWorld;
    rig.group.updateMatrixWorld(true);
    const bodies = rig.chassisGroup.children.filter((o) => o.isMesh && o !== rig.contactShadow && o !== rig.underglowPlane);
    const wheels = rig.frontWheelPivots[0];
    const x = Math.max(0.55, Math.abs(wheels?.position.x || 0.75) - 0.05);
    const ray = new THREE.Raycaster();
    const end = (sx, dir) => {
      ray.set(new THREE.Vector3(sx * x, 0.66, dir * 12).applyMatrix4(inverse), new THREE.Vector3(0, 0, -dir).transformDirection(inverse));
      const hit = ray.intersectObjects(bodies, true).find((h) => h.object.visible);
      return hit ? rig.chassisGroup.worldToLocal(hit.point).z + dir * 0.02 : dir * 2;
    };
    pair = [-1, 1].map((sx) => mergeGeometries([1, -1].map((dir) => new THREE.BoxGeometry(0.2, 0.11, 0.05).translate(sx * x, 0.66, end(sx, dir)))));
    blinkers.set(rig.model, pair);
  }
  return pair[side > 0 ? 1 : 0];
}

export class VehicleRig {
  constructor({ id, model = 'infernus', name = 'Vulcano GT', color, neon = '#00f0ff', isTemplate = false, driverStyle }) {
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
    this.driverStyle = driverStyle;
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
        color: '#1d3853',
        roughness: 0.08,
        metalness: 0.72,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.9,
        transparent: true,
        opacity: isSedan ? 0.5 : 0.56,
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
      plate: track(createLicensePlateTexture({ cruiser: 'SPD 86', swat: 'SWAT 86', vcpd: 'SPD 12' }[model] || `SM ${(model.length * 97 + model.charCodeAt(0) * 13) % 900 + 100}`)),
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
      new THREE.MeshStandardMaterial({ color: '#6e7a4c', roughness: 0.64, metalness: 0.25 })
    );
    const gunSteelMat = track(
      new THREE.MeshStandardMaterial({ color: '#6a6f62', roughness: 0.4, metalness: 0.35 })
    );
    const treadMat = track(
      new THREE.MeshStandardMaterial({ color: '#45433f', roughness: 0.88, metalness: 0.2 })
    );
    const cleatMat = track(
      new THREE.MeshStandardMaterial({ color: '#5c5e60', roughness: 0.72, metalness: 0.25 })
    );
    const insigniaTex = track(createRhinoInsigniaTexture());
    const insigniaMat = track(
      new THREE.MeshStandardMaterial({ map: insigniaTex, alphaTest: 0.3, roughness: 0.54, metalness: 0.22 })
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
    const roadWheelGeo = track(new THREE.CylinderGeometry(0.27, 0.27, 0.44, 16)); // inside the tyre, so its rubber shows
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

    const muzzleBrake = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.15, 0.46, 14)), gunSteelMat);
    muzzleBrake.rotation.x = Math.PI / 2;
    muzzleBrake.position.set(0, 0.48, 4.24);
    // Side ports of the brake
    const muzzlePorts = [4.16, 4.32].map((z) => {
      const port = new THREE.Mesh(track(new THREE.BoxGeometry(0.31, 0.09, 0.08)), wheelWellMat);
      port.position.set(0, 0.48, z);
      return port;
    });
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
      muzzleBore,
      ...muzzlePorts
    );

    this._seatDriver(this.turretPivot, [0, 0.28, 0], null, [-0.34, 1.0, -0.22]);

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
        opacity: 0.42,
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
    const lowerFuselage = new THREE.Mesh(track(HERON_BODY.geo(46, 30)), paintMat);
    lowerFuselage.castShadow = true;
    lowerFuselage.receiveShadow = true;
    this.chassisGroup.add(lowerFuselage);

    const doghouse = new THREE.Mesh(track(HERON_ENGINE.geo(24, 22)), paintMat);
    const line = (points, r, mat) => this.chassisGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 2, r, 5)), mat));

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

    // Two-tone stripes and door handles lying on the body
    for (const side of [-1, 1]) {
      line(HERON_BODY.level(0.98, side, -1.4, 2.4, 0.006), 0.045, accentStripeMat);
      line(HERON_BODY.level(0.86, side, -1.0, 2.25, 0.006), 0.022, cyanAccentMat);
      const doorHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.025, 0.14)), chromeMat);
      doorHandle.position.set(side * 0.73, 1.08, 0.18);
      this.chassisGroup.add(doorHandle);
    }
    line(HERON_BODY.hoop(2.22, -1.7, 1.7, 0.006), 0.04, accentStripeMat);
    this.chassisGroup.add(doghouse);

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

    this._seatDriver(this.chassisGroup, [0.36, 1.56, 0.44], [0.36, 1.32, 0.74]);

    // === 3. PANORAMIC TINTED BUBBLE COCKPIT CANOPY GLASS & MULLION FRAMES ===
    const canopyGlass = new THREE.Mesh(track(HERON_CANOPY.geo(28, 26)), canopyGlassMat);
    this.chassisGroup.add(canopyGlass);

    // Windscreen mullion, door posts and sill frames following the glass
    line(HERON_CANOPY.run(0, 0.3, 1.95, 0.008), 0.022, darkTrimMat);
    for (const z of [-0.42, 0.3]) line(HERON_CANOPY.hoop(z, -Math.PI / 2, Math.PI / 2, 0.008), 0.032, paintMat);
    for (const side of [-1, 1]) line(HERON_CANOPY.run((side * Math.PI) / 2, -0.42, 1.95, 0.004), 0.026, paintMat);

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

      // Rear skid cap & a boarding board from strut to strut (a short plate hung in the air)
      const endCap = new THREE.Mesh(track(new THREE.SphereGeometry(skidRadius, 8, 8)), chromeMat);
      endCap.position.set(sx, skidRadius, -1.56);
      const stepPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.03, 1.72)), alloyMat);
      stepPlate.position.set(sx - side * 0.12, 0.34, 0.01);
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
        vertexColors: true,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const blurDisc = new THREE.Mesh(track(bladeDisc(4.38, 2)), this.rotorBlurMat);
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
    portLightSide.position.set(-0.74, 1.18, 0.12);
    const stbdLightSide = new THREE.Mesh(navBulbGeo, navGreenMat);
    stbdLightSide.position.set(0.74, 1.18, 0.12);
    const tailWhiteLight = new THREE.Mesh(navBulbGeo, strobeWhiteMat);
    tailWhiteLight.position.set(0, 1.62, -6.02);

    // White Gimbaled Belly Searchlight under Nose Chin
    const searchBracket = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 8)), darkTrimMat);
    searchBracket.position.set(0, 0.71, 1.96);
    const searchHousing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.1, 0.18, 14)), darkTrimMat);
    searchHousing.rotation.x = Math.PI / 2 + 0.34;
    searchHousing.position.set(0, 0.64, 1.98);
    const searchLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 14)), this.headlightMat);
    searchLens.rotation.x = Math.PI / 2 + 0.34;
    searchLens.position.set(0, 0.61, 2.065);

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
        opacity: 0.42,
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
    addHalos(this, track, [
      [-0.98, 1.62, -4.02, '#ff2a3a', 0.8], [0.98, 1.62, -4.02, '#2ee06a', 0.8], [-0.76, 1.18, 0.12, '#ff2a3a', 0.6], [0.76, 1.18, 0.12, '#2ee06a', 0.6],
      [0, 1.62, -6.02, '#e0f2fe', 0.8], [0, 2.67, -5.94, '#ff2a3a', 1.0], [0, 1.45, 1.1, '#ffb45e', 1.4, 0.45],
    ]);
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
      new THREE.MeshStandardMaterial({ color: '#a8743f', roughness: 0.72, metalness: 0.04 })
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
        alphaTest: 0.4, // its empty pixels wrote depth and cut a square hole in the foam behind
        roughness: 0.18,
        metalness: 0.2,
        clearcoat: 0.9,
      })
    );
    const ray = new THREE.Raycaster();
    for (const side of [-1, 1]) {
      // Laid on the slanting flank vertex by vertex: a flat plate stood off the hull like a hanging sign
      const geo = track(new THREE.PlaneGeometry(3.2, 0.42, 16, 3).rotateY((side * Math.PI) / 2).translate(side * 1.045, 0.66, -0.78));
      const pos = geo.attributes.position;
      const from = new THREE.Vector3();
      const inward = new THREE.Vector3(-side, 0, 0);
      for (let i = 0; i < pos.count; i++) {
        ray.set(from.set(side * 3, pos.getY(i), pos.getZ(i)), inward);
        const hit = ray.intersectObject(hull, false)[0];
        if (hit) pos.setX(i, hit.point.x + side * 0.008);
      }
      geo.computeVertexNormals();
      this.chassisGroup.add(new THREE.Mesh(geo, sideGraphicMat));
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

    // Foredeck cleat (the bow grab rails with their stanchions are in CraftDetails)
    const bowCleat = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.04, 0.06)), chromeMat);
    bowCleat.position.set(0, 1.03, 3.04);

    this.chassisGroup.add(deckStripePink, deckStripeCyan, aftSunpadStripeL, aftSunpadStripeR, bowCleat);

    // === 2. WRAPAROUND TINTED WINDSCREEN ===
    const sweep = new THREE.CatmullRomCurve3([[-0.8, -0.62], [-0.82, -0.1], [-0.68, 0.34], [0, 0.55], [0.68, 0.34], [0.82, -0.1], [0.8, -0.62]].map(([x, z]) => new THREE.Vector3(x, 0.975, z)));
    const screenPos = [];
    const screenIndex = [];
    const lip = [];
    for (let i = 0; i <= 28; i++) {
      const p = sweep.getPoint(i / 28);
      const h = 0.07 + 0.27 * Math.sin((Math.PI * i) / 28) ** 0.6;
      const top = new THREE.Vector3(p.x * 0.95, p.y + h, p.z - h * 0.6);
      lip.push(top);
      screenPos.push(p.x, p.y, p.z, top.x, top.y, top.z);
      if (i) screenIndex.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1, i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); // seen from both sides
    }
    const screenGeo = track(new THREE.BufferGeometry());
    screenGeo.setAttribute('position', new THREE.Float32BufferAttribute(screenPos, 3));
    screenGeo.setIndex(screenIndex);
    screenGeo.computeVertexNormals();
    this.chassisGroup.add(new THREE.Mesh(screenGeo, glassMat));
    this.chassisGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 40, 0.018, 6)), chromeMat));

    // Teak swim deck across the whole transom: two loose steps read as floating planks
    const swimDeck = new THREE.Mesh(track(rbox(1.9, 0.08, 0.34, 0.035)), deckFloorMat);
    swimDeck.position.set(0, 0.34, -3.24);
    this.chassisGroup.add(swimDeck);
    const slatGeo = track(new THREE.BoxGeometry(1.76, 0.006, 0.014));
    for (const dz of [-0.09, 0, 0.09]) {
      const slat = new THREE.Mesh(slatGeo, darkTrimMat);
      slat.position.set(0, 0.382, -3.24 + dz);
      this.chassisGroup.add(slat);
    }

    // === 3. OPEN RECESSED COCKPIT, PADDED LOUNGE BENCH, MARINE HELM & SEATED COURIER ===
    const cockpitSole = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.04, 1.88)), deckFloorMat);
    cockpitSole.position.set(0, 0.56, -0.66);

    // Aft Padded Sunpad Cushion & Wraparound Marine Vinyl Lounge Bench
    const sunpad = new THREE.Mesh(track(rbox(1.46, 0.11, 1.18, 0.05)), marineVinylMat);
    sunpad.position.set(0, 0.97, -2.38);
    const rearBenchSeat = new THREE.Mesh(track(rbox(1.42, 0.16, 0.46, 0.07)), marineVinylMat);
    rearBenchSeat.position.set(0, 0.67, -1.34);
    const rearBenchBack = new THREE.Mesh(track(rbox(1.42, 0.36, 0.15, 0.07)), marineVinylMat);
    rearBenchBack.position.set(0, 0.88, -1.56);
    rearBenchBack.rotation.x = -0.16;
    const rearBenchPiping = new THREE.Mesh(track(new THREE.BoxGeometry(1.44, 0.055, 0.15)), marineAccentMat);
    rearBenchPiping.position.set(0, 1.02, -1.58);

    // Twin Offshore Bolster Racing Seats (Port Co-Pilot & Starboard Captain Helm!)
    for (const sx of [-0.38, 0.38]) {
      const sBase = new THREE.Mesh(track(rbox(0.46, 0.16, 0.44, 0.07)), marineVinylMat);
      sBase.position.set(sx, 0.68, -0.62);
      const sBack = new THREE.Mesh(track(rbox(0.44, 0.44, 0.13, 0.06)), marineVinylMat);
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

    this._seatDriver(this.chassisGroup, [helmX, 1.25, -0.62], [helmX, 0.98, -0.16]); // with arms: the helmsman had none

    // === 4. TWIN CHROME V8 STERN OUTBOARD ENGINES + SPINNING PROPELLERS + EXHAUSTS ===
    const bulletGeo = track(createOutboardBulletGeometry());
    const bladeGeo = track(new THREE.BoxGeometry(0.042, 0.13, 0.018));
    const thruPipeGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12));
    thruPipeGeo.rotateX(Math.PI / 2);
    // A rounded motor hood, its two racing bands lying on it, and a streamlined leg
    const hood = shell([[-0.34, 0.07, 0.36, 0.6], [-0.24, 0.17, 0.3, 0.76], [-0.02, 0.2, 0.28, 0.84], [0.18, 0.17, 0.3, 0.79], [0.27, 0.06, 0.4, 0.64]], { top: 2.6, bottom: 3 });
    const hoodGeo = track(hood.geo(14, 18));
    const band = (y) => track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
      [...hood.level(y, 1, 0.24, -0.31, 0.004, 10), ...hood.level(y, -1, -0.31, 0.24, 0.004, 10)].map((p) => new THREE.Vector3(...p)), true), 40, 0.017, 5, true));
    const bandGeo = band(0.55);
    const subBandGeo = band(0.49);
    const legGeo = track(new THREE.CylinderGeometry(0.085, 0.055, 0.64, 10));
    legGeo.scale(0.75, 1, 1.6);

    for (const sx of [-0.42, 0.42]) {
      const ob = new THREE.Group();
      ob.position.set(sx, 0.56, -3.32);

      // Transom chrome clamp bracket
      const clamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.34, 0.24)), chromeMat);
      clamp.position.set(0, 0.10, 0.14);

      // Cowling hood with pink and cyan racing bands, air slots on top, and the leg below
      const cowl = new THREE.Mesh(hoodGeo, outboardCowlMat);
      const cowlBand = new THREE.Mesh(bandGeo, pinkStripeMat);
      const cowlSubBand = new THREE.Mesh(subBandGeo, cyanStripeMat);
      const slotGeo = track(new THREE.BoxGeometry(0.17, 0.01, 0.022));
      for (const z of [-0.14, -0.08, -0.02]) {
        const slot = new THREE.Mesh(slotGeo, chromeMat);
        slot.position.set(0, 0.838, z);
        ob.add(slot);
      }
      const leg = new THREE.Mesh(legGeo, alloyMat);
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

      ob.add(clamp, cowl, cowlBand, cowlSubBand, leg, cavPlate, bullet, skeg, propGroup);
      this.chassisGroup.add(ob);

      // Twin Chrome V8 Thru-Hull Stern Exhaust Pipes
      const exPipe = new THREE.Mesh(thruPipeGeo, chromeMat);
      exPipe.position.set(sx * 1.85, 0.56, -3.14);
      this.chassisGroup.add(exPipe);
    }

    // === 5. WAKE AND ROOSTER TAIL: lies on the water, so it does not roll with the hull ===
    this.waterJetFoam = new THREE.Mesh(track(wakeGeometry({ length: 8, from: 1.7, to: 4.6, tail: 1.1 })), track(wakeMaterial()));
    this.waterJetFoam.position.z = -3.4;
    this.waterJetFoam.visible = false;
    this.group.add(this.waterJetFoam);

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
      dl.position.set(side * 0.2, 0.84, 3.04); // sunk into the bow, not hanging beside it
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
        opacity: 0.42,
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
    // Bow side lights, the stern lantern and the glow of the dash
    addHalos(this, track, [
      [-0.13, 1.05, 3.27, '#ff2a3a', 0.4], [0.13, 1.05, 3.27, '#2ee06a', 0.4], [-0.76, 1.45, -2.98, '#e0f2fe', 0.45, 0.6], [0, 1.05, 0.55, '#7fd8ff', 0.9, 0.35], // the stern lamp faces the driving camera: keep it soft
    ]);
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
    const fuselage = new THREE.Mesh(track(PELICAN_BODY.geo(56, 30)), paintMat);

    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    this.chassisGroup.add(fuselage);

    // Cabin roof wing saddle & upper fuselage dorsal spine
    const cabinRoof = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.12, 1.54)), paintMat);
    cabinRoof.position.set(0, 2.05, 0.28);
    this.chassisGroup.add(cabinRoof);

    // Racing stripes lying on the body
    const line = (points, r, mat) => this.chassisGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 2, r, 5)), mat));
    for (const side of [-1, 1]) {
      line(PELICAN_BODY.level(1.18, side, -2.5, 3.2, 0.004).map(([x, y, z]) => [x, y + 0.0, z]), 0.036, pinkStripeMat);
      line(PELICAN_BODY.level(1.09, side, -2.2, 3.1, 0.004).map(([x, y, z]) => [x, y + 0.0, z]), 0.018, cyanStripeMat);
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
    const pontoonGeo = track(PELICAN_FLOAT.geo(40, 20));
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

    this._seatDriver(this.chassisGroup, [-0.30, 1.61, 0.42], [-0.30, 1.37, 0.72]);

    // Tinted Panoramic Front Windshield & Side Cabin Windows + Mullions
    const canopy = new THREE.Mesh(track(PELICAN_CANOPY.geo(26, 24)), canopyGlassMat);
    canopy.position.y = 0.0;
    this.chassisGroup.add(canopy);
    const frame = (points, r, mat) => line(points.map(([x, y, z]) => [x, y + 0.0, z]), r, mat);
    frame(PELICAN_CANOPY.run(0, 0.9, 1.75, 0.006), 0.022, darkTrimMat);
    for (const z of [-0.44, 0.3, 0.92]) frame(PELICAN_CANOPY.hoop(z, -Math.PI / 2, Math.PI / 2, 0.008), 0.028, paintMat);
    for (const side of [-1, 1]) frame(PELICAN_CANOPY.run((side * Math.PI) / 2, -0.46, 1.74, 0.006), 0.024, paintMat);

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
        vertexColors: true,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const propBlurDisc = new THREE.Mesh(track(bladeDisc(0.95, 2).rotateX(Math.PI / 2)), this.propBlurMat);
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
        opacity: 0.42,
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
    addHalos(this, track, [
      [-4.8, 2.17, 0.53, '#ff2a3a', 0.9], [4.8, 2.17, 0.53, '#2ee06a', 0.9],
      [0, 2.71, -3.14, '#ff2a3a', 0.8], [0, 1.58, -3.4, '#e0f2fe', 0.7], [0, 1.65, 0.8, '#ffb45e', 1.4, 0.4],
    ]);
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);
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
    const fuselage = new THREE.Mesh(track(KESTREL_BODY.geo(40, 28)), paintMat);
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    this.chassisGroup.add(fuselage);

    for (const side of [-1, 1]) {
      const sponson = new THREE.Mesh(track(rbox(0.28, 0.38, 2.35, 0.13)), paintMat);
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
    const canopy = new THREE.Mesh(track(KESTREL_CANOPY.geo(28, 20)), canopyGlassMat);
    this.chassisGroup.add(canopy);
    // Armoured frames round the two cockpits
    const frame = (points, r) => this.chassisGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 2, r, 5)), gunmetalMat));
    for (const z of [1.56, 0.98, 0.7, -0.42]) frame(KESTREL_CANOPY.hoop(z, -Math.PI / 2, Math.PI / 2, 0.006), 0.026);
    for (const side of [-1, 1]) {
      frame(KESTREL_CANOPY.run((side * Math.PI) / 2, -0.42, 2.04, 0.004), 0.026);
      frame(KESTREL_CANOPY.run(side * 0.62, -0.42, 2.04, 0.004), 0.018);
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

    this._seatDriver(this.chassisGroup, [0, 1.94, 0.32], [0, 1.72, 0.62]);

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
    const tailBoom = new THREE.Mesh(track(KESTREL_BOOM.geo(16, 18)), paintMat);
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
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    const blurDisc = new THREE.Mesh(track(bladeDisc(4.6, 4)), this.rotorBlurMat);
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
        opacity: 0.42,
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
    addHalos(this, track, [
      [-2.04, 1.2, 0.34, '#ff2a3a', 0.7], [2.04, 1.2, 0.34, '#2ee06a', 0.7],
      [0, 2.74, -5.7, '#ff2a3a', 0.9], [0, 1.9, 0.5, '#7fd8b0', 1.0, 0.4], [0, 1.75, 1.45, '#7fd8b0', 0.8, 0.35],
    ]);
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
    const fuselage = new THREE.Mesh(track(PELICAN_BODY.geo(56, 30)), paintMat);
    fuselage.position.y = -0.06;
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    this.chassisGroup.add(fuselage);

    const cabinRoof = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.12, 1.50)), paintMat);
    cabinRoof.position.set(0, 1.98, 0.28);
    this.chassisGroup.add(cabinRoof);

    // Racing stripes lying on the body
    const line = (points, r, mat) => this.chassisGroup.add(new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 2, r, 5)), mat));
    for (const side of [-1, 1]) {
      line(PELICAN_BODY.level(1.18, side, -2.5, 3.2, 0.004).map(([x, y, z]) => [x, y + -0.06, z]), 0.036, pinkStripeMat);
      line(PELICAN_BODY.level(1.09, side, -2.2, 3.1, 0.004).map(([x, y, z]) => [x, y + -0.06, z]), 0.018, cyanStripeMat);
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

    this._seatDriver(this.chassisGroup, [-0.28, 1.54, 0.42], [-0.28, 1.30, 0.72]);

    const canopy = new THREE.Mesh(track(PELICAN_CANOPY.geo(26, 24)), canopyGlassMat);
    canopy.position.y = -0.06;
    this.chassisGroup.add(canopy);
    const frame = (points, r, mat) => line(points.map(([x, y, z]) => [x, y + -0.06, z]), r, mat);
    frame(PELICAN_CANOPY.run(0, 0.9, 1.75, 0.006), 0.022, darkTrimMat);
    for (const z of [-0.44, 0.3, 0.92]) frame(PELICAN_CANOPY.hoop(z, -Math.PI / 2, Math.PI / 2, 0.008), 0.028, paintMat);
    for (const side of [-1, 1]) frame(PELICAN_CANOPY.run((side * Math.PI) / 2, -0.46, 1.74, 0.006), 0.024, paintMat);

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
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
    );
    const propBlurDisc = new THREE.Mesh(track(bladeDisc(0.95, 2).rotateX(Math.PI / 2)), this.propBlurMat);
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
        opacity: 0.42,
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
    addHalos(this, track, [
      [-4.8, 2.10, 0.53, '#ff2a3a', 0.9], [4.8, 2.10, 0.53, '#2ee06a', 0.9],
      [0, 2.63, -3.14, '#ff2a3a', 0.8], [0, 1.50, -3.4, '#e0f2fe', 0.7], [0, 1.59, 0.8, '#ffb45e', 1.4, 0.4],
    ]);
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);
  }

  // The seat of an aircraft, boat or tank; CraftDetails puts the person in it
  _seatDriver(parent, head, arms, at) {
    this.seatedDriver = new THREE.Group();
    if (at) this.seatedDriver.position.set(...at);
    this.driverHeadGroup = new THREE.Group();
    this.driverHeadGroup.position.set(...head);
    this.seatedDriver.add(this.driverHeadGroup);
    if (arms) {
      this.driverArmsGroup = new THREE.Group();
      this.driverArmsGroup.position.set(...arms);
      this.seatedDriver.add(this.driverArmsGroup);
    }
    this.seatedDriver.visible = false;
    parent.add(this.seatedDriver);
  }

  _registerLightMeshes() {
    detailCraft(this);
    bakeParts(this);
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
    this._rest = this._lamps = -1; // updateVisuals has to look at the lamps again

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
      this.paintMat.color.set(this.paintMat.userData.coat || color);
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
    this._rest = -1;
    this.seatedDriver.visible = Boolean(occupied);
  }

  setNitroActive(active) {
    this._rest = -1;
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
      : new THREE.BoxGeometry(0.05, 0.34, 1.15, 1, 4, 8);

    // Deterministic crumpled-metal dent & scorch relief
    const pos = geo.attributes.position;
    const seed = zone === 'hood' ? 1.3 : zone === 'trunk' ? 3.7 : zone === 'left' ? 5.1 : 7.9;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // Narrowed towards its ends with a ragged edge, so it reads as a dent and not as a black plank
      if (isHorizontalPanel) {
        const crease = Math.sin(x * 7.4 + z * 5.8 + seed) * 0.022 + Math.cos(x * 13.0 - z * 9.5) * 0.012;
        pos.setY(i, y + crease);
        pos.setX(i, x * (1 - 0.45 * (z / 0.44) ** 2) + Math.sin(z * 23 + seed) * 0.04);
      } else {
        const dent = Math.sin(z * 6.4 + y * 9.2 + seed) * 0.024 + Math.cos(z * 11.5) * 0.010;
        pos.setX(i, x + dent);
        pos.setY(i, y * (1 - 0.8 * (z / 0.575) ** 2) + Math.sin(z * 17 + seed) * 0.035);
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

    // Two-wheelers have no panels for a slab to lie on: it hung in the air beside them
    if (isBikeModel(this.model) || this.model === 'jetski') return;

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
      overlay.position.set(0, ...(this.damageSpots?.hood || [0.86, 1.55]));
      overlay.rotation.set(-0.14 * nextLevel, 0, nextLevel >= 2 ? 0.03 : 0);
      overlay.scale.set(0.92 + nextLevel * 0.04, 1, 0.90 + nextLevel * 0.05);
    } else if (zone === 'trunk') {
      overlay.position.set(0, ...(this.damageSpots?.trunk || [0.86, -1.65]));
      overlay.rotation.set(0.14 * nextLevel, 0, nextLevel >= 2 ? -0.03 : 0);
      overlay.scale.set(0.92 + nextLevel * 0.04, 1, 0.90 + nextLevel * 0.05);
    } else if (zone === 'left') {
      overlay.position.set(-(this.damageSpots?.side ?? 0.96), 0.62, 0.0);
      overlay.rotation.set(0, 0, 0.04 * nextLevel);
      overlay.scale.set(1 + (nextLevel - 1) * 0.14, 0.88 + nextLevel * 0.06, 0.84 + nextLevel * 0.08);
    } else if (zone === 'right') {
      overlay.position.set(this.damageSpots?.side ?? 0.96, 0.62, 0.0);
      overlay.rotation.set(0, 0, -0.04 * nextLevel);
      overlay.scale.set(1 + (nextLevel - 1) * 0.14, 0.88 + nextLevel * 0.06, 0.84 + nextLevel * 0.08);
    }
  }

  resetDamageVisuals() {
    this._rest = -1;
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
    blink = 0,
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
    // A parked car that has come to rest looks the same next frame: leave it alone until something changes.
    // Boats and planes bob and a helicopter's rotor turns over, so those never rest
    if (!(speed || steer || occupied || nitro || drifting || airborne || braking || reversing || blink || this._restSpeed) &&
        !isBoat && !isPlane && !isHeli) {
      const rest = (this.headlightsOn ? 1 : 0) | (submerged ? 2 : 0) | (customUnderglow ? 4 : 0) | (this.zoneDamage.tires << 3);
      if (rest !== this._rest) {
        this._rest = rest;
        this._restSec = 0;
      } else if (this._restSec > 1.5) return; // by then every easing below has arrived
      this._restSec += safeDt;
    } else this._rest = -1;
    this._restSpeed = speed;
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
        foamTexture().offset.y = 1 - ((performance.now() / 1600) % 1); // foam streams aft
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
      p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steer * (isBike ? 0.26 : 0.45), steerLerp);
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
    const arms = this.driverArmsGroup;
    if (arms && isBike) {
      // Hands follow the turning grips while the shoulders stay in the jacket: a slant, not a turn
      const fork = this.frontWheelPivots[0];
      const sin = Math.sin(fork.rotation.y);
      const across = (arms.position.z - fork.position.z) * sin;
      arms.matrix.makeShear(0, -sin, 0, 0, across / -arms.userData.shoulder, 0).setPosition(across, arms.position.y, arms.position.z);
      arms.matrixWorldNeedsUpdate = true;
    } else if (arms) {
      // Only a little: a bigger turn about the wheel would pull the shoulders out of the body
      arms.rotation.z = THREE.MathUtils.lerp(arms.rotation.z, -steer * 0.12, steerLerp);
    }
    if (this.driverHeadGroup) {
      this.driverHeadGroup.rotation.y = THREE.MathUtils.lerp(
        this.driverHeadGroup.rotation.y,
        steer * 0.26,
        Math.min(1, dt * 10)
      );
    }

    if (blink || this.blinker) this._blink(blink, safeDt);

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
      // Weight shows: a tall heavy body leans and nods far more than a low sports car. Only the body moves, the wheels stay down
      const { mass, category } = getVehicleSpec(this.model);
      const soft = category === 'supercar' || category === 'sports' ? 0.75 : mass > 2000 ? 1.5 : 1.15;
      const speedFactor = THREE.MathUtils.clamp(speed / 16, -1, 1);
      const targetPitch = isAirborne
        ? 0
        : THREE.MathUtils.clamp(
            -accel * 0.0026 * soft + (nitro && occupied ? -0.022 : 0) + (drifting ? 0.014 : 0),
            -0.07,
            0.075
          );
      const targetRoll = isAirborne
        ? 0
        : THREE.MathUtils.clamp(steer * speedFactor * soft * (drifting ? 0.075 : 0.06), -0.095, 0.095);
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

    // Lamp colours are set only when a lamp changes: parsing them on every frame of every car cost real time
    const lamps = (lightsActive ? 1 : 0) | (this.headlightsOn ? 2 : 0) | (isBraking ? 4 : 0) | (isReversing ? 8 : 0) | (isSubmerged ? 16 : 0);
    if (lamps !== this._lamps) {
    this._lamps = lamps;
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

    const beamsShow = lightsActive && NIGHT[0] > 0.2; // a headlight's beam is nothing to see in daylight
    if (this.headlightBeams) {
      this.headlightBeams.visible = beamsShow;
    }
    for (const bm of this.beamMeshes) {
      bm.visible = beamsShow;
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

  // Turn signal: amber lamps at the two corners of one side. The mesh is made on first use and drawn only while lit
  _blink(side, dt) {
    if (isBikeModel(this.model)) return; // bikes have stalk lamps of their own; a box beside them floats
    this._blinkT = side ? (this._blinkT || 0) + dt : 0;
    const lit = Boolean(side) && this._blinkT % 0.7 < 0.4;
    if (!this.blinker) {
      if (!lit) return;
      this.blinker = new THREE.Mesh(blinkerGeometry(this, side), BLINKER_MAT);
      this.chassisGroup.add(this.blinker);
    }
    if (lit) this.blinker.geometry = blinkerGeometry(this, side);
    this.blinker.visible = lit;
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
