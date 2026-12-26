import * as THREE from 'three';
import { createLicensePlateTexture } from './ProceduralTextures';

// 100% Procedural Sculpted 1986 Miami Retro Sports Cars (Infernus, Cheetah Spider, Stinger GT)
// Beveled ExtrudeGeometry with real carved wheel arches, clearcoat sunset reflections,
// visible interior cockpit, pop-up headlights, glowing 'VICE 86' plate, quad chrome exhausts,
// twin Nitro plasma flames, soft additive neon underglow & deep-dish 5-spoke chrome alloys with red calipers.
// (+Z is car forward, +Y is up, X is width)

let sharedUnderglowTex = null;
function getSoftUnderglowTexture() {
  if (sharedUnderglowTex) return sharedUnderglowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 128, 10, 64, 128, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.scale(1, 2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();
  sharedUnderglowTex = new THREE.CanvasTexture(c);
  return sharedUnderglowTex;
}

let sharedBeamTex = null;
function getHeadlightBeamTexture() {
  if (sharedBeamTex) return sharedBeamTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);

  // Soft trapezoidal volumetric headlight cone fading cleanly along asphalt
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, 'rgba(255, 248, 210, 0.72)');
  grad.addColorStop(0.35, 'rgba(255, 240, 185, 0.36)');
  grad.addColorStop(0.75, 'rgba(255, 235, 175, 0.10)');
  grad.addColorStop(1.0, 'rgba(255, 235, 175, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(46, 256);
  ctx.lineTo(82, 256);
  ctx.lineTo(126, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();

  sharedBeamTex = new THREE.CanvasTexture(c);
  return sharedBeamTex;
}

// Sculpted lower body ExtrudeGeometry with real arched wheel-well cutouts!
function createLowerBodyGeometry(model) {
  const s = new THREE.Shape();
  const rearArchX = -1.34;
  const frontArchX = 1.38;
  const archY = 0.36;
  const archR = 0.425;

  // Bottom silhouette with real wheel-well arches (rear -2.20 .. front +2.22)
  s.moveTo(-2.2, 0.34);
  s.lineTo(rearArchX - archR, 0.34);
  s.absarc(rearArchX, archY, archR, Math.PI * 1.03, -0.03, true);
  s.lineTo(frontArchX - archR, 0.33);
  s.absarc(frontArchX, archY, archR, Math.PI * 1.03, -0.03, true);
  s.lineTo(2.22, 0.32);

  if (model === 'infernus') {
    // Razor-sharp 1986 Countach / Testarossa wedge lower hull
    s.lineTo(2.2, 0.54);
    s.lineTo(2.02, 0.68);   // Wedge pop-up nose
    s.lineTo(1.12, 0.87);   // Sloped supercar hood
    s.lineTo(0.84, 0.89);   // Cowl
    s.lineTo(-0.56, 0.88);  // Cockpit beltline
    s.lineTo(-1.15, 0.96);  // Mid-engine haunch rise
    s.lineTo(-2.14, 0.90);  // Tail deck
    s.lineTo(-2.2, 0.34);
  } else if (model === 'cheetah') {
    // Sleek curved 1986 Miami Spider convertible hull
    s.lineTo(2.18, 0.62);
    s.quadraticCurveTo(1.96, 0.78, 1.38, 0.84); // Flowing front fender curve
    s.lineTo(0.76, 0.88);   // Windshield cowl
    s.lineTo(0.58, 0.80);   // Low open-top cockpit dip
    s.lineTo(-0.78, 0.80);
    s.lineTo(-1.04, 0.92);  // Rear speedster tonneau deck
    s.lineTo(-2.12, 0.86);
    s.lineTo(-2.2, 0.34);
  } else {
    // Stinger Turbo — Aggressive 1986 Muscle Fastback GT Coupe hull
    s.lineTo(2.22, 0.68);
    s.lineTo(2.06, 0.78);   // Bold muscle front nose
    s.lineTo(0.94, 0.91);   // Long muscular hood
    s.lineTo(-0.68, 0.91);  // Beltline
    s.lineTo(-1.12, 0.97);  // Muscular rear haunch kick-up
    s.lineTo(-2.14, 0.90);  // Rear deck
    s.lineTo(-2.2, 0.34);
  }

  const width = 1.9;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.055,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2); // Shape +X -> local +Z (car front)
  geo.computeVertexNormals();
  return geo;
}

export class VehicleRig {
  constructor({ id, model = 'infernus', name = 'Infernus GT', color = '#ff2a85', neon = '#00f0ff' }) {
    this.id = id;
    this.model = model;
    this.name = name;
    this.color = color;
    this.neon = neon;
    this.disposables = [];

    this.group = new THREE.Group();
    this.chassisGroup = new THREE.Group();
    this.group.add(this.chassisGroup);

    this.wheelMeshes = [];
    this.frontWheelPivots = [];
    this.popupPivots = [];
    this.wheelSpin = 0;

    const track = (d) => {
      this.disposables.push(d);
      return d;
    };

    // === PREMIUM 1986 AUTOMOTIVE MATERIALS ===
    const paintMat = track(
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.14,
        metalness: 0.56,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    this.paintMat = paintMat;

    const darkTrimMat = track(
      new THREE.MeshStandardMaterial({ color: '#100e18', roughness: 0.52, metalness: 0.32 })
    );
    const wheelWellMat = track(
      new THREE.MeshStandardMaterial({ color: '#06050b', roughness: 0.92, metalness: 0.05 })
    );
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0d182d',
        roughness: 0.05,
        metalness: 0.35,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.58,
      })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.1, metalness: 0.97 })
    );
    const leatherMat = track(
      new THREE.MeshStandardMaterial({
        color: model === 'cheetah' ? '#d49463' : '#241c2c',
        roughness: 0.68,
        metalness: 0.06,
      })
    );
    const dashMat = track(
      new THREE.MeshStandardMaterial({ color: '#181524', roughness: 0.72, metalness: 0.15 })
    );
    const gaugeMat = track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.35,
      })
    );
    const amberMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff9500',
        emissive: '#ff7b00',
        emissiveIntensity: 0.9,
      })
    );
    const caliperMat = track(
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.3, metalness: 0.45 })
    );
    const rotorMat = track(
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.32, metalness: 0.85 })
    );

    this.headlightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#fffbe6',
        emissive: '#fff1a8',
        emissiveIntensity: 1.0,
      })
    );
    this.taillightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff1f4b',
        emissive: '#ff1f4b',
        emissiveIntensity: 1.2,
      })
    );
    this.underglowMat = track(
      new THREE.MeshBasicMaterial({
        color: neon,
        map: getSoftUnderglowTexture(),
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    // === 1. SCULPTED LOWER BODY WITH CARVED WHEEL ARCHES ===
    const lowerHull = new THREE.Mesh(track(createLowerBodyGeometry(model)), paintMat);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    this.chassisGroup.add(lowerHull);

    // Dark recessed wheel-well liners behind all 4 wheel arches
    const archLinerGeo = track(new THREE.CylinderGeometry(0.415, 0.415, 0.42, 14, 1, false, 0, Math.PI));
    archLinerGeo.rotateZ(Math.PI / 2);
    for (const [ax, az] of [
      [-0.86, 1.38],
      [0.86, 1.38],
      [-0.86, -1.34],
      [0.86, -1.34],
    ]) {
      const liner = new THREE.Mesh(archLinerGeo, wheelWellMat);
      liner.position.set(ax, 0.36, az);
      this.chassisGroup.add(liner);
    }

    // Underbody pan, side rocker skirts, front aero splitter & rear diffuser
    const underPan = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.14, 3.65)), wheelWellMat);
    underPan.position.set(0, 0.36, 0);
    const frontSplitter = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.08, 0.32)), darkTrimMat);
    frontSplitter.position.set(0, 0.31, 2.18);
    const rearDiffuser = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.18, 0.24)), darkTrimMat);
    rearDiffuser.position.set(0, 0.38, -2.21);
    const skirtGeo = track(new THREE.BoxGeometry(0.1, 0.11, 1.72));
    const skirtL = new THREE.Mesh(skirtGeo, darkTrimMat);
    skirtL.position.set(-1.02, 0.34, 0.02);
    const skirtR = new THREE.Mesh(skirtGeo, darkTrimMat);
    skirtR.position.set(1.02, 0.34, 0.02);
    this.chassisGroup.add(underPan, frontSplitter, rearDiffuser, skirtL, skirtR);

    // === 2. DETAILED INTERIOR COCKPIT (Dashboard, Steering Wheel, Console & Leather Bucket Seats) ===
    const interior = new THREE.Group();
    const tub = new THREE.Mesh(track(new THREE.BoxGeometry(1.62, 0.22, 1.48)), dashMat);
    tub.position.set(0, 0.78, -0.05);

    const dashboard = new THREE.Mesh(track(new THREE.BoxGeometry(1.58, 0.22, 0.38)), dashMat);
    dashboard.position.set(0, 0.94, 0.56);
    const gaugeCluster = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.09, 0.04)), gaugeMat);
    gaugeCluster.position.set(-0.42, 0.97, 0.37);

    // Steering column + 3-spoke retro sport steering wheel (driver left side)
    const steerCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 8)), darkTrimMat);
    steerCol.rotation.x = Math.PI / 2 - 0.32;
    steerCol.position.set(-0.42, 0.95, 0.34);
    const steerRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.145, 0.018, 8, 16)), darkTrimMat);
    steerRim.position.set(-0.42, 0.99, 0.22);
    steerRim.rotation.x = -0.32;
    const steerHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.025, 10)), chromeMat);
    steerHub.rotation.x = Math.PI / 2 - 0.32;
    steerHub.position.set(-0.42, 0.99, 0.22);

    // Center console & chrome gear shifter
    const consoleBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.16, 1.05)), dashMat);
    consoleBox.position.set(0, 0.87, 0.05);
    const shifter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6)), chromeMat);
    shifter.position.set(0, 0.98, 0.18);
    const shiftKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.028, 8, 8)), chromeMat);
    shiftKnob.position.set(0, 1.07, 0.18);

    // Sculpted bucket leather seats with headrests (tucked cleanly inside low coupe rooflines!)
    const buildSeat = (sx) => {
      const sg = new THREE.Group();
      sg.position.set(sx, model === 'cheetah' ? 0.78 : 0.64, -0.22);
      const cushion = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.12, 0.46)), leatherMat);
      cushion.position.set(0, 0.03, 0.08);
      const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.36, 0.11)), leatherMat);
      backrest.position.set(0, 0.22, -0.14);
      backrest.rotation.x = -0.22;
      const headrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.11, 0.09)), leatherMat);
      headrest.position.set(0, 0.41, -0.18);
      headrest.rotation.x = -0.16;
      sg.add(cushion, backrest, headrest);
      return sg;
    };
    interior.add(
      tub,
      dashboard,
      gaugeCluster,
      steerCol,
      steerRim,
      steerHub,
      consoleBox,
      shifter,
      shiftKnob,
      buildSeat(-0.44),
      buildSeat(0.44)
    );
    this.chassisGroup.add(interior);

    // === 3. AERODYNAMIC SIDE MIRRORS & DOOR HANDLES ===
    const mirStemGeo = track(new THREE.BoxGeometry(0.14, 0.04, 0.06));
    const mirHeadGeo = track(new THREE.BoxGeometry(0.18, 0.095, 0.14));
    for (const side of [-1, 1]) {
      const stem = new THREE.Mesh(mirStemGeo, darkTrimMat);
      stem.position.set(side * 1.03, 0.94, 0.62);
      const head = new THREE.Mesh(mirHeadGeo, paintMat);
      head.position.set(side * 1.13, 0.97, 0.6);
      const handle = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.045, 0.18)), darkTrimMat);
      handle.position.set(side * 1.015, 0.81, -0.34);
      this.chassisGroup.add(stem, head, handle);
    }

    // === 4. POP-UP HEADLIGHT HOUSINGS & FRONT GRILLE / FOG LAMPS ===
    const buildPopupLight = (px) => {
      const pivot = new THREE.Group();
      pivot.position.set(px, 0.72, 1.94);

      const lid = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.055, 0.34)), paintMat);
      lid.position.set(0, 0.055, -0.02);
      const housing = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.13, 0.28)), darkTrimMat);
      housing.position.set(0, -0.01, -0.02);
      const lamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.095, 0.05)), this.headlightMat);
      lamp.position.set(0, 0.0, 0.12);

      pivot.add(lid, housing, lamp);
      this.popupPivots.push(pivot);
      this.chassisGroup.add(pivot);
    };
    buildPopupLight(-0.66);
    buildPopupLight(0.66);

    // Lower front intake grille + twin amber Miami fog / turn lamps
    const frontGrille = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.17, 0.08)), darkTrimMat);
    frontGrille.position.set(0, 0.48, 2.22);
    const fogGeo = track(new THREE.BoxGeometry(0.28, 0.085, 0.06));
    const fogL = new THREE.Mesh(fogGeo, amberMat);
    fogL.position.set(-0.74, 0.48, 2.22);
    const fogR = new THREE.Mesh(fogGeo, amberMat);
    fogR.position.set(0.74, 0.48, 2.22);
    this.chassisGroup.add(frontGrille, fogL, fogR);

    // === 5. MODEL-SPECIFIC ICONIC 1986 MIAMI SUPERSTRUCTURE ===
    if (model === 'cheetah') {
      // OPEN-TOP SPIDER CONVERTIBLE: Chrome-framed wraparound windshield, twin chrome roll-hoops & speedster humps
      const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.46, 0.045)), glassMat);
      windshield.position.set(0, 1.07, 0.64);
      windshield.rotation.x = -0.64;

      const topFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 0.048, 0.065)), chromeMat);
      topFrame.position.set(0, 1.26, 0.50);
      const aPillarGeo = track(new THREE.BoxGeometry(0.05, 0.49, 0.055));
      const aL = new THREE.Mesh(aPillarGeo, chromeMat);
      aL.position.set(-0.85, 1.07, 0.63);
      aL.rotation.x = -0.64;
      const aR = new THREE.Mesh(aPillarGeo, chromeMat);
      aR.position.set(0.85, 1.07, 0.63);
      aR.rotation.x = -0.64;

      // Twin Chrome Spider Roll-Hoops behind the leather bucket seats
      const hoopGeo = track(new THREE.TorusGeometry(0.27, 0.032, 8, 16, Math.PI));
      const hoopL = new THREE.Mesh(hoopGeo, chromeMat);
      hoopL.position.set(-0.44, 0.94, -0.78);
      const hoopR = new THREE.Mesh(hoopGeo, chromeMat);
      hoopR.position.set(0.44, 0.94, -0.78);

      // Sculpted twin speedster tonneau fairings behind roll-hoops
      const humpGeo = track(new THREE.CapsuleGeometry(0.22, 0.56, 6, 10));
      humpGeo.rotateX(Math.PI / 2);
      const humpL = new THREE.Mesh(humpGeo, paintMat);
      humpL.scale.set(1.0, 0.5, 1.0);
      humpL.position.set(-0.44, 0.95, -1.26);
      const humpR = humpL.clone();
      humpR.position.x = 0.44;

      // Subtle side cove intake accent
      const coveGeo = track(new THREE.BoxGeometry(2.04, 0.045, 0.85));
      const cove = new THREE.Mesh(coveGeo, darkTrimMat);
      cove.position.set(0, 0.62, -0.35);

      this.chassisGroup.add(windshield, topFrame, aL, aR, hoopL, hoopR, humpL, humpR, cove);
    } else if (model === 'infernus') {
      // COUNTACH / TESTAROSSA WEDGE SUPERCAR:
      // Transparent raked cockpit greenhouse + Testarossa triple side strakes + louvered engine deck + Countach rear wing!
      const roofPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.06, 0.92)), paintMat);
      roofPanel.position.set(0, 1.29, -0.14);
      roofPanel.castShadow = true;

      const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.62, 0.045)), glassMat);
      windshield.position.set(0, 1.09, 0.58);
      windshield.rotation.x = -0.98;

      const sideWinGeo = track(new THREE.BoxGeometry(0.04, 0.34, 1.06));
      const sideWinL = new THREE.Mesh(sideWinGeo, glassMat);
      sideWinL.position.set(-0.77, 1.09, -0.05);
      sideWinL.rotation.z = -0.26;
      const sideWinR = new THREE.Mesh(sideWinGeo, glassMat);
      sideWinR.position.set(0.77, 1.09, -0.05);
      sideWinR.rotation.z = 0.26;

      // Painted sleek A-pillars & wide supercar C-pillar buttresses
      const aPillarGeo = track(new THREE.BoxGeometry(0.065, 0.64, 0.065));
      const aL = new THREE.Mesh(aPillarGeo, paintMat);
      aL.position.set(-0.76, 1.09, 0.56);
      aL.rotation.set(-0.98, 0, -0.16);
      const aR = new THREE.Mesh(aPillarGeo, paintMat);
      aR.position.set(0.76, 1.09, 0.56);
      aR.rotation.set(-0.98, 0, 0.16);

      const buttressGeo = track(new THREE.BoxGeometry(0.16, 0.24, 0.96));
      const butL = new THREE.Mesh(buttressGeo, paintMat);
      butL.position.set(-0.74, 1.08, -0.98);
      butL.rotation.x = -0.34;
      const butR = new THREE.Mesh(buttressGeo, paintMat);
      butR.position.set(0.74, 1.08, -0.98);
      butR.rotation.x = -0.34;

      // Louvered dark mid-engine deck cover
      for (let i = 0; i < 5; i++) {
        const louver = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.032, 0.14)), darkTrimMat);
        louver.position.set(0, 1.19 - i * 0.058, -0.78 - i * 0.22);
        louver.rotation.x = -0.26;
        this.chassisGroup.add(louver);
      }

      // Iconic Ferrari Testarossa Triple Side Strakes (dark scoop cavity + 3 painted horizontal aero blades per side)
      const scoopBackGeo = track(new THREE.BoxGeometry(0.06, 0.3, 1.12));
      const scoopL = new THREE.Mesh(scoopBackGeo, wheelWellMat);
      scoopL.position.set(-0.99, 0.64, -0.34);
      const scoopR = new THREE.Mesh(scoopBackGeo, wheelWellMat);
      scoopR.position.set(0.99, 0.64, -0.34);
      this.chassisGroup.add(scoopL, scoopR);

      for (let i = 0; i < 3; i++) {
        const strake = new THREE.Mesh(track(new THREE.BoxGeometry(2.08, 0.036, 1.14)), paintMat);
        strake.position.set(0, 0.54 + i * 0.095, -0.34);
        this.chassisGroup.add(strake);
      }

      // Iconic Tall Countach Rear Wing Spoiler
      const wingBlade = new THREE.Mesh(track(new THREE.BoxGeometry(2.14, 0.075, 0.44)), paintMat);
      wingBlade.position.set(0, 1.32, -1.98);
      wingBlade.rotation.x = -0.06;
      wingBlade.castShadow = true;

      const endPlateGeo = track(new THREE.BoxGeometry(0.06, 0.28, 0.48));
      const epL = new THREE.Mesh(endPlateGeo, paintMat);
      epL.position.set(-1.07, 1.28, -1.98);
      const epR = new THREE.Mesh(endPlateGeo, paintMat);
      epR.position.set(1.07, 1.28, -1.98);

      const strutGeo = track(new THREE.BoxGeometry(0.08, 0.4, 0.22));
      const stL = new THREE.Mesh(strutGeo, darkTrimMat);
      stL.position.set(-0.62, 1.1, -1.98);
      const stR = new THREE.Mesh(strutGeo, darkTrimMat);
      stR.position.set(0.62, 1.1, -1.98);

      this.chassisGroup.add(
        roofPanel,
        windshield,
        sideWinL,
        sideWinR,
        aL,
        aR,
        butL,
        butR,
        wingBlade,
        epL,
        epR,
        stL,
        stR
      );
    } else {
      // STINGER TURBO — 1986 MUSCLE FASTBACK GT COUPE:
      // Racing hood scoop + twin white racing stripes + fastback roofline + slatted rear window louvers + ducktail spoiler!
      const roofPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.54, 0.07, 1.02)), paintMat);
      roofPanel.position.set(0, 1.35, -0.14);
      roofPanel.castShadow = true;

      const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.58, 0.56, 0.045)), glassMat);
      windshield.position.set(0, 1.14, 0.62);
      windshield.rotation.x = -0.84;

      const sideWinGeo = track(new THREE.BoxGeometry(0.04, 0.36, 1.18));
      const sideWinL = new THREE.Mesh(sideWinGeo, glassMat);
      sideWinL.position.set(-0.79, 1.13, -0.06);
      sideWinL.rotation.z = -0.22;
      const sideWinR = new THREE.Mesh(sideWinGeo, glassMat);
      sideWinR.position.set(0.79, 1.13, -0.06);
      sideWinR.rotation.z = 0.22;

      const aPillarGeo = track(new THREE.BoxGeometry(0.065, 0.58, 0.065));
      const aL = new THREE.Mesh(aPillarGeo, paintMat);
      aL.position.set(-0.78, 1.14, 0.61);
      aL.rotation.set(-0.84, 0, -0.14);
      const aR = new THREE.Mesh(aPillarGeo, paintMat);
      aR.position.set(0.78, 1.14, 0.61);
      aR.rotation.set(-0.84, 0, 0.14);

      const cPillarGeo = track(new THREE.BoxGeometry(0.14, 0.28, 0.98));
      const cL = new THREE.Mesh(cPillarGeo, paintMat);
      cL.position.set(-0.75, 1.12, -1.04);
      cL.rotation.x = -0.38;
      const cR = new THREE.Mesh(cPillarGeo, paintMat);
      cR.position.set(0.75, 1.12, -1.04);
      cR.rotation.x = -0.38;

      // Aggressive 80s Racing Hood Scoop + dark air intake mouth
      const scoopBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.11, 0.78)), paintMat);
      scoopBody.position.set(0, 0.94, 1.24);
      scoopBody.rotation.x = 0.08;
      const scoopMouth = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.075, 0.06)), wheelWellMat);
      scoopMouth.position.set(0, 0.92, 1.63);

      // Twin White Racing Stripes down hood & roof
      const stripeMat = track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 }));
      const hoodStripeGeo = track(new THREE.BoxGeometry(0.17, 0.015, 1.12));
      const hsL = new THREE.Mesh(hoodStripeGeo, stripeMat);
      hsL.position.set(-0.24, 0.9, 1.48);
      hsL.rotation.x = 0.11;
      const hsR = new THREE.Mesh(hoodStripeGeo, stripeMat);
      hsR.position.set(0.24, 0.9, 1.48);
      hsR.rotation.x = 0.11;
      const roofStripeGeo = track(new THREE.BoxGeometry(0.17, 0.012, 1.0));
      const rsL = new THREE.Mesh(roofStripeGeo, stripeMat);
      rsL.position.set(-0.24, 1.39, -0.14);
      const rsR = new THREE.Mesh(roofStripeGeo, stripeMat);
      rsR.position.set(0.24, 1.39, -0.14);

      // Iconic 1980s Fastback Black Slatted Rear Window Louvers
      for (let i = 0; i < 6; i++) {
        const slat = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.032, 0.15)), darkTrimMat);
        slat.position.set(0, 1.29 - i * 0.062, -0.74 - i * 0.18);
        slat.rotation.x = -0.32;
        this.chassisGroup.add(slat);
      }

      // Ducktail Rear Lip Spoiler
      const ducktail = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.14, 0.22)), paintMat);
      ducktail.position.set(0, 0.98, -2.08);
      ducktail.rotation.x = 0.32;

      this.chassisGroup.add(
        roofPanel,
        windshield,
        sideWinL,
        sideWinR,
        aL,
        aR,
        cL,
        cR,
        scoopBody,
        scoopMouth,
        hsL,
        hsR,
        rsL,
        rsR,
        ducktail
      );
    }

    // === 6. TAIL-LIGHT CLUSTER, GLOWING 'VICE 86' LICENSE PLATE & QUAD CHROME EXHAUSTS ===
    const tailHousing = new THREE.Mesh(track(new THREE.BoxGeometry(1.92, 0.24, 0.08)), darkTrimMat);
    tailHousing.position.set(0, 0.72, -2.22);
    const tailBarL = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.14, 0.09)), this.taillightMat);
    tailBarL.position.set(-0.56, 0.72, -2.24);
    const tailBarR = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.14, 0.09)), this.taillightMat);
    tailBarR.position.set(0.56, 0.72, -2.24);
    const tailCenterGlow = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.06, 0.085)), this.taillightMat);
    tailCenterGlow.position.set(0, 0.77, -2.235);
    this.chassisGroup.add(tailHousing, tailBarL, tailBarR, tailCenterGlow);

    // Glowing 1986 Florida "VICE 86" Rear License Plate
    const plateTex = track(createLicensePlateTexture('VICE 86'));
    const plateMat = track(
      new THREE.MeshStandardMaterial({
        map: plateTex,
        emissive: '#ffffff',
        emissiveMap: plateTex,
        emissiveIntensity: 0.45,
        roughness: 0.28,
        metalness: 0.2,
      })
    );
    const plateMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.46, 0.23)), plateMat);
    plateMesh.rotation.y = Math.PI; // Faces rear (-Z)
    plateMesh.position.set(0, 0.56, -2.265);
    this.chassisGroup.add(plateMesh);

    // Quad Chrome Exhaust Tips (2 pairs left & right)
    const pipeGeo = track(new THREE.CylinderGeometry(0.052, 0.052, 0.26, 10));
    pipeGeo.rotateX(Math.PI / 2);
    const pipeInnerGeo = track(new THREE.CylinderGeometry(0.038, 0.038, 0.27, 8));
    pipeInnerGeo.rotateX(Math.PI / 2);
    for (const px of [-0.66, -0.52, 0.52, 0.66]) {
      const pipe = new THREE.Mesh(pipeGeo, chromeMat);
      pipe.position.set(px, 0.36, -2.28);
      const inner = new THREE.Mesh(pipeInnerGeo, wheelWellMat);
      inner.position.set(px, 0.36, -2.285);
      this.chassisGroup.add(pipe, inner);
    }

    // Twin Multi-Layered Glowing Nitro Plasma Flames
    const outerFlameGeo = track(new THREE.ConeGeometry(0.16, 1.08, 10));
    outerFlameGeo.rotateX(-Math.PI / 2);
    const innerFlameGeo = track(new THREE.ConeGeometry(0.085, 0.66, 8));
    innerFlameGeo.rotateX(-Math.PI / 2);
    const outerFlameMat = track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const innerFlameMat = track(
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.nitroFlames = new THREE.Group();
    for (const fx of [-0.59, 0.59]) {
      const outer = new THREE.Mesh(outerFlameGeo, outerFlameMat);
      outer.position.set(fx, 0.36, -2.88);
      const inner = new THREE.Mesh(innerFlameGeo, innerFlameMat);
      inner.position.set(fx, 0.36, -2.68);
      this.nitroFlames.add(outer, inner);
    }
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    // === 7. GROUND HEADLIGHT GLOW CONES & SOFT RADIAL NEON UNDERGLOW ===
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fff6cc',
        map: getHeadlightBeamTexture(),
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beamGeo = track(new THREE.PlaneGeometry(2.1, 6.2));
    this.headlightBeams = new THREE.Group();
    const bL = new THREE.Mesh(beamGeo, beamMat);
    bL.rotation.x = -Math.PI / 2;
    bL.position.set(-0.68, 0.06, 5.25);
    const bR = bL.clone();
    bR.position.x = 0.68;
    this.headlightBeams.add(bL, bR);
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);

    const glowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.55, 4.85)), this.underglowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.055;
    this.group.add(glowPlane);

    // === 8. DEEP-DISH 5-SPOKE CHROME ALLOY WHEELS WITH VISIBLE RED BRAKE CALIPERS ===
    const tireGeo = track(new THREE.CylinderGeometry(0.365, 0.365, 0.31, 20));
    tireGeo.rotateZ(Math.PI / 2);
    const barrelGeo = track(new THREE.CylinderGeometry(0.255, 0.255, 0.29, 16));
    barrelGeo.rotateZ(Math.PI / 2);
    const lipGeo = track(new THREE.TorusGeometry(0.245, 0.028, 8, 20));
    lipGeo.rotateY(Math.PI / 2);
    const spokeGeo = track(new THREE.BoxGeometry(0.036, 0.21, 0.048));
    const hubGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 12));
    hubGeo.rotateZ(Math.PI / 2);
    const rotorGeo = track(new THREE.CylinderGeometry(0.185, 0.185, 0.035, 16));
    rotorGeo.rotateZ(Math.PI / 2);
    const caliperGeo = track(new THREE.BoxGeometry(0.075, 0.135, 0.085));
    const tireMat = track(new THREE.MeshStandardMaterial({ color: '#111118', roughness: 0.86 }));

    const wheelPositions = [
      { x: -0.99, y: 0.365, z: 1.38, front: true, side: -1 },
      { x: 0.99, y: 0.365, z: 1.38, front: true, side: 1 },
      { x: -1.01, y: 0.365, z: -1.34, front: false, side: -1 },
      { x: 1.01, y: 0.365, z: -1.34, front: false, side: 1 },
    ];

    for (const wp of wheelPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(wp.x, wp.y, wp.z);

      // Non-spinning brake disc & red brake caliper visible behind the 5 chrome spokes!
      const rotor = new THREE.Mesh(rotorGeo, rotorMat);
      rotor.position.x = wp.side * 0.02;
      const caliper = new THREE.Mesh(caliperGeo, caliperMat);
      caliper.position.set(wp.side * 0.04, 0.07, wp.front ? -0.11 : 0.11);
      pivot.add(rotor, caliper);

      // Spinning wheel & deep-dish 5-spoke chrome alloy rim
      const wheelGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const barrel = new THREE.Mesh(barrelGeo, darkTrimMat);
      const outerLip = new THREE.Mesh(lipGeo, chromeMat);
      outerLip.position.x = wp.side * 0.138;
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      hub.position.x = wp.side * 0.105;

      wheelGroup.add(tire, barrel, outerLip, hub);

      // 5 true radial chrome spokes spaced every 72 degrees
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        const angle = (sIdx * Math.PI * 2) / 5;
        const spoke = new THREE.Mesh(spokeGeo, chromeMat);
        spoke.position.set(wp.side * 0.11, Math.cos(angle) * 0.12, Math.sin(angle) * 0.12);
        spoke.rotation.x = angle;
        wheelGroup.add(spoke);
      }

      pivot.add(wheelGroup);
      this.group.add(pivot);

      this.wheelMeshes.push(wheelGroup);
      if (wp.front) this.frontWheelPivots.push(pivot);
    }

    // === 9. SEATED 1986 DRIVER SILHOUETTE (Visible when occupied) ===
    this.seatedDriver = new THREE.Group();
    const driverShoulders = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.11, 0.24, 6, 8)),
      track(new THREE.MeshStandardMaterial({ color: '#f4f4f8', roughness: 0.55 }))
    );
    driverShoulders.rotation.z = Math.PI / 2;
    driverShoulders.position.set(-0.44, 0.98, -0.2);

    const driverHead = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.135, 10, 10)),
      track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.58 }))
    );
    driverHead.scale.set(0.92, 1.05, 0.98);
    driverHead.position.set(-0.44, 1.18, -0.18);

    const driverHair = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.142, 10, 8)),
      track(new THREE.MeshStandardMaterial({ color: '#1f1612', roughness: 0.65 }))
    );
    driverHair.scale.set(0.95, 0.72, 1.05);
    driverHair.position.set(-0.44, 1.25, -0.2);

    const driverShades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.21, 0.052, 0.04)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.94, roughness: 0.08 }))
    );
    driverShades.position.set(-0.44, 1.19, -0.055);

    this.seatedDriver.add(driverShoulders, driverHead, driverHair, driverShades);
    this.seatedDriver.visible = false;
    this.chassisGroup.add(this.seatedDriver);
  }

  setColors(color, neon) {
    if (color && this.color !== color) {
      this.color = color;
      this.paintMat.color.set(color);
    }
    if (neon && this.neon !== neon) {
      this.neon = neon;
      this.underglowMat.color.set(neon);
    }
  }

  updateVisuals({ speed = 0, steer = 0, drifting = false, nitro = false, occupied = false, dt = 0.016 }) {
    this.wheelSpin += (speed * dt) / 0.365;
    for (const w of this.wheelMeshes) {
      w.rotation.x = this.wheelSpin;
    }
    for (const p of this.frontWheelPivots) {
      p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steer * 0.45, Math.min(1, dt * 14));
    }

    // Smooth 1986 pop-up headlights open when occupied, close flush when parked
    const targetPopup = occupied ? -0.36 : 0.0;
    for (const pu of this.popupPivots) {
      pu.rotation.x = THREE.MathUtils.lerp(pu.rotation.x, targetPopup, Math.min(1, dt * 9));
    }

    // Dynamic body roll & acceleration squat
    const targetRoll = THREE.MathUtils.clamp(-steer * (speed / 30) * 0.068, -0.085, 0.085);
    this.chassisGroup.rotation.z = THREE.MathUtils.lerp(
      this.chassisGroup.rotation.z,
      targetRoll,
      Math.min(1, dt * 10)
    );
    const targetPitch = nitro && occupied ? -0.025 : drifting ? 0.018 : 0;
    this.chassisGroup.rotation.x = THREE.MathUtils.lerp(
      this.chassisGroup.rotation.x,
      targetPitch,
      Math.min(1, dt * 8)
    );

    this.headlightMat.emissiveIntensity = occupied ? 2.5 : 0.65;
    this.taillightMat.emissiveIntensity = drifting ? 3.8 : occupied ? 1.9 : 0.8;
    this.underglowMat.opacity = occupied ? 0.72 : 0.35;
    this.headlightBeams.visible = occupied;
    this.seatedDriver.visible = occupied;
    this.nitroFlames.visible = nitro && occupied;
    if (this.nitroFlames.visible) {
      const flicker = 0.8 + Math.random() * 0.55;
      this.nitroFlames.scale.set(0.92 + Math.random() * 0.16, 0.92 + Math.random() * 0.16, flicker);
    }
  }

  dispose() {
    for (const d of this.disposables) {
      d.dispose?.();
    }
  }
}
