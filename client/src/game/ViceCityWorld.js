import * as THREE from 'three';
import { BRIDGES, BUILDINGS, INITIAL_PICKUPS, PAY_N_SPRAY, ROADS } from '../config/worldData';
import { MISSION_START_MARKERS } from '../config/economy';
import {
  createArtDecoFacadeTexture,
  createAsphaltTextures,
  createBeachSandTexture,
  createPalmBarkTexture,
  createSidewalkTexture,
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
  ctx.fillText(text, 256, 66);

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

  // Bright Vice City mission halo strongest near pavement, fading softly upward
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

  // Outer classic GTA Vice City pink neon aura border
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

  // Bold classic GTA mission letter (L, C, M, D, V)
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

  // Authentic 1986 Vice City Green & Gold VCPD Shield Crest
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
  ctx.fillText('VCPD', 128, 126);

  ctx.font = '700 20px Orbitron, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('VICE CITY', 128, 174);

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
  ctx.fillText('VCN SECRET ALCOVE • 1986', 256, 120);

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
  ctx.fillText('VICE CITY', 128, 34);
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
  ctx.fillText('VICE CITY SAVE', 256, 28);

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
    this.atmosphereIndex = 0;

    this.yachts = [];
    this.citizens = [];
    this.trafficLights = [];
    this.aviationBeacons = [];
    this.lifeguardFlags = [];
    this.golfFlags = [];
    this.lighthouse = null;
    this.atcRadar = null;
    this.fountainWater = null;
    this._skyscraperBeaconPoints = [];
    this.pickupMeshes = new Map();
    this.missionStartMarkers = [];
    this.missionBeacon = null;
    this.gpsBeacon = null;
    this._gpsBeaconParts = null;
    this.payNSprayRing = null;
    this.sunSprite = null;
    this.sunBaseScale = 126;
    this.moonSizeIndex = 0;
    this.moonScales = [1.0, 1.65, 2.4, 3.3, 4.4];
    this._sunPopTimer = 0;

    this.hydrants = [];
    this.saveCassette = null;
    this.chocolateEgg = null;
    this.sharkRig = null;
    this.apt3cChainsaw = null;
    this.starPoolWater = null;
    this.beachBallMesh = null;
    this.beachBallShadow = null;
    this.beachBallPos = new THREE.Vector3(162, 0.55, 46);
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
    this._buildPayNSprayGarage();
    this._buildOceanBeachLighthouse();
    this._buildCortezYachtAndBayBoats();
    this._buildTrafficLightsAndStreetFurniture();
    this._buildPickups();
    this._buildAmbientCitizens();
    this._buildMissionStartMarkers();
    this._buildMissionBeacon();
    this._buildCustomGpsBeacon();
    this._buildInstancedPalms();
    this._buildInstancedStreetLamps();
    this._buildEasterEggs();
    this._buildFireHydrants();
    this._buildOceanViewSaveCassette();
  }

  _track(obj) {
    if (obj) this.disposables.push(obj);
    return obj;
  }

  // =========================================================================
  // 1. SKY DOME, MIAMI GOLDEN SUN & COASTAL LIGHTING
  // =========================================================================
  _buildSkyAndLighting() {
    const skyGeo = this._track(new THREE.SphereGeometry(560, 32, 20));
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
    const sunSprite = new THREE.Sprite(
      this._track(new THREE.SpriteMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false }))
    );
    sunSprite.position.set(390, 82, -135);
    sunSprite.scale.set(this.sunBaseScale, this.sunBaseScale, 1);
    this.sunSprite = sunSprite;
    this.group.add(sunSprite);

    this.scene.fog = new THREE.FogExp2('#f4b496', 0.00165);

    this.hemiLight = new THREE.HemisphereLight('#9be0ff', '#d6a87c', 1.18);
    this.group.add(this.hemiLight);

    const dir = new THREE.DirectionalLight('#ffebb8', 2.25);
    this.sunLight = dir;
    dir.position.set(180, 115, -75);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 2048;
    dir.shadow.mapSize.height = 2048;
    dir.shadow.camera.near = 25;
    dir.shadow.camera.far = 520;
    const d = 220;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    dir.shadow.bias = -0.0005;
    this.group.add(dir);

    const cityFill = new THREE.DirectionalLight('#8ce0ff', 0.45);
    cityFill.position.set(-160, 65, 110);
    this.group.add(cityFill);
  }

  // =========================================================================
  // 2. TURQUOISE CARIBBEAN OCEAN, VICE BAY & 5-ISLAND ARCHIPELAGO
  // =========================================================================
  _buildOceanAndArchipelago() {
    // Full-world shimmering turquoise Biscayne / Vice Bay & Atlantic Ocean plane (-460..+460)
    const oceanGeo = this._track(new THREE.PlaneGeometry(920, 920, 64, 64));
    this.oceanUniforms = {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#075985') },
      uBayColor: { value: new THREE.Color('#0ea5b7') },
      uShallowColor: { value: new THREE.Color('#22e0dc') },
      uSunReflect: { value: new THREE.Color('#ffe494') },
    };
    const oceanMat = this._track(
      new THREE.ShaderMaterial({
        uniforms: this.oceanUniforms,
        vertexShader: `
          uniform float uTime;
          varying vec3 vWorldPos;
          void main() {
            vec3 pos = position;
            float wave = sin(pos.x * 0.09 + uTime * 1.55) * 0.15 + cos(pos.y * 0.08 + uTime * 1.15) * 0.13;
            pos.z += wave;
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
          varying vec3 vWorldPos;
          void main() {
            // Turquoise shallow glow inside Vice Bay (|x| < 56) & along Vice Beach surf (x ~ 198)
            float inBay = 1.0 - smoothstep(42.0, 62.0, abs(vWorldPos.x));
            float eastOcean = smoothstep(192.0, 260.0, vWorldPos.x);
            float westOcean = smoothstep(-194.0, -260.0, vWorldPos.x);
            float deepFactor = clamp(eastOcean + westOcean, 0.0, 1.0);

            vec3 col = mix(uBayColor, uDeepColor, deepFactor);
            col = mix(col, uShallowColor, inBay * 0.45);

            // Turquoise surf shallows near East Beach edge (x = 194..216)
            float beachShallow = (1.0 - smoothstep(194.0, 224.0, vWorldPos.x)) * step(186.0, vWorldPos.x);
            col = mix(col, uShallowColor, beachShallow * 0.65);

            // Animated sun glitter & tropical water caustics
            float ripple = sin(vWorldPos.x * 0.34 - uTime * 2.2) * cos(vWorldPos.z * 0.28 + uTime * 1.6);
            float glint = pow(max(0.0, sin(vWorldPos.x * 0.18 + uTime * 1.4) * sin(vWorldPos.z * 0.22 - uTime * 1.8)), 3.0);
            col += vec3(0.18, 0.52, 0.55) * max(0.0, ripple) * 0.18;
            col += uSunReflect * glint * 0.34;

            // Golden sun reflection shimmer path across the Atlantic
            float sunBand = exp(-pow((vWorldPos.z + 60.0) * 0.0085, 2.0)) * smoothstep(170.0, 230.0, vWorldPos.x);
            col += uSunReflect * sunBand * (0.24 + max(0.0, ripple) * 0.32);

            // White Atlantic beach surf foam right along x = 196..202
            float surfFoam = (1.0 - smoothstep(195.0, 203.0, vWorldPos.x)) * smoothstep(191.0, 196.0, vWorldPos.x);
            float foamWave = 0.55 + 0.45 * sin(vWorldPos.z * 0.24 + uTime * 2.6);
            col = mix(col, vec3(0.95, 0.98, 1.0), clamp(surfFoam * foamWave * 0.85, 0.0, 0.78));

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
      new THREE.MeshStandardMaterial({ color: '#d8d0c4', roughness: 0.84 })
    );
    const copingMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#f3ece0', roughness: 0.72 })
    );
    const miamiConcreteMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#c4b8a6', roughness: 0.9 })
    );
    const westConcreteMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#aba49c', roughness: 0.92 })
    );
    const grassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#3ea84b', roughness: 0.9 })
    );
    const sandTex = this._track(createBeachSandTexture());
    sandTex.repeat.set(6, 26);
    const sandMat = this._track(
      new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.92 })
    );

    // Helper: creates a concrete landmass slab extending from y = -1.6 to y = 0 with clean seawall edges
    const addIslandSlab = (minX, maxX, minZ, maxZ, topMat, topY = -0.02) => {
      const w = maxX - minX;
      const d = maxZ - minZ;
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;
      const depthH = 1.6 + topY;
      const base = new THREE.Mesh(this._track(new THREE.BoxGeometry(w, depthH, d)), seawallMat);
      base.position.set(cx, -1.6 + depthH / 2, cz);
      base.receiveShadow = true;
      this.group.add(base);

      const top = new THREE.Mesh(this._track(new THREE.PlaneGeometry(w, d)), topMat);
      top.rotation.x = -Math.PI / 2;
      top.position.set(cx, topY + 0.005, cz);
      top.receiveShadow = true;
      this.group.add(top);
    };

    // Helper: crisp white seawall coping trim around an island perimeter (skips bridge openings!)
    const addSeawallCoping = (minX, maxX, minZ, maxZ, skipEast = false, bridgeGaps = true) => {
      const copingH = 0.2;
      const copingT = 0.55;
      const addSeg = (x1, z1, x2, z2) => {
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.5) return;
        const isEW = Math.abs(dx) > Math.abs(dz);
        const geo = this._track(
          new THREE.BoxGeometry(isEW ? len : copingT, copingH, isEW ? copingT : len)
        );
        const m = new THREE.Mesh(geo, copingMat);
        m.position.set((x1 + x2) / 2, 0.06, (z1 + z2) / 2);
        m.receiveShadow = true;
        this.group.add(m);
      };

      // North & South walls
      addSeg(minX, minZ + 0.25, maxX, minZ + 0.25);
      addSeg(minX, maxZ - 0.25, maxX, maxZ - 0.25);

      const drawEdgeWithGaps = (xPos, gaps) => {
        const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
        let cur = minZ;
        for (const [g0, g1] of sorted) {
          if (g0 > cur) addSeg(xPos, cur, xPos, Math.min(g0, maxZ));
          cur = Math.max(cur, g1);
        }
        if (cur < maxZ) addSeg(xPos, cur, xPos, maxZ);
      };

      const bridgeZones = bridgeGaps
        ? BRIDGES.map((b) => [b.z - b.width / 2 - 0.5, b.z + b.width / 2 + 0.5])
        : [];
      const westGaps = [...bridgeZones];
      if (minX === 52) westGaps.push([131.5, 148.5]); // Pier 2 entrance gap on East Island

      drawEdgeWithGaps(minX + 0.25, westGaps);
      if (!skipEast) {
        drawEdgeWithGaps(maxX - 0.25, bridgeZones);
      }
    };

    // -----------------------------------------------------------------------
    // A. EAST ISLAND (X: 52..198, Z: -190..190) — Ocean Beach, Washington Beach, Vice Point, Vice Beach
    // -----------------------------------------------------------------------
    // Concrete urban district (X: 52..146)
    addIslandSlab(52, 146, -190, 190, miamiConcreteMat, -0.02);
    // Lush emerald Lummus Park grass promenade (X: 146..154)
    addIslandSlab(146, 154, -190, 190, grassMat, 0.02);
    // Sunlit concrete boardwalk ribbon along west edge of Lummus Park (X: 141.5..146.5)
    const boardwalk = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(5.0, 0.14, 376)),
      this._track(new THREE.MeshStandardMaterial({ color: '#e6d8c3', roughness: 0.84 }))
    );
    boardwalk.position.set(144.0, 0.04, 0);
    boardwalk.receiveShadow = true;
    this.group.add(boardwalk);

    // Low white Art Deco seawall curb separating Lummus Park grass & golden Vice Beach sand (X: 154.0)
    const beachCurb = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(0.48, 0.26, 374)),
      copingMat
    );
    beachCurb.position.set(154.0, 0.07, 0);
    beachCurb.receiveShadow = true;
    this.group.add(beachCurb);

    // Wide Golden Vice Beach Sand (X: 154..198)
    addIslandSlab(154, 198, -190, 190, sandMat, -0.03);
    // Gently sloped wet sand shelf dipping east into the turquoise surf (X: 197..205)
    const surfSlope = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(10, 0.35, 380)),
      this._track(new THREE.MeshStandardMaterial({ color: '#d7be8f', roughness: 0.88 }))
    );
    surfSlope.position.set(201.5, -0.45, 0);
    surfSlope.rotation.z = -0.1;
    this.group.add(surfSlope);

    addSeawallCoping(52, 198, -190, 190, true, true);

    // Ocean Beach Marina Pier 2 (X: 24..54, Z: 132..148) — Driveable concrete/timber yacht dock!
    this._buildCortezMarinaPier2();

    // Vice Beach Props: Lifeguard Towers, Striped Umbrellas, Lounge Chairs, Surfboards, Volleyball Court, Beach Stairways
    this._addLifeguardTower(176, -55);
    this._addLifeguardTower(176, 46);
    this._addLifeguardTower(176, 128);
    this._buildViceBeachProps();
    this._buildBeachVolleyballCourt(174, 8);
    this._buildBeachAccessStairways();

    // -----------------------------------------------------------------------
    // B. WEST ISLAND (X: -198..-52, Z: -190..190) — Downtown, Little Haiti, Little Havana, Viceport, Escobar Int'l
    // -----------------------------------------------------------------------
    addIslandSlab(-198, -52, -190, 190, westConcreteMat, -0.02);
    addSeawallCoping(-198, -52, -190, 190, false, true);

    // Lush emerald Bayshore Waterfront Park strips along West Island's eastern edge (X: -62..-53.5)
    for (const [z0, z1] of [[-148, -96], [-74, 4], [26, 98], [122, 182]]) {
      const park = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(8.5, 0.1, z1 - z0)),
        grassMat
      );
      park.position.set(-57.8, 0.03, (z0 + z1) / 2);
      park.receiveShadow = true;
      this.group.add(park);
    }

    // Escobar International Airport Tarmac, Asphalt Runway & Parked 1986 Vice Airliner!
    this._buildEscobarAirportRunwayAndAirliner();

    // -----------------------------------------------------------------------
    // C. STARFISH ISLAND (X: -38..38, Z: -26..56) — Vercetti Estate & Waterfront Villas
    // -----------------------------------------------------------------------
    const estateGrassMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#39a849', roughness: 0.88 })
    );
    addIslandSlab(-38, 38, -26, 56, estateGrassMat, -0.015);
    addSeawallCoping(-38, 38, -26, 56, false, true);

    // Grand Limestone Driveway Courtyard in front of Vercetti Estate (X: -16..16, Z: 0..10)
    const estatePlazaMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#e8dcc8', roughness: 0.78 })
    );
    const courtyard = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(30, 0.05, 11.5)),
      estatePlazaMat
    );
    courtyard.position.set(0, 0.012, 4.2);
    courtyard.receiveShadow = true;
    this.group.add(courtyard);

    // South Starfish Villa Access Promenade (X: -4.5..4.5, Z: 22..49)
    const villaDrive = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(9.0, 0.05, 27)),
      estatePlazaMat
    );
    villaDrive.position.set(0, 0.012, 35.5);
    villaDrive.receiveShadow = true;
    this.group.add(villaDrive);

    // -----------------------------------------------------------------------
    // D. LEAF LINKS GOLF ISLAND (X: -32..32, Z: -116..-54)
    // -----------------------------------------------------------------------
    const golfTex = this._track(createGolfTurfTexture());
    const golfMat = this._track(
      new THREE.MeshStandardMaterial({ map: golfTex, roughness: 0.9 })
    );
    addIslandSlab(-32, 32, -116, -54, golfMat, -0.015);
    addSeawallCoping(-32, 32, -116, -54, false, true);
    this._buildLeafLinksGolfDetails();

    // -----------------------------------------------------------------------
    // E. PRAWN ISLAND (X: -28..28, Z: -182..-138) — InterGlobal Film Studios
    // -----------------------------------------------------------------------
    addIslandSlab(-28, 28, -182, -138, miamiConcreteMat, -0.015);
    addSeawallCoping(-28, 28, -182, -138, false, true);
    // Tropical studio garden strips & north waterfront wooden deck (near pkg-14 at 0, -174)
    const prawnGrassN = new THREE.Mesh(this._track(new THREE.BoxGeometry(50, 0.06, 10)), grassMat);
    prawnGrassN.position.set(0, 0.01, -174);
    prawnGrassN.receiveShadow = true;
    const prawnDockTex = this._track(createWoodPlankTexture());
    prawnDockTex.repeat.set(4, 2);
    const prawnDock = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(12, 0.14, 7)),
      this._track(new THREE.MeshStandardMaterial({ map: prawnDockTex, roughness: 0.84 }))
    );
    prawnDock.position.set(0, 0.05, -176.5);
    prawnDock.receiveShadow = true;
    this.group.add(prawnGrassN, prawnDock);
  }

  _buildCortezMarinaPier2() {
    // Driveable Ocean Beach Marina Pier 2 (X: 24..54, Z: 132..148), deck flush at y = 0.04!
    const g = new THREE.Group();
    const plankTex = this._track(createWoodPlankTexture());
    plankTex.repeat.set(9, 4);
    const deckMat = this._track(new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.82 }));
    const concreteMat = this._track(new THREE.MeshStandardMaterial({ color: '#d6cdc0', roughness: 0.8 }));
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
        emissive: '#00f0ff',
        emissiveIntensity: 1.5,
      })
    );

    // Concrete structural slab under deck (flush at y = 0.04)
    const slab = new THREE.Mesh(this._track(new THREE.BoxGeometry(30.4, 0.65, 16.0)), concreteMat);
    slab.position.set(39.0, -0.29, 140);
    slab.receiveShadow = true;
    g.add(slab);

    // Weathered timber plank surface flush at y = 0.045
    const topDeck = new THREE.Mesh(this._track(new THREE.PlaneGeometry(30.0, 15.2)), deckMat);
    topDeck.rotation.x = -Math.PI / 2;
    topDeck.position.set(39.0, 0.046, 140);
    topDeck.receiveShadow = true;
    g.add(topDeck);

    // Cyan marina neon side trim strips
    const neonSideGeo = this._track(new THREE.BoxGeometry(30.2, 0.12, 0.14));
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(neonSideGeo, cyanMat);
      strip.position.set(39.0, -0.08, 140 + side * 8.02);
      g.add(strip);
    }

    // Timber pilings & warm marina bollards along north/south edges (center 13.5m wide open!)
    const pilingGeo = this._track(new THREE.CylinderGeometry(0.28, 0.32, 2.4, 8));
    const bollardGeo = this._track(new THREE.CylinderGeometry(0.18, 0.22, 0.72, 8));
    const lanternGeo = this._track(new THREE.SphereGeometry(0.2, 8, 8));
    for (let px = 25.5; px <= 51.5; px += 5.2) {
      for (const side of [-1, 1]) {
        const pz = 140 + side * 7.45;
        const p = new THREE.Mesh(pilingGeo, pilingMat);
        p.position.set(px, -1.1, pz);
        g.add(p);

        const b = new THREE.Mesh(bollardGeo, brassMat);
        b.position.set(px, 0.38, pz);
        const l = new THREE.Mesh(lanternGeo, glowMat);
        l.position.set(px, 0.84, pz);
        g.add(b, l);
      }
    }

    // Marina Pier 2 overhead entrance arch at East Island seawall (X = 52.5, clearance height 5.2m)
    const archPostGeo = this._track(new THREE.BoxGeometry(0.45, 5.4, 0.45));
    const postN = new THREE.Mesh(archPostGeo, brassMat);
    postN.position.set(52.5, 2.7, 132.4);
    const postS = new THREE.Mesh(archPostGeo, brassMat);
    postS.position.set(52.5, 2.7, 147.6);
    const signTex = this._track(createNeonSignTexture('OCEAN BAY MARINA • PIER 2', '#00f0ff'));
    const signMat = this._track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.4,
        side: THREE.DoubleSide,
      })
    );
    const banner = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14.8, 1.55)), signMat);
    banner.rotation.y = Math.PI / 2;
    banner.position.set(52.5, 5.55, 140);
    g.add(postN, postS, banner);

    this.group.add(g);
  }

  _buildEscobarAirportRunwayAndAirliner() {
    const g = new THREE.Group();

    // Tarmac concrete apron (X: -196..-140, Z: 148..188)
    const tarmacMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#555b66', roughness: 0.88 })
    );
    const tarmac = new THREE.Mesh(this._track(new THREE.PlaneGeometry(56, 40)), tarmacMat);
    tarmac.rotation.x = -Math.PI / 2;
    tarmac.position.set(-168, 0.01, 168);
    tarmac.receiveShadow = true;
    g.add(tarmac);

    // Asphalt Runway 09/27 centered at Z = 170 (X: -195..-141, width 16m -> Z: 162..178)
    const runwayTex = this._track(createRunwayTexture());
    const runwayMat = this._track(
      new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.78 })
    );
    const runway = new THREE.Mesh(this._track(new THREE.PlaneGeometry(54, 15.6)), runwayMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(-168, 0.028, 170);
    runway.receiveShadow = true;
    g.add(runway);

    // Glowing Taxiway / Runway Edge Lights along Z = 161.6 & Z = 178.4
    const blueLightMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    const amberLightMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    const lightGeo = this._track(new THREE.CylinderGeometry(0.12, 0.15, 0.34, 6));
    for (let lx = -193; lx <= -143; lx += 6.25) {
      const mat = lx < -186 || lx > -150 ? amberLightMat : blueLightMat;
      for (const lz of [161.6, 178.4]) {
        const bulb = new THREE.Mesh(lightGeo, mat);
        bulb.position.set(lx, 0.18, lz);
        g.add(bulb);
      }
    }

    // -----------------------------------------------------------------------
    // 3D Parked 1986 White/Blue Vice Airliner on South Apron (X: -168, Z: 183.4)
    // Strictly clear of Runway 09/27 (Z: 162..178) & Stunt Ramp (-162, 170)!
    // -----------------------------------------------------------------------
    const plane = new THREE.Group();
    plane.position.set(-168, 0, 183.4);
    plane.rotation.y = 0; // Nose pointing East (+X)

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

    // Cylindrical fuselage along X
    const fuse = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.42, 1.42, 16.0, 16)), whiteBodyMat);
    fuse.rotation.z = Math.PI / 2;
    fuse.position.set(0, 2.35, 0);
    fuse.castShadow = true;
    plane.add(fuse);

    // Nose cone & tapered tail cone
    const nose = new THREE.Mesh(this._track(new THREE.SphereGeometry(1.42, 14, 12)), whiteBodyMat);
    nose.scale.set(1.85, 0.96, 0.96);
    nose.position.set(8.0, 2.25, 0);
    const tailCone = new THREE.Mesh(this._track(new THREE.ConeGeometry(1.42, 4.6, 14)), whiteBodyMat);
    tailCone.rotation.z = Math.PI / 2;
    tailCone.position.set(-10.2, 2.55, 0);
    plane.add(nose, tailCone);

    // Classic 1986 Vice Air blue & pink cheatline stripe along fuselage
    const blueStripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(16.2, 0.36, 2.88)), viceBlueMat);
    blueStripe.position.set(0, 2.22, 0);
    const pinkStripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(15.6, 0.12, 2.9)), vicePinkMat);
    pinkStripe.position.set(0, 1.98, 0);
    plane.add(blueStripe, pinkStripe);

    // Cockpit wraparound glass
    const cockpit = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.4, 0.45, 1.65)), glassMat);
    cockpit.position.set(8.6, 2.75, 0);
    plane.add(cockpit);

    // Swept main wings (span 13.0m total -> Z: -6.5..+6.5, stays inside apron!)
    const wingGeo = this._track(new THREE.BoxGeometry(3.4, 0.24, 6.4));
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, whiteBodyMat);
      wing.position.set(0.4, 1.85, side * 3.8);
      wing.rotation.y = side * -0.26;
      wing.castShadow = true;
      plane.add(wing);

      // Underwing twin turbofan jet engines
      const engine = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.54, 0.46, 2.5, 12)), metalMat);
      engine.rotation.z = Math.PI / 2;
      engine.position.set(1.1, 1.32, side * 3.2);
      const cowling = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.56, 0.56, 0.9, 12)), viceBlueMat);
      cowling.rotation.z = Math.PI / 2;
      cowling.position.set(1.6, 1.32, side * 3.2);
      plane.add(engine, cowling);
    }

    // Tall Vice-Blue Vertical Tail Fin & Horizontal Stabilizers
    const tailFin = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.0, 3.6, 0.24)), viceBlueMat);
    tailFin.position.set(-9.4, 4.45, 0);
    tailFin.rotation.z = 0.28;
    tailFin.castShadow = true;
    const finStripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.8, 0.48, 0.28)), vicePinkMat);
    finStripe.position.set(-9.4, 4.85, 0);
    finStripe.rotation.z = 0.28;
    const hStab = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.7, 0.16, 5.2)), whiteBodyMat);
    hStab.position.set(-9.6, 2.85, 0);
    plane.add(tailFin, finStripe, hStab);

    // Landing gear struts & wheels
    const strutGeo = this._track(new THREE.CylinderGeometry(0.1, 0.1, 1.45, 6));
    const wheelGeo = this._track(new THREE.CylinderGeometry(0.38, 0.38, 0.34, 10));
    wheelGeo.rotateX(Math.PI / 2);
    for (const [gx, gz] of [[6.6, 0], [-0.4, -2.0], [-0.4, 2.0]]) {
      const strut = new THREE.Mesh(strutGeo, metalMat);
      strut.position.set(gx, 0.9, gz);
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(gx, 0.38, gz);
      plane.add(strut, wheel);
    }

    g.add(plane);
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

    // Beige sand bunkers (strictly clear of bridge z=-85 & stunt ramp at 0, -72)
    const bunkers = [
      { x: -16, z: -102, sx: 4.5, sz: 3.1, rot: 0.3 },
      { x: 16, z: -105, sx: 5.0, sz: 2.8, rot: -0.4 },
      { x: -17, z: -64, sx: 4.8, sz: 3.2, rot: -0.25 },
      { x: 12, z: -61, sx: 4.2, sz: 2.7, rot: 0.45 },
    ];
    const discGeo = this._track(new THREE.CircleGeometry(1, 18));
    for (const b of bunkers) {
      const mesh = new THREE.Mesh(discGeo, bunkerMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = b.rot;
      mesh.scale.set(b.sx, b.sz, 1);
      mesh.position.set(b.x, 0.01, b.z);
      mesh.receiveShadow = true;
      g.add(mesh);
    }

    // Putting greens with cups & fluttering red golf flags!
    const greens = [
      { x: -20, z: -108, r: 4.6 },
      { x: 19, z: -99, r: 4.8 },
      { x: -20, z: -70, r: 4.5 },
      { x: 19, z: -68, r: 5.0 }, // Right next to pkg-13 at (16, -68)!
    ];
    const poleGeo = this._track(new THREE.CylinderGeometry(0.035, 0.04, 2.9, 6));
    const cupGeo = this._track(new THREE.CircleGeometry(0.18, 10));

    greens.forEach((gr, idx) => {
      const green = new THREE.Mesh(discGeo, greenMat);
      green.rotation.x = -Math.PI / 2;
      green.scale.set(gr.r, gr.r * 0.85, 1);
      green.position.set(gr.x, 0.015, gr.z);
      green.receiveShadow = true;
      g.add(green);

      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.rotation.x = -Math.PI / 2;
      cup.position.set(gr.x, 0.022, gr.z);
      g.add(cup);

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(gr.x, 1.45, gr.z);
      g.add(pole);

      const flagGeo = this._track(new THREE.PlaneGeometry(0.85, 0.46, 5, 1));
      flagGeo.translate(0.425, 0, 0);
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(gr.x, 2.68, gr.z);
      g.add(flag);
      this.golfFlags.push({ mesh: flag, phase: idx * 1.4 });
    });

    // Golf cart paths looping North & South fairways
    const pathN = new THREE.Mesh(this._track(new THREE.RingGeometry(9.5, 11.4, 28)), pathMat);
    pathN.rotation.x = -Math.PI / 2;
    pathN.scale.set(1.5, 0.72, 1);
    pathN.position.set(0, 0.008, -104);
    const pathS = new THREE.Mesh(this._track(new THREE.RingGeometry(9.5, 11.4, 28)), pathMat);
    pathS.rotation.x = -Math.PI / 2;
    pathS.scale.set(1.5, 0.72, 1);
    pathS.position.set(0, 0.008, -66);
    g.add(pathN, pathS);

    this.group.add(g);
  }

  // =========================================================================
  // 3. FOUR ICONIC 3D DRIVEABLE CAUSEWAY BRIDGES OVER VICE BAY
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

    // Water-crossing spans for each bridge (so island interiors stay wide open & turnable!)
    const bridgeSpans = {
      'bridge-north': [[-55, -28], [28, 55]],
      'bridge-links': [[-55, -32], [32, 55]],
      'bridge-starfish': [[-55, -38], [38, 55]],
      'bridge-south': [[-55, 55]],
    };

    const pierGeo = this._track(new THREE.BoxGeometry(2.1, 2.4, 14.8));
    const postGeo = this._track(new THREE.BoxGeometry(0.42, 1.05, 0.42));
    const lampPoleGeo = this._track(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6));
    const lampBulbGeo = this._track(new THREE.SphereGeometry(0.24, 8, 8));

    for (const br of BRIDGES) {
      const spans = bridgeSpans[br.id] || [[-55, 55]];
      const halfW = br.width / 2;

      for (const [x0, x1] of spans) {
        const len = x1 - x0;
        const cx = (x0 + x1) / 2;

        // Concrete bridge deck girder flush at top y = 0.02 (road asphalt sits cleanly at y = 0.04!)
        const deck = new THREE.Mesh(
          this._track(new THREE.BoxGeometry(len, 0.72, br.width + 0.6)),
          girderMat
        );
        deck.position.set(cx, -0.34, br.z);
        deck.receiveShadow = true;
        this.group.add(deck);

        // Glowing cyan Art Deco trim strips along exterior bridge fascia
        const fasciaGeo = this._track(new THREE.BoxGeometry(len, 0.14, 0.14));
        for (const side of [-1, 1]) {
          const fascia = new THREE.Mesh(fasciaGeo, cyanFasciaMat);
          fascia.position.set(cx, -0.14, br.z + side * (halfW + 0.34));
          this.group.add(fascia);
        }

        // White-and-teal Art Deco bridge side balustrades (strictly outside 16m roadway!)
        const topRailGeo = this._track(new THREE.BoxGeometry(len, 0.24, 0.36));
        const tealBarGeo = this._track(new THREE.BoxGeometry(len, 0.18, 0.28));
        const curbGeo = this._track(new THREE.BoxGeometry(len, 0.36, 0.52));

        for (const side of [-1, 1]) {
          const rz = br.z + side * (halfW + 0.16);
          const curb = new THREE.Mesh(curbGeo, railWhiteMat);
          curb.position.set(cx, 0.18, rz);
          const topRail = new THREE.Mesh(topRailGeo, railWhiteMat);
          topRail.position.set(cx, 1.08, rz);
          const tealBar = new THREE.Mesh(tealBarGeo, railTealMat);
          tealBar.position.set(cx, 0.66, rz);
          this.group.add(curb, topRail, tealBar);

          // Balustrade posts + bridge streetlamps spaced evenly across the water span
          const postStep = 6.5;
          let pIdx = 0;
          for (let px = x0 + 2.2; px <= x1 - 2.0; px += postStep) {
            const post = new THREE.Mesh(postGeo, railWhiteMat);
            post.position.set(px, 0.56, rz);
            this.group.add(post);

            if (pIdx % 2 === 0) {
              const pole = new THREE.Mesh(lampPoleGeo, lampPoleMat);
              pole.position.set(px, 3.1, rz);
              const bulb = new THREE.Mesh(lampBulbGeo, lampGlowMat);
              bulb.position.set(px, 5.82, rz);
              this.group.add(pole, bulb);
            }
            pIdx++;
          }
        }

        // Concrete bridge support piers standing in the turquoise bay
        const pierCount = Math.max(1, Math.floor(len / 18));
        for (let k = 1; k <= pierCount; k++) {
          const px = x0 + (k / (pierCount + 1)) * len;
          const pier = new THREE.Mesh(pierGeo, pierMat);
          pier.position.set(px, -1.55, br.z);
          this.group.add(pier);
        }
      }
    }
  }

  // =========================================================================
  // 4. ROADS, INTERSECTIONS, CROSSWALKS & RAISED SIDEWALKS
  // =========================================================================
  _buildRoadsAndSidewalks() {
    const roadTex = this._track(createAsphaltTextures());
    const sidewalkTex = this._track(createSidewalkTexture());
    sidewalkTex.repeat.set(2, 65);
    const sidewalkMat = this._track(
      new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.82 })
    );
    const intersectionMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#3c3f47', roughness: 0.74, metalness: 0.05 })
    );
    const crosswalkMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.85 })
    );

    // North-South Avenues
    for (const r of ROADS.vertical) {
      const length = r.maxZ - r.minZ;
      const tex = this._track(roadTex.clone());
      tex.needsUpdate = true;
      tex.repeat.set(1, length / 18);

      const mesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(r.width, length)),
        this._track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.74, metalness: 0.05 }))
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(r.x, 0.025, (r.minZ + r.maxZ) / 2);
      mesh.receiveShadow = true;
      this.group.add(mesh);

      // Raised sidewalks segmented neatly between horizontal avenues so intersections remain flush!
      const hSorted = [...ROADS.horizontal].sort((a, b) => a.z - b.z);
      let segStart = r.minZ;
      const segments = [];
      for (const h of hSorted) {
        const g0 = h.z - h.width / 2 - 0.5;
        const g1 = h.z + h.width / 2 + 0.5;
        if (g0 > segStart) segments.push([segStart, g0]);
        segStart = Math.max(segStart, g1);
      }
      if (segStart < r.maxZ) segments.push([segStart, r.maxZ]);

      for (const [z0, z1] of segments) {
        const segLen = z1 - z0;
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
        this._track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.74, metalness: 0.05 }))
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set((r.minX + r.maxX) / 2, 0.04, r.z);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    // Clean intersections & crosswalk stripes
    const stripeGeo = this._track(new THREE.PlaneGeometry(2.2, 0.55));
    for (const v of ROADS.vertical) {
      for (const h of ROADS.horizontal) {
        if (v.x < h.minX || v.x > h.maxX) continue;
        const box = new THREE.Mesh(
          this._track(new THREE.PlaneGeometry(v.width + 0.5, h.width + 0.5)),
          intersectionMat
        );
        box.rotation.x = -Math.PI / 2;
        box.position.set(v.x, 0.05, h.z);
        box.receiveShadow = true;
        this.group.add(box);

        for (let s = -4.5; s <= 4.5; s += 2.25) {
          const barN = new THREE.Mesh(stripeGeo, crosswalkMat);
          barN.rotation.x = -Math.PI / 2;
          barN.rotation.z = Math.PI / 2;
          barN.position.set(v.x + s, 0.058, h.z - h.width / 2 - 1.2);
          this.group.add(barN);

          const barS = new THREE.Mesh(stripeGeo, crosswalkMat);
          barS.rotation.x = -Math.PI / 2;
          barS.rotation.z = Math.PI / 2;
          barS.position.set(v.x + s, 0.058, h.z + h.width / 2 + 1.2);
          this.group.add(barS);
        }
      }
    }
  }

  _buildNeonStreetGlow() {
    const lightConfigs = [
      { x: 124, y: 8.5, z: 46, color: '#ff2a85', baseIntensity: 45 },  // Ocean View Hotel
      { x: 124, y: 8.5, z: -55, color: '#00f0ff', baseIntensity: 42 }, // Malibu Club
      { x: 0, y: 9.0, z: 4, color: '#ffd84d', baseIntensity: 40 },     // Vercetti Estate Fountain
      { x: -82, y: 8.5, z: -55, color: '#00e5ff', baseIntensity: 38 }, // Downtown Bayshore
    ];
    for (const cfg of lightConfigs) {
      const pt = new THREE.PointLight(cfg.color, cfg.baseIntensity * 0.32, 46, 1.8);
      pt.position.set(cfg.x, cfg.y, cfg.z);
      pt.castShadow = false;
      this.group.add(pt);
      this.neonPointLights.push({ light: pt, baseIntensity: cfg.baseIntensity });
    }
  }

  // =========================================================================
  // 5. VICE BEACH PROPS (LIFEGUARD TOWERS, UMBRELLAS, VOLLEYBALL, STAIRWAYS)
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
    for (let i = 0; i < 18; i++) {
      const uz = -160 + i * 19;
      // Keep clear of beach ramp (-40), volleyball court (8), and lighthouse (180)
      if (Math.abs(uz + 40) < 12 || Math.abs(uz - 8) < 12 || uz > 164) continue;
      const ux = 166 + (i % 3) * 5.5;
      placements.push({ x: ux, z: uz, color: umbrellaColors[i % umbrellaColors.length] });
    }

    const uCount = placements.length;
    const poleGeo = this._track(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 6));
    poleGeo.translate(0, 1.275, 0);
    const poleMat = this._track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.45, roughness: 0.35 }));
    const canopyGeo = this._track(new THREE.ConeGeometry(1.85, 0.62, 10));
    canopyGeo.translate(0, 2.55, 0);
    const umbrellaTex = this._track(createUmbrellaTexture());
    const canopyMat = this._track(new THREE.MeshStandardMaterial({ map: umbrellaTex, roughness: 0.55 }));

    const poles = this._track(new THREE.InstancedMesh(poleGeo, poleMat, uCount));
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

    // Colorful 1980s Surfboards planted upright in the golden sand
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
    const surfSpots = [
      { x: 181, z: -59, color: '#ff2a85' },
      { x: 182, z: -57.5, color: '#00f0ff' },
      { x: 181, z: 42, color: '#ffb347' },
      { x: 182, z: 43.5, color: '#c84bff' },
      { x: 181, z: 124, color: '#38bdf8' },
      { x: 182, z: 125.5, color: '#facc15' },
    ];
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

    // Aligned with Malibu Club (-55), Ocean View Hotel (46), and South Ocean Beach (128)
    for (const sz of [-55, 46, 128]) {
      const g = new THREE.Group();
      g.position.set(154.0, 0, sz);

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
  // 6. AUTHENTIC SCULPTED 1986 GTA VICE CITY BUILDINGS & LANDMARKS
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
      const trimMat = this._track(
        new THREE.MeshStandardMaterial({ color: b.trim, roughness: 0.48 })
      );
      const bodyMat = this._track(
        new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.62 })
      );

      // Determine primary street-facing side (+X for Ocean Drive & Mainland West, +Z for Starfish Mansion)
      const faceEast = b.x > 50 || b.x < -50;

      // ---------------------------------------------------------------------
      // LANDMARK A: VERCETTI ESTATE / DIAZ'S MANSION (si-vercetti, 0, -11)
      // ---------------------------------------------------------------------
      if (b.id === 'si-vercetti' || b.deco === 'mansion') {
        const coralWingMat = this._track(new THREE.MeshStandardMaterial({ color: '#ffd4c7', roughness: 0.62 }));
        const marbleMat = this._track(new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: 0.45 }));

        // Central grand villa core (w: 18, d: 19, h: 17) + flanking coral stucco wings (total w: 34, d: 22)
        const mainBlock = new THREE.Mesh(this._track(new THREE.BoxGeometry(18, 16.5, 19.5)), marbleMat);
        mainBlock.position.set(0, 8.25, -0.5);
        mainBlock.castShadow = true;
        mainBlock.receiveShadow = true;
        bg.add(mainBlock);

        for (const side of [-1, 1]) {
          const wing = new THREE.Mesh(this._track(new THREE.BoxGeometry(8.5, 12.2, 16.5)), coralWingMat);
          wing.position.set(side * 12.6, 6.1, -0.2);
          wing.castShadow = true;
          wing.receiveShadow = true;
          bg.add(wing);

          // Terracotta pitched Spanish-tile hipped roofs over wings
          const wingRoof = new THREE.Mesh(this._track(new THREE.ConeGeometry(7.6, 3.6, 4)), terracottaMat);
          wingRoof.position.set(side * 12.6, 14.0, -0.2);
          wingRoof.rotation.y = Math.PI / 4;
          wingRoof.scale.set(0.95, 1, 1.55);
          bg.add(wingRoof);

          // Arched golden-lit wing windows facing south (+Z)
          for (const wx of [-2.2, 2.2]) {
            for (const wy of [4.2, 9.2]) {
              const win = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.1, 3.0, 0.22)), warmGlassMat);
              win.position.set(side * 12.6 + wx, wy, 8.1);
              bg.add(win);
            }
          }
        }

        // Main hipped terracotta roof around central palace + rooftop Helipad
        const mainRoofTrim = new THREE.Mesh(this._track(new THREE.BoxGeometry(19.2, 1.4, 20.6)), terracottaMat);
        mainRoofTrim.position.set(0, 17.0, -0.5);
        bg.add(mainRoofTrim);

        const pad = new THREE.Mesh(this._track(new THREE.PlaneGeometry(11.5, 11.5)), helipadMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(0, 17.75, -1.5);
        bg.add(pad);

        // Grand South Corinthian Portico facing Starfish Causeway (+Z)
        const porticoDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(14.5, 1.8, 3.2)), marbleMat);
        porticoDeck.position.set(0, 0.9, 9.8);
        bg.add(porticoDeck);

        const colGeo = this._track(new THREE.CylinderGeometry(0.42, 0.48, 12.8, 12));
        for (const cx of [-6.0, -3.6, -1.2, 1.2, 3.6, 6.0]) {
          const col = new THREE.Mesh(colGeo, marbleMat);
          col.position.set(cx, 8.2, 10.7);
          col.castShadow = true;
          bg.add(col);
        }
        const entablature = new THREE.Mesh(this._track(new THREE.BoxGeometry(15.6, 1.5, 3.6)), marbleMat);
        entablature.position.set(0, 15.1, 10.2);
        bg.add(entablature);

        // Classical Triangular Pediment Crown
        const pedShape = new THREE.Shape();
        pedShape.moveTo(-8.2, 0);
        pedShape.lineTo(0, 3.8);
        pedShape.lineTo(8.2, 0);
        pedShape.closePath();
        const pedGeo = this._track(new THREE.ExtrudeGeometry(pedShape, { depth: 3.2, bevelEnabled: false }));
        pedGeo.translate(0, 0, -1.6);
        const pediment = new THREE.Mesh(pedGeo, marbleMat);
        pediment.position.set(0, 15.85, 10.2);
        bg.add(pediment);

        // Glowing golden mansion entrance double doors & grand upper balcony window
        const doors = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.4, 5.2, 0.35)), warmGlassMat);
        doors.position.set(0, 4.4, 9.35);
        const upperWin = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.2, 4.2, 0.35)), warmGlassMat);
        upperWin.position.set(0, 10.8, 9.35);
        bg.add(doors, upperWin);

        // Twin Sweeping Front Grand Staircases framing the Glowing Turquoise Courtyard Fountain!
        // Mansion is at z = -11, so local z = +14.2 is world z = +3.2 (fountain clear of pkg-11 at 0, 4!)
        for (const side of [-1, 1]) {
          for (let s = 0; s < 5; s++) {
            const step = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.8, 0.36, 0.72)), marbleMat);
            step.position.set(side * (4.4 + s * 0.25), 1.62 - s * 0.36, 11.4 + s * 0.65);
            bg.add(step);
          }
          const rail = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.32, 0.9, 3.8)), marbleMat);
          rail.position.set(side * 6.4, 1.35, 12.6);
          rail.rotation.x = 0.42;
          bg.add(rail);
        }

        // Glowing Turquoise Courtyard Fountain at local (0, 0, 14.2) -> world (0, 0, 3.2)
        const basinOuter = new THREE.Mesh(this._track(new THREE.CylinderGeometry(2.3, 2.55, 0.46, 20)), marbleMat);
        basinOuter.position.set(0, 0.23, 14.2);
        const waterDisc = new THREE.Mesh(
          this._track(new THREE.CircleGeometry(2.05, 20)),
          this._track(
            new THREE.MeshStandardMaterial({
              color: '#22e5e0',
              emissive: '#00d4e8',
              emissiveIntensity: 0.95,
              roughness: 0.15,
            })
          )
        );
        waterDisc.rotation.x = -Math.PI / 2;
        waterDisc.position.set(0, 0.48, 14.2);
        const tierPed = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.45, 0.65, 1.55, 12)), marbleMat);
        tierPed.position.set(0, 0.95, 14.2);
        const tierBowl = new THREE.Mesh(this._track(new THREE.CylinderGeometry(1.1, 0.45, 0.35, 16)), marbleMat);
        tierBowl.position.set(0, 1.72, 14.2);
        const jet = new THREE.Mesh(
          this._track(new THREE.CylinderGeometry(0.18, 0.45, 1.35, 10)),
          this._track(
            new THREE.MeshBasicMaterial({
              color: '#aef8ff',
              transparent: true,
              opacity: 0.72,
            })
          )
        );
        jet.position.set(0, 2.45, 14.2);
        this.fountainWater = jet;
        bg.add(basinOuter, waterDisc, tierPed, tierBowl, jet);

        addNeonSign(bg, b.sign, b.neon, 11.5, 2.1, 0, 15.1, 12.15, 0, '#1f102b');
      }

      // ---------------------------------------------------------------------
      // LANDMARK B: OCEAN VIEW HOTEL (ei-oceanview, 102, 46)
      // ---------------------------------------------------------------------
      else if (b.id === 'ei-oceanview' || b.deco === 'oceanview') {
        const facadeTex = this._track(createArtDecoFacadeTexture(b.color, b.trim, b.neon, 'hotel'));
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
      // LANDMARK C: MALIBU CLUB (ei-malibu, 102, -55)
      // ---------------------------------------------------------------------
      else if (b.id === 'ei-malibu' || b.deco === 'malibu') {
        const facadeTex = this._track(createArtDecoFacadeTexture(b.color, b.trim, b.neon, 'club'));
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
      // LANDMARK D: STARFISH ISLAND WATERFRONT VILLAS (si-villa-sw / si-villa-se)
      // ---------------------------------------------------------------------
      else if (b.deco === 'villa') {
        const core = new THREE.Mesh(this._track(new THREE.BoxGeometry(b.w, b.h, b.d)), bodyMat);
        core.position.y = b.h / 2;
        core.castShadow = true;
        core.receiveShadow = true;
        bg.add(core);

        // Pitched Spanish Terracotta Tile Roof
        const roof = new THREE.Mesh(this._track(new THREE.ConeGeometry(b.w * 0.78, 4.4, 4)), terracottaMat);
        roof.position.y = b.h + 2.2;
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(1.0, 1.0, b.d / b.w);
        roof.castShadow = true;
        bg.add(roof);

        // Arched front colonnade porch facing North (-Z toward Causeway)
        for (const px of [-5.5, -1.8, 1.8, 5.5]) {
          const col = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.24, 0.28, 4.8, 8)), whiteMat);
          col.position.set(px, 2.4, -b.d / 2 - 0.55);
          bg.add(col);
        }
        // Golden lit villa windows
        for (const wx of [-4.8, 0, 4.8]) {
          for (const side of [-1, 1]) {
            const win = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.4, 2.5, 0.22)), warmGlassMat);
            win.position.set(wx, 6.8, side * (b.d / 2 + 0.08));
            bg.add(win);
          }
        }

        // Private Turquoise Backyard Swimming Pool on south waterfront yard (+Z)!
        const poolDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(11.5, 0.14, 6.8)), creamMat);
        poolDeck.position.set(0, 0.06, b.d / 2 + 4.4);
        const poolWater = new THREE.Mesh(
          this._track(new THREE.PlaneGeometry(9.2, 4.8)),
          this._track(
            new THREE.MeshStandardMaterial({
              color: '#19e6e0',
              emissive: '#06b6d4',
              emissiveIntensity: 0.72,
              roughness: 0.14,
            })
          )
        );
        poolWater.rotation.x = -Math.PI / 2;
        poolWater.position.set(0, 0.15, b.d / 2 + 4.4);
        bg.add(poolDeck, poolWater);
      }

      // ---------------------------------------------------------------------
      // LANDMARK E: HYMAN MEMORIAL STADIUM (wi-stadium, -166, -124)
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

        // Vice-blue upper concourse fascia band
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
      // LANDMARK F: VCPD DOWNTOWN HQ (wi-vcpd, -102, -126) — Authentic Green & White!
      // ---------------------------------------------------------------------
      else if (b.id === 'wi-vcpd' || b.deco === 'vcpd') {
        // White concrete upper headquarters + authentic Vice City Green (#1c7c54) base & accent bands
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

        // Glowing VCPD Shield Crest + VCPD HQ Marquee facing Bayshore Blvd (+X)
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

        addNeonSign(bg, 'VCPD HEADQUARTERS', '#22c55e', 16.0, 2.6, b.w / 2 + 0.35, b.h - 2.2, 0, Math.PI / 2, '#0a261a');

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
        const facadeTex = this._track(createArtDecoFacadeTexture(b.color, b.trim, b.neon, 'skyscraper'));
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
          // Rooftop H Helipad on El Banco Corrupto Grande
          const pad = new THREE.Mesh(this._track(new THREE.PlaneGeometry(14.5, 14.5)), helipadMat);
          pad.rotation.x = -Math.PI / 2;
          pad.position.y = b.h + 0.08;
          bg.add(pad);
          for (const [bx, bz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) {
            this._skyscraperBeaconPoints.push({ x: b.x + bx, y: b.h + 0.45, z: b.z + bz, phase: bx * 0.2, radius: 0.32 });
          }
        } else {
          // Tall VCN Broadcast Spire with blinking red aviation beacon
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
      // LANDMARK H: ESCOBAR INTERNATIONAL AIRPORT TERMINAL + ATC TOWER (wi-airport)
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
        addNeonSign(bg, 'ESCOBAR INTL AIRPORT', '#00f0ff', 19.0, 2.8, 0, 10.4, b.d / 2 + 0.35, 0, '#091f36');
      }

      // ---------------------------------------------------------------------
      // LANDMARK I: SUNSHINE AUTOS SHOWROOM (wi-sunshine, -166, 62)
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

        addNeonSign(bg, 'SUNSHINE AUTOS', '#ff2a85', 16.5, 3.0, b.w / 2 + 0.45, b.h - 2.6, 0, Math.PI / 2, '#1f0b2e');
      }

      // ---------------------------------------------------------------------
      // LANDMARK J: NORTH POINT MALL (ei-northpoint, 102, -124)
      // ---------------------------------------------------------------------
      else if (b.deco === 'mall') {
        const facadeTex = this._track(createArtDecoFacadeTexture(b.color, b.trim, b.neon, 'hotel'));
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
      // LANDMARK L: COMMERCIAL, CLUB, STEPPED, TOWER (Pole Position, Cherry Popper, Kaufman, Ammu-Nation, etc.)
      // ---------------------------------------------------------------------
      else {
        const facadeTex = this._track(createArtDecoFacadeTexture(b.color, b.trim, b.neon, b.deco === 'club' ? 'club' : 'hotel'));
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

        // Special iconic rooftop identities for Vice City fan-favorite businesses!
        if (b.id === 'wi-cherry') {
          // Giant 3D Cherry Popper Ice Cream Cone & Cherry on the roof!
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
          // Classic yellow & black checkered Kaufman Cabs dispatch antenna & rooftop taxi topper!
          const radioMast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.12, 0.2, 9.0, 6)), steelMat);
          radioMast.position.set(-6, b.h + 4.5, 0);
          const taxiCap = new THREE.Mesh(
            this._track(new THREE.BoxGeometry(4.5, 1.8, 9.5)),
            this._track(new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.55 }))
          );
          taxiCap.position.set(2, b.h + 1.0, 0);
          bg.add(radioMast, taxiCap);
        } else if (b.id === 'pi-studio') {
          // InterGlobal Films curved soundstage roof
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
  // 7. CLASSIC VICE CITY PAY 'N' SPRAY DRIVE-THROUGH GARAGE (60, 58)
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

    // Glowing PAY 'N' SPRAY Neon Marquee facing East onto Washington Ave (+X) & North/South
    const signTex = this._track(createNeonSignTexture("PAY 'N' SPRAY", '#00f0ff', '#160c2b'));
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
  // 8. OCEAN BEACH LIGHTHOUSE (184, 180) — Rotating Golden Searchlight Cone!
  // =========================================================================
  _buildOceanBeachLighthouse() {
    const g = new THREE.Group();
    g.position.set(184, 0, 180);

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
    const beamLen = 78;
    const beamGeo = this._track(new THREE.CylinderGeometry(0.55, 9.2, beamLen, 20, 1, true));
    beamGeo.rotateX(-Math.PI / 2);
    beamGeo.translate(0, 0, beamLen / 2 + 1.0);
    const beamMat = this._track(createVolumetricBeamMaterial('#ffd166', 0.24));
    const beam1 = new THREE.Mesh(beamGeo, beamMat);
    const beam2 = new THREE.Mesh(beamGeo, beamMat);
    beam2.rotation.y = Math.PI;
    beaconPivot.add(beam1, beam2);
    g.add(beaconPivot);

    this.lighthouse = { beaconPivot, lampCore };
    this.group.add(g);
  }

  // =========================================================================
  // 9. COLONEL CORTEZ'S 3D LUXURY WHITE YACHT (15, 140) & BAY / OCEAN BOATS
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
    // A. COLONEL CORTEZ'S LUXURY SUPERYACHT docked off Pier 2 at (15.5, 140)
    // -----------------------------------------------------------------------
    const cortez = new THREE.Group();
    cortez.position.set(15.5, -0.52, 140);

    // Multi-deck sleek white superyacht hull (length 26m along Z, beam 7.4m along X)
    const mainHull = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.2, 2.7, 21.0)), whiteHullMat);
    mainHull.position.set(0, 1.1, -1.0);
    mainHull.castShadow = true;

    const bow = new THREE.Mesh(this._track(new THREE.ConeGeometry(4.8, 7.2, 4)), whiteHullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.scale.set(0.75, 0.56, 1.0);
    bow.position.set(0, 1.25, 12.8);

    const teakDeck = new THREE.Mesh(this._track(new THREE.BoxGeometry(6.6, 0.22, 19.6)), teakDeckMat);
    teakDeck.position.set(0, 2.52, -0.8);

    // Cyan deck strip lights running full waterline length
    const cyanStrip = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.38, 0.24, 20.6)), cyanStripMat);
    cyanStrip.position.set(0, 2.05, -1.0);

    // Lower Saloon Deck + Upper Bridge Superstructure + Sun Deck
    const deck1 = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.6, 2.2, 13.5)), whiteHullMat);
    deck1.position.set(0, 3.65, -0.2);
    deck1.castShadow = true;
    const win1 = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.76, 0.85, 11.4)), bridgeGlassMat);
    win1.position.set(0, 3.85, 0.1);

    const deck2 = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.6, 1.85, 8.6)), whiteHullMat);
    deck2.position.set(0, 5.65, 0.8);
    const win2 = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.74, 0.78, 6.8)), bridgeGlassMat);
    win2.position.set(0, 5.8, 1.2);

    // Swept Radar Arch & Mast on top of Superyacht
    const archTop = new THREE.Mesh(this._track(new THREE.BoxGeometry(4.2, 0.3, 0.65)), whiteHullMat);
    archTop.position.set(0, 8.1, -0.8);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.32, 1.75, 0.55)), whiteHullMat);
      leg.position.set(side * 1.9, 7.35, -0.7);
      cortez.add(leg);
    }
    const mast = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.08, 0.14, 2.6, 8)), goldRailMat);
    mast.position.set(0, 9.45, -0.8);

    // Rear Sun Deck Helipad!
    const sternPad = new THREE.Mesh(this._track(new THREE.PlaneGeometry(4.8, 4.8)), helipadMat);
    sternPad.rotation.x = -Math.PI / 2;
    sternPad.position.set(0, 2.68, -8.8);

    // Boarding gangway connecting Cortez's Yacht starboard to Pier 2
    const gangway = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.4, 0.16, 1.6)), teakDeckMat);
    gangway.position.set(5.8, 1.45, 0);
    gangway.rotation.z = -0.34;

    cortez.add(mainHull, bow, teakDeck, cyanStrip, deck1, win1, deck2, win2, archTop, mast, sternPad, gangway);
    this.group.add(cortez);
    this.yachts.push({ mesh: cortez, baseY: -0.52, phase: 0.4, rollScale: 0.55 });

    // -----------------------------------------------------------------------
    // B. Additional Sleek Miami Yachts cruising Vice Bay & Atlantic Ocean
    // -----------------------------------------------------------------------
    const hullGeo = this._track(new THREE.BoxGeometry(4.2, 1.7, 12.2));
    const bowGeo = this._track(new THREE.ConeGeometry(2.7, 4.4, 4));
    const cabinGeo = this._track(new THREE.BoxGeometry(3.0, 1.6, 5.4));
    const winGeo = this._track(new THREE.BoxGeometry(3.12, 0.58, 4.4));
    const stripeGeo = this._track(new THREE.BoxGeometry(4.32, 0.18, 11.8));

    const boatConfigs = [
      { x: 245, z: -90, yaw: 0.18, phase: 0.8, neon: '#ff2a85', scale: 1.05 },
      { x: 260, z: 32, yaw: -0.24, phase: 2.1, neon: '#00f0ff', scale: 1.12 },
      { x: 238, z: 120, yaw: 0.35, phase: 3.6, neon: '#ffb347', scale: 0.96 },
      { x: -16, z: 82, yaw: 1.25, phase: 1.5, neon: '#00f0ff', scale: 0.88 },   // Vice Bay south of Starfish!
      { x: 18, z: -40, yaw: -0.8, phase: 4.2, neon: '#ff2a85', scale: 0.82 },   // Vice Bay between Starfish & Leaf Links!
      { x: -18, z: -128, yaw: 0.6, phase: 5.1, neon: '#ffb347', scale: 0.84 },  // Vice Bay near Prawn Island!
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
      { x: 140.5, z: 23.5 },
      { x: 140.5, z: -76.5 },
      { x: 80.5, z: 23.5 },
      { x: 80.5, z: 118.5 },
      { x: -63.5, z: 23.5 },
      { x: -63.5, z: -76.5 },
      { x: -123.5, z: 23.5 },
      { x: -123.5, z: -76.5 },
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
    for (let z = -170; z <= 170; z += 24) {
      if (ROADS.horizontal.some((h) => Math.abs(z - h.z) < 12)) continue;
      benchPositions.push({ x: 145.6, z });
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

    // Blinking Red Aviation Beacons on Downtown Skyscrapers, VCPD HQ & Escobar ATC Tower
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
    for (const pk of INITIAL_PICKUPS) {
      const g = new THREE.Group();
      g.position.set(pk.x, 1.0, pk.z);

      if (pk.type === 'health') {
        const mat = this._track(
          new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.5 })
        );
        const hBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.75, 0.24, 0.24)), mat);
        const vBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 0.75, 0.24)), mat);
        g.add(hBar, vBar);
      } else if (pk.type === 'armor') {
        const mat = this._track(
          new THREE.MeshStandardMaterial({ color: '#00f0ff', emissive: '#00f0ff', emissiveIntensity: 1.5 })
        );
        const shield = new THREE.Mesh(this._track(new THREE.OctahedronGeometry(0.48, 0)), mat);
        g.add(shield);
      } else {
        const mat = this._track(
          new THREE.MeshStandardMaterial({ color: '#4ade80', emissive: '#16a34a', emissiveIntensity: 1.4 })
        );
        const stack = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.68, 0.28, 0.4)), mat);
        g.add(stack);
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

      // Secondary classic Vice City hot-pink inner shimmer cylinder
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

      // Rotating glowing floating square badge sprite/sign with bold classic GTA letter (L, C, M, D, V) at y = 2.8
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
  // 12. INSTANCED SWAYING TROPICAL MIAMI PALM TREES & GOOSENECK STREETLAMPS
  // =========================================================================
  _buildInstancedPalms() {
    const positions = [];

    // East Island Ocean Drive & Lummus Park palm promenade + Vice Beach edge palms
    for (let z = -178; z <= 178; z += 18) {
      const nearStreet = ROADS.horizontal.some((h) => Math.abs(z - h.z) < 12);
      if (!nearStreet) {
        positions.push({ x: 147.8, z }); // Lummus Park beachside palms
        positions.push({ x: 122.4, z }); // Ocean Drive west sidewalk palms
        positions.push({ x: 62.6, z });  // Washington Ave west bayfront palms (skip Pay 'n' Spray!)
        positions.push({ x: -62.2, z }); // West Island Bayshore waterfront palms
      }
      if (z % 36 === 0 && Math.abs(z + 40) > 12 && z < 164) {
        positions.push({ x: 157.5, z: z + 6 }); // Beachfront sand palms
      }
    }

    // Filter out any palm near Pay 'n' Spray (60, 58) or Malibu patio (120.5, -55) or buildings
    const filtered = positions.filter((p) => {
      if (Math.hypot(p.x - PAY_N_SPRAY.x, p.z - PAY_N_SPRAY.z) < 10) return false;
      if (Math.abs(p.x - 122.4) < 3 && Math.abs(p.z + 55) < 14) return false;
      return true;
    });

    // Starfish Island royal palm perimeter & Vercetti Estate flanking palms!
    const starfishPalms = [
      { x: -17.5, z: 3.5 },
      { x: 17.5, z: 3.5 },
      { x: -24, z: -20 },
      { x: 24, z: -20 },
      { x: -34, z: -18 },
      { x: 34, z: -18 },
      { x: -34, z: 0 },
      { x: 34, z: 0 },
      { x: -34, z: 28 },
      { x: 34, z: 28 },
      { x: -34, z: 50 },
      { x: 34, z: 50 },
      { x: -8, z: 52 },
      { x: 8, z: 52 },
      // Leaf Links Golf Island perimeter palms
      { x: -28, z: -112 },
      { x: 0, z: -112 },
      { x: 28, z: -112 },
      { x: -28, z: -58 },
      { x: 28, z: -58 },
      // Prawn Island studio palms
      { x: -22, z: -176 },
      { x: 22, z: -176 },
      { x: -22, z: -144 },
      { x: 22, z: -144 },
    ];
    filtered.push(...starfishPalms);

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

  _buildInstancedStreetLamps() {
    const lamps = [];
    for (let z = -170; z <= 170; z += 26) {
      if (ROADS.horizontal.some((h) => Math.abs(z - h.z) < 12)) continue;
      lamps.push({ x: 140.4, z, dir: -1 }); // Ocean Drive east side
      lamps.push({ x: 123.6, z, dir: 1 });  // Ocean Drive west side
      lamps.push({ x: 80.4, z, dir: -1 });  // Washington Ave
      lamps.push({ x: -63.6, z, dir: -1 }); // Bayshore Blvd
      lamps.push({ x: -123.6, z, dir: -1 }); // Mainland Ave
    }

    const count = lamps.length;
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
  }

  // =========================================================================
  // 12B. 7 ICONIC 1986 GTA VICE CITY EASTER EGGS (PASHALKALAR)
  // =========================================================================
  _buildEasterEggs() {
    this._buildChocolateEasterEgg();
    this._buildFakeMoonLandingSet();
    this._buildGreatWhiteSharkAndShipwreck();
    this._buildInteractiveBeachBall();
    this._buildApartment3CAlcove();
    this._buildVercettiStarPoolAndFlamingo();
  }

  // Easter Egg #1 — Famous Chocolate Easter Egg beside VCN Tower (-87.5, -16)
  _buildChocolateEasterEgg() {
    const g = new THREE.Group();
    g.position.set(-87.5, 0, -16);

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
    plinth.castShadow = true;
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
    eggMesh.castShadow = true;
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

  // Easter Egg #2 — InterGlobal Films Fake Moon Landing Set (0, -171) on Prawn Island
  _buildFakeMoonLandingSet() {
    const g = new THREE.Group();
    g.position.set(0, 0, -171);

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
      w.castShadow = true;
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

    // Planted retro Vice City Moon Flag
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

  // Easter Egg #3 — Swimming 3D Great White Shark & Sunken Shipwreck orbiting (28, -0.55, 122)
  _buildGreatWhiteSharkAndShipwreck() {
    const center = { x: 28, y: -0.55, z: 122 };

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

    // Prominent iconic triangular Dorsal Fin slicing boldly above turquoise Vice Bay!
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

  // Easter Egg #4 — Interactive Keepy-Uppy Beach Ball (162, 46) on Vice Beach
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

  // Easter Egg #5 — Apartment 3C Retro Neon Homage (118, 65) in Ocean Beach alley
  _buildApartment3CAlcove() {
    const g = new THREE.Group();
    g.position.set(118, 0, 65);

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

  // Easter Egg #6 — Vercetti Star-Shaped Pool & Golden Flamingo (0, -23.5) on Starfish Island
  _buildVercettiStarPoolAndFlamingo() {
    const g = new THREE.Group();
    g.position.set(0, 0, -23.5);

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
    body.castShadow = true;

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

  // Easter Egg #7 — Classic GTA Shootable Sky Sun/Moon Orb Size Secret!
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
  // 12C. 12 SMASHABLE RED FIRE HYDRANTS ALONG VICE CITY CURBS
  // =========================================================================
  _buildFireHydrants() {
    const spots = [
      // Ocean Drive curbs
      { x: 124.2, z: 58 },
      { x: 124.2, z: -32 },
      { x: 139.8, z: 42 },
      { x: 139.8, z: -60 },
      { x: 124.2, z: 124 },
      // Washington Ave curbs
      { x: 79.8, z: 46 },
      { x: 79.8, z: -50 },
      { x: 64.2, z: 86 },
      // Starfish Island Causeway curbs
      { x: -24, z: 7.4 },
      { x: 24, z: 22.6 },
      // Downtown Bayshore curbs
      { x: -80.0, z: -48 },
      { x: -80.0, z: -116 },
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
      const h = new THREE.Group();
      h.position.set(s.x, 0, s.z);

      const base = new THREE.Mesh(baseGeo, redMat);
      base.position.y = 0.07;
      const barrel = new THREE.Mesh(barrelGeo, redMat);
      barrel.position.y = 0.48;
      barrel.castShadow = true;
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
  // 12D. SPINNING PINK OCEAN VIEW HOTEL SAVE CASSETTE (118.5, 46)
  // =========================================================================
  _buildOceanViewSaveCassette() {
    const pos = { x: 118.5, z: 46 };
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
    body.castShadow = true;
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
    return { x: 118.5, z: 46 };
  }

  // =========================================================================
  // 13. ATMOSPHERE CYCLING & 60 FPS PER-FRAME UPDATE
  // =========================================================================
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
        hemiInt: 1.18,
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
      this.skyUniforms.cloudLight.value.set(p.cloudLight);
      this.skyUniforms.cloudShade.value.set(p.cloudShade);
      this.skyUniforms.starStrength.value = p.stars;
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
    this._elapsedSec = elapsedSec;
    if (this.skyUniforms?.uTime) this.skyUniforms.uTime.value = elapsedSec;
    if (this.oceanUniforms) this.oceanUniforms.uTime.value = elapsedSec;
    if (this.palmUniforms) this.palmUniforms.uPalmTime.value = elapsedSec;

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

      // Keep ball on Vice Beach shoreline bounds
      if (this.beachBallPos.x < 155.2) {
        this.beachBallPos.x = 155.2;
        this.beachBallVel.x = Math.abs(this.beachBallVel.x) * 0.65;
      } else if (this.beachBallPos.x > 195.5) {
        this.beachBallPos.x = 195.5;
        this.beachBallVel.x = -Math.abs(this.beachBallVel.x) * 0.65;
      }
      if (this.beachBallPos.z < -180) {
        this.beachBallPos.z = -180;
        this.beachBallVel.z = Math.abs(this.beachBallVel.z) * 0.65;
      } else if (this.beachBallPos.z > 180) {
        this.beachBallPos.z = 180;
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

    // Spinning Pink Ocean View Save Cassette
    if (this.saveCassette) {
      this.saveCassette.pivot.rotation.y = elapsedSec * 2.1;
      this.saveCassette.pivot.position.y = 1.32 + Math.sin(elapsedSec * 3.1) * 0.14;
      const rs = 1 + Math.sin(elapsedSec * 3.8) * 0.09;
      this.saveCassette.groundRing.scale.set(rs, rs, 1);
    }

    if (this.lighthouse) {
      this.lighthouse.beaconPivot.rotation.y = elapsedSec * 0.65;
      this.lighthouse.lampCore.rotation.y = elapsedSec * 1.4;
    }
    if (this.atcRadar) {
      this.atcRadar.rotation.y = elapsedSec * 1.35;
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

    for (const mk of this.missionStartMarkers) {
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

    for (const gf of this.golfFlags) {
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
