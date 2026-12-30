import * as THREE from 'three';
import { mergeStaticMeshes } from './renderCost.js';
import {
  BRIDGES,
  BUILDINGS,
  BUILDING_AABBS,
  CAR_DEALERSHIPS,
  CITY_FILLER_BUILDINGS,
  FENCE_AABBS,
  GAS_STATIONS,
  INITIAL_PICKUPS,
  INITIAL_VEHICLES,
  ISLAND_POLYGONS,
  PAY_N_SPRAY,
  ROADS,
  SAFE_SPAWNS,
  getTerrainHeight,
  isPointOnLand,
} from '../config/worldData';
import { RAMPAGE_MISSIONS, STREET_RACES } from '../config/sideActivities';
import { MISSION_START_MARKERS } from '../config/economy';
import {
  createArtDecoFacadeTexture,
  createAsphaltPBRMaps,
  createAsphaltTextures,
  createBeachSandTexture,
  createFacadeBumpTexture,
  createPalmBarkTexture,
  createSidewalkTexture,
  createVerticalNeonBladeTexture,
} from './ProceduralTextures';

function createNeonSignTexture(text, neonColor, bgHex = '#120826') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = neonColor;
  ctx.lineWidth = 8;
  ctx.shadowColor = neonColor;
  ctx.shadowBlur = 18;
  ctx.strokeRect(10, 10, 492, 108);

  const fontSize = text.length > 14 ? 36 : text.length > 11 ? 42 : 50;
  ctx.font = `900 ${fontSize}px Orbitron, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = neonColor;
  ctx.shadowBlur = 24;
  ctx.fillText(text, 256, 66, 468);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMissionCylinderGradientTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 64, 256);

  // Bright Solmar mission halo strongest near pavement, fading softly upward
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.24, 'rgba(255, 225, 245, 0.72)');
  grad.addColorStop(0.62, 'rgba(255, 170, 225, 0.30)');
  grad.addColorStop(1.0, 'rgba(255, 130, 210, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  // Subtle retro 1986 horizontal light scanbands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (let y = 18; y < 248; y += 22) {
    ctx.fillRect(0, y, 64, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMissionBadgeTexture(letter, accentColor = '#ff2a85') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Deep retro square plate with glowing neon double border
  const bg = ctx.createLinearGradient(0, 0, 256, 256);
  bg.addColorStop(0, 'rgba(26, 8, 44, 0.92)');
  bg.addColorStop(1, 'rgba(12, 4, 24, 0.94)');
  ctx.fillStyle = bg;
  ctx.fillRect(22, 22, 212, 212);

  // Outer classic Solmar pink neon aura border
  ctx.strokeStyle = '#ff2a85';
  ctx.lineWidth = 10;
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 24;
  ctx.strokeRect(20, 20, 216, 216);

  // Inner signature character accent border
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 18;
  ctx.strokeRect(34, 34, 188, 188);

  // Bold classic arcade mission letter (L, C, M, D, V)
  ctx.font = '900 142px Orbitron, "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accentColor;
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 28;
  ctx.fillText(letter, 128, 134);

  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 14;
  ctx.fillText(letter, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createHotelBladeSignTexture(label, neonColor, accentColor) {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return _createFallbackWhiteTexture();

  const bg = ctx.createLinearGradient(0, 0, 256, 0);
  bg.addColorStop(0, '#110620');
  bg.addColorStop(0.5, '#220e3d');
  bg.addColorStop(1, '#110620');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 1024);

  // Outer & inner glowing Art Deco neon frame
  ctx.strokeStyle = neonColor;
  ctx.lineWidth = 10;
  ctx.shadowColor = neonColor;
  ctx.shadowBlur = 24;
  ctx.strokeRect(14, 16, 228, 992);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 14;
  ctx.strokeRect(28, 30, 200, 964);

  // Art Deco chevron crown & footer motifs
  for (const [cy, dir] of [[56, 1], [968, -1]]) {
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, cy + dir * 10);
    ctx.lineTo(128, cy - dir * 8);
    ctx.lineTo(192, cy + dir * 10);
    ctx.stroke();
  }

  const words = String(label || '').trim().split(/\s+/).filter(Boolean);
  const rows = [];
  words.forEach((w, wi) => {
    for (const ch of w) rows.push(ch);
    if (wi < words.length - 1) rows.push('');
  });

  const stepY = 820 / Math.max(1, rows.length);
  const fontSize = Math.max(44, Math.min(72, Math.floor(stepY * 0.78)));
  ctx.font = `900 ${fontSize}px Orbitron, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  rows.forEach((ch, idx) => {
    const cy = 112 + (idx + 0.5) * stepY;
    if (!ch) {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 5;
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(62, cy - 6);
      ctx.lineTo(128, cy + 10);
      ctx.lineTo(194, cy - 6);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = neonColor;
    ctx.shadowColor = neonColor;
    ctx.shadowBlur = 30;
    ctx.fillText(ch, 128, cy);
    ctx.fillStyle = '#fff5fb';
    ctx.shadowColor = neonColor;
    ctx.shadowBlur = 12;
    ctx.fillText(ch, 128, cy);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createVerticalBladeSignTexture(topWord, bottomWord, neonColor, accentColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 256, 0);
  bg.addColorStop(0, '#160928');
  bg.addColorStop(0.5, '#251142');
  bg.addColorStop(1, '#160928');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 1024);

  ctx.strokeStyle = neonColor;
  ctx.lineWidth = 10;
  ctx.shadowColor = neonColor;
  ctx.shadowBlur = 24;
  ctx.strokeRect(14, 16, 228, 992);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 14;
  ctx.strokeRect(28, 30, 200, 964);

  const letters = [...topWord, '', ...bottomWord];
  const stepY = 900 / letters.length;
  ctx.font = '900 76px Orbitron, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  letters.forEach((ch, idx) => {
    const cy = 84 + idx * stepY;
    if (!ch) {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 6;
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(56, cy - 8);
      ctx.lineTo(128, cy + 12);
      ctx.lineTo(200, cy - 8);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = neonColor;
    ctx.shadowColor = neonColor;
    ctx.shadowBlur = 32;
    ctx.fillText(ch, 128, cy);
    ctx.fillStyle = '#fff5fb';
    ctx.shadowColor = neonColor;
    ctx.shadowBlur = 14;
    ctx.fillText(ch, 128, cy);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPalmFrondTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  const midY = 128;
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

  const leafletCount = 28;
  for (let i = 0; i < leafletCount; i++) {
    const t = i / (leafletCount - 1);
    const bx = 18 + t * 468;
    const envelope = Math.pow(Math.sin(t * Math.PI * 0.92 + 0.14), 0.72) * (1 - 0.14 * t);
    const len = 114 * envelope;
    const halfBase = 4.6 * (1 - 0.35 * t);
    const sweep = 0.78 + t * 0.44;

    for (const side of [-1, 1]) {
      const tipX = bx + Math.sin(sweep) * len;
      const tipY = midY + side * Math.cos(sweep) * len;
      const ctrlX = bx + Math.sin(sweep * 0.72) * len * 0.56;
      const ctrlY = midY + side * Math.cos(sweep * 0.65) * len * 0.58;

      const leafGrad = ctx.createLinearGradient(bx, midY, tipX, tipY);
      const warmShift = i % 3 === 0 ? 1 : 0;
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
    }
  }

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

function createStripedAwningTexture(stripeHex, altHex = '#fff7ed') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const stripes = 8;
  const w = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeHex : altHex;
    ctx.fillRect(i * w, 0, w, 128);
  }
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

  ctx.fillStyle = '#1b132e';
  ctx.fillRect(0, 0, 512, 192);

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

    if (isDoor) {
      ctx.strokeStyle = '#3b1d0f';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 4, topY + 26, bayW - 8, h - 28);
      ctx.beginPath();
      ctx.moveTo(x + bayW / 2, topY + 26);
      ctx.lineTo(x + bayW / 2, topY + h);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + bayW / 2 - 8, topY + h * 0.55, 4, 20);
      ctx.fillRect(x + bayW / 2 + 4, topY + h * 0.55, 4, 20);
    }

    ctx.fillStyle = '#fde68a';
    ctx.fillRect(x, topY + 22, bayW, 4);
  }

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

  const plankH = 24;
  for (let y = 0; y < 256; y += plankH) {
    const shade = ((y * 17) % 24) - 12;
    ctx.fillStyle = `rgb(${156 + shade}, ${112 + Math.round(shade * 0.8)}, ${78 + Math.round(shade * 0.6)})`;
    ctx.fillRect(0, y, 256, plankH - 2);
    ctx.fillStyle = 'rgba(32, 18, 10, 0.68)';
    ctx.fillRect(0, y + plankH - 2, 256, 2);
    ctx.fillStyle = 'rgba(255, 232, 205, 0.08)';
    ctx.fillRect(0, y + 4, 256, 2);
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

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#fff5cc';
  ctx.fillRect(54, 0, 20, 256);
  ctx.fillStyle = '#1e1336';
  ctx.fillRect(50, 0, 4, 256);
  ctx.fillRect(74, 0, 4, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHelipadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#232834';
  ctx.fillRect(0, 0, 512, 512);

  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 8;
  ctx.setLineDash([22, 16]);
  ctx.beginPath();
  ctx.arc(256, 256, 226, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(256, 256, 188, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.fillRect(256 - 92, 148, 36, 216);
  ctx.fillRect(256 + 56, 148, 36, 216);
  ctx.fillRect(256 - 92, 238, 184, 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createRunwayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Sun-weathered airport runway asphalt
  ctx.fillStyle = '#2b2f38';
  ctx.fillRect(0, 0, 1024, 256);

  // Tire skid streaks in touchdown zones
  ctx.fillStyle = 'rgba(12, 14, 18, 0.34)';
  ctx.fillRect(160, 74, 190, 108);
  ctx.fillRect(674, 74, 190, 108);

  // Crisp outer white runway side stripes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(10, 14, 1004, 8);
  ctx.fillRect(10, 234, 1004, 8);

  // Threshold piano-key bars on both ends
  for (let i = 0; i < 6; i++) {
    const y = 34 + i * 33;
    ctx.fillRect(24, y, 56, 18);
    ctx.fillRect(944, y, 56, 18);
  }

  // Runway numbers "09" (west end) and "27" (east end)
  ctx.font = '900 58px Orbitron, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';

  ctx.save();
  ctx.translate(128, 128);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('09', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(896, 128);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('27', 0, 0);
  ctx.restore();

  // Dashed white runway centerlines
  for (let x = 188; x <= 800; x += 68) {
    ctx.fillRect(x, 122, 42, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createGolfTurfTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Alternating mowed emerald fairway stripes
  const stripes = 16;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3ea84b' : '#4bbd54';
    ctx.fillRect(i * sw, 0, sw, 512);
  }
  for (let i = 0; i < 4000; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,220,0.06)' : 'rgba(15,65,24,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLighthouseStripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const bands = 6;
  const bandH = 512 / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f45b69' : '#fff8ee';
    ctx.fillRect(0, i * bandH, 512, bandH);
  }
  const portholeY = [128, 298, 426];
  for (const py of portholeY) {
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTerracottaRoofTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#c85a3b';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 12;
  const cols = 10;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = ((r * 7 + c * 13) % 18) - 9;
      ctx.fillStyle = `rgb(${204 + shade}, ${92 + Math.round(shade * 0.6)}, ${60 + Math.round(shade * 0.4)})`;
      ctx.fillRect(c * cw + 1, r * rh + 1, cw - 2, rh - 2);
      ctx.fillStyle = 'rgba(72, 22, 10, 0.34)';
      ctx.fillRect(c * cw, (r + 1) * rh - 2, cw, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVolleyballNetTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, 118);
    ctx.stroke();
  }
  for (let y = 12; y <= 118; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillStyle = '#ff2e97';
  ctx.fillRect(0, 4, 256, 5);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 116, 256, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVolleyballTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const colors = ['#ffffff', '#ff2e97', '#00e5ff', '#fde047', '#ffffff', '#ff6b9e'];
  const pw = 256 / colors.length;
  for (let i = 0; i < colors.length; i++) {
    ctx.fillStyle = colors[i];
    ctx.fillRect(i * pw, 0, pw + 1, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLifeguardFlagTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0, '#ff1f5a');
  grad.addColorStop(0.55, '#ff2e88');
  grad.addColorStop(1, '#e11d48');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#fff7fb';
  ctx.fillRect(0, 14, 256, 10);
  ctx.fillRect(0, 104, 256, 10);
  ctx.fillRect(92, 42, 44, 14);
  ctx.fillRect(107, 27, 14, 44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVcpdCrestTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Authentic 1986 Solmar Green & Gold SPD Shield Crest
  ctx.fillStyle = '#1c7c54';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(128, 18);
  ctx.lineTo(222, 56);
  ctx.lineTo(206, 168);
  ctx.lineTo(128, 238);
  ctx.lineTo(50, 168);
  ctx.lineTo(34, 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 54px Orbitron, "Arial Black", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPD', 128, 126);

  ctx.font = '700 20px Orbitron, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('SOLMAR', 128, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEasterPlaqueTexture(text = 'HAPPY EASTER!') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 512, 160);
  grad.addColorStop(0, '#2a0f45');
  grad.addColorStop(0.5, '#3b1560');
  grad.addColorStop(1, '#240b3b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = '#ffd84d';
  ctx.lineWidth = 8;
  ctx.shadowColor = '#ffd84d';
  ctx.shadowBlur = 16;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.strokeStyle = '#d946ef';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 472, 120);

  ctx.font = '900 44px Orbitron, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff9db';
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 18;
  ctx.fillText(text, 256, 74);

  ctx.font = '700 18px Orbitron, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.shadowBlur = 8;
  ctx.fillText('SBN SECRET ALCOVE • 1986', 256, 120);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createLunarSurfaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#8b9099';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    const v = 120 + ((i * 29) % 42);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 3, 3);
  }

  const craters = [
    [130, 145, 42],
    [355, 160, 56],
    [248, 295, 62],
    [140, 360, 34],
    [390, 345, 40],
    [235, 120, 26],
    [315, 240, 22],
  ];
  for (const [cx, cy, r] of craters) {
    const g = ctx.createRadialGradient(cx - r * 0.18, cy - r * 0.18, r * 0.12, cx, cy, r);
    g.addColorStop(0, '#686d76');
    g.addColorStop(0.74, '#737882');
    g.addColorStop(0.92, '#b0b5be');
    g.addColorStop(1, 'rgba(139,144,153,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createViceMoonFlagTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0, '#1e1b4b');
  bg.addColorStop(0.5, '#ff2a85');
  bg.addColorStop(1, '#ffb347');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 160);

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(128, 84, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ff2a85';
  for (let y = 84; y < 116; y += 8) {
    ctx.fillRect(92, y, 72, 3);
  }

  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(0, 118, 256, 42);

  ctx.font = '900 26px Orbitron, "Arial Black", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOLMAR', 128, 34);
  ctx.font = '800 18px Orbitron, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('STAGE 3 • 1986', 128, 139);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeachBallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const panels = ['#ef4444', '#ffffff', '#facc15', '#2563eb', '#ff2e97', '#00e5ff'];
  const pw = 512 / panels.length;
  for (let i = 0; i < panels.length; i++) {
    ctx.fillStyle = panels[i];
    ctx.fillRect(i * pw, 0, pw + 1, 256);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(i * pw, 0, 2, 256);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillRect(0, 230, 512, 26);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 26, 512, 3);
  ctx.fillRect(0, 227, 512, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTurquoiseTileTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 0, 256, 256);

  const size = 32;
  for (let y = 0; y < 256; y += size) {
    for (let x = 0; x < 256; x += size) {
      const alt = ((x / size) + (y / size)) % 2 === 0;
      ctx.fillStyle = alt ? '#2dd4bf' : '#14b8a6';
      ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(x + 3, y + 3, size - 6, 4);
    }
  }
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(0, 118, 256, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSaveCassetteLabelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff5fa';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#ff2e97';
  ctx.fillRect(0, 0, 512, 54);
  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(0, 54, 512, 12);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(0, 66, 512, 8);

  ctx.font = '900 32px Orbitron, "Arial Black", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOLMAR SAVE', 256, 28);

  ctx.font = '800 22px Orbitron, sans-serif';
  ctx.fillStyle = '#1e1b4b';
  ctx.fillText('OCEAN VIEW • SIDE A • 86', 256, 224);

  ctx.fillStyle = '#140c24';
  ctx.fillRect(108, 94, 296, 94);
  ctx.strokeStyle = '#ff2e97';
  ctx.lineWidth = 4;
  ctx.strokeRect(108, 94, 296, 94);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVolumetricBeamMaterial(hexColor, opacity = 0.24) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.5);
        float fade = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
        gl_FragColor = vec4(uColor * 1.25, fresnel * fade * uOpacity);
      }
    `,
  });
}

function createInstancedArtDecoTexture() {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Bright sunlit stucco base so InstancedMesh.setColorAt tints cleanly into 1986 Miami pastels
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle Miami stucco plaster micro-grain (high-value so pastel tints remain crisp)
  for (let i = 0; i < 2400; i++) {
    const gx = (i * 83 + (i % 13) * 17) % 512;
    const gy = (i * 149 + (i % 7) * 23) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(215, 206, 200, 0.16)';
    ctx.fillRect(gx, gy, 3, 2);
  }

  // Vertical Art Deco 3-groove fluted pilasters between bays
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(x, 0, 8, 512);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.fillRect(x + 1, 24, 2, 488);
    ctx.fillRect(x + 5, 24, 2, 488);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.14)';
    ctx.fillRect(x + 8, 24, 2, 488);
  }

  const floors = 8;
  const cols = 8;
  const parapetH = 24;
  const groundH = 68;
  const upperH = 512 - parapetH - groundH;
  const upperRows = floors - 1;
  const floorH = upperH / upperRows;
  const colW = 512 / cols;

  // Upper Art Deco Parapet & Cornice with subtle baked pink/cyan/gold neon accent bands
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, parapetH);
  ctx.fillStyle = 'rgba(24, 18, 42, 0.72)';
  ctx.fillRect(0, 6, 512, 13);
  ctx.fillStyle = '#ff4d94';
  ctx.fillRect(0, 7, 512, 3);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 11.5, 512, 2.5);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(0, 15.5, 512, 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fillRect(0, 19, 512, 4);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.fillRect(0, 23, 512, 3);

  // Upper floors with horizontal Art Deco eyebrow sunshade ledges
  for (let r = 0; r < upperRows; r++) {
    const fy = parapetH + r * floorH;
    // Signature white Art Deco horizontal eyebrow ledge + cast shadow
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fillRect(0, fy + 2, 512, 5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.fillRect(0, fy + 7, 512, 4);

    for (let c = 0; c < cols; c++) {
      const wx = c * colW + 10;
      const wy = fy + 13;
      const ww = colW - 20;
      const wh = floorH - 18;

      // Crisp white Art Deco outer frame + dark bronze inner sash
      ctx.fillStyle = 'rgba(255, 252, 246, 0.92)';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      ctx.fillStyle = '#182234';
      ctx.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);

      // 35% warm glowing golden interior rooms vs 65% sunset peach/amber coastal glass reflection
      const seed = (r * 31 + c * 17) % 20;
      const glassGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (seed < 7) {
        glassGrad.addColorStop(0.0, '#fff7cc');
        glassGrad.addColorStop(0.55, '#ffc857');
        glassGrad.addColorStop(1.0, '#b45309');
        ctx.fillStyle = glassGrad;
        ctx.fillRect(wx, wy, ww, wh);
        // Subtle Venetian blind lines
        ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
        for (let by = wy + 3; by < wy + wh * 0.45; by += 4) {
          ctx.fillRect(wx, by, ww, 1);
        }
      } else {
        glassGrad.addColorStop(0.0, '#ffbfa0');
        glassGrad.addColorStop(0.28, '#5b89a8');
        glassGrad.addColorStop(0.65, '#1e354d');
        glassGrad.addColorStop(1.0, '#0c1624');
        ctx.fillStyle = glassGrad;
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Sunset peach/amber diagonal reflection streak on glass
      ctx.fillStyle = seed < 7 ? 'rgba(255, 250, 228, 0.25)' : 'rgba(255, 214, 178, 0.30)';
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx + ww * 0.44, wy);
      ctx.lineTo(wx + ww * 0.62, wy);
      ctx.lineTo(wx + ww * 0.18, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Horizontal & vertical Art Deco casement mullions
      ctx.fillStyle = 'rgba(241, 245, 249, 0.62)';
      ctx.fillRect(wx, wy + wh * 0.5, ww, 2);
    }
  }

  // Ground floor: Striped pastel cafe awning band + warm glowing hotel lobby windows
  const gfY = 512 - groundH;
  const awH = 18;
  const sw = 512 / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 4 === 0 ? '#ff85b3' : i % 4 === 2 ? '#67e8f9' : '#fffaf2';
    ctx.fillRect(i * sw, gfY, sw + 0.5, awH);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.fillRect(0, gfY + awH, 512, 4);

  const lobbyY = gfY + awH + 4;
  const lobbyH = 512 - lobbyY - 3;
  for (let c = 0; c < cols; c++) {
    const lx = c * colW + 8;
    const lw = colW - 16;
    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(lx - 2, lobbyY - 2, lw + 4, lobbyH + 4);
    const lg = ctx.createLinearGradient(lx, lobbyY, lx, lobbyY + lobbyH);
    lg.addColorStop(0.0, '#fff7cc');
    lg.addColorStop(0.55, '#fbbf24');
    lg.addColorStop(1.0, '#92400e');
    ctx.fillStyle = lg;
    ctx.fillRect(lx, lobbyY, lw, lobbyH);
    ctx.fillStyle = '#fff5db';
    ctx.fillRect(lx, lobbyY + lobbyH * 0.32, lw, 2);
    ctx.fillRect(lx + lw * 0.5 - 1, lobbyY, 2, lobbyH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function isOnAnyRoad(x, z, pad = 2.5) {
  for (const r of ROADS.vertical) {
    if (Math.abs(x - r.x) < r.width * 0.5 + pad && z >= r.minZ - pad && z <= r.maxZ + pad) {
      return true;
    }
  }
  for (const r of ROADS.horizontal) {
    if (Math.abs(z - r.z) < r.width * 0.5 + pad && x >= r.minX - pad && x <= r.maxX + pad) {
      return true;
    }
  }
  return false;
}

function overlapsAnyBuilding(x, z, pad = 2.0) {
  for (const b of BUILDINGS) {
    if (Math.abs(x - b.x) < b.w * 0.5 + pad && Math.abs(z - b.z) < b.d * 0.5 + pad) {
      return true;
    }
  }
  for (const b of CITY_FILLER_BUILDINGS) {
    if (Math.abs(x - b.x) < b.w * 0.5 + pad && Math.abs(z - b.z) < b.d * 0.5 + pad) {
      return true;
    }
  }
  return false;
}

function _createFallbackWhiteTexture() {
  const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function _finalizeFacadeCanvas(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Style 1: 1986 Miami Art Deco Hotels (256x256)
function createArtDecoHotelFacadeTexture() {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.32)' : 'rgba(203,190,180,0.16)';
    ctx.fillRect((i * 53) % S, (i * 89) % S, 2, 1);
  }

  // Vertical 3-groove Deco pilasters
  for (let x = 0; x < S; x += 42.66) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(x, 0, 5, S);
    ctx.fillStyle = 'rgba(148,163,184,0.35)';
    ctx.fillRect(x + 1, 14, 1.5, S - 14);
    ctx.fillRect(x + 3.2, 14, 1.5, S - 14);
  }

  // Deco neon parapet band
  ctx.fillStyle = '#1e1b2e';
  ctx.fillRect(0, 3, S, 8);
  ctx.fillStyle = '#ff4d94';
  ctx.fillRect(0, 4, S, 2);
  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(0, 7, S, 2);

  const floors = 6;
  const topH = 14;
  const groundH = 38;
  const floorH = (S - topH - groundH) / floors;
  const cols = 6;
  const colW = S / cols;

  for (let r = 0; r < floors; r++) {
    const fy = topH + r * floorH;
    // Signature Miami horizontal eyebrow sunshade + cast shadow
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, fy + 1, S, 3);
    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    ctx.fillRect(0, fy + 4, S, 2.5);

    for (let c = 0; c < cols; c++) {
      const wx = c * colW + 7;
      const wy = fy + 8;
      const ww = colW - 14;
      const wh = floorH - 11;
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);
      const lit = (r * 7 + c * 5) % 11 < 4;
      const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (lit) {
        g.addColorStop(0, '#fff7cc');
        g.addColorStop(0.6, '#fbbf24');
        g.addColorStop(1, '#92400e');
      } else {
        g.addColorStop(0, '#ffc4a3');
        g.addColorStop(0.4, '#4b7ca1');
        g.addColorStop(1, '#102136');
      }
      ctx.fillStyle = g;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(255,255,255,0.58)';
      ctx.fillRect(wx, wy + wh * 0.5, ww, 1.2);
    }
  }

  // Striped hotel lobby awning + warm lobby glass
  const gfY = S - groundH;
  const sw = S / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#ff69b4' : i % 3 === 1 ? '#38bdf8' : '#fff7ed';
    ctx.fillRect(i * sw, gfY, sw + 0.5, 10);
  }
  ctx.fillStyle = 'rgba(15,23,42,0.35)';
  ctx.fillRect(0, gfY + 10, S, 3);
  for (let c = 0; c < cols; c++) {
    const lx = c * colW + 5;
    const lw = colW - 10;
    const ly = gfY + 14;
    const lh = groundH - 16;
    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(lx - 1, ly - 1, lw + 2, lh + 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(lx, ly, lw, lh);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(lx + lw * 0.5 - 1, ly, 2, lh);
  }
  return _finalizeFacadeCanvas(canvas);
}

// Style 2: 1980s Downtown Glass Curtain-Wall Skyscrapers (256x256)
function createGlassSkyscraperFacadeTexture() {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  // Reflective tinted sky-curtain glass base (tinted nicely by b.color)
  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, '#dbeafe');
  bg.addColorStop(0.5, '#93c5fd');
  bg.addColorStop(1, '#60a5fa');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  const floors = 10;
  const cols = 8;
  const floorH = S / floors;
  const colW = S / cols;

  // Curtain-wall glass panes with sunset reflections & lit office bands
  for (let r = 0; r < floors; r++) {
    const fy = r * floorH;
    const isMech = r === 0 || r === 5;
    for (let c = 0; c < cols; c++) {
      const wx = c * colW + 2;
      const wy = fy + 2;
      const ww = colW - 4;
      const wh = floorH - 4;
      if (isMech) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(148,163,184,0.35)';
        for (let ly = wy + 3; ly < wy + wh - 2; ly += 4) {
          ctx.fillRect(wx + 2, ly, ww - 4, 1.5);
        }
      } else {
        const lit = (r * 13 + c * 7) % 10 < 4;
        const pg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (lit) {
          pg.addColorStop(0, '#fef9c3');
          pg.addColorStop(0.5, '#67e8f9');
          pg.addColorStop(1, '#1e3a5f');
        } else {
          pg.addColorStop(0, '#fbcfe8');
          pg.addColorStop(0.35, '#3b82f6');
          pg.addColorStop(1, '#0f172a');
        }
        ctx.fillStyle = pg;
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
    // Metallic horizontal spandrel mullion
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, fy, S, 2.5);
    ctx.fillStyle = 'rgba(226,232,240,0.65)';
    ctx.fillRect(0, fy + 2.5, S, 1.2);
  }

  // Vertical anodized metallic mullions
  for (let c = 0; c < cols; c++) {
    const mx = c * colW;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(mx, 0, 2.5, S);
    ctx.fillStyle = 'rgba(241,245,249,0.55)';
    ctx.fillRect(mx + 2.5, 0, 1, S);
  }

  // Diagonal 1980s mirrored glass sky sheen
  ctx.fillStyle = 'rgba(255, 224, 210, 0.20)';
  ctx.beginPath();
  ctx.moveTo(0, S);
  ctx.lineTo(S * 0.45, 0);
  ctx.lineTo(S * 0.68, 0);
  ctx.lineTo(S * 0.22, S);
  ctx.closePath();
  ctx.fill();

  // Sleek dark corporate marble ground lobby
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, S - 24, S, 24);
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#fde68a' : '#38bdf8';
    ctx.fillRect(c * colW + 5, S - 20, colW - 10, 16);
  }
  return _finalizeFacadeCanvas(canvas);
}

// Style 3: Tamarind Heights / Coral Condos (256x256)
function createHavanaCondoFacadeTexture() {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff5ea';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(180,120,90,0.12)';
    ctx.fillRect((i * 71) % S, (i * 113) % S, 2, 2);
  }

  // Terracotta tile parapet trim along top edge
  ctx.fillStyle = '#c2410c';
  ctx.fillRect(0, 0, S, 13);
  for (let x = 0; x < S; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? '#ea580c' : '#9a3412';
    ctx.fillRect(x, 2, 10, 9);
  }
  ctx.fillStyle = '#fff7ed';
  ctx.fillRect(0, 13, S, 3);

  const floors = 4;
  const cols = 4;
  const topH = 18;
  const groundH = 54;
  const floorH = (S - topH - groundH) / floors;
  const colW = S / cols;

  // Arched balcony recesses & wrought-iron railings
  for (let r = 0; r < floors; r++) {
    const fy = topH + r * floorH;
    for (let c = 0; c < cols; c++) {
      const bx = c * colW + 8;
      const by = fy + 5;
      const bw = colW - 16;
      const bh = floorH - 8;

      // Arched recess shadow
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(bx + bw * 0.5, by + bw * 0.38, bw * 0.48, Math.PI, 0);
      ctx.lineTo(bx + bw, by + bh);
      ctx.lineTo(bx, by + bh);
      ctx.closePath();
      ctx.fill();

      // Warm Cuban interior window glow inside arch
      const lit = (r + c * 3) % 3 !== 0;
      ctx.fillStyle = lit ? '#fdba74' : '#334155';
      ctx.fillRect(bx + 6, by + bw * 0.25, bw - 12, bh - bw * 0.25 - 10);

      // Wrought-iron balcony railing across lower third
      const railY = by + bh - 12;
      ctx.fillStyle = '#18181b';
      ctx.fillRect(bx - 1, railY, bw + 2, 2);
      ctx.fillRect(bx - 1, railY + 10, bw + 2, 2.5);
      for (let rx = bx + 2; rx < bx + bw - 1; rx += 5) {
        ctx.fillRect(rx, railY, 1.5, 12);
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(0, fy + floorH - 2, S, 2);
  }

  // Ground floor colorful striped Havana storefront awnings + shop windows
  const gfY = S - groundH;
  const sw = S / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#ea580c' : i % 3 === 1 ? '#14b8a6' : '#fef3c7';
    ctx.fillRect(i * sw, gfY, sw + 0.5, 13);
  }
  ctx.fillStyle = 'rgba(24,24,27,0.38)';
  ctx.fillRect(0, gfY + 13, S, 3);
  for (let c = 0; c < cols; c++) {
    const sx = c * colW + 7;
    const sw2 = colW - 14;
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(sx - 2, gfY + 18, sw2 + 4, groundH - 20);
    ctx.fillStyle = c % 2 === 0 ? '#fde68a' : '#fed7aa';
    ctx.fillRect(sx, gfY + 20, sw2, groundH - 24);
  }
  return _finalizeFacadeCanvas(canvas);
}

// Style 4: Port Solmar Warehouses & Fort Calder Barracks (256x256)
function createWarehouseFacadeTexture() {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  // Corrugated steel & precast concrete base
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(51,65,85,0.22)';
    ctx.fillRect(x, 0, 3, S);
  }

  // Structural concrete pilasters & horizontal steel girts
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, S, 12);
  ctx.fillRect(0, 74, S, 8);
  ctx.fillRect(0, 148, S, 10);
  for (let x = 0; x < S; x += 64) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x, 0, 8, S);
    ctx.fillStyle = 'rgba(15,23,42,0.25)';
    ctx.fillRect(x + 8, 0, 2, S);
  }

  // High industrial clerestory ribbon windows
  for (let bx = 12; bx < S; bx += 64) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, 30, 46, 28);
    for (let px = bx + 3; px < bx + 44; px += 11) {
      ctx.fillStyle = px % 22 === 3 ? '#fef08a' : '#475569';
      ctx.fillRect(px, 33, 8, 22);
    }
  }

  // Yellow & black diagonal hazard stripe band above loading bays
  const hazY = 158;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, hazY, S, 10);
  ctx.fillStyle = '#111827';
  for (let hx = -16; hx < S + 16; hx += 16) {
    ctx.beginPath();
    ctx.moveTo(hx, hazY);
    ctx.lineTo(hx + 8, hazY);
    ctx.lineTo(hx + 2, hazY + 10);
    ctx.lineTo(hx - 6, hazY + 10);
    ctx.closePath();
    ctx.fill();
  }

  // Wide corrugated roll-up loading bay doors
  for (let bx = 14; bx < S; bx += 64) {
    const dx = bx;
    const dy = 176;
    const dw = 42;
    const dh = 78;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(dx - 2, dy - 2, dw + 4, dh + 2);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(dx, dy, dw, dh);
    for (let ry = dy + 4; ry < dy + dh; ry += 6) {
      ctx.fillStyle = 'rgba(15,23,42,0.45)';
      ctx.fillRect(dx, ry, dw, 2);
    }
  }
  return _finalizeFacadeCanvas(canvas);
}

// Style 5: Retro 1986 Neon Strip Mall / Diner Plaza (256x256)
function createNeonStripMallFacadeTexture() {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff9f2';
  ctx.fillRect(0, 0, S, S);

  // Retro glass-block vertical piers
  for (let x = 0; x < S; x += 64) {
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(x, 0, 8, S);
    ctx.fillStyle = 'rgba(56,189,248,0.35)';
    for (let gy = 4; gy < S; gy += 10) {
      ctx.fillRect(x + 1, gy, 6, 7);
    }
  }

  // Glowing horizontal magenta & cyan fascia sign bands
  ctx.fillStyle = '#17092b';
  ctx.fillRect(0, 12, S, 24);
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(0, 15, S, 5);
  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(0, 26, S, 5);

  // Upper clerestory plaza windows
  for (let bx = 12; bx < S; bx += 64) {
    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(bx, 48, 44, 42);
    const g = ctx.createLinearGradient(bx, 48, bx, 90);
    g.addColorStop(0, '#fbcfe8');
    g.addColorStop(0.5, '#38bdf8');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fillRect(bx + 2, 50, 40, 38);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(bx + 20, 50, 2, 38);
  }

  // Mid-wall neon diner fascia band + checkerboard tile trim
  ctx.fillStyle = '#1e1b2e';
  ctx.fillRect(0, 108, S, 20);
  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(0, 111, S, 4);
  ctx.fillStyle = '#ff4d94';
  ctx.fillRect(0, 120, S, 4);
  for (let tx = 0; tx < S; tx += 8) {
    ctx.fillStyle = (tx / 8) % 2 === 0 ? '#18181b' : '#fef3c7';
    ctx.fillRect(tx, 128, 8, 6);
    ctx.fillStyle = (tx / 8) % 2 === 1 ? '#18181b' : '#fef3c7';
    ctx.fillRect(tx, 134, 8, 6);
  }

  // Bright illuminated storefront display windows along ground arcade
  for (let bx = 11; bx < S; bx += 64) {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(bx - 2, 152, 50, 96);
    const sg = ctx.createLinearGradient(bx, 154, bx, 246);
    sg.addColorStop(0, '#fef08a');
    sg.addColorStop(0.55, '#fb923c');
    sg.addColorStop(1, '#7c2d12');
    ctx.fillStyle = sg;
    ctx.fillRect(bx, 154, 46, 92);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(bx + 22, 154, 2, 92);
  }
  return _finalizeFacadeCanvas(canvas);
}

// Style 6: Art Deco Cinema / Lounge Tower (256x256)
function createDecoCinemaTowerFacadeTexture() {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fdf8f3';
  ctx.fillRect(0, 0, S, S);

  // Fluted vertical Deco pilasters
  for (let x = 0; x < S; x += 32) {
    ctx.fillStyle = '#f1e7dd';
    ctx.fillRect(x, 0, 7, S);
    ctx.fillStyle = 'rgba(100,116,139,0.28)';
    ctx.fillRect(x + 2, 0, 1.5, S);
    ctx.fillRect(x + 4.5, 0, 1.5, S);
  }

  // Top geometric Deco chevron frieze
  ctx.fillStyle = '#1e1b2e';
  ctx.fillRect(0, 0, S, 20);
  ctx.strokeStyle = '#ffd84d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= S; x += 16) {
    ctx.lineTo(x, x % 32 === 0 ? 15 : 5);
  }
  ctx.stroke();

  // Central vertical glowing pastel/neon lounge rib
  ctx.fillStyle = '#241038';
  ctx.fillRect(116, 20, 24, S - 20);
  ctx.fillStyle = '#ff6ec7';
  ctx.fillRect(121, 24, 5, S - 28);
  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(130, 24, 5, S - 28);

  // Tall recessed Art Deco lounge windows flanking the vertical neon spine
  const floors = 6;
  const floorH = (S - 64) / floors;
  for (let r = 0; r < floors; r++) {
    const wy = 26 + r * floorH;
    for (const wx of [10, 42, 74, 150, 182, 214]) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(wx - 1.5, wy, 21, floorH - 7);
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + floorH - 7);
      wg.addColorStop(0, (r + wx) % 3 === 0 ? '#fde68a' : '#a5f3fc');
      wg.addColorStop(1, '#1e1b2e');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy + 1.5, 18, floorH - 10);
    }
  }

  // Ground cinema marquee entrance
  ctx.fillStyle = '#1e1b2e';
  ctx.fillRect(0, S - 36, S, 36);
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(0, S - 36, S, 3);
  ctx.fillStyle = '#fde047';
  for (let mx = 10; mx < S; mx += 18) {
    ctx.fillRect(mx, S - 29, 8, 8);
  }
  return _finalizeFacadeCanvas(canvas);
}

// Style 7: Tropical High-Rise Resort Condo with Cantilevered White Balconies (256x256)
function createTropicalResortCondoFacadeTexture() {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f4fbf9';
  ctx.fillRect(0, 0, S, S);

  const floors = 8;
  const floorH = S / floors;
  const cols = 4;
  const colW = S / cols;

  for (let r = 0; r < floors; r++) {
    const fy = r * floorH;
    // Deep recessed lanai sliding glass doors
    for (let c = 0; c < cols; c++) {
      const gx = c * colW + 5;
      const gw = colW - 10;
      const lit = (r * 5 + c * 3) % 7 < 3;
      const lg = ctx.createLinearGradient(gx, fy + 4, gx, fy + floorH - 9);
      if (lit) {
        lg.addColorStop(0, '#fef9c3');
        lg.addColorStop(0.55, '#fbbf24');
        lg.addColorStop(1, '#475569');
      } else {
        lg.addColorStop(0, '#bae6fd');
        lg.addColorStop(0.5, '#0ea5e9');
        lg.addColorStop(1, '#0f172a');
      }
      ctx.fillStyle = lg;
      ctx.fillRect(gx, fy + 4, gw, floorH - 12);
      // Sliding door frame
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(gx + gw * 0.5 - 1, fy + 4, 2, floorH - 12);
    }

    // Crisp white cantilevered horizontal balcony slab + cast shadow underneath
    ctx.fillStyle = 'rgba(15,23,42,0.34)';
    ctx.fillRect(0, fy, S, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, fy + floorH - 8, S, 5);
    // Teal/glass balcony balustrade bars
    ctx.fillStyle = 'rgba(20,184,166,0.45)';
    ctx.fillRect(0, fy + floorH - 13, S, 5);
    ctx.fillStyle = '#cbd5e1';
    for (let rx = 4; rx < S; rx += 12) {
      ctx.fillRect(rx, fy + floorH - 13, 1.5, 5);
    }
  }
  return _finalizeFacadeCanvas(canvas);
}

// Style 8: 1980s Brutalist Sandstone Downtown Office (256x256)
function createBrutalistOfficeFacadeTexture() {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  // Ribbed precast concrete base
  ctx.fillStyle = '#e7dfd4';
  ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(68,64,60,0.16)';
    ctx.fillRect(x, 0, 2, S);
  }

  const floors = 7;
  const floorH = (S - 28) / floors;

  // Deeply recessed horizontal bronze/amber ribbon windows
  for (let r = 0; r < floors; r++) {
    const fy = 10 + r * floorH;
    // Heavy concrete spandrel beam shadow
    ctx.fillStyle = 'rgba(28,25,23,0.42)';
    ctx.fillRect(0, fy + 2, S, 4);

    ctx.fillStyle = '#1c1917';
    ctx.fillRect(6, fy + 6, S - 12, floorH - 12);
    for (let wx = 10; wx < S - 14; wx += 24) {
      const lit = (r * 11 + wx) % 9 < 3;
      const bg = ctx.createLinearGradient(wx, fy + 7, wx, fy + floorH - 7);
      if (lit) {
        bg.addColorStop(0, '#fef08a');
        bg.addColorStop(0.6, '#d97706');
        bg.addColorStop(1, '#292524');
      } else {
        bg.addColorStop(0, '#94a3b8');
        bg.addColorStop(0.4, '#44403c');
        bg.addColorStop(1, '#0c0a09');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(wx, fy + 7, 20, floorH - 14);
    }
  }

  // Heavy structural vertical concrete piers
  for (let px = 0; px < S; px += 64) {
    ctx.fillStyle = '#d6ccc0';
    ctx.fillRect(px, 0, 9, S);
    ctx.fillStyle = 'rgba(28,25,23,0.28)';
    ctx.fillRect(px + 9, 0, 2.5, S);
  }

  // Recessed colonnade plaza base
  ctx.fillStyle = '#292524';
  ctx.fillRect(0, S - 22, S, 22);
  for (let lx = 14; lx < S; lx += 32) {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(lx, S - 18, 16, 14);
  }
  return _finalizeFacadeCanvas(canvas);
}

function createSurfFoamTexture() {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  // Soft translucent wave crest band (V=0 is inshore beach edge, V=1 is offshore ocean edge)
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.14, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.28, 'rgba(232, 252, 255, 0.72)');
  grad.addColorStop(0.58, 'rgba(186, 246, 255, 0.34)');
  grad.addColorStop(0.86, 'rgba(150, 240, 255, 0.12)');
  grad.addColorStop(1.0, 'rgba(150, 240, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Lacy organic Atlantic seafoam bubble clusters & scalloped crest edge
  for (let i = 0; i < 420; i++) {
    const fx = (i * 53 + (i % 11) * 19) % 256;
    const fy = 12 + ((i * 29 + (i % 7) * 13) % 72);
    const r = 1.6 + (i % 5) * 1.15;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.65)' : 'rgba(218, 250, 255, 0.42)';
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright frothy breaking leading crest line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  for (let x = 0; x <= 256; x += 8) {
    const y = 18 + Math.sin((x / 256) * Math.PI * 4) * 3.5 + Math.cos((x / 256) * Math.PI * 8) * 1.5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRampageSkullTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Outer glowing hot-pink/crimson retro radial halo
  const halo = ctx.createRadialGradient(128, 128, 28, 128, 128, 122);
  halo.addColorStop(0, 'rgba(255, 42, 133, 0.82)');
  halo.addColorStop(0.55, 'rgba(225, 29, 72, 0.45)');
  halo.addColorStop(1, 'rgba(225, 29, 72, 0.0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  // Neon emblem ring
  ctx.strokeStyle = '#ff2a85';
  ctx.lineWidth = 9;
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.arc(128, 128, 98, 0, Math.PI * 2);
  ctx.stroke();

  // Inner dark violet badge backing for crisp silhouette contrast
  ctx.fillStyle = 'rgba(24, 6, 36, 0.88)';
  ctx.beginPath();
  ctx.arc(128, 128, 90, 0, Math.PI * 2);
  ctx.fill();

  // Bold glowing white 1986 arcade skull cranium + jaw
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff5fa';
  ctx.beginPath();
  ctx.arc(128, 108, 52, Math.PI * 0.88, Math.PI * 0.12, false);
  ctx.lineTo(170, 144);
  ctx.quadraticCurveTo(166, 160, 152, 162);
  ctx.lineTo(152, 188);
  ctx.quadraticCurveTo(152, 198, 142, 198);
  ctx.lineTo(114, 198);
  ctx.quadraticCurveTo(104, 198, 104, 188);
  ctx.lineTo(104, 162);
  ctx.quadraticCurveTo(90, 160, 86, 144);
  ctx.closePath();
  ctx.fill();

  // Glowing crimson/hot-pink eye sockets
  ctx.shadowColor = '#ff1e56';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ff1e56';
  ctx.beginPath();
  ctx.ellipse(106, 114, 15, 17, -0.15, 0, Math.PI * 2);
  ctx.ellipse(150, 114, 15, 17, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Dark pupils for fierce arcade contrast
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1f0419';
  ctx.beginPath();
  ctx.ellipse(106, 114, 9, 11, -0.15, 0, Math.PI * 2);
  ctx.ellipse(150, 114, 9, 11, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Nasal cavity triangle
  ctx.fillStyle = '#1f0419';
  ctx.beginPath();
  ctx.moveTo(128, 130);
  ctx.lineTo(137, 150);
  ctx.lineTo(119, 150);
  ctx.closePath();
  ctx.fill();

  // Teeth gaps
  ctx.fillStyle = '#1f0419';
  for (const tx of [115, 127, 139]) {
    ctx.fillRect(tx - 2.5, 168, 5, 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCheckeredFlagTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const cell = 32;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const even = ((x / cell) + (y / cell)) % 2 === 0;
      ctx.fillStyle = even ? '#ffffff' : '#111827';
      ctx.fillRect(x, y, cell, cell);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createRaceBannerTexture(raceName = 'SOLMAR STREET RACE') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  // Deep retro midnight gradient panel
  const bg = ctx.createLinearGradient(0, 0, 1024, 192);
  bg.addColorStop(0, '#120726');
  bg.addColorStop(0.5, '#251042');
  bg.addColorStop(1, '#120726');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);

  // Checkered racing flag columns on left & right ends
  const sq = 24;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      const white = (row + col) % 2 === 0;
      ctx.fillStyle = white ? '#ffffff' : '#0f172a';
      ctx.fillRect(col * sq, row * sq, sq, sq);
      ctx.fillRect(1024 - (col + 1) * sq, row * sq, sq, sq);
    }
  }

  // Glowing electric neon border frame
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 20;
  ctx.strokeRect(104, 10, 816, 172);

  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 12;
  ctx.strokeRect(114, 20, 796, 152);

  // Main callout: RACE [DRIVE IN]
  ctx.font = '900 66px Orbitron, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 24;
  ctx.fillText('RACE [DRIVE IN]', 512, 74);

  // Race name subtitle
  ctx.font = '800 30px Orbitron, "Arial Black", sans-serif';
  ctx.fillStyle = '#7dd3fc';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 14;
  ctx.fillText(String(raceName).toUpperCase(), 512, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWaterfallTexture() {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return _createFallbackWhiteTexture();

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, 'rgba(6, 182, 212, 0.12)');
  grad.addColorStop(0.16, 'rgba(34, 211, 238, 0.78)');
  grad.addColorStop(0.5, 'rgba(165, 243, 252, 0.94)');
  grad.addColorStop(0.84, 'rgba(34, 211, 238, 0.78)');
  grad.addColorStop(1.0, 'rgba(6, 182, 212, 0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Cascading vertical turquoise-white water streaks & mist ribbons
  for (let i = 0; i < 42; i++) {
    const sx = 18 + ((i * 53) % 220);
    const sy = (i * 79) % 512;
    const w = 3 + (i % 5) * 2;
    const h = 48 + (i % 6) * 24;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.78)' : 'rgba(103, 232, 249, 0.55)';
    ctx.fillRect(sx, sy, w, h);
    if (sy + h > 512) {
      ctx.fillRect(sx, sy - 512, w, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCasinoMarqueeTexture(casinoName = 'STARLIGHT CASINO') {
  if (typeof document === 'undefined') return _createFallbackWhiteTexture();
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');
  if (!ctx) return _createFallbackWhiteTexture();

  const bg = ctx.createLinearGradient(0, 0, 1024, 224);
  bg.addColorStop(0, '#18052e');
  bg.addColorStop(0.5, '#330b4f');
  bg.addColorStop(1, '#18052e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 224);

  // 1986 Art Deco Gold & Hot-Pink Double Neon Frame
  ctx.strokeStyle = '#ffd84d';
  ctx.lineWidth = 10;
  ctx.shadowColor = '#ffd84d';
  ctx.shadowBlur = 22;
  ctx.strokeRect(12, 12, 1000, 200);

  ctx.strokeStyle = '#ff2a85';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 14;
  ctx.strokeRect(26, 26, 972, 172);

  // Art Deco corner diamond accents
  for (const dx of [74, 950]) {
    ctx.fillStyle = '#ffd84d';
    ctx.beginPath();
    ctx.moveTo(dx, 68);
    ctx.lineTo(dx + 28, 112);
    ctx.lineTo(dx, 156);
    ctx.lineTo(dx - 28, 112);
    ctx.closePath();
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 58px Orbitron, "Arial Black", sans-serif';
  ctx.fillStyle = '#fff9db';
  ctx.shadowColor = '#ffd84d';
  ctx.shadowBlur = 24;
  ctx.fillText('CASINO • [K] ENTER', 512, 86, 760);

  ctx.font = '800 32px Orbitron, "Arial Black", sans-serif';
  ctx.fillStyle = '#ff85c0';
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 16;
  ctx.fillText(String(casinoName).toUpperCase(), 512, 154, 760);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Tall signs lead the player from afar; up close they stand between the camera and the action
function showOnlyRingWhenClose(marker, ring, dx, dz) {
  const far = dx * dx + dz * dz > 12 * 12;
  for (const part of marker.children) if (part !== ring) part.visible = far;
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
    this.cityFillLight = null;
    this._shadowLightOffset = new THREE.Vector3(143, 92, -60);
    this._lastShadowSnapX = Number.NaN;
    this._lastShadowSnapZ = Number.NaN;
    this.lampGlobeMat = null;
    this.neonPointLights = [];
    this.neonAccentMats = [];
    this.warmWindowMats = [];
    this.roadMaterials = [];
    this._rainWetness = 0;
    this.roadNeonReflectionMat = null;
    this.volumetricShaftMat = null;
    this._neonBladePlacements = [];
    this._gantryPositions = [];
    this._facadeTexCache = new Map();
    this.timeOfDay = 9.5;
    this.nightFactor = 0.32;
    this.atmosphereIndex = 0;
    this._tmpSunDir = new THREE.Vector3();
    this._tmpColorA = new THREE.Color();
    this._tmpColorB = new THREE.Color();

    this.yachts = [];
    this.citizens = [];
    this.trafficLights = [];
    this.aviationBeacons = [];
    this.lifeguardFlags = [];
    this.golfFlags = [];
    this.lighthouse = null;
    this.atcRadar = null;
    this.baxterRadar = null;
    this.fountainWater = null;
    this._skyscraperBeaconPoints = [];
    this.pickupMeshes = new Map();
    this.missionStartMarkers = [];
    this.rampageMarkers = [];
    this.raceArches = [];
    this._instancedFacadeTex = null;
    this._instancedFacadeTextures = [];
    this.ammuNationShops = [];
    this.casinoLandmarks = [];
    this.waterfallEffects = [];
    this.missionBeacon = null;
    this.gpsBeacon = null;
    this._gpsBeaconParts = null;
    this.payNSprayRing = null;
    this.skyMesh = null;
    this.sunSprite = null;
    this.sunBaseScale = 98;
    this._lastSkyX = 288;
    this._lastSkyZ = 148;
    this.moonSizeIndex = 0;
    this.moonScales = [1.0, 1.65, 2.4, 3.3, 4.4];
    this._sunPopTimer = 0;

    this.hydrants = [];
    this.gasStationRings = [];
    this.dealershipShowrooms = [];
    this.streetPoles = [];
    this.poleInstanced = null;
    this._polesDirty = false;
    this._poleTmpObj = new THREE.Object3D();
    this._poleTmpQuatBase = new THREE.Quaternion();
    this._poleTmpQuatTilt = new THREE.Quaternion();
    this._poleTmpAxis = new THREE.Vector3();
    this._poleTmpEuler = new THREE.Euler();
    this.saveCassette = null;
    this.chocolateEgg = null;
    this.sharkRig = null;
    this.apt3cChainsaw = null;
    this.starPoolWater = null;
    this.surfWaves = [];
    this.flyingAirliner = null;
    this.payphoneBooths = [];
    this.explosiveBarrels = [];
    this.healKiosks = [];
    this.beachBallMesh = null;
    this.beachBallShadow = null;
    this.beachBallPos = new THREE.Vector3(356, 0.55, 148);
    this.beachBallVel = new THREE.Vector3(0, 0, 0);
    this.beachBallCombo = 0;
    this.beachBallLastBounceTime = 0;
    this.beachBallLastKickTime = -10;
    this.beachBallGroundBounces = 0;
    this.beachBallSandRestTime = 0;
    this._elapsedSec = 0;
    this.disposables = [];

    this._buildSkyAndLighting();
    this._buildOceanAndArchipelago();
    this._buildFourCausewayBridges();
    this._buildRoadsAndSidewalks();
    this._buildNeonStreetGlow();
    this._buildBuildings();
    this._buildInstancedCityBlocks();
    this._buildExpandedDistrictDetails();
    this._buildMtViceHighlands();
    this._buildStreetLifeAndAirliner();
    this._buildAmmuNationStores();
    this._buildPayNSprayGarage();
    this._buildGasStations();
    this._buildCarDealerships();
    this._buildOceanBeachLighthouse();
    this._buildCortezYachtAndBayBoats();
    this._buildTrafficLightsAndStreetFurniture();
    this._buildPickups();
    this._buildAmbientCitizens();
    this._buildMissionStartMarkers();
    this._buildSideActivityLandmarks();
    this._buildCasinoLandmarks();
    this._buildMissionBeacon();
    this._buildCustomGpsBeacon();
    this._buildInstancedPalms();
    this._buildTropicalPromenadeHedgesAndSurf();
    this._buildOceanDriveCafesAndSurfboards();
    this._buildViceAtmosphereDetails();
    this._buildInstancedStreetLamps();
    this._buildBoulevardGantriesAndNeonSigns();
    this._buildVolumetricLightShafts();
    this._buildRoadNeonReflections();
    this._buildEasterEggs();
    this._buildFireHydrants();
    this._buildOceanViewSaveCassette();
    mergeStaticMeshes(this, this.group, 160);
    this.setTimeOfDay(this.timeOfDay);
  }

  _track(obj) {
    if (obj) this.disposables.push(obj);
    return obj;
  }

  isOnAnyRoad(x, z, pad = 2.5) {
    return isOnAnyRoad(x, z, pad);
  }

  _isClearOfStructures(x, z, pad = 1.6, { checkRoads = true } = {}) {
    for (let i = 0; i < BUILDING_AABBS.length; i++) {
      const b = BUILDING_AABBS[i];
      if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
        return false;
      }
    }
    for (let i = 0; i < FENCE_AABBS.length; i++) {
      const f = FENCE_AABBS[i];
      if (x >= f.minX - pad && x <= f.maxX + pad && z >= f.minZ - pad && z <= f.maxZ + pad) {
        return false;
      }
    }
    for (let i = 0; i < GAS_STATIONS.length; i++) {
      const gs = GAS_STATIONS[i];
      if (Math.hypot(x - gs.x, z - gs.z) < 10 + pad) return false;
    }
    for (let i = 0; i < CAR_DEALERSHIPS.length; i++) {
      const cd = CAR_DEALERSHIPS[i];
      if (Math.hypot(x - cd.x, z - cd.z) < 11 + pad) return false;
    }
    if (Math.hypot(x - PAY_N_SPRAY.x, z - PAY_N_SPRAY.z) < 8 + pad) {
      return false;
    }
    if (checkRoads && isOnAnyRoad(x, z, pad)) {
      return false;
    }
    return true;
  }

  _getFacadeTexture(b, style) {
    const key = `${b.color}|${b.deco}|${b.trim}|${b.neon}`;
    let tex = this._facadeTexCache.get(key);
    if (!tex) {
      tex = this._track(createArtDecoFacadeTexture(b.color, b.trim, b.neon, style));
      this._facadeTexCache.set(key, tex);
    }
    return tex;
  }

  // =========================================================================
  // 1. SKY DOME (FOLLOWS PLAYER — NEVER CLIPPED BY CAMERA.FAR), MIAMI SUN & LIGHTING
  // =========================================================================
  _buildSkyAndLighting() {
    const skyGeo = this._track(new THREE.SphereGeometry(410, 22, 14));
    this.skyUniforms = {
      uTime: { value: 0 },
      topColor: { value: new THREE.Color('#241654') },
      midColor: { value: new THREE.Color('#d94b8c') },
      horizonColor: { value: new THREE.Color('#ffa45c') },
      fogColor: { value: new THREE.Color('#c97b84') },
      glowColor: { value: new THREE.Color('#ffd27a') },
      cloudLight: { value: new THREE.Color('#ffc89e') },
      cloudShade: { value: new THREE.Color('#6d2e6d') },
      starStrength: { value: 0.14 },
      sunDir: { value: new THREE.Vector3(0.92, 0.18, -0.34).normalize() },
    };

    const skyMat = this._track(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyUniforms,
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 topColor;
          uniform vec3 midColor;
          uniform vec3 horizonColor;
          uniform vec3 fogColor;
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
          float fastCloud(vec2 p) {
            return noise(p) * 0.66 + noise(p * 2.08 + vec2(13.7, 7.3)) * 0.34;
          }
          void main() {
            vec3 dir = normalize(vWorldDir);
            float h = clamp(dir.y, 0.0, 1.0);
            vec3 col = mix(horizonColor, midColor, smoothstep(0.02, 0.30, h));
            col = mix(col, topColor, smoothstep(0.24, 0.74, h));
            float sunAmt = max(dot(dir, sunDir), 0.0);
            float sunAmt2 = sunAmt * sunAmt;
            float sunAmt4 = sunAmt2 * sunAmt2;
            col += glowColor * (sunAmt4 * sunAmt4 * 0.52 + sunAmt4 * 0.16);
            if (h > 0.03) {
              vec2 cloudUv = dir.xz / (h + 0.24) * 1.35 + vec2(uTime * 0.008, -uTime * 0.004);
              float density = fastCloud(cloudUv);
              float cloudMask = smoothstep(0.45, 0.72, density) * smoothstep(0.03, 0.14, h) * (1.0 - smoothstep(0.58, 0.92, h));
              float sunRim = sunAmt2 * 0.65 + 0.35;
              vec3 cCol = mix(cloudShade, cloudLight, clamp(density * 0.85 + sunRim * 0.45, 0.0, 1.0));
              col = mix(col, cCol, cloudMask * 0.82);
            }
            if (starStrength > 0.05 && h > 0.28) {
              vec2 starUv = floor(dir.xz / (h + 0.1) * 90.0);
              float s = hash(starUv);
              if (s > 0.994) {
                col += vec3(0.95, 0.94, 1.0) * smoothstep(0.28, 0.6, h) * starStrength;
              }
            }
            // Dreamy 1986 Miami horizon haze veil blending sky rim seamlessly into scene fog
            float hazeBand = 1.0 - smoothstep(0.0, 0.14, h);
            col = mix(col, fogColor, hazeBand * 0.82);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.set(this._lastSkyX, 0, this._lastSkyZ);
    skyMesh.renderOrder = -100;
    skyMesh.frustumCulled = false;
    this.skyMesh = skyMesh;
    this.group.add(skyMesh);

    if (typeof document !== 'undefined') {
      const sunCanvas = document.createElement('canvas');
      sunCanvas.width = 256;
      sunCanvas.height = 256;
      const sctx = sunCanvas.getContext('2d');
      const halo = sctx.createRadialGradient(128, 128, 20, 128, 128, 126);
      halo.addColorStop(0.0, 'rgba(255, 252, 224, 1.0)');
      halo.addColorStop(0.36, 'rgba(255, 226, 148, 0.95)');
      halo.addColorStop(0.58, 'rgba(255, 148, 124, 0.56)');
      halo.addColorStop(1.0, 'rgba(235, 108, 148, 0.0)');
      sctx.fillStyle = halo;
      sctx.fillRect(0, 0, 256, 256);
      const sunTex = this._track(new THREE.CanvasTexture(sunCanvas));
      sunTex.colorSpace = THREE.SRGBColorSpace;
      const sunSprite = new THREE.Sprite(
        this._track(new THREE.SpriteMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false }))
      );
      sunSprite.position.set(
        this._lastSkyX + this.skyUniforms.sunDir.value.x * 370,
        this.skyUniforms.sunDir.value.y * 370,
        this._lastSkyZ + this.skyUniforms.sunDir.value.z * 370
      );
      sunSprite.scale.set(this.sunBaseScale, this.sunBaseScale, 1);
      sunSprite.renderOrder = -99;
      this.sunSprite = sunSprite;
      this.group.add(sunSprite);
    }

    this.scene.fog = new THREE.FogExp2('#c97b84', 0.00118);
    this.scene.background = new THREE.Color('#c97b84');

    this.hemiLight = new THREE.HemisphereLight('#8b5cf6', '#3b2248', 1.05);
    this.group.add(this.hemiLight);

    const dir = new THREE.DirectionalLight('#ffa45c', 2.35);
    this.sunLight = dir;
    dir.target.position.set(288, 0, 148);
    this.group.add(dir.target);
    dir.position.set(
      288 + this._shadowLightOffset.x,
      this._shadowLightOffset.y,
      148 + this._shadowLightOffset.z
    );
    dir.castShadow = true;
    dir.shadow.mapSize.width = 1024;
    dir.shadow.mapSize.height = 1024;
    dir.shadow.camera.near = 15;
    dir.shadow.camera.far = 340;
    const d = 95;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    dir.shadow.bias = -0.0005;
    dir.shadow.camera.updateProjectionMatrix();
    this._lastShadowSnapX = 288;
    this._lastShadowSnapZ = 148;
    this.group.add(dir);
  }

  updateShadowTarget(playerX, playerZ) {
    const dir = this.sunLight;
    if (!dir || !dir.castShadow) return;
    if (!Number.isFinite(playerX) || !Number.isFinite(playerZ)) return;
    const snapX = Math.round(playerX / 4) * 4;
    const snapZ = Math.round(playerZ / 4) * 4;
    if (snapX === this._lastShadowSnapX && snapZ === this._lastShadowSnapZ) return;
    this._lastShadowSnapX = snapX;
    this._lastShadowSnapZ = snapZ;
    dir.target.position.set(snapX, 0, snapZ);
    dir.position.set(
      snapX + this._shadowLightOffset.x,
      this._shadowLightOffset.y,
      snapZ + this._shadowLightOffset.z
    );
    dir.target.updateMatrixWorld();
    dir.shadow.camera.updateProjectionMatrix();
  }

  // =========================================================================
  // 2. MASSIVE 2800x2800 TURQUOISE OCEAN & EXTRUDED ORGANIC 1.8KM 6-ISLAND ARCHIPELAGO
  // =========================================================================
  _buildOceanAndArchipelago() {
    // Lush 1986 tropical Atlantic Ocean & Solmar Bay with 4-octave Gerstner swells, Fresnel sky reflection & caustics
    const oceanGeo = this._track(new THREE.PlaneGeometry(4600, 4600, 112, 112));
    this.oceanUniforms = {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#063d66') },
      uBayColor: { value: new THREE.Color('#0ca8bd') },
      uShallowColor: { value: new THREE.Color('#28dfcf') },
      uSunReflect: { value: new THREE.Color('#ffd27a') },
      uFogColor: { value: new THREE.Color('#c97b84') },
      uFogDensity: { value: 0.00118 },
      uSunDir: { value: new THREE.Vector3(0.92, 0.18, -0.34).normalize() },
      uSkyTop: { value: new THREE.Color('#241654') },
      uSkyHorizon: { value: new THREE.Color('#ffa45c') },
    };
    const oceanMat = this._track(
      new THREE.ShaderMaterial({
        uniforms: this.oceanUniforms,
        vertexShader: `
          uniform float uTime;
          varying vec3 vWorldPos;
          void main() {
            vec3 pos = position;
            // 4-octave Gerstner-style rolling tropical swells in world XZ (plane rotated -PI/2 on X)
            vec2 wxz = vec2(pos.x, -pos.y);

            vec2 d1 = vec2(0.86, 0.51);
            vec2 d2 = vec2(-0.64, 0.77);
            vec2 d3 = vec2(0.28, -0.96);
            vec2 d4 = vec2(-0.92, -0.39);

            float p1 = dot(wxz, d1) * 0.048 + uTime * 1.35;
            float p2 = dot(wxz, d2) * 0.072 + uTime * 1.70;
            float p3 = dot(wxz, d3) * 0.115 + uTime * 2.05;
            float p4 = dot(wxz, d4) * 0.165 + uTime * 2.45;

            float swell =
              sin(p1) * 0.11 +
              cos(p2) * 0.08 +
              sin(p3) * 0.055 +
              cos(p4) * 0.035;

            // Subtle Gerstner horizontal crest pinch (keeps ocean edges safely aligned)
            vec2 pinch =
              d1 * cos(p1) * 0.06 +
              d2 * (-sin(p2)) * 0.045 +
              d3 * cos(p3) * 0.03;

            pos.x += pinch.x;
            pos.y -= pinch.y;
            pos.z += swell;

            vec4 wp = modelMatrix * vec4(pos, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uDeepColor;
          uniform vec3 uBayColor;
          uniform vec3 uShallowColor;
          uniform vec3 uSunReflect;
          uniform vec3 uFogColor;
          uniform float uFogDensity;
          uniform vec3 uSunDir;
          uniform vec3 uSkyTop;
          uniform vec3 uSkyHorizon;
          varying vec3 vWorldPos;

          void main() {
            vec2 xz = vWorldPos.xz;
            float camDist = length(xz - cameraPosition.xz);
            float detailFade = 1.0 / (1.0 + camDist * 0.011);

            // Analytical surface normal perturbation from 4 rolling wave octaves + 2 capillary ripple octaves
            vec2 d1 = vec2(0.86, 0.51);
            vec2 d2 = vec2(-0.64, 0.77);
            vec2 d3 = vec2(0.28, -0.96);
            vec2 d4 = vec2(-0.92, -0.39);
            vec2 d5 = vec2(0.71, -0.70);
            vec2 d6 = vec2(-0.45, -0.89);

            float p1 = dot(xz, d1) * 0.048 + uTime * 1.35;
            float p2 = dot(xz, d2) * 0.072 + uTime * 1.70;
            float p3 = dot(xz, d3) * 0.115 + uTime * 2.05;
            float p4 = dot(xz, d4) * 0.165 + uTime * 2.45;
            float p5 = dot(xz, d5) * 0.42 + uTime * 2.95;
            float p6 = dot(xz, d6) * 0.68 - uTime * 3.40;

            vec2 grad =
              d1 * (cos(p1) * 0.048 * 0.24) +
              d2 * (-sin(p2) * 0.072 * 0.22) +
              d3 * (cos(p3) * 0.115 * 0.18) +
              d4 * (-sin(p4) * 0.165 * 0.15) +
              (d5 * (cos(p5) * 0.055) + d6 * (cos(p6) * 0.042)) * detailFade;

            vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 L = normalize(uSunDir);
            vec3 R = reflect(-V, N);

            // Solmar Bay & Island coastline turquoise shallow zones -> deep Atlantic teal
            float inBayX = 1.0 - smoothstep(105.0, 175.0, abs(xz.x));
            float inBayZ = 1.0 - smoothstep(660.0, 775.0, abs(xz.y));
            float inBay = inBayX * inBayZ;

            float eastOcean = smoothstep(495.0, 690.0, xz.x);
            float westOcean = smoothstep(-735.0, -910.0, xz.x);
            float nsOcean = smoothstep(735.0, 930.0, abs(xz.y));
            float deepFactor = clamp(eastOcean + westOcean + nsOcean * 0.85, 0.0, 1.0);

            vec3 waterCol = mix(uBayColor, uDeepColor, deepFactor);
            waterCol = mix(waterCol, uShallowColor, inBay * 0.56);

            // Curved East Island Atlantic Beach shoreline & Caribbean turquoise shallows
            float shoreX = 504.0 - 0.000055 * xz.y * xz.y - 0.014 * xz.y;
            float beachLatMask = smoothstep(-760.0, -700.0, xz.y) * (1.0 - smoothstep(640.0, 705.0, xz.y));
            float distToShore = xz.x - shoreX;
            float beachShallow = (1.0 - smoothstep(-6.0, 78.0, distToShore)) * step(-18.0, distToShore) * beachLatMask;
            waterCol = mix(waterCol, uShallowColor, beachShallow * 0.78);

            // Subtle animated tropical caustic shimmer concentrated in shallow bay & coastal reefs
            float caustA = sin(xz.x * 0.34 + xz.y * 0.27 - uTime * 2.15);
            float caustB = cos(xz.x * 0.29 - xz.y * 0.36 + uTime * 1.85);
            float caustics = pow(clamp(0.5 + 0.5 * caustA * caustB, 0.0, 1.0), 3.0);
            float shallowMask = clamp(inBay * 0.72 + beachShallow * 0.95, 0.12, 1.0);
            waterCol += uShallowColor * caustics * shallowMask * 0.24 * detailFade;

            // Subsurface tropical wave-crest turquoise scatter when facing the sun
            float crestGlow = clamp(sin(p1) * 0.5 + cos(p2) * 0.5, 0.0, 1.0);
            waterCol += uShallowColor * crestGlow * (0.06 + beachShallow * 0.12);

            // Realistic Fresnel sky reflection reflecting warm 1986 Miami pink-violet-gold sky
            float cosNV = max(dot(N, V), 0.0);
            float fresnel = pow(1.0 - cosNV, 4.0);
            float reflElev = clamp(R.y, 0.0, 1.0);
            vec3 skyRefl = mix(uSkyHorizon, uFogColor, smoothstep(0.0, 0.24, reflElev));
            skyRefl = mix(skyRefl, uSkyTop, smoothstep(0.18, 0.72, reflElev));
            vec3 col = mix(waterCol, skyRefl, clamp(0.06 + fresnel * 0.84, 0.0, 0.92));

            // Crisp specular sun glitter + warm golden sun-path sheen
            float rDotL = max(dot(R, L), 0.0);
            float sunGlitter = pow(rDotL, 72.0);
            float sunSheen = pow(rDotL, 14.0);
            col += uSunReflect * (sunGlitter * 1.45 + sunSheen * 0.22);

            // Natural frothy white surf foam along the beach shoreline & subtle offshore crest froth
            float surfBand = (1.0 - smoothstep(1.5, 16.5, distToShore)) * smoothstep(-6.0, 2.5, distToShore) * beachLatMask;
            float surfSurge = 0.5 + 0.5 * sin(xz.y * 0.16 + distToShore * 0.42 - uTime * 2.75);
            float surfLace = 0.5 + 0.5 * sin(xz.x * 0.95 - xz.y * 0.75 + uTime * 3.1);
            float foamAmount = clamp(surfBand * (0.48 + 0.52 * surfSurge) * (0.65 + 0.35 * surfLace), 0.0, 0.88);
            col = mix(col, vec3(0.97, 0.99, 1.0), foamAmount);

            // Atmospheric horizon haze matching scene FogExp2
            float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
            col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.78, 0);
    this.group.add(ocean);

    const seawallMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#cfc0ac', roughness: 0.84 })
    );
    const westSeawallMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#beb09e', roughness: 0.86 })
    );
    const copingMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f3ece0', roughness: 0.72 })
    );
    // Procedural 1986 Miami Art Deco Terrazzo Paving & Mainland Concrete Panel Textures (0 extra draw calls!)
    const makeGroundTileTex = (baseHex, tileHex, seamHex, accentHex, panelCount = 4) => {
      if (typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 256, 256);
      const step = 256 / panelCount;
      for (let gx = 0; gx < panelCount; gx++) {
        for (let gy = 0; gy < panelCount; gy++) {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? baseHex : tileHex;
          ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
        }
      }
      ctx.strokeStyle = seamHex;
      ctx.lineWidth = 2.2;
      for (let i = 0; i <= panelCount; i++) {
        const p = i * step;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, 256);
        ctx.moveTo(0, p);
        ctx.lineTo(256, p);
        ctx.stroke();
      }
      // Subtle Art Deco diamond corner accents at tile intersections
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.28;
      for (let gx = 0; gx <= panelCount; gx++) {
        for (let gy = 0; gy <= panelCount; gy++) {
          const cx = gx * step;
          const cy = gy * step;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 5);
          ctx.lineTo(cx + 5, cy);
          ctx.lineTo(cx, cy + 5);
          ctx.lineTo(cx - 5, cy);
          ctx.closePath();
          ctx.fill();
        }
      }
      // Subtle sun-baked aggregate & terrazzo speckles
      for (let i = 0; i < 280; i++) {
        const sx = (i * 73) % 256;
        const sy = (i * 139 + 17) % 256;
        ctx.fillStyle = i % 3 === 0 ? accentHex : seamHex;
        ctx.globalAlpha = 0.24;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
      const tex = this._track(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(0.085, 0.085);
      return tex;
    };

    const miamiTileTex = makeGroundTileTex('#cfbda8', '#c2ae96', '#9e8974', '#e89682', 4);
    const westTileTex = makeGroundTileTex('#bda992', '#b09c85', '#8c7965', '#d99b7e', 4);

    const miamiConcreteMat = this._track(
      new THREE.MeshStandardMaterial({
        color: miamiTileTex ? '#ffffff' : '#cfbda8',
        map: miamiTileTex || null,
        roughness: 0.84,
      })
    );
    const westConcreteMat = this._track(
      new THREE.MeshStandardMaterial({
        color: westTileTex ? '#ffffff' : '#bda992',
        map: westTileTex || null,
        roughness: 0.88,
      })
    );
    const grassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#3ea84b', roughness: 0.9 })
    );
    const estateGrassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#3d9e48', roughness: 0.88 })
    );
    const golfTex = this._track(createGolfTurfTexture());
    golfTex.wrapS = THREE.RepeatWrapping;
    golfTex.wrapT = THREE.RepeatWrapping;
    golfTex.repeat.set(0.028, 0.028);
    const golfMat = this._track(
      new THREE.MeshStandardMaterial({ map: golfTex, roughness: 0.9 })
    );
    const pierWoodTex = this._track(createWoodPlankTexture());
    pierWoodTex.wrapS = THREE.RepeatWrapping;
    pierWoodTex.wrapT = THREE.RepeatWrapping;
    pierWoodTex.repeat.set(0.16, 0.16);
    const pierTopMat = this._track(
      new THREE.MeshStandardMaterial({ map: pierWoodTex, roughness: 0.82 })
    );
    const pierSideMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#6b4c36', roughness: 0.9 })
    );
    const sandTex = this._track(createBeachSandTexture());
    sandTex.wrapS = THREE.RepeatWrapping;
    sandTex.wrapT = THREE.RepeatWrapping;
    sandTex.repeat.set(0.045, 0.045);
    const sandMat = this._track(
      new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.92 })
    );

    // Helper: builds an extruded 3D organic island DIRECTLY from ISLAND_POLYGONS points
    // Shape (x, -z) rotated -PI/2 around X maps vertex (x, z) to exact world (x, topY, z)
    // with extrude depth 2.2 extending down to y = topY - 2.2 for realistic concrete seawalls!
    const buildExtrudedPolygon = (points, topMat, sideMat, topY = -0.02, depth = 2.2) => {
      const shape = new THREE.Shape();
      for (let i = 0; i < points.length; i++) {
        const [px, pz] = points[i];
        if (i === 0) shape.moveTo(px, -pz);
        else shape.lineTo(px, -pz);
      }
      shape.closePath();

      const geo = this._track(
        new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
      );
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, topY - depth, 0);

      const mesh = new THREE.Mesh(geo, [topMat, sideMat]);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };

    // Helper: crisp white Art Deco seawall coping rim following every organic polygon edge!
    // Automatically skips East Island's Atlantic sandy beach, bridge openings, Pier 2 & Fairway Cay connector.
    const addOrganicSeawallRim = (poly) => {
      const pts = poly.points;
      const isEast = poly.id === 'east-island';
      const isLeaf = poly.id === 'leaf-links-north' || poly.id === 'leaf-links-south';
      const isBayIsland =
        poly.id === 'starfish-island' ||
        poly.id === 'leaf-links-north' ||
        poly.id === 'prawn-island' ||
        poly.id === 'key-vice-island';

      // Compute polygon centroid for slight inward inset so coping sits flush on seawall crest
      let cx = 0;
      let cz = 0;
      for (const [px, pz] of pts) {
        cx += px;
        cz += pz;
      }
      cx /= pts.length;
      cz /= pts.length;

      for (let i = 0; i < pts.length; i++) {
        const [x1, z1] = pts[i];
        const [x2, z2] = pts[(i + 1) % pts.length];
        const dx = x2 - x1;
        const dz = z2 - z1;
        const edgeLen = Math.hypot(dx, dz);
        if (edgeLen < 1.0) continue;

        // Skip East Island's sandy Atlantic coastline (x >= 380 on both endpoints)
        if (isEast && x1 >= 380 && x2 >= 380) continue;

        // Collect t-parameter gap intervals [t0, t1] where bridges/piers connect to this edge
        const gaps = [];
        const addZGap = (gMinZ, gMaxZ) => {
          const segMinZ = Math.min(z1, z2);
          const segMaxZ = Math.max(z1, z2);
          if (segMaxZ < gMinZ || segMinZ > gMaxZ) return;
          if (Math.abs(dz) < 0.001) {
            gaps.push([0, 1]);
            return;
          }
          let tA = (gMinZ - z1) / dz;
          let tB = (gMaxZ - z1) / dz;
          if (tA > tB) [tA, tB] = [tB, tA];
          gaps.push([Math.max(0, tA), Math.min(1, tB)]);
        };
        const addXGap = (gMinX, gMaxX) => {
          const segMinX = Math.min(x1, x2);
          const segMaxX = Math.max(x1, x2);
          if (segMaxX < gMinX || segMinX > gMaxX) return;
          if (Math.abs(dx) < 0.001) {
            gaps.push([0, 1]);
            return;
          }
          let tA = (gMinX - x1) / dx;
          let tB = (gMaxX - x1) / dx;
          if (tA > tB) [tA, tB] = [tB, tA];
          gaps.push([Math.max(0, tA), Math.min(1, tB)]);
        };

        const midX = (x1 + x2) * 0.5;
        const midZ = (z1 + z2) * 0.5;

        // Cut bridge openings on bay-facing & expansion channel edges
        const isHorizontalBridgeEdge =
          isEast ||
          poly.id === 'west-island' ||
          poly.id === 'atlantic-paradise-key' ||
          poly.id === 'west-industrial-island' ||
          isBayIsland;
        if (isHorizontalBridgeEdge) {
          for (const br of BRIDGES) {
            if (br.orientation === 'vertical') continue;
            if (midX >= br.minX - 30 && midX <= br.maxX + 30) {
              addZGap(br.z - br.width * 0.5 - 1.5, br.z + br.width * 0.5 + 1.5);
            }
          }
        }
        // Cut vertical N-S skyway/overseas bridge openings on North/South island edges
        for (const br of BRIDGES) {
          if (br.orientation !== 'vertical') continue;
          if (midZ >= br.minZ - 35 && midZ <= br.maxZ + 35) {
            addXGap(br.x - br.width * 0.5 - 1.5, br.x + br.width * 0.5 + 1.5);
          }
        }
        // Cut Pier 2 opening on East Island west edge
        if (isEast && midX < 165) {
          addZGap(243.0, 269.0);
        }
        // Cut Fairway Cay connector footbridge opening
        if (isLeaf && midZ > -148 && midZ < -110) {
          addXGap(-17.5, 17.5);
        }

        // Subtract gap intervals from [0, 1]
        gaps.sort((a, b) => a[0] - b[0]);
        let cur = 0;
        const spans = [];
        for (const [g0, g1] of gaps) {
          if (g0 > cur + 0.005) spans.push([cur, Math.min(1, g0)]);
          cur = Math.max(cur, g1);
        }
        if (cur < 0.995) spans.push([cur, 1]);

        // Compute inward normal for 0.35m inset
        let nx = -dz / edgeLen;
        let nz = dx / edgeLen;
        if ((midX + nx - cx) ** 2 + (midZ + nz - cz) ** 2 > (midX - cx) ** 2 + (midZ - cz) ** 2) {
          nx = -nx;
          nz = -nz;
        }
        const rotY = Math.atan2(-dz, dx);

        for (const [ta, tb] of spans) {
          const segLen = (tb - ta) * edgeLen;
          if (segLen < 1.2) continue;
          const tm = (ta + tb) * 0.5;
          const sx = x1 + dx * tm + nx * 0.35;
          const sz = z1 + dz * tm + nz * 0.35;
          const curb = new THREE.Mesh(
            this._track(new THREE.BoxGeometry(segLen + 0.25, 0.24, 0.62)),
            copingMat
          );
          curb.position.set(sx, 0.08, sz);
          curb.rotation.y = rotY;
          curb.receiveShadow = true;
          this.group.add(curb);
        }
      }
    };

    // Extrude EVERY organic island from ISLAND_POLYGONS!
    for (const poly of ISLAND_POLYGONS) {
      if (poly.id === 'east-island') {
        buildExtrudedPolygon(poly.points, miamiConcreteMat, seawallMat, -0.02, 2.2);
        addOrganicSeawallRim(poly);
      } else if (poly.id === 'west-island') {
        buildExtrudedPolygon(poly.points, westConcreteMat, westSeawallMat, -0.02, 2.2);
        addOrganicSeawallRim(poly);
      } else if (poly.id === 'cortez-pier') {
        buildExtrudedPolygon(poly.points, pierTopMat, pierSideMat, 0.03, 1.4);
      } else if (poly.id === 'starfish-island') {
        buildExtrudedPolygon(poly.points, estateGrassMat, seawallMat, -0.015, 2.2);
        addOrganicSeawallRim(poly);
      } else if (poly.id === 'leaf-links-north' || poly.id === 'leaf-links-south') {
        buildExtrudedPolygon(poly.points, golfMat, seawallMat, -0.015, 2.2);
        addOrganicSeawallRim(poly);
      } else if (poly.id === 'prawn-island') {
        buildExtrudedPolygon(poly.points, miamiConcreteMat, seawallMat, -0.015, 2.2);
        addOrganicSeawallRim(poly);
      } else if (poly.id === 'key-vice-island') {
        buildExtrudedPolygon(poly.points, estateGrassMat, seawallMat, -0.015, 2.2);
        addOrganicSeawallRim(poly);
      } else if (poly.id === 'atlantic-paradise-key') {
        buildExtrudedPolygon(poly.points, miamiConcreteMat, seawallMat, -0.02, 2.2);
        addOrganicSeawallRim(poly);
      } else if (poly.id === 'west-industrial-island') {
        buildExtrudedPolygon(poly.points, westConcreteMat, westSeawallMat, -0.02, 2.2);
        addOrganicSeawallRim(poly);
      } else if (poly.id === 'north-bay-keys') {
        buildExtrudedPolygon(poly.points, miamiConcreteMat, seawallMat, -0.02, 2.2);
        addOrganicSeawallRim(poly);
      } else if (poly.id === 'south-vice-keys') {
        buildExtrudedPolygon(poly.points, estateGrassMat, seawallMat, -0.015, 2.2);
        addOrganicSeawallRim(poly);
      }
    }

    // Fairway Cay Connector Footbridge / Cart Bridge (-16..16, -145..-112)
    const leafBridgePts = [
      [-16, -145],
      [16, -145],
      [16, -112],
      [-16, -112],
    ];
    buildExtrudedPolygon(leafBridgePts, golfMat, seawallMat, -0.012, 0.72);
    const leafRailMat = this._track(new THREE.MeshStandardMaterial({ color: '#f6f1e7', roughness: 0.6 }));
    const leafTealMat = this._track(new THREE.MeshStandardMaterial({ color: '#14b8a6', roughness: 0.45 }));
    for (const side of [-1, 1]) {
      const rx = side * 15.65;
      const rTop = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.32, 0.22, 33)), leafRailMat);
      rTop.position.set(rx, 0.95, -128.5);
      const rMid = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 0.16, 33)), leafTealMat);
      rMid.position.set(rx, 0.55, -128.5);
      this.group.add(rTop, rMid);
    }
    const leafPier = new THREE.Mesh(this._track(new THREE.BoxGeometry(28, 2.2, 2.4)), seawallMat);
    leafPier.position.set(0, -1.45, -128.5);
    this.group.add(leafPier);

    // -----------------------------------------------------------------------
    // A. EAST ISLAND — CURVED GOLDEN SOLMAR BEACH & LUMMUS PARK PROMENADE
    // -----------------------------------------------------------------------
    // Sunlit concrete boardwalk ribbon along East side of Ocean Drive (x: 313..316.5)
    const boardwalk = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(3.6, 0.12, 766)),
      this._track(new THREE.MeshStandardMaterial({ color: '#e6d8c3', roughness: 0.84 }))
    );
    boardwalk.position.set(314.8, 0.04, 2);
    boardwalk.receiveShadow = true;
    this.group.add(boardwalk);

    // Lush emerald Lummus Park grass promenade (x: 316.5..326.8, z: -380..386)
    const lummusPark = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(10.4, 0.08, 766)),
      grassMat
    );
    lummusPark.position.set(321.7, 0.015, 2);
    lummusPark.receiveShadow = true;
    this.group.add(lummusPark);

    // Low white Art Deco seawall curb separating Lummus Park & Golden Solmar Beach (x: 326.8)
    // Leaves a clean launch gap around ramp-ocean-drive (z = 78)!
    for (const [z0, z1] of [[-380, 68], [88, 385]]) {
      const beachCurb = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(0.5, 0.24, z1 - z0)),
        copingMat
      );
      beachCurb.position.set(326.8, 0.08, (z0 + z1) * 0.5);
      beachCurb.receiveShadow = true;
      this.group.add(beachCurb);
    }

    // Sculpted Curved Golden Sand Solmar Beach following East Island's eastern Atlantic coastline!
    const curvedBeachPoints = [
      [325.5, -392],
      [371.5, -394.5],
      [404.5, -280],
      [414.5, -120],
      [411.5, 40],
      [401.5, 200],
      [387.5, 335],
      [352.0, 420.5],
      [325.5, 412],
    ];
    buildExtrudedPolygon(curvedBeachPoints, sandMat, sandMat, -0.004, 0.24);

    // Expanded 1.8km Golden Atlantic Solmar Beach Sand east of Collins Beach Blvd (x: 423..505, z: -775..695)
    const expandedAtlanticSand = [
      [423, -775],
      [482, -715],
      [500, -560],
      [505, -340],
      [505, -120],
      [502, 40],
      [498, 200],
      [492, 360],
      [486, 520],
      [468, 655],
      [423, 695],
    ];
    buildExtrudedPolygon(expandedAtlanticSand, sandMat, sandMat, -0.005, 0.24);

    // Gently sloped wet sand shelf dipping east into the Atlantic surf along every beach segment!
    const wetSandMat = this._track(new THREE.MeshStandardMaterial({ color: '#d7be8f', roughness: 0.88 }));
    const beachShoreLine = [
      [482, -715],
      [500, -560],
      [505, -340],
      [505, -120],
      [502, 40],
      [498, 200],
      [492, 360],
      [486, 520],
      [468, 655],
    ];
    for (let i = 0; i < beachShoreLine.length - 1; i++) {
      const [x1, z1] = beachShoreLine[i];
      const [x2, z2] = beachShoreLine[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      // Outward east normal
      let nx = dz / len;
      let nz = -dx / len;
      if (nx < 0) {
        nx = -nx;
        nz = -nz;
      }
      const slope = new THREE.Mesh(this._track(new THREE.BoxGeometry(11.0, 0.34, len + 2.0)), wetSandMat);
      slope.position.set((x1 + x2) * 0.5 + nx * 4.2, -0.46, (z1 + z2) * 0.5 + nz * 4.2);
      slope.rotation.order = 'YXZ';
      slope.rotation.y = Math.atan2(dx, dz);
      slope.rotation.z = -0.11;
      this.group.add(slope);
    }

    // Palmetto Beach Marina Pier 2 Details (x: 104..156, z: 244..268)
    this._buildCortezMarinaPier2();

    // Solmar Beach Props: 4 Lifeguard Towers, Striped Umbrellas, Chairs, Surfboards, Volleyball (368, 210), Stairways
    this._addLifeguardTower(376, -230);
    this._addLifeguardTower(380, -102);
    this._addLifeguardTower(378, 148);
    this._addLifeguardTower(370, 290);
    this._buildViceBeachProps();
    this._buildBeachVolleyballCourt(368, 210);
    this._buildBeachAccessStairways();

    // -----------------------------------------------------------------------
    // B. WEST ISLAND — BAYSHORE PARKS, PORT SOLMAR CRANES & HALLORAN X-RUNWAYS
    // -----------------------------------------------------------------------
    // Lush emerald Bayshore Waterfront Park strips along West Island's eastern seawall
    for (const [z0, z1] of [[-360, -310], [-275, -182], [-146, 56], [96, 202]]) {
      const park = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(12.0, 0.08, z1 - z0)),
        grassMat
      );
      park.position.set(-158.0, 0.02, (z0 + z1) * 0.5);
      park.receiveShadow = true;
      this.group.add(park);
    }

    // Port Solmar Shipping Yard Gantry Container Cranes & Stacked Cargo Containers!
    this._buildViceportContainerYard();

    // Halloran International Airport Crisscrossing X-Runways & 2 Parked Solmar Airliners!
    this._buildEscobarAirportRunwayAndAirliner();

    // -----------------------------------------------------------------------
    // C. ORCHID KEY — GRAND MARLOW HOUSE COURTYARD & VILLA DRIVES
    // -----------------------------------------------------------------------
    const estatePlazaMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e8dcc8', roughness: 0.78 })
    );
    const courtyard = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(44, 0.05, 19.5)),
      estatePlazaMat
    );
    courtyard.position.set(0, 0.012, 60.5);
    courtyard.receiveShadow = true;
    this.group.add(courtyard);

    // South Orchid Villa Access Promenade (connecting z = 87..134)
    const villaDrive = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(10.5, 0.05, 48)),
      estatePlazaMat
    );
    villaDrive.position.set(0, 0.012, 110);
    villaDrive.receiveShadow = true;
    this.group.add(villaDrive);

    // -----------------------------------------------------------------------
    // D. FAIRWAY CAY GOLF ISLANDS — BUNKERS, GREENS & RED GOLF FLAGS
    // -----------------------------------------------------------------------
    this._buildLeafLinksGolfDetails();

    // -----------------------------------------------------------------------
    // E. STUDIO CAY — STUDIO GARDENS & NORTH WATERFRONT DECK
    // -----------------------------------------------------------------------
    const prawnGrassN = new THREE.Mesh(this._track(new THREE.BoxGeometry(72, 0.06, 24)), grassMat);
    prawnGrassN.position.set(0, 0.01, -330);
    prawnGrassN.receiveShadow = true;
    const prawnDockTex = this._track(createWoodPlankTexture());
    prawnDockTex.repeat.set(4, 2);
    const prawnDock = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(16, 0.14, 9)),
      this._track(new THREE.MeshStandardMaterial({ map: prawnDockTex, roughness: 0.84 }))
    );
    prawnDock.position.set(0, 0.05, -341);
    prawnDock.receiveShadow = true;
    this.group.add(prawnGrassN, prawnDock);
  }

  _buildCortezMarinaPier2() {
    // Driveable Palmetto Beach Marina Pier 2 (X: 104..156, Z: 244..268), deck flush at y = 0.04!
    const g = new THREE.Group();
    const pilingMat = this._track(new THREE.MeshStandardMaterial({ color: '#5b4031', roughness: 0.92 }));
    const brassMat = this._track(new THREE.MeshStandardMaterial({ color: '#263445', metalness: 0.6, roughness: 0.35 }));
    const glowMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffe8a8',
        emissive: '#ffb347',
        emissiveIntensity: 2.1,
      })
    );
    const cyanMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00e5ff',
        emissiveIntensity: 1.5,
      })
    );

    // Cyan marina neon side trim strips along north/south pier edges (z = 244 & 268)
    const neonSideGeo = this._track(new THREE.BoxGeometry(52.0, 0.14, 0.16));
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(neonSideGeo, cyanMat);
      strip.position.set(130.0, -0.05, 256 + side * 12.06);
      g.add(strip);
    }

    // Timber pilings & warm marina bollards along north/south edges (center 21m wide open!)
    const pilingGeo = this._track(new THREE.CylinderGeometry(0.3, 0.34, 2.6, 8));
    const bollardGeo = this._track(new THREE.CylinderGeometry(0.2, 0.24, 0.78, 8));
    const lanternGeo = this._track(new THREE.SphereGeometry(0.22, 8, 8));
    for (let px = 106.5; px <= 150.5; px += 6.2) {
      for (const side of [-1, 1]) {
        const pz = 256 + side * 11.2;
        const p = new THREE.Mesh(pilingGeo, pilingMat);
        p.position.set(px, -1.1, pz);
        g.add(p);

        const b = new THREE.Mesh(bollardGeo, brassMat);
        b.position.set(px, 0.42, pz);
        const l = new THREE.Mesh(lanternGeo, glowMat);
        l.position.set(px, 0.9, pz);
        g.add(b, l);
      }
    }

    // Marina Pier 2 overhead entrance arch at East Island seawall (X = 152, clearance height 5.6m)
    const archPostGeo = this._track(new THREE.BoxGeometry(0.5, 5.8, 0.5));
    const postN = new THREE.Mesh(archPostGeo, brassMat);
    postN.position.set(152, 2.9, 244.6);
    const postS = new THREE.Mesh(archPostGeo, brassMat);
    postS.position.set(152, 2.9, 267.4);
    const signTex = this._track(createNeonSignTexture('OCEAN BAY MARINA • PIER 2', '#00f0ff'));
    const signMat = this._track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.45,
        side: THREE.DoubleSide,
      })
    );
    const banner = new THREE.Mesh(this._track(new THREE.PlaneGeometry(22.2, 1.85)), signMat);
    banner.rotation.y = Math.PI / 2;
    banner.position.set(152, 6.0, 256);
    g.add(postN, postS, banner);

    this.group.add(g);
  }

  _buildViceportContainerYard() {
    const g = new THREE.Group();
    const craneOrangeMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.48, metalness: 0.45 })
    );
    const craneYellowMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.44, metalness: 0.35 })
    );
    const steelMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.65 })
    );
    const cabGlassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.5, roughness: 0.2 })
    );

    // Two Tall Port Solmar Gantry Container Cranes along the Port Solmar shipping dock (x = -148, z = 298 & 346)
    const buildGantryCrane = (cx, cz) => {
      const crane = new THREE.Group();
      crane.position.set(cx, 0, cz);

      const legGeo = this._track(new THREE.BoxGeometry(0.95, 22, 0.95));
      for (const [lx, lz] of [[-5.5, -5.0], [5.5, -5.0], [-5.5, 5.0], [5.5, 5.0]]) {
        const leg = new THREE.Mesh(legGeo, craneOrangeMat);
        leg.position.set(lx, 11, lz);
        leg.castShadow = true;
        crane.add(leg);
      }
      // Cross portal beam & upper A-frame tower
      const portalBeam = new THREE.Mesh(this._track(new THREE.BoxGeometry(12.2, 1.4, 11.2)), craneOrangeMat);
      portalBeam.position.y = 14.5;
      const topFrame = new THREE.Mesh(this._track(new THREE.BoxGeometry(12.0, 1.6, 10.8)), craneYellowMat);
      topFrame.position.y = 22.0;
      // Long horizontal boom overhanging Port Solmar cargo ship (+X out over Solmar Bay!)
      const boom = new THREE.Mesh(this._track(new THREE.BoxGeometry(44.0, 1.5, 2.8)), craneOrangeMat);
      boom.position.set(11.0, 23.2, 0);
      boom.castShadow = true;
      const mastTop = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.4, 9.5, 10.2)), craneOrangeMat);
      mastTop.position.set(0, 27.5, 0);
      // Trolley cabin & hanging spreader cables
      const trolley = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.4, 2.2, 2.8)), craneYellowMat);
      trolley.position.set(15.0, 21.4, 0);
      const cabWin = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.6, 1.2, 2.9)), cabGlassMat);
      cabWin.position.set(16.0, 21.2, 0);
      const cableGeo = this._track(new THREE.CylinderGeometry(0.06, 0.06, 8.5, 6));
      for (const czOff of [-1.0, 1.0]) {
        const c = new THREE.Mesh(cableGeo, steelMat);
        c.position.set(15.0, 16.5, czOff);
        crane.add(c);
      }
      const spreader = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.6, 0.55, 6.2)), craneYellowMat);
      spreader.position.set(15.0, 12.2, 0);

      crane.add(portalBeam, topFrame, boom, mastTop, trolley, cabWin, spreader);
      g.add(crane);
    };

    buildGantryCrane(-146, 304);
    buildGantryCrane(-148, 348);

    // Colorful Stacked 40ft Shipping Containers in Port Solmar Dock Yard (x: -182..-164, z: 278..356)
    const containerGeo = this._track(new THREE.BoxGeometry(2.8, 2.8, 11.5));
    const containerMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.65,
        metalness: 0.28,
      })
    );
    const containerColors = ['#dc2626', '#0284c7', '#16a34a', '#ea580c', '#eab308', '#7c3aed'];
    const stacks = [
      { x: -176, z: 286, layers: 2, color: 0 },
      { x: -172.5, z: 286, layers: 1, color: 1 },
      { x: -176, z: 304, layers: 2, color: 2 },
      { x: -172.5, z: 304, layers: 2, color: 3 },
      { x: -176, z: 330, layers: 1, color: 4 },
      { x: -172.5, z: 330, layers: 2, color: 5 },
      { x: -168, z: 348, layers: 2, color: 1 },
      { x: -164.5, z: 348, layers: 1, color: 0 },
    ];
    const containerInstances = [];
    for (const st of stacks) {
      for (let ly = 0; ly < st.layers; ly++) {
        containerInstances.push({
          x: st.x,
          y: 1.4 + ly * 2.82,
          z: st.z,
          color: containerColors[(st.color + ly * 2) % containerColors.length],
        });
      }
    }
    if (containerInstances.length > 0) {
      const containerMesh = this._track(
        new THREE.InstancedMesh(containerGeo, containerMat, containerInstances.length)
      );
      containerMesh.castShadow = true;
      containerMesh.receiveShadow = true;
      const dummy = new THREE.Object3D();
      const tmpColor = new THREE.Color();
      containerInstances.forEach((c, i) => {
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        containerMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.set(c.color);
        containerMesh.setColorAt(i, tmpColor);
      });
      containerMesh.instanceMatrix.needsUpdate = true;
      if (containerMesh.instanceColor) containerMesh.instanceColor.needsUpdate = true;
      containerMesh.computeBoundingSphere();
      g.add(containerMesh);
    }

    this.group.add(g);
  }

  _buildEscobarAirportRunwayAndAirliner() {
    const g = new THREE.Group();

    // Sculpted Airport Tarmac Concrete Apron fitting West Island's Southwest Peninsula (X: -426..-254, Z: 316..424)
    const tarmacMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#525864', roughness: 0.88 })
    );
    const apronShape = new THREE.Shape();
    const apronPts = [
      [-426, 316],
      [-254, 316],
      [-254, 422],
      [-395, 426],
      [-426, 366],
    ];
    apronPts.forEach(([px, pz], idx) => {
      if (idx === 0) apronShape.moveTo(px, -pz);
      else apronShape.lineTo(px, -pz);
    });
    apronShape.closePath();
    const apronGeo = this._track(new THREE.ShapeGeometry(apronShape));
    apronGeo.rotateX(-Math.PI / 2);
    const apron = new THREE.Mesh(apronGeo, tarmacMat);
    apron.position.y = 0.012;
    apron.receiveShadow = true;
    g.add(apron);

    // Helipad circle for heli-2 (Solmar News Heron at -340, 332)
    const helipadTex = this._track(createHelipadTexture());
    const airportPad = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(14, 14)),
      this._track(new THREE.MeshStandardMaterial({ map: helipadTex, roughness: 0.76 }))
    );
    airportPad.rotation.x = -Math.PI / 2;
    airportPad.position.set(-340, 0.025, 332);
    g.add(airportPad);

    // -----------------------------------------------------------------------
    // TWO INTERSECTING CRISSCROSSING X-RUNWAYS across X: -425..-255, Z: 330..420
    // -----------------------------------------------------------------------
    const runwayTex1 = this._track(createRunwayTexture());
    const runwayMat1 = this._track(
      new THREE.MeshStandardMaterial({ map: runwayTex1, roughness: 0.78 })
    );
    const runwayTex2 = this._track(createRunwayTexture());
    const runwayMat2 = this._track(
      new THREE.MeshStandardMaterial({ map: runwayTex2, roughness: 0.78 })
    );

    // Runway A (09 / 27 — East-West straight through ramp-airport-runway at (-348, 378)!)
    const rw1 = new THREE.Mesh(this._track(new THREE.PlaneGeometry(156, 16.5)), runwayMat1);
    rw1.rotation.x = -Math.PI / 2;
    rw1.position.set(-344, 0.032, 378);
    rw1.receiveShadow = true;
    g.add(rw1);

    // Runway B (Intersecting diagonal forming an unmistakable X-Runway, strictly clear of both parked airliners!)
    const rw2 = new THREE.Mesh(this._track(new THREE.PlaneGeometry(124, 15.5)), runwayMat2);
    rw2.rotation.x = -Math.PI / 2;
    rw2.rotation.z = 0.46; // SW (-400, 405) to NE (-288, 351), crossing Runway A at (-344, 378)
    rw2.position.set(-344, 0.026, 378);
    rw2.receiveShadow = true;
    g.add(rw2);

    // Glowing Blue Taxiway & Amber Threshold Edge Lights lining BOTH X-Runways!
    const blueLightMat = this._track(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    const amberLightMat = this._track(new THREE.MeshBasicMaterial({ color: '#fbbf24' }));
    const lightGeo = this._track(new THREE.CylinderGeometry(0.13, 0.16, 0.38, 6));

    // Edge lights for Runway A (09/27)
    for (let lx = -418; lx <= -270; lx += 12) {
      const mat = lx < -404 || lx > -284 ? amberLightMat : blueLightMat;
      for (const lz of [369.0, 387.0]) {
        // Keep runway intersection clear
        if (Math.abs(lx + 344) < 20) continue;
        const bulb = new THREE.Mesh(lightGeo, mat);
        bulb.position.set(lx, 0.19, lz);
        g.add(bulb);
      }
    }
    // Edge lights for Diagonal Runway B
    const cosR = Math.cos(-0.46);
    const sinR = Math.sin(-0.46);
    for (let t = -56; t <= 56; t += 14) {
      if (Math.abs(t) < 22) continue;
      const mat = Math.abs(t) > 42 ? amberLightMat : blueLightMat;
      for (const side of [-8.4, 8.4]) {
        const lx = -344 + t * cosR - side * sinR;
        const lz = 378 + t * sinR + side * cosR;
        const bulb = new THREE.Mesh(lightGeo, mat);
        bulb.position.set(lx, 0.19, lz);
        g.add(bulb);
      }
    }

    // -----------------------------------------------------------------------
    // 2 PARKED 3D WHITE/BLUE SOLMAR AIRLINERS at (-395, 342) & (-292, 396)
    // Strictly clear of ramp-airport-runway (-348, 378) & heli-2 (-340, 332)!
    // -----------------------------------------------------------------------
    const whiteBodyMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.28, metalness: 0.25 })
    );
    const viceBlueMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.32, metalness: 0.22 })
    );
    const vicePinkMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ff2a85', roughness: 0.35 })
    );
    const metalMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.78 })
    );
    const glassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.85 })
    );
    const tireMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9 })
    );

    const fuseGeo = this._track(new THREE.CylinderGeometry(1.5, 1.5, 17.5, 16));
    const noseGeo = this._track(new THREE.SphereGeometry(1.5, 14, 12));
    const tailConeGeo = this._track(new THREE.ConeGeometry(1.5, 5.0, 14));
    const blueStripeGeo = this._track(new THREE.BoxGeometry(17.6, 0.38, 3.04));
    const pinkStripeGeo = this._track(new THREE.BoxGeometry(17.0, 0.14, 3.06));
    const cockpitGeo = this._track(new THREE.BoxGeometry(1.5, 0.48, 1.75));
    const wingGeo = this._track(new THREE.BoxGeometry(3.8, 0.26, 7.6));
    const engGeo = this._track(new THREE.CylinderGeometry(0.58, 0.48, 2.7, 12));
    const cowlGeo = this._track(new THREE.CylinderGeometry(0.6, 0.6, 0.95, 12));
    const finGeo = this._track(new THREE.BoxGeometry(3.2, 4.0, 0.26));
    const finStripeGeo = this._track(new THREE.BoxGeometry(3.0, 0.52, 0.3));
    const hStabGeo = this._track(new THREE.BoxGeometry(1.85, 0.18, 5.8));
    const strutGeo = this._track(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 6));
    const wheelGeo = this._track(new THREE.CylinderGeometry(0.4, 0.4, 0.36, 10));
    wheelGeo.rotateX(Math.PI / 2);

    const buildViceAirliner = (px, pz, yaw) => {
      const plane = new THREE.Group();
      plane.position.set(px, 0, pz);
      plane.rotation.y = yaw;

      const fuse = new THREE.Mesh(fuseGeo, whiteBodyMat);
      fuse.rotation.z = Math.PI / 2;
      fuse.position.set(0, 2.45, 0);
      fuse.castShadow = true;
      plane.add(fuse);

      const nose = new THREE.Mesh(noseGeo, whiteBodyMat);
      nose.scale.set(1.85, 0.96, 0.96);
      nose.position.set(8.75, 2.35, 0);
      const tailCone = new THREE.Mesh(tailConeGeo, whiteBodyMat);
      tailCone.rotation.z = Math.PI / 2;
      tailCone.position.set(-11.1, 2.65, 0);
      plane.add(nose, tailCone);

      const blueStripe = new THREE.Mesh(blueStripeGeo, viceBlueMat);
      blueStripe.position.set(0, 2.32, 0);
      const pinkStripe = new THREE.Mesh(pinkStripeGeo, vicePinkMat);
      pinkStripe.position.set(0, 2.06, 0);
      plane.add(blueStripe, pinkStripe);

      const cockpit = new THREE.Mesh(cockpitGeo, glassMat);
      cockpit.position.set(9.35, 2.86, 0);
      plane.add(cockpit);

      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(wingGeo, whiteBodyMat);
        wing.position.set(0.4, 1.92, side * 4.4);
        wing.rotation.y = side * -0.26;
        wing.castShadow = true;
        plane.add(wing);

        const engine = new THREE.Mesh(engGeo, metalMat);
        engine.rotation.z = Math.PI / 2;
        engine.position.set(1.2, 1.38, side * 3.6);
        const cowling = new THREE.Mesh(cowlGeo, viceBlueMat);
        cowling.rotation.z = Math.PI / 2;
        cowling.position.set(1.75, 1.38, side * 3.6);
        plane.add(engine, cowling);
      }

      const tailFin = new THREE.Mesh(finGeo, viceBlueMat);
      tailFin.position.set(-10.2, 4.75, 0);
      tailFin.rotation.z = 0.28;
      tailFin.castShadow = true;
      const finStripe = new THREE.Mesh(finStripeGeo, vicePinkMat);
      finStripe.position.set(-10.2, 5.2, 0);
      finStripe.rotation.z = 0.28;
      const hStab = new THREE.Mesh(hStabGeo, whiteBodyMat);
      hStab.position.set(-10.4, 2.95, 0);
      plane.add(tailFin, finStripe, hStab);

      for (const [gx, gz] of [[7.2, 0], [-0.4, -2.2], [-0.4, 2.2]]) {
        const strut = new THREE.Mesh(strutGeo, metalMat);
        strut.position.set(gx, 0.92, gz);
        const wheel = new THREE.Mesh(wheelGeo, tireMat);
        wheel.position.set(gx, 0.4, gz);
        plane.add(strut, wheel);
      }

      g.add(plane);
    };

    buildViceAirliner(-395, 342, -0.22);
    buildViceAirliner(-292, 396, Math.PI - 0.18);

    this.group.add(g);
  }

  _buildLeafLinksGolfDetails() {
    const g = new THREE.Group();
    const bunkerMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ebd5a7', roughness: 0.94 })
    );
    const greenMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#2fd662', roughness: 0.82 })
    );
    const pathMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ded4c2', roughness: 0.88 })
    );
    const poleMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.4 })
    );
    const flagMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45, side: THREE.DoubleSide })
    );
    const cupMat = this._track(new THREE.MeshBasicMaterial({ color: '#0f172a' }));

    // Beige sand bunkers across Fairway Cay North & South (strictly clear of bridge z=-165 & ramp 0, -92)
    const bunkers = [
      { x: -24, z: -192, sx: 6.5, sz: 4.2, rot: 0.3 },
      { x: 26, z: -188, sx: 7.0, sz: 3.8, rot: -0.4 },
      { x: -28, z: -146, sx: 6.0, sz: 3.6, rot: -0.25 },
      { x: 28, z: -144, sx: 5.5, sz: 3.4, rot: 0.45 },
      { x: -32, z: -98, sx: 6.8, sz: 4.0, rot: 0.2 },
      { x: -22, z: -64, sx: 6.2, sz: 3.8, rot: -0.35 },
      { x: 24, z: -64, sx: 5.8, sz: 3.6, rot: 0.35 },
    ];
    const discGeo = this._track(new THREE.CircleGeometry(1, 18));
    for (const b of bunkers) {
      const mesh = new THREE.Mesh(discGeo, bunkerMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = b.rot;
      mesh.scale.set(b.sx, b.sz, 1);
      mesh.position.set(b.x, 0.012, b.z);
      mesh.receiveShadow = true;
      g.add(mesh);
    }

    // Putting greens with cups & fluttering red golf flags on Fairway Cay North & South!
    const greens = [
      { x: -28, z: -185, r: 6.2 },
      { x: 32, z: -182, r: 6.4 },
      { x: -34, z: -84, r: 6.5 },
      { x: 30, z: -85, r: 6.8 }, // Right next to pkg-13 at (28, -85)!
      { x: 4, z: -56, r: 6.0 },
    ];
    const poleGeo = this._track(new THREE.CylinderGeometry(0.04, 0.045, 3.2, 6));
    const cupGeo = this._track(new THREE.CircleGeometry(0.2, 10));

    greens.forEach((gr, idx) => {
      const green = new THREE.Mesh(discGeo, greenMat);
      green.rotation.x = -Math.PI / 2;
      green.scale.set(gr.r, gr.r * 0.85, 1);
      green.position.set(gr.x, 0.016, gr.z);
      green.receiveShadow = true;
      g.add(green);

      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.rotation.x = -Math.PI / 2;
      cup.position.set(gr.x, 0.024, gr.z);
      g.add(cup);

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(gr.x, 1.6, gr.z);
      g.add(pole);

      const flagGeo = this._track(new THREE.PlaneGeometry(0.95, 0.52, 5, 1));
      flagGeo.translate(0.475, 0, 0);
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(gr.x, 2.95, gr.z);
      g.add(flag);
      this.golfFlags.push({ mesh: flag, phase: idx * 1.4 });
    });

    // Golf cart paths looping North & South islets
    const pathN = new THREE.Mesh(this._track(new THREE.RingGeometry(15.0, 17.4, 32)), pathMat);
    pathN.rotation.x = -Math.PI / 2;
    pathN.scale.set(1.65, 0.78, 1);
    pathN.position.set(0, 0.008, -184);
    const pathS = new THREE.Mesh(this._track(new THREE.RingGeometry(15.0, 17.4, 32)), pathMat);
    pathS.rotation.x = -Math.PI / 2;
    pathS.scale.set(1.75, 0.82, 1);
    pathS.position.set(0, 0.008, -82);
    g.add(pathN, pathS);

    this.group.add(g);
  }

  // =========================================================================
  // 3. FOUR SWEEPING 3D DRIVEABLE CAUSEWAY BRIDGES OVER 1KM SOLMAR BAY
  // =========================================================================
  _buildFourCausewayBridges() {
    const girderMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#d5cdc2', roughness: 0.78 })
    );
    const pierMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#b5aea5', roughness: 0.84 })
    );
    const railWhiteMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f6f1e7', roughness: 0.62 })
    );
    const railTealMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#14b8a6', roughness: 0.45, metalness: 0.25 })
    );
    const lampPoleMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1f4e52', metalness: 0.55, roughness: 0.35 })
    );
    const lampGlowMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#fff4cf',
        emissive: '#ffbe66',
        emissiveIntensity: 2.2,
      })
    );
    const cyanFasciaMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00e5ff',
        emissiveIntensity: 1.25,
      })
    );

    // Exact water-crossing spans for all 14 causeway & skyway bridges across 3.2km Solmar (horizontal & vertical!)
    const bridgeSpans = {
      'bridge-far-north': [[-158, 158]],
      'bridge-north': [[-152, -62], [62, 150]],
      'bridge-links': [[-152, -52], [58, 150]],
      'bridge-starfish': [[-150, -92], [92, 150]],
      'bridge-south': [[-148, 148]],
      'bridge-far-south': [[-158, -88], [88, 158]],
      'bridge-paradise-north': [[498, 704]],
      'bridge-paradise-south': [[492, 704]],
      'bridge-west-north': [[-904, -736]],
      'bridge-west-south': [[-904, -736]],
      'bridge-north-west-skyway': [[-936, -776]],
      'bridge-north-east-skyway': [[-936, -776]],
      'bridge-south-west-keys': [[724, 966]],
      'bridge-south-east-keys': [[710, 966]],
    };

    const pierGeo = this._track(new THREE.BoxGeometry(2.4, 2.6, 16.5));
    const pierGeoV = this._track(new THREE.BoxGeometry(16.5, 2.6, 2.4));
    const postGeo = this._track(new THREE.BoxGeometry(0.44, 1.1, 0.44));
    const lampPoleGeo = this._track(new THREE.CylinderGeometry(0.085, 0.115, 5.4, 6));
    const lampBulbGeo = this._track(new THREE.SphereGeometry(0.25, 8, 8));

    const postPositions = [];
    const lampPositions = [];
    const pierPositions = [];
    const pierPositionsV = [];

    for (const br of BRIDGES) {
      const spans = bridgeSpans[br.id] || [[-150, 150]];
      const halfW = br.width / 2;

      if (br.orientation === 'vertical') {
        for (const [z0, z1] of spans) {
          const len = z1 - z0;
          const cz = (z0 + z1) / 2;

          const deck = new THREE.Mesh(
            this._track(new THREE.BoxGeometry(br.width + 0.6, 0.74, len)),
            girderMat
          );
          deck.position.set(br.x, -0.35, cz);
          deck.receiveShadow = true;
          this.group.add(deck);

          const fasciaGeo = this._track(new THREE.BoxGeometry(0.15, 0.15, len));
          for (const side of [-1, 1]) {
            const fascia = new THREE.Mesh(fasciaGeo, cyanFasciaMat);
            fascia.position.set(br.x + side * (halfW + 0.34), -0.14, cz);
            this.group.add(fascia);
          }

          const topRailGeo = this._track(new THREE.BoxGeometry(0.36, 0.24, len));
          const tealBarGeo = this._track(new THREE.BoxGeometry(0.28, 0.18, len));
          const curbGeo = this._track(new THREE.BoxGeometry(0.54, 0.36, len));
          for (const side of [-1, 1]) {
            const rx = br.x + side * (halfW + 0.18);
            const curb = new THREE.Mesh(curbGeo, railWhiteMat);
            curb.position.set(rx, 0.18, cz);
            const topRail = new THREE.Mesh(topRailGeo, railWhiteMat);
            topRail.position.set(rx, 1.08, cz);
            const tealBar = new THREE.Mesh(tealBarGeo, railTealMat);
            tealBar.position.set(rx, 0.66, cz);
            this.group.add(curb, topRail, tealBar);

            const postStep = 10.0;
            let pIdx = 0;
            for (let pz = z0 + 3.0; pz <= z1 - 3.0; pz += postStep) {
              postPositions.push({ x: rx, y: 0.56, z: pz });
              if (pIdx % 2 === 0) lampPositions.push({ x: rx, z: pz });
              pIdx++;
            }
          }

          const pierCount = Math.max(1, Math.floor(len / 28));
          for (let k = 1; k <= pierCount; k++) {
            const pz = z0 + (k / (pierCount + 1)) * len;
            pierPositionsV.push({ x: br.x, y: -1.65, z: pz });
          }
        }
        continue;
      }

      for (const [x0, x1] of spans) {
        const len = x1 - x0;
        const cx = (x0 + x1) / 2;

        // Concrete bridge deck girder flush at top y = 0.02 (road asphalt sits cleanly at y = 0.04!)
        const deck = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(len, 0.74, br.width + 0.6)),
          girderMat
        );
        deck.position.set(cx, -0.35, br.z);
        deck.receiveShadow = true;
        this.group.add(deck);

        // Glowing cyan Art Deco trim strips along exterior bridge fascia
        const fasciaGeo = this._track(new THREE.BoxGeometry(len, 0.15, 0.15));
        for (const side of [-1, 1]) {
          const fascia = new THREE.Mesh(fasciaGeo, cyanFasciaMat);
          fascia.position.set(cx, -0.14, br.z + side * (halfW + 0.34));
          this.group.add(fascia);
        }

        // White-and-teal Art Deco bridge side balustrades (strictly outside roadway!)
        const topRailGeo = this._track(new THREE.BoxGeometry(len, 0.24, 0.36));
        const tealBarGeo = this._track(new THREE.BoxGeometry(len, 0.18, 0.28));
        const curbGeo = this._track(new THREE.BoxGeometry(len, 0.36, 0.54));

        for (const side of [-1, 1]) {
          const rz = br.z + side * (halfW + 0.18);
          const curb = new THREE.Mesh(curbGeo, railWhiteMat);
          curb.position.set(cx, 0.18, rz);
          const topRail = new THREE.Mesh(topRailGeo, railWhiteMat);
          topRail.position.set(cx, 1.08, rz);
          const tealBar = new THREE.Mesh(tealBarGeo, railTealMat);
          tealBar.position.set(cx, 0.66, rz);
          this.group.add(curb, topRail, tealBar);

          // Balustrade posts + bridge streetlamps spaced cleanly across water span
          const postStep = 9.0;
          let pIdx = 0;
          for (let px = x0 + 3.0; px <= x1 - 3.0; px += postStep) {
            postPositions.push({ x: px, y: 0.56, z: rz });

            if (pIdx % 2 === 0) {
              lampPositions.push({ x: px, z: rz });
            }
            pIdx++;
          }
        }

        // Concrete bridge support piers standing in turquoise Solmar Bay
        const pierCount = Math.max(1, Math.floor(len / 26));
        for (let k = 1; k <= pierCount; k++) {
          const px = x0 + (k / (pierCount + 1)) * len;
          pierPositions.push({ x: px, y: -1.65, z: br.z });
        }
      }
    }

    const dummy = new THREE.Object3D();
    if (postPositions.length > 0) {
      const postInst = this._track(
        new THREE.InstancedMesh(postGeo, railWhiteMat, postPositions.length)
      );
      postInst.castShadow = false;
      postInst.receiveShadow = false;
      postPositions.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(i, dummy.matrix);
      });
      postInst.instanceMatrix.needsUpdate = true;
      postInst.computeBoundingSphere();
      this.group.add(postInst);
    }

    if (lampPositions.length > 0) {
      const lampPoleInst = this._track(
        new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampPositions.length)
      );
      const lampBulbInst = this._track(
        new THREE.InstancedMesh(lampBulbGeo, lampGlowMat, lampPositions.length)
      );
      lampPoleInst.castShadow = false;
      lampBulbInst.castShadow = false;
      lampPositions.forEach((p, i) => {
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(p.x, 3.2, p.z);
        dummy.updateMatrix();
        lampPoleInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 6.02, p.z);
        dummy.updateMatrix();
        lampBulbInst.setMatrixAt(i, dummy.matrix);
      });
      lampPoleInst.instanceMatrix.needsUpdate = true;
      lampBulbInst.instanceMatrix.needsUpdate = true;
      lampPoleInst.computeBoundingSphere();
      lampBulbInst.computeBoundingSphere();
      this.group.add(lampPoleInst, lampBulbInst);
    }

    if (pierPositions.length > 0) {
      const pierInst = this._track(
        new THREE.InstancedMesh(pierGeo, pierMat, pierPositions.length)
      );
      pierInst.castShadow = false;
      pierInst.receiveShadow = false;
      pierPositions.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pierInst.setMatrixAt(i, dummy.matrix);
      });
      pierInst.instanceMatrix.needsUpdate = true;
      pierInst.computeBoundingSphere();
      this.group.add(pierInst);
    }
    if (pierPositionsV.length > 0) {
      const pierInstV = this._track(
        new THREE.InstancedMesh(pierGeoV, pierMat, pierPositionsV.length)
      );
      for (let i = 0; i < pierPositionsV.length; i++) {
        const p = pierPositionsV[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pierInstV.setMatrixAt(i, dummy.matrix);
      }
      pierInstV.instanceMatrix.needsUpdate = true;
      this.group.add(pierInstV);
    }
  }

  // =========================================================================
  // 4. ROADS, INTERSECTIONS, CROSSWALKS & RAISED SIDEWALKS
  // =========================================================================
  _buildRoadsAndSidewalks() {
    let roadTex;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      if (ctx) {
        // Rich dark charcoal 1986 Miami asphalt so neon glow, white palms & pastel supercars POP
        ctx.fillStyle = '#1e222c';
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 7500; i++) {
          const x = (i * 73 + (i % 13) * 19) % 512;
          const y = (i * 137 + (i % 7) * 29) % 512;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(255,244,224,0.045)' : 'rgba(8,10,15,0.22)';
          ctx.fillRect(x, y, 2, 2);
        }

        // Subtle weathered tire tracks
        ctx.fillStyle = 'rgba(10, 12, 18, 0.28)';
        ctx.fillRect(72, 0, 32, 512);
        ctx.fillRect(150, 0, 32, 512);
        ctx.fillRect(330, 0, 32, 512);
        ctx.fillRect(408, 0, 32, 512);

        // Crisp outer shoulder lines
        ctx.fillStyle = 'rgba(248, 246, 238, 0.88)';
        ctx.fillRect(18, 0, 7, 512);
        ctx.fillRect(487, 0, 7, 512);

        // Crisp warm golden double-yellow centerlines
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(243, 0, 8, 512);
        ctx.fillRect(261, 0, 8, 512);
        ctx.fillStyle = 'rgba(255, 236, 179, 0.45)';
        ctx.fillRect(245, 0, 2, 512);
        ctx.fillRect(263, 0, 2, 512);

        // Dashed white lane dividers
        ctx.fillStyle = 'rgba(248, 246, 238, 0.84)';
        for (let y = 24; y < 512; y += 128) {
          ctx.fillRect(130, y, 6, 56);
          ctx.fillRect(376, y, 6, 56);
        }
      }
      roadTex = this._track(new THREE.CanvasTexture(c));
      roadTex.wrapS = THREE.RepeatWrapping;
      roadTex.wrapT = THREE.RepeatWrapping;
      roadTex.anisotropy = 8;
      roadTex.colorSpace = THREE.SRGBColorSpace;
    } else {
      roadTex = this._track(createAsphaltTextures());
    }
    const { roughnessMap: baseRoadRoughness, bumpMap: baseRoadBump } = createAsphaltPBRMaps();
    this._track(baseRoadRoughness);
    this._track(baseRoadBump);
    const makeRoadMaterial = (mapTex, repX, repY) => {
      const rMap = this._track(baseRoadRoughness.clone());
      rMap.needsUpdate = true;
      rMap.repeat.set(repX, repY);
      const bMap = this._track(baseRoadBump.clone());
      bMap.needsUpdate = true;
      bMap.repeat.set(repX, repY);
      const mat = this._track(
        new THREE.MeshStandardMaterial({
          map: mapTex,
          roughnessMap: rMap,
          bumpMap: bMap,
          bumpScale: 0.08,
          roughness: 0.86,
          metalness: 0.05,
          envMapIntensity: 0.7,
        })
      );
      this.roadMaterials.push(mat);
      return mat;
    };

    const sidewalkTex = this._track(createSidewalkTexture());
    sidewalkTex.repeat.set(2, 110);
    const sidewalkMat = this._track(
      new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.82 })
    );
    const interRough = this._track(baseRoadRoughness.clone());
    interRough.needsUpdate = true;
    interRough.repeat.set(1.2, 1.2);
    const interBump = this._track(baseRoadBump.clone());
    interBump.needsUpdate = true;
    interBump.repeat.set(1.2, 1.2);
    const intersectionMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#1e222c',
        roughnessMap: interRough,
        bumpMap: interBump,
        bumpScale: 0.08,
        roughness: 0.86,
        metalness: 0.05,
        envMapIntensity: 0.7,
      })
    );
    this.roadMaterials.push(intersectionMat);
    const crosswalkMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.88 })
    );

    // North-South Avenues
    for (const r of ROADS.vertical) {
      const length = r.maxZ - r.minZ;
      const tex = this._track(roadTex.clone());
      tex.needsUpdate = true;
      tex.repeat.set(1, length / 18);

      const mesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(r.width, length)),
        makeRoadMaterial(tex, 1, length / 18)
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(r.x, 0.025, (r.minZ + r.maxZ) / 2);
      mesh.receiveShadow = true;
      this.group.add(mesh);

      // Raised sidewalks segmented neatly ONLY at horizontal avenues that actually intersect this road!
      const hSorted = ROADS.horizontal
        .filter((h) => r.x >= h.minX - 2 && r.x <= h.maxX + 2)
        .sort((a, b) => a.z - b.z);
      let segStart = r.minZ;
      const segments = [];
      for (const h of hSorted) {
        const g0 = h.z - h.width / 2 - 0.5;
        const g1 = h.z + h.width / 2 + 0.5;
        if (g0 > segStart) segments.push([segStart, Math.min(g0, r.maxZ)]);
        segStart = Math.max(segStart, g1);
      }
      if (segStart < r.maxZ) segments.push([segStart, r.maxZ]);

      for (const [z0, z1] of segments) {
        const segLen = z1 - z0;
        if (segLen < 1.0) continue;
        const cz = (z0 + z1) / 2;
        const swGeo = this._track(new THREE.BoxGeometry(3.2, 0.14, segLen));
        const swLeft = new THREE.Mesh(swGeo, sidewalkMat);
        swLeft.position.set(r.x - r.width / 2 - 1.6, 0.07, cz);
        swLeft.receiveShadow = true;
        const swRight = new THREE.Mesh(swGeo, sidewalkMat);
        swRight.position.set(r.x + r.width / 2 + 1.6, 0.07, cz);
        swRight.receiveShadow = true;
        this.group.add(swLeft, swRight);
      }
    }

    // East-West Causeways & Cross Streets (flush at y = 0.04 over islands AND bridges!)
    for (const r of ROADS.horizontal) {
      const length = r.maxX - r.minX;
      const tex = this._track(roadTex.clone());
      tex.needsUpdate = true;
      tex.repeat.set(1, length / 18);

      const mesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(r.width, length)),
        makeRoadMaterial(tex, 1, length / 18)
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set((r.minX + r.maxX) / 2, 0.04, r.z);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    // Clean intersections & instanced crosswalk zebra stripes
    const stripeGeo = this._track(new THREE.PlaneGeometry(2.2, 0.55));
    const stripePositions = [];
    for (const v of ROADS.vertical) {
      for (const h of ROADS.horizontal) {
        if (v.x < h.minX || v.x > h.maxX || h.z < v.minZ || h.z > v.maxZ) continue;
        const box = new THREE.Mesh(
          this._track(new THREE.PlaneGeometry(v.width + 0.5, h.width + 0.5)),
          intersectionMat
        );
        box.rotation.x = -Math.PI / 2;
        box.position.set(v.x, 0.05, h.z);
        box.receiveShadow = true;
        this.group.add(box);

        for (let s = -4.5; s <= 4.5; s += 2.25) {
          stripePositions.push({ x: v.x + s, z: h.z - h.width / 2 - 1.2 });
          stripePositions.push({ x: v.x + s, z: h.z + h.width / 2 + 1.2 });
        }
      }
    }
    if (stripePositions.length > 0) {
      const crosswalkInst = this._track(
        new THREE.InstancedMesh(stripeGeo, crosswalkMat, stripePositions.length)
      );
      crosswalkInst.castShadow = false;
      crosswalkInst.receiveShadow = false;
      const dummy = new THREE.Object3D();
      dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      dummy.scale.set(1, 1, 1);
      stripePositions.forEach((p, i) => {
        dummy.position.set(p.x, 0.058, p.z);
        dummy.updateMatrix();
        crosswalkInst.setMatrixAt(i, dummy.matrix);
      });
      crosswalkInst.instanceMatrix.needsUpdate = true;
      crosswalkInst.computeBoundingSphere();
      this.group.add(crosswalkInst);
    }
  }

  _buildNeonStreetGlow() {
    // Zero-PointLight GPU-friendly neon street glow: additive ground pools + billboard halo sprites.
    // Eliminates per-pixel PointLight compilation in every PBR fragment shader while preserving
    // dramatic 1986 Solmar neon pools & twilight/midnight bloom!
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 128;
    glowCanvas.height = 128;
    const gctx = glowCanvas.getContext('2d');
    const grad = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.65)');
    grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 128, 128);

    const glowTex = this._track(new THREE.CanvasTexture(glowCanvas));
    glowTex.colorSpace = THREE.SRGBColorSpace;

    const poolGeo = this._track(new THREE.CircleGeometry(28, 24));
    poolGeo.rotateX(-Math.PI / 2);

    const lightConfigs = [
      { x: 282, y: 9.5, z: 148, color: '#ff2a85', baseIntensity: 52 },  // Ocean View Hotel
      { x: 282, y: 9.5, z: -102, color: '#00f0ff', baseIntensity: 48 }, // Club Meridian
      { x: 286, y: 9.5, z: -355, color: '#ff4d94', baseIntensity: 46 }, // Northgate Mall
      { x: 0, y: 10.0, z: 56, color: '#ffd84d', baseIntensity: 48 },    // Marlow House Fountain
      { x: -216, y: 10.0, z: -165, color: '#00e5ff', baseIntensity: 46 }, // Downtown SBN / Banco Marisol
      { x: -324, y: 9.5, z: 148, color: '#ff2a85', baseIntensity: 44 }, // Gulfside Motors
    ];
    for (const cfg of lightConfigs) {
      const weight = cfg.baseIntensity / 48;
      const basePoolOpacity = 0.36 * weight;
      const baseHaloOpacity = 0.30 * weight;

      const poolMat = this._track(
        new THREE.MeshBasicMaterial({
          map: glowTex,
          color: cfg.color,
          transparent: true,
          opacity: basePoolOpacity * 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const poolMesh = new THREE.Mesh(poolGeo, poolMat);
      poolMesh.position.set(cfg.x, 0.09, cfg.z);
      this.group.add(poolMesh);

      const haloMat = this._track(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: cfg.color,
          transparent: true,
          opacity: baseHaloOpacity * 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.position.set(cfg.x, cfg.y, cfg.z);
      haloSprite.scale.set(28 * weight, 28 * weight, 1);
      this.group.add(haloSprite);

      this.neonPointLights.push(
        { mat: poolMat, baseOpacity: basePoolOpacity },
        { mat: haloMat, baseOpacity: baseHaloOpacity }
      );
    }
  }

  // =========================================================================
  // 5. SOLMAR BEACH PROPS (LIFEGUARD TOWERS, UMBRELLAS, VOLLEYBALL, STAIRWAYS)
  // =========================================================================
  _addLifeguardTower(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const woodMat = this._track(new THREE.MeshStandardMaterial({ color: '#f4f4f8', roughness: 0.7 }));
    const cabinMat = this._track(new THREE.MeshStandardMaterial({ color: '#00e5ff', roughness: 0.5 }));
    const roofMat = this._track(new THREE.MeshStandardMaterial({ color: '#ff2a85', roughness: 0.5 }));

    const postGeo = this._track(new THREE.BoxGeometry(0.24, 3.2, 0.24));
    for (const [px, pz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
      const p = new THREE.Mesh(postGeo, woodMat);
      p.position.set(px, 1.6, pz);
      g.add(p);
    }
    const deck = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.4, 0.25, 3.4)), woodMat);
    deck.position.y = 3.2;
    const cabin = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.4, 2.2, 2.4)), cabinMat);
    cabin.position.y = 4.4;
    cabin.castShadow = true;
    const roof = new THREE.Mesh(this._track(new THREE.ConeGeometry(2.4, 1.1, 4)), roofMat);
    roof.position.y = 6.0;
    roof.rotation.y = Math.PI / 4;
    g.add(deck, cabin, roof);

    const poleMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.45, roughness: 0.3 }));
    const finialMat = this._track(new THREE.MeshStandardMaterial({ color: '#fde047', metalness: 0.7, roughness: 0.25 }));
    const flagPole = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.045, 0.055, 4.1, 6)), poleMat);
    flagPole.position.set(-1.32, 5.25, -1.32);
    const finial = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.09, 8, 8)), finialMat);
    finial.position.set(-1.32, 7.34, -1.32);
    g.add(flagPole, finial);

    if (!this._lifeguardFlagMat) {
      const flagTex = this._track(createLifeguardFlagTexture());
      this._lifeguardFlagMat = this._track(
        new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.52, side: THREE.DoubleSide })
      );
    }
    const flagGeo = this._track(new THREE.PlaneGeometry(1.55, 0.82, 8, 2));
    flagGeo.translate(0.775, 0, 0);
    const flagMesh = new THREE.Mesh(flagGeo, this._lifeguardFlagMat);
    flagMesh.position.set(-1.32, 6.82, -1.32);
    flagMesh.rotation.y = -0.35;
    g.add(flagMesh);

    const posAttr = flagGeo.attributes.position;
    const baseCoords = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      baseCoords[i * 2] = posAttr.getX(i);
      baseCoords[i * 2 + 1] = posAttr.getY(i);
    }
    this.lifeguardFlags.push({ mesh: flagMesh, geo: flagGeo, baseCoords, phase: x * 0.11 + z * 0.07 });
    this.group.add(g);
  }

  _buildViceBeachProps() {
    const umbrellaColors = ['#ff2a85', '#00f0ff', '#ffb347', '#c84bff', '#38bdf8'];
    const placements = [];
    for (let i = 0; i < 32; i++) {
      const uz = -350 + i * 22;
      // Keep strictly clear of ramp-vice-beach (-95), beach ball (148), volleyball (210), lighthouse (405), and lifeguard towers!
      if (
        Math.abs(uz + 230) < 14 ||
        Math.abs(uz + 98) < 18 ||
        Math.abs(uz - 78) < 16 ||
        Math.abs(uz - 148) < 18 ||
        Math.abs(uz - 210) < 18 ||
        Math.abs(uz - 290) < 14 ||
        uz > 356
      ) {
        continue;
      }
      const ux = 344 + (i % 3) * 8.5;
      // Strictly on golden sandy beach strip x in [336, 396] and clear of ALL roads/causeways & buildings
      if (ux < 336 || ux > 396) continue;
      if (!isPointOnLand(ux + 4, uz, 4)) continue;
      if (
        !this._isClearOfStructures(ux, uz, 2.2) ||
        isOnAnyRoad(ux + 1.0, uz - 1.15, 3.2) ||
        isOnAnyRoad(ux + 1.0, uz + 1.15, 3.2)
      ) {
        continue;
      }
      placements.push({ x: ux, z: uz, color: umbrellaColors[i % umbrellaColors.length] });
    }

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const uCount = placements.length;
    if (uCount > 0) {
      const poleGeo = this._track(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 6));
      poleGeo.translate(0, 1.275, 0);
      const poleMat = this._track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.45, roughness: 0.35 }));
      const canopyGeo = this._track(new THREE.ConeGeometry(1.85, 0.62, 10));
      canopyGeo.translate(0, 2.55, 0);
      const umbrellaTex = this._track(createUmbrellaTexture());
      const canopyMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#ffffff', map: umbrellaTex, roughness: 0.55 })
      );

      const poles = this._track(new THREE.InstancedMesh(poleGeo, poleMat, uCount));
      poles.castShadow = false;
      const canopies = this._track(new THREE.InstancedMesh(canopyGeo, canopyMat, uCount));
      canopies.castShadow = true;

      const chairCount = uCount * 2;
      const chairFrameGeo = this._track(new THREE.BoxGeometry(1.85, 0.12, 0.72));
      chairFrameGeo.translate(0, 0.24, 0);
      const chairPadGeo = this._track(new THREE.BoxGeometry(1.75, 0.1, 0.64));
      chairPadGeo.translate(0, 0.33, 0);
      const chairFrameMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }));
      const chairPadMat = this._track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 }));

      const chairFrames = this._track(new THREE.InstancedMesh(chairFrameGeo, chairFrameMat, chairCount));
      const chairPads = this._track(new THREE.InstancedMesh(chairPadGeo, chairPadMat, chairCount));

      placements.forEach((p, i) => {
        dummy.position.set(p.x, -0.02, p.z);
        dummy.rotation.set(0.06, (i * 0.85) % (Math.PI * 2), -0.08);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.setMatrixAt(i, dummy.matrix);
        canopies.setMatrixAt(i, dummy.matrix);
        tmpColor.set(p.color);
        canopies.setColorAt(i, tmpColor);

        for (let side = 0; side < 2; side++) {
          const ci = i * 2 + side;
          dummy.position.set(p.x + 1.0, -0.02, p.z + (side === 0 ? -1.15 : 1.15));
          dummy.rotation.set(0, side === 0 ? 0.12 : -0.14, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          chairFrames.setMatrixAt(ci, dummy.matrix);
          chairPads.setMatrixAt(ci, dummy.matrix);
          chairPads.setColorAt(ci, tmpColor);
        }
      });

      poles.instanceMatrix.needsUpdate = true;
      canopies.instanceMatrix.needsUpdate = true;
      if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
      chairFrames.instanceMatrix.needsUpdate = true;
      chairPads.instanceMatrix.needsUpdate = true;
      if (chairPads.instanceColor) chairPads.instanceColor.needsUpdate = true;
      this.group.add(poles, canopies, chairFrames, chairPads);
    }

    // Colorful 1980s Surfboards planted upright in the golden sand (strictly clear of roads)
    const surfSpots = [
      { x: 382, z: -234, color: '#ff2a85' },
      { x: 383.5, z: -232.5, color: '#00f0ff' },
      { x: 386, z: -106, color: '#ffb347' },
      { x: 387.5, z: -104.5, color: '#c84bff' },
      { x: 384, z: 144, color: '#38bdf8' },
      { x: 385.5, z: 145.5, color: '#facc15' },
      { x: 376, z: 286, color: '#ff2a85' },
      { x: 377.5, z: 287.5, color: '#00f0ff' },
    ].filter(
      (sc) =>
        sc.x >= 336 &&
        sc.x <= 396 &&
        isPointOnLand(sc.x, sc.z, 3) &&
        this._isClearOfStructures(sc.x, sc.z, 2.0)
    );

    if (surfSpots.length > 0) {
      const surfShape = new THREE.Shape();
      surfShape.moveTo(0, 0);
      surfShape.quadraticCurveTo(0.32, 0.55, 0.28, 1.45);
      surfShape.quadraticCurveTo(0.18, 2.05, 0, 2.32);
      surfShape.quadraticCurveTo(-0.18, 2.05, -0.28, 1.45);
      surfShape.quadraticCurveTo(-0.32, 0.55, 0, 0);
      const surfGeo = this._track(new THREE.ExtrudeGeometry(surfShape, { depth: 0.08, bevelEnabled: false }));
      surfGeo.center();
      surfGeo.translate(0, 1.05, 0);
      const surfMat = this._track(new THREE.MeshStandardMaterial({ map: this._track(createSurfboardTexture()), roughness: 0.28 }));
      const surfboards = this._track(new THREE.InstancedMesh(surfGeo, surfMat, surfSpots.length));
      surfSpots.forEach((sc, i) => {
        dummy.position.set(sc.x, -0.15, sc.z);
        dummy.rotation.set(0.05, i * 0.7, i % 2 === 0 ? 0.12 : -0.12);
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
  }

  _buildBeachVolleyballCourt(cx, cz) {
    const courtW = 9.0;
    const courtL = 16.0;
    const sandY = -0.025;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    const postMat = this._track(new THREE.MeshStandardMaterial({ color: '#c89b6e', roughness: 0.84 }));
    const lineMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#fff5f9', emissive: '#ff2e97', emissiveIntensity: 0.22 })
    );
    const sideLineGeo = this._track(new THREE.BoxGeometry(0.12, 0.05, courtL));
    const endLineGeo = this._track(new THREE.BoxGeometry(courtW + 0.12, 0.05, 0.12));
    for (const sx of [-courtW / 2, courtW / 2]) {
      const l = new THREE.Mesh(sideLineGeo, lineMat);
      l.position.set(sx, sandY + 0.02, 0);
      g.add(l);
    }
    for (const sz of [-courtL / 2, 0, courtL / 2]) {
      const l = new THREE.Mesh(endLineGeo, lineMat);
      l.position.set(0, sandY + 0.02, sz);
      g.add(l);
    }

    const postGeo = this._track(new THREE.CylinderGeometry(0.09, 0.11, 2.75, 8));
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(side * (courtW / 2 + 0.45), 1.32, 0);
      g.add(post);
    }
    const netTex = this._track(createVolleyballNetTexture());
    netTex.repeat.set(5, 1);
    const net = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(courtW + 0.75, 1.08)),
      this._track(new THREE.MeshStandardMaterial({ map: netTex, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide }))
    );
    net.position.set(0, 2.06, 0);
    g.add(net);

    const ball = new THREE.Mesh(
      this._track(new THREE.SphereGeometry(0.26, 14, 10)),
      this._track(new THREE.MeshStandardMaterial({ map: this._track(createVolleyballTexture()), roughness: 0.38 }))
    );
    ball.position.set(-1.3, 0.24, -2.5);
    g.add(ball);

    this.group.add(g);
  }

  _buildBeachAccessStairways() {
    const plankTex = this._track(createWoodPlankTexture());
    plankTex.repeat.set(2, 2);
    const woodMat = this._track(new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.82 }));
    const railMat = this._track(new THREE.MeshStandardMaterial({ color: '#b88c65', roughness: 0.76 }));

    const stairWidth = 4.2;
    const landingGeo = this._track(new THREE.BoxGeometry(1.8, 0.16, stairWidth));
    const treadGeo = this._track(new THREE.BoxGeometry(0.54, 0.12, stairWidth));
    const postGeo = this._track(new THREE.BoxGeometry(0.16, 1.15, 0.16));

    // Aligned with Coral Bay (-230), Club Meridian (-102), Washington Mall (20), Ocean View Hotel (148) & South Palmetto Beach (274)
    for (const sz of [-230, -102, 20, 148, 274]) {
      const g = new THREE.Group();
      g.position.set(326.8, 0, sz);

      const landing = new THREE.Mesh(landingGeo, woodMat);
      landing.position.set(0, 0.24, 0);
      g.add(landing);

      for (let s = 0; s < 4; s++) {
        const tread = new THREE.Mesh(treadGeo, woodMat);
        tread.position.set(1.1 + s * 0.52, 0.18 - s * 0.055, 0);
        g.add(tread);
      }

      for (const side of [-1, 1]) {
        const rz = side * (stairWidth / 2 - 0.1);
        for (const px of [-0.75, 0.85, 2.7]) {
          const post = new THREE.Mesh(postGeo, railMat);
          post.position.set(px, 0.65, rz);
          g.add(post);
        }
      }
      this.group.add(g);
    }
  }

  // =========================================================================
  // 6. AUTHENTIC SCULPTED 1986 arcade SOLMAR BUILDINGS & LANDMARKS
  // =========================================================================
  _buildBuildings() {
    const terracottaTex = this._track(createTerracottaRoofTexture());
    const terracottaMat = this._track(new THREE.MeshStandardMaterial({ map: terracottaTex, roughness: 0.72 }));
    const helipadTex = this._track(createHelipadTexture());
    const helipadMat = this._track(new THREE.MeshStandardMaterial({ map: helipadTex, roughness: 0.76 }));
    const creamMat = this._track(new THREE.MeshStandardMaterial({ color: '#fbf4ea', roughness: 0.6 }));
    const whiteMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 }));
    const vcpdGreenMat = this._track(new THREE.MeshStandardMaterial({ color: '#1c7c54', roughness: 0.48 }));
    const steelMat = this._track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42, metalness: 0.65 }));
    const glassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#1b3556',
        emissive: '#0e3c5c',
        emissiveIntensity: 0.35,
        roughness: 0.12,
        metalness: 0.82,
      })
    );
    const warmGlassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffe5a3',
        emissive: '#f59e42',
        emissiveIntensity: 0.72,
        roughness: 0.2,
      })
    );
    this.warmWindowMats.push({ mat: warmGlassMat, base: 0.72 });

    const addNeonSign = (parent, text, neonColor, width, height, x, y, z, rotY = 0, bgHex = '#120826') => {
      const tex = this._track(createNeonSignTexture(text, neonColor, bgHex));
      const mat = this._track(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 1.5,
          side: THREE.DoubleSide,
        })
      );
      this.neonAccentMats.push({ mat, base: 1.5 });
      const mesh = new THREE.Mesh(this._track(new THREE.PlaneGeometry(width, height)), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      parent.add(mesh);
      return mesh;
    };

    for (const b of BUILDINGS) {
      const bg = new THREE.Group();
      bg.position.set(b.x, 0, b.z);

      const neonMat = this._track(
        new THREE.MeshStandardMaterial({
          color: b.neon,
          emissive: b.neon,
          emissiveIntensity: 1.85,
          roughness: 0.25,
        })
      );
      this.neonAccentMats.push({ mat: neonMat, base: 1.85 });
      const trimMat = this._track(
        new THREE.MeshStandardMaterial({ color: b.trim, roughness: 0.48 })
      );
      const bodyMat = this._track(
        new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.62 })
      );

      // Determine primary street-facing side (+X for Ocean Drive & Mainland West, +Z for Orchid Mansion)
      const faceEast = b.x > 50 || b.x < -50;

      // ---------------------------------------------------------------------
      // LANDMARK A: MARLOW HOUSE / MARLOW'S MANSION (si-vercetti, 0, 38, 48x30x24)
      // ---------------------------------------------------------------------
      if (b.id === 'si-vercetti' || b.deco === 'mansion') {
        const coralWingMat = this._track(new THREE.MeshStandardMaterial({ color: '#ffd4c7', roughness: 0.62 }));
        const marbleMat = this._track(new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: 0.45 }));

        // Central grand palace core (w: 24, d: 26, h: 20) + flanking coral stucco wings (total w: 48, d: 30)
        const mainBlock = new THREE.Mesh(this._track(new THREE.BoxGeometry(24, 20.0, 26.0)), marbleMat);
        mainBlock.position.set(0, 10.0, -0.5);
        mainBlock.castShadow = true;
        mainBlock.receiveShadow = true;
        bg.add(mainBlock);

        for (const side of [-1, 1]) {
          const wing = new THREE.Mesh(this._track(new THREE.BoxGeometry(12.2, 14.5, 22.0)), coralWingMat);
          wing.position.set(side * 17.8, 7.25, -0.4);
          wing.castShadow = true;
          wing.receiveShadow = true;
          bg.add(wing);

          // Terracotta pitched Spanish-tile hipped roofs over wings
          const wingRoof = new THREE.Mesh(this._track(new THREE.ConeGeometry(10.6, 4.4, 4)), terracottaMat);
          wingRoof.position.set(side * 17.8, 16.7, -0.4);
          wingRoof.rotation.y = Math.PI / 4;
          wingRoof.scale.set(0.95, 1, 1.52);
          bg.add(wingRoof);

          // Arched golden-lit wing windows facing south (+Z toward Orchid Causeway)
          for (const wx of [-3.2, 3.2]) {
            for (const wy of [4.8, 10.5]) {
              const win = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.6, 3.4, 0.24)), warmGlassMat);
              win.position.set(side * 17.8 + wx, wy, 10.7);
              bg.add(win);
            }
          }
        }

        // Main hipped terracotta roof around central palace + rooftop Helipad
        const mainRoofTrim = new THREE.Mesh(this._track(new THREE.BoxGeometry(25.4, 1.6, 27.2)), terracottaMat);
        mainRoofTrim.position.set(0, 20.6, -0.5);
        bg.add(mainRoofTrim);

        const pad = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14.5, 14.5)), helipadMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(0, 21.45, -1.8);
        bg.add(pad);

        // Grand South Corinthian Portico facing Orchid Causeway (+Z)
        const porticoDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(19.0, 2.0, 3.8)), marbleMat);
        porticoDeck.position.set(0, 1.0, 13.0);
        bg.add(porticoDeck);

        const colGeo = this._track(new THREE.CylinderGeometry(0.5, 0.56, 15.6, 12));
        for (const cx of [-8.0, -4.8, -1.6, 1.6, 4.8, 8.0]) {
          const col = new THREE.Mesh(colGeo, marbleMat);
          col.position.set(cx, 9.8, 14.2);
          col.castShadow = true;
          bg.add(col);
        }
        const entablature = new THREE.Mesh(this._track(new THREE.BoxGeometry(20.4, 1.8, 4.2)), marbleMat);
        entablature.position.set(0, 18.2, 13.6);
        bg.add(entablature);

        // Classical Triangular Pediment Crown
        const pedShape = new THREE.Shape();
        pedShape.moveTo(-10.6, 0);
        pedShape.lineTo(0, 4.6);
        pedShape.lineTo(10.6, 0);
        pedShape.closePath();
        const pedGeo = this._track(new THREE.ExtrudeGeometry(pedShape, { depth: 3.6, bevelEnabled: false }));
        pedGeo.translate(0, 0, -1.8);
        const pediment = new THREE.Mesh(pedGeo, marbleMat);
        pediment.position.set(0, 19.1, 13.6);
        bg.add(pediment);

        // Glowing golden mansion entrance double doors & grand upper balcony window
        const doors = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.2, 6.0, 0.38)), warmGlassMat);
        doors.position.set(0, 5.0, 12.6);
        const upperWin = new THREE.Mesh(this._track(new THREE.BoxGeometry(6.4, 4.8, 0.38)), warmGlassMat);
        upperWin.position.set(0, 12.8, 12.6);
        bg.add(doors, upperWin);

        // Twin Sweeping Front Grand Staircases framing the Glowing Turquoise Courtyard Fountain at world (0, 56)!
        // Mansion is at z = 38, so local z = +18.0 is exact world z = 56 (clear of pkg-11 & armor at (0, 62)!)
        for (const side of [-1, 1]) {
          for (let s = 0; s < 5; s++) {
            const step = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.4, 0.4, 0.82)), marbleMat);
            step.position.set(side * (5.6 + s * 0.28), 1.8 - s * 0.4, 15.0 + s * 0.72);
            bg.add(step);
          }
          const rail = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.36, 1.0, 4.4)), marbleMat);
          rail.position.set(side * 8.1, 1.45, 16.4);
          rail.rotation.x = 0.42;
          bg.add(rail);
        }

        // Glowing Turquoise Courtyard Fountain at local (0, 0, 18.0) -> exact world (0, 0, 56)!
        const basinOuter = new THREE.Mesh(this._track(new THREE.CylinderGeometry(2.7, 2.95, 0.52, 22)), marbleMat);
        basinOuter.position.set(0, 0.26, 18.0);
        const waterDisc = new THREE.Mesh(
          this._track(new THREE.CircleGeometry(2.42, 22)),
          this._track(
            new THREE.MeshStandardMaterial({
              color: '#22e5e0',
              emissive: '#00d4e8',
              emissiveIntensity: 0.98,
              roughness: 0.15,
            })
          )
        );
        waterDisc.rotation.x = -Math.PI / 2;
        waterDisc.position.set(0, 0.54, 18.0);
        const tierPed = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.5, 0.72, 1.8, 12)), marbleMat);
        tierPed.position.set(0, 1.1, 18.0);
        const tierBowl = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.25, 0.52, 0.38, 16)), marbleMat);
        tierBowl.position.set(0, 2.0, 18.0);
        const jet = new THREE.Mesh(
          this._track(new THREE.CylinderGeometry(0.22, 0.52, 1.55, 10)),
          this._track(
            new THREE.MeshBasicMaterial({
              color: '#aef8ff',
              transparent: true,
              opacity: 0.76,
            })
          )
        );
        jet.position.set(0, 2.85, 18.0);
        this.fountainWater = jet;
        bg.add(basinOuter, waterDisc, tierPed, tierBowl, jet);

        addNeonSign(bg, b.sign, b.neon, 14.0, 2.4, 0, 18.2, 15.85, 0, '#1f102b');
      }

      // ---------------------------------------------------------------------
      // LANDMARK B: OCEAN VIEW HOTEL (ei-oceanview, 102, 46)
      // ---------------------------------------------------------------------
      else if (b.id === 'ei-oceanview' || b.deco === 'oceanview') {
        const facadeTex = this._getFacadeTexture(b, 'hotel');
        const facadeMat = this._track(new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.62 }));

        const core = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w - 1.2, b.h, b.d - 1.2)), facadeMat);
        core.position.y = b.h / 2;
        core.castShadow = true;
        core.receiveShadow = true;
        bg.add(core);

        // Rounded Streamline Moderne Art Deco corner towers facing Ocean Drive (+X)
        const cornerGeo = this._track(new THREE.CylinderGeometry(2.6, 2.6, b.h + 1.6, 16));
        for (const side of [-1, 1]) {
          const tower = new THREE.Mesh(cornerGeo, creamMat);
          tower.position.set(b.w / 2 - 1.8, (b.h + 1.6) / 2, side * (b.d / 2 - 2.2));
          tower.castShadow = true;
          bg.add(tower);

          // Glowing neon corner ring bands
          for (const ry of [6.5, 14.5, 22.5]) {
            const band = new THREE.Mesh(this._track(new THREE.TorusGeometry(2.68, 0.14, 8, 20)), neonMat);
            band.rotation.x = Math.PI / 2;
            band.position.set(b.w / 2 - 1.8, ry, side * (b.d / 2 - 2.2));
            bg.add(band);
          }
        }

        // Stepped Art Deco parapet crown + glowing eyebrow ledges
        const crown = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w * 0.62, 3.2, b.d * 0.56)), creamMat);
        crown.position.y = b.h + 1.6;
        const crownNeon = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w * 0.64, 0.25, b.d * 0.58)), neonMat);
        crownNeon.position.y = b.h + 3.1;
        bg.add(crown, crownNeon);

        // Glowing warm lobby doors & stepped entrance porch facing Ocean Drive (+X)
        const lobbyTex = this._track(createLobbyStorefrontTexture('#ff2a85'));
        const lobbyMat = this._track(
          new THREE.MeshStandardMaterial({
            map: lobbyTex,
            emissiveMap: lobbyTex,
            emissive: new THREE.Color('#ffffff'),
            emissiveIntensity: 0.95,
          })
        );
        this.warmWindowMats.push({ mat: lobbyMat, base: 0.95 });
        const lobby = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14.5, 4.8)), lobbyMat);
        lobby.rotation.y = Math.PI / 2;
        lobby.position.set(b.w / 2 - 0.52, 2.8, 0);
        bg.add(lobby);

        // Striped entrance canopy & porch steps
        const awningTex = this._track(createStripedAwningTexture('#ff70a6'));
        const canopy = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(3.2, 0.35, 12.0)),
          this._track(new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.55 }))
        );
        canopy.position.set(b.w / 2 + 1.0, 5.4, 0);
        const porch = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.2, 0.55, 11.5)), creamMat);
        porch.position.set(b.w / 2 + 0.5, 0.28, 0);
        bg.add(canopy, porch);

        // ICONIC TALL VERTICAL HOT-PINK "OCEAN VIEW" NEON BLADE FIN projecting toward Ocean Drive!
        const bladeTex = this._track(createVerticalBladeSignTexture('OCEAN', 'VIEW', '#ff2a85', '#00f0ff'));
        const bladeFaceMat = this._track(
          new THREE.MeshStandardMaterial({
            map: bladeTex,
            emissiveMap: bladeTex,
            emissive: new THREE.Color('#ffffff'),
            emissiveIntensity: 1.75,
            side: THREE.DoubleSide,
          })
        );
        this.neonAccentMats.push({ mat: bladeFaceMat, base: 1.75 });
        const bladeBody = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.9, 17.5, 0.45)), steelMat);
        bladeBody.position.set(b.w / 2 + 1.3, 16.0, 0);
        const bladeL = new THREE.Mesh(this._track(new THREE.PlaneGeometry(2.75, 17.0)), bladeFaceMat);
        bladeL.position.set(b.w / 2 + 1.3, 16.0, 0.26);
        const bladeR = new THREE.Mesh(this._track(new THREE.PlaneGeometry(2.75, 17.0)), bladeFaceMat);
        bladeR.rotation.y = Math.PI;
        bladeR.position.set(b.w / 2 + 1.3, 16.0, -0.26);
        bg.add(bladeBody, bladeL, bladeR);
      }

      // ---------------------------------------------------------------------
      // LANDMARK C: CLUB MERIDIAN (ei-malibu, 102, -55)
      // ---------------------------------------------------------------------
      else if (b.id === 'ei-malibu' || b.deco === 'malibu') {
        const facadeTex = this._getFacadeTexture(b, 'club');
        const core = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(b.w, b.h, b.d)),
          this._track(new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.58 }))
        );
        core.position.y = b.h / 2;
        core.castShadow = true;
        core.receiveShadow = true;
        bg.add(core);

        // Curved pink/cream Art Deco front turret facing Ocean Drive (+X)
        const turret = new THREE.Mesh(this._track(new THREE.CylinderGeometry(5.6, 5.6, b.h + 2.4, 18)), bodyMat);
        turret.position.set(b.w / 2 - 2.6, (b.h + 2.4) / 2, 0);
        bg.add(turret);

        // Glowing hot-pink & cyan neon entrance arch facing Ocean Drive (+X)
        const cyanNeonMat = this._track(
          new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00f0ff', emissiveIntensity: 2.0 })
        );
        this.neonAccentMats.push({ mat: cyanNeonMat, base: 2.0 });
        const archOuter = new THREE.Mesh(this._track(new THREE.TorusGeometry(4.4, 0.24, 10, 24, Math.PI)), neonMat);
        archOuter.rotation.y = Math.PI / 2;
        archOuter.position.set(b.w / 2 + 0.3, 3.6, 0);
        const archInner = new THREE.Mesh(this._track(new THREE.TorusGeometry(3.6, 0.16, 10, 24, Math.PI)), cyanNeonMat);
        archInner.rotation.y = Math.PI / 2;
        archInner.position.set(b.w / 2 + 0.35, 3.6, 0);
        bg.add(archOuter, archInner);

        // Glowing 3D Neon Palm Emblem mounted on front roof!
        const palmGroup = new THREE.Group();
        palmGroup.position.set(b.w / 2 + 0.2, b.h + 1.2, 0);
        const neonTrunk = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.18, 0.24, 5.2, 8)), neonMat);
        neonTrunk.position.y = 2.6;
        palmGroup.add(neonTrunk);
        for (let f = 0; f < 5; f++) {
          const frond = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.18, 0.22, 2.8)), cyanNeonMat);
          const ang = -1.1 + f * 0.55;
          frond.position.set(0, 5.1, Math.sin(ang) * 1.1);
          frond.rotation.x = ang;
          palmGroup.add(frond);
        }
        bg.add(palmGroup);

        addNeonSign(bg, b.sign, b.neon, 14.5, 2.8, b.w / 2 + 0.45, 11.2, 0, Math.PI / 2);
      }

      // ---------------------------------------------------------------------
      // LANDMARK D: ORCHID KEY WATERFRONT VILLAS & PRAWN MANSION
      // ---------------------------------------------------------------------
      else if (b.deco === 'villa') {
        const core = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w, b.h, b.d)), bodyMat);
        core.position.y = b.h / 2;
        core.castShadow = true;
        core.receiveShadow = true;
        bg.add(core);

        // Pitched Spanish Terracotta Tile Roof
        const roof = new THREE.Mesh(this._track(new THREE.ConeGeometry(b.w * 0.78, 4.6, 4)), terracottaMat);
        roof.position.y = b.h + 2.3;
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(1.0, 1.0, b.d / b.w);
        roof.castShadow = true;
        bg.add(roof);

        // Orient front porch toward Causeway & private turquoise pool toward waterfront!
        const northOfCauseway = (b.id.startsWith('si-') && b.z < 78) || b.id === 'pi-mansion';
        const porchDir = northOfCauseway ? 1 : -1;
        const poolDir = -porchDir;

        // Arched front colonnade porch facing Causeway
        for (const px of [-6.0, -2.0, 2.0, 6.0]) {
          const col = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.24, 0.28, 4.8, 8)), whiteMat);
          col.position.set(px, 2.4, porchDir * (b.d / 2 + 0.55));
          bg.add(col);
        }
        // Golden lit villa windows
        for (const wx of [-5.4, 0, 5.4]) {
          for (const side of [-1, 1]) {
            const win = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.6, 2.6, 0.22)), warmGlassMat);
            win.position.set(wx, 6.8, side * (b.d / 2 + 0.08));
            bg.add(win);
          }
        }

        // Private Turquoise Backyard Swimming Pool overlooking Solmar Bay!
        if (b.id.startsWith('si-')) {
          const poolZ = poolDir * (b.d / 2 + 4.8);
          const poolDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(13.5, 0.14, 7.2)), creamMat);
          poolDeck.position.set(0, 0.06, poolZ);
          const poolWater = new THREE.Mesh(
            this._track(new THREE.PlaneGeometry(10.8, 5.2)),
            this._track(
              new THREE.MeshStandardMaterial({
                color: '#19e6e0',
                emissive: '#06b6d4',
                emissiveIntensity: 0.75,
                roughness: 0.14,
              })
            )
          );
          poolWater.rotation.x = -Math.PI / 2;
          poolWater.position.set(0, 0.15, poolZ);
          bg.add(poolDeck, poolWater);
        }
      }

      // ---------------------------------------------------------------------
      // LANDMARK E: GULFSTREAM MEMORIAL STADIUM (wi-stadium, -166, -124)
      // ---------------------------------------------------------------------
      else if (b.id === 'wi-stadium' || b.deco === 'stadium') {
        const bowlMat = this._track(new THREE.MeshStandardMaterial({ color: '#edf2f7', roughness: 0.54 }));
        const blueMat = this._track(new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.44 }));
        const rx = b.w / 2;
        const rz = b.d / 2;

        // Giant oval ribbed stadium drum
        const drum = new THREE.Mesh(this._track(new THREE.CylinderGeometry(rx * 0.96, rx, b.h * 0.72, 28)), bowlMat);
        drum.scale.set(1, 1, rz / rx);
        drum.position.y = b.h * 0.36;
        drum.castShadow = true;
        drum.receiveShadow = true;
        bg.add(drum);

        // Solmar-blue upper concourse fascia band
        const band = new THREE.Mesh(this._track(new THREE.CylinderGeometry(rx * 0.99, rx * 0.99, 3.6, 28)), blueMat);
        band.scale.set(1, 1, rz / rx);
        band.position.y = b.h * 0.68;
        bg.add(band);

        // Domed sports arena shell roof
        const dome = new THREE.Mesh(
          this._track(new THREE.SphereGeometry(rx * 0.96, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.45)),
          bowlMat
        );
        dome.scale.set(1, 0.52, rz / rx);
        dome.position.y = b.h * 0.72;
        dome.castShadow = true;
        bg.add(dome);

        // 16 exterior vertical structural ribs + glowing cyan stadium rim ring
        const ribGeo = this._track(new THREE.BoxGeometry(0.95, b.h * 0.74, 1.4));
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const rib = new THREE.Mesh(ribGeo, blueMat);
          rib.position.set(Math.cos(a) * rx * 0.98, b.h * 0.37, Math.sin(a) * rz * 0.98);
          rib.rotation.y = -a;
          bg.add(rib);
        }

        const rimRing = new THREE.Mesh(this._track(new THREE.TorusGeometry(rx * 0.98, 0.28, 8, 36)), neonMat);
        rimRing.rotation.x = Math.PI / 2;
        rimRing.scale.set(1, rz / rx, 1);
        rimRing.position.y = b.h * 0.74;
        bg.add(rimRing);

        addNeonSign(bg, b.sign, '#00f0ff', 17.5, 3.4, rx + 0.6, 13.5, 0, Math.PI / 2, '#071b33');
      }

      // ---------------------------------------------------------------------
      // LANDMARK F: SPD DOWNTOWN HQ (wi-vcpd, -102, -126) — Authentic Green & White!
      // ---------------------------------------------------------------------
      else if (b.id === 'wi-vcpd' || b.deco === 'vcpd') {
        // White concrete upper headquarters + authentic Solmar Green (#1c7c54) base & accent bands
        const upper = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w, b.h - 5, b.d)), whiteMat);
        upper.position.y = 5 + (b.h - 5) / 2;
        upper.castShadow = true;
        upper.receiveShadow = true;
        const base = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 0.4, 5.2, b.d + 0.4)), vcpdGreenMat);
        base.position.y = 2.6;
        const stripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 0.5, 1.8, b.d + 0.5)), vcpdGreenMat);
        stripe.position.y = b.h - 2.2;
        bg.add(upper, base, stripe);

        // Dark tinted police HQ windows
        for (let wy = 8.5; wy <= b.h - 5.5; wy += 4.2) {
          const bandW = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 0.2, 1.9, b.d - 2.4)), glassMat);
          bandW.position.y = wy;
          const bandD = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w - 2.4, 1.9, b.d + 0.2)), glassMat);
          bandD.position.y = wy;
          bg.add(bandW, bandD);
        }

        // Glowing SPD Shield Crest + SPD HQ Marquee facing Bayshore Blvd (+X)
        const crestTex = this._track(createVcpdCrestTexture());
        const crestMat = this._track(
          new THREE.MeshStandardMaterial({
            map: crestTex,
            emissiveMap: crestTex,
            emissive: new THREE.Color('#ffffff'),
            emissiveIntensity: 0.75,
            transparent: true,
          })
        );
        const crest = new THREE.Mesh(this._track(new THREE.PlaneGeometry(5.8, 5.8)), crestMat);
        crest.rotation.y = Math.PI / 2;
        crest.position.set(b.w / 2 + 0.35, 13.8, 0);
        bg.add(crest);

        const vcpdLabel = b.id === 'wi-vcpd' ? 'SPD HEADQUARTERS' : b.sign;
        addNeonSign(bg, vcpdLabel, '#22c55e', Math.min(18.0, b.d - 4), 2.6, b.w / 2 + 0.35, b.h - 2.2, 0, Math.PI / 2, '#0a261a');

        // Rooftop Police Helipad & flashing red/blue police beacon mast
        const pad = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14, 14)), helipadMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.y = b.h + 0.08;
        const mast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.14, 0.2, 6.5, 8)), steelMat);
        mast.position.set(-b.w / 2 + 3.2, b.h + 3.25, -b.d / 2 + 3.2);
        bg.add(pad, mast);
        this._skyscraperBeaconPoints.push({
          x: b.x - b.w / 2 + 3.2,
          y: b.h + 6.7,
          z: b.z - b.d / 2 + 3.2,
          phase: 0.6,
          radius: 0.42,
        });
      }

      // ---------------------------------------------------------------------
      // LANDMARK G: DOWNTOWN 1980s ZIGGURAT SKYSCRAPERS (wi-banco, wi-vcn)
      // ---------------------------------------------------------------------
      else if (b.deco === 'skyscraper') {
        const facadeTex = this._getFacadeTexture(b, 'skyscraper');
        const facadeMat = this._track(
          new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.34, metalness: 0.48 })
        );

        // Stepped ziggurat massing
        const lowerH = b.h * 0.68;
        const upperH = b.h * 0.32;
        const lower = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w, lowerH, b.d)), facadeMat);
        lower.position.y = lowerH / 2;
        lower.castShadow = true;
        lower.receiveShadow = true;

        const upper = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w * 0.8, upperH, b.d * 0.8)), facadeMat);
        upper.position.y = lowerH + upperH / 2;
        upper.castShadow = true;
        bg.add(lower, upper);

        // Vertical glass curtain wall fins along corners
        const finGeo = this._track(new THREE.BoxGeometry(1.1, b.h * 0.96, 1.1));
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const fin = new THREE.Mesh(finGeo, glassMat);
            fin.position.set(sx * (b.w * 0.39), b.h * 0.48, sz * (b.d * 0.39));
            bg.add(fin);
          }
        }

        // Glowing neon crown band
        const neonBand = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(b.w * 0.82 + 0.2, 0.45, b.d * 0.82 + 0.2)),
          neonMat
        );
        neonBand.position.y = b.h - 0.6;
        bg.add(neonBand);

        if (b.id === 'wi-banco') {
          // Rooftop H Helipad on Banco Marisol
          const pad = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14.5, 14.5)), helipadMat);
          pad.rotation.x = -Math.PI / 2;
          pad.position.y = b.h + 0.08;
          bg.add(pad);
          for (const [bx, bz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) {
            this._skyscraperBeaconPoints.push({ x: b.x + bx, y: b.h + 0.45, z: b.z + bz, phase: bx * 0.2, radius: 0.32 });
          }
        } else {
          // Tall SBN Broadcast Spire with blinking red aviation beacon
          const spireBase = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.5, 4.5, 7.5)), steelMat);
          spireBase.position.y = b.h + 2.25;
          const spire = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.18, 0.72, 16.5, 8)), steelMat);
          spire.position.y = b.h + 12.5;
          bg.add(spireBase, spire);
          this._skyscraperBeaconPoints.push({ x: b.x, y: b.h + 21.0, z: b.z, phase: 1.5, radius: 0.55 });
        }

        addNeonSign(bg, b.sign, b.neon, 15.0, 2.8, b.w / 2 + 0.25, lowerH - 3.5, 0, Math.PI / 2);
      }

      // ---------------------------------------------------------------------
      // LANDMARK H: HALLORAN INTERNATIONAL AIRPORT TERMINAL + ATC TOWER (wi-airport)
      // ---------------------------------------------------------------------
      else if (b.id === 'wi-airport' || b.deco === 'airport') {
        const term = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w, 12.5, b.d)), whiteMat);
        term.position.y = 6.25;
        term.castShadow = true;
        term.receiveShadow = true;
        bg.add(term);

        // Sweeping sky-blue cantilevered aviation terminal roof
        const roofCanopy = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 2.6, 1.4, b.d + 2.6)), trimMat);
        roofCanopy.position.y = 13.0;
        const roofNeon = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 2.8, 0.26, b.d + 2.8)), neonMat);
        roofNeon.position.y = 13.85;
        bg.add(roofCanopy, roofNeon);

        // Panoramic floor-to-ceiling terminal concourse windows facing Runway (+Z) and Mainland Ave (+X)
        const termWinS = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w - 3.2, 6.2, 0.3)), glassMat);
        termWinS.position.set(0, 6.2, b.d / 2 + 0.08);
        const termWinN = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w - 3.2, 6.2, 0.3)), glassMat);
        termWinN.position.set(0, 6.2, -b.d / 2 - 0.08);
        bg.add(termWinS, termWinN);

        // TALL SCULPTURAL AIR TRAFFIC CONTROL TOWER rising above Terminal Roof!
        const shaft = new THREE.Mesh(this._track(new THREE.CylinderGeometry(2.2, 3.0, 18.0, 10)), whiteMat);
        shaft.position.set(7.5, 22.0, 0);
        shaft.castShadow = true;
        const cabBase = new THREE.Mesh(this._track(new THREE.CylinderGeometry(4.4, 2.5, 2.2, 10)), trimMat);
        cabBase.position.set(7.5, 31.8, 0);
        const cabGlass = new THREE.Mesh(
          this._track(new THREE.CylinderGeometry(4.8, 4.1, 3.4, 10)),
          this._track(
            new THREE.MeshStandardMaterial({
              color: '#0e7490',
              emissive: '#22d3ee',
              emissiveIntensity: 0.45,
              roughness: 0.12,
              metalness: 0.78,
            })
          )
        );
        cabGlass.position.set(7.5, 34.4, 0);
        const cabRoof = new THREE.Mesh(this._track(new THREE.CylinderGeometry(5.1, 5.1, 0.85, 10)), whiteMat);
        cabRoof.position.set(7.5, 36.5, 0);
        bg.add(shaft, cabBase, cabGlass, cabRoof);

        // Rotating rooftop ATC Radar Dish
        const radarPivot = new THREE.Group();
        radarPivot.position.set(7.5, 38.0, 0);
        const radarBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.8, 0.85, 0.32)), steelMat);
        const radarStem = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.18, 0.24, 1.4, 8)), steelMat);
        radarStem.position.y = -0.6;
        radarPivot.add(radarBar, radarStem);
        this.atcRadar = radarPivot;
        bg.add(radarPivot);

        this._skyscraperBeaconPoints.push({ x: b.x + 7.5, y: 39.2, z: b.z, phase: 2.3, radius: 0.45 });
        addNeonSign(bg, 'HALLORAN INTL AIRPORT', '#00f0ff', 19.0, 2.8, 0, 10.4, b.d / 2 + 0.35, 0, '#091f36');
      }

      // ---------------------------------------------------------------------
      // LANDMARK I: GULFSIDE MOTORS SHOWROOM (wi-sunshine, -166, 62)
      // ---------------------------------------------------------------------
      else if (b.id === 'wi-sunshine' || b.deco === 'showroom') {
        const cyanMat = this._track(new THREE.MeshStandardMaterial({ color: '#00e5ff', roughness: 0.35 }));
        const pinkMat = this._track(new THREE.MeshStandardMaterial({ color: '#ff2a85', roughness: 0.42 }));

        // Back showroom structure + wide cantilevered pink/cyan dealership fascia
        const core = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w, b.h, b.d)), bodyMat);
        core.position.y = b.h / 2;
        core.castShadow = true;
        core.receiveShadow = true;
        bg.add(core);

        // Large bright sunlit showroom glass bay facing Mainland Ave (+X)
        const glassBay = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(0.45, 7.6, b.d - 3.6)),
          this._track(
            new THREE.MeshStandardMaterial({
              color: '#bae6fd',
              emissive: '#fde68a',
              emissiveIntensity: 0.55,
              roughness: 0.14,
              metalness: 0.65,
            })
          )
        );
        glassBay.position.set(b.w / 2 + 0.08, 4.4, 0);
        const roofBandCyan = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 1.4, 1.4, b.d + 1.4)), cyanMat);
        roofBandCyan.position.y = b.h - 1.2;
        const roofBandPink = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 1.6, 0.55, b.d + 1.6)), pinkMat);
        roofBandPink.position.y = b.h + 0.1;
        bg.add(glassBay, roofBandCyan, roofBandPink);

        addNeonSign(bg, 'GULFSIDE MOTORS', '#ff2a85', 16.5, 3.0, b.w / 2 + 0.45, b.h - 2.6, 0, Math.PI / 2, '#1f0b2e');
      }

      // ---------------------------------------------------------------------
      // LANDMARK J: NORTHGATE MALL (ei-northpoint, 102, -124)
      // ---------------------------------------------------------------------
      else if (b.deco === 'mall') {
        const facadeTex = this._getFacadeTexture(b, 'hotel');
        const core = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(b.w, b.h, b.d)),
          this._track(new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.62 }))
        );
        core.position.y = b.h / 2;
        core.castShadow = true;
        core.receiveShadow = true;
        bg.add(core);

        // Iconic arched turquoise glass atrium skylight barrel roof!
        const atrium = new THREE.Mesh(
          this._track(new THREE.CylinderGeometry(6.5, 6.5, b.w - 4, 18, 1, false, 0, Math.PI)),
          this._track(
            new THREE.MeshStandardMaterial({
              color: '#38bdf8',
              emissive: '#06b6d4',
              emissiveIntensity: 0.45,
              roughness: 0.18,
              metalness: 0.6,
            })
          )
        );
        atrium.rotation.z = Math.PI / 2;
        atrium.position.y = b.h;
        const neonEdge = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 0.6, 0.35, b.d + 0.6)), neonMat);
        neonEdge.position.y = b.h - 0.5;
        bg.add(atrium, neonEdge);

        addNeonSign(bg, b.sign, b.neon, 18.0, 2.8, b.w / 2 + 0.35, b.h - 3.6, 0, Math.PI / 2);
      }

      // ---------------------------------------------------------------------
      // LANDMARK K: WAREHOUSES (wi-viceport, wi-printworks)
      // ---------------------------------------------------------------------
      else if (b.deco === 'warehouse') {
        const core = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w, b.h * 0.84, b.d)), bodyMat);
        core.position.y = b.h * 0.42;
        core.castShadow = true;
        core.receiveShadow = true;
        bg.add(core);

        // Arched industrial steel barrel roof
        const barrel = new THREE.Mesh(
          this._track(new THREE.CylinderGeometry(b.d * 0.48, b.d * 0.48, b.w, 14, 1, false, 0, Math.PI)),
          steelMat
        );
        barrel.rotation.z = Math.PI / 2;
        barrel.scale.set(0.45, 1, 1);
        barrel.position.y = b.h * 0.84;
        bg.add(barrel);

        // Loading bay roll-up doors facing east (+X)
        for (const dz of [-5.5, 0, 5.5]) {
          const door = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.35, 4.8, 3.8)), steelMat);
          door.position.set(b.w / 2 + 0.05, 2.4, dz);
          bg.add(door);
        }
        const trimStripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 0.4, 0.8, b.d + 0.4)), trimMat);
        trimStripe.position.y = b.h * 0.78;
        bg.add(trimStripe);

        addNeonSign(bg, b.sign, b.neon, 14.5, 2.6, b.w / 2 + 0.35, b.h * 0.65, 0, Math.PI / 2);
      }

      // ---------------------------------------------------------------------
      // LANDMARK L: COMMERCIAL, CLUB, STEPPED, TOWER (Velvet Room, Frosty Cone, Bluebird, Gulf Outfitters, etc.)
      // ---------------------------------------------------------------------
      else {
        const facadeTex = this._getFacadeTexture(b, b.deco === 'club' ? 'club' : 'hotel');
        const core = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(b.w, b.h, b.d)),
          this._track(new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.62 }))
        );
        core.position.y = b.h / 2;
        core.castShadow = true;
        core.receiveShadow = true;
        bg.add(core);

        // Trim cornice + neon roof line
        const cornice = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 0.7, 0.75, b.d + 0.7)), trimMat);
        cornice.position.y = b.h - 0.3;
        const neonLine = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w + 0.85, 0.24, b.d + 0.85)), neonMat);
        neonLine.position.y = b.h + 0.22;
        bg.add(cornice, neonLine);

        // Striped entrance awning on street-facing side
        const awningTex = this._track(createStripedAwningTexture(b.trim));
        const awningMat = this._track(new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.55 }));
        if (faceEast) {
          const awning = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.6, 0.32, Math.min(12, b.d - 4))), awningMat);
          awning.position.set(b.w / 2 + 1.0, 4.4, 0);
          bg.add(awning);
        } else {
          const awning = new THREE.Mesh(this._track(new THREE.BoxGeometry(Math.min(12, b.w - 4), 0.32, 2.6)), awningMat);
          awning.position.set(0, 4.4, -b.d / 2 - 1.0);
          bg.add(awning);
        }

        // Special iconic rooftop identities for Solmar fan-favorite businesses!
        if (b.id === 'wi-cherry') {
          // Giant 3D Frosty Cone Ice Cream Cone & Cherry on the roof!
          const cone = new THREE.Mesh(
            this._track(new THREE.ConeGeometry(2.2, 5.2, 12)),
            this._track(new THREE.MeshStandardMaterial({ color: '#e2a35c', roughness: 0.7 }))
          );
          cone.rotation.x = Math.PI;
          cone.position.y = b.h + 2.6;
          const scoop = new THREE.Mesh(
            this._track(new THREE.SphereGeometry(2.5, 14, 12)),
            this._track(new THREE.MeshStandardMaterial({ color: '#ff85b3', roughness: 0.45 }))
          );
          scoop.position.y = b.h + 5.8;
          const cherry = new THREE.Mesh(
            this._track(new THREE.SphereGeometry(0.85, 10, 10)),
            this._track(new THREE.MeshStandardMaterial({ color: '#e11d48', emissive: '#e11d48', emissiveIntensity: 0.65 }))
          );
          cherry.position.y = b.h + 8.4;
          bg.add(cone, scoop, cherry);
        } else if (b.id === 'wi-kaufman') {
          // Classic yellow & black checkered Bluebird Cabs dispatch antenna & rooftop taxi topper!
          const radioMast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.12, 0.2, 9.0, 6)), steelMat);
          radioMast.position.set(-6, b.h + 4.5, 0);
          const taxiCap = new THREE.Mesh(
            this._track(new THREE.BoxGeometry(4.5, 1.8, 9.5)),
            this._track(new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.55 }))
          );
          taxiCap.position.set(2, b.h + 1.0, 0);
          bg.add(radioMast, taxiCap);
        } else if (b.id === 'pi-studio') {
          // Lanternlight Films curved soundstage roof
          const stageRoof = new THREE.Mesh(
            this._track(new THREE.CylinderGeometry(b.d * 0.48, b.d * 0.48, b.w - 1, 14, 1, false, 0, Math.PI)),
            creamMat
          );
          stageRoof.rotation.z = Math.PI / 2;
          stageRoof.scale.set(0.55, 1, 1);
          stageRoof.position.y = b.h;
          bg.add(stageRoof);
        } else if (b.deco === 'tower' || b.deco === 'stepped') {
          const cap = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w * 0.58, 3.0, b.d * 0.58)), creamMat);
          cap.position.y = b.h + 1.5;
          bg.add(cap);
        }

        // Glowing neon business marquee
        if (faceEast) {
          addNeonSign(bg, b.sign, b.neon, Math.min(15.5, b.d - 2.5), 2.5, b.w / 2 + 0.35, Math.min(b.h - 2.2, 10.5), 0, Math.PI / 2);
        } else {
          addNeonSign(bg, b.sign, b.neon, Math.min(16.0, b.w - 3.0), 2.5, 0, Math.min(b.h - 2.2, 9.2), -b.d / 2 - 0.35, Math.PI);
        }
      }

      this.group.add(bg);
    }
  }

  // =========================================================================
  // 6b. 249 INSTANCED 1986 MIAMI CITY BLOCKS IN 8 ARCHITECTURAL STYLES (~20 DRAW CALLS!)
  // =========================================================================
  _buildInstancedCityBlocks() {
    if (CITY_FILLER_BUILDINGS.length === 0) return;

    const groups = {
      artDecoHotel: [],
      mirrorSkyscraper: [],
      spanishVilla: [],
      harborWarehouse: [],
      neonStripMall: [],
      decoCinemaTower: [],
      tropicalResortCondo: [],
      brutalistOffice: [],
    };
    for (const b of CITY_FILLER_BUILDINGS) {
      switch (b.style) {
        case 'mirror-skyscraper':
        case 'glass-tower':
          groups.mirrorSkyscraper.push(b);
          break;
        case 'spanish-villa':
        case 'havana-storefront':
          groups.spanishVilla.push(b);
          break;
        case 'harbor-warehouse':
        case 'warehouse':
        case 'military-barracks':
          groups.harborWarehouse.push(b);
          break;
        case 'neon-strip-mall':
        case 'commercial-block':
          groups.neonStripMall.push(b);
          break;
        case 'deco-cinema-tower':
        case 'art-deco-tower':
          groups.decoCinemaTower.push(b);
          break;
        case 'tropical-resort-condo':
        case 'pastel-condo':
          groups.tropicalResortCondo.push(b);
          break;
        case 'brutalist-office':
        case 'office-midrise':
        case 'deco-skyscraper':
          groups.brutalistOffice.push(b);
          break;
        case 'art-deco-hotel':
        case 'deco-hotel':
        case 'stepped-hotel':
        default:
          groups.artDecoHotel.push(b);
          break;
      }
    }

    const decoTex = this._track(createArtDecoHotelFacadeTexture());
    const glassTex = this._track(createGlassSkyscraperFacadeTexture());
    const havanaTex = this._track(createHavanaCondoFacadeTexture());
    const warehouseTex = this._track(createWarehouseFacadeTexture());
    const stripMallTex = this._track(createNeonStripMallFacadeTexture());
    const cinemaTex = this._track(createDecoCinemaTowerFacadeTexture());
    const resortCondoTex = this._track(createTropicalResortCondoFacadeTexture());
    const brutalistTex = this._track(createBrutalistOfficeFacadeTexture());
    this._instancedFacadeTex = decoTex;
    this._instancedFacadeTextures = [
      decoTex,
      glassTex,
      havanaTex,
      warehouseTex,
      stripMallTex,
      cinemaTex,
      resortCondoTex,
      brutalistTex,
    ];

    const bodyGeo = this._track(new THREE.BoxGeometry(1, 1, 1));
    const spireGeo = this._track(new THREE.CylinderGeometry(0.14, 0.58, 1, 4));
    spireGeo.rotateY(Math.PI / 4);
    const hippedRoofGeo = this._track(new THREE.CylinderGeometry(0.18, 0.78, 1, 4));
    hippedRoofGeo.rotateY(Math.PI / 4);
    const chamferGeo = this._track(new THREE.CylinderGeometry(0.68, 0.72, 1, 8));
    chamferGeo.rotateY(Math.PI / 8);

    // Sawtooth industrial roof ridge normalized to [-0.5..0.5] in X, Y, Z
    const sawShape = new THREE.Shape();
    sawShape.moveTo(-0.5, -0.5);
    sawShape.lineTo(-0.5, 0.5);
    sawShape.lineTo(0.0, -0.5);
    sawShape.lineTo(0.0, 0.5);
    sawShape.lineTo(0.5, -0.5);
    sawShape.closePath();
    const sawtoothGeo = this._track(
      new THREE.ExtrudeGeometry(sawShape, { depth: 1, bevelEnabled: false })
    );
    sawtoothGeo.translate(0, 0, -0.5);

    const roofNeonGeo = this._track(new THREE.BoxGeometry(1, 0.52, 1));
    const roofNeonMat = this._track(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));

    const crownMatStucco = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0.14 })
    );
    const crownMatMetal = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28, metalness: 0.65 })
    );
    const crownMatTerracotta = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.74, metalness: 0.08 })
    );
    const crownMatConcrete = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0.08 })
    );

    const styleConfigs = [
      {
        key: 'artDecoHotel',
        list: groups.artDecoHotel,
        tex: decoTex,
        roughness: 0.66,
        metalness: 0.08,
        crownGeo: bodyGeo,
        crownMat: crownMatStucco,
        crownTints: ['#fdf2e9', '#fce7f3', '#e0f2fe', '#fef3c7'],
      },
      {
        key: 'mirrorSkyscraper',
        list: groups.mirrorSkyscraper,
        tex: glassTex,
        roughness: 0.20,
        metalness: 0.66,
        crownGeo: spireGeo,
        crownMat: crownMatMetal,
        crownTints: ['#cbd5e1', '#93c5fd', '#7dd3fc', '#fde68a'],
      },
      {
        key: 'spanishVilla',
        list: groups.spanishVilla,
        tex: havanaTex,
        roughness: 0.76,
        metalness: 0.05,
        crownGeo: hippedRoofGeo,
        crownMat: crownMatTerracotta,
        crownTints: ['#c2410c', '#b45309', '#d97706', '#9a3412'],
      },
      {
        key: 'harborWarehouse',
        list: groups.harborWarehouse,
        tex: warehouseTex,
        roughness: 0.82,
        metalness: 0.26,
        crownGeo: sawtoothGeo,
        crownMat: crownMatMetal,
        crownTints: ['#64748b', '#475569', '#78716c', '#52525b'],
      },
      {
        key: 'neonStripMall',
        list: groups.neonStripMall,
        tex: stripMallTex,
        roughness: 0.56,
        metalness: 0.14,
        crownGeo: bodyGeo,
        crownMat: crownMatStucco,
        crownTints: ['#1e1b2e', '#2e1065', '#172554', '#3b0764'],
      },
      {
        key: 'decoCinemaTower',
        list: groups.decoCinemaTower,
        tex: cinemaTex,
        roughness: 0.54,
        metalness: 0.18,
        crownGeo: spireGeo,
        crownMat: crownMatStucco,
        crownTints: ['#ffe4e6', '#fce7f3', '#fef3c7', '#e0f2fe'],
      },
      {
        key: 'tropicalResortCondo',
        list: groups.tropicalResortCondo,
        tex: resortCondoTex,
        roughness: 0.58,
        metalness: 0.12,
        crownGeo: bodyGeo,
        crownMat: crownMatStucco,
        crownTints: ['#22d3ee', '#38bdf8', '#2dd4bf', '#67e8f9'],
      },
      {
        key: 'brutalistOffice',
        list: groups.brutalistOffice,
        tex: brutalistTex,
        roughness: 0.84,
        metalness: 0.10,
        crownGeo: chamferGeo,
        crownMat: crownMatConcrete,
        crownTints: ['#d6ccc0', '#e7dfd4', '#cbd5e1', '#c7bdb1'],
      },
    ];

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    // Glowing horizontal rooftop fascia neon collar on coastal, mall, deco & resort styles
    const neonBuildings = [
      ...groups.artDecoHotel,
      ...groups.mirrorSkyscraper,
      ...groups.neonStripMall,
      ...groups.decoCinemaTower,
      ...groups.tropicalResortCondo,
    ];
    if (neonBuildings.length > 0) {
      const roofNeonInst = this._track(new THREE.InstancedMesh(roofNeonGeo, roofNeonMat, neonBuildings.length));
      roofNeonInst.castShadow = false;
      roofNeonInst.receiveShadow = false;
      for (let i = 0; i < neonBuildings.length; i++) {
        const b = neonBuildings[i];
        const isStripMall = b.style === 'neon-strip-mall' || b.style === 'commercial-block';
        dummy.position.set(b.x, b.h + (isStripMall ? 0.36 : 0.24), b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.w + 0.42, isStripMall ? 1.45 : 1, b.d + 0.42);
        dummy.updateMatrix();
        roofNeonInst.setMatrixAt(i, dummy.matrix);
        tmpColor.set(b.neon || '#00f0ff');
        roofNeonInst.setColorAt(i, tmpColor);
      }
      roofNeonInst.instanceMatrix.needsUpdate = true;
      if (roofNeonInst.instanceColor) roofNeonInst.instanceColor.needsUpdate = true;
      roofNeonInst.computeBoundingSphere();
      this.group.add(roofNeonInst);
    }

    // Glowing vertical pastel/neon trim fin on Art Deco Cinema / Lounge Towers (ZERO PointLights!)
    if (groups.decoCinemaTower.length > 0) {
      const finInst = this._track(
        new THREE.InstancedMesh(roofNeonGeo, roofNeonMat, groups.decoCinemaTower.length)
      );
      finInst.castShadow = false;
      finInst.receiveShadow = false;
      for (let i = 0; i < groups.decoCinemaTower.length; i++) {
        const b = groups.decoCinemaTower[i];
        const finH = b.h + 4.2;
        dummy.position.set(b.x, finH * 0.5, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.15, finH / 0.52, b.d + 0.65);
        dummy.updateMatrix();
        finInst.setMatrixAt(i, dummy.matrix);
        tmpColor.set(b.neon || '#ff6ec7');
        finInst.setColorAt(i, tmpColor);
      }
      finInst.instanceMatrix.needsUpdate = true;
      if (finInst.instanceColor) finInst.instanceColor.needsUpdate = true;
      finInst.computeBoundingSphere();
      this.group.add(finInst);
    }

    const facadeBumpTex = this._track(createFacadeBumpTexture());

    for (const cfg of styleConfigs) {
      const count = cfg.list.length;
      if (count === 0) continue;

      const bodyMat = this._track(
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          map: cfg.tex,
          bumpMap: facadeBumpTex,
          bumpScale: 0.14,
          roughness: cfg.roughness,
          metalness: cfg.metalness,
        })
      );
      const bodyInst = this._track(new THREE.InstancedMesh(bodyGeo, bodyMat, count));
      bodyInst.castShadow = false;
      bodyInst.receiveShadow = true;

      const crownInst = this._track(new THREE.InstancedMesh(cfg.crownGeo, cfg.crownMat, count));
      crownInst.castShadow = false;
      crownInst.receiveShadow = true;

      for (let i = 0; i < count; i++) {
        const b = cfg.list[i];

        dummy.position.set(b.x, b.h * 0.5, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        bodyInst.setMatrixAt(i, dummy.matrix);
        tmpColor.set(b.color || '#fff1e6');
        bodyInst.setColorAt(i, tmpColor);

        if (cfg.key === 'mirrorSkyscraper') {
          const spireH = Math.min(13.5, Math.max(5.0, b.h * (0.20 + (i % 3) * 0.04)));
          const spireW = Math.max(5.0, b.w * 0.48);
          const spireD = Math.max(5.0, b.d * 0.48);
          dummy.position.set(b.x, b.h + 0.45 + spireH * 0.5, b.z);
          dummy.scale.set(spireW, spireH, spireD);
        } else if (cfg.key === 'spanishVilla') {
          const roofH = Math.min(4.2, Math.max(2.2, b.h * 0.16));
          dummy.position.set(b.x, b.h + roofH * 0.5, b.z);
          dummy.scale.set(b.w + 1.4, roofH, b.d + 1.4);
        } else if (cfg.key === 'harborWarehouse') {
          const sawH = 2.6 + (i % 2) * 0.8;
          dummy.position.set(b.x, b.h + sawH * 0.5, b.z);
          dummy.scale.set(b.w * 0.96, sawH, b.d * 0.96);
        } else if (cfg.key === 'neonStripMall') {
          const signH = 1.6 + (i % 2) * 0.6;
          dummy.position.set(b.x, b.h + 0.72 + signH * 0.5, b.z);
          dummy.scale.set(b.w * 0.78, signH, b.d * 0.24);
        } else if (cfg.key === 'decoCinemaTower') {
          const ziggH = Math.min(6.2, Math.max(2.6, b.h * 0.18));
          dummy.position.set(b.x, b.h + 0.48 + ziggH * 0.5, b.z);
          dummy.scale.set(b.w * 0.62, ziggH, b.d * 0.62);
        } else if (cfg.key === 'tropicalResortCondo') {
          // Rooftop turquoise pool deck slab framed by white cantilevered coping
          const deckH = 0.85;
          dummy.position.set(b.x, b.h + 0.48 + deckH * 0.5, b.z);
          dummy.scale.set(b.w * 0.68, deckH, b.d * 0.62);
        } else if (cfg.key === 'brutalistOffice') {
          // Corner chamfered sandstone mechanical penthouse box
          const boxH = Math.min(5.2, Math.max(2.2, b.h * 0.12));
          dummy.position.set(b.x + (i % 2 === 0 ? b.w * 0.12 : -b.w * 0.12), b.h + boxH * 0.5, b.z);
          dummy.scale.set(b.w * 0.58, boxH, b.d * 0.58);
        } else {
          // Ocean Drive Art Deco Boutique Hotel stepped parapet penthouse
          const phH = Math.min(4.8, Math.max(1.8, b.h * (0.14 + (i % 3) * 0.04)));
          const phW = Math.max(3.2, b.w * (0.48 + (i % 2) * 0.14));
          const phD = Math.max(3.2, b.d * (0.46 + ((i + 1) % 2) * 0.14));
          dummy.position.set(b.x, b.h + 0.52 + phH * 0.5, b.z);
          dummy.scale.set(phW, phH, phD);
        }
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
        tmpColor.set(cfg.crownTints[i % cfg.crownTints.length]);
        crownInst.setColorAt(i, tmpColor);
      }

      bodyInst.instanceMatrix.needsUpdate = true;
      if (bodyInst.instanceColor) bodyInst.instanceColor.needsUpdate = true;
      bodyInst.computeBoundingSphere();

      crownInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      crownInst.computeBoundingSphere();

      this.group.add(bodyInst, crownInst);
    }

    // --- Architectural Filler Detail Pass (ZERO PointLights, only 4 InstancedMeshes total!) ---
    // 1. Dark granite sidewalk plinth + 2. Cantilevered 1986 storefront awning band on commercial/hotel/condo fillers
    const plinthBuildings = CITY_FILLER_BUILDINGS.filter((b) => b.w >= 10 && b.d >= 10);
    if (plinthBuildings.length > 0) {
      const plinthMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#1e2436', roughness: 0.72, metalness: 0.18 })
      );
      const plinthInst = this._track(new THREE.InstancedMesh(bodyGeo, plinthMat, plinthBuildings.length));
      plinthInst.castShadow = false;
      plinthInst.receiveShadow = true;
      for (let i = 0; i < plinthBuildings.length; i++) {
        const b = plinthBuildings[i];
        dummy.position.set(b.x, 0.22, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.w + 0.38, 0.44, b.d + 0.38);
        dummy.updateMatrix();
        plinthInst.setMatrixAt(i, dummy.matrix);
      }
      plinthInst.instanceMatrix.needsUpdate = true;
      plinthInst.computeBoundingSphere();
      this.group.add(plinthInst);
    }

    const awningBuildings = [
      ...groups.artDecoHotel,
      ...groups.neonStripMall,
      ...groups.tropicalResortCondo,
      ...groups.decoCinemaTower,
      ...groups.spanishVilla,
    ].filter((b) => b.w >= 10 && b.d >= 10 && b.h >= 8);
    if (awningBuildings.length > 0) {
      const awningMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.48, metalness: 0.12 })
      );
      const awningInst = this._track(new THREE.InstancedMesh(bodyGeo, awningMat, awningBuildings.length));
      awningInst.castShadow = false;
      awningInst.receiveShadow = true;
      const awningTints = ['#ff6b9e', '#22d3ee', '#fbbf24', '#fb7185', '#34d399', '#f472b6'];
      for (let i = 0; i < awningBuildings.length; i++) {
        const b = awningBuildings[i];
        dummy.position.set(b.x, 3.65, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.w + 0.96, 0.34, b.d + 0.96);
        dummy.updateMatrix();
        awningInst.setMatrixAt(i, dummy.matrix);
        tmpColor.set(awningTints[i % awningTints.length]);
        awningInst.setColorAt(i, tmpColor);
      }
      awningInst.instanceMatrix.needsUpdate = true;
      if (awningInst.instanceColor) awningInst.instanceColor.needsUpdate = true;
      awningInst.computeBoundingSphere();
      this.group.add(awningInst);
    }

    // 3. Rooftop Elevator Mechanical Penthouses & 4. Metallic HVAC AC Chiller Units on taller fillers
    const tallRoofBuildings = [
      ...groups.artDecoHotel,
      ...groups.neonStripMall,
      ...groups.tropicalResortCondo,
      ...groups.brutalistOffice,
      ...groups.harborWarehouse,
    ].filter((b) => b.h >= 14 && b.w >= 12 && b.d >= 12);
    if (tallRoofBuildings.length > 0) {
      const elevMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#e2dcd3', roughness: 0.78, metalness: 0.1 })
      );
      const elevInst = this._track(new THREE.InstancedMesh(bodyGeo, elevMat, tallRoofBuildings.length));
      elevInst.castShadow = false;
      elevInst.receiveShadow = true;

      const acMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.52, metalness: 0.48 })
      );
      const acInst = this._track(new THREE.InstancedMesh(bodyGeo, acMat, tallRoofBuildings.length * 2));
      acInst.castShadow = false;
      acInst.receiveShadow = true;

      for (let i = 0; i < tallRoofBuildings.length; i++) {
        const b = tallRoofBuildings[i];
        const roofBaseY = b.h + 0.52;
        const ew = Math.min(4.2, b.w * 0.24);
        const ed = Math.min(4.2, b.d * 0.24);
        const eh = 2.0 + (i % 3) * 0.55;
        const signX = i % 2 === 0 ? 1 : -1;
        const signZ = (i >> 1) % 2 === 0 ? 1 : -1;

        dummy.position.set(b.x + signX * b.w * 0.24, roofBaseY + eh * 0.5, b.z + signZ * b.d * 0.24);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(ew, eh, ed);
        dummy.updateMatrix();
        elevInst.setMatrixAt(i, dummy.matrix);

        // Twin HVAC rooftop chiller units on opposite corner
        for (let u = 0; u < 2; u++) {
          const idx = i * 2 + u;
          dummy.position.set(
            b.x - signX * b.w * 0.24 + (u === 0 ? -0.95 : 0.95),
            roofBaseY + 0.55,
            b.z - signZ * b.d * 0.24
          );
          dummy.scale.set(1.45, 1.05, 1.15);
          dummy.updateMatrix();
          acInst.setMatrixAt(idx, dummy.matrix);
        }
      }
      elevInst.instanceMatrix.needsUpdate = true;
      elevInst.computeBoundingSphere();
      acInst.instanceMatrix.needsUpdate = true;
      acInst.computeBoundingSphere();
      this.group.add(elevInst, acInst);
    }
  }

  // =========================================================================
  // 6c. FORT CALDER AIR BASE & KEY SOLMAR ISLAND SCENIC DISTRICT DETAILS
  // =========================================================================
  _buildExpandedDistrictDetails() {
    // --- A. FORT CALDER AIR BASE (-540, 445): Weathered Olive Military Tarmac, Heli-Pad Ring, Watchtower & Radar ---
    const baxterGroup = new THREE.Group();
    let baxterTarmacTex = null;
    if (typeof document !== 'undefined') {
      const tc = document.createElement('canvas');
      tc.width = 256;
      tc.height = 256;
      const tctx = tc.getContext('2d');
      if (tctx) {
        tctx.fillStyle = '#424b3a';
        tctx.fillRect(0, 0, 256, 256);
        for (let gx = 0; gx < 4; gx++) {
          for (let gy = 0; gy < 4; gy++) {
            tctx.fillStyle = (gx + gy) % 2 === 0 ? '#444e3c' : '#3d4635';
            tctx.fillRect(gx * 64 + 2, gy * 64 + 2, 60, 60);
          }
        }
        tctx.strokeStyle = '#2b3225';
        tctx.lineWidth = 2.4;
        for (let i = 0; i <= 4; i++) {
          tctx.beginPath();
          tctx.moveTo(i * 64, 0);
          tctx.lineTo(i * 64, 256);
          tctx.moveTo(0, i * 64);
          tctx.lineTo(256, i * 64);
          tctx.stroke();
        }
        // Subtle weathered oil/tire skid grit
        for (let i = 0; i < 180; i++) {
          tctx.fillStyle = i % 2 === 0 ? 'rgba(25,30,20,0.28)' : 'rgba(130,145,110,0.16)';
          tctx.fillRect((i * 59) % 256, (i * 97) % 256, 3, 2);
        }
        baxterTarmacTex = this._track(new THREE.CanvasTexture(tc));
        baxterTarmacTex.colorSpace = THREE.SRGBColorSpace;
        baxterTarmacTex.wrapS = THREE.RepeatWrapping;
        baxterTarmacTex.wrapT = THREE.RepeatWrapping;
        baxterTarmacTex.repeat.set(9, 14);
      }
    }
    const oliveTarmacMat = this._track(
      new THREE.MeshStandardMaterial({
        color: baxterTarmacTex ? '#ffffff' : '#424b3a',
        map: baxterTarmacTex || null,
        roughness: 0.9,
      })
    );
    const oliveSteelMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#536146', roughness: 0.65, metalness: 0.25 })
    );
    const yellowStripeMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#facc15' })
    );
    const towerGlassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#1e293b',
        emissive: '#f59e0b',
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.5,
      })
    );

    // Wide olive military tarmac apron around Fort Calder (-540, 445), flush below road asphalt (y = 0.012)
    const tarmac = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(136, 0.04, 212)),
      oliveTarmacMat
    );
    tarmac.position.set(-540, 0.012, 445);
    tarmac.castShadow = false;
    tarmac.receiveShadow = true;
    baxterGroup.add(tarmac);

    // Yellow military perimeter apron markings around Fort Calder compound
    const stripeNSGeo = this._track(new THREE.BoxGeometry(132, 0.02, 0.7));
    const stripeEWGeo = this._track(new THREE.BoxGeometry(0.7, 0.02, 208));
    for (const sz of [341, 549]) {
      const s = new THREE.Mesh(stripeNSGeo, yellowStripeMat);
      s.position.set(-540, 0.036, sz);
      baxterGroup.add(s);
    }
    for (const sx of [-606, -474]) {
      const s = new THREE.Mesh(stripeEWGeo, yellowStripeMat);
      s.position.set(sx, 0.036, 445);
      baxterGroup.add(s);
    }

    // Yellow military heli-pad rings (at Fort Calder pad -540, 425 & Military Chopper pad -598, 510)
    const helipadTex = this._track(createHelipadTexture());
    const helipadMat = this._track(
      new THREE.MeshStandardMaterial({ map: helipadTex, roughness: 0.82 })
    );
    const padRingGeo = this._track(new THREE.RingGeometry(10.8, 12.2, 32));
    padRingGeo.rotateX(-Math.PI / 2);
    const padDiscGeo = this._track(new THREE.CircleGeometry(10.6, 28));
    padDiscGeo.rotateX(-Math.PI / 2);

    for (const [hx, hz] of [[-540, 425], [-598, 510]]) {
      const padDisc = new THREE.Mesh(padDiscGeo, helipadMat);
      padDisc.position.set(hx, 0.042, hz);
      padDisc.receiveShadow = true;
      const padRing = new THREE.Mesh(padRingGeo, yellowStripeMat);
      padRing.position.set(hx, 0.046, hz);
      baxterGroup.add(padDisc, padRing);
    }

    // Lightweight Military Watchtower Silhouette + Rotating Radar Dish at (-490, 408)
    const tower = new THREE.Group();
    tower.position.set(-490, 0, 408);

    const legGeo = this._track(new THREE.BoxGeometry(0.55, 16.5, 0.55));
    for (const [lx, lz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) {
      const leg = new THREE.Mesh(legGeo, oliveSteelMat);
      leg.position.set(lx, 8.25, lz);
      leg.castShadow = false;
      tower.add(leg);
    }
    const braceGeo = this._track(new THREE.BoxGeometry(5.6, 0.45, 5.6));
    for (const by of [6.0, 12.0]) {
      const brace = new THREE.Mesh(braceGeo, oliveSteelMat);
      brace.position.y = by;
      tower.add(brace);
    }
    const deck = new THREE.Mesh(this._track(new THREE.BoxGeometry(8.2, 0.6, 8.2)), oliveSteelMat);
    deck.position.y = 16.4;
    const cab = new THREE.Mesh(this._track(new THREE.BoxGeometry(6.4, 3.2, 6.4)), towerGlassMat);
    cab.position.y = 18.2;
    const roof = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.6, 0.55, 7.6)), oliveSteelMat);
    roof.position.y = 20.0;
    const beaconMat = this._track(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    const beacon = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.35, 8, 8)), beaconMat);
    beacon.position.set(3.2, 20.6, 3.2);
    tower.add(deck, cab, roof, beacon);

    // Spinning military radar dish atop watchtower
    const radarPivot = new THREE.Group();
    radarPivot.position.set(0, 21.8, 0);
    const mast = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(0.24, 0.34, 2.4, 8)),
      oliveSteelMat
    );
    const dishMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.45, roughness: 0.4 })
    );
    const dish = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(5.8, 1.45, 0.24)),
      dishMat
    );
    dish.position.y = 0.7;
    const feedHorn = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(0.26, 0.26, 1.4)),
      yellowStripeMat
    );
    feedHorn.position.set(0, 0.7, 0.7);
    radarPivot.add(mast, dish, feedHorn);
    tower.add(radarPivot);
    this.baxterRadar = radarPivot;

    baxterGroup.add(tower);

    // Military Perimeter Fence Rails + "FORT CALDER AIR BASE" North Entrance Arch (x = -540, z = 341)
    const fenceRailMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.55, metalness: 0.45 })
    );
    const fenceSegments = [
      { x: -578, z: 341, w: 54, d: 0.28 },
      { x: -502, z: 341, w: 54, d: 0.28 },
      { x: -540, z: 549, w: 132, d: 0.28 },
      { x: -606, z: 445, w: 0.28, d: 208 },
      { x: -474, z: 392, w: 0.28, d: 102 },
      { x: -474, z: 506, w: 0.28, d: 86 },
    ];
    for (const seg of fenceSegments) {
      for (const ry of [1.1, 2.2, 3.1]) {
        const rail = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(seg.w, 0.14, seg.d)),
          fenceRailMat
        );
        rail.position.set(seg.x, ry, seg.z);
        baxterGroup.add(rail);
      }
    }

    // Entrance Gate Arch at (-540, 341) facing North
    const gatePillarGeo = this._track(new THREE.BoxGeometry(1.1, 7.6, 1.1));
    for (const gx of [-550.5, -529.5]) {
      const gp = new THREE.Mesh(gatePillarGeo, oliveSteelMat);
      gp.position.set(gx, 3.8, 341);
      baxterGroup.add(gp);
    }
    const gateBeam = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(22.4, 1.85, 1.2)),
      oliveSteelMat
    );
    gateBeam.position.set(-540, 7.4, 341);
    baxterGroup.add(gateBeam);

    if (typeof document !== 'undefined') {
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 512;
      signCanvas.height = 96;
      const sctx = signCanvas.getContext('2d');
      if (sctx) {
        sctx.fillStyle = '#263020';
        sctx.fillRect(0, 0, 512, 96);
        sctx.strokeStyle = '#facc15';
        sctx.lineWidth = 6;
        sctx.strokeRect(5, 5, 502, 86);
        sctx.fillStyle = '#facc15';
        sctx.font = '900 34px sans-serif';
        sctx.textAlign = 'center';
        sctx.textBaseline = 'middle';
        sctx.fillText('FORT CALDER AIR BASE', 256, 42);
        sctx.fillStyle = '#e2e8f0';
        sctx.font = '700 16px sans-serif';
        sctx.fillText('RESTRICTED MILITARY COMPOUND • BULWARK & HERON', 256, 74);
        const signTex = this._track(new THREE.CanvasTexture(signCanvas));
        signTex.colorSpace = THREE.SRGBColorSpace;
        const signMat = this._track(new THREE.MeshBasicMaterial({ map: signTex }));
        const signGeo = this._track(new THREE.PlaneGeometry(20.6, 1.65));
        const signFront = new THREE.Mesh(signGeo, signMat);
        signFront.position.set(-540, 7.4, 340.32);
        signFront.rotation.y = Math.PI;
        const signBack = new THREE.Mesh(signGeo, signMat);
        signBack.position.set(-540, 7.4, 341.68);
        baxterGroup.add(signFront, signBack);
      }
    }

    this.group.add(baxterGroup);

    // --- B. KEY SOLMAR ISLAND (0, 525): Tropical Palm Plaza & Glowing Cyan Dock Trim ---
    const kvGroup = new THREE.Group();
    const coralPlazaMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f3e3ce', roughness: 0.78 })
    );
    const dockWoodTex = this._track(createWoodPlankTexture());
    dockWoodTex.repeat.set(6, 2);
    const dockWoodMat = this._track(
      new THREE.MeshStandardMaterial({ map: dockWoodTex, roughness: 0.84 })
    );
    const cyanDockTrimMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#00f0ff', toneMapped: false })
    );
    const poolWaterMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#22d3ee' })
    );

    // Sunlit tropical coral-stone plaza directly south of Key Solmar Resort (0, 525) & north of causeway (z = 560)
    const resortPlaza = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(58, 0.06, 14)),
      coralPlazaMat
    );
    resortPlaza.position.set(0, 0.02, 544);
    resortPlaza.receiveShadow = true;
    kvGroup.add(resortPlaza);

    // Ornamental turquoise circular reflection pool centered in Key Solmar Resort plaza
    const fountainRim = new THREE.Mesh(
      this._track(new THREE.RingGeometry(3.4, 4.4, 24)),
      coralPlazaMat
    );
    fountainRim.rotation.x = -Math.PI / 2;
    fountainRim.position.set(0, 0.07, 544);
    const fountainPool = new THREE.Mesh(
      this._track(new THREE.CircleGeometry(3.45, 24)),
      poolWaterMat
    );
    fountainPool.rotation.x = -Math.PI / 2;
    fountainPool.position.set(0, 0.065, 544);
    const fountainGlowRing = new THREE.Mesh(
      this._track(new THREE.RingGeometry(4.35, 4.65, 24)),
      cyanDockTrimMat
    );
    fountainGlowRing.rotation.x = -Math.PI / 2;
    fountainGlowRing.position.set(0, 0.075, 544);
    kvGroup.add(fountainRim, fountainPool, fountainGlowRing);

    // South Key Solmar Waterfront Promenade & Wooden Boat Dock facing Key Solmar Marlin (0, 645)
    const southWalk = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(14, 0.06, 46)),
      coralPlazaMat
    );
    southWalk.position.set(0, 0.02, 595);
    southWalk.receiveShadow = true;
    kvGroup.add(southWalk);

    const keyDock = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(46, 0.22, 8.5)),
      dockWoodMat
    );
    keyDock.position.set(0, 0.08, 622);
    keyDock.receiveShadow = true;
    kvGroup.add(keyDock);

    // Glowing cyan neon dock trim rails along front & sides of Key Solmar Island waterfront dock
    const dockFrontNeon = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(46.4, 0.16, 0.22)),
      cyanDockTrimMat
    );
    dockFrontNeon.position.set(0, 0.16, 626.3);
    const dockSideGeo = this._track(new THREE.BoxGeometry(0.22, 0.16, 8.6));
    for (const sx of [-23.1, 23.1]) {
      const sideNeon = new THREE.Mesh(dockSideGeo, cyanDockTrimMat);
      sideNeon.position.set(sx, 0.16, 622);
      kvGroup.add(sideNeon);
    }
    kvGroup.add(dockFrontNeon);

    // Low dock bollards with glowing cyan tips
    const bollardGeo = this._track(new THREE.CylinderGeometry(0.24, 0.28, 0.72, 8));
    const bollardCapGeo = this._track(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 8));
    const bollardMat = this._track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 }));
    for (let bx = -20; bx <= 20; bx += 10) {
      const bPost = new THREE.Mesh(bollardGeo, bollardMat);
      bPost.position.set(bx, 0.5, 625.2);
      const bCap = new THREE.Mesh(bollardCapGeo, cyanDockTrimMat);
      bCap.position.set(bx, 0.88, 625.2);
      kvGroup.add(bPost, bCap);
    }

    this.group.add(kvGroup);
  }

  // =========================================================================
  // 6c-2. MT. SOLMAR HIGHLANDS MOUNTAIN REGION, WATERFALL, OBSERVATORY & SKY-ARCH
  // =========================================================================
  _buildMtViceHighlands() {
    const highlandGroup = new THREE.Group();
    const getSwitchbackX = (z) => {
      const t = Math.max(0, Math.min(1, (-775 - z) / 335));
      return -450 + Math.sin(t * Math.PI * 2) * 38;
    };

    // 1. Sculpted 3D Mountain Terrain Mesh (x: -690..-210, z: -1360..-775)
    const terrainGeo = this._track(new THREE.PlaneGeometry(480, 585, 48, 56));
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const wx = -450 + posAttr.getX(i);
      const wz = -1067.5 + posAttr.getZ(i);
      const h = getTerrainHeight(wx, wz);
      posAttr.setY(i, h > 0.002 ? h : -0.05);
    }
    terrainGeo.computeVertexNormals();

    const normAttr = terrainGeo.attributes.normal;
    const colors = new Float32Array(posAttr.count * 3);
    const cSand = new THREE.Color('#e6c896');
    const cGrass = new THREE.Color('#2d8a56');
    const cGrassWarm = new THREE.Color('#44aa69');
    const cCliff = new THREE.Color('#c86b56');
    const cCliffDark = new THREE.Color('#9c4d4f');
    const cAlpine = new THREE.Color('#7f6ca3');
    const cPeak = new THREE.Color('#c2b2e8');
    const cRoadEarth = new THREE.Color('#463a47');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const wx = -450 + posAttr.getX(i);
      const wz = -1067.5 + posAttr.getZ(i);
      const wy = posAttr.getY(i);
      const ny = normAttr.getY(i);

      if (wy < 2.2) {
        const t = Math.max(0, wy / 2.2);
        tmpCol.copy(cSand).lerp(cGrass, t * 0.45);
      } else if (wy < 18) {
        const t = (wy - 2.2) / 15.8;
        tmpCol.copy(cGrass).lerp(cGrassWarm, t * 0.65);
      } else if (wy < 44) {
        const t = (wy - 18) / 26;
        tmpCol.copy(cCliff).lerp(cCliffDark, t * 0.5);
      } else {
        const t = Math.min(1, (wy - 44) / 26);
        tmpCol.copy(cAlpine).lerp(cPeak, t);
      }

      // Steep cliff rock tint regardless of altitude
      if (wy >= 3.0 && ny < 0.86) {
        const cliffFactor = Math.min(1, (0.86 - ny) * 4.5);
        tmpCol.lerp(cCliff, cliffFactor * 0.78);
      }

      // Subtle earth-tone shoulder directly under switchback corridor
      if (wz <= -775 && wz >= -1115) {
        const dRoad = Math.abs(wx - getSwitchbackX(wz));
        if (dRoad < 11) {
          tmpCol.lerp(cRoadEarth, (1 - dRoad / 11) * 0.55);
        }
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const terrainMat = this._track(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.position.set(-450, 0, -1067.5);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    highlandGroup.add(terrainMesh);

    // 2. Winding Mountain Switchback Highway + Neon Roadside Guideposts (InstancedMesh)
    const roadSegs = 84;
    const zStart = -772;
    const zEnd = -1118;
    const halfW = 7.0;
    const roadVerts = [];
    const roadUvs = [];
    const roadIndices = [];
    const shoulderLeftVerts = [];
    const shoulderRightVerts = [];
    const shoulderIndices = [];

    for (let s = 0; s <= roadSegs; s++) {
      const frac = s / roadSegs;
      const z = zStart + (zEnd - zStart) * frac;
      const cx = getSwitchbackX(z);
      const cxPrev = getSwitchbackX(z + 1.5);
      const cxNext = getSwitchbackX(z - 1.5);
      const dx = cxNext - cxPrev;
      const dz = -3.0;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;

      const lx = cx - nx * halfW;
      const lz = z - nz * halfW;
      const rx = cx + nx * halfW;
      const rz = z + nz * halfW;
      const cy = getTerrainHeight(cx, z);
      const ly = Math.max(cy, getTerrainHeight(lx, lz)) + 0.24;
      const ry = Math.max(cy, getTerrainHeight(rx, rz)) + 0.24;

      roadVerts.push(lx, ly, lz, rx, ry, rz);
      roadUvs.push(0, frac * 22, 1, frac * 22);

      // Thin neon edge strips along left (magenta) and right (cyan) curbs
      const slx = cx - nx * (halfW + 0.35);
      const slz = z - nz * (halfW + 0.35);
      const srx = cx + nx * (halfW + 0.35);
      const srz = z + nz * (halfW + 0.35);
      shoulderLeftVerts.push(slx, ly + 0.03, slz, lx, ly + 0.03, lz);
      shoulderRightVerts.push(rx, ry + 0.03, rz, srx, ry + 0.03, srz);

      if (s < roadSegs) {
        const idx = s * 2;
        roadIndices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
        shoulderIndices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
      }
    }

    const roadGeo = this._track(new THREE.BufferGeometry());
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const mountainRoadTex = this._track(createAsphaltTextures());
    mountainRoadTex.wrapS = THREE.RepeatWrapping;
    mountainRoadTex.wrapT = THREE.RepeatWrapping;
    mountainRoadTex.colorSpace = THREE.SRGBColorSpace;
    const mountainRoadMat = this._track(
      new THREE.MeshStandardMaterial({
        map: mountainRoadTex,
        roughness: 0.58,
        metalness: 0.14,
        side: THREE.DoubleSide,
      })
    );
    const roadRibbon = new THREE.Mesh(roadGeo, mountainRoadMat);
    roadRibbon.receiveShadow = true;
    highlandGroup.add(roadRibbon);

    const makeStripMesh = (verts, colorHex) => {
      const g = this._track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.setIndex(shoulderIndices);
      g.computeVertexNormals();
      const m = this._track(
        new THREE.MeshBasicMaterial({ color: colorHex, toneMapped: false, side: THREE.DoubleSide })
      );
      return new THREE.Mesh(g, m);
    };
    highlandGroup.add(makeStripMesh(shoulderLeftVerts, '#ff2a85'));
    highlandGroup.add(makeStripMesh(shoulderRightVerts, '#00f0ff'));

    // Paved Summit Observatory Plaza Apron (cx=-450, cz=-1140, y=46.16)
    const plazaMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#2b243b', roughness: 0.68, metalness: 0.12 })
    );
    const summitPlaza = new THREE.Mesh(this._track(new THREE.CircleGeometry(43, 36)), plazaMat);
    summitPlaza.rotation.x = -Math.PI / 2;
    summitPlaza.position.set(-450, 46.16, -1140);
    summitPlaza.receiveShadow = true;
    highlandGroup.add(summitPlaza);

    const plazaHaloMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const plazaHaloRing = new THREE.Mesh(this._track(new THREE.RingGeometry(41.5, 42.6, 40)), plazaHaloMat);
    plazaHaloRing.rotation.x = -Math.PI / 2;
    plazaHaloRing.position.set(-450, 46.2, -1140);
    highlandGroup.add(plazaHaloRing);

    // Instanced Glowing Magenta/Cyan Roadside Guideposts
    const guideCoords = [];
    for (let z = -784; z >= -1110; z -= 11) {
      const cx = getSwitchbackX(z);
      const dx = getSwitchbackX(z - 1.5) - getSwitchbackX(z + 1.5);
      const len = Math.hypot(dx, -3.0) || 1;
      const nx = 3.0 / len;
      const nz = dx / len;
      guideCoords.push({ x: cx - nx * 7.6, z: z - nz * 7.6, neon: '#ff2a85' });
      guideCoords.push({ x: cx + nx * 7.6, z: z + nz * 7.6, neon: '#00f0ff' });
    }
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2;
      const gx = -450 + Math.cos(ang) * 41.2;
      const gz = -1140 + Math.sin(ang) * 41.2;
      if (gz > -1108 && Math.abs(gx + 450) < 10) continue; // Keep road entry open!
      guideCoords.push({ x: gx, z: gz, neon: k % 2 === 0 ? '#ff2a85' : '#00f0ff' });
    }
    const postGeo = this._track(new THREE.CylinderGeometry(0.11, 0.14, 1.35, 6));
    const postMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.65 })
    );
    const capGeo = this._track(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 8));
    const capMat = this._track(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    const postInst = this._track(new THREE.InstancedMesh(postGeo, postMat, guideCoords.length));
    const capInst = this._track(new THREE.InstancedMesh(capGeo, capMat, guideCoords.length));
    const dummy = new THREE.Object3D();
    const gCol = new THREE.Color();
    guideCoords.forEach((g, idx) => {
      const gy = getTerrainHeight(g.x, g.z);
      dummy.position.set(g.x, gy + 0.68, g.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(g.x, gy + 1.48, g.z);
      dummy.updateMatrix();
      capInst.setMatrixAt(idx, dummy.matrix);
      gCol.set(g.neon);
      capInst.setColorAt(idx, gCol);
    });
    postInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    if (capInst.instanceColor) capInst.instanceColor.needsUpdate = true;
    highlandGroup.add(postInst, capInst);

    // 3. Mt. Solmar Neon Summit Observatory (cx=-450, cz=-1140, y=46)
    const obsGroup = new THREE.Group();
    obsGroup.position.set(-450, 46, -1140);

    const obsCreamMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#fff3e6', roughness: 0.55, metalness: 0.08 })
    );
    const obsPastelMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffe0ec',
        emissive: '#ff2a85',
        emissiveIntensity: 0.14,
        roughness: 0.45,
      })
    );
    const obsDomeMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#c084fc',
        emissiveIntensity: 0.22,
        roughness: 0.28,
        metalness: 0.25,
      })
    );
    const obsCyanMat = this._track(new THREE.MeshBasicMaterial({ color: '#00f0ff', toneMapped: false }));
    const obsPinkMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff2a85', toneMapped: false }));
    const obsMetalMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.72, roughness: 0.25 })
    );

    const plinth = new THREE.Mesh(this._track(new THREE.CylinderGeometry(18.5, 20.5, 1.4, 24)), obsCreamMat);
    plinth.position.y = 0.7;
    plinth.receiveShadow = true;
    const rotunda = new THREE.Mesh(this._track(new THREE.CylinderGeometry(14.2, 15.2, 7.0, 20)), obsPastelMat);
    rotunda.position.y = 4.9;
    rotunda.castShadow = true;

    // Panoramic lookout deck cyan glass railing
    const railRing = new THREE.Mesh(this._track(new THREE.TorusGeometry(19.2, 0.14, 8, 36)), obsCyanMat);
    railRing.rotation.x = Math.PI / 2;
    railRing.position.y = 2.15;
    const glassRailMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const glassRail = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(19.2, 19.2, 1.25, 32, 1, true)),
      glassRailMat
    );
    glassRail.position.y = 1.55;

    // Geodesic white-pastel observatory dome + glowing cyan meridian rings
    const dome = new THREE.Mesh(
      this._track(new THREE.SphereGeometry(12.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      obsDomeMat
    );
    dome.position.y = 8.2;
    dome.castShadow = true;

    const meridianGeo = this._track(new THREE.TorusGeometry(12.42, 0.16, 8, 36));
    for (let m = 0; m < 3; m++) {
      const mRing = new THREE.Mesh(meridianGeo, obsCyanMat);
      mRing.position.y = 8.2;
      mRing.rotation.y = (m / 3) * Math.PI;
      obsGroup.add(mRing);
    }

    // Glowing pink neon "MT. SOLMAR OBSERVATORY" halo ring & marquee sign
    const haloRing = new THREE.Mesh(this._track(new THREE.TorusGeometry(15.2, 0.22, 8, 40)), obsPinkMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 8.1;

    const obsSignTex =
      typeof document !== 'undefined'
        ? this._track(createNeonSignTexture('MT. SOLMAR OBSERVATORY', '#ff2a85', '#160624'))
        : this._track(_createFallbackWhiteTexture());
    const obsSignMat = this._track(
      new THREE.MeshBasicMaterial({ map: obsSignTex, toneMapped: false, side: THREE.DoubleSide })
    );
    const obsSign = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14.0, 3.2)), obsSignMat);
    obsSign.position.set(0, 9.6, 15.6);

    // Sleek skyward telescope barrel protruding from the dome
    const telescopeGroup = new THREE.Group();
    telescopeGroup.position.set(0, 13.8, 2.5);
    telescopeGroup.rotation.x = -0.62;
    const barrel = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.15, 1.48, 12.6, 12)), obsMetalMat);
    barrel.position.y = 4.2;
    const lensRing = new THREE.Mesh(this._track(new THREE.TorusGeometry(1.18, 0.14, 8, 20)), obsCyanMat);
    lensRing.rotation.x = Math.PI / 2;
    lensRing.position.y = 10.5;
    telescopeGroup.add(barrel, lensRing);

    obsGroup.add(plinth, rotunda, railRing, glassRail, dome, haloRing, obsSign, telescopeGroup);
    highlandGroup.add(obsGroup);

    // 4. Animated 3D Crystal Waterfall (x=-275, z=-1060) cascading down east cliff into neon lagoon
    const waterfallTex = this._track(createWaterfallTexture());
    const waterfallMat = this._track(
      new THREE.MeshBasicMaterial({
        map: waterfallTex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      })
    );
    const waterfallGlowMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const wfTop = new THREE.Vector3(-288, getTerrainHeight(-288, -1072) + 2.5, -1072);
    const wfMid = new THREE.Vector3(-272, getTerrainHeight(-272, -1056) + 1.2, -1056);
    const wfBot = new THREE.Vector3(-242, getTerrainHeight(-242, -1030) + 0.4, -1030);

    const addCascadeSheet = (pA, pB, width) => {
      const mid = pA.clone().add(pB).multiplyScalar(0.5);
      const dir = pB.clone().sub(pA);
      const len = dir.length();
      const sheetGeo = this._track(new THREE.PlaneGeometry(width, len + 2.5, 4, 8));
      const sheet = new THREE.Mesh(sheetGeo, waterfallMat);
      sheet.position.copy(mid);
      sheet.lookAt(mid.x + dir.x, mid.y, mid.z + dir.z);
      const tilt = Math.atan2(Math.hypot(dir.x, dir.z), -dir.y);
      sheet.rotateX(Math.PI * 0.5 - tilt);
      const glow = new THREE.Mesh(sheetGeo, waterfallGlowMat);
      glow.position.copy(sheet.position);
      glow.rotation.copy(sheet.rotation);
      glow.scale.set(1.16, 1.02, 1);
      highlandGroup.add(sheet, glow);
    };
    addCascadeSheet(wfTop, wfMid, 12);
    addCascadeSheet(wfMid, wfBot, 15);

    // Sculpted Coral Cliff Boulders flanking the waterfall notch & plunge lagoon
    const rockMat = this._track(new THREE.MeshStandardMaterial({ color: '#9c4d4f', roughness: 0.9 }));
    const rockGeo = this._track(new THREE.DodecahedronGeometry(3.8, 0));
    const cliffRocks = [
      [-295, -1080, 1.4],
      [-282, -1084, 1.1],
      [-296, -1066, 1.2],
      [-264, -1068, 1.3],
      [-280, -1046, 1.25],
      [-252, -1044, 1.15],
    ];
    for (const [rx, rz, rs] of cliffRocks) {
      const rMesh = new THREE.Mesh(rockGeo, rockMat);
      rMesh.position.set(rx, getTerrainHeight(rx, rz) + 1.2, rz);
      rMesh.scale.set(rs, rs * 0.85, rs);
      rMesh.rotation.set(rx * 0.1, rz * 0.1, 0);
      highlandGroup.add(rMesh);
    }

    // Foaming Neon-Lit Mountain Lagoon Pool at plunge base
    const lagoonDisc = new THREE.Mesh(
      this._track(new THREE.CircleGeometry(15, 24)),
      this._track(
        new THREE.MeshBasicMaterial({
          color: '#06b6d4',
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
        })
      )
    );
    lagoonDisc.rotation.x = -Math.PI / 2;
    lagoonDisc.position.set(wfBot.x, wfBot.y + 0.35, wfBot.z);

    const foamRingMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#a5f3fc',
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const foamRing = new THREE.Mesh(this._track(new THREE.RingGeometry(5.5, 13.5, 24)), foamRingMat);
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.set(wfBot.x, wfBot.y + 0.55, wfBot.z);
    highlandGroup.add(lagoonDisc, foamRing);

    this.waterfallEffects.push({ tex: waterfallTex, foamRing, foamRingMat });

    // 5. Fantasy 1986 Neon Canyon Arch spanning the mountain road pass (x=-450, z=-940)
    const archY = getTerrainHeight(-450, -940);
    const archGroup = new THREE.Group();
    archGroup.position.set(-450, archY, -940);

    const canyonStoneMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#b55b4d', roughness: 0.85, metalness: 0.08 })
    );
    const pillarGeo = this._track(new THREE.CylinderGeometry(2.1, 3.1, 12.5, 7));
    for (const side of [-1, 1]) {
      const pMesh = new THREE.Mesh(pillarGeo, canyonStoneMat);
      pMesh.position.set(side * 12.4, 5.6, 0);
      pMesh.castShadow = true;
      archGroup.add(pMesh);
    }
    const rockArchMesh = new THREE.Mesh(
      this._track(new THREE.TorusGeometry(12.4, 1.95, 7, 18, Math.PI)),
      canyonStoneMat
    );
    rockArchMesh.position.set(0, 10.6, 0);
    rockArchMesh.castShadow = true;

    const sunsetArchNeon = new THREE.Mesh(
      this._track(new THREE.TorusGeometry(12.4, 0.24, 8, 28, Math.PI)),
      this._track(new THREE.MeshBasicMaterial({ color: '#ff7b3b', toneMapped: false }))
    );
    sunsetArchNeon.position.set(0, 10.6, 1.85);
    const cyanArchNeon = new THREE.Mesh(
      this._track(new THREE.TorusGeometry(12.4, 0.24, 8, 28, Math.PI)),
      obsCyanMat
    );
    cyanArchNeon.position.set(0, 10.6, -1.85);
    const archKeystone = new THREE.Mesh(this._track(new THREE.OctahedronGeometry(1.55, 0)), obsPinkMat);
    archKeystone.position.set(0, 22.8, 0);
    archGroup.add(rockArchMesh, sunsetArchNeon, cyanArchNeon, archKeystone);
    highlandGroup.add(archGroup);

    // 6. InstancedMesh Cluster of 80 Lush Mountain Pine / Cypress Trees (strictly clear of road!)
    const treePositions = [];
    for (let gx = -660; gx <= -240 && treePositions.length < 80; gx += 26) {
      for (let gz = -1330; gz <= -795 && treePositions.length < 80; gz += 24) {
        const jx = gx + (((gx * 37 + gz * 17) % 13) - 6);
        const jz = gz + (((gx * 23 + gz * 41) % 13) - 6);
        if (Math.abs(jx - getSwitchbackX(jz)) < 13.0) continue;
        if (Math.hypot(jx + 450, jz + 1140) < 56) continue;
        if (Math.hypot(jx + 275, jz + 1060) < 28) continue;
        if (Math.hypot(jx + 242, jz + 1030) < 24) continue;
        const ty = getTerrainHeight(jx, jz);
        if (ty < 3.5 || ty > 58) continue;
        treePositions.push({ x: jx, y: ty, z: jz });
      }
    }

    if (treePositions.length > 0) {
      const pineTrunkGeo = this._track(new THREE.CylinderGeometry(0.24, 0.42, 3.6, 6));
      const pineTrunkMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#5c3d2e', roughness: 0.9 })
      );

      // Merge 3 stacked pine foliage cones into 1 draw call
      const tierDefs = [
        { r: 2.35, h: 3.4, y: 4.1 },
        { r: 1.85, h: 3.0, y: 5.9 },
        { r: 1.25, h: 2.5, y: 7.5 },
      ];
      const fVerts = [];
      const fNorms = [];
      for (const td of tierDefs) {
        const cGeo = new THREE.ConeGeometry(td.r, td.h, 7);
        const nonIdx = cGeo.toNonIndexed();
        nonIdx.computeVertexNormals();
        const cp = nonIdx.attributes.position;
        const cn = nonIdx.attributes.normal;
        for (let vi = 0; vi < cp.count; vi++) {
          fVerts.push(cp.getX(vi), cp.getY(vi) + td.y, cp.getZ(vi));
          fNorms.push(cn.getX(vi), cn.getY(vi), cn.getZ(vi));
        }
        cGeo.dispose();
        nonIdx.dispose();
      }
      const pineFoliageGeo = this._track(new THREE.BufferGeometry());
      pineFoliageGeo.setAttribute('position', new THREE.Float32BufferAttribute(fVerts, 3));
      pineFoliageGeo.setAttribute('normal', new THREE.Float32BufferAttribute(fNorms, 3));
      const pineFoliageMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78 })
      );

      const pineTrunks = this._track(
        new THREE.InstancedMesh(pineTrunkGeo, pineTrunkMat, treePositions.length)
      );
      const pineFoliage = this._track(
        new THREE.InstancedMesh(pineFoliageGeo, pineFoliageMat, treePositions.length)
      );
      pineFoliage.castShadow = true;
      const tCol = new THREE.Color();
      const pinePalette = ['#1e6f4b', '#268557', '#1a5c44', '#2e9461'];

      treePositions.forEach((tp, idx) => {
        const sc = 0.85 + ((idx * 17) % 35) / 100;
        dummy.position.set(tp.x, tp.y + 1.7 * sc, tp.z);
        dummy.rotation.set(0, (idx * 1.1) % (Math.PI * 2), 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        pineTrunks.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(tp.x, tp.y, tp.z);
        dummy.updateMatrix();
        pineFoliage.setMatrixAt(idx, dummy.matrix);
        tCol.set(pinePalette[idx % pinePalette.length]);
        pineFoliage.setColorAt(idx, tCol);
      });
      pineTrunks.instanceMatrix.needsUpdate = true;
      pineFoliage.instanceMatrix.needsUpdate = true;
      if (pineFoliage.instanceColor) pineFoliage.instanceColor.needsUpdate = true;
      highlandGroup.add(pineTrunks, pineFoliage);
    }

    this.group.add(highlandGroup);
  }

  // =========================================================================
  // 6d. OCEAN DRIVE SIDEWALK CAFES, THE OPERATOR PAYPHONES & SOARING 1986 747 JET
  // =========================================================================
  _buildStreetLifeAndAirliner() {
    // 1. Ocean Drive Art Deco Sidewalk Cafe Tables & Pastel Parasols on wide western sidewalk (x = 279.5)
    const cafeCoords = [
      [279.5, -172], [279.5, -162], [279.5, -148], [279.5, -138],
      [279.5, -62], [279.5, -52], [279.5, -38], [279.5, -28],
      [279.5, 34], [279.5, 44], [279.5, 76], [279.5, 86],
      [279.5, 118], [279.5, 128], [279.5, 178], [279.5, 192],
    ].filter(([cx, cz]) => {
      if (!isPointOnLand(cx, cz, 1.5)) return false;
      if (!this._isClearOfStructures(cx, cz, 2.0)) return false;
      if (Math.hypot(cx - 288, cz - 148) < 8.0) return false;
      if (Math.hypot(cx - 278, cz - 128) < 4.5) return false;
      if (Math.hypot(cx - 278, cz - 186) < 4.5) return false;
      if (Math.hypot(cx - 280.5, cz - 178) < 3.5) return false;
      return true;
    });
    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();
    if (cafeCoords.length > 0) {
      const tableGeo = this._track(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 10));
      const tableMat = this._track(new THREE.MeshStandardMaterial({ color: '#fdf8f3', roughness: 0.5 }));
      const umbrellaGeo = this._track(new THREE.ConeGeometry(1.45, 0.62, 8));
      const umbrellaMat = this._track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 }));
      const poleGeo = this._track(new THREE.CylinderGeometry(0.045, 0.055, 2.3, 6));
      const poleMat = this._track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.6, roughness: 0.35 }));

      const tableInst = this._track(new THREE.InstancedMesh(tableGeo, tableMat, cafeCoords.length));
      const umbrellaInst = this._track(new THREE.InstancedMesh(umbrellaGeo, umbrellaMat, cafeCoords.length));
      const poleInst = this._track(new THREE.InstancedMesh(poleGeo, poleMat, cafeCoords.length));
      const parasolColors = ['#ff5fa2', '#00e5ff', '#facc15', '#52e685', '#ff9f43', '#c084fc'];

      for (let i = 0; i < cafeCoords.length; i++) {
        const [cx, cz] = cafeCoords[i];
        dummy.position.set(cx, 0.88, cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tableInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(cx, 1.15, cz);
        dummy.updateMatrix();
        poleInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(cx, 2.42, cz);
        dummy.rotation.set(0, i * 0.5, 0);
        dummy.updateMatrix();
        umbrellaInst.setMatrixAt(i, dummy.matrix);
        tmpCol.set(parasolColors[i % parasolColors.length]);
        umbrellaInst.setColorAt(i, tmpCol);
      }
      tableInst.instanceMatrix.needsUpdate = true;
      poleInst.instanceMatrix.needsUpdate = true;
      umbrellaInst.instanceMatrix.needsUpdate = true;
      if (umbrellaInst.instanceColor) umbrellaInst.instanceColor.needsUpdate = true;
      this.group.add(tableInst, poleInst, umbrellaInst);
    }

    // 2. Iconic Ringing 1986 "THE OPERATOR" Payphone Booths (Assassination Contracts across 3.2km Solmar!)
    const payphoneDefs = [
      { id: 'wash-payphone', name: 'Flamingo Row Payphone', x: 284, z: 62 },
      { id: 'havana-payphone', name: 'Tamarind Heights Payphone', x: -322, z: 96 },
      { id: 'paradise-payphone', name: 'Paradise Casino Payphone', x: 936, z: 20 },
      { id: 'northbay-payphone', name: 'North Bay Resort Payphone', x: 292, z: -1025 },
    ];
    const boothFrameMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.3 })
    );
    const boothGlassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.34,
        roughness: 0.15,
        metalness: 0.4,
      })
    );
    const cyanGlowMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#00f0ff', toneMapped: false })
    );
    const ringGeo = this._track(new THREE.RingGeometry(1.25, 1.65, 24));
    ringGeo.rotateX(-Math.PI / 2);

    this.payphoneBooths = [];
    for (const def of payphoneDefs) {
      const booth = new THREE.Group();
      booth.position.set(def.x, 0, def.z);

      const base = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.35, 0.16, 1.35)), boothFrameMat);
      base.position.y = 0.08;
      const roof = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.45, 0.32, 1.45)), boothFrameMat);
      roof.position.y = 2.66;
      const neonBand = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.5, 0.18, 1.5)), cyanGlowMat);
      neonBand.position.y = 2.68;

      const pillarGeo = this._track(new THREE.BoxGeometry(0.1, 2.5, 0.1));
      for (const [px, pz] of [[-0.58, -0.58], [0.58, -0.58], [-0.58, 0.58], [0.58, 0.58]]) {
        const p = new THREE.Mesh(pillarGeo, boothFrameMat);
        p.position.set(px, 1.32, pz);
        booth.add(p);
      }
      const glassBack = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.12, 2.25, 0.06)), boothGlassMat);
      glassBack.position.set(0, 1.32, -0.56);
      const glassLeft = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.06, 2.25, 1.12)), boothGlassMat);
      glassLeft.position.set(-0.56, 1.32, 0);
      const glassRight = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.06, 2.25, 1.12)), boothGlassMat);
      glassRight.position.set(0.56, 1.32, 0);

      // Inside silver payphone console + ringing receiver
      const phoneBox = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.42, 0.65, 0.24)), boothFrameMat);
      phoneBox.position.set(0, 1.42, -0.4);
      const handset = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.12, 0.34, 0.12)), cyanGlowMat);
      handset.position.set(-0.22, 1.45, -0.34);

      const beaconRingMat = this._track(
        new THREE.MeshBasicMaterial({
          color: '#00f0ff',
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const beaconRing = new THREE.Mesh(ringGeo, beaconRingMat);
      beaconRing.position.y = 0.06;

      booth.add(base, roof, neonBand, glassBack, glassLeft, glassRight, phoneBox, handset, beaconRing);
      this.group.add(booth);
      this.payphoneBooths.push({
        ...def,
        group: booth,
        handset,
        beaconRing,
        beaconRingMat,
      });
    }

    // 3. Soaring 1986 Commercial 747 Jet Airliner circling high above Solmar (y = 94m, 0 PointLights)
    const plane = new THREE.Group();
    const whiteJetMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.25 }));
    const coralStripeMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff5fa2', toneMapped: false }));
    const cyanTailMat = this._track(new THREE.MeshBasicMaterial({ color: '#00f0ff', toneMapped: false }));
    const darkEngMat = this._track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.6 }));

    const fuselage = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.55, 1.4, 24, 12)), whiteJetMat);
    fuselage.rotation.x = Math.PI / 2;
    const nose = new THREE.Mesh(this._track(new THREE.SphereGeometry(1.55, 10, 8)), whiteJetMat);
    nose.position.z = 12;
    nose.scale.set(1, 0.92, 1.85);
    const hump = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.1, 1.2, 7.2)), whiteJetMat);
    hump.position.set(0, 1.15, 6.5);
    const stripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.18, 0.35, 22)), coralStripeMat);
    stripe.position.set(0, 0.15, 0);

    // Swept main wings
    const wingGeo = this._track(new THREE.BoxGeometry(12.5, 0.32, 4.4));
    const wingL = new THREE.Mesh(wingGeo, whiteJetMat);
    wingL.position.set(-6.2, -0.3, -0.8);
    wingL.rotation.y = 0.38;
    const wingR = new THREE.Mesh(wingGeo, whiteJetMat);
    wingR.position.set(6.2, -0.3, -0.8);
    wingR.rotation.y = -0.38;

    // Tail fin + horizontal stabilizers
    const tailFin = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.32, 5.4, 4.6)), cyanTailMat);
    tailFin.position.set(0, 2.9, -10.5);
    tailFin.rotation.x = -0.25;
    const tailWing = new THREE.Mesh(this._track(new THREE.BoxGeometry(9.6, 0.24, 2.4)), whiteJetMat);
    tailWing.position.set(0, 0.4, -10.6);

    // Twin underwing turbofans
    const engGeo = this._track(new THREE.CylinderGeometry(0.68, 0.62, 2.8, 8));
    engGeo.rotateX(Math.PI / 2);
    for (const ex of [-4.6, 4.6]) {
      const eng = new THREE.Mesh(engGeo, darkEngMat);
      eng.position.set(ex, -1.05, 0.4);
      plane.add(eng);
    }

    // Soft glowing twin jet contrails trailing behind
    const contrailMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ffe4e6',
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const contrailGeo = this._track(new THREE.PlaneGeometry(1.1, 46));
    contrailGeo.rotateX(-Math.PI / 2);
    for (const ex of [-4.6, 4.6]) {
      const trail = new THREE.Mesh(contrailGeo, contrailMat);
      trail.position.set(ex, -0.9, -24);
      plane.add(trail);
    }

    // Blinking red/green navigation strobes
    const redStrobeMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff2a4d', toneMapped: false }));
    const greenStrobeMat = this._track(new THREE.MeshBasicMaterial({ color: '#4ade80', toneMapped: false }));
    const strobeGeo = this._track(new THREE.SphereGeometry(0.45, 6, 6));
    const strobeL = new THREE.Mesh(strobeGeo, redStrobeMat);
    strobeL.position.set(-11.8, -0.2, -3.2);
    const strobeR = new THREE.Mesh(strobeGeo, greenStrobeMat);
    strobeR.position.set(11.8, -0.2, -3.2);

    plane.add(fuselage, nose, hump, stripe, wingL, wingR, tailFin, tailWing, strobeL, strobeR);
    plane.position.set(0, 94, -520);
    this.group.add(plane);
    this.flyingAirliner = {
      group: plane,
      strobeL,
      strobeR,
      radiusX: 540,
      radiusZ: 460,
      altitude: 94,
    };

    // 4. 12 Destructible Explosive Red Fuel Barrels (Shoot or Ram for Chain-Reaction Blasts!)
    const barrelDefs = [
      { id: 'barrel-ov-1', x: 266, z: 112 },
      { id: 'barrel-ov-2', x: 268.2, z: 113.5 },
      { id: 'barrel-malibu-1', x: 262, z: -116 },
      { id: 'barrel-malibu-2', x: 264.2, z: -117.6 },
      { id: 'barrel-baxter-1', x: -522, z: 392 },
      { id: 'barrel-baxter-2', x: -520, z: 394 },
      { id: 'barrel-baxter-3', x: -558, z: 432 },
      { id: 'barrel-docks-1', x: -242, z: 226 },
      { id: 'barrel-docks-2', x: -240, z: 228 },
      { id: 'barrel-prawn-1', x: -22, z: -252 },
      { id: 'barrel-haiti-1', x: -314, z: -138 },
      { id: 'barrel-beach-1', x: 326, z: 214 },
      // 6 NEW Expansion Island Explosive Fuel Barrels (West Industrial & South Solmar Keys)
      { id: 'barrel-ind-1', x: -1050, z: -195 },
      { id: 'barrel-ind-2', x: -1048, z: -197 },
      { id: 'barrel-ind-3', x: -1050, z: 330 },
      { id: 'barrel-sk-1', x: -120, z: 1090 },
      { id: 'barrel-sk-2', x: -118, z: 1092 },
      { id: 'barrel-par-1', x: 895, z: 295 },
    ];
    const barrelBodyGeo = this._track(new THREE.CylinderGeometry(0.46, 0.46, 1.28, 10));
    const barrelBandGeo = this._track(new THREE.CylinderGeometry(0.485, 0.485, 0.24, 10));
    const barrelRedMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42, metalness: 0.35 })
    );
    const barrelWarnMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false })
    );
    this.explosiveBarrels = [];
    for (const bd of barrelDefs) {
      const bg = new THREE.Group();
      bg.position.set(bd.x, 0, bd.z);
      const cyl = new THREE.Mesh(barrelBodyGeo, barrelRedMat);
      cyl.position.y = 0.64;
      const band = new THREE.Mesh(barrelBandGeo, barrelWarnMat);
      band.position.y = 0.68;
      bg.add(cyl, band);
      this.group.add(bg);
      this.explosiveBarrels.push({
        id: bd.id,
        x: bd.x,
        z: bd.z,
        alive: true,
        respawnTimer: 0,
        group: bg,
      });
    }

    // 5. 5 Iconic 1986 Snack / Pizza Heal Kiosks ("Well Stacked Pizza Co." & Beach Snack Bars across 3.2km!)
    const kioskDefs = [
      { id: 'kiosk-ocean', name: 'Palmetto Beach Snack Bar', x: 278, z: 128 },
      { id: 'kiosk-havana', name: 'Well Stacked Pizza Co.', x: -304, z: 152 },
      { id: 'kiosk-starfish', name: 'Orchid Espresso Stand', x: 28, z: 72 },
      { id: 'kiosk-paradise', name: 'Paradise Beach Tiki Bar', x: 1095, z: 20 },
      { id: 'kiosk-northbay', name: 'North Bay Espresso Bar', x: -286, z: -1028 },
    ];
    const kioskWallMat = this._track(new THREE.MeshStandardMaterial({ color: '#fff7ed', roughness: 0.62 }));
    const kioskRoofMat = this._track(new THREE.MeshStandardMaterial({ color: '#ff2a85', roughness: 0.45 }));
    const healGreenMat = this._track(new THREE.MeshBasicMaterial({ color: '#4ade80', toneMapped: false }));
    const kioskRingGeo = this._track(new THREE.RingGeometry(1.4, 1.78, 22));
    kioskRingGeo.rotateX(-Math.PI / 2);

    this.healKiosks = [];
    for (const kd of kioskDefs) {
      const kg = new THREE.Group();
      kg.position.set(kd.x, 0, kd.z);
      const counter = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.6, 1.15, 1.6)), kioskWallMat);
      counter.position.y = 0.58;
      const awning = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.0, 0.34, 2.1)), kioskRoofMat);
      awning.position.y = 2.45;
      const postG = this._track(new THREE.BoxGeometry(0.12, 2.4, 0.12));
      for (const [px, pz] of [[-1.2, -0.7], [1.2, -0.7], [-1.2, 0.7], [1.2, 0.7]]) {
        const post = new THREE.Mesh(postG, kioskWallMat);
        post.position.set(px, 1.2, pz);
        kg.add(post);
      }
      // Spinning glowing green health cross floating above the snack stand
      const crossPivot = new THREE.Group();
      crossPivot.position.set(0, 3.15, 0);
      const cV = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 0.78, 0.18)), healGreenMat);
      const cH = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.78, 0.24, 0.18)), healGreenMat);
      crossPivot.add(cV, cH);

      const hRingMat = this._track(
        new THREE.MeshBasicMaterial({
          color: '#4ade80',
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const hRing = new THREE.Mesh(kioskRingGeo, hRingMat);
      hRing.position.set(0, 0.06, 1.55);

      kg.add(counter, awning, crossPivot, hRing);
      this.group.add(kg);
      this.healKiosks.push({
        ...kd,
        interactX: kd.x,
        interactZ: kd.z + 1.55,
        group: kg,
        crossPivot,
        hRing,
      });
    }
  }

  getPayphoneBooths() {
    return this.payphoneBooths.map((p) => ({
      id: p.id,
      name: p.name,
      x: p.x,
      z: p.z,
    }));
  }

  getHealKiosks() {
    return this.healKiosks.map((k) => ({
      id: k.id,
      name: k.name,
      x: k.interactX,
      z: k.interactZ,
    }));
  }

  _buildAmmuNationStores() {
    // 3 verified on-land, non-road, non-building sidewalk weapon storefronts (ZERO PointLights)
    const shopDefs = [
      { id: 'ammu-ocean', name: 'Palmetto Beach Gulf Outfitters', x: 278, z: 186, rotY: Math.PI / 2 },
      { id: 'ammu-downtown', name: 'Downtown Gulf Outfitters', x: -214, z: -195, rotY: Math.PI / 2 },
      { id: 'ammu-vicepoint', name: 'Lantern Point Gulf Outfitters', x: 284, z: -345, rotY: Math.PI / 2 },
    ];

    const darkSteelMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.65 })
    );
    const awningRedMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.48, metalness: 0.12 })
    );
    const goldEmissiveMat = this._track(new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false }));
    const redEmissiveMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff2a4d', toneMapped: false }));
    const signTex =
      typeof document !== 'undefined'
        ? this._track(createNeonSignTexture('GULF OUTFITTERS', '#ff2a4d', '#1c060c'))
        : this._track(_createFallbackWhiteTexture());
    const signMat = this._track(
      new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false, side: THREE.DoubleSide })
    );

    const counterGeo = this._track(new THREE.BoxGeometry(2.8, 1.12, 1.45));
    const pillarGeo = this._track(new THREE.BoxGeometry(0.14, 2.65, 0.14));
    const awningGeo = this._track(new THREE.BoxGeometry(3.25, 0.34, 2.15));
    const goldTrimGeo = this._track(new THREE.BoxGeometry(3.32, 0.12, 2.22));
    const signGeo = this._track(new THREE.PlaneGeometry(2.85, 0.72));
    const emblemBarGeo = this._track(new THREE.BoxGeometry(0.74, 0.18, 0.18));
    const emblemCoreGeo = this._track(new THREE.OctahedronGeometry(0.22, 0));
    const outerRingGeo = this._track(new THREE.RingGeometry(1.45, 1.82, 28));
    outerRingGeo.rotateX(-Math.PI / 2);
    const innerRingGeo = this._track(new THREE.RingGeometry(0.95, 1.22, 24));
    innerRingGeo.rotateX(-Math.PI / 2);

    this.ammuNationShops = [];
    this.casinoLandmarks = [];
    this.waterfallEffects = [];
    for (let idx = 0; idx < shopDefs.length; idx++) {
      const def = shopDefs[idx];
      if (!isPointOnLand(def.x, def.z, 1.5)) continue;
      if (isOnAnyRoad(def.x, def.z, 2.5) || overlapsAnyBuilding(def.x, def.z, 1.5)) continue;

      const root = new THREE.Group();
      root.position.set(def.x, 0, def.z);
      root.rotation.y = def.rotY;

      // Kiosk counter recessed slightly behind the sidewalk entry ring (at local -Z)
      const kioskGroup = new THREE.Group();
      kioskGroup.position.set(0, 0, -1.25);

      const counter = new THREE.Mesh(counterGeo, darkSteelMat);
      counter.position.y = 0.56;
      const awning = new THREE.Mesh(awningGeo, awningRedMat);
      awning.position.y = 2.68;
      const goldTrim = new THREE.Mesh(goldTrimGeo, goldEmissiveMat);
      goldTrim.position.y = 2.86;
      const redTrim = new THREE.Mesh(goldTrimGeo, redEmissiveMat);
      redTrim.position.y = 2.48;

      for (const [px, pz] of [[-1.32, -0.68], [1.32, -0.68], [-1.32, 0.68], [1.32, 0.68]]) {
        const post = new THREE.Mesh(pillarGeo, darkSteelMat);
        post.position.set(px, 1.325, pz);
        kioskGroup.add(post);
      }

      const frontSign = new THREE.Mesh(signGeo, signMat);
      frontSign.position.set(0, 2.68, 1.12);
      const backSign = new THREE.Mesh(signGeo, signMat);
      backSign.position.set(0, 2.68, -1.12);
      backSign.rotation.y = Math.PI;

      // Spinning gold weapon crosshair/emblem floating above the awning
      const emblemPivot = new THREE.Group();
      emblemPivot.position.set(0, 3.55, 0);
      const barH = new THREE.Mesh(emblemBarGeo, goldEmissiveMat);
      const barV = new THREE.Mesh(emblemBarGeo, goldEmissiveMat);
      barV.rotation.z = Math.PI / 2;
      const core = new THREE.Mesh(emblemCoreGeo, redEmissiveMat);
      emblemPivot.add(barH, barV, core);

      kioskGroup.add(counter, awning, goldTrim, redTrim, frontSign, backSign, emblemPivot);

      // Pulsing green & gold entry ring centered right at (def.x, def.z)
      const greenRingMat = this._track(
        new THREE.MeshBasicMaterial({
          color: '#4ade80',
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const goldRingMat = this._track(
        new THREE.MeshBasicMaterial({
          color: '#facc15',
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const outerRing = new THREE.Mesh(outerRingGeo, greenRingMat);
      outerRing.position.set(0, 0.06, 0);
      const innerRing = new THREE.Mesh(innerRingGeo, goldRingMat);
      innerRing.position.set(0, 0.07, 0);

      root.add(kioskGroup, outerRing, innerRing);
      this.group.add(root);

      this.ammuNationShops.push({
        id: def.id,
        name: def.name,
        x: def.x,
        z: def.z,
        phase: idx * 1.4,
        group: root,
        emblemPivot,
        outerRing,
        innerRing,
        greenRingMat,
        goldRingMat,
      });
    }
  }

  getAmmuNationShops() {
    return this.ammuNationShops.map((s) => ({
      id: s.id,
      name: s.name,
      x: s.x,
      z: s.z,
    }));
  }

  hitExplosiveBarrelByRay(origin, dir, maxDist = 70) {
    let best = null;
    let bestT = maxDist;
    for (let i = 0; i < this.explosiveBarrels.length; i++) {
      const b = this.explosiveBarrels[i];
      if (!b.alive) continue;
      const vx = b.x - origin.x;
      const vy = 0.65 - origin.y;
      const vz = b.z - origin.z;
      const proj = vx * dir.x + vy * dir.y + vz * dir.z;
      if (proj < 0.3 || proj > bestT) continue;
      const dx = origin.x + dir.x * proj - b.x;
      const dy = origin.y + dir.y * proj - 0.65;
      const dz = origin.z + dir.z * proj - b.z;
      if (dx * dx + dz * dz <= 0.85 * 0.85 && Math.abs(dy) <= 0.9) {
        bestT = proj;
        best = b;
      }
    }
    if (!best) return null;
    best.alive = false;
    best.respawnTimer = 30;
    best.group.visible = false;
    return { id: best.id, x: best.x, z: best.z };
  }

  hitExplosiveBarrelByCircle(x, z, radius = 2.2) {
    const exploded = [];
    for (let i = 0; i < this.explosiveBarrels.length; i++) {
      const b = this.explosiveBarrels[i];
      if (!b.alive) continue;
      const dx = b.x - x;
      const dz = b.z - z;
      if (dx * dx + dz * dz <= (radius + 0.55) * (radius + 0.55)) {
        b.alive = false;
        b.respawnTimer = 30;
        b.group.visible = false;
        exploded.push({ id: b.id, x: b.x, z: b.z });
      }
    }
    return exploded;
  }

  // =========================================================================
  // 7. CLASSIC SOLMAR QUICK COAT DRIVE-THROUGH GARAGE (60, 58)
  // =========================================================================
  _buildPayNSprayGarage() {
    const g = new THREE.Group();
    g.position.set(PAY_N_SPRAY.x, 0, PAY_N_SPRAY.z);

    const creamMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8efe2', roughness: 0.65 }));
    const coralMat = this._track(new THREE.MeshStandardMaterial({ color: '#ff6b7a', roughness: 0.5 }));
    const cyanMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00f0ff', emissiveIntensity: 1.7 })
    );
    const warmLightMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffb347', emissiveIntensity: 2.0 })
    );

    // 4 Open Drive-Through Pillars (easy drive-in from Washington Ave on +X, open N/S too!)
    const postGeo = this._track(new THREE.BoxGeometry(0.55, 5.2, 0.55));
    for (const [px, pz] of [[-4.4, -3.6], [4.4, -3.6], [-4.4, 3.6], [4.4, 3.6]]) {
      const p = new THREE.Mesh(postGeo, creamMat);
      p.position.set(px, 2.6, pz);
      p.castShadow = true;
      g.add(p);
    }

    // Striped Cream / Coral / Cyan Canopy Roof
    const roof = new THREE.Mesh(this._track(new THREE.BoxGeometry(9.8, 0.72, 8.2)), creamMat);
    roof.position.y = 5.35;
    roof.castShadow = true;
    const coralBand = new THREE.Mesh(this._track(new THREE.BoxGeometry(10.0, 0.32, 8.4)), coralMat);
    coralBand.position.y = 5.08;
    const cyanBand = new THREE.Mesh(this._track(new THREE.BoxGeometry(10.05, 0.2, 8.45)), cyanMat);
    cyanBand.position.y = 5.82;
    g.add(roof, coralBand, cyanBand);

    // Warm overhead garage interior fluorescent light strips
    for (const lz of [-1.8, 1.8]) {
      const tube = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.2, 0.14, 0.35)), warmLightMat);
      tube.position.set(0, 4.92, lz);
      g.add(tube);
    }

    // Glowing QUICK COAT Neon Marquee facing East onto Washington Ave (+X) & North/South
    const signTex = this._track(createNeonSignTexture("QUICK COAT", '#00f0ff', '#160c2b'));
    const signMat = this._track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.55,
        side: THREE.DoubleSide,
      })
    );
    const signEast = new THREE.Mesh(this._track(new THREE.PlaneGeometry(7.8, 1.95)), signMat);
    signEast.rotation.y = Math.PI / 2;
    signEast.position.set(4.95, 6.9, 0);
    const signNorth = new THREE.Mesh(this._track(new THREE.PlaneGeometry(8.2, 1.95)), signMat);
    signNorth.position.set(0, 6.9, 4.15);
    g.add(signEast, signNorth);

    // Pulsing Cyan Spray Zone Ground Ring
    const ring = new THREE.Mesh(
      this._track(new THREE.RingGeometry(2.6, 3.25, 28)),
      this._track(
        new THREE.MeshBasicMaterial({
          color: '#00f0ff',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.82,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    this.payNSprayRing = ring;
    g.add(ring);

    this.group.add(g);
  }

  // =========================================================================
  // 7B. 10 DETAILED 1986 SOLMAR PETROL & METAN-GAZ STATIONS (ZERO PointLights!)
  // =========================================================================
  _buildGasStations() {
    if (!Array.isArray(GAS_STATIONS) || GAS_STATIONS.length === 0) return;

    const concreteMat = this._track(new THREE.MeshStandardMaterial({ color: '#bfc7d1', roughness: 0.85 }));
    const curbMat = this._track(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.78 }));
    const canopyMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }));
    const steelMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.72 })
    );
    const tealNeonMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#14b8a6', emissive: '#14b8a6', emissiveIntensity: 1.5 })
    );
    const pinkNeonMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ff2a85', emissive: '#ff2a85', emissiveIntensity: 1.55 })
    );
    const amberNeonMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1.5 })
    );
    const kioskWallMat = this._track(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.6 }));
    const kioskGlassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#fbbf24',
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
    );
    const hoseMat = this._track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.75 }));
    const screenMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#bbf7d0',
        emissive: '#22c55e',
        emissiveIntensity: 1.35,
        roughness: 0.2,
      })
    );
    const pumpBodyMats = [
      this._track(new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 })), // 95 BENZIN
      this._track(new THREE.MeshStandardMaterial({ color: '#06b6d4', roughness: 0.4 })), // METAN GAZ
      this._track(new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.4 })), // DIZEL
    ];
    const pumpCapMats = [
      this._track(new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1.2 })),
      this._track(new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.2 })),
      this._track(new THREE.MeshStandardMaterial({ color: '#86efac', emissive: '#22c55e', emissiveIntensity: 1.2 })),
    ];

    const signTex = this._track(createNeonSignTexture('SOLMAR PETROL & GAZ', '#00f0ff', '#110a24'));
    const signMat = this._track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.45,
        side: THREE.DoubleSide,
      })
    );

    const slabGeo = this._track(new THREE.BoxGeometry(12.8, 0.06, 9.2));
    const canopyGeo = this._track(new THREE.BoxGeometry(11.0, 0.48, 7.0));
    const tealTrimGeo = this._track(new THREE.BoxGeometry(11.16, 0.16, 7.16));
    const pinkTrimGeo = this._track(new THREE.BoxGeometry(11.2, 0.1, 7.2));
    const amberTrimGeo = this._track(new THREE.BoxGeometry(11.22, 0.08, 7.22));
    const pillarGeo = this._track(new THREE.BoxGeometry(0.34, 6.0, 0.34));
    const signGeo = this._track(new THREE.PlaneGeometry(7.2, 0.85));
    const islandGeo = this._track(new THREE.BoxGeometry(1.35, 0.22, 4.8));
    const pumpGeo = this._track(new THREE.BoxGeometry(0.68, 1.55, 0.56));
    const pumpTopGeo = this._track(new THREE.BoxGeometry(0.74, 0.24, 0.62));
    const screenGeo = this._track(new THREE.BoxGeometry(0.46, 0.32, 0.6));
    const hoseGeo = this._track(new THREE.TorusGeometry(0.24, 0.035, 6, 12, Math.PI * 1.15));
    const bollardGeo = this._track(new THREE.CylinderGeometry(0.11, 0.12, 0.85, 8));
    const kioskGeo = this._track(new THREE.BoxGeometry(3.2, 2.55, 2.0));
    const kioskRoofGeo = this._track(new THREE.BoxGeometry(3.6, 0.24, 2.4));
    const kioskWinGeo = this._track(new THREE.BoxGeometry(2.4, 1.1, 0.1));
    const ringGeo = this._track(new THREE.RingGeometry(2.35, 2.95, 28));
    ringGeo.rotateX(-Math.PI / 2);

    this.gasStationRings = [];

    GAS_STATIONS.forEach((gs, idx) => {
      const g = new THREE.Group();
      g.position.set(gs.x, 0, gs.z);
      g.rotation.y = gs.yaw || 0;

      // Concrete forecourt slab (y = 0.03 -> top at 0.06)
      const slab = new THREE.Mesh(slabGeo, concreteMat);
      slab.position.y = 0.03;
      slab.receiveShadow = true;
      g.add(slab);

      // 4 steel pillars supporting 11m x 7m retro illuminated canopy (high 6.2m clearance for clear 3rd-person camera!)
      for (const [px, pz] of [[-4.5, -2.6], [4.5, -2.6], [-4.5, 2.6], [4.5, 2.6]]) {
        const pillar = new THREE.Mesh(pillarGeo, steelMat);
        pillar.position.set(px, 3.0, pz);
        pillar.castShadow = true;
        g.add(pillar);
      }

      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.position.y = 6.2;
      canopy.castShadow = true;
      const tealTrim = new THREE.Mesh(tealTrimGeo, tealNeonMat);
      tealTrim.position.y = 6.02;
      const pinkTrim = new THREE.Mesh(pinkTrimGeo, pinkNeonMat);
      pinkTrim.position.y = 6.4;
      const amberTrim = new THREE.Mesh(amberTrimGeo, amberNeonMat);
      amberTrim.position.y = 6.5;
      g.add(canopy, tealTrim, pinkTrim, amberTrim);

      // Glowing "SOLMAR PETROL & GAZ" sign strip on front & back fascia
      const signFront = new THREE.Mesh(signGeo, signMat);
      signFront.position.set(0, 6.22, 3.64);
      const signBack = new THREE.Mesh(signGeo, signMat);
      signBack.rotation.y = Math.PI;
      signBack.position.set(0, 6.22, -3.64);
      g.add(signFront, signBack);

      // 2 fuel pump islands with retro 95 BENZIN, METAN GAZ & DIZEL dispensers + digital price faces
      const islandXs = [-2.35, 2.35];
      islandXs.forEach((ix, islandIdx) => {
        const island = new THREE.Mesh(islandGeo, curbMat);
        island.position.set(ix, 0.14, 0);
        island.receiveShadow = true;
        g.add(island);

        for (const bz of [-2.15, 2.15]) {
          const bollard = new THREE.Mesh(bollardGeo, amberNeonMat);
          bollard.position.set(ix, 0.48, bz);
          g.add(bollard);
        }

        const dispenserZs = [-1.25, 0, 1.25];
        dispenserZs.forEach((dz, dIdx) => {
          const typeIdx = (islandIdx + dIdx) % 3;
          const pump = new THREE.Mesh(pumpGeo, pumpBodyMats[typeIdx]);
          pump.position.set(ix, 1.02, dz);
          const cap = new THREE.Mesh(pumpTopGeo, pumpCapMats[typeIdx]);
          cap.position.set(ix, 1.88, dz);
          const screen = new THREE.Mesh(screenGeo, screenMat);
          screen.position.set(ix, 1.38, dz);
          const hose = new THREE.Mesh(hoseGeo, hoseMat);
          hose.position.set(ix + 0.36, 1.05, dz);
          hose.rotation.z = -Math.PI * 0.5;
          g.add(pump, cap, screen, hose);
        });
      });

      // Small attendant kiosk booth at rear edge
      const kiosk = new THREE.Mesh(kioskGeo, kioskWallMat);
      kiosk.position.set(0, 1.32, -3.55);
      const kioskRoof = new THREE.Mesh(kioskRoofGeo, tealNeonMat);
      kioskRoof.position.set(0, 2.7, -3.55);
      const kioskWin = new THREE.Mesh(kioskWinGeo, kioskGlassMat);
      kioskWin.position.set(0, 1.6, -2.52);
      g.add(kiosk, kioskRoof, kioskWin);

      // Ground animated pulsing emerald/amber refueling ring (y = 0.08)
      const ringMat = this._track(
        new THREE.MeshBasicMaterial({
          color: idx % 2 === 0 ? '#22c55e' : '#f59e0b',
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.08;
      g.add(ring);

      this.group.add(g);
      this.gasStationRings.push({ x: gs.x, z: gs.z, ring, ringMat, phase: idx * 0.9 });
    });
  }

  // =========================================================================
  // 7C. 2 DEDICATED 1986 CAR DEALERSHIP SHOWROOMS (ZERO PointLights!)
  // =========================================================================
  _buildCarDealerships() {
    if (!Array.isArray(CAR_DEALERSHIPS) || CAR_DEALERSHIPS.length === 0) return;

    const concreteMat = this._track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.72 }));
    const frameMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e1b2e', roughness: 0.35, metalness: 0.68 })
    );
    const roofMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }));
    const glassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#a5f3fc',
        transparent: true,
        opacity: 0.34,
        roughness: 0.12,
        metalness: 0.55,
      })
    );
    const cyanMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00f0ff', emissiveIntensity: 1.75 })
    );
    const goldMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffd84d', emissive: '#f59e0b', emissiveIntensity: 1.6 })
    );
    const pinkMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ff2a85', emissive: '#ff2a85', emissiveIntensity: 1.7 })
    );

    const forecourtGeo = this._track(new THREE.BoxGeometry(16.5, 0.06, 14.0));
    const pavilionBaseGeo = this._track(new THREE.BoxGeometry(7.8, 0.18, 11.4));
    const glassWallFrontGeo = this._track(new THREE.BoxGeometry(0.12, 4.1, 10.6));
    const glassWallSideGeo = this._track(new THREE.BoxGeometry(7.2, 4.1, 0.12));
    const colGeo = this._track(new THREE.BoxGeometry(0.32, 4.35, 0.32));
    const roofGeo = this._track(new THREE.BoxGeometry(8.4, 0.42, 12.0));
    const awningGeo = this._track(new THREE.BoxGeometry(4.4, 0.22, 11.6));
    const pedestalGeo = this._track(new THREE.CylinderGeometry(2.35, 2.65, 0.42, 24));
    const pedestalRimGeo = this._track(new THREE.TorusGeometry(2.45, 0.08, 8, 28));
    pedestalRimGeo.rotateX(Math.PI / 2);

    // Stylized sleek 1986 wedge showroom car silhouette (wheels + wedge body + glass canopy + neon strip)
    const carBodyGeo = this._track(new THREE.BoxGeometry(1.85, 0.56, 4.2));
    const carCabinGeo = this._track(new THREE.BoxGeometry(1.52, 0.44, 1.95));
    const carWheelGeo = this._track(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12));
    carWheelGeo.rotateZ(Math.PI / 2);
    const carUnderglowGeo = this._track(new THREE.BoxGeometry(1.9, 0.06, 4.1));

    const outerRingGeo = this._track(new THREE.RingGeometry(2.05, 2.65, 32));
    outerRingGeo.rotateX(-Math.PI / 2);
    const innerRingGeo = this._track(new THREE.RingGeometry(1.15, 1.55, 28));
    innerRingGeo.rotateX(-Math.PI / 2);

    this.dealershipShowrooms = [];

    CAR_DEALERSHIPS.forEach((cd, idx) => {
      const isSunshine = cd.id === 'dealer-sunshine';
      const label = isSunshine ? 'GULFSIDE MOTORS' : 'OCEAN EXOTICS';
      const accentColor = isSunshine ? '#ffd84d' : '#00f0ff';
      const accentMat = isSunshine ? goldMat : cyanMat;
      const trimMat = isSunshine ? cyanMat : pinkMat;

      const root = new THREE.Group();
      root.position.set(cd.x, 0, cd.z);

      // Forecourt slab spanning pavilion (-10.5..-2.5) and entrance apron (-2.5..+6.0)
      const forecourt = new THREE.Mesh(forecourtGeo, concreteMat);
      forecourt.position.set(-2.25, 0.03, 0);
      forecourt.receiveShadow = true;
      root.add(forecourt);

      // Glass-walled Art Deco showroom pavilion centered at x_local = -6.5 (clear of buildings & roads!)
      const pavX = -6.5;
      const pavBase = new THREE.Mesh(pavilionBaseGeo, frameMat);
      pavBase.position.set(pavX, 0.09, 0);
      const pavRoof = new THREE.Mesh(roofGeo, roofMat);
      pavRoof.position.set(pavX, 4.48, 0);
      const pavRoofTrim = new THREE.Mesh(this._track(new THREE.BoxGeometry(8.56, 0.16, 12.16)), accentMat);
      pavRoofTrim.position.set(pavX, 4.74, 0);
      root.add(pavBase, pavRoof, pavRoofTrim);

      for (const [cx, cz] of [
        [pavX - 3.65, -5.45],
        [pavX + 3.65, -5.45],
        [pavX - 3.65, 5.45],
        [pavX + 3.65, 5.45],
        [pavX + 3.65, -2.0],
        [pavX + 3.65, 2.0],
      ]) {
        const col = new THREE.Mesh(colGeo, frameMat);
        col.position.set(cx, 2.24, cz);
        root.add(col);
      }

      const glassFront = new THREE.Mesh(glassWallFrontGeo, glassMat);
      glassFront.position.set(pavX + 3.65, 2.22, 0);
      const glassBack = new THREE.Mesh(glassWallFrontGeo, glassMat);
      glassBack.position.set(pavX - 3.65, 2.22, 0);
      const glassN = new THREE.Mesh(glassWallSideGeo, glassMat);
      glassN.position.set(pavX, 2.22, -5.45);
      const glassS = new THREE.Mesh(glassWallSideGeo, glassMat);
      glassS.position.set(pavX, 2.22, 5.45);
      root.add(glassFront, glassBack, glassN, glassS);

      // Angled steel awning projecting east toward the avenue
      const awning = new THREE.Mesh(awningGeo, frameMat);
      awning.position.set(-1.1, 4.08, 0);
      awning.rotation.z = -0.14;
      const awningNeon = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.48, 0.1, 11.72)), trimMat);
      awningNeon.position.set(-1.1, 4.22, 0);
      awningNeon.rotation.z = -0.14;
      root.add(awning, awningNeon);

      // Glowing Neon Dealership Marquee facing the street (+X)
      const signTex = this._track(createNeonSignTexture(label, accentColor, '#16092b'));
      const signMat = this._track(
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 1.65,
          side: THREE.DoubleSide,
        })
      );
      const signBoard = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.32, 1.55, 8.8)), frameMat);
      signBoard.position.set(-2.5, 5.58, 0);
      const signFaceE = new THREE.Mesh(this._track(new THREE.PlaneGeometry(8.5, 1.42)), signMat);
      signFaceE.rotation.y = Math.PI / 2;
      signFaceE.position.set(-2.32, 5.58, 0);
      const signFaceW = new THREE.Mesh(this._track(new THREE.PlaneGeometry(8.5, 1.42)), signMat);
      signFaceW.rotation.y = -Math.PI / 2;
      signFaceW.position.set(-2.68, 5.58, 0);
      root.add(signBoard, signFaceE, signFaceW);

      // Rotating Display Pedestal + Stylized Neon Showroom Car Silhouette
      const turntable = new THREE.Group();
      turntable.position.set(pavX, 0.18, 0);

      const pedestal = new THREE.Mesh(pedestalGeo, frameMat);
      pedestal.position.y = 0.21;
      const pedRim = new THREE.Mesh(pedestalRimGeo, accentMat);
      pedRim.position.y = 0.42;
      turntable.add(pedestal, pedRim);

      const carMat = this._track(
        new THREE.MeshStandardMaterial({
          color: isSunshine ? '#facc15' : '#ff2a85',
          roughness: 0.2,
          metalness: 0.72,
        })
      );
      const carSilhouette = new THREE.Group();
      carSilhouette.position.y = 0.44;
      const cBody = new THREE.Mesh(carBodyGeo, carMat);
      cBody.position.y = 0.56;
      const cCabin = new THREE.Mesh(carCabinGeo, frameMat);
      cCabin.position.set(0, 1.0, -0.2);
      const cGlow = new THREE.Mesh(carUnderglowGeo, trimMat);
      cGlow.position.y = 0.22;
      carSilhouette.add(cBody, cCabin, cGlow);
      for (const [wx, wz] of [[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.35], [0.92, -1.35]]) {
        const wheel = new THREE.Mesh(carWheelGeo, frameMat);
        wheel.position.set(wx, 0.32, wz);
        carSilhouette.add(wheel);
      }
      turntable.add(carSilhouette);
      root.add(turntable);

      // Glowing Cyan/Gold Walk-Up / Drive-Up Trigger Ring right at front entrance (cd.x, cd.z)
      const cyanRingMat = this._track(
        new THREE.MeshBasicMaterial({
          color: '#00f0ff',
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const goldRingMat = this._track(
        new THREE.MeshBasicMaterial({
          color: '#ffd84d',
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const outerRing = new THREE.Mesh(outerRingGeo, cyanRingMat);
      outerRing.position.y = 0.08;
      const innerRing = new THREE.Mesh(innerRingGeo, goldRingMat);
      innerRing.position.y = 0.09;
      root.add(outerRing, innerRing);

      this.group.add(root);
      this.dealershipShowrooms.push({
        id: cd.id,
        x: cd.x,
        z: cd.z,
        turntable,
        outerRing,
        innerRing,
        cyanRingMat,
        goldRingMat,
        phase: idx * 1.6,
      });
    });
  }

  // =========================================================================
  // 8. PALMETTO BEACH LIGHTHOUSE (332, 405) — Rotating Golden Searchlight Cone!
  // =========================================================================
  _buildOceanBeachLighthouse() {
    const g = new THREE.Group();
    g.position.set(332, 0, 405);

    const stoneMat = this._track(new THREE.MeshStandardMaterial({ color: '#dfd6c8', roughness: 0.82 }));
    const darkMetalMat = this._track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.7 }));
    const coralRoofMat = this._track(new THREE.MeshStandardMaterial({ color: '#f43f5e', roughness: 0.44 }));

    // Stepped octagonal coastal stone plinth
    const base1 = new THREE.Mesh(this._track(new THREE.CylinderGeometry(4.4, 5.2, 1.0, 10)), stoneMat);
    base1.position.y = 0.45;
    const base2 = new THREE.Mesh(this._track(new THREE.CylinderGeometry(3.6, 4.0, 0.55, 10)), stoneMat);
    base2.position.y = 1.15;
    g.add(base1, base2);

    // Tall White-and-Coral Striped Tapered Coastal Tower
    const stripeTex = this._track(createLighthouseStripeTexture());
    const tower = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(1.75, 2.95, 23.0, 24)),
      this._track(new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.58 }))
    );
    tower.position.y = 12.8;
    tower.castShadow = true;
    g.add(tower);

    // Observation Gallery + Iron Railing
    const gallery = new THREE.Mesh(this._track(new THREE.CylinderGeometry(2.75, 2.25, 0.72, 22)), darkMetalMat);
    gallery.position.y = 24.5;
    const rail = new THREE.Mesh(this._track(new THREE.TorusGeometry(2.6, 0.07, 6, 28)), darkMetalMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 25.55;
    g.add(gallery, rail);

    // Glass Lantern Room + Glowing Golden Fresnel Lamp
    const lanternGlass = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(1.85, 1.85, 3.0, 18)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: '#e0f2fe',
          emissive: '#ffd166',
          emissiveIntensity: 0.55,
          transparent: true,
          opacity: 0.48,
          roughness: 0.12,
        })
      )
    );
    lanternGlass.position.y = 26.3;
    const lampCore = new THREE.Mesh(
      this._track(new THREE.OctahedronGeometry(0.85, 1)),
      this._track(
        new THREE.MeshStandardMaterial({
          color: '#fff6c2',
          emissive: '#ffd166',
          emissiveIntensity: 2.5,
        })
      )
    );
    lampCore.position.y = 26.3;
    const cupola = new THREE.Mesh(this._track(new THREE.ConeGeometry(2.15, 2.2, 18)), coralRoofMat);
    cupola.position.y = 28.9;
    const spire = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.06, 0.12, 1.8, 6)), darkMetalMat);
    spire.position.y = 30.8;
    g.add(lanternGlass, lampCore, cupola, spire);

    // Rotating Golden Searchlight Cone!
    const beaconPivot = new THREE.Group();
    beaconPivot.position.y = 26.3;
    const beamLen = 115;
    const beamGeo = this._track(new THREE.CylinderGeometry(0.6, 12.0, beamLen, 20, 1, true));
    beamGeo.rotateX(-Math.PI / 2);
    beamGeo.translate(0, 0, beamLen / 2 + 1.0);
    const beamMat = this._track(createVolumetricBeamMaterial('#ffd166', 0.24));
    const beam1 = new THREE.Mesh(beamGeo, beamMat);
    const beam2 = new THREE.Mesh(beamGeo, beamMat);
    beam2.rotation.y = Math.PI;
    beaconPivot.add(beam1, beam2);
    g.add(beaconPivot);

    this.lighthouse = { beaconPivot, lampCore, beamMat };
    this.group.add(g);
  }

  // =========================================================================
  // 9. COLONEL MARINA'S LUXURY YACHT (76, 256), PORT SOLMAR CARGO SHIP (-105, 345) & BAY BOATS
  // =========================================================================
  _buildCortezYachtAndBayBoats() {
    const whiteHullMat = this._track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.22, metalness: 0.18 }));
    const teakDeckMat = this._track(new THREE.MeshStandardMaterial({ color: '#c8956c', roughness: 0.56 }));
    const bridgeGlassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#0c2340', roughness: 0.1, metalness: 0.88 })
    );
    const cyanStripMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00f0ff', emissiveIntensity: 1.75 })
    );
    const goldRailMat = this._track(new THREE.MeshStandardMaterial({ color: '#fde68a', metalness: 0.72, roughness: 0.25 }));
    const helipadTex = this._track(createHelipadTexture());
    const helipadMat = this._track(new THREE.MeshStandardMaterial({ map: helipadTex, roughness: 0.72 }));

    // -----------------------------------------------------------------------
    // A. COLONEL MARINA'S LUXURY SUPERYACHT floating in Solmar Bay off Pier 2 at (76, 256)
    //    Strictly clear of boat-1 (Marlin Speedboat at (96, 256)) and Pier 2 (x: 104..156)!
    // -----------------------------------------------------------------------
    const cortez = new THREE.Group();
    cortez.position.set(76, -0.52, 256);

    // Multi-deck sleek white superyacht hull (length 28m along Z, beam 7.6m along X)
    const mainHull = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.6, 2.8, 22.5)), whiteHullMat);
    mainHull.position.set(0, 1.15, -1.0);
    mainHull.castShadow = true;

    const bow = new THREE.Mesh(this._track(new THREE.ConeGeometry(5.1, 7.6, 4)), whiteHullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.scale.set(0.75, 0.56, 1.0);
    bow.position.set(0, 1.3, 13.8);

    const teakDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.0, 0.22, 21.0)), teakDeckMat);
    teakDeck.position.set(0, 2.6, -0.8);

    // Cyan deck strip lights running full waterline length
    const cyanStrip = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.78, 0.26, 22.0)), cyanStripMat);
    cyanStrip.position.set(0, 2.1, -1.0);

    // Lower Saloon Deck + Upper Bridge Superstructure + Sun Deck
    const deck1 = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.9, 2.3, 14.2)), whiteHullMat);
    deck1.position.set(0, 3.78, -0.2);
    deck1.castShadow = true;
    const win1 = new THREE.Mesh(this._track(new THREE.BoxGeometry(6.06, 0.88, 12.0)), bridgeGlassMat);
    win1.position.set(0, 3.98, 0.1);

    const deck2 = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.8, 1.9, 9.0)), whiteHullMat);
    deck2.position.set(0, 5.82, 0.8);
    const win2 = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.94, 0.82, 7.2)), bridgeGlassMat);
    win2.position.set(0, 5.98, 1.2);

    // Swept Radar Arch & Mast on top of Superyacht
    const archTop = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.4, 0.32, 0.68)), whiteHullMat);
    archTop.position.set(0, 8.35, -0.8);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.34, 1.85, 0.58)), whiteHullMat);
      leg.position.set(side * 2.0, 7.55, -0.7);
      cortez.add(leg);
    }
    const mast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.09, 0.15, 2.8, 8)), goldRailMat);
    mast.position.set(0, 9.75, -0.8);

    // Rear Sun Deck Helipad!
    const sternPad = new THREE.Mesh(this._track(new THREE.PlaneGeometry(5.2, 5.2)), helipadMat);
    sternPad.rotation.x = -Math.PI / 2;
    sternPad.position.set(0, 2.75, -9.4);

    // Starboard boarding platform (compact, stays well clear of boat-1 at x=96)
    const platform = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.4, 0.2, 4.2)), teakDeckMat);
    platform.position.set(4.8, 1.05, -2.0);

    cortez.add(mainHull, bow, teakDeck, cyanStrip, deck1, win1, deck2, win2, archTop, mast, sternPad, platform);
    this.group.add(cortez);
    this.yachts.push({ mesh: cortez, baseY: -0.52, phase: 0.4, rollScale: 0.5 });

    // -----------------------------------------------------------------------
    // B. DOCKED PORT SOLMAR CONTAINER CARGO SHIP floating in Solmar Bay at (-105, 345)
    //    Strictly clear of boat-3 (-102, 285) and Port Solmar seawall (x ~ -129)!
    // -----------------------------------------------------------------------
    const cargoShip = new THREE.Group();
    cargoShip.position.set(-105, -0.62, 345);

    const rustRedMat = this._track(new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.78 }));
    const darkNavyMat = this._track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.3 }));
    const deckGrayMat = this._track(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 }));
    const shipWhiteMat = this._track(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.45 }));
    const funnelOrangeMat = this._track(new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.5 }));

    // Lower rust-red waterline hull + dark navy upper hull (beam 14m, length 48m)
    const hullLower = new THREE.Mesh(this._track(new THREE.BoxGeometry(13.8, 2.0, 42.0)), rustRedMat);
    hullLower.position.set(0, 0.8, 0);
    const hullUpper = new THREE.Mesh(this._track(new THREE.BoxGeometry(14.2, 3.2, 42.6)), darkNavyMat);
    hullUpper.position.set(0, 3.3, 0);
    hullUpper.castShadow = true;
    const shipBow = new THREE.Mesh(this._track(new THREE.ConeGeometry(9.6, 10.5, 4)), darkNavyMat);
    shipBow.rotation.x = Math.PI / 2;
    shipBow.rotation.z = Math.PI / 4;
    shipBow.scale.set(0.74, 0.52, 1.0);
    shipBow.position.set(0, 3.2, 26.2);
    const shipDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(13.4, 0.25, 41.0)), deckGrayMat);
    shipDeck.position.set(0, 4.95, 0);

    // Tall White Stern Bridge Superstructure & Smokestack Funnel
    const bridgeBase = new THREE.Mesh(this._track(new THREE.BoxGeometry(11.6, 8.8, 9.5)), shipWhiteMat);
    bridgeBase.position.set(0, 9.3, -14.8);
    bridgeBase.castShadow = true;
    const bridgeWings = new THREE.Mesh(this._track(new THREE.BoxGeometry(15.2, 2.2, 4.2)), shipWhiteMat);
    bridgeWings.position.set(0, 12.8, -13.6);
    const bridgeGlass = new THREE.Mesh(this._track(new THREE.BoxGeometry(13.8, 1.1, 4.4)), bridgeGlassMat);
    bridgeGlass.position.set(0, 13.0, -13.5);
    const funnel = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.4, 1.9, 5.4, 12)), funnelOrangeMat);
    funnel.position.set(0, 15.8, -16.8);
    const funnelCap = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.45, 1.45, 1.0, 12)), darkNavyMat);
    funnelCap.position.set(0, 18.6, -16.8);

    cargoShip.add(hullLower, hullUpper, shipBow, shipDeck, bridgeBase, bridgeWings, bridgeGlass, funnel, funnelCap);

    // Colorful Deck Shipping Containers stacked aboard the Cargo Ship!
    const deckContGeo = this._track(new THREE.BoxGeometry(2.8, 2.7, 10.5));
    const deckContMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 })
    );
    const deckContColors = ['#0284c7', '#dc2626', '#16a34a', '#f59e0b', '#7c3aed', '#ea580c'];
    const deckContInstances = [];
    let cIdx = 0;
    for (const cz of [-2.5, 9.5]) {
      for (const cx of [-4.2, -1.2, 1.8, 4.6]) {
        const layers = (cIdx % 3 === 0) ? 2 : 1;
        for (let ly = 0; ly < layers; ly++) {
          deckContInstances.push({
            x: cx,
            y: 6.4 + ly * 2.75,
            z: cz,
            color: deckContColors[(cIdx + ly * 2) % deckContColors.length],
          });
        }
        cIdx++;
      }
    }
    if (deckContInstances.length > 0) {
      const deckContInst = this._track(
        new THREE.InstancedMesh(deckContGeo, deckContMat, deckContInstances.length)
      );
      deckContInst.castShadow = true;
      const dummy = new THREE.Object3D();
      const tmpColor = new THREE.Color();
      deckContInstances.forEach((c, i) => {
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        deckContInst.setMatrixAt(i, dummy.matrix);
        tmpColor.set(c.color);
        deckContInst.setColorAt(i, tmpColor);
      });
      deckContInst.instanceMatrix.needsUpdate = true;
      if (deckContInst.instanceColor) deckContInst.instanceColor.needsUpdate = true;
      deckContInst.computeBoundingSphere();
      cargoShip.add(deckContInst);
    }

    this.group.add(cargoShip);
    this.yachts.push({ mesh: cargoShip, baseY: -0.62, phase: 1.7, rollScale: 0.25 });

    // -----------------------------------------------------------------------
    // C. Additional Sleek Miami Yachts cruising 1km Solmar Bay & Open Atlantic Ocean
    // -----------------------------------------------------------------------
    const hullGeo = this._track(new THREE.BoxGeometry(4.2, 1.7, 12.2));
    const bowGeo = this._track(new THREE.ConeGeometry(2.7, 4.4, 4));
    const cabinGeo = this._track(new THREE.BoxGeometry(3.0, 1.6, 5.4));
    const winGeo = this._track(new THREE.BoxGeometry(3.12, 0.58, 4.4));
    const stripeGeo = this._track(new THREE.BoxGeometry(4.32, 0.18, 11.8));

    const boatConfigs = [
      // Open Atlantic Ocean off Solmar Beach
      { x: 475, z: -240, yaw: 0.18, phase: 0.8, neon: '#ff2a85', scale: 1.15 },
      { x: 495, z: 20, yaw: -0.24, phase: 2.1, neon: '#00f0ff', scale: 1.2 },
      { x: 465, z: 220, yaw: 0.35, phase: 3.6, neon: '#ffb347', scale: 1.05 },
      { x: 445, z: 385, yaw: -0.45, phase: 4.9, neon: '#ff2a85', scale: 1.0 },
      // Wide Turquoise Solmar Bay channels (strictly in open water!)
      { x: 35, z: 185, yaw: 1.25, phase: 1.5, neon: '#00f0ff', scale: 0.94 },
      { x: -65, z: 178, yaw: -1.1, phase: 2.9, neon: '#ff2a85', scale: 0.92 },
      { x: 96, z: -38, yaw: -0.35, phase: 4.2, neon: '#ff2a85', scale: 0.9 },
      { x: -92, z: -115, yaw: 0.45, phase: 5.1, neon: '#ffb347', scale: 0.92 },
      { x: 98, z: -232, yaw: 0.25, phase: 0.6, neon: '#00f0ff', scale: 0.9 },
      { x: -98, z: -232, yaw: -0.3, phase: 3.1, neon: '#ffb347', scale: 0.9 },
      // West Sea off Mainland
      { x: -495, z: -140, yaw: 0.2, phase: 1.9, neon: '#00f0ff', scale: 1.1 },
      { x: -490, z: 145, yaw: -0.22, phase: 4.4, neon: '#ff2a85', scale: 1.08 },
    ];

    for (const cfg of boatConfigs) {
      const boat = new THREE.Group();
      const neonMat = this._track(
        new THREE.MeshStandardMaterial({ color: cfg.neon, emissive: cfg.neon, emissiveIntensity: 1.6 })
      );
      const hull = new THREE.Mesh(hullGeo, whiteHullMat);
      hull.position.y = 0.65;
      const bBow = new THREE.Mesh(bowGeo, whiteHullMat);
      bBow.rotation.x = Math.PI / 2;
      bBow.rotation.z = Math.PI / 4;
      bBow.position.set(0, 0.72, 8.1);
      const cabin = new THREE.Mesh(cabinGeo, whiteHullMat);
      cabin.position.set(0, 2.25, -1.0);
      const win = new THREE.Mesh(winGeo, bridgeGlassMat);
      win.position.set(0, 2.38, -0.85);
      const stripe = new THREE.Mesh(stripeGeo, neonMat);
      stripe.position.set(0, 1.24, 0.1);

      boat.add(hull, bBow, cabin, win, stripe);
      boat.position.set(cfg.x, -0.68, cfg.z);
      boat.rotation.y = cfg.yaw;
      boat.scale.setScalar(cfg.scale);
      this.group.add(boat);
      this.yachts.push({ mesh: boat, baseY: -0.68, phase: cfg.phase, rollScale: 1.0 });
    }
  }

  // =========================================================================
  // 10. TRAFFIC LIGHTS, BENCH PROMENADE & AVIATION BEACONS
  // =========================================================================
  _buildTrafficLightsAndStreetFurniture() {
    const poleMat = this._track(new THREE.MeshStandardMaterial({ color: '#2b5559', metalness: 0.55, roughness: 0.38 }));
    const boxMat = this._track(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.45 }));
    const poleGeo = this._track(new THREE.CylinderGeometry(0.11, 0.14, 5.8, 6));
    const armGeo = this._track(new THREE.BoxGeometry(4.2, 0.16, 0.16));
    const housingGeo = this._track(new THREE.BoxGeometry(0.42, 1.15, 0.35));
    const bulbGeo = this._track(new THREE.SphereGeometry(0.12, 8, 8));

    const intersections = [
      // Ocean Drive (x = 305)
      { x: 314.2, z: -285.5 },
      { x: 314.2, z: -155.5 },
      { x: 314.2, z: 88.5 },
      { x: 314.2, z: 231.5 },
      // Washington Ave (x = 195)
      { x: 204.2, z: -285.5 },
      { x: 204.2, z: -155.5 },
      { x: 204.2, z: 88.5 },
      { x: 204.2, z: 231.5 },
      // Bayshore Blvd (x = -195)
      { x: -185.8, z: -285.5 },
      { x: -185.8, z: -155.5 },
      { x: -185.8, z: 88.5 },
      { x: -185.8, z: 231.5 },
      // Mainland Ave (x = -305)
      { x: -295.8, z: -285.5 },
      { x: -295.8, z: -155.5 },
      { x: -295.8, z: 88.5 },
      { x: -295.8, z: 231.5 },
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
      this.trafficLights.push({ redMat, greenMat, offset: idx * 2.1 });
    });

    // Instanced Boardwalk Benches along Ocean Drive Lummus Park Promenade
    const benchPositions = [];
    for (let z = -364; z <= 370; z += 28) {
      if (ROADS.horizontal.some((h) => Math.abs(z - h.z) < 14)) continue;
      if (!this._isClearOfStructures(315.4, z, 1.2)) continue;
      benchPositions.push({ x: 315.4, z });
    }
    const benchGeo = this._track(new THREE.BoxGeometry(0.75, 0.55, 2.4));
    benchGeo.translate(0, 0.32, 0);
    const benchMat = this._track(new THREE.MeshStandardMaterial({ color: '#f5ece0', roughness: 0.7 }));
    const benches = this._track(new THREE.InstancedMesh(benchGeo, benchMat, benchPositions.length));
    const dummy = new THREE.Object3D();
    benchPositions.forEach((p, i) => {
      dummy.position.set(p.x, 0.12, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      benches.setMatrixAt(i, dummy.matrix);
    });
    benches.instanceMatrix.needsUpdate = true;
    this.group.add(benches);

    // Blinking Red Aviation Beacons on Downtown Skyscrapers, SPD HQ & Halloran ATC Tower
    const beaconGeo = this._track(new THREE.SphereGeometry(1, 8, 8));
    for (const bp of this._skyscraperBeaconPoints) {
      const mat = this._track(new THREE.MeshBasicMaterial({ color: '#ff1e42' }));
      const orb = new THREE.Mesh(beaconGeo, mat);
      orb.position.set(bp.x, bp.y, bp.z);
      orb.scale.setScalar(bp.radius || 0.45);
      this.group.add(orb);
      this.aviationBeacons.push({ mat, phase: bp.phase });
    }
  }

  // =========================================================================
  // 11. PICKUPS, AMBIENT CITIZENS, MISSION & GPS BEACONS
  // =========================================================================
  _buildPickups() {
    const ringGeo = this._track(new THREE.RingGeometry(0.55, 0.78, 22));
    ringGeo.rotateX(-Math.PI / 2);

    // Sculpted 3D Heart silhouette for Solmar Health Medkit
    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, -0.32);
    heartShape.bezierCurveTo(0.42, -0.05, 0.48, 0.36, 0.22, 0.42);
    heartShape.bezierCurveTo(0.08, 0.45, 0, 0.32, 0, 0.24);
    heartShape.bezierCurveTo(0, 0.32, -0.08, 0.45, -0.22, 0.42);
    heartShape.bezierCurveTo(-0.48, 0.36, -0.42, -0.05, 0, -0.32);
    const heartGeo = this._track(
      new THREE.ExtrudeGeometry(heartShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 })
    );
    heartGeo.center();

    // Sculpted 3D Shield Vest silhouette for Solmar Body Armor
    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(0, -0.42);
    shieldShape.lineTo(0.36, -0.14);
    shieldShape.lineTo(0.38, 0.36);
    shieldShape.lineTo(0, 0.44);
    shieldShape.lineTo(-0.38, 0.36);
    shieldShape.lineTo(-0.36, -0.14);
    shieldShape.closePath();
    const shieldGeo = this._track(
      new THREE.ExtrudeGeometry(shieldShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 })
    );
    shieldGeo.center();

    const healthMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ff3b8e', emissive: '#ff2a85', emissiveIntensity: 1.55, roughness: 0.22, metalness: 0.2 })
    );
    const crossMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.2, roughness: 0.2 })
    );
    const armorMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00d4ff', emissiveIntensity: 1.55, roughness: 0.2, metalness: 0.45 })
    );
    const cashMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 1.55, roughness: 0.28, metalness: 0.25 })
    );
    const goldBandMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffd84d', emissive: '#eab308', emissiveIntensity: 1.35, roughness: 0.22, metalness: 0.6 })
    );

    const makeRingMat = (hex) =>
      this._track(
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
    const pinkRingMat = makeRingMat('#ff2a85');
    const cyanRingMat = makeRingMat('#00f0ff');
    const greenRingMat = makeRingMat('#22c55e');
    const goldRingMat = makeRingMat('#ffd84d');
    const violetRingMat = makeRingMat('#c84bff');

    // Iconic 1986 5-Point Extruded Golden Police Bribe Star geometry
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? 0.46 : 0.20;
      const sx = Math.cos(ang) * rad;
      const sy = -Math.sin(ang) * rad;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    const bribeStarGeo = this._track(
      new THREE.ExtrudeGeometry(starShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 })
    );
    bribeStarGeo.center();

    // Iconic 1986 Rafael's / Ocean View Spinning Neon Shirt Wardrobe geometry
    const shirtShape = new THREE.Shape();
    shirtShape.moveTo(-0.26, -0.36);
    shirtShape.lineTo(0.26, -0.36);
    shirtShape.lineTo(0.26, 0.08);
    shirtShape.lineTo(0.46, -0.02);
    shirtShape.lineTo(0.52, 0.18);
    shirtShape.lineTo(0.24, 0.38);
    shirtShape.lineTo(0.11, 0.38);
    shirtShape.lineTo(0.0, 0.24);
    shirtShape.lineTo(-0.11, 0.38);
    shirtShape.lineTo(-0.24, 0.38);
    shirtShape.lineTo(-0.52, 0.18);
    shirtShape.lineTo(-0.46, -0.02);
    shirtShape.lineTo(-0.26, 0.08);
    shirtShape.closePath();
    const outfitShirtGeo = this._track(
      new THREE.ExtrudeGeometry(shirtShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 2 })
    );
    outfitShirtGeo.center();
    const outfitShirtMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#c84bff', emissiveIntensity: 1.45, roughness: 0.25, metalness: 0.35 })
    );

    for (const pk of INITIAL_PICKUPS) {
      const g = new THREE.Group();
      g.position.set(pk.x, 1.0, pk.z);

      if (pk.type === 'health') {
        const heart = new THREE.Mesh(heartGeo, healthMat);
        const hBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.32, 0.1, 0.26)), crossMat);
        const vBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.1, 0.32, 0.26)), crossMat);
        const halo = new THREE.Mesh(ringGeo, pinkRingMat);
        halo.position.y = -0.88;
        g.add(heart, hBar, vBar, halo);
      } else if (pk.type === 'armor') {
        const shield = new THREE.Mesh(shieldGeo, armorMat);
        const trim = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 0.24, 0.25)), crossMat);
        const halo = new THREE.Mesh(ringGeo, cyanRingMat);
        halo.position.y = -0.88;
        g.add(shield, trim, halo);
      } else if (pk.type === 'bribe') {
        const star = new THREE.Mesh(bribeStarGeo, goldBandMat);
        const halo = new THREE.Mesh(ringGeo, goldRingMat);
        halo.position.y = -0.88;
        g.add(star, halo);
      } else if (pk.type === 'outfit') {
        const shirt = new THREE.Mesh(outfitShirtGeo, outfitShirtMat);
        const collar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.22, 0.12, 0.20)), crossMat);
        collar.position.y = 0.26;
        const halo = new THREE.Mesh(ringGeo, violetRingMat);
        halo.position.y = -0.88;
        g.add(shirt, collar, halo);
      } else {
        const stack = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.76, 0.3, 0.44)), cashMat);
        const band = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.2, 0.33, 0.47)), goldBandMat);
        const halo = new THREE.Mesh(ringGeo, greenRingMat);
        halo.position.y = -0.88;
        g.add(stack, band, halo);
      }

      this.group.add(g);
      this.pickupMeshes.set(pk.id, g);
    }
  }

  _buildAmbientCitizens() {
    // Removed all 10 static non-colliding ghost citizens so 100% of pedestrians come from TrafficSystem.js
    // and are fully hittable & interactive. Keep this.citizens empty for compatibility.
    this.citizens = [];
  }

  _buildMissionStartMarkers() {
    const cylGradTex = this._track(createMissionCylinderGradientTexture());
    const outerCylGeo = this._track(new THREE.CylinderGeometry(2.0, 2.0, 2.4, 32, 1, true));
    const innerCylGeo = this._track(new THREE.CylinderGeometry(1.82, 1.82, 1.45, 28, 1, true));
    const groundRingGeo = this._track(new THREE.RingGeometry(1.76, 2.12, 32));
    const badgeGeo = this._track(new THREE.PlaneGeometry(1.38, 1.38));

    MISSION_START_MARKERS.forEach((mk, idx) => {
      const markerColor = mk.color || '#ff2a85';
      const g = new THREE.Group();
      g.position.set(mk.x, 0, mk.z);

      // Pulsing translucent glowing pink/colored vertical cylinder ring on the ground
      const outerCylMat = this._track(
        new THREE.MeshBasicMaterial({
          color: markerColor,
          map: cylGradTex,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const outerCyl = new THREE.Mesh(outerCylGeo, outerCylMat);
      outerCyl.position.y = 1.2;

      // Secondary classic Solmar hot-pink inner shimmer cylinder
      const innerCylMat = this._track(
        new THREE.MeshBasicMaterial({
          color: '#ff2a85',
          map: cylGradTex,
          transparent: true,
          opacity: 0.38,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const innerCyl = new THREE.Mesh(innerCylGeo, innerCylMat);
      innerCyl.position.y = 0.725;

      // Crisp additive ground ring marking exact mission trigger footprint
      const groundRingMat = this._track(
        new THREE.MeshBasicMaterial({
          color: markerColor,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const groundRing = new THREE.Mesh(groundRingGeo, groundRingMat);
      groundRing.rotation.x = -Math.PI / 2;
      groundRing.position.y = 0.06;

      // Rotating glowing floating square badge sprite/sign with bold classic arcade letter (L, C, M, D, V) at y = 2.8
      const badgeTex = this._track(createMissionBadgeTexture(mk.letter, markerColor));
      const badgeMat = this._track(
        new THREE.MeshBasicMaterial({
          map: badgeTex,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        })
      );
      const badgeGroup = new THREE.Group();
      badgeGroup.position.set(0, 2.8, 0);

      const frontFace = new THREE.Mesh(badgeGeo, badgeMat);
      frontFace.position.z = 0.018;
      const backFace = new THREE.Mesh(badgeGeo, badgeMat);
      backFace.position.z = -0.018;
      backFace.rotation.y = Math.PI;
      badgeGroup.add(frontFace, backFace);

      // Soft glowing billboard sprite halo behind the rotating square letter badge
      const haloSpriteMat = this._track(
        new THREE.SpriteMaterial({
          map: badgeTex,
          color: markerColor,
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const haloSprite = new THREE.Sprite(haloSpriteMat);
      haloSprite.scale.set(1.75, 1.75, 1);
      haloSprite.position.set(0, 2.8, 0);

      g.add(outerCyl, innerCyl, groundRing, badgeGroup, haloSprite);
      this.group.add(g);

      this.missionStartMarkers.push({
        id: mk.id,
        chapterIndex: mk.chapterIndex,
        letter: mk.letter,
        group: g,
        outerCyl,
        outerCylMat,
        innerCyl,
        groundRing,
        badgeGroup,
        haloSprite,
        phase: idx * 1.25,
      });
    });
  }

  // =========================================================================
  // 10b. 3 GLOWING 3D RAMPAGE SKULL ICONS & 2 CHECKERED STREET RACE START ARCHES
  // =========================================================================
  _buildSideActivityLandmarks() {
    // --- 1. 3 Glowing Rotating 3D Rampage Skull Icons (RAMPAGE_MISSIONS) ---
    const skullTex = this._track(createRampageSkullTexture());
    const skullPlaneGeo = this._track(new THREE.PlaneGeometry(2.35, 2.35));
    const skullMat = this._track(
      new THREE.MeshBasicMaterial({
        map: skullTex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      })
    );
    const outerHaloGeo = this._track(new THREE.RingGeometry(1.3, 1.95, 28));
    outerHaloGeo.rotateX(-Math.PI / 2);
    const innerHaloGeo = this._track(new THREE.RingGeometry(0.55, 0.95, 24));
    innerHaloGeo.rotateX(-Math.PI / 2);

    const outerHaloMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff2a85',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const innerHaloMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff1e56',
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    RAMPAGE_MISSIONS.forEach((r, idx) => {
      const root = new THREE.Group();
      root.position.set(r.x, 0, r.z);

      const groundRing = new THREE.Mesh(outerHaloGeo, outerHaloMat);
      groundRing.position.y = 0.08;
      const innerRing = new THREE.Mesh(innerHaloGeo, innerHaloMat);
      innerRing.position.y = 0.09;
      root.add(groundRing, innerRing);

      // Crossed double-plane glowing 3D skull emblem (crisp & visible from every 360° angle!)
      const skullPivot = new THREE.Group();
      skullPivot.position.y = 2.35;
      const p1 = new THREE.Mesh(skullPlaneGeo, skullMat);
      const p2 = new THREE.Mesh(skullPlaneGeo, skullMat);
      p2.rotation.y = Math.PI * 0.5;
      skullPivot.add(p1, p2);
      root.add(skullPivot);

      this.group.add(root);
      this.rampageMarkers.push({
        id: r.id,
        x: r.x,
        z: r.z,
        root,
        skullPivot,
        groundRing,
        phase: idx * 2.1,
      });
    });

    // --- 2. 2 Glowing Checkered Street Race Start Arches (STREET_RACES) ---
    const checkerTex = this._track(createCheckeredFlagTexture());
    const pylonMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1e1b4b', metalness: 0.45, roughness: 0.35 })
    );
    const trussMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5, roughness: 0.4 })
    );
    const cyanNeonMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#00f0ff', toneMapped: false })
    );
    const pinkNeonMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#ff2a85', toneMapped: false })
    );
    const yellowNeonMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#fde047', toneMapped: false })
    );
    const checkerMat = this._track(
      new THREE.MeshBasicMaterial({ map: checkerTex, side: THREE.DoubleSide })
    );
    const startLineTex = this._track(createCheckeredFlagTexture());
    startLineTex.repeat.set(6, 1);
    const startLineMat = this._track(
      new THREE.MeshBasicMaterial({
        map: startLineTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );

    const pylonGeo = this._track(new THREE.BoxGeometry(0.95, 7.4, 0.95));
    const pylonStripGeo = this._track(new THREE.BoxGeometry(0.18, 7.0, 1.04));
    const beamGeo = this._track(new THREE.BoxGeometry(19.6, 0.72, 0.9));
    const neonBarGeo = this._track(new THREE.BoxGeometry(19.8, 0.16, 1.05));
    const bannerGeo = this._track(new THREE.PlaneGeometry(14.8, 2.35));
    const sideFlagGeo = this._track(new THREE.BoxGeometry(2.1, 2.2, 0.24));
    const orbGeo = this._track(new THREE.SphereGeometry(0.46, 10, 10));
    const startLineGeo = this._track(new THREE.PlaneGeometry(15.6, 2.2));
    startLineGeo.rotateX(-Math.PI / 2);

    const kioskPoleGeo = this._track(new THREE.CylinderGeometry(0.16, 0.22, 5.2, 8));
    const kioskBaseGeo = this._track(new THREE.BoxGeometry(2.6, 0.24, 2.6));
    const kioskSignGeo = this._track(new THREE.PlaneGeometry(5.6, 1.55));
    const kioskFlagGeo = this._track(new THREE.BoxGeometry(1.05, 1.05, 1.05));
    const kioskRingGeo = this._track(new THREE.RingGeometry(2.1, 2.9, 28));
    kioskRingGeo.rotateX(-Math.PI / 2);
    const kioskRingMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const kioskInnerGeo = this._track(new THREE.RingGeometry(1.1, 1.55, 24));
    kioskInnerGeo.rotateX(-Math.PI / 2);
    const kioskInnerMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    STREET_RACES.forEach((sr, idx) => {
      // A. Dedicated Checkered Starting Grid Arch at (sr.gridX, sr.gridZ) on the actual circuit!
      const gx = Number.isFinite(sr.gridX) ? sr.gridX : sr.startX;
      const gz = Number.isFinite(sr.gridZ) ? sr.gridZ : sr.startZ;
      const gYaw = Number.isFinite(sr.gridYaw) ? sr.gridYaw : sr.startYaw || 0;
      const gridY = getTerrainHeight(gx, gz);

      const arch = new THREE.Group();
      arch.position.set(gx, gridY, gz);
      arch.rotation.y = gYaw;

      // Checkered racing start-line strip flat on road asphalt
      const startLine = new THREE.Mesh(startLineGeo, startLineMat);
      startLine.position.y = 0.06;
      arch.add(startLine);

      // Twin roadside pylons strictly outside the 16m road width (x = ±9.3)
      const orbs = [];
      for (const side of [-1, 1]) {
        const px = side * 9.3;
        const pylon = new THREE.Mesh(pylonGeo, pylonMat);
        pylon.position.set(px, 3.7, 0);
        const strip = new THREE.Mesh(pylonStripGeo, side < 0 ? pinkNeonMat : cyanNeonMat);
        strip.position.set(px - side * 0.45, 3.7, 0);
        const orb = new THREE.Mesh(orbGeo, yellowNeonMat);
        orb.position.set(px, 7.85, 0);
        orbs.push(orb);
        arch.add(pylon, strip, orb);
      }

      // Overhead steel gantry beam + glowing cyan & hot-pink neon trim rails
      const beam = new THREE.Mesh(beamGeo, trussMat);
      beam.position.set(0, 6.95, 0);
      const topNeon = new THREE.Mesh(neonBarGeo, cyanNeonMat);
      topNeon.position.set(0, 7.38, 0);
      const botNeon = new THREE.Mesh(neonBarGeo, pinkNeonMat);
      botNeon.position.set(0, 6.52, 0);
      arch.add(beam, topNeon, botNeon);

      // Checkered flag blocks flanking the overhead banner
      for (const side of [-1, 1]) {
        const flagBox = new THREE.Mesh(sideFlagGeo, checkerMat);
        flagBox.position.set(side * 8.15, 6.95, 0);
        arch.add(flagBox);
      }

      // Glowing double-sided overhead circuit banner
      const bannerTex = this._track(createRaceBannerTexture(sr.name));
      const bannerMat = this._track(
        new THREE.MeshBasicMaterial({
          map: bannerTex,
          toneMapped: false,
        })
      );
      const frontBanner = new THREE.Mesh(bannerGeo, bannerMat);
      frontBanner.position.set(0, 6.95, 0.56);
      const backBanner = new THREE.Mesh(bannerGeo, bannerMat);
      backBanner.position.set(0, 6.95, -0.56);
      backBanner.rotation.y = Math.PI;
      arch.add(frontBanner, backBanner);
      this.group.add(arch);

      // B. Off-Road Street Race Registration Signpost & Pit Kiosk at (sr.startX, sr.startZ) — NEVER in the middle of the road!
      const kioskY = getTerrainHeight(sr.startX, sr.startZ);
      const kiosk = new THREE.Group();
      kiosk.position.set(sr.startX, kioskY, sr.startZ);
      kiosk.rotation.y = sr.startYaw || 0;

      // Place the neon signpost just behind the glowing pit-entry halo (z = -2.2) so players stand cleanly inside the ring!
      const basePad = new THREE.Mesh(kioskBaseGeo, trussMat);
      basePad.position.set(0, 0.12, -2.2);
      const pole = new THREE.Mesh(kioskPoleGeo, pylonMat);
      pole.position.set(0, 2.6, -2.2);

      // Double-sided glowing checkered roadside sign board facing traffic & sidewalk
      const signFront = new THREE.Mesh(kioskSignGeo, bannerMat);
      signFront.position.set(0, 4.35, -1.96);
      const signBack = new THREE.Mesh(kioskSignGeo, bannerMat);
      signBack.position.set(0, 4.35, -2.44);
      signBack.rotation.y = Math.PI;
      const signFrame = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.8, 1.72, 0.34)), cyanNeonMat);
      signFrame.position.set(0, 4.35, -2.2);

      // Floating rotating checkered trophy cube atop the roadside signpost
      const flagBeacon = new THREE.Mesh(kioskFlagGeo, checkerMat);
      flagBeacon.position.set(0, 6.05, -2.2);

      // Ground pit-entry halo rings strictly on the roadside shoulder/plaza
      const outerRing = new THREE.Mesh(kioskRingGeo, kioskRingMat);
      outerRing.position.y = 0.08;
      const innerRing = new THREE.Mesh(kioskInnerGeo, kioskInnerMat);
      innerRing.position.y = 0.1;

      kiosk.add(basePad, pole, signFrame, signFront, signBack, flagBeacon, outerRing, innerRing);
      this.group.add(kiosk);

      this.raceArches.push({
        id: sr.id,
        x: sr.startX,
        z: sr.startZ,
        gridX: gx,
        gridZ: gz,
        group: arch,
        kiosk,
        flagBeacon,
        outerRing,
        orbs,
        phase: idx * 1.7,
      });
    });

    this._buildUrbanStreetProps();
  }

  // Dense GPU-Instanced 1986 Miami Street Props (Bus Shelters, Sidewalk Planters & Neon A-Frame Signs — 0 PointLights!)
  _buildUrbanStreetProps() {
    const planterCandidates = [];
    const shelterCandidates = [];
    const avenues = [305, 195, -195, -305, -460, 785, 950];
    for (const ax of avenues) {
      const zMin = ax > 500 ? -340 : -580;
      const zMax = ax > 500 ? 340 : 540;
      for (let z = zMin; z <= zMax; z += 44) {
        for (const side of [-1, 1]) {
          const px = ax + side * 11.4;
          if (!isPointOnLand(px, z, 2.0)) continue;
          if (!this._isClearOfStructures(px, z, 1.8)) continue;
          // Keep extra margin at cross-road intersections
          let blocked = false;
          for (let i = 0; i < ROADS.horizontal.length; i++) {
            const hr = ROADS.horizontal[i];
            if (Math.abs(z - hr.z) < hr.width / 2 + 8 && px >= hr.minX - 6 && px <= hr.maxX + 6) {
              blocked = true;
              break;
            }
          }
          if (blocked) continue;
          if (Math.abs(z % 132) < 22 && side < 0) {
            shelterCandidates.push({ x: px, z, rotY: side < 0 ? Math.PI / 2 : -Math.PI / 2 });
          } else {
            planterCandidates.push({ x: px, z });
          }
        }
      }
    }

    const dummy = new THREE.Object3D();

    // 1. Lush Tropical Sidewalk Planters (pastel stucco box + vibrant green hedge)
    if (planterCandidates.length > 0) {
      const boxGeo = this._track(new THREE.BoxGeometry(1.7, 0.62, 3.2));
      const boxMat = this._track(new THREE.MeshStandardMaterial({ color: '#f3e5d8', roughness: 0.78 }));
      const hedgeGeo = this._track(new THREE.BoxGeometry(1.45, 0.72, 2.9));
      const hedgeMat = this._track(new THREE.MeshStandardMaterial({ color: '#2b9c54', roughness: 0.82 }));
      const boxInst = new THREE.InstancedMesh(boxGeo, boxMat, planterCandidates.length);
      const hedgeInst = new THREE.InstancedMesh(hedgeGeo, hedgeMat, planterCandidates.length);
      for (let i = 0; i < planterCandidates.length; i++) {
        const p = planterCandidates[i];
        dummy.position.set(p.x, 0.31, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        boxInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 0.82, p.z);
        dummy.updateMatrix();
        hedgeInst.setMatrixAt(i, dummy.matrix);
      }
      boxInst.instanceMatrix.needsUpdate = true;
      hedgeInst.instanceMatrix.needsUpdate = true;
      this.group.add(boxInst, hedgeInst);
    }

    // 2. 1986 Retro Miami Art Deco Bus-Stop Canopies (pastel roof + cyan neon sign strip)
    if (shelterCandidates.length > 0) {
      const roofGeo = this._track(new THREE.BoxGeometry(2.1, 0.2, 4.6));
      const roofMat = this._track(new THREE.MeshStandardMaterial({ color: '#ffd6e7', roughness: 0.45, metalness: 0.25 }));
      const backGeo = this._track(new THREE.BoxGeometry(0.18, 2.4, 4.2));
      const backMat = this._track(new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.35, metalness: 0.5 }));
      const trimGeo = this._track(new THREE.BoxGeometry(2.18, 0.12, 4.7));
      const trimMat = this._track(new THREE.MeshBasicMaterial({ color: '#00f0ff' }));

      const roofInst = new THREE.InstancedMesh(roofGeo, roofMat, shelterCandidates.length);
      const backInst = new THREE.InstancedMesh(backGeo, backMat, shelterCandidates.length);
      const trimInst = new THREE.InstancedMesh(trimGeo, trimMat, shelterCandidates.length);

      for (let i = 0; i < shelterCandidates.length; i++) {
        const s = shelterCandidates[i];
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);

        dummy.position.set(s.x, 2.55, s.z);
        dummy.updateMatrix();
        roofInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x - 0.85, 1.25, s.z);
        dummy.updateMatrix();
        backInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x, 2.66, s.z);
        dummy.updateMatrix();
        trimInst.setMatrixAt(i, dummy.matrix);
      }
      roofInst.instanceMatrix.needsUpdate = true;
      backInst.instanceMatrix.needsUpdate = true;
      trimInst.instanceMatrix.needsUpdate = true;
      this.group.add(roofInst, backInst, trimInst);
    }
  }

  setCompletedActivities(completedChapterIndexes = [], completedRampageIds = []) {
    const chSet = new Set(completedChapterIndexes || []);
    const rmSet = new Set(completedRampageIds || []);
    for (let i = 0; i < this.missionStartMarkers.length; i++) {
      const mk = this.missionStartMarkers[i];
      if (mk.group) {
        mk.group.visible = !chSet.has(mk.chapterIndex);
      }
    }
    for (let i = 0; i < this.rampageMarkers.length; i++) {
      const rm = this.rampageMarkers[i];
      if (rm.root) {
        rm.root.visible = !rmSet.has(rm.id);
      }
    }
  }

  // =========================================================================
  // 10c. 3D STARLIGHT NEON CASINO MARQUEES (ALL 3 CASINOS — ZERO POINTLIGHTS!)
  // =========================================================================
  _buildCasinoLandmarks() {
    const casinoDefs = [
      { id: 'casino-starlight', name: 'STARLIGHT CASINO', x: 282, z: 42, rotY: Math.PI / 2, span: 5.4, h: 4.8 },
      { id: 'casino-grand', name: 'SOLMAR GRAND CASINO', x: 912, z: -275, rotY: Math.PI / 2, span: 6.4, h: 5.0 },
      { id: 'casino-royal', name: 'ROYAL SOLMAR CASINO', x: 305, z: -972, rotY: 0, span: 17.6, h: 6.4 },
    ];

    const decoBodyMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#27103d', roughness: 0.35, metalness: 0.55 })
    );
    const goldMat = this._track(new THREE.MeshBasicMaterial({ color: '#ffd84d', toneMapped: false }));
    const pinkMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff2a85', toneMapped: false }));
    const outerRingGeo = this._track(new THREE.RingGeometry(1.85, 2.55, 32));
    outerRingGeo.rotateX(-Math.PI / 2);
    const innerRingGeo = this._track(new THREE.RingGeometry(0.95, 1.45, 28));
    innerRingGeo.rotateX(-Math.PI / 2);
    const orbGeo = this._track(new THREE.SphereGeometry(0.38, 10, 10));
    const diamondGeo = this._track(new THREE.OctahedronGeometry(0.75, 0));
    const chipRingGeo = this._track(new THREE.TorusGeometry(1.08, 0.11, 8, 24));

    this.casinoLandmarks = [];
    casinoDefs.forEach((def, idx) => {
      const root = new THREE.Group();
      root.position.set(def.x, 0, def.z);
      root.rotation.y = def.rotY;

      // Golden & hot-pink pulsing entry rings on pavement (y = 0.08)
      const goldRingMat = this._track(
        new THREE.MeshBasicMaterial({
          color: '#ffd84d',
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const pinkRingMat = this._track(
        new THREE.MeshBasicMaterial({
          color: '#ff2a85',
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const outerRing = new THREE.Mesh(outerRingGeo, goldRingMat);
      outerRing.position.y = 0.08;
      const innerRing = new THREE.Mesh(innerRingGeo, pinkRingMat);
      innerRing.position.y = 0.09;
      root.add(outerRing, innerRing);

      // Art Deco golden-pink entrance arch pillars & marquee beam
      const halfSpan = def.span * 0.5;
      const pillarGeo = this._track(new THREE.BoxGeometry(0.72, def.h, 0.72));
      const stripGeo = this._track(new THREE.BoxGeometry(0.16, def.h - 0.3, 0.82));
      for (const side of [-1, 1]) {
        const px = side * halfSpan;
        const pillar = new THREE.Mesh(pillarGeo, decoBodyMat);
        pillar.position.set(px, def.h * 0.5, 0);
        const strip = new THREE.Mesh(stripGeo, pinkMat);
        strip.position.set(px, def.h * 0.5, 0);
        const finial = new THREE.Mesh(orbGeo, goldMat);
        finial.position.set(px, def.h + 0.45, 0);
        root.add(pillar, strip, finial);
      }

      const beamW = def.span + 1.1;
      const beam = new THREE.Mesh(this._track(new THREE.BoxGeometry(beamW, 1.4, 0.86)), decoBodyMat);
      beam.position.set(0, def.h + 0.35, 0);
      const topTrim = new THREE.Mesh(this._track(new THREE.BoxGeometry(beamW + 0.2, 0.16, 0.96)), goldMat);
      topTrim.position.set(0, def.h + 1.12, 0);
      const botTrim = new THREE.Mesh(this._track(new THREE.BoxGeometry(beamW + 0.2, 0.14, 0.96)), pinkMat);
      botTrim.position.set(0, def.h - 0.42, 0);
      root.add(beam, topTrim, botTrim);

      // Double-sided glowing "CASINO • [K] ENTER" marquee sign
      const signTex = this._track(createCasinoMarqueeTexture(def.name));
      const signMat = this._track(new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }));
      const signW = Math.min(beamW - 0.7, 9.5);
      const signGeo = this._track(new THREE.PlaneGeometry(signW, 1.32));
      const frontSign = new THREE.Mesh(signGeo, signMat);
      frontSign.position.set(0, def.h + 0.35, 0.46);
      const backSign = new THREE.Mesh(signGeo, signMat);
      backSign.position.set(0, def.h + 0.35, -0.46);
      backSign.rotation.y = Math.PI;
      root.add(frontSign, backSign);

      // Rotating floating 3D neon diamond & golden poker-chip halo above the entrance
      const emblemPivot = new THREE.Group();
      const emblemBaseY = def.h + 2.35;
      emblemPivot.position.set(0, emblemBaseY, 0);
      const diamond = new THREE.Mesh(diamondGeo, pinkMat);
      const chipHalo = new THREE.Mesh(chipRingGeo, goldMat);
      chipHalo.rotation.x = 0.35;
      emblemPivot.add(diamond, chipHalo);
      root.add(emblemPivot);

      this.group.add(root);
      this.casinoLandmarks.push({
        id: def.id,
        x: def.x,
        z: def.z,
        emblemPivot,
        emblemBaseY,
        outerRing,
        innerRing,
        goldRingMat,
        pinkRingMat,
        phase: idx * 1.85,
      });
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
    const beam = new THREE.Mesh(this._track(new THREE.CylinderGeometry(2.2, 2.2, 46, 18, 1, true)), beamMat);
    beam.position.y = 23;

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
        new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ffb347', emissiveIntensity: 2.0 })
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

  _buildCustomGpsBeacon() {
    const g = new THREE.Group();
    const outerBeamMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff2e97',
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      })
    );
    const outerBeam = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(1.15, 1.55, 165, 20, 1, true)),
      outerBeamMat
    );
    outerBeam.position.y = 82.5;

    const coreBeamMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff85c8',
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      })
    );
    const coreBeam = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(0.38, 0.56, 165, 14, 1, true)),
      coreBeamMat
    );
    coreBeam.position.y = 82.5;

    const innerRingMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff2e97',
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const innerRing = new THREE.Mesh(this._track(new THREE.RingGeometry(1.55, 2.05, 32)), innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.16;

    const outerRingMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff77be',
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const outerRing = new THREE.Mesh(this._track(new THREE.RingGeometry(2.45, 2.95, 32)), outerRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.14;

    const pinGroup = new THREE.Group();
    pinGroup.position.y = 3.5;

    const pinMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ff2e97',
        emissive: '#ff2e97',
        emissiveIntensity: 2.3,
        roughness: 0.18,
        metalness: 0.35,
      })
    );
    const pinHighlightMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ffcce8',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const upperDiamond = new THREE.Mesh(this._track(new THREE.OctahedronGeometry(0.75, 0)), pinMat);
    upperDiamond.scale.set(0.95, 1.15, 0.95);
    upperDiamond.position.y = 0.55;
    const arrowTip = new THREE.Mesh(this._track(new THREE.ConeGeometry(0.62, 1.35, 6)), pinMat);
    arrowTip.rotation.x = Math.PI;
    arrowTip.position.y = -0.68;
    const pinHalo = new THREE.Mesh(this._track(new THREE.TorusGeometry(1.05, 0.06, 8, 24)), pinHighlightMat);
    pinHalo.rotation.x = Math.PI / 2;
    pinHalo.position.y = 0.25;

    pinGroup.add(upperDiamond, arrowTip, pinHalo);
    g.add(outerBeam, coreBeam, innerRing, outerRing, pinGroup);
    g.visible = false;
    this.gpsBeacon = g;
    this._gpsBeaconParts = {
      outerBeam,
      coreBeam,
      outerBeamMat,
      innerRing,
      outerRing,
      outerRingMat,
      pinGroup,
    };
    this.group.add(g);
  }

  setCustomWaypoint(wp) {
    if (!this.gpsBeacon) return;
    if (wp && Number.isFinite(wp.x) && Number.isFinite(wp.z)) {
      this.gpsBeacon.position.set(wp.x, 0, wp.z);
      this.gpsBeacon.visible = true;
    } else {
      this.gpsBeacon.visible = false;
    }
  }

  syncPickups(pickupsList) {
    if (!Array.isArray(pickupsList)) return;
    for (const pk of pickupsList) {
      const mesh = this.pickupMeshes.get(pk.id);
      if (mesh) mesh.visible = Boolean(pk.active);
    }
  }

  // =========================================================================
  // 12. INSTANCED SWAYING TROPICAL MIAMI PALM TREES & GOOSENECK STREETLAMPS (1KM)
  // =========================================================================
  _buildInstancedPalms() {
    const positions = [];

    // 1km East & West Island Avenues: Ocean Drive (305), Washington Ave (195), Bayshore (-195), Mainland (-305)
    for (let z = -370; z <= 370; z += 24) {
      const nearStreet = ROADS.horizontal.some((h) => Math.abs(z - h.z) < 14);
      if (!nearStreet) {
        positions.push({ x: 321.5, z }); // Lummus Park beachside palms
        positions.push({ x: 294.2, z }); // Ocean Drive west sidewalk palms
        positions.push({ x: 184.0, z }); // Washington Ave west bayfront palms
        positions.push({ x: -183.5, z }); // West Island Bayshore waterfront palms
        if (z < 260) {
          positions.push({ x: -294.2, z }); // Mainland Ave east sidewalk palms (stop before airport!)
        }
      }
      if (z % 48 === 0 && Math.abs(z + 95) > 16 && Math.abs(z - 148) > 18 && Math.abs(z - 210) > 18 && z < 355) {
        positions.push({ x: 334.5, z: z + 8 }); // Golden Solmar Beach edge palms
      }
    }

    // Orchid Key royal palm perimeter & Marlow House flanking palms!
    const starfishPalms = [
      { x: -24, z: 58 },
      { x: 24, z: 58 },
      { x: -34, z: 22 },
      { x: 34, z: 22 },
      { x: -78, z: 42 },
      { x: 78, z: 42 },
      { x: -82, z: 66 },
      { x: 82, z: 66 },
      { x: -82, z: 94 },
      { x: 82, z: 94 },
      { x: -70, z: 120 },
      { x: 70, z: 120 },
      { x: -18, z: 136 },
      { x: 18, z: 136 },
      // Fairway Cay North & South Golf Island perimeter palms
      { x: -44, z: -188 },
      { x: 0, z: -202 },
      { x: 44, z: -186 },
      { x: -46, z: -102 },
      { x: 48, z: -98 },
      { x: -38, z: -58 },
      { x: 38, z: -56 },
      // Studio Cay studio palms
      { x: -44, z: -332 },
      { x: 44, z: -330 },
      { x: -44, z: -264 },
      { x: 44, z: -264 },
      // Key Solmar Island tropical palm plaza & resort waterfront palms
      { x: -34, z: 525 },
      { x: 34, z: 525 },
      { x: -24, z: 544 },
      { x: 24, z: 544 },
      { x: -46, z: 542 },
      { x: 46, z: 542 },
      { x: -38, z: 584 },
      { x: 38, z: 584 },
      { x: -22, z: 604 },
      { x: 22, z: 604 },
      { x: -56, z: 590 },
      { x: 56, z: 590 },
    ];
    positions.push(...starfishPalms);

    // 4 NEW Expansion Islands Tropical Palm Lines (same single InstancedMesh -> 0 extra GPU draw calls!)
    // Paradise Island boulevards & golden eastern beach
    for (let z = -390; z <= 390; z += 40) {
      if (Math.abs(z + 165) < 16 || Math.abs(z - 222) < 16) continue;
      positions.push({ x: 772, z });
      positions.push({ x: 938, z });
      positions.push({ x: 1138, z });
    }
    // North Bay Resort Keys & South Solmar Keys palm-lined oceanfront promenades
    for (let x = -420; x <= 420; x += 48) {
      if (Math.abs(x) < 20 || Math.abs(x - 305) < 20 || Math.abs(x + 305) < 20) continue;
      positions.push({ x, z: -992 });
      positions.push({ x, z: -1242 });
      positions.push({ x, z: 1002 });
      positions.push({ x, z: 1244 });
    }

    // Filter out any palm in water, Mt. Solmar Highlands slopes, near Quick Coat, gas stations, dealerships, roads, Meridian dancefloor patio, stunt ramps, or inside buildings!
    const filtered = positions.filter((p) => {
      if (!isPointOnLand(p.x, p.z, 3.0)) return false;
      if (getTerrainHeight(p.x, p.z) > 0.5) return false;
      if (!this._isClearOfStructures(p.x, p.z, 2.0, { checkRoads: false })) return false;
      if (isOnAnyRoad(p.x, p.z, 1.0)) return false;
      if (Math.hypot(p.x - 276, p.z + 102) < 16) return false;
      if (Math.hypot(p.x - 322, p.z - 78) < 16) return false;
      if (Math.hypot(p.x - 332, p.z - 405) < 14) return false;
      return true;
    });

    const count = filtered.length;
    const barkTex = this._track(createPalmBarkTexture());

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.22, 2.8, 0.08),
      new THREE.Vector3(0.55, 5.7, 0.14),
      new THREE.Vector3(0.82, 8.4, 0.18),
    ]);
    const trunkGeo = this._track(new THREE.TubeGeometry(trunkCurve, 10, 0.24, 7, false));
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
    const trunkMat = this._track(new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.88 }));

    const singleFrondGeo = new THREE.PlaneGeometry(3.75, 1.48, 12, 2);
    const fPos = singleFrondGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const fx = fPos.getX(i) + 1.875;
      const fw = fPos.getY(i);
      const t = fx / 3.75;
      const arch = Math.sin(t * Math.PI * 0.78) * 0.85 - t * t * 1.25;
      const vFold = -Math.abs(fw) * (0.22 + 0.36 * t);
      fPos.setXYZ(i, fx, arch + vFold, fw);
    }
    singleFrondGeo.computeVertexNormals();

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
      rotMat.makeRotationY(fd.angle).multiply(new THREE.Matrix4().makeRotationZ(fd.tilt));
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
    canopyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uPalmTime = this.palmUniforms.uPalmTime;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>\nuniform float uPalmTime;`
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

    const trunks = this._track(new THREE.InstancedMesh(trunkGeo, trunkMat, count));
    const canopies = this._track(new THREE.InstancedMesh(canopyGeo, canopyMat, count));
    trunks.castShadow = true;
    canopies.castShadow = true;

    const dummy = new THREE.Object3D();
    filtered.forEach((p, i) => {
      const scale = 0.86 + ((i * 19) % 36) / 100;
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      canopies.setMatrixAt(i, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    this.group.add(trunks, canopies);
  }

  _buildTropicalPromenadeHedgesAndSurf() {
    // 1. Lush Tropical Bougainvillea & Hibiscus Shrub Hedges (EXACTLY 2 InstancedMesh draw calls!)
    const candidates = [];

    // A. Lummus Park lush promenade hedges (x = 316..326) bordering boardwalk & beach curb
    for (let z = -370; z <= 370; z += 5.8) {
      if (ROADS.horizontal.some((h) => Math.abs(z - h.z) < h.width * 0.5 + 3.8)) continue;
      if (Math.abs(z - 78) < 12) continue; // Keep ramp-ocean-drive launch gap wide open
      if ([-230, -102, 20, 148, 274].some((sz) => Math.abs(z - sz) < 4.5)) continue; // Beach access stairways
      if (Math.abs(z - 18) < 6.0) continue; // Rampage icon at (326, 18)
      candidates.push({ x: 317.6, z, s: 0.92 + ((Math.abs(Math.round(z)) % 5) * 0.06) });
      if (Math.round(z) % 2 === 0) {
        candidates.push({ x: 325.2, z: z + 2.2, s: 0.86 + ((Math.abs(Math.round(z)) % 4) * 0.07) });
      }
    }

    // B. Ocean Drive Hotel Frontage Planter Hedges (hugging hotel wing facades, clear of doorways & sidewalk)
    const oceanDriveBuildings = [
      'ei-northpoint',
      'ei-vp-hotel',
      'ei-malibu',
      'ei-washmall',
      'ei-oceanview',
      'ei-kenoffice',
    ];
    for (const id of oceanDriveBuildings) {
      const b = BUILDINGS.find((item) => item.id === id);
      if (!b) continue;
      const hx = b.x + b.w * 0.5 + 1.4;
      const halfD = b.d * 0.5;
      for (const dz of [-halfD + 2.8, -halfD + 6.6, halfD - 6.6, halfD - 2.8]) {
        if (Math.abs(dz) < 7.2) continue; // Keep central hotel entrance / Ocean View porch clear
        candidates.push({ x: hx, z: b.z + dz, s: 0.98 });
      }
    }

    // C. Marlow House Forecourt Wings & Villa Driveway Borders (Orchid Key)
    for (const sx of [-1, 1]) {
      for (const ox of [13.5, 17.5, 21.5]) {
        candidates.push({ x: sx * ox, z: 50.4, s: 1.05 });
      }
      for (const vz of [53.8, 57.4, 65.8]) {
        candidates.push({ x: sx * 23.6, z: vz, s: 1.02 });
      }
      for (let vz = 92; vz <= 127; vz += 5.0) {
        candidates.push({ x: sx * 6.4, z: vz, s: 0.96 });
      }
    }

    const hedges = candidates.filter((p) => {
      if (!isPointOnLand(p.x, p.z, 1.4)) return false;
      if (!this._isClearOfStructures(p.x, p.z, 1.2)) return false;
      for (const v of INITIAL_VEHICLES) {
        if (Math.hypot(p.x - v.x, p.z - v.z) < 4.2) return false;
      }
      for (const sp of SAFE_SPAWNS) {
        if (Math.hypot(p.x - sp.x, p.z - sp.z) < 4.0) return false;
      }
      for (const pk of INITIAL_PICKUPS) {
        if (Math.hypot(p.x - pk.x, p.z - pk.z) < 3.0) return false;
      }
      return true;
    });

    if (hedges.length > 0) {
      const mergeGeos = (parts) => {
        const pos = [];
        const norm = [];
        const v = new THREE.Vector3();
        const n = new THREE.Vector3();
        const m = new THREE.Matrix4();
        const nMat = new THREE.Matrix3();
        for (const pt of parts) {
          const g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo;
          m.makeTranslation(pt.x, pt.y, pt.z).scale(new THREE.Vector3(pt.sx, pt.sy, pt.sz));
          nMat.getNormalMatrix(m);
          const pa = g.attributes.position;
          const na = g.attributes.normal;
          for (let i = 0; i < pa.count; i++) {
            v.set(pa.getX(i), pa.getY(i), pa.getZ(i)).applyMatrix4(m);
            n.set(na.getX(i), na.getY(i), na.getZ(i)).applyMatrix3(nMat).normalize();
            pos.push(v.x, v.y, v.z);
            norm.push(n.x, n.y, n.z);
          }
          if (g !== pt.geo) g.dispose();
          pt.geo.dispose();
        }
        const merged = this._track(new THREE.BufferGeometry());
        merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        merged.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
        return merged;
      };

      const bushGeo = mergeGeos([
        { geo: new THREE.IcosahedronGeometry(0.72, 1), x: 0, y: 0.56, z: 0, sx: 1.25, sy: 0.92, sz: 1.15 },
        { geo: new THREE.IcosahedronGeometry(0.56, 1), x: -0.52, y: 0.44, z: 0.16, sx: 1.0, sy: 0.85, sz: 1.05 },
        { geo: new THREE.IcosahedronGeometry(0.54, 1), x: 0.54, y: 0.42, z: -0.14, sx: 1.0, sy: 0.85, sz: 1.0 },
      ]);
      const flowerGeo = mergeGeos([
        { geo: new THREE.IcosahedronGeometry(0.22, 0), x: -0.35, y: 0.92, z: 0.32, sx: 1.1, sy: 0.85, sz: 1.1 },
        { geo: new THREE.IcosahedronGeometry(0.24, 0), x: 0.22, y: 1.05, z: -0.12, sx: 1.15, sy: 0.9, sz: 1.1 },
        { geo: new THREE.IcosahedronGeometry(0.2, 0), x: 0.62, y: 0.74, z: 0.24, sx: 1.0, sy: 0.85, sz: 1.0 },
        { geo: new THREE.IcosahedronGeometry(0.21, 0), x: -0.68, y: 0.72, z: -0.18, sx: 1.0, sy: 0.85, sz: 1.0 },
        { geo: new THREE.IcosahedronGeometry(0.19, 0), x: 0.05, y: 0.82, z: 0.58, sx: 1.1, sy: 0.85, sz: 0.95 },
        { geo: new THREE.IcosahedronGeometry(0.2, 0), x: -0.12, y: 0.96, z: -0.52, sx: 1.05, sy: 0.85, sz: 1.0 },
      ]);

      const bushMat = this._track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 }));
      const flowerMat = this._track(
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: '#3b0724',
          emissiveIntensity: 0.16,
          roughness: 0.54,
        })
      );

      const bushInst = this._track(new THREE.InstancedMesh(bushGeo, bushMat, hedges.length));
      const flowerInst = this._track(new THREE.InstancedMesh(flowerGeo, flowerMat, hedges.length));
      bushInst.castShadow = true;
      bushInst.receiveShadow = true;
      flowerInst.castShadow = false;

      const dummy = new THREE.Object3D();
      const tmpColor = new THREE.Color();
      const greenShades = ['#15803d', '#166534', '#1b7a42', '#14532d'];
      const flowerShades = ['#ff2a85', '#ff5fa2', '#f43f5e', '#fb7185', '#e11d48', '#d946ef'];

      hedges.forEach((h, i) => {
        dummy.position.set(h.x, 0, h.z);
        dummy.rotation.set(0, (i * 1.17) % (Math.PI * 2), 0);
        dummy.scale.set(h.s, h.s * (0.94 + (i % 3) * 0.06), h.s);
        dummy.updateMatrix();
        bushInst.setMatrixAt(i, dummy.matrix);
        flowerInst.setMatrixAt(i, dummy.matrix);

        tmpColor.set(greenShades[i % greenShades.length]);
        bushInst.setColorAt(i, tmpColor);
        tmpColor.set(flowerShades[i % flowerShades.length]);
        flowerInst.setColorAt(i, tmpColor);
      });

      bushInst.instanceMatrix.needsUpdate = true;
      if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
      bushInst.computeBoundingSphere();
      flowerInst.instanceMatrix.needsUpdate = true;
      if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
      flowerInst.computeBoundingSphere();
      this.group.add(bushInst, flowerInst);
    }

    // 2. Animated Translucent White Ocean Surf Foam Waves along Solmar Beach's Golden Atlantic Shoreline
    const shorePts = [
      new THREE.Vector3(482, 0, -715),
      new THREE.Vector3(500, 0, -560),
      new THREE.Vector3(505, 0, -340),
      new THREE.Vector3(505, 0, -120),
      new THREE.Vector3(502, 0, 40),
      new THREE.Vector3(498, 0, 200),
      new THREE.Vector3(492, 0, 360),
      new THREE.Vector3(486, 0, 520),
      new THREE.Vector3(468, 0, 655),
    ];
    const shoreCurve = new THREE.CatmullRomCurve3(shorePts);
    const segs = 84;
    const foamTex = this._track(createSurfFoamTexture());
    foamTex.repeat.set(34, 1);

    const buildSurfRibbon = (innerOff, outerOff, innerY, outerY) => {
      const positions = [];
      const uvs = [];
      const indices = [];
      const tangent = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const p = shoreCurve.getPoint(t);
        shoreCurve.getTangent(t, tangent);
        // Outward east normal
        let nx = tangent.z;
        let nz = -tangent.x;
        const nl = Math.hypot(nx, nz) || 1;
        nx /= nl;
        nz /= nl;
        if (nx < 0) {
          nx = -nx;
          nz = -nz;
        }
        positions.push(p.x + nx * innerOff, innerY, p.z + nz * innerOff);
        positions.push(p.x + nx * outerOff, outerY, p.z + nz * outerOff);
        uvs.push(t, 0, t, 1);
        if (i < segs) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = this._track(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const surfGeo1 = buildSurfRibbon(6.8, 13.8, -0.48, -0.66);
    const surfGeo2 = buildSurfRibbon(6.1, 12.2, -0.45, -0.64);

    const surfMat1 = this._track(
      new THREE.MeshStandardMaterial({
        map: foamTex,
        color: '#ffffff',
        emissive: '#dff6ff',
        emissiveIntensity: 0.24,
        transparent: true,
        opacity: 0.72,
        roughness: 0.62,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const surfMat2 = this._track(
      new THREE.MeshStandardMaterial({
        map: foamTex,
        color: '#f0fcff',
        emissive: '#bae6fd',
        emissiveIntensity: 0.18,
        transparent: true,
        opacity: 0.48,
        roughness: 0.65,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    const surfMesh1 = new THREE.Mesh(surfGeo1, surfMat1);
    const surfMesh2 = new THREE.Mesh(surfGeo2, surfMat2);
    surfMesh1.renderOrder = 2;
    surfMesh2.renderOrder = 3;
    this.group.add(surfMesh1, surfMesh2);
    this.surfWaves.push(
      { mesh: surfMesh1, mat: surfMat1, tex: foamTex, phase: 0.0, ampX: 1.5, baseOpacity: 0.66 },
      { mesh: surfMesh2, mat: surfMat2, tex: null, phase: 2.3, ampX: 1.35, baseOpacity: 0.50 }
    );
  }

  _buildOceanDriveCafesAndSurfboards() {
    const mergeParts = (parts) => {
      const pos = [];
      const norm = [];
      const v = new THREE.Vector3();
      const n = new THREE.Vector3();
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const s = new THREE.Vector3();
      const nMat = new THREE.Matrix3();
      for (const pt of parts) {
        const g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo;
        e.set(pt.rx || 0, pt.ry || 0, pt.rz || 0);
        q.setFromEuler(e);
        s.set(pt.sx || 1, pt.sy || 1, pt.sz || 1);
        m.compose(new THREE.Vector3(pt.x || 0, pt.y || 0, pt.z || 0), q, s);
        nMat.getNormalMatrix(m);
        const pa = g.attributes.position;
        const na = g.attributes.normal;
        for (let i = 0; i < pa.count; i++) {
          v.set(pa.getX(i), pa.getY(i), pa.getZ(i)).applyMatrix4(m);
          n.set(na.getX(i), na.getY(i), na.getZ(i)).applyMatrix3(nMat).normalize();
          pos.push(v.x, v.y, v.z);
          norm.push(n.x, n.y, n.z);
        }
        if (g !== pt.geo) g.dispose();
        pt.geo.dispose();
      }
      const merged = this._track(new THREE.BufferGeometry());
      merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      merged.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
      return merged;
    };

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    // 1. 1986 Ocean Drive Pastel Sidewalk Cafe Patios (InstancedMesh — ZERO PointLights)
    // Placed along the wide western Ocean Drive promenade (x = 280.5), strictly clear of hotel AABBs
    // (maxX <= 273), horizontal roads (z = 78 w18, z = -38 w14), Palmetto Beach Snack Bar (278, 128),
    // and Courier's spawn (288, 148).
    const cafeZs = [114, 134, 166, 178, 92, 56, 38, 4, -18, -56, -78, -118];
    const cafePlacements = cafeZs
      .map((z) => ({ x: 280.5, z }))
      .filter((p) => {
        if (!isPointOnLand(p.x, p.z, 1.5)) return false;
        if (!this._isClearOfStructures(p.x, p.z, 2.0)) return false;
        if (Math.hypot(p.x - 288, p.z - 148) < 8.0) return false;
        if (Math.hypot(p.x - 278, p.z - 128) < 4.5) return false;
        if (Math.hypot(p.x - 278, p.z - 186) < 4.5) return false;
        return true;
      });

    if (cafePlacements.length > 0) {
      const patioColors = ['#ff5fa2', '#00f0ff', '#ffd84d', '#fb7185'];
      const pCount = cafePlacements.length;

      // Sculpted Art Deco white pedestal + round bistro tabletop (single LatheGeometry)
      const tableProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.34, 0.0),
        new THREE.Vector2(0.34, 0.05),
        new THREE.Vector2(0.13, 0.1),
        new THREE.Vector2(0.06, 0.15),
        new THREE.Vector2(0.055, 0.69),
        new THREE.Vector2(0.66, 0.72),
        new THREE.Vector2(0.68, 0.755),
        new THREE.Vector2(0.66, 0.79),
        new THREE.Vector2(0.0, 0.79),
      ];
      const tableGeo = this._track(new THREE.LatheGeometry(tableProfile, 14));
      const tableMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#fdfaf5', roughness: 0.38, metalness: 0.08 })
      );
      const tableInst = this._track(new THREE.InstancedMesh(tableGeo, tableMat, pCount));
      tableInst.castShadow = true;
      tableInst.receiveShadow = true;

      // Twin chrome-and-pastel retro cafe chairs
      const chairFrameGeo = mergeParts([
        { geo: new THREE.CylinderGeometry(0.018, 0.015, 0.44, 6), x: -0.17, y: 0.22, z: -0.17 },
        { geo: new THREE.CylinderGeometry(0.018, 0.015, 0.44, 6), x: 0.17, y: 0.22, z: -0.17 },
        { geo: new THREE.CylinderGeometry(0.018, 0.015, 0.44, 6), x: -0.17, y: 0.22, z: 0.17 },
        { geo: new THREE.CylinderGeometry(0.018, 0.015, 0.44, 6), x: 0.17, y: 0.22, z: 0.17 },
        { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), x: -0.17, y: 0.66, z: -0.17 },
        { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), x: 0.17, y: 0.66, z: -0.17 },
        { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), x: 0, y: 0.88, z: -0.17, rz: Math.PI / 2 },
      ]);
      const chairPadGeo = mergeParts([
        { geo: new THREE.BoxGeometry(0.38, 0.055, 0.38), x: 0, y: 0.455, z: 0 },
        { geo: new THREE.BoxGeometry(0.36, 0.23, 0.045), x: 0, y: 0.73, z: -0.165 },
      ]);
      const chromeMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.82, roughness: 0.22 })
      );
      const chairPadMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.56 })
      );
      const chairFrameInst = this._track(new THREE.InstancedMesh(chairFrameGeo, chromeMat, pCount * 2));
      const chairPadInst = this._track(new THREE.InstancedMesh(chairPadGeo, chairPadMat, pCount * 2));
      chairFrameInst.castShadow = false;
      chairPadInst.castShadow = true;

      // Umbrella pole & tilted octagonal pastel striped canopy
      const poleGeo = this._track(new THREE.CylinderGeometry(0.036, 0.042, 2.38, 8));
      poleGeo.translate(0, 1.24, 0);
      const canopyGeo = this._track(new THREE.ConeGeometry(1.42, 0.56, 8));
      canopyGeo.translate(0, 2.48, 0);
      const umbrellaTex = this._track(createUmbrellaTexture());
      const canopyMat = this._track(
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          map: umbrellaTex,
          roughness: 0.52,
          side: THREE.DoubleSide,
        })
      );
      const poleInst = this._track(new THREE.InstancedMesh(poleGeo, chromeMat, pCount));
      const canopyInst = this._track(new THREE.InstancedMesh(canopyGeo, canopyMat, pCount));
      poleInst.castShadow = false;
      canopyInst.castShadow = true;

      cafePlacements.forEach((p, i) => {
        const hex = patioColors[i % patioColors.length];
        tmpColor.set(hex);

        dummy.position.set(p.x, 0, p.z);
        dummy.rotation.set(0, (i * 0.42) % (Math.PI * 2), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tableInst.setMatrixAt(i, dummy.matrix);

        // Playful slight tilt on umbrella pole + octagonal canopy
        const tiltX = i % 2 === 0 ? 0.08 : -0.07;
        const tiltZ = i % 3 === 0 ? -0.08 : 0.06;
        dummy.position.set(p.x, 0, p.z);
        dummy.rotation.set(tiltX, (i * 0.65) % (Math.PI * 2), tiltZ);
        dummy.updateMatrix();
        poleInst.setMatrixAt(i, dummy.matrix);
        canopyInst.setMatrixAt(i, dummy.matrix);
        canopyInst.setColorAt(i, tmpColor);

        for (let side = 0; side < 2; side++) {
          const ci = i * 2 + side;
          const dz = side === 0 ? -0.92 : 0.92;
          const dx = side === 0 ? 0.1 : -0.1;
          const yaw = (side === 0 ? 0 : Math.PI) + (side === 0 ? 0.18 : -0.18);
          dummy.position.set(p.x + dx, 0, p.z + dz);
          dummy.rotation.set(0, yaw, 0);
          dummy.updateMatrix();
          chairFrameInst.setMatrixAt(ci, dummy.matrix);
          chairPadInst.setMatrixAt(ci, dummy.matrix);
          chairPadInst.setColorAt(ci, tmpColor);
        }
      });

      tableInst.instanceMatrix.needsUpdate = true;
      chairFrameInst.instanceMatrix.needsUpdate = true;
      chairPadInst.instanceMatrix.needsUpdate = true;
      if (chairPadInst.instanceColor) chairPadInst.instanceColor.needsUpdate = true;
      poleInst.instanceMatrix.needsUpdate = true;
      canopyInst.instanceMatrix.needsUpdate = true;
      if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
      tableInst.computeBoundingSphere();
      chairFrameInst.computeBoundingSphere();
      chairPadInst.computeBoundingSphere();
      poleInst.computeBoundingSphere();
      canopyInst.computeBoundingSphere();
      this.group.add(tableInst, chairFrameInst, chairPadInst, poleInst, canopyInst);
    }

    // 2. Colorful 1986 Retro Surfboards on Golden Solmar Beach Sand (InstancedMesh — ZERO PointLights)
    const surfSpots = [
      { x: 356, z: 190 },
      { x: 360, z: 172 },
      { x: 349, z: 134 },
      { x: 359, z: 118 },
      { x: 352, z: 92 },
      { x: 357, z: 64 },
      { x: 346, z: 28 },
      { x: 362, z: -8 },
      { x: 346, z: -42 },
      { x: 344, z: -88 },
      { x: 362, z: -135 },
      { x: 346, z: -185 },
      { x: 361, z: 245 },
      { x: 346, z: 290 },
    ].filter(
      (p) =>
        p.x >= 336 &&
        p.x <= 396 &&
        isPointOnLand(p.x, p.z, 2.0) &&
        this._isClearOfStructures(p.x, p.z, 2.0)
    );

    if (surfSpots.length > 0) {
      const surfShape = new THREE.Shape();
      surfShape.moveTo(0, 0);
      surfShape.quadraticCurveTo(0.31, 0.5, 0.27, 1.32);
      surfShape.quadraticCurveTo(0.17, 1.86, 0, 2.1);
      surfShape.quadraticCurveTo(-0.17, 1.86, -0.27, 1.32);
      surfShape.quadraticCurveTo(-0.31, 0.5, 0, 0);

      const surfGeo = this._track(
        new THREE.ExtrudeGeometry(surfShape, {
          depth: 0.065,
          bevelEnabled: true,
          bevelThickness: 0.016,
          bevelSize: 0.016,
          bevelSegments: 2,
          curveSegments: 12,
        })
      );
      surfGeo.translate(0, 0, -0.0325);

      const surfTex = this._track(createSurfboardTexture());
      const surfMat = this._track(
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          map: surfTex,
          roughness: 0.24,
          metalness: 0.08,
        })
      );
      const surfInst = this._track(new THREE.InstancedMesh(surfGeo, surfMat, surfSpots.length));
      surfInst.castShadow = true;
      surfInst.receiveShadow = false;

      const surfColors = ['#ff2a85', '#00f0ff', '#ffd84d', '#52e685', '#fb7185', '#c084fc'];
      surfSpots.forEach((sp, i) => {
        // Playful 8°–16° tilt angles stuck vertically into golden sand
        const tiltRad = ((8 + ((i * 3) % 9)) * Math.PI) / 180;
        const tiltSign = i % 2 === 0 ? 1 : -1;
        dummy.position.set(sp.x, -0.18, sp.z);
        dummy.rotation.set(tiltSign * tiltRad * 0.55, (i * 0.92) % (Math.PI * 2), -tiltSign * tiltRad);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        surfInst.setMatrixAt(i, dummy.matrix);
        tmpColor.set(surfColors[i % surfColors.length]);
        surfInst.setColorAt(i, tmpColor);
      });

      surfInst.instanceMatrix.needsUpdate = true;
      if (surfInst.instanceColor) surfInst.instanceColor.needsUpdate = true;
      surfInst.computeBoundingSphere();
      this.group.add(surfInst);
    }
  }

  _buildViceAtmosphereDetails() {
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    // 1. Warm Golden Streetlamp Sidewalk Glow Pools (InstancedMesh — ZERO PointLights!)
    let lampGlowTex;
    if (typeof document !== 'undefined') {
      const gc = document.createElement('canvas');
      gc.width = 128;
      gc.height = 128;
      const gctx = gc.getContext('2d');
      if (gctx) {
        const grad = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
        grad.addColorStop(0.0, 'rgba(255, 244, 206, 1.0)');
        grad.addColorStop(0.32, 'rgba(255, 198, 112, 0.62)');
        grad.addColorStop(0.68, 'rgba(255, 152, 76, 0.18)');
        grad.addColorStop(1.0, 'rgba(255, 130, 60, 0.0)');
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, 128, 128);
      }
      lampGlowTex = this._track(new THREE.CanvasTexture(gc));
      lampGlowTex.colorSpace = THREE.SRGBColorSpace;
    } else {
      lampGlowTex = this._track(_createFallbackWhiteTexture());
    }

    const lampPoolPositions = [];
    for (let z = -364; z <= 364; z += 34) {
      if (ROADS.horizontal.some((h) => Math.abs(z - h.z) < 14)) continue;
      lampPoolPositions.push({ x: 314.2 - 1.35, z }); // Ocean Drive east
      lampPoolPositions.push({ x: 295.8 + 1.35, z }); // Ocean Drive west
      lampPoolPositions.push({ x: 204.2 - 1.35, z }); // Washington Ave east
      if (z <= 338) {
        lampPoolPositions.push({ x: -185.8 - 1.35, z }); // Downtown Bayshore Blvd
      }
      lampPoolPositions.push({ x: -295.8 - 1.35, z }); // Downtown Mainland Ave
    }

    if (lampPoolPositions.length > 0) {
      const poolGeo = this._track(new THREE.CircleGeometry(6.8, 18));
      poolGeo.rotateX(-Math.PI / 2);
      const poolMat = this._track(
        new THREE.MeshBasicMaterial({
          map: lampGlowTex,
          color: '#ffbe66',
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const poolInst = this._track(new THREE.InstancedMesh(poolGeo, poolMat, lampPoolPositions.length));
      poolInst.castShadow = false;
      poolInst.receiveShadow = false;
      lampPoolPositions.forEach((p, i) => {
        dummy.position.set(p.x, 0.045, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poolInst.setMatrixAt(i, dummy.matrix);
      });
      poolInst.instanceMatrix.needsUpdate = true;
      poolInst.computeBoundingSphere();
      this.group.add(poolInst);
      this.neonPointLights.push({ mat: poolMat, baseOpacity: 0.26 });
    }

    // 2. Iconic Vertical Neon Art Deco Hotel Blade Signs along Ocean Drive & Washington Ave
    const bladeDefs = [
      { id: 'ei-oceanview', label: 'OCEAN VIEW', dirX: -1, zOff: 0, y: 16.0, neon: '#ff2a85', accent: '#00f0ff' },
      { id: 'ei-kenoffice', label: 'CLEVELANDER', dirX: 1, zOff: 10.5, y: 11.4, neon: '#00f0ff', accent: '#ff2a85' },
      { id: 'ei-malibu', label: 'MERIDIAN', dirX: -1, zOff: 0, y: 12.6, neon: '#ff2a85', accent: '#00f0ff' },
      { id: 'ei-bayhotel-n', label: 'PALMS 86', dirX: 1, zOff: -10.5, y: 13.0, neon: '#ff4d94', accent: '#00f0ff' },
      { id: 'ei-washmall', label: 'ORCHID', dirX: 1, zOff: -11.5, y: 15.4, neon: '#00e5ff', accent: '#ff2a85' },
      { id: 'ei-vp-hotel', label: 'SOLMAR PLAZA', dirX: 1, zOff: 11.5, y: 16.0, neon: '#ff2a85', accent: '#00f0ff' },
    ];

    const bladeBodyGeo = this._track(new THREE.BoxGeometry(2.15, 11.6, 0.36));
    const bladeFaceGeo = this._track(new THREE.PlaneGeometry(1.98, 11.1));
    const bladeNeonEdgeGeo = this._track(new THREE.BoxGeometry(2.26, 11.82, 0.14));
    const bladeBodyMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1b1429', metalness: 0.65, roughness: 0.32 })
    );
    const framePinkMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ff2a85', emissive: '#ff2a85', emissiveIntensity: 1.9 })
    );
    const frameCyanMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00f0ff', emissiveIntensity: 1.9 })
    );
    this.neonAccentMats.push({ mat: framePinkMat, base: 1.9 }, { mat: frameCyanMat, base: 1.9 });

    for (const bd of bladeDefs) {
      const b = BUILDINGS.find((item) => item.id === bd.id);
      if (!b) continue;
      const tex = this._track(createHotelBladeSignTexture(bd.label, bd.neon, bd.accent));
      const faceMat = this._track(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 1.85,
          roughness: 0.25,
        })
      );
      this.neonAccentMats.push({ mat: faceMat, base: 1.85 });

      const bx = b.x + bd.dirX * (b.w * 0.5 + 1.08);
      const bz = b.z + bd.zOff;
      const bg = new THREE.Group();
      bg.position.set(bx, bd.y, bz);

      const body = new THREE.Mesh(bladeBodyGeo, bladeBodyMat);
      const frame = new THREE.Mesh(bladeNeonEdgeGeo, bd.neon === '#00f0ff' || bd.neon === '#00e5ff' ? frameCyanMat : framePinkMat);
      const faceF = new THREE.Mesh(bladeFaceGeo, faceMat);
      faceF.position.z = 0.20;
      const faceB = new THREE.Mesh(bladeFaceGeo, faceMat);
      faceB.rotation.y = Math.PI;
      faceB.position.z = -0.20;

      bg.add(body, frame, faceF, faceB);
      this.group.add(bg);
    }

    // 3. Lush Roadside Tropical Bougainvillea & Palm Planter Clusters (InstancedMesh — ZERO PointLights)
    const mergeParts = (parts) => {
      const pos = [];
      const norm = [];
      const v = new THREE.Vector3();
      const n = new THREE.Vector3();
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const s = new THREE.Vector3();
      const nMat = new THREE.Matrix3();
      for (const pt of parts) {
        const g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo;
        e.set(pt.rx || 0, pt.ry || 0, pt.rz || 0);
        q.setFromEuler(e);
        s.set(pt.sx || 1, pt.sy || 1, pt.sz || 1);
        m.compose(new THREE.Vector3(pt.x || 0, pt.y || 0, pt.z || 0), q, s);
        nMat.getNormalMatrix(m);
        const pa = g.attributes.position;
        const na = g.attributes.normal;
        for (let i = 0; i < pa.count; i++) {
          v.set(pa.getX(i), pa.getY(i), pa.getZ(i)).applyMatrix4(m);
          n.set(na.getX(i), na.getY(i), na.getZ(i)).applyMatrix3(nMat).normalize();
          pos.push(v.x, v.y, v.z);
          norm.push(n.x, n.y, n.z);
        }
        if (g !== pt.geo) g.dispose();
        pt.geo.dispose();
      }
      const merged = this._track(new THREE.BufferGeometry());
      merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      merged.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
      return merged;
    };

    const cafeAvoidZs = [114, 134, 166, 178, 92, 56, 38, 4, -18, -56, -78, -118];
    const planterCandidates = [];
    for (let z = -358; z <= 358; z += 24) {
      planterCandidates.push({ x: 291.2, z }); // Ocean Drive west promenade edge
      planterCandidates.push({ x: 207.2, z }); // Washington Ave east sidewalk
      planterCandidates.push({ x: 183.8, z }); // Washington Ave west sidewalk
    }

    const planters = planterCandidates.filter((p) => {
      if (!isPointOnLand(p.x, p.z, 2.0)) return false;
      if (!this._isClearOfStructures(p.x, p.z, 1.8)) return false;
      if (Math.hypot(p.x - 288, p.z - 148) < 9.0) return false; // Courier's Ocean View spawn
      if (Math.hypot(p.x - 276, p.z + 102) < 15.0) return false; // Meridian patio
      if (Math.hypot(p.x - 322, p.z - 78) < 15.0) return false; // Ocean Drive ramp
      if (Math.abs(p.x - 280.5) < 4.5 && cafeAvoidZs.some((cz) => Math.abs(p.z - cz) < 3.6)) return false;
      if (SAFE_SPAWNS.some((sp) => Math.hypot(p.x - sp.x, p.z - sp.z) < 5.0)) return false;
      if (INITIAL_VEHICLES.some((v) => Math.hypot(p.x - v.x, p.z - v.z) < 4.5)) return false;
      if (INITIAL_PICKUPS.some((pk) => Math.hypot(p.x - pk.x, p.z - pk.z) < 3.5)) return false;
      return true;
    });

    if (planters.length > 0) {
      const potGeo = mergeParts([
        { geo: new THREE.CylinderGeometry(0.86, 0.68, 0.52, 8), x: 0, y: 0.26, z: 0 },
        { geo: new THREE.CylinderGeometry(0.95, 0.90, 0.12, 8), x: 0, y: 0.54, z: 0 },
      ]);
      const shrubGeo = mergeParts([
        { geo: new THREE.IcosahedronGeometry(0.56, 1), x: 0, y: 0.88, z: 0, sx: 1.15, sy: 0.92, sz: 1.15 },
        { geo: new THREE.IcosahedronGeometry(0.38, 1), x: -0.34, y: 0.78, z: 0.22, sx: 1.0, sy: 0.85, sz: 1.0 },
        { geo: new THREE.IcosahedronGeometry(0.36, 1), x: 0.34, y: 0.76, z: -0.20, sx: 1.0, sy: 0.85, sz: 1.0 },
        // Splayed tropical mini-palm fronds
        { geo: new THREE.ConeGeometry(0.22, 0.95, 5), x: 0.28, y: 1.32, z: 0.0, rx: 0, rz: -0.68 },
        { geo: new THREE.ConeGeometry(0.22, 0.95, 5), x: -0.28, y: 1.32, z: 0.0, rx: 0, rz: 0.68 },
        { geo: new THREE.ConeGeometry(0.22, 0.95, 5), x: 0.0, y: 1.32, z: 0.28, rx: 0.68, rz: 0 },
        { geo: new THREE.ConeGeometry(0.22, 0.95, 5), x: 0.0, y: 1.32, z: -0.28, rx: -0.68, rz: 0 },
      ]);
      const bloomGeo = mergeParts([
        { geo: new THREE.IcosahedronGeometry(0.18, 0), x: -0.32, y: 1.10, z: 0.24 },
        { geo: new THREE.IcosahedronGeometry(0.20, 0), x: 0.26, y: 1.18, z: -0.18 },
        { geo: new THREE.IcosahedronGeometry(0.17, 0), x: 0.42, y: 0.92, z: 0.22 },
        { geo: new THREE.IcosahedronGeometry(0.18, 0), x: -0.38, y: 0.90, z: -0.26 },
        { geo: new THREE.IcosahedronGeometry(0.16, 0), x: 0.06, y: 1.26, z: 0.30 },
      ]);

      const potMat = this._track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 }));
      const shrubMat = this._track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84 }));
      const bloomMat = this._track(
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: '#4a062c',
          emissiveIntensity: 0.22,
          roughness: 0.50,
        })
      );

      const potInst = this._track(new THREE.InstancedMesh(potGeo, potMat, planters.length));
      const shrubInst = this._track(new THREE.InstancedMesh(shrubGeo, shrubMat, planters.length));
      const bloomInst = this._track(new THREE.InstancedMesh(bloomGeo, bloomMat, planters.length));
      potInst.castShadow = true;
      potInst.receiveShadow = true;
      shrubInst.castShadow = true;
      bloomInst.castShadow = false;

      const potColors = ['#e07a68', '#d96b57', '#e88d72'];
      const leafColors = ['#14532d', '#166534', '#15803d', '#1b7a42'];
      const bloomColors = ['#ff2a85', '#d946ef', '#e11d48', '#ff5fa2'];

      planters.forEach((p, i) => {
        const s = 0.92 + (i % 3) * 0.08;
        dummy.position.set(p.x, 0, p.z);
        dummy.rotation.set(0, (i * 1.13) % (Math.PI * 2), 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        potInst.setMatrixAt(i, dummy.matrix);
        shrubInst.setMatrixAt(i, dummy.matrix);
        bloomInst.setMatrixAt(i, dummy.matrix);

        tmpColor.set(potColors[i % potColors.length]);
        potInst.setColorAt(i, tmpColor);
        tmpColor.set(leafColors[i % leafColors.length]);
        shrubInst.setColorAt(i, tmpColor);
        tmpColor.set(bloomColors[i % bloomColors.length]);
        bloomInst.setColorAt(i, tmpColor);
      });

      potInst.instanceMatrix.needsUpdate = true;
      shrubInst.instanceMatrix.needsUpdate = true;
      bloomInst.instanceMatrix.needsUpdate = true;
      if (potInst.instanceColor) potInst.instanceColor.needsUpdate = true;
      if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
      if (bloomInst.instanceColor) bloomInst.instanceColor.needsUpdate = true;
      potInst.computeBoundingSphere();
      shrubInst.computeBoundingSphere();
      bloomInst.computeBoundingSphere();
      this.group.add(potInst, shrubInst, bloomInst);
    }
  }

  _buildInstancedStreetLamps() {
    const rawLamps = [];
    for (let z = -364; z <= 364; z += 34) {
      if (ROADS.horizontal.some((h) => Math.abs(z - h.z) < 14)) continue;
      rawLamps.push({ x: 314.2, z, dir: -1 }); // Ocean Drive east side
      rawLamps.push({ x: 295.8, z, dir: 1 });  // Ocean Drive west side
      rawLamps.push({ x: 204.2, z, dir: -1 }); // Washington Ave east side
      if (z <= 338) {
        rawLamps.push({ x: -185.8, z, dir: -1 }); // Bayshore Blvd east side
      }
      rawLamps.push({ x: -295.8, z, dir: -1 }); // Mainland Ave east side
    }

    const lamps = rawLamps.filter(
      (p) =>
        isPointOnLand(p.x, p.z, 1.0) &&
        !isOnAnyRoad(p.x, p.z, 0.7) &&
        this._isClearOfStructures(p.x, p.z, 1.0, { checkRoads: false })
    );

    const count = lamps.length;
    this.streetPoles = [];
    if (count === 0) return;

    const lampCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 5.4, 0),
      new THREE.Vector3(0.35, 6.45, 0),
      new THREE.Vector3(1.15, 6.65, 0),
      new THREE.Vector3(1.55, 6.32, 0),
    ]);
    const poleGeo = this._track(new THREE.TubeGeometry(lampCurve, 10, 0.085, 7, false));
    const baseGeo = this._track(new THREE.CylinderGeometry(0.18, 0.24, 0.65, 8));
    baseGeo.translate(0, 0.32, 0);
    const poleMat = this._track(new THREE.MeshStandardMaterial({ color: '#2b5559', metalness: 0.55, roughness: 0.38 }));
    const hoodGeo = this._track(new THREE.ConeGeometry(0.36, 0.24, 8));
    hoodGeo.translate(1.55, 6.26, 0);
    const bulbGeo = this._track(new THREE.SphereGeometry(0.22, 8, 8));
    bulbGeo.translate(1.55, 6.08, 0);
    const bulbMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#fff4cf', emissive: '#ffbe66', emissiveIntensity: 2.3 })
    );

    const poles = this._track(new THREE.InstancedMesh(poleGeo, poleMat, count));
    const bases = this._track(new THREE.InstancedMesh(baseGeo, poleMat, count));
    const hoods = this._track(new THREE.InstancedMesh(hoodGeo, poleMat, count));
    const bulbs = this._track(new THREE.InstancedMesh(bulbGeo, bulbMat, count));

    const dummy = new THREE.Object3D();
    lamps.forEach((p, i) => {
      const baseRotY = p.dir > 0 ? 0 : Math.PI;
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, baseRotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      bases.setMatrixAt(i, dummy.matrix);
      hoods.setMatrixAt(i, dummy.matrix);
      bulbs.setMatrixAt(i, dummy.matrix);

      this.streetPoles.push({
        idx: i,
        x: p.x,
        z: p.z,
        dir: p.dir,
        baseRotY,
        radius: 0.42,
        broken: false,
        falling: false,
        fallAngle: 0,
        fallVel: 0,
        fallDirX: 0,
        fallDirZ: 0,
        respawnTimer: 0,
      });
    });
    poles.instanceMatrix.needsUpdate = true;
    bases.instanceMatrix.needsUpdate = true;
    hoods.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    this.poleInstanced = { poles, bases, hoods, bulbs };
    this._polesDirty = false;
    this.group.add(poles, bases, hoods, bulbs);
  }

  _buildBoulevardGantriesAndNeonSigns() {
    // 1. Overhead Boulevard Traffic Signal Gantries (InstancedMesh, ZERO PointLights)
    const gantrySpecs = [
      // Ocean Drive (x = 305)
      { x: 305, z: -307 },
      { x: 305, z: -177 },
      { x: 305, z: 66 },
      { x: 305, z: 210 },
      { x: 305, z: 319 },
      // Washington Ave (x = 195)
      { x: 195, z: -307 },
      { x: 195, z: -177 },
      { x: 195, z: 66 },
      { x: 195, z: 210 },
      { x: 195, z: 319 },
      // Mainland Skyway (x = -305)
      { x: -305, z: -307 },
      { x: -305, z: -177 },
      { x: -305, z: 66 },
      { x: -305, z: 210 },
      { x: -305, z: 439 },
      // Bayshore Blvd (x = -195)
      { x: -195, z: -307 },
      { x: -195, z: -177 },
      { x: -195, z: 66 },
      { x: -195, z: 210 },
      { x: -195, z: 439 },
      // Casino Strip Ave (x = 950)
      { x: 950, z: -280 },
      { x: 950, z: -152 },
      { x: 950, z: 20 },
      { x: 950, z: 210 },
      { x: 950, z: 368 },
    ];

    const validGantries = gantrySpecs.filter((g) => {
      const leftX = g.x - 9.4;
      const rightX = g.x + 9.4;
      return (
        isPointOnLand(leftX, g.z, 1.0) &&
        isPointOnLand(rightX, g.z, 1.0) &&
        !isOnAnyRoad(leftX, g.z, 0.25) &&
        !isOnAnyRoad(rightX, g.z, 0.25) &&
        this._isClearOfStructures(leftX, g.z, 0.85, { checkRoads: false }) &&
        this._isClearOfStructures(rightX, g.z, 0.85, { checkRoads: false }) &&
        this._isClearOfStructures(g.x, g.z, 0.5, { checkRoads: false })
      );
    });

    this._gantryPositions = validGantries;
    const dummy = new THREE.Object3D();

    if (validGantries.length > 0) {
      const gCount = validGantries.length;
      const steelMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.72, roughness: 0.34 })
      );
      const housingMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.4, roughness: 0.5 })
      );

      const pillarGeo = this._track(new THREE.CylinderGeometry(0.18, 0.24, 7.6, 8));
      const beamGeo = this._track(new THREE.BoxGeometry(19.6, 0.36, 0.42));
      const chordGeo = this._track(new THREE.BoxGeometry(19.2, 0.16, 0.28));
      const headGeo = this._track(new THREE.BoxGeometry(0.58, 1.38, 0.44));
      const lensGeo = this._track(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 8));
      lensGeo.rotateX(Math.PI / 2);

      const pillars = this._track(new THREE.InstancedMesh(pillarGeo, steelMat, gCount * 2));
      const beams = this._track(new THREE.InstancedMesh(beamGeo, steelMat, gCount));
      const chords = this._track(new THREE.InstancedMesh(chordGeo, steelMat, gCount));
      const heads = this._track(new THREE.InstancedMesh(headGeo, housingMat, gCount * 3));

      const emeraldMat = this._track(new THREE.MeshBasicMaterial({ color: '#10ff88', toneMapped: false }));
      const amberMat = this._track(new THREE.MeshBasicMaterial({ color: '#ffbe2e', toneMapped: false }));
      const pinkMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff2a85', toneMapped: false }));

      const emeraldLenses = this._track(new THREE.InstancedMesh(lensGeo, emeraldMat, gCount * 3));
      const amberLenses = this._track(new THREE.InstancedMesh(lensGeo, amberMat, gCount * 3));
      const pinkLenses = this._track(new THREE.InstancedMesh(lensGeo, pinkMat, gCount * 3));

      const headOffsets = [-4.2, 0, 4.2];
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);

      validGantries.forEach((g, i) => {
        dummy.position.set(g.x - 9.4, 3.8, g.z);
        dummy.updateMatrix();
        pillars.setMatrixAt(i * 2, dummy.matrix);

        dummy.position.set(g.x + 9.4, 3.8, g.z);
        dummy.updateMatrix();
        pillars.setMatrixAt(i * 2 + 1, dummy.matrix);

        dummy.position.set(g.x, 7.4, g.z);
        dummy.updateMatrix();
        beams.setMatrixAt(i, dummy.matrix);

        dummy.position.set(g.x, 7.92, g.z);
        dummy.updateMatrix();
        chords.setMatrixAt(i, dummy.matrix);

        for (let h = 0; h < 3; h++) {
          const hx = g.x + headOffsets[h];
          const hi = i * 3 + h;
          dummy.position.set(hx, 6.56, g.z);
          dummy.updateMatrix();
          heads.setMatrixAt(hi, dummy.matrix);

          dummy.position.set(hx, 6.24, g.z);
          dummy.updateMatrix();
          emeraldLenses.setMatrixAt(hi, dummy.matrix);

          dummy.position.set(hx, 6.56, g.z);
          dummy.updateMatrix();
          amberLenses.setMatrixAt(hi, dummy.matrix);

          dummy.position.set(hx, 6.88, g.z);
          dummy.updateMatrix();
          pinkLenses.setMatrixAt(hi, dummy.matrix);
        }
      });

      for (const inst of [pillars, beams, chords, heads, emeraldLenses, amberLenses, pinkLenses]) {
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
      }
      this.group.add(pillars, beams, chords, heads, emeraldLenses, amberLenses, pinkLenses);
    }

    // 2. Vertical Glowing 1986 Art Deco Neon Blade Signs on Urban Building Sides
    const bladeCatalog = [
      { text: 'HOTEL', color: '#ff2a85', bg: '#160726' },
      { text: 'SOLMAR', color: '#00f0ff', bg: '#09182d' },
      { text: 'CLUB', color: '#ff4d94', bg: '#1b0824' },
      { text: 'BAR', color: '#ffb347', bg: '#1f1014' },
      { text: 'PALMS', color: '#22ffaa', bg: '#071d1a' },
      { text: 'CAFE', color: '#00e5ff', bg: '#0c172c' },
      { text: 'MOTEL', color: '#ff6ec7', bg: '#190a28' },
      { text: 'NEON', color: '#ffd84d', bg: '#1a1118' },
    ];
    const targetBoulevards = [305, 195, -195, -305, 950];
    const urbanCandidates = [...BUILDINGS, ...CITY_FILLER_BUILDINGS].filter(
      (b) =>
        b &&
        b.h >= 14 &&
        b.w <= 56 &&
        b.z >= -680 &&
        b.z <= 640 &&
        targetBoulevards.some((rx) => Math.abs(b.x - rx) <= 68)
    );

    const bladeBuckets = bladeCatalog.map(() => []);
    const placedBladeCoords = [];
    this._neonBladePlacements = [];

    for (let i = 0; i < urbanCandidates.length; i++) {
      const b = urbanCandidates[i];
      let roadX = targetBoulevards[0];
      let bestDist = Infinity;
      for (const rx of targetBoulevards) {
        const d = Math.abs(b.x - rx);
        if (d < bestDist) {
          bestDist = d;
          roadX = rx;
        }
      }

      const dir = roadX >= b.x ? 1 : -1;
      const wallX = b.x + dir * (b.w * 0.5);
      const signX = wallX + dir * 1.35;
      if (Math.abs(roadX - wallX) > 46 || Math.abs(roadX - signX) < 9.2) continue;
      if (!isPointOnLand(signX, b.z, 0.5)) continue;
      if (!this._isClearOfStructures(signX, b.z, 0.85, { checkRoads: true })) continue;

      let tooClose = false;
      for (let j = 0; j < placedBladeCoords.length; j++) {
        const prev = placedBladeCoords[j];
        if (Math.abs(prev.x - signX) < 16 && Math.abs(prev.z - b.z) < 26) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const signY = THREE.MathUtils.clamp(b.h * 0.48, 7.2, 11.2);
      const catIdx = Math.abs(Math.round(b.x * 3 + b.z)) % bladeCatalog.length;
      const spec = bladeCatalog[catIdx];
      const placement = { x: signX, y: signY, z: b.z, dir, wallX, roadX, color: spec.color };
      bladeBuckets[catIdx].push(placement);
      placedBladeCoords.push(placement);
      this._neonBladePlacements.push(placement);
    }

    if (placedBladeCoords.length > 0) {
      const bracketGeo = this._track(new THREE.BoxGeometry(1.15, 0.16, 0.16));
      const bracketMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.38 })
      );
      const brackets = this._track(
        new THREE.InstancedMesh(bracketGeo, bracketMat, placedBladeCoords.length * 2)
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      placedBladeCoords.forEach((p, i) => {
        const bx = p.wallX + p.dir * 0.55;
        dummy.position.set(bx, p.y + 1.65, p.z);
        dummy.updateMatrix();
        brackets.setMatrixAt(i * 2, dummy.matrix);

        dummy.position.set(bx, p.y - 1.65, p.z);
        dummy.updateMatrix();
        brackets.setMatrixAt(i * 2 + 1, dummy.matrix);
      });
      brackets.castShadow = false;
      brackets.receiveShadow = false;
      brackets.instanceMatrix.needsUpdate = true;
      brackets.computeBoundingSphere();
      this.group.add(brackets);

      const bladeGeo = this._track(new THREE.BoxGeometry(1.5, 4.6, 0.24));
      const edgeMat = this._track(
        new THREE.MeshStandardMaterial({ color: '#141926', metalness: 0.6, roughness: 0.35 })
      );

      for (let c = 0; c < bladeCatalog.length; c++) {
        const list = bladeBuckets[c];
        if (list.length === 0) continue;
        const spec = bladeCatalog[c];
        const tex = this._track(createVerticalNeonBladeTexture(spec.text, spec.color, spec.bg));
        const faceMat = this._track(
          new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
        );
        const bladeInst = this._track(
          new THREE.InstancedMesh(
            bladeGeo,
            [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, faceMat],
            list.length
          )
        );
        bladeInst.castShadow = false;
        bladeInst.receiveShadow = false;
        list.forEach((p, i) => {
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          bladeInst.setMatrixAt(i, dummy.matrix);
        });
        bladeInst.instanceMatrix.needsUpdate = true;
        bladeInst.computeBoundingSphere();
        this.group.add(bladeInst);
      }
    }
  }

  _buildVolumetricLightShafts() {
    if (this.streetPoles.length === 0) return;
    const count = this.streetPoles.length;
    const coneGeo = this._track(new THREE.ConeGeometry(3.2, 6.2, 10, 1, true));

    this.volumetricShaftMat = this._track(
      new THREE.ShaderMaterial({
        uniforms: {
          uIntensity: { value: 0.45 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          varying vec3 vInstColor;
          void main() {
            vUv = uv;
            vec4 localPos = vec4(position, 1.0);
            vec3 localNorm = normal;
            #ifdef USE_INSTANCING
              localPos = instanceMatrix * localPos;
              localNorm = mat3(instanceMatrix) * localNorm;
            #endif
            #ifdef USE_INSTANCING_COLOR
              vInstColor = instanceColor;
            #else
              vInstColor = vec3(1.0, 0.78, 0.45);
            #endif
            vec4 mvPos = modelViewMatrix * localPos;
            vViewPos = -mvPos.xyz;
            vNormalView = length(localNorm) > 0.0001 ? normalize(normalMatrix * localNorm) : vec3(0.0, 1.0, 0.0);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform float uIntensity;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          varying vec3 vInstColor;
          void main() {
            vec3 N = normalize(vNormalView);
            vec3 V = normalize(vViewPos);
            float fresnel = pow(abs(dot(N, V)), 1.75);
            float topFade = smoothstep(1.0, 0.84, vUv.y);
            float bottomFade = smoothstep(0.0, 0.56, vUv.y);
            float shaftGrad = mix(0.16, 1.0, vUv.y) * topFade * bottomFade;
            float alpha = clamp(fresnel * shaftGrad * uIntensity * 0.34, 0.0, 0.55);
            if (alpha < 0.003) discard;
            gl_FragColor = vec4(vInstColor * (0.88 + 0.32 * vUv.y), alpha);
          }
        `,
      })
    );

    const shaftInst = this._track(new THREE.InstancedMesh(coneGeo, this.volumetricShaftMat, count));
    shaftInst.castShadow = false;
    shaftInst.receiveShadow = false;

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const palette = ['#ffbe66', '#ffbe66', '#38e8ff', '#ff5ca8'];

    for (let i = 0; i < count; i++) {
      const p = this.streetPoles[i];
      dummy.position.set(p.x + p.dir * 1.55, 3.05, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      shaftInst.setMatrixAt(i, dummy.matrix);

      // Warm amber streetlights predominantly, with cyan & neon pink atmospheric accents
      const tint = Math.abs(p.x) > 250 && i % 4 === 2 ? palette[2] : Math.abs(p.x) > 250 && i % 5 === 3 ? palette[3] : palette[0];
      tmpColor.set(tint);
      shaftInst.setColorAt(i, tmpColor);
    }

    shaftInst.instanceMatrix.needsUpdate = true;
    if (shaftInst.instanceColor) shaftInst.instanceColor.needsUpdate = true;
    shaftInst.computeBoundingSphere();
    this.group.add(shaftInst);
  }

  _buildRoadNeonReflections() {
    const placements = [];
    const lampPalette = ['#ffbe66', '#ffbe66', '#38e8ff', '#ff5ca8'];

    // 1. Shimmering wet-puddle reflection streaks beneath roadside street lamps
    for (let i = 0; i < this.streetPoles.length; i++) {
      const p = this.streetPoles[i];
      const tint =
        Math.abs(p.x) > 250 && i % 4 === 2
          ? lampPalette[2]
          : Math.abs(p.x) > 250 && i % 5 === 3
            ? lampPalette[3]
            : lampPalette[0];
      placements.push({
        x: p.x + p.dir * 2.1,
        z: p.z,
        w: 2.3,
        l: 9.8,
        color: tint,
      });
    }

    // 2. Elongated neon blade sign reflections along major wet boulevards
    for (let i = 0; i < this._neonBladePlacements.length; i++) {
      const nb = this._neonBladePlacements[i];
      const laneOffset = nb.x < nb.roadX ? -4.8 : 4.8;
      placements.push({
        x: nb.roadX + laneOffset,
        z: nb.z,
        w: 3.4,
        l: 13.8,
        color: nb.color,
      });
    }

    // 3. Emerald / Amber / Pink traffic gantry reflections on wet asphalt beneath overhead heads
    const gantryHeadOffsets = [
      { dx: -4.2, color: '#ff2a85' },
      { dx: 0, color: '#ffbe2e' },
      { dx: 4.2, color: '#10ff88' },
    ];
    for (let i = 0; i < this._gantryPositions.length; i++) {
      const g = this._gantryPositions[i];
      for (const gh of gantryHeadOffsets) {
        placements.push({
          x: g.x + gh.dx,
          z: g.z,
          w: 2.5,
          l: 10.6,
          color: gh.color,
        });
      }
    }

    if (placements.length === 0) return;

    let streakTex;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 64, 256);
        // Shimmering broken horizontal rain-puddle ripple bands inside a soft Gaussian streak
        for (let y = 0; y < 256; y += 3) {
          const ny = (y / 255) * 2 - 1;
          const vFade = Math.exp(-ny * ny * 3.4);
          const ripple = 0.45 + 0.55 * Math.pow(Math.sin(y * 0.42 + Math.cos(y * 0.13)), 2);
          const halfW = (14 + 16 * (1 - Math.abs(ny))) * (0.72 + 0.28 * ripple);
          const grad = ctx.createLinearGradient(32 - halfW, y, 32 + halfW, y);
          const peak = Math.min(1, vFade * ripple);
          grad.addColorStop(0.0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.5, `rgba(255,255,255,${peak.toFixed(3)})`);
          grad.addColorStop(1.0, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(32 - halfW, y, halfW * 2, 3);
        }
      }
      streakTex = this._track(new THREE.CanvasTexture(c));
      streakTex.colorSpace = THREE.SRGBColorSpace;
    } else {
      streakTex = this._track(createAsphaltTextures());
    }

    const streakGeo = this._track(new THREE.PlaneGeometry(1, 1));
    streakGeo.rotateX(-Math.PI / 2);

    this.roadNeonReflectionMat = this._track(
      new THREE.MeshBasicMaterial({
        map: streakTex,
        color: '#ffffff',
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    const reflectInst = this._track(
      new THREE.InstancedMesh(streakGeo, this.roadNeonReflectionMat, placements.length)
    );
    reflectInst.castShadow = false;
    reflectInst.receiveShadow = false;

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    for (let i = 0; i < placements.length; i++) {
      const pl = placements[i];
      dummy.position.set(pl.x, 0.055, pl.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(pl.w, 1, pl.l);
      dummy.updateMatrix();
      reflectInst.setMatrixAt(i, dummy.matrix);
      tmpColor.set(pl.color);
      reflectInst.setColorAt(i, tmpColor);
    }

    reflectInst.instanceMatrix.needsUpdate = true;
    if (reflectInst.instanceColor) reflectInst.instanceColor.needsUpdate = true;
    reflectInst.computeBoundingSphere();
    this.group.add(reflectInst);
  }

  _updateSinglePoleMatrix(pole) {
    if (!this.poleInstanced) return;
    const obj = this._poleTmpObj;
    const yLift = pole.broken ? Math.sin(pole.fallAngle) * 0.22 : 0;
    obj.position.set(pole.x, yLift, pole.z);
    obj.scale.set(1, 1, 1);

    this._poleTmpEuler.set(0, pole.baseRotY, 0);
    this._poleTmpQuatBase.setFromEuler(this._poleTmpEuler);

    if (pole.broken && pole.fallAngle > 0.001) {
      this._poleTmpAxis.set(pole.fallDirZ, 0, -pole.fallDirX);
      if (this._poleTmpAxis.lengthSq() < 1e-6) {
        this._poleTmpAxis.set(1, 0, 0);
      } else {
        this._poleTmpAxis.normalize();
      }
      this._poleTmpQuatTilt.setFromAxisAngle(this._poleTmpAxis, pole.fallAngle);
      obj.quaternion.multiplyQuaternions(this._poleTmpQuatTilt, this._poleTmpQuatBase);
    } else {
      obj.quaternion.copy(this._poleTmpQuatBase);
    }

    obj.updateMatrix();
    this.poleInstanced.poles.setMatrixAt(pole.idx, obj.matrix);
    this.poleInstanced.hoods.setMatrixAt(pole.idx, obj.matrix);
    this.poleInstanced.bulbs.setMatrixAt(pole.idx, obj.matrix);
    this._polesDirty = true;
  }

  hitBreakablePoles(x, z, vx = 0, vz = 0, vehRadius = 1.6, vehMass = 1400) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || this.streetPoles.length === 0) {
      return { hitCount: 0, speedLossFactor: 0, hitX: 0, hitZ: 0, pushX: 0, pushZ: 0 };
    }

    const speed = Math.hypot(vx || 0, vz || 0);
    const hitRange = Math.max(0.5, Number(vehRadius) || 1.6) + 0.45;
    const hitRangeSq = hitRange * hitRange;

    let hitCount = 0;
    let totalLoss = 0;
    let hitX = 0;
    let hitZ = 0;
    let pushX = 0;
    let pushZ = 0;

    const mass = Math.max(200, Number(vehMass) || 1400);
    let perPoleLoss = 0.05;
    if (mass < 8000) {
      const t = THREE.MathUtils.clamp((mass - 240) / (2650 - 240), 0, 1);
      perPoleLoss = 0.3 - t * 0.18; // 0.30 at 240kg bike, ~0.21 at 1350kg sports car, 0.12 at 2650kg SUV
    }

    for (let i = 0; i < this.streetPoles.length; i++) {
      const p = this.streetPoles[i];
      if (p.broken) continue;

      const dx = p.x - x;
      const dz = p.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq > hitRangeSq) continue;

      const dist = Math.sqrt(dSq);
      if (speed > 2.2) {
        p.broken = true;
        p.falling = true;
        p.fallAngle = 0.04;
        p.fallVel = Math.min(8.5, 2.8 + speed * 0.22);
        p.respawnTimer = 45.0;

        const dirRawX = (vx || 0) * 0.75 + dx * 2.5;
        const dirRawZ = (vz || 0) * 0.75 + dz * 2.5;
        const dirLen = Math.hypot(dirRawX, dirRawZ) || 1;
        p.fallDirX = dirRawX / dirLen;
        p.fallDirZ = dirRawZ / dirLen;
        this._updateSinglePoleMatrix(p);

        hitCount += 1;
        totalLoss += perPoleLoss;
        hitX = p.x;
        hitZ = p.z;
      } else {
        // Low-speed nudge: gently push vehicle back without snapping pole
        const minSep = Math.max(0.5, Number(vehRadius) || 1.6) + p.radius;
        if (dist < minSep) {
          const nx = dist > 0.001 ? -dx / dist : 1;
          const nz = dist > 0.001 ? -dz / dist : 0;
          const overlap = minSep - dist;
          pushX += nx * overlap;
          pushZ += nz * overlap;
          hitX = p.x;
          hitZ = p.z;
        }
      }
    }

    return {
      hitCount,
      speedLossFactor: Math.min(0.55, totalLoss),
      hitX,
      hitZ,
      pushX,
      pushZ,
    };
  }

  resolveFootPoleCollision(pos, radius = 0.5) {
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) {
      return { hit: false, x: pos?.x || 0, z: pos?.z || 0 };
    }
    let rx = pos.x;
    let rz = pos.z;
    let hit = false;
    const pedRadius = Math.max(0.2, Number(radius) || 0.5);

    for (let i = 0; i < this.streetPoles.length; i++) {
      const p = this.streetPoles[i];
      if (p.broken) continue;
      const minSep = pedRadius + p.radius;
      const dx = rx - p.x;
      const dz = rz - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minSep * minSep) {
        const dist = Math.sqrt(dSq);
        const nx = dist > 0.001 ? dx / dist : 1;
        const nz = dist > 0.001 ? dz / dist : 0;
        const overlap = minSep - dist;
        rx += nx * overlap;
        rz += nz * overlap;
        hit = true;
      }
    }

    if (hit) {
      pos.x = rx;
      pos.z = rz;
    }
    return { hit, x: rx, z: rz };
  }

  resolvePoleFootCollision(pos, radius = 0.5) {
    return this.resolveFootPoleCollision(pos, radius);
  }

  // =========================================================================
  // 12B. 7 ICONIC 1986 arcade SOLMAR EASTER EGGS (PASHALKALAR)
  // =========================================================================
  _buildEasterEggs() {
    this._buildChocolateEasterEgg();
    this._buildFakeMoonLandingSet();
    this._buildGreatWhiteSharkAndShipwreck();
    this._buildInteractiveBeachBall();
    this._buildApartment3CAlcove();
    this._buildVercettiStarPoolAndFlamingo();
  }

  // Easter Egg #1 — Famous Chocolate Easter Egg beside SBN Tower (-224, -230)
  _buildChocolateEasterEgg() {
    const g = new THREE.Group();
    g.position.set(-224, 0, -230);

    const marbleMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f6efe4', roughness: 0.34, metalness: 0.08 })
    );
    const goldNeonMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffd84d',
        emissive: '#ffb703',
        emissiveIntensity: 1.8,
        roughness: 0.25,
        metalness: 0.7,
      })
    );
    const purpleNeonMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#d946ef',
        emissive: '#a855f7',
        emissiveIntensity: 2.1,
        roughness: 0.2,
      })
    );
    const chocMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: '#4a2311',
        roughness: 0.14,
        metalness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    const foilGoldMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffd166',
        emissive: '#d97706',
        emissiveIntensity: 0.55,
        metalness: 0.92,
        roughness: 0.18,
      })
    );

    // Cream marble stepped pedestal
    const baseStep = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.1, 0.22, 2.3)), marbleMat);
    baseStep.position.y = 0.11;
    baseStep.receiveShadow = true;
    const plinth = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.68, 0.82, 0.96, 16)), marbleMat);
    plinth.position.y = 0.68;
    const cap = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.86, 0.72, 0.16, 16)), marbleMat);
    cap.position.y = 1.22;
    g.add(baseStep, plinth, cap);

    // Glowing purple & gold neon alcove frame behind and overhead
    const backWall = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(0.28, 3.8, 3.0)),
      this._track(new THREE.MeshStandardMaterial({ color: '#1b102f', roughness: 0.65 }))
    );
    backWall.position.set(-1.15, 1.9, 0);
    g.add(backWall);

    const colGeo = this._track(new THREE.CylinderGeometry(0.075, 0.075, 3.55, 10));
    for (const sz of [-1.28, 1.28]) {
      const pCol = new THREE.Mesh(colGeo, purpleNeonMat);
      pCol.position.set(-0.92, 1.82, sz);
      const gCap = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.14, 10, 8)), goldNeonMat);
      gCap.position.set(-0.92, 3.62, sz);
      g.add(pCol, gCap);
    }
    const topBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.16, 0.16, 2.72)), goldNeonMat);
    topBar.position.set(-0.92, 3.62, 0);
    const archGlow = new THREE.Mesh(this._track(new THREE.TorusGeometry(1.28, 0.06, 8, 24, Math.PI)), purpleNeonMat);
    archGlow.rotation.y = Math.PI / 2;
    archGlow.position.set(-0.92, 2.35, 0);
    g.add(topBar, archGlow);

    // Crisp CanvasTexture plaque reading "HAPPY EASTER!" facing +X
    const plaqueTex = this._track(createEasterPlaqueTexture('HAPPY EASTER!'));
    const plaqueMat = this._track(
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        emissiveMap: plaqueTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.95,
        roughness: 0.3,
      })
    );
    const plaqueBacking = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.08, 0.62, 1.75)), goldNeonMat);
    plaqueBacking.position.set(0.76, 0.72, 0);
    const plaqueFace = new THREE.Mesh(this._track(new THREE.PlaneGeometry(1.66, 0.54)), plaqueMat);
    plaqueFace.rotation.y = Math.PI / 2;
    plaqueFace.position.set(0.81, 0.72, 0);
    g.add(plaqueBacking, plaqueFace);

    // Sculpted glossy rich chocolate-brown egg (scaled 0.85, 1.35, 0.85) with golden foil band
    const eggPivot = new THREE.Group();
    eggPivot.position.set(0, 2.18, 0);
    const eggMesh = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.68, 24, 18)), chocMat);
    eggMesh.scale.set(0.85, 1.35, 0.85);
    const foilBand = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.585, 0.036, 10, 24)), foilGoldMat);
    foilBand.rotation.x = Math.PI / 2;
    foilBand.position.y = -0.02;
    const glintRing = new THREE.Mesh(
      this._track(new THREE.TorusGeometry(0.82, 0.028, 8, 28)),
      goldNeonMat
    );
    glintRing.rotation.x = Math.PI / 2;
    glintRing.position.y = -0.78;
    eggPivot.add(eggMesh, foilBand, glintRing);
    g.add(eggPivot);

    this.chocolateEgg = { pivot: eggPivot, glintRing };
    this.group.add(g);
  }

  // Easter Egg #2 — Lanternlight Films Fake Moon Landing Set (24, -325) on Studio Cay
  _buildFakeMoonLandingSet() {
    const g = new THREE.Group();
    g.position.set(24, 0, -325);

    const lunarTex = this._track(createLunarSurfaceTexture());
    const lunarMat = this._track(new THREE.MeshStandardMaterial({ map: lunarTex, roughness: 0.94 }));
    const craterMat = this._track(new THREE.MeshStandardMaterial({ color: '#7d838d', roughness: 0.96 }));
    const goldFoilMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.88, roughness: 0.24 })
    );
    const silverMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.82, roughness: 0.26 })
    );
    const studioBlackMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.45, roughness: 0.52 })
    );
    const floodLensMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#fffbeb',
        emissive: '#fef08a',
        emissiveIntensity: 2.6,
      })
    );

    // Cratered gray lunar surface disc
    const moonDisc = new THREE.Mesh(this._track(new THREE.CylinderGeometry(4.2, 4.5, 0.16, 28)), lunarMat);
    moonDisc.position.y = 0.08;
    moonDisc.receiveShadow = true;
    g.add(moonDisc);

    // 3D lunar crater rims & scattered moon boulders
    for (const [cx, cz, cr] of [
      [-1.7, 1.5, 0.72],
      [1.8, -1.3, 0.85],
      [-2.3, -1.6, 0.55],
      [0.4, 2.2, 0.62],
    ]) {
      const rim = new THREE.Mesh(this._track(new THREE.TorusGeometry(cr, 0.12, 8, 18)), craterMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(cx, 0.17, cz);
      g.add(rim);
    }
    const rockGeo = this._track(new THREE.DodecahedronGeometry(0.28, 0));
    for (const [rx, rz, rs] of [
      [-2.8, 0.4, 1.1],
      [2.6, 0.8, 0.9],
      [0.2, -2.6, 1.3],
      [-0.9, 2.7, 0.8],
      [2.1, 2.0, 0.7],
    ]) {
      const rock = new THREE.Mesh(rockGeo, craterMat);
      rock.position.set(rx, 0.22 * rs, rz);
      rock.scale.set(rs * 1.2, rs * 0.75, rs);
      rock.rotation.set(rx, rz, 0.4);
      g.add(rock);
    }

    // Mini gold-foil & silver 4-wheeled Lunar Rover
    const rover = new THREE.Group();
    rover.position.set(-1.1, 0.16, -0.35);
    rover.rotation.y = 0.42;

    const chassis = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.15, 0.34, 1.85)), goldFoilMat);
    chassis.position.y = 0.44;
    chassis.castShadow = true;
    const rearPack = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.96, 0.38, 0.52)), goldFoilMat);
    rearPack.position.set(0, 0.68, -0.62);
    const frameBarGeo = this._track(new THREE.CylinderGeometry(0.03, 0.03, 1.65, 8));
    frameBarGeo.rotateX(Math.PI / 2);
    for (const side of [-0.52, 0.52]) {
      const rail = new THREE.Mesh(frameBarGeo, silverMat);
      rail.position.set(side, 0.68, 0.02);
      rover.add(rail);
    }
    // 4 wire-mesh wheels
    const rWheelGeo = this._track(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 14));
    rWheelGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.68, 0.65],
      [0.68, 0.65],
      [-0.68, -0.65],
      [0.68, -0.65],
    ]) {
      const w = new THREE.Mesh(rWheelGeo, silverMat);
      w.position.set(wx, 0.28, wz);
      rover.add(w);
    }
    // Parabolic high-gain silver dish antenna (LatheGeometry ordered bottom-to-top for outward normals!)
    const dishPts = [
      new THREE.Vector2(0.02, 0.0),
      new THREE.Vector2(0.14, 0.03),
      new THREE.Vector2(0.28, 0.09),
      new THREE.Vector2(0.38, 0.18),
    ];
    const dish = new THREE.Mesh(this._track(new THREE.LatheGeometry(dishPts, 16)), silverMat);
    dish.position.set(0.34, 1.12, 0.48);
    dish.rotation.set(0.55, 0, -0.25);
    const dishMast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.025, 0.03, 0.65, 8)), silverMat);
    dishMast.position.set(0.34, 0.84, 0.48);
    const camHead = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 0.16, 0.22)), silverMat);
    camHead.position.set(-0.28, 0.96, 0.68);
    const camMast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8)), silverMat);
    camMast.position.set(-0.28, 0.72, 0.68);
    rover.add(chassis, rearPack, dish, dishMast, camHead, camMast);
    g.add(rover);

    // Planted retro Solmar Moon Flag
    const flagPole = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.032, 0.038, 2.55, 8)), silverMat);
    flagPole.position.set(1.45, 1.38, 0.25);
    const flagTopRod = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.018, 0.018, 1.22, 6)), silverMat);
    flagTopRod.rotation.z = Math.PI / 2;
    flagTopRod.position.set(2.04, 2.6, 0.25);
    const flagTex = this._track(createViceMoonFlagTexture());
    const flagCloth = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(1.18, 0.76)),
      this._track(new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.52, side: THREE.DoubleSide }))
    );
    flagCloth.position.set(2.04, 2.22, 0.25);
    g.add(flagPole, flagTopRod, flagCloth);

    // Twin black movie-studio tripod floodlights pointing at the lunar set
    const beamMat = this._track(createVolumetricBeamMaterial('#fff4c2', 0.14));
    const beamGeo = this._track(new THREE.CylinderGeometry(0.28, 1.55, 4.4, 14, 1, true));
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 2.2);

    const buildStudioFloodlight = (lx, lz) => {
      const fl = new THREE.Group();
      fl.position.set(lx, 0, lz);

      // 3 splayed black tripod legs
      const legGeo = this._track(new THREE.CylinderGeometry(0.032, 0.042, 1.95, 6));
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2 + 0.4;
        const leg = new THREE.Mesh(legGeo, studioBlackMat);
        leg.position.set(Math.cos(ang) * 0.34, 0.85, Math.sin(ang) * 0.34);
        leg.rotation.z = Math.cos(ang) * 0.34;
        leg.rotation.x = -Math.sin(ang) * 0.34;
        fl.add(leg);
      }
      const mast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.042, 0.052, 1.55, 8)), studioBlackMat);
      mast.position.y = 2.05;
      fl.add(mast);

      const head = new THREE.Group();
      head.position.set(0, 2.85, 0);
      head.rotation.order = 'YXZ';
      head.rotation.y = Math.atan2(-lx, -lz);
      head.rotation.x = 0.48;

      const lampBox = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.56, 0.5, 0.62)), studioBlackMat);
      const lens = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 14)), floodLensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.z = 0.31;
      // 4 studio barn-door flaps around lens
      const flapGeoH = this._track(new THREE.BoxGeometry(0.58, 0.03, 0.28));
      const flapT = new THREE.Mesh(flapGeoH, studioBlackMat);
      flapT.position.set(0, 0.32, 0.42);
      flapT.rotation.x = -0.45;
      const flapB = new THREE.Mesh(flapGeoH, studioBlackMat);
      flapB.position.set(0, -0.32, 0.42);
      flapB.rotation.x = 0.45;
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.position.z = 0.35;

      head.add(lampBox, lens, flapT, flapB, cone);
      fl.add(head);
      g.add(fl);
    };

    buildStudioFloodlight(-3.35, 2.6);
    buildStudioFloodlight(3.35, 2.6);

    this.group.add(g);
  }

  // Easter Egg #3 — Swimming 3D Great White Shark & Sunken Shipwreck in Solmar Bay near Pier 2 (82, 204)
  // Positioned 9m north of Port Solmar Ocean Bridge (z = 213..231) so mast & shark orbit stay 100% clear of bridge deck!
  _buildGreatWhiteSharkAndShipwreck() {
    const center = { x: 82, y: -0.55, z: 204 };

    // Sunken wooden shipwreck hull + broken mast + reef rocks visible above the turquoise bay waves
    const wreck = new THREE.Group();
    wreck.position.set(center.x, center.y, center.z);
    wreck.rotation.set(0.16, 0.55, -0.26);

    const woodTex = this._track(createWoodPlankTexture());
    const darkTimberMat = this._track(
      new THREE.MeshStandardMaterial({ map: woodTex, color: '#6b4c36', roughness: 0.92 })
    );
    const weatheredWoodMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#4c3526', roughness: 0.94 })
    );
    const reefRockMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#5b6770', roughness: 0.92 })
    );
    const coralMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.75 })
    );

    const hullBody = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.1, 1.45, 7.6)), darkTimberMat);
    hullBody.position.set(0, 0.15, 0);
    const hullProw = new THREE.Mesh(this._track(new THREE.ConeGeometry(2.1, 3.2, 4)), darkTimberMat);
    hullProw.rotation.x = Math.PI / 2;
    hullProw.rotation.z = Math.PI / 4;
    hullProw.scale.set(0.76, 0.6, 1.0);
    hullProw.position.set(0, 0.35, 5.2);

    // Broken curved timber ribs jutting above waterline
    const ribGeo = this._track(new THREE.BoxGeometry(0.22, 1.55, 0.24));
    for (let rz = -2.8; rz <= 2.4; rz += 1.3) {
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(ribGeo, weatheredWoodMat);
        rib.position.set(side * 1.48, 0.82, rz);
        rib.rotation.z = side * -0.22;
        wreck.add(rib);
      }
    }

    // Splintered broken wooden mast + angled cross-yard
    const mast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.14, 0.22, 4.1, 8)), weatheredWoodMat);
    mast.position.set(0, 1.65, 0.8);
    mast.rotation.z = 0.24;
    const crossSpar = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 8)), weatheredWoodMat);
    crossSpar.rotation.z = Math.PI / 2 + 0.32;
    crossSpar.position.set(0.35, 2.55, 0.8);
    wreck.add(hullBody, hullProw, mast, crossSpar);

    // Reef boulders & tropical coral accents encircling wreck
    const boulderGeo = this._track(new THREE.DodecahedronGeometry(0.85, 0));
    for (const [bx, by, bz, bs] of [
      [-2.3, -0.05, 1.8, 1.25],
      [2.2, 0.08, -1.6, 1.15],
      [-1.8, 0.12, -2.8, 0.95],
      [2.5, -0.1, 2.4, 1.05],
    ]) {
      const b = new THREE.Mesh(boulderGeo, reefRockMat);
      b.position.set(bx, by, bz);
      b.scale.set(bs, bs * 0.72, bs);
      wreck.add(b);
    }
    const coral = new THREE.Mesh(this._track(new THREE.DodecahedronGeometry(0.45, 0)), coralMat);
    coral.position.set(2.0, 0.42, -1.4);
    wreck.add(coral);
    this.group.add(wreck);

    // Sculpted 3D Great White Shark swimming in a smooth circle around the shipwreck!
    const sharkRoot = new THREE.Group();
    const sharkBody = new THREE.Group();
    sharkRoot.add(sharkBody);

    const sharkGrayMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.32, metalness: 0.18 })
    );
    const sharkBellyMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.36, metalness: 0.08 })
    );
    const eyeMat = this._track(new THREE.MeshBasicMaterial({ color: '#09090b' }));

    // Torpedo body along +Z
    const torso = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.58, 18, 14)), sharkGrayMat);
    torso.scale.set(0.92, 0.85, 3.25);
    const belly = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.52, 14, 12)), sharkBellyMat);
    belly.scale.set(0.86, 0.56, 2.85);
    belly.position.set(0, -0.16, 0.05);

    const snout = new THREE.Mesh(this._track(new THREE.ConeGeometry(0.44, 1.25, 12)), sharkGrayMat);
    snout.rotation.x = Math.PI / 2;
    snout.scale.set(1.0, 1.0, 0.78);
    snout.position.set(0, 0.02, 2.15);

    // Eyes & gill slits
    const eyeGeo = this._track(new THREE.SphereGeometry(0.055, 8, 8));
    const gillGeo = this._track(new THREE.BoxGeometry(0.03, 0.22, 0.05));
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.32, 0.08, 1.65);
      sharkBody.add(eye);
      for (let gi = 0; gi < 3; gi++) {
        const gill = new THREE.Mesh(gillGeo, eyeMat);
        gill.position.set(side * 0.49, 0.0, 0.85 - gi * 0.14);
        sharkBody.add(gill);
      }
    }

    // Prominent iconic triangular Dorsal Fin slicing boldly above turquoise Solmar Bay!
    const dorsalShape = new THREE.Shape();
    dorsalShape.moveTo(-0.48, 0);
    dorsalShape.lineTo(0.45, 0);
    dorsalShape.quadraticCurveTo(0.1, 0.58, -0.34, 0.96);
    dorsalShape.quadraticCurveTo(-0.24, 0.42, -0.48, 0);
    const dorsalGeo = this._track(
      new THREE.ExtrudeGeometry(dorsalShape, {
        depth: 0.1,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
      })
    );
    dorsalGeo.translate(0, 0, -0.05);
    dorsalGeo.rotateY(-Math.PI / 2);
    const dorsalFin = new THREE.Mesh(dorsalGeo, sharkGrayMat);
    dorsalFin.position.set(0, 0.34, 0.12);
    dorsalFin.castShadow = true;

    // Swept left & right Pectoral Fins (distinct positive-scale shapes for clean outward normals)
    const pecShapeR = new THREE.Shape();
    pecShapeR.moveTo(0, 0.34);
    pecShapeR.lineTo(1.22, -0.38);
    pecShapeR.lineTo(0.42, -0.48);
    pecShapeR.lineTo(0, -0.2);
    pecShapeR.closePath();
    const pecGeoR = this._track(new THREE.ExtrudeGeometry(pecShapeR, { depth: 0.06, bevelEnabled: false }));
    pecGeoR.rotateX(Math.PI / 2);
    const pecR = new THREE.Mesh(pecGeoR, sharkGrayMat);
    pecR.position.set(0.36, -0.1, 0.65);
    pecR.rotation.z = -0.22;

    const pecShapeL = new THREE.Shape();
    pecShapeL.moveTo(0, -0.2);
    pecShapeL.lineTo(-0.42, -0.48);
    pecShapeL.lineTo(-1.22, -0.38);
    pecShapeL.lineTo(0, 0.34);
    pecShapeL.closePath();
    const pecGeoL = this._track(new THREE.ExtrudeGeometry(pecShapeL, { depth: 0.06, bevelEnabled: false }));
    pecGeoL.rotateX(Math.PI / 2);
    const pecL = new THREE.Mesh(pecGeoL, sharkGrayMat);
    pecL.position.set(-0.36, -0.1, 0.65);
    pecL.rotation.z = 0.22;

    // Articulated Swinging Tail Pivot + Crescent Caudal Tail Fin!
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.02, -1.65);
    const peduncle = new THREE.Mesh(this._track(new THREE.ConeGeometry(0.32, 1.25, 10)), sharkGrayMat);
    peduncle.rotation.x = -Math.PI / 2;
    peduncle.position.set(0, 0, -0.52);

    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0.18);
    tailShape.lineTo(-0.92, 0.88);
    tailShape.quadraticCurveTo(-0.55, 0.25, -0.44, 0);
    tailShape.quadraticCurveTo(-0.55, -0.22, -0.78, -0.58);
    tailShape.lineTo(0, -0.16);
    tailShape.closePath();
    const tailGeo = this._track(new THREE.ExtrudeGeometry(tailShape, { depth: 0.08, bevelEnabled: false }));
    tailGeo.translate(0, 0, -0.04);
    tailGeo.rotateY(-Math.PI / 2);
    const tailFin = new THREE.Mesh(tailGeo, sharkGrayMat);
    tailFin.position.set(0, 0.05, -0.95);
    tailPivot.add(peduncle, tailFin);

    // Subtle white water wake ring around dorsal fin waterline
    const wakeRing = new THREE.Mesh(
      this._track(new THREE.RingGeometry(0.45, 0.88, 20)),
      this._track(
        new THREE.MeshBasicMaterial({
          color: '#e0f7fa',
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    wakeRing.rotation.x = -Math.PI / 2;
    wakeRing.position.set(0, 0.25, 0.15);

    sharkBody.add(torso, belly, snout, dorsalFin, pecR, pecL, tailPivot, wakeRing);
    sharkRoot.position.set(center.x + 6.4, -0.42, center.z);
    this.group.add(sharkRoot);

    this.sharkRig = {
      root: sharkRoot,
      tailPivot,
      centerX: center.x,
      centerZ: center.z,
      radius: 6.4,
    };
  }

  // Easter Egg #4 — Interactive Keepy-Uppy Beach Ball (162, 46) on Solmar Beach
  _buildInteractiveBeachBall() {
    const ballTex = this._track(createBeachBallTexture());
    const ballMat = this._track(
      new THREE.MeshPhysicalMaterial({
        map: ballTex,
        roughness: 0.12,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    const ball = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.55, 24, 18)), ballMat);
    ball.position.copy(this.beachBallPos);
    ball.castShadow = true;
    this.beachBallMesh = ball;
    this.group.add(ball);

    const shadow = new THREE.Mesh(
      this._track(new THREE.CircleGeometry(0.52, 18)),
      this._track(
        new THREE.MeshBasicMaterial({
          color: '#0f172a',
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        })
      )
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(this.beachBallPos.x, 0.02, this.beachBallPos.z);
    this.beachBallShadow = shadow;
    this.group.add(shadow);
  }

  getBeachBallPos() {
    return {
      x: this.beachBallPos.x,
      y: this.beachBallPos.y,
      z: this.beachBallPos.z,
    };
  }

  kickBeachBall(px, pz, vx = 0, vz = 0) {
    const dx = this.beachBallPos.x - px;
    const dz = this.beachBallPos.z - pz;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.65 || this._elapsedSec - this.beachBallLastKickTime < 0.32) {
      return {
        bounced: false,
        combo: this.beachBallCombo,
        x: this.beachBallPos.x,
        z: this.beachBallPos.z,
      };
    }

    let pushX = dx;
    let pushZ = dz;
    const len = Math.hypot(pushX, pushZ);
    if (len > 0.01) {
      pushX = (pushX / len) * 2.6 + (Number(vx) || 0) * 0.45;
      pushZ = (pushZ / len) * 2.6 + (Number(vz) || 0) * 0.45;
    } else {
      pushX = (Number(vx) || 0) * 0.5 + 1.8;
      pushZ = (Number(vz) || 0) * 0.5;
    }
    const hSpeed = Math.hypot(pushX, pushZ);
    if (hSpeed > 6.2) {
      pushX = (pushX / hSpeed) * 6.2;
      pushZ = (pushZ / hSpeed) * 6.2;
    }

    this.beachBallVel.set(pushX, 6.8, pushZ);
    if (this.beachBallGroundBounces < 2 && this.beachBallSandRestTime <= 1.8 && this.beachBallCombo > 0) {
      this.beachBallCombo += 1;
    } else {
      this.beachBallCombo = 1;
    }
    this.beachBallGroundBounces = 0;
    this.beachBallSandRestTime = 0;
    this.beachBallLastKickTime = this._elapsedSec;
    this.beachBallLastBounceTime = this._elapsedSec;

    return {
      bounced: true,
      combo: this.beachBallCombo,
      x: this.beachBallPos.x,
      z: this.beachBallPos.z,
    };
  }

  // Easter Egg #5 — Apartment 3C Retro Neon Homage (282, 200) in Palmetto Beach alley
  _buildApartment3CAlcove() {
    const g = new THREE.Group();
    g.position.set(282, 0, 200);

    const tileTex = this._track(createTurquoiseTileTexture());
    const tileMat = this._track(
      new THREE.MeshStandardMaterial({
        map: tileTex,
        emissive: new THREE.Color('#0d9488'),
        emissiveIntensity: 0.25,
        roughness: 0.28,
        metalness: 0.12,
      })
    );
    const chromeMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.18 })
    );
    const cyanGlowMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 2.2,
      })
    );
    const neonOrangeMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ff6b00',
        emissive: '#ff4500',
        emissiveIntensity: 1.35,
        roughness: 0.25,
        metalness: 0.25,
      })
    );
    const darkGripMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55, metalness: 0.35 })
    );

    // Turquoise-tiled doorway alcove facing East (+X)
    const backWall = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 3.6, 3.0)), tileMat);
    backWall.position.set(-1.15, 1.8, 0);
    const northWall = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.5, 3.6, 0.22)), tileMat);
    northWall.position.set(-0.45, 1.8, -1.4);
    const southWall = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.5, 3.6, 0.22)), tileMat);
    southWall.position.set(-0.45, 1.8, 1.4);
    const ceiling = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.6, 0.22, 3.0)), tileMat);
    ceiling.position.set(-0.45, 3.55, 0);
    const floorStep = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.65, 0.14, 3.0)), tileMat);
    floorStep.position.set(-0.42, 0.07, 0);
    g.add(backWall, northWall, southWall, ceiling, floorStep);

    // Chrome doorframe trim
    const framePostGeo = this._track(new THREE.BoxGeometry(0.14, 3.5, 0.14));
    for (const sz of [-1.32, 1.32]) {
      const post = new THREE.Mesh(framePostGeo, chromeMat);
      post.position.set(0.28, 1.75, sz);
      g.add(post);
    }
    const frameHeader = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.16, 0.14, 2.78)), chromeMat);
    frameHeader.position.set(0.28, 3.52, 0);
    g.add(frameHeader);

    // Neon "APT 3C" sign above doorway
    const signTex = this._track(createNeonSignTexture('APT 3C', '#ff2a85', '#0f172a'));
    const signMat = this._track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.75,
        side: THREE.DoubleSide,
      })
    );
    const signBoard = new THREE.Mesh(this._track(new THREE.PlaneGeometry(2.5, 0.85)), signMat);
    signBoard.rotation.y = Math.PI / 2;
    signBoard.position.set(0.38, 4.12, 0);
    g.add(signBoard);

    // Glowing cyan halo ring on alcove floor + floating display ring
    const floorHalo = new THREE.Mesh(
      this._track(new THREE.RingGeometry(0.62, 0.86, 26)),
      this._track(
        new THREE.MeshBasicMaterial({
          color: '#00f0ff',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
        })
      )
    );
    floorHalo.rotation.x = -Math.PI / 2;
    floorHalo.position.set(0.05, 0.16, 0);
    g.add(floorHalo);

    // Gently spinning glowing neon-orange Retro Stylized Chainsaw display prop!
    const propPivot = new THREE.Group();
    propPivot.position.set(0.05, 1.42, 0);

    const haloTorus = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.66, 0.036, 10, 28)), cyanGlowMat);
    haloTorus.rotation.x = Math.PI / 2;
    haloTorus.position.y = -0.45;
    propPivot.add(haloTorus);

    const saw = new THREE.Group();
    saw.rotation.z = 0.22;
    const engineBody = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.54, 0.34, 0.32)), neonOrangeMat);
    engineBody.position.set(-0.22, 0, 0);
    const rearGrip = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.28, 0.24, 0.12)), darkGripMat);
    rearGrip.position.set(-0.58, -0.02, 0);
    const topHandle = new THREE.Mesh(
      this._track(new THREE.TorusGeometry(0.22, 0.028, 8, 16, Math.PI)),
      darkGripMat
    );
    topHandle.position.set(-0.14, 0.14, 0);
    const guideBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.86, 0.16, 0.05)), chromeMat);
    guideBar.position.set(0.42, -0.02, 0);
    const tipNose = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12)), chromeMat);
    tipNose.rotation.x = Math.PI / 2;
    tipNose.position.set(0.85, -0.02, 0);
    const chainTrim = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.88, 0.20, 0.03)), cyanGlowMat);
    chainTrim.position.set(0.42, -0.02, 0);
    saw.add(engineBody, rearGrip, topHandle, guideBar, tipNose, chainTrim);

    propPivot.add(saw);
    g.add(propPivot);
    this.apt3cChainsaw = { pivot: propPivot, haloTorus };
    this.group.add(g);
  }

  // Easter Egg #6 — Marlow Star-Shaped Pool & Golden Flamingo (0, 14) on Orchid Key
  _buildVercettiStarPoolAndFlamingo() {
    const g = new THREE.Group();
    g.position.set(0, 0, 14);

    const makeStarShape = (outerR, innerR) => {
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 + Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) shape.moveTo(px, py);
        else shape.lineTo(px, py);
      }
      shape.closePath();
      return shape;
    };

    const rimOuter = makeStarShape(2.38, 1.08);
    const rimHole = new THREE.Path();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 + Math.PI / 2;
      const r = i % 2 === 0 ? 1.98 : 0.84;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) rimHole.moveTo(px, py);
      else rimHole.lineTo(px, py);
    }
    rimHole.closePath();
    rimOuter.holes.push(rimHole);

    const rimGeo = this._track(
      new THREE.ExtrudeGeometry(rimOuter, {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
      })
    );
    rimGeo.rotateX(-Math.PI / 2);

    const marbleMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f7efe3', roughness: 0.42, metalness: 0.08 })
    );
    const rimMesh = new THREE.Mesh(rimGeo, marbleMat);
    rimMesh.scale.set(1.36, 1.0, 0.9);
    rimMesh.position.y = 0.02;
    rimMesh.receiveShadow = true;
    g.add(rimMesh);

    // Glowing turquoise star-shaped water surface
    const waterShape = makeStarShape(2.02, 0.86);
    const waterGeo = this._track(new THREE.ExtrudeGeometry(waterShape, { depth: 0.14, bevelEnabled: false }));
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#22e0dc',
        emissive: '#06b6d4',
        emissiveIntensity: 1.35,
        roughness: 0.12,
        metalness: 0.25,
      })
    );
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.scale.set(1.36, 1.0, 0.9);
    waterMesh.position.y = 0.08;
    g.add(waterMesh);
    this.starPoolWater = waterMat;

    // Sculpted Golden Flamingo statue standing on the east rim!
    const flam = new THREE.Group();
    flam.position.set(2.55, 0.28, 0.25);
    flam.rotation.y = -Math.PI * 0.62;

    const goldMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: '#ffd700',
        emissive: '#b45309',
        emissiveIntensity: 0.22,
        metalness: 0.96,
        roughness: 0.14,
        clearcoat: 0.65,
      })
    );
    const plinth = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.36, 0.42, 0.16, 14)), marbleMat);
    plinth.position.y = 0.08;
    const leg1 = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.028, 0.024, 0.95, 8)), goldMat);
    leg1.position.set(0, 0.62, 0);
    // Iconic tucked flamingo leg
    const leg2Upper = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.025, 0.022, 0.44, 8)), goldMat);
    leg2Upper.position.set(0.09, 0.88, 0.08);
    leg2Upper.rotation.x = 0.55;
    const leg2Lower = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.022, 0.02, 0.42, 8)), goldMat);
    leg2Lower.position.set(0.09, 0.64, 0.06);
    leg2Lower.rotation.x = -0.65;

    const body = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.28, 16, 12)), goldMat);
    body.scale.set(0.76, 0.82, 1.42);
    body.position.set(0, 1.18, 0);

    const tail = new THREE.Mesh(this._track(new THREE.ConeGeometry(0.14, 0.42, 10)), goldMat);
    tail.rotation.x = -Math.PI / 2 - 0.35;
    tail.position.set(0, 1.12, -0.42);

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.24, 0.28),
      new THREE.Vector3(0, 1.52, 0.48),
      new THREE.Vector3(0, 1.88, 0.32),
      new THREE.Vector3(0, 2.08, 0.46),
    ]);
    const neck = new THREE.Mesh(this._track(new THREE.TubeGeometry(neckCurve, 14, 0.052, 8, false)), goldMat);
    const head = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.1, 12, 10)), goldMat);
    head.position.set(0, 2.08, 0.48);
    const beak = new THREE.Mesh(this._track(new THREE.ConeGeometry(0.055, 0.24, 8)), goldMat);
    beak.rotation.x = Math.PI * 0.72;
    beak.position.set(0, 2.0, 0.61);

    flam.add(plinth, leg1, leg2Upper, leg2Lower, body, tail, neck, head, beak);
    g.add(flam);

    this.group.add(g);
  }

  // Easter Egg #7 — Classic arcade Shootable Sky Sun/Moon Orb Size Secret!
  hitSkyMoon(origin, dir) {
    if (!dir) {
      return { hit: false, sizeIndex: this.moonSizeIndex, scale: this.moonScales[this.moonSizeIndex] };
    }
    const ox = origin?.x ?? 0;
    const oy = origin?.y ?? 1.5;
    const oz = origin?.z ?? 0;
    const rayDir = new THREE.Vector3(dir.x ?? 0, dir.y ?? 0, dir.z ?? 0);
    if (rayDir.lengthSq() < 1e-6) {
      return { hit: false, sizeIndex: this.moonSizeIndex, scale: this.moonScales[this.moonSizeIndex] };
    }
    rayDir.normalize();

    let bestDot = -1;
    if (this.sunSprite) {
      const toSprite = new THREE.Vector3(
        this.sunSprite.position.x - ox,
        this.sunSprite.position.y - oy,
        this.sunSprite.position.z - oz
      ).normalize();
      bestDot = Math.max(bestDot, rayDir.dot(toSprite));
    }
    if (this.skyUniforms?.sunDir?.value) {
      bestDot = Math.max(bestDot, rayDir.dot(this.skyUniforms.sunDir.value));
    }

    if (bestDot > 0.965) {
      this.moonSizeIndex = (this.moonSizeIndex + 1) % this.moonScales.length;
      const scale = this.moonScales[this.moonSizeIndex];
      this._sunPopTimer = 0.26;
      if (this.sunSprite) {
        const s = this.sunBaseScale * scale;
        this.sunSprite.scale.set(s, s, 1);
      }
      return { hit: true, sizeIndex: this.moonSizeIndex, scale };
    }

    return { hit: false, sizeIndex: this.moonSizeIndex, scale: this.moonScales[this.moonSizeIndex] };
  }

  // =========================================================================
  // 12C. 16 SMASHABLE RED FIRE HYDRANTS ALONG 1KM SOLMAR CURBS
  // =========================================================================
  _buildFireHydrants() {
    const spots = [
      // Ocean Drive west sidewalk curbs (x = 294)
      { x: 294, z: -315 },
      { x: 294, z: -130 },
      { x: 294, z: 45 },
      { x: 294, z: 165 },
      { x: 294, z: 290 },
      // Washington Ave east sidewalk curbs (x = 205)
      { x: 205, z: -245 },
      { x: 205, z: -110 },
      { x: 205, z: 120 },
      { x: 205, z: 260 },
      // Orchid Key Causeway curbs (z = 70, clear of mission markers!)
      { x: -68, z: 70 },
      { x: 28, z: 70 },
      { x: 68, z: 70 },
      // Downtown Bayshore Blvd west sidewalk curbs (x = -205)
      { x: -205, z: -330 },
      { x: -205, z: -208 },
      { x: -205, z: -85 },
      { x: -205, z: 130 },
    ];

    const redMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.35 })
    );
    const capMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.28, metalness: 0.8 })
    );
    const brassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.32, metalness: 0.72 })
    );

    const baseGeo = this._track(new THREE.CylinderGeometry(0.22, 0.25, 0.14, 10));
    const barrelGeo = this._track(new THREE.CylinderGeometry(0.15, 0.17, 0.72, 10));
    const flangeGeo = this._track(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10));
    const domeGeo = this._track(new THREE.SphereGeometry(0.15, 10, 8));
    const nutGeo = this._track(new THREE.CylinderGeometry(0.045, 0.055, 0.08, 6));
    const sideNozzleGeo = this._track(new THREE.CylinderGeometry(0.055, 0.06, 0.38, 8));
    sideNozzleGeo.rotateZ(Math.PI / 2);
    const frontNozzleGeo = this._track(new THREE.CylinderGeometry(0.072, 0.078, 0.16, 8));
    frontNozzleGeo.rotateX(Math.PI / 2);

    for (const s of spots) {
      if (!this._isClearOfStructures(s.x, s.z, 0.8, { checkRoads: false }) || isOnAnyRoad(s.x, s.z, 0.5)) {
        continue;
      }
      const h = new THREE.Group();
      h.position.set(s.x, 0, s.z);

      const base = new THREE.Mesh(baseGeo, redMat);
      base.position.y = 0.07;
      const barrel = new THREE.Mesh(barrelGeo, redMat);
      barrel.position.y = 0.48;
      const flange = new THREE.Mesh(flangeGeo, redMat);
      flange.position.y = 0.82;
      const dome = new THREE.Mesh(domeGeo, capMat);
      dome.position.y = 0.86;
      const nut = new THREE.Mesh(nutGeo, capMat);
      nut.position.y = 1.02;
      const sideNozzle = new THREE.Mesh(sideNozzleGeo, brassMat);
      sideNozzle.position.y = 0.64;
      const frontNozzle = new THREE.Mesh(frontNozzleGeo, brassMat);
      frontNozzle.position.set(0, 0.56, 0.15);

      h.add(base, barrel, flange, dome, nut, sideNozzle, frontNozzle);
      this.group.add(h);
      this.hydrants.push({
        mesh: h,
        x: s.x,
        z: s.z,
        broken: false,
        respawnTimer: 0,
      });
    }
  }

  hitBreakableProps(x, z, radius = 2.1) {
    const hits = [];
    for (const h of this.hydrants) {
      if (h.broken) continue;
      const dx = h.x - x;
      const dz = h.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        h.broken = true;
        h.respawnTimer = 25;
        const yaw = dist > 0.001 ? Math.atan2(dx, dz) : 0;
        h.mesh.rotation.set(0, yaw, 0);
        h.mesh.rotateX(Math.PI * 0.46);
        h.mesh.position.y = 0.18;
        hits.push({ x: h.x, z: h.z, kind: 'hydrant' });
      }
    }
    return hits;
  }

  // =========================================================================
  // 12D. SPINNING PINK OCEAN VIEW HOTEL SAVE CASSETTE (278, 148)
  // =========================================================================
  _buildOceanViewSaveCassette() {
    const pos = { x: 278, z: 148 };
    const root = new THREE.Group();
    root.position.set(pos.x, 0, pos.z);

    // Glowing hot-pink ground ring right outside Ocean View entrance
    const ringMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff2e97',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      })
    );
    const groundRing = new THREE.Mesh(this._track(new THREE.RingGeometry(0.78, 1.08, 28)), ringMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.12;
    root.add(groundRing);

    const cassettePivot = new THREE.Group();
    cassettePivot.position.y = 1.32;

    const shellMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ff2e97',
        emissive: '#ff1f8e',
        emissiveIntensity: 1.55,
        roughness: 0.22,
        metalness: 0.25,
      })
    );
    const darkReelMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#140c24', roughness: 0.45 })
    );
    const hubMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#00f0ff', emissiveIntensity: 0.8 })
    );
    const labelTex = this._track(createSaveCassetteLabelTexture());
    const labelMat = this._track(
      new THREE.MeshStandardMaterial({
        map: labelTex,
        emissiveMap: labelTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.72,
        roughness: 0.28,
      })
    );

    const body = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.16, 0.72, 0.16)), shellMat);
    const frontLabel = new THREE.Mesh(this._track(new THREE.PlaneGeometry(1.02, 0.52)), labelMat);
    frontLabel.position.set(0, 0.04, 0.084);
    const backLabel = new THREE.Mesh(this._track(new THREE.PlaneGeometry(1.02, 0.52)), labelMat);
    backLabel.rotation.y = Math.PI;
    backLabel.position.set(0, 0.04, -0.084);

    // Bottom trapezoid tape head bridge
    const bridge = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.76, 0.16, 0.2)), shellMat);
    bridge.position.set(0, -0.30, 0);

    // Dual visible tape reels
    const reelGeo = this._track(new THREE.CylinderGeometry(0.11, 0.11, 0.19, 12));
    reelGeo.rotateX(Math.PI / 2);
    const hubGeo = this._track(new THREE.CylinderGeometry(0.05, 0.05, 0.21, 8));
    hubGeo.rotateX(Math.PI / 2);
    for (const rx of [-0.25, 0.25]) {
      const reel = new THREE.Mesh(reelGeo, darkReelMat);
      reel.position.set(rx, 0.02, 0);
      const hub = new THREE.Mesh(hubGeo, hubMat);
      hub.position.set(rx, 0.02, 0);
      cassettePivot.add(reel, hub);
    }

    cassettePivot.add(body, frontLabel, backLabel, bridge);
    root.add(cassettePivot);
    this.group.add(root);
    this.saveCassette = { pivot: cassettePivot, groundRing, pos };
  }

  getSaveCassettePos() {
    return { x: 278, z: 148 };
  }

  // =========================================================================
  // 13. LIVE 24-HOUR DAY/SUNSET/NEON-NIGHT/DAWN CYCLE & 60 FPS UPDATE
  // =========================================================================
  setTimeOfDay(hours24) {
    const h = ((Number(hours24) || 0) % 24 + 24) % 24;
    this.timeOfDay = h;

    // 4 iconic 1986 Miami Solmar atmosphere keyframes (sorted by hour)
    const keys = [
      {
        h: 6.2, // Tropical Pastel Dawn
        top: '#325a9c',
        mid: '#ff8ea6',
        horizon: '#ffd2a0',
        glow: '#ffe2ad',
        cloudLight: '#ffe2d0',
        cloudShade: '#8d7488',
        fog: '#c9b7b4',
        stars: 0.16,
        sunInt: 1.65,
        sunColor: '#ffc896',
        hemiSky: '#a9b8dc',
        hemiGround: '#5c5048',
        hemiInt: 1.05,
        neonMult: 0.75,
        night: 0.25,
        oceanDeep: '#09527a',
        oceanBay: '#139db3',
      },
      {
        h: 12.5, // Bright Caribbean Sunlit Noon
        top: '#0f78cc',
        mid: '#5ec8f2',
        horizon: '#b4dff5',
        glow: '#fffbe6',
        cloudLight: '#ffffff',
        cloudShade: '#9ac6df',
        fog: '#9fd7eb',
        stars: 0.0,
        sunInt: 2.2,
        sunColor: '#fff5dc',
        hemiSky: '#bfe0f7',
        hemiGround: '#8a7a68',
        hemiInt: 0.85,
        neonMult: 0.2,
        night: 0.0,
        oceanDeep: '#0369a1',
        oceanBay: '#06b6d4',
      },
      {
        h: 18.65, // Iconic 1986 Solmar Golden Hour Sunset
        top: '#27406f',
        mid: '#e2805f',
        horizon: '#ffa45c',
        glow: '#ffd27a',
        cloudLight: '#ffc89e',
        cloudShade: '#80586a',
        fog: '#c99a80',
        stars: 0.14,
        sunInt: 2.35,
        sunColor: '#ffbd80',
        hemiSky: '#9aa3cc',
        hemiGround: '#54463d',
        hemiInt: 1.05,
        neonMult: 0.85,
        night: 0.32,
        oceanDeep: '#063d66',
        oceanBay: '#0ca8bd',
      },
      {
        h: 22.5, // Electric Midnight Neon Solmar
        top: '#050312',
        mid: '#180938',
        horizon: '#4e1561',
        glow: '#ff3b9a',
        cloudLight: '#5a247a',
        cloudShade: '#110726',
        fog: '#140929',
        stars: 0.96,
        sunInt: 0.58,
        sunColor: '#9ec2ff',
        hemiSky: '#40508c',
        hemiGround: '#1a0e29',
        hemiInt: 0.72,
        neonMult: 1.75,
        night: 1.0,
        oceanDeep: '#041c38',
        oceanBay: '#0b3e61',
      },
    ];

    // Clear blue daylight from 9 to 16; before this only one minute of the day looked like noon
    keys.splice(2, 0, { ...keys[1], h: 16 });
    keys[1] = { ...keys[1], h: 9 };

    let kA = keys[keys.length - 1];
    let kB = keys[0];
    let span = 24 - kA.h + kB.h;
    let t = (h >= kA.h ? h - kA.h : 24 - kA.h + h) / span;

    for (let i = 0; i < keys.length - 1; i++) {
      if (h >= keys[i].h && h < keys[i + 1].h) {
        kA = keys[i];
        kB = keys[i + 1];
        span = kB.h - kA.h;
        t = (h - kA.h) / span;
        break;
      }
    }
    const s = t * t * (3 - 2 * t);
    const lerpHex = (target, hexA, hexB) => {
      this._tmpColorA.set(hexA);
      this._tmpColorB.set(hexB);
      target.copy(this._tmpColorA).lerp(this._tmpColorB, s);
    };

    const nightFactor = THREE.MathUtils.lerp(kA.night, kB.night, s);
    this.nightFactor = nightFactor;

    if (this.skyUniforms) {
      lerpHex(this.skyUniforms.topColor.value, kA.top, kB.top);
      lerpHex(this.skyUniforms.midColor.value, kA.mid, kB.mid);
      lerpHex(this.skyUniforms.horizonColor.value, kA.horizon, kB.horizon);
      lerpHex(this.skyUniforms.fogColor.value, kA.fog, kB.fog);
      lerpHex(this.skyUniforms.glowColor.value, kA.glow, kB.glow);
      lerpHex(this.skyUniforms.cloudLight.value, kA.cloudLight, kB.cloudLight);
      lerpHex(this.skyUniforms.cloudShade.value, kA.cloudShade, kB.cloudShade);
      this.skyUniforms.starStrength.value = THREE.MathUtils.lerp(kA.stars, kB.stars, s);

      // Move sun/moon arc cleanly across the tropical Miami sky
      const isNightOrb = h >= 19.6 || h < 5.6;
      const orbAngle = isNightOrb
        ? ((h >= 19.6 ? h - 19.6 : h + 4.4) / 10.0) * Math.PI
        : ((h - 5.6) / 14.0) * Math.PI;
      const elev = Math.max(0.16, Math.sin(orbAngle) * 0.72 + 0.14);
      const azim = Math.cos(orbAngle) * 0.92;
      this._tmpSunDir.set(Math.max(0.35, Math.abs(azim) * 0.85 + 0.25), elev, -azim * 0.62 - 0.15).normalize();
      this.skyUniforms.sunDir.value.copy(this._tmpSunDir);

      if (this.sunSprite) {
        this.sunSprite.position.set(
          this._lastSkyX + this._tmpSunDir.x * 370,
          this._tmpSunDir.y * 370,
          this._lastSkyZ + this._tmpSunDir.z * 370
        );
        this.sunSprite.material.color.set(isNightOrb ? '#dbeeff' : '#fff8e8');
      }
    }

    if (this.oceanUniforms) {
      lerpHex(this.oceanUniforms.uDeepColor.value, kA.oceanDeep, kB.oceanDeep);
      lerpHex(this.oceanUniforms.uBayColor.value, kA.oceanBay, kB.oceanBay);
      lerpHex(this.oceanUniforms.uFogColor.value, kA.fog, kB.fog);
      if (this.oceanUniforms.uSunDir) {
        this.oceanUniforms.uSunDir.value.copy(this._tmpSunDir);
      }
      if (this.oceanUniforms.uSkyTop) {
        lerpHex(this.oceanUniforms.uSkyTop.value, kA.top, kB.top);
      }
      if (this.oceanUniforms.uSkyHorizon) {
        lerpHex(this.oceanUniforms.uSkyHorizon.value, kA.horizon, kB.horizon);
      }
      if (this.oceanUniforms.uSunReflect) {
        lerpHex(this.oceanUniforms.uSunReflect.value, kA.glow, kB.glow);
      }
      if (this.oceanUniforms.uShallowColor) {
        this._tmpColorA.set('#32f2e4');
        this._tmpColorB.set('#147885');
        this.oceanUniforms.uShallowColor.value.copy(this._tmpColorA).lerp(this._tmpColorB, nightFactor);
      }
    }

    if (this.scene.fog) {
      lerpHex(this.scene.fog.color, kA.fog, kB.fog);
      if (this.scene.background && this.scene.background.isColor) {
        this.scene.background.copy(this.scene.fog.color);
      }
    }
    if (this.sunLight) {
      this.sunLight.intensity = THREE.MathUtils.lerp(kA.sunInt, kB.sunInt, s);
      lerpHex(this.sunLight.color, kA.sunColor, kB.sunColor);
    }
    if (this.hemiLight) {
      this.hemiLight.intensity = THREE.MathUtils.lerp(kA.hemiInt, kB.hemiInt, s);
      lerpHex(this.hemiLight.color, kA.hemiSky, kB.hemiSky);
      lerpHex(this.hemiLight.groundColor, kA.hemiGround, kB.hemiGround);
    }

    const neonMult = THREE.MathUtils.lerp(kA.neonMult, kB.neonMult, s);
    for (const np of this.neonPointLights) {
      if (np.light) {
        np.light.intensity = np.baseIntensity * neonMult;
      } else if (np.mat) {
        np.mat.opacity = Math.min(0.2, np.baseOpacity * neonMult); // a tint on the ground, not paint
      }
    }
    if (this.lampGlobeMat) {
      this.lampGlobeMat.emissiveIntensity = 0.75 + nightFactor * 2.15;
    }
    this._updateRoadWetness();
    return nightFactor;
  }

  _updateRoadWetness() {
    const wetness = THREE.MathUtils.clamp(
      Math.max(this._rainWetness, this.nightFactor * 0.82),
      0,
      1
    );
    const mirrorBlend = wetness > 0.15 ? (wetness - 0.15) / 0.85 : 0;
    // The roughness map has puddles painted in; pushed past 1 they dry up, so a sunny road has no white blotches
    const roughness =
      THREE.MathUtils.lerp(0.86, 0.16, mirrorBlend) + 7 * Math.max(0, 1 - mirrorBlend * 4);
    const metalness = THREE.MathUtils.lerp(0.05, 0.58, mirrorBlend);
    const envMapIntensity = THREE.MathUtils.lerp(0.7, 0.35 + 0.9 * (1 - this.nightFactor), mirrorBlend); // the reflected sky is a sunset, too bright for night

    for (let i = 0; i < this.roadMaterials.length; i++) {
      const mat = this.roadMaterials[i];
      mat.roughness = roughness;
      mat.metalness = metalness;
      mat.envMapIntensity = envMapIntensity;
    }

    if (this.roadNeonReflectionMat) {
      const reflectStrength = Math.max(this._rainWetness, this.nightFactor * 0.75);
      this.roadNeonReflectionMat.opacity = reflectStrength * 0.55;
      this.roadNeonReflectionMat.visible = reflectStrength > 0.02;
    }

    if (this.volumetricShaftMat) {
      this.volumetricShaftMat.uniforms.uIntensity.value = Math.max(
        0.18,
        this.nightFactor * 0.85 + this._rainWetness * 0.45
      );
    }
  }

  setRainWetness(wetFactor) {
    this._rainWetness = THREE.MathUtils.clamp(Number(wetFactor) || 0, 0, 1);
    this._updateRoadWetness();
    return this._rainWetness;
  }

  cycleAtmosphere() {
    const presets = [
      { name: 'Golden Hour Sunset', hours: 18.65 },
      { name: 'Electric Neon Night', hours: 22.5 },
      { name: 'Miami Sunlit Noon', hours: 12.5 },
      { name: 'Tropical Pastel Dawn', hours: 6.2 },
    ];
    this.atmosphereIndex = (this.atmosphereIndex + 1) % presets.length;
    const preset = presets[this.atmosphereIndex];
    this.setTimeOfDay(preset.hours);
    return preset.name;
  }

  update(elapsedSec, dt = 0.016, playerX = 288, playerZ = 148, camX = playerX, camZ = playerZ) {
    this._elapsedSec = elapsedSec;
    if (arguments.length >= 3) {
      this.updateShadowTarget(playerX, playerZ);
      const skyX = Number.isFinite(camX) ? camX : playerX;
      const skyZ = Number.isFinite(camZ) ? camZ : playerZ;
      if (Number.isFinite(skyX) && Number.isFinite(skyZ)) {
        this._lastSkyX = skyX;
        this._lastSkyZ = skyZ;
        if (this.skyMesh) this.skyMesh.position.set(skyX, 0, skyZ);
        if (this.sunSprite && this.skyUniforms?.sunDir) {
          const sd = this.skyUniforms.sunDir.value;
          this.sunSprite.position.set(skyX + sd.x * 370, sd.y * 370, skyZ + sd.z * 370);
        }
      }
    }
    if (this.skyUniforms?.uTime) this.skyUniforms.uTime.value = elapsedSec;
    if (this.oceanUniforms) {
      this.oceanUniforms.uTime.value = elapsedSec;
      if (this.scene.fog && 'density' in this.scene.fog) {
        this.oceanUniforms.uFogDensity.value = this.scene.fog.density;
      }
    }
    if (this.palmUniforms) this.palmUniforms.uPalmTime.value = elapsedSec;
    if (this.surfWaves.length > 0) {
      for (let i = 0; i < this.surfWaves.length; i++) {
        const sw = this.surfWaves[i];
        const wave = Math.sin(elapsedSec * 1.18 - sw.phase);
        sw.mesh.position.set(wave * sw.ampX, -wave * 0.085, 0);
        sw.mat.opacity = Math.max(0.16, sw.baseOpacity + 0.24 * Math.sin(elapsedSec * 1.18 - sw.phase + 0.55));
        if (sw.tex) {
          sw.tex.offset.x = (elapsedSec * 0.014) % 1;
        }
      }
    }

    // Easter Egg #1: Chocolate Easter Egg gentle bob, spin & glint
    if (this.chocolateEgg) {
      this.chocolateEgg.pivot.rotation.y = elapsedSec * 1.15;
      this.chocolateEgg.pivot.position.y = 2.18 + Math.sin(elapsedSec * 2.6) * 0.1;
      const gs = 1 + Math.sin(elapsedSec * 4.0) * 0.07;
      this.chocolateEgg.glintRing.scale.set(gs, gs, 1);
    }

    // Easter Egg #3: Great White Shark swimming circle + swinging tail fin
    if (this.sharkRig) {
      const sr = this.sharkRig;
      const ang = elapsedSec * 0.42;
      const sx = sr.centerX + Math.cos(ang) * sr.radius;
      const sz = sr.centerZ + Math.sin(ang) * sr.radius;
      sr.root.position.set(sx, -0.42 + Math.sin(elapsedSec * 2.2) * 0.08, sz);
      // Tangent direction of clockwise orbit (+Z forward)
      sr.root.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
      sr.tailPivot.rotation.y = Math.sin(elapsedSec * 5.8) * 0.36;
    }

    // Easter Egg #4: Interactive Keepy-Uppy Beach Ball arcade bounce physics
    if (this.beachBallMesh) {
      const stepDt = Math.min(dt, 0.05);
      const radius = 0.55;
      this.beachBallVel.y -= 14.5 * stepDt;
      this.beachBallPos.addScaledVector(this.beachBallVel, stepDt);

      // Keep ball on 1km Solmar Beach shoreline bounds
      if (this.beachBallPos.x < 327.5) {
        this.beachBallPos.x = 327.5;
        this.beachBallVel.x = Math.abs(this.beachBallVel.x) * 0.65;
      } else if (this.beachBallPos.x > 398.0) {
        this.beachBallPos.x = 398.0;
        this.beachBallVel.x = -Math.abs(this.beachBallVel.x) * 0.65;
      }
      if (this.beachBallPos.z < -375) {
        this.beachBallPos.z = -375;
        this.beachBallVel.z = Math.abs(this.beachBallVel.z) * 0.65;
      } else if (this.beachBallPos.z > 395) {
        this.beachBallPos.z = 395;
        this.beachBallVel.z = -Math.abs(this.beachBallVel.z) * 0.65;
      }

      if (this.beachBallPos.y <= radius) {
        this.beachBallPos.y = radius;
        if (this.beachBallVel.y < -0.95) {
          this.beachBallVel.y = -this.beachBallVel.y * 0.62;
          this.beachBallVel.x *= 0.88;
          this.beachBallVel.z *= 0.88;
          this.beachBallGroundBounces += 1;
          this.beachBallLastBounceTime = elapsedSec;
        } else {
          this.beachBallVel.y = 0;
          const drag = Math.max(0, 1 - stepDt * 2.2);
          this.beachBallVel.x *= drag;
          this.beachBallVel.z *= drag;
          this.beachBallSandRestTime += stepDt;
          if (this.beachBallSandRestTime > 1.8) {
            this.beachBallCombo = 0;
          }
        }
      }

      this.beachBallMesh.position.copy(this.beachBallPos);
      this.beachBallMesh.rotation.x += this.beachBallVel.z * stepDt * 1.8;
      this.beachBallMesh.rotation.z -= this.beachBallVel.x * stepDt * 1.8;
      if (this.beachBallPos.y > radius + 0.05) {
        this.beachBallMesh.rotation.y += stepDt * 2.4;
      }

      if (this.beachBallShadow) {
        this.beachBallShadow.position.set(this.beachBallPos.x, 0.02, this.beachBallPos.z);
        const hFactor = Math.max(0.35, 1 - (this.beachBallPos.y - radius) * 0.14);
        this.beachBallShadow.scale.set(hFactor, hFactor, 1);
      }
    }

    // Easter Egg #5: Apartment 3C spinning retro neon chainsaw prop
    if (this.apt3cChainsaw) {
      this.apt3cChainsaw.pivot.rotation.y = elapsedSec * 1.65;
      this.apt3cChainsaw.pivot.position.y = 1.42 + Math.sin(elapsedSec * 2.9) * 0.1;
      const hs = 1 + Math.sin(elapsedSec * 4.2) * 0.06;
      this.apt3cChainsaw.haloTorus.scale.set(hs, hs, 1);
    }

    // Easter Egg #6: Star Pool glowing turquoise water pulse
    if (this.starPoolWater) {
      this.starPoolWater.emissiveIntensity = 1.2 + Math.sin(elapsedSec * 2.8) * 0.25;
    }

    // Easter Egg #7: Sky Sun/Moon shoot pop feedback
    if (this._sunPopTimer > 0 && this.sunSprite) {
      this._sunPopTimer = Math.max(0, this._sunPopTimer - dt);
      const baseScale = this.sunBaseScale * this.moonScales[this.moonSizeIndex];
      const pop = 1 + Math.sin((this._sunPopTimer / 0.26) * Math.PI) * 0.16;
      this.sunSprite.scale.set(baseScale * pop, baseScale * pop, 1);
    }

    // Smashable Fire Hydrants respawn countdown
    for (const h of this.hydrants) {
      if (!h.broken) continue;
      h.respawnTimer -= dt;
      if (h.respawnTimer <= 0) {
        h.broken = false;
        h.respawnTimer = 0;
        h.mesh.rotation.set(0, 0, 0);
        h.mesh.position.set(h.x, 0, h.z);
      }
    }

    // Breakable Street Lamp Poles: gravity tumble & 45s respawn (updates GPU matrices ONLY when dirty!)
    if (this.streetPoles.length > 0 && this.poleInstanced) {
      const maxFallAngle = Math.PI * 0.48;
      for (let i = 0; i < this.streetPoles.length; i++) {
        const p = this.streetPoles[i];
        if (!p.broken) continue;

        if (p.falling) {
          p.fallVel = Math.min(14.0, p.fallVel + 16.5 * dt);
          p.fallAngle += p.fallVel * dt;
          if (p.fallAngle >= maxFallAngle) {
            p.fallAngle = maxFallAngle;
            p.falling = false;
          }
          this._updateSinglePoleMatrix(p);
        }

        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.broken = false;
          p.falling = false;
          p.fallAngle = 0;
          p.fallVel = 0;
          p.respawnTimer = 0;
          this._updateSinglePoleMatrix(p);
        }
      }

      if (this._polesDirty) {
        this.poleInstanced.poles.instanceMatrix.needsUpdate = true;
        this.poleInstanced.hoods.instanceMatrix.needsUpdate = true;
        this.poleInstanced.bulbs.instanceMatrix.needsUpdate = true;
        this._polesDirty = false;
      }
    }

    // 10 Solmar Petrol & Metan-Gaz Station Refueling Rings (distance-culled)
    if (this.gasStationRings.length > 0) {
      for (let i = 0; i < this.gasStationRings.length; i++) {
        const gs = this.gasStationRings[i];
        const dx = gs.x - playerX;
        const dz = gs.z - playerZ;
        if (dx * dx + dz * dz > 190 * 190) continue;
        const wave = Math.sin(elapsedSec * 3.8 + gs.phase);
        const s = 0.94 + wave * 0.08;
        gs.ring.scale.set(s, s, 1);
        gs.ringMat.opacity = 0.56 + wave * 0.22;
      }
    }

    // 2 Car Dealership Showrooms: rotating display car pedestal & pulsing cyan/gold trigger ring
    if (this.dealershipShowrooms.length > 0) {
      for (let i = 0; i < this.dealershipShowrooms.length; i++) {
        const ds = this.dealershipShowrooms[i];
        const dx = ds.x - playerX;
        const dz = ds.z - playerZ;
        if (dx * dx + dz * dz > 220 * 220) continue;
        ds.turntable.rotation.y = elapsedSec * 0.55 + ds.phase;
        const wave = Math.sin(elapsedSec * 4.2 + ds.phase);
        const outerS = 0.94 + wave * 0.09;
        const innerS = 0.96 - wave * 0.07;
        ds.outerRing.scale.set(outerS, outerS, 1);
        ds.innerRing.scale.set(innerS, innerS, 1);
        ds.cyanRingMat.opacity = 0.62 + wave * 0.22;
        ds.goldRingMat.opacity = 0.58 - wave * 0.18;
      }
    }

    // Spinning Pink Ocean View Save Cassette
    if (this.saveCassette) {
      this.saveCassette.pivot.rotation.y = elapsedSec * 2.1;
      this.saveCassette.pivot.position.y = 1.32 + Math.sin(elapsedSec * 3.1) * 0.14;
      const rs = 1 + Math.sin(elapsedSec * 3.8) * 0.09;
      this.saveCassette.groundRing.scale.set(rs, rs, 1);
    }

    // Ringing The Operator Payphone Booths (distance-culled pulse & vibrating receiver)
    if (this.payphoneBooths && this.payphoneBooths.length > 0) {
      const pulse = 0.88 + Math.sin(elapsedSec * 6.5) * 0.16;
      const ringBurst = Math.sin(elapsedSec * 3.2) > 0.35;
      for (let i = 0; i < this.payphoneBooths.length; i++) {
        const pb = this.payphoneBooths[i];
        const dx = pb.x - playerX;
        const dz = pb.z - playerZ;
        if (dx * dx + dz * dz > 190 * 190) continue;
        pb.beaconRing.scale.set(pulse, pulse, 1);
        pb.beaconRingMat.opacity = 0.45 + Math.sin(elapsedSec * 5.2 + i) * 0.25;
        pb.handset.rotation.z = ringBurst ? Math.sin(elapsedSec * 44) * 0.18 : 0;
      }
    }

    // Soaring 1986 Commercial 747 Jet Airliner orbiting Solmar skyline
    if (this.flyingAirliner) {
      const fa = this.flyingAirliner;
      const ang = elapsedSec * 0.055;
      const px = Math.cos(ang) * fa.radiusX;
      const pz = Math.sin(ang) * fa.radiusZ;
      const vx = -Math.sin(ang) * fa.radiusX;
      const vz = Math.cos(ang) * fa.radiusZ;
      fa.group.position.set(px, fa.altitude + Math.sin(elapsedSec * 0.35) * 3.5, pz);
      fa.group.rotation.y = Math.atan2(vx, vz);
      fa.group.rotation.z = -0.14;
      const strobeOn = Math.floor(elapsedSec * 3.5) % 2 === 0;
      fa.strobeL.visible = strobeOn;
      fa.strobeR.visible = strobeOn;
    }

    // Explosive Fuel Barrels respawn countdown
    if (this.explosiveBarrels && this.explosiveBarrels.length > 0) {
      for (let i = 0; i < this.explosiveBarrels.length; i++) {
        const b = this.explosiveBarrels[i];
        if (b.alive) continue;
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.alive = true;
          b.respawnTimer = 0;
          b.group.visible = true;
        }
      }
    }

    // Spinning green health cross atop Snack / Pizza Heal Kiosks (distance-culled)
    if (this.healKiosks && this.healKiosks.length > 0) {
      const kPulse = 0.92 + Math.sin(elapsedSec * 4.8) * 0.1;
      for (let i = 0; i < this.healKiosks.length; i++) {
        const hk = this.healKiosks[i];
        const dx = hk.x - playerX;
        const dz = hk.z - playerZ;
        if (dx * dx + dz * dz > 190 * 190) continue;
        hk.crossPivot.rotation.y = elapsedSec * 1.9 + i;
        hk.hRing.scale.set(kPulse, kPulse, 1);
      }
    }

    // Gulf Outfitters weapon storefronts: spinning emblem & pulsing green/gold entry rings (distance-culled)
    if (this.ammuNationShops && this.ammuNationShops.length > 0) {
      for (let i = 0; i < this.ammuNationShops.length; i++) {
        const shop = this.ammuNationShops[i];
        const dx = shop.x - playerX;
        const dz = shop.z - playerZ;
        if (dx * dx + dz * dz > 190 * 190) continue;
        const wave = Math.sin(elapsedSec * 4.4 + shop.phase);
        const outerScale = 0.94 + wave * 0.09;
        const innerScale = 0.96 - wave * 0.07;
        shop.emblemPivot.rotation.y = elapsedSec * 2.1 + shop.phase;
        shop.emblemPivot.position.y = 3.55 + Math.sin(elapsedSec * 2.8 + shop.phase) * 0.1;
        shop.outerRing.scale.set(outerScale, outerScale, 1);
        shop.innerRing.scale.set(innerScale, innerScale, 1);
        shop.greenRingMat.opacity = 0.54 + wave * 0.22;
        shop.goldRingMat.opacity = 0.58 - wave * 0.18;
      }
    }

    // Starlight Neon Casino Marquees: rotating diamond/chip emblem & pulsing golden entry rings
    if (this.casinoLandmarks && this.casinoLandmarks.length > 0) {
      for (let i = 0; i < this.casinoLandmarks.length; i++) {
        const cl = this.casinoLandmarks[i];
        const dx = cl.x - playerX;
        const dz = cl.z - playerZ;
        if (dx * dx + dz * dz > 220 * 220) continue;
        const wave = Math.sin(elapsedSec * 4.0 + cl.phase);
        const outerScale = 0.94 + wave * 0.1;
        const innerScale = 0.96 - wave * 0.08;
        cl.emblemPivot.rotation.y = elapsedSec * 1.65 + cl.phase;
        cl.emblemPivot.position.y = cl.emblemBaseY + Math.sin(elapsedSec * 2.5 + cl.phase) * 0.18;
        cl.outerRing.scale.set(outerScale, outerScale, 1);
        cl.innerRing.scale.set(innerScale, innerScale, 1);
        cl.goldRingMat.opacity = 0.62 + wave * 0.2;
        cl.pinkRingMat.opacity = 0.55 - wave * 0.16;
      }
    }

    // Mt. Solmar Highlands Crystal Waterfall UV cascade & lagoon foam shimmer
    if (this.waterfallEffects && this.waterfallEffects.length > 0) {
      for (let i = 0; i < this.waterfallEffects.length; i++) {
        const wf = this.waterfallEffects[i];
        wf.tex.offset.y = (wf.tex.offset.y + dt * 1.45) % 1;
        const fs = 0.92 + Math.sin(elapsedSec * 4.2 + i) * 0.1;
        wf.foamRing.scale.set(fs, fs, 1);
        wf.foamRingMat.opacity = 0.56 + Math.sin(elapsedSec * 5.0) * 0.18;
      }
    }

    if (this.lighthouse) {
      this.lighthouse.beaconPivot.rotation.y = elapsedSec * 0.65;
      this.lighthouse.lampCore.rotation.y = elapsedSec * 1.4;
    }
    if (this.atcRadar) {
      this.atcRadar.rotation.y = elapsedSec * 1.35;
    }
    if (this.baxterRadar) {
      const bdx = -490 - playerX;
      const bdz = 408 - playerZ;
      if (bdx * bdx + bdz * bdz <= 220 * 220) {
        this.baxterRadar.rotation.y = elapsedSec * 1.15;
      }
    }
    if (this.fountainWater) {
      const s = 0.92 + Math.sin(elapsedSec * 5.2) * 0.12;
      this.fountainWater.scale.set(1, s, 1);
    }
    if (this.payNSprayRing) {
      const s = 1 + Math.sin(elapsedSec * 3.5) * 0.08;
      this.payNSprayRing.scale.set(s, s, 1);
    }

    for (const y of this.yachts) {
      const rs = y.rollScale || 1.0;
      y.mesh.position.y = y.baseY + Math.sin(elapsedSec * 1.35 + y.phase) * 0.18 * rs;
      y.mesh.rotation.z = Math.sin(elapsedSec * 1.05 + y.phase) * 0.03 * rs;
      y.mesh.rotation.x = Math.cos(elapsedSec * 0.85 + y.phase) * 0.018 * rs;
    }

    for (const tl of this.trafficLights) {
      const green = Math.floor((elapsedSec + tl.offset) / 6) % 2 === 0;
      if (green !== tl._lastGreen) {
        tl._lastGreen = green;
        tl.greenMat.color.setHex(green ? 0x22c55e : 0x143320);
        tl.redMat.color.setHex(green ? 0x3b1014 : 0xef4444);
      }
    }

    for (const ab of this.aviationBeacons) {
      const on = Math.sin(elapsedSec * 4.5 + ab.phase) > 0.2;
      if (on !== ab._lastOn) {
        ab._lastOn = on;
        ab.mat.color.setHex(on ? 0xff1e42 : 0x3a0a14);
      }
    }

    const maxAnimDistSq = 220 * 220;

    for (const mesh of this.pickupMeshes.values()) {
      if (!mesh.visible) continue;
      const dx = mesh.position.x - playerX;
      const dz = mesh.position.z - playerZ;
      if (dx * dx + dz * dz > maxAnimDistSq) continue;
      mesh.rotation.y = elapsedSec * 2.2;
      mesh.position.y = 1.0 + Math.sin(elapsedSec * 3.0) * 0.18;
    }

    if (this.missionBeacon?.group.visible) {
      const { group, ring } = this.missionBeacon;
      showOnlyRingWhenClose(group, ring, group.position.x - playerX, group.position.z - playerZ);
    }
    for (const mk of this.missionStartMarkers) {
      const dx = mk.group.position.x - playerX;
      const dz = mk.group.position.z - playerZ;
      if (dx * dx + dz * dz > maxAnimDistSq) continue;
      showOnlyRingWhenClose(mk.group, mk.groundRing, dx, dz);
      const pulse = Math.sin(elapsedSec * 3.4 + mk.phase);
      const cylScale = 1 + pulse * 0.055;
      mk.outerCyl.scale.set(cylScale, 1 + pulse * 0.04, cylScale);
      mk.outerCylMat.opacity = 0.68 + pulse * 0.16;
      const ringScale = 1 + Math.sin(elapsedSec * 3.8 + mk.phase) * 0.08;
      mk.groundRing.scale.set(ringScale, ringScale, 1);
      mk.innerCyl.rotation.y = -elapsedSec * 0.75 + mk.phase;

      const bobY = 2.8 + Math.sin(elapsedSec * 2.6 + mk.phase) * 0.22;
      mk.badgeGroup.position.y = bobY;
      mk.badgeGroup.rotation.y = elapsedSec * 1.85 + mk.phase;
      mk.haloSprite.position.y = bobY;
      const haloScale = 1.68 + pulse * 0.14;
      mk.haloSprite.scale.set(haloScale, haloScale, 1);
    }

    // 3 Glowing Rotating Rampage Skull Icons (only animated within 220m for 60 FPS!)
    for (const rm of this.rampageMarkers) {
      const dx = rm.x - playerX;
      const dz = rm.z - playerZ;
      if (dx * dx + dz * dz > maxAnimDistSq) continue;
      rm.skullPivot.rotation.y = elapsedSec * 2.1 + rm.phase;
      rm.skullPivot.position.y = 2.35 + Math.sin(elapsedSec * 3.1 + rm.phase) * 0.24;
      const ringScale = 1 + Math.sin(elapsedSec * 4.2 + rm.phase) * 0.12;
      rm.groundRing.scale.set(ringScale, ringScale, 1);
    }

    // Checkered Street Race Arches & Off-Road Registration Kiosks (pulse within 240m!)
    for (const ra of this.raceArches) {
      const dx = ra.x - playerX;
      const dz = ra.z - playerZ;
      if (dx * dx + dz * dz > maxAnimDistSq) continue;
      const orbScale = 1 + Math.sin(elapsedSec * 4.6 + ra.phase) * 0.2;
      for (const orb of ra.orbs) {
        orb.scale.setScalar(orbScale);
      }
      if (ra.flagBeacon) {
        ra.flagBeacon.rotation.y = elapsedSec * 1.9 + ra.phase;
        ra.flagBeacon.rotation.x = Math.sin(elapsedSec * 1.5 + ra.phase) * 0.25;
        ra.flagBeacon.position.y = 6.05 + Math.sin(elapsedSec * 3.1 + ra.phase) * 0.22;
      }
      if (ra.outerRing) {
        const rs = 1 + Math.sin(elapsedSec * 4.0 + ra.phase) * 0.1;
        ra.outerRing.scale.set(rs, rs, 1);
      }
    }

    if (this.missionBeacon?.group.visible) {
      this.missionBeacon.diamond.rotation.y = elapsedSec * 2.4;
      this.missionBeacon.diamond.position.y = 2.6 + Math.sin(elapsedSec * 3.2) * 0.35;
      const rs = 1 + Math.sin(elapsedSec * 4.0) * 0.1;
      this.missionBeacon.ring.scale.set(rs, rs, 1);
    }

    if (this.gpsBeacon?.visible && this._gpsBeaconParts) {
      const gp = this._gpsBeaconParts;
      gp.pinGroup.rotation.y = elapsedSec * 2.6;
      gp.pinGroup.position.y = 3.55 + Math.sin(elapsedSec * 3.4) * 0.42;
      const innerPulse = 1 + Math.sin(elapsedSec * 4.2) * 0.12;
      gp.innerRing.scale.set(innerPulse, innerPulse, 1);
      const outerCycle = (elapsedSec * 0.85) % 1;
      const outerScale = 0.88 + outerCycle * 0.55;
      gp.outerRing.scale.set(outerScale, outerScale, 1);
      gp.outerRingMat.opacity = (1 - outerCycle) * 0.78;
      const beamScale = 1 + Math.sin(elapsedSec * 2.8) * 0.08;
      gp.outerBeam.scale.set(beamScale, 1, beamScale);
      gp.outerBeamMat.opacity = 0.2 + Math.sin(elapsedSec * 3.2) * 0.06;
    }

    if (playerX > 210) {
      for (const lf of this.lifeguardFlags) {
        const posAttr = lf.geo.attributes.position;
        const base = lf.baseCoords;
        for (let i = 0; i < posAttr.count; i++) {
          const bx = base[i * 2];
          const by = base[i * 2 + 1];
          const dist = bx / 1.55;
          const wave =
            Math.sin(elapsedSec * 5.6 - bx * 3.6 + lf.phase) * 0.16 * dist +
            Math.cos(elapsedSec * 3.4 - by * 2.2 + lf.phase) * 0.04 * dist;
          posAttr.setZ(i, wave);
        }
        posAttr.needsUpdate = true;
      }
    }

    for (const gf of this.golfFlags) {
      const dx = gf.mesh.position.x - playerX;
      const dz = gf.mesh.position.z - playerZ;
      if (dx * dx + dz * dz > maxAnimDistSq) continue;
      gf.mesh.rotation.y = -0.3 + Math.sin(elapsedSec * 3.8 + gf.phase) * 0.28;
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
