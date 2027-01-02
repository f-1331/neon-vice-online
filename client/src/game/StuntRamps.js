import * as THREE from 'three';
import { createCityMaterials } from './Sculptor.js';
import { bake, flattenColors } from './LandmarkKit.js';
import {
  HIDDEN_PACKAGES,
  PACKAGE_PICKUP_RADIUS,
  STUNT_BONUS_TEXT,
  STUNT_RAMPS,
  STUNT_REWARD,
} from '../config/sideActivities.js';

const PICKUP_RADIUS_SQ = PACKAGE_PICKUP_RADIUS * PACKAGE_PICKUP_RADIUS;

function createRampDeckTexture(accentHex) {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // Dark synthwave carbon-asphalt ramp deck base
  ctx.fillStyle = '#120d24';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle horizontal traction ribs along the ramp surface
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let y = 0; y < 512; y += 16) {
    ctx.fillRect(16, y, 224, 4);
  }

  // Alternating cyan & hot-pink 1980s neon palette
  const secondaryHex = accentHex.toLowerCase() === '#ff2a85' ? '#00f0ff' : '#ff2a85';

  // Glowing side guide stripes
  ctx.save();
  ctx.fillStyle = accentHex;
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 14;
  ctx.fillRect(10, 0, 12, 512);
  ctx.fillRect(234, 0, 12, 512);
  ctx.restore();

  // Four large glowing chevron arrows pointing toward +canvasY (local +Z launch lip)
  const chevronCount = 4;
  const stepY = 512 / chevronCount;
  for (let i = 0; i < chevronCount; i++) {
    const cy = i * stepY + stepY * 0.56;
    const chevronColor = i % 2 === 0 ? accentHex : secondaryHex;

    ctx.save();
    ctx.strokeStyle = chevronColor;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = chevronColor;
    ctx.shadowBlur = 22;

    ctx.beginPath();
    ctx.moveTo(52, cy - 42);
    ctx.lineTo(128, cy + 20);
    ctx.lineTo(204, cy - 42);
    ctx.stroke();

    // Bright white-hot neon tube core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.restore();
  }

  // Bright launch-lip warning strip at the top of the ramp (+canvasY = local +Z)
  ctx.save();
  ctx.fillStyle = secondaryHex;
  ctx.shadowColor = secondaryHex;
  ctx.shadowBlur = 18;
  ctx.fillRect(10, 492, 236, 16);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createArenaPadTexture() {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // Sleek dark-asphalt stunt arena surface
  ctx.fillStyle = '#35304d';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle synthwave asphalt grid & stunt lane markings
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1024);
    ctx.stroke();
  }
  for (let y = 0; y <= 1024; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Twin vertical pink stunt lane lines
  ctx.strokeStyle = 'rgba(255, 42, 133, 0.7)';
  ctx.lineWidth = 4;
  ctx.setLineDash([22, 18]);
  for (const lx of [168, 344]) {
    ctx.beginPath();
    ctx.moveTo(lx, 28);
    ctx.lineTo(lx, 996);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Outer perimeter safety stripe
  ctx.strokeStyle = 'rgba(255, 216, 77, 0.8)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 1004);

  // Center arena medallion ring
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.7)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 512, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 42, 133, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 512, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPortalBannerTexture() {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // 1986 Synthwave night backdrop
  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#130724');
  bg.addColorStop(0.5, '#250a3c');
  bg.addColorStop(1, '#0c1b36');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Neon outer & inner borders
  ctx.strokeStyle = '#ff2a85';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 1000, 232);
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, 972, 204);

  // Glowing retro title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.save();
  ctx.font = '900 92px Impact, "Arial Black", sans-serif';
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ff5fa2';
  ctx.fillText('SOLMAR STUNT PARK', 512, 108);
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SOLMAR STUNT PARK', 512, 108);
  ctx.restore();

  ctx.save();
  ctx.font = '700 30px "Arial Black", sans-serif';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#7ef9ff';
  ctx.fillText('12 MEGA RAMPS  •  HIGH-AIR ARENA', 512, 188);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Outside the kerbs, so nothing here is ever driven into: stands, floodlights, tyre walls, flags
function dressArena(s, minX, maxX, minZ, maxZ) {
  const midZ = (minZ + maxZ) / 2;
  // two stands behind the east rail, with seats in rows and a roof
  for (const z of [midZ - 38, midZ + 38]) {
    s.at(maxX + 1.2, z);
    for (let step = 0; step < 5; step++) {
      s.add('slab', step * 1.1 + 0.55, (step + 1) * 0.3, 0, 1.1, (step + 1) * 0.6, 26, step % 2 ? '#cfc8d8' : '#bcb5c8');
      for (let u = -12.4; u < 12.5; u += 1.55) s.add('slab', step * 1.1 + 0.5, (step + 1) * 0.6 + 0.16, u, 0.6, 0.3, 0.8, ['#ff4f8b', '#22b8d6', '#ffd23f'][step % 3]);
    }
    // back wall with its banner, closed ends, and a front rail
    s.add('slab', 5.6, 1.9, 0, 0.2, 3.8, 26, '#4a3f72');
    s.add('slab', 5.72, 2.4, 0, 0.06, 1.1, 24, '#00c2d8');
    for (const e of [-13.05, 13.05]) for (let step = 0; step < 5; step++) s.add('slab', step * 1.1 + 0.55, (step + 1) * 0.3 + 0.35, e, 1.1, (step + 1) * 0.6 + 0.7, 0.1, '#62548f');
    for (let u = -12.6; u <= 12.6; u += 2.1) s.add('stick', -0.12, 0.5, u, 0.09, 1, 0.09, '#d8dce4');
    s.add('slab', -0.12, 1.02, 0, 0.09, 0.09, 25.4, '#d8dce4');
    for (const u of [-12.8, -4.3, 4.3, 12.8]) s.limb(5.7, 0, u, 5.7, 6.4, u, 0.24, '#4b5468');
    s.add('slab', 3.4, 6.6, 0, 6, 0.22, 27, '#2b1650', { rz: 0.1 });
    s.add('slab', 0.45, 6.32, 0, 0.16, 0.3, 27, '#ff2a85', { kind: 'glow' });
  }
  // floodlight masts at the corners and half way
  for (const x of [minX - 2.4, maxX + 2.4]) {
    for (const z of [minZ - 2.4, midZ, maxZ + 2.4]) {
      if (x < minX && z === midZ) continue; // the entrance
      s.at(x, z, Math.atan2((minX + maxX) / 2 - x, midZ - z));
      s.add('box', 0, 0.3, 0, 1, 0.6, 1, '#8d889c');
      s.add('lmTube', 0, 6.6, 0, 0.36, 12.6, 0.36, '#5a6478');
      s.add('slab', 0, 13, 0.1, 3, 1.3, 0.3, '#232b3c', { rx: 0.35 });
      for (let i = 0; i < 4; i++) s.add('slab', -1.05 + i * 0.7, 12.95, 0.32, 0.56, 0.86, 0.06, '#fff4cf', { rx: 0.35, kind: 'glow' });
    }
  }
  // tyre walls behind the north and south rails, red and white every other stack
  for (const z of [minZ - 1.1, maxZ + 1.1]) {
    s.at(0, z);
    for (let x = minX + 2, i = 0; x < maxX - 1; x += 1.9, i++) {
      for (let k = 0; k < 3; k++) s.add('cyl', x, 0.18 + k * 0.34, 0, 1.2, 0.32, 1.2, k === 1 ? (i % 2 ? '#e8403a' : '#f1ede4') : '#20222a');
    }
  }
  // flags beside the entrance
  for (const [i, z] of [-20, -16, 16, 20].entries()) {
    s.at(minX - 1.4, midZ + z);
    s.add('post', 0, 3, 0, 0.14, 6, 0.14, '#d8dce4');
    s.add('slab', 0, 5.35, 0.75, 0.05, 1.1, 1.4, ['#ff2a85', '#00f0ff', '#ffd84d', '#8dff9a'][i]);
    s.add('nut', 0, 6.1, 0, 0.28, 0.3, 0.28, '#ffd84d');
  }
}

export class StuntSystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'StuntAndSideActivities';

    this._disposables = [];
    this._deckMaterials = [];
    this.collectedIds = new Set();
    this.packageEntries = [];

    // Precompute trig & half-extents for O(1) allocation-free ramp sampling at 60 FPS
    this.ramps = STUNT_RAMPS.map((r) => ({
      ...r,
      halfW: r.width * 0.5,
      halfL: r.length * 0.5,
      cos: Math.cos(r.yaw),
      sin: Math.sin(r.yaw),
    }));

    this._buildStuntParkArena();
    this._buildRamps();
    this._buildPackages();
    flattenColors(this, this.group, this.materials, (r) => this._track(r));

    if (this.scene) {
      this.scene.add(this.group);
    }
  }

  _track(resource) {
    if (resource) this._disposables.push(resource);
    return resource;
  }

  _buildStuntParkArena() {
    const arenaGroup = new THREE.Group();
    arenaGroup.name = 'ViceStuntParkArena';

    const centerX = 68;
    const centerZ = -1124;
    const width = 76;
    const depth = 162;
    const halfW = width * 0.5;   // 38 -> X: 30..106
    const halfD = depth * 0.5;   // 81 -> Z: -1205..-1043

    // 1. Sleek dark-asphalt stunt arena ground slab (76m x 162m) centered at (68, 0.03, -1124)
    const padTex = this._track(createArenaPadTexture());
    const padMat = this._track(
      new THREE.MeshStandardMaterial({
        color: padTex ? '#ffffff' : '#35304d', // the texture already has the asphalt's colour
        map: padTex,
        roughness: 0.78,
        metalness: 0.14,
      })
    );
    const padGeo = this._track(new THREE.BoxGeometry(width, 0.06, depth));
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(centerX, 0.03, centerZ);
    padMesh.receiveShadow = true;
    arenaGroup.add(padMesh);

    // 2. Low glowing neon pink / cyan perimeter curb rails (open 22m entrance on West at x=30, z=-1124)
    const curbBaseMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#1b142c',
        roughness: 0.55,
        metalness: 0.4,
      })
    );
    const neonPinkMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ff2a85',
        emissive: '#ff2a85',
        emissiveIntensity: 1.9,
        roughness: 0.2,
        metalness: 0.25,
      })
    );
    const neonCyanMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.85,
        roughness: 0.2,
        metalness: 0.25,
      })
    );
    const neonGoldMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffd84d',
        emissive: '#ffd84d',
        emissiveIntensity: 1.75,
        roughness: 0.22,
        metalness: 0.35,
      })
    );

    const addCurbRail = (x, z, lenX, lenZ, neonMat) => {
      const baseGeo = this._track(new THREE.BoxGeometry(lenX, 0.16, lenZ));
      const baseMesh = new THREE.Mesh(baseGeo, curbBaseMat);
      baseMesh.position.set(x, 0.11, z);
      baseMesh.receiveShadow = true;
      arenaGroup.add(baseMesh);

      const railGeo = this._track(
        new THREE.BoxGeometry(Math.max(0.18, lenX - 0.16), 0.08, Math.max(0.18, lenZ - 0.16))
      );
      const railMesh = new THREE.Mesh(railGeo, neonMat);
      railMesh.position.set(x, 0.23, z);
      arenaGroup.add(railMesh);
    };

    const minX = centerX - halfW; // 30
    const maxX = centerX + halfW; // 106
    const minZ = centerZ - halfD; // -1205
    const maxZ = centerZ + halfD; // -1043
    const gateHalfSpan = 11;      // 22m wide open West entrance centered at z = -1124
    const gateMinZ = centerZ - gateHalfSpan; // -1135
    const gateMaxZ = centerZ + gateHalfSpan; // -1113

    // North, South, East full perimeter rails
    addCurbRail(centerX, minZ, width, 0.44, neonCyanMat);
    addCurbRail(centerX, maxZ, width, 0.44, neonPinkMat);
    addCurbRail(maxX, centerZ, 0.44, depth, neonCyanMat);

    // West perimeter rails leaving open entrance at (30, z: -1135..-1113)
    const westNorthLen = gateMinZ - minZ; // 70m
    const westSouthLen = maxZ - gateMaxZ; // 70m
    addCurbRail(minX, minZ + westNorthLen * 0.5, 0.44, westNorthLen, neonPinkMat);
    addCurbRail(minX, gateMaxZ + westSouthLen * 0.5, 0.44, westSouthLen, neonCyanMat);

    // Glowing corner bollards
    const bollardGeo = this._track(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 10));
    const bollardCapGeo = this._track(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 10));
    for (const [bx, bz, capMat] of [
      [minX, minZ, neonPinkMat],
      [maxX, minZ, neonCyanMat],
      [maxX, maxZ, neonPinkMat],
      [minX, maxZ, neonCyanMat],
    ]) {
      const post = new THREE.Mesh(bollardGeo, curbBaseMat);
      post.position.set(bx, 0.45, bz);
      const cap = new THREE.Mesh(bollardCapGeo, capMat);
      cap.position.set(bx, 0.98, bz);
      arenaGroup.add(post, cap);
    }

    // 3. Retro "SOLMAR STUNT PARK" Overhead Neon Portal Arch at (30, 0, -1124) facing West toward Royal Casino Blvd
    const archGroup = new THREE.Group();
    archGroup.name = 'ViceStuntParkArch';
    archGroup.position.set(minX, 0, centerZ);

    const pillarGeo = this._track(new THREE.BoxGeometry(1.15, 8.2, 1.15));
    const pillarBaseGeo = this._track(new THREE.BoxGeometry(1.65, 0.65, 1.65));
    const pillarTubeGeo = this._track(new THREE.BoxGeometry(0.16, 7.6, 0.16));

    for (const signZ of [-1, 1]) {
      const pz = signZ * gateHalfSpan;
      const base = new THREE.Mesh(pillarBaseGeo, curbBaseMat);
      base.position.set(0, 0.325, pz);
      archGroup.add(base);

      const pillar = new THREE.Mesh(pillarGeo, curbBaseMat);
      pillar.position.set(0, 4.1, pz);
      pillar.castShadow = true;
      archGroup.add(pillar);

      const outerTube = new THREE.Mesh(pillarTubeGeo, neonCyanMat);
      outerTube.position.set(-0.58, 4.1, pz + signZ * 0.45);
      const innerTube = new THREE.Mesh(pillarTubeGeo, neonPinkMat);
      innerTube.position.set(-0.58, 4.1, pz - signZ * 0.45);
      archGroup.add(outerTube, innerTube);
    }

    // Overhead portal beam + double-sided glowing retro "SOLMAR STUNT PARK" sign
    const beamSpan = gateHalfSpan * 2 + 1.6;
    const beamGeo = this._track(new THREE.BoxGeometry(1.1, 2.4, beamSpan));
    const beam = new THREE.Mesh(beamGeo, curbBaseMat);
    beam.position.set(0, 7.8, 0);
    beam.castShadow = true;
    archGroup.add(beam);

    const trimBarGeo = this._track(new THREE.BoxGeometry(1.22, 0.14, beamSpan + 0.3));
    const topTrim = new THREE.Mesh(trimBarGeo, neonPinkMat);
    topTrim.position.set(0, 9.05, 0);
    const botTrim = new THREE.Mesh(trimBarGeo, neonCyanMat);
    botTrim.position.set(0, 6.55, 0);
    const crownAccentGeo = this._track(new THREE.BoxGeometry(0.6, 0.28, beamSpan * 0.55));
    const crownAccent = new THREE.Mesh(crownAccentGeo, neonGoldMat);
    crownAccent.position.set(0, 9.24, 0);
    archGroup.add(topTrim, botTrim, crownAccent);

    const bannerTex = this._track(createPortalBannerTexture());
    const bannerMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: bannerTex,
        emissiveMap: bannerTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 1.45,
        roughness: 0.3,
        metalness: 0.1,
      })
    );
    this._deckMaterials.push(bannerMat);

    const bannerGeo = this._track(new THREE.PlaneGeometry(beamSpan - 0.8, 2.05));
    // West-facing sign (-X toward Royal Casino Blvd)
    const westSign = new THREE.Mesh(bannerGeo, bannerMat);
    westSign.position.set(-0.57, 7.8, 0);
    westSign.rotation.y = -Math.PI / 2;
    // East-facing sign (+X inside arena)
    const eastSign = new THREE.Mesh(bannerGeo, bannerMat);
    eastSign.position.set(0.57, 7.8, 0);
    eastSign.rotation.y = Math.PI / 2;
    archGroup.add(westSign, eastSign);

    arenaGroup.add(archGroup);
    this.group.add(arenaGroup);

    const materials = createCityMaterials();
    for (const m of Object.values(materials)) this._track(m);
    this.materials = materials;
    this.group.add(bake(materials, (s) => dressArena(s, minX, maxX, minZ, maxZ), (r) => this._track(r)));
  }

  _buildRamps() {
    const bodyMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#4a3f72',
        roughness: 0.62,
        metalness: 0.36,
      })
    );
    const guardMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#62548f',
        roughness: 0.45,
        metalness: 0.5,
      })
    );

    const geoCache = new Map();
    const colorMatCache = new Map();

    const getDimGeos = (width, length, height) => {
      const key = `${width}|${length}|${height}`;
      if (geoCache.has(key)) return geoCache.get(key);

      const halfW = width * 0.5;
      const halfL = length * 0.5;
      const slopeLen = Math.hypot(length, height);
      const slopeAngle = Math.atan2(height, length);

      // Right-triangular prism wedge aligned with local +Z going uphill from 0 -> height
      const wedgeShape = new THREE.Shape();
      wedgeShape.moveTo(-halfL, 0);
      wedgeShape.lineTo(halfL, 0);
      wedgeShape.lineTo(halfL, height);
      wedgeShape.closePath();

      const wedgeGeo = this._track(
        new THREE.ExtrudeGeometry(wedgeShape, {
          depth: width,
          bevelEnabled: false,
        })
      );
      wedgeGeo.translate(0, 0, -halfW);
      wedgeGeo.rotateY(-Math.PI / 2);
      wedgeGeo.computeVertexNormals();

      const deckGeo = this._track(new THREE.PlaneGeometry(width - 0.34, slopeLen));
      const railGeo = this._track(new THREE.BoxGeometry(0.15, 0.15, slopeLen));
      const guardGeo = this._track(new THREE.BoxGeometry(0.22, 0.16, slopeLen));
      const lipGeo = this._track(new THREE.BoxGeometry(width + 0.08, 0.14, 0.18));
      const strutGeo = this._track(new THREE.BoxGeometry(0.18, height, 0.18));
      const backStripGeo = this._track(new THREE.BoxGeometry(width - 0.5, 0.14, 0.12));

      const ribGeo = this._track(new THREE.BoxGeometry(0.06, 1, 0.14));
      const kickGeo = this._track(new THREE.BoxGeometry(0.06, 0.08, length - 0.3));

      const bundle = {
        ribGeo,
        kickGeo,
        wedgeGeo,
        deckGeo,
        railGeo,
        guardGeo,
        lipGeo,
        strutGeo,
        backStripGeo,
        slopeLen,
        slopeAngle,
      };
      geoCache.set(key, bundle);
      return bundle;
    };

    const getColorMats = (accentHex) => {
      if (colorMatCache.has(accentHex)) return colorMatCache.get(accentHex);

      const secondaryHex = accentHex.toLowerCase() === '#ff2a85' ? '#00f0ff' : '#ff2a85';
      const deckTex = this._track(createRampDeckTexture(accentHex));

      const deckMat = this._track(
        new THREE.MeshStandardMaterial({
          map: deckTex,
          emissiveMap: deckTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 1.35,
          roughness: 0.42,
          metalness: 0.2,
        })
      );
      this._deckMaterials.push(deckMat);

      const railMat = this._track(
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 1.9,
          roughness: 0.2,
          metalness: 0.25,
        })
      );

      const lipMat = this._track(
        new THREE.MeshStandardMaterial({
          color: secondaryHex,
          emissive: secondaryHex,
          emissiveIntensity: 2.1,
          roughness: 0.18,
          metalness: 0.25,
        })
      );

      const bundle = { deckMat, railMat, lipMat };
      colorMatCache.set(accentHex, bundle);
      return bundle;
    };

    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      const geos = getDimGeos(r.width, r.length, r.height);
      const mats = getColorMats(r.color);

      const rampGroup = new THREE.Group();
      rampGroup.name = r.id;
      rampGroup.position.set(r.x, 0, r.z);
      rampGroup.rotation.y = r.yaw;

      // Solid dark wedge body
      const wedge = new THREE.Mesh(geos.wedgeGeo, bodyMat);
      wedge.castShadow = true;
      wedge.receiveShadow = true;
      rampGroup.add(wedge);

      // Sloped chevron deck slightly offset along surface normal to prevent Z-fighting
      const deck = new THREE.Mesh(geos.deckGeo, mats.deckMat);
      const normalOffset = 0.028;
      deck.position.set(
        0,
        r.height * 0.5 + normalOffset * Math.cos(geos.slopeAngle),
        -normalOffset * Math.sin(geos.slopeAngle)
      );
      deck.rotation.x = -Math.PI / 2 - geos.slopeAngle;
      deck.receiveShadow = true;
      rampGroup.add(deck);

      // Twin side guard curbs & glowing neon rails
      const sideX = r.halfW - 0.11;
      for (const sign of [-1, 1]) {
        const guard = new THREE.Mesh(geos.guardGeo, guardMat);
        guard.position.set(sign * sideX, r.height * 0.5 + 0.05, 0);
        guard.rotation.x = -geos.slopeAngle;
        rampGroup.add(guard);

        const rail = new THREE.Mesh(geos.railGeo, mats.railMat);
        rail.position.set(sign * sideX, r.height * 0.5 + 0.19, 0);
        rail.rotation.x = -geos.slopeAngle;
        rampGroup.add(rail);

        const strut = new THREE.Mesh(geos.strutGeo, guardMat);
        strut.position.set(sign * (r.halfW - 0.12), r.height * 0.5, r.halfL - 0.12);
        rampGroup.add(strut);
      }

      // ribs and a kick rail, so the side of a ramp reads as a built frame
      for (let z = -r.halfL + 2; z < r.halfL - 0.4; z += 2) {
        const h = (r.height * (z + r.halfL)) / r.length - 0.14;
        if (h < 0.3) continue;
        for (const sign of [-1, 1]) {
          const rib = new THREE.Mesh(geos.ribGeo, guardMat);
          rib.position.set(sign * (r.halfW + 0.01), h / 2, z);
          rib.scale.y = h;
          rampGroup.add(rib);
        }
      }
      for (const sign of [-1, 1]) {
        const kick = new THREE.Mesh(geos.kickGeo, mats.lipMat);
        kick.position.set(sign * (r.halfW + 0.01), 0.12, 0);
        rampGroup.add(kick);
      }

      // Glowing launch-lip neon bar at top edge
      const lip = new THREE.Mesh(geos.lipGeo, mats.lipMat);
      lip.position.set(0, r.height + 0.04, r.halfL - 0.06);
      rampGroup.add(lip);

      // Back face horizontal neon accent bar
      const backStrip = new THREE.Mesh(geos.backStripGeo, mats.railMat);
      backStrip.position.set(0, r.height * 0.55, r.halfL + 0.04);
      rampGroup.add(backStrip);

      this.group.add(rampGroup);
    }
  }

  _buildPackages() {
    // Shared geometries & materials across all 20 collectibles for ultra-fast 60 FPS rendering
    const crystalGeo = this._track(new THREE.OctahedronGeometry(0.56, 0));
    const coreGeo = this._track(new THREE.OctahedronGeometry(0.28, 0));
    const haloGeo = this._track(new THREE.TorusGeometry(0.76, 0.055, 8, 24));
    const groundRingGeo = this._track(new THREE.RingGeometry(0.52, 0.84, 24));
    groundRingGeo.rotateX(-Math.PI / 2);

    const pinkCrystalMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ff5cb8',
        emissive: '#ff2a85',
        emissiveIntensity: 1.85,
        roughness: 0.16,
        metalness: 0.35,
      })
    );

    const goldMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#ffe082',
        emissive: '#ffb347',
        emissiveIntensity: 2.0,
        roughness: 0.18,
        metalness: 0.65,
      })
    );

    const groundRingMat = this._track(
      new THREE.MeshBasicMaterial({
        color: '#ff4da6',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    for (let i = 0; i < HIDDEN_PACKAGES.length; i++) {
      const pkg = HIDDEN_PACKAGES[i];
      const pkgGroup = new THREE.Group();
      pkgGroup.name = pkg.id;
      pkgGroup.position.set(pkg.x, 0, pkg.z);

      const crystalHolder = new THREE.Group();
      const baseY = 1.38;
      crystalHolder.position.y = baseY;

      // Elongated glowing 1980s neon pink diamond crystal
      const crystal = new THREE.Mesh(crystalGeo, pinkCrystalMat);
      crystal.scale.set(0.85, 1.35, 0.85);
      crystalHolder.add(crystal);

      // Inner bright gold core accent peeking at crown
      const topCrown = new THREE.Mesh(coreGeo, goldMat);
      topCrown.position.y = 0.72;
      topCrown.scale.set(0.75, 0.9, 0.75);
      crystalHolder.add(topCrown);

      // Orbiting gold neon halo ring
      const halo = new THREE.Mesh(haloGeo, goldMat);
      halo.rotation.x = Math.PI * 0.35;
      crystalHolder.add(halo);

      // Subtle glowing ground ring beacon
      const groundRing = new THREE.Mesh(groundRingGeo, groundRingMat);
      groundRing.position.y = 0.06;

      pkgGroup.add(crystalHolder, groundRing);
      pkgGroup.visible = !this.collectedIds.has(pkg.id);

      this.group.add(pkgGroup);
      this.packageEntries.push({
        id: pkg.id,
        data: pkg,
        group: pkgGroup,
        crystalHolder,
        crystal,
        halo,
        groundRing,
        baseY,
        phase: i * 0.68,
      });
    }
  }

  setCollectedIds(ids) {
    this.collectedIds.clear();
    if (ids) {
      for (const id of ids) {
        this.collectedIds.add(id);
      }
    }
    for (let i = 0; i < this.packageEntries.length; i++) {
      const entry = this.packageEntries[i];
      entry.group.visible = !this.collectedIds.has(entry.id);
    }
  }

  sampleRampHeight(x, z) {
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      const dx = x - r.x;
      const dz = z - r.z;

      // Quick coarse reject before trig math
      if (Math.abs(dx) > r.length && Math.abs(dz) > r.length) continue;

      // Transform world (dx, dz) into ramp local coordinates (local +Z = uphill launch direction)
      const localX = dx * r.cos - dz * r.sin;
      const localZ = dx * r.sin + dz * r.cos;

      if (
        Math.abs(localX) <= r.halfW + 0.35 &&
        localZ >= -r.halfL &&
        localZ <= r.halfL + 0.25
      ) {
        const t = Math.max(0, Math.min(1, (localZ + r.halfL) / r.length));
        const height = t * r.height;
        const launchVzBoost = t >= 0.72 ? 11.5 + ((t - 0.72) / 0.28) * 4.5 : 0;

        return {
          onRamp: true,
          height,
          launchVzBoost,
          rampName: r.name,
          reward: STUNT_REWARD,
          bonusText: STUNT_BONUS_TEXT,
        };
      }
    }

    return {
      onRamp: false,
      height: 0,
      launchVzBoost: 0,
      rampName: null,
    };
  }

  checkPackagePickup(x, z, collectedSet) {
    const externalIsSet = collectedSet instanceof Set;

    for (let i = 0; i < this.packageEntries.length; i++) {
      const entry = this.packageEntries[i];
      if (!entry.group.visible) continue;
      if (this.collectedIds.has(entry.id)) {
        entry.group.visible = false;
        continue;
      }
      if (externalIsSet && collectedSet.has(entry.id)) {
        this.collectedIds.add(entry.id);
        entry.group.visible = false;
        continue;
      }

      const dx = x - entry.data.x;
      const dz = z - entry.data.z;
      if (dx * dx + dz * dz <= PICKUP_RADIUS_SQ) {
        entry.group.visible = false;
        this.collectedIds.add(entry.id);
        if (externalIsSet) {
          collectedSet.add(entry.id);
        }

        let collectedCount = 0;
        for (let j = 0; j < this.packageEntries.length; j++) {
          const id = this.packageEntries[j].id;
          if (this.collectedIds.has(id) || (externalIsSet && collectedSet.has(id))) {
            collectedCount++;
          }
        }

        return {
          id: entry.id,
          area: entry.data.area,
          reward: entry.data.reward,
          collectedCount,
          total: HIDDEN_PACKAGES.length,
        };
      }
    }

    return null;
  }

  update(elapsedSec) {
    // Gentle synthwave pulse on stunt ramp neon chevrons
    const rampPulse = 1.3 + Math.sin(elapsedSec * 4.2) * 0.25;
    for (let i = 0; i < this._deckMaterials.length; i++) {
      this._deckMaterials[i].emissiveIntensity = rampPulse;
    }

    // Rotate & bob all uncollected hidden packages
    for (let i = 0; i < this.packageEntries.length; i++) {
      const entry = this.packageEntries[i];
      if (!entry.group.visible) continue;

      const phase = entry.phase;
      entry.crystal.rotation.y = elapsedSec * 1.9 + phase;
      entry.crystal.rotation.x = Math.sin(elapsedSec * 1.2 + phase) * 0.18;

      entry.halo.rotation.z = -elapsedSec * 1.5 + phase;
      entry.halo.rotation.x = Math.PI * 0.35 + Math.cos(elapsedSec * 1.1 + phase) * 0.22;

      entry.crystalHolder.position.y = entry.baseY + Math.sin(elapsedSec * 2.6 + phase) * 0.24;

      const ringScale = 0.92 + Math.sin(elapsedSec * 3.0 + phase) * 0.12;
      entry.groundRing.scale.set(ringScale, ringScale, 1);
    }
  }

  dispose() {
    if (this.scene && this.group) {
      this.scene.remove(this.group);
    }
    for (let i = 0; i < this._disposables.length; i++) {
      const item = this._disposables[i];
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    }
    this._disposables.length = 0;
    this._deckMaterials.length = 0;
    this.packageEntries.length = 0;
    this.collectedIds.clear();
  }
}
