import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NIGHT_FILL } from './PeopleBody.js';

// A passer-by is some 25 draw calls. From here on they are all drawn at once instead, as copies of one
// plain figure that takes each one's own clothes, skin, hair and stride.
const FAR_FROM = 34;
const NEAR_AGAIN = 30; // a gap between the two, or a person at the border would flip every frame
const NORMAL_VIEW = Math.tan((30 * Math.PI) / 180);
const MAX_PEOPLE = 128;

// What colours a part, and who has it: skirts, long hair and hats are folded away on the others
const TOP = 0, SKIN = 1, HAIR = 2, THIGH = 3, CALF = 4, FOREARM = 5, SHOE = 6, SKIRT = 7, LONG_HAIR = 8, UPPER_ARM = 9, HAT = 10;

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

// An open tube through rings, highest first: [height, half width, half depth, across, forward].
// Its ends are always inside another part, so they have no caps.
function loft(rows, sides) {
  const points = [];
  const index = [];
  rows.forEach(([y, rx, rz, x = 0, z = 0], i) => {
    for (let j = 0; j < sides; j++) {
      const a = ((j + 0.5) / sides) * Math.PI * 2;
      points.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz);
      if (i === rows.length - 1) continue;
      const p = i * sides + j;
      const q = i * sides + ((j + 1) % sides);
      index.push(p, q, p + sides, q, q + sides, p + sides);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function personShape() {
  const parts = [
    part(loft([[1.525, 0.055, 0.05], [1.465, 0.165, 0.085], [1.36, 0.168, 0.11], [1.18, 0.132, 0.088], [1.0, 0.145, 0.096]], 8), TOP, 0, 0, 0),
    part(loft([[1.02, 0.146, 0.097], [0.93, 0.162, 0.112], [0.855, 0.1, 0.08]], 8), THIGH, 0, 0, 0),
    part(loft([[1.57, 0.048, 0.048], [1.47, 0.056, 0.056]], 5), SKIN, 0, 0, 0),
    part(new THREE.IcosahedronGeometry(0.115, 1).scale(0.88, 1.12, 1), SKIN, 0, 1.63, 0.01),
    part(new THREE.IcosahedronGeometry(0.122, 1).scale(0.92, 0.85, 1), HAIR, 0, 1.69, -0.025),
    part(new THREE.BoxGeometry(0.2, 0.26, 0.07), LONG_HAIR, 0, 1.54, -0.085),
    part(new THREE.CylinderGeometry(0.15, 0.23, 0.38, 9, 1, true), SKIRT, 0, 0.85, 0),
    part(new THREE.CylinderGeometry(0.085, 0.128, 0.09, 9, 1), HAT, 0, 1.78, -0.005),
  ];
  for (const side of [-1, 1]) {
    const leg = side * 0.096;
    const arm = (rows, x) => loft(rows.map(([y, rx, rz, out, z]) => [y, rx, rz, side * (x + out), z]), rows.sides);
    const ringed = (sides, rows) => Object.assign(rows, { sides });
    parts.push(
      part(loft([[0.93, 0.082, 0.086, leg], [0.72, 0.07, 0.074, leg], [0.495, 0.048, 0.056, leg]], 6), THIGH, 0, 0, 0, side, 0.925),
      part(loft([[0.505, 0.048, 0.056, leg], [0.37, 0.061, 0.07, leg, -0.012], [0.1, 0.03, 0.034, leg]], 6), CALF, 0, 0, 0, side, 0.925),
      part(new THREE.BoxGeometry(0.1, 0.1, 0.26), SHOE, leg, 0.055, 0.04, side, 0.925),
      part(arm(ringed(5, [[1.48, 0.028, 0.035, -0.035, 0], [1.425, 0.054, 0.056, 0, 0], [1.31, 0.042, 0.048, 0.008, 0], [1.18, 0.032, 0.037, 0.012, 0]]), 0.19), UPPER_ARM, 0, 0, 0, -side, 1.4),
      part(arm(ringed(5, [[1.19, 0.032, 0.037, 0, 0], [1.11, 0.044, 0.043, 0.004, 0.005], [0.92, 0.02, 0.029, 0.01, 0.025]]), 0.202), FOREARM, 0, 0, 0, -side, 1.4),
      part(arm(ringed(4, [[0.935, 0.018, 0.028, 0, 0], [0.875, 0.022, 0.042, 0, 0.012], [0.805, 0.006, 0.022, -0.006, 0.012]]), 0.212), SKIN, 0, 0, 0, -side, 1.4)
    );
  }
  const shape = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return shape;
}

// Each copy's own colours beside its top, which is the instance colour
const COLOURS = ['skin', 'hair', 'legs', 'shoe', 'hat'];

function peopleMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  material.onBeforeCompile = (shader) => {
    // who: stride, bare legs (1 = below the knee, 2 = all), sleeves (0 none, 1 short, 2 long),
    // flags: 1 long hair, 2 skirt, 4 the skirt is a dress in the top's colour, 8 hat
    shader.vertexShader = `attribute vec3 limb;\nattribute vec4 who;\n${COLOURS.map((c) => `attribute vec3 ${c};\n`).join('')}${shader.vertexShader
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
        if ((slot == ${SKIRT} && mod(who.w, 4.0) < 2.0) || (slot == ${LONG_HAIR} && mod(who.w, 2.0) < 1.0) || (slot == ${HAT} && who.w < 8.0)) transformed = vec3(0.0, 1.0, 0.0);`
      )
      .replace(
        '#include <color_vertex>',
        `int slot = int(limb.x + 0.5); // colours are set before the shape is
        vColor.rgb = slot == ${SKIN} ? skin : slot == ${HAIR} || slot == ${LONG_HAIR} ? hair
          : slot == ${THIGH} ? (who.y > 1.5 ? skin : legs) : slot == ${CALF} ? (who.y > 0.5 ? skin : legs)
          : slot == ${FOREARM} ? (who.z > 1.5 ? instanceColor : skin) : slot == ${UPPER_ARM} ? (who.z > 0.5 ? instanceColor : skin)
          : slot == ${SHOE} ? shoe : slot == ${HAT} ? hat : slot == ${SKIRT} && mod(who.w, 8.0) < 4.0 ? legs : instanceColor;`
      )}`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', NIGHT_FILL);
  };
  return material;
}

const _m = new THREE.Matrix4();
const _s = new THREE.Matrix4();
const _size = new THREE.Vector3();
const _wide = new THREE.Vector3();
const _flat = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0.025, 0);

export class FarPeople {
  constructor(scene, shadowMaterial) {
    this.scene = scene;
    const shape = personShape();
    for (const [name, size] of [['who', 4], ...COLOURS.map((c) => [c, 3])]) {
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
    const { top, who, width } = rig.streetColors;
    const at = this.body.geometry.attributes;
    _m.compose(group.position, group.quaternion, _size.copy(group.scale).multiply(_wide.set(width, 1, width)));
    this.body.setMatrixAt(i, _m);
    this.shadow.setMatrixAt(i, _s.multiplyMatrices(_m, _flat));
    this.body.setColorAt(i, top);
    for (const c of COLOURS) rig.streetColors[c]?.toArray(at[c].array, i * 3);
    at.who.setXYZW(i, rig.rightLeg.rotation.x, ...who);
    return (group._far = true);
  }

  end() {
    const { body, shadow } = this;
    shadow.count = body.count;
    body.visible = shadow.visible = body.count > 0;
    if (!body.visible) return;
    for (const name of ['who', ...COLOURS]) body.geometry.attributes[name].needsUpdate = true;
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
