import * as THREE from 'three';
import { getOutfitById } from '../config/outfits';

function createNameTagSprite(nickname, isHost, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(9, 6, 22, 0.78)';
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
  sprite.scale.set(2.2, 0.5, 1);
  sprite.position.set(0, 2.38, 0);
  return { sprite, texture, material };
}

export class CharacterRig {
  constructor({ nickname, outfitId, isLocal = false, isHost = false }) {
    this.outfit = getOutfitById(outfitId);
    this.isLocal = isLocal;
    this.nickname = nickname;
    this.isHost = isHost;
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

    const jacketMat = track(
      new THREE.MeshStandardMaterial({ color: this.outfit.jacket, roughness: 0.55, metalness: 0.08 })
    );
    const shirtMat = track(
      new THREE.MeshStandardMaterial({
        color: this.outfit.shirt,
        emissive: this.outfit.shirt,
        emissiveIntensity: 0.16,
        roughness: 0.5,
      })
    );
    const pantsMat = track(
      new THREE.MeshStandardMaterial({ color: this.outfit.pants, roughness: 0.72 })
    );
    const shoesMat = track(
      new THREE.MeshStandardMaterial({ color: this.outfit.shoes, roughness: 0.45 })
    );
    const skinMat = track(
      new THREE.MeshStandardMaterial({ color: this.outfit.skin, roughness: 0.65 })
    );
    const hairMat = track(
      new THREE.MeshStandardMaterial({ color: this.outfit.hair, roughness: 0.75 })
    );
    const shadesMat = track(
      new THREE.MeshStandardMaterial({ color: 0x0b0b14, roughness: 0.15, metalness: 0.85 })
    );

    // Torso
    const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.66, 0.3)), jacketMat);
    torso.position.y = 1.13;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    const shirt = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.6, 0.32)), shirtMat);
    shirt.position.y = 1.14;
    this.bodyPivot.add(shirt);

    // Head + Hair + Wayfarer Shades
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.66;
    this.bodyPivot.add(headGroup);

    const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.38, 0.36)), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    const hair = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 0.14, 0.4)), hairMat);
    hair.position.set(0, 0.17, -0.01);
    headGroup.add(hair);

    const backHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.22, 0.12)), hairMat);
    backHair.position.set(0, 0.05, -0.15);
    headGroup.add(backHair);

    const shades = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.09, 0.06)), shadesMat);
    shades.position.set(0, 0.03, 0.18);
    headGroup.add(shades);

    // Arms
    const armGeo = track(new THREE.BoxGeometry(0.18, 0.56, 0.2));
    const handGeo = track(new THREE.BoxGeometry(0.15, 0.14, 0.15));

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.39, 1.4, 0);
    const lArmMesh = new THREE.Mesh(armGeo, jacketMat);
    lArmMesh.position.y = -0.24;
    lArmMesh.castShadow = true;
    const lHand = new THREE.Mesh(handGeo, skinMat);
    lHand.position.y = -0.56;
    this.leftArm.add(lArmMesh, lHand);
    this.bodyPivot.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.39, 1.4, 0);
    const rArmMesh = new THREE.Mesh(armGeo, jacketMat);
    rArmMesh.position.y = -0.24;
    rArmMesh.castShadow = true;
    const rHand = new THREE.Mesh(handGeo, skinMat);
    rHand.position.y = -0.56;
    this.rightArm.add(rArmMesh, rHand);

    // Procedural 3D Weapons attached to right hand
    const gunMetal = track(
      new THREE.MeshStandardMaterial({ color: '#1e1b2e', metalness: 0.78, roughness: 0.28 })
    );
    const gunNeon = track(
      new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.5,
      })
    );

    // Pistol (slot 2)
    this.pistolMesh = new THREE.Group();
    this.pistolMesh.position.set(0, -0.56, 0.12);
    const pSlide = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.1, 0.32)), gunMetal);
    pSlide.position.set(0, 0.04, 0.1);
    const pGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.14, 0.09)), gunMetal);
    pGrip.position.set(0, -0.05, 0);
    this.pistolMesh.add(pSlide, pGrip);
    this.pistolMesh.visible = false;
    this.rightArm.add(this.pistolMesh);

    // Neon SMG (slot 3)
    this.smgMesh = new THREE.Group();
    this.smgMesh.position.set(0, -0.56, 0.14);
    const sBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.13, 0.42)), gunMetal);
    sBody.position.set(0, 0.04, 0.14);
    const sMag = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.24, 0.08)), gunMetal);
    sMag.position.set(0, -0.1, 0.14);
    const sTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.03, 0.28)), gunNeon);
    sTrim.position.set(0, 0.08, 0.15);
    this.smgMesh.add(sBody, sMag, sTrim);
    this.smgMesh.visible = false;
    this.rightArm.add(this.smgMesh);

    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, -0.52, 0.56);
    this.rightArm.add(this.muzzleAnchor);

    this.bodyPivot.add(this.rightArm);

    // Legs
    const legGeo = track(new THREE.BoxGeometry(0.22, 0.66, 0.24));
    const shoeGeo = track(new THREE.BoxGeometry(0.23, 0.14, 0.32));

    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.15, 0.78, 0);
    const lLegMesh = new THREE.Mesh(legGeo, pantsMat);
    lLegMesh.position.y = -0.33;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(shoeGeo, shoesMat);
    lShoe.position.set(0, -0.71, 0.04);
    this.leftLeg.add(lLegMesh, lShoe);
    this.bodyPivot.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.15, 0.78, 0);
    const rLegMesh = new THREE.Mesh(legGeo, pantsMat);
    rLegMesh.position.y = -0.33;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(shoeGeo, shoesMat);
    rShoe.position.set(0, -0.71, 0.04);
    this.rightLeg.add(rLegMesh, rShoe);
    this.bodyPivot.add(this.rightLeg);

    // Ground contact shadow
    const shadowGeo = track(new THREE.CircleGeometry(0.45, 16));
    const shadowMat = track(
      new THREE.MeshBasicMaterial({ color: 0x05020d, transparent: true, opacity: 0.38, depthWrite: false })
    );
    const blobShadow = new THREE.Mesh(shadowGeo, shadowMat);
    blobShadow.rotation.x = -Math.PI / 2;
    blobShadow.position.y = 0.025;
    this.group.add(blobShadow);

    this.nameTag = null;
    if (!isLocal) {
      this._attachNameTag(nickname, isHost);
    }
  }

  _attachNameTag(nickname, isHost) {
    if (this.nameTag) {
      this.group.remove(this.nameTag.sprite);
      this.nameTag.texture.dispose();
      this.nameTag.material.dispose();
    }
    this.nameTag = createNameTagSprite(nickname, isHost, this.outfit.accent);
    this.group.add(this.nameTag.sprite);
  }

  setHost(isHost) {
    if (this.isLocal || this.isHost === isHost) return;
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

    if (animState === 'walk' || animState === 'sprint') {
      const speed = animState === 'sprint' ? 13.5 : 8.5;
      const amp = animState === 'sprint' ? 0.82 : 0.48;
      this.animTime += dt * speed;

      const swing = Math.sin(this.animTime) * amp;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.85;
      this.rightArm.rotation.x = holdingGun ? -1.42 : swing * 0.85;
      this.bodyPivot.position.y = Math.abs(Math.sin(this.animTime)) * (animState === 'sprint' ? 0.09 : 0.04);
      this.bodyPivot.rotation.x = animState === 'sprint' ? 0.12 : 0.04;
    } else if (animState === 'jump') {
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.45, dt * 12);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.3, dt * 12);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -0.65, dt * 12);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? -1.42 : -0.65,
        dt * 12
      );
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.05, dt * 10);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.06, dt * 10);
    } else {
      this.animTime += dt * 2.2;
      const breath = Math.sin(this.animTime) * 0.025;
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, dt * 10);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, dt * 10);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, breath, dt * 10);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? -1.45 : -breath,
        dt * 10
      );
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, Math.abs(breath) * 0.4, dt * 8);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0, dt * 10);
    }

    // Punch or weapon recoil kick on right arm
    if (this.attackTimer > 0) {
      const k = Math.sin((this.attackTimer / 0.22) * Math.PI);
      if (holdingGun) {
        this.rightArm.rotation.x = -1.45 - k * 0.32;
      } else {
        this.rightArm.rotation.x = -1.65 * k;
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
