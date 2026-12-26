import * as THREE from 'three';
import { CharacterRig } from './CharacterMesh';

// Procedural 3D VCPD Police Cruiser, Armored SWAT Truck, & Uniformed Police Officer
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
    const whiteMat = track(
      new THREE.MeshStandardMaterial({ color: isSwat ? '#141824' : '#f1f5f9', roughness: 0.32, metalness: 0.35 })
    );
    const navyMat = track(
      new THREE.MeshStandardMaterial({ color: isSwat ? '#090d16' : '#172554', roughness: 0.4, metalness: 0.3 })
    );
    const glassMat = track(
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.15, metalness: 0.85 })
    );
    const stripeMat = track(
      new THREE.MeshStandardMaterial({
        color: isSwat ? '#38bdf8' : '#2563eb',
        emissive: isSwat ? '#0284c7' : '#1d4ed8',
        emissiveIntensity: 0.45,
      })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 })
    );

    this.redLightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#ff1e42',
        emissive: '#ff1e42',
        emissiveIntensity: 0.4,
      })
    );
    this.blueLightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#00a2ff',
        emissive: '#00a2ff',
        emissiveIntensity: 0.4,
      })
    );

    const bodyH = isSwat ? 1.15 : 0.62;
    const bodyL = isSwat ? 5.1 : 4.55;
    const bodyW = isSwat ? 2.25 : 2.06;

    // Lower hull
    const lower = new THREE.Mesh(track(new THREE.BoxGeometry(bodyW, bodyH, bodyL)), navyMat);
    lower.position.y = 0.35 + bodyH / 2;
    lower.castShadow = true;
    lower.receiveShadow = true;
    this.group.add(lower);

    // Doors white panel & VCPD stripe
    const doorBand = new THREE.Mesh(track(new THREE.BoxGeometry(bodyW + 0.04, 0.32, bodyL * 0.52)), whiteMat);
    doorBand.position.set(0, 0.72, -0.05);
    const sideStripe = new THREE.Mesh(track(new THREE.BoxGeometry(bodyW + 0.06, 0.09, bodyL * 0.92)), stripeMat);
    sideStripe.position.set(0, 0.68, 0);
    this.group.add(doorBand, sideStripe);

    if (!isSwat) {
      // Classic 80s Sedan Cabin
      const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 0.56, 2.08)), whiteMat);
      cabin.position.set(0, 1.24, -0.12);
      cabin.castShadow = true;
      const windows = new THREE.Mesh(track(new THREE.BoxGeometry(1.86, 0.36, 1.72)), glassMat);
      windows.position.set(0, 1.24, -0.1);
      this.group.add(cabin, windows);
    } else {
      // Armored SWAT windshield visor
      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(2.02, 0.36, 0.12)), glassMat);
      visor.position.set(0, 1.38, 1.95);
      this.group.add(visor);
    }

    // Steel Front Pushbar Bullbar
    const bullbar = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.38, 0.18)), chromeMat);
    bullbar.position.set(0, 0.58, bodyL / 2 + 0.1);
    this.group.add(bullbar);

    // Flashing Roof Lightbar (Red Left + Blue Right)
    const barY = isSwat ? 1.6 : 1.6;
    const barBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.32, 0.08, 0.24)), chromeMat);
    barBase.position.set(0, barY, 0.05);
    const redBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.15, 0.22)), this.redLightMat);
    redBar.position.set(-0.34, barY + 0.1, 0.05);
    const blueBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.15, 0.22)), this.blueLightMat);
    blueBar.position.set(0.34, barY + 0.1, 0.05);
    this.group.add(barBase, redBar, blueBar);

    // Headlights & Taillights
    const headMat = track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6cc', emissiveIntensity: 1.8 })
    );
    const tailMat = track(
      new THREE.MeshStandardMaterial({ color: '#ff1f4b', emissive: '#ff1f4b', emissiveIntensity: 1.5 })
    );
    const headL = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.15, 0.08)), headMat);
    headL.position.set(-0.65, 0.72, bodyL / 2 + 0.02);
    const headR = headL.clone();
    headR.position.x = 0.65;
    const tailBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.86, 0.16, 0.08)), tailMat);
    tailBar.position.set(0, 0.74, -bodyL / 2 - 0.02);
    this.group.add(headL, headR, tailBar);

    // 4 Wheels
    const tireGeo = track(new THREE.CylinderGeometry(0.39, 0.39, 0.28, 12));
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10));
    rimGeo.rotateZ(Math.PI / 2);
    const tireMat = track(new THREE.MeshStandardMaterial({ color: '#111118', roughness: 0.9 }));

    for (const [wx, wz] of [
      [-bodyW / 2 - 0.02, 1.45],
      [bodyW / 2 + 0.02, 1.45],
      [-bodyW / 2 - 0.02, -1.42],
      [bodyW / 2 + 0.02, -1.42],
    ]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.39, wz);
      wg.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, chromeMat));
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
      this.flashClock += dt * 12;
      const redPhase = Math.sin(this.flashClock) > 0;
      this.redLightMat.emissiveIntensity = redPhase ? 4.2 : 0.25;
      this.blueLightMat.emissiveIntensity = redPhase ? 0.25 : 4.2;
    } else {
      this.redLightMat.emissiveIntensity = 0.35;
      this.blueLightMat.emissiveIntensity = 0.35;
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
