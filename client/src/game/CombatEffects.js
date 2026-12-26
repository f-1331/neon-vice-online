import * as THREE from 'three';

// Lightweight pooled/timed VFX: glowing neon tracers, muzzle flashes, hit sparks & drift puffs
export class CombatEffects {
  constructor(scene) {
    this.scene = scene;
    this.effects = [];

    this.flashGeo = new THREE.SphereGeometry(0.24, 6, 6);
    this.sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.smokeGeo = new THREE.SphereGeometry(0.28, 6, 6);
  }

  spawnTracer(origin, hitPoint, weaponId) {
    if (weaponId === 'fists') return;

    const color = weaponId === 'smg' ? 0x00f0ff : 0xffd166;
    const pts = [
      new THREE.Vector3(origin.x, origin.y, origin.z),
      new THREE.Vector3(hitPoint.x, hitPoint.y, hitPoint.z),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.effects.push({ mesh: line, mat, geo, life: 0.09, maxLife: 0.09, kind: 'tracer' });

    // Muzzle flash burst at origin
    const fMat = new THREE.MeshBasicMaterial({
      color: weaponId === 'smg' ? 0x7ef9ff : 0xffe484,
      transparent: true,
      opacity: 0.95,
    });
    const flash = new THREE.Mesh(this.flashGeo, fMat);
    flash.position.set(origin.x, origin.y, origin.z);
    this.scene.add(flash);
    this.effects.push({ mesh: flash, mat: fMat, life: 0.06, maxLife: 0.06, kind: 'flash' });

    // Impact sparks at hitPoint
    for (let i = 0; i < 4; i++) {
      const sMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff2a85 : 0xffd166,
        transparent: true,
        opacity: 1,
      });
      const spark = new THREE.Mesh(this.sparkGeo, sMat);
      spark.position.set(hitPoint.x, hitPoint.y, hitPoint.z);
      this.scene.add(spark);
      this.effects.push({
        mesh: spark,
        mat: sMat,
        vx: (Math.random() - 0.5) * 6,
        vy: 1.5 + Math.random() * 4,
        vz: (Math.random() - 0.5) * 6,
        life: 0.24,
        maxLife: 0.24,
        kind: 'spark',
      });
    }
  }

  spawnDriftPuff(x, z, neonHex = '#ff2a85') {
    const mat = new THREE.MeshBasicMaterial({
      color: neonHex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(this.smokeGeo, mat);
    puff.position.set(x, 0.22, z);
    this.scene.add(puff);
    this.effects.push({
      mesh: puff,
      mat,
      vx: (Math.random() - 0.5) * 1.4,
      vy: 0.9 + Math.random() * 0.7,
      vz: (Math.random() - 0.5) * 1.4,
      life: 0.42,
      maxLife: 0.42,
      kind: 'smoke',
    });
  }

  update(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) {
        this.scene.remove(e.mesh);
        e.mat.dispose();
        if (e.geo) e.geo.dispose();
        this.effects.splice(i, 1);
        continue;
      }

      const ratio = e.life / e.maxLife;
      e.mat.opacity = ratio;

      if (e.kind === 'spark') {
        e.vy -= 14 * dt;
        e.mesh.position.x += e.vx * dt;
        e.mesh.position.y = Math.max(0.05, e.mesh.position.y + e.vy * dt);
        e.mesh.position.z += e.vz * dt;
      } else if (e.kind === 'smoke') {
        e.mesh.position.x += e.vx * dt;
        e.mesh.position.y += e.vy * dt;
        e.mesh.position.z += e.vz * dt;
        const s = 1 + (1 - ratio) * 2.2;
        e.mesh.scale.set(s, s, s);
      } else if (e.kind === 'flash') {
        const s = 0.6 + ratio * 1.1;
        e.mesh.scale.set(s, s, s);
      }
    }
  }

  dispose() {
    for (const e of this.effects) {
      this.scene.remove(e.mesh);
      e.mat.dispose();
      if (e.geo) e.geo.dispose();
    }
    this.effects = [];
    this.flashGeo.dispose();
    this.sparkGeo.dispose();
    this.smokeGeo.dispose();
  }
}
