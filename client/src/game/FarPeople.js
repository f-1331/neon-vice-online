import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// A passer-by is some 25 draw calls. From here on they are all drawn at once instead, as copies of one
// plain figure that takes each one's own clothes, skin, hair and stride.
const FAR_FROM = 34;
const NEAR_AGAIN = 30; // a gap between the two, or a person at the border would flip every frame
const NORMAL_VIEW = Math.tan((30 * Math.PI) / 180);
const MAX_PEOPLE = 128;

// What colours a part, and who has it: skirts and long hair are folded away on the others
const TOP = 0, SKIN = 1, HAIR = 2, THIGH = 3, CALF = 4, FOREARM = 5, SHOE = 6, SKIRT = 7, LONG_HAIR = 8;

function part(geometry, slot, x, y, z, swing = 0, pivot = 0) {
  const g = geometry.translate(x, y, z).toNonIndexed();
  geometry.dispose();
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const limb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) limb.set([slot, swing, pivot], i * 3);
  g.setAttribute('limb', new THREE.BufferAttribute(limb, 3));
  return g;
}

export function personShape() {
  const tube = (top, bottom, height) => new THREE.CylinderGeometry(top, bottom, height, 7, 1);
  const parts = [
    part(tube(0.19, 0.14, 0.4).scale(1, 1, 0.62), TOP, 0, 1.24, 0),
    part(tube(0.14, 0.155, 0.18).scale(1, 1, 0.7), TOP, 0, 0.97, 0),
    part(tube(0.05, 0.055, 0.12), SKIN, 0, 1.48, 0),
    part(new THREE.IcosahedronGeometry(0.115, 1).scale(0.88, 1.12, 1), SKIN, 0, 1.63, 0.01),
    part(new THREE.IcosahedronGeometry(0.122, 1).scale(0.92, 0.85, 1), HAIR, 0, 1.69, -0.025),
    part(new THREE.BoxGeometry(0.2, 0.26, 0.07), LONG_HAIR, 0, 1.54, -0.085),
    part(new THREE.CylinderGeometry(0.15, 0.24, 0.36, 9, 1), SKIRT, 0, 0.84, 0),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part(tube(0.082, 0.06, 0.44), THIGH, side * 0.1, 0.71, 0, side, 0.925),
      part(tube(0.058, 0.042, 0.42), CALF, side * 0.1, 0.29, 0, side, 0.925),
      part(new THREE.BoxGeometry(0.09, 0.08, 0.25), SHOE, side * 0.1, 0.045, 0.04, side, 0.925),
      part(tube(0.058, 0.046, 0.32), TOP, side * 0.235, 1.26, 0, -side, 1.4),
      part(tube(0.043, 0.034, 0.32), FOREARM, side * 0.25, 0.95, 0.02, -side, 1.4)
    );
  }
  const shape = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return shape;
}

function peopleMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  material.onBeforeCompile = (shader) => {
    // who: stride, bare legs (1 = below the knee, 2 = all), long sleeves, 1 = long hair + 2 = skirt
    shader.vertexShader = `attribute vec3 limb;\nattribute vec4 who;\nattribute vec3 skin;\nattribute vec3 hair;\nattribute vec3 legs;\n${shader.vertexShader
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float bend = who.x * limb.y;
        mat2 swing = mat2(cos(bend), sin(bend), -sin(bend), cos(bend));
        objectNormal.yz = swing * objectNormal.yz;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y -= limb.z;
        transformed.yz = swing * transformed.yz;
        transformed.y += limb.z;
        if ((limb.x > 6.5 && limb.x < 7.5 && who.w < 1.5) || (limb.x > 7.5 && mod(who.w, 2.0) < 0.5)) transformed = vec3(0.0, 1.0, 0.0);`
      )
      .replace(
        '#include <color_vertex>',
        `vColor.rgb = limb.x < 0.5 ? instanceColor : limb.x < 1.5 ? skin : limb.x < 2.5 ? hair
          : limb.x < 3.5 ? (who.y > 1.5 ? skin : legs) : limb.x < 4.5 ? (who.y > 0.5 ? skin : legs)
          : limb.x < 5.5 ? (who.z > 0.5 ? instanceColor : skin) : limb.x < 6.5 ? vec3(0.85) : limb.x < 7.5 ? instanceColor : hair;`
      )}`;
  };
  return material;
}

const _m = new THREE.Matrix4();
const _s = new THREE.Matrix4();
const _flat = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0.025, 0);

export class FarPeople {
  constructor(scene, shadowMaterial) {
    this.scene = scene;
    const shape = personShape();
    for (const [name, size] of [['who', 4], ['skin', 3], ['hair', 3], ['legs', 3]]) {
      shape.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEOPLE * size), size));
    }
    this.body = new THREE.InstancedMesh(shape, peopleMaterial(), MAX_PEOPLE);
    this.body.setColorAt(0, new THREE.Color()); // the shader must know from the start that copies have colours
    this.shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 10), shadowMaterial, MAX_PEOPLE);
    for (const mesh of [this.body, this.shadow]) {
      mesh.frustumCulled = false; // each copy is culled before it is added
      mesh.count = 0;
      mesh.visible = false;
      scene.add(mesh);
    }
  }

  // Only passers-by on their feet: a player, a guard or somebody lying down is always drawn in full
  offer(o) {
    if (o.rig.streetColors) o.rig.group.farPerson = Math.abs(o.rig.bodyPivot.rotation.x) < 0.5 && o.rig.weaponId === 'fists' ? o.rig : null;
  }

  begin() {
    this.body.count = 0;
  }

  // True when this person is drawn as a copy, so the caller hides the real one
  take(group, camera) {
    const rig = group.farPerson;
    if (!rig) return false;
    const zoom = Math.min(1, Math.tan((camera.fov * Math.PI) / 360) / NORMAL_VIEW);
    const far = group.position.distanceTo(camera.position) * zoom >= (group._far ? NEAR_AGAIN : FAR_FROM);
    if (!far || this.body.count >= MAX_PEOPLE) return (group._far = false);
    const i = this.body.count++;
    const { top, skin, hair, legs, who } = rig.streetColors;
    const at = this.body.geometry.attributes;
    _m.compose(group.position, group.quaternion, group.scale);
    this.body.setMatrixAt(i, _m);
    this.shadow.setMatrixAt(i, _s.multiplyMatrices(_m, _flat));
    this.body.setColorAt(i, top);
    skin.toArray(at.skin.array, i * 3);
    hair.toArray(at.hair.array, i * 3);
    legs.toArray(at.legs.array, i * 3);
    at.who.setXYZW(i, rig.rightLeg.rotation.x, ...who);
    return (group._far = true);
  }

  end() {
    const { body, shadow } = this;
    shadow.count = body.count;
    body.visible = shadow.visible = body.count > 0;
    if (!body.visible) return;
    for (const name of ['who', 'skin', 'hair', 'legs']) body.geometry.attributes[name].needsUpdate = true;
    body.instanceMatrix.needsUpdate = body.instanceColor.needsUpdate = shadow.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.body.material.dispose(); // the shadow's is shared by all characters
    for (const mesh of [this.body, this.shadow]) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }
}
