import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

// Centralized GLB Asset Loader with Draco decoding & instance cloning
class AssetLoader {
  constructor() {
    this.loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
    this.loader.setDRACOLoader(draco);

    this.cache = new Map();
    this.promises = new Map();
  }

  load(url) {
    if (this.cache.has(url)) return Promise.resolve(this.cache.get(url));
    if (this.promises.has(url)) return this.promises.get(url);

    const p = new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          this.cache.set(url, gltf);
          resolve(gltf);
        },
        undefined,
        (err) => {
          this.promises.delete(url);
          reject(err);
        }
      );
    });
    this.promises.set(url, p);
    return p;
  }

  preloadAll() {
    return Promise.allSettled([
      this.load('/models/character.glb'),
      this.load('/models/supercar.glb'),
    ]);
  }

  // Clones a rigged character GLB with independent Skeleton & AnimationMixer
  async createRiggedCharacter(tintHex) {
    const gltf = await this.load('/models/character.glb');
    const root = SkeletonUtils.clone(gltf.scene);

    // Normalize orientation & height (~1.85m facing +Z)
    root.scale.setScalar(1.02);
    root.rotation.y = Math.PI; // Soldier.glb faces -Z by default; rotate to +Z!

    const tintColor = new THREE.Color(tintHex || '#00e5ff');
    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material = child.material.clone();
          // Subtle Vice City outfit tint blended cleanly onto PBR character texture
          if (child.material.color) {
            child.material.color.lerp(tintColor, 0.35);
          }
          child.material.roughness = 0.55;
        }
      }
    });

    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of gltf.animations || []) {
      const name = clip.name.toLowerCase();
      if (name.includes('idle')) actions.idle = mixer.clipAction(clip);
      else if (name.includes('walk')) actions.walk = mixer.clipAction(clip);
      else if (name.includes('run')) actions.sprint = mixer.clipAction(clip);
    }

    if (actions.idle) actions.idle.play();
    return { root, mixer, actions };
  }

  // Clones the detailed Ferrari 458 GLB with custom clearcoat paint & wheel references
  async createSupercar(paintHex) {
    const gltf = await this.load('/models/supercar.glb');
    const root = gltf.scene.clone(true);
    // Ferrari.glb faces -Z by default; rotate 180 deg so local +Z is forward!
    root.rotation.y = Math.PI;
    root.scale.setScalar(0.98);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(paintHex || '#ff2a85'),
      metalness: 0.62,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b162c,
      metalness: 0.9,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
    });
    const detailsMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.18,
    });

    const wheels = [];
    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const name = (child.name || '').toLowerCase();
        const matName = (child.material?.name || '').toLowerCase();
        if (name === 'body' || matName.includes('body') || matName.includes('red')) {
          child.material = bodyMat;
        } else if (name === 'glass' || matName.includes('glass')) {
          child.material = glassMat;
        } else if (matName.includes('rim') || matName.includes('chrome')) {
          child.material = detailsMat;
        }
      }
      const objName = (child.name || '').toLowerCase();
      if (
        objName === 'wheel_fl' ||
        objName === 'wheel_fr' ||
        objName === 'wheel_rl' ||
        objName === 'wheel_rr'
      ) {
        wheels.push(child);
      }
    });

    return { root, bodyMat, wheels, disposables: [bodyMat, glassMat, detailsMat] };
  }
}

export const assetLoader = new AssetLoader();
