import * as THREE from 'three';

// Generates rich procedural Canvas PBR textures & a Sunset PMREM reflection environment map
// (100% original procedural canvas art — zero external downloads, instant load, crisp 1986 Solmar look!)

const canvasCache = new Map();

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return [null, null];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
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
  grad.addColorStop(0.0, '#2f7cc4');
  grad.addColorStop(0.24, '#79b4dc');
  grad.addColorStop(0.41, '#bcdcec');
  grad.addColorStop(0.51, '#f3e6cf');
  grad.addColorStop(0.6, '#b5a48e');
  grad.addColorStop(1.0, '#3d3f42');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Bright golden Solmar sun specular hotspot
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

// Ground and sky textures. Seeded, so every player sees the same stains.
function seeded(seed = 7) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Draws again across the edges, so the tile has no border
function wrapped(w, h, x, y, reach, draw) {
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
    if (x + dx > -reach && x + dx < w + reach && y + dy > -reach && y + dy < h + reach) draw(x + dx, y + dy);
  }
}

function blotches(ctx, w, h, rand, count, rMin, rMax, colors) {
  for (let i = 0; i < count; i++) {
    const [x, y, r] = [rand() * w, rand() * h, rMin + rand() * (rMax - rMin)];
    const color = colors[i % colors.length];
    wrapped(w, h, x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${color})`);
      g.addColorStop(1, `rgba(${color.slice(0, color.lastIndexOf(','))},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
}

function speckle(ctx, w, h, rand, count, size, colors) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = `rgba(${colors[i % colors.length]})`;
    const s = 1 + rand() * (size - 1);
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
}

// A wandering line that joins up with itself from tile to tile (runs down the canvas)
function wander(ctx, x0, y0, y1, sway, rand, step = 16) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let y = y0 + step, x = x0; y <= y1; y += step) {
    x += (rand() - 0.5) * sway + (x0 - x) * 0.3;
    ctx.lineTo(y + step > y1 ? x0 : x, y);
  }
  ctx.stroke();
}

const groundTextures = new Map();

// One texture per kind, shared by every mesh that asks (clones share the upload too)
function groundTexture(key, w, h, draw, anisotropy = 8) {
  let tex = groundTextures.get(key);
  if (!tex) {
    const c = getCachedCanvas(key, w, h, draw);
    tex = makeCanvasTexture(c, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
      t.colorSpace = THREE.SRGBColorSpace;
    });
    groundTextures.set(key, tex);
  }
  return tex;
}

function asphaltBase(ctx, w, h, rand) {
  ctx.fillStyle = '#85827d';
  ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, rand, 70, w * 0.04, w * 0.16, ['40,38,36,0.11', '170,164,152,0.1']);
  const k = (w * h) / (1024 * 1024);
  speckle(ctx, w, h, rand, 42000 * k, 2.6, ['20,20,22,0.2', '235,228,214,0.13', '60,56,52,0.22', '190,180,166,0.16']);
  speckle(ctx, w, h, rand, 900 * k, 4.5, ['225,218,205,0.28', '40,38,36,0.24', '150,120,96,0.24']); // loose stones
}

function oilDrips(ctx, w, h, rand, cx, spread, count) {
  for (let i = 0; i < count; i++) {
    const [x, y] = [cx + (rand() - 0.5) * spread, rand() * h];
    const r = 2 + rand() * rand() * 15;
    wrapped(w, h, x, y, r * 2, (px, py) => {
      const g = ctx.createRadialGradient(px, py, r * 0.2, px, py, r);
      g.addColorStop(0, `rgba(24,22,22,${0.14 + rand() * 0.16})`);
      g.addColorStop(1, 'rgba(24,22,22,0)');
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, 1.5);
      ctx.translate(-px, -py);
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
      ctx.restore();
    });
  }
}

// The two-way road: 1024 px is the road's width across and 18 m along
export function createAsphaltTextures() {
  return groundTexture('road-lanes-v2', 1024, 1024, (ctx, w, h) => {
    const rand = seeded(11);
    asphaltBase(ctx, w, h, rand);
    const lanes = [0.145, 0.37, 0.63, 0.855].map((u) => u * w);
    for (const cx of lanes) {
      // two soft wheel paths per lane, and a drip line between them
      for (const wheel of [-56, 56]) {
        const g = ctx.createLinearGradient(cx + wheel - 34, 0, cx + wheel + 34, 0);
        g.addColorStop(0, 'rgba(34,32,30,0)');
        g.addColorStop(0.5, 'rgba(34,32,30,0.17)');
        g.addColorStop(1, 'rgba(34,32,30,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx + wheel - 34, 0, 68, h);
      }
      oilDrips(ctx, w, h, rand, cx, 30, 26);
    }
    // tar poured into the joints and cracks
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(48,45,42,0.3)';
    for (const [u, width] of [[0.265, 3], [0.74, 2]]) {
      ctx.lineWidth = width;
      wander(ctx, u * w, 0, h, 9, rand);
    }
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      let [x, y] = [rand() * w * 0.8, rand() * h];
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 9; j++) ctx.lineTo((x += 10 + rand() * 16), (y += (rand() - 0.5) * 22));
      ctx.stroke();
    }

    const paint = (color, u, width, y = 0, len = h) => {
      ctx.fillStyle = color;
      ctx.fillRect(u * w - width / 2, y, width, len);
      // worn through in spots
      for (let i = 0; i < len * width * 0.02; i++) {
        ctx.fillStyle = `rgba(122,119,113,${0.35 + rand() * 0.5})`;
        ctx.fillRect(u * w - width / 2 + rand() * width, y + rand() * len, 1 + rand() * 2.5, 1 + rand() * 3);
      }
    };
    for (const u of [0.035, 0.965]) paint('#ebe8de', u, 11);
    for (const u of [0.49, 0.51]) paint('#eeae2c', u, 10);
    for (let y = 48; y < h; y += 256) for (const u of [0.254, 0.746]) paint('#ebe8de', u, 10, y, 112);
  });
}

// The same asphalt with nothing painted on it, for the crossings
export function createCrossingTexture() {
  return groundTexture('road-plain-v2', 512, 512, (ctx, w, h) => {
    const rand = seeded(23);
    asphaltBase(ctx, w, h, rand);
    for (const u of [0.3, 0.7]) oilDrips(ctx, w, h, rand, u * w, 70, 16);
    ctx.strokeStyle = 'rgba(48,45,42,0.28)';
    ctx.lineWidth = 1.8;
    wander(ctx, w * 0.5, 0, h, 6, rand);
  });
}

// Pavement: 4 m of 1 m concrete slabs
export function createSidewalkTexture() {
  return groundTexture('pavement-v2', 512, 512, (ctx, w, h) => {
    const rand = seeded(31);
    const slab = w / 4;
    for (let x = 0; x < 4; x++) {
      for (let y = 0; y < 4; y++) {
        const l = 74 + rand() * 7;
        ctx.fillStyle = `hsl(${34 + rand() * 8}, ${18 + rand() * 8}%, ${l}%)`;
        ctx.fillRect(x * slab, y * slab, slab, slab);
      }
    }
    blotches(ctx, w, h, rand, 40, 14, 70, ['120,100,80,0.13', '255,250,240,0.16']);
    speckle(ctx, w, h, rand, 11000, 2.4, ['90,78,64,0.2', '255,252,244,0.3', '130,114,96,0.16']);
    speckle(ctx, w, h, rand, 45, 5, ['70,66,62,0.45']); // old gum
    for (let i = 0; i <= w; i += slab) {
      for (const [at, color, t] of [[i - 1.5, 'rgba(96,82,68,0.62)', 3], [i + 1.5, 'rgba(255,250,240,0.4)', 1.5]]) {
        ctx.fillStyle = color;
        ctx.fillRect(at, 0, t, h);
        ctx.fillRect(0, at, w, t);
      }
    }
    ctx.strokeStyle = 'rgba(92,80,68,0.45)';
    ctx.lineWidth = 1.4;
    for (const [x, y] of [[40, 150], [300, 40], [390, 380]]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 1; j < 8; j++) ctx.lineTo(x + j * (7 + rand() * 6), y + (rand() - 0.5) * 18 + j * 4);
      ctx.stroke();
    }
  });
}

// Square pavers laid in offset rows, 4 m to the tile
export function createPaverTexture(base = '#e2d4bd', joint = 'rgba(120,100,82,0.6)') {
  return groundTexture(`pavers:${base}`, 512, 512, (ctx, w, h) => {
    const rand = seeded(43);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const s = w / 8;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const x = col * s + (row % 2) * (s / 2);
        const tone = rand();
        wrapped(w, h, x, row * s, s, (px, py) => {
          ctx.fillStyle = tone < 0.5 ? `rgba(90,60,44,${tone * 0.34})` : `rgba(255,248,232,${(tone - 0.5) * 0.4})`;
          ctx.fillRect(px + 1.5, py + 1.5, s - 3, s - 3);
          ctx.fillStyle = joint;
          ctx.fillRect(px, py, s, 2);
          ctx.fillRect(px, py, 2, s);
        });
      }
    }
    blotches(ctx, w, h, rand, 24, 20, 90, ['100,84,70,0.14', '255,250,240,0.12']);
    speckle(ctx, w, h, rand, 7000, 2.2, ['80,66,54,0.2', '255,250,240,0.25']);
  });
}

// Lawn, 4.5 m to the tile: tufts seen from above, each a fan of tapered blades over its own shade
// (straight strokes of one width read as sprinkled paper), then clover and flecks
export function createLawnTexture() {
  return groundTexture('lawn-v5', 1024, 1024, (ctx, w, h) => {
    const rand = seeded(53);
    ctx.fillStyle = '#7a9c4b';
    ctx.fillRect(0, 0, w, h);
    blotches(ctx, w, h, rand, 170, 30, 130, ['66,104,44,0.24', '160,184,92,0.22', '146,146,80,0.14']);
    const tones = ['98,132,56', '112,146,64', '134,164,76', '146,174,86', '146,160,90', '106,140,60'];
    for (let i = 0; i < 6200; i++) {
      const [x, y, turn] = [rand() * w, rand() * h, rand() * Math.PI * 2];
      // a narrow fan: all the way round they made spiky stars
      const blades = Array.from({ length: 5 }, (_, k) => [turn + (k - 2) * 0.3 + (rand() - 0.5) * 0.45, 9 + rand() * 17]);
      const shade = i % 3 === 0;
      wrapped(w, h, x, y, 24, (px, py) => {
        if (shade) {
          ctx.fillStyle = 'rgba(54,86,32,0.14)';
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(${tones[i % tones.length]},0.8)`;
        for (const [a, len] of blades) {
          const [c, s] = [Math.cos(a), Math.sin(a)];
          ctx.beginPath();
          ctx.moveTo(px - s * 2.1, py + c * 2.1);
          ctx.quadraticCurveTo(px + c * len * 0.55 - s * 2.4, py + s * len * 0.55 + c * 2.4, px + c * len, py + s * len);
          ctx.quadraticCurveTo(px + c * len * 0.5, py + s * len * 0.5, px + s * 2.1, py - c * 2.1);
          ctx.fill();
        }
      });
    }
    // patches of three-leaved clover
    for (let i = 0; i < 46; i++) {
      const [x, y] = [rand() * w, rand() * h];
      for (let j = 0; j < 22; j++) {
        const [cx, cy, turn, r] = [x + (rand() - 0.5) * 80, y + (rand() - 0.5) * 80, rand() * 6.3, 4 + rand() * 3];
        ctx.fillStyle = j % 3 ? 'rgba(94,138,64,0.7)' : 'rgba(128,166,82,0.7)';
        wrapped(w, h, cx, cy, r * 2, (px, py) => {
          for (let k = 0; k < 3; k++) {
            const at = turn + (k * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.arc(px + Math.cos(at) * r * 0.8, py + Math.sin(at) * r * 0.8, r * 0.75, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }
    }
    speckle(ctx, w, h, rand, 170, 3.5, ['236,234,206,0.6', '226,200,84,0.55', '150,118,66,0.7']);
  });
}

// Beach sand, 8 m to the tile: wind ripples that break off, grain, shell crumbs and pebbles
export function createBeachSandTexture() {
  return groundTexture('sand-v6', 512, 512, (ctx, w, h) => {
    const rand = seeded(61);
    ctx.fillStyle = '#efcb89';
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    // short wind ripples, each its own slant: whole ruled lines showed the 8 m repeat as stripes
    ctx.filter = 'blur(3px)';
    for (let i = 0; i < 90; i++) {
      const [x, y, len, lean] = [rand() * w, rand() * h, 24 + rand() * 40, (rand() - 0.5) * 0.7];
      wrapped(w, h, x, y, len, (px, py) => {
        for (const [dx, color] of [[0, 'rgba(255,240,200,0.3)'], [7, 'rgba(178,124,68,0.13)']]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(px + dx - (lean * len) / 2, py - len / 2);
          ctx.quadraticCurveTo(px + dx + 6, py, px + dx + (lean * len) / 2, py + len / 2);
          ctx.stroke();
        }
      });
    }
    ctx.filter = 'none';
    blotches(ctx, w, h, rand, 40, 20, 70, ['240,210,150,0.4', '206,158,98,0.14', '255,236,196,0.25']);
    // fine and faint: strong grains made the beach look like speckled stone
    speckle(ctx, w, h, rand, 9000, 1.8, ['255,250,232,0.3', '170,118,66,0.18', '255,226,170,0.25']);
    speckle(ctx, w, h, rand, 60, 4, ['255,246,232,0.85', '236,172,150,0.75']);
  });
}

// Tileable value noise for the ground, sea and sky shaders: R broad, G middling, B single grains, A a second broad set
let noiseTexture = null;
export function createNoiseTexture() {
  if (noiseTexture) return noiseTexture;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const rand = seeded(97);
  const octave = (cells) => {
    const grid = Float32Array.from({ length: cells * cells }, rand);
    const at = (x, y) => grid[(y % cells) * cells + (x % cells)];
    return (u, v) => {
      const [x, y] = [u * cells, v * cells];
      const [ix, iy] = [Math.floor(x), Math.floor(y)];
      const fx = (x - ix) * (x - ix) * (3 - 2 * (x - ix));
      const fy = (y - iy) * (y - iy) * (3 - 2 * (y - iy));
      const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx;
      const low = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
      return top + (low - top) * fy;
    };
  };
  const fbm = (cells) => {
    const layers = cells.map(octave);
    return (u, v) => {
      let sum = 0;
      let weight = 0;
      layers.forEach((f, i) => {
        sum += f(u, v) / 2 ** i;
        weight += 1 / 2 ** i;
      });
      return Math.min(255, Math.max(0, ((sum / weight - 0.5) * 1.7 + 0.5) * 255));
    };
  };
  const channels = [fbm([4, 8, 16, 32, 64]), fbm([8, 16, 32, 64]), () => rand() * 255, fbm([5, 10, 20, 40])];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      channels.forEach((f, k) => (data[(y * size + x) * 4 + k] = f(x / size, y / size)));
    }
  }
  noiseTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  noiseTexture.wrapS = noiseTexture.wrapT = THREE.RepeatWrapping;
  noiseTexture.magFilter = THREE.LinearFilter;
  noiseTexture.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTexture.generateMipmaps = true;
  noiseTexture.anisotropy = 4;
  noiseTexture.needsUpdate = true;
  return noiseTexture;
}

// Road paint atlas: the upper half is worn paint, the lower half the bumps of tactile paving
export function createRoadPaintTexture() {
  const tex = groundTexture('road-paint-v1', 512, 256, (ctx, w, h) => {
    const rand = seeded(71);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h / 2, rand, 2600, 3.5, ['132,128,122,0.75', '150,146,138,0.5', '90,86,80,0.35']);
    blotches(ctx, w, h / 2, rand, 26, 8, 40, ['120,116,110,0.45']);
    ctx.fillStyle = '#d9d9d9';
    ctx.fillRect(0, h / 2, w, h / 2);
    for (let x = 8; x < w; x += 16) {
      for (let y = h / 2 + 12; y < h - 6; y += 18) {
        for (const [dy, r, color] of [[2, 6, '#8a8a8a'], [0, 5, '#ffffff']]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y + dy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  });
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createMoonTexture() {
  return groundTexture('moon-v1', 256, 256, (ctx, w, h) => {
    const rand = seeded(83);
    const halo = ctx.createRadialGradient(128, 128, 56, 128, 128, 126);
    halo.addColorStop(0, 'rgba(178,200,255,0.42)');
    halo.addColorStop(1, 'rgba(140,160,240,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 128, 62, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#eef0ea';
    ctx.fillRect(0, 0, w, h);
    blotches(ctx, w, h, rand, 60, 8, 30, ['148,156,170,0.4', '255,255,250,0.3']);
    for (let i = 0; i < 26; i++) {
      const [a, d, r] = [rand() * 6.3, Math.sqrt(rand()) * 56, 2 + rand() * rand() * 11];
      const [x, y] = [128 + Math.cos(a) * d, 128 + Math.sin(a) * d];
      for (const [dx, color] of [[-1.2, 'rgba(255,255,252,0.75)'], [1, 'rgba(132,140,156,0.5)']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x + dx, y + dx, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const limb = ctx.createRadialGradient(112, 112, 30, 128, 128, 66);
    limb.addColorStop(0, 'rgba(90,104,140,0)');
    limb.addColorStop(1, 'rgba(90,104,140,0.45)');
    ctx.fillStyle = limb;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }, 1);
}

// Where the land is, for the sea's colour and surf: 1 inland, about 0.92 at the water's edge,
// falling evenly to 0 some 60 m out, so a shader gets the distance back as (0.92 - value) * SHORE_REACH
export const SHORE_REACH = 68;
export function createShoreTexture(polygons, box) {
  const size = 1024;
  const c = getCachedCanvas('shore-v1', size, size, (ctx) => {
    const [sx, sz] = [size / box.width, size / box.depth];
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);
    // one path for all of them, so that overlapping shores do not add up
    ctx.beginPath();
    for (const points of polygons) {
      points.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo']((x - box.minX) * sx, (z - box.minZ) * sz));
      ctx.closePath();
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    const steps = 11;
    ctx.strokeStyle = `rgba(255,255,255,${1 / 12})`;
    for (let i = 1; i <= steps; i++) {
      ctx.lineWidth = ((i * SHORE_REACH) / steps) * 2 * sx;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffffff';
    // filled one by one: in one path, shores that wind opposite ways would cancel out
    for (const points of polygons) {
      ctx.beginPath();
      for (const [x, z] of points) ctx.lineTo((x - box.minX) * sx, (z - box.minZ) * sz);
      ctx.fill();
    }
  });
  return makeCanvasTexture(c, (tex) => {
    tex.flipY = false;
  });
}

// Authentic 1986 Ocean Drive Solmar Art Deco facade generator:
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

    // Sun-warmed Solmar Beach Art Deco stucco plaster grain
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

      // Signature Solmar Beach Art Deco horizontal "eyebrow" sunshade ledge above every window row!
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

// Outfit fabric: night courier jacket or tailored suit linen
export function createOutfitFabricTexture(baseHex, patternHex, isCourier) {
  const key = `outfit:${baseHex}:${patternHex}:${isCourier ? 1 : 0}`;
  const c = getCachedCanvas(key, 256, 256, (ctx, w, h) => {
    if (isCourier) {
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

// Glowing 1986 Florida pastel/neon "SOLMAR 86" license plate texture
export function createLicensePlateTexture(text = 'SOLMAR 86') {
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

    // Corner mounting screw holes + 1986 registration tag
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

    // Top "SOLMAR" header
    ctx.fillStyle = '#ff2a85';
    ctx.font = '800 18px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SOLMAR', w * 0.5, 24);

    // Bold stamped plate characters with crisp shadow bevel
    const label = String(text || 'SOLMAR 86').toUpperCase().slice(0, 8);
    ctx.font = '900 46px Impact, Arial Black, sans-serif';
    ctx.fillStyle = 'rgba(0, 240, 255, 0.55)';
    ctx.fillText(label, w * 0.5 + 2, 69);
    ctx.fillStyle = '#0f3d5e';
    ctx.fillText(label, w * 0.5, 67);

    // Bottom "SUNSET BAY" footer
    ctx.fillStyle = '#0891b2';
    ctx.font = '700 13px Inter, system-ui, sans-serif';
    ctx.fillText('SUNSET BAY', w * 0.5, 106);
  });

  return makeCanvasTexture(c, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  });
}

// Crisp white SPD cruiser door panel with navy stripe, gold star badge & "SOLMAR POLICE" text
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

    // Classic 1986 SPD bold deep-navy beltline stripe + twin gold pinstripes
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

    // Gold SPD 6-point Shield & Star Badge on front door (centered around x = 148)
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

    // Inner gold emblem disk + SPD text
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
    ctx.fillText('SPD', 0, 1);
    ctx.restore();

    // Crisp bold "SOLMAR POLICE" header on upper door
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 32px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SOLMAR', 202, 74);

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

// Iconic 1986 128x384 vertical Art Deco Solmar hotel & club neon blade sign texture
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
