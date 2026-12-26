import * as THREE from 'three';
import { getOutfitById } from '../config/outfits';
import { createOutfitFabricTexture } from './ProceduralTextures';
import { assetLoader } from './AssetLoader';

function createNameTagSprite(nickname, isHost, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(9, 6, 22, 0.8)';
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
  sprite.position.set(0, 2.32, 0);
  return { sprite, texture, material };
}

// Sculpted stylized 1980s GTA Vice City human character (smooth rounded proportions, collar, lapels,
// gold chain, aviator shades, swept 80s hair, articulated elbows/knees & detailed weapons)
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

    const isHawaiian = role === 'player' && outfitId === 'tommy-hawaiian';
    const fabricTex = track(
      createOutfitFabricTexture(palette.jacket, palette.shirt, isHawaiian)
    );
    const jacketMat = track(
      new THREE.MeshStandardMaterial({ map: fabricTex, roughness: 0.52, metalness: 0.08 })
    );
    const shirtMat = track(
      new THREE.MeshStandardMaterial({
        color: palette.shirt,
        emissive: palette.shirt,
        emissiveIntensity: 0.14,
        roughness: 0.45,
      })
    );
    const pantsMat = track(
      new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.72 })
    );
    const shoesMat = track(
      new THREE.MeshStandardMaterial({ color: palette.shoes, roughness: 0.42 })
    );
    const soleMat = track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 })
    );
    const skinMat = track(
      new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.58 })
    );
    const hairMat = track(
      new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.72 })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.2 })
    );
    const beltMat = track(
      new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.5, metalness: 0.25 })
    );
    const shadesFrameMat = track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.15 })
    );
    const shadesLensMat = track(
      new THREE.MeshStandardMaterial({ color: '#090914', metalness: 0.85, roughness: 0.1 })
    );

    // === PELVIS & BELTED WAIST ===
    const pelvis = new THREE.Mesh(track(new THREE.CylinderGeometry(0.21, 0.2, 0.19, 10)), pantsMat);
    pelvis.scale.set(1.18, 1, 0.76);
    pelvis.position.y = 0.86;
    pelvis.castShadow = true;
    this.bodyPivot.add(pelvis);

    const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.222, 0.222, 0.06, 10)), beltMat);
    belt.scale.set(1.18, 1, 0.78);
    belt.position.y = 0.95;
    this.bodyPivot.add(belt);

    const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.055, 0.04)), goldMat);
    buckle.position.set(0, 0.95, 0.17);
    this.bodyPivot.add(buckle);

    // === SCULPTED TAPERED TORSO (80s Broad-Shouldered Blazer / Shirt) ===
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.26, 0.2, 0.56, 12)), jacketMat);
    torso.scale.set(1.16, 1, 0.72);
    torso.position.y = 1.24;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // Rounded shoulders cap
    const shoulders = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.115, 0.42, 6, 10)), jacketMat);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.set(0, 1.46, 0);
    shoulders.castShadow = true;
    this.bodyPivot.add(shoulders);

    // Open-collar V-neck inner shirt front
    const shirtFront = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.08, 0.48, 8)), shirtMat);
    shirtFront.scale.set(1.15, 1, 0.55);
    shirtFront.position.set(0, 1.24, 0.125);
    this.bodyPivot.add(shirtFront);

    // Blazer lapels (left & right angled strips)
    const lapelGeo = track(new THREE.BoxGeometry(0.065, 0.38, 0.035));
    const lapelL = new THREE.Mesh(lapelGeo, jacketMat);
    lapelL.position.set(-0.11, 1.32, 0.165);
    lapelL.rotation.z = 0.18;
    const lapelR = new THREE.Mesh(lapelGeo, jacketMat);
    lapelR.position.set(0.11, 1.32, 0.165);
    lapelR.rotation.z = -0.18;
    this.bodyPivot.add(lapelL, lapelR);

    // Role detail: Gold Miami chain OR VCPD Brass Police Badge
    if (role === 'police') {
      const badge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 6)), goldMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(-0.14, 1.36, 0.185);
      this.bodyPivot.add(badge);
    } else {
      const chain = new THREE.Mesh(track(new THREE.TorusGeometry(0.095, 0.011, 6, 14, Math.PI)), goldMat);
      chain.rotation.z = Math.PI;
      chain.position.set(0, 1.46, 0.155);
      this.bodyPivot.add(chain);
    }

    // === NECK & SCULPTED HEAD ===
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 10)), skinMat);
    neck.position.y = 1.56;
    this.bodyPivot.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 1.72;
    this.bodyPivot.add(this.headGroup);

    // Smooth sculpted cranium + slightly tapered jaw
    const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.165, 14, 12)), skinMat);
    skull.scale.set(0.92, 1.08, 0.98);
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Subtle nose & ears for readable silhouette
    const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.026, 0.065, 6)), skinMat);
    nose.rotation.x = Math.PI / 2.2;
    nose.position.set(0, -0.01, 0.165);
    this.headGroup.add(nose);

    const earGeo = track(new THREE.SphereGeometry(0.036, 8, 6));
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.55, 1.15, 0.85);
    earL.position.set(-0.15, 0.0, -0.01);
    const earR = new THREE.Mesh(earGeo, skinMat);
    earR.scale.set(0.55, 1.15, 0.85);
    earR.position.set(0.15, 0.0, -0.01);
    this.headGroup.add(earL, earR);

    // Hair OR VCPD Peaked Police Cap
    if (role === 'police') {
      const capBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.15, 0.08, 12)), jacketMat);
      capBase.position.set(0, 0.12, 0);
      const capTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.155, 0.07, 12)), jacketMat);
      capTop.position.set(0, 0.18, -0.01);
      const capBrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.02, 0.14)), beltMat);
      capBrim.position.set(0, 0.095, 0.14);
      capBrim.rotation.x = 0.14;
      const capEmblem = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.05, 0.02)), goldMat);
      capEmblem.position.set(0, 0.155, 0.16);
      this.headGroup.add(capBase, capTop, capBrim, capEmblem);
    } else {
      // Sculpted 1980s Swept Miami Hair (top crown + back flow + side volume)
      const hairCrown = new THREE.Mesh(track(new THREE.SphereGeometry(0.175, 12, 10)), hairMat);
      hairCrown.scale.set(0.96, 0.72, 1.08);
      hairCrown.position.set(0, 0.095, -0.015);
      const hairWave = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.068, 0.16, 6, 8)), hairMat);
      hairWave.rotation.z = Math.PI / 2;
      hairWave.position.set(0, 0.135, 0.075);
      const hairBack = new THREE.Mesh(track(new THREE.SphereGeometry(0.15, 10, 8)), hairMat);
      hairBack.scale.set(0.96, 0.92, 0.78);
      hairBack.position.set(0, 0.01, -0.085);
      this.headGroup.add(hairCrown, hairWave, hairBack);
    }

    // 1980s Chrome-Framed Aviator Sunglasses
    const lensGeo = track(new THREE.BoxGeometry(0.105, 0.062, 0.025));
    const lensL = new THREE.Mesh(lensGeo, shadesLensMat);
    lensL.position.set(-0.064, 0.024, 0.154);
    const lensR = new THREE.Mesh(lensGeo, shadesLensMat);
    lensR.position.set(0.064, 0.024, 0.154);
    const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.014, 0.022)), shadesFrameMat);
    bridge.position.set(0, 0.048, 0.158);
    this.headGroup.add(lensL, lensR, bridge);

    // === ARTICULATED ARMS (Upper sleeve + rolled forearm + hand) ===
    const upperArmGeo = track(new THREE.CapsuleGeometry(0.072, 0.22, 6, 8));
    const forearmGeo = track(new THREE.CapsuleGeometry(0.058, 0.21, 6, 8));
    const handGeo = track(new THREE.SphereGeometry(0.056, 8, 8));

    const buildArm = (xOffset) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 1.44, 0);

      const upper = new THREE.Mesh(upperArmGeo, jacketMat);
      upper.position.y = -0.15;
      upper.castShadow = true;

      // Rolled 80s Miami Vice blazer sleeves show forearm skin!
      const fore = new THREE.Mesh(forearmGeo, role === 'police' ? jacketMat : skinMat);
      fore.position.set(0, -0.4, 0.02);
      fore.rotation.x = -0.08;
      fore.castShadow = true;

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(0, -0.56, 0.04);

      pivot.add(upper, fore, hand);
      return pivot;
    };

    this.leftArm = buildArm(-0.34);
    this.rightArm = buildArm(0.34);
    this.bodyPivot.add(this.leftArm, this.rightArm);

    // === DETAILED 3D WEAPONS IN RIGHT HAND ===
    const gunMetal = track(
      new THREE.MeshStandardMaterial({ color: '#1e1b2e', metalness: 0.82, roughness: 0.24 })
    );
    const gunAccent = track(
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.2 })
    );
    const gunNeon = track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.5,
      })
    );

    // Vice 9mm Pistol
    this.pistolMesh = new THREE.Group();
    this.pistolMesh.position.set(0, -0.56, 0.1);
    const pSlide = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.082, 0.3)), gunMetal);
    pSlide.position.set(0, 0.04, 0.11);
    const pBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 8)), gunAccent);
    pBarrel.rotation.x = Math.PI / 2;
    pBarrel.position.set(0, 0.045, 0.27);
    const pGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.14, 0.08)), gunMetal);
    pGrip.position.set(0, -0.045, 0.0);
    pGrip.rotation.x = 0.2;
    this.pistolMesh.add(pSlide, pBarrel, pGrip);
    this.pistolMesh.visible = false;
    this.rightArm.add(this.pistolMesh);

    // Neon SMG (Mac-10 style)
    this.smgMesh = new THREE.Group();
    this.smgMesh.position.set(0, -0.56, 0.12);
    const sBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.12, 0.42)), gunMetal);
    sBody.position.set(0, 0.045, 0.15);
    const sBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 8)), gunAccent);
    sBarrel.rotation.x = Math.PI / 2;
    sBarrel.position.set(0, 0.05, 0.42);
    const sMag = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.25, 0.075)), gunMetal);
    sMag.position.set(0, -0.11, 0.15);
    const sTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.105, 0.024, 0.28)), gunNeon);
    sTrim.position.set(0, 0.085, 0.16);
    this.smgMesh.add(sBody, sBarrel, sMag, sTrim);
    this.smgMesh.visible = false;
    this.rightArm.add(this.smgMesh);

    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, -0.52, 0.56);
    this.rightArm.add(this.muzzleAnchor);

    // === ARTICULATED LEGS (Tapered Thigh + Calf + Layered 80s Sneakers) ===
    const thighGeo = track(new THREE.CapsuleGeometry(0.095, 0.26, 6, 10));
    const calfGeo = track(new THREE.CapsuleGeometry(0.078, 0.27, 6, 10));
    const shoeUpperGeo = track(new THREE.BoxGeometry(0.16, 0.09, 0.27));
    const shoeSoleGeo = track(new THREE.BoxGeometry(0.17, 0.04, 0.29));

    const buildLeg = (xOffset) => {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0.8, 0);

      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.y = -0.18;
      thigh.castShadow = true;

      // Articulated knee joint for realistic running/walking stride!
      const knee = new THREE.Group();
      knee.position.set(0, -0.36, 0);

      const calf = new THREE.Mesh(calfGeo, pantsMat);
      calf.position.y = -0.15;
      calf.castShadow = true;

      const shoe = new THREE.Mesh(shoeUpperGeo, shoesMat);
      shoe.position.set(0, -0.35, 0.05);
      const sole = new THREE.Mesh(shoeSoleGeo, soleMat);
      sole.position.set(0, -0.41, 0.05);

      knee.add(calf, shoe, sole);
      hip.add(thigh, knee);
      hip.userData.knee = knee;
      return hip;
    };

    this.leftLeg = buildLeg(-0.13);
    this.rightLeg = buildLeg(0.13);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Soft contact shadow
    const shadowGeo = track(new THREE.CircleGeometry(0.42, 18));
    const shadowMat = track(
      new THREE.MeshBasicMaterial({ color: 0x05020d, transparent: true, opacity: 0.36, depthWrite: false })
    );
    const blobShadow = new THREE.Mesh(shadowGeo, shadowMat);
    blobShadow.rotation.x = -Math.PI / 2;
    blobShadow.position.y = 0.025;
    this.group.add(blobShadow);

    this.nameTag = null;
    if (!isLocal && role !== 'citizen') {
      this._attachNameTag(nickname, isHost, palette.accent);
    }

    // Upgrade seamlessly to real skeletal-animated 3D human (.glb) as soon as loaded
    this.glbMixer = null;
    this.glbActions = null;
    this.glbCurrentAnim = 'idle';
    this.glbRoot = null;
    this._disposed = false;

    assetLoader
      .createRiggedCharacter(palette.jacket)
      .then(({ root, mixer, actions }) => {
        if (this._disposed) return;
        this.glbRoot = root;
        this.glbMixer = mixer;
        this.glbActions = actions;
        this.group.add(root);
        // Hide procedural fallback body once real skeletal 3D character mounts
        this.bodyPivot.visible = false;
      })
      .catch(() => {
        // Keep sculpted procedural fallback cleanly if GLB fails
      });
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
    if (this.glbMixer && this.glbActions) {
      const targetKey =
        animState === 'sprint'
          ? 'sprint'
          : animState === 'walk'
          ? 'walk'
          : 'idle';
      if (targetKey !== this.glbCurrentAnim && this.glbActions[targetKey]) {
        const prev = this.glbActions[this.glbCurrentAnim];
        const next = this.glbActions[targetKey];
        if (prev) prev.fadeOut(0.18);
        next.reset().fadeIn(0.18).play();
        this.glbCurrentAnim = targetKey;
      }
      this.glbMixer.update(dt);
      return;
    }

    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
    }

    const holdingGun = this.weaponId === 'pistol' || this.weaponId === 'smg';

    if (animState === 'walk' || animState === 'sprint') {
      const speed = animState === 'sprint' ? 13.5 : 8.2;
      const amp = animState === 'sprint' ? 0.78 : 0.45;
      this.animTime += dt * speed;

      const swing = Math.sin(this.animTime) * amp;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      // Natural knee bend when leg swings backward
      if (this.leftLeg.userData.knee) {
        this.leftLeg.userData.knee.rotation.x = Math.max(0, -swing * 1.05);
      }
      if (this.rightLeg.userData.knee) {
        this.rightLeg.userData.knee.rotation.x = Math.max(0, swing * 1.05);
      }
      this.leftArm.rotation.x = -swing * 0.78;
      this.rightArm.rotation.x = holdingGun ? -1.42 : swing * 0.78;
      this.bodyPivot.position.y = Math.abs(Math.sin(this.animTime)) * (animState === 'sprint' ? 0.08 : 0.035);
      this.bodyPivot.rotation.x = animState === 'sprint' ? 0.11 : 0.03;
      this.bodyPivot.rotation.y = Math.sin(this.animTime) * 0.04;
    } else if (animState === 'jump') {
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.42, dt * 12);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.28, dt * 12);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -0.62, dt * 12);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? -1.42 : -0.62,
        dt * 12
      );
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.05, dt * 10);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.06, dt * 10);
    } else {
      this.animTime += dt * 2.1;
      const breath = Math.sin(this.animTime) * 0.025;
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, dt * 10);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, dt * 10);
      if (this.leftLeg.userData.knee) {
        this.leftLeg.userData.knee.rotation.x = THREE.MathUtils.lerp(this.leftLeg.userData.knee.rotation.x, 0, dt * 10);
      }
      if (this.rightLeg.userData.knee) {
        this.rightLeg.userData.knee.rotation.x = THREE.MathUtils.lerp(this.rightLeg.userData.knee.rotation.x, 0, dt * 10);
      }
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, breath, dt * 10);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? -1.45 : -breath,
        dt * 10
      );
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, Math.abs(breath) * 0.4, dt * 8);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0, dt * 10);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, 0, dt * 10);
    }

    if (this.attackTimer > 0) {
      const k = Math.sin((this.attackTimer / 0.22) * Math.PI);
      if (holdingGun) {
        this.rightArm.rotation.x = -1.45 - k * 0.3;
      } else {
        this.rightArm.rotation.x = -1.65 * k;
      }
    }
  }

  dispose() {
    this._disposed = true;
    if (this.glbMixer) {
      this.glbMixer.stopAllAction();
      this.glbMixer = null;
    }
    if (this.nameTag) {
      this.nameTag.texture.dispose();
      this.nameTag.material.dispose();
    }
    for (const d of this.disposables) {
      d.dispose?.();
    }
  }
}
