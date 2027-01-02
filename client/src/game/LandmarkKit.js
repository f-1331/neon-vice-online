// Shared tools of the landmarks: extra shapes, one atlas for all their signs, and joining of
// hand-placed meshes into vertex-coloured ones so detail costs no extra draw calls
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sculptor, SHAPES } from './Sculptor.js';

function shapeOf(g) {
  const position = g.attributes.position;
  return {
    pos: Array.from(position.array),
    nor: Array.from(g.attributes.normal.array),
    index: g.index ? Array.from(g.index.array) : Array.from({ length: position.count }, (_, i) => i),
  };
}

const extrude = (shape, curveSegments = 8) => new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments });

// Half a disc standing up, facing +z: width 1, height 1 from its flat base
SHAPES.lmArch = shapeOf(new THREE.CircleGeometry(0.5, 14, 0, Math.PI).scale(1, 2, 1).translate(0, -0.5, 0));
// The moulding round such an arch, one unit deep. Seven segments a half turn: there are hundreds
const bow = new THREE.Shape();
bow.absarc(0, 0, 0.5, 0, Math.PI, false);
bow.absarc(0, 0, 0.4, Math.PI, 0, true);
SHAPES.lmBow = shapeOf(extrude(bow, 7).scale(1, 2, 1).translate(0, -0.5, -0.5));
// Open round wall, for curved corners and bands (no caps: half the triangles of 'cyl')
SHAPES.lmTube = shapeOf(new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1, true));
// Thin hoop standing up, like the city's 'ring' at a quarter of the triangles
SHAPES.lmHoop = shapeOf(new THREE.TorusGeometry(0.5, 0.02, 3, 18));
// Wedge seen from above, pointing to +z: bows of boats
const point = new THREE.Shape([new THREE.Vector2(-0.5, 0.5), new THREE.Vector2(0.5, 0.5), new THREE.Vector2(0, -0.5)]);
SHAPES.lmPrism = shapeOf(extrude(point).rotateX(-Math.PI / 2).translate(0, -0.5, 0));

// A sail: right triangle, 1 wide and 1 high from its base, upright side at -x
const sail = new THREE.Shape([new THREE.Vector2(-0.5, -0.5), new THREE.Vector2(0.5, -0.5), new THREE.Vector2(-0.5, 0.5)]);
SHAPES.lmSail = shapeOf(extrude(sail).translate(0, 0, -0.5));

// ---- signs ----

// Every landmark sign is a region of one picture and a quad of one mesh
export class SignAtlas {
  constructor() {
    this.items = [];
  }

  // A sign of w x h metres at (x, y, z) facing yaw. Vertical signs stack their letters.
  add(text, color, w, h, x, y, z, yaw = 0, { bg = '#140a24', sub = '', both = false, script = false } = {}) {
    const key = [text, color, bg, sub, script, (w / h).toFixed(2)].join('|');
    this.items.push({ key, text, color, bg, sub, script, w, h, x, y, z, yaw });
    // the back of a two-faced sign is the same picture turned round, so it never reads mirrored
    if (both) this.items.push({ key, text, color, bg, sub, script, w, h, x: x - Math.sin(yaw) * 0.06, y, z: z - Math.cos(yaw) * 0.06, yaw: yaw + Math.PI });
    return this;
  }

  // Where each different picture goes on the sheet: rows of equal height, filled left to right
  layout(size = 2048) {
    const regions = new Map();
    for (const s of this.items) {
      if (regions.has(s.key)) continue;
      const tall = s.h > s.w * 1.4;
      const w = tall ? 128 : Math.min(1024, Math.round((128 * s.w) / s.h));
      const h = tall ? Math.min(640, Math.round((128 * s.h) / s.w)) : 128;
      regions.set(s.key, { ...s, w, h });
    }
    let x = 0;
    let y = 0;
    let row = 0;
    for (const r of [...regions.values()].sort((a, b) => b.h - a.h || b.w - a.w)) {
      if (x + r.w > size) {
        x = 0;
        y += row;
        row = 0;
      }
      r.u = x;
      r.v = y;
      x += r.w;
      row = Math.max(row, r.h);
    }
    return { regions, width: size, height: Math.max(128, y + row) };
  }

  // One mesh for all signs, or null without a document (tests)
  build(track = (o) => o) {
    if (typeof document === 'undefined' || !this.items.length) return null;
    const { regions, width, height } = this.layout();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    for (const r of regions.values()) paintSign(ctx, r);
    const tex = track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const material = track(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 1.25, roughness: 0.55 }));
    const parts = this.items.map((s) => {
      const r = regions.get(s.key);
      const g = new THREE.PlaneGeometry(s.w, s.h);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (r.u + 1 + uv.getX(i) * (r.w - 2)) / width, 1 - (r.v + 1 + (1 - uv.getY(i)) * (r.h - 2)) / height);
      }
      return g.rotateY(s.yaw).translate(s.x, s.y, s.z);
    });
    const mesh = new THREE.Mesh(track(mergeGeometries(parts)), material);
    for (const g of parts) g.dispose();
    return mesh;
  }
}

function paintSign(ctx, { u, v, w, h, text, color, bg, sub, script }) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(u, v, w, h);
  ctx.clip();
  ctx.translate(u, v);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.lineWidth = 2;
  ctx.strokeRect(17, 17, w - 34, h - 34);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const write = (label, x, y, size, max, fill) => {
    // hotels and clubs write their names in neon script, everyone else in capitals
    ctx.font = script ? `italic 700 ${size}px "Segoe Script", "Brush Script MT", cursive` : `900 ${size}px Orbitron, "Arial Black", Impact, sans-serif`;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = color;
    ctx.fillText(label, x, y, max);
    ctx.shadowBlur = 3;
    ctx.fillStyle = fill;
    ctx.fillText(label, x, y, max);
  };
  if (h > w * 1.4) {
    const letters = [...text];
    const step = (h - 48) / letters.length;
    letters.forEach((c, i) => write(c, w / 2, 24 + step * (i + 0.5), Math.min(68, step * 0.92), w - 30, '#ffffff'));
  } else if (sub) {
    write(text, w / 2, h * 0.4, 52, w - 56, '#ffffff');
    write(sub, w / 2, h * 0.75, 24, w - 56, '#ffffff');
  } else write(text, w / 2, h / 2 + 3, 60, w - 56, '#ffffff');
  ctx.restore();
}

// ---- joining hand-placed meshes ----

// Draws with a Sculptor and returns the finished meshes, for things that move as one piece
export function bake(materials, draw, track = (o) => o) {
  const s = new Sculptor();
  draw(s);
  const group = s.build(materials, track);
  // the small squares of near parts split a thing round its own origin: join them again
  const looks = new Map();
  for (const mesh of group.children) {
    const key = `${mesh.material.uuid}|${mesh.userData.reach}`;
    looks.set(key, [...(looks.get(key) || []), mesh]);
  }
  for (const [first, ...rest] of looks.values()) {
    if (!rest.length) continue;
    const parts = [first, ...rest].map((m) => m.geometry);
    first.geometry = track(mergeGeometries(parts));
    for (const g of parts) g.dispose();
    for (const mesh of rest) mesh.removeFromParent();
  }
  // too small to be worth letting go of, and some stand outside the city that cardLoss.js can make again
  for (const { geometry } of group.children) {
    geometry.userData.letGo = false;
    for (const part of [...Object.values(geometry.attributes), geometry.index]) part.onUpload(() => {});
  }
  return group;
}

// How a plain mesh looks once its colour sits in its corners; null if it has to stay as it is
function flatLook(o, keep) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || !o.frustumCulled) return null;
  const m = o.material;
  if (Array.isArray(m) || keep.has(m) || m.transparent || m.map || m.emissiveMap || m.isShaderMaterial || m.vertexColors) return null;
  if (!o.geometry.attributes.normal) return null;
  if (m.isMeshBasicMaterial) return { kind: 'glow', color: m.color };
  if (!m.color) return null;
  const e = m.emissive;
  if (e && (e.r + e.g + e.b) * m.emissiveIntensity > 0.5) return { kind: 'glow', color: m.color.clone().lerp(e, 0.6) };
  return { kind: m.metalness > 0.6 && m.roughness < 0.2 ? 'glass' : 'solid', color: m.color };
}

// Joins the untextured meshes under root into one per look. Whatever 'owner' still points at
// (parts it moves, materials it changes) stays separate, and so does everything inside those parts.
export function flattenColors(owner, root, materials, track = (o) => o) {
  const keep = new Set();
  const seen = new Set([owner.scene, root]);
  const walk = (v) => {
    if (!v || typeof v !== 'object' || seen.has(v) || ArrayBuffer.isView(v) || v.isTexture || v.isBufferGeometry) return;
    seen.add(v);
    if (v.isMaterial) keep.add(v);
    else if (v.isObject3D) {
      keep.add(v);
      walk(v.userData);
    } else (v instanceof Map || v instanceof Set || Array.isArray(v) ? v : Object.values(v)).forEach(walk);
  };
  for (const [name, value] of Object.entries(owner)) if (!/disposables$/i.test(name)) walk(value);

  const groups = new Map();
  const visit = (node, anchor, matrix) => {
    for (const child of node.children) {
      if (keep.has(child) || !child.visible) {
        visit(child, child, new THREE.Matrix4());
        continue;
      }
      child.updateMatrix();
      const local = matrix.clone().multiply(child.matrix);
      const look = flatLook(child, keep);
      if (look) {
        const key = `${anchor.id}|${look.kind}`;
        if (!groups.has(key)) groups.set(key, { anchor, kind: look.kind, parts: [] });
        groups.get(key).parts.push({ mesh: child, local, color: look.color });
      }
      visit(child, anchor, local);
    }
  };
  visit(root, root, new THREE.Matrix4());

  for (const { anchor, kind, parts } of groups.values()) {
    const baked = parts.map(({ mesh, local, color }) => {
      const src = mesh.geometry;
      const count = src.attributes.position.count;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', src.attributes.position.clone());
      g.setAttribute('normal', src.attributes.normal.clone());
      const rgba = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) rgba.set([color.r, color.g, color.b, kind === 'glass' ? 0 : 1], i * 4);
      g.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
      const index = src.index ? Array.from(src.index.array) : Array.from({ length: count }, (_, i) => i);
      if (local.determinant() < 0) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
      g.setIndex(index);
      return g.applyMatrix4(local);
    });
    const merged = new THREE.Mesh(track(mergeGeometries(baked)), materials[kind]);
    for (const g of baked) g.dispose();
    merged.castShadow = parts.some(({ mesh }) => mesh.castShadow);
    merged.receiveShadow = parts.some(({ mesh }) => mesh.receiveShadow);
    for (const { mesh } of parts) mesh.removeFromParent();
    anchor.add(merged);
  }
}
