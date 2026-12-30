import * as THREE from 'three';
import { copyRig, mergeStaticMeshes } from './renderCost.js';
import { CharacterRig } from './CharacterMesh.js';
import { createLicensePlateTexture } from './ProceduralTextures.js';

// Soft radial additive glow texture for vivid flashing red/blue police siren halos
let sharedSirenHaloTex = null;
function getSirenHaloTexture() {
  if (sharedSirenHaloTex) return sharedSirenHaloTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(0.62, 'rgba(255, 255, 255, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  sharedSirenHaloTex = new THREE.CanvasTexture(c);
  return sharedSirenHaloTex;
}

// Soft elliptical ground contact shadow texture for land cruisers & SWAT vans (crisp even with shadows off!)
let sharedPoliceGroundShadowTex = null;
function getPoliceGroundShadowTexture() {
  if (sharedPoliceGroundShadowTex) return sharedPoliceGroundShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);

  ctx.save();
  ctx.scale(1, 2);
  const outer = ctx.createRadialGradient(64, 64, 14, 64, 64, 60);
  outer.addColorStop(0.0, 'rgba(5, 6, 12, 0.72)');
  outer.addColorStop(0.5, 'rgba(5, 6, 12, 0.48)');
  outer.addColorStop(0.78, 'rgba(5, 6, 12, 0.16)');
  outer.addColorStop(1.0, 'rgba(5, 6, 12, 0.0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();

  ctx.save();
  ctx.filter = 'blur(8px)';
  ctx.fillStyle = 'rgba(4, 5, 10, 0.48)';
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(24, 28, 80, 200, 22);
  } else {
    ctx.rect(24, 28, 80, 200);
  }
  ctx.fill();
  ctx.restore();

  sharedPoliceGroundShadowTex = new THREE.CanvasTexture(c);
  return sharedPoliceGroundShadowTex;
}

// Cached frothy white water wake foam texture for the SPD Barracuda Police Boat
let sharedBoatWakeTex = null;
function getBoatWakeTexture() {
  if (sharedBoatWakeTex) return sharedBoatWakeTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);

  // Longitudinal feathered wake plume (v = 1 near stern -> v = 0 far aft fadeout)
  const mainGrad = ctx.createLinearGradient(0, 0, 0, 256);
  mainGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  mainGrad.addColorStop(0.32, 'rgba(224, 248, 255, 0.68)');
  mainGrad.addColorStop(0.72, 'rgba(186, 236, 255, 0.28)');
  mainGrad.addColorStop(1.0, 'rgba(186, 236, 255, 0.0)');

  ctx.fillStyle = mainGrad;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(86, 0);
  ctx.lineTo(122, 256);
  ctx.lineTo(6, 256);
  ctx.closePath();
  ctx.fill();

  // Soft frothy crest streaks inside the V-wake
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 5;
  for (const [x0, x1] of [
    [54, 26],
    [64, 64],
    [74, 102],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, 6);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, 115, x1, 240);
    ctx.stroke();
  }

  // Soft side alpha vignette so wake edges never look rectangular
  ctx.globalCompositeOperation = 'destination-in';
  const sideFade = ctx.createLinearGradient(0, 0, 128, 0);
  sideFade.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  sideFade.addColorStop(0.18, 'rgba(255, 255, 255, 0.95)');
  sideFade.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
  sideFade.addColorStop(0.82, 'rgba(255, 255, 255, 0.95)');
  sideFade.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = sideFade;
  ctx.fillRect(0, 0, 128, 256);

  sharedBoatWakeTex = new THREE.CanvasTexture(c);
  return sharedBoatWakeTex;
}

// Authentic 1986 SPD "BARRACUDA" Marine Patrol Hull Side Livery Texture (cached)
let sharedPredatorSideTex = null;
function getPredatorSideTexture() {
  if (sharedPredatorSideTex) return sharedPredatorSideTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  const w = 512;
  const h = 128;

  // Crisp gloss white fiberglass hull background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical hull gelcoat shading
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0.0, 'rgba(255, 255, 255, 0.5)');
  shade.addColorStop(0.6, 'rgba(240, 248, 245, 0.0)');
  shade.addColorStop(1.0, 'rgba(10, 35, 28, 0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  // Signature Solmar Police Green (#1c7c54) hull stripe + bright gold pinstripe
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 72, w, 5);
  ctx.fillStyle = '#1c7c54';
  ctx.fillRect(0, 77, w, 34);
  ctx.fillStyle = '#2fa372';
  ctx.fillRect(0, 84, w, 9);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 111, w, 4);
  ctx.fillStyle = '#145a3d';
  ctx.fillRect(0, 115, w, 13);

  // Gold & Green SPD 6-point Marine Patrol Shield Badge
  ctx.save();
  ctx.translate(64, 58);
  ctx.fillStyle = '#145a3d';
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const r = i % 2 === 0 ? 27 : 14;
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1c7c54';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 9px Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPD', 0, 1);
  ctx.restore();

  // Bold "SPD MARINE PATROL" hull lettering above the stripe
  ctx.fillStyle = '#145a3d';
  ctx.font = '900 34px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPD MARINE PATROL', 114, 42);

  // Crisp white "BARRACUDA • UNIT 86" callout inside the green hull band
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText('BARRACUDA   •   COASTAL INTERCEPTOR 86', 116, 95);

  sharedPredatorSideTex = new THREE.CanvasTexture(c);
  sharedPredatorSideTex.colorSpace = THREE.SRGBColorSpace;
  sharedPredatorSideTex.anisotropy = 4;
  return sharedPredatorSideTex;
}

// Sculpted 1986 SPD "Barracuda" Police Boat Deep-V Fiberglass Hull (~6.4m long, 2.3m wide)
// Watertight manifold BufferGeometry with sharp pointed bow, deep-V deadrise, raised gunwales,
// crowned gun foredeck & recessed open center-console cockpit well (+Z bow, +Y up).
let sharedPredatorHullGeo = null;
function getPredatorHullGeometry() {
  if (sharedPredatorHullGeo) return sharedPredatorHullGeo;

  const stations = [
    // [z, halfBeam, yKeel, yChine, ySheer, yDeck, wellDrop]
    [-3.05, 1.06, 0.04, 0.36, 0.88, 0.92, 0.0],  // Stern transom
    [-2.55, 1.11, 0.03, 0.37, 0.90, 0.94, 0.0],  // Aft engine / boarding deck
    [-2.25, 1.13, 0.02, 0.38, 0.92, 0.95, 0.38], // Aft cockpit bulkhead drop
    [-1.25, 1.15, 0.02, 0.39, 0.95, 0.97, 0.40], // Open center-console cockpit aft
    [-0.10, 1.15, 0.02, 0.40, 0.97, 0.99, 0.40], // Midships beam = 2.30m
    [0.95, 1.09, 0.04, 0.42, 0.99, 1.01, 0.36],  // Forward walkaround well
    [1.35, 1.02, 0.06, 0.45, 1.02, 1.07, 0.0],   // Foredeck bulkhead (twin bow guns)
    [1.95, 0.84, 0.12, 0.51, 1.05, 1.10, 0.0],   // Foredeck weapon deck
    [2.55, 0.58, 0.24, 0.62, 1.08, 1.12, 0.0],   // Bow taper
    [3.02, 0.26, 0.46, 0.78, 1.11, 1.13, 0.0],   // Flared deep-V bow
    [3.35, 0.02, 0.80, 0.98, 1.13, 1.14, 0.0],   // Sharp pointed prow (length = 6.40m)
  ];

  const ringLen = 15;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let si = 0; si < stations.length; si++) {
    const [z, w, yKeel, yChine, ySheer, yDeck, drop] = stations[si];
    const wChine = w * (z > 1.8 ? 0.78 : 0.88);
    const yWell = drop > 0 ? ySheer - drop : yDeck - 0.01;
    const yCenter = drop > 0 ? ySheer - drop - 0.01 : yDeck;
    const yLip = drop > 0 ? ySheer + 0.025 : ySheer + 0.02;
    const vCoord = (z + 3.05) / 6.4;

    const ring = [
      [0, yKeel],
      [wChine * 0.52, yKeel + (yChine - yKeel) * 0.45],
      [wChine, yChine],
      [w, ySheer - 0.05],
      [w * 0.96, ySheer],
      [w * 0.82, yLip],
      [w * 0.76, yWell],
      [0, yCenter],
      [-w * 0.76, yWell],
      [-w * 0.82, yLip],
      [-w * 0.96, ySheer],
      [-w, ySheer - 0.05],
      [-wChine, yChine],
      [-wChine * 0.52, yKeel + (yChine - yKeel) * 0.45],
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

  // Stern transom cap (-Z outward)
  const sternCenterIdx = positions.length / 3;
  positions.push(0, 0.48, stations[0][0]);
  uvs.push(0.5, 0);
  for (let pi = 0; pi < ringLen - 1; pi++) {
    indices.push(sternCenterIdx, pi + 1, pi);
  }

  // Sharp bow tip cap (+Z outward)
  const lastRow = (stations.length - 1) * ringLen;
  const bowCenterIdx = positions.length / 3;
  positions.push(0, 1.06, stations[stations.length - 1][0] + 0.02);
  uvs.push(0.5, 1);
  for (let pi = 0; pi < ringLen - 1; pi++) {
    indices.push(bowCenterIdx, lastRow + pi, lastRow + pi + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  sharedPredatorHullGeo = geo;
  return sharedPredatorHullGeo;
}

// Authentic 1986 Solmar Police (Miami-Dade Mint-Green & White) Door Livery Texture
let sharedVcpdGreenDoorCanvas = null;
function createVcpdGreenDoorTexture() {
  if (!sharedVcpdGreenDoorCanvas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    const w = 512;
    const h = 256;

    // Crisp gloss white door panels
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    // Subtle automotive vertical body-panel clearcoat shading
    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0.0, 'rgba(255, 255, 255, 0.45)');
    shade.addColorStop(0.55, 'rgba(240, 248, 245, 0.0)');
    shade.addColorStop(1.0, 'rgba(12, 42, 30, 0.16)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    // Signature 1986 Solmar Police Green (#1c7c54) + White/Gold Pinstripe Beltline Band
    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(0, 126, w, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 132, w, 5);
    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(0, 137, w, 46);
    ctx.fillStyle = '#2fa372';
    ctx.fillRect(0, 148, w, 12);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 183, w, 4);
    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(0, 188, w, 5);

    // Lower rocker Solmar Police Green border strip
    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(0, 232, w, 24);

    // Front / Rear door vertical panel seam
    ctx.fillStyle = 'rgba(15, 38, 28, 0.28)';
    ctx.fillRect(w * 0.52, 0, 3, h);

    // Gold & Green SPD 6-point Shield & Star Badge on front door
    const bx = 132;
    const by = 110;
    ctx.save();
    ctx.translate(bx, by);

    // Outer Solmar Police Green seal ring
    ctx.fillStyle = '#145a3d';
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.stroke();

    // 6-pointed gold Florida police star
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const r = i % 2 === 0 ? 41 : 21;
      const a = (i * Math.PI) / 6 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner green emblem disk + gold SPD text
    ctx.fillStyle = '#1c7c54';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 12px Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPD', 0, 1);
    ctx.restore();

    // Bold Solmar Police Green "SPD" & "SOLMAR POLICE" door lettering
    ctx.fillStyle = '#1c7c54';
    ctx.font = '900 44px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPD', 198, 56);

    ctx.fillStyle = '#145a3d';
    ctx.font = '900 28px Impact, Arial Black, sans-serif';
    ctx.fillText('SOLMAR POLICE', 198, 102);

    // Crisp white motto inside the green stripe
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px Inter, system-ui, sans-serif';
    ctx.fillText('TO PROTECT & SERVE', 202, 161);

    // Lower door emergency callout
    ctx.fillStyle = '#1c7c54';
    ctx.font = '900 18px Inter, system-ui, sans-serif';
    ctx.fillText('EMERGENCY 911   •   UNIT 86', 200, 212);

    sharedVcpdGreenDoorCanvas = c;
  }
  const tex = new THREE.CanvasTexture(sharedVcpdGreenDoorCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Crisp White Hood Center Panel with Green Pinstripe & "SOLMAR POLICE" Lettering
let sharedVcpdHoodCanvas = null;
function createVcpdHoodTexture() {
  if (!sharedVcpdHoodCanvas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Crisp white hood center
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 512);

    // Solmar Police Green outer pinstripes framing hood edges
    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(0, 0, 22, 512);
    ctx.fillRect(490, 0, 22, 512);
    ctx.fillStyle = '#2fa372';
    ctx.fillRect(30, 0, 7, 512);
    ctx.fillRect(475, 0, 7, 512);

    // Front lip green band
    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(0, 444, 512, 68);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 438, 512, 6);

    // Bold "SOLMAR POLICE" lettering near hood front (readable facing cruiser nose)
    ctx.save();
    ctx.translate(256, 355);
    ctx.fillStyle = '#1c7c54';
    ctx.font = '900 44px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SOLMAR POLICE', 0, 0);

    ctx.fillStyle = '#145a3d';
    ctx.font = '900 62px Impact, Arial Black, sans-serif';
    ctx.fillText('SPD', 0, -76);
    ctx.restore();

    // Subtle hood center crease shadow
    const g = ctx.createLinearGradient(246, 0, 266, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(15,35,28,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(246, 0, 20, 512);

    sharedVcpdHoodCanvas = c;
  }
  const tex = new THREE.CanvasTexture(sharedVcpdHoodCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Solmar Police Green Rear Trunk Deck with White "SOLMAR POLICE" Lettering
let sharedVcpdTrunkCanvas = null;
function createVcpdTrunkTexture() {
  if (!sharedVcpdTrunkCanvas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(0, 0, 512, 256);

    // Crisp white perimeter pinstripe on trunk deck
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, 476, 220);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SOLMAR POLICE', 256, 104);

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 32px Impact, Arial Black, sans-serif';
    ctx.fillText('SPD  •  UNIT 86', 256, 168);

    sharedVcpdTrunkCanvas = c;
  }
  const tex = new THREE.CanvasTexture(sharedVcpdTrunkCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Procedural tactical side decal for SPD SWAT Armored Enforcer Van
let sharedSwatSideCanvas = null;
function createSwatSideTexture() {
  if (!sharedSwatSideCanvas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#141b29';
    ctx.fillRect(0, 0, 512, 192);

    // Tactical steel armor plate seams & bolted rivets
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 492, 172);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
    for (let rx = 24; rx <= 488; rx += 58) {
      ctx.beginPath();
      ctx.arc(rx, 20, 3, 0, Math.PI * 2);
      ctx.arc(rx, 172, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp tactical white + SPD green/gold stripe
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(12, 122, 488, 6);
    ctx.fillStyle = '#1c7c54';
    ctx.fillRect(12, 130, 488, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(12, 144, 488, 4);

    // Bold high-contrast white SPD SWAT lettering
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPD  SWAT', 256, 68);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 26px Impact, Arial Black, sans-serif';
    ctx.fillText('ENFORCER', 256, 168);

    sharedSwatSideCanvas = c;
  }
  const tex = new THREE.CanvasTexture(sharedSwatSideCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Rear armored door stencil for SPD SWAT Enforcer
let sharedSwatRearCanvas = null;
function createSwatRearTexture() {
  if (!sharedSwatRearCanvas) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#141b29';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 244, 116);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPD SWAT', 128, 48);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '900 22px Impact, Arial Black, sans-serif';
    ctx.fillText('ENFORCER', 128, 92);

    sharedSwatRearCanvas = c;
  }
  const tex = new THREE.CanvasTexture(sharedSwatRearCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Sculpted 1986 Boxy Miami Police Sedan lower body ExtrudeGeometry with real wheel arches
// (Classic Chevrolet Caprice / Ford LTD 3-box cruiser silhouette)
function createCruiserLowerBodyGeo() {
  const s = new THREE.Shape();
  const rearX = -1.42;
  const frontX = 1.44;
  const archY = 0.37;
  const archR = 0.43;

  s.moveTo(-2.3, 0.36);
  s.lineTo(rearX - archR, 0.36);
  s.absarc(rearX, archY, archR, Math.PI * 1.03, -0.03, true);
  s.lineTo(frontX - archR, 0.36);
  s.absarc(frontX, archY, archR, Math.PI * 1.03, -0.03, true);
  s.lineTo(2.3, 0.36);

  // Classic boxy 1986 Caprice / Ford LTD 3-box sedan profile
  s.lineTo(2.3, 0.84); // Upright square 80s grille nose
  s.lineTo(2.22, 0.90);
  s.lineTo(0.95, 0.95); // Long flat hood
  s.lineTo(-1.12, 0.95); // Straight beltline
  s.lineTo(-2.24, 0.91); // Long flat trunk deck
  s.lineTo(-2.3, 0.82);
  s.lineTo(-2.3, 0.36);

  const width = 1.94;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Armored SPD SWAT Enforcer Van ExtrudeGeometry with wheel arches
function createSwatBodyGeo() {
  const s = new THREE.Shape();
  const rearX = -1.52;
  const frontX = 1.56;
  const archY = 0.42;
  const archR = 0.48;

  s.moveTo(-2.52, 0.42);
  s.lineTo(rearX - archR, 0.42);
  s.absarc(rearX, archY, archR, Math.PI * 1.04, -0.04, true);
  s.lineTo(frontX - archR, 0.42);
  s.absarc(frontX, archY, archR, Math.PI * 1.04, -0.04, true);
  s.lineTo(2.54, 0.42);

  // Heavy tactical armored van silhouette
  s.lineTo(2.56, 1.04); // Armored front bumper/grille
  s.lineTo(2.04, 1.24); // Sloped armored hood
  s.lineTo(1.56, 1.88); // Steep armored windshield rake
  s.lineTo(-2.38, 1.88); // Flat tactical roof
  s.lineTo(-2.52, 1.66); // Rear armored roofline bevel
  s.lineTo(-2.52, 0.42);

  const width = 2.12;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Procedural 3D SPD 1986 Miami-Dade Mint-Green & White Police Cruiser, Armored SWAT Enforcer,
// Iconic SPD "Barracuda" Police Boat & Khaki Officer
const policeTemplates = new Map();

export class PoliceUnitRig {
  constructor({ id, kind = 'cruiser', isTemplate = false }) {
    if (kind !== 'officer' && !isTemplate) {
      if (!policeTemplates.has(kind)) {
        const template = new PoliceUnitRig({ kind, isTemplate: true });
        mergeStaticMeshes(template, template.group);
        policeTemplates.set(kind, template);
      }
      copyRig(policeTemplates.get(kind), this);
      this.id = id;
      this.waveClock = Math.random() * Math.PI * 2;
      this.flashClock = Math.random() * 10;
      return;
    }
    this.id = id;
    this.kind = kind; // 'cruiser' | 'swat' | 'boat' | 'officer'
    this.disposables = [];
    this.group = new THREE.Group();
    this.wheelMeshes = [];
    this.beaconRotors = [];
    this.hitMeshes = [];
    this.boatProps = [];
    this.radarBar = null;
    this.wakeGroup = null;
    this.wakeMat = null;
    this.boatBody = null;
    this.wheelSpin = 0;
    this.waveClock = Math.random() * Math.PI * 2;
    this.flashClock = Math.random() * 10;

    if (kind === 'officer') {
      this.officerRig = new CharacterRig({
        nickname: 'SPD Officer',
        outfitId: 'vice-white',
        isLocal: false,
        role: 'police',
      });
      this.officerRig.setWeapon('pistol');
      this.group.add(this.officerRig.group);
      this.officerRig.group.traverse((obj) => {
        if (obj.isMesh && obj.geometry?.type !== 'CircleGeometry') {
          this.hitMeshes.push(obj);
        }
      });
      return;
    }

    const track = (d) => {
      this.disposables.push(d);
      return d;
    };

    const isSwat = kind === 'swat';
    const isBoat = kind === 'boat';

    // === AUTHENTIC 1986 SPD MATERIALS ===
    // Cruiser: Signature Solmar Police Green (#1c7c54) + Crisp White (#f8fafc)
    // SWAT: Tactical Dark-Navy / Charcoal (#141b29)
    const primaryBodyMat = track(
      new THREE.MeshPhysicalMaterial({
        color: isSwat ? '#141b29' : '#1c7c54',
        roughness: isSwat ? 0.48 : 0.17,
        metalness: isSwat ? 0.42 : 0.34,
        clearcoat: isSwat ? 0.25 : 0.94,
        clearcoatRoughness: 0.09,
        envMapIntensity: isSwat ? 1.0 : 1.45,
      })
    );
    const whitePaintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#f8fafc',
        roughness: 0.16,
        metalness: 0.18,
        clearcoat: 0.94,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.45,
      })
    );
    const mintAccentMat = track(
      new THREE.MeshStandardMaterial({ color: '#2fa372', roughness: 0.28, metalness: 0.22 })
    );
    const armorMat = track(
      new THREE.MeshStandardMaterial({ color: '#0c1018', roughness: 0.62, metalness: 0.45 })
    );
    const wheelWellMat = track(
      new THREE.MeshStandardMaterial({ color: '#05060b', roughness: 0.92 })
    );
    const clearGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: isSwat ? '#0e172a' : '#bfe3f7',
        roughness: 0.05,
        metalness: isSwat ? 0.58 : 0.18,
        clearcoat: 1.0,
        transparent: true,
        opacity: isSwat ? 0.78 : 0.42,
      })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.96, roughness: 0.12 })
    );
    const steelMat = track(
      new THREE.MeshStandardMaterial({ color: '#181c24', metalness: 0.72, roughness: 0.36 })
    );

    // Translucent Red & Blue Lightbar Dome Shells + Bright Emissive Core Lamps + Additive Halos
    this.redCoreMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff2448',
        emissive: '#ff1744',
        emissiveIntensity: 0.45,
      })
    );
    this.blueCoreMat = track(
      new THREE.MeshStandardMaterial({
        color: '#00a6ff',
        emissive: '#0095ff',
        emissiveIntensity: 0.45,
      })
    );
    const redDomeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#ff1e42',
        emissive: '#ff1e42',
        emissiveIntensity: 0.25,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.74,
      })
    );
    const blueDomeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#009dff',
        emissive: '#009dff',
        emissiveIntensity: 0.25,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.74,
      })
    );
    this.redDomeMat = redDomeMat;
    this.blueDomeMat = blueDomeMat;

    const haloTex = getSirenHaloTexture();
    this.redHaloMat = track(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: '#ff1e42',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.blueHaloMat = track(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: '#00aaff',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const headMat = track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6cc', emissiveIntensity: 1.9 })
    );
    const amberMat = track(
      new THREE.MeshStandardMaterial({ color: '#ff9800', emissive: '#ff8800', emissiveIntensity: 1.0 })
    );
    const tailMat = track(
      new THREE.MeshStandardMaterial({ color: '#ff1f4b', emissive: '#ff1f4b', emissiveIntensity: 1.6 })
    );

    if (isBoat) {
      this._buildPredatorBoat({
        track,
        primaryBodyMat,
        whitePaintMat,
        mintAccentMat,
        armorMat,
        wheelWellMat,
        clearGlassMat,
        chromeMat,
        steelMat,
        redDomeMat,
        blueDomeMat,
        headMat,
      });
      return;
    }

    if (!isSwat) {
      // ================================================================
      // 1986 AUTHENTIC SPD MIAMI-DADE MINT-GREEN & WHITE POLICE CRUISER
      // (Chevrolet Caprice / Ford LTD boxy 3-box sedan)
      // ================================================================
      const hull = new THREE.Mesh(track(createCruiserLowerBodyGeo()), primaryBodyMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      this.group.add(hull);
      this.hitMeshes.push(hull);

      // Dark wheel-well recesses + underbody pan
      const linerGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 0.42, 14, 1, false, 0, Math.PI));
      linerGeo.rotateZ(Math.PI / 2);
      for (const [ax, az] of [
        [-0.86, 1.44],
        [0.86, 1.44],
        [-0.86, -1.42],
        [0.86, -1.42],
      ]) {
        const liner = new THREE.Mesh(linerGeo, wheelWellMat);
        liner.position.set(ax, 0.37, az);
        this.group.add(liner);
      }
      const underPan = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.14, 3.8)), wheelWellMat);
      underPan.position.set(0, 0.36, 0);
      this.group.add(underPan);

      // Crisp White Side Door Panels with Bold Green SPD + Gold Shield Badge & "SOLMAR POLICE"
      const vcpdDoorTex = track(createVcpdGreenDoorTexture());
      const vcpdDoorMat = track(
        new THREE.MeshPhysicalMaterial({
          map: vcpdDoorTex,
          roughness: 0.2,
          metalness: 0.15,
          clearcoat: 0.88,
          clearcoatRoughness: 0.09,
        })
      );
      const doorPlaneGeo = track(new THREE.PlaneGeometry(1.94, 0.56));
      const doorRight = new THREE.Mesh(doorPlaneGeo, vcpdDoorMat);
      doorRight.rotation.y = Math.PI / 2;
      doorRight.position.set(1.036, 0.67, -0.02);
      const doorLeft = new THREE.Mesh(doorPlaneGeo, vcpdDoorMat);
      doorLeft.rotation.y = -Math.PI / 2;
      doorLeft.position.set(-1.036, 0.67, -0.02);
      this.group.add(doorRight, doorLeft);

      // Matching Green & White Pinstripe flowing along front fenders and rear quarters
      const fenderStripeFGeo = track(new THREE.BoxGeometry(0.024, 0.055, 1.24));
      const fenderStripeRGeo = track(new THREE.BoxGeometry(0.024, 0.055, 1.24));
      const mintLineFGeo = track(new THREE.BoxGeometry(0.026, 0.022, 1.24));
      for (const sx of [-1.028, 1.028]) {
        const fsF = new THREE.Mesh(fenderStripeFGeo, whitePaintMat);
        fsF.position.set(sx, 0.65, 1.62);
        const fsR = new THREE.Mesh(fenderStripeRGeo, whitePaintMat);
        fsR.position.set(sx, 0.65, -1.64);
        const mlF = new THREE.Mesh(mintLineFGeo, mintAccentMat);
        mlF.position.set(sx, 0.695, 1.62);
        const mlR = new THREE.Mesh(mintLineFGeo, mintAccentMat);
        mlR.position.set(sx, 0.695, -1.64);
        this.group.add(fsF, fsR, mlF, mlR);
      }

      // Crisp White Hood Center Panel with "SOLMAR POLICE" & "SPD" Hood Lettering
      const hoodTex = track(createVcpdHoodTexture());
      const hoodMat = track(
        new THREE.MeshPhysicalMaterial({
          map: hoodTex,
          roughness: 0.18,
          metalness: 0.16,
          clearcoat: 0.9,
          clearcoatRoughness: 0.08,
        })
      );
      const hoodPanel = new THREE.Mesh(track(new THREE.PlaneGeometry(1.52, 1.24)), hoodMat);
      hoodPanel.rotation.x = -Math.PI / 2 + 0.036;
      hoodPanel.position.set(0, 0.985, 1.56);
      this.group.add(hoodPanel);

      // Solmar Police Green Trunk Deck with Crisp White "SOLMAR POLICE" Lettering
      const trunkTex = track(createVcpdTrunkTexture());
      const trunkMat = track(
        new THREE.MeshPhysicalMaterial({
          map: trunkTex,
          roughness: 0.19,
          metalness: 0.24,
          clearcoat: 0.9,
          clearcoatRoughness: 0.09,
        })
      );
      const trunkPanel = new THREE.Mesh(track(new THREE.PlaneGeometry(1.56, 0.92)), trunkMat);
      trunkPanel.rotation.x = -Math.PI / 2 - 0.032;
      trunkPanel.rotation.z = Math.PI;
      trunkPanel.position.set(0, 0.985, -1.72);
      this.group.add(trunkPanel);

      // === INTERIOR CABIN + SEATED KHAKI-UNIFORM SPD OFFICER ===
      const dashMat = track(new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.75 }));
      const seatMat = track(new THREE.MeshStandardMaterial({ color: '#2b251e', roughness: 0.72 }));
      const khakiMat = track(new THREE.MeshStandardMaterial({ color: '#ccb78a', roughness: 0.62 }));
      const oliveBrownMat = track(new THREE.MeshStandardMaterial({ color: '#3b3528', roughness: 0.68 }));
      const skinMat = track(new THREE.MeshStandardMaterial({ color: '#e6b48c', roughness: 0.54 }));
      const goldMat = track(new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.94, roughness: 0.16 }));
      const shadesMat = track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.94, roughness: 0.08 }));

      const dash = new THREE.Mesh(track(new THREE.BoxGeometry(1.62, 0.22, 0.34)), dashMat);
      dash.position.set(0, 1.0, 0.54);
      const frontBench = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.34, 0.14)), seatMat);
      frontBench.position.set(0, 1.08, -0.34);
      frontBench.rotation.x = -0.14;
      const steerRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.145, 0.018, 8, 16)), dashMat);
      steerRim.position.set(-0.44, 1.08, 0.28);
      steerRim.rotation.x = -0.32;

      // Seated Khaki-Uniform SPD Officer inside driver seat
      const copGroup = new THREE.Group();
      copGroup.position.set(-0.44, 0.98, -0.16);

      const copTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.145, 0.30, 12)), khakiMat);
      copTorso.scale.set(1.16, 1.0, 0.72);
      copTorso.position.set(0, 0.08, 0);
      const copShoulders = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.088, 0.24, 6, 10)), khakiMat);
      copShoulders.rotation.z = Math.PI / 2;
      copShoulders.position.set(0, 0.19, 0);
      const copTie = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.20, 0.02)), oliveBrownMat);
      copTie.position.set(0, 0.10, 0.115);
      const copBadge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 6)), goldMat);
      copBadge.rotation.x = Math.PI / 2;
      copBadge.position.set(-0.085, 0.16, 0.118);

      // Short-sleeve khaki upper arms + tanned bare forearms gripping steering wheel
      const copSleeveGeo = track(new THREE.CapsuleGeometry(0.046, 0.12, 4, 8));
      copSleeveGeo.rotateX(Math.PI / 2 - 0.12);
      const copForearmGeo = track(new THREE.CapsuleGeometry(0.034, 0.20, 4, 8));
      copForearmGeo.rotateX(Math.PI / 2);
      for (const side of [-1, 1]) {
        const slv = new THREE.Mesh(copSleeveGeo, khakiMat);
        slv.position.set(side * 0.17, 0.14, 0.12);
        const arm = new THREE.Mesh(copForearmGeo, skinMat);
        arm.position.set(side * 0.14, 0.12, 0.29);
        copGroup.add(slv, arm);
      }

      const copNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.064, 0.09, 10)), skinMat);
      copNeck.position.set(0, 0.25, 0.01);
      const copHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.115, 12, 10)), skinMat);
      copHead.scale.set(0.92, 1.04, 0.98);
      copHead.position.set(0, 0.34, 0.02);
      const copShades = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.044, 0.022)), shadesMat);
      copShades.position.set(0, 0.35, 0.128);
      const copBrow = new THREE.Mesh(track(new THREE.BoxGeometry(0.186, 0.008, 0.024)), goldMat);
      copBrow.position.set(0, 0.372, 0.13);

      // Tan & Olive Peaked SPD Campaign Cap on seated Officer
      const capBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.122, 0.118, 0.05, 14)), oliveBrownMat);
      capBand.position.set(0, 0.425, 0.015);
      const capCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.146, 0.122, 0.056, 14)), khakiMat);
      capCrown.position.set(0, 0.47, 0.01);
      const capBrim = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.122, 0.132, 0.014, 12, 1, false, -Math.PI * 0.42, Math.PI * 0.84)),
        armorMat
      );
      capBrim.position.set(0, 0.405, 0.068);
      capBrim.rotation.x = 0.16;
      const capBadge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 6)), goldMat);
      capBadge.rotation.x = Math.PI / 2;
      capBadge.position.set(0, 0.45, 0.138);

      copGroup.add(
        copTorso,
        copShoulders,
        copTie,
        copBadge,
        copNeck,
        copHead,
        copShades,
        copBrow,
        capBand,
        capCrown,
        capBrim,
        capBadge
      );
      this.group.add(dash, frontBench, steerRim, copGroup);

      // Crisp White 1986 Boxy Sedan Greenhouse Cabin (white roof, white A/B/C pillars & clear windshield!)
      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.085, 1.92)), whitePaintMat);
      roof.position.set(0, 1.50, -0.14);
      this.hitMeshes.push(roof);

      // Clear windshield + clear side windows + rear glass (so seated Khaki SPD officer shows clearly!)
      const sideWindowGeo = track(new THREE.PlaneGeometry(1.86, 0.48));
      const sideWinL = new THREE.Mesh(sideWindowGeo, clearGlassMat);
      sideWinL.rotation.y = -Math.PI / 2;
      sideWinL.position.set(-0.84, 1.24, -0.14);
      const sideWinR = new THREE.Mesh(sideWindowGeo, clearGlassMat);
      sideWinR.rotation.y = Math.PI / 2;
      sideWinR.position.set(0.84, 1.24, -0.14);

      const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.56, 0.036)), clearGlassMat);
      windshield.position.set(0, 1.24, 0.88);
      windshield.rotation.x = -0.44;
      const rearGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.54, 0.036)), clearGlassMat);
      rearGlass.position.set(0, 1.24, -1.16);
      rearGlass.rotation.x = 0.44;

      // Crisp white A/B/C roof pillars framing the sedan glass
      const pillarGeo = track(new THREE.BoxGeometry(0.085, 0.57, 0.085));
      for (const sx of [-0.85, 0.85]) {
        const pA = new THREE.Mesh(pillarGeo, whitePaintMat);
        pA.position.set(sx, 1.24, 0.86);
        pA.rotation.x = -0.44;
        const pB = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, 0.52, 0.11)), whitePaintMat);
        pB.position.set(sx, 1.24, -0.06);
        const pC = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.56, 0.24)), whitePaintMat);
        pC.position.set(sx, 1.24, -1.1);
        pC.rotation.x = 0.42;
        this.group.add(pA, pB, pC);
      }
      this.group.add(roof, sideWinL, sideWinR, windshield, rearGlass);

      // Driver-Side A-Pillar Chrome Police Spotlight
      const spotArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8)), chromeMat);
      spotArm.rotation.z = Math.PI / 2;
      spotArm.position.set(-0.96, 1.12, 0.84);
      const spotHousing = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 12, 10)), chromeMat);
      spotHousing.scale.set(1.0, 1.0, 1.2);
      spotHousing.position.set(-1.05, 1.14, 0.86);
      const spotLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.068, 0.025, 12)), headMat);
      spotLens.rotation.x = Math.PI / 2;
      spotLens.position.set(-1.05, 1.14, 0.95);
      this.group.add(spotArm, spotHousing, spotLens);

      // Heavy Black Steel Front Pushbar Bullbar + Chrome Front & Rear Bumpers
      const bumperF = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.14, 0.16)), chromeMat);
      bumperF.position.set(0, 0.44, 2.36);
      const bumperR = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.14, 0.14)), chromeMat);
      bumperR.position.set(0, 0.46, -2.35);

      const ramGeo = track(new THREE.BoxGeometry(0.095, 0.56, 0.15));
      const ramL = new THREE.Mesh(ramGeo, armorMat);
      ramL.position.set(-0.46, 0.66, 2.47);
      const ramR = new THREE.Mesh(ramGeo, armorMat);
      ramR.position.set(0.46, 0.66, 2.47);
      const barGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 1.42, 10));
      barGeo.rotateZ(Math.PI / 2);
      const topBar = new THREE.Mesh(barGeo, armorMat);
      topBar.position.set(0, 0.85, 2.48);
      const midBar = new THREE.Mesh(barGeo, armorMat);
      midBar.position.set(0, 0.65, 2.48);
      const lowBar = new THREE.Mesh(barGeo, armorMat);
      lowBar.position.set(0, 0.47, 2.48);
      this.group.add(bumperF, bumperR, ramL, ramR, topBar, midBar, lowBar);

      // Classic 1986 Boxy Chrome Front Grille, Dual Rectangular Headlights & Amber Markers
      const grilleBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.94, 0.25, 0.05)), wheelWellMat);
      grilleBack.position.set(0, 0.72, 2.33);
      const grilleFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.98, 0.03, 0.07)), chromeMat);
      grilleFrame.position.set(0, 0.84, 2.34);
      const grilleBot = grilleFrame.clone();
      grilleBot.position.y = 0.60;
      for (let gx = -0.42; gx <= 0.421; gx += 0.105) {
        const vBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.02, 0.23, 0.06)), chromeMat);
        vBar.position.set(gx, 0.72, 2.35);
        this.group.add(vBar);
      }

      const headGeo = track(new THREE.BoxGeometry(0.36, 0.16, 0.06));
      const headL = new THREE.Mesh(headGeo, headMat);
      headL.position.set(-0.72, 0.74, 2.34);
      const headR = new THREE.Mesh(headGeo, headMat);
      headR.position.set(0.72, 0.74, 2.34);
      const turnGeo = track(new THREE.BoxGeometry(0.14, 0.14, 0.07));
      const turnL = new THREE.Mesh(turnGeo, amberMat);
      turnL.position.set(-0.96, 0.73, 2.32);
      const turnR = new THREE.Mesh(turnGeo, amberMat);
      turnR.position.set(0.96, 0.73, 2.32);

      // Rear Taillights, Glowing "SPD 86" Plate & Twin Chrome Radio Whip Antennas
      const tailL = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.16, 0.07)), tailMat);
      tailL.position.set(-0.68, 0.74, -2.34);
      const tailR = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.16, 0.07)), tailMat);
      tailR.position.set(0.68, 0.74, -2.34);

      const plateTex = track(createLicensePlateTexture('SPD 86'));
      const plateMat = track(
        new THREE.MeshStandardMaterial({
          map: plateTex,
          emissive: '#ffffff',
          emissiveMap: plateTex,
          emissiveIntensity: 0.42,
        })
      );
      const plate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.44, 0.22)), plateMat);
      plate.rotation.y = Math.PI;
      plate.position.set(0, 0.66, -2.355);

      const whipGeo = track(new THREE.CylinderGeometry(0.008, 0.012, 1.05, 6));
      const whipL = new THREE.Mesh(whipGeo, chromeMat);
      whipL.position.set(-0.80, 1.42, -1.96);
      whipL.rotation.x = -0.14;
      const whipR = new THREE.Mesh(whipGeo, chromeMat);
      whipR.position.set(0.80, 1.42, -1.96);
      whipR.rotation.x = -0.14;

      this.group.add(
        grilleBack,
        grilleFrame,
        grilleBot,
        headL,
        headR,
        turnL,
        turnR,
        tailL,
        tailR,
        plate,
        whipL,
        whipR
      );

      // Dual Red & Blue Rotating 1986 AeroDynic Roof Lightbar with Internal Spinning Beacons & Halos!
      const barY = 1.58;
      const barMount = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.055, 0.28)), chromeMat);
      barMount.position.set(0, barY, 0.02);
      const speakerPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.19, 0.26)), chromeMat);
      speakerPod.position.set(0, barY + 0.1, 0.02);

      // Rotating internal dual-reflector beacons inside the red & blue domes
      const buildRotor = (rx, coreMat) => {
        const rotor = new THREE.Group();
        rotor.position.set(rx, barY + 0.1, 0.02);
        const core = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.11, 0.09)), coreMat);
        const reflector = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.12, 0.14)), chromeMat);
        rotor.add(core, reflector);
        this.beaconRotors.push(rotor);
        return rotor;
      };
      const redRotor = buildRotor(-0.42, this.redCoreMat);
      const blueRotor = buildRotor(0.42, this.blueCoreMat);
      blueRotor.rotation.y = Math.PI * 0.5;

      const redDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.19, 0.25)), redDomeMat);
      redDome.position.set(-0.42, barY + 0.1, 0.02);
      const blueDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.19, 0.25)), blueDomeMat);
      blueDome.position.set(0.42, barY + 0.1, 0.02);

      this.redHalo = new THREE.Sprite(this.redHaloMat);
      this.redHalo.scale.set(1.8, 1.8, 1);
      this.redHalo.position.set(-0.44, barY + 0.14, 0.02);
      this.blueHalo = new THREE.Sprite(this.blueHaloMat);
      this.blueHalo.scale.set(1.8, 1.8, 1);
      this.blueHalo.position.set(0.44, barY + 0.14, 0.02);

      this.group.add(barMount, speakerPod, redRotor, blueRotor, redDome, blueDome, this.redHalo, this.blueHalo);
    } else {
      // ================================================================
      // ARMORED DARK TACTICAL SPD SWAT ENFORCER VAN
      // ================================================================
      const hull = new THREE.Mesh(track(createSwatBodyGeo()), primaryBodyMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      this.group.add(hull);
      this.hitMeshes.push(hull);

      // Dark armored wheel-well recesses + heavy chassis underbody
      const linerGeo = track(new THREE.CylinderGeometry(0.47, 0.47, 0.48, 14, 1, false, 0, Math.PI));
      linerGeo.rotateZ(Math.PI / 2);
      for (const [ax, az] of [
        [-0.95, 1.56],
        [0.95, 1.56],
        [-0.95, -1.52],
        [0.95, -1.52],
      ]) {
        const liner = new THREE.Mesh(linerGeo, wheelWellMat);
        liner.position.set(ax, 0.42, az);
        this.group.add(liner);
      }

      // Tactical SPD SWAT / ENFORCER side decal plates (bold white markings on both sides!)
      const swatTex = track(createSwatSideTexture());
      const swatDecalMat = track(
        new THREE.MeshStandardMaterial({ map: swatTex, roughness: 0.46, metalness: 0.28 })
      );
      const swatPanelGeo = track(new THREE.PlaneGeometry(2.65, 0.94));
      const panelR = new THREE.Mesh(swatPanelGeo, swatDecalMat);
      panelR.rotation.y = Math.PI / 2;
      panelR.position.set(1.125, 1.32, -0.35);
      const panelL = new THREE.Mesh(swatPanelGeo, swatDecalMat);
      panelL.rotation.y = -Math.PI / 2;
      panelL.position.set(-1.125, 1.32, -0.35);
      this.group.add(panelR, panelL);

      // Armored sloped windshield visor with protective steel louver bars + side armored ports
      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(1.92, 0.46, 0.08)), clearGlassMat);
      visor.position.set(0, 1.54, 1.84);
      visor.rotation.x = -0.62;
      const visorDivider = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.50, 0.13)), armorMat);
      visorDivider.position.set(0, 1.54, 1.86);
      visorDivider.rotation.x = -0.62;
      // Armored eyebrow visor hood & steel louver guard bars over windshield
      const visorHood = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.08, 0.28)), armorMat);
      visorHood.position.set(0, 1.80, 1.72);
      visorHood.rotation.x = 0.22;
      for (const vy of [1.44, 1.58]) {
        const guardBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.96, 0.036, 0.04)), steelMat);
        guardBar.position.set(0, vy, 1.89 + (1.54 - vy) * 0.65);
        this.group.add(guardBar);
      }

      const sidePortGeo = track(new THREE.BoxGeometry(0.06, 0.24, 0.62));
      const portL = new THREE.Mesh(sidePortGeo, clearGlassMat);
      portL.position.set(-1.11, 1.52, 1.15);
      const portR = new THREE.Mesh(sidePortGeo, clearGlassMat);
      portR.position.set(1.11, 1.52, 1.15);

      // Reinforced side armor rails & roof tactical equipment hatch
      const railGeo = track(new THREE.BoxGeometry(0.12, 0.16, 2.05));
      const railL = new THREE.Mesh(railGeo, armorMat);
      railL.position.set(-1.12, 0.56, 0.02);
      const railR = new THREE.Mesh(railGeo, armorMat);
      railR.position.set(1.12, 0.56, 0.02);
      const roofHatch = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.12, 0.95)), armorMat);
      roofHatch.position.set(0, 1.98, -0.85);
      this.group.add(visor, visorDivider, visorHood, portL, portR, railL, railR, roofHatch);

      // Twin Rear Armored Swing Doors (center seam, heavy hinges, armored door windows, handles & stencil!)
      const rearDoorSeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 1.18, 0.06)), wheelWellMat);
      rearDoorSeam.position.set(0, 1.16, -2.56);
      const rearDoorFrameL = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 1.14, 0.04)), armorMat);
      rearDoorFrameL.position.set(-0.42, 1.16, -2.55);
      const rearDoorFrameR = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 1.14, 0.04)), armorMat);
      rearDoorFrameR.position.set(0.42, 1.16, -2.55);
      const rearWinGeo = track(new THREE.BoxGeometry(0.48, 0.28, 0.055));
      const rearWinL = new THREE.Mesh(rearWinGeo, clearGlassMat);
      rearWinL.position.set(-0.42, 1.48, -2.565);
      const rearWinR = new THREE.Mesh(rearWinGeo, clearGlassMat);
      rearWinR.position.set(0.42, 1.48, -2.565);
      const handleGeo = track(new THREE.BoxGeometry(0.05, 0.16, 0.07));
      const hL = new THREE.Mesh(handleGeo, chromeMat);
      hL.position.set(-0.10, 1.12, -2.58);
      const hR = new THREE.Mesh(handleGeo, chromeMat);
      hR.position.set(0.10, 1.12, -2.58);
      const hingeGeo = track(new THREE.BoxGeometry(0.09, 0.10, 0.08));
      for (const hx of [-0.82, 0.82]) {
        for (const hy of [0.84, 1.48]) {
          const hinge = new THREE.Mesh(hingeGeo, steelMat);
          hinge.position.set(hx, hy, -2.57);
          this.group.add(hinge);
        }
      }
      const rearStencilTex = track(createSwatRearTexture());
      const rearStencilMat = track(
        new THREE.MeshStandardMaterial({ map: rearStencilTex, roughness: 0.48, metalness: 0.25 })
      );
      const rearStencil = new THREE.Mesh(track(new THREE.PlaneGeometry(1.36, 0.56)), rearStencilMat);
      rearStencil.rotation.y = Math.PI;
      rearStencil.position.set(0, 1.10, -2.58);
      this.group.add(
        rearDoorSeam,
        rearDoorFrameL,
        rearDoorFrameR,
        rearWinL,
        rearWinR,
        hL,
        hR,
        rearStencil
      );

      // Heavy Steel SWAT Battering Pushbar Ram Bumper + Headlights + Taillights + SWAT Plate
      const bumperF = new THREE.Mesh(track(new THREE.BoxGeometry(2.34, 0.24, 0.28)), armorMat);
      bumperF.position.set(0, 0.56, 2.66);
      const ramGeo = track(new THREE.BoxGeometry(0.15, 0.74, 0.22));
      const ramL = new THREE.Mesh(ramGeo, steelMat);
      ramL.position.set(-0.56, 0.84, 2.75);
      const ramR = new THREE.Mesh(ramGeo, steelMat);
      ramR.position.set(0.56, 0.84, 2.75);
      const crossGeo = track(new THREE.BoxGeometry(1.84, 0.11, 0.13));
      const cross1 = new THREE.Mesh(crossGeo, steelMat);
      cross1.position.set(0, 1.07, 2.77);
      const cross2 = new THREE.Mesh(crossGeo, steelMat);
      cross2.position.set(0, 0.78, 2.77);

      const headGeo = track(new THREE.BoxGeometry(0.36, 0.18, 0.08));
      const headL = new THREE.Mesh(headGeo, headMat);
      headL.position.set(-0.82, 0.88, 2.58);
      const headR = new THREE.Mesh(headGeo, headMat);
      headR.position.set(0.82, 0.88, 2.58);

      const tailGeo = track(new THREE.BoxGeometry(0.24, 0.42, 0.08));
      const tailL = new THREE.Mesh(tailGeo, tailMat);
      tailL.position.set(-0.92, 0.96, -2.56);
      const tailR = new THREE.Mesh(tailGeo, tailMat);
      tailR.position.set(0.92, 0.96, -2.56);

      const rearStep = new THREE.Mesh(track(new THREE.BoxGeometry(2.26, 0.16, 0.28)), armorMat);
      rearStep.position.set(0, 0.46, -2.62);

      const plateTex = track(createLicensePlateTexture('SWAT 86'));
      const plateMat = track(
        new THREE.MeshStandardMaterial({
          map: plateTex,
          emissive: '#ffffff',
          emissiveMap: plateTex,
          emissiveIntensity: 0.42,
        })
      );
      const plate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.46, 0.23)), plateMat);
      plate.rotation.y = Math.PI;
      plate.position.set(0, 0.68, -2.585);

      this.group.add(bumperF, ramL, ramR, cross1, cross2, headL, headR, tailL, tailR, rearStep, plate);

      // Tactical Roof Red & Blue SWAT Strobe Lightbar + Rear Flashing Beacons + Additive Glow Halos!
      const barY = 1.96;
      const barBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 0.08, 0.3)), armorMat);
      barBase.position.set(0, barY, 0.96);

      const redCore = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.13, 0.16)), this.redCoreMat);
      redCore.position.set(-0.48, barY + 0.11, 0.96);
      const blueCore = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.13, 0.16)), this.blueCoreMat);
      blueCore.position.set(0.48, barY + 0.11, 0.96);

      const redDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.2, 0.28)), redDomeMat);
      redDome.position.set(-0.48, barY + 0.11, 0.96);
      const blueDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.2, 0.28)), blueDomeMat);
      blueDome.position.set(0.48, barY + 0.11, 0.96);

      // Rear roof corner flashing beacons
      const rearBeaconGeo = track(new THREE.CylinderGeometry(0.10, 0.11, 0.16, 12));
      const rearRed = new THREE.Mesh(rearBeaconGeo, redDomeMat);
      rearRed.position.set(-0.78, barY + 0.08, -2.18);
      const rearBlue = new THREE.Mesh(rearBeaconGeo, blueDomeMat);
      rearBlue.position.set(0.78, barY + 0.08, -2.18);

      this.redHalo = new THREE.Sprite(this.redHaloMat);
      this.redHalo.scale.set(2.0, 2.0, 1);
      this.redHalo.position.set(-0.5, barY + 0.16, 0.96);
      this.blueHalo = new THREE.Sprite(this.blueHaloMat);
      this.blueHalo.scale.set(2.0, 2.0, 1);
      this.blueHalo.position.set(0.5, barY + 0.16, 0.96);

      this.group.add(
        barBase,
        redCore,
        blueCore,
        redDome,
        blueDome,
        rearRed,
        rearBlue,
        this.redHalo,
        this.blueHalo
      );
    }

    // === DETAILED 5-SPOKE / DOG-DISH POLICE WHEELS ===
    const wheelR = isSwat ? 0.42 : 0.37;
    const wheelW = isSwat ? 0.34 : 0.29;
    const tireGeo = track(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 18));
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = track(new THREE.CylinderGeometry(wheelR * 0.66, wheelR * 0.66, wheelW + 0.01, 14));
    rimGeo.rotateZ(Math.PI / 2);
    const lipGeo = track(new THREE.TorusGeometry(wheelR * 0.64, 0.024, 6, 18));
    lipGeo.rotateY(Math.PI / 2);
    const spokeGeo = track(new THREE.BoxGeometry(0.032, wheelR * 0.54, 0.044));
    const hubGeo = track(new THREE.CylinderGeometry(wheelR * 0.28, wheelR * 0.28, 0.065, 14));
    hubGeo.rotateZ(Math.PI / 2);

    const tireMat = track(new THREE.MeshStandardMaterial({ color: '#111118', roughness: 0.88 }));
    const rimMat = isSwat ? steelMat : armorMat;
    const wxOff = isSwat ? 1.11 : 1.01;
    const wzFront = isSwat ? 1.56 : 1.44;
    const wzRear = isSwat ? -1.52 : -1.42;

    for (const [wx, wz, side] of [
      [-wxOff, wzFront, -1],
      [wxOff, wzFront, 1],
      [-wxOff, wzRear, -1],
      [wxOff, wzRear, 1],
    ]) {
      const wg = new THREE.Group();
      wg.position.set(wx, wheelR, wz);

      const tire = new THREE.Mesh(tireGeo, tireMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      const lip = new THREE.Mesh(lipGeo, isSwat ? steelMat : chromeMat);
      lip.position.x = side * (wheelW * 0.45);
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      hub.position.x = side * (wheelW * 0.42);
      wg.add(tire, rim, lip, hub);

      // 5 radial spokes
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        const a = (sIdx * Math.PI * 2) / 5;
        const spoke = new THREE.Mesh(spokeGeo, chromeMat);
        spoke.position.set(side * (wheelW * 0.41), Math.cos(a) * (wheelR * 0.32), Math.sin(a) * (wheelR * 0.32));
        spoke.rotation.x = a;
        wg.add(spoke);
      }

      this.group.add(wg);
      this.wheelMeshes.push(wg);
    }

    // Crisp dark translucent ground contact shadow plane under land cruisers & SWAT vans
    const groundShadowMat = track(
      new THREE.MeshBasicMaterial({
        map: getPoliceGroundShadowTexture(),
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    const groundShadow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(isSwat ? 2.9 : 2.65, isSwat ? 5.65 : 5.15)),
      groundShadowMat
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.y = 0.03;
    this.group.add(groundShadow);
  }

  // =========================================================================
  // ICONIC 1986 arcade SOLMAR SPD "BARRACUDA" POLICE BOAT (kind === 'boat')
  // =========================================================================
  _buildPredatorBoat({
    track,
    primaryBodyMat,
    whitePaintMat,
    mintAccentMat,
    armorMat,
    wheelWellMat,
    clearGlassMat,
    chromeMat,
    steelMat,
    redDomeMat,
    blueDomeMat,
    headMat,
  }) {
    this.boatBody = new THREE.Group();
    this.group.add(this.boatBody);

    const vcpdGreenMat = primaryBodyMat;
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.2 })
    );
    const deckMat = track(
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.82, metalness: 0.08 })
    );
    const consoleMat = track(
      new THREE.MeshStandardMaterial({ color: '#141a24', roughness: 0.52, metalness: 0.25 })
    );
    const tintedWindshieldMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0e2238',
        roughness: 0.06,
        metalness: 0.28,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.62,
      })
    );
    const gunmetalMat = track(
      new THREE.MeshStandardMaterial({ color: '#1a202c', metalness: 0.82, roughness: 0.28 })
    );
    const outboardBlackMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0f131b',
        roughness: 0.22,
        metalness: 0.45,
        clearcoat: 0.88,
        clearcoatRoughness: 0.1,
      })
    );
    const navRedMat = track(
      new THREE.MeshStandardMaterial({ color: '#ff1e42', emissive: '#ff1e42', emissiveIntensity: 2.0 })
    );
    const navGreenMat = track(
      new THREE.MeshStandardMaterial({ color: '#10ff6a', emissive: '#10ff6a', emissiveIntensity: 2.0 })
    );

    // 1. Sleek White Deep-V Fiberglass Hull (~6.4m long, 2.3m wide)
    const hull = new THREE.Mesh(getPredatorHullGeometry(), whitePaintMat);
    hull.receiveShadow = true;
    this.boatBody.add(hull);
    this.hitMeshes.push(hull);

    // Signature Solmar Police Green (#1c7c54) + Gold Pinstripe Hull Graphics & "SPD MARINE PATROL"
    const sideMat = track(
      new THREE.MeshPhysicalMaterial({
        map: getPredatorSideTexture(),
        roughness: 0.2,
        metalness: 0.16,
        clearcoat: 0.88,
        clearcoatRoughness: 0.09,
      })
    );
    const sideDecalGeo = track(new THREE.PlaneGeometry(3.45, 0.44));
    for (const side of [-1, 1]) {
      const sideDecal = new THREE.Mesh(sideDecalGeo, sideMat);
      sideDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      sideDecal.position.set(side * 1.158, 0.68, -0.62);
      this.boatBody.add(sideDecal);

      // Sweeping Solmar Police Green + Gold bow stripe hugging the flared forward sheer
      const greenBowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.14, 0.64, 0.85),
        new THREE.Vector3(side * 1.01, 0.70, 1.48),
        new THREE.Vector3(side * 0.78, 0.78, 2.12),
        new THREE.Vector3(side * 0.44, 0.88, 2.74),
        new THREE.Vector3(side * 0.05, 0.99, 3.28),
      ]);
      const greenBowStripe = new THREE.Mesh(
        track(new THREE.TubeGeometry(greenBowCurve, 14, 0.044, 6, false)),
        vcpdGreenMat
      );
      const goldPinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.15, 0.70, 0.85),
        new THREE.Vector3(side * 1.02, 0.76, 1.48),
        new THREE.Vector3(side * 0.79, 0.84, 2.12),
        new THREE.Vector3(side * 0.45, 0.94, 2.74),
        new THREE.Vector3(side * 0.05, 1.04, 3.28),
      ]);
      const goldPin = new THREE.Mesh(
        track(new THREE.TubeGeometry(goldPinCurve, 14, 0.015, 5, false)),
        goldMat
      );

      // Stainless gunwale rub-rail along entire raised sheer
      const rubRailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.06, 0.89, -3.04),
        new THREE.Vector3(side * 1.15, 0.96, -1.2),
        new THREE.Vector3(side * 1.15, 0.98, 0.0),
        new THREE.Vector3(side * 1.03, 1.02, 1.35),
        new THREE.Vector3(side * 0.60, 1.08, 2.52),
        new THREE.Vector3(0, 1.13, 3.35),
      ]);
      const rubRail = new THREE.Mesh(
        track(new THREE.TubeGeometry(rubRailCurve, 18, 0.026, 6, false)),
        chromeMat
      );

      // Stainless foredeck bow safety grab rails
      const bowRail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.015, 1.45, 6)), chromeMat);
      bowRail.rotation.x = Math.PI / 2;
      bowRail.rotation.z = side * 0.28;
      bowRail.position.set(side * 0.62, 1.16, 2.02);

      this.boatBody.add(greenBowStripe, goldPin, rubRail, bowRail);
    }

    // Foredeck SPD Green Chevron Accent + Bow Cleat & Navigation Lamps
    const chevronShape = new THREE.Shape();
    chevronShape.moveTo(-0.46, 0);
    chevronShape.lineTo(0.46, 0);
    chevronShape.lineTo(0, 1.65);
    chevronShape.closePath();
    const chevronGeo = track(new THREE.ExtrudeGeometry(chevronShape, { depth: 0.018, bevelEnabled: false }));
    chevronGeo.rotateX(-Math.PI / 2);
    chevronGeo.rotateY(Math.PI);
    const foredeckChevron = new THREE.Mesh(chevronGeo, vcpdGreenMat);
    foredeckChevron.position.set(0, 1.105, 1.44);

    const bowCleat = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.04, 0.06)), chromeMat);
    bowCleat.position.set(0, 1.14, 2.94);
    const navHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.07, 0.2)), chromeMat);
    navHousing.position.set(0, 1.145, 3.12);
    const navPort = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.05, 0.12)), navRedMat);
    navPort.position.set(-0.075, 1.15, 3.14);
    const navStbd = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.05, 0.12)), navGreenMat);
    navStbd.position.set(0.075, 1.15, 3.14);
    this.boatBody.add(foredeckChevron, bowCleat, navHousing, navPort, navStbd);

    // 2. Open Center-Console Cockpit, Dark Dash, Tinted Wrap-Around Windshield & Helm Controls
    const deckFloor = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.04, 3.35)), deckMat);
    deckFloor.position.set(0, 0.58, -0.58);

    const consoleBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.98, 0.96, 1.06)), whitePaintMat);
    consoleBase.position.set(0, 1.06, 0.18);
    this.hitMeshes.push(consoleBase);

    const consoleTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.01, 0.08, 1.08)), vcpdGreenMat);
    consoleTrim.position.set(0, 1.18, 0.18);

    const consoleDash = new THREE.Mesh(track(new THREE.BoxGeometry(0.94, 0.26, 0.72)), consoleMat);
    consoleDash.position.set(0, 1.56, 0.12);
    consoleDash.rotation.x = 0.22;
    this.hitMeshes.push(consoleDash);

    // Glowing marine radar/sonar screen + compass pod + stainless steering wheel + twin throttles
    const sonarMat = track(
      new THREE.MeshStandardMaterial({ color: '#052e2b', emissive: '#10b981', emissiveIntensity: 1.35 })
    );
    const sonarScreen = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.16, 0.03)), sonarMat);
    sonarScreen.position.set(0.22, 1.62, -0.22);
    sonarScreen.rotation.x = -0.35;

    const wheelRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.165, 0.018, 8, 16)), chromeMat);
    wheelRim.position.set(-0.18, 1.48, -0.44);
    wheelRim.rotation.x = -0.38;
    const wheelHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8)), steelMat);
    wheelHub.rotation.x = Math.PI / 2 - 0.38;
    wheelHub.position.set(-0.18, 1.49, -0.38);

    for (const tx of [0.16, 0.24]) {
      const thLever = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.2, 6)), chromeMat);
      thLever.position.set(tx, 1.62, -0.28);
      thLever.rotation.x = 0.3;
      const thKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 6, 6)), armorMat);
      thKnob.position.set(tx, 1.72, -0.25);
      this.boatBody.add(thLever, thKnob);
    }

    // Tinted Wrap-Around Console Windshield + Chrome Frame
    const wsFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.44, 0.04)), tintedWindshieldMat);
    wsFront.position.set(0, 1.80, 0.36);
    wsFront.rotation.x = -0.46;
    const wsTopBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.0, 0.032, 0.05)), chromeMat);
    wsTopBar.position.set(0, 1.98, 0.26);
    wsTopBar.rotation.x = -0.46;
    const wsSideGeo = track(new THREE.BoxGeometry(0.04, 0.38, 0.56));
    for (const side of [-1, 1]) {
      const wsWing = new THREE.Mesh(wsSideGeo, tintedWindshieldMat);
      wsWing.position.set(side * 0.48, 1.78, 0.08);
      wsWing.rotation.x = -0.14;
      this.boatBody.add(wsWing);
    }

    // Helm Leaning-Post Seat Bolster & Aft Transom Bench
    const helmBench = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.16, 0.36)), consoleMat);
    helmBench.position.set(0, 1.18, -1.16);
    for (const lx of [-0.4, 0.4]) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 6)), chromeMat);
      post.position.set(lx, 0.88, -1.16);
      this.boatBody.add(post);
    }
    const aftBench = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.26, 0.42)), whitePaintMat);
    aftBench.position.set(0, 0.74, -1.96);

    this.boatBody.add(
      deckFloor,
      consoleBase,
      consoleTrim,
      consoleDash,
      sonarScreen,
      wheelRim,
      wheelHub,
      wsFront,
      wsTopBar,
      helmBench,
      aftBench
    );

    // 3. Stainless Tubular Radar Arch over Console + Spinning White Radar Bar + Flashing Red/Blue Lightbar & Halos
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.04, 0.98, -0.52),
      new THREE.Vector3(-0.98, 1.76, -0.42),
      new THREE.Vector3(-0.74, 2.38, -0.26),
      new THREE.Vector3(0.0, 2.48, -0.20),
      new THREE.Vector3(0.74, 2.38, -0.26),
      new THREE.Vector3(0.98, 1.76, -0.42),
      new THREE.Vector3(1.04, 0.98, -0.52),
    ]);
    const archMain = new THREE.Mesh(track(new THREE.TubeGeometry(archCurve, 22, 0.044, 8, false)), chromeMat);
    this.hitMeshes.push(archMain);

    for (const side of [-1, 1]) {
      const strutCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.02, 0.98, -0.02),
        new THREE.Vector3(side * 0.86, 1.82, -0.18),
        new THREE.Vector3(side * 0.68, 2.38, -0.25),
      ]);
      const strut = new THREE.Mesh(track(new THREE.TubeGeometry(strutCurve, 10, 0.028, 6, false)), chromeMat);
      // Tall marine VHF whip antennas on radar arch shoulders
      const vhfAnt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.014, 1.35, 6)), chromeMat);
      vhfAnt.position.set(side * 0.76, 3.05, -0.34);
      vhfAnt.rotation.x = -0.16;
      this.boatBody.add(strut, vhfAnt);
    }

    // Arch Top Equipment Plate + Spinning White Marine Radar Scanner Bar
    const archPlate = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.055, 0.34)), whitePaintMat);
    archPlate.position.set(0, 2.50, -0.20);
    const radarPedestal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 10)), whitePaintMat);
    radarPedestal.position.set(0, 2.61, -0.24);
    this.radarBar = new THREE.Group();
    this.radarBar.position.set(0, 2.74, -0.24);
    const radarScanner = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.085, 0.11)), whitePaintMat);
    const radarTipL = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.09, 0.115)), vcpdGreenMat);
    radarTipL.position.x = -0.42;
    const radarTipR = radarTipL.clone();
    radarTipR.position.x = 0.42;
    this.radarBar.add(radarScanner, radarTipL, radarTipR);

    // Flashing Red/Blue Police Lightbar Mounted Forward on Radar Arch + Additive Halos
    const barY = 2.57;
    const barZ = 0.02;
    const barMount = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.05, 0.22)), chromeMat);
    barMount.position.set(0, barY - 0.04, barZ);

    const buildBoatRotor = (rx, coreMat) => {
      const rotor = new THREE.Group();
      rotor.position.set(rx, barY + 0.06, barZ);
      const core = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.10, 0.08)), coreMat);
      const refl = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.11, 0.12)), chromeMat);
      rotor.add(core, refl);
      this.beaconRotors.push(rotor);
      return rotor;
    };
    const redRotor = buildBoatRotor(-0.34, this.redCoreMat);
    const blueRotor = buildBoatRotor(0.34, this.blueCoreMat);
    blueRotor.rotation.y = Math.PI * 0.5;

    const redDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.17, 0.21)), redDomeMat);
    redDome.position.set(-0.34, barY + 0.06, barZ);
    const blueDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.17, 0.21)), blueDomeMat);
    blueDome.position.set(0.34, barY + 0.06, barZ);
    const centerPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.20, 0.17, 0.22)), chromeMat);
    centerPod.position.set(0, barY + 0.06, barZ);

    this.redHalo = new THREE.Sprite(this.redHaloMat);
    this.redHalo.scale.set(1.9, 1.9, 1);
    this.redHalo.position.set(-0.36, barY + 0.1, barZ);
    this.blueHalo = new THREE.Sprite(this.blueHaloMat);
    this.blueHalo.scale.set(1.9, 1.9, 1);
    this.blueHalo.position.set(0.36, barY + 0.1, barZ);

    // Arch-mounted forward marine searchlight
    const searchSpot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.075, 0.14, 10)), chromeMat);
    searchSpot.rotation.x = Math.PI / 2;
    searchSpot.position.set(0, 2.57, 0.18);
    const searchLens = new THREE.Mesh(track(new THREE.CircleGeometry(0.055, 10)), headMat);
    searchLens.position.set(0, 2.57, 0.255);

    this.boatBody.add(
      archMain,
      archPlate,
      radarPedestal,
      this.radarBar,
      barMount,
      redRotor,
      blueRotor,
      redDome,
      blueDome,
      centerPod,
      this.redHalo,
      this.blueHalo,
      searchSpot,
      searchLens
    );

    // 4. Twin Black Outboard Motors at the Stern with Rotating 3-Blade Silver Propellers
    const bladeGeo = track(new THREE.BoxGeometry(0.044, 0.14, 0.018));
    const lowerUnitGeo = track(new THREE.CylinderGeometry(0.055, 0.072, 0.36, 10));
    lowerUnitGeo.rotateX(Math.PI / 2);

    for (const sx of [-0.44, 0.44]) {
      const ob = new THREE.Group();
      ob.position.set(sx, 0.62, -3.28);

      const clamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.32, 0.26)), steelMat);
      clamp.position.set(0, 0.12, 0.16);

      const cowl = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.56, 0.56)), outboardBlackMat);
      cowl.position.set(0, 0.54, -0.04);
      this.hitMeshes.push(cowl);

      const cowlCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.08, 0.50)), armorMat);
      cowlCap.position.set(0, 0.84, -0.04);
      const cowlStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.39, 0.075, 0.57)), vcpdGreenMat);
      cowlStripe.position.set(0, 0.58, -0.04);
      const cowlGold = new THREE.Mesh(track(new THREE.BoxGeometry(0.392, 0.025, 0.572)), goldMat);
      cowlGold.position.set(0, 0.52, -0.04);

      const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.64, 0.24)), outboardBlackMat);
      leg.position.set(0, -0.02, -0.02);
      const cavPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.30, 0.028, 0.34)), steelMat);
      cavPlate.position.set(0, -0.26, -0.04);
      const gearcase = new THREE.Mesh(lowerUnitGeo, outboardBlackMat);
      gearcase.position.set(0, -0.36, -0.04);
      const skeg = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.18, 0.18)), outboardBlackMat);
      skeg.position.set(0, -0.47, -0.02);

      // 3-Blade Silver Propeller
      const propGroup = new THREE.Group();
      propGroup.position.set(0, -0.36, -0.25);
      const propHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.028, 0.10, 8)), chromeMat);
      propHub.rotation.x = Math.PI / 2;
      propGroup.add(propHub);
      for (let b = 0; b < 3; b++) {
        const a = (b * Math.PI * 2) / 3;
        const bl = new THREE.Mesh(bladeGeo, chromeMat);
        bl.position.set(Math.sin(a) * 0.088, Math.cos(a) * 0.088, 0);
        bl.rotation.z = -a;
        bl.rotation.x = 0.36;
        propGroup.add(bl);
      }
      this.boatProps.push(propGroup);

      ob.add(clamp, cowl, cowlCap, cowlStripe, cowlGold, leg, cavPlate, gearcase, skeg, propGroup);
      this.boatBody.add(ob);
    }

    // 5. Twin Dark Gunmetal Bow-Mounted Marine Machine Guns on the Foredeck
    const mgPedGeo = track(new THREE.CylinderGeometry(0.045, 0.068, 0.24, 8));
    const mgRecGeo = track(new THREE.BoxGeometry(0.11, 0.13, 0.44));
    const mgShroudGeo = track(new THREE.CylinderGeometry(0.036, 0.040, 0.42, 8));
    mgShroudGeo.rotateX(Math.PI / 2);
    const mgBarrelGeo = track(new THREE.CylinderGeometry(0.018, 0.020, 0.68, 8));
    mgBarrelGeo.rotateX(Math.PI / 2);
    const mgFlashGeo = track(new THREE.CylinderGeometry(0.028, 0.018, 0.09, 8));
    mgFlashGeo.rotateX(Math.PI / 2);
    const mgAmmoGeo = track(new THREE.BoxGeometry(0.10, 0.13, 0.16));

    for (const gx of [-0.30, 0.30]) {
      const mg = new THREE.Group();
      mg.position.set(gx, 1.12, 1.76);
      const ped = new THREE.Mesh(mgPedGeo, steelMat);
      ped.position.set(0, 0.11, 0);
      const rec = new THREE.Mesh(mgRecGeo, gunmetalMat);
      rec.position.set(0, 0.24, 0.04);
      const shroud = new THREE.Mesh(mgShroudGeo, gunmetalMat);
      shroud.position.set(0, 0.25, 0.42);
      const barrel = new THREE.Mesh(mgBarrelGeo, steelMat);
      barrel.position.set(0, 0.25, 0.58);
      const flash = new THREE.Mesh(mgFlashGeo, gunmetalMat);
      flash.position.set(0, 0.25, 0.94);
      const ammoBox = new THREE.Mesh(mgAmmoGeo, vcpdGreenMat);
      ammoBox.position.set(gx < 0 ? -0.10 : 0.10, 0.21, 0.06);
      mg.add(ped, rec, shroud, barrel, flash, ammoBox);
      this.boatBody.add(mg);
    }

    // 6. Stylized SPD Marine Officer Silhouette Standing at the Helm
    const khakiMat = track(new THREE.MeshStandardMaterial({ color: '#ccb78a', roughness: 0.62 }));
    const oliveMat = track(new THREE.MeshStandardMaterial({ color: '#3b3528', roughness: 0.68 }));
    const skinMat = track(new THREE.MeshStandardMaterial({ color: '#e6b48c', roughness: 0.54 }));
    const shadesMat = track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.94, roughness: 0.08 }));

    const cop = new THREE.Group();
    cop.position.set(-0.18, 0.60, -0.82);

    const legGeo = track(new THREE.CylinderGeometry(0.08, 0.068, 0.78, 8));
    const copLegL = new THREE.Mesh(legGeo, oliveMat);
    copLegL.position.set(-0.11, 0.39, 0);
    const copLegR = new THREE.Mesh(legGeo, oliveMat);
    copLegR.position.set(0.11, 0.39, 0);
    const copPelvis = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.16, 0.18, 10)), oliveMat);
    copPelvis.scale.set(1.12, 1, 0.74);
    copPelvis.position.set(0, 0.80, 0);

    const copTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.155, 0.48, 10)), khakiMat);
    copTorso.scale.set(1.16, 1, 0.72);
    copTorso.position.set(0, 1.12, 0);
    this.hitMeshes.push(copTorso);

    const copShoulders = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.088, 0.28, 5, 8)), khakiMat);
    copShoulders.rotation.z = Math.PI / 2;
    copShoulders.position.set(0, 1.32, 0);
    const copTie = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.26, 0.02)), oliveMat);
    copTie.position.set(0, 1.16, 0.13);
    const copBadge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 6)), goldMat);
    copBadge.rotation.x = Math.PI / 2;
    copBadge.position.set(-0.095, 1.24, 0.135);

    // Arms reaching forward to grip helm wheel & throttles
    const sleeveGeo = track(new THREE.CapsuleGeometry(0.046, 0.14, 4, 6));
    sleeveGeo.rotateX(Math.PI / 2 - 0.32);
    const forearmGeo = track(new THREE.CapsuleGeometry(0.034, 0.24, 4, 6));
    forearmGeo.rotateX(Math.PI / 2 - 0.12);
    for (const side of [-1, 1]) {
      const slv = new THREE.Mesh(sleeveGeo, khakiMat);
      slv.position.set(side * 0.19, 1.23, 0.11);
      const arm = new THREE.Mesh(forearmGeo, skinMat);
      arm.position.set(side * 0.16, 1.09, 0.29);
      cop.add(slv, arm);
    }

    const copNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.054, 0.066, 0.1, 8)), skinMat);
    copNeck.position.set(0, 1.40, 0.01);
    const copHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.118, 10, 8)), skinMat);
    copHead.scale.set(0.92, 1.04, 0.98);
    copHead.position.set(0, 1.50, 0.02);
    const copShades = new THREE.Mesh(track(new THREE.BoxGeometry(0.185, 0.045, 0.022)), shadesMat);
    copShades.position.set(0, 1.51, 0.13);
    const copBrow = new THREE.Mesh(track(new THREE.BoxGeometry(0.19, 0.008, 0.024)), goldMat);
    copBrow.position.set(0, 1.533, 0.132);

    const capBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.124, 0.12, 0.052, 12)), oliveMat);
    capBand.position.set(0, 1.59, 0.015);
    const capCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.124, 0.058, 12)), khakiMat);
    capCrown.position.set(0, 1.64, 0.01);
    const capBrim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.124, 0.134, 0.015, 10, 1, false, -Math.PI * 0.42, Math.PI * 0.84)),
      armorMat
    );
    capBrim.position.set(0, 1.57, 0.072);
    capBrim.rotation.x = 0.16;
    const capBadge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 6)), goldMat);
    capBadge.rotation.x = Math.PI / 2;
    capBadge.position.set(0, 1.615, 0.142);

    cop.add(
      copLegL,
      copLegR,
      copPelvis,
      copTorso,
      copShoulders,
      copTie,
      copBadge,
      copNeck,
      copHead,
      copShades,
      copBrow,
      capBand,
      capCrown,
      capBrim,
      capBadge
    );
    this.boatBody.add(cop);

    // 7. Animated White V-Shaped Water Wake Foam Planes behind the Stern
    this.wakeGroup = new THREE.Group();
    this.wakeGroup.position.set(0, 0.14, -3.15);

    this.wakeMat = track(
      new THREE.MeshBasicMaterial({
        map: getBoatWakeTexture(),
        color: '#e8fbff',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    const wingGeo = track(new THREE.PlaneGeometry(1.45, 5.2));
    wingGeo.rotateX(-Math.PI / 2);
    wingGeo.rotateY(Math.PI);
    wingGeo.translate(0, 0, -2.6); // Anchor bright narrow front edge at z = 0 (stern), fans wide toward -Z!

    const wakePort = new THREE.Mesh(wingGeo, this.wakeMat);
    wakePort.position.set(-0.55, 0.0, 0);
    wakePort.rotation.y = 0.28; // Fans outward to port (-X) forming crisp V-wake

    const wakeStbd = new THREE.Mesh(wingGeo, this.wakeMat);
    wakeStbd.position.set(0.55, 0.0, 0);
    wakeStbd.rotation.y = -0.28; // Fans outward to starboard (+X)

    const propWashGeo = track(new THREE.PlaneGeometry(1.15, 4.4));
    propWashGeo.rotateX(-Math.PI / 2);
    propWashGeo.rotateY(Math.PI);
    propWashGeo.translate(0, 0.015, -2.2);
    const wakeCenter = new THREE.Mesh(propWashGeo, this.wakeMat);

    this.wakeGroup.add(wakePort, wakeStbd, wakeCenter);
    this.wakeGroup.scale.set(0.35, 1, 0.25);
    this.group.add(this.wakeGroup);
  }

  getHitMeshes() {
    return this.hitMeshes;
  }

  updateVisuals({ moving = false, speed = null, sirenOn = false, dt = 0.016 } = {}) {
    if (this.officerRig) {
      this.officerRig.updateAnimation(moving ? 'sprint' : 'idle', dt);
      return;
    }

    if (this.kind === 'boat') {
      const effSpeed = typeof speed === 'number' ? Math.abs(speed) : moving ? 14 : 0;
      const speedNorm = THREE.MathUtils.clamp(effSpeed / 22, 0, 1.4);

      // Wave bobbing, gentle roll & realistic bow pitch-up onto plane with speed
      this.waveClock += dt * (2.3 + Math.min(effSpeed * 0.11, 2.8));
      if (this.boatBody) {
        const bob = Math.sin(this.waveClock) * 0.065 + Math.cos(this.waveClock * 0.63) * 0.028;
        const targetPitch = -THREE.MathUtils.clamp(speedNorm * 0.14, 0, 0.18) + Math.sin(this.waveClock * 1.1) * 0.024;
        const targetRoll = Math.cos(this.waveClock * 0.85) * (0.036 + speedNorm * 0.015);
        const k = Math.min(1, dt * 7);
        this.boatBody.position.y = THREE.MathUtils.lerp(this.boatBody.position.y, bob, k);
        this.boatBody.rotation.x = THREE.MathUtils.lerp(this.boatBody.rotation.x, targetPitch, k);
        this.boatBody.rotation.z = THREE.MathUtils.lerp(this.boatBody.rotation.z, targetRoll, k);
      }

      // Spin twin 3-blade outboard propellers + top radar bar
      const propSpin = dt * (5.5 + effSpeed * 1.9);
      for (let i = 0; i < this.boatProps.length; i++) {
        this.boatProps[i].rotation.z += propSpin * (i % 2 === 0 ? 1 : -1);
      }
      if (this.radarBar) {
        this.radarBar.rotation.y += dt * 3.8;
      }

      // Animate V-shaped white water wake foam scaling smoothly with speed
      if (this.wakeGroup && this.wakeMat) {
        const wakeActive = effSpeed > 0.35;
        this.wakeGroup.visible = wakeActive;
        if (wakeActive) {
          const frothPulse = 0.92 + Math.sin(this.waveClock * 6.5) * 0.09;
          const lenScale = (0.28 + speedNorm * 1.05) * frothPulse;
          const widScale = 0.45 + speedNorm * 0.72;
          this.wakeGroup.scale.set(widScale, 1, lenScale);
          this.wakeMat.opacity = THREE.MathUtils.clamp(0.24 + speedNorm * 0.56, 0.2, 0.84) * frothPulse;
        }
      }
    } else if (moving || (typeof speed === 'number' && Math.abs(speed) > 0.1)) {
      const spinRate = typeof speed === 'number' ? (speed / 0.37) : 16;
      this.wheelSpin += dt * spinRate;
      for (const w of this.wheelMeshes) w.rotation.x = this.wheelSpin;
    }

    if (sirenOn) {
      this.flashClock += dt * 14;
      for (let i = 0; i < this.beaconRotors.length; i++) {
        this.beaconRotors[i].rotation.y += dt * (i % 2 === 0 ? 13.5 : -13.5);
      }
      const pulse = Math.sin(this.flashClock);
      const redActive = pulse > 0;
      const strobe = 0.72 + 0.28 * Math.abs(Math.sin(this.flashClock * 3));

      this.redCoreMat.emissiveIntensity = redActive ? 5.6 * strobe : 0.2;
      this.blueCoreMat.emissiveIntensity = redActive ? 0.2 : 5.6 * strobe;
      this.redDomeMat.emissiveIntensity = redActive ? 1.95 * strobe : 0.12;
      this.blueDomeMat.emissiveIntensity = redActive ? 0.12 : 1.95 * strobe;
      this.redHaloMat.opacity = redActive ? 0.92 * strobe : 0.05;
      this.blueHaloMat.opacity = redActive ? 0.05 : 0.92 * strobe;
    } else {
      this.redCoreMat.emissiveIntensity = 0.35;
      this.blueCoreMat.emissiveIntensity = 0.35;
      this.redDomeMat.emissiveIntensity = 0.18;
      this.blueDomeMat.emissiveIntensity = 0.18;
      this.redHaloMat.opacity = 0.0;
      this.blueHaloMat.opacity = 0.0;
    }
  }

  dispose() {
    if (this.officerRig) {
      this.officerRig.dispose();
      return;
    }
    for (const d of this.disposables) d.dispose?.();
  }
}
