import * as THREE from 'three';
import { assetLoader } from './AssetLoader';

// Sculpted 1980s Retro Sports Cars using beveled ExtrudeGeometry side profiles,
// glossy clearcoat automotive paint reflecting the sunset sky, 5-spoke alloy wheels,
// chrome mirrors, interior cockpit, neon underglow & twin Nitro exhaust flames (+Z is forward).

let sharedUnderglowTex = null;
function getSoftUnderglowTexture() {
  if (sharedUnderglowTex) return sharedUnderglowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 128, 12, 64, 128, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.scale(1, 2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();
  sharedUnderglowTex = new THREE.CanvasTexture(c);
  return sharedUnderglowTex;
}

function createSculptedChassisGeo(model) {
  // Side profile in 2D: X = car length (-2.2 rear .. +2.2 front), Y = height (0.3 .. 1.38)
  const s = new THREE.Shape();
  if (model === 'infernus') {
    // Iconic 1980s Lamborghini Countach / Wedge Supercar silhouette
    s.moveTo(-2.22, 0.36);
    s.lineTo(2.24, 0.34);   // Low front splitter
    s.lineTo(2.18, 0.62);   // Wedge nose tip
    s.lineTo(1.12, 0.88);   // Long sharp wedge hood
    s.lineTo(0.45, 1.24);   // Steep raked windshield
    s.lineTo(-0.58, 1.24);  // Low coupe roofline
    s.lineTo(-1.72, 0.96);  // Louvered rear engine deck
    s.lineTo(-2.18, 0.88);  // Rear tail
    s.lineTo(-2.22, 0.36);
  } else if (model === 'cheetah') {
    // Sleek 1980s Miami Open-Top Spider Convertible
    s.moveTo(-2.16, 0.36);
    s.lineTo(2.18, 0.36);
    s.lineTo(2.12, 0.72);
    s.lineTo(0.92, 0.86);   // Curved hood
    s.lineTo(0.75, 0.9);
    s.lineTo(-0.92, 0.88);  // Open cockpit beltline
    s.lineTo(-1.12, 0.96);  // Rear tonneau deck
    s.lineTo(-2.12, 0.86);
    s.lineTo(-2.16, 0.36);
  } else {
    // Stinger Turbo — 80s Muscle Fastback GT Coupe
    s.moveTo(-2.2, 0.36);
    s.lineTo(2.22, 0.36);
    s.lineTo(2.18, 0.76);
    s.lineTo(1.05, 0.9);
    s.lineTo(0.42, 1.32);   // Windshield
    s.lineTo(-0.62, 1.32);  // Roof
    s.lineTo(-1.68, 0.94);  // Fastback rear slope
    s.lineTo(-2.18, 0.88);
    s.lineTo(-2.2, 0.36);
  }

  const width = 1.92;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  // Center along Z then rotate so local +Z is car front, X is width
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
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
    this.fallbackGroup = new THREE.Group();
    this.chassisGroup.add(this.fallbackGroup);
    this.group.add(this.chassisGroup);

    this.wheelMeshes = [];
    this.frontWheelPivots = [];
    this.wheelSpin = 0;

    const track = (d) => {
      this.disposables.push(d);
      return d;
    };

    // Glossy Automotive Clearcoat Paint (reflects Sunset envMap!)
    const paintMat = track(
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.16,
        metalness: 0.55,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
      })
    );
    this.paintMat = paintMat;

    const darkTrimMat = track(
      new THREE.MeshStandardMaterial({ color: '#110e1c', roughness: 0.55, metalness: 0.3 })
    );
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0e172a',
        roughness: 0.06,
        metalness: 0.92,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.86,
      })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.12, metalness: 0.96 })
    );
    const leatherMat = track(
      new THREE.MeshStandardMaterial({ color: '#c88c60', roughness: 0.72 })
    );

    this.headlightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#fff8d6',
        emissive: '#fff1a8',
        emissiveIntensity: 1.0,
      })
    );
    this.taillightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff1f4b',
        emissive: '#ff1f4b',
        emissiveIntensity: 1.1,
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

    // 1. Sculpted Aerodynamic Chassis (fallback while Ferrari GLB loads)
    const chassis = new THREE.Mesh(track(createSculptedChassisGeo(model)), paintMat);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.fallbackGroup.add(chassis);

    const skirtGeo = track(new THREE.BoxGeometry(2.1, 0.14, 2.2));
    const skirt = new THREE.Mesh(skirtGeo, darkTrimMat);
    skirt.position.set(0, 0.34, 0);
    const frontLip = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.12, 0.24)), darkTrimMat);
    frontLip.position.set(0, 0.34, 2.24);
    const rearDiffuser = new THREE.Mesh(track(new THREE.BoxGeometry(2.02, 0.18, 0.24)), darkTrimMat);
    rearDiffuser.position.set(0, 0.38, -2.22);
    this.fallbackGroup.add(skirt, frontLip, rearDiffuser);

    const mirrorGeo = track(new THREE.BoxGeometry(0.18, 0.1, 0.16));
    const mirL = new THREE.Mesh(mirrorGeo, paintMat);
    mirL.position.set(-1.1, 0.95, 0.65);
    const mirR = new THREE.Mesh(mirrorGeo, paintMat);
    mirR.position.set(1.1, 0.95, 0.65);
    this.fallbackGroup.add(mirL, mirR);

    // Model-Specific Glass & Aero Details
    if (model === 'cheetah') {
      // Open-Top Miami Convertible interior + tan leather bucket seats + raked windshield + chrome rollbar
      const cockpitFloor = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.16, 1.58)), darkTrimMat);
      cockpitFloor.position.set(0, 0.88, -0.08);
      const seatGeo = track(new THREE.BoxGeometry(0.56, 0.48, 0.46));
      const seatL = new THREE.Mesh(seatGeo, leatherMat);
      seatL.position.set(-0.44, 1.04, -0.35);
      seatL.rotation.x = -0.18;
      const seatR = new THREE.Mesh(seatGeo, leatherMat);
      seatR.position.set(0.44, 1.04, -0.35);
      seatR.rotation.x = -0.18;

      const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.5, 0.06)), glassMat);
      windshield.position.set(0, 1.08, 0.68);
      windshield.rotation.x = -0.58;
      const frameTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 0.06, 0.08)), chromeMat);
      frameTop.position.set(0, 1.29, 0.54);

      const rollbar = new THREE.Mesh(track(new THREE.TorusGeometry(0.76, 0.045, 8, 18, Math.PI)), chromeMat);
      rollbar.position.set(0, 0.94, -0.82);

      this.fallbackGroup.add(cockpitFloor, seatL, seatR, windshield, frameTop, rollbar);
    } else if (model === 'infernus') {
      // Raked supercar windshield + side glass + Countach wing + Ferrari Testarossa side strakes
      const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.52, 0.07)), glassMat);
      windshield.position.set(0, 1.07, 0.82);
      windshield.rotation.x = -1.02;
      const sideGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.28, 1.15)), glassMat);
      sideGlass.position.set(0, 1.08, -0.06);

      // Iconic Rear Wing Spoiler
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(2.12, 0.08, 0.44)), paintMat);
      wing.position.set(0, 1.28, -2.02);
      wing.castShadow = true;
      const endPlateGeo = track(new THREE.BoxGeometry(0.06, 0.24, 0.48));
      const epL = new THREE.Mesh(endPlateGeo, paintMat);
      epL.position.set(-1.06, 1.24, -2.02);
      const epR = new THREE.Mesh(endPlateGeo, paintMat);
      epR.position.set(1.06, 1.24, -2.02);
      const strutGeo = track(new THREE.BoxGeometry(0.08, 0.36, 0.22));
      const stL = new THREE.Mesh(strutGeo, darkTrimMat);
      stL.position.set(-0.68, 1.08, -2.02);
      const stR = new THREE.Mesh(strutGeo, darkTrimMat);
      stR.position.set(0.68, 1.08, -2.02);

      for (let i = 0; i < 3; i++) {
        const slat = new THREE.Mesh(track(new THREE.BoxGeometry(2.08, 0.04, 1.08)), darkTrimMat);
        slat.position.set(0, 0.56 + i * 0.09, -0.45);
        this.fallbackGroup.add(slat);
      }

      this.fallbackGroup.add(windshield, sideGlass, wing, epL, epR, stL, stR);
    } else {
      // Stinger Turbo — Fastback windshield + twin white hood stripes + rear louvers
      const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 0.52, 0.07)), glassMat);
      windshield.position.set(0, 1.12, 0.76);
      windshield.rotation.x = -0.92;
      const sideGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.32, 1.25)), glassMat);
      sideGlass.position.set(0, 1.14, -0.1);

      const stripeMat = track(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      const stripeGeo = track(new THREE.BoxGeometry(0.18, 0.025, 1.18));
      const sL = new THREE.Mesh(stripeGeo, stripeMat);
      sL.position.set(-0.22, 0.88, 1.54);
      sL.rotation.x = 0.12;
      const sR = new THREE.Mesh(stripeGeo, stripeMat);
      sR.position.set(0.22, 0.88, 1.54);
      sR.rotation.x = 0.12;

      const lip = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.13, 0.24)), darkTrimMat);
      lip.position.set(0, 0.96, -2.08);
      this.fallbackGroup.add(windshield, sideGlass, sL, sR, lip);
    }

    const grille = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.16, 0.06)), darkTrimMat);
    grille.position.set(0, 0.5, 2.24);
    const headGeo = track(new THREE.BoxGeometry(0.46, 0.13, 0.08));
    const headL = new THREE.Mesh(headGeo, this.headlightMat);
    headL.position.set(-0.68, 0.58, 2.22);
    const headR = new THREE.Mesh(headGeo, this.headlightMat);
    headR.position.set(0.68, 0.58, 2.22);
    this.fallbackGroup.add(grille, headL, headR);

    // Ground Headlight Glow Cones on Asphalt (visible when occupied!)
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: '#fff4c2',
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beamGeo = track(new THREE.PlaneGeometry(1.8, 5.5));
    this.headlightBeams = new THREE.Group();
    const bL = new THREE.Mesh(beamGeo, beamMat);
    bL.rotation.x = -Math.PI / 2;
    bL.position.set(-0.7, 0.07, 4.9);
    const bR = bL.clone();
    bR.position.x = 0.7;
    this.headlightBeams.add(bL, bR);
    this.headlightBeams.visible = false;
    this.group.add(this.headlightBeams);

    const tailFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.92, 0.22, 0.07)), darkTrimMat);
    tailFrame.position.set(0, 0.72, -2.23);
    const tailBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.84, 0.14, 0.08)), this.taillightMat);
    tailBar.position.set(0, 0.72, -2.25);
    this.fallbackGroup.add(tailFrame, tailBar);

    const pipeGeo = track(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 10));
    pipeGeo.rotateX(Math.PI / 2);
    const pipeL = new THREE.Mesh(pipeGeo, chromeMat);
    pipeL.position.set(-0.56, 0.36, -2.28);
    const pipeR = new THREE.Mesh(pipeGeo, chromeMat);
    pipeR.position.set(0.56, 0.36, -2.28);
    this.fallbackGroup.add(pipeL, pipeR);

    const flameGeo = track(new THREE.ConeGeometry(0.14, 0.98, 8));
    flameGeo.rotateX(-Math.PI / 2);
    const flameMat = track(
      new THREE.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0.9 })
    );
    this.nitroFlames = new THREE.Group();
    const flameL = new THREE.Mesh(flameGeo, flameMat);
    flameL.position.set(-0.56, 0.36, -2.84);
    const flameR = new THREE.Mesh(flameGeo, flameMat);
    flameR.position.set(0.56, 0.36, -2.84);
    this.nitroFlames.add(flameL, flameR);
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    // Neon Underglow Plane
    const glowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.4, 4.65)), this.underglowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.06;
    this.group.add(glowPlane);

    // 4 Detailed 5-Spoke Alloy Wheels with Deep Dish Rims & Red Brake Calipers
    const tireGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 18));
    tireGeo.rotateZ(Math.PI / 2);
    const rimOuterGeo = track(new THREE.CylinderGeometry(0.25, 0.25, 0.31, 14));
    rimOuterGeo.rotateZ(Math.PI / 2);
    const spokeGeo = track(new THREE.BoxGeometry(0.32, 0.42, 0.06));
    const tireMat = track(new THREE.MeshStandardMaterial({ color: '#111118', roughness: 0.85 }));

    const wheelPositions = [
      { x: -1.03, y: 0.38, z: 1.4, front: true },
      { x: 1.03, y: 0.38, z: 1.4, front: true },
      { x: -1.03, y: 0.38, z: -1.36, front: false },
      { x: 1.03, y: 0.38, z: -1.36, front: false },
    ];

    for (const wp of wheelPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(wp.x, wp.y, wp.z);
      const wheelGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimOuterGeo, darkTrimMat);
      const spoke1 = new THREE.Mesh(spokeGeo, chromeMat);
      const spoke2 = new THREE.Mesh(spokeGeo, chromeMat);
      spoke2.rotation.x = Math.PI / 3;
      const spoke3 = new THREE.Mesh(spokeGeo, chromeMat);
      spoke3.rotation.x = -Math.PI / 3;
      wheelGroup.add(tire, rim, spoke1, spoke2, spoke3);
      pivot.add(wheelGroup);
      this.group.add(pivot);

      this.wheelMeshes.push(wheelGroup);
      if (wp.front) this.frontWheelPivots.push(pivot);
    }

    // Seated Driver Silhouette
    this.seatedDriver = new THREE.Group();
    const driverHead = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.15, 10, 10)),
      track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.6 }))
    );
    driverHead.position.set(-0.42, 1.15, -0.15);
    const driverShades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.06, 0.05)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.92, roughness: 0.08 }))
    );
    driverShades.position.set(-0.42, 1.17, -0.01);
    this.seatedDriver.add(driverHead, driverShades);
    this.seatedDriver.visible = false;
    this.chassisGroup.add(this.seatedDriver);

    // Upgrade seamlessly to real detailed Ferrari 458 (.glb) sports car!
    this.glbCar = null;
    this.glbBodyMat = null;
    this.glbWheels = [];
    this.glbDisposables = [];
    this._disposed = false;

    assetLoader
      .createSupercar(color)
      .then(({ root, bodyMat, wheels, disposables }) => {
        if (this._disposed) {
          for (const d of disposables) d.dispose?.();
          return;
        }
        this.glbCar = root;
        this.glbBodyMat = bodyMat;
        this.glbWheels = wheels;
        this.glbDisposables = disposables;
        // Hide 100% of procedural fallback hull & wheels so only the real Ferrari 458 GLB + neon effects show!
        this.fallbackGroup.visible = false;
        for (const w of this.wheelMeshes) w.parent.visible = false;
        this.chassisGroup.add(root);
      })
      .catch(() => {
        // Keep ExtrudeGeometry fallback seamlessly
      });
  }

  setColors(color, neon) {
    if (color && this.color !== color) {
      this.color = color;
      this.paintMat.color.set(color);
      if (this.glbBodyMat) this.glbBodyMat.color.set(color);
    }
    if (neon && this.neon !== neon) {
      this.neon = neon;
      this.underglowMat.color.set(neon);
    }
  }

  updateVisuals({ speed = 0, steer = 0, drifting = false, nitro = false, occupied = false, dt = 0.016 }) {
    this.wheelSpin += (speed * dt) / 0.38;
    for (const w of this.wheelMeshes) {
      w.rotation.x = this.wheelSpin;
    }
    for (const gw of this.glbWheels) {
      gw.rotation.x = -this.wheelSpin;
    }
    for (const p of this.frontWheelPivots) {
      p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steer * 0.45, Math.min(1, dt * 14));
    }

    const targetRoll = THREE.MathUtils.clamp(-steer * (speed / 30) * 0.065, -0.08, 0.08);
    this.chassisGroup.rotation.z = THREE.MathUtils.lerp(
      this.chassisGroup.rotation.z,
      targetRoll,
      Math.min(1, dt * 10)
    );

    this.headlightMat.emissiveIntensity = occupied ? 2.4 : 0.7;
    this.taillightMat.emissiveIntensity = drifting ? 3.5 : occupied ? 1.8 : 0.8;
    this.underglowMat.opacity = occupied ? 0.68 : 0.34;
    this.headlightBeams.visible = occupied;
    this.seatedDriver.visible = occupied;
    this.nitroFlames.visible = nitro && occupied;
    if (this.nitroFlames.visible) {
      this.nitroFlames.scale.set(1, 1, 0.82 + Math.random() * 0.48);
    }
  }

  dispose() {
    this._disposed = true;
    for (const d of this.glbDisposables) d.dispose?.();
    for (const d of this.disposables) {
      d.dispose?.();
    }
  }
}
