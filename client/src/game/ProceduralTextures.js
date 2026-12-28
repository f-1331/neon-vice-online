import * as THREE from 'three';

// Generates rich procedural Canvas PBR textures & a Sunset PMREM reflection environment map
// (100% original procedural canvas art — zero external downloads, instant load, crisp 1986 Vice City look!)

const canvasCache = new Map();

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return [null, null];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function makeHeadlessFallbackTexture(configureFn) {
  const data = new Uint8Array([255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  if (configureFn) configureFn(tex);
  tex.needsUpdate = true;
  return tex;
}

function makeCanvasTexture(canvas, configureFn) {
  if (!canvas) return makeHeadlessFallbackTexture(configureFn);
  const tex = new THREE.CanvasTexture(canvas);
  if (configureFn) configureFn(tex);
  return tex;
}

function getCachedCanvas(key, w, h, drawFn) {
  if (typeof document === 'undefined') return null;
  let c = canvasCache.get(key);
  if (!c) {
    const [canvas, ctx] = makeCanvas(w, h);
    if (!canvas || !ctx) return null;
    drawFn(ctx, w, h);
    canvasCache.set(key, canvas);
    c = canvas;
  }
  return c;
}

export function createSunsetEnvMap(renderer) {
  if (typeof document === 'undefined' || !renderer) return null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const [canvas, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1e4e94');
  grad.addColorStop(0.24, '#7f6ab8');
  grad.addColorStop(0.41, '#f48996');
  grad.addColorStop(0.51, '#ffc48a');
  grad.addColorStop(0.6, '#c89f86');
  grad.addColorStop(1.0, '#2c3646');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Bright golden Miami sun specular hotspot
  const sunRad = ctx.createRadialGradient(380, 118, 4, 380, 118, 78);
  sunRad.addColorStop(0, 'rgba(255, 252, 215, 1)');
  sunRad.addColorStop(0.38, 'rgba(255, 198, 128, 0.82)');
  sunRad.addColorStop(1, 'rgba(255, 120, 130, 0)');
  ctx.fillStyle = sunRad;
  ctx.fillRect(0, 0, 512, 256);

  // Soft pastel turquoise Caribbean ocean bounce reflection
  const oceanRad = ctx.createRadialGradient(130, 138, 8, 130, 138, 115);
  oceanRad.addColorStop(0, 'rgba(50, 236, 230, 0.62)');
  oceanRad.addColorStop(1, 'rgba(50, 236, 230, 0)');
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
  if (c && ctx) {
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
  }

  return makeCanvasTexture(c, (map) => {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    map.colorSpace = THREE.SRGBColorSpace;
  });
}

export function createSidewalkTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  if (c && ctx) {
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
  }

  return makeCanvasTexture(c, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
  });
}

export function createBeachSandTexture() {
  const [c, ctx] = makeCanvas(512, 512);
  if (c && ctx) {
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
  }

  return makeCanvasTexture(c, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 28);
    tex.colorSpace = THREE.SRGBColorSpace;
  });
}

// Authentic 1986 Ocean Drive Miami Art Deco facade generator:
// Supports both (baseHex, trimHex, neonHex, style) and legacy (baseHex, isSkyscraper)
export function createArtDecoFacadeTexture(baseHex, trimOrSkyscraper = false, neonHex = '#ff2a85', style = null) {
  const isLegacyBool = typeof trimOrSkyscraper === 'boolean';
  const isSkyscraper = isLegacyBool ? trimOrSkyscraper : style === 'skyscraper';
  const trimHex = isLegacyBool ? '#fff7eb' : trimOrSkyscraper || '#fff7eb';
  const neonAccent = isLegacyBool ? '#ff2a85' : neonHex || '#ff2a85';
  const secondaryNeon =
    neonAccent.toLowerCase() === '#00e5ff' || neonAccent.toLowerCase() === '#00f0ff'
      ? '#ff4d94'
      : '#00f0ff';

  const key = `artdeco:${baseHex}:${trimHex}:${neonAccent}:${isSkyscraper ? 'sky' : style || 'hotel'}`;
  const c = getCachedCanvas(key, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = baseHex || '#fff1e6';
    ctx.fillRect(0, 0, w, h);

    // Subtle sunset stucco vertical sun-wash gradient
    const wash = ctx.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0.0, 'rgba(255, 248, 232, 0.16)');
    wash.addColorStop(0.55, 'rgba(255, 224, 200, 0.04)');
    wash.addColorStop(1.0, 'rgba(42, 24, 52, 0.14)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);

    // Sun-warmed Miami Beach Art Deco stucco plaster grain
    for (let i = 0; i < 3200; i++) {
      const px = (i * 89 + (i % 17) * 13) % w;
      const py = (i * 151 + (i % 11) * 7) % h;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 252, 245, 0.09)' : 'rgba(65, 42, 34, 0.055)';
      ctx.fillRect(px, py, 3, 2);
    }

    const cols = isSkyscraper ? 8 : 6;
    const rows = isSkyscraper ? 8 : 6;
    const parapetH = isSkyscraper ? 26 : 36;
    const groundH = isSkyscraper ? 72 : 84;
    const upperStartY = parapetH;
    const upperH = h - parapetH - groundH;
    const upperRows = rows - 1;
    const cellW = w / cols;
    const cellH = upperH / upperRows;

    // 1. Vertical Art Deco fluted pilasters between bays (3-groove speedline relief)
    for (let col = 0; col <= cols; col++) {
      const px = Math.round(col * cellW) - (col === cols ? 10 : 0);
      if (isSkyscraper) {
        ctx.fillStyle = 'rgba(220, 236, 250, 0.28)';
        ctx.fillRect(px - 3, 0, 6, h);
        ctx.fillStyle = 'rgba(12, 22, 38, 0.34)';
        ctx.fillRect(px + 3, 0, 3, h);
      } else {
        ctx.fillStyle = '#fffaf2';
        ctx.fillRect(px - 5, parapetH - 4, 11, h - parapetH + 4);
        // Vertical Art Deco pilaster flutes (shadow grooves + sunlit ridges)
        ctx.fillStyle = 'rgba(42, 32, 56, 0.20)';
        ctx.fillRect(px - 3, parapetH, 2, h - parapetH);
        ctx.fillRect(px + 1, parapetH, 2, h - parapetH);
        ctx.fillRect(px + 6, parapetH, 3, h - parapetH);
        // Stepped Art Deco pilaster capital at parapet
        ctx.fillStyle = trimHex;
        ctx.fillRect(px - 7, parapetH - 2, 15, 5);
      }
    }

    // 2. Upper Art Deco Parapet & Cornice with subtle baked pink/cyan/gold neon accent bands!
    ctx.fillStyle = isSkyscraper ? '#1e293b' : '#fff8ee';
    ctx.fillRect(0, 0, w, parapetH);
    ctx.fillStyle = isSkyscraper ? '#0f172a' : 'rgba(28, 16, 44, 0.72)';
    ctx.fillRect(0, 9, w, 17);

    // Primary neon accent tube baked into cornice
    ctx.save();
    ctx.fillStyle = neonAccent;
    ctx.shadowColor = neonAccent;
    ctx.shadowBlur = 10;
    ctx.fillRect(0, 11, w, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 12, w, 1.6);

    // Complementary cyan/pink + warm gold Art Deco speedline neon accents
    ctx.fillStyle = secondaryNeon;
    ctx.shadowColor = secondaryNeon;
    ctx.shadowBlur = 7;
    ctx.fillRect(0, 18, w, 2.5);

    ctx.fillStyle = '#ffd86b';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 5;
    ctx.fillRect(0, 23, w, 2);
    ctx.restore();

    // Crisp Art Deco cornice ledge & shadow underneath parapet
    ctx.fillStyle = isSkyscraper ? trimHex : '#fffdf8';
    ctx.fillRect(0, parapetH - 5, w, 5);
    ctx.fillStyle = 'rgba(24, 16, 38, 0.34)';
    ctx.fillRect(0, parapetH, w, 5);

    // 3. Upper Window Rows with Horizontal Art Deco Eyebrow Sunshade Ledges
    for (let r = 0; r < upperRows; r++) {
      const fy = upperStartY + r * cellH;

      // Signature Miami Beach Art Deco horizontal "eyebrow" sunshade ledge above every window row!
      const browY = fy + 5;
      ctx.fillStyle = isSkyscraper ? 'rgba(205, 226, 245, 0.42)' : '#fffcf5';
      ctx.fillRect(0, browY, w, 6);
      ctx.fillStyle = trimHex;
      ctx.globalAlpha = isSkyscraper ? 0.5 : 0.72;
      ctx.fillRect(0, browY + 4, w, 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(22, 16, 36, 0.32)';
      ctx.fillRect(0, browY + 6, w, 5);

      for (let col = 0; col < cols; col++) {
        const padX = isSkyscraper ? 6 : 11;
        const wx = col * cellW + padX;
        const wy = fy + 16;
        const ww = cellW - padX * 2;
        const wh = cellH - 23;

        // Crisp Art Deco outer window frame + inner sill
        ctx.fillStyle = isSkyscraper ? '#253348' : '#fff9f0';
        ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        ctx.fillStyle = trimHex;
        ctx.globalAlpha = isSkyscraper ? 0.35 : 0.45;
        ctx.fillRect(wx - 3, wy + wh + 1, ww + 6, 3);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#141e2e';
        ctx.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);

        const seed = (r * 37 + col * 19 + baseHex.charCodeAt(1) + trimHex.charCodeAt(1)) % 20;
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (seed < 7) {
          // ~35% glowing warm golden tungsten hotel/office interior rooms!
          g.addColorStop(0.0, '#fff7cc');
          g.addColorStop(0.55, '#ffc857');
          g.addColorStop(1.0, '#c26d1f');
          ctx.fillStyle = g;
          ctx.fillRect(wx, wy, ww, wh);

          // Subtle Venetian blind / curtain interior silhouette
          ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
          for (let by = wy + 4; by < wy + wh * 0.48; by += 5) {
            ctx.fillRect(wx, by, ww, 1.5);
          }
        } else if (isSkyscraper) {
          // Reflective 1980s Downtown glass catching sunset peach/amber sky & deep teal sea
          g.addColorStop(0.0, '#ffbfa0');
          g.addColorStop(0.28, '#5b90b0');
          g.addColorStop(0.68, '#1f3f5c');
          g.addColorStop(1.0, '#0f1f33');
          ctx.fillStyle = g;
          ctx.fillRect(wx, wy, ww, wh);
        } else {
          // Classic Ocean Drive glass with sunset peach/amber sky reflection over deep coastal slate
          g.addColorStop(0.0, '#ffc8a2');
          g.addColorStop(0.26, '#e88b8c');
          g.addColorStop(0.56, '#2b4f6e');
          g.addColorStop(1.0, '#101d2e');
          ctx.fillStyle = g;
          ctx.fillRect(wx, wy, ww, wh);
        }

        // High-contrast diagonal sunset sky reflection streak on glass
        ctx.fillStyle = seed < 7 ? 'rgba(255, 252, 235, 0.26)' : 'rgba(255, 214, 178, 0.30)';
        ctx.beginPath();
        ctx.moveTo(wx, wy + wh);
        ctx.lineTo(wx + ww * 0.46, wy);
        ctx.lineTo(wx + ww * 0.64, wy);
        ctx.lineTo(wx + ww * 0.18, wy + wh);
        ctx.closePath();
        ctx.fill();

        // Crisp Art Deco horizontal & vertical casement mullions
        ctx.fillStyle = isSkyscraper ? 'rgba(215, 232, 248, 0.32)' : 'rgba(255, 250, 242, 0.62)';
        ctx.fillRect(wx, wy + wh * 0.48, ww, 2);
        if (!isSkyscraper) {
          ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
        }
      }
    }

    // 4. Ground Floor: Striped Pastel Cafe Awning Band + Warm Glowing Hotel Lobby Windows
    const gfY = h - groundH;
    const awningH = isSkyscraper ? 12 : 24;

    if (!isSkyscraper) {
      // Striped pastel cafe awning band spanning the ground-floor facade
      const stripeCount = 16;
      const sw = w / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? trimHex : '#fff9f0';
        ctx.fillRect(i * sw, gfY, sw + 0.5, awningH);
      }
      // Subtle awning slope shading + scalloped edge shadow
      const awShade = ctx.createLinearGradient(0, gfY, 0, gfY + awningH);
      awShade.addColorStop(0.0, 'rgba(255, 255, 255, 0.22)');
      awShade.addColorStop(0.75, 'rgba(0, 0, 0, 0.06)');
      awShade.addColorStop(1.0, 'rgba(20, 10, 34, 0.38)');
      ctx.fillStyle = awShade;
      ctx.fillRect(0, gfY, w, awningH);

      // Scalloped awning valance trim
      ctx.fillStyle = neonAccent;
      ctx.fillRect(0, gfY + awningH - 3, w, 3);
      ctx.fillStyle = 'rgba(18, 10, 30, 0.42)';
      ctx.fillRect(0, gfY + awningH, w, 5);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, gfY, w, awningH);
      ctx.fillStyle = neonAccent;
      ctx.fillRect(0, gfY + 4, w, 3);
    }

    // Warm glowing ground-floor hotel lobby windows & brass-framed entrance bays
    const lobbyY = gfY + awningH + 5;
    const lobbyH = h - lobbyY - 4;
    for (let col = 0; col < cols; col++) {
      const lx = col * cellW + 9;
      const lw = cellW - 18;
      ctx.fillStyle = '#24182e';
      ctx.fillRect(lx - 2, lobbyY - 2, lw + 4, lobbyH + 4);

      const lg = ctx.createLinearGradient(lx, lobbyY, lx, lobbyY + lobbyH);
      lg.addColorStop(0.0, '#fff6cc');
      lg.addColorStop(0.55, '#fbbf24');
      lg.addColorStop(1.0, '#9a4d12');
      ctx.fillStyle = lg;
      ctx.fillRect(lx, lobbyY, lw, lobbyH);

      // Art Deco brass lobby transom & door mullions
      ctx.fillStyle = '#fff3d6';
      ctx.fillRect(lx, lobbyY + lobbyH * 0.32, lw, 2);
      ctx.fillRect(lx + lw * 0.5 - 1, lobbyY, 2, lobbyH);
    }
  });

  return makeCanvasTexture(c, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
  });
}

export function createPalmBarkTexture() {
  const [c, ctx] = makeCanvas(128, 256);
  if (c && ctx) {
    ctx.fillStyle = '#755641';
    ctx.fillRect(0, 0, 128, 256);

    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = '#573c2b';
      ctx.fillRect(0, y, 128, 5);
      ctx.fillStyle = '#8f6c54';
      ctx.fillRect(0, y + 5, 128, 3);
    }
  }
  return makeCanvasTexture(c, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
  });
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

  return makeCanvasTexture(c, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  });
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

  return makeCanvasTexture(c, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
  });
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

  return makeCanvasTexture(c, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
  });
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

  return makeCanvasTexture(c, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  });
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

  return makeCanvasTexture(c, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  });
}

// Seamless 256x256 PBR asphalt roughnessMap (wet puddle pools ~0.12, dry aggregate ~0.78, tire wear tracks)
// and crisp aggregate + micro-crack bumpMap for tactile directional sunlight & wet mirror reflections.
export function createAsphaltPBRMaps() {
  const size = 256;

  const roughCanvas = getCachedCanvas('asphalt-pbr-roughness-v1', size, size, (ctx, w, h) => {
    // Base dry weathered asphalt (~0.78 roughness -> 199/255)
    ctx.fillStyle = 'rgb(199, 199, 199)';
    ctx.fillRect(0, 0, w, h);

    // Fine stone aggregate roughness speckle (0.68..0.90)
    for (let i = 0; i < 4200; i++) {
      const px = (i * 67 + (i % 19) * 13) % w;
      const py = (i * 127 + (i % 11) * 23) % h;
      const v = i % 3 === 0 ? 228 : i % 2 === 0 ? 174 : 210;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(px, py, 2, 2);
    }

    // Polished tire-track wear streaks along driving lanes
    const laneXs = [36, 75, 165, 204];
    for (const lx of laneXs) {
      const tg = ctx.createLinearGradient(lx - 14, 0, lx + 14, 0);
      tg.addColorStop(0.0, 'rgba(128, 128, 128, 0.0)');
      tg.addColorStop(0.5, 'rgba(112, 112, 112, 0.42)');
      tg.addColorStop(1.0, 'rgba(128, 128, 128, 0.0)');
      ctx.fillStyle = tg;
      ctx.fillRect(lx - 14, 0, 28, h);
    }

    // Seamless patchy wet-puddle pools (~0.12 roughness -> rgb(31,31,31) in puddle cores)
    const puddles = [
      { x: 54, y: 46, rx: 34, ry: 52 },
      { x: 74, y: 78, rx: 24, ry: 34 },
      { x: 186, y: 122, rx: 38, ry: 58 },
      { x: 162, y: 158, rx: 26, ry: 38 },
      { x: 48, y: 204, rx: 32, ry: 44 },
      { x: 196, y: 230, rx: 28, ry: 42 },
      { x: 128, y: 26, rx: 22, ry: 30 },
    ];
    for (const p of puddles) {
      for (const ox of [-w, 0, w]) {
        for (const oy of [-h, 0, h]) {
          const cx = p.x + ox;
          const cy = p.y + oy;
          if (cx < -80 || cx > w + 80 || cy < -80 || cy > h + 80) continue;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, p.ry / p.rx);
          const rg = ctx.createRadialGradient(0, 0, p.rx * 0.16, 0, 0, p.rx);
          rg.addColorStop(0.0, 'rgba(28, 28, 28, 0.96)');
          rg.addColorStop(0.55, 'rgba(42, 42, 42, 0.82)');
          rg.addColorStop(0.82, 'rgba(132, 132, 132, 0.35)');
          rg.addColorStop(1.0, 'rgba(199, 199, 199, 0.0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  });

  const bumpCanvas = getCachedCanvas('asphalt-pbr-bump-v1', size, size, (ctx, w, h) => {
    // Neutral tarmac elevation base
    ctx.fillStyle = 'rgb(128, 128, 128)';
    ctx.fillRect(0, 0, w, h);

    // Crisp fine stone aggregate grain
    for (let i = 0; i < 6500; i++) {
      const px = (i * 71 + (i % 17) * 19) % w;
      const py = (i * 131 + (i % 13) * 23) % h;
      const v = i % 5 === 0 ? 186 : i % 3 === 0 ? 156 : i % 2 === 0 ? 84 : 106;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(px, py, i % 7 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1);
    }

    // Subtle longitudinal paving tar seams (seamless vertical wrap)
    ctx.strokeStyle = 'rgba(42, 42, 42, 0.45)';
    ctx.lineWidth = 1.5;
    for (const sx of [64, 128, 192]) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      for (let y = 16; y <= h; y += 16) {
        ctx.lineTo(sx + Math.sin((y / h) * Math.PI * 2) * 1.4, y);
      }
      ctx.stroke();
    }

    // Hairline tarmac micro-cracks
    const cracks = [
      [24, 30, 52, 62, 68, 94],
      [154, 108, 178, 146, 196, 180],
      [88, 188, 114, 214, 106, 246],
    ];
    ctx.strokeStyle = 'rgba(30, 30, 30, 0.55)';
    ctx.lineWidth = 1.2;
    for (const [x0, y0, x1, y1, x2, y2] of cracks) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x1, y1, x2, y2);
      ctx.stroke();
    }
  });

  const roughnessMap = makeCanvasTexture(roughCanvas, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
  });

  const bumpMap = makeCanvasTexture(bumpCanvas, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
  });

  return { roughnessMap, bumpMap };
}

// Seamless 256x256 architectural stucco/mortar relief, horizontal panel/brick grooves & recessed window frames
export function createFacadeBumpTexture() {
  const c = getCachedCanvas('facade-bump-v1', 256, 256, (ctx, w, h) => {
    // Raised stucco plaster base
    ctx.fillStyle = 'rgb(164, 164, 164)';
    ctx.fillRect(0, 0, w, h);

    // Subtle stucco trowel grain
    for (let i = 0; i < 3600; i++) {
      const px = (i * 53 + (i % 13) * 11) % w;
      const py = (i * 101 + (i % 7) * 17) % h;
      const v = i % 2 === 0 ? 182 : 144;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(px, py, 2, 1);
    }

    // Horizontal brick / architectural precast panel mortar grooves
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = 'rgb(112, 112, 112)';
      ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = 'rgb(184, 184, 184)';
      ctx.fillRect(0, y + 2, w, 1);
    }

    // Staggered vertical mortar joints
    for (let row = 0; row < 16; row++) {
      const y = row * 16;
      const offset = (row % 2) * 16;
      ctx.fillStyle = 'rgb(118, 118, 118)';
      for (let x = offset; x < w; x += 32) {
        ctx.fillRect(x, y, 2, 16);
      }
    }

    // Architectural window bay reliefs + horizontal Art Deco eyebrow ledges (6x6 grid matching facade rhythm)
    const cols = 6;
    const rows = 6;
    const cellW = w / cols;
    const cellH = h / rows;
    for (let r = 0; r < rows; r++) {
      const fy = r * cellH;
      // Raised concrete eyebrow ledge above windows
      ctx.fillStyle = 'rgb(228, 228, 228)';
      ctx.fillRect(0, fy + 2, w, 4);
      ctx.fillStyle = 'rgb(96, 96, 96)';
      ctx.fillRect(0, fy + 6, w, 2);

      for (let col = 0; col < cols; col++) {
        const wx = col * cellW + 5;
        const wy = fy + 9;
        const ww = cellW - 10;
        const wh = cellH - 13;
        // Raised outer casing
        ctx.fillStyle = 'rgb(206, 206, 206)';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        // Deep recessed glass plane
        ctx.fillStyle = 'rgb(64, 64, 64)';
        ctx.fillRect(wx, wy, ww, wh);
        // Center mullion ridge
        ctx.fillStyle = 'rgb(176, 176, 176)';
        ctx.fillRect(wx, wy + wh * 0.48, ww, 2);
      }
    }
  });

  return makeCanvasTexture(c, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
  });
}

// Iconic 1986 128x384 vertical Art Deco Miami hotel & club neon blade sign texture
export function createVerticalNeonBladeTexture(text = 'HOTEL', colorHex = '#ff2a85', bgHex = '#120826') {
  const label = String(text || 'HOTEL').toUpperCase().slice(0, 6);
  const neon = colorHex || '#ff2a85';
  const bg = bgHex || '#120826';
  const key = `vertical-blade:${label}:${neon}:${bg}`;

  const c = getCachedCanvas(key, 128, 384, (ctx, w, h) => {
    // Deep Art Deco midnight enamel backing
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0.0, bg);
    bgGrad.addColorStop(0.5, '#0d0620');
    bgGrad.addColorStop(1.0, bg);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle Art Deco vertical rib trim
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(16, 16, 4, h - 32);
    ctx.fillRect(w - 20, 16, 4, h - 32);

    // Stepped Art Deco top/bottom speedline caps
    ctx.fillStyle = neon;
    ctx.fillRect(26, 8, w - 52, 4);
    ctx.fillRect(26, h - 12, w - 52, 4);

    // Glowing outer neon tube border + white-hot filament core
    ctx.save();
    ctx.strokeStyle = neon;
    ctx.lineWidth = 6;
    ctx.shadowColor = neon;
    ctx.shadowBlur = 16;
    ctx.strokeRect(10, 16, w - 20, h - 32);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 6;
    ctx.strokeRect(10, 16, w - 20, h - 32);
    ctx.restore();

    // Crisp stacked vertical neon lettering
    const chars = label.split('');
    const usableH = h - 72;
    const step = usableH / Math.max(1, chars.length);
    const fontSize = Math.min(54, Math.floor(step * 0.84));
    ctx.font = `900 ${fontSize}px Orbitron, Impact, "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < chars.length; i++) {
      const cy = 38 + step * (i + 0.5);
      // Outer neon bloom pass
      ctx.save();
      ctx.fillStyle = neon;
      ctx.shadowColor = neon;
      ctx.shadowBlur = 18;
      ctx.fillText(chars[i], w * 0.5, cy);
      ctx.restore();

      // White-hot neon tube filament core
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = neon;
      ctx.shadowBlur = 6;
      ctx.fillText(chars[i], w * 0.5, cy);
      ctx.restore();
    }
  });

  return makeCanvasTexture(c, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  });
}
