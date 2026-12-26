import * as THREE from 'three';

// Procedural 1980s Retro Sports Cars & Convertibles (+Z is forward)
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
    this.wheelSpin = 0;

    const track = (d) => {
      this.disposables.push(d);
      return d;
    };

    const paintMat = track(
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.24,
        metalness: 0.45,
      })
    );
    this.paintMat = paintMat;
    const darkTrimMat = track(
      new THREE.MeshStandardMaterial({ color: '#141122', roughness: 0.65, metalness: 0.2 })
    );
    const glassMat = track(
      new THREE.MeshStandardMaterial({
        color: '#1b264f',
        roughness: 0.12,
        metalness: 0.85,
        transparent: true,
        opacity: 0.82,
      })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.18, metalness: 0.9 })
    );
    const leatherMat = track(
      new THREE.MeshStandardMaterial({ color: '#c49068', roughness: 0.78 })
    );

    this.headlightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#fff8d6',
        emissive: '#fff1a8',
        emissiveIntensity: 0.9,
      })
    );
    this.taillightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff1f4b',
        emissive: '#ff1f4b',
        emissiveIntensity: 1.0,
      })
    );
    this.underglowMat = track(
      new THREE.MeshBasicMaterial({
        color: neon,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    // Lower body chassis (shared footprint ~2.05m wide x 4.4m long)
    const baseBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.56, 4.35)), paintMat);
    baseBody.position.y = 0.62;
    baseBody.castShadow = true;
    baseBody.receiveShadow = true;
    this.chassisGroup.add(baseBody);

    // Sloped front hood (+Z)
    const hood = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.22, 1.55)), paintMat);
    hood.position.set(0, 0.86, 1.25);
    hood.rotation.x = 0.12;
    hood.castShadow = true;
    this.chassisGroup.add(hood);

    // Front & rear dark bumpers
    const frontBumper = new THREE.Mesh(track(new THREE.BoxGeometry(2.08, 0.22, 0.25)), darkTrimMat);
    frontBumper.position.set(0, 0.42, 2.18);
    const rearBumper = new THREE.Mesh(track(new THREE.BoxGeometry(2.08, 0.24, 0.25)), darkTrimMat);
    rearBumper.position.set(0, 0.44, -2.18);
    this.chassisGroup.add(frontBumper, rearBumper);

    // Model-specific upper silhouette
    if (model === 'cheetah') {
      // 1980s Open-Top Miami Convertible
      const cabinRecess = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.22, 1.6)), darkTrimMat);
      cabinRecess.position.set(0, 0.88, -0.05);
      this.chassisGroup.add(cabinRecess);

      const seatGeo = track(new THREE.BoxGeometry(0.56, 0.52, 0.52));
      const seatL = new THREE.Mesh(seatGeo, leatherMat);
      seatL.position.set(-0.44, 1.02, -0.25);
      const seatR = new THREE.Mesh(seatGeo, leatherMat);
      seatR.position.set(0.44, 1.02, -0.25);
      this.chassisGroup.add(seatL, seatR);

      // Raked windshield + chrome frame
      const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.48, 0.08)), glassMat);
      windshield.position.set(0, 1.12, 0.66);
      windshield.rotation.x = -0.52;
      this.chassisGroup.add(windshield);

      const rollbar = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.12, 0.12)), chromeMat);
      rollbar.position.set(0, 1.32, -0.78);
      this.chassisGroup.add(rollbar);
    } else if (model === 'infernus') {
      // 1980s Wedge Supercar (Countach / Testarossa silhouette)
      const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.64, 0.46, 1.72)), glassMat);
      cabin.position.set(0, 1.1, -0.05);
      cabin.castShadow = true;
      this.chassisGroup.add(cabin);

      const roofCap = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.08, 1.25)), paintMat);
      roofCap.position.set(0, 1.34, -0.1);
      this.chassisGroup.add(roofCap);

      // Iconic rear Countach-style elevated wing spoiler
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(2.08, 0.09, 0.42)), paintMat);
      wing.position.set(0, 1.28, -1.96);
      wing.castShadow = true;
      const strutGeo = track(new THREE.BoxGeometry(0.09, 0.38, 0.22));
      const strutL = new THREE.Mesh(strutGeo, darkTrimMat);
      strutL.position.set(-0.75, 1.08, -1.96);
      const strutR = new THREE.Mesh(strutGeo, darkTrimMat);
      strutR.position.set(0.75, 1.08, -1.96);
      this.chassisGroup.add(wing, strutL, strutR);

      // Side air-intake strakes
      const strakeGeo = track(new THREE.BoxGeometry(0.08, 0.24, 1.15));
      const strakeL = new THREE.Mesh(strakeGeo, darkTrimMat);
      strakeL.position.set(-1.04, 0.68, -0.35);
      const strakeR = new THREE.Mesh(strakeGeo, darkTrimMat);
      strakeR.position.set(1.04, 0.68, -0.35);
      this.chassisGroup.add(strakeL, strakeR);
    } else {
      // Stinger Turbo — 80s Muscle Fastback Coupe with racing stripes
      const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 0.54, 1.95)), paintMat);
      cabin.position.set(0, 1.16, -0.15);
      cabin.castShadow = true;
      this.chassisGroup.add(cabin);

      const glassBand = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.36, 1.56)), glassMat);
      glassBand.position.set(0, 1.16, -0.12);
      this.chassisGroup.add(glassBand);

      // Dual neon-white racing stripes
      const stripeMat = track(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      const stripeGeo = track(new THREE.BoxGeometry(0.18, 0.03, 1.45));
      const sL = new THREE.Mesh(stripeGeo, stripeMat);
      sL.position.set(-0.22, 0.99, 1.22);
      sL.rotation.x = 0.12;
      const sR = new THREE.Mesh(stripeGeo, stripeMat);
      sR.position.set(0.22, 0.99, 1.22);
      sR.rotation.x = 0.12;
      this.chassisGroup.add(sL, sR);

      // Rear ducktail lip
      const lip = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.14, 0.22)), darkTrimMat);
      lip.position.set(0, 0.96, -2.05);
      this.chassisGroup.add(lip);
    }

    // Twin Headlights (+Z)
    const headGeo = track(new THREE.BoxGeometry(0.46, 0.16, 0.08));
    const headL = new THREE.Mesh(headGeo, this.headlightMat);
    headL.position.set(-0.64, 0.68, 2.19);
    const headR = new THREE.Mesh(headGeo, this.headlightMat);
    headR.position.set(0.64, 0.68, 2.19);
    this.chassisGroup.add(headL, headR);

    // Wide 1980s Neon Taillight Bar (-Z)
    const tailBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.88, 0.18, 0.08)), this.taillightMat);
    tailBar.position.set(0, 0.72, -2.19);
    this.chassisGroup.add(tailBar);

    // Dual Chrome Exhaust Tips
    const pipeGeo = track(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 8));
    pipeGeo.rotateX(Math.PI / 2);
    const pipeL = new THREE.Mesh(pipeGeo, chromeMat);
    pipeL.position.set(-0.55, 0.34, -2.26);
    const pipeR = new THREE.Mesh(pipeGeo, chromeMat);
    pipeR.position.set(0.55, 0.34, -2.26);
    this.chassisGroup.add(pipeL, pipeR);

    // Twin Glowing Cyan-Pink Nitro Exhaust Flames (shown when holding Shift!)
    const flameGeo = track(new THREE.ConeGeometry(0.14, 0.95, 8));
    flameGeo.rotateX(-Math.PI / 2);
    const flameMat = track(
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.88,
      })
    );
    this.nitroFlames = new THREE.Group();
    const flameL = new THREE.Mesh(flameGeo, flameMat);
    flameL.position.set(-0.55, 0.34, -2.8);
    const flameR = new THREE.Mesh(flameGeo, flameMat);
    flameR.position.set(0.55, 0.34, -2.8);
    this.nitroFlames.add(flameL, flameR);
    this.nitroFlames.visible = false;
    this.chassisGroup.add(this.nitroFlames);

    // Neon Underglow Plane
    const glowPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.35, 4.55)), this.underglowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.06;
    this.group.add(glowPlane);

    // 4 Rotating Wheels with Alloy Rims
    const tireGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14));
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10));
    rimGeo.rotateZ(Math.PI / 2);
    const tireMat = track(new THREE.MeshStandardMaterial({ color: '#111118', roughness: 0.9 }));

    const wheelPositions = [
      { x: -1.04, y: 0.38, z: 1.38, front: true },
      { x: 1.04, y: 0.38, z: 1.38, front: true },
      { x: -1.04, y: 0.38, z: -1.36, front: false },
      { x: 1.04, y: 0.38, z: -1.36, front: false },
    ];

    for (const wp of wheelPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(wp.x, wp.y, wp.z);
      const wheelGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      wheelGroup.add(tire, rim);
      pivot.add(wheelGroup);
      this.group.add(pivot);

      this.wheelMeshes.push(wheelGroup);
      if (wp.front) this.frontWheelPivots.push(pivot);
    }

    // Subtle Seated Driver Silhouette shown when occupied
    this.seatedDriver = new THREE.Group();
    const driverHead = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 0.34, 0.32)),
      track(new THREE.MeshStandardMaterial({ color: '#eab68c', roughness: 0.65 }))
    );
    driverHead.position.set(-0.42, 1.32, -0.12);
    const driverShades = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.3, 0.08, 0.06)),
      track(new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.9, roughness: 0.1 }))
    );
    driverShades.position.set(-0.42, 1.35, 0.05);
    this.seatedDriver.add(driverHead, driverShades);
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
    // Rotate wheels proportionally to velocity
    this.wheelSpin += (speed * dt) / 0.38;
    for (const w of this.wheelMeshes) {
      w.rotation.x = this.wheelSpin;
    }
    for (const p of this.frontWheelPivots) {
      p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steer * 0.45, Math.min(1, dt * 14));
    }

    // Subtle arcade suspension body roll when turning at speed
    const targetRoll = THREE.MathUtils.clamp(-steer * (speed / 30) * 0.065, -0.08, 0.08);
    this.chassisGroup.rotation.z = THREE.MathUtils.lerp(
      this.chassisGroup.rotation.z,
      targetRoll,
      Math.min(1, dt * 10)
    );

    this.headlightMat.emissiveIntensity = occupied ? 2.1 : 0.6;
    this.taillightMat.emissiveIntensity = drifting ? 3.2 : occupied ? 1.6 : 0.7;
    this.underglowMat.opacity = occupied ? 0.65 : 0.34;
    this.seatedDriver.visible = occupied;
    this.nitroFlames.visible = nitro && occupied;
    if (this.nitroFlames.visible) {
      const flick = 0.85 + Math.random() * 0.45;
      this.nitroFlames.scale.set(1, 1, flick);
    }
  }

  dispose() {
    for (const d of this.disposables) {
      d.dispose?.();
    }
  }
}
