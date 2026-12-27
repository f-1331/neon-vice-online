import * as THREE from 'three';
import { getOutfitById } from '../config/outfits.js';

// ============================================================================
// HEADLESS-SAFE CACHED 1986 PROCEDURAL CANVAS TEXTURES (Guarded for Node ESM)
// ============================================================================

const characterTextureCache = new Map();

function getCachedCharacterTexture(key, width, height, drawFn, { repeatX = 1, repeatY = 1 } = {}) {
  if (typeof document === 'undefined') return null;
  let tex = characterTextureCache.get(key);
  if (tex) return tex;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawFn(ctx, width, height);
  }

  tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  characterTextureCache.set(key, tex);
  return tex;
}

function drawWrappedPalmFrond(ctx, w, h, cx, cy, rot, scale, fillColor, shadowColor = null) {
  for (const ox of [-w, 0, w]) {
    for (const oy of [-h, 0, h]) {
      const px = cx + ox;
      const py = cy + oy;
      if (px < -80 || px > w + 80 || py < -80 || py > h + 80) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      if (shadowColor) {
        ctx.save();
        ctx.translate(2.5, 2.5);
        ctx.strokeStyle = shadowColor;
        ctx.fillStyle = shadowColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 26);
        ctx.quadraticCurveTo(5, 0, 0, -28);
        ctx.stroke();
        for (let k = -5; k <= 5; k++) {
          const ly = k * 4.6;
          const len = 20 - Math.abs(k) * 2.1;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0, ly);
            ctx.quadraticCurveTo(side * len * 0.6, ly - 4.2, side * len, ly - 7.5);
            ctx.quadraticCurveTo(side * len * 0.45, ly + 1.5, 0, ly + 2.4);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      }

      ctx.strokeStyle = fillColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.quadraticCurveTo(5, 0, 0, -28);
      ctx.stroke();

      ctx.fillStyle = fillColor;
      for (let k = -5; k <= 5; k++) {
        const ly = k * 4.6;
        const len = 20 - Math.abs(k) * 2.1;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, ly);
          ctx.quadraticCurveTo(side * len * 0.6, ly - 4.2, side * len, ly - 7.5);
          ctx.quadraticCurveTo(side * len * 0.45, ly + 1.5, 0, ly + 2.4);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
}

function drawWrappedHibiscus(ctx, w, h, cx, cy, radius, petalColor, coreColor) {
  for (const ox of [-w, 0, w]) {
    for (const oy of [-h, 0, h]) {
      const px = cx + ox;
      const py = cy + oy;
      if (px < -42 || px > w + 42 || py < -42 || py > h + 42) continue;
      ctx.save();
      ctx.translate(px, py);
      for (let p = 0; p < 5; p++) {
        ctx.save();
        ctx.rotate((p * Math.PI * 2) / 5);
        ctx.fillStyle = petalColor;
        ctx.beginPath();
        ctx.ellipse(radius * 0.62, 0, radius * 0.62, radius * 0.43, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(1.2, -1.2, radius * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function getCachedOutfitTexture(outfitKey, { jacketHex, shirtHex, style }) {
  const cacheKey = `char-outfit-v2:${outfitKey}:${jacketHex}:${shirtHex}:${style}`;
  return getCachedCharacterTexture(cacheKey, 256, 256, (ctx, w, h) => {
    if (style === 'hawaiian') {
      // Iconic 1986 Tommy Vercetti turquoise/cyan cotton shirt with dark-teal palm fronds & coral hibiscus
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#00c6e8');
      grad.addColorStop(0.5, '#00b4d8');
      grad.addColorStop(1, '#0095b6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Fine tropical cotton slub weave
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
      ctx.fillStyle = 'rgba(0, 40, 62, 0.045)';
      for (let x = 0; x < w; x += 3) ctx.fillRect(x, 0, 1, h);

      // Layered dark-teal palm fronds (underlay + mid-tone)
      drawWrappedPalmFrond(ctx, w, h, 46, 54, 0.52, 1.08, '#054e61', 'rgba(2, 44, 58, 0.35)');
      drawWrappedPalmFrond(ctx, w, h, 174, 122, -0.72, 1.12, '#065a6e', 'rgba(2, 44, 58, 0.35)');
      drawWrappedPalmFrond(ctx, w, h, 96, 208, 0.88, 1.02, '#054e61');
      drawWrappedPalmFrond(ctx, w, h, 224, 34, -0.34, 0.96, '#096d82');

      // Crisp seafoam/ivory palm frond highlights for unmistakable 1986 pop
      drawWrappedPalmFrond(ctx, w, h, 68, 70, 0.44, 0.95, '#d8f8ff');
      drawWrappedPalmFrond(ctx, w, h, 198, 168, -0.58, 0.98, '#ecfeff');
      drawWrappedPalmFrond(ctx, w, h, 30, 192, 1.12, 0.84, '#0b7b8f');
      drawWrappedPalmFrond(ctx, w, h, 148, 38, -1.04, 0.88, '#d8f8ff');

      // Subtle coral hibiscus accents
      drawWrappedHibiscus(ctx, w, h, 118, 94, 12.5, '#ff5c8a', '#9d174d');
      drawWrappedHibiscus(ctx, w, h, 224, 214, 11.5, '#fb7185', '#9d174d');
      drawWrappedHibiscus(ctx, w, h, 28, 126, 10.0, '#ffe4ec', '#e11d48');
      drawWrappedHibiscus(ctx, w, h, 184, 78, 9.5, '#ff7aa2', '#be185d');
    } else if (style === 'vice-white') {
      // Lance Vance / Sonny Forelli crisp white/lavender 1980s Miami linen blazer
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#fcfbff');
      grad.addColorStop(0.55, '#f4f0ff');
      grad.addColorStop(1, '#e9e2fb');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle diagonal linen twill
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.06)';
      ctx.lineWidth = 1;
      for (let i = -h; i < w + h; i += 6) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
      // Tailored lavender-silver pinstripes
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = 'rgba(167, 139, 250, 0.14)';
        ctx.fillRect(x, 0, 1.2, h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(x + 1.5, 0, 1, h);
      }
      // Horizontal linen slub grain
      for (let y = 0; y < h; y += 7) {
        ctx.fillStyle = y % 14 === 0 ? 'rgba(255, 255, 255, 0.3)' : 'rgba(109, 40, 217, 0.035)';
        ctx.fillRect(0, y, w, 1);
      }
    } else if (style === 'vcpd') {
      // Authentic 1986 tan/olive VCPD uniform twill with stitched seams, badge emblem & patch accents
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#d2be90');
      grad.addColorStop(0.5, '#c6b07f');
      grad.addColorStop(1, '#b59d6a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Cotton-poly uniform twill weave
      ctx.strokeStyle = 'rgba(59, 53, 40, 0.07)';
      ctx.lineWidth = 1;
      for (let i = -h; i < w + h; i += 5) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
      // Crisp uniform vertical pleat stitching
      ctx.strokeStyle = 'rgba(72, 62, 42, 0.25)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.3;
      for (const sx of [64, 128, 192]) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Subtle VCPD Florida green & gold crest emblem watermark
      ctx.fillStyle = '#1c7c54';
      ctx.beginPath();
      ctx.moveTo(42, 54);
      ctx.lineTo(62, 54);
      ctx.lineTo(60, 74);
      ctx.lineTo(52, 82);
      ctx.lineTo(44, 74);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (style === 'swat') {
      // Dark tactical Kevlar ballistic vest texture with ripstop weave & MOLLE webbing
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#182132');
      grad.addColorStop(0.5, '#121926');
      grad.addColorStop(1, '#0d131d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Ripstop tactical grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Horizontal MOLLE nylon webbing bands
      for (let y = 24; y < h; y += 36) {
        ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
        ctx.fillRect(0, y, w, 12);
        ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
        ctx.fillRect(0, y + 1, w, 2);
        for (let x = 16; x < w; x += 32) {
          ctx.fillStyle = 'rgba(203, 213, 225, 0.18)';
          ctx.fillRect(x, y + 2, 2, 8);
        }
      }
    } else {
      // Crisp 1986 tailored suit / synthwave jacket fabric
      ctx.fillStyle = jacketHex || '#2e1065';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.065)';
      ctx.lineWidth = 1;
      for (let i = -h; i < w + h; i += 6) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
      for (let x = 0; x < w; x += 14) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.fillRect(x, 0, 1.5, h);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
        ctx.fillRect(x + 2, 0, 1, h);
      }
      for (let y = 0; y < h; y += 8) {
        ctx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(0, y, w, 1);
      }
    }
  });
}

function getCachedDenimTexture(pantsHex = '#1d4ed8', isDenim = true) {
  const key = `char-pants-v2:${pantsHex}:${isDenim ? 1 : 0}`;
  return getCachedCharacterTexture(key, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = pantsHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical thigh stonewash / trouser press highlight
    const wash = ctx.createLinearGradient(0, 0, w, 0);
    wash.addColorStop(0.0, 'rgba(0, 0, 0, 0.15)');
    wash.addColorStop(0.25, 'rgba(255, 255, 255, 0.10)');
    wash.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
    wash.addColorStop(0.75, 'rgba(255, 255, 255, 0.08)');
    wash.addColorStop(1.0, 'rgba(0, 0, 0, 0.17)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);

    // Diagonal twill weave
    ctx.strokeStyle = isDenim ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    for (let i = -h; i < w + h; i += isDenim ? 4 : 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }

    if (isDenim) {
      // Warp/weft threads + vintage 80s stonewash grain
      for (let x = 0; x < w; x += 3) {
        ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(5,10,28,0.075)';
        ctx.fillRect(x, 0, 1, h);
      }
      for (let i = 0; i < 1200; i++) {
        const sx = (i * 59 + (i % 11) * 13) % w;
        const sy = (i * 107 + (i % 7) * 19) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(sx, sy, 2, 1);
      }
    }

    // Crisp vertical outer & inner leg seam lines (double-stitched amber for jeans, crisp seam for slacks)
    const seamColor = isDenim ? 'rgba(245, 180, 80, 0.42)' : 'rgba(255, 255, 255, 0.14)';
    ctx.strokeStyle = seamColor;
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.5;
    for (const sx of [10, 15, 126, 131]) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  });
}

function createNameTagSprite(nickname, isHost, accentHex) {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(9, 6, 22, 0.82)';
  ctx.strokeStyle = isHost ? '#ffb347' : accentHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(14, 14, 292, 44, 22);
  } else {
    ctx.rect(14, 14, 292, 44);
  }
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isHost ? '#ffe08a' : '#ffffff';
  const label = isHost ? `★ ${nickname}` : nickname;
  ctx.fillText(String(label || '').slice(0, 20), 160, 37);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.15, 0.48, 1);
  sprite.position.set(0, 2.34, 0);
  return { sprite, texture, material };
}

// ============================================================================
// PROCEDURAL ANATOMICAL & 1986 GARMENT GEOMETRY SCULPTORS (Shared for 60 FPS)
// ============================================================================

// Sculpted anatomical pelvis/hips (smooth hip taper into belted waist, zero cylinder step!)
function createPelvisGeometry() {
  const pts = [
    new THREE.Vector2(0.01, -0.095),
    new THREE.Vector2(0.148, -0.088), // Hip saddle
    new THREE.Vector2(0.186, -0.032), // Upper hip fullness
    new THREE.Vector2(0.184, 0.038),  // Iliac crest
    new THREE.Vector2(0.174, 0.095),  // Waistband tuck line
    new THREE.Vector2(0.01, 0.100),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.16, 1.0, 0.76);
  geo.computeVertexNormals();
  return geo;
}

// Contoured leather belt ring
function createBeltGeometry() {
  const pts = [
    new THREE.Vector2(0.174, -0.028),
    new THREE.Vector2(0.188, -0.024),
    new THREE.Vector2(0.190, 0.0),
    new THREE.Vector2(0.188, 0.024),
    new THREE.Vector2(0.174, 0.028),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.18, 1.0, 0.78);
  geo.computeVertexNormals();
  return geo;
}

// Beveled 1986 metallic belt buckle frame (replaces BoxGeometry)
function createBeltBuckleGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.034, -0.022);
  s.lineTo(0.034, -0.022);
  s.quadraticCurveTo(0.042, 0, 0.034, 0.022);
  s.lineTo(-0.034, 0.022);
  s.quadraticCurveTo(-0.042, 0, -0.034, -0.022);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.007);
  geo.computeVertexNormals();
  return geo;
}

// Athletic sculpted 1980s torso LatheGeometry (crisp tucked waist -> V-taper lats -> broad chest & shoulder slope)
function createAthleticTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.170, 0.012), // Crisp tucked waistband gather
    new THREE.Vector2(0.182, 0.048), // Subtle bloused shirt tuck
    new THREE.Vector2(0.180, 0.115), // Tapered obliques
    new THREE.Vector2(0.204, 0.230), // Ribcage / serratus flare
    new THREE.Vector2(0.238, 0.365), // Broad chest / lats
    new THREE.Vector2(0.246, 0.465), // Upper chest / clavicle yoke
    new THREE.Vector2(0.196, 0.538), // Trapezius slope
    new THREE.Vector2(0.088, 0.568), // Collar opening
    new THREE.Vector2(0.01, 0.570),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.16, 1.0, 0.74);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (y > 0.23 && y < 0.49) {
      const chestBell = Math.sin(((y - 0.23) / 0.26) * Math.PI);
      if (z > 0.04) {
        z += 0.018 * chestBell; // Sculpted pec contour
      } else if (z < -0.04) {
        const blade = Math.sin(Math.min(1, Math.abs(x) / 0.19) * Math.PI);
        z -= 0.013 * chestBell * blade; // Upper back lats & center spine groove
      }
    }
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted tactical SWAT Kevlar plate-carrier shell
function createSwatVestGeometry() {
  const pts = [
    new THREE.Vector2(0.184, 0.055),
    new THREE.Vector2(0.198, 0.120),
    new THREE.Vector2(0.222, 0.235),
    new THREE.Vector2(0.248, 0.370),
    new THREE.Vector2(0.242, 0.470),
    new THREE.Vector2(0.168, 0.525),
    new THREE.Vector2(0.118, 0.535),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(1.18, 1.0, 0.80);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted blazer lower hem skirt flare (tailored 1980s Miami Vice jacket cut)
function createBlazerHemGeometry() {
  const pts = [
    new THREE.Vector2(0.178, 0.16),
    new THREE.Vector2(0.192, 0.08),
    new THREE.Vector2(0.206, -0.03),
    new THREE.Vector2(0.196, -0.038),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 20);
  geo.scale(1.19, 1.0, 0.78);
  geo.computeVertexNormals();
  return geo;
}

// Smooth contoured open V-collar camp lapel wing (side = -1 left, +1 right)
function createCampCollarWingGeometry(side = -1) {
  const s = new THREE.Shape();
  s.moveTo(0.0, 0.068);
  s.quadraticCurveTo(side * 0.062, 0.064, side * 0.112, 0.020);
  s.lineTo(side * 0.092, -0.068);
  s.quadraticCurveTo(side * 0.034, -0.048, side * 0.004, 0.018);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.008);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted 1980s notched blazer lapel (replaces BoxGeometry slabs!)
function createBlazerLapelGeometry(side = -1) {
  const s = new THREE.Shape();
  s.moveTo(side * 0.012, 0.190);
  s.lineTo(side * 0.088, 0.156);
  s.lineTo(side * 0.068, 0.115); // Classic 80s lapel notch
  s.lineTo(side * 0.102, 0.092);
  s.lineTo(side * 0.028, -0.185);
  s.quadraticCurveTo(side * 0.006, -0.06, side * 0.012, 0.190);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.009);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted VCPD officer tapered necktie
function createNeckTieGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.016, 0.175);
  s.lineTo(0.016, 0.175);
  s.lineTo(0.026, -0.135);
  s.lineTo(0.0, -0.178);
  s.lineTo(-0.026, -0.135);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.006);
  geo.computeVertexNormals();
  return geo;
}

// Subtle contoured shoulder seam piping along deltoid/sleeve cap junction
function createShoulderSeamGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.015, 0.098),
    new THREE.Vector3(0.012, 0.045, 0.056),
    new THREE.Vector3(0.014, 0.068, 0.0),
    new THREE.Vector3(0.012, 0.045, -0.058),
    new THREE.Vector3(0, -0.015, -0.098),
  ]);
  return new THREE.TubeGeometry(curve, 12, 0.0075, 6, false);
}

// Rounded tactical pouch / pocket flap (replaces BoxGeometry)
function createRoundedPouchGeometry(w = 0.075, h = 0.095, d = 0.032) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const r = Math.min(hw, hh) * 0.35;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical upper arm LatheGeometry (rounded deltoid -> sculpted bicep/tricep -> tapered elbow)
function createUpperArmGeometry() {
  const pts = [
    new THREE.Vector2(0.006, 0.056),  // Deltoid shoulder dome
    new THREE.Vector2(0.052, 0.046),
    new THREE.Vector2(0.075, 0.010),  // Sculpted deltoid cap
    new THREE.Vector2(0.070, -0.048), // Deltoid insertion
    new THREE.Vector2(0.071, -0.118), // Muscular bicep / tricep swell
    new THREE.Vector2(0.064, -0.184), // Lower bicep taper
    new THREE.Vector2(0.055, -0.236), // Sleeve cuff zone
    new THREE.Vector2(0.048, -0.264), // Elbow blend
    new THREE.Vector2(0.006, -0.268),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.95, 1.0, 1.06);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted rolled 80s sleeve cuff LatheGeometry with beveled fold lip
function createRolledCuffGeometry() {
  const pts = [
    new THREE.Vector2(0.056, 0.022),
    new THREE.Vector2(0.067, 0.018),
    new THREE.Vector2(0.069, 0.0),
    new THREE.Vector2(0.066, -0.019),
    new THREE.Vector2(0.055, -0.022),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.96, 1.0, 1.06);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical forearm LatheGeometry (elbow cap -> brachioradialis fullness -> sleek tapered wrist)
function createForearmGeometry() {
  const pts = [
    new THREE.Vector2(0.005, 0.042),  // Elbow dome
    new THREE.Vector2(0.049, 0.026),
    new THREE.Vector2(0.056, -0.018), // Elbow joint fullness
    new THREE.Vector2(0.060, -0.064), // Sculpted upper forearm muscle
    new THREE.Vector2(0.053, -0.118), // Mid forearm
    new THREE.Vector2(0.044, -0.178), // Lower forearm taper
    new THREE.Vector2(0.036, -0.232), // Sculpted wrist
    new THREE.Vector2(0.034, -0.258), // Wrist cuff
    new THREE.Vector2(0.005, -0.262),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.95, 1.0, 1.04);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted palm geometry (beveled anatomical hand silhouette)
function createSculptedPalmGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.024, 0.036);
  s.lineTo(0.024, 0.036);
  s.quadraticCurveTo(0.034, 0.005, 0.030, -0.034);
  s.lineTo(-0.028, -0.034);
  s.quadraticCurveTo(-0.034, 0.004, -0.024, 0.036);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.016);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical thigh LatheGeometry (hip fullness -> quadriceps/hamstring curve -> knee taper)
function createThighGeometry() {
  const pts = [
    new THREE.Vector2(0.008, 0.062),
    new THREE.Vector2(0.095, 0.034),
    new THREE.Vector2(0.106, -0.042),
    new THREE.Vector2(0.103, -0.135),
    new THREE.Vector2(0.090, -0.242),
    new THREE.Vector2(0.078, -0.332),
    new THREE.Vector2(0.073, -0.382),
    new THREE.Vector2(0.008, -0.388),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.96, 1.0, 1.08);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical calf LatheGeometry (knee blend -> gastrocnemius swell -> slim ankle)
function createCalfGeometry() {
  const pts = [
    new THREE.Vector2(0.006, 0.052),
    new THREE.Vector2(0.074, 0.018),
    new THREE.Vector2(0.079, -0.052),
    new THREE.Vector2(0.085, -0.122),
    new THREE.Vector2(0.074, -0.205),
    new THREE.Vector2(0.061, -0.294),
    new THREE.Vector2(0.057, -0.346),
    new THREE.Vector2(0.054, -0.368),
    new THREE.Vector2(0.006, -0.372),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.95, 1.0, 1.06);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (y < -0.04 && y > -0.26) {
      const bell = Math.sin(((-y - 0.04) / 0.22) * Math.PI);
      if (z < 0) z -= 0.012 * bell;
    }
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Contoured denim/trouser ankle hem cuff LatheGeometry
function createPantHemCuffGeometry() {
  const pts = [
    new THREE.Vector2(0.061, 0.022),
    new THREE.Vector2(0.068, 0.014),
    new THREE.Vector2(0.069, -0.014),
    new THREE.Vector2(0.061, -0.022),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.98, 1.0, 1.07);
  geo.computeVertexNormals();
  return geo;
}

// Builds a refined sculpted heroic 1986 jawline, cheekbones & defined chin
function createJawGeometry() {
  const pts = [
    new THREE.Vector2(0.004, -0.132),
    new THREE.Vector2(0.046, -0.124),
    new THREE.Vector2(0.088, -0.092),
    new THREE.Vector2(0.114, -0.042),
    new THREE.Vector2(0.130, 0.004),
    new THREE.Vector2(0.134, 0.052),
    new THREE.Vector2(0.005, 0.062),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(0.91, 1.0, 0.99);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.02 && y < -0.075) {
      const chinT = THREE.MathUtils.clamp((-0.075 - y) / 0.055, 0, 1);
      z += 0.015 * chinT * Math.max(0, 1 - Math.abs(x) * 11);
    }
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted nose bridge & tip ExtrudeGeometry
function createNoseGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0.0, 0.036);
  s.lineTo(0.014, 0.026);
  s.lineTo(0.026, -0.018);
  s.quadraticCurveTo(0.024, -0.030, 0.008, -0.028);
  s.lineTo(0.0, -0.020);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.011);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Contoured 1986 teardrop Aviator sunglasses lens
function createAviatorLensGeometry(side = -1) {
  const s = new THREE.Shape();
  s.moveTo(side * -0.042, 0.024);
  s.quadraticCurveTo(side * 0.004, 0.030, side * 0.046, 0.022);
  s.quadraticCurveTo(side * 0.052, -0.018, side * 0.018, -0.030);
  s.quadraticCurveTo(side * -0.034, -0.032, side * -0.044, -0.004);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.004);
  geo.computeVertexNormals();
  return geo;
}

// Contoured skull-hugging 1980s hair base shell with tapered back nape
function createHairShellGeometry() {
  const pts = [
    new THREE.Vector2(0.008, 0.168),
    new THREE.Vector2(0.106, 0.160),
    new THREE.Vector2(0.158, 0.122),
    new THREE.Vector2(0.166, 0.068),
    new THREE.Vector2(0.158, 0.012),
    new THREE.Vector2(0.142, -0.046),
    new THREE.Vector2(0.112, -0.092),
    new THREE.Vector2(0.008, -0.098),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 18);
  geo.scale(0.97, 1.0, 1.07);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.02 && y < 0.075) {
      const pull = THREE.MathUtils.clamp((0.075 - y) / 0.17, 0, 1);
      z -= pull * 0.135;
      y += pull * 0.035;
    } else if (z <= 0.02) {
      const wave = Math.sin(y * 34 + x * 12) * 0.005;
      z -= 0.024 + wave;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Voluminous swept-back 1980s pompadour crest volume rising off forehead into swept crown
function createPompadourCrestGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.025, 0.078);
  s.quadraticCurveTo(0.055, 0.088, 0.118, 0.118); // Front hairline sweep up
  s.quadraticCurveTo(0.142, 0.158, 0.098, 0.184); // Pompadour peak roll
  s.quadraticCurveTo(0.012, 0.194, -0.095, 0.162); // Swept back crown flow
  s.quadraticCurveTo(-0.130, 0.132, -0.100, 0.092);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.146,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.024,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.073);
  geo.rotateY(Math.PI / 2); // Shape +X -> head +Z (front)
  geo.computeVertexNormals();
  return geo;
}

// Creates a tapered wavy 1980s hair lock along a 3D CatmullRomCurve3
function createHairLockGeometry(points, radiusStart, radiusMid, radiusEnd, tubularSegs = 12) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1.0, 7, false);
  const pos = geo.attributes.position;
  const ringVerts = 8;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, center);
    const r =
      t < 0.5
        ? THREE.MathUtils.lerp(radiusStart, radiusMid, t * 2)
        : THREE.MathUtils.lerp(radiusMid, radiusEnd, (t - 0.5) * 2);

    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted tapered 80s sideburn (replaces BoxGeometry)
function createSideburnGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.014, 0.042);
  s.lineTo(0.018, 0.042);
  s.lineTo(0.010, -0.036);
  s.lineTo(-0.010, -0.040);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.007);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted tactical SWAT PASGT helmet shell
function createSwatHelmetGeometry() {
  const pts = [
    new THREE.Vector2(0.008, 0.185),
    new THREE.Vector2(0.118, 0.172),
    new THREE.Vector2(0.168, 0.125),
    new THREE.Vector2(0.178, 0.064),
    new THREE.Vector2(0.172, 0.008),
    new THREE.Vector2(0.158, -0.038),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 18);
  geo.scale(0.98, 1.0, 1.08);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.03 && y < 0.06) {
      // Open front visor cutout
      const cut = THREE.MathUtils.clamp((0.06 - y) / 0.10, 0, 1);
      z -= cut * 0.11;
      y += cut * 0.045;
    }
    pos.setY(i, y);
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Builds a sleek beveled 1980s white leather high-top sneaker upper
function createSneakerUpperGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.118, 0.0);
  s.lineTo(0.148, 0.0);
  s.quadraticCurveTo(0.172, 0.032, 0.146, 0.056); // Rounded 80s court toe box
  s.quadraticCurveTo(0.110, 0.070, 0.058, 0.084); // Smooth vamp slope
  s.lineTo(0.022, 0.138);                         // 1980s high-top sneaker tongue peak
  s.quadraticCurveTo(-0.024, 0.134, -0.064, 0.126); // Padded high-top ankle collar
  s.lineTo(-0.112, 0.118);                        // High-top heel collar
  s.quadraticCurveTo(-0.130, 0.056, -0.118, 0.0); // Curved heel counter

  const width = 0.110;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const z = pos.getZ(i);
    if (z > 0.06) {
      const t = THREE.MathUtils.clamp((z - 0.06) / 0.12, 0, 1);
      x *= 1.0 - 0.22 * t * t;
    } else if (z < -0.06) {
      const t = THREE.MathUtils.clamp((-0.06 - z) / 0.08, 0, 1);
      x *= 1.0 - 0.12 * t * t;
    }
    pos.setX(i, x);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted curved 80s side sneaker stripe / chevron (replaces BoxGeometry)
function createSneakerSideStripeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.072, -0.010);
  s.lineTo(0.054, 0.008);
  s.lineTo(0.064, 0.022);
  s.lineTo(-0.064, 0.006);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.138,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.069);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted rounded rubber sneaker midsole & outsole tread footprint
function createSneakerSoleGeometry(height = 0.028, scaleXZ = 1.0) {
  const s = new THREE.Shape();
  const rx = 0.072 * scaleXZ;
  s.moveTo(-rx * 0.86, -0.125 * scaleXZ);
  s.quadraticCurveTo(0, -0.145 * scaleXZ, rx * 0.86, -0.125 * scaleXZ);
  s.quadraticCurveTo(rx * 1.04, 0.02 * scaleXZ, rx * 0.92, 0.12 * scaleXZ);
  s.quadraticCurveTo(0, 0.188 * scaleXZ, -rx * 0.92, 0.12 * scaleXZ);
  s.quadraticCurveTo(-rx * 1.04, 0.02 * scaleXZ, -rx * 0.86, -0.125 * scaleXZ);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Module-level shared immutable geometry cache (keeps 60 FPS across players, cops & crowds!)
let sharedCharGeos = null;
function getSharedCharacterGeometries() {
  if (sharedCharGeos) return sharedCharGeos;
  sharedCharGeos = {
    pelvis: createPelvisGeometry(),
    belt: createBeltGeometry(),
    buckle: createBeltBuckleGeometry(),
    beltLoop: new THREE.CapsuleGeometry(0.008, 0.044, 4, 6),
    torso: createAthleticTorsoGeometry(),
    swatVest: createSwatVestGeometry(),
    blazerHem: createBlazerHemGeometry(),
    shoulderYoke: new THREE.CapsuleGeometry(0.092, 0.36, 6, 12),
    deltoidCap: new THREE.SphereGeometry(0.076, 12, 10),
    shoulderSeam: createShoulderSeamGeometry(),
    campCollarL: createCampCollarWingGeometry(-1),
    campCollarR: createCampCollarWingGeometry(1),
    blazerLapelL: createBlazerLapelGeometry(-1),
    blazerLapelR: createBlazerLapelGeometry(1),
    neckTie: createNeckTieGeometry(),
    pocketPouch: createRoundedPouchGeometry(0.088, 0.098, 0.022),
    pocketFlap: createRoundedPouchGeometry(0.092, 0.026, 0.026),
    swatPouch: createRoundedPouchGeometry(0.068, 0.115, 0.040),
    epaulette: new THREE.CapsuleGeometry(0.015, 0.095, 4, 8),
    neck: new THREE.CylinderGeometry(0.068, 0.086, 0.155, 14),
    cranium: new THREE.SphereGeometry(0.142, 16, 14),
    jaw: createJawGeometry(),
    nose: createNoseGeometry(),
    ear: new THREE.SphereGeometry(0.032, 10, 8),
    earInner: new THREE.SphereGeometry(0.018, 8, 6),
    brow: new THREE.CapsuleGeometry(0.0075, 0.044, 4, 6),
    eyeWhite: new THREE.SphereGeometry(0.017, 8, 6),
    eyePupil: new THREE.SphereGeometry(0.0095, 8, 6),
    mouth: new THREE.CapsuleGeometry(0.0055, 0.038, 4, 6),
    hairShell: createHairShellGeometry(),
    pompadourCrest: createPompadourCrestGeometry(),
    hairLockFront: createHairLockGeometry(
      [
        new THREE.Vector3(-0.088, 0.125, 0.078),
        new THREE.Vector3(-0.020, 0.165, 0.106),
        new THREE.Vector3(0.062, 0.155, 0.090),
        new THREE.Vector3(0.122, 0.108, 0.035),
      ],
      0.032,
      0.050,
      0.028,
      12
    ),
    hairLockPart: createHairLockGeometry(
      [
        new THREE.Vector3(-0.055, 0.146, 0.078),
        new THREE.Vector3(-0.106, 0.124, 0.056),
        new THREE.Vector3(-0.132, 0.078, 0.012),
        new THREE.Vector3(-0.134, 0.024, -0.042),
      ],
      0.028,
      0.040,
      0.022,
      10
    ),
    hairLockTempleR: createHairLockGeometry(
      [
        new THREE.Vector3(0.068, 0.142, 0.064),
        new THREE.Vector3(0.122, 0.104, 0.030),
        new THREE.Vector3(0.138, 0.056, -0.020),
        new THREE.Vector3(0.124, -0.002, -0.074),
      ],
      0.026,
      0.040,
      0.022,
      10
    ),
    hairLockCrownWave: createHairLockGeometry(
      [
        new THREE.Vector3(-0.102, 0.132, -0.018),
        new THREE.Vector3(-0.024, 0.164, -0.038),
        new THREE.Vector3(0.064, 0.154, -0.044),
        new THREE.Vector3(0.120, 0.098, -0.068),
      ],
      0.032,
      0.044,
      0.026,
      10
    ),
    hairLockBackFlow: createHairLockGeometry(
      [
        new THREE.Vector3(-0.104, 0.036, -0.102),
        new THREE.Vector3(-0.035, 0.012, -0.138),
        new THREE.Vector3(0.042, 0.008, -0.138),
        new THREE.Vector3(0.104, 0.034, -0.102),
      ],
      0.028,
      0.040,
      0.028,
      10
    ),
    hairLockNape: createHairLockGeometry(
      [
        new THREE.Vector3(-0.078, -0.042, -0.106),
        new THREE.Vector3(0.0, -0.068, -0.122),
        new THREE.Vector3(0.078, -0.042, -0.106),
      ],
      0.022,
      0.032,
      0.022,
      8
    ),
    sideburn: createSideburnGeometry(),
    swatHelmet: createSwatHelmetGeometry(),
    swatGoggles: createRoundedPouchGeometry(0.185, 0.056, 0.032),
    aviatorLensL: createAviatorLensGeometry(-1),
    aviatorLensR: createAviatorLensGeometry(1),
    browBar: new THREE.CylinderGeometry(0.0042, 0.0042, 0.195, 8),
    noseBridgeBar: new THREE.TorusGeometry(0.018, 0.0038, 6, 10, Math.PI),
    templeArm: new THREE.CylinderGeometry(0.0038, 0.0032, 0.140, 8),
    upperArm: createUpperArmGeometry(),
    rolledCuff: createRolledCuffGeometry(),
    elbowJoint: new THREE.SphereGeometry(0.050, 10, 8),
    forearm: createForearmGeometry(),
    palm: createSculptedPalmGeometry(),
    fingers: new THREE.CapsuleGeometry(0.022, 0.032, 4, 8),
    thumb: new THREE.CapsuleGeometry(0.0125, 0.028, 4, 6),
    watchBand: new THREE.CylinderGeometry(0.043, 0.043, 0.024, 14),
    watchBezel: new THREE.CylinderGeometry(0.024, 0.024, 0.013, 12),
    watchFace: new THREE.CylinderGeometry(0.019, 0.019, 0.015, 10),
    thigh: createThighGeometry(),
    kneeJoint: new THREE.SphereGeometry(0.074, 12, 10),
    kneePad: createRoundedPouchGeometry(0.112, 0.118, 0.032),
    calf: createCalfGeometry(),
    pantHemCuff: createPantHemCuffGeometry(),
    sneakerUpper: createSneakerUpperGeometry(),
    sneakerMidsole: createSneakerSoleGeometry(0.024, 1.0),
    sneakerOutsole: createSneakerSoleGeometry(0.008, 1.015),
    sneakerStripe: createSneakerSideStripeGeometry(),
    sneakerHeelTab: new THREE.CapsuleGeometry(0.024, 0.048, 4, 8),
    sneakerLace: new THREE.CapsuleGeometry(0.0045, 0.058, 4, 6),
    blobShadow: new THREE.CircleGeometry(0.46, 14),
  };
  return sharedCharGeos;
}

// Shared cached soft radial ground contact shadow material (headless-safe!)
let sharedCharShadowMat = null;
function getSharedCharacterShadowMaterial() {
  if (sharedCharShadowMat) return sharedCharShadowMat;
  if (typeof document === 'undefined') {
    sharedCharShadowMat = new THREE.MeshBasicMaterial({
      color: 0x06040e,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    return sharedCharShadowMat;
  }

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(6, 4, 14, 0.62)');
  g.addColorStop(0.45, 'rgba(6, 4, 14, 0.38)');
  g.addColorStop(0.78, 'rgba(6, 4, 14, 0.12)');
  g.addColorStop(1.0, 'rgba(6, 4, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  sharedCharShadowMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  return sharedCharShadowMat;
}

function hashString(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// 100% Procedural Stylized 1986 GTA Vice City Human Character Rig
// Sculpted anatomical LatheGeometry limbs, Tommy Vercetti tucked Hawaiian shirt & open V-collar,
// Lance Vance / Sonny Forelli pastel 80s linen blazer, VCPD khaki uniform & SWAT tactical armor,
// gold Cuban chain + medallion, wristwatch, sculpted pompadour hair, gold-bridge aviator shades,
// sculpted 80s high-top sneakers & detailed 3D weapons.
export class CharacterRig {
  constructor({ nickname, outfitId, isLocal = false, isHost = false, role = 'player' }) {
    this.outfit = getOutfitById(outfitId);
    this.isLocal = isLocal;
    this.nickname = nickname;
    this.isHost = isHost;
    this.role = role; // 'player' | 'police' | 'swat' | 'syndicate' | 'citizen'
    this.weaponId = 'fists';
    this.animTime = Math.random() * Math.PI * 2;
    this.attackTimer = 0;
    this.hitFlashTimer = 0;
    this.disposables = [];

    this.group = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.group.add(this.bodyPivot);

    const g = getSharedCharacterGeometries();
    const track = (item) => {
      this.disposables.push(item);
      return item;
    };

    const isSwat = role === 'swat' || (role === 'syndicate' && /swat/i.test(nickname || ''));
    const isPolice = role === 'police';
    const isSyndicate = role === 'syndicate' && !isSwat;
    const isBossWhiteSuit = isSyndicate && outfitId === 'vice-white';
    const isCrimsonSuit = outfitId === 'crimson-suit';

    // Role & iconic 1986 outfit palette resolution
    const palette = isSwat
      ? {
          jacket: '#141b29',
          shirt: '#1e293b',
          pants: '#0f172a',
          shoes: '#09090b',
          skin: '#e0ad86',
          hair: '#141115',
          accent: '#38bdf8',
        }
      : isPolice
      ? {
          jacket: '#cbb78a',
          shirt: '#b8a274',
          pants: '#3b3528',
          shoes: '#141210',
          skin: '#e8b892',
          hair: '#1f1916',
          accent: '#1c7c54',
        }
      : isBossWhiteSuit
      ? {
          jacket: '#f7f4ff',
          shirt: '#ff3b9a',
          pants: '#ece8f8',
          shoes: '#ffffff',
          skin: '#eab68c',
          hair: '#1a1518',
          accent: '#00f0ff',
        }
      : isCrimsonSuit
      ? {
          jacket: '#7f1d1d',
          shirt: '#fef08a',
          pants: '#18181b',
          shoes: '#18181b',
          skin: '#dfa67c',
          hair: '#121018',
          accent: '#ef4444',
        }
      : isSyndicate
      ? {
          jacket: '#2e1065',
          shirt: '#ff2a85',
          pants: '#0f0a1f',
          shoes: '#18181b',
          skin: '#dfa67c',
          hair: '#121018',
          accent: '#ff2a85',
        }
      : this.outfit;

    const effectiveOutfitId = isSwat
      ? 'swat'
      : isPolice
      ? 'vcpd'
      : isBossWhiteSuit
      ? 'vice-white'
      : isCrimsonSuit
      ? 'crimson-suit'
      : outfitId || this.outfit.id;

    const isHawaiian = !isPolice && !isSwat && !isSyndicate && effectiveOutfitId === 'tommy-hawaiian';
    const isViceWhite = !isPolice && !isSwat && effectiveOutfitId === 'vice-white';
    const textureStyle = isHawaiian
      ? 'hawaiian'
      : isViceWhite
      ? 'vice-white'
      : isPolice
      ? 'vcpd'
      : isSwat
      ? 'swat'
      : 'tailored';

    const wearsShades = isSwat
      ? false
      : role !== 'citizen' || hashString(nickname || effectiveOutfitId || 'vc') % 3 !== 0;

    // Shared cached CanvasTextures (do NOT track in rig.disposables since cached globally!)
    const fabricTex = getCachedOutfitTexture(effectiveOutfitId, {
      jacketHex: palette.jacket,
      shirtHex: palette.shirt,
      style: textureStyle,
    });
    const isJeans = isHawaiian || effectiveOutfitId === 'sunset-gold';
    const denimTex = getCachedDenimTexture(palette.pants, isJeans);

    const jacketMat = track(
      new THREE.MeshStandardMaterial({
        color: fabricTex ? '#ffffff' : palette.jacket,
        map: fabricTex || null,
        roughness: isHawaiian || isPolice ? 0.58 : isSwat ? 0.72 : 0.42,
        metalness: isHawaiian || isPolice ? 0.04 : isSwat ? 0.14 : 0.10,
      })
    );
    const oliveBrownMat = isPolice
      ? track(
          new THREE.MeshStandardMaterial({
            color: '#3b3528',
            roughness: 0.68,
            metalness: 0.06,
          })
        )
      : null;
    const vcpdGreenMat = isPolice
      ? track(
          new THREE.MeshStandardMaterial({
            color: '#1c7c54',
            roughness: 0.52,
            metalness: 0.1,
          })
        )
      : null;
    const swatArmorMat = isSwat
      ? track(
          new THREE.MeshStandardMaterial({
            color: '#111827',
            map: fabricTex || null,
            roughness: 0.64,
            metalness: 0.22,
          })
        )
      : null;
    const shirtMat = track(
      new THREE.MeshStandardMaterial({
        color: isViceWhite ? '#ff3b9a' : palette.shirt,
        emissive: isViceWhite ? '#ff3b9a' : palette.shirt,
        emissiveIntensity: isPolice || isSwat ? 0.02 : 0.15,
        roughness: 0.46,
      })
    );
    const pantsMat = track(
      new THREE.MeshStandardMaterial({
        color: denimTex ? '#ffffff' : palette.pants,
        map: denimTex || null,
        roughness: isJeans ? 0.76 : 0.64,
        metalness: 0.04,
      })
    );
    const sneakerBaseColor = isPolice || isSwat ? '#111827' : '#f8fafc';
    const shoesMat = track(
      new THREE.MeshStandardMaterial({ color: sneakerBaseColor, roughness: 0.34, metalness: 0.08 })
    );
    const shoeStripeMat = track(
      new THREE.MeshStandardMaterial({
        color: isPolice || isSwat ? '#1e293b' : isHawaiian ? '#00b4d8' : palette.accent || palette.shoes,
        roughness: 0.35,
      })
    );
    const soleMat = track(
      new THREE.MeshStandardMaterial({ color: isPolice || isSwat ? '#09090b' : '#eef2f6', roughness: 0.68 })
    );
    const outsoleMat = track(
      new THREE.MeshStandardMaterial({ color: isPolice || isSwat ? '#050507' : '#334155', roughness: 0.86 })
    );
    const skinMat = track(
      new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.50, metalness: 0.02 })
    );
    const earInnerMat = track(
      new THREE.MeshStandardMaterial({ color: '#c48a6a', roughness: 0.72 })
    );
    const mouthShadowMat = track(
      new THREE.MeshStandardMaterial({ color: '#9c624d', roughness: 0.74 })
    );
    const eyeWhiteMat = track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })
    );
    const eyePupilMat = track(
      new THREE.MeshStandardMaterial({ color: '#1b1410', roughness: 0.2 })
    );
    const hairMat = track(
      new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.44, metalness: 0.14 })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.94, roughness: 0.18 })
    );
    const silverMat = track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.92, roughness: 0.16 })
    );
    const pearlBtnMat = track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.22, metalness: 0.16 })
    );
    const beltMat = track(
      new THREE.MeshStandardMaterial({
        color: isHawaiian ? '#3b2314' : '#141418',
        roughness: 0.42,
        metalness: 0.22,
      })
    );
    const shadesFrameMat = track(
      new THREE.MeshStandardMaterial({
        color: isViceWhite || isHawaiian ? '#eab308' : '#e2e8f0',
        metalness: 0.96,
        roughness: 0.14,
      })
    );
    const shadesLensMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#070b18',
        metalness: 0.70,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.92,
      })
    );

    // Keep references for subtle hit-flash feedback
    this._flashMaterials = [jacketMat, pantsMat, skinMat];

    // === SCULPTED PELVIS & BELTED WAIST ===
    const pelvis = new THREE.Mesh(g.pelvis, pantsMat);
    pelvis.position.y = 0.875;
    this.bodyPivot.add(pelvis);

    const belt = new THREE.Mesh(g.belt, beltMat);
    belt.position.y = 0.965;
    this.bodyPivot.add(belt);

    const buckleMat = isHawaiian || isViceWhite || isPolice ? goldMat : silverMat;
    const buckle = new THREE.Mesh(g.buckle, buckleMat);
    buckle.position.set(0, 0.965, 0.150);
    this.bodyPivot.add(buckle);

    // Belt keepers around waist
    for (const [lx, lz, ry] of [
      [-0.145, 0.105, -0.5],
      [0.145, 0.105, 0.5],
      [-0.145, -0.105, 0.5],
      [0.145, -0.105, -0.5],
    ]) {
      const loop = new THREE.Mesh(g.beltLoop, pantsMat);
      loop.position.set(lx, 0.965, lz);
      loop.rotation.y = ry;
      this.bodyPivot.add(loop);
    }

    if (isPolice || isSwat) {
      // Tactical duty belt rounded radio pouch & molded holster
      const pouchL = new THREE.Mesh(g.swatPouch, beltMat);
      pouchL.position.set(-0.215, 0.945, 0.028);
      pouchL.rotation.y = Math.PI / 2;
      const holsterR = new THREE.Mesh(g.swatPouch, beltMat);
      holsterR.scale.set(1.05, 1.25, 1.2);
      holsterR.position.set(0.220, 0.905, 0.015);
      holsterR.rotation.y = Math.PI / 2;
      this.bodyPivot.add(pouchL, holsterR);
    }

    // === SCULPTED ATHLETIC TORSO & SHOULDER CAPS ===
    const torso = new THREE.Mesh(g.torso, jacketMat);
    torso.position.y = 0.955;
    torso.receiveShadow = true;
    this.bodyPivot.add(torso);

    const shoulderYoke = new THREE.Mesh(g.shoulderYoke, jacketMat);
    shoulderYoke.rotation.z = Math.PI / 2;
    shoulderYoke.position.set(0, 1.445, -0.004);
    this.bodyPivot.add(shoulderYoke);

    const seamMat = isPolice ? oliveBrownMat : jacketMat;
    const seamL = new THREE.Mesh(g.shoulderSeam, seamMat);
    seamL.position.set(-0.238, 1.44, -0.004);
    seamL.scale.x = -1;
    const seamR = new THREE.Mesh(g.shoulderSeam, seamMat);
    seamR.position.set(0.238, 1.44, -0.004);
    this.bodyPivot.add(seamL, seamR);

    if (isSwat) {
      // Dark tactical SWAT ballistic plate-carrier vest + chest pouches + radio mic
      const vest = new THREE.Mesh(g.swatVest, swatArmorMat);
      vest.position.set(0, 0.96, 0.004);
      this.bodyPivot.add(vest);

      for (const px of [-0.105, 0, 0.105]) {
        const mag = new THREE.Mesh(g.swatPouch, swatArmorMat);
        mag.position.set(px, 1.15, 0.188);
        this.bodyPivot.add(mag);
      }

      const chestPatch = new THREE.Mesh(g.pocketFlap, shoeStripeMat);
      chestPatch.position.set(0.085, 1.38, 0.184);
      const collar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.095, 0.022, 8, 14)),
        swatArmorMat
      );
      collar.rotation.x = Math.PI / 2 + 0.14;
      collar.position.set(0, 1.505, 0.0);
      this.bodyPivot.add(chestPatch, collar);
    } else if (isPolice) {
      // Authentic 1986 Florida / Vice City Khaki short-sleeve uniform details
      const tie = new THREE.Mesh(g.neckTie, oliveBrownMat);
      tie.position.set(0, 1.31, 0.176);
      tie.rotation.x = -0.04;
      const tieClip = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.005, 0.036, 4, 6)), goldMat);
      tieClip.rotation.z = Math.PI / 2;
      tieClip.position.set(0, 1.28, 0.186);

      const collarL = new THREE.Mesh(g.campCollarL, oliveBrownMat);
      collarL.scale.set(0.75, 0.72, 0.9);
      collarL.position.set(-0.022, 1.482, 0.134);
      collarL.rotation.set(-0.18, -0.24, 0.06);
      const collarR = new THREE.Mesh(g.campCollarR, oliveBrownMat);
      collarR.scale.set(0.75, 0.72, 0.9);
      collarR.position.set(0.022, 1.482, 0.134);
      collarR.rotation.set(-0.18, 0.24, -0.06);

      const pocketL = new THREE.Mesh(g.pocketPouch, shirtMat);
      pocketL.position.set(-0.125, 1.315, 0.174);
      const pocketR = new THREE.Mesh(g.pocketPouch, shirtMat);
      pocketR.position.set(0.125, 1.315, 0.174);

      const flapL = new THREE.Mesh(g.pocketFlap, oliveBrownMat);
      flapL.position.set(-0.125, 1.356, 0.178);
      const flapR = new THREE.Mesh(g.pocketFlap, oliveBrownMat);
      flapR.position.set(0.125, 1.356, 0.178);

      const epL = new THREE.Mesh(g.epaulette, oliveBrownMat);
      epL.rotation.z = Math.PI / 2 + 0.14;
      epL.position.set(-0.205, 1.522, 0);
      const epR = new THREE.Mesh(g.epaulette, oliveBrownMat);
      epR.rotation.z = Math.PI / 2 - 0.14;
      epR.position.set(0.205, 1.522, 0);

      // Shiny gold 6-point VCPD chest badge + nameplate
      const badge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.038, 0.014, 6)), goldMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(-0.125, 1.404, 0.188);
      const badgeCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 10)), vcpdGreenMat);
      badgeCore.rotation.x = Math.PI / 2;
      badgeCore.position.set(-0.125, 1.404, 0.189);
      const namePlate = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.008, 0.056, 4, 6)), goldMat);
      namePlate.rotation.z = Math.PI / 2;
      namePlate.position.set(0.125, 1.390, 0.182);

      this.bodyPivot.add(
        tie,
        tieClip,
        collarL,
        collarR,
        pocketL,
        pocketR,
        flapL,
        flapR,
        epL,
        epR,
        badge,
        badgeCore,
        namePlate
      );
    } else if (isHawaiian) {
      // Iconic 1986 Tommy Vercetti Hawaiian shirt: crisp tucked waistband + open V-neck collar + tanned chest + thin gold chain + white buttons
      const chestV = new THREE.Mesh(track(new THREE.ConeGeometry(0.104, 0.245, 14)), skinMat);
      chestV.rotation.x = Math.PI;
      chestV.scale.set(1.0, 1.0, 0.44);
      chestV.position.set(0, 1.405, 0.156);

      // Sculpted open camp-collar wings framing the V-neck
      const cL = new THREE.Mesh(g.campCollarL, jacketMat);
      cL.position.set(-0.026, 1.472, 0.150);
      cL.rotation.set(-0.16, -0.22, 0.08);
      const cR = new THREE.Mesh(g.campCollarR, jacketMat);
      cR.position.set(0.026, 1.472, 0.150);
      cR.rotation.set(-0.16, 0.22, -0.08);

      const backCollar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.098, 0.023, 8, 16, Math.PI * 1.16)),
        jacketMat
      );
      backCollar.rotation.set(Math.PI / 2 + 0.18, 0, Math.PI * 0.92);
      backCollar.position.set(0, 1.515, -0.005);

      // Vertical button placket & crisp white pearlescent buttons down to tucked waistband
      const placket = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.015, 0.30, 4, 8)), jacketMat);
      placket.scale.set(1.0, 1.0, 0.55);
      placket.position.set(0, 1.135, 0.172);
      const btnGeo = track(new THREE.CylinderGeometry(0.0095, 0.0095, 0.007, 10));
      btnGeo.rotateX(Math.PI / 2);
      for (const by of [1.26, 1.18, 1.10, 1.02]) {
        const btn = new THREE.Mesh(btnGeo, pearlBtnMat);
        btn.position.set(0, by, 0.183);
        this.bodyPivot.add(btn);
      }

      // Thin gleaming 1986 gold chain across tanned chest
      const chain = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.086, 0.0075, 8, 20, Math.PI * 1.12)),
        goldMat
      );
      chain.rotation.z = Math.PI * 0.94;
      chain.position.set(0, 1.474, 0.162);

      const pendantRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.011, 0.0032, 6, 12)), goldMat);
      pendantRing.position.set(0, 1.390, 0.175);
      const pendant = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.015, 0)), goldMat);
      pendant.scale.set(0.9, 1.2, 0.42);
      pendant.position.set(0, 1.374, 0.176);

      this.bodyPivot.add(chestV, cL, cR, backCollar, placket, chain, pendantRing, pendant);
    } else {
      // Tailored 1980s Miami Vice Blazer (Lance Vance / Sonny Forelli white/lavender suit or Syndicate mob suit)
      const blazerHem = new THREE.Mesh(g.blazerHem, jacketMat);
      blazerHem.position.y = 0.86;

      const innerShirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.075, 0.46, 12)), shirtMat);
      innerShirt.scale.set(1.12, 1, 0.48);
      innerShirt.position.set(0, 1.22, 0.136);

      const chestSkin = new THREE.Mesh(track(new THREE.ConeGeometry(0.074, 0.135, 10)), skinMat);
      chestSkin.rotation.x = Math.PI;
      chestSkin.scale.set(1.0, 1.0, 0.45);
      chestSkin.position.set(0, 1.455, 0.150);

      // Sculpted notched 80s blazer lapels (zero BoxGeometry slabs!)
      const lapelL = new THREE.Mesh(g.blazerLapelL, jacketMat);
      lapelL.position.set(-0.042, 1.315, 0.168);
      lapelL.rotation.set(-0.08, -0.20, 0.06);
      const lapelR = new THREE.Mesh(g.blazerLapelR, jacketMat);
      lapelR.position.set(0.042, 1.315, 0.168);
      lapelR.rotation.set(-0.08, 0.20, -0.06);

      const backCollar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.095, 0.022, 8, 14, Math.PI * 1.1)),
        jacketMat
      );
      backCollar.rotation.set(Math.PI / 2 + 0.16, 0, Math.PI * 0.95);
      backCollar.position.set(0, 1.51, -0.005);

      const pocketSq = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.010, 0.042, 4, 6)), shirtMat);
      pocketSq.rotation.z = Math.PI / 2 + 0.08;
      pocketSq.position.set(-0.140, 1.35, 0.178);

      const chain = new THREE.Mesh(track(new THREE.TorusGeometry(0.082, 0.0085, 8, 18, Math.PI)), goldMat);
      chain.rotation.z = Math.PI;
      chain.position.set(0, 1.474, 0.158);

      this.bodyPivot.add(blazerHem, innerShirt, chestSkin, lapelL, lapelR, backCollar, pocketSq, chain);
    }

    // === NECK & SCULPTED 1986 HERO HEAD ===
    const neck = new THREE.Mesh(g.neck, skinMat);
    neck.position.set(0, 1.555, 0.005);
    this.bodyPivot.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.715, 0.01);
    this.bodyPivot.add(this.headGroup);

    const cranium = new THREE.Mesh(g.cranium, skinMat);
    cranium.scale.set(0.91, 1.0, 1.03);
    cranium.position.set(0, 0.032, -0.008);

    const jaw = new THREE.Mesh(g.jaw, skinMat);
    jaw.position.set(0, 0.0, 0.012);
    this.headGroup.add(cranium, jaw);

    const nose = new THREE.Mesh(g.nose, skinMat);
    nose.position.set(0, -0.004, 0.125);
    this.headGroup.add(nose);

    const browL = new THREE.Mesh(g.brow, hairMat);
    browL.rotation.z = Math.PI / 2 - 0.10;
    browL.position.set(-0.048, 0.052, 0.127);
    const browR = new THREE.Mesh(g.brow, hairMat);
    browR.rotation.z = Math.PI / 2 + 0.10;
    browR.position.set(0.048, 0.052, 0.127);

    const eyeWL = new THREE.Mesh(g.eyeWhite, eyeWhiteMat);
    eyeWL.scale.set(1.15, 0.72, 0.65);
    eyeWL.position.set(-0.047, 0.022, 0.123);
    const eyeWR = eyeWL.clone();
    eyeWR.position.x = 0.047;

    const pupilL = new THREE.Mesh(g.eyePupil, eyePupilMat);
    pupilL.scale.set(1.0, 1.0, 0.6);
    pupilL.position.set(-0.047, 0.022, 0.131);
    const pupilR = pupilL.clone();
    pupilR.position.x = 0.047;

    const mouthShadow = new THREE.Mesh(g.mouth, mouthShadowMat);
    mouthShadow.rotation.z = Math.PI / 2;
    mouthShadow.position.set(0, -0.068, 0.122);
    this.headGroup.add(browL, browR, eyeWL, eyeWR, pupilL, pupilR, mouthShadow);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(g.ear, skinMat);
      ear.scale.set(0.42, 1.18, 0.84);
      ear.position.set(side * 0.132, -0.004, -0.006);
      const earIn = new THREE.Mesh(g.earInner, earInnerMat);
      earIn.scale.set(0.35, 1.0, 0.75);
      earIn.position.set(side * 0.137, -0.006, 0.002);
      this.headGroup.add(ear, earIn);
    }

    // Headgear / Voluminous Swept-Back 1980s Pompadour Hair
    if (isSwat) {
      const helmet = new THREE.Mesh(g.swatHelmet, swatArmorMat);
      helmet.position.set(0, 0.015, -0.006);
      const goggles = new THREE.Mesh(g.swatGoggles, shadesLensMat);
      goggles.position.set(0, 0.028, 0.132);
      const goggleStrap = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.146, 0.014, 6, 18)),
        beltMat
      );
      goggleStrap.rotation.x = Math.PI / 2;
      goggleStrap.position.set(0, 0.032, -0.005);
      this.headGroup.add(helmet, goggles, goggleStrap);
    } else if (isPolice) {
      const sideHair = new THREE.Mesh(track(new THREE.CylinderGeometry(0.134, 0.124, 0.088, 14)), hairMat);
      sideHair.scale.set(0.95, 1, 1.0);
      sideHair.position.set(0, 0.052, -0.024);

      const capBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.138, 0.066, 16)), oliveBrownMat);
      capBand.position.set(0, 0.112, -0.005);
      const capCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.172, 0.144, 0.074, 16)), jacketMat);
      capCrown.scale.set(1.0, 1.0, 1.06);
      capCrown.position.set(0, 0.173, -0.012);
      const capBrim = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.145, 0.156, 0.016, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84)),
        beltMat
      );
      capBrim.position.set(0, 0.09, 0.056);
      capBrim.rotation.x = 0.16;
      const capCord = new THREE.Mesh(track(new THREE.TorusGeometry(0.14, 0.007, 6, 16, Math.PI)), goldMat);
      capCord.rotation.x = Math.PI / 2;
      capCord.position.set(0, 0.095, 0.01);
      const capBadge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 6)), goldMat);
      capBadge.rotation.x = Math.PI / 2;
      capBadge.position.set(0, 0.146, 0.151);

      this.headGroup.add(sideHair, capBand, capCrown, capBrim, capCord, capBadge);
    } else {
      // Multi-layered swept-back voluminous 1980s dark pompadour hair (shell + sculpted crest + 6 feathered wave locks + tapered sideburns)
      const hairShell = new THREE.Mesh(g.hairShell, hairMat);
      hairShell.position.set(0, 0.018, -0.006);

      const pompadourCrest = new THREE.Mesh(g.pompadourCrest, hairMat);
      pompadourCrest.position.set(0, 0.018, -0.004);

      const lockFront = new THREE.Mesh(g.hairLockFront, hairMat);
      const lockPart = new THREE.Mesh(g.hairLockPart, hairMat);
      const lockTempleR = new THREE.Mesh(g.hairLockTempleR, hairMat);
      const lockCrownWave = new THREE.Mesh(g.hairLockCrownWave, hairMat);
      const lockBackFlow = new THREE.Mesh(g.hairLockBackFlow, hairMat);
      const lockNape = new THREE.Mesh(g.hairLockNape, hairMat);

      const sbL = new THREE.Mesh(g.sideburn, hairMat);
      sbL.position.set(-0.123, 0.010, 0.020);
      sbL.rotation.z = 0.08;
      const sbR = new THREE.Mesh(g.sideburn, hairMat);
      sbR.position.set(0.123, 0.010, 0.020);
      sbR.rotation.z = -0.08;

      this.headGroup.add(
        hairShell,
        pompadourCrest,
        lockFront,
        lockPart,
        lockTempleR,
        lockCrownWave,
        lockBackFlow,
        lockNape,
        sbL,
        sbR
      );
    }

    // Sleek Dark 1986 Teardrop Aviator Sunglasses with Subtle Gold Bridge
    if (wearsShades) {
      const lensL = new THREE.Mesh(g.aviatorLensL, shadesLensMat);
      lensL.position.set(-0.052, 0.016, 0.140);
      lensL.rotation.y = -0.15;
      const lensR = new THREE.Mesh(g.aviatorLensR, shadesLensMat);
      lensR.position.set(0.052, 0.016, 0.140);
      lensR.rotation.y = 0.15;

      const browBar = new THREE.Mesh(g.browBar, shadesFrameMat);
      browBar.rotation.z = Math.PI / 2;
      browBar.position.set(0, 0.044, 0.143);
      const noseBridgeBar = new THREE.Mesh(g.noseBridgeBar, shadesFrameMat);
      noseBridgeBar.position.set(0, 0.022, 0.146);

      const templeL = new THREE.Mesh(g.templeArm, shadesFrameMat);
      templeL.rotation.x = Math.PI / 2;
      templeL.position.set(-0.114, 0.032, 0.068);
      const templeR = new THREE.Mesh(g.templeArm, shadesFrameMat);
      templeR.rotation.x = Math.PI / 2;
      templeR.position.set(0.114, 0.032, 0.068);

      this.headGroup.add(lensL, lensR, browBar, noseBridgeBar, templeL, templeR);
    }

    // === ANATOMICAL LATHEGEOMETRY ARTICULATED ARMS ===
    const buildArm = (xOffset, isLeft) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 1.435, 0);
      shoulder.rotation.z = isLeft ? -0.11 : 0.11;

      const deltoidCap = new THREE.Mesh(g.deltoidCap, jacketMat);
      deltoidCap.scale.set(0.96, 0.92, 1.0);
      shoulder.add(deltoidCap);

      const upper = new THREE.Mesh(g.upperArm, jacketMat);

      const cuff = new THREE.Mesh(g.rolledCuff, jacketMat);
      cuff.position.y = -0.228;
      shoulder.add(cuff);
      if (isPolice && vcpdGreenMat) {
        const patch = new THREE.Mesh(g.pocketFlap, vcpdGreenMat);
        patch.rotation.y = Math.PI / 2;
        patch.scale.set(0.62, 2.1, 0.55);
        patch.position.set(isLeft ? -0.066 : 0.066, -0.075, 0);
        shoulder.add(patch);
      }

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);

      const forearmMat = isSwat ? swatArmorMat : skinMat;
      const elbowCap = new THREE.Mesh(g.elbowJoint, forearmMat);
      const forearm = new THREE.Mesh(g.forearm, forearmMat);
      elbow.add(elbowCap, forearm);

      // Gleaming Gold 1986 Wristwatch on left wrist
      if (isLeft && !isSwat) {
        const watchBand = new THREE.Mesh(g.watchBand, goldMat);
        watchBand.position.y = -0.214;
        const watchBezel = new THREE.Mesh(g.watchBezel, goldMat);
        watchBezel.rotation.z = Math.PI / 2;
        watchBezel.position.set(-0.039, -0.214, 0.008);
        const watchFace = new THREE.Mesh(g.watchFace, shadesLensMat);
        watchFace.rotation.z = Math.PI / 2;
        watchFace.position.set(-0.042, -0.214, 0.008);
        elbow.add(watchBand, watchBezel, watchFace);
      }

      // Sculpted Articulated Hand
      const hand = new THREE.Group();
      hand.position.set(0, -0.265, 0);

      const handMat = isSwat ? beltMat : skinMat;
      const palm = new THREE.Mesh(g.palm, handMat);
      palm.position.y = -0.022;
      const fingers = new THREE.Mesh(g.fingers, handMat);
      fingers.rotation.z = Math.PI / 2;
      fingers.position.set(0, -0.062, 0.012);
      const thumb = new THREE.Mesh(g.thumb, handMat);
      thumb.position.set(isLeft ? 0.028 : -0.028, -0.026, 0.030);
      thumb.rotation.set(0.55, 0, isLeft ? -0.18 : 0.18);
      hand.add(palm, fingers, thumb);

      elbow.add(hand);
      shoulder.add(upper, elbow);
      shoulder.userData.elbow = elbow;
      shoulder.userData.hand = hand;
      return shoulder;
    };

    this.leftArm = buildArm(-0.264, true);
    this.rightArm = buildArm(0.264, false);
    this.bodyPivot.add(this.leftArm, this.rightArm);

    // === DETAILED 3D WEAPONS IN RIGHT HAND ===
    const gunMetal = track(
      new THREE.MeshStandardMaterial({ color: '#1b1d2b', metalness: 0.86, roughness: 0.22 })
    );
    const gunChrome = track(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.94, roughness: 0.16 })
    );
    const gunGripMat = track(
      new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.72, metalness: 0.1 })
    );
    const gunNeon = track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.6,
      })
    );

    const rightHand = this.rightArm.userData.hand;

    // Vice 9mm Pistol (Slot 2)
    this.pistolMesh = new THREE.Group();
    this.pistolMesh.position.set(0, -0.035, 0.015);
    const pSlide = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.25, 0.052)), gunMetal);
    pSlide.position.set(0, -0.1, 0.032);
    const pFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.22, 0.032)), gunChrome);
    pFrame.position.set(0, -0.088, 0.0);
    const pBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.013, 0.06, 8)), gunChrome);
    pBarrel.position.set(0, -0.24, 0.032);
    const pSight = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.018, 0.016)), gunChrome);
    pSight.position.set(0, -0.21, 0.062);
    const pGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.062, 0.125)), gunGripMat);
    pGrip.position.set(0, 0.005, -0.045);
    pGrip.rotation.x = 0.22;
    this.pistolMesh.add(pSlide, pFrame, pBarrel, pSight, pGrip);
    this.pistolMesh.visible = false;
    rightHand.add(this.pistolMesh);

    // Neon SMG — 1986 Mac-10 / Uzi style (Slot 3)
    this.smgMesh = new THREE.Group();
    this.smgMesh.position.set(0, -0.04, 0.02);
    const sReceiver = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.34, 0.095)), gunMetal);
    sReceiver.position.set(0, -0.12, 0.036);
    const sBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10)), gunChrome);
    sBarrel.position.set(0, -0.35, 0.038);
    const sMag = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.058, 0.22)), gunMetal);
    sMag.position.set(0, -0.08, -0.095);
    const sStock = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.1, 0.018)), gunChrome);
    sStock.position.set(0, 0.06, 0.07);
    const sNeonRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.074, 0.24, 0.02)), gunNeon);
    sNeonRail.position.set(0, -0.13, 0.086);
    this.smgMesh.add(sReceiver, sBarrel, sMag, sStock, sNeonRail);
    this.smgMesh.visible = false;
    rightHand.add(this.smgMesh);

    // Chrome Pump-Action Shotgun (Slot 4)
    const shotgunChromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#eef4fc', metalness: 0.98, roughness: 0.10, envMapIntensity: 1.75 })
    );
    const shotgunWoodMat = track(
      new THREE.MeshStandardMaterial({ color: '#4c2612', roughness: 0.62, metalness: 0.06 })
    );
    const boreDarkMat = track(
      new THREE.MeshStandardMaterial({ color: '#09090d', roughness: 0.92, metalness: 0.1 })
    );
    this.shotgunMesh = new THREE.Group();
    this.shotgunMesh.position.set(0, -0.04, 0.018);

    const sgReceiver = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.24, 0.078)), shotgunChromeMat);
    sgReceiver.position.set(0, -0.10, 0.042);
    const sgPort = new THREE.Mesh(track(new THREE.BoxGeometry(0.010, 0.095, 0.028)), gunMetal);
    sgPort.position.set(0.025, -0.11, 0.056);
    const sgTriggerGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.075, 0.042)), gunMetal);
    sgTriggerGuard.position.set(0, -0.02, -0.008);

    const sgBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.017, 0.018, 0.56, 12)), shotgunChromeMat);
    sgBarrel.position.set(0, -0.48, 0.064);
    const sgMuzzleBore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 10)), boreDarkMat);
    sgMuzzleBore.position.set(0, -0.758, 0.064);
    const sgFrontSight = new THREE.Mesh(track(new THREE.SphereGeometry(0.009, 8, 6)), goldMat);
    sgFrontSight.position.set(0, -0.74, 0.084);

    const sgMagTube = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 10)), shotgunChromeMat);
    sgMagTube.position.set(0, -0.42, 0.028);
    const sgMagCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.032, 10)), gunMetal);
    sgMagCap.position.set(0, -0.645, 0.028);
    const sgClamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.026, 0.054)), gunMetal);
    sgClamp.position.set(0, -0.61, 0.046);

    const sgPump = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.21, 12)), shotgunWoodMat);
    sgPump.position.set(0, -0.38, 0.028);
    const sgRibGeo = track(new THREE.TorusGeometry(0.0245, 0.0032, 6, 12));
    sgRibGeo.rotateX(Math.PI / 2);
    for (const ry of [-0.44, -0.40, -0.36, -0.32]) {
      const rib = new THREE.Mesh(sgRibGeo, gunGripMat);
      rib.position.set(0, ry, 0.028);
      this.shotgunMesh.add(rib);
    }

    const sgWrist = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.13, 0.054)), shotgunWoodMat);
    sgWrist.position.set(0, 0.065, 0.004);
    sgWrist.rotation.x = 0.28;
    const sgStock = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.24, 0.095)), shotgunWoodMat);
    sgStock.position.set(0, 0.21, -0.034);
    sgStock.rotation.x = 0.14;
    const sgButtPad = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.024, 0.102)), gunMetal);
    sgButtPad.position.set(0, 0.33, -0.052);
    sgButtPad.rotation.x = 0.14;

    this.shotgunMesh.add(
      sgReceiver,
      sgPort,
      sgTriggerGuard,
      sgBarrel,
      sgMuzzleBore,
      sgFrontSight,
      sgMagTube,
      sgMagCap,
      sgClamp,
      sgPump,
      sgWrist,
      sgStock,
      sgButtPad
    );
    this.shotgunMesh.visible = false;
    rightHand.add(this.shotgunMesh);

    // Shoulder-Mounted RPG-7 Rocket Launcher (Slot 5)
    const rpgTubeMat = track(
      new THREE.MeshStandardMaterial({ color: '#495637', roughness: 0.46, metalness: 0.48 })
    );
    const rpgWoodMat = track(
      new THREE.MeshStandardMaterial({ color: '#6b3b1f', roughness: 0.58, metalness: 0.08 })
    );
    const rpgWarheadMat = track(
      new THREE.MeshStandardMaterial({ color: '#2b3d24', roughness: 0.42, metalness: 0.34 })
    );
    this.rpgMesh = new THREE.Group();
    this.rpgMesh.position.set(0.015, -0.02, 0.0);

    const tubeZ = 0.135;
    const rpgTube = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.96, 14)), rpgTubeMat);
    rpgTube.position.set(0, 0.04, tubeZ);
    const rpgMuzzleRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 14)), gunMetal);
    rpgMuzzleRing.position.set(0, -0.43, tubeZ);

    const exhaustPts = [
      new THREE.Vector2(0.036, 0.50),
      new THREE.Vector2(0.044, 0.54),
      new THREE.Vector2(0.033, 0.58),
      new THREE.Vector2(0.056, 0.65),
      new THREE.Vector2(0.072, 0.72),
      new THREE.Vector2(0.065, 0.728),
    ];
    const rpgExhaust = new THREE.Mesh(track(new THREE.LatheGeometry(exhaustPts, 16)), rpgTubeMat);
    rpgExhaust.position.set(0, 0, tubeZ);
    const rpgExhaustBore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 12)), boreDarkMat);
    rpgExhaustBore.position.set(0, 0.715, tubeZ);

    const rpgHeatShield = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 14)), rpgWoodMat);
    rpgHeatShield.position.set(0, 0.16, tubeZ);
    const clampGeo = track(new THREE.CylinderGeometry(0.047, 0.047, 0.024, 14));
    const clampF = new THREE.Mesh(clampGeo, gunMetal);
    clampF.position.set(0, 0.01, tubeZ);
    const clampR = new THREE.Mesh(clampGeo, gunMetal);
    clampR.position.set(0, 0.31, tubeZ);

    const rpgFrontGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.055, 0.135)), rpgWoodMat);
    rpgFrontGrip.position.set(0, -0.04, 0.052);
    rpgFrontGrip.rotation.x = 0.20;
    const rpgTriggerBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.12, 0.042)), gunMetal);
    rpgTriggerBox.position.set(0, -0.05, 0.098);
    const rpgRearGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.05, 0.12)), rpgWoodMat);
    rpgRearGrip.position.set(0, 0.22, 0.055);
    rpgRearGrip.rotation.x = -0.14;

    const rpgFrontSight = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.014, 0.072)), gunMetal);
    rpgFrontSight.position.set(0, -0.37, tubeZ + 0.055);
    const rpgRearSight = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.014, 0.062)), gunMetal);
    rpgRearSight.position.set(0, 0.04, tubeZ + 0.052);

    const warheadPts = [
      new THREE.Vector2(0.002, -0.82),
      new THREE.Vector2(0.017, -0.78),
      new THREE.Vector2(0.023, -0.73),
      new THREE.Vector2(0.064, -0.63),
      new THREE.Vector2(0.066, -0.58),
      new THREE.Vector2(0.042, -0.51),
      new THREE.Vector2(0.026, -0.44),
      new THREE.Vector2(0.026, -0.40),
    ];
    const rpgWarhead = new THREE.Mesh(track(new THREE.LatheGeometry(warheadPts, 16)), rpgWarheadMat);
    rpgWarhead.position.set(0, 0, tubeZ);
    const rpgFuzeTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.017, 0.048, 12)), gunChrome);
    rpgFuzeTip.rotation.x = Math.PI;
    rpgFuzeTip.position.set(0, -0.805, tubeZ);
    const rpgWarheadBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0665, 0.0665, 0.026, 16)), goldMat);
    rpgWarheadBand.position.set(0, -0.605, tubeZ);

    this.rpgMesh.add(
      rpgTube,
      rpgMuzzleRing,
      rpgExhaust,
      rpgExhaustBore,
      rpgHeatShield,
      clampF,
      clampR,
      rpgFrontGrip,
      rpgTriggerBox,
      rpgRearGrip,
      rpgFrontSight,
      rpgRearSight,
      rpgWarhead,
      rpgFuzeTip,
      rpgWarheadBand
    );
    this.rpgMesh.visible = false;
    rightHand.add(this.rpgMesh);

    // Precision 1986 PSG-1 Sniper Rifle with 6x Neon Tactical Scope (Slot 6)
    this.sniperMesh = new THREE.Group();
    this.sniperMesh.position.set(0, -0.04, 0.018);

    const snReceiver = new THREE.Mesh(track(new THREE.BoxGeometry(0.050, 0.30, 0.082)), gunMetal);
    snReceiver.position.set(0, -0.10, 0.048);
    const snBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.016, 0.74, 12)), gunMetal);
    snBarrel.position.set(0, -0.58, 0.068);
    const snHandguard = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.28, 0.056)), gunMetal);
    snHandguard.position.set(0, -0.34, 0.056);
    const snMuzzleBrake = new THREE.Mesh(track(new THREE.CylinderGeometry(0.019, 0.017, 0.068, 10)), gunChrome);
    snMuzzleBrake.position.set(0, -0.955, 0.068);
    const snScopeMountF = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.024, 0.045)), gunMetal);
    snScopeMountF.position.set(0, -0.22, 0.104);
    const snScopeMountR = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.024, 0.045)), gunMetal);
    snScopeMountR.position.set(0, -0.04, 0.104);
    const snScopeTube = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.021, 0.30, 12)), gunMetal);
    snScopeTube.position.set(0, -0.13, 0.132);
    const snScopeFrontLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.024, 0.045, 12)), gunMetal);
    snScopeFrontLens.position.set(0, -0.285, 0.132);
    const snOpticGlint = new THREE.Mesh(track(new THREE.CylinderGeometry(0.020, 0.020, 0.010, 12)), gunNeon);
    snOpticGlint.position.set(0, -0.308, 0.132);
    const snMag = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.068, 0.14)), gunMetal);
    snMag.position.set(0, -0.15, -0.048);
    snMag.rotation.x = -0.10;
    const snGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.056, 0.125)), gunGripMat);
    snGrip.position.set(0, 0.02, -0.024);
    snGrip.rotation.x = 0.24;
    const snStock = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.28, 0.095)), gunMetal);
    snStock.position.set(0, 0.19, 0.018);
    const snCheekRest = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.14, 0.034)), gunGripMat);
    snCheekRest.position.set(0, 0.17, 0.072);
    const snButtPad = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.026, 0.108)), gunGripMat);
    snButtPad.position.set(0, 0.335, 0.014);

    this.sniperMesh.add(
      snReceiver,
      snBarrel,
      snHandguard,
      snMuzzleBrake,
      snScopeMountF,
      snScopeMountR,
      snScopeTube,
      snScopeFrontLens,
      snOpticGlint,
      snMag,
      snGrip,
      snStock,
      snCheekRest,
      snButtPad
    );
    this.sniperMesh.visible = false;
    rightHand.add(this.sniperMesh);

    this.weaponMeshes = {
      pistol: this.pistolMesh,
      smg: this.smgMesh,
      shotgun: this.shotgunMesh,
      rpg: this.rpgMesh,
      sniper: this.sniperMesh,
    };

    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, -0.44, 0.055);
    rightHand.add(this.muzzleAnchor);

    // === ANATOMICAL LATHEGEOMETRY LEGS & SCULPTED 1980s HIGH-TOP SNEAKERS ===
    const buildLeg = (xOffset) => {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0.84, 0);

      const thigh = new THREE.Mesh(g.thigh, pantsMat);

      const knee = new THREE.Group();
      knee.position.set(0, -0.375, 0);

      const kneeCap = new THREE.Mesh(g.kneeJoint, pantsMat);
      const calf = new THREE.Mesh(g.calf, pantsMat);

      const hemCuff = new THREE.Mesh(g.pantHemCuff, pantsMat);
      hemCuff.position.y = -0.332;

      if (isSwat) {
        const pad = new THREE.Mesh(g.kneePad, swatArmorMat);
        pad.position.set(0, 0.0, 0.068);
        knee.add(pad);
      }

      // Sculpted 1980s White Leather High-Top Sneaker (outsole bottom sits cleanly at world y = 0.00)
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0, -0.435, 0.032);

      const midsole = new THREE.Mesh(g.sneakerMidsole, soleMat);
      midsole.position.set(0, 0.002, 0.012);

      const outsole = new THREE.Mesh(g.sneakerOutsole, outsoleMat);
      outsole.position.set(0, -0.022, 0.012);

      const upper = new THREE.Mesh(g.sneakerUpper, shoesMat);
      upper.position.set(0, 0.002, 0.0);

      const sideStripe = new THREE.Mesh(g.sneakerStripe, shoeStripeMat);
      sideStripe.position.set(0, 0.044, 0.008);

      const heelTab = new THREE.Mesh(g.sneakerHeelTab, shoeStripeMat);
      heelTab.rotation.z = Math.PI / 2;
      heelTab.position.set(0, 0.106, -0.108);

      const lace1 = new THREE.Mesh(g.sneakerLace, soleMat);
      lace1.rotation.z = Math.PI / 2;
      lace1.position.set(0, 0.074, 0.070);
      const lace2 = new THREE.Mesh(g.sneakerLace, soleMat);
      lace2.rotation.z = Math.PI / 2;
      lace2.position.set(0, 0.094, 0.044);
      const lace3 = new THREE.Mesh(g.sneakerLace, soleMat);
      lace3.rotation.z = Math.PI / 2;
      lace3.position.set(0, 0.114, 0.022);

      shoeGroup.add(midsole, outsole, upper, sideStripe, heelTab, lace1, lace2, lace3);
      knee.add(kneeCap, calf, hemCuff, shoeGroup);
      hip.add(thigh, knee);
      hip.userData.knee = knee;
      return hip;
    };

    this.leftLeg = buildLeg(-0.120);
    this.rightLeg = buildLeg(0.120);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Soft radial dark ground contact shadow disc (kept as CircleGeometry)
    const blobShadow = new THREE.Mesh(g.blobShadow, getSharedCharacterShadowMaterial());
    blobShadow.rotation.x = -Math.PI / 2;
    blobShadow.position.y = 0.025;
    this.group.add(blobShadow);

    this.nameTag = null;
    if (!isLocal && role !== 'citizen') {
      this._attachNameTag(nickname, isHost, palette.accent);
    }
  }

  _attachNameTag(nickname, isHost, accent = this.outfit.accent) {
    if (this.nameTag) {
      this.group.remove(this.nameTag.sprite);
      this.nameTag.texture.dispose();
      this.nameTag.material.dispose();
      this.nameTag = null;
    }
    const created = createNameTagSprite(nickname, isHost, accent);
    if (created) {
      this.nameTag = created;
      this.group.add(this.nameTag.sprite);
    }
  }

  setHost(isHost) {
    if (this.isLocal || this.role !== 'player' || this.isHost === isHost) return;
    this.isHost = isHost;
    this._attachNameTag(this.nickname, isHost);
  }

  setWeapon(weaponId) {
    const nextId = weaponId || 'fists';
    if (this.weaponId === nextId) return;
    this.weaponId = nextId;
    for (const [id, mesh] of Object.entries(this.weaponMeshes)) {
      mesh.visible = id === nextId;
    }
    if (nextId === 'pistol') {
      this.muzzleAnchor.position.set(0, -0.30, 0.045);
    } else if (nextId === 'shotgun') {
      this.muzzleAnchor.position.set(0, -0.78, 0.065);
    } else if (nextId === 'rpg') {
      this.muzzleAnchor.position.set(0.015, -0.84, 0.135);
    } else if (nextId === 'sniper') {
      this.muzzleAnchor.position.set(0, -0.98, 0.068);
    } else {
      this.muzzleAnchor.position.set(0, -0.44, 0.055);
    }
  }

  setHitFlash(intensity = 0) {
    const val = THREE.MathUtils.clamp(Number(intensity) || 0, 0, 1);
    this.hitFlashTimer = val > 0 ? 0.16 : 0;
    for (const mat of this._flashMaterials) {
      if (val > 0) {
        mat.emissive.set('#ff3b5c');
        mat.emissiveIntensity = val * 0.55;
      } else {
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      }
    }
  }

  setPose(animState, dt = 0.016) {
    this.updateAnimation(animState, dt);
  }

  triggerAttack() {
    this.attackTimer = 0.22;
  }

  getMuzzleWorldPosition(targetVec = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.muzzleAnchor.getWorldPosition(targetVec);
  }

  updateAnimation(animState, dt, speed = 0) {
    const safeDt = Math.min(0.1, Math.max(0, dt || 0));
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - safeDt);
    }
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - safeDt);
      const ratio = this.hitFlashTimer / 0.16;
      for (const mat of this._flashMaterials) {
        mat.emissiveIntensity = ratio * 0.55;
        if (this.hitFlashTimer === 0) mat.emissive.set('#000000');
      }
    }

    const isShotgun = this.weaponId === 'shotgun';
    const isRpg = this.weaponId === 'rpg';
    const isSniper = this.weaponId === 'sniper';
    const isTwoHanded = isShotgun || isRpg || isSniper;
    const holdingGun = this.weaponId === 'pistol' || this.weaponId === 'smg' || isTwoHanded;
    const leftElbow = this.leftArm.userData.elbow;
    const rightElbow = this.rightArm.userData.elbow;
    const leftKnee = this.leftLeg.userData.knee;
    const rightKnee = this.rightLeg.userData.knee;

    // Frame-rate-independent exponential smoothing
    const kLerp = 1 - Math.exp(-13 * safeDt);
    const kSlow = 1 - Math.exp(-7.5 * safeDt);

    // Weapon-specific crisp aiming targets
    const aimRightX = isRpg ? -1.52 : isShotgun ? -1.32 : -1.39;
    const aimRightY = isRpg ? 0.06 : isShotgun ? 0.16 : 0.02;
    const aimRightZ = isRpg ? 0.06 : 0.08;
    const aimRightElbowX = isRpg ? -0.22 : isShotgun ? -0.26 : -0.18;

    const aimLeftX = isRpg ? -1.28 : -1.08;
    const aimLeftY = isRpg ? -0.52 : -0.56;
    const aimLeftZ = isRpg ? 0.14 : 0.12;
    const aimLeftElbowX = isRpg ? -0.42 : -0.48;

    if (animState === 'swim') {
      // Smooth 3D freestyle crawl stroke: prone float, rhythmic body roll, alternating reach & pull, flutter kick
      const swimRate = speed > 0.4 ? Math.min(9.5, 4.8 + speed * 0.65) : 5.0;
      this.animTime += safeDt * swimRate;

      const strokeL = Math.sin(this.animTime);
      const strokeR = -strokeL;
      const recoveryL = Math.cos(this.animTime);
      const recoveryR = -recoveryL;
      const kick = Math.sin(this.animTime * 2.4) * 0.34;
      const bodyRoll = Math.cos(this.animTime) * 0.22;

      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, Math.PI * 0.43, kSlow);
      this.bodyPivot.position.y = THREE.MathUtils.lerp(
        this.bodyPivot.position.y,
        -0.22 + Math.sin(this.animTime * 2) * 0.032,
        kSlow
      );
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.y,
        Math.sin(this.animTime) * 0.14,
        kLerp
      );
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, bodyRoll, kLerp);

      // Keep head cleanly lifted above water with subtle breathing glance
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, -0.70, kSlow);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        -this.bodyPivot.rotation.y * 0.55,
        kLerp
      );

      // Freestyle high-elbow arm crawl stroke
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -2.18 + strokeL * 0.94, kLerp);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, 0.20 * recoveryL, kLerp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        -0.30 - Math.max(0, recoveryL) * 0.46,
        kLerp
      );
      if (leftElbow) {
        leftElbow.rotation.x = THREE.MathUtils.lerp(
          leftElbow.rotation.x,
          -0.28 - Math.max(0, -recoveryL) * 0.72,
          kLerp
        );
      }

      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.18 + strokeR * 0.94, kLerp);
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, -0.20 * recoveryR, kLerp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        0.30 + Math.max(0, recoveryR) * 0.46,
        kLerp
      );
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(
          rightElbow.rotation.x,
          -0.28 - Math.max(0, -recoveryR) * 0.72,
          kLerp
        );
      }

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.12 + kick, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0.12 - kick, kLerp);
      if (leftKnee) {
        leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.22 + Math.max(0, -kick) * 0.44, kLerp);
      }
      if (rightKnee) {
        rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.22 + Math.max(0, kick) * 0.44, kLerp);
      }
    } else if (animState === 'attack') {
      // Crisp alternating right-hook / left-jab brawl OR crisp firearm aiming stance
      this.animTime += safeDt * 11.5;
      const punchWave = Math.sin(this.animTime);
      const rightHook = Math.max(0, punchWave);
      const leftJab = Math.max(0, -punchWave);

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -0.22, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0.24, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.26, kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.32, kLerp);

      if (holdingGun) {
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, aimRightX - rightHook * 0.16, kLerp);
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, aimRightY, kLerp);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, aimRightZ, kLerp);
        if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, aimRightElbowX, kLerp);

        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, isTwoHanded ? aimLeftX : -0.38, kLerp);
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, isTwoHanded ? aimLeftY : 0.12, kLerp);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, isTwoHanded ? aimLeftZ : -0.15, kLerp);
        if (leftElbow) {
          leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, isTwoHanded ? aimLeftElbowX : -0.52, kLerp);
        }
        this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, isTwoHanded ? 0.14 : 0.06, kLerp);
      } else {
        const rArmX = THREE.MathUtils.lerp(-0.96, -1.78, rightHook);
        const rArmY = rightHook * 0.44;
        const rArmZ = 0.22 + rightHook * 0.34;
        const rElbowX = THREE.MathUtils.lerp(-1.32, -0.34, rightHook);

        const lArmX = THREE.MathUtils.lerp(-0.96, -1.72, leftJab);
        const lArmY = -leftJab * 0.24;
        const lArmZ = -0.22 - leftJab * 0.16;
        const lElbowX = THREE.MathUtils.lerp(-1.32, -0.14, leftJab);

        const kAtk = 1 - Math.exp(-18 * safeDt);
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, rArmX, kAtk);
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, rArmY, kAtk);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, rArmZ, kAtk);
        if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, rElbowX, kAtk);

        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, lArmX, kAtk);
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, lArmY, kAtk);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, lArmZ, kAtk);
        if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, lElbowX, kAtk);

        this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
          this.bodyPivot.rotation.y,
          -0.34 * rightHook + 0.26 * leftJab,
          kAtk
        );
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.06, kLerp);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, 0, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        -this.bodyPivot.rotation.y * 0.75,
        kLerp
      );
    } else if (animState === 'walk' || animState === 'sprint') {
      // Energetic athletic sprint stride with forward lean, hip counter-twist & dynamic knee drive
      const isSprint = animState === 'sprint';
      const strideSpeed = isSprint ? 13.8 : 8.2;
      const amp = isSprint ? 0.78 : 0.45;
      this.animTime += safeDt * strideSpeed;

      const swing = Math.sin(this.animTime) * amp;
      const strideLift = Math.abs(Math.sin(this.animTime));

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, swing, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -swing, kLerp);

      if (leftKnee) {
        const lkTarget = Math.max(0.06, -swing * (isSprint ? 1.18 : 0.92));
        leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, lkTarget, kLerp);
      }
      if (rightKnee) {
        const rkTarget = Math.max(0.06, swing * (isSprint ? 1.18 : 0.92));
        rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, rkTarget, kLerp);
      }

      if (isTwoHanded) {
        this.leftArm.rotation.x = THREE.MathUtils.lerp(
          this.leftArm.rotation.x,
          aimLeftX + Math.sin(this.animTime * 2) * 0.025,
          kLerp
        );
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, aimLeftY, kLerp);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, aimLeftZ, kLerp);
        if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, aimLeftElbowX, kLerp);
      } else {
        this.leftArm.rotation.x = THREE.MathUtils.lerp(
          this.leftArm.rotation.x,
          -swing * (isSprint ? 0.86 : 0.66),
          kLerp
        );
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, 0.04 * swing, kLerp);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, -0.11, kLerp);
        if (leftElbow) {
          const lBend = isSprint ? -0.98 - Math.max(0, swing) * 0.35 : -0.32 - Math.max(0, swing) * 0.25;
          leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, lBend, kLerp);
        }
      }

      if (holdingGun) {
        this.rightArm.rotation.x = THREE.MathUtils.lerp(
          this.rightArm.rotation.x,
          aimRightX + Math.sin(this.animTime * 2) * 0.03,
          kLerp
        );
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, aimRightY, kLerp);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, aimRightZ, kLerp);
        if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, aimRightElbowX, kLerp);
      } else {
        this.rightArm.rotation.x = THREE.MathUtils.lerp(
          this.rightArm.rotation.x,
          swing * (isSprint ? 0.86 : 0.66),
          kLerp
        );
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, 0.04 * swing, kLerp);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, 0.11, kLerp);
        if (rightElbow) {
          const rBend = isSprint ? -0.98 - Math.max(0, -swing) * 0.35 : -0.32 - Math.max(0, -swing) * 0.25;
          rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, rBend, kLerp);
        }
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(
        this.bodyPivot.position.y,
        strideLift * (isSprint ? 0.072 : 0.030),
        kLerp
      );
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, isSprint ? 0.16 : 0.045, kLerp);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.y,
        Math.sin(this.animTime) * (isSprint ? 0.075 : 0.040),
        kLerp
      );
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.z,
        Math.cos(this.animTime) * (isSprint ? 0.032 : 0.016),
        kLerp
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, -this.bodyPivot.rotation.y * 0.72, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        -this.bodyPivot.rotation.x * 0.55,
        kLerp
      );
    } else if (animState === 'jump') {
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.42, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.34, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.55, kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.78, kLerp);

      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, isTwoHanded ? aimLeftX : -0.68, kLerp);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, isTwoHanded ? aimLeftY : 0, kLerp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, isTwoHanded ? aimLeftZ : -0.14, kLerp);
      if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, isTwoHanded ? aimLeftElbowX : -0.55, kLerp);

      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? aimRightX : -0.68,
        kLerp
      );
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, holdingGun ? aimRightY : 0, kLerp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, holdingGun ? aimRightZ : 0.14, kLerp);
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, holdingGun ? aimRightElbowX : -0.55, kLerp);
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.04, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.07, kLerp);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, 0, kLerp);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, 0, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0, kLerp);
    } else {
      // Natural living 1986 idle: gentle breathing torso sway, relaxed arm posture, confident head look
      this.animTime += safeDt * 1.95;
      const breath = Math.sin(this.animTime) * 0.026;
      const sway = Math.sin(this.animTime * 0.55) * 0.022;

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -0.025, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0.025, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.04, kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.05, kLerp);

      this.leftArm.rotation.x = THREE.MathUtils.lerp(
        this.leftArm.rotation.x,
        isTwoHanded ? aimLeftX + breath * 0.45 : -0.04 + breath * 0.9,
        kLerp
      );
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, isTwoHanded ? aimLeftY : 0.06, kLerp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        isTwoHanded ? aimLeftZ : -0.115 - breath * 0.4,
        kLerp
      );
      if (leftElbow) {
        leftElbow.rotation.x = THREE.MathUtils.lerp(
          leftElbow.rotation.x,
          isTwoHanded ? aimLeftElbowX : -0.24 + breath * 0.8,
          kLerp
        );
      }

      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? aimRightX + breath * 0.35 : -0.04 - breath * 0.7,
        kLerp
      );
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, holdingGun ? aimRightY : -0.06, kLerp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        holdingGun ? aimRightZ : 0.115 + breath * 0.4,
        kLerp
      );
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(
          rightElbow.rotation.x,
          holdingGun ? aimRightElbowX : -0.26 - breath * 0.8,
          kLerp
        );
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, Math.abs(breath) * 0.42, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, breath * 0.35, kLerp);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.y,
        holdingGun ? (isTwoHanded ? 0.12 : 0.06) : sway,
        kLerp
      );
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, sway * 0.55, kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        Math.sin(this.animTime * 0.65) * 0.055 - this.bodyPivot.rotation.y * 0.45,
        kLerp
      );
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, -breath * 0.45, kLerp);
    }

    // Snappy gun recoil or melee punch swing
    if (this.attackTimer > 0) {
      const k = Math.sin((this.attackTimer / 0.22) * Math.PI);
      if (holdingGun) {
        const kick = isRpg ? 0.34 : isShotgun ? 0.30 : isSniper ? 0.28 : 0.24;
        this.rightArm.rotation.x = aimRightX - k * kick;
        if (rightElbow) rightElbow.rotation.x = aimRightElbowX - k * (isTwoHanded ? 0.22 : 0.18);
        if (isTwoHanded) {
          this.leftArm.rotation.x = aimLeftX - k * (isRpg ? 0.24 : 0.18);
          if (leftElbow) leftElbow.rotation.x = aimLeftElbowX - k * 0.16;
        }
      } else {
        this.rightArm.rotation.x = -1.72 * k;
        this.rightArm.rotation.y = 0.38 * k;
        this.rightArm.rotation.z = 0.14 + 0.32 * k;
        if (rightElbow) rightElbow.rotation.x = -0.35 - 0.85 * (1 - k);
        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -0.85, k * 0.7);
        if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, -1.15, k * 0.7);
        this.bodyPivot.rotation.y = -0.32 * k;
      }
    }
  }

  dispose() {
    if (this.nameTag) {
      this.nameTag.texture.dispose();
      this.nameTag.material.dispose();
    }
    for (const d of this.disposables) {
      d.dispose?.();
    }
  }
}
