import * as THREE from 'three';
import { CharacterRig } from './CharacterMesh';
import { createLicensePlateTexture, createVcpdDoorTexture } from './ProceduralTextures';

// Soft radial additive glow texture for vivid flashing red/blue police siren halos
let sharedSirenHaloTex = null;
function getSirenHaloTexture() {
  if (sharedSirenHaloTex) return sharedSirenHaloTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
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

// Procedural tactical side decal for VCPD SWAT Armored Enforcer Van
let sharedSwatSideCanvas = null;
function createSwatSideTexture() {
  if (!sharedSwatSideCanvas) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 512, 192);

    // Tactical armor plate seams & rivets
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 492, 172);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(10, 126, 492, 12);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(10, 140, 492, 4);

    // Bold tactical lettering
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 54px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VCPD  SWAT', 256, 70);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '800 20px Inter, system-ui, sans-serif';
    ctx.fillText('SPECIAL WEAPONS & TACTICS  •  ENFORCER', 256, 164);

    sharedSwatSideCanvas = c;
  }
  const tex = new THREE.CanvasTexture(sharedSwatSideCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Sculpted 1986 Boxy Miami Police Sedan lower body ExtrudeGeometry with real wheel arches
function createCruiserLowerBodyGeo() {
  const s = new THREE.Shape();
  const rearX = -1.42;
  const frontX = 1.44;
  const archY = 0.37;
  const archR = 0.43;

  s.moveTo(-2.3, 0.36);
  s.lineTo(rearX - archR, 0.36);
  s.absarc(rearX, archY, archR, Math.PI * 1.03, -0.03, true);
  s.lineTo(frontX - archR, 0.36);
  s.absarc(frontX, archY, archR, Math.PI * 1.03, -0.03, true);
  s.lineTo(2.3, 0.36);

  // Classic boxy 1986 Crown Vic / Caprice 3-box sedan profile
  s.lineTo(2.3, 0.84);     // Upright square 80s grille nose
  s.lineTo(2.22, 0.90);
  s.lineTo(0.95, 0.95);    // Long flat hood
  s.lineTo(-1.12, 0.95);   // Straight beltline
  s.lineTo(-2.24, 0.91);   // Long flat trunk deck
  s.lineTo(-2.3, 0.82);
  s.lineTo(-2.3, 0.36);

  const width = 1.94;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Armored VCPD SWAT Enforcer Van ExtrudeGeometry with wheel arches
function createSwatBodyGeo() {
  const s = new THREE.Shape();
  const rearX = -1.52;
  const frontX = 1.56;
  const archY = 0.42;
  const archR = 0.48;

  s.moveTo(-2.52, 0.42);
  s.lineTo(rearX - archR, 0.42);
  s.absarc(rearX, archY, archR, Math.PI * 1.04, -0.04, true);
  s.lineTo(frontX - archR, 0.42);
  s.absarc(frontX, archY, archR, Math.PI * 1.04, -0.04, true);
  s.lineTo(2.54, 0.42);

  // Heavy tactical armored van silhouette
  s.lineTo(2.56, 1.04);    // Armored front bumper/grille
  s.lineTo(2.04, 1.24);    // Sloped armored hood
  s.lineTo(1.56, 1.88);    // Steep armored windshield rake
  s.lineTo(-2.38, 1.88);   // Flat tactical roof
  s.lineTo(-2.52, 1.66);   // Rear armored roofline bevel
  s.lineTo(-2.52, 0.42);

  const width = 2.12;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Procedural 3D VCPD 1986 Miami Police Sedan Cruiser, Armored SWAT Enforcer Van & Uniformed Officer
export class PoliceUnitRig {
  constructor({ id, kind = 'cruiser' }) {
    this.id = id;
    this.kind = kind; // 'cruiser' | 'swat' | 'officer'
    this.disposables = [];
    this.group = new THREE.Group();
    this.wheelMeshes = [];
    this.wheelSpin = 0;
    this.flashClock = Math.random() * 10;

    if (kind === 'officer') {
      this.officerRig = new CharacterRig({
        nickname: 'VCPD Officer',
        outfitId: 'vice-white',
        isLocal: false,
        role: 'police',
      });
      this.officerRig.setWeapon('pistol');
      this.group.add(this.officerRig.group);
      return;
    }

    const track = (d) => {
      this.disposables.push(d);
      return d;
    };

    const isSwat = kind === 'swat';

    // === MATERIALS ===
    const navyPaintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: isSwat ? '#111624' : '#16244f',
        roughness: isSwat ? 0.46 : 0.18,
        metalness: isSwat ? 0.42 : 0.45,
        clearcoat: isSwat ? 0.25 : 0.92,
        clearcoatRoughness: 0.08,
      })
    );
    const whitePaintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#f4f7fb',
        roughness: 0.18,
        metalness: 0.25,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
      })
    );
    const armorMat = track(
      new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.62, metalness: 0.45 })
    );
    const wheelWellMat = track(
      new THREE.MeshStandardMaterial({ color: '#05060b', roughness: 0.92 })
    );
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0e172a',
        roughness: 0.06,
        metalness: 0.6,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.78,
      })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.95, roughness: 0.14 })
    );
    const steelMat = track(
      new THREE.MeshStandardMaterial({ color: '#1f2433', metalness: 0.78, roughness: 0.34 })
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
        opacity: 0.76,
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
        opacity: 0.76,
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

    if (!isSwat) {
      // ================================================================
      // 1986 SCULPTED BOXY MIAMI VCPD POLICE SEDAN CRUISER
      // ================================================================
      const hull = new THREE.Mesh(track(createCruiserLowerBodyGeo()), navyPaintMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      this.group.add(hull);

      // Dark wheel-well recesses + underbody pan
      const linerGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 0.42, 14, 1, false, 0, Math.PI));
      linerGeo.rotateZ(Math.PI / 2);
      for (const [ax, az] of [
        [-0.86, 1.44],
        [0.86, 1.44],
        [-0.86, -1.42],
        [0.86, -1.42],
      ]) {
        const liner = new THREE.Mesh(linerGeo, wheelWellMat);
        liner.position.set(ax, 0.37, az);
        this.group.add(liner);
      }
      const underPan = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.14, 3.8)), wheelWellMat);
      underPan.position.set(0, 0.36, 0);
      this.group.add(underPan);

      // Crisp White Side Doors with VCPD Gold Badge & "VICE CITY POLICE" Decals (both sides readable!)
      const vcpdDoorTex = track(createVcpdDoorTexture());
      const vcpdDoorMat = track(
        new THREE.MeshPhysicalMaterial({
          map: vcpdDoorTex,
          roughness: 0.22,
          metalness: 0.18,
          clearcoat: 0.85,
          clearcoatRoughness: 0.1,
        })
      );
      const doorPlaneGeo = track(new THREE.PlaneGeometry(1.94, 0.56));
      const doorRight = new THREE.Mesh(doorPlaneGeo, vcpdDoorMat);
      doorRight.rotation.y = Math.PI / 2;
      doorRight.position.set(1.035, 0.67, -0.02);
      const doorLeft = new THREE.Mesh(doorPlaneGeo, vcpdDoorMat);
      doorLeft.rotation.y = -Math.PI / 2;
      doorLeft.position.set(-1.035, 0.67, -0.02);
      this.group.add(doorRight, doorLeft);

      // White 1986 Boxy Sedan Greenhouse Cabin (white roof, A/B/C pillars & tinted glass)
      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.08, 1.88)), whitePaintMat);
      roof.position.set(0, 1.48, -0.14);
      roof.castShadow = true;

      const cabinCore = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.46, 1.84)), glassMat);
      cabinCore.position.set(0, 1.22, -0.14);

      const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.54, 0.05)), glassMat);
      windshield.position.set(0, 1.22, 0.88);
      windshield.rotation.x = -0.44;
      const rearGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.52, 0.05)), glassMat);
      rearGlass.position.set(0, 1.22, -1.16);
      rearGlass.rotation.x = 0.44;

      // Crisp white A/B/C roof pillars framing the sedan glass
      const pillarGeo = track(new THREE.BoxGeometry(0.08, 0.55, 0.08));
      for (const sx of [-0.84, 0.84]) {
        const pA = new THREE.Mesh(pillarGeo, whitePaintMat);
        pA.position.set(sx, 1.22, 0.86);
        pA.rotation.x = -0.44;
        const pB = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.5, 0.11)), whitePaintMat);
        pB.position.set(sx, 1.22, -0.06);
        const pC = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.54, 0.22)), whitePaintMat);
        pC.position.set(sx, 1.22, -1.1);
        pC.rotation.x = 0.42;
        this.group.add(pA, pB, pC);
      }
      this.group.add(roof, cabinCore, windshield, rearGlass);

      // Driver-Side A-Pillar Chrome Police Spotlight
      const spotArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8)), chromeMat);
      spotArm.rotation.z = Math.PI / 2;
      spotArm.position.set(-0.96, 1.12, 0.84);
      const spotHousing = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 12, 10)), chromeMat);
      spotHousing.scale.set(1.0, 1.0, 1.2);
      spotHousing.position.set(-1.05, 1.14, 0.86);
      const spotLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.068, 0.025, 12)), headMat);
      spotLens.rotation.x = Math.PI / 2;
      spotLens.position.set(-1.05, 1.14, 0.95);
      this.group.add(spotArm, spotHousing, spotLens);

      // Heavy Steel Front Pushbar Bullbar (twin vertical uprights + tubular crossbars)
      const bumperF = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.14, 0.16)), chromeMat);
      bumperF.position.set(0, 0.44, 2.36);
      const bumperR = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.14, 0.14)), chromeMat);
      bumperR.position.set(0, 0.46, -2.35);

      const ramGeo = track(new THREE.BoxGeometry(0.09, 0.54, 0.14));
      const ramL = new THREE.Mesh(ramGeo, steelMat);
      ramL.position.set(-0.46, 0.66, 2.46);
      const ramR = new THREE.Mesh(ramGeo, steelMat);
      ramR.position.set(0.46, 0.66, 2.46);
      const barGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 1.38, 10));
      barGeo.rotateZ(Math.PI / 2);
      const topBar = new THREE.Mesh(barGeo, steelMat);
      topBar.position.set(0, 0.84, 2.47);
      const midBar = new THREE.Mesh(barGeo, steelMat);
      midBar.position.set(0, 0.64, 2.47);
      const lowBar = new THREE.Mesh(barGeo, steelMat);
      lowBar.position.set(0, 0.46, 2.47);
      this.group.add(bumperF, bumperR, ramL, ramR, topBar, midBar, lowBar);

      // Classic 1986 Chrome Front Grille, Dual Rectangular Headlights & Amber Markers
      const grille = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.24, 0.06)), chromeMat);
      grille.position.set(0, 0.72, 2.34);
      const headGeo = track(new THREE.BoxGeometry(0.36, 0.16, 0.06));
      const headL = new THREE.Mesh(headGeo, headMat);
      headL.position.set(-0.72, 0.74, 2.34);
      const headR = new THREE.Mesh(headGeo, headMat);
      headR.position.set(0.72, 0.74, 2.34);
      const turnGeo = track(new THREE.BoxGeometry(0.14, 0.14, 0.07));
      const turnL = new THREE.Mesh(turnGeo, amberMat);
      turnL.position.set(-0.96, 0.73, 2.32);
      const turnR = new THREE.Mesh(turnGeo, amberMat);
      turnR.position.set(0.96, 0.73, 2.32);

      // Rear Tail-Lights, Glowing "VCPD 86" Plate & Twin Chrome Radio Whip Antennas
      const tailL = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.16, 0.07)), tailMat);
      tailL.position.set(-0.68, 0.74, -2.34);
      const tailR = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.16, 0.07)), tailMat);
      tailR.position.set(0.68, 0.74, -2.34);

      const plateTex = track(createLicensePlateTexture('VCPD 86'));
      const plateMat = track(
        new THREE.MeshStandardMaterial({
          map: plateTex,
          emissive: '#ffffff',
          emissiveMap: plateTex,
          emissiveIntensity: 0.42,
        })
      );
      const plate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.44, 0.22)), plateMat);
      plate.rotation.y = Math.PI;
      plate.position.set(0, 0.66, -2.355);

      const whipGeo = track(new THREE.CylinderGeometry(0.008, 0.012, 0.95, 6));
      const whipL = new THREE.Mesh(whipGeo, chromeMat);
      whipL.position.set(-0.78, 1.38, -1.96);
      whipL.rotation.x = -0.14;
      const whipR = new THREE.Mesh(whipGeo, chromeMat);
      whipR.position.set(0.78, 1.38, -1.96);
      whipR.rotation.x = -0.14;

      this.group.add(grille, headL, headR, turnL, turnR, tailL, tailR, plate, whipL, whipR);

      // Translucent Red & Blue 1986 AeroDynic Roof Lightbar with Additive Glow Halos!
      const barY = 1.56;
      const barMount = new THREE.Mesh(track(new THREE.BoxGeometry(1.44, 0.055, 0.26)), chromeMat);
      barMount.position.set(0, barY, 0.02);
      const speakerPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.18, 0.24)), chromeMat);
      speakerPod.position.set(0, barY + 0.1, 0.02);

      // Bright internal glowing flasher cores inside translucent red/blue domes
      const redCore = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.11, 0.12)), this.redCoreMat);
      redCore.position.set(-0.42, barY + 0.1, 0.02);
      const blueCore = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.11, 0.12)), this.blueCoreMat);
      blueCore.position.set(0.42, barY + 0.1, 0.02);

      const redDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.18, 0.24)), redDomeMat);
      redDome.position.set(-0.42, barY + 0.1, 0.02);
      const blueDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.18, 0.24)), blueDomeMat);
      blueDome.position.set(0.42, barY + 0.1, 0.02);

      this.redHalo = new THREE.Sprite(this.redHaloMat);
      this.redHalo.scale.set(1.65, 1.65, 1);
      this.redHalo.position.set(-0.44, barY + 0.14, 0.02);
      this.blueHalo = new THREE.Sprite(this.blueHaloMat);
      this.blueHalo.scale.set(1.65, 1.65, 1);
      this.blueHalo.position.set(0.44, barY + 0.14, 0.02);

      this.group.add(barMount, speakerPod, redCore, blueCore, redDome, blueDome, this.redHalo, this.blueHalo);
    } else {
      // ================================================================
      // ARMORED DARK TACTICAL VCPD SWAT ENFORCER VAN
      // ================================================================
      const hull = new THREE.Mesh(track(createSwatBodyGeo()), navyPaintMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      this.group.add(hull);

      // Dark armored wheel-well recesses + heavy chassis underbody
      const linerGeo = track(new THREE.CylinderGeometry(0.47, 0.47, 0.48, 14, 1, false, 0, Math.PI));
      linerGeo.rotateZ(Math.PI / 2);
      for (const [ax, az] of [
        [-0.95, 1.56],
        [0.95, 1.56],
        [-0.95, -1.52],
        [0.95, -1.52],
      ]) {
        const liner = new THREE.Mesh(linerGeo, wheelWellMat);
        liner.position.set(ax, 0.42, az);
        this.group.add(liner);
      }

      // Tactical VCPD SWAT side decal plates (readable on both sides!)
      const swatTex = track(createSwatSideTexture());
      const swatDecalMat = track(
        new THREE.MeshStandardMaterial({ map: swatTex, roughness: 0.48, metalness: 0.3 })
      );
      const swatPanelGeo = track(new THREE.PlaneGeometry(2.6, 0.92));
      const panelR = new THREE.Mesh(swatPanelGeo, swatDecalMat);
      panelR.rotation.y = Math.PI / 2;
      panelR.position.set(1.125, 1.32, -0.35);
      const panelL = new THREE.Mesh(swatPanelGeo, swatDecalMat);
      panelL.rotation.y = -Math.PI / 2;
      panelL.position.set(-1.125, 1.32, -0.35);
      this.group.add(panelR, panelL);

      // Armored sloped windshield visor with protective steel bars + side armored ports
      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(1.92, 0.46, 0.08)), glassMat);
      visor.position.set(0, 1.54, 1.84);
      visor.rotation.x = -0.62;
      const visorDivider = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.48, 0.12)), armorMat);
      visorDivider.position.set(0, 1.54, 1.86);
      visorDivider.rotation.x = -0.62;
      const sidePortGeo = track(new THREE.BoxGeometry(0.06, 0.24, 0.62));
      const portL = new THREE.Mesh(sidePortGeo, glassMat);
      portL.position.set(-1.11, 1.52, 1.15);
      const portR = new THREE.Mesh(sidePortGeo, glassMat);
      portR.position.set(1.11, 1.52, 1.15);

      // Reinforced side armor rails & roof tactical equipment rack
      const railGeo = track(new THREE.BoxGeometry(0.12, 0.16, 2.05));
      const railL = new THREE.Mesh(railGeo, armorMat);
      railL.position.set(-1.12, 0.56, 0.02);
      const railR = new THREE.Mesh(railGeo, armorMat);
      railR.position.set(1.12, 0.56, 0.02);
      const roofHatch = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.12, 0.95)), armorMat);
      roofHatch.position.set(0, 1.98, -0.85);
      this.group.add(visor, visorDivider, portL, portR, railL, railR, roofHatch);

      // Heavy Steel SWAT Battering Pushbar Bullbar + Headlights + Taillights + SWAT Plate
      const bumperF = new THREE.Mesh(track(new THREE.BoxGeometry(2.3, 0.22, 0.26)), armorMat);
      bumperF.position.set(0, 0.56, 2.66);
      const ramGeo = track(new THREE.BoxGeometry(0.14, 0.72, 0.2));
      const ramL = new THREE.Mesh(ramGeo, steelMat);
      ramL.position.set(-0.56, 0.84, 2.74);
      const ramR = new THREE.Mesh(ramGeo, steelMat);
      ramR.position.set(0.56, 0.84, 2.74);
      const crossGeo = track(new THREE.BoxGeometry(1.78, 0.1, 0.12));
      const cross1 = new THREE.Mesh(crossGeo, steelMat);
      cross1.position.set(0, 1.06, 2.76);
      const cross2 = new THREE.Mesh(crossGeo, steelMat);
      cross2.position.set(0, 0.78, 2.76);

      const headGeo = track(new THREE.BoxGeometry(0.36, 0.18, 0.08));
      const headL = new THREE.Mesh(headGeo, headMat);
      headL.position.set(-0.82, 0.88, 2.58);
      const headR = new THREE.Mesh(headGeo, headMat);
      headR.position.set(0.82, 0.88, 2.58);

      const tailGeo = track(new THREE.BoxGeometry(0.24, 0.42, 0.08));
      const tailL = new THREE.Mesh(tailGeo, tailMat);
      tailL.position.set(-0.92, 0.96, -2.56);
      const tailR = new THREE.Mesh(tailGeo, tailMat);
      tailR.position.set(0.92, 0.96, -2.56);

      const rearStep = new THREE.Mesh(track(new THREE.BoxGeometry(2.26, 0.16, 0.28)), armorMat);
      rearStep.position.set(0, 0.46, -2.62);

      const plateTex = track(createLicensePlateTexture('SWAT 86'));
      const plateMat = track(
        new THREE.MeshStandardMaterial({
          map: plateTex,
          emissive: '#ffffff',
          emissiveMap: plateTex,
          emissiveIntensity: 0.42,
        })
      );
      const plate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.46, 0.23)), plateMat);
      plate.rotation.y = Math.PI;
      plate.position.set(0, 0.82, -2.575);

      this.group.add(bumperF, ramL, ramR, cross1, cross2, headL, headR, tailL, tailR, rearStep, plate);

      // Tactical Roof Red & Blue SWAT Strobe Lightbar + Additive Glow Halos!
      const barY = 1.96;
      const barBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.08, 0.3)), armorMat);
      barBase.position.set(0, barY, 0.96);

      const redCore = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.13, 0.16)), this.redCoreMat);
      redCore.position.set(-0.48, barY + 0.11, 0.96);
      const blueCore = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.13, 0.16)), this.blueCoreMat);
      blueCore.position.set(0.48, barY + 0.11, 0.96);

      const redDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.2, 0.28)), redDomeMat);
      redDome.position.set(-0.48, barY + 0.11, 0.96);
      const blueDome = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.2, 0.28)), blueDomeMat);
      blueDome.position.set(0.48, barY + 0.11, 0.96);

      this.redHalo = new THREE.Sprite(this.redHaloMat);
      this.redHalo.scale.set(2.0, 2.0, 1);
      this.redHalo.position.set(-0.5, barY + 0.16, 0.96);
      this.blueHalo = new THREE.Sprite(this.blueHaloMat);
      this.blueHalo.scale.set(2.0, 2.0, 1);
      this.blueHalo.position.set(0.5, barY + 0.16, 0.96);

      this.group.add(barBase, redCore, blueCore, redDome, blueDome, this.redHalo, this.blueHalo);
    }

    // === DETAILED 5-SPOKE POLICE WHEELS ===
    const wheelR = isSwat ? 0.42 : 0.37;
    const wheelW = isSwat ? 0.34 : 0.29;
    const tireGeo = track(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 18));
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = track(new THREE.CylinderGeometry(wheelR * 0.66, wheelR * 0.66, wheelW + 0.01, 14));
    rimGeo.rotateZ(Math.PI / 2);
    const lipGeo = track(new THREE.TorusGeometry(wheelR * 0.64, 0.024, 6, 18));
    lipGeo.rotateY(Math.PI / 2);
    const spokeGeo = track(new THREE.BoxGeometry(0.032, wheelR * 0.54, 0.044));
    const hubGeo = track(new THREE.CylinderGeometry(wheelR * 0.24, wheelR * 0.24, 0.06, 12));
    hubGeo.rotateZ(Math.PI / 2);

    const tireMat = track(new THREE.MeshStandardMaterial({ color: '#111118', roughness: 0.88 }));
    const rimMat = isSwat ? steelMat : armorMat;
    const wxOff = isSwat ? 1.11 : 1.01;
    const wzFront = isSwat ? 1.56 : 1.44;
    const wzRear = isSwat ? -1.52 : -1.42;

    for (const [wx, wz, side] of [
      [-wxOff, wzFront, -1],
      [wxOff, wzFront, 1],
      [-wxOff, wzRear, -1],
      [wxOff, wzRear, 1],
    ]) {
      const wg = new THREE.Group();
      wg.position.set(wx, wheelR, wz);

      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      const lip = new THREE.Mesh(lipGeo, isSwat ? steelMat : chromeMat);
      lip.position.x = side * (wheelW * 0.45);
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      hub.position.x = side * (wheelW * 0.42);
      wg.add(tire, rim, lip, hub);

      // 5 radial spokes
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        const a = (sIdx * Math.PI * 2) / 5;
        const spoke = new THREE.Mesh(spokeGeo, isSwat ? chromeMat : chromeMat);
        spoke.position.set(side * (wheelW * 0.41), Math.cos(a) * (wheelR * 0.32), Math.sin(a) * (wheelR * 0.32));
        spoke.rotation.x = a;
        wg.add(spoke);
      }

      this.group.add(wg);
      this.wheelMeshes.push(wg);
    }
  }

  updateVisuals({ moving = false, sirenOn = false, dt = 0.016 }) {
    if (this.officerRig) {
      this.officerRig.updateAnimation(moving ? 'sprint' : 'idle', dt);
      return;
    }

    if (moving) {
      this.wheelSpin += dt * 16;
      for (const w of this.wheelMeshes) w.rotation.x = this.wheelSpin;
    }

    if (sirenOn) {
      this.flashClock += dt * 14;
      const pulse = Math.sin(this.flashClock);
      const redActive = pulse > 0;
      const strobe = 0.72 + 0.28 * Math.abs(Math.sin(this.flashClock * 3));

      this.redCoreMat.emissiveIntensity = redActive ? 5.2 * strobe : 0.2;
      this.blueCoreMat.emissiveIntensity = redActive ? 0.2 : 5.2 * strobe;
      this.redDomeMat.emissiveIntensity = redActive ? 1.8 * strobe : 0.12;
      this.blueDomeMat.emissiveIntensity = redActive ? 0.12 : 1.8 * strobe;
      this.redHaloMat.opacity = redActive ? 0.9 * strobe : 0.05;
      this.blueHaloMat.opacity = redActive ? 0.05 : 0.9 * strobe;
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
