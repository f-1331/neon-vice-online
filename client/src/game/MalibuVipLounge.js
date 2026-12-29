import * as THREE from 'three';
import { CharacterRig } from './CharacterMesh.js';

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
  const ctx = canvas.getContext('2d');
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
  const ctx = canvas.getContext('2d');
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
    room.add(sofaGroup);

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
    room.add(barGroup);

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
    room.add(djGroup);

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
    room.add(mirrorGroup);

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
    room.add(elevGroup);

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
      room.add(rig.group);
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

    // Distance-cull heavy interior animations when player is far away
    const dx = MALIBU_VIP_CONFIG.center.x - (playerX || 0);
    const dz = MALIBU_VIP_CONFIG.center.z - (playerZ || 0);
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
