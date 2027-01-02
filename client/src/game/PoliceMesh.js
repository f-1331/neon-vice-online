import * as THREE from 'three';
import { copyRig, mergeStaticMeshes } from './renderCost.js';
import { CharacterRig } from './CharacterMesh.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { VehicleRig } from './VehicleMesh.js';
import { bakeParts, buildArm, buildHead, buildLeg, buildTorso, cyl, rbox, rod, toolsFor } from './VehicleParts.js';

// Soft radial additive glow texture for vivid flashing red/blue police siren halos
let sharedSirenHaloTex = null;
function getSirenHaloTexture() {
  if (sharedSirenHaloTex) return sharedSirenHaloTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(0.62, 'rgba(255, 255, 255, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  sharedSirenHaloTex = new THREE.CanvasTexture(c);
  return sharedSirenHaloTex;
}

// Cached frothy white water wake foam texture for the SPD Barracuda Police Boat
let sharedBoatWakeTex = null;
function getBoatWakeTexture() {
  if (sharedBoatWakeTex) return sharedBoatWakeTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, 128, 256);

  // Longitudinal feathered wake plume (v = 1 near stern -> v = 0 far aft fadeout)
  const mainGrad = ctx.createLinearGradient(0, 0, 0, 256);
  mainGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  mainGrad.addColorStop(0.32, 'rgba(224, 248, 255, 0.68)');
  mainGrad.addColorStop(0.72, 'rgba(186, 236, 255, 0.28)');
  mainGrad.addColorStop(1.0, 'rgba(186, 236, 255, 0.0)');

  ctx.fillStyle = mainGrad;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(86, 0);
  ctx.lineTo(122, 256);
  ctx.lineTo(6, 256);
  ctx.closePath();
  ctx.fill();

  // Soft frothy crest streaks inside the V-wake
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 5;
  for (const [x0, x1] of [
    [54, 26],
    [64, 64],
    [74, 102],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, 6);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, 115, x1, 240);
    ctx.stroke();
  }

  // Soft side alpha vignette so wake edges never look rectangular
  ctx.globalCompositeOperation = 'destination-in';
  const sideFade = ctx.createLinearGradient(0, 0, 128, 0);
  sideFade.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  sideFade.addColorStop(0.18, 'rgba(255, 255, 255, 0.95)');
  sideFade.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
  sideFade.addColorStop(0.82, 'rgba(255, 255, 255, 0.95)');
  sideFade.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = sideFade;
  ctx.fillRect(0, 0, 128, 256);

  sharedBoatWakeTex = new THREE.CanvasTexture(c);
  return sharedBoatWakeTex;
}

// Authentic 1986 SPD "BARRACUDA" Marine Patrol Hull Side Livery Texture (cached)
let sharedPredatorSideTex = null;
function getPredatorSideTexture() {
  if (sharedPredatorSideTex) return sharedPredatorSideTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const w = 512;
  const h = 128;

  // Crisp gloss white fiberglass hull background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical hull gelcoat shading
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0.0, 'rgba(255, 255, 255, 0.5)');
  shade.addColorStop(0.6, 'rgba(240, 248, 245, 0.0)');
  shade.addColorStop(1.0, 'rgba(10, 35, 28, 0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  // Signature Solmar Police Green (#1c7c54) hull stripe + bright gold pinstripe
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 72, w, 5);
  ctx.fillStyle = '#1c7c54';
  ctx.fillRect(0, 77, w, 34);
  ctx.fillStyle = '#2fa372';
  ctx.fillRect(0, 84, w, 9);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 111, w, 4);
  ctx.fillStyle = '#145a3d';
  ctx.fillRect(0, 115, w, 13);

  // Gold & Green SPD 6-point Marine Patrol Shield Badge
  ctx.save();
  ctx.translate(64, 58);
  ctx.fillStyle = '#145a3d';
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    // Five points: a six-pointed one would read as a religious sign
    const r = i % 2 === 0 ? 29 : 13;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1c7c54';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 9px Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPD', 0, 1);
  ctx.restore();

  // Bold "SPD MARINE PATROL" hull lettering above the stripe
  ctx.fillStyle = '#145a3d';
  ctx.font = '900 34px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPD MARINE PATROL', 114, 42);

  // Crisp white "BARRACUDA • UNIT 86" callout inside the green hull band
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText('BARRACUDA   •   COASTAL INTERCEPTOR 86', 116, 95);

  sharedPredatorSideTex = new THREE.CanvasTexture(c);
  sharedPredatorSideTex.colorSpace = THREE.SRGBColorSpace;
  sharedPredatorSideTex.anisotropy = 4;
  return sharedPredatorSideTex;
}

// Sculpted 1986 SPD "Barracuda" Police Boat Deep-V Fiberglass Hull (~6.4m long, 2.3m wide)
// Watertight manifold BufferGeometry with sharp pointed bow, deep-V deadrise, raised gunwales,
// crowned gun foredeck & recessed open center-console cockpit well (+Z bow, +Y up).
let sharedPredatorHullGeo = null;
function getPredatorHullGeometry() {
  if (sharedPredatorHullGeo) return sharedPredatorHullGeo;

  const stations = [
    // [z, halfBeam, yKeel, yChine, ySheer, yDeck, wellDrop]
    [-3.05, 1.06, 0.04, 0.36, 0.88, 0.92, 0.0],  // Stern transom
    [-2.55, 1.11, 0.03, 0.37, 0.90, 0.94, 0.0],  // Aft engine / boarding deck
    [-2.25, 1.13, 0.02, 0.38, 0.92, 0.95, 0.38], // Aft cockpit bulkhead drop
    [-1.25, 1.15, 0.02, 0.39, 0.95, 0.97, 0.40], // Open center-console cockpit aft
    [-0.10, 1.15, 0.02, 0.40, 0.97, 0.99, 0.40], // Midships beam = 2.30m
    [0.95, 1.09, 0.04, 0.42, 0.99, 1.01, 0.36],  // Forward walkaround well
    [1.35, 1.02, 0.06, 0.45, 1.02, 1.07, 0.0],   // Foredeck bulkhead (twin bow guns)
    [1.95, 0.84, 0.12, 0.51, 1.05, 1.10, 0.0],   // Foredeck weapon deck
    [2.55, 0.58, 0.24, 0.62, 1.08, 1.12, 0.0],   // Bow taper
    [3.02, 0.26, 0.46, 0.78, 1.11, 1.13, 0.0],   // Flared deep-V bow
    [3.35, 0.02, 0.80, 0.98, 1.13, 1.14, 0.0],   // Sharp pointed prow (length = 6.40m)
  ];

  const ringLen = 15;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let si = 0; si < stations.length; si++) {
    const [z, w, yKeel, yChine, ySheer, yDeck, drop] = stations[si];
    const wChine = w * (z > 1.8 ? 0.78 : 0.88);
    const yWell = drop > 0 ? ySheer - drop : yDeck - 0.01;
    const yCenter = drop > 0 ? ySheer - drop - 0.01 : yDeck;
    const yLip = drop > 0 ? ySheer + 0.025 : ySheer + 0.02;
    const vCoord = (z + 3.05) / 6.4;

    const ring = [
      [0, yKeel],
      [wChine * 0.52, yKeel + (yChine - yKeel) * 0.45],
      [wChine, yChine],
      [w, ySheer - 0.05],
      [w * 0.96, ySheer],
      [w * 0.82, yLip],
      [w * 0.76, yWell],
      [0, yCenter],
      [-w * 0.76, yWell],
      [-w * 0.82, yLip],
      [-w * 0.96, ySheer],
      [-w, ySheer - 0.05],
      [-wChine, yChine],
      [-wChine * 0.52, yKeel + (yChine - yKeel) * 0.45],
      [0, yKeel],
    ];

    for (let pi = 0; pi < ringLen; pi++) {
      positions.push(ring[pi][0], ring[pi][1], z);
      uvs.push(pi / (ringLen - 1), vCoord);
    }
  }

  for (let si = 0; si < stations.length - 1; si++) {
    const rowA = si * ringLen;
    const rowB = (si + 1) * ringLen;
    for (let pi = 0; pi < ringLen - 1; pi++) {
      const a = rowA + pi;
      const b = rowA + pi + 1;
      const c = rowB + pi + 1;
      const d = rowB + pi;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Stern transom cap (-Z outward)
  const sternCenterIdx = positions.length / 3;
  positions.push(0, 0.48, stations[0][0]);
  uvs.push(0.5, 0);
  for (let pi = 0; pi < ringLen - 1; pi++) {
    indices.push(sternCenterIdx, pi + 1, pi);
  }

  // Sharp bow tip cap (+Z outward)
  const lastRow = (stations.length - 1) * ringLen;
  const bowCenterIdx = positions.length / 3;
  positions.push(0, 1.06, stations[stations.length - 1][0] + 0.02);
  uvs.push(0.5, 1);
  for (let pi = 0; pi < ringLen - 1; pi++) {
    indices.push(bowCenterIdx, lastRow + pi, lastRow + pi + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  sharedPredatorHullGeo = geo;
  return sharedPredatorHullGeo;
}

const policeTemplates = new Map();

export class PoliceUnitRig {
  constructor({ id, kind = 'cruiser', isTemplate = false }) {
    if (kind !== 'officer' && !isTemplate) {
      if (!policeTemplates.has(kind)) {
        const template = new PoliceUnitRig({ kind, isTemplate: true });
        mergeStaticMeshes(template, template.group);
        policeTemplates.set(kind, template);
      }
      copyRig(policeTemplates.get(kind), this);
      this.id = id;
      this.waveClock = Math.random() * Math.PI * 2;
      this.flashClock = Math.random() * 10;
      return;
    }
    this.id = id;
    this.kind = kind; // 'cruiser' | 'swat' | 'boat' | 'officer'
    this.disposables = [];
    this.group = new THREE.Group();
    this.wheelMeshes = [];
    this.beaconRotors = [];
    this.hitMeshes = [];
    this.boatProps = [];
    this.radarBar = null;
    this.wakeGroup = null;
    this.wakeMat = null;
    this.boatBody = null;
    this.wheelSpin = 0;
    this.waveClock = Math.random() * Math.PI * 2;
    this.flashClock = Math.random() * 10;

    if (kind === 'officer') {
      this.officerRig = new CharacterRig({
        nickname: 'SPD Officer',
        outfitId: 'vice-white',
        isLocal: false,
        role: 'police',
        face: id,
      });
      this.officerRig.setWeapon('pistol');
      this.group.add(this.officerRig.group);
      this.officerRig.group.traverse((obj) => {
        if (obj.isMesh && obj.geometry?.type !== 'CircleGeometry') {
          this.hitMeshes.push(obj);
        }
      });
      return;
    }

    const track = (d) => {
      this.disposables.push(d);
      return d;
    };

    const isSwat = kind === 'swat';
    const isBoat = kind === 'boat';

    // === AUTHENTIC 1986 SPD MATERIALS ===
    // Cruiser: Signature Solmar Police Green (#1c7c54) + Crisp White (#f8fafc)
    // SWAT: Tactical Dark-Navy / Charcoal (#141b29)
    const primaryBodyMat = track(
      new THREE.MeshPhysicalMaterial({
        color: isSwat ? '#141b29' : '#1c7c54',
        roughness: isSwat ? 0.48 : 0.17,
        metalness: isSwat ? 0.42 : 0.34,
        clearcoat: isSwat ? 0.25 : 0.94,
        clearcoatRoughness: 0.09,
        envMapIntensity: isSwat ? 1.0 : 1.45,
      })
    );
    const whitePaintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#f8fafc',
        roughness: 0.16,
        metalness: 0.18,
        clearcoat: 0.94,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.45,
      })
    );
    const mintAccentMat = track(
      new THREE.MeshStandardMaterial({ color: '#2fa372', roughness: 0.28, metalness: 0.22 })
    );
    const armorMat = track(
      new THREE.MeshStandardMaterial({ color: '#0c1018', roughness: 0.62, metalness: 0.45 })
    );
    const wheelWellMat = track(
      new THREE.MeshStandardMaterial({ color: '#05060b', roughness: 0.92 })
    );
    const clearGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: isSwat ? '#0e172a' : '#bfe3f7',
        roughness: 0.05,
        metalness: isSwat ? 0.58 : 0.18,
        clearcoat: 1.0,
        transparent: true,
        opacity: isSwat ? 0.78 : 0.42,
      })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.96, roughness: 0.12 })
    );
    const steelMat = track(
      new THREE.MeshStandardMaterial({ color: '#181c24', metalness: 0.72, roughness: 0.36 })
    );

    // Translucent Red & Blue Lightbar Dome Shells + Bright Emissive Core Lamps + Additive Halos
    this.redCoreMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff2448',
        emissive: '#ff1744',
        emissiveIntensity: 0.45,
      })
    );
    this.blueCoreMat = track(
      new THREE.MeshStandardMaterial({
        color: '#00a6ff',
        emissive: '#0095ff',
        emissiveIntensity: 0.45,
      })
    );
    const redDomeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#ff1e42',
        emissive: '#ff1e42',
        emissiveIntensity: 0.25,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.74,
      })
    );
    const blueDomeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#009dff',
        emissive: '#009dff',
        emissiveIntensity: 0.25,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.74,
      })
    );
    this.redDomeMat = redDomeMat;
    this.blueDomeMat = blueDomeMat;

    const haloTex = getSirenHaloTexture();
    this.redHaloMat = track(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: '#ff1e42',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.blueHaloMat = track(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: '#00aaff',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const headMat = track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6cc', emissiveIntensity: 1.9 })
    );
    const amberMat = track(
      new THREE.MeshStandardMaterial({ color: '#ff9800', emissive: '#ff8800', emissiveIntensity: 1.0 })
    );
    const tailMat = track(
      new THREE.MeshStandardMaterial({ color: '#ff1f4b', emissive: '#ff1f4b', emissiveIntensity: 1.6 })
    );

    if (!isBoat) {
      this._buildPatrolCar(isSwat, track);
      return;
    }

    this._buildPredatorBoat({
        track,
        primaryBodyMat,
        whitePaintMat,
        mintAccentMat,
        armorMat,
        wheelWellMat,
        clearGlassMat,
        chromeMat,
        steelMat,
        redDomeMat,
        blueDomeMat,
        headMat,
      });
  }

  // Cruiser and SWAT van are road vehicles like any other, with a light bar and an officer on top
  _buildPatrolCar(isSwat, track) {
    const car = new VehicleRig({
      model: isSwat ? 'swat' : 'cruiser',
      color: isSwat ? '#22304a' : '#1c7c54',
      isTemplate: true,
      driverStyle: { look: { skin: '#e6b48c', hair: '#3a281c', shirt: '#ccb78a', long: false, shades: true }, hat: '#ccb78a' },
    });
    this.disposables.push(...car.disposables);
    this.group = car.group;
    this.wheelMeshes = car.wheelMeshes;
    this.hitMeshes = car.getHitMeshes();
    if (car.seatedDriver) car.seatedDriver.visible = true;

    const chrome = track(new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.96, roughness: 0.12 }));
    const dark = track(new THREE.MeshStandardMaterial({ color: '#181c24', metalness: 0.5, roughness: 0.4 }));
    const add = (geo, mat, x, y, z, into = this.group) => {
      const mesh = new THREE.Mesh(track(geo), mat);
      mesh.position.set(x, y, z);
      into.add(mesh);
      return mesh;
    };
    const y = isSwat ? 2.28 : 1.56;
    const z = isSwat ? 0.6 : -0.3;
    add(new THREE.BoxGeometry(1.34, 0.05, 0.27), dark, 0, y - 0.05, z);
    add(new THREE.BoxGeometry(0.2, 0.15, 0.24), chrome, 0, y + 0.04, z); // siren speaker
    for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.17, 0.012, 0.012), dark, 0, y + 0.04 + i * 0.024, z + 0.126);
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(0.05, 0.1, 0.1), dark, side * 0.6, y - 0.1, z); // feet
      add(new THREE.BoxGeometry(0.04, 0.17, 0.27), chrome, side * 0.67, y + 0.05, z); // end caps
      const rotor = new THREE.Group();
      rotor.position.set(side * 0.38, y + 0.05, z);
      add(new THREE.BoxGeometry(0.34, 0.1, 0.08), side < 0 ? this.redCoreMat : this.blueCoreMat, 0, 0, 0, rotor);
      add(new THREE.BoxGeometry(0.12, 0.11, 0.12), chrome, 0, 0, 0, rotor);
      rotor.rotation.y = side > 0 ? Math.PI * 0.5 : 0;
      this.group.add(rotor);
      this.beaconRotors.push(rotor);
      add(new RoundedBoxGeometry(0.54, 0.17, 0.25, 2, 0.06), side < 0 ? this.redDomeMat : this.blueDomeMat, side * 0.38, y + 0.05, z);
      const halo = new THREE.Sprite(side < 0 ? this.redHaloMat : this.blueHaloMat);
      halo.scale.setScalar(1.8);
      halo.position.set(side * 0.4, y + 0.1, z);
      this.group.add(halo);
      this[side < 0 ? 'redHalo' : 'blueHalo'] = halo;
    }
  }

  // =========================================================================
  // ICONIC 1986 arcade SOLMAR SPD "BARRACUDA" POLICE BOAT (kind === 'boat')
  // =========================================================================
  _buildPredatorBoat({
    track,
    primaryBodyMat,
    whitePaintMat,
    mintAccentMat,
    armorMat,
    wheelWellMat,
    clearGlassMat,
    chromeMat,
    steelMat,
    redDomeMat,
    blueDomeMat,
    headMat,
  }) {
    this.boatBody = new THREE.Group();
    this.group.add(this.boatBody);

    const vcpdGreenMat = primaryBodyMat;
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.2 })
    );
    const deckMat = track(
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.82, metalness: 0.08 })
    );
    const consoleMat = track(
      new THREE.MeshStandardMaterial({ color: '#141a24', roughness: 0.52, metalness: 0.25 })
    );
    const tintedWindshieldMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0e2238',
        roughness: 0.06,
        metalness: 0.28,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.62,
      })
    );
    const gunmetalMat = track(
      new THREE.MeshStandardMaterial({ color: '#1a202c', metalness: 0.82, roughness: 0.28 })
    );
    const outboardBlackMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0f131b',
        roughness: 0.22,
        metalness: 0.45,
        clearcoat: 0.88,
        clearcoatRoughness: 0.1,
      })
    );
    const navRedMat = track(
      new THREE.MeshStandardMaterial({ color: '#ff1e42', emissive: '#ff1e42', emissiveIntensity: 2.0 })
    );
    const navGreenMat = track(
      new THREE.MeshStandardMaterial({ color: '#10ff6a', emissive: '#10ff6a', emissiveIntensity: 2.0 })
    );

    // 1. Sleek White Deep-V Fiberglass Hull (~6.4m long, 2.3m wide)
    const hull = new THREE.Mesh(getPredatorHullGeometry(), whitePaintMat);
    hull.receiveShadow = true;
    this.boatBody.add(hull);
    this.hitMeshes.push(hull);

    // Signature Solmar Police Green (#1c7c54) + Gold Pinstripe Hull Graphics & "SPD MARINE PATROL"
    const sideMat = track(
      new THREE.MeshPhysicalMaterial({
        map: getPredatorSideTexture(),
        roughness: 0.2,
        metalness: 0.16,
        clearcoat: 0.88,
        clearcoatRoughness: 0.09,
      })
    );
    const sideDecalGeo = track(new THREE.PlaneGeometry(3.45, 0.44));
    for (const side of [-1, 1]) {
      const sideDecal = new THREE.Mesh(sideDecalGeo, sideMat);
      sideDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      sideDecal.position.set(side * 1.158, 0.68, -0.62);
      this.boatBody.add(sideDecal);

      // Sweeping Solmar Police Green + Gold bow stripe hugging the flared forward sheer
      const greenBowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.14, 0.64, 0.85),
        new THREE.Vector3(side * 1.01, 0.70, 1.48),
        new THREE.Vector3(side * 0.78, 0.78, 2.12),
        new THREE.Vector3(side * 0.44, 0.88, 2.74),
        new THREE.Vector3(side * 0.05, 0.99, 3.28),
      ]);
      const greenBowStripe = new THREE.Mesh(
        track(new THREE.TubeGeometry(greenBowCurve, 14, 0.044, 6, false)),
        vcpdGreenMat
      );
      const goldPinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.15, 0.70, 0.85),
        new THREE.Vector3(side * 1.02, 0.76, 1.48),
        new THREE.Vector3(side * 0.79, 0.84, 2.12),
        new THREE.Vector3(side * 0.45, 0.94, 2.74),
        new THREE.Vector3(side * 0.05, 1.04, 3.28),
      ]);
      const goldPin = new THREE.Mesh(
        track(new THREE.TubeGeometry(goldPinCurve, 14, 0.015, 5, false)),
        goldMat
      );

      // Stainless gunwale rub-rail along entire raised sheer
      const rubRailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.06, 0.89, -3.04),
        new THREE.Vector3(side * 1.15, 0.96, -1.2),
        new THREE.Vector3(side * 1.15, 0.98, 0.0),
        new THREE.Vector3(side * 1.03, 1.02, 1.35),
        new THREE.Vector3(side * 0.60, 1.08, 2.52),
        new THREE.Vector3(0, 1.13, 3.35),
      ]);
      const rubRail = new THREE.Mesh(
        track(new THREE.TubeGeometry(rubRailCurve, 18, 0.026, 6, false)),
        chromeMat
      );

      // Stainless foredeck bow safety grab rails
      const bowRail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.015, 1.45, 6)), chromeMat);
      bowRail.rotation.x = Math.PI / 2;
      bowRail.rotation.z = side * 0.28;
      bowRail.position.set(side * 0.62, 1.16, 2.02);

      this.boatBody.add(greenBowStripe, goldPin, rubRail, bowRail);
    }

    // Foredeck SPD Green Chevron Accent + Bow Cleat & Navigation Lamps
    const chevronShape = new THREE.Shape();
    chevronShape.moveTo(-0.46, 0);
    chevronShape.lineTo(0.46, 0);
    chevronShape.lineTo(0, 1.65);
    chevronShape.closePath();
    const chevronGeo = track(new THREE.ExtrudeGeometry(chevronShape, { depth: 0.018, bevelEnabled: false }));
    chevronGeo.rotateX(-Math.PI / 2);
    chevronGeo.rotateY(Math.PI);
    const foredeckChevron = new THREE.Mesh(chevronGeo, vcpdGreenMat);
    foredeckChevron.position.set(0, 1.105, 1.44);

    const bowCleat = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.04, 0.06)), chromeMat);
    bowCleat.position.set(0, 1.14, 2.94);
    const navHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.07, 0.2)), chromeMat);
    navHousing.position.set(0, 1.145, 3.12);
    const navPort = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.05, 0.12)), navRedMat);
    navPort.position.set(-0.075, 1.15, 3.14);
    const navStbd = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.05, 0.12)), navGreenMat);
    navStbd.position.set(0.075, 1.15, 3.14);
    this.boatBody.add(foredeckChevron, bowCleat, navHousing, navPort, navStbd);

    // 2. Open Center-Console Cockpit, Dark Dash, Tinted Wrap-Around Windshield & Helm Controls
    const deckFloor = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.04, 3.35)), deckMat);
    deckFloor.position.set(0, 0.58, -0.58);

    const consoleBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.98, 0.96, 1.06)), whitePaintMat);
    consoleBase.position.set(0, 1.06, 0.18);
    this.hitMeshes.push(consoleBase);

    const consoleTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.01, 0.08, 1.08)), vcpdGreenMat);
    consoleTrim.position.set(0, 1.18, 0.18);

    const consoleDash = new THREE.Mesh(track(new THREE.BoxGeometry(0.94, 0.26, 0.72)), consoleMat);
    consoleDash.position.set(0, 1.56, 0.12);
    consoleDash.rotation.x = 0.22;
    this.hitMeshes.push(consoleDash);

    // Glowing marine radar/sonar screen + compass pod + stainless steering wheel + twin throttles
    const sonarMat = track(
      new THREE.MeshStandardMaterial({ color: '#052e2b', emissive: '#10b981', emissiveIntensity: 1.35 })
    );
    const sonarScreen = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.16, 0.03)), sonarMat);
    sonarScreen.position.set(0.22, 1.62, -0.22);
    sonarScreen.rotation.x = -0.35;

    const wheelRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.165, 0.018, 8, 16)), chromeMat);
    wheelRim.position.set(-0.18, 1.48, -0.44);
    wheelRim.rotation.x = -0.38;
    const wheelHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8)), steelMat);
    wheelHub.rotation.x = Math.PI / 2 - 0.38;
    wheelHub.position.set(-0.18, 1.49, -0.38);

    for (const tx of [0.16, 0.24]) {
      const thLever = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.2, 6)), chromeMat);
      thLever.position.set(tx, 1.62, -0.28);
      thLever.rotation.x = 0.3;
      const thKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 6, 6)), armorMat);
      thKnob.position.set(tx, 1.72, -0.25);
      this.boatBody.add(thLever, thKnob);
    }

    // Tinted Wrap-Around Console Windshield + Chrome Frame
    const wsFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.44, 0.04)), tintedWindshieldMat);
    wsFront.position.set(0, 1.80, 0.36);
    wsFront.rotation.x = -0.46;
    const wsTopBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.0, 0.032, 0.05)), chromeMat);
    wsTopBar.position.set(0, 1.98, 0.26);
    wsTopBar.rotation.x = -0.46;
    const wsSideGeo = track(new THREE.BoxGeometry(0.04, 0.38, 0.56));
    for (const side of [-1, 1]) {
      const wsWing = new THREE.Mesh(wsSideGeo, tintedWindshieldMat);
      wsWing.position.set(side * 0.48, 1.78, 0.08);
      wsWing.rotation.x = -0.14;
      this.boatBody.add(wsWing);
    }

    // Helm Leaning-Post Seat Bolster & Aft Transom Bench
    const helmBench = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.16, 0.36)), consoleMat);
    helmBench.position.set(0, 1.18, -1.16);
    for (const lx of [-0.4, 0.4]) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 6)), chromeMat);
      post.position.set(lx, 0.88, -1.16);
      this.boatBody.add(post);
    }
    const aftBench = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.26, 0.42)), whitePaintMat);
    aftBench.position.set(0, 0.74, -1.96);

    this.boatBody.add(
      deckFloor,
      consoleBase,
      consoleTrim,
      consoleDash,
      sonarScreen,
      wheelRim,
      wheelHub,
      wsFront,
      wsTopBar,
      helmBench,
      aftBench
    );

    // 3. Stainless Tubular Radar Arch over Console + Spinning White Radar Bar + Flashing Red/Blue Lightbar & Halos
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.04, 0.98, -0.52),
      new THREE.Vector3(-0.98, 1.76, -0.42),
      new THREE.Vector3(-0.74, 2.38, -0.26),
      new THREE.Vector3(0.0, 2.48, -0.20),
      new THREE.Vector3(0.74, 2.38, -0.26),
      new THREE.Vector3(0.98, 1.76, -0.42),
      new THREE.Vector3(1.04, 0.98, -0.52),
    ]);
    const archMain = new THREE.Mesh(track(new THREE.TubeGeometry(archCurve, 22, 0.044, 8, false)), chromeMat);
    this.hitMeshes.push(archMain);

    for (const side of [-1, 1]) {
      const strutCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.02, 0.98, -0.02),
        new THREE.Vector3(side * 0.86, 1.82, -0.18),
        new THREE.Vector3(side * 0.68, 2.38, -0.25),
      ]);
      const strut = new THREE.Mesh(track(new THREE.TubeGeometry(strutCurve, 10, 0.028, 6, false)), chromeMat);
      // Tall marine VHF whip antennas on radar arch shoulders
      const vhfAnt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.014, 1.35, 6)), chromeMat);
      vhfAnt.position.set(side * 0.76, 3.05, -0.34);
      vhfAnt.rotation.x = -0.16;
      this.boatBody.add(strut, vhfAnt);
    }

    // Arch Top Equipment Plate + Spinning White Marine Radar Scanner Bar
    const archPlate = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.055, 0.34)), whitePaintMat);
    archPlate.position.set(0, 2.50, -0.20);
    const radarPedestal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 10)), whitePaintMat);
    radarPedestal.position.set(0, 2.61, -0.24);
    this.radarBar = new THREE.Group();
    this.radarBar.position.set(0, 2.74, -0.24);
    const radarScanner = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.085, 0.11)), whitePaintMat);
    const radarTipL = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.09, 0.115)), vcpdGreenMat);
    radarTipL.position.x = -0.42;
    const radarTipR = radarTipL.clone();
    radarTipR.position.x = 0.42;
    this.radarBar.add(radarScanner, radarTipL, radarTipR);

    // Flashing Red/Blue Police Lightbar Mounted Forward on Radar Arch + Additive Halos
    const barY = 2.57;
    const barZ = 0.02;
    const barMount = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.05, 0.22)), chromeMat);
    barMount.position.set(0, barY - 0.04, barZ);

    const buildBoatRotor = (rx, coreMat) => {
      const rotor = new THREE.Group();
      rotor.position.set(rx, barY + 0.06, barZ);
      const core = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.10, 0.08)), coreMat);
      const refl = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.11, 0.12)), chromeMat);
      rotor.add(core, refl);
      this.beaconRotors.push(rotor);
      return rotor;
    };
    const redRotor = buildBoatRotor(-0.34, this.redCoreMat);
    const blueRotor = buildBoatRotor(0.34, this.blueCoreMat);
    blueRotor.rotation.y = Math.PI * 0.5;

    const redDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.17, 0.21)), redDomeMat);
    redDome.position.set(-0.34, barY + 0.06, barZ);
    const blueDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.17, 0.21)), blueDomeMat);
    blueDome.position.set(0.34, barY + 0.06, barZ);
    const centerPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.20, 0.17, 0.22)), chromeMat);
    centerPod.position.set(0, barY + 0.06, barZ);

    this.redHalo = new THREE.Sprite(this.redHaloMat);
    this.redHalo.scale.set(1.9, 1.9, 1);
    this.redHalo.position.set(-0.36, barY + 0.1, barZ);
    this.blueHalo = new THREE.Sprite(this.blueHaloMat);
    this.blueHalo.scale.set(1.9, 1.9, 1);
    this.blueHalo.position.set(0.36, barY + 0.1, barZ);

    // Arch-mounted forward marine searchlight
    const searchSpot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.075, 0.14, 10)), chromeMat);
    searchSpot.rotation.x = Math.PI / 2;
    searchSpot.position.set(0, 2.57, 0.18);
    const searchLens = new THREE.Mesh(track(new THREE.CircleGeometry(0.055, 10)), headMat);
    searchLens.position.set(0, 2.57, 0.255);

    this.boatBody.add(
      archMain,
      archPlate,
      radarPedestal,
      this.radarBar,
      barMount,
      redRotor,
      blueRotor,
      redDome,
      blueDome,
      centerPod,
      this.redHalo,
      this.blueHalo,
      searchSpot,
      searchLens
    );

    // 4. Twin Black Outboard Motors at the Stern with Rotating 3-Blade Silver Propellers
    const bladeGeo = track(new THREE.BoxGeometry(0.044, 0.14, 0.018));
    const lowerUnitGeo = track(new THREE.CylinderGeometry(0.055, 0.072, 0.36, 10));
    lowerUnitGeo.rotateX(Math.PI / 2);

    for (const sx of [-0.44, 0.44]) {
      const ob = new THREE.Group();
      ob.position.set(sx, 0.62, -3.28);

      const clamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.32, 0.26)), steelMat);
      clamp.position.set(0, 0.12, 0.16);

      const cowl = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.56, 0.56)), outboardBlackMat);
      cowl.position.set(0, 0.54, -0.04);
      this.hitMeshes.push(cowl);

      const cowlCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.08, 0.50)), armorMat);
      cowlCap.position.set(0, 0.84, -0.04);
      const cowlStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.39, 0.075, 0.57)), vcpdGreenMat);
      cowlStripe.position.set(0, 0.58, -0.04);
      const cowlGold = new THREE.Mesh(track(new THREE.BoxGeometry(0.392, 0.025, 0.572)), goldMat);
      cowlGold.position.set(0, 0.52, -0.04);

      const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.64, 0.24)), outboardBlackMat);
      leg.position.set(0, -0.02, -0.02);
      const cavPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.30, 0.028, 0.34)), steelMat);
      cavPlate.position.set(0, -0.26, -0.04);
      const gearcase = new THREE.Mesh(lowerUnitGeo, outboardBlackMat);
      gearcase.position.set(0, -0.36, -0.04);
      const skeg = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.18, 0.18)), outboardBlackMat);
      skeg.position.set(0, -0.47, -0.02);

      // 3-Blade Silver Propeller
      const propGroup = new THREE.Group();
      propGroup.position.set(0, -0.36, -0.25);
      const propHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.028, 0.10, 8)), chromeMat);
      propHub.rotation.x = Math.PI / 2;
      propGroup.add(propHub);
      for (let b = 0; b < 3; b++) {
        const a = (b * Math.PI * 2) / 3;
        const bl = new THREE.Mesh(bladeGeo, chromeMat);
        bl.position.set(Math.sin(a) * 0.088, Math.cos(a) * 0.088, 0);
        bl.rotation.z = -a;
        bl.rotation.x = 0.36;
        propGroup.add(bl);
      }
      this.boatProps.push(propGroup);

      ob.add(clamp, cowl, cowlCap, cowlStripe, cowlGold, leg, cavPlate, gearcase, skeg, propGroup);
      this.boatBody.add(ob);
    }

    // 5. Twin Dark Gunmetal Bow-Mounted Marine Machine Guns on the Foredeck
    const mgPedGeo = track(new THREE.CylinderGeometry(0.045, 0.068, 0.24, 8));
    const mgRecGeo = track(new THREE.BoxGeometry(0.11, 0.13, 0.44));
    const mgShroudGeo = track(new THREE.CylinderGeometry(0.036, 0.040, 0.42, 8));
    mgShroudGeo.rotateX(Math.PI / 2);
    const mgBarrelGeo = track(new THREE.CylinderGeometry(0.018, 0.020, 0.68, 8));
    mgBarrelGeo.rotateX(Math.PI / 2);
    const mgFlashGeo = track(new THREE.CylinderGeometry(0.028, 0.018, 0.09, 8));
    mgFlashGeo.rotateX(Math.PI / 2);
    const mgAmmoGeo = track(new THREE.BoxGeometry(0.10, 0.13, 0.16));

    for (const gx of [-0.30, 0.30]) {
      const mg = new THREE.Group();
      mg.position.set(gx, 1.12, 1.76);
      const ped = new THREE.Mesh(mgPedGeo, steelMat);
      ped.position.set(0, 0.11, 0);
      const rec = new THREE.Mesh(mgRecGeo, gunmetalMat);
      rec.position.set(0, 0.24, 0.04);
      const shroud = new THREE.Mesh(mgShroudGeo, gunmetalMat);
      shroud.position.set(0, 0.25, 0.42);
      const barrel = new THREE.Mesh(mgBarrelGeo, steelMat);
      barrel.position.set(0, 0.25, 0.58);
      const flash = new THREE.Mesh(mgFlashGeo, gunmetalMat);
      flash.position.set(0, 0.25, 0.94);
      const ammoBox = new THREE.Mesh(mgAmmoGeo, vcpdGreenMat);
      ammoBox.position.set(gx < 0 ? -0.10 : 0.10, 0.21, 0.06);
      mg.add(ped, rec, shroud, barrel, flash, ammoBox);
      this.boatBody.add(mg);
    }

    // 6. The officer at the helm, built like every other driver, and the deck's working gear
    const { add, flat } = toolsFor(track, this.boatBody);
    const look = { skin: '#e6b48c', hair: '#3a281c', shirt: '#ccb78a', long: false, shades: true };
    const waist = 1.44;
    const chest = buildTorso(add, this.boatBody, look, -0.18, waist, -0.82, 0.05);
    this.hitMeshes.push(...chest.children.slice(0, 2));
    const head = new THREE.Group();
    head.position.set(-0.18, waist + 0.58, -0.79);
    this.boatBody.add(head);
    buildHead(add, head, look, '#ccb78a');
    add(rbox(0.3, 0.2, 0.16, 0.05), '#ff7a3d', -0.18, waist + 0.25, -0.69); // life vest
    for (const side of [-1, 1]) {
      const x = -0.18 + side * 0.11;
      buildArm(add, this.boatBody, look, [-0.18 + side * 0.19, waist + 0.35, -0.8], [-0.18 + side * 0.13, 1.52, -0.47], side);
      buildLeg(add, this.boatBody, [x, waist, -0.82], [x, 1.04, -0.79], [x + side * 0.02, 0.68, -0.84], '#3b3528', '#151313');
    }

    const chrome = chromeMat;
    const rope = flat('#d9c79a', { roughness: 0.95 });
    const rubber = flat('#14161c', { roughness: 0.85 });
    const white = flat('#eef2f5', { roughness: 0.4 });
    for (let x = -0.7; x <= 0.71; x += 0.2) add(new THREE.BoxGeometry(0.014, 0.006, 3.3), rubber, x, 0.603, -0.58);
    add(rbox(0.9, 0.04, 0.7, 0.015), white, 0, 1.11, 2.2); // anchor locker lid
    add(new THREE.BoxGeometry(0.12, 0.012, 0.03), chrome, 0, 1.137, 2.48);
    for (const side of [-1, 1]) {
      for (const [x, y, z] of [[1.07, 1.0, -2.6], [1.1, 1.04, -0.3], [0.86, 1.09, 1.85]]) {
        add(rod([side * x, y, z - 0.11], [side * x, y, z + 0.11], 0.022), chrome);
        add(rod([side * x, y - 0.09, z], [side * x, y, z], 0.018), chrome);
      }
      // Fenders hung over the side on short lines
      for (const z of [-2.2, -0.1]) {
        add(new THREE.CapsuleGeometry(0.085, 0.3, 3, 8), white, side * 1.25, 0.5, z);
        add(new THREE.TorusGeometry(0.087, 0.012, 4, 10).rotateX(Math.PI / 2), rubber, side * 1.25, 0.5, z);
        add(rod([side * 1.25, 0.7, z], [side * 1.13, 0.99, z], 0.009, 4), rope);
      }
      // Life ring on the console, in orange and white quarters
      for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.2, 0.052, 6, 6, Math.PI / 2).rotateZ((i * Math.PI) / 2).rotateY(Math.PI / 2), i % 2 ? white : flat('#ff5a2a'), side * 0.53, 1.0, 0.18);
      // Cooler and rod holders aft
      add(rod([side * 1.02, 0.86, -2.9], [side * 1.05, 1.18, -3.0], 0.024), chrome);
      for (const x of [-0.28, 0.28]) add(rbox(0.5, 0.09, 0.4, 0.035), flat('#1c7c54', { roughness: 0.7 }), x + side * 0.001, 0.91, -1.96);
    }
    for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.2 - i * 0.022, 0.024, 4, 12).rotateX(Math.PI / 2), rope, 0.5, 0.63 + i * 0.04, 1.5 - 0.3);
    add(rbox(0.42, 0.3, 0.32, 0.05), white, -0.5, 0.76, -1.6);
    add(rbox(0.44, 0.06, 0.34, 0.02), flat('#1c7c54'), -0.5, 0.94, -1.6);
    add(cyl(0.07, 0.07, 0.34, 10), flat('#d8362c'), 0.66, 0.78, -1.35); // extinguisher

    // 7. Animated White V-Shaped Water Wake Foam Planes behind the Stern
    this.wakeGroup = new THREE.Group();
    this.wakeGroup.position.set(0, 0.14, -3.15);

    this.wakeMat = track(
      new THREE.MeshBasicMaterial({
        map: getBoatWakeTexture(),
        color: '#e8fbff',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    const wingGeo = track(new THREE.PlaneGeometry(1.45, 5.2));
    wingGeo.rotateX(-Math.PI / 2);
    wingGeo.rotateY(Math.PI);
    wingGeo.translate(0, 0, -2.6); // Anchor bright narrow front edge at z = 0 (stern), fans wide toward -Z!

    const wakePort = new THREE.Mesh(wingGeo, this.wakeMat);
    wakePort.position.set(-0.55, 0.0, 0);
    wakePort.rotation.y = 0.28; // Fans outward to port (-X) forming crisp V-wake

    const wakeStbd = new THREE.Mesh(wingGeo, this.wakeMat);
    wakeStbd.position.set(0.55, 0.0, 0);
    wakeStbd.rotation.y = -0.28; // Fans outward to starboard (+X)

    const propWashGeo = track(new THREE.PlaneGeometry(1.15, 4.4));
    propWashGeo.rotateX(-Math.PI / 2);
    propWashGeo.rotateY(Math.PI);
    propWashGeo.translate(0, 0.015, -2.2);
    const wakeCenter = new THREE.Mesh(propWashGeo, this.wakeMat);

    this.wakeGroup.add(wakePort, wakeStbd, wakeCenter);
    this.wakeGroup.scale.set(0.35, 1, 0.25);
    this.group.add(this.wakeGroup);
    bakeParts(this, this.boatBody);
  }

  getHitMeshes() {
    return this.hitMeshes;
  }

  updateVisuals({ moving = false, speed = null, sirenOn = false, dt = 0.016 } = {}) {
    if (this.officerRig) {
      this.officerRig.updateAnimation(moving ? 'sprint' : 'idle', dt);
      return;
    }

    if (this.kind === 'boat') {
      const effSpeed = typeof speed === 'number' ? Math.abs(speed) : moving ? 14 : 0;
      const speedNorm = THREE.MathUtils.clamp(effSpeed / 22, 0, 1.4);

      // Wave bobbing, gentle roll & realistic bow pitch-up onto plane with speed
      this.waveClock += dt * (2.3 + Math.min(effSpeed * 0.11, 2.8));
      if (this.boatBody) {
        const bob = Math.sin(this.waveClock) * 0.065 + Math.cos(this.waveClock * 0.63) * 0.028;
        const targetPitch = -THREE.MathUtils.clamp(speedNorm * 0.14, 0, 0.18) + Math.sin(this.waveClock * 1.1) * 0.024;
        const targetRoll = Math.cos(this.waveClock * 0.85) * (0.036 + speedNorm * 0.015);
        const k = Math.min(1, dt * 7);
        this.boatBody.position.y = THREE.MathUtils.lerp(this.boatBody.position.y, bob, k);
        this.boatBody.rotation.x = THREE.MathUtils.lerp(this.boatBody.rotation.x, targetPitch, k);
        this.boatBody.rotation.z = THREE.MathUtils.lerp(this.boatBody.rotation.z, targetRoll, k);
      }

      // Spin twin 3-blade outboard propellers + top radar bar
      const propSpin = dt * (5.5 + effSpeed * 1.9);
      for (let i = 0; i < this.boatProps.length; i++) {
        this.boatProps[i].rotation.z += propSpin * (i % 2 === 0 ? 1 : -1);
      }
      if (this.radarBar) {
        this.radarBar.rotation.y += dt * 3.8;
      }

      // Animate V-shaped white water wake foam scaling smoothly with speed
      if (this.wakeGroup && this.wakeMat) {
        const wakeActive = effSpeed > 0.35;
        this.wakeGroup.visible = wakeActive;
        if (wakeActive) {
          const frothPulse = 0.92 + Math.sin(this.waveClock * 6.5) * 0.09;
          const lenScale = (0.28 + speedNorm * 1.05) * frothPulse;
          const widScale = 0.45 + speedNorm * 0.72;
          this.wakeGroup.scale.set(widScale, 1, lenScale);
          this.wakeMat.opacity = THREE.MathUtils.clamp(0.24 + speedNorm * 0.56, 0.2, 0.84) * frothPulse;
        }
      }
    } else if (moving || (typeof speed === 'number' && Math.abs(speed) > 0.1)) {
      const spinRate = typeof speed === 'number' ? (speed / 0.37) : 16;
      this.wheelSpin += dt * spinRate;
      for (const w of this.wheelMeshes) w.rotation.x = this.wheelSpin;
    }

    if (sirenOn) {
      this.flashClock += dt * 14;
      for (let i = 0; i < this.beaconRotors.length; i++) {
        this.beaconRotors[i].rotation.y += dt * (i % 2 === 0 ? 13.5 : -13.5);
      }
      const pulse = Math.sin(this.flashClock);
      const redActive = pulse > 0;
      const strobe = 0.72 + 0.28 * Math.abs(Math.sin(this.flashClock * 3));

      this.redCoreMat.emissiveIntensity = redActive ? 5.6 * strobe : 0.2;
      this.blueCoreMat.emissiveIntensity = redActive ? 0.2 : 5.6 * strobe;
      this.redDomeMat.emissiveIntensity = redActive ? 1.95 * strobe : 0.12;
      this.blueDomeMat.emissiveIntensity = redActive ? 0.12 : 1.95 * strobe;
      this.redHaloMat.opacity = redActive ? 0.92 * strobe : 0.05;
      this.blueHaloMat.opacity = redActive ? 0.05 : 0.92 * strobe;
    } else {
      this.redCoreMat.emissiveIntensity = 0.35;
      this.blueCoreMat.emissiveIntensity = 0.35;
      this.redDomeMat.emissiveIntensity = 0.18;
      this.blueDomeMat.emissiveIntensity = 0.18;
      this.redHaloMat.opacity = 0.0;
      this.blueHaloMat.opacity = 0.0;
    }
  }

  dispose() {
    if (this.officerRig) {
      this.officerRig.dispose();
      return;
    }
    for (const d of this.disposables) d.dispose?.();
  }
}
