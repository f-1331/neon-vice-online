import * as THREE from 'three';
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
  const ctx = canvas.getContext('2d');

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

    this._buildRamps();
    this._buildPackages();

    if (this.scene) {
      this.scene.add(this.group);
    }
  }

  _track(resource) {
    if (resource) this._disposables.push(resource);
    return resource;
  }

  _buildRamps() {
    const bodyMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#19122e',
        roughness: 0.62,
        metalness: 0.36,
      })
    );
    const guardMat = this._track(
      new THREE.MeshStandardMaterial({
        color: '#261a42',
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

      const bundle = {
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
