import * as THREE from 'three';

// Every leaf, blossom, frond and bark picture of the city, painted once in code.
// Pale on purpose: the colour of each plant comes from its corners. [x, y, width, height] on the sheet.
export const SIZE = 1024;
// painted at twice that, or a leaf an arm's length away is a soft smear
export const SHARP = 2;
// A clear frame round each picture, or its neighbours bleed into the smaller copies as thin lines
export const PAD = 6;
export const TILES = {
  broad: [0, 0, 256, 256], small: [256, 0, 256, 256], bloom: [512, 0, 256, 256],
  needle: [0, 256, 256, 256], fan: [256, 256, 256, 256], dense: [512, 256, 256, 256], flower: [768, 256, 256, 256],
  frond: [0, 512, 768, 256], bark: [768, 512, 256, 512], banana: [0, 768, 512, 256], bract: [512, 768, 256, 256],
};

const DARK = ['#8fa98a', '#86a284', '#99b08a'];
const MID = ['#c6dcb6', '#b9d3b0', '#d4dfae'];
const LIGHT = ['#f4fbe4', '#ffffff', '#fbf6cc'];

function paint(g) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const any = (list) => list[Math.floor(rand() * list.length)];
  const TAU = Math.PI * 2;

  const at = (x, y, angle, draw) => {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    draw();
    g.restore();
  };
  const line = (x0, y0, x1, y1, width, color) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  const shape = (color, ...curves) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 0);
    for (const c of curves) g.quadraticCurveTo(...c);
    g.fill();
  };
  // a pointed leaf from its stalk outwards: one half in shade, a pale midrib
  const leaf = (x, y, angle, len, wide, color) => at(x, y, angle, () => {
    shape(color, [len * 0.4, -wide, len, 0], [len * 0.45, wide, 0, 0]);
    shape('rgba(30,70,40,0.2)', [len * 0.45, wide, len, 0], [len / 2, 0, 0, 0]);
    line(len * 0.06, 0, len * 0.8, 0, len * 0.04, 'rgba(255,255,225,0.65)');
  });
  // leaves piled from the dark ones behind to the bright ones in front, pointing out of the middle
  const cluster = (cx, cy, count, reach, len, fat = 0.3) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rand();
      // short and pale: long dark twigs read as black stars under a crown
      line(cx, cy, cx + Math.cos(a) * reach * 0.62, cy + Math.sin(a) * reach * 0.62, 2.6, '#a3a47e');
    }
    for (let i = 0; i < count; i++) {
      const d = i / count;
      const a = rand() * TAU;
      const r = Math.sqrt(rand()) * reach;
      const tones = d < 0.3 ? DARK : d < 0.68 ? MID : LIGHT;
      leaf(cx + Math.cos(a) * r, cy + Math.sin(a) * r, a + (rand() - 0.5) * 1.5, len * (0.75 + rand() * 0.5), len * (fat + rand() * 0.1), any(tones));
    }
  };
  const tile = (name, draw) => {
    const [x, y, w, h] = TILES[name];
    g.save();
    g.beginPath();
    g.rect(x + PAD, y + PAD, w - PAD * 2, h - PAD * 2);
    g.clip();
    g.translate(x, y);
    draw(w, h);
    g.restore();
  };

  // many small round leaves: a few big spears read as bamboo from under a tree
  tile('broad', () => cluster(128, 128, 720, 96, 13, 0.46));
  tile('small', () => cluster(128, 128, 640, 96, 13.5));

  const flower = (x, y, r, petal, heart) => {
    const turn = rand() * TAU;
    g.fillStyle = petal;
    for (let k = 0; k < 5; k++) {
      const a = turn + (k / 5) * TAU;
      g.beginPath();
      g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.4, a, 0, TAU);
      g.fill();
    }
    g.fillStyle = heart;
    g.beginPath();
    g.arc(x, y, r * 0.26, 0, TAU);
    g.fill();
  };
  tile('bloom', () => {
    for (let i = 0; i < 24; i++) {
      const a = rand() * TAU;
      const r = 26 + Math.sqrt(rand()) * 60;
      leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + rand() - 0.5, 34, 9, any(['#c8b8cc', '#d8cadb']));
    }
    for (let i = 0; i < 390; i++) {
      const d = i / 390;
      const a = rand() * TAU;
      const r = Math.sqrt(rand()) * 108;
      flower(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 4.5 + rand() * 4.5, any(d < 0.3 ? ['#c4b6ca', '#b6a8bd'] : d < 0.7 ? ['#e8def0', '#ded0e4'] : ['#ffffff', '#fff4fb']), d < 0.5 ? '#cdbccb' : '#fff6da');
    }
  });
  tile('needle', () => {
    // bunches of long needles bursting from many shoot tips
    for (let i = 0; i < 46; i++) {
      const d = i / 46;
      const a = rand() * TAU;
      const r = Math.sqrt(rand()) * 82;
      const [x, y] = [128 + Math.cos(a) * r, 128 + Math.sin(a) * r];
      const tones = d < 0.3 ? DARK : d < 0.7 ? MID : LIGHT;
      if (i % 4 === 0) line(128, 128, x, y, 3, '#8d7c5c');
      for (let k = 0; k < 22; k++) {
        const t = (k / 22) * TAU + rand() * 0.3;
        const len = 20 + rand() * 18;
        line(x, y, x + Math.cos(t) * len, y + Math.sin(t) * len, 2.8, any(tones));
      }
    }
  });
  tile('fan', () => {
    // a pleated round leaf on its stalk, seen along +x
    for (let i = 0; i < 25; i++) {
      const a = (i / 24 - 0.5) * 4.6;
      const len = 150 - Math.abs(a) * 24 + rand() * 14;
      at(96, 128, a, () => {
        shape(i % 2 ? '#e9f4cf' : '#b7cfa4', [len * 0.55, -13, len, 0], [len * 0.55, 13, 0, 0]);
        line(0, 0, len * 0.72, 0, 1.6, '#fbffe6');
      });
    }
    line(2, 128, 100, 128, 9, '#cdd49a');
  });
  tile('dense', (w, h) => {
    g.fillStyle = '#93ad8c';
    g.fillRect(0, 0, w, h);
    // painted narrow: a hedge piece stretches this picture along its length
    g.scale(0.65, 1);
    for (let i = 0; i < 800; i++) {
      const d = i / 800;
      leaf((rand() * w) / 0.65, rand() * h, rand() * TAU, 17 + rand() * 12, 8, any(d < 0.35 ? DARK : d < 0.75 ? MID : LIGHT));
    }
  });
  tile('flower', () => {
    g.translate(128, 128);
    for (let k = 0; k < 5; k++) {
      at(0, 0, (k / 5) * TAU, () => {
        shape(k % 2 ? '#f6eef2' : '#ffffff', [42, -86, 118, -34], [132, 0, 118, 34], [42, 86, 0, 0]);
        for (const b of [-0.3, 0, 0.3]) line(8, b * 8, 90, b * 70, 2.5, 'rgba(120,70,100,0.25)');
      });
    }
    g.fillStyle = '#7b4a5e';
    g.beginPath();
    g.arc(0, 0, 24, 0, TAU);
    g.fill();
    line(0, 0, 46, -52, 9, '#fff6c2');
    for (let i = 0; i < 7; i++) flower(38 + rand() * 22, -64 + rand() * 22, 7, '#ffe866', '#ffe866');
  });
  tile('frond', (w) => {
    // narrow leaflets with sky between their tips, or the plume is a striped board
    for (let i = 0; i < 40; i++) {
      const t = i / 39;
      const x = 24 + t * (w - 130);
      const len = 128 * Math.sin(Math.PI * (0.16 + t * 0.74)) + 16;
      for (const e of [-1, 1]) {
        leaf(x + rand() * 6, 128, e * (1.2 - t * 0.6 + rand() * 0.16), len * (0.84 + rand() * 0.28), 12.5, any(i % 4 === 0 ? MID : i % 4 === 2 ? LIGHT : ['#dcecc4', '#cfe2b8']));
      }
    }
    leaf(w - 120, 128, 0, 116, 14, '#f0f8d8');
    line(2, 128, w - 60, 128, 7, '#d6cf8e');
  });
  tile('banana', (w, h) => {
    const half = (e) => {
      g.beginPath();
      g.moveTo(26, h / 2);
      g.bezierCurveTo(90, h / 2 + e * 150, 380, h / 2 + e * 135, w - 6, h / 2);
      g.lineTo(26, h / 2);
    };
    for (const e of [-1, 1]) {
      g.fillStyle = e < 0 ? '#e6f4cc' : '#c9e0b0';
      half(e);
      g.fill();
      g.save();
      half(e);
      g.clip();
      for (let x = 40; x < w; x += 17) line(x, h / 2, x + 44, h / 2 + e * 130, 2.4, 'rgba(255,255,220,0.75)');
      // the wind tears it along the veins
      g.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 4; k++) {
        const x = 90 + k * 92 + rand() * 40;
        g.fillStyle = '#000';
        g.beginPath();
        g.moveTo(x, h / 2 + e * 24);
        g.lineTo(x + 40, h / 2 + e * 140);
        g.lineTo(x + 58, h / 2 + e * 140);
        g.fill();
      }
      g.restore();
    }
    line(2, h / 2, w - 30, h / 2, 9, '#f6f8cc');
  });
  tile('bract', () => {
    // bougainvillea: papery threes round a tiny cream heart, a few leaves among them
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU;
      const r = 30 + Math.sqrt(rand()) * 56;
      leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a, 34, 12, any(['#6f9a68', '#80aa70']));
    }
    for (let i = 0; i < 95; i++) {
      const d = i / 95;
      const a = rand() * TAU;
      const r = Math.sqrt(rand()) * 98;
      const [x, y] = [128 + Math.cos(a) * r, 128 + Math.sin(a) * r];
      const turn = rand() * TAU;
      for (let k = 0; k < 3; k++) leaf(x, y, turn + (k / 3) * TAU, 17 + rand() * 6, 11, any(d < 0.35 ? ['#c9b6c4', '#bda9b8'] : ['#ffffff', '#ffeef6', '#f4dcea']));
      g.fillStyle = '#fff7c8';
      g.beginPath();
      g.arc(x, y, 2.6, 0, TAU);
      g.fill();
    }
  });
  tile('bark', (w, h) => {
    g.fillStyle = '#d9cfc2';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = rand() * w;
      const y = rand() * h;
      line(x, y, x + (rand() - 0.5) * 14, y + 22 + rand() * 60, 2 + rand() * 5, any(['#a09082', '#8a7a6e', '#b7aa9c', '#f6efe2', '#ece2d4']));
    }
    for (let i = 0; i < 90; i++) { // short scars across the grain
      const [x, y] = [rand() * w, (i / 90) * h + rand() * 4];
      line(x, y, x + 8 + rand() * 26, y + (rand() - 0.5) * 4, 1.5, 'rgba(70,56,46,0.45)');
    }
    for (let i = 0; i < 4; i++) {
      const [x, y] = [30 + rand() * (w - 60), 50 + i * 120 + rand() * 40];
      for (const [rx, ry, color] of [[11, 17, '#e8dccb'], [7, 12, '#a39185'], [3, 6, '#7a695f']]) {
        g.fillStyle = color;
        g.beginPath();
        g.ellipse(x, y, rx, ry, 0, 0, TAU);
        g.fill();
      }
    }
  });
}

let atlas;
// Null without a page (tests run the city in Node)
export function plantAtlas() {
  if (atlas !== undefined) return atlas;
  if (typeof document === 'undefined') return (atlas = null);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE * SHARP;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.scale(SHARP, SHARP);
  paint(g);
  const data = new Uint8Array(g.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
  // Clear pixels keep a pale colour, or the smaller copies of the picture grow black rims
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) {
      data[i] = 214;
      data[i + 1] = 220;
      data[i + 2] = 200;
    }
  }
  atlas = new THREE.DataTexture(data, canvas.width, canvas.height);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.magFilter = THREE.LinearFilter;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.anisotropy = 4;
  atlas.needsUpdate = true;
  return atlas;
}
