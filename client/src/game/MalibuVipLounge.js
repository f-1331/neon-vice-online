import * as THREE from 'three';
import { CharacterRig } from './CharacterMesh.js';
import { createCityMaterials } from './Sculptor.js';
import { bake, flattenColors } from './LandmarkKit.js';

// 1986 Club Meridian VIP Neon Penthouse Lounge (100% Procedural Three.js, ZERO THREE.PointLights!)
// Positioned cleanly atop Club Meridian (cx=250, y=20.05, cz=-102) with panoramic ocean views,
// glowing red-carpet street portal at (276.5, 0, -102), spinning mirror disco ball, neon dancefloor,
// velvet VIP booths, tropical cocktail bar, DJ synthwave jukebox, VIP mirror, and animated clubbers.

export const MALIBU_VIP_CONFIG = {
  // Street-level glowing VIP Red-Carpet Portal right outside Club Meridian on Ocean Drive
  entrance: { x: 276.5, y: 0, z: -102, radius: 4.8 },
  exitReturn: { x: 279.0, y: 0, z: -102, yaw: Math.PI / 2 },
  // Walkable 3D VIP Penthouse Room bounds atop Club Meridian (maxY = 20)
  center: { x: 250, y: 20.05, z: -102 },
  spawnInside: { x: 250, y: 20.05, z: -97.6, yaw: Math.PI },
  bounds: { minX: 236.8, maxX: 263.2, minZ: -112.2, maxZ: -92.2 },
  stations: {
    exit: { id: 'exit', x: 250, z: -92.6, radius: 2.6, label: 'Exit VIP Elevator to Ocean Drive' },
    bar: { id: 'bar', x: 239.2, z: -102, radius: 3.6, label: 'VIP Tropical Bar (Full HP + Speed Boost)' },
    sofa: { id: 'sofa', x: 250, z: -110.2, radius: 3.8, label: 'Velvet VIP Sofa (Full HP + 50 Armor)' },
    jukebox: { id: 'jukebox', x: 261.2, z: -102, radius: 3.6, label: '1986 Synthwave DJ Deck (Switch Track + Strobe)' },
    mirror: { id: 'mirror', x: 259.2, z: -93.6, radius: 3.2, label: 'VIP Wardrobe Mirror (Outfits & Barber Shop)' },
  },
};

function createDiscoFloorTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.fillStyle = '#0c061d';
  ctx.fillRect(0, 0, 512, 512);

  const cells = 8;
  const step = 512 / cells;
  const palette = ['#ff2a85', '#00f0ff', '#a855f7', '#ffd84d', '#1c103a', '#160b30'];

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const idx = (r * 3 + c * 5) % palette.length;
      const isLit = (r + c) % 2 === 0;
      ctx.fillStyle = isLit ? palette[idx] : '#140a2b';
      ctx.globalAlpha = isLit ? 0.82 : 0.95;
      ctx.fillRect(c * step + 4, r * step + 4, step - 8, step - 8);

      // Glossy inner highlight
      ctx.strokeStyle = isLit ? 'rgba(255,255,255,0.45)' : 'rgba(0,240,255,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(c * step + 6, r * step + 6, step - 12, step - 12);
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVipSignTexture(text, accent = '#ff2a85', sub = '1986 PENTHOUSE LOUNGE') {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.fillStyle = '#120624';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50);

  ctx.shadowBlur = 10;
  ctx.fillStyle = '#00f0ff';
  ctx.font = '700 20px Orbitron, sans-serif';
  ctx.fillText(sub, 256, 94);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Panelled walls, window mullions, a coffered ceiling, rugs, plants and the small things on the tables
function dressLounge(s, W, D, H) {
  const gold = '#e8b84a';
  const dark = '#1d0f38';
  const [hw, hd] = [W / 2, D / 2];
  for (const e of [-1, 1]) {
    for (let x = -hw + 2.6; x < hw - 1; x += 2.6) {
      s.add('slab', x, H / 2 + 0.7, e * (hd - 0.1), 0.12, H - 1.4, 0.12, gold);
      s.add('slab', x - 1.3, 0.68, e * (hd - 0.18), 1.9, 0.82, 0.08, '#3a1c63');
    }
    for (const y of [1.4, 4.2, H - 0.4]) s.add('slab', 0, y, e * (hd - 0.12), W - 0.4, 0.1, 0.12, gold);
    for (let z = -hd + 2.75; z < hd - 1; z += 2.75) {
      s.add('slab', e * (hw - 0.1), H / 2 + 0.6, z, 0.12, H - 1.2, 0.12, gold);
      s.add('slab', e * (hw - 0.18), 0.6, z - 1.375, 0.08, 0.74, 2, '#3a1c63');
    }
    for (const y of [1.25, H - 0.4]) s.add('slab', e * (hw - 0.12), y, 0, 0.12, 0.1, D - 0.4, gold);
  }
  for (let x = -hw + 3.5; x < hw - 2; x += 3.5) s.add('slab', x, H - 0.3, 0, 0.18, 0.24, D - 0.4, dark);
  for (let z = -hd + 3.7; z < hd - 2; z += 3.65) s.add('slab', 0, H - 0.34, z, W - 0.4, 0.22, 0.18, dark);
  // rugs under the sofa and inside the lift door
  for (const [z, w, d] of [[-7, 9.6, 5], [8.6, 5, 3.4]]) {
    s.add('slab', 0, 0.02, z, w, 0.04, d, gold);
    s.add('slab', 0, 0.045, z, w - 0.3, 0.02, d - 0.3, '#5a1540');
  }
  // sofa cushions, and drinks on the coffee table
  for (let x = -2.6; x <= 2.7; x += 1.3) {
    s.add('box', x, 0.66, -8.35, 1.2, 0.2, 1.4, '#a81f5f');
    s.add('box', x, 1.06, -9.04, 1.14, 0.72, 0.24, x % 2.6 ? '#d23a80' : '#e0598f', { rx: -0.14 });
  }
  for (const [x, z] of [[-1.2, -6.7], [-0.3, -6.4], [0.9, -6.75], [1.3, -6.35]]) {
    s.add('cyl', x, 0.62, z, 0.14, 0.22, 0.14, '#9be7ff', { kind: 'glass', lit: 0.5 });
    s.add('stick', x + 0.03, 0.8, z, 0.02, 0.24, 0.02, '#ffd84d', { rz: 0.25 });
  }
  // bar: a second shelf of bottles, footrail and stool columns
  const drinks = ['#ff6fae', '#5ff0ff', '#ffd84d', '#8dff9a', '#c59bff'];
  for (const y of [1.45, 2.62]) {
    s.add('slab', -12.55, y, 0, 0.55, 0.07, 8.4, gold);
    for (let i = 0; i < 22; i++) {
      const z = -3.9 + i * 0.37;
      s.add('cyl', -12.55, y + 0.22, z, 0.15, 0.36, 0.15, drinks[(i * 3) % 5], { kind: 'glow' });
      s.add('stick', -12.55, y + 0.5, z, 0.06, 0.2, 0.06, '#f4f1ea');
    }
  }
  s.limb(-8.9, 0.22, -4.6, -8.9, 0.22, 4.6, 0.08, gold);
  for (let i = -3; i <= 3; i += 2) s.add('disc', -9.05, 0.8, i * 1.15, 0.7, 1, 0.7, '#e04b8c');
  for (let z = -3.6; z <= 3.7; z += 1.2) s.add('slab', -9.83, 0.6, z, 0.08, 0.9, 0.9, '#3a1c63');
  // speaker stacks beside the DJ
  for (const z of [-4.2, 4.2]) {
    s.add('box', 12.2, 1.2, z, 1.2, 2.4, 1.3, '#120a22');
    for (const [y, d] of [[0.65, 0.8], [1.5, 0.8], [2.1, 0.34]]) {
      s.add('disc', 11.58, y, z, d, 1, d, '#3b3b4f', { rz: Math.PI / 2 });
      s.add('disc', 11.57, y, z, d * 0.55, 1, d * 0.55, '#8a8aa8', { rz: Math.PI / 2 });
    }
  }
  // mixer, record labels and tone arms on the DJ desk; a dark mat leaves only a neon edge
  s.add('slab', 11.4, 1.35, 0, 1.52, 0.02, 5.3, '#1b1030');
  s.add('box', 11.35, 1.41, 0, 0.8, 0.14, 0.9, '#3b3b4f');
  for (let i = 0; i < 8; i++) s.add('nut', 11.15 + (i % 2) * 0.3, 1.52, -0.3 + Math.floor(i / 2) * 0.2, 0.09, 0.1, 0.09, i % 3 ? '#e5e7eb' : '#5ff0ff', { kind: 'glow' });
  for (const z of [-1.1, 1.1]) {
    s.add('disc', 11.4, 1.425, z, 0.3, 1, 0.3, '#ffd84d');
    s.limb(11.85, 1.5, z - 0.35, 11.55, 1.47, z - 0.05, 0.05, '#e5e7eb');
  }
  // side booths round small tables, palms in the far corners, framed pictures
  for (const [x, z] of [[-7.6, -7.4], [-7.6, 7.4], [7.6, -7.4]]) {
    s.add('cyl', x, 0.38, z, 0.16, 0.76, 0.16, gold);
    s.add('cyl', x, 0.79, z, 1.3, 0.08, 1.3, '#2b1650');
    s.add('ball', x, 0.95, z, 0.2, 0.24, 0.2, '#ffd9a0', { kind: 'glow' });
    for (const e of [-1, 1]) {
      s.add('box', x + e * 1.25, 0.28, z, 0.8, 0.56, 1.4, '#86194f');
      s.add('box', x + e * 1.62, 0.82, z, 0.24, 1, 1.5, '#c0266e');
      s.add('slab', x + e * 1.5, 1.34, z, 0.4, 0.1, 1.56, gold);
      for (const k of [-0.35, 0.35]) {
        s.add('box', x + e * 1.2, 0.62, z + k, 0.66, 0.14, 0.64, '#d23a80');
        s.add('slab', x + e * 1.47, 0.95, z + k, 0.12, 0.6, 0.6, '#e0598f', { rz: -e * 0.12 });
      }
      s.add('cyl', x + e * 0.3, 0.96, z + e * 0.25, 0.14, 0.24, 0.14, '#9be7ff', { kind: 'glass', lit: 0.5 });
    }
  }
  for (const [x, z] of [[-12.4, -9.4], [12.4, -9.4], [-12.4, 9.4], [6, 9.8]]) {
    s.add('taper', x, 0.4, z, 0.8, -0.8, 0.8, '#d9774e');
    s.add('stick', x, 1.5, z, 0.14, 1.6, 0.14, '#8a6540');
    for (let i = 0; i < 6; i++) s.add('frond', x, 2.3, z, 1.5, 1.2, 1.1, i % 2 ? '#2f9e5b' : '#4bbf6a', { ry: i * 1.05, rz: 0.25 });
  }
  const art = ['#ff7a59', '#35d0c0', '#ffd166'];
  [-9, -5.5, 5.5].forEach((x, i) => {
    s.add('slab', x, 3, -hd + 0.2, 2.1, 1.5, 0.1, gold);
    s.add('slab', x, 3, -hd + 0.27, 1.9, 1.3, 0.04, art[i]);
    s.add('disc', x + 0.3, 3.2, -hd + 0.31, 0.6, 1, 0.6, '#fff1c9', { rx: Math.PI / 2 });
    s.add('gable', x - 0.2, 2.6, -hd + 0.3, 0.04, 0.6, 1.4, '#3a1c63', { ry: Math.PI / 2 });
  });
}

export class MalibuVipLounge {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.disposables = [];
    this.discoBall = null;
    this.lightBeams = null;
    this.portalRing = null;
    this.floorMat = null;
    this.eqBars = [];
    this.npcs = [];
    this.strobeBoostSec = 0;
    this.interior = new THREE.Group(); // furniture and guests, drawn only while the player is inside
    this.materials = createCityMaterials();
    for (const m of Object.values(this.materials)) this._track(m);

    this._buildStreetEntrancePortal();
    this._buildPenthouseInterior();

    this.scene.add(this.group);
  }

  _track(resource) {
    if (resource) this.disposables.push(resource);
    return resource;
  }

  _buildStreetEntrancePortal() {
    const { x, z } = MALIBU_VIP_CONFIG.entrance;
    const portalGroup = new THREE.Group();
    portalGroup.position.set(x, 0.04, z);

    // Plush Hot-Pink & Gold Red Carpet runner outside Club Meridian door
    const carpetMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#b91c5c', roughness: 0.72, metalness: 0.08 })
    );
    const carpet = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.6, 0.06, 3.2)), carpetMat);
    portalGroup.add(carpet);

    const trimMat = this._track(
      new THREE.MeshBasicMaterial({ color: '#ffd84d' })
    );
    for (const tz of [-1.52, 1.52]) {
      const strip = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.6, 0.075, 0.12)), trimMat);
      strip.position.set(0, 0.01, tz);
      portalGroup.add(strip);
    }

    // Brass VIP velvet rope stanchions
    const postGeo = this._track(new THREE.CylinderGeometry(0.06, 0.09, 1.05, 8));
    const postMat = this._track(new THREE.MeshStandardMaterial({ color: '#ffd84d', metalness: 0.85, roughness: 0.22 }));
    for (const px of [-2.2, 2.2]) {
      for (const pz of [-1.7, 1.7]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, 0.52, pz);
        portalGroup.add(post);
      }
    }

    // Pulsing glowing cyan/magenta entry portal halo on carpet
    const ringGeo = this._track(new THREE.RingGeometry(1.15, 1.55, 28));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff2a85',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.portalRing = new THREE.Mesh(ringGeo, ringMat);
    this.portalRing.position.set(0.3, 0.06, 0);
    portalGroup.add(this.portalRing);

    // Overhead Glowing "MERIDIAN VIP" Arch Sign facing Ocean Drive (+X)
    const signTex = this._track(createVipSignTexture('MERIDIAN VIP', '#ff2a85', 'PRESS [E] TO ENTER'));
    const signMat = this._track(
      new THREE.MeshBasicMaterial({
        map: signTex || null,
        color: signTex ? 0xffffff : 0xff2a85,
        side: THREE.DoubleSide,
      })
    );
    const sign = new THREE.Mesh(this._track(new THREE.PlaneGeometry(4.4, 1.1)), signMat);
    sign.rotation.y = Math.PI / 2;
    sign.position.set(-1.4, 3.25, 0);
    portalGroup.add(sign);

    flattenColors(this, portalGroup, this.materials, (r) => this._track(r));
    this.group.add(portalGroup);
  }

  _buildPenthouseInterior() {
    const { x: cx, y: cy, z: cz } = MALIBU_VIP_CONFIG.center;
    const room = new THREE.Group();
    room.position.set(cx, cy, cz);

    const W = 28;
    const D = 22;
    const H = 6.6;

    // 1. Luxury Dark Marble Outer Floor + Backlit Neon Checkered Center Dancefloor
    const marbleMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#140b29', roughness: 0.25, metalness: 0.35 })
    );
    const floor = new THREE.Mesh(this._track(new THREE.BoxGeometry(W, 0.22, D)), marbleMat);
    floor.position.set(0, -0.11, 0);
    room.add(floor);

    const discoTex = this._track(createDiscoFloorTexture());
    this.floorMat = this._track(
      new THREE.MeshStandardMaterial({
        map: discoTex || null,
        emissiveMap: discoTex || null,
        color: '#ffffff',
        emissive: new THREE.Color('#ff2a85'),
        emissiveIntensity: 0.75,
        roughness: 0.18,
        metalness: 0.25,
      })
    );
    const danceFloor = new THREE.Mesh(this._track(new THREE.PlaneGeometry(11.5, 9.5)), this.floorMat);
    danceFloor.rotation.x = -Math.PI / 2;
    danceFloor.position.set(0, 0.02, 0.5);
    room.add(danceFloor);

    // 2. Ceiling Canopy with Recessed Neon Pink & Cyan Cove Strips
    const ceilMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#110622', roughness: 0.65, metalness: 0.2 })
    );
    const ceiling = new THREE.Mesh(this._track(new THREE.BoxGeometry(W + 0.6, 0.35, D + 0.6)), ceilMat);
    ceiling.position.set(0, H, 0);
    room.add(ceiling);

    const neonPinkMat = this._track(new THREE.MeshBasicMaterial({ color: '#ff2a85' }));
    const neonCyanMat = this._track(new THREE.MeshBasicMaterial({ color: '#00f0ff' }));
    const neonGoldMat = this._track(new THREE.MeshBasicMaterial({ color: '#ffd84d' }));

    // Ceiling neon rectangle frame
    const stripFB = this._track(new THREE.BoxGeometry(W - 2.4, 0.14, 0.16));
    const stripLR = this._track(new THREE.BoxGeometry(0.16, 0.14, D - 2.4));
    for (const sz of [-(D / 2 - 1.2), D / 2 - 1.2]) {
      const m = new THREE.Mesh(stripFB, neonPinkMat);
      m.position.set(0, H - 0.24, sz);
      room.add(m);
    }
    for (const sx of [-(W / 2 - 1.2), W / 2 - 1.2]) {
      const m = new THREE.Mesh(stripLR, neonCyanMat);
      m.position.set(sx, H - 0.24, 0);
      room.add(m);
    }

    // 3. Panoramic Tinted Synthwave Glass Walls + Glowing Corner Columns (Ocean View to the East!)
    const glassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#2e164e',
        emissive: '#14082b',
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.28,
        roughness: 0.12,
        metalness: 0.65,
        side: THREE.DoubleSide,
      })
    );
    const wallSolidMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#1b0c36', roughness: 0.52, metalness: 0.22 })
    );

    // North & South accent walls (solid lower wainscot + panoramic glass upper)
    for (const sz of [-D / 2, D / 2]) {
      const lower = new THREE.Mesh(this._track(new THREE.BoxGeometry(W, 1.35, 0.28)), wallSolidMat);
      lower.position.set(0, 0.675, sz);
      room.add(lower);

      const upper = new THREE.Mesh(this._track(new THREE.PlaneGeometry(W, H - 1.35)), glassMat);
      upper.position.set(0, 1.35 + (H - 1.35) / 2, sz);
      room.add(upper);
    }
    // East & West panoramic sunset ocean windows
    for (const sx of [-W / 2, W / 2]) {
      const lower = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.28, 1.2, D)), wallSolidMat);
      lower.position.set(sx, 0.6, 0);
      room.add(lower);

      const upper = new THREE.Mesh(this._track(new THREE.PlaneGeometry(D, H - 1.2)), glassMat);
      upper.rotation.y = Math.PI / 2;
      upper.position.set(sx, 1.2 + (H - 1.2) / 2, 0);
      room.add(upper);
    }

    // Corner Neon Columns
    const colGeo = this._track(new THREE.CylinderGeometry(0.32, 0.36, H, 10));
    const colMat = this._track(new THREE.MeshStandardMaterial({ color: '#261447', roughness: 0.3, metalness: 0.5 }));
    for (const sx of [-W / 2 + 0.5, W / 2 - 0.5]) {
      for (const sz of [-D / 2 + 0.5, D / 2 - 0.5]) {
        const col = new THREE.Mesh(colGeo, colMat);
        col.position.set(sx, H / 2, sz);
        room.add(col);
        const neonBar = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.1, H - 0.6, 0.1)), neonCyanMat);
        neonBar.position.set(sx * 0.94, H / 2, sz * 0.94);
        room.add(neonBar);
      }
    }

    // 4. Spinning 3D Mirror Disco Ball + 4 Additive Pastel Volumetric Light Cones (0 PointLights!)
    const rod = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6)),
      colMat
    );
    rod.position.set(0, H - 0.8, 0.5);
    room.add(rod);

    const ballMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#38bdf8',
        emissiveIntensity: 0.45,
        metalness: 0.96,
        roughness: 0.08,
        flatShading: true,
      })
    );
    this.discoBall = new THREE.Mesh(this._track(new THREE.IcosahedronGeometry(0.75, 2)), ballMat);
    this.discoBall.position.set(0, H - 1.6, 0.5);
    room.add(this.discoBall);

    this.lightBeams = new THREE.Group();
    this.lightBeams.position.set(0, H - 1.6, 0.5);
    const coneGeo = this._track(new THREE.ConeGeometry(2.6, 5.4, 14, 1, true));
    coneGeo.translate(0, -2.7, 0);
    const beamColors = ['#ff2a85', '#00f0ff', '#a855f7', '#ffd84d'];
    for (let i = 0; i < 4; i++) {
      const bMat = this._track(
        new THREE.MeshBasicMaterial({
          color: beamColors[i],
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const beam = new THREE.Mesh(coneGeo, bMat);
      beam.rotation.z = 0.52;
      beam.rotation.y = (i * Math.PI) / 2;
      this.lightBeams.add(beam);
    }
    room.add(this.lightBeams);

    // 5. Plush Velvet VIP Lounge Sofa & Neon Coffee Table (North Side, z = -8.6)
    const velvetMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#86194f', roughness: 0.78, metalness: 0.08 })
    );
    const cushionMat = this._track(
      new THREE.MeshStandardMaterial({ color: '#c0266e', roughness: 0.72, metalness: 0.08 })
    );
    const sofaGroup = new THREE.Group();
    sofaGroup.position.set(0, 0, -8.5);
    // Main velvet sofa base & backrest
    const sBase = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.2, 0.58, 1.85)), velvetMat);
    sBase.position.set(0, 0.29, 0);
    const sBack = new THREE.Mesh(this._track(new THREE.BoxGeometry(7.4, 1.15, 0.42)), cushionMat);
    sBack.position.set(0, 0.82, -0.78);
    sofaGroup.add(sBase, sBack);
    // Left & right wrap-around VIP booth arms
    for (const sx of [-3.55, 3.55]) {
      const arm = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.55, 0.92, 2.5)), velvetMat);
      arm.position.set(sx, 0.46, 0.32);
      sofaGroup.add(arm);
    }
    // Glowing neon glass coffee table in front of sofa
    const tableBase = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.4, 0.42, 1.35)), colMat);
    tableBase.position.set(0, 0.21, 1.9);
    const tableTop = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.7, 0.08, 1.55)), neonCyanMat);
    tableTop.position.set(0, 0.46, 1.9);
    sofaGroup.add(tableBase, tableTop);
    // Overhead "VIP LOUNGE" neon sign on north wall
    const loungeTex = this._track(createVipSignTexture('VIP LOUNGE', '#ff2a85', 'RELAX • FULL HP & ARMOR'));
    const loungeSign = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(6.2, 1.5)),
      this._track(new THREE.MeshBasicMaterial({ map: loungeTex || null, color: loungeTex ? 0xffffff : 0xff2a85 }))
    );
    loungeSign.position.set(0, 3.8, -1.7);
    sofaGroup.add(loungeSign);
    this.interior.add(sofaGroup);

    // 6. 1986 Glowing Tropical Cocktail Bar (West Side, x = -11.2)
    const barGroup = new THREE.Group();
    barGroup.position.set(-11.2, 0, 0);
    const counter = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.5, 1.18, 9.2)), wallSolidMat);
    counter.position.set(0.6, 0.59, 0);
    const counterTop = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.85, 0.12, 9.5)), neonCyanMat);
    counterTop.position.set(0.6, 1.22, 0);
    const backShelf = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.55, 3.2, 8.4)), colMat);
    backShelf.position.set(-1.7, 1.8, 0);
    barGroup.add(counter, counterTop, backShelf);

    // Glowing neon cocktail bottles along the shelf
    const bottleGeo = this._track(new THREE.CylinderGeometry(0.08, 0.1, 0.42, 6));
    const bottleColors = [neonPinkMat, neonCyanMat, neonGoldMat];
    for (let i = 0; i < 9; i++) {
      const b = new THREE.Mesh(bottleGeo, bottleColors[i % 3]);
      b.position.set(-1.35, 2.0 + (i % 2) * 0.72, -3.2 + i * 0.8);
      barGroup.add(b);
    }
    // Chrome Barstools
    const stoolGeo = this._track(new THREE.CylinderGeometry(0.32, 0.24, 0.78, 10));
    for (let i = -3; i <= 3; i += 2) {
      const stool = new THREE.Mesh(stoolGeo, cushionMat);
      stool.position.set(2.15, 0.39, i * 1.15);
      barGroup.add(stool);
    }
    const barTex = this._track(createVipSignTexture('TROPICAL BAR', '#00f0ff', 'MOCKTAILS & ENERGY'));
    const barSign = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(4.8, 1.2)),
      this._track(new THREE.MeshBasicMaterial({ map: barTex || null, color: barTex ? 0xffffff : 0x00f0ff }))
    );
    barSign.rotation.y = Math.PI / 2;
    barSign.position.set(-1.3, 4.1, 0);
    barGroup.add(barSign);
    this.interior.add(barGroup);

    // 7. Synthwave DJ Booth & Animated 12-Bar Neon Equalizer (East Side, x = 11.4)
    const djGroup = new THREE.Group();
    djGroup.position.set(11.4, 0, 0);
    const djDesk = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.6, 1.25, 5.4)), wallSolidMat);
    djDesk.position.set(0, 0.625, 0);
    const djTrim = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.72, 0.12, 5.5)), neonPinkMat);
    djTrim.position.set(0, 1.28, 0);
    djGroup.add(djDesk, djTrim);

    // Twin Vinyl Turntables
    const deckGeo = this._track(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 16));
    const deckMat = this._track(new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.2 }));
    for (const tz of [-1.1, 1.1]) {
      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.set(0, 1.38, tz);
      djGroup.add(deck);
    }

    // 12 Animated Neon Equalizer Bars behind DJ Booth
    const eqGeo = this._track(new THREE.BoxGeometry(0.18, 1.0, 0.32));
    for (let i = 0; i < 12; i++) {
      const bar = new THREE.Mesh(eqGeo, i % 2 === 0 ? neonPinkMat : neonCyanMat);
      bar.position.set(1.25, 2.2, -2.75 + i * 0.5);
      bar.userData.phase = i * 0.55;
      djGroup.add(bar);
      this.eqBars.push(bar);
    }
    this.interior.add(djGroup);

    // 8. VIP Dressing Mirror Station (South-East corner, x = 9.5, z = 9.2)
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(9.4, 0, 9.5);
    const mFrame = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.6, 3.2, 0.22)), neonGoldMat);
    mFrame.position.set(0, 1.65, 0);
    const mGlass = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(2.25, 2.85, 0.26)),
      this._track(new THREE.MeshStandardMaterial({ color: '#80ecff', metalness: 0.95, roughness: 0.05 }))
    );
    mGlass.position.set(0, 1.65, -0.02);
    mirrorGroup.add(mFrame, mGlass);
    this.interior.add(mirrorGroup);

    // 9. Glowing Gold VIP Elevator Exit Door (recessed flush into South Wall, z = +10.88)
    const elevGroup = new THREE.Group();
    elevGroup.position.set(0, 0, 10.88);
    const elevFrame = new THREE.Mesh(this._track(new THREE.BoxGeometry(3.2, 3.4, 0.16)), neonGoldMat);
    elevFrame.position.set(0, 1.7, 0);
    const elevDoor = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(2.65, 3.05, 0.2)),
      this._track(new THREE.MeshStandardMaterial({ color: '#1e1035', metalness: 0.78, roughness: 0.2 }))
    );
    elevDoor.position.set(0, 1.55, -0.02);
    const exitTex = this._track(createVipSignTexture('EXIT ELEVATOR', '#ffd84d', 'PRESS [E] -> OCEAN DRIVE'));
    const exitSign = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(3.6, 0.9)),
      this._track(new THREE.MeshBasicMaterial({ map: exitTex || null, color: exitTex ? 0xffffff : 0xffd84d }))
    );
    exitSign.rotation.y = Math.PI;
    exitSign.position.set(0, 3.95, -0.15);
    elevGroup.add(elevFrame, elevDoor, exitSign);
    this.interior.add(elevGroup);

    const track = (r) => this._track(r);
    this.interior.add(bake(this.materials, (sculptor) => dressLounge(sculptor, W, D, H), track));
    room.add(this.interior);
    flattenColors(this, room, this.materials, track);

    // 10. 3 Stylish 1986 VIP Clubbers & Bartender NPCs (100% clean PG-13!)
    const npcConfigs = [
      { nickname: 'VIP Bartender', outfitId: 'tuxedo-boss', hairStyle: 'slickback', accessory: 'gold-chain', x: -12.1, z: 0, yaw: Math.PI / 2, dance: false },
      { nickname: 'DJ Neon', outfitId: 'neon-pink', hairStyle: 'pompadour', accessory: 'neon-visor', x: 12.2, z: 0, yaw: -Math.PI / 2, dance: true },
      { nickname: 'VIP Guest', outfitId: 'vice-white', hairStyle: 'long-wave', accessory: 'aviators', x: -2.2, z: 1.4, yaw: 0.8, dance: true },
      { nickname: 'VIP Guest', outfitId: 'miami-cyan', hairStyle: 'afro', accessory: 'gold-chain', x: 2.5, z: -1.1, yaw: -2.2, dance: true },
    ];
    for (let i = 0; i < npcConfigs.length; i++) {
      const cfg = npcConfigs[i];
      const rig = new CharacterRig({
        nickname: cfg.nickname,
        outfitId: cfg.outfitId,
        hairStyle: cfg.hairStyle,
        accessory: cfg.accessory,
        isLocal: false,
      });
      rig.group.position.set(cfg.x, 0, cfg.z);
      rig.group.rotation.y = cfg.yaw;
      this.interior.add(rig.group);
      this.npcs.push({ rig, baseYaw: cfg.yaw, dance: cfg.dance, phase: i * 1.4 });
    }

    this.group.add(room);
  }

  triggerStrobeBoost(durationSec = 4.5) {
    this.strobeBoostSec = Math.max(this.strobeBoostSec, durationSec);
  }

  update(dt, elapsedSec, playerX, playerZ, inVip = false) {
    // Pulse street-level entrance ring when near Club Meridian
    if (this.portalRing) {
      const s = 0.92 + Math.sin(elapsedSec * 4.5) * 0.14;
      this.portalRing.scale.set(s, s, 1);
      this.portalRing.material.opacity = 0.62 + Math.sin(elapsedSec * 5.0) * 0.25;
    }

    this.interior.visible = inVip;
    // Distance-cull heavy interior animations when player is far away
    const dx = MALIBU_VIP_CONFIG.center.x - (playerX || 0);
    const dz = MALIBU_VIP_CONFIG.center.z - (playerZ || 0);
    this.lightBeams.visible = inVip || dx * dx + dz * dz < 90 * 90;
    if (!inVip && dx * dx + dz * dz > 160 * 160) return;

    if (this.strobeBoostSec > 0) {
      this.strobeBoostSec = Math.max(0, this.strobeBoostSec - dt);
    }
    const speedMult = this.strobeBoostSec > 0 ? 2.4 : 1.0;

    if (this.discoBall) {
      this.discoBall.rotation.y += dt * 0.85 * speedMult;
    }
    if (this.lightBeams) {
      this.lightBeams.rotation.y -= dt * 0.62 * speedMult;
    }
    if (this.floorMat) {
      const beat = 0.5 + 0.5 * Math.sin(elapsedSec * Math.PI * 3.8 * speedMult);
      this.floorMat.emissiveIntensity = 0.48 + beat * (this.strobeBoostSec > 0 ? 0.95 : 0.45);
    }
    for (let i = 0; i < this.eqBars.length; i++) {
      const bar = this.eqBars[i];
      const h = 0.45 + Math.abs(Math.sin(elapsedSec * 6.5 * speedMult + bar.userData.phase)) * 2.15;
      bar.scale.y = h;
      bar.position.y = 1.45 + h * 0.5;
    }
    if (!inVip) return; // the guests are not drawn
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (n.dance) {
        n.rig.updateAnimation('walk', dt * 0.65 * speedMult);
        n.rig.group.rotation.y = n.baseYaw + Math.sin(elapsedSec * 2.4 + n.phase) * 0.35;
        n.rig.group.position.y = Math.abs(Math.sin(elapsedSec * 4.8 + n.phase)) * 0.08;
      } else {
        n.rig.updateAnimation('idle', dt);
      }
    }
  }

  dispose() {
    for (let i = 0; i < this.npcs.length; i++) {
      this.npcs[i].rig?.dispose?.();
    }
    this.npcs = [];
    for (let i = 0; i < this.disposables.length; i++) {
      this.disposables[i]?.dispose?.();
    }
    this.disposables = [];
    if (this.group && this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
