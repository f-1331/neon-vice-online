import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CharacterRig } from '../game/CharacterMesh';

const PREVIEW_W = 96;
const PREVIEW_H = 120;

export default function CharacterPreview3D({ outfitId }) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const rigRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Initialize compact Three.js preview renderer, lights, and neon pedestal once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(PREVIEW_W, PREVIEW_H);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = `${PREVIEW_W}px`;
    canvas.style.height = `${PREVIEW_H}px`;
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(34, PREVIEW_W / PREVIEW_H, 0.1, 20);
    camera.position.set(0, 1.06, 3.65);
    camera.lookAt(0, 0.96, 0);

    // 1986 Miami Vice studio lighting: warm key + hot pink & electric cyan rim lights
    const hemi = new THREE.HemisphereLight('#ffe0f5', '#1b0b36', 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff5e6', 1.35);
    keyLight.position.set(1.8, 3.2, 3.0);
    scene.add(keyLight);

    const pinkRim = new THREE.PointLight('#ff2a85', 4.2, 8);
    pinkRim.position.set(-1.9, 1.75, -1.3);
    scene.add(pinkRim);

    const cyanRim = new THREE.PointLight('#00f0ff', 4.2, 8);
    cyanRim.position.set(1.9, 1.45, -1.2);
    scene.add(cyanRim);

    // Subtle glowing neon turntable ring under character's feet
    const ringGeo = new THREE.RingGeometry(0.42, 0.52, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#00f0ff',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const discGeo = new THREE.CircleGeometry(0.42, 32);
    const discMat = new THREE.MeshBasicMaterial({
      color: '#ff2a85',
      transparent: true,
      opacity: 0.16,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.005;
    scene.add(disc);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const rig = rigRef.current;
      if (rig) {
        rig.group.rotation.y += dt * 0.85;
        rig.updateAnimation?.('idle', dt);
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      if (rigRef.current) {
        scene.remove(rigRef.current.group);
        rigRef.current.dispose?.();
        rigRef.current = null;
      }
      scene.remove(ring, disc, hemi, keyLight, pinkRim, cyanRim);
      ringGeo.dispose();
      ringMat.dispose();
      discGeo.dispose();
      discMat.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
      sceneRef.current = null;
    };
  }, []);

  // Swap CharacterRig immediately when outfit changes and dispose previous rig
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || webglFailed) return undefined;

    const prevYaw = rigRef.current ? rigRef.current.group.rotation.y : -0.35;
    if (rigRef.current) {
      scene.remove(rigRef.current.group);
      rigRef.current.dispose?.();
      rigRef.current = null;
    }

    const nextRig = new CharacterRig({
      nickname: '',
      outfitId,
      isLocal: true,
    });
    nextRig.group.rotation.y = prevYaw;
    scene.add(nextRig.group);
    rigRef.current = nextRig;

    return () => {
      if (rigRef.current === nextRig) {
        scene.remove(nextRig.group);
        nextRig.dispose?.();
        rigRef.current = null;
      }
    };
  }, [outfitId, webglFailed]);

  return (
    <div
      ref={containerRef}
      style={{ width: PREVIEW_W, height: PREVIEW_H }}
      className="relative rounded-xl bg-gradient-to-b from-[#1f0d3e] via-[#120826] to-[#090616] border border-[#00f0ff]/35 flex items-center justify-center shrink-0 overflow-hidden shadow-inner"
      aria-label="3D Character Preview"
    >
      {webglFailed && (
        <span className="text-[10px] font-mono text-cyan-200/70 text-center px-2">
          3D Preview
        </span>
      )}
    </div>
  );
}
