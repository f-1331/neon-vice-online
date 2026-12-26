import * as THREE from 'three';
import { getOutfitById } from '../config/outfits';
import { createDenimTexture, createOutfitFabricTexture } from './ProceduralTextures';

function createNameTagSprite(nickname, isHost, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(9, 6, 22, 0.82)';
  ctx.strokeStyle = isHost ? '#ffb347' : accentHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(14, 14, 292, 44, 22);
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isHost ? '#ffe08a' : '#ffffff';
  const label = isHost ? `★ ${nickname}` : nickname;
  ctx.fillText(label.slice(0, 20), 160, 37);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.15, 0.48, 1);
  sprite.position.set(0, 2.34, 0);
  return { sprite, texture, material };
}

// Builds an athletic sculpted 1980s torso LatheGeometry (slim belted waist -> broad heroic chest -> shoulder slope)
function createAthleticTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.175, 0.01),  // Belt line
    new THREE.Vector2(0.178, 0.11),  // Lower waist
    new THREE.Vector2(0.198, 0.23),  // Ribcage flare
    new THREE.Vector2(0.228, 0.36),  // Broad chest / lats
    new THREE.Vector2(0.238, 0.47),  // Upper chest / shoulder yoke
    new THREE.Vector2(0.195, 0.54),  // Trapezius slope
    new THREE.Vector2(0.092, 0.57),  // Collar opening
    new THREE.Vector2(0.01, 0.57),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(1.16, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

// Builds a contoured stylized jawline & chin profile
function createJawGeometry() {
  const pts = [
    new THREE.Vector2(0.005, -0.128), // Chin base
    new THREE.Vector2(0.056, -0.118), // Defined heroic chin
    new THREE.Vector2(0.098, -0.075), // Jaw angle
    new THREE.Vector2(0.128, -0.015), // Cheekbones
    new THREE.Vector2(0.132, 0.045),  // Temples blend into skull
    new THREE.Vector2(0.005, 0.055),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.scale(0.92, 1.0, 0.98);
  geo.computeVertexNormals();
  return geo;
}

// Builds a sleek beveled retro sneaker upper using ExtrudeGeometry
function createSneakerUpperGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.11, 0.0);
  s.lineTo(0.155, 0.0);    // Flat sole contact
  s.quadraticCurveTo(0.17, 0.048, 0.115, 0.058); // Rounded toe box
  s.lineTo(0.04, 0.092);   // Instep / laces slope
  s.lineTo(-0.045, 0.102); // Ankle collar
  s.lineTo(-0.115, 0.085); // Heel counter
  s.quadraticCurveTo(-0.125, 0.04, -0.11, 0.0);

  const width = 0.115;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2); // Align shoe length along +Z
  geo.computeVertexNormals();
  return geo;
}

// 100% Procedural Stylized 1986 GTA Vice City Human Character Rig
// Sculpted heroic anatomy, open-collar Hawaiian/blazer torso, gold chain, wristwatch,
// lush layered 80s hair & sideburns (or VCPD cap), chrome Wayfarer/aviator shades,
// articulated hips/knees/shoulders/elbows, retro sneakers & detailed 3D weapons.
export class CharacterRig {
  constructor({ nickname, outfitId, isLocal = false, isHost = false, role = 'player' }) {
    this.outfit = getOutfitById(outfitId);
    this.isLocal = isLocal;
    this.nickname = nickname;
    this.isHost = isHost;
    this.role = role; // 'player' | 'police' | 'syndicate' | 'citizen'
    this.weaponId = 'fists';
    this.animTime = Math.random() * Math.PI * 2;
    this.attackTimer = 0;
    this.disposables = [];

    this.group = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.group.add(this.bodyPivot);

    const track = (item) => {
      this.disposables.push(item);
      return item;
    };

    // Role palette overrides for VCPD Officers & Syndicate Enforcers
    const palette =
      role === 'police'
        ? {
            jacket: '#172554',
            shirt: '#1e3a8a',
            pants: '#0f172a',
            shoes: '#111827',
            skin: '#e8b892',
            hair: '#1f1916',
            accent: '#3b82f6',
          }
        : role === 'syndicate'
        ? {
            jacket: '#2e1065',
            shirt: '#ff2a85',
            pants: '#0f0a1f',
            shoes: '#18181b',
            skin: '#dfa67c',
            hair: '#121018',
            accent: '#ff2a85',
          }
        : this.outfit;

    const isHawaiian = (role === 'player' || role === 'citizen') && outfitId === 'tommy-hawaiian';
    const isPolice = role === 'police';

    const fabricTex = track(
      createOutfitFabricTexture(palette.jacket, palette.shirt, isHawaiian)
    );
    const denimTex = track(createDenimTexture(palette.pants));

    const jacketMat = track(
      new THREE.MeshStandardMaterial({
        map: fabricTex,
        roughness: isHawaiian ? 0.62 : 0.44,
        metalness: isHawaiian ? 0.04 : 0.12,
      })
    );
    const shirtMat = track(
      new THREE.MeshStandardMaterial({
        color: palette.shirt,
        emissive: palette.shirt,
        emissiveIntensity: isPolice ? 0.02 : 0.14,
        roughness: 0.48,
      })
    );
    const pantsMat = track(
      new THREE.MeshStandardMaterial({
        map: denimTex,
        roughness: 0.74,
        metalness: 0.04,
      })
    );
    const sneakerBaseColor = isPolice ? '#111827' : '#f8fafc';
    const shoesMat = track(
      new THREE.MeshStandardMaterial({ color: sneakerBaseColor, roughness: 0.38, metalness: 0.08 })
    );
    const shoeStripeMat = track(
      new THREE.MeshStandardMaterial({
        color: isPolice ? '#1e293b' : palette.accent || palette.shoes,
        roughness: 0.35,
      })
    );
    const soleMat = track(
      new THREE.MeshStandardMaterial({ color: isPolice ? '#09090b' : '#e2e8f0', roughness: 0.72 })
    );
    const skinMat = track(
      new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.54, metalness: 0.02 })
    );
    const mouthShadowMat = track(
      new THREE.MeshStandardMaterial({ color: '#8f5945', roughness: 0.75 })
    );
    const hairMat = track(
      new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.56, metalness: 0.08 })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.92, roughness: 0.18 })
    );
    const beltMat = track(
      new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.42, metalness: 0.28 })
    );
    const shadesFrameMat = track(
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.95, roughness: 0.12 })
    );
    const shadesLensMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#070916',
        metalness: 0.88,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      })
    );

    // === PELVIS & BELTED WAIST ===
    const pelvis = new THREE.Mesh(track(new THREE.CylinderGeometry(0.185, 0.175, 0.19, 14)), pantsMat);
    pelvis.scale.set(1.18, 1, 0.75);
    pelvis.position.y = 0.88;
    pelvis.castShadow = true;
    this.bodyPivot.add(pelvis);

    const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.196, 0.196, 0.055, 14)), beltMat);
    belt.scale.set(1.19, 1, 0.78);
    belt.position.y = 0.965;
    this.bodyPivot.add(belt);

    const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.078, 0.052, 0.032)), goldMat);
    buckle.position.set(0, 0.965, 0.156);
    this.bodyPivot.add(buckle);

    if (isPolice) {
      // VCPD tactical belt radio pouch & holster
      const pouchGeo = track(new THREE.BoxGeometry(0.065, 0.095, 0.055));
      const pouchL = new THREE.Mesh(pouchGeo, beltMat);
      pouchL.position.set(-0.21, 0.94, 0.03);
      const holsterR = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.14, 0.07)), beltMat);
      holsterR.position.set(0.22, 0.9, 0.02);
      this.bodyPivot.add(pouchL, holsterR);
    }

    // === SCULPTED ATHLETIC TORSO ===
    const torso = new THREE.Mesh(track(createAthleticTorsoGeometry()), jacketMat);
    torso.position.y = 0.945;
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.bodyPivot.add(torso);

    // Broad sculpted 80s shoulder yoke bridge
    const shoulderYoke = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.092, 0.36, 6, 12)), jacketMat);
    shoulderYoke.rotation.z = Math.PI / 2;
    shoulderYoke.position.set(0, 1.445, -0.005);
    shoulderYoke.castShadow = true;
    this.bodyPivot.add(shoulderYoke);

    if (isPolice) {
      // Crisp VCPD uniform details: dark tie, buttoned chest pockets, shoulder epaulettes & gold badge
      const tie = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.36, 0.025)), beltMat);
      tie.position.set(0, 1.27, 0.172);
      const collarL = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, 0.055, 0.03)), jacketMat);
      collarL.position.set(-0.065, 1.495, 0.115);
      collarL.rotation.z = -0.35;
      const collarR = collarL.clone();
      collarR.position.x = 0.065;
      collarR.rotation.z = 0.35;

      const pocketGeo = track(new THREE.BoxGeometry(0.095, 0.105, 0.02));
      const pocketL = new THREE.Mesh(pocketGeo, shirtMat);
      pocketL.position.set(-0.125, 1.32, 0.17);
      const pocketR = new THREE.Mesh(pocketGeo, shirtMat);
      pocketR.position.set(0.125, 1.32, 0.17);

      const epGeo = track(new THREE.BoxGeometry(0.12, 0.024, 0.052));
      const epL = new THREE.Mesh(epGeo, beltMat);
      epL.position.set(-0.21, 1.525, 0);
      epL.rotation.z = 0.12;
      const epR = new THREE.Mesh(epGeo, beltMat);
      epR.position.set(0.21, 1.525, 0);
      epR.rotation.z = -0.12;

      const badge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.038, 0.018, 6)), goldMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(-0.125, 1.39, 0.184);

      this.bodyPivot.add(tie, collarL, collarR, pocketL, pocketR, epL, epR, badge);
    } else if (isHawaiian) {
      // Iconic 1986 Tommy Vercetti open-collar Hawaiian shirt revealing tanned V-neck chest + gold chain!
      const chestV = new THREE.Mesh(track(new THREE.ConeGeometry(0.105, 0.25, 10)), skinMat);
      chestV.rotation.x = Math.PI;
      chestV.scale.set(1.0, 1.0, 0.42);
      chestV.position.set(0, 1.39, 0.152);

      // Splayed retro camp collar flaps
      const campCollarGeo = track(new THREE.BoxGeometry(0.11, 0.14, 0.028));
      const cL = new THREE.Mesh(campCollarGeo, jacketMat);
      cL.position.set(-0.105, 1.465, 0.145);
      cL.rotation.set(-0.18, -0.25, 0.45);
      const cR = new THREE.Mesh(campCollarGeo, jacketMat);
      cR.position.set(0.105, 1.465, 0.145);
      cR.rotation.set(-0.18, 0.25, -0.45);

      // Vertical shirt button placket
      const placket = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.34, 0.018)), jacketMat);
      placket.position.set(0, 1.13, 0.168);

      // Gleaming 1986 gold Cuban link chain + small pendant
      const chain = new THREE.Mesh(track(new THREE.TorusGeometry(0.088, 0.01, 8, 18, Math.PI * 1.08)), goldMat);
      chain.rotation.z = Math.PI * 0.96;
      chain.position.set(0, 1.47, 0.158);
      const pendant = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.018, 0)), goldMat);
      pendant.scale.set(0.9, 1.2, 0.45);
      pendant.position.set(0, 1.375, 0.172);

      this.bodyPivot.add(chestV, cL, cR, placket, chain, pendant);
    } else {
      // Tailored 1980s Miami Vice Blazer: bright pastel/neon V-neck inner shirt + tanned upper chest + sharp lapels + gold chain
      const innerShirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.075, 0.47, 10)), shirtMat);
      innerShirt.scale.set(1.12, 1, 0.48);
      innerShirt.position.set(0, 1.22, 0.132);

      const chestSkin = new THREE.Mesh(track(new THREE.ConeGeometry(0.075, 0.14, 8)), skinMat);
      chestSkin.rotation.x = Math.PI;
      chestSkin.scale.set(1.0, 1.0, 0.45);
      chestSkin.position.set(0, 1.45, 0.145);

      // Sharp notched 80s blazer lapels
      const lapelGeo = track(new THREE.BoxGeometry(0.072, 0.39, 0.032));
      const lapelL = new THREE.Mesh(lapelGeo, jacketMat);
      lapelL.position.set(-0.108, 1.31, 0.165);
      lapelL.rotation.set(-0.08, -0.18, 0.2);
      const lapelR = new THREE.Mesh(lapelGeo, jacketMat);
      lapelR.position.set(0.108, 1.31, 0.165);
      lapelR.rotation.set(-0.08, 0.18, -0.2);

      // Pocket square accent
      const pocketSq = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.025, 0.015)), shirtMat);
      pocketSq.position.set(-0.145, 1.35, 0.175);
      pocketSq.rotation.z = 0.08;

      // Gold Miami chain necklace
      const chain = new THREE.Mesh(track(new THREE.TorusGeometry(0.082, 0.009, 8, 16, Math.PI)), goldMat);
      chain.rotation.z = Math.PI;
      chain.position.set(0, 1.47, 0.155);

      this.bodyPivot.add(innerShirt, chestSkin, lapelL, lapelR, pocketSq, chain);
    }

    // === NECK & HANDSOME SCULPTED 1986 HERO HEAD ===
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.084, 0.15, 12)), skinMat);
    neck.position.set(0, 1.555, 0.005);
    this.bodyPivot.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.715, 0.01);
    this.bodyPivot.add(this.headGroup);

    // Smooth upper cranium + contoured heroic jawline & chin
    const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.142, 16, 14)), skinMat);
    cranium.scale.set(0.92, 1.0, 1.03);
    cranium.position.set(0, 0.032, -0.008);
    cranium.castShadow = true;

    const jaw = new THREE.Mesh(track(createJawGeometry()), skinMat);
    jaw.position.set(0, 0.0, 0.01);
    jaw.castShadow = true;
    this.headGroup.add(cranium, jaw);

    // Sculpted nose bridge & tip
    const noseBridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.026, 0.058, 0.038)), skinMat);
    noseBridge.position.set(0, -0.005, 0.132);
    noseBridge.rotation.x = -0.22;
    const noseTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 8, 8)), skinMat);
    noseTip.scale.set(1.15, 0.85, 1.0);
    noseTip.position.set(0, -0.028, 0.146);
    this.headGroup.add(noseBridge, noseTip);

    // Expressive dark eyebrows & subtle mouth shadow
    const browGeo = track(new THREE.BoxGeometry(0.056, 0.014, 0.02));
    const browL = new THREE.Mesh(browGeo, hairMat);
    browL.position.set(-0.05, 0.052, 0.125);
    browL.rotation.z = -0.08;
    const browR = new THREE.Mesh(browGeo, hairMat);
    browR.position.set(0.05, 0.052, 0.125);
    browR.rotation.z = 0.08;

    const mouthShadow = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.011, 0.016)), mouthShadowMat);
    mouthShadow.position.set(0, -0.068, 0.118);
    this.headGroup.add(browL, browR, mouthShadow);

    // Sculpted ears
    const earGeo = track(new THREE.SphereGeometry(0.032, 10, 8));
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.45, 1.15, 0.82);
    earL.position.set(-0.132, -0.006, -0.005);
    const earR = new THREE.Mesh(earGeo, skinMat);
    earR.scale.set(0.45, 1.15, 0.82);
    earR.position.set(0.132, -0.006, -0.005);
    this.headGroup.add(earL, earR);

    // Lush Layered 1980s Swept Hair with Sideburns OR Peaked VCPD Officer Cap
    if (isPolice) {
      // Neat cropped hair under cap + peaked VCPD officer cap with gold star & braid
      const sideHair = new THREE.Mesh(track(new THREE.CylinderGeometry(0.134, 0.126, 0.085, 14)), hairMat);
      sideHair.scale.set(0.95, 1, 1.0);
      sideHair.position.set(0, 0.055, -0.025);

      const capBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.138, 0.065, 16)), jacketMat);
      capBand.position.set(0, 0.112, -0.005);
      const capCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.172, 0.144, 0.072, 16)), jacketMat);
      capCrown.scale.set(1.0, 1.0, 1.06);
      capCrown.position.set(0, 0.172, -0.012);
      const capBrim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.155, 0.016, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84)), beltMat);
      capBrim.position.set(0, 0.09, 0.055);
      capBrim.rotation.x = 0.16;
      const capCord = new THREE.Mesh(track(new THREE.TorusGeometry(0.14, 0.007, 6, 16, Math.PI)), goldMat);
      capCord.rotation.x = Math.PI / 2;
      capCord.position.set(0, 0.095, 0.01);
      const capBadge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 6)), goldMat);
      capBadge.rotation.x = Math.PI / 2;
      capBadge.position.set(0, 0.145, 0.15);

      this.headGroup.add(sideHair, capBand, capCrown, capBrim, capCord, capBadge);
    } else {
      // Lush layered 1986 swept Miami hair: crown volume, feathered wave, temple sweeps, sideburns & back flow
      const hairCrown = new THREE.Mesh(track(new THREE.SphereGeometry(0.156, 16, 12)), hairMat);
      hairCrown.scale.set(0.96, 0.72, 1.08);
      hairCrown.position.set(0, 0.098, -0.018);
      hairCrown.castShadow = true;

      const hairWaveMain = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.058, 0.145, 6, 10)), hairMat);
      hairWaveMain.rotation.set(0.12, 0.18, Math.PI / 2 + 0.08);
      hairWaveMain.position.set(0.012, 0.135, 0.068);

      const hairWaveSide = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.045, 0.11, 6, 8)), hairMat);
      hairWaveSide.rotation.set(0.15, -0.35, Math.PI / 2 - 0.14);
      hairWaveSide.position.set(-0.048, 0.122, 0.058);

      const hairBack = new THREE.Mesh(track(new THREE.SphereGeometry(0.144, 14, 10)), hairMat);
      hairBack.scale.set(0.96, 1.02, 0.84);
      hairBack.position.set(0, 0.01, -0.068);

      const hairNape = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.098, 0.095, 12)), hairMat);
      hairNape.scale.set(1.0, 1.0, 0.65);
      hairNape.position.set(0, -0.075, -0.085);

      // Classic 80s sideburns framing the ears
      const sideburnGeo = track(new THREE.BoxGeometry(0.024, 0.082, 0.046));
      const sbL = new THREE.Mesh(sideburnGeo, hairMat);
      sbL.position.set(-0.124, 0.012, 0.024);
      sbL.rotation.z = 0.08;
      const sbR = new THREE.Mesh(sideburnGeo, hairMat);
      sbR.position.set(0.124, 0.012, 0.024);
      sbR.rotation.z = -0.08;

      this.headGroup.add(hairCrown, hairWaveMain, hairWaveSide, hairBack, hairNape, sbL, sbR);
    }

    // Sleek Chrome-Framed 1986 Wayfarer / Aviator Sunglasses
    const lensGeo = track(new THREE.BoxGeometry(0.092, 0.052, 0.018));
    const lensL = new THREE.Mesh(lensGeo, shadesLensMat);
    lensL.position.set(-0.055, 0.018, 0.138);
    lensL.rotation.y = -0.14;
    const lensR = new THREE.Mesh(lensGeo, shadesLensMat);
    lensR.position.set(0.055, 0.018, 0.138);
    lensR.rotation.y = 0.14;

    const browBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.215, 0.011, 0.018)), shadesFrameMat);
    browBar.position.set(0, 0.043, 0.142);
    const noseBridgeBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.008, 0.016)), shadesFrameMat);
    noseBridgeBar.position.set(0, 0.024, 0.146);

    const templeGeo = track(new THREE.BoxGeometry(0.01, 0.012, 0.145));
    const templeL = new THREE.Mesh(templeGeo, shadesFrameMat);
    templeL.position.set(-0.118, 0.034, 0.068);
    const templeR = new THREE.Mesh(templeGeo, shadesFrameMat);
    templeR.position.set(0.118, 0.034, 0.068);

    this.headGroup.add(lensL, lensR, browBar, noseBridgeBar, templeL, templeR);

    // === ANATOMICALLY TAPERED ARTICULATED ARMS (Seamless Sloped Shoulders -> Short Sleeves -> Tanned Forearms) ===
    const deltoidGeo = track(new THREE.SphereGeometry(0.068, 12, 10));
    const upperArmGeo = track(new THREE.CylinderGeometry(0.066, 0.056, 0.25, 12));
    const cuffGeo = track(new THREE.CylinderGeometry(0.061, 0.06, 0.032, 12));
    const elbowCapGeo = track(new THREE.SphereGeometry(0.05, 10, 8));
    const forearmGeo = track(new THREE.CylinderGeometry(0.052, 0.04, 0.24, 12));
    const palmGeo = track(new THREE.BoxGeometry(0.05, 0.076, 0.066));
    const fingersGeo = track(new THREE.CapsuleGeometry(0.023, 0.03, 4, 8));
    const thumbGeo = track(new THREE.CapsuleGeometry(0.013, 0.028, 4, 6));

    const buildArm = (xOffset, isLeft) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 1.43, 0);
      // Natural relaxed outward athletic hang instead of stiff robot vertical arms
      shoulder.rotation.z = isLeft ? -0.1 : 0.1;

      const deltoid = new THREE.Mesh(deltoidGeo, jacketMat);
      deltoid.scale.set(0.86, 0.96, 0.92);
      deltoid.position.set(isLeft ? 0.014 : -0.014, -0.008, 0);
      deltoid.castShadow = true;

      const upper = new THREE.Mesh(upperArmGeo, jacketMat);
      upper.position.y = -0.135;
      upper.castShadow = true;

      // Rolled 80s Miami Vice sleeve cuff (non-police)
      if (!isPolice) {
        const cuff = new THREE.Mesh(cuffGeo, jacketMat);
        cuff.position.y = -0.235;
        shoulder.add(cuff);
      }

      // Articulated Elbow Joint
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);

      const forearmMat = isPolice ? jacketMat : skinMat;
      const elbowCap = new THREE.Mesh(elbowCapGeo, forearmMat);
      const forearm = new THREE.Mesh(forearmGeo, forearmMat);
      forearm.position.y = -0.125;
      forearm.castShadow = true;
      elbow.add(elbowCap, forearm);

      // Gleaming Gold 1986 Wristwatch on left wrist!
      if (isLeft) {
        const watchBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.047, 0.047, 0.024, 12)), goldMat);
        watchBand.position.y = -0.215;
        const watchFace = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10)), shadesLensMat);
        watchFace.rotation.z = Math.PI / 2;
        watchFace.position.set(-0.046, -0.215, 0.008);
        elbow.add(watchBand, watchFace);
      }

      // Sculpted Hand (palm + curled fingers + thumb)
      const hand = new THREE.Group();
      hand.position.set(0, -0.265, 0);

      const palm = new THREE.Mesh(palmGeo, skinMat);
      palm.position.y = -0.022;
      const fingers = new THREE.Mesh(fingersGeo, skinMat);
      fingers.rotation.z = Math.PI / 2;
      fingers.position.set(0, -0.062, 0.012);
      const thumb = new THREE.Mesh(thumbGeo, skinMat);
      thumb.position.set(isLeft ? 0.03 : -0.03, -0.028, 0.032);
      thumb.rotation.x = 0.55;
      hand.add(palm, fingers, thumb);

      elbow.add(hand);
      shoulder.add(deltoid, upper, elbow);
      shoulder.userData.elbow = elbow;
      shoulder.userData.hand = hand;
      return shoulder;
    };

    this.leftArm = buildArm(-0.268, true);
    this.rightArm = buildArm(0.268, false);
    this.bodyPivot.add(this.leftArm, this.rightArm);

    // === DETAILED 3D WEAPONS IN RIGHT HAND ===
    // Oriented in rightHand space so local -Y = barrel forward (aims straight +Z when arm raises to -PI/2),
    // local +Z = top of slide (points UP when aiming), local -Z = grip/mag (points DOWN when aiming)
    const gunMetal = track(
      new THREE.MeshStandardMaterial({ color: '#1b1d2b', metalness: 0.86, roughness: 0.22 })
    );
    const gunChrome = track(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.94, roughness: 0.16 })
    );
    const gunGripMat = track(
      new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.72, metalness: 0.1 })
    );
    const gunNeon = track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.6,
      })
    );

    const rightHand = this.rightArm.userData.hand;

    // Vice 9mm Pistol (Slot 2)
    this.pistolMesh = new THREE.Group();
    this.pistolMesh.position.set(0, -0.035, 0.015);
    const pSlide = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.25, 0.052)), gunMetal);
    pSlide.position.set(0, -0.1, 0.032);
    const pFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.22, 0.032)), gunChrome);
    pFrame.position.set(0, -0.088, 0.0);
    const pBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.013, 0.06, 8)), gunChrome);
    pBarrel.position.set(0, -0.24, 0.032);
    const pSight = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.018, 0.016)), gunChrome);
    pSight.position.set(0, -0.21, 0.062);
    const pGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.062, 0.125)), gunGripMat);
    pGrip.position.set(0, 0.005, -0.045);
    pGrip.rotation.x = 0.22;
    this.pistolMesh.add(pSlide, pFrame, pBarrel, pSight, pGrip);
    this.pistolMesh.visible = false;
    rightHand.add(this.pistolMesh);

    // Neon SMG — 1986 Mac-10 / Uzi style (Slot 3)
    this.smgMesh = new THREE.Group();
    this.smgMesh.position.set(0, -0.04, 0.02);
    const sReceiver = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.34, 0.095)), gunMetal);
    sReceiver.position.set(0, -0.12, 0.036);
    const sBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10)), gunChrome);
    sBarrel.position.set(0, -0.35, 0.038);
    const sMag = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.058, 0.22)), gunMetal);
    sMag.position.set(0, -0.08, -0.095);
    const sStock = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.1, 0.018)), gunChrome);
    sStock.position.set(0, 0.06, 0.07);
    const sNeonRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.074, 0.24, 0.02)), gunNeon);
    sNeonRail.position.set(0, -0.13, 0.086);
    this.smgMesh.add(sReceiver, sBarrel, sMag, sStock, sNeonRail);
    this.smgMesh.visible = false;
    rightHand.add(this.smgMesh);

    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, -0.44, 0.055);
    rightHand.add(this.muzzleAnchor);

    // === ARTICULATED LEGS (Hip -> Tapered Thigh -> Knee -> Calf -> Layered Retro 80s Sneakers) ===
    const hipCapGeo = track(new THREE.SphereGeometry(0.095, 10, 8));
    const thighGeo = track(new THREE.CylinderGeometry(0.098, 0.078, 0.38, 12));
    const kneeCapGeo = track(new THREE.SphereGeometry(0.075, 10, 8));
    const calfGeo = track(new THREE.CylinderGeometry(0.076, 0.058, 0.36, 12));
    const hemCuffGeo = track(new THREE.CylinderGeometry(0.066, 0.064, 0.032, 12));
    const sneakerUpperGeo = track(createSneakerUpperGeometry());
    const shoeSoleGeo = track(new THREE.BoxGeometry(0.146, 0.034, 0.295));
    const shoeStripeGeo = track(new THREE.BoxGeometry(0.144, 0.022, 0.135));

    const buildLeg = (xOffset) => {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0.85, 0);

      const hipCap = new THREE.Mesh(hipCapGeo, pantsMat);
      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.y = -0.19;
      thigh.castShadow = true;

      // Articulated Knee Joint
      const knee = new THREE.Group();
      knee.position.set(0, -0.38, 0);

      const kneeCap = new THREE.Mesh(kneeCapGeo, pantsMat);
      const calf = new THREE.Mesh(calfGeo, pantsMat);
      calf.position.y = -0.18;
      calf.castShadow = true;

      const hemCuff = new THREE.Mesh(hemCuffGeo, pantsMat);
      hemCuff.position.y = -0.355;

      // Layered 1980s Retro Sneaker (sole bottom sits cleanly at world y = 0)
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0, -0.44, 0.032);

      const sole = new THREE.Mesh(shoeSoleGeo, soleMat);
      sole.position.set(0, -0.013, 0.015);
      sole.castShadow = true;

      const upper = new THREE.Mesh(sneakerUpperGeo, shoesMat);
      upper.position.set(0, 0.002, 0.0);
      upper.castShadow = true;

      // Colored 80s side racing stripe & heel accent tab
      const sideStripe = new THREE.Mesh(shoeStripeGeo, shoeStripeMat);
      sideStripe.position.set(0, 0.036, 0.01);
      sideStripe.rotation.x = -0.08;

      const heelTab = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.042, 0.026)), shoeStripeMat);
      heelTab.position.set(0, 0.068, -0.112);

      shoeGroup.add(sole, upper, sideStripe, heelTab);
      knee.add(kneeCap, calf, hemCuff, shoeGroup);
      hip.add(hipCap, thigh, knee);
      hip.userData.knee = knee;
      return hip;
    };

    this.leftLeg = buildLeg(-0.122);
    this.rightLeg = buildLeg(0.122);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Soft contact shadow
    const shadowGeo = track(new THREE.CircleGeometry(0.42, 18));
    const shadowMat = track(
      new THREE.MeshBasicMaterial({ color: 0x05020d, transparent: true, opacity: 0.36, depthWrite: false })
    );
    const blobShadow = new THREE.Mesh(shadowGeo, shadowMat);
    blobShadow.rotation.x = -Math.PI / 2;
    blobShadow.position.y = 0.022;
    this.group.add(blobShadow);

    this.nameTag = null;
    if (!isLocal && role !== 'citizen') {
      this._attachNameTag(nickname, isHost, palette.accent);
    }
  }

  _attachNameTag(nickname, isHost, accent = this.outfit.accent) {
    if (this.nameTag) {
      this.group.remove(this.nameTag.sprite);
      this.nameTag.texture.dispose();
      this.nameTag.material.dispose();
    }
    this.nameTag = createNameTagSprite(nickname, isHost, accent);
    this.group.add(this.nameTag.sprite);
  }

  setHost(isHost) {
    if (this.isLocal || this.role !== 'player' || this.isHost === isHost) return;
    this.isHost = isHost;
    this._attachNameTag(this.nickname, isHost);
  }

  setWeapon(weaponId) {
    if (this.weaponId === weaponId) return;
    this.weaponId = weaponId;
    this.pistolMesh.visible = weaponId === 'pistol';
    this.smgMesh.visible = weaponId === 'smg';
  }

  triggerAttack() {
    this.attackTimer = 0.22;
  }

  getMuzzleWorldPosition(targetVec = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.muzzleAnchor.getWorldPosition(targetVec);
  }

  updateAnimation(animState, dt) {
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
    }

    const holdingGun = this.weaponId === 'pistol' || this.weaponId === 'smg';
    const leftElbow = this.leftArm.userData.elbow;
    const rightElbow = this.rightArm.userData.elbow;
    const leftKnee = this.leftLeg.userData.knee;
    const rightKnee = this.rightLeg.userData.knee;
    const kLerp = Math.min(1, dt * 12);

    if (animState === 'walk' || animState === 'sprint') {
      const isSprint = animState === 'sprint';
      const speed = isSprint ? 13.4 : 8.2;
      const amp = isSprint ? 0.76 : 0.44;
      this.animTime += dt * speed;

      const swing = Math.sin(this.animTime) * amp;
      const strideLift = Math.abs(Math.sin(this.animTime));

      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;

      // Natural knee bend when trailing leg lifts & sweeps through
      if (leftKnee) {
        leftKnee.rotation.x = Math.max(0.05, -swing * (isSprint ? 1.15 : 0.92));
      }
      if (rightKnee) {
        rightKnee.rotation.x = Math.max(0.05, swing * (isSprint ? 1.15 : 0.92));
      }

      // Natural arm swing with dynamic elbow bend
      this.leftArm.rotation.x = -swing * (isSprint ? 0.82 : 0.65);
      if (leftElbow) {
        const lBend = isSprint ? -0.95 - Math.max(0, swing) * 0.35 : -0.28 - Math.max(0, swing) * 0.25;
        leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, lBend, kLerp);
      }

      if (holdingGun) {
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -1.38 + Math.sin(this.animTime * 2) * 0.03, kLerp);
        if (rightElbow) {
          rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, -0.19, kLerp);
        }
      } else {
        this.rightArm.rotation.x = swing * (isSprint ? 0.82 : 0.65);
        if (rightElbow) {
          const rBend = isSprint ? -0.95 - Math.max(0, -swing) * 0.35 : -0.28 - Math.max(0, -swing) * 0.25;
          rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, rBend, kLerp);
        }
      }

      this.bodyPivot.position.y = strideLift * (isSprint ? 0.075 : 0.032);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, isSprint ? 0.13 : 0.04, kLerp);
      this.bodyPivot.rotation.y = Math.sin(this.animTime) * (isSprint ? 0.065 : 0.038);
      this.headGroup.rotation.y = -this.bodyPivot.rotation.y * 0.7;
      this.headGroup.rotation.x = -this.bodyPivot.rotation.x * 0.55;
    } else if (animState === 'jump') {
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.42, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.34, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.55, kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.78, kLerp);

      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -0.68, kLerp);
      if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, -0.55, kLerp);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? -1.4 : -0.68,
        kLerp
      );
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, holdingGun ? -0.17 : -0.55, kLerp);
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.04, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.07, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, -0.05, kLerp);
    } else {
      // Relaxed confident 1986 Vice City idle stance
      this.animTime += dt * 2.1;
      const breath = Math.sin(this.animTime) * 0.022;

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.03, kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.03, kLerp);

      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, breath, kLerp);
      if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, -0.18 + breath, kLerp);

      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? -1.39 : -breath,
        kLerp
      );
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(
          rightElbow.rotation.x,
          holdingGun ? -0.18 : -0.18 - breath,
          kLerp
        );
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, Math.abs(breath) * 0.35, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0, kLerp);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, 0, kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, Math.sin(this.animTime * 0.6) * 0.04, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, kLerp);
    }

    // Snappy gun recoil or melee punch swing
    if (this.attackTimer > 0) {
      const k = Math.sin((this.attackTimer / 0.22) * Math.PI);
      if (holdingGun) {
        this.rightArm.rotation.x = -1.39 - k * 0.24;
        if (rightElbow) rightElbow.rotation.x = -0.18 - k * 0.18;
      } else {
        this.rightArm.rotation.x = -1.55 * k;
        if (rightElbow) rightElbow.rotation.x = -0.25 * (1 - k);
        this.bodyPivot.rotation.y = -0.22 * k;
      }
    }
  }

  dispose() {
    if (this.nameTag) {
      this.nameTag.texture.dispose();
      this.nameTag.material.dispose();
    }
    for (const d of this.disposables) {
      d.dispose?.();
    }
  }
}
