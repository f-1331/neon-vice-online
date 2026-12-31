import * as THREE from 'three';
import { mergeStaticMeshes } from './renderCost.js';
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
      if (px < -140 || px > w + 140 || py < -140 || py > h + 140) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      if (shadowColor) {
        ctx.save();
        ctx.translate(3.5, 3.5);
        ctx.strokeStyle = shadowColor;
        ctx.fillStyle = shadowColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 28);
        ctx.quadraticCurveTo(6, 0, 0, -30);
        ctx.stroke();
        for (let k = -6; k <= 6; k++) {
          const ly = k * 4.4;
          const len = 22 - Math.abs(k) * 2.0;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0, ly);
            ctx.quadraticCurveTo(side * len * 0.62, ly - 4.4, side * len, ly - 8.2);
            ctx.quadraticCurveTo(side * len * 0.45, ly + 1.6, 0, ly + 2.5);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      }

      ctx.strokeStyle = fillColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 28);
      ctx.quadraticCurveTo(6, 0, 0, -30);
      ctx.stroke();

      ctx.fillStyle = fillColor;
      for (let k = -6; k <= 6; k++) {
        const ly = k * 4.4;
        const len = 22 - Math.abs(k) * 2.0;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, ly);
          ctx.quadraticCurveTo(side * len * 0.62, ly - 4.4, side * len, ly - 8.2);
          ctx.quadraticCurveTo(side * len * 0.45, ly + 1.6, 0, ly + 2.5);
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
      if (px < -84 || px > w + 84 || py < -84 || py > h + 84) continue;
      ctx.save();
      ctx.translate(px, py);
      for (let p = 0; p < 5; p++) {
        ctx.save();
        ctx.rotate((p * Math.PI * 2) / 5);
        ctx.fillStyle = petalColor;
        ctx.beginPath();
        ctx.ellipse(radius * 0.62, 0, radius * 0.62, radius * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
        // Delicate petal vein highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(radius * 0.18, 0);
        ctx.lineTo(radius * 0.95, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.29, 0, Math.PI * 2);
      ctx.fill();
      // Stamen filament & golden pollen tip
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(radius * 0.32, -radius * 0.28);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(radius * 0.34, -radius * 0.30, radius * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawClothFoldShading(ctx, w, h, strength = 1.0) {
  // Subtle natural vertical fabric drape & torso side shadows
  const drape = ctx.createLinearGradient(0, 0, w, 0);
  drape.addColorStop(0.0, `rgba(0, 0, 0, ${0.11 * strength})`);
  drape.addColorStop(0.18, `rgba(255, 255, 255, ${0.06 * strength})`);
  drape.addColorStop(0.36, `rgba(0, 0, 0, ${0.05 * strength})`);
  drape.addColorStop(0.50, `rgba(255, 255, 255, ${0.08 * strength})`);
  drape.addColorStop(0.64, `rgba(0, 0, 0, ${0.05 * strength})`);
  drape.addColorStop(0.82, `rgba(255, 255, 255, ${0.06 * strength})`);
  drape.addColorStop(1.0, `rgba(0, 0, 0, ${0.12 * strength})`);
  ctx.fillStyle = drape;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal tension creases near waist tuck & underarm
  ctx.strokeStyle = `rgba(0, 12, 24, ${0.065 * strength})`;
  ctx.lineWidth = 4;
  for (const [x1, y1, cx, cy, x2, y2] of [
    [w * 0.12, h * 0.88, w * 0.25, h * 0.78, w * 0.38, h * 0.84],
    [w * 0.88, h * 0.88, w * 0.75, h * 0.78, w * 0.62, h * 0.84],
    [w * 0.20, h * 0.26, w * 0.28, h * 0.34, w * 0.34, h * 0.42],
    [w * 0.80, h * 0.26, w * 0.72, h * 0.34, w * 0.66, h * 0.42],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }
}

function getCachedOutfitTexture(outfitKey, { jacketHex, shirtHex, style }) {
  const cacheKey = `char-outfit-v4:${outfitKey}:${jacketHex}:${shirtHex}:${style}`;
  return getCachedCharacterTexture(cacheKey, 512, 512, (ctx, w, h) => {
    if (style === 'courier') {
      // Night courier jacket: charcoal shell, amber dispatch sash, violet reflective piping
      ctx.fillStyle = '#2b2f3a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      ctx.lineCap = 'butt';
      for (const [width, color] of [[0.2, '#8b7bff'], [0.16, '#ffb020']]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = h * width;
        ctx.beginPath();
        ctx.moveTo(-w * 0.1, h * 0.2);
        ctx.lineTo(w * 1.1, h * 0.8);
        ctx.stroke();
      }
      ctx.fillStyle = '#d9d4ff';
      ctx.fillRect(0, h * 0.9, w, h * 0.025);
      drawClothFoldShading(ctx, w, h, 1.0);
    } else if (style === 'vice-white') {
      // Crisp white/lavender 1980s Miami linen blazer
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#fcfbff');
      grad.addColorStop(0.55, '#f4f0ff');
      grad.addColorStop(1, '#e6def9');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Fine diagonal linen twill
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.055)';
      ctx.lineWidth = 1.2;
      for (let i = -h; i < w + h; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
      // Tailored lavender-silver pinstripes
      for (let x = 0; x < w; x += 24) {
        ctx.fillStyle = 'rgba(167, 139, 250, 0.15)';
        ctx.fillRect(x, 0, 1.5, h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.50)';
        ctx.fillRect(x + 2, 0, 1.2, h);
      }
      // Horizontal linen slub grain
      for (let y = 0; y < h; y += 9) {
        ctx.fillStyle = y % 18 === 0 ? 'rgba(255, 255, 255, 0.34)' : 'rgba(109, 40, 217, 0.035)';
        ctx.fillRect(0, y, w, 1.2);
      }

      // Subtle silk-sheen lapel edge & tailored jacket dart fold shading
      drawClothFoldShading(ctx, w, h, 0.72);
      ctx.strokeStyle = 'rgba(124, 58, 237, 0.22)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(w * 0.58, h * 0.29, w * 0.10, h * 0.025);
      ctx.setLineDash([]);
    } else if (style === 'vcpd') {
      // Authentic 1986 tan/olive SPD uniform twill with stitched seams, badge emblem & patch accents
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#d4c194');
      grad.addColorStop(0.5, '#c6b07f');
      grad.addColorStop(1, '#b39a66');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Cotton-poly uniform twill weave
      ctx.strokeStyle = 'rgba(59, 53, 40, 0.075)';
      ctx.lineWidth = 1.2;
      for (let i = -h; i < w + h; i += 7) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
      drawClothFoldShading(ctx, w, h, 0.85);

      // Crisp uniform vertical pleat stitching
      ctx.strokeStyle = 'rgba(72, 62, 42, 0.28)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.6;
      for (const sx of [128, 256, 384]) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Subtle SPD Florida green & gold crest emblem watermark
      ctx.fillStyle = '#1c7c54';
      ctx.beginPath();
      ctx.moveTo(84, 108);
      ctx.lineTo(124, 108);
      ctx.lineTo(120, 148);
      ctx.lineTo(104, 164);
      ctx.lineTo(88, 148);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.4;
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
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      ctx.lineWidth = 1.2;
      for (let x = 0; x < w; x += 10) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 10) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Horizontal MOLLE nylon webbing bands with bartack stitching
      for (let y = 40; y < h; y += 64) {
        ctx.fillStyle = 'rgba(8, 12, 20, 0.62)';
        ctx.fillRect(0, y, w, 20);
        ctx.fillStyle = 'rgba(100, 116, 139, 0.18)';
        ctx.fillRect(0, y + 2, w, 3);
        for (let x = 28; x < w; x += 56) {
          ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
          ctx.fillRect(x, y + 3, 3, 14);
        }
      }
    } else {
      // Crisp 1986 tailored suit / synthwave jacket fabric
      ctx.fillStyle = jacketHex || '#2e1065';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1.2;
      for (let i = -h; i < w + h; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
      for (let x = 0; x < w; x += 24) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.fillRect(x, 0, 2, h);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.11)';
        ctx.fillRect(x + 3, 0, 1.5, h);
      }
      for (let y = 0; y < h; y += 10) {
        ctx.fillStyle = y % 20 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(0, y, w, 1.2);
      }
      drawClothFoldShading(ctx, w, h, 0.9);
    }
  });
}

function getCachedDenimTexture(pantsHex = '#1d4ed8', isDenim = true) {
  const key = `char-pants-v3:${pantsHex}:${isDenim ? 1 : 0}`;
  return getCachedCharacterTexture(key, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = pantsHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle cylindrical thigh stonewash / trouser press highlight
    const wash = ctx.createLinearGradient(0, 0, w, 0);
    wash.addColorStop(0.0, 'rgba(0, 0, 0, 0.16)');
    wash.addColorStop(0.24, 'rgba(255, 255, 255, 0.10)');
    wash.addColorStop(0.5, 'rgba(255, 255, 255, 0.17)');
    wash.addColorStop(0.76, 'rgba(255, 255, 255, 0.09)');
    wash.addColorStop(1.0, 'rgba(0, 0, 0, 0.18)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);

    // Fine 2x1 diagonal twill weave
    ctx.strokeStyle = isDenim ? 'rgba(255, 255, 255, 0.095)' : 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1.2;
    for (let i = -h; i < w + h; i += isDenim ? 5 : 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }

    if (isDenim) {
      // Warp/weft threads + vintage 1986 stonewash grain
      for (let x = 0; x < w; x += 4) {
        ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(5,10,28,0.075)';
        ctx.fillRect(x, 0, 1.2, h);
      }
      for (let i = 0; i < 3200; i++) {
        const sx = (i * 97 + (i % 13) * 19) % w;
        const sy = (i * 173 + (i % 11) * 23) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(sx, sy, 2.5, 1.2);
      }

      // Subtle thigh whiskers & knee crease shading
      for (const cy of [h * 0.24, h * 0.29, h * 0.64, h * 0.69]) {
        const crease = ctx.createLinearGradient(0, cy - 12, 0, cy + 12);
        crease.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
        crease.addColorStop(0.45, 'rgba(5, 10, 28, 0.14)');
        crease.addColorStop(0.65, 'rgba(255, 255, 255, 0.09)');
        crease.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = crease;
        ctx.fillRect(w * 0.15, cy - 12, w * 0.70, 24);
      }
    } else {
      // Crisp vertical tailored trouser crease
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(w * 0.495, 0, 3, h);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
      ctx.fillRect(w * 0.502, 0, 2, h);
    }

    // Front & back pocket topstitching (amber J-stitch for jeans, subtle welt for slacks)
    const seamColor = isDenim ? 'rgba(245, 180, 80, 0.46)' : 'rgba(255, 255, 255, 0.16)';
    ctx.strokeStyle = seamColor;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.8;

    // Front curved J-pocket stitching near upper hip/thigh
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.06);
    ctx.quadraticCurveTo(w * 0.22, h * 0.17, w * 0.34, h * 0.19);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.82, h * 0.06);
    ctx.quadraticCurveTo(w * 0.78, h * 0.17, w * 0.66, h * 0.19);
    ctx.stroke();

    // Crisp vertical outer & inner leg seam lines (double-stitched amber for jeans)
    for (const sx of [16, 23, 252, 259]) {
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
    new THREE.Vector2(0.01, -0.075),
    new THREE.Vector2(0.134, -0.068), // Hip saddle
    new THREE.Vector2(0.162, -0.020), // Upper hip fullness
    new THREE.Vector2(0.156, 0.040),  // Iliac crest
    new THREE.Vector2(0.144, 0.088),  // Waistband tuck line
    new THREE.Vector2(0.01, 0.092),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.14, 1.0, 0.74);
  geo.computeVertexNormals();
  return geo;
}

// Contoured leather belt ring
function createBeltGeometry() {
  const pts = [
    new THREE.Vector2(0.144, -0.024),
    new THREE.Vector2(0.156, -0.020),
    new THREE.Vector2(0.158, 0.0),
    new THREE.Vector2(0.156, 0.020),
    new THREE.Vector2(0.144, 0.024),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.15, 1.0, 0.76);
  geo.computeVertexNormals();
  return geo;
}

// Beveled 1986 metallic belt buckle frame (replaces BoxGeometry)
function createBeltBuckleGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.028, -0.019);
  s.lineTo(0.028, -0.019);
  s.quadraticCurveTo(0.035, 0, 0.028, 0.019);
  s.lineTo(-0.028, 0.019);
  s.quadraticCurveTo(-0.035, 0, -0.028, -0.019);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0035,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.006);
  geo.computeVertexNormals();
  return geo;
}

// Athletic sculpted 1980s torso LatheGeometry (crisp tucked waist -> V-taper lats -> broad chest & shoulder slope)
function createAthleticTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.142, 0.012), // Crisp tucked waistband gather
    new THREE.Vector2(0.152, 0.048), // Subtle bloused shirt tuck
    new THREE.Vector2(0.148, 0.115), // Tapered athletic obliques
    new THREE.Vector2(0.174, 0.225), // Ribcage / serratus V-flare
    new THREE.Vector2(0.208, 0.355), // Broad chest / lats
    new THREE.Vector2(0.214, 0.435), // Upper chest / clavicle shelf
    new THREE.Vector2(0.168, 0.498), // Natural trapezius slope
    new THREE.Vector2(0.070, 0.526), // Sleek collar opening
    new THREE.Vector2(0.01, 0.528),
  ];
  return sculptChest(new THREE.LatheGeometry(pts, 20));
}

// A stripe that follows the chest of the torso above
function createChestStripeGeometry() {
  return sculptChest(new THREE.LatheGeometry([new THREE.Vector2(0.195, 0.29), new THREE.Vector2(0.212, 0.355), new THREE.Vector2(0.215, 0.39)], 20));
}

function createSkirtGeometry() {
  const geo = new THREE.LatheGeometry([
    new THREE.Vector2(0.262, -0.46),
    new THREE.Vector2(0.236, -0.3),
    new THREE.Vector2(0.2, -0.12),
    new THREE.Vector2(0.152, 0.06),
  ], 20);
  geo.scale(1.1, 1, 0.95);
  return geo;
}

function sculptChest(geo) {
  geo.scale(1.15, 1.0, 0.72);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (y > 0.22 && y < 0.465) {
      const chestBell = Math.sin(((y - 0.22) / 0.245) * Math.PI);
      if (z > 0.03) {
        z += 0.016 * chestBell; // Sculpted pec contour
      } else if (z < -0.03) {
        const blade = Math.sin(Math.min(1, Math.abs(x) / 0.17) * Math.PI);
        z -= 0.012 * chestBell * blade; // Upper back lats & center spine groove
      }
    }
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted athletic neck & trapezius/collarbone base LatheGeometry
function createNeckGeometry() {
  const pts = [
    new THREE.Vector2(0.008, -0.076),
    new THREE.Vector2(0.074, -0.068), // Trapezius / collarbone root
    new THREE.Vector2(0.056, -0.026), // Lower sternocleidomastoid
    new THREE.Vector2(0.051, 0.022),  // Sleek mid-neck
    new THREE.Vector2(0.053, 0.072),  // Upper neck into jaw/skull
    new THREE.Vector2(0.008, 0.078),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(0.95, 1.0, 1.04);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    // Subtle front collarbone suprasternal notch & sternocleidomastoid V-ridge
    if (z > 0.02 && y < -0.01) {
      const notch = Math.max(0, 1 - Math.abs(x) * 26);
      const ridge = Math.sin(THREE.MathUtils.clamp((Math.abs(x) - 0.015) / 0.035, 0, 1) * Math.PI);
      z += 0.004 * ridge - 0.004 * notch;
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
    new THREE.Vector2(0.156, 0.050),
    new THREE.Vector2(0.168, 0.115),
    new THREE.Vector2(0.192, 0.225),
    new THREE.Vector2(0.218, 0.355),
    new THREE.Vector2(0.214, 0.440),
    new THREE.Vector2(0.150, 0.490),
    new THREE.Vector2(0.098, 0.500),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(1.17, 1.0, 0.78);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted blazer lower hem skirt flare (tailored 1980s 80s jacket cut)
function createBlazerHemGeometry() {
  const pts = [
    new THREE.Vector2(0.150, 0.15),
    new THREE.Vector2(0.164, 0.075),
    new THREE.Vector2(0.176, -0.03),
    new THREE.Vector2(0.166, -0.038),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 20);
  geo.scale(1.18, 1.0, 0.76);
  geo.computeVertexNormals();
  return geo;
}

// Smooth contoured open V-collar camp lapel wing (side = -1 left, +1 right)
function createCampCollarWingGeometry(side = -1) {
  const s = new THREE.Shape();
  s.moveTo(0.0, 0.058);
  s.quadraticCurveTo(side * 0.054, 0.054, side * 0.096, 0.016);
  s.lineTo(side * 0.078, -0.056);
  s.quadraticCurveTo(side * 0.028, -0.040, side * 0.004, 0.016);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.007);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted 1980s notched blazer lapel (replaces BoxGeometry slabs!)
function createBlazerLapelGeometry(side = -1) {
  const s = new THREE.Shape();
  s.moveTo(side * 0.010, 0.172);
  s.lineTo(side * 0.076, 0.140);
  s.lineTo(side * 0.058, 0.102); // Classic 80s lapel notch
  s.lineTo(side * 0.088, 0.082);
  s.lineTo(side * 0.024, -0.170);
  s.quadraticCurveTo(side * 0.005, -0.05, side * 0.010, 0.172);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.0035,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.008);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted SPD officer tapered necktie
function createNeckTieGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.014, 0.160);
  s.lineTo(0.014, 0.160);
  s.lineTo(0.022, -0.125);
  s.lineTo(0.0, -0.165);
  s.lineTo(-0.022, -0.125);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.005);
  geo.computeVertexNormals();
  return geo;
}

// Subtle contoured shoulder seam piping along deltoid/sleeve cap junction
function createShoulderSeamGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.012, 0.084),
    new THREE.Vector3(0.010, 0.038, 0.048),
    new THREE.Vector3(0.012, 0.058, 0.0),
    new THREE.Vector3(0.010, 0.038, -0.048),
    new THREE.Vector3(0, -0.012, -0.084),
  ]);
  return new THREE.TubeGeometry(curve, 12, 0.0065, 6, false);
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
    bevelThickness: 0.0045,
    bevelSize: 0.0035,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical upper arm LatheGeometry (rounded deltoid -> sculpted bicep/tricep -> tapered elbow)
function createUpperArmGeometry() {
  const pts = [
    new THREE.Vector2(0.006, 0.052),  // Deltoid shoulder dome
    new THREE.Vector2(0.046, 0.042),
    new THREE.Vector2(0.065, 0.008),  // Sculpted deltoid cap
    new THREE.Vector2(0.060, -0.052), // Deltoid insertion
    new THREE.Vector2(0.062, -0.128), // Muscular bicep / tricep swell
    new THREE.Vector2(0.055, -0.198), // Lower bicep taper
    new THREE.Vector2(0.048, -0.252), // Sleeve cuff zone
    new THREE.Vector2(0.043, -0.285), // Elbow blend
    new THREE.Vector2(0.006, -0.290),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.94, 1.0, 1.06);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted rolled 80s sleeve cuff LatheGeometry with beveled fold lip
function createRolledCuffGeometry() {
  const pts = [
    new THREE.Vector2(0.048, 0.020),
    new THREE.Vector2(0.058, 0.016),
    new THREE.Vector2(0.060, 0.0),
    new THREE.Vector2(0.057, -0.017),
    new THREE.Vector2(0.047, -0.020),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.95, 1.0, 1.06);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical forearm LatheGeometry (elbow cap -> brachioradialis fullness -> sleek tapered wrist)
function createForearmGeometry() {
  const pts = [
    new THREE.Vector2(0.005, 0.040),  // Elbow dome
    new THREE.Vector2(0.044, 0.024),
    new THREE.Vector2(0.050, -0.018), // Elbow joint fullness
    new THREE.Vector2(0.053, -0.066), // Sculpted upper forearm muscle
    new THREE.Vector2(0.046, -0.122), // Mid forearm
    new THREE.Vector2(0.038, -0.180), // Lower forearm taper
    new THREE.Vector2(0.032, -0.232), // Sculpted wrist
    new THREE.Vector2(0.030, -0.258), // Wrist cuff
    new THREE.Vector2(0.005, -0.262),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.94, 1.0, 1.04);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted palm geometry (beveled anatomical hand silhouette)
function createSculptedPalmGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.021, 0.032);
  s.lineTo(0.021, 0.032);
  s.quadraticCurveTo(0.030, 0.004, 0.026, -0.030);
  s.lineTo(-0.024, -0.030);
  s.quadraticCurveTo(-0.030, 0.004, -0.021, 0.032);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.013);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical thigh LatheGeometry (hip fullness -> quadriceps/hamstring curve -> knee taper)
function createThighGeometry() {
  const pts = [
    new THREE.Vector2(0.008, 0.058),
    new THREE.Vector2(0.082, 0.030),
    new THREE.Vector2(0.092, -0.048),
    new THREE.Vector2(0.088, -0.145),
    new THREE.Vector2(0.075, -0.260),
    new THREE.Vector2(0.063, -0.365),
    new THREE.Vector2(0.059, -0.430),
    new THREE.Vector2(0.008, -0.436),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.95, 1.0, 1.08);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical calf LatheGeometry (knee blend -> gastrocnemius swell -> slim ankle)
function createCalfGeometry() {
  const pts = [
    new THREE.Vector2(0.006, 0.050),
    new THREE.Vector2(0.061, 0.015),
    new THREE.Vector2(0.067, -0.058),
    new THREE.Vector2(0.074, -0.130),
    new THREE.Vector2(0.064, -0.225),
    new THREE.Vector2(0.053, -0.320),
    new THREE.Vector2(0.050, -0.382),
    new THREE.Vector2(0.048, -0.414),
    new THREE.Vector2(0.006, -0.418),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.95, 1.0, 1.06);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (y < -0.04 && y > -0.28) {
      const bell = Math.sin(((-y - 0.04) / 0.24) * Math.PI);
      if (z < 0) z -= 0.011 * bell;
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
    new THREE.Vector2(0.052, 0.020),
    new THREE.Vector2(0.059, 0.012),
    new THREE.Vector2(0.060, -0.012),
    new THREE.Vector2(0.052, -0.020),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.98, 1.0, 1.07);
  geo.computeVertexNormals();
  return geo;
}

// Builds a refined sculpted heroic 1986 jawline, cheekbones, orbital brow & defined chin
function createJawGeometry() {
  const pts = [
    new THREE.Vector2(0.004, -0.116),
    new THREE.Vector2(0.032, -0.110),
    new THREE.Vector2(0.058, -0.082),
    new THREE.Vector2(0.075, -0.038),
    new THREE.Vector2(0.085, 0.004),
    new THREE.Vector2(0.088, 0.044),
    new THREE.Vector2(0.005, 0.052),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(0.89, 1.0, 1.01);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.015 && y < -0.065) {
      const chinT = THREE.MathUtils.clamp((-0.065 - y) / 0.050, 0, 1);
      z += 0.013 * chinT * Math.max(0, 1 - Math.abs(x) * 14);
    } else if (z > 0.015 && y >= -0.022 && y <= 0.022) {
      const cheekT = Math.sin(((y + 0.022) / 0.044) * Math.PI);
      const cheekX = Math.sin(THREE.MathUtils.clamp(Math.abs(x) / 0.075, 0, 1) * Math.PI);
      z += 0.0075 * cheekT * cheekX; // Sculpted zygomatic cheekbones
    } else if (z > 0.01 && y > -0.060 && y < -0.022 && Math.abs(x) > 0.024) {
      z -= 0.0045; // Subtle sub-malar hollow for sharp masculine facial planes
    } else if (z > 0.02 && y > 0.024 && y <= 0.050) {
      const browT = Math.sin(((y - 0.024) / 0.026) * Math.PI);
      z += 0.0065 * browT * Math.max(0, 1 - Math.abs(x) * 11); // Defined brow ridge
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
  s.moveTo(0.0, 0.026);
  s.lineTo(0.010, 0.018);
  s.lineTo(0.020, -0.013);
  s.quadraticCurveTo(0.018, -0.022, 0.006, -0.020);
  s.lineTo(0.0, -0.014);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.007);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sharp 1986 Wayfarer-Aviator sunglasses lens (crisp browline + swept teardrop rim)
function createAviatorLensGeometry(side = -1) {
  const s = new THREE.Shape();
  s.moveTo(side * -0.027, 0.015);
  s.lineTo(side * 0.031, 0.016);
  s.quadraticCurveTo(side * 0.037, 0.008, side * 0.033, -0.007);
  s.quadraticCurveTo(side * 0.019, -0.022, side * -0.004, -0.020);
  s.quadraticCurveTo(side * -0.026, -0.016, side * -0.028, 0.003);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.003);
  geo.computeVertexNormals();
  return geo;
}

// Contoured skull-hugging 1980s hair base shell with tapered back nape
function createHairShellGeometry() {
  const pts = [
    new THREE.Vector2(0.006, 0.122),
    new THREE.Vector2(0.072, 0.116),
    new THREE.Vector2(0.104, 0.088),
    new THREE.Vector2(0.109, 0.048),
    new THREE.Vector2(0.104, 0.008),
    new THREE.Vector2(0.094, -0.034),
    new THREE.Vector2(0.075, -0.068),
    new THREE.Vector2(0.006, -0.072),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 18);
  geo.scale(0.92, 1.0, 1.07);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.014 && y < 0.055) {
      const pull = THREE.MathUtils.clamp((0.055 - y) / 0.125, 0, 1);
      z -= pull * 0.094;
      y += pull * 0.024;
    } else if (z <= 0.014) {
      const wave = Math.sin(y * 46 + x * 16) * 0.0035;
      z -= 0.016 + wave;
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
  s.moveTo(-0.018, 0.058);
  s.quadraticCurveTo(0.040, 0.066, 0.084, 0.088); // Front hairline sweep up
  s.quadraticCurveTo(0.098, 0.120, 0.068, 0.138); // Sleek pompadour peak roll
  s.quadraticCurveTo(0.008, 0.145, -0.068, 0.122); // Swept back crown flow
  s.quadraticCurveTo(-0.092, 0.098, -0.072, 0.068);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.096,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.048);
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
  s.moveTo(-0.010, 0.032);
  s.lineTo(0.013, 0.032);
  s.lineTo(0.007, -0.026);
  s.lineTo(-0.007, -0.029);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.005);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted tactical SWAT PASGT helmet shell
function createSwatHelmetGeometry() {
  const pts = [
    new THREE.Vector2(0.006, 0.132),
    new THREE.Vector2(0.082, 0.122),
    new THREE.Vector2(0.114, 0.088),
    new THREE.Vector2(0.120, 0.044),
    new THREE.Vector2(0.116, 0.004),
    new THREE.Vector2(0.106, -0.028),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 18);
  geo.scale(0.95, 1.0, 1.08);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.02 && y < 0.042) {
      // Open front visor cutout
      const cut = THREE.MathUtils.clamp((0.042 - y) / 0.072, 0, 1);
      z -= cut * 0.078;
      y += cut * 0.032;
    }
    pos.setY(i, y);
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Tight military buzz-cut cap hugging the cranium
function createBuzzHairGeometry() {
  const pts = [
    new THREE.Vector2(0.005, 0.104),
    new THREE.Vector2(0.068, 0.098),
    new THREE.Vector2(0.096, 0.072),
    new THREE.Vector2(0.101, 0.034),
    new THREE.Vector2(0.095, -0.006),
    new THREE.Vector2(0.074, -0.042),
    new THREE.Vector2(0.005, -0.046),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 18);
  geo.scale(0.91, 1.03, 1.06);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.012 && y < 0.048) {
      const pull = THREE.MathUtils.clamp((0.048 - y) / 0.095, 0, 1);
      z -= pull * 0.090;
      y += pull * 0.026;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sleek Wall Street gelled slick-back crest
function createSlickBackCrestGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.020, 0.058);
  s.quadraticCurveTo(0.034, 0.066, 0.076, 0.078);
  s.quadraticCurveTo(0.082, 0.100, 0.044, 0.112);
  s.quadraticCurveTo(-0.012, 0.116, -0.074, 0.098);
  s.quadraticCurveTo(-0.092, 0.076, -0.070, 0.054);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.112,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.056);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Riptide Rock downtown punk mohawk fin ridge
function createMohawkFinGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.098, 0.002);
  s.lineTo(-0.122, 0.045);
  s.lineTo(-0.094, 0.088);
  s.lineTo(-0.116, 0.126);
  s.lineTo(-0.052, 0.158);
  s.lineTo(0.0, 0.186);
  s.lineTo(0.046, 0.172);
  s.lineTo(0.086, 0.146);
  s.lineTo(0.074, 0.096);
  s.lineTo(0.022, 0.084);
  s.lineTo(-0.054, 0.054);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.012);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// 1986 Solmar Panama Fedora crown & brim
function createFedoraCrownGeometry() {
  const pts = [
    new THREE.Vector2(0.005, 0.086),
    new THREE.Vector2(0.068, 0.088),
    new THREE.Vector2(0.080, 0.074),
    new THREE.Vector2(0.094, 0.028),
    new THREE.Vector2(0.100, 0.0),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 20);
  geo.scale(0.95, 1.0, 1.08);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0.062) {
      // Classic pinched front crown crease
      const pinch = Math.max(0, 1 - Math.abs(x) / 0.036) * THREE.MathUtils.clamp((z + 0.04) / 0.12, 0, 1);
      y -= pinch * 0.014;
    }
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createFedoraBrimGeometry() {
  const pts = [
    new THREE.Vector2(0.094, 0.004),
    new THREE.Vector2(0.122, 0.001),
    new THREE.Vector2(0.156, -0.007),
    new THREE.Vector2(0.156, -0.013),
    new THREE.Vector2(0.120, -0.005),
    new THREE.Vector2(0.094, -0.002),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.scale(0.98, 1.0, 1.12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (z < 0) y += Math.min(0.016, (-z) * 0.10);
    else y -= Math.min(0.012, z * 0.08);
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// 1986 Palmetto Beach translucent curved visor bill
function createNeonVisorBrimGeometry() {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.155, -Math.PI * 0.36, Math.PI * 0.36, false);
  s.absarc(0, 0, 0.092, Math.PI * 0.36, -Math.PI * 0.36, true);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(Math.PI / 2);
  geo.rotateY(-Math.PI / 2);
  geo.scale(1.0, 1.0, 1.06);
  geo.computeVertexNormals();
  return geo;
}

// Builds a sleek beveled 1980s white leather high-top sneaker upper
function createSneakerUpperGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.104, 0.0);
  s.lineTo(0.134, 0.0);
  s.quadraticCurveTo(0.156, 0.028, 0.132, 0.050); // Rounded 80s court toe box
  s.quadraticCurveTo(0.100, 0.064, 0.052, 0.076); // Smooth vamp slope
  s.lineTo(0.020, 0.124);                         // 1980s high-top sneaker tongue peak
  s.quadraticCurveTo(-0.020, 0.120, -0.056, 0.112); // Padded high-top ankle collar
  s.lineTo(-0.098, 0.105);                        // High-top heel collar
  s.quadraticCurveTo(-0.116, 0.050, -0.104, 0.0); // Curved heel counter

  const width = 0.094;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.013,
    bevelSize: 0.010,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const z = pos.getZ(i);
    if (z > 0.05) {
      const t = THREE.MathUtils.clamp((z - 0.05) / 0.11, 0, 1);
      x *= 1.0 - 0.22 * t * t;
    } else if (z < -0.05) {
      const t = THREE.MathUtils.clamp((-0.05 - z) / 0.07, 0, 1);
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
  s.moveTo(-0.064, -0.008);
  s.lineTo(0.048, 0.007);
  s.lineTo(0.056, 0.019);
  s.lineTo(-0.056, 0.005);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.118,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0018,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.059);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted rounded rubber sneaker midsole & outsole tread footprint
function createSneakerSoleGeometry(height = 0.024, scaleXZ = 1.0) {
  const s = new THREE.Shape();
  const rx = 0.061 * scaleXZ;
  s.moveTo(-rx * 0.86, -0.112 * scaleXZ);
  s.quadraticCurveTo(0, -0.130 * scaleXZ, rx * 0.86, -0.112 * scaleXZ);
  s.quadraticCurveTo(rx * 1.03, 0.02 * scaleXZ, rx * 0.91, 0.11 * scaleXZ);
  s.quadraticCurveTo(0, 0.168 * scaleXZ, -rx * 0.91, 0.11 * scaleXZ);
  s.quadraticCurveTo(-rx * 1.03, 0.02 * scaleXZ, -rx * 0.86, -0.112 * scaleXZ);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.0035,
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
    beltLoop: new THREE.CapsuleGeometry(0.007, 0.038, 4, 6),
    torso: createAthleticTorsoGeometry(),
    swatVest: createSwatVestGeometry(),
    blazerHem: createBlazerHemGeometry(),
    chestStripe: createChestStripeGeometry(),
    skirt: createSkirtGeometry(),
    neckline: new THREE.TorusGeometry(0.076, 0.013, 8, 18),
    longHair: new THREE.SphereGeometry(1, 16, 12),
    shoulderYoke: new THREE.CapsuleGeometry(0.066, 0.33, 6, 12),
    deltoidCap: new THREE.SphereGeometry(0.066, 12, 10),
    shoulderSeam: createShoulderSeamGeometry(),
    campCollarL: createCampCollarWingGeometry(-1),
    campCollarR: createCampCollarWingGeometry(1),
    blazerLapelL: createBlazerLapelGeometry(-1),
    blazerLapelR: createBlazerLapelGeometry(1),
    neckTie: createNeckTieGeometry(),
    pocketPouch: createRoundedPouchGeometry(0.078, 0.086, 0.018),
    pocketFlap: createRoundedPouchGeometry(0.082, 0.022, 0.022),
    swatPouch: createRoundedPouchGeometry(0.060, 0.102, 0.034),
    epaulette: new THREE.CapsuleGeometry(0.013, 0.082, 4, 8),
    neck: createNeckGeometry(),
    cranium: new THREE.SphereGeometry(0.094, 18, 16),
    jaw: createJawGeometry(),
    nose: createNoseGeometry(),
    ear: new THREE.SphereGeometry(0.023, 10, 8),
    earInner: new THREE.SphereGeometry(0.013, 8, 6),
    brow: new THREE.CapsuleGeometry(0.0050, 0.029, 4, 6),
    eyeWhite: new THREE.SphereGeometry(0.0115, 8, 6),
    eyePupil: new THREE.SphereGeometry(0.0065, 8, 6),
    mouth: new THREE.CapsuleGeometry(0.0038, 0.026, 4, 6),
    hairShell: createHairShellGeometry(),
    buzzHair: createBuzzHairGeometry(),
    pompadourCrest: createPompadourCrestGeometry(),
    slickBackCrest: createSlickBackCrestGeometry(),
    mohawkFin: createMohawkFinGeometry(),
    mohawkSpike: new THREE.ConeGeometry(0.017, 0.068, 7),
    afroCore: new THREE.SphereGeometry(0.126, 16, 14),
    afroPuff: new THREE.SphereGeometry(0.062, 10, 8),
    surferWaveL: createHairLockGeometry(
      [
        new THREE.Vector3(-0.046, 0.108, 0.042),
        new THREE.Vector3(-0.096, 0.066, 0.014),
        new THREE.Vector3(-0.106, 0.004, -0.026),
        new THREE.Vector3(-0.094, -0.064, -0.056),
        new THREE.Vector3(-0.076, -0.106, -0.074),
      ],
      0.024,
      0.030,
      0.016,
      12
    ),
    surferWaveR: createHairLockGeometry(
      [
        new THREE.Vector3(0.046, 0.108, 0.042),
        new THREE.Vector3(0.096, 0.066, 0.014),
        new THREE.Vector3(0.106, 0.004, -0.026),
        new THREE.Vector3(0.094, -0.064, -0.056),
        new THREE.Vector3(0.076, -0.106, -0.074),
      ],
      0.024,
      0.030,
      0.016,
      12
    ),
    surferBackLock: createHairLockGeometry(
      [
        new THREE.Vector3(-0.066, 0.044, -0.078),
        new THREE.Vector3(-0.024, -0.028, -0.102),
        new THREE.Vector3(0.024, -0.028, -0.102),
        new THREE.Vector3(0.066, 0.044, -0.078),
      ],
      0.024,
      0.032,
      0.024,
      10
    ),
    fedoraCrown: createFedoraCrownGeometry(),
    fedoraBrim: createFedoraBrimGeometry(),
    fedoraRibbon: new THREE.CylinderGeometry(0.099, 0.101, 0.018, 20),
    neonVisorBrim: createNeonVisorBrimGeometry(),
    neonVisorBand: new THREE.CylinderGeometry(0.097, 0.097, 0.022, 20, 1, true),
    cubanChain: new THREE.TorusGeometry(0.082, 0.013, 10, 22, Math.PI * 1.18),
    cubanMedallion: new THREE.OctahedronGeometry(0.024, 0),
    hairLockFront: createHairLockGeometry(
      [
        new THREE.Vector3(-0.058, 0.092, 0.056),
        new THREE.Vector3(-0.014, 0.122, 0.076),
        new THREE.Vector3(0.044, 0.114, 0.064),
        new THREE.Vector3(0.084, 0.078, 0.025),
      ],
      0.022,
      0.034,
      0.019,
      12
    ),
    hairLockPart: createHairLockGeometry(
      [
        new THREE.Vector3(-0.038, 0.106, 0.055),
        new THREE.Vector3(-0.074, 0.090, 0.040),
        new THREE.Vector3(-0.092, 0.056, 0.008),
        new THREE.Vector3(-0.092, 0.016, -0.030),
      ],
      0.019,
      0.027,
      0.015,
      10
    ),
    hairLockTempleR: createHairLockGeometry(
      [
        new THREE.Vector3(0.048, 0.104, 0.046),
        new THREE.Vector3(0.084, 0.076, 0.021),
        new THREE.Vector3(0.095, 0.040, -0.014),
        new THREE.Vector3(0.086, -0.002, -0.052),
      ],
      0.018,
      0.027,
      0.015,
      10
    ),
    hairLockCrownWave: createHairLockGeometry(
      [
        new THREE.Vector3(-0.072, 0.096, -0.014),
        new THREE.Vector3(-0.016, 0.120, -0.028),
        new THREE.Vector3(0.044, 0.112, -0.032),
        new THREE.Vector3(0.084, 0.070, -0.048),
      ],
      0.022,
      0.030,
      0.018,
      10
    ),
    hairLockBackFlow: createHairLockGeometry(
      [
        new THREE.Vector3(-0.072, 0.026, -0.072),
        new THREE.Vector3(-0.024, 0.008, -0.098),
        new THREE.Vector3(0.028, 0.005, -0.098),
        new THREE.Vector3(0.072, 0.024, -0.072),
      ],
      0.019,
      0.027,
      0.019,
      10
    ),
    hairLockNape: createHairLockGeometry(
      [
        new THREE.Vector3(-0.054, -0.030, -0.076),
        new THREE.Vector3(0.0, -0.048, -0.086),
        new THREE.Vector3(0.054, -0.030, -0.076),
      ],
      0.015,
      0.022,
      0.015,
      8
    ),
    sideburn: createSideburnGeometry(),
    swatHelmet: createSwatHelmetGeometry(),
    swatGoggles: createRoundedPouchGeometry(0.132, 0.040, 0.022),
    aviatorLensL: createAviatorLensGeometry(-1),
    aviatorLensR: createAviatorLensGeometry(1),
    browBar: new THREE.CylinderGeometry(0.0030, 0.0030, 0.138, 8),
    noseBridgeBar: new THREE.TorusGeometry(0.013, 0.0028, 6, 10, Math.PI),
    templeArm: new THREE.CylinderGeometry(0.0028, 0.0022, 0.102, 8),
    upperArm: createUpperArmGeometry(),
    rolledCuff: createRolledCuffGeometry(),
    elbowJoint: new THREE.SphereGeometry(0.045, 10, 8),
    forearm: createForearmGeometry(),
    palm: createSculptedPalmGeometry(),
    fingers: new THREE.CapsuleGeometry(0.019, 0.028, 4, 8),
    thumb: new THREE.CapsuleGeometry(0.011, 0.025, 4, 6),
    watchBand: new THREE.CylinderGeometry(0.037, 0.037, 0.020, 14),
    watchBezel: new THREE.CylinderGeometry(0.020, 0.020, 0.011, 12),
    watchFace: new THREE.CylinderGeometry(0.016, 0.016, 0.013, 10),
    thigh: createThighGeometry(),
    kneeJoint: new THREE.SphereGeometry(0.060, 12, 10),
    kneePad: createRoundedPouchGeometry(0.092, 0.102, 0.026),
    calf: createCalfGeometry(),
    pantHemCuff: createPantHemCuffGeometry(),
    sneakerUpper: createSneakerUpperGeometry(),
    sneakerMidsole: createSneakerSoleGeometry(0.020, 1.0),
    sneakerOutsole: createSneakerSoleGeometry(0.008, 1.015),
    sneakerStripe: createSneakerSideStripeGeometry(),
    sneakerHeelTab: new THREE.CapsuleGeometry(0.020, 0.042, 4, 8),
    sneakerLace: new THREE.CapsuleGeometry(0.0038, 0.050, 4, 6),
    blobShadow: new THREE.CircleGeometry(0.42, 14),
  };
  return sharedCharGeos;
}

// Shared cached soft radial ground contact shadow material (headless-safe!)
let sharedCharShadowMat = null;
export function getSharedCharacterShadowMaterial() {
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

// Passers-by each get their own height, skin, hair and clothes; the same name always looks the same.
export function streetLook(name) {
  let seed = hashString(name);
  const pick = (list) => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) >>> 0;
    return list[(seed >>> 8) % list.length];
  };
  const female = pick([true, false]);
  const skirt = female && pick([true, false]);
  const pants = pick(['#2f4a73', '#e9e2d0', '#23262f', '#8a6f4d', '#6f8fae', '#f2f2ee']);
  return {
    female,
    skirt,
    top: female ? pick(['tee', 'plain']) : pick(['tee', 'plain', 'open', 'open']),
    jacket: pick(['#ff7d9c', '#38b6c4', '#ffd35c', '#f5f1e6', '#7d6bd6', '#ff8a4c', '#5fbf8a', '#d8433f', '#2f5d9b', '#c9b18a']),
    shirt: pick(['#ffffff', '#1f2430', '#ffe08a', '#ff6fa3', '#79d8de']),
    pants,
    accent: pick(['#ff2a85', '#00b8c4', '#ffb020', '#2f5d9b']),
    skin: pick(['#f3cba8', '#e2ab80', '#c68b5f', '#9a6440', '#6f452c']),
    hair: pick(['#17120f', '#2e1d13', '#5a3820', '#a9702f', '#dcb468', '#8a8580']),
    hairStyle: female ? 'long' : pick(['buzz', 'slickback', 'afro', 'pompadour', 'bald', 'buzz']),
    shorts: !skirt && pick([true, false, false]),
    longSleeve: pick([true, false, false]),
    shades: pick([true, false, false]),
    height: pick([0.95, 0.98, 1, 1.03, 1.06]) * (female ? 0.95 : 1),
  };
}

// 100% Procedural Stylized 1986 Solmar Human Character Rig
// Sculpted anatomical LatheGeometry limbs, Night Courier tucked Hawaiian shirt & open V-collar,
// Bram Okafor / Augustin Thorne pastel 80s linen blazer, SPD khaki uniform & SWAT tactical armor,
// gold Cuban chain + medallion, wristwatch, sculpted pompadour hair, gold-bridge aviator shades,
// sculpted 80s high-top sneakers & detailed 3D weapons.
export class CharacterRig {
  constructor({
    nickname,
    outfitId,
    hairStyle = 'pompadour',
    hairColor = null,
    accessory = 'aviators',
    isLocal = false,
    isHost = false,
    role = 'player',
    look = null, // a passer-by's own build and clothes, from streetLook()
  }) {
    this.outfit = getOutfitById(outfitId);
    this.hairStyle = look?.hairStyle || (typeof hairStyle === 'string' && hairStyle ? hairStyle : 'pompadour');
    this.hairColor = typeof hairColor === 'string' && hairColor ? hairColor : null;
    this.accessory = typeof accessory === 'string' && accessory ? accessory : 'aviators';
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
    const palette = look
      ? { ...this.outfit, ...look }
      : isSwat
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

    const isCourier = !isPolice && !isSwat && !isSyndicate && effectiveOutfitId === 'tommy-hawaiian';
    const isViceWhite = !isPolice && !isSwat && effectiveOutfitId === 'vice-white';
    const isBiker = !isPolice && !isSwat && effectiveOutfitId === 'biker-leather';
    const isTuxedo = !isPolice && !isSwat && effectiveOutfitId === 'tuxedo-boss';
    const isBeach = !isPolice && !isSwat && effectiveOutfitId === 'beach-shorts';
    const isGolf = !isPolice && !isSwat && effectiveOutfitId === 'golf-club';
    const textureStyle = isCourier
      ? 'courier'
      : isViceWhite
      ? 'vice-white'
      : isPolice
      ? 'vcpd'
      : isSwat
      ? 'swat'
      : 'tailored';

    const resolvedHairStyle = this.hairStyle;
    const resolvedAccessory = this.accessory;
    const wearsShades = look
      ? look.shades
      : isSwat
      ? false
      : resolvedAccessory === 'none' || resolvedAccessory === 'neon-visor'
      ? false
      : role !== 'citizen' || hashString(nickname || effectiveOutfitId || 'vc') % 3 !== 0;

    // Shared cached CanvasTextures (do NOT track in rig.disposables since cached globally!)
    const fabricTex = look ? null : getCachedOutfitTexture(effectiveOutfitId, {
      jacketHex: palette.jacket,
      shirtHex: palette.shirt,
      style: textureStyle,
    });
    const isJeans = look ? palette.pants === '#2f4a73' : effectiveOutfitId === 'sunset-gold' || isBiker;
    const denimTex = look && !isJeans ? null : getCachedDenimTexture(palette.pants, isJeans);

    const jacketMat = track(
      new THREE.MeshStandardMaterial({
        color: fabricTex ? '#ffffff' : palette.jacket,
        map: fabricTex || null,
        roughness: look ? 0.8 : isBiker ? 0.26 : isCourier || isPolice ? 0.58 : isSwat ? 0.72 : 0.42,
        metalness: look ? 0 : isBiker ? 0.24 : isCourier || isPolice ? 0.04 : isSwat ? 0.14 : 0.10,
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
    const sneakerBaseColor = isPolice || isSwat || isBiker || isTuxedo
      ? '#111827'
      : isGolf
      ? '#f5d0fe'
      : isBeach
      ? '#ffffff'
      : '#f8fafc';
    const shoesMat = track(
      new THREE.MeshStandardMaterial({ color: sneakerBaseColor, roughness: 0.34, metalness: 0.08 })
    );
    const shoeStripeMat = track(
      new THREE.MeshStandardMaterial({
        color: isPolice || isSwat ? '#1e293b' : isCourier ? '#ffb020' : palette.accent || palette.shoes,
        roughness: 0.35,
      })
    );
    const soleMat = track(
      new THREE.MeshStandardMaterial({ color: isPolice || isSwat || isTuxedo ? '#09090b' : '#eef2f6', roughness: 0.68 })
    );
    const outsoleMat = track(
      new THREE.MeshStandardMaterial({ color: isPolice || isSwat || isBiker ? '#050507' : '#334155', roughness: 0.86 })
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
    const resolvedHairColor = this.hairColor || palette.hair;
    const hairMat = track(
      new THREE.MeshStandardMaterial({
        color: resolvedHairColor,
        roughness: resolvedHairStyle === 'slickback' ? 0.14 : resolvedHairStyle === 'buzz' ? 0.62 : 0.28,
        metalness: resolvedHairStyle === 'slickback' ? 0.26 : 0.16,
      })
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
        color: isCourier ? '#3b2314' : '#141418',
        roughness: 0.42,
        metalness: 0.22,
      })
    );
    const shadesFrameMat = track(
      new THREE.MeshStandardMaterial({
        color: isViceWhite || isCourier ? '#eab308' : '#e2e8f0',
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
    const legMat = look?.skirt ? skinMat : pantsMat;
    const calfMat = look?.skirt || look?.shorts ? skinMat : pantsMat;
    const slim = look?.female ? 0.86 : 1;
    if (look) {
      this.group.scale.setScalar(look.height);
      // What FarPeople needs to draw this one from far away
      this.streetColors = {
        top: jacketMat.color,
        skin: skinMat.color,
        hair: resolvedHairStyle === 'bald' ? skinMat.color : hairMat.color,
        legs: new THREE.Color(palette.pants),
        who: [look.skirt ? 2 : look.shorts ? 1 : 0, look.longSleeve ? 1 : 0, (look.female ? 1 : 0) + (look.skirt ? 2 : 0)],
      };
    }

    // === SCULPTED PELVIS & BELTED WAIST ===
    const pelvis = new THREE.Mesh(g.pelvis, pantsMat);
    pelvis.position.y = 0.945;
    this.bodyPivot.add(pelvis);

    const belt = new THREE.Mesh(g.belt, beltMat);
    belt.position.y = 1.028;
    this.bodyPivot.add(belt);

    const buckleMat = isCourier || isViceWhite || isPolice ? goldMat : silverMat;
    const buckle = new THREE.Mesh(g.buckle, buckleMat);
    buckle.position.set(0, 1.028, 0.122);
    // Under an untucked top the buckle would stick out through the cloth
    if (isCourier || isPolice || isSwat || (look?.female && !look.skirt)) this.bodyPivot.add(buckle);

    // Belt keepers around waist
    for (const [lx, lz, ry] of [
      [-0.122, 0.086, -0.5],
      [0.122, 0.086, 0.5],
      [-0.122, -0.086, 0.5],
      [0.122, -0.086, -0.5],
    ]) {
      const loop = new THREE.Mesh(g.beltLoop, pantsMat);
      loop.position.set(lx, 1.028, lz);
      loop.rotation.y = ry;
      this.bodyPivot.add(loop);
    }

    if (isPolice || isSwat) {
      // Tactical duty belt rounded radio pouch & molded holster
      const pouchL = new THREE.Mesh(g.swatPouch, beltMat);
      pouchL.position.set(-0.184, 1.010, 0.022);
      pouchL.rotation.y = Math.PI / 2;
      const holsterR = new THREE.Mesh(g.swatPouch, beltMat);
      holsterR.scale.set(1.05, 1.25, 1.2);
      holsterR.position.set(0.188, 0.975, 0.012);
      holsterR.rotation.y = Math.PI / 2;
      this.bodyPivot.add(pouchL, holsterR);
    }

    // === SCULPTED ATHLETIC TORSO & SHOULDER CAPS ===
    const torso = new THREE.Mesh(g.torso, jacketMat);
    torso.position.y = 1.020;
    torso.scale.set(slim, 1, look?.female ? 0.93 : 1);
    torso.receiveShadow = true;
    this.bodyPivot.add(torso);

    const shoulderYoke = new THREE.Mesh(g.shoulderYoke, jacketMat);
    shoulderYoke.rotation.z = Math.PI / 2;
    shoulderYoke.position.set(0, 1.472, -0.004);
    shoulderYoke.scale.set(slim, slim, slim);
    this.bodyPivot.add(shoulderYoke);

    const seamMat = isPolice ? oliveBrownMat : jacketMat;
    const seamL = new THREE.Mesh(g.shoulderSeam, seamMat);
    seamL.position.set(-0.208 * slim, 1.470, -0.004);
    seamL.scale.x = -1;
    const seamR = new THREE.Mesh(g.shoulderSeam, seamMat);
    seamR.position.set(0.208 * slim, 1.470, -0.004);
    this.bodyPivot.add(seamL, seamR);

    if (isSwat) {
      // Dark tactical SWAT ballistic plate-carrier vest + chest pouches + radio mic
      const vest = new THREE.Mesh(g.swatVest, swatArmorMat);
      vest.position.set(0, 1.022, 0.004);
      this.bodyPivot.add(vest);

      for (const px of [-0.092, 0, 0.092]) {
        const mag = new THREE.Mesh(g.swatPouch, swatArmorMat);
        mag.position.set(px, 1.20, 0.162);
        this.bodyPivot.add(mag);
      }

      const chestPatch = new THREE.Mesh(g.pocketFlap, shoeStripeMat);
      chestPatch.position.set(0.075, 1.41, 0.160);
      const collar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.080, 0.018, 8, 14)),
        swatArmorMat
      );
      collar.rotation.x = Math.PI / 2 + 0.14;
      collar.position.set(0, 1.525, 0.0);
      this.bodyPivot.add(chestPatch, collar);
    } else if (isPolice) {
      // Authentic 1986 Florida / Solmar Khaki short-sleeve uniform details
      const tie = new THREE.Mesh(g.neckTie, oliveBrownMat);
      tie.position.set(0, 1.36, 0.152);
      tie.rotation.x = -0.04;
      const tieClip = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.0045, 0.030, 4, 6)), goldMat);
      tieClip.rotation.z = Math.PI / 2;
      tieClip.position.set(0, 1.33, 0.160);

      const collarL = new THREE.Mesh(g.campCollarL, oliveBrownMat);
      collarL.scale.set(0.75, 0.72, 0.9);
      collarL.position.set(-0.020, 1.508, 0.106);
      collarL.rotation.set(-0.20, -0.24, 0.06);
      const collarR = new THREE.Mesh(g.campCollarR, oliveBrownMat);
      collarR.scale.set(0.75, 0.72, 0.9);
      collarR.position.set(0.020, 1.508, 0.106);
      collarR.rotation.set(-0.20, 0.24, -0.06);

      const pocketL = new THREE.Mesh(g.pocketPouch, shirtMat);
      pocketL.position.set(-0.108, 1.36, 0.148);
      const pocketR = new THREE.Mesh(g.pocketPouch, shirtMat);
      pocketR.position.set(0.108, 1.36, 0.148);

      const flapL = new THREE.Mesh(g.pocketFlap, oliveBrownMat);
      flapL.position.set(-0.108, 1.398, 0.152);
      const flapR = new THREE.Mesh(g.pocketFlap, oliveBrownMat);
      flapR.position.set(0.108, 1.398, 0.152);

      const epL = new THREE.Mesh(g.epaulette, oliveBrownMat);
      epL.rotation.z = Math.PI / 2 + 0.14;
      epL.position.set(-0.178, 1.535, 0);
      const epR = new THREE.Mesh(g.epaulette, oliveBrownMat);
      epR.rotation.z = Math.PI / 2 - 0.14;
      epR.position.set(0.178, 1.535, 0);

      // Shiny gold 6-point SPD chest badge + nameplate
      const badge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 6)), goldMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(-0.108, 1.438, 0.160);
      const badgeCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.016, 10)), vcpdGreenMat);
      badgeCore.rotation.x = Math.PI / 2;
      badgeCore.position.set(-0.108, 1.438, 0.161);
      const namePlate = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.007, 0.048, 4, 6)), goldMat);
      namePlate.rotation.z = Math.PI / 2;
      namePlate.position.set(0.108, 1.428, 0.155);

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
    } else if (look && look.top !== 'open') {
      const hem = new THREE.Mesh(look.skirt ? g.skirt : g.blazerHem, look.skirt || !look.female ? jacketMat : pantsMat);
      hem.position.y = look.skirt ? 0.99 : 0.93;
      hem.scale.x = look.skirt ? 1 : slim;
      const neckline = new THREE.Mesh(g.neckline, look.top === 'tee' ? shirtMat : jacketMat);
      neckline.rotation.x = Math.PI / 2 + 0.2;
      neckline.position.set(0, 1.536, 0.008);
      this.bodyPivot.add(hem, neckline);
      if (look.top === 'tee') {
        const stripe = new THREE.Mesh(g.chestStripe, shirtMat);
        stripe.position.y = 1.02;
        stripe.scale.copy(torso.scale);
        this.bodyPivot.add(stripe);
      }
    } else if (isCourier) {
      // Night courier jacket: high closed collar, full amber zip and a dispatch radio on the shoulder
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.1, 0.075, 16, 1, true)), jacketMat);
      collar.material.side = THREE.DoubleSide;
      collar.position.set(0, 1.535, 0.002);
      const amberMat = track(
        new THREE.MeshStandardMaterial({ color: '#ffb020', emissive: '#ffb020', emissiveIntensity: 0.25, roughness: 0.5 })
      );
      const zip = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.42, 0.012)), amberMat);
      zip.position.set(0, 1.26, 0.15);
      const radio = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.085, 0.032)), amberMat);
      radio.position.set(0.135, 1.42, 0.125);
      this.bodyPivot.add(collar, zip, radio);
    } else {
      // Tailored 1980s 80s Blazer (Bram Okafor / Augustin Thorne white/lavender suit or Syndicate mob suit)
      const blazerHem = new THREE.Mesh(g.blazerHem, jacketMat);
      blazerHem.position.y = 0.930;

      const innerShirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.064, 0.43, 12)), shirtMat);
      innerShirt.scale.set(1.12, 1, 0.48);
      innerShirt.position.set(0, 1.275, 0.132);

      const chestSkin = new THREE.Mesh(track(new THREE.ConeGeometry(0.062, 0.125, 10)), skinMat);
      chestSkin.rotation.x = Math.PI - 0.24;
      chestSkin.scale.set(1.0, 1.0, 0.42);
      chestSkin.position.set(0, 1.488, 0.132);

      // Sculpted notched 80s blazer lapels (zero BoxGeometry slabs!)
      const lapelL = new THREE.Mesh(g.blazerLapelL, jacketMat);
      lapelL.position.set(-0.036, 1.365, 0.156);
      lapelL.rotation.set(-0.08, -0.20, 0.06);
      const lapelR = new THREE.Mesh(g.blazerLapelR, jacketMat);
      lapelR.position.set(0.036, 1.365, 0.156);
      lapelR.rotation.set(-0.08, 0.20, -0.06);

      const backCollar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.078, 0.019, 8, 14, Math.PI * 1.1)),
        jacketMat
      );
      backCollar.rotation.set(Math.PI / 2 + 0.16, 0, Math.PI * 0.95);
      backCollar.position.set(0, 1.532, -0.004);

      const pocketSq = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.0085, 0.036, 4, 6)), shirtMat);
      pocketSq.rotation.z = Math.PI / 2 + 0.08;
      pocketSq.position.set(-0.118, 1.395, 0.158);

      const chain = new THREE.Mesh(track(new THREE.TorusGeometry(0.068, 0.007, 8, 18, Math.PI)), goldMat);
      chain.rotation.set(0.24, 0, Math.PI);
      chain.position.set(0, 1.504, 0.120);

      this.bodyPivot.add(blazerHem, innerShirt, chestSkin, lapelL, lapelR, backCollar, pocketSq, chain);

      if (isTuxedo) {
        const bowL = new THREE.Mesh(track(new THREE.ConeGeometry(0.016, 0.032, 6)), goldMat);
        bowL.rotation.z = -Math.PI / 2;
        bowL.position.set(-0.016, 1.504, 0.148);
        const bowR = new THREE.Mesh(track(new THREE.ConeGeometry(0.016, 0.032, 6)), goldMat);
        bowR.rotation.z = Math.PI / 2;
        bowR.position.set(0.016, 1.504, 0.148);
        const bowKnot = new THREE.Mesh(track(new THREE.SphereGeometry(0.010, 8, 6)), goldMat);
        bowKnot.position.set(0, 1.504, 0.152);
        this.bodyPivot.add(bowL, bowR, bowKnot);
      }
    }

    // Miami 24K Gold Chain accessory (heavy Cuban links + diamond medallion over chest)
    if (!isSwat && !isPolice && resolvedAccessory === 'gold-chain') {
      const cubanChain = new THREE.Mesh(g.cubanChain, goldMat);
      cubanChain.rotation.set(0.32, 0, Math.PI * 0.91);
      cubanChain.position.set(0, 1.498, 0.118);

      const cubanLoop = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.014, 0.004, 6, 12)),
        goldMat
      );
      cubanLoop.position.set(0, 1.414, 0.158);

      const cubanMedallion = new THREE.Mesh(g.cubanMedallion, goldMat);
      cubanMedallion.scale.set(1.0, 1.25, 0.45);
      cubanMedallion.position.set(0, 1.388, 0.162);

      const cubanGem = new THREE.Mesh(
        track(new THREE.OctahedronGeometry(0.010, 0)),
        track(
          new THREE.MeshStandardMaterial({
            color: '#00f0ff',
            emissive: '#00f0ff',
            emissiveIntensity: 0.9,
            metalness: 0.3,
            roughness: 0.1,
          })
        )
      );
      cubanGem.scale.set(0.9, 1.1, 0.5);
      cubanGem.position.set(0, 1.388, 0.171);
      this.bodyPivot.add(cubanChain, cubanLoop, cubanMedallion, cubanGem);
    }

    // === SCULPTED NECK & 7.5-HEAD ATHLETIC 1986 HERO HEAD ===
    const neck = new THREE.Mesh(g.neck, skinMat);
    neck.position.set(0, 1.592, 0.004);
    this.bodyPivot.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.695, 0.008);
    this.bodyPivot.add(this.headGroup);

    const cranium = new THREE.Mesh(g.cranium, skinMat);
    cranium.scale.set(0.88, 1.04, 1.06);
    cranium.position.set(0, 0.032, -0.008);

    const jaw = new THREE.Mesh(g.jaw, skinMat);
    jaw.position.set(0, 0.0, 0.006);
    this.headGroup.add(cranium, jaw);

    const nose = new THREE.Mesh(g.nose, skinMat);
    nose.position.set(0, -0.002, 0.088);
    this.headGroup.add(nose);

    const browL = new THREE.Mesh(g.brow, hairMat);
    browL.rotation.z = Math.PI / 2 - 0.10;
    browL.position.set(-0.034, 0.036, 0.097);
    const browR = new THREE.Mesh(g.brow, hairMat);
    browR.rotation.z = Math.PI / 2 + 0.10;
    browR.position.set(0.034, 0.036, 0.097);

    const eyeWL = new THREE.Mesh(g.eyeWhite, eyeWhiteMat);
    eyeWL.scale.set(1.25, 0.8, 0.62);
    eyeWL.position.set(-0.033, 0.014, 0.095);
    const eyeWR = eyeWL.clone();
    eyeWR.position.x = 0.033;

    const pupilL = new THREE.Mesh(g.eyePupil, eyePupilMat);
    pupilL.scale.set(1.0, 1.0, 0.6);
    pupilL.position.set(-0.033, 0.014, 0.1025);
    const pupilR = pupilL.clone();
    pupilR.position.x = 0.033;

    const mouthShadow = new THREE.Mesh(g.mouth, mouthShadowMat);
    mouthShadow.rotation.z = Math.PI / 2;
    mouthShadow.position.set(0, -0.058, 0.092);
    this.headGroup.add(browL, browR, mouthShadow);
    if (!wearsShades) this.headGroup.add(eyeWL, eyeWR, pupilL, pupilR);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(g.ear, skinMat);
      ear.scale.set(0.36, 1.15, 0.78);
      ear.position.set(side * 0.086, -0.006, -0.008);
      ear.rotation.x = -0.10;
      const earIn = new THREE.Mesh(g.earInner, earInnerMat);
      earIn.scale.set(0.30, 0.96, 0.68);
      earIn.position.set(side * 0.089, -0.008, -0.002);
      earIn.rotation.x = -0.10;
      this.headGroup.add(ear, earIn);
    }

    // Headgear / Sleek Glossy Swept-Back 1980s Pompadour Hair
    if (isSwat) {
      const helmet = new THREE.Mesh(g.swatHelmet, swatArmorMat);
      helmet.position.set(0, 0.014, -0.006);
      const goggles = new THREE.Mesh(g.swatGoggles, shadesLensMat);
      goggles.position.set(0, 0.022, 0.094);
      const goggleStrap = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.098, 0.010, 6, 18)),
        beltMat
      );
      goggleStrap.rotation.x = Math.PI / 2;
      goggleStrap.position.set(0, 0.026, -0.005);
      this.headGroup.add(helmet, goggles, goggleStrap);
    } else if (isPolice) {
      const sideHair = new THREE.Mesh(track(new THREE.CylinderGeometry(0.090, 0.082, 0.062, 14)), hairMat);
      sideHair.scale.set(0.94, 1, 1.02);
      sideHair.position.set(0, 0.038, -0.018);

      const capBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.096, 0.092, 0.048, 16)), oliveBrownMat);
      capBand.position.set(0, 0.082, -0.004);
      const capCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.116, 0.096, 0.056, 16)), jacketMat);
      capCrown.scale.set(1.0, 1.0, 1.06);
      capCrown.position.set(0, 0.128, -0.010);
      const capBrim = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.098, 0.108, 0.012, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84)),
        beltMat
      );
      capBrim.position.set(0, 0.065, 0.042);
      capBrim.rotation.x = 0.16;
      const capCord = new THREE.Mesh(track(new THREE.TorusGeometry(0.094, 0.005, 6, 16, Math.PI)), goldMat);
      capCord.rotation.x = Math.PI / 2;
      capCord.position.set(0, 0.068, 0.008);
      const capBadge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 6)), goldMat);
      capBadge.rotation.x = Math.PI / 2;
      capBadge.position.set(0, 0.108, 0.104);

      this.headGroup.add(sideHair, capBand, capCrown, capBrim, capCord, capBadge);
    } else if (resolvedHairStyle === 'bald') {
      // Clean Shaved: smooth cranium without hair locks
    } else if (resolvedHairStyle === 'buzz') {
      const buzzCap = new THREE.Mesh(g.buzzHair, hairMat);
      buzzCap.position.set(0, 0.032, -0.008);
      const sbL = new THREE.Mesh(g.sideburn, hairMat);
      sbL.scale.set(0.85, 0.55, 0.85);
      sbL.position.set(-0.082, 0.014, 0.014);
      const sbR = new THREE.Mesh(g.sideburn, hairMat);
      sbR.scale.set(0.85, 0.55, 0.85);
      sbR.position.set(0.082, 0.014, 0.014);
      this.headGroup.add(buzzCap, sbL, sbR);
    } else if (resolvedHairStyle === 'long') {
      const hairShell = new THREE.Mesh(g.hairShell, hairMat);
      hairShell.position.set(0, 0.016, -0.006);
      const back = new THREE.Mesh(g.longHair, hairMat);
      back.scale.set(0.108, 0.175, 0.062);
      back.position.set(0, -0.045, -0.062);
      this.headGroup.add(hairShell, back, new THREE.Mesh(g.hairLockFront, hairMat), new THREE.Mesh(g.hairLockTempleR, hairMat));
      for (const side of [-1, 1]) {
        const fall = new THREE.Mesh(g.longHair, hairMat);
        fall.scale.set(0.026, 0.135, 0.05);
        fall.position.set(side * 0.086, -0.045, -0.012);
        this.headGroup.add(fall);
      }
    } else if (resolvedHairStyle === 'slickback') {
      const hairShell = new THREE.Mesh(g.hairShell, hairMat);
      hairShell.position.set(0, 0.014, -0.008);
      const slickCrest = new THREE.Mesh(g.slickBackCrest, hairMat);
      slickCrest.position.set(0, 0.016, -0.012);
      const lockCrownWave = new THREE.Mesh(g.hairLockCrownWave, hairMat);
      const lockBackFlow = new THREE.Mesh(g.hairLockBackFlow, hairMat);
      const lockNape = new THREE.Mesh(g.hairLockNape, hairMat);
      const sbL = new THREE.Mesh(g.sideburn, hairMat);
      sbL.position.set(-0.084, 0.008, 0.016);
      sbL.rotation.z = 0.08;
      const sbR = new THREE.Mesh(g.sideburn, hairMat);
      sbR.position.set(0.084, 0.008, 0.016);
      sbR.rotation.z = -0.08;
      this.headGroup.add(hairShell, slickCrest, lockCrownWave, lockBackFlow, lockNape, sbL, sbR);
    } else if (resolvedHairStyle === 'afro') {
      const afroCore = new THREE.Mesh(g.afroCore, hairMat);
      afroCore.scale.set(1.06, 0.96, 1.04);
      afroCore.position.set(0, 0.068, -0.018);
      this.headGroup.add(afroCore);
      const puffOffsets = [
        [0, 0.142, -0.014, 1.15],
        [-0.078, 0.118, 0.016, 1.0],
        [0.078, 0.118, 0.016, 1.0],
        [-0.096, 0.068, -0.020, 1.05],
        [0.096, 0.068, -0.020, 1.05],
        [-0.068, 0.088, -0.088, 1.05],
        [0.068, 0.088, -0.088, 1.05],
        [0, 0.056, -0.110, 1.12],
        [0, 0.112, 0.046, 0.92],
      ];
      for (const [px, py, pz, ps] of puffOffsets) {
        const puff = new THREE.Mesh(g.afroPuff, hairMat);
        puff.scale.setScalar(ps);
        puff.position.set(px, py, pz);
        this.headGroup.add(puff);
      }
      const sbL = new THREE.Mesh(g.sideburn, hairMat);
      sbL.position.set(-0.084, 0.008, 0.016);
      const sbR = new THREE.Mesh(g.sideburn, hairMat);
      sbR.position.set(0.084, 0.008, 0.016);
      this.headGroup.add(sbL, sbR);
    } else if (resolvedHairStyle === 'mohawk') {
      const mohawkFin = new THREE.Mesh(g.mohawkFin, hairMat);
      mohawkFin.position.set(0, 0.020, -0.008);
      this.headGroup.add(mohawkFin);
      const spikeSpecs = [
        [0.145, 0.066, 0.44],
        [0.172, 0.020, 0.18],
        [0.176, -0.032, -0.12],
        [0.150, -0.080, -0.46],
        [0.102, -0.112, -0.82],
      ];
      for (const [sy, sz, rx] of spikeSpecs) {
        const spike = new THREE.Mesh(g.mohawkSpike, hairMat);
        spike.position.set(0, sy, sz);
        spike.rotation.x = rx;
        this.headGroup.add(spike);
      }
    } else if (resolvedHairStyle === 'long-wave') {
      const hairShell = new THREE.Mesh(g.hairShell, hairMat);
      hairShell.position.set(0, 0.016, -0.006);
      const lockFront = new THREE.Mesh(g.hairLockFront, hairMat);
      const lockPart = new THREE.Mesh(g.hairLockPart, hairMat);
      const lockTempleR = new THREE.Mesh(g.hairLockTempleR, hairMat);
      const surferWaveL = new THREE.Mesh(g.surferWaveL, hairMat);
      const surferWaveR = new THREE.Mesh(g.surferWaveR, hairMat);
      const surferBackLock = new THREE.Mesh(g.surferBackLock, hairMat);
      const lockBackFlow = new THREE.Mesh(g.hairLockBackFlow, hairMat);
      const lockNape = new THREE.Mesh(g.hairLockNape, hairMat);
      const sbL = new THREE.Mesh(g.sideburn, hairMat);
      sbL.position.set(-0.084, 0.008, 0.016);
      const sbR = new THREE.Mesh(g.sideburn, hairMat);
      sbR.position.set(0.084, 0.008, 0.016);
      this.headGroup.add(
        hairShell,
        lockFront,
        lockPart,
        lockTempleR,
        surferWaveL,
        surferWaveR,
        surferBackLock,
        lockBackFlow,
        lockNape,
        sbL,
        sbR
      );
    } else {
      // Multi-layered swept-back glossy 1980s dark pompadour hair (shell + sculpted crest + 6 feathered wave locks + tapered sideburns)
      const hairShell = new THREE.Mesh(g.hairShell, hairMat);
      hairShell.position.set(0, 0.016, -0.006);

      const pompadourCrest = new THREE.Mesh(g.pompadourCrest, hairMat);
      pompadourCrest.position.set(0, 0.018, -0.004);

      const lockFront = new THREE.Mesh(g.hairLockFront, hairMat);
      const lockPart = new THREE.Mesh(g.hairLockPart, hairMat);
      const lockTempleR = new THREE.Mesh(g.hairLockTempleR, hairMat);
      const lockCrownWave = new THREE.Mesh(g.hairLockCrownWave, hairMat);
      const lockBackFlow = new THREE.Mesh(g.hairLockBackFlow, hairMat);
      const lockNape = new THREE.Mesh(g.hairLockNape, hairMat);

      const sbL = new THREE.Mesh(g.sideburn, hairMat);
      sbL.position.set(-0.084, 0.008, 0.016);
      sbL.rotation.z = 0.08;
      const sbR = new THREE.Mesh(g.sideburn, hairMat);
      sbR.position.set(0.084, 0.008, 0.016);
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

    // Head accessories: Solmar Panama Fedora Hat or Palmetto Beach Neon Visor (emissive materials only)
    if (!isSwat && !isPolice && resolvedAccessory === 'fedora') {
      const fedoraMat = track(
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.58, metalness: 0.05 })
      );
      const ribbonMat = track(
        new THREE.MeshStandardMaterial({
          color: '#ff2a85',
          emissive: '#ff2a85',
          emissiveIntensity: 0.28,
          roughness: 0.42,
        })
      );
      const fedoraGroup = new THREE.Group();
      fedoraGroup.position.set(0, 0.094, -0.004);
      fedoraGroup.rotation.x = -0.06;

      const crown = new THREE.Mesh(g.fedoraCrown, fedoraMat);
      const brim = new THREE.Mesh(g.fedoraBrim, fedoraMat);
      const ribbon = new THREE.Mesh(g.fedoraRibbon, ribbonMat);
      ribbon.scale.set(0.96, 1.0, 1.09);
      ribbon.position.y = 0.012;
      fedoraGroup.add(crown, brim, ribbon);
      this.headGroup.add(fedoraGroup);
    } else if (!isSwat && !isPolice && resolvedAccessory === 'neon-visor') {
      const visorBandMat = track(
        new THREE.MeshStandardMaterial({
          color: '#ff2a85',
          emissive: '#ff2a85',
          emissiveIntensity: 0.7,
          roughness: 0.28,
        })
      );
      const visorBrimMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#00f0ff',
          emissive: '#00f0ff',
          emissiveIntensity: 0.55,
          roughness: 0.12,
          metalness: 0.15,
          transparent: true,
          opacity: 0.76,
        })
      );
      const visorGroup = new THREE.Group();
      visorGroup.position.set(0, 0.052, -0.002);

      const band = new THREE.Mesh(g.neonVisorBand, visorBandMat);
      band.scale.set(0.94, 1.0, 1.08);

      const brim = new THREE.Mesh(g.neonVisorBrim, visorBrimMat);
      brim.position.set(0, -0.006, 0.004);
      brim.rotation.x = 0.18;

      visorGroup.add(band, brim);
      this.headGroup.add(visorGroup);
    }

    // Sharp 1986 Wayfarer-Aviator Sunglasses with Metallic Bridge
    if (wearsShades) {
      const lensL = new THREE.Mesh(g.aviatorLensL, shadesLensMat);
      lensL.position.set(-0.035, 0.014, 0.097);
      lensL.rotation.y = -0.14;
      const lensR = new THREE.Mesh(g.aviatorLensR, shadesLensMat);
      lensR.position.set(0.035, 0.014, 0.097);
      lensR.rotation.y = 0.14;

      const browBar = new THREE.Mesh(g.browBar, shadesFrameMat);
      browBar.rotation.z = Math.PI / 2;
      browBar.position.set(0, 0.032, 0.100);
      const noseBridgeBar = new THREE.Mesh(g.noseBridgeBar, shadesFrameMat);
      noseBridgeBar.position.set(0, 0.019, 0.102);

      const templeL = new THREE.Mesh(g.templeArm, shadesFrameMat);
      templeL.rotation.x = Math.PI / 2;
      templeL.position.set(-0.075, 0.022, 0.046);
      const templeR = new THREE.Mesh(g.templeArm, shadesFrameMat);
      templeR.rotation.x = Math.PI / 2;
      templeR.position.set(0.075, 0.022, 0.046);

      this.headGroup.add(lensL, lensR, browBar, noseBridgeBar, templeL, templeR);
    }

    // === ANATOMICAL LATHEGEOMETRY ARTICULATED ARMS ===
    const buildArm = (xOffset, isLeft) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 1.475, 0);
      shoulder.rotation.z = isLeft ? -0.055 : 0.055;

      const deltoidCap = new THREE.Mesh(g.deltoidCap, jacketMat);
      deltoidCap.scale.set(0.94, 0.96, 1.02);
      shoulder.add(deltoidCap);

      const upper = new THREE.Mesh(g.upperArm, jacketMat);

      const cuff = new THREE.Mesh(g.rolledCuff, jacketMat);
      cuff.position.y = -0.242;
      shoulder.add(cuff);
      if (isPolice && vcpdGreenMat) {
        const patch = new THREE.Mesh(g.pocketFlap, vcpdGreenMat);
        patch.rotation.y = Math.PI / 2;
        patch.scale.set(0.60, 2.0, 0.52);
        patch.position.set(isLeft ? -0.056 : 0.056, -0.080, 0);
        shoulder.add(patch);
      }

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.285, 0);

      const forearmMat = isSwat ? swatArmorMat : look?.longSleeve ? jacketMat : skinMat;
      const elbowCap = new THREE.Mesh(g.elbowJoint, forearmMat);
      const forearm = new THREE.Mesh(g.forearm, forearmMat);
      elbow.add(elbowCap, forearm);

      // Gleaming Gold 1986 Wristwatch on left wrist
      if (isLeft && !isSwat && !look) {
        const watchBand = new THREE.Mesh(g.watchBand, goldMat);
        watchBand.position.y = -0.214;
        const watchBezel = new THREE.Mesh(g.watchBezel, goldMat);
        watchBezel.rotation.z = Math.PI / 2;
        watchBezel.position.set(-0.033, -0.214, 0.006);
        const watchFace = new THREE.Mesh(g.watchFace, shadesLensMat);
        watchFace.rotation.z = Math.PI / 2;
        watchFace.position.set(-0.036, -0.214, 0.006);
        elbow.add(watchBand, watchBezel, watchFace);
      }

      // Sculpted Articulated Hand
      const hand = new THREE.Group();
      hand.position.set(0, -0.265, 0);

      const handMat = isSwat ? beltMat : skinMat;
      const palm = new THREE.Mesh(g.palm, handMat);
      palm.position.y = -0.020;
      const fingers = new THREE.Mesh(g.fingers, handMat);
      fingers.rotation.z = Math.PI / 2;
      fingers.position.set(0, -0.054, 0.010);
      const thumb = new THREE.Mesh(g.thumb, handMat);
      thumb.position.set(isLeft ? 0.024 : -0.024, -0.023, 0.026);
      thumb.rotation.set(0.55, 0, isLeft ? -0.18 : 0.18);
      hand.add(palm, fingers, thumb);

      elbow.add(hand);
      shoulder.add(upper, elbow);
      shoulder.userData.elbow = elbow;
      shoulder.userData.hand = hand;
      return shoulder;
    };

    this.leftArm = buildArm(-0.236 * slim, true);
    this.rightArm = buildArm(0.236 * slim, false);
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

    // Solmar 9mm Pistol (Slot 2)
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

    // Baseball bat, thin at the grip in the hand and thick at the far end
    const batGeo = new THREE.CylinderGeometry(0.036, 0.016, 0.82, 8);
    batGeo.translate(0, 0.33, 0);
    const batMat = new THREE.MeshStandardMaterial({ color: '#c98d4e', roughness: 0.55 });
    this.disposables.push(batGeo, batMat);
    this.batMesh = new THREE.Mesh(batGeo, batMat);
    this.batMesh.position.set(0, -0.09, 0.02);
    this.batMesh.rotation.x = 1.1;
    this.batMesh.visible = false;
    rightHand.add(this.batMesh);

    this.weaponMeshes = {
      bat: this.batMesh,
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
      hip.position.set(xOffset, 0.925, 0);

      const thigh = new THREE.Mesh(g.thigh, legMat);

      const knee = new THREE.Group();
      knee.position.set(0, -0.425, 0);

      const kneeCap = new THREE.Mesh(g.kneeJoint, calfMat);
      kneeCap.scale.set(0.96, 1.0, 1.05);
      const calf = new THREE.Mesh(g.calf, calfMat);

      const hemCuff = new THREE.Mesh(g.pantHemCuff, legMat);
      hemCuff.position.y = look?.shorts ? 0.02 : -0.365;
      if (look?.shorts) hemCuff.scale.set(1.3, 1, 1.3);

      if (isSwat) {
        const pad = new THREE.Mesh(g.kneePad, swatArmorMat);
        pad.position.set(0, 0.0, 0.056);
        knee.add(pad);
      }

      // Sculpted 1980s White Leather High-Top Sneaker (outsole bottom sits cleanly at world y = 0.00)
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0, -0.468, 0.026);

      const midsole = new THREE.Mesh(g.sneakerMidsole, soleMat);
      midsole.position.set(0, 0.003, 0.010);

      const outsole = new THREE.Mesh(g.sneakerOutsole, outsoleMat);
      outsole.position.set(0, -0.020, 0.010);

      const upper = new THREE.Mesh(g.sneakerUpper, shoesMat);
      upper.position.set(0, 0.002, 0.0);

      const sideStripe = new THREE.Mesh(g.sneakerStripe, shoeStripeMat);
      sideStripe.position.set(0, 0.040, 0.007);

      const heelTab = new THREE.Mesh(g.sneakerHeelTab, shoeStripeMat);
      heelTab.rotation.z = Math.PI / 2;
      heelTab.position.set(0, 0.095, -0.096);

      const lace1 = new THREE.Mesh(g.sneakerLace, soleMat);
      lace1.rotation.z = Math.PI / 2;
      lace1.position.set(0, 0.068, 0.062);
      const lace2 = new THREE.Mesh(g.sneakerLace, soleMat);
      lace2.rotation.z = Math.PI / 2;
      lace2.position.set(0, 0.086, 0.040);
      const lace3 = new THREE.Mesh(g.sneakerLace, soleMat);
      lace3.rotation.z = Math.PI / 2;
      lace3.position.set(0, 0.104, 0.020);

      shoeGroup.add(midsole, outsole, upper, sideStripe, heelTab, lace1, lace2, lace3);
      knee.add(kneeCap, calf, hemCuff, shoeGroup);
      hip.add(thigh, knee);
      hip.userData.knee = knee;
      return hip;
    };

    this.leftLeg = buildLeg(-0.102);
    this.rightLeg = buildLeg(0.102);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Soft radial dark ground contact shadow disc (kept as CircleGeometry)
    const blobShadow = new THREE.Mesh(g.blobShadow, getSharedCharacterShadowMaterial());
    blobShadow.rotation.x = -Math.PI / 2;
    blobShadow.position.y = 0.025;
    this.group.add(blobShadow);

    mergeStaticMeshes(this, this.group);
    // Head, torso and limbs leave the picture together, not one by one
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius > 0.07) o.userData.minSize = 0.36;
    });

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

    if (animState === 'dead') {
      // Natural ragdoll/collapsed pose resting cleanly on pavement without floating or sinking
      const kDead = Math.min(1, safeDt * 10);

      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, -Math.PI / 2, kDead);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, 0, kDead);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, 0.08, kDead);
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.16, kDead);

      // Gentle sideways head tilt resting on the ground
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0.12, kDead);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0.34, kDead);
      this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, 0.26, kDead);

      // Naturally splayed arms resting onto pavement
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, 0.25, kDead);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, -0.14, kDead);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, -0.65, kDead);
      if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, -0.25, kDead);

      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 0.25, kDead);
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, 0.16, kDead);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, 0.65, kDead);
      if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, -0.22, kDead);

      // Relaxed, asymmetrically bent knees & splayed legs
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -0.22, kDead);
      this.leftLeg.rotation.z = THREE.MathUtils.lerp(this.leftLeg.rotation.z, -0.16, kDead);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.42, kDead);

      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.06, kDead);
      this.rightLeg.rotation.z = THREE.MathUtils.lerp(this.rightLeg.rotation.z, 0.18, kDead);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.14, kDead);
      return;
    }

    // Cleanly reset transforms modified only by the 'dead' pose when returning to living states
    this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, 0, kLerp);
    this.leftLeg.rotation.z = THREE.MathUtils.lerp(this.leftLeg.rotation.z, 0, kLerp);
    this.rightLeg.rotation.z = THREE.MathUtils.lerp(this.rightLeg.rotation.z, 0, kLerp);

    if (animState === 'sink') {
      // Heavy upright sinking pose when idle in water (NO automatic swimming!)
      this.animTime += safeDt * 2.2;
      const flail = Math.sin(this.animTime * 1.4) * 0.16;
      const sway = Math.cos(this.animTime * 1.1) * 0.08;

      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.08 + sway * 0.4, kSlow);
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.0, kSlow);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, sway, kSlow);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, sway * 0.7, kSlow);

      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, -0.32 + flail * 0.3, kSlow);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, sway * 1.5, kSlow);

      // Arms drift upward heavily as the body sinks downward
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -2.25 + flail, kSlow);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, 0.15, kSlow);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, -0.52 - flail * 0.5, kSlow);
      if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, -0.45, kSlow);

      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.25 - flail, kSlow);
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, -0.15, kSlow);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, 0.52 + flail * 0.5, kSlow);
      if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, -0.45, kSlow);

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.18 + flail * 0.5, kSlow);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.10 - flail * 0.5, kSlow);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.35, kSlow);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.28, kSlow);
      return;
    }

    if (animState === 'swim') {
      // Smooth 3D freestyle crawl stroke: prone float aligned to the -0.78m ocean waterline!
      const swimRate = speed > 0.4 ? Math.min(9.5, 4.8 + speed * 0.65) : 5.4;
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
        0.95 + Math.sin(this.animTime * 2) * 0.032,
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
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, -0.065, kLerp);
        if (leftElbow) {
          const lBend = isSprint ? -0.98 - Math.max(0, swing) * 0.35 : -0.28 - Math.max(0, swing) * 0.25;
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
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, 0.065, kLerp);
        if (rightElbow) {
          const rBend = isSprint ? -0.98 - Math.max(0, -swing) * 0.35 : -0.28 - Math.max(0, -swing) * 0.25;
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
        isTwoHanded ? aimLeftX + breath * 0.45 : -0.04 + breath * 0.8,
        kLerp
      );
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, isTwoHanded ? aimLeftY : 0.05, kLerp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        isTwoHanded ? aimLeftZ : -0.055 - breath * 0.25,
        kLerp
      );
      if (leftElbow) {
        leftElbow.rotation.x = THREE.MathUtils.lerp(
          leftElbow.rotation.x,
          isTwoHanded ? aimLeftElbowX : -0.16 + breath * 0.6,
          kLerp
        );
      }

      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? aimRightX + breath * 0.35 : -0.04 - breath * 0.7,
        kLerp
      );
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, holdingGun ? aimRightY : -0.05, kLerp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        holdingGun ? aimRightZ : 0.055 + breath * 0.25,
        kLerp
      );
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(
          rightElbow.rotation.x,
          holdingGun ? aimRightElbowX : -0.16 - breath * 0.6,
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
