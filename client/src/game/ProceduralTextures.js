import * as THREE from 'three';

// Generates rich procedural Canvas PBR textures & a Sunset PMREM reflection environment map
// (100% original procedural canvas art — zero external downloads, instant load, crisp 1986 Vice City look!)

const canvasCache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function getCachedCanvas(key, w, h, drawFn) {
  let c = canvasCache.get(key);
  if (!c) {
    const [canvas, ctx] = makeCanvas(w, h);
    drawFn(ctx, w, h);
    canvasCache.set(key, canvas);
    c = canvas;
  }
  return c;
}

export function createSunsetEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const [canvas, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#187bc2');
  grad.addColorStop(0.26, '#58b4e3');
  grad.addColorStop(0.44, '#ff9d8c');
  grad.addColorStop(0.52, '#ffd98a');
  grad.addColorStop(0.6, '#c4a882');
  grad.addColorStop(1.0, '#3c404a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Bright golden Miami sun specular hotspot
  const sunRad = ctx.createRadialGradient(380, 118, 4, 380, 118, 72);
  sunRad.addColorStop(0, 'rgba(255, 252, 215, 1)');
  sunRad.addColorStop(0.4, 'rgba(255, 198, 120, 0.78)');
  sunRad.addColorStop(1, 'rgba(255, 130, 110, 0)');
  ctx.fillStyle = sunRad;
  ctx.fillRect(0, 0, 512, 256);

  // Soft pastel turquoise ocean bounce reflection
  const oceanRad = ctx.createRadialGradient(130, 136, 8, 130, 136, 105);
  oceanRad.addColorStop(0, 'rgba(84, 224, 238, 0.55)');
  oceanRad.addColorStop(1, 'rgba(84, 224, 238, 0)');
  ctx.fillStyle = oceanRad;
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
  // Sun-baked 1986 Miami charcoal-gray asphalt (NOT dark purple!)
  ctx.fillStyle = '#3f424a';
  ctx.fillRect(0, 0, 512, 512);

  // Fine sunlit stone aggregate grain
  for (let i = 0; i < 7500; i++) {
    const x = (i * 73 + (i % 13) * 19) % 512;
    const y = (i * 137 + (i % 7) * 29) % 512;
    const shade = i % 3 === 0 ? 'rgba(255,250,240,0.08)' : 'rgba(18,20,24,0.14)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle weathered tire wear tracks in driving lanes
  ctx.fillStyle = 'rgba(22, 24, 30, 0.22)';
  ctx.fillRect(72, 0, 32, 512);
  ctx.fillRect(150, 0, 32, 512);
  ctx.fillRect(330, 0, 32, 512);
  ctx.fillRect(408, 0, 32, 512);

  // Crisp weathered white outer shoulder lines
  ctx.fillStyle = 'rgba(244, 244, 240, 0.85)';
  ctx.fillRect(18, 0, 7, 512);
  ctx.fillRect(487, 0, 7, 512);

  // Authentic Florida double yellow centerlines
  ctx.fillStyle = '#f4b938';
  ctx.fillRect(244, 0, 8, 512);
  ctx.fillRect(260, 0, 8, 512);

  // Dashed white lane dividers
  ctx.fillStyle = 'rgba(248, 248, 244, 0.8)';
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
  // Warm sunlit Miami cream-sandstone concrete sidewalk
  ctx.fillStyle = '#dcd0bc';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle sunlit warm concrete expansion joints
  ctx.strokeStyle = 'rgba(110, 96, 80, 0.36)';
  ctx.lineWidth = 2.5;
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
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,244,0.18)' : 'rgba(120,102,82,0.1)';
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

  // Sun-warmed Miami Beach Art Deco stucco plaster grain
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,244,0.06)' : 'rgba(60,40,30,0.045)';
    ctx.fillRect((i * 89) % 512, (i * 151) % 512, 3, 3);
  }

  // Crisp Art Deco vertical stucco pilasters
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(255,252,245,0.22)';
    ctx.fillRect(x, 0, 7, 512);
    ctx.fillStyle = 'rgba(40,30,45,0.12)';
    ctx.fillRect(x + 7, 0, 3, 512);
  }

  // Signature Miami Beach Art Deco white horizontal "eyebrow" window ledges & shadow bands
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = isSkyscraper ? 'rgba(220,235,250,0.25)' : '#fff9f0';
    ctx.fillRect(0, y, 512, 6);
    ctx.fillStyle = 'rgba(28,24,38,0.22)';
    ctx.fillRect(0, y + 6, 512, 4);
  }

  // Authentic architectural tinted glass windows (NO cartoon rainbow cyan/magenta checkerboard!)
  const cols = isSkyscraper ? 8 : 5;
  const rows = 8;
  const cellW = 512 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = col * cellW + (isSkyscraper ? 7 : 13);
      const wy = r * cellH + 15;
      const ww = cellW - (isSkyscraper ? 14 : 26);
      const wh = cellH - 23;

      // Crisp cream-white Art Deco outer window trim frame
      ctx.fillStyle = isSkyscraper ? '#2b364d' : '#fff8ee';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      ctx.fillStyle = '#182433';
      ctx.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);

      const seed = (r * 37 + col * 19 + baseHex.charCodeAt(1)) % 14;
      const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (seed < 3) {
        // Warm golden tungsten-lit hotel room (~21% of windows)
        g.addColorStop(0, '#ffe8b0');
        g.addColorStop(0.65, '#f0b868');
        g.addColorStop(1, '#c8833e');
      } else if (isSkyscraper) {
        // 1980s Miami Downtown reflective teal-slate corporate glass reflecting sunset sky
        g.addColorStop(0, '#5a8ba8');
        g.addColorStop(0.55, '#2b4764');
        g.addColorStop(1, '#18283e');
      } else {
        // Classic coastal hotel dark ocean-tinted architectural glass
        g.addColorStop(0, '#36556e');
        g.addColorStop(0.5, '#1e3247');
        g.addColorStop(1, '#111d2c');
      }
      ctx.fillStyle = g;
      ctx.fillRect(wx, wy, ww, wh);

      // Subtle golden-hour diagonal sky reflection on glass
      ctx.fillStyle = 'rgba(255, 224, 185, 0.16)';
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx + ww * 0.42, wy);
      ctx.lineTo(wx + ww * 0.58, wy);
      ctx.lineTo(wx + ww * 0.16, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Classic Miami Art Deco horizontal casement mullions / Venetian blind detail
      ctx.fillStyle = isSkyscraper ? 'rgba(200,220,240,0.22)' : 'rgba(255,250,240,0.45)';
      ctx.fillRect(wx, wy + wh * 0.46, ww, 2);
      if (!isSkyscraper) {
        ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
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

// High-res 256x512 alpha-cutout serrated tropical palm frond leaf with central rib & individual leaflets
export function createPalmFrondTexture() {
  const c = getCachedCanvas('palm-frond-v1', 256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const startY = h - 14;
    const endY = 18;
    const length = startY - endY;

    // Helper for subtle natural S-arch along central rachis
    const ribX = (t) => cx + Math.sin(t * Math.PI) * 5;
    const ribY = (t) => startY - t * length;

    // Draw 22 pairs of serrated pointed tropical leaflets radiating from central rib
    const pairs = 22;
    for (let i = 0; i < pairs; i++) {
      const t = 0.06 + (i / (pairs - 1)) * 0.88;
      const rx = ribX(t);
      const ry = ribY(t);

      // Envelope shape: narrow at stem base, lush wide belly in middle, tapered spear at tip
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const leafLen = 22 + env * 102;
      const leafWidth = 7.5 + env * 7.5;
      const sweepUp = 0.34 + t * 0.58; // angles progressively more forward near tip

      for (const side of [-1, 1]) {
        const angle = side === 1 ? -sweepUp : Math.PI + sweepUp;
        const tipX = rx + Math.cos(angle) * leafLen;
        const tipY = ry + Math.sin(angle) * leafLen - (1 - t) * 8;

        // Midpoint control for gentle organic outward curve
        const midX = rx + Math.cos(angle) * (leafLen * 0.52);
        const midY = ry + Math.sin(angle) * (leafLen * 0.52) - 5;

        const perpX = -Math.sin(angle);
        const perpY = Math.cos(angle);

        const g = ctx.createLinearGradient(rx, ry, tipX, tipY);
        if (i % 2 === 0) {
          g.addColorStop(0, '#134e2a');
          g.addColorStop(0.55, '#1f8a4c');
          g.addColorStop(1, '#5cd66c');
        } else {
          g.addColorStop(0, '#165b31');
          g.addColorStop(0.55, '#259d56');
          g.addColorStop(1, '#78e075');
        }

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(rx, ry + 2);
        ctx.quadraticCurveTo(
          midX + perpX * leafWidth * side,
          midY + perpY * leafWidth * side,
          tipX,
          tipY
        );
        ctx.quadraticCurveTo(
          midX - perpX * (leafWidth * 0.35) * side,
          midY - perpY * (leafWidth * 0.35) * side,
          rx,
          ry - 4
        );
        ctx.closePath();
        ctx.fill();

        // Crisp sunlit leaflet center vein highlight
        ctx.strokeStyle = 'rgba(182, 255, 168, 0.38)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(midX, midY, tipX, tipY);
        ctx.stroke();
      }
    }

    // Terminal spear tip leaflet
    const tipBaseX = ribX(0.94);
    const tipBaseY = ribY(0.94);
    const tipGrad = ctx.createLinearGradient(tipBaseX, tipBaseY, cx, 4);
    tipGrad.addColorStop(0, '#1e8449');
    tipGrad.addColorStop(1, '#7be87a');
    ctx.fillStyle = tipGrad;
    ctx.beginPath();
    ctx.moveTo(tipBaseX - 6, tipBaseY + 4);
    ctx.quadraticCurveTo(cx - 4, 24, cx + 2, 4);
    ctx.quadraticCurveTo(cx + 8, 24, tipBaseX + 6, tipBaseY + 4);
    ctx.closePath();
    ctx.fill();

    // Central tapered woody-green rachis / spine rib
    for (let s = 0; s < 40; s++) {
      const t0 = s / 40;
      const t1 = (s + 1) / 40;
      const width = 9 * (1 - t0 * 0.82);
      ctx.strokeStyle = t0 < 0.2 ? '#4d6b2a' : '#6ea838';
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ribX(t0), ribY(t0));
      ctx.lineTo(ribX(t1), ribY(t1));
      ctx.stroke();
    }

    // Bright highlight down the central spine
    ctx.strokeStyle = 'rgba(218, 255, 172, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ribX(0.02), ribY(0.02));
    for (let s = 1; s <= 20; s++) {
      const t = s / 20;
      ctx.lineTo(ribX(t) - 1, ribY(t));
    }
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Enhanced 1986 outfit fabric: iconic Tommy Vercetti teal-cyan Hawaiian palm + hibiscus print OR tailored suit linen
export function createOutfitFabricTexture(baseHex, patternHex, isHawaiian) {
  const key = `outfit:${baseHex}:${patternHex}:${isHawaiian ? 1 : 0}`;
  const c = getCachedCanvas(key, 256, 256, (ctx, w, h) => {
    if (isHawaiian) {
      // Unmistakable 1986 Tommy Vercetti bright teal-cyan base with subtle tropical cotton weave
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#00b8dc');
      grad.addColorStop(0.5, baseHex || '#00b4d8');
      grad.addColorStop(1, '#009ec2');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Soft woven cotton micro-texture
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      ctx.fillStyle = 'rgba(0, 35, 55, 0.05)';
      for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);

      // Helper to draw crisp serrated tropical palm frond silhouettes (wrapping edges seamlessly)
      const drawMiniFrond = (cx, cy, rot, scale, color) => {
        for (const ox of [-w, 0, w]) {
          for (const oy of [-h, 0, h]) {
            const px = cx + ox;
            const py = cy + oy;
            if (px < -70 || px > w + 70 || py < -70 || py > h + 70) continue;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(rot);
            ctx.scale(scale, scale);

            // Curved stem
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(0, 22);
            ctx.quadraticCurveTo(4, 0, 0, -26);
            ctx.stroke();

            // Pointed palm leaflets along both sides
            ctx.fillStyle = color;
            for (let k = -4; k <= 4; k++) {
              const ly = k * 4.8;
              const len = 18 - Math.abs(k) * 2.2;
              for (const side of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(0, ly);
                ctx.quadraticCurveTo(side * len * 0.6, ly - 4, side * len, ly - 7);
                ctx.quadraticCurveTo(side * len * 0.5, ly + 1.5, 0, ly + 2.5);
                ctx.closePath();
                ctx.fill();
              }
            }
            ctx.restore();
          }
        }
      };

      // Helper to draw crisp 5-petal tropical hibiscus flower
      const drawHibiscus = (cx, cy, radius, petalColor, coreColor) => {
        for (const ox of [-w, 0, w]) {
          for (const oy of [-h, 0, h]) {
            const px = cx + ox;
            const py = cy + oy;
            if (px < -40 || px > w + 40 || py < -40 || py > h + 40) continue;
            ctx.save();
            ctx.translate(px, py);
            for (let p = 0; p < 5; p++) {
              ctx.save();
              ctx.rotate((p * Math.PI * 2) / 5);
              ctx.fillStyle = petalColor;
              ctx.beginPath();
              ctx.ellipse(radius * 0.62, 0, radius * 0.62, radius * 0.42, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            // Inner flower center + sunny stamen
            ctx.fillStyle = coreColor;
            ctx.beginPath();
            ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(1.5, -1.5, radius * 0.13, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      };

      // Deep teal shadow fronds underneath for lush layered print
      drawMiniFrond(42, 54, 0.55, 1.05, 'rgba(0, 74, 102, 0.52)');
      drawMiniFrond(172, 118, -0.75, 1.15, 'rgba(0, 74, 102, 0.52)');
      drawMiniFrond(98, 212, 0.9, 1.0, 'rgba(0, 74, 102, 0.52)');
      drawMiniFrond(224, 28, -0.35, 0.95, 'rgba(0, 74, 102, 0.52)');

      // Crisp white tropical palm fronds (signature Tommy Vercetti contrast!)
      drawMiniFrond(68, 66, 0.45, 1.08, '#f8fafc');
      drawMiniFrond(194, 162, -0.62, 1.12, '#f8fafc');
      drawMiniFrond(36, 198, 1.15, 0.92, '#e0f7ff');
      drawMiniFrond(152, 42, -1.05, 0.96, '#f8fafc');

      // Coral-pink & warm hibiscus blossoms popping against the teal
      const coral = patternHex || '#ff4d94';
      drawHibiscus(118, 96, 14, coral, '#9d174d');
      drawHibiscus(228, 214, 13, '#ff6b8b', '#9d174d');
      drawHibiscus(28, 126, 11, '#fff5f7', coral);
      drawHibiscus(186, 84, 10, '#fff5f7', coral);
      drawHibiscus(92, 238, 12, coral, '#be185d');
    } else {
      // Crisp 1980s tailored linen / blazer suit fabric with sharp weave & subtle sheen
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      // Subtle diagonal gabardine twill weave
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
      ctx.lineWidth = 1;
      for (let i = -h; i < w + h; i += 6) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }

      // Fine vertical tailored suit pinstripes
      for (let x = 0; x < w; x += 14) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
        ctx.fillRect(x, 0, 1.5, h);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
        ctx.fillRect(x + 2, 0, 1, h);
      }

      // Subtle horizontal linen cross-slubs
      for (let y = 0; y < h; y += 8) {
        ctx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.045)';
        ctx.fillRect(0, y, w, 1);
      }
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Realistic 1980s faded blue jeans / trousers diagonal denim twill weave texture
export function createDenimTexture(baseHex = '#1d4ed8') {
  const key = `denim:${baseHex}`;
  const c = getCachedCanvas(key, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle 80s stonewash vertical fading variation
    const wash = ctx.createLinearGradient(0, 0, w, 0);
    wash.addColorStop(0.0, 'rgba(0, 0, 0, 0.14)');
    wash.addColorStop(0.28, 'rgba(255, 255, 255, 0.11)');
    wash.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
    wash.addColorStop(0.75, 'rgba(255, 255, 255, 0.08)');
    wash.addColorStop(1.0, 'rgba(0, 0, 0, 0.16)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);

    // Diagonal denim twill weave ribs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    for (let i = -h; i < w + h; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }

    // Fine vertical warp & horizontal weft threads
    for (let x = 0; x < w; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(5,10,28,0.08)';
      ctx.fillRect(x, 0, 1, h);
    }
    for (let y = 0; y < h; y += 5) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(0, y, w, 1);
    }

    // Stonewash speckles
    for (let i = 0; i < 1400; i++) {
      const sx = (i * 59 + (i % 11) * 13) % w;
      const sy = (i * 107 + (i % 7) * 19) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(sx, sy, 2, 1);
    }

    // Subtle double-stitched side seam accent
    ctx.strokeStyle = 'rgba(245, 180, 80, 0.32)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(8, h);
    ctx.moveTo(13, 0);
    ctx.lineTo(13, h);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Glowing 1986 Florida pastel/neon "VICE 86" license plate texture
export function createLicensePlateTexture(text = 'VICE 86') {
  const key = `plate:${text}`;
  const c = getCachedCanvas(key, 256, 128, (ctx, w, h) => {
    // Crisp white/ivory base with subtle pastel sunset glow
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#fff7ed');
    bg.addColorStop(0.45, '#ffffff');
    bg.addColorStop(0.75, '#ffe4f1');
    bg.addColorStop(1.0, '#d8fbff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle embossed sunset band in center
    const sunGrad = ctx.createLinearGradient(28, 38, w - 28, 92);
    sunGrad.addColorStop(0, 'rgba(255, 120, 175, 0.28)');
    sunGrad.addColorStop(0.5, 'rgba(255, 185, 92, 0.32)');
    sunGrad.addColorStop(1, 'rgba(0, 232, 255, 0.28)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(14, 34, w - 28, 60);

    // Outer embossed teal/coral border
    ctx.strokeStyle = '#0ea5a8';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.strokeStyle = '#ff4d94';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Corner mounting screw holes + 1986 Florida registration tag
    ctx.fillStyle = '#334155';
    for (const [bx, by] of [
      [26, 20],
      [w - 26, 20],
      [26, h - 20],
      [w - 26, h - 20],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.fillRect(w - 58, 13, 24, 14);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('86', w - 46, 20);

    // Top "FLORIDA" header
    ctx.fillStyle = '#ff2a85';
    ctx.font = '800 18px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FLORIDA', w * 0.5, 24);

    // Bold stamped plate characters with crisp shadow bevel
    const label = String(text || 'VICE 86').toUpperCase().slice(0, 8);
    ctx.font = '900 46px Impact, Arial Black, sans-serif';
    ctx.fillStyle = 'rgba(0, 240, 255, 0.55)';
    ctx.fillText(label, w * 0.5 + 2, 69);
    ctx.fillStyle = '#0f3d5e';
    ctx.fillText(label, w * 0.5, 67);

    // Bottom "SUNSHINE STATE" footer
    ctx.fillStyle = '#0891b2';
    ctx.font = '700 13px Inter, system-ui, sans-serif';
    ctx.fillText('SUNSHINE STATE', w * 0.5, 106);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Crisp white VCPD cruiser door panel with navy stripe, gold star badge & "VICE CITY POLICE" text
export function createVcpdDoorTexture() {
  const c = getCachedCanvas('vcpd-door-v1', 512, 256, (ctx, w, h) => {
    // Crisp gloss white door paint
    ctx.fillStyle = '#f4f7fb';
    ctx.fillRect(0, 0, w, h);

    // Subtle upper/lower body shading for painted steel depth
    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(255,255,255,0.4)');
    shade.addColorStop(0.55, 'rgba(220,232,248,0.0)');
    shade.addColorStop(1, 'rgba(15,23,42,0.16)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    // Classic 1986 VCPD bold deep-navy beltline stripe + twin gold pinstripes
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 128, w, 5);
    ctx.fillStyle = '#172554';
    ctx.fillRect(0, 134, w, 46);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 146, w, 14);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 181, w, 5);

    // Door seam divider line (front/rear doors)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.fillRect(w * 0.52, 0, 3, h);

    // Gold VCPD 6-point Shield & Star Badge on front door (centered around x = 148)
    const bx = 136;
    const by = 114;
    ctx.save();
    ctx.translate(bx, by);

    // Outer navy seal ring
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.stroke();

    // 6-pointed gold police star
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const r = i % 2 === 0 ? 40 : 21;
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

    // Inner gold emblem disk + VCPD text
    ctx.fillStyle = '#172554';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 11px Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VCPD', 0, 1);
    ctx.restore();

    // Crisp bold "VICE CITY POLICE" header on upper door
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 32px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('VICE CITY', 202, 74);

    ctx.fillStyle = '#1d4ed8';
    ctx.font = '900 34px Impact, Arial Black, sans-serif';
    ctx.fillText('POLICE', 202, 108);

    // White bold lettering inside the navy stripe
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px Inter, system-ui, sans-serif';
    ctx.fillText('TO PROTECT & SERVE', 204, 159);

    // Lower door unit number & emergency text
    ctx.fillStyle = '#172554';
    ctx.font = '800 17px Inter, system-ui, sans-serif';
    ctx.fillText('EMERGENCY 911   •   UNIT 86', 204, 214);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
