import * as THREE from 'three';

// Generates rich procedural Canvas PBR textures & a Sunset PMREM reflection environment map
// (zero external downloads, instant load, huge visual quality boost!)

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function createSunsetEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const [canvas, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#120836');
  grad.addColorStop(0.28, '#5f1c7a');
  grad.addColorStop(0.46, '#ff4d8d');
  grad.addColorStop(0.54, '#ffb35c');
  grad.addColorStop(0.62, '#281d45');
  grad.addColorStop(1.0, '#0e0a1f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Bright sun specular hotspot
  const sunRad = ctx.createRadialGradient(380, 118, 4, 380, 118, 65);
  sunRad.addColorStop(0, 'rgba(255, 245, 180, 1)');
  sunRad.addColorStop(0.4, 'rgba(255, 130, 90, 0.7)');
  sunRad.addColorStop(1, 'rgba(255, 42, 133, 0)');
  ctx.fillStyle = sunRad;
  ctx.fillRect(0, 0, 512, 256);

  // Cyan neon city reflection band on opposite side
  const cyanRad = ctx.createRadialGradient(120, 132, 6, 120, 132, 95);
  cyanRad.addColorStop(0, 'rgba(0, 240, 255, 0.75)');
  cyanRad.addColorStop(1, 'rgba(0, 240, 255, 0)');
  ctx.fillStyle = cyanRad;
  ctx.fillRect(0, 0, 512, 256);

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const rt = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return rt;
}

export function createAsphaltTextures() {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#201c2d';
  ctx.fillRect(0, 0, 512, 512);

  // Fine asphalt stone aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73 + (i % 13) * 19) % 512;
    const y = (i * 137 + (i % 7) * 29) % 512;
    const shade = i % 3 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle darker tire wear tracks in lanes
  ctx.fillStyle = 'rgba(8, 5, 18, 0.28)';
  ctx.fillRect(72, 0, 32, 512);
  ctx.fillRect(150, 0, 32, 512);
  ctx.fillRect(330, 0, 32, 512);
  ctx.fillRect(408, 0, 32, 512);

  // Crisp outer shoulder lines
  ctx.fillStyle = 'rgba(241, 245, 249, 0.8)';
  ctx.fillRect(18, 0, 7, 512);
  ctx.fillRect(487, 0, 7, 512);

  // Double yellow Miami boulevard center lines
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(244, 0, 8, 512);
  ctx.fillRect(260, 0, 8, 512);

  // Dashed white lane dividers
  ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(130, y, 6, 56);
    ctx.fillRect(376, y, 6, 56);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createSidewalkTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9e8fb2';
  ctx.fillRect(0, 0, 256, 256);

  // Art Deco paved concrete slabs + subtle pink/teal terrazzo speckles
  ctx.strokeStyle = 'rgba(30, 20, 50, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(20,10,40,0.1)';
    ctx.fillRect((i * 47) % 256, (i * 83) % 256, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBeachSandTexture() {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#e7c58c';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle wind-swept sand ripples
  for (let y = 0; y < 512; y += 10) {
    ctx.fillStyle = 'rgba(255, 240, 205, 0.14)';
    ctx.fillRect(0, y, 512, 4);
    ctx.fillStyle = 'rgba(180, 128, 72, 0.09)';
    ctx.fillRect(0, y + 5, 512, 3);
  }
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,250,235,0.22)' : 'rgba(155,105,58,0.16)';
    ctx.fillRect((i * 61) % 512, (i * 113) % 512, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArtDecoFacadeTexture(baseHex, isSkyscraper) {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Stucco plaster grain
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect((i * 89) % 512, (i * 151) % 512, 3, 3);
  }

  // Vertical Art Deco architectural pilasters (fluted ribs)
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let x = 0; x < 512; x += 64) {
    ctx.fillRect(x, 0, 6, 512);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x + 6, 0, 3, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
  }

  // Floor ledges / balcony cornices
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(0, y, 512, 5);
    ctx.fillStyle = 'rgba(15,8,35,0.28)';
    ctx.fillRect(0, y + 5, 512, 4);
  }

  // Recessed glass windows with blinds, glowing evening rooms & sunset sky reflections
  const cols = isSkyscraper ? 8 : 6;
  const rows = 8;
  const cellW = 512 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = col * cellW + 10;
      const wy = r * cellH + 14;
      const ww = cellW - 20;
      const wh = cellH - 22;

      // Dark recessed window frame
      ctx.fillStyle = '#140e24';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      const seed = (r * 37 + col * 19 + baseHex.charCodeAt(1)) % 13;
      const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (seed < 3) {
        g.addColorStop(0, '#ffd88a');
        g.addColorStop(1, '#f59e0b');
      } else if (seed === 4) {
        g.addColorStop(0, '#67e8f9');
        g.addColorStop(1, '#0891b2');
      } else if (seed === 5) {
        g.addColorStop(0, '#f472b6');
        g.addColorStop(1, '#9d174d');
      } else {
        g.addColorStop(0, isSkyscraper ? '#2b2458' : '#31264d');
        g.addColorStop(1, '#120d26');
      }
      ctx.fillStyle = g;
      ctx.fillRect(wx, wy, ww, wh);

      // Venetian blind lines & glass sheen diagonal
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(wx, wy, ww, 4);
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx + ww * 0.45, wy);
      ctx.lineTo(wx + ww * 0.62, wy);
      ctx.lineTo(wx + ww * 0.18, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Balcony railing bar on Art Deco hotels
      if (!isSkyscraper) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(wx - 3, wy + wh - 8, ww + 6, 3);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPalmBarkTexture() {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#755641';
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#573c2b';
    ctx.fillRect(0, y, 128, 5);
    ctx.fillStyle = '#8f6c54';
    ctx.fillRect(0, y + 5, 128, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createOutfitFabricTexture(baseHex, patternHex, isHawaiian) {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  if (isHawaiian) {
    // Classic 1986 Tommy Vercetti tropical palm-leaf print!
    ctx.fillStyle = patternHex;
    for (let i = 0; i < 18; i++) {
      const cx = (i * 37) % 128;
      const cy = (i * 53) % 128;
      for (let a = 0; a < 5; a++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((a * Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(7, 0, 8, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  } else {
    // Crisp 80s tailored pinstripe / linen weave
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = 0; x < 128; x += 8) {
      ctx.fillRect(x, 0, 1, 128);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 0; y < 128; y += 6) {
      ctx.fillRect(0, y, 128, 1);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
