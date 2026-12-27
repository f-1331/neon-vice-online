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
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(14, 14, 292, 44, 22);
  } else {
    ctx.rect(14, 14, 292, 44);
  }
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

// ============================================================================
// PROCEDURAL ANATOMICAL & 1986 GARMENT GEOMETRY SCULPTORS (Shared for 60 FPS)
// ============================================================================

// Builds an athletic sculpted 1980s torso LatheGeometry (slim waist -> V-taper lats -> broad chest & shoulder slope)
function createAthleticTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.174, 0.01),  // Belt line
    new THREE.Vector2(0.178, 0.10),  // Lower obliques
    new THREE.Vector2(0.200, 0.22),  // Ribcage / serratus flare
    new THREE.Vector2(0.232, 0.36),  // Broad chest / lats
    new THREE.Vector2(0.242, 0.465), // Upper chest / shoulder yoke
    new THREE.Vector2(0.198, 0.54),  // Trapezius slope
    new THREE.Vector2(0.090, 0.57),  // Collar opening
    new THREE.Vector2(0.01, 0.57),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.16, 1.0, 0.73);

  // Subtle anatomical chest-forward & back-lat definition for realistic 3rd-person silhouette
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (y > 0.24 && y < 0.48) {
      const chestBell = Math.sin(((y - 0.24) / 0.24) * Math.PI);
      if (z > 0.04) {
        z += 0.016 * chestBell; // Defined pec contour
      } else if (z < -0.04) {
        // Subtle spine groove down center back, fuller shoulder blades on sides
        const blade = Math.sin(Math.min(1, Math.abs(x) / 0.19) * Math.PI);
        z -= 0.012 * chestBell * blade;
      }
    }
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted untucked 1986 Hawaiian shirt hem flare draping organically over belted jeans
function createHawaiianHemFlareGeometry() {
  const pts = [
    new THREE.Vector2(0.176, 0.145), // Blends seamlessly into waist
    new THREE.Vector2(0.186, 0.105),
    new THREE.Vector2(0.198, 0.055),
    new THREE.Vector2(0.214, 0.005), // Relaxed untucked flare
    new THREE.Vector2(0.208, -0.008), // Rolled fabric hem lip
    new THREE.Vector2(0.188, -0.004), // Inner hem thickness
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 24);
  geo.scale(1.19, 1.0, 0.79);

  // Gentle organic fabric drape wave & crisp side-vent notches
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const hemFactor = THREE.MathUtils.clamp((0.12 - y) / 0.13, 0, 1);
    const angle = Math.atan2(z, x);
    const drape = Math.sin(angle * 4 + 0.6) * 0.008 * hemFactor;
    const sideNotch = Math.pow(Math.abs(Math.cos(angle)), 6) * 0.018 * hemFactor;
    const radialBoost = 1 + Math.sin(angle * 6) * 0.024 * hemFactor;
    pos.setXYZ(i, x * radialBoost, y + drape + sideNotch, z * radialBoost);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted blazer lower hem skirt flare (tailored 1980s Miami Vice jacket cut)
function createBlazerHemGeometry() {
  const pts = [
    new THREE.Vector2(0.178, 0.16),
    new THREE.Vector2(0.190, 0.08),
    new THREE.Vector2(0.206, -0.03),
    new THREE.Vector2(0.198, -0.038),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 20);
  geo.scale(1.19, 1.0, 0.78);
  geo.computeVertexNormals();
  return geo;
}

// Smooth contoured open V-collar camp lapel wing (side = -1 left, +1 right)
function createCampCollarWingGeometry(side = -1) {
  const s = new THREE.Shape();
  s.moveTo(0.0, 0.068);
  s.quadraticCurveTo(side * 0.062, 0.064, side * 0.112, 0.022);
  s.lineTo(side * 0.094, -0.068);
  s.quadraticCurveTo(side * 0.034, -0.048, side * 0.004, 0.018);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.008);
  geo.computeVertexNormals();
  return geo;
}

// Subtle contoured shoulder seam piping along deltoid/sleeve cap junction
function createShoulderSeamGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.015, 0.098),
    new THREE.Vector3(0.012, 0.045, 0.056),
    new THREE.Vector3(0.014, 0.068, 0.0),
    new THREE.Vector3(0.012, 0.045, -0.058),
    new THREE.Vector3(0, -0.015, -0.098),
  ]);
  return new THREE.TubeGeometry(curve, 12, 0.0075, 6, false);
}

// Smooth anatomical upper arm LatheGeometry (rounded deltoid -> sculpted bicep/tricep -> tapered elbow)
function createUpperArmGeometry() {
  const pts = [
    new THREE.Vector2(0.006, 0.052),  // Deltoid shoulder dome
    new THREE.Vector2(0.048, 0.044),
    new THREE.Vector2(0.071, 0.010),  // Deltoid outer cap
    new THREE.Vector2(0.068, -0.048), // Deltoid insertion
    new THREE.Vector2(0.069, -0.118), // Sculpted bicep / tricep swell
    new THREE.Vector2(0.063, -0.184), // Lower bicep taper
    new THREE.Vector2(0.054, -0.236), // Sleeve cuff zone
    new THREE.Vector2(0.047, -0.264), // Elbow blend
    new THREE.Vector2(0.006, -0.268),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.94, 1.0, 1.06);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted rolled 80s sleeve cuff LatheGeometry with beveled fold lip
function createRolledCuffGeometry() {
  const pts = [
    new THREE.Vector2(0.056, 0.022),
    new THREE.Vector2(0.066, 0.018),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.065, -0.019),
    new THREE.Vector2(0.054, -0.022),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.96, 1.0, 1.06);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical forearm LatheGeometry (elbow cap -> brachioradialis fullness -> sleek tapered wrist)
function createForearmGeometry() {
  const pts = [
    new THREE.Vector2(0.005, 0.036),  // Elbow dome
    new THREE.Vector2(0.048, 0.024),
    new THREE.Vector2(0.054, -0.018), // Elbow joint fullness
    new THREE.Vector2(0.058, -0.064), // Sculpted upper forearm muscle
    new THREE.Vector2(0.052, -0.118), // Mid forearm
    new THREE.Vector2(0.043, -0.178), // Lower forearm taper
    new THREE.Vector2(0.036, -0.232), // Sculpted wrist
    new THREE.Vector2(0.034, -0.258), // Wrist cuff
    new THREE.Vector2(0.005, -0.262),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.95, 1.0, 1.04);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted palm geometry (beveled anatomical hand silhouette)
function createSculptedPalmGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.024, 0.036);
  s.lineTo(0.024, 0.036);
  s.quadraticCurveTo(0.034, 0.005, 0.030, -0.034);
  s.lineTo(-0.028, -0.034);
  s.quadraticCurveTo(-0.034, 0.004, -0.024, 0.036);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.016);
  geo.rotateY(Math.PI / 2); // Align palm breadth along Z, thickness along X
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical thigh LatheGeometry (hip fullness -> quadriceps/hamstring curve -> knee taper)
function createThighGeometry() {
  const pts = [
    new THREE.Vector2(0.008, 0.062),  // Hip dome
    new THREE.Vector2(0.094, 0.034),
    new THREE.Vector2(0.105, -0.042), // Upper hip/glute fullness
    new THREE.Vector2(0.102, -0.135), // Quadriceps / hamstring swell
    new THREE.Vector2(0.091, -0.242), // Lower thigh taper
    new THREE.Vector2(0.079, -0.332), // Above knee
    new THREE.Vector2(0.074, -0.382), // Knee blend
    new THREE.Vector2(0.008, -0.386),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.96, 1.0, 1.08);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical calf LatheGeometry (knee blend -> gastrocnemius swell -> slim ankle)
function createCalfGeometry() {
  const pts = [
    new THREE.Vector2(0.006, 0.050),  // Knee cap dome
    new THREE.Vector2(0.074, 0.016),
    new THREE.Vector2(0.078, -0.052), // Upper calf
    new THREE.Vector2(0.084, -0.122), // Sculpted gastrocnemius swell
    new THREE.Vector2(0.074, -0.205), // Lower calf taper
    new THREE.Vector2(0.061, -0.294), // Shin / Achilles taper
    new THREE.Vector2(0.057, -0.354), // Ankle
    new THREE.Vector2(0.054, -0.376), // Ankle base
    new THREE.Vector2(0.006, -0.380),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.95, 1.0, 1.06);

  // Subtle anatomical rearward gastrocnemius muscle offset (authentic rear 3rd-person profile)
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (y < -0.04 && y > -0.26) {
      const bell = Math.sin(((-y - 0.04) / 0.22) * Math.PI);
      if (z < 0) z -= 0.012 * bell;
    }
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Contoured denim/trouser ankle hem cuff LatheGeometry
function createPantHemCuffGeometry() {
  const pts = [
    new THREE.Vector2(0.062, 0.022),
    new THREE.Vector2(0.068, 0.014),
    new THREE.Vector2(0.069, -0.014),
    new THREE.Vector2(0.062, -0.022),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 14);
  geo.scale(0.98, 1.0, 1.07);
  geo.computeVertexNormals();
  return geo;
}

// Builds a refined sculpted heroic 1986 jawline, cheekbones & defined chin
function createJawGeometry() {
  const pts = [
    new THREE.Vector2(0.004, -0.132), // Chin base
    new THREE.Vector2(0.046, -0.124), // Defined sculpted chin
    new THREE.Vector2(0.088, -0.092), // Sharp masculine jaw corner
    new THREE.Vector2(0.114, -0.042), // Mid jaw / cheek taper
    new THREE.Vector2(0.130, 0.004),  // High cheekbones
    new THREE.Vector2(0.134, 0.052),  // Temples blend into cranium
    new THREE.Vector2(0.005, 0.062),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(0.91, 1.0, 0.99);

  // Subtle forward chin & cheekbone projection so profile looks distinctly sculpted
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.02 && y < -0.075) {
      const chinT = THREE.MathUtils.clamp((-0.075 - y) / 0.055, 0, 1);
      z += 0.014 * chinT * Math.max(0, 1 - Math.abs(x) * 11);
    }
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted nose bridge & tip ExtrudeGeometry
function createNoseGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0.0, 0.036);
  s.lineTo(0.014, 0.026);
  s.lineTo(0.026, -0.018);
  s.quadraticCurveTo(0.024, -0.030, 0.008, -0.028);
  s.lineTo(0.0, -0.020);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.011);
  geo.rotateY(-Math.PI / 2); // Shape +X -> face +Z
  geo.computeVertexNormals();
  return geo;
}

// Contoured 1986 teardrop Aviator sunglasses lens
function createAviatorLensGeometry(side = -1) {
  const s = new THREE.Shape();
  s.moveTo(side * -0.042, 0.024);
  s.quadraticCurveTo(side * 0.004, 0.030, side * 0.046, 0.022);
  s.quadraticCurveTo(side * 0.052, -0.018, side * 0.018, -0.030);
  s.quadraticCurveTo(side * -0.034, -0.032, side * -0.044, -0.004);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.004);
  geo.computeVertexNormals();
  return geo;
}

// Contoured skull-hugging 1980s hair base shell with tapered back nape (NOT a boxy cap!)
function createHairShellGeometry() {
  const pts = [
    new THREE.Vector2(0.008, 0.162),  // Crown peak
    new THREE.Vector2(0.104, 0.154),  // Upper crown fullness
    new THREE.Vector2(0.156, 0.120),  // Side volume
    new THREE.Vector2(0.164, 0.068),  // Mid temple / occiput volume (fully covers back cranium!)
    new THREE.Vector2(0.158, 0.012),  // Over-ear taper
    new THREE.Vector2(0.142, -0.046), // Lower back volume
    new THREE.Vector2(0.112, -0.092), // Feathered nape taper
    new THREE.Vector2(0.008, -0.098),
  ];
  const geo = new THREE.LatheGeometry(pts.reverse(), 18);
  geo.scale(0.97, 1.0, 1.07);

  // Sculpt open front hairline so hair frames forehead naturally while fully covering rear occiput!
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.02 && y < 0.075) {
      // Pull front-lower shell vertices back cleanly behind the brow/face
      const pull = THREE.MathUtils.clamp((0.075 - y) / 0.17, 0, 1);
      z -= pull * 0.135;
      y += pull * 0.035;
    } else if (z <= 0.02) {
      // Full, lush wavy volume across the entire back of head for 3rd-person view (zero cranium poke-through!)
      const wave = Math.sin(y * 34 + x * 12) * 0.005;
      z -= 0.024 + wave;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Creates a tapered wavy 1980s hair lock along a 3D CatmullRomCurve3
function createHairLockGeometry(points, radiusStart, radiusMid, radiusEnd, tubularSegs = 12) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1.0, 7, false);
  const pos = geo.attributes.position;
  const ringVerts = 8; // radialSegments + 1
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, center);
    // Smooth bell-tapered radius along the hair wave lock
    const r =
      t < 0.5
        ? THREE.MathUtils.lerp(radiusStart, radiusMid, t * 2)
        : THREE.MathUtils.lerp(radiusMid, radiusEnd, (t - 0.5) * 2);

    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Builds a sleek beveled 1980s white leather sneaker upper (rounded toe box, curved vamp, padded ankle collar)
function createSneakerUpperGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.118, 0.0);
  s.lineTo(0.148, 0.0);
  s.quadraticCurveTo(0.172, 0.032, 0.146, 0.056); // Rounded 80s court toe box
  s.quadraticCurveTo(0.112, 0.068, 0.062, 0.078); // Smooth vamp slope
  s.lineTo(0.018, 0.108);                         // Padded sneaker tongue peak
  s.quadraticCurveTo(-0.022, 0.104, -0.056, 0.098); // Ankle collar scoop
  s.lineTo(-0.114, 0.094);                        // Heel collar
  s.quadraticCurveTo(-0.130, 0.048, -0.118, 0.0); // Curved heel counter

  const width = 0.112;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2); // Align shoe length along +Z

  // Gently narrow the toe box in plan view so sneakers look authentically sculpted, not rectangular
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const z = pos.getZ(i);
    if (z > 0.06) {
      const t = THREE.MathUtils.clamp((z - 0.06) / 0.12, 0, 1);
      x *= 1.0 - 0.22 * t * t;
    } else if (z < -0.06) {
      const t = THREE.MathUtils.clamp((-0.06 - z) / 0.08, 0, 1);
      x *= 1.0 - 0.12 * t * t;
    }
    pos.setX(i, x);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted rounded rubber sneaker midsole & outsole tread footprint (zero boxy edges!)
function createSneakerSoleGeometry(height = 0.028, scaleXZ = 1.0) {
  const s = new THREE.Shape();
  const rx = 0.072 * scaleXZ;
  s.moveTo(-rx * 0.86, -0.125 * scaleXZ);
  s.quadraticCurveTo(0, -0.145 * scaleXZ, rx * 0.86, -0.125 * scaleXZ); // Rounded heel
  s.quadraticCurveTo(rx * 1.04, 0.02 * scaleXZ, rx * 0.92, 0.12 * scaleXZ); // Forefoot curve
  s.quadraticCurveTo(0, 0.188 * scaleXZ, -rx * 0.92, 0.12 * scaleXZ);   // Rounded toe bumper
  s.quadraticCurveTo(-rx * 1.04, 0.02 * scaleXZ, -rx * 0.86, -0.125 * scaleXZ);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2); // Extrude downward along -Y, shape +Y -> shoe +Z
  geo.computeVertexNormals();
  return geo;
}

// Module-level shared immutable geometry cache (keeps 60 FPS across players, cops & crowds!)
let sharedCharGeos = null;
function getSharedCharacterGeometries() {
  if (sharedCharGeos) return sharedCharGeos;
  sharedCharGeos = {
    pelvis: new THREE.CylinderGeometry(0.186, 0.176, 0.195, 16),
    belt: new THREE.CylinderGeometry(0.197, 0.197, 0.056, 16),
    buckle: new THREE.BoxGeometry(0.078, 0.052, 0.032),
    torso: createAthleticTorsoGeometry(),
    hawaiianHem: createHawaiianHemFlareGeometry(),
    blazerHem: createBlazerHemGeometry(),
    shoulderYoke: new THREE.CapsuleGeometry(0.090, 0.355, 6, 12),
    shoulderSeam: createShoulderSeamGeometry(),
    campCollarL: createCampCollarWingGeometry(-1),
    campCollarR: createCampCollarWingGeometry(1),
    neck: new THREE.CylinderGeometry(0.068, 0.086, 0.155, 14),
    cranium: new THREE.SphereGeometry(0.142, 16, 14),
    jaw: createJawGeometry(),
    nose: createNoseGeometry(),
    ear: new THREE.SphereGeometry(0.032, 10, 8),
    earInner: new THREE.SphereGeometry(0.018, 8, 6),
    brow: new THREE.CapsuleGeometry(0.0075, 0.044, 4, 6),
    eyeWhite: new THREE.SphereGeometry(0.017, 8, 6),
    eyePupil: new THREE.SphereGeometry(0.0095, 8, 6),
    mouth: new THREE.CapsuleGeometry(0.0055, 0.038, 4, 6),
    hairShell: createHairShellGeometry(),
    hairLockFront: createHairLockGeometry(
      [
        new THREE.Vector3(-0.088, 0.120, 0.072),
        new THREE.Vector3(-0.022, 0.152, 0.104),
        new THREE.Vector3(0.058, 0.146, 0.088),
        new THREE.Vector3(0.122, 0.105, 0.035),
      ],
      0.030,
      0.046,
      0.026,
      12
    ),
    hairLockPart: createHairLockGeometry(
      [
        new THREE.Vector3(-0.055, 0.142, 0.078),
        new THREE.Vector3(-0.105, 0.122, 0.056),
        new THREE.Vector3(-0.132, 0.078, 0.012),
        new THREE.Vector3(-0.134, 0.024, -0.042),
      ],
      0.028,
      0.038,
      0.022,
      10
    ),
    hairLockTempleR: createHairLockGeometry(
      [
        new THREE.Vector3(0.068, 0.138, 0.064),
        new THREE.Vector3(0.122, 0.104, 0.030),
        new THREE.Vector3(0.138, 0.056, -0.020),
        new THREE.Vector3(0.124, -0.002, -0.074),
      ],
      0.026,
      0.038,
      0.022,
      10
    ),
    hairLockCrownWave: createHairLockGeometry(
      [
        new THREE.Vector3(-0.102, 0.128, -0.018),
        new THREE.Vector3(-0.024, 0.156, -0.038),
        new THREE.Vector3(0.064, 0.148, -0.044),
        new THREE.Vector3(0.120, 0.098, -0.068),
      ],
      0.030,
      0.042,
      0.026,
      10
    ),
    hairLockBackFlow: createHairLockGeometry(
      [
        new THREE.Vector3(-0.104, 0.036, -0.102),
        new THREE.Vector3(-0.035, 0.012, -0.138),
        new THREE.Vector3(0.042, 0.008, -0.138),
        new THREE.Vector3(0.104, 0.034, -0.102),
      ],
      0.028,
      0.040,
      0.028,
      10
    ),
    hairLockNape: createHairLockGeometry(
      [
        new THREE.Vector3(-0.078, -0.042, -0.106),
        new THREE.Vector3(0.0, -0.068, -0.122),
        new THREE.Vector3(0.078, -0.042, -0.106),
      ],
      0.022,
      0.032,
      0.022,
      8
    ),
    sideburn: new THREE.BoxGeometry(0.020, 0.078, 0.040),
    aviatorLensL: createAviatorLensGeometry(-1),
    aviatorLensR: createAviatorLensGeometry(1),
    browBar: new THREE.BoxGeometry(0.205, 0.009, 0.014),
    noseBridgeBar: new THREE.BoxGeometry(0.038, 0.008, 0.012),
    templeArm: new THREE.BoxGeometry(0.009, 0.010, 0.145),
    upperArm: createUpperArmGeometry(),
    rolledCuff: createRolledCuffGeometry(),
    forearm: createForearmGeometry(),
    palm: createSculptedPalmGeometry(),
    fingers: new THREE.CapsuleGeometry(0.022, 0.032, 4, 8),
    thumb: new THREE.CapsuleGeometry(0.0125, 0.028, 4, 6),
    watchBand: new THREE.CylinderGeometry(0.043, 0.043, 0.024, 14),
    watchBezel: new THREE.CylinderGeometry(0.024, 0.024, 0.013, 12),
    watchFace: new THREE.CylinderGeometry(0.019, 0.019, 0.015, 10),
    thigh: createThighGeometry(),
    calf: createCalfGeometry(),
    pantHemCuff: createPantHemCuffGeometry(),
    sneakerUpper: createSneakerUpperGeometry(),
    sneakerMidsole: createSneakerSoleGeometry(0.024, 1.0),
    sneakerOutsole: createSneakerSoleGeometry(0.008, 1.015),
    sneakerStripe: new THREE.BoxGeometry(0.136, 0.020, 0.118),
    sneakerHeelTab: new THREE.BoxGeometry(0.096, 0.044, 0.026),
    sneakerLace: new THREE.BoxGeometry(0.072, 0.008, 0.012),
    blobShadow: new THREE.CircleGeometry(0.46, 12),
  };
  return sharedCharGeos;
}

// Shared cached soft radial dark circular ground contact shadow texture & material (zero per-character allocations!)
let sharedCharShadowMat = null;
function getSharedCharacterShadowMaterial() {
  if (sharedCharShadowMat) return sharedCharShadowMat;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(6, 4, 14, 0.62)');
  g.addColorStop(0.45, 'rgba(6, 4, 14, 0.38)');
  g.addColorStop(0.78, 'rgba(6, 4, 14, 0.12)');
  g.addColorStop(1.0, 'rgba(6, 4, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  sharedCharShadowMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  return sharedCharShadowMat;
}

function hashString(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// 100% Procedural Stylized 1986 GTA Vice City Human Character Rig
// Sculpted anatomical LatheGeometry limbs, untucked Hawaiian hem flare & open V-collar,
// gold Cuban chain + medallion, wristwatch, multi-layered wavy 80s dark hair (or VCPD cap),
// contoured chrome aviator shades, sculpted 80s white leather sneakers & detailed 3D weapons.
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
    this.hitFlashTimer = 0;
    this.disposables = [];

    this.group = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.group.add(this.bodyPivot);

    const g = getSharedCharacterGeometries();
    const track = (item) => {
      this.disposables.push(item);
      return item;
    };

    // Role palette overrides for 1986 Florida VCPD Officers (Khaki-Tan & Olive-Brown) & Syndicate Enforcers
    const palette =
      role === 'police'
        ? {
            jacket: '#ccb78a',
            shirt: '#b8a274',
            pants: '#3b3528',
            shoes: '#141210',
            skin: '#e8b892',
            hair: '#1f1916',
            accent: '#1c7c54',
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
    // Players, cops, and syndicate wear iconic 1986 aviators; citizens mix aviators & expressive faces
    const wearsShades = role !== 'citizen' || hashString(nickname || outfitId || 'vc') % 3 !== 0;

    const fabricTex = track(
      createOutfitFabricTexture(palette.jacket, palette.shirt, isHawaiian)
    );
    const denimTex = track(createDenimTexture(palette.pants));

    const jacketMat = track(
      new THREE.MeshStandardMaterial({
        map: fabricTex,
        roughness: isHawaiian || isPolice ? 0.62 : 0.44,
        metalness: isHawaiian || isPolice ? 0.04 : 0.12,
      })
    );
    const oliveBrownMat = isPolice
      ? track(
          new THREE.MeshStandardMaterial({
            color: '#3b3528',
            roughness: 0.68,
            metalness: 0.06,
          })
        )
      : null;
    const vcpdGreenMat = isPolice
      ? track(
          new THREE.MeshStandardMaterial({
            color: '#1c7c54',
            roughness: 0.52,
            metalness: 0.1,
          })
        )
      : null;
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
      new THREE.MeshStandardMaterial({ color: sneakerBaseColor, roughness: 0.34, metalness: 0.08 })
    );
    const shoeStripeMat = track(
      new THREE.MeshStandardMaterial({
        color: isPolice ? '#1e293b' : palette.accent || palette.shoes,
        roughness: 0.35,
      })
    );
    const soleMat = track(
      new THREE.MeshStandardMaterial({ color: isPolice ? '#09090b' : '#e8edf3', roughness: 0.68 })
    );
    const outsoleMat = track(
      new THREE.MeshStandardMaterial({ color: isPolice ? '#050507' : '#334155', roughness: 0.86 })
    );
    const skinMat = track(
      new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.52, metalness: 0.02 })
    );
    const earInnerMat = track(
      new THREE.MeshStandardMaterial({ color: '#c48a6a', roughness: 0.72 })
    );
    const mouthShadowMat = track(
      new THREE.MeshStandardMaterial({ color: '#9c624d', roughness: 0.74 })
    );
    const eyeWhiteMat = track(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })
    );
    const eyePupilMat = track(
      new THREE.MeshStandardMaterial({ color: '#1b1410', roughness: 0.2 })
    );
    const hairMat = track(
      new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.52, metalness: 0.1 })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.94, roughness: 0.16 })
    );
    const pearlBtnMat = track(
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.25, metalness: 0.18 })
    );
    const beltMat = track(
      new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.42, metalness: 0.28 })
    );
    const shadesFrameMat = track(
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.96, roughness: 0.1 })
    );
    const shadesLensMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#070b18',
        metalness: 0.72,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.9,
      })
    );

    // Keep references for subtle hit-flash feedback
    this._flashMaterials = [jacketMat, pantsMat, skinMat];

    // === PELVIS & BELTED WAIST ===
    const pelvis = new THREE.Mesh(g.pelvis, pantsMat);
    pelvis.scale.set(1.18, 1, 0.75);
    pelvis.position.y = 0.88;
    this.bodyPivot.add(pelvis);

    const belt = new THREE.Mesh(g.belt, beltMat);
    belt.scale.set(1.19, 1, 0.78);
    belt.position.y = 0.965;
    this.bodyPivot.add(belt);

    const buckle = new THREE.Mesh(g.buckle, goldMat);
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
    const torso = new THREE.Mesh(g.torso, jacketMat);
    torso.position.y = 0.945;
    torso.receiveShadow = true;
    this.bodyPivot.add(torso);

    // Broad sculpted 80s shoulder yoke bridge + crisp shoulder seam piping
    const shoulderYoke = new THREE.Mesh(g.shoulderYoke, jacketMat);
    shoulderYoke.rotation.z = Math.PI / 2;
    shoulderYoke.position.set(0, 1.445, -0.004);
    this.bodyPivot.add(shoulderYoke);

    const seamMat = isHawaiian ? jacketMat : isPolice ? oliveBrownMat : jacketMat;
    const seamL = new THREE.Mesh(g.shoulderSeam, seamMat);
    seamL.position.set(-0.238, 1.44, -0.004);
    seamL.scale.x = -1;
    const seamR = new THREE.Mesh(g.shoulderSeam, seamMat);
    seamR.position.set(0.238, 1.44, -0.004);
    this.bodyPivot.add(seamL, seamR);

    if (isPolice) {
      // Authentic 1986 Florida / Vice City Khaki short-sleeve uniform details:
      // dark olive-brown collar tabs & tie, khaki chest pockets, shoulder epaulettes & shiny gold badge
      const tie = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.34, 0.022)), oliveBrownMat);
      tie.position.set(0, 1.27, 0.174);
      const tieClip = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.012, 0.026)), goldMat);
      tieClip.position.set(0, 1.25, 0.178);

      const collarL = new THREE.Mesh(track(new THREE.BoxGeometry(0.088, 0.056, 0.032)), oliveBrownMat);
      collarL.position.set(-0.066, 1.495, 0.118);
      collarL.rotation.z = -0.35;
      const collarR = collarL.clone();
      collarR.position.x = 0.066;
      collarR.rotation.z = 0.35;

      const pocketGeo = track(new THREE.BoxGeometry(0.095, 0.105, 0.02));
      const pocketL = new THREE.Mesh(pocketGeo, shirtMat);
      pocketL.position.set(-0.125, 1.315, 0.172);
      const pocketR = new THREE.Mesh(pocketGeo, shirtMat);
      pocketR.position.set(0.125, 1.315, 0.172);

      const flapGeo = track(new THREE.BoxGeometry(0.098, 0.028, 0.024));
      const flapL = new THREE.Mesh(flapGeo, oliveBrownMat);
      flapL.position.set(-0.125, 1.358, 0.176);
      const flapR = new THREE.Mesh(flapGeo, oliveBrownMat);
      flapR.position.set(0.125, 1.358, 0.176);

      const epGeo = track(new THREE.BoxGeometry(0.122, 0.024, 0.052));
      const epL = new THREE.Mesh(epGeo, oliveBrownMat);
      epL.position.set(-0.21, 1.525, 0);
      epL.rotation.z = 0.12;
      const epR = new THREE.Mesh(epGeo, oliveBrownMat);
      epR.position.set(0.21, 1.525, 0);
      epR.rotation.z = -0.12;

      // Shiny gold 6-point VCPD chest badge + gold nameplate
      const badge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.018, 6)), goldMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(-0.125, 1.402, 0.187);
      const namePlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.018, 0.014)), goldMat);
      namePlate.position.set(0.125, 1.388, 0.182);

      this.bodyPivot.add(
        tie,
        tieClip,
        collarL,
        collarR,
        pocketL,
        pocketR,
        flapL,
        flapR,
        epL,
        epR,
        badge,
        namePlate
      );
    } else if (isHawaiian) {
      // Iconic 1986 Tommy Vercetti untucked Hawaiian shirt hem flare + open V-collar lapel + gold chain!
      const hemFlare = new THREE.Mesh(g.hawaiianHem, jacketMat);
      hemFlare.position.y = 0.855;
      hemFlare.receiveShadow = true;

      // Tanned chest V-opening
      const chestV = new THREE.Mesh(track(new THREE.ConeGeometry(0.108, 0.255, 12)), skinMat);
      chestV.rotation.x = Math.PI;
      chestV.scale.set(1.0, 1.0, 0.44);
      chestV.position.set(0, 1.395, 0.156);

      // Sculpted splayed retro camp-collar lapels framing the open V-neck
      const cL = new THREE.Mesh(g.campCollarL, jacketMat);
      cL.position.set(-0.026, 1.468, 0.150);
      cL.rotation.set(-0.16, -0.22, 0.08);
      const cR = new THREE.Mesh(g.campCollarR, jacketMat);
      cR.position.set(0.026, 1.468, 0.150);
      cR.rotation.set(-0.16, 0.22, -0.08);

      // Rear collar stand wrapping seamlessly around back of neck (clean 3rd-person view!)
      const backCollar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.098, 0.024, 8, 16, Math.PI * 1.16)),
        jacketMat
      );
      backCollar.rotation.set(Math.PI / 2 + 0.18, 0, Math.PI * 0.92);
      backCollar.position.set(0, 1.512, -0.005);

      // Vertical shirt button placket + pearlescent buttons
      const placket = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.43, 0.020)), jacketMat);
      placket.position.set(0, 1.08, 0.170);
      const btnGeo = track(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 8));
      btnGeo.rotateX(Math.PI / 2);
      for (const by of [1.24, 1.15, 1.06, 0.97]) {
        const btn = new THREE.Mesh(btnGeo, pearlBtnMat);
        btn.position.set(0, by, 0.182);
        this.bodyPivot.add(btn);
      }

      // Gleaming 1986 gold Cuban link chain + layered medallion pendant
      const chain = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.090, 0.011, 8, 20, Math.PI * 1.12)),
        goldMat
      );
      chain.rotation.z = Math.PI * 0.94;
      chain.position.set(0, 1.472, 0.162);

      const pendantRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.014, 0.004, 6, 12)), goldMat);
      pendantRing.position.set(0, 1.384, 0.176);
      const pendant = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.019, 0)), goldMat);
      pendant.scale.set(0.92, 1.22, 0.45);
      pendant.position.set(0, 1.366, 0.177);

      this.bodyPivot.add(hemFlare, chestV, cL, cR, backCollar, placket, chain, pendantRing, pendant);
    } else {
      // Tailored 1980s Miami Vice Blazer: tailored jacket skirt + bright inner V-shirt + sharp lapels + gold chain
      const blazerHem = new THREE.Mesh(g.blazerHem, jacketMat);
      blazerHem.position.y = 0.86;

      const innerShirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.075, 0.47, 10)), shirtMat);
      innerShirt.scale.set(1.12, 1, 0.48);
      innerShirt.position.set(0, 1.22, 0.135);

      const chestSkin = new THREE.Mesh(track(new THREE.ConeGeometry(0.075, 0.14, 8)), skinMat);
      chestSkin.rotation.x = Math.PI;
      chestSkin.scale.set(1.0, 1.0, 0.45);
      chestSkin.position.set(0, 1.45, 0.148);

      // Sharp notched 80s blazer lapels
      const lapelGeo = track(new THREE.BoxGeometry(0.074, 0.39, 0.032));
      const lapelL = new THREE.Mesh(lapelGeo, jacketMat);
      lapelL.position.set(-0.108, 1.31, 0.168);
      lapelL.rotation.set(-0.08, -0.18, 0.2);
      const lapelR = new THREE.Mesh(lapelGeo, jacketMat);
      lapelR.position.set(0.108, 1.31, 0.168);
      lapelR.rotation.set(-0.08, 0.18, -0.2);

      // Back collar stand
      const backCollar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.095, 0.022, 8, 14, Math.PI * 1.1)),
        jacketMat
      );
      backCollar.rotation.set(Math.PI / 2 + 0.16, 0, Math.PI * 0.95);
      backCollar.position.set(0, 1.51, -0.005);

      // Pocket square accent
      const pocketSq = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.025, 0.015)), shirtMat);
      pocketSq.position.set(-0.145, 1.35, 0.178);
      pocketSq.rotation.z = 0.08;

      // Gold Miami chain necklace
      const chain = new THREE.Mesh(track(new THREE.TorusGeometry(0.084, 0.01, 8, 18, Math.PI)), goldMat);
      chain.rotation.z = Math.PI;
      chain.position.set(0, 1.472, 0.158);

      this.bodyPivot.add(blazerHem, innerShirt, chestSkin, lapelL, lapelR, backCollar, pocketSq, chain);
    }

    // === NECK & SCULPTED 1986 HERO HEAD ===
    const neck = new THREE.Mesh(g.neck, skinMat);
    neck.position.set(0, 1.555, 0.005);
    this.bodyPivot.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.715, 0.01);
    this.bodyPivot.add(this.headGroup);

    // Smooth upper cranium + sculpted heroic jawline & defined chin
    const cranium = new THREE.Mesh(g.cranium, skinMat);
    cranium.scale.set(0.91, 1.0, 1.03);
    cranium.position.set(0, 0.032, -0.008);

    const jaw = new THREE.Mesh(g.jaw, skinMat);
    jaw.position.set(0, 0.0, 0.012);
    this.headGroup.add(cranium, jaw);

    // Sculpted nose bridge & contoured tip
    const nose = new THREE.Mesh(g.nose, skinMat);
    nose.position.set(0, -0.004, 0.125);
    this.headGroup.add(nose);

    // Expressive sculpted dark eyebrows, eyes & subtle mouth line
    const browL = new THREE.Mesh(g.brow, hairMat);
    browL.rotation.z = Math.PI / 2 - 0.10;
    browL.position.set(-0.048, 0.052, 0.127);
    const browR = new THREE.Mesh(g.brow, hairMat);
    browR.rotation.z = Math.PI / 2 + 0.10;
    browR.position.set(0.048, 0.052, 0.127);

    const eyeWL = new THREE.Mesh(g.eyeWhite, eyeWhiteMat);
    eyeWL.scale.set(1.15, 0.72, 0.65);
    eyeWL.position.set(-0.047, 0.022, 0.123);
    const eyeWR = eyeWL.clone();
    eyeWR.position.x = 0.047;

    const pupilL = new THREE.Mesh(g.eyePupil, eyePupilMat);
    pupilL.scale.set(1.0, 1.0, 0.6);
    pupilL.position.set(-0.047, 0.022, 0.131);
    const pupilR = pupilL.clone();
    pupilR.position.x = 0.047;

    const mouthShadow = new THREE.Mesh(g.mouth, mouthShadowMat);
    mouthShadow.rotation.z = Math.PI / 2;
    mouthShadow.position.set(0, -0.068, 0.122);
    this.headGroup.add(browL, browR, eyeWL, eyeWR, pupilL, pupilR, mouthShadow);

    // Sculpted ears with inner ear contour
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(g.ear, skinMat);
      ear.scale.set(0.42, 1.18, 0.84);
      ear.position.set(side * 0.132, -0.004, -0.006);
      const earIn = new THREE.Mesh(g.earInner, earInnerMat);
      earIn.scale.set(0.35, 1.0, 0.75);
      earIn.position.set(side * 0.137, -0.006, 0.002);
      this.headGroup.add(ear, earIn);
    }

    // Multi-Layered Swept 1980s Wavy Dark Hair OR Tan/Olive Peaked VCPD Officer Campaign Cap
    if (isPolice) {
      const sideHair = new THREE.Mesh(track(new THREE.CylinderGeometry(0.134, 0.124, 0.088, 14)), hairMat);
      sideHair.scale.set(0.95, 1, 1.0);
      sideHair.position.set(0, 0.052, -0.024);

      const capBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.138, 0.066, 16)), oliveBrownMat);
      capBand.position.set(0, 0.112, -0.005);
      const capCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.172, 0.144, 0.074, 16)), jacketMat);
      capCrown.scale.set(1.0, 1.0, 1.06);
      capCrown.position.set(0, 0.173, -0.012);
      const capBrim = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.145, 0.156, 0.016, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84)),
        beltMat
      );
      capBrim.position.set(0, 0.09, 0.056);
      capBrim.rotation.x = 0.16;
      const capCord = new THREE.Mesh(track(new THREE.TorusGeometry(0.14, 0.007, 6, 16, Math.PI)), goldMat);
      capCord.rotation.x = Math.PI / 2;
      capCord.position.set(0, 0.095, 0.01);
      const capBadge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 6)), goldMat);
      capBadge.rotation.x = Math.PI / 2;
      capBadge.position.set(0, 0.146, 0.151);

      this.headGroup.add(sideHair, capBand, capCrown, capBrim, capCord, capBadge);
    } else {
      // Multi-layered swept 1980s wavy dark hair (contoured shell + 6 feathered wave locks + sideburns)
      const hairShell = new THREE.Mesh(g.hairShell, hairMat);
      hairShell.position.set(0, 0.018, -0.006);

      const lockFront = new THREE.Mesh(g.hairLockFront, hairMat);
      const lockPart = new THREE.Mesh(g.hairLockPart, hairMat);
      const lockTempleR = new THREE.Mesh(g.hairLockTempleR, hairMat);
      const lockCrownWave = new THREE.Mesh(g.hairLockCrownWave, hairMat);
      const lockBackFlow = new THREE.Mesh(g.hairLockBackFlow, hairMat);
      const lockNape = new THREE.Mesh(g.hairLockNape, hairMat);

      // Classic 1986 sideburns framing the ears
      const sbL = new THREE.Mesh(g.sideburn, hairMat);
      sbL.position.set(-0.123, 0.010, 0.022);
      sbL.rotation.z = 0.08;
      const sbR = new THREE.Mesh(g.sideburn, hairMat);
      sbR.position.set(0.123, 0.010, 0.022);
      sbR.rotation.z = -0.08;

      this.headGroup.add(
        hairShell,
        lockFront,
        lockPart,
        lockTempleR,
        lockCrownWave,
        lockBackFlow,
        lockNape,
        sbL,
        sbR
      );
    }

    // Contoured Chrome-Framed 1986 Teardrop Aviator Sunglasses
    if (wearsShades) {
      const lensL = new THREE.Mesh(g.aviatorLensL, shadesLensMat);
      lensL.position.set(-0.052, 0.016, 0.140);
      lensL.rotation.y = -0.15;
      const lensR = new THREE.Mesh(g.aviatorLensR, shadesLensMat);
      lensR.position.set(0.052, 0.016, 0.140);
      lensR.rotation.y = 0.15;

      const browBar = new THREE.Mesh(g.browBar, shadesFrameMat);
      browBar.position.set(0, 0.044, 0.143);
      const noseBridgeBar = new THREE.Mesh(g.noseBridgeBar, shadesFrameMat);
      noseBridgeBar.position.set(0, 0.027, 0.146);

      const templeL = new THREE.Mesh(g.templeArm, shadesFrameMat);
      templeL.position.set(-0.114, 0.032, 0.068);
      const templeR = new THREE.Mesh(g.templeArm, shadesFrameMat);
      templeR.position.set(0.114, 0.032, 0.068);

      this.headGroup.add(lensL, lensR, browBar, noseBridgeBar, templeL, templeR);
    }

    // === ANATOMICAL LATHEGEOMETRY ARTICULATED ARMS (Sculpted Deltoid/Bicep -> Rolled Cuff -> Tapered Forearm -> Hand) ===
    const buildArm = (xOffset, isLeft) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xOffset, 1.43, 0);
      // Natural relaxed athletic hang
      shoulder.rotation.z = isLeft ? -0.1 : 0.1;

      const upper = new THREE.Mesh(g.upperArm, jacketMat);

      // Rolled 80s Miami sleeve cuff OR crisp Florida VCPD short-sleeve khaki cuff + shoulder patch
      const cuff = new THREE.Mesh(g.rolledCuff, jacketMat);
      cuff.position.y = -0.228;
      shoulder.add(cuff);
      if (isPolice && vcpdGreenMat) {
        const patch = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.062, 0.052)), vcpdGreenMat);
        patch.position.set(isLeft ? -0.066 : 0.066, -0.075, 0);
        shoulder.add(patch);
      }

      // Articulated Elbow Joint
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);

      // Authentic 1986 Florida VCPD officers wear short-sleeve khaki shirts (bare tanned forearms!)
      const forearm = new THREE.Mesh(g.forearm, skinMat);
      elbow.add(forearm);

      // Gleaming Gold 1986 Wristwatch on left wrist
      if (isLeft) {
        const watchBand = new THREE.Mesh(g.watchBand, goldMat);
        watchBand.position.y = -0.214;
        const watchBezel = new THREE.Mesh(g.watchBezel, goldMat);
        watchBezel.rotation.z = Math.PI / 2;
        watchBezel.position.set(-0.039, -0.214, 0.008);
        const watchFace = new THREE.Mesh(g.watchFace, shadesLensMat);
        watchFace.rotation.z = Math.PI / 2;
        watchFace.position.set(-0.042, -0.214, 0.008);
        elbow.add(watchBand, watchBezel, watchFace);
      }

      // Sculpted Articulated Hand (contoured palm + curled fingers + opposable thumb)
      const hand = new THREE.Group();
      hand.position.set(0, -0.265, 0);

      const palm = new THREE.Mesh(g.palm, skinMat);
      palm.position.y = -0.022;
      const fingers = new THREE.Mesh(g.fingers, skinMat);
      fingers.rotation.z = Math.PI / 2;
      fingers.position.set(0, -0.062, 0.012);
      const thumb = new THREE.Mesh(g.thumb, skinMat);
      thumb.position.set(isLeft ? 0.028 : -0.028, -0.026, 0.030);
      thumb.rotation.set(0.55, 0, isLeft ? -0.18 : 0.18);
      hand.add(palm, fingers, thumb);

      elbow.add(hand);
      shoulder.add(upper, elbow);
      shoulder.userData.elbow = elbow;
      shoulder.userData.hand = hand;
      return shoulder;
    };

    this.leftArm = buildArm(-0.268, true);
    this.rightArm = buildArm(0.268, false);
    this.bodyPivot.add(this.leftArm, this.rightArm);

    // === DETAILED 3D WEAPONS IN RIGHT HAND ===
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

    // Chrome Pump-Action Shotgun — Iconic 1986 Vice City Chrome Shotgun (Slot 4)
    const shotgunChromeMat = track(
      new THREE.MeshStandardMaterial({ color: '#eef4fc', metalness: 0.98, roughness: 0.10, envMapIntensity: 1.75 })
    );
    const shotgunWoodMat = track(
      new THREE.MeshStandardMaterial({ color: '#4c2612', roughness: 0.62, metalness: 0.06 })
    );
    const boreDarkMat = track(
      new THREE.MeshStandardMaterial({ color: '#09090d', roughness: 0.92, metalness: 0.1 })
    );
    this.shotgunMesh = new THREE.Group();
    this.shotgunMesh.position.set(0, -0.04, 0.018);

    // Polished chrome receiver + ejection port + trigger guard
    const sgReceiver = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.24, 0.078)), shotgunChromeMat);
    sgReceiver.position.set(0, -0.10, 0.042);
    const sgPort = new THREE.Mesh(track(new THREE.BoxGeometry(0.010, 0.095, 0.028)), gunMetal);
    sgPort.position.set(0.025, -0.11, 0.056);
    const sgTriggerGuard = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.075, 0.042)), gunMetal);
    sgTriggerGuard.position.set(0, -0.02, -0.008);

    // Long polished metallic chrome barrel + dark muzzle bore + brass bead sight
    const sgBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.017, 0.018, 0.56, 12)), shotgunChromeMat);
    sgBarrel.position.set(0, -0.48, 0.064);
    const sgMuzzleBore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 10)), boreDarkMat);
    sgMuzzleBore.position.set(0, -0.758, 0.064);
    const sgFrontSight = new THREE.Mesh(track(new THREE.SphereGeometry(0.009, 8, 6)), goldMat);
    sgFrontSight.position.set(0, -0.74, 0.084);

    // Chrome under-barrel tubular magazine + barrel clamp ring
    const sgMagTube = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 10)), shotgunChromeMat);
    sgMagTube.position.set(0, -0.42, 0.028);
    const sgMagCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.032, 10)), gunMetal);
    sgMagCap.position.set(0, -0.645, 0.028);
    const sgClamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.026, 0.054)), gunMetal);
    sgClamp.position.set(0, -0.61, 0.046);

    // Dark hardwood ribbed pump-action forend
    const sgPump = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.21, 12)), shotgunWoodMat);
    sgPump.position.set(0, -0.38, 0.028);
    const sgRibGeo = track(new THREE.TorusGeometry(0.0245, 0.0032, 6, 12));
    sgRibGeo.rotateX(Math.PI / 2);
    for (const ry of [-0.44, -0.40, -0.36, -0.32]) {
      const rib = new THREE.Mesh(sgRibGeo, gunGripMat);
      rib.position.set(0, ry, 0.028);
      this.shotgunMesh.add(rib);
    }

    // Dark walnut angled wrist grip + classic shoulder stock + rubber recoil pad
    const sgWrist = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.13, 0.054)), shotgunWoodMat);
    sgWrist.position.set(0, 0.065, 0.004);
    sgWrist.rotation.x = 0.28;
    const sgStock = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.24, 0.095)), shotgunWoodMat);
    sgStock.position.set(0, 0.21, -0.034);
    sgStock.rotation.x = 0.14;
    const sgButtPad = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.024, 0.102)), gunMetal);
    sgButtPad.position.set(0, 0.33, -0.052);
    sgButtPad.rotation.x = 0.14;

    this.shotgunMesh.add(
      sgReceiver,
      sgPort,
      sgTriggerGuard,
      sgBarrel,
      sgMuzzleBore,
      sgFrontSight,
      sgMagTube,
      sgMagCap,
      sgClamp,
      sgPump,
      sgWrist,
      sgStock,
      sgButtPad
    );
    this.shotgunMesh.visible = false;
    rightHand.add(this.shotgunMesh);

    // Shoulder-Mounted RPG-7 Rocket Launcher (Slot 5)
    const rpgTubeMat = track(
      new THREE.MeshStandardMaterial({ color: '#495637', roughness: 0.46, metalness: 0.48 })
    );
    const rpgWoodMat = track(
      new THREE.MeshStandardMaterial({ color: '#6b3b1f', roughness: 0.58, metalness: 0.08 })
    );
    const rpgWarheadMat = track(
      new THREE.MeshStandardMaterial({ color: '#2b3d24', roughness: 0.42, metalness: 0.34 })
    );
    this.rpgMesh = new THREE.Group();
    this.rpgMesh.position.set(0.015, -0.02, 0.0);

    // Olive-drab steel launch tube resting cleanly over the right shoulder
    const tubeZ = 0.135;
    const rpgTube = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.96, 14)), rpgTubeMat);
    rpgTube.position.set(0, 0.04, tubeZ);
    const rpgMuzzleRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 14)), gunMetal);
    rpgMuzzleRing.position.set(0, -0.43, tubeZ);

    // Flared rear Venturi exhaust cone (LatheGeometry ordered strictly bottom-to-top -> outward normals!)
    const exhaustPts = [
      new THREE.Vector2(0.036, 0.50),
      new THREE.Vector2(0.044, 0.54),
      new THREE.Vector2(0.033, 0.58),
      new THREE.Vector2(0.056, 0.65),
      new THREE.Vector2(0.072, 0.72),
      new THREE.Vector2(0.065, 0.728),
    ];
    const rpgExhaust = new THREE.Mesh(track(new THREE.LatheGeometry(exhaustPts, 16)), rpgTubeMat);
    rpgExhaust.position.set(0, 0, tubeZ);
    const rpgExhaustBore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 12)), boreDarkMat);
    rpgExhaustBore.position.set(0, 0.715, tubeZ);

    // Wooden thermal heat-shield sleeve + twin steel clamp rings
    const rpgHeatShield = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 14)), rpgWoodMat);
    rpgHeatShield.position.set(0, 0.16, tubeZ);
    const clampGeo = track(new THREE.CylinderGeometry(0.047, 0.047, 0.024, 14));
    const clampF = new THREE.Mesh(clampGeo, gunMetal);
    clampF.position.set(0, 0.01, tubeZ);
    const clampR = new THREE.Mesh(clampGeo, gunMetal);
    clampR.position.set(0, 0.31, tubeZ);

    // Trigger pistol grip + rear stabilizing grip
    const rpgFrontGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.055, 0.135)), rpgWoodMat);
    rpgFrontGrip.position.set(0, -0.04, 0.052);
    rpgFrontGrip.rotation.x = 0.20;
    const rpgTriggerBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.12, 0.042)), gunMetal);
    rpgTriggerBox.position.set(0, -0.05, 0.098);
    const rpgRearGrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.05, 0.12)), rpgWoodMat);
    rpgRearGrip.position.set(0, 0.22, 0.055);
    rpgRearGrip.rotation.x = -0.14;

    // Flip-up iron sights (front ladder sight + rear sight post)
    const rpgFrontSight = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.014, 0.072)), gunMetal);
    rpgFrontSight.position.set(0, -0.37, tubeZ + 0.055);
    const rpgRearSight = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.014, 0.062)), gunMetal);
    rpgRearSight.position.set(0, 0.04, tubeZ + 0.052);

    // Iconic dark-green pointed conical RPG-7 PG-7V warhead sticking out the front muzzle!
    // Ordered strictly BOTTOM-TO-TOP (ascending Y: -0.82 tip -> -0.40 booster) -> guaranteed outward normals!
    const warheadPts = [
      new THREE.Vector2(0.002, -0.82),
      new THREE.Vector2(0.017, -0.78),
      new THREE.Vector2(0.023, -0.73),
      new THREE.Vector2(0.064, -0.63),
      new THREE.Vector2(0.066, -0.58),
      new THREE.Vector2(0.042, -0.51),
      new THREE.Vector2(0.026, -0.44),
      new THREE.Vector2(0.026, -0.40),
    ];
    const rpgWarhead = new THREE.Mesh(track(new THREE.LatheGeometry(warheadPts, 16)), rpgWarheadMat);
    rpgWarhead.position.set(0, 0, tubeZ);
    const rpgFuzeTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.017, 0.048, 12)), gunChrome);
    rpgFuzeTip.rotation.x = Math.PI; // Cone tip points straight forward along -Y!
    rpgFuzeTip.position.set(0, -0.805, tubeZ);
    const rpgWarheadBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0665, 0.0665, 0.026, 16)), goldMat);
    rpgWarheadBand.position.set(0, -0.605, tubeZ);

    this.rpgMesh.add(
      rpgTube,
      rpgMuzzleRing,
      rpgExhaust,
      rpgExhaustBore,
      rpgHeatShield,
      clampF,
      clampR,
      rpgFrontGrip,
      rpgTriggerBox,
      rpgRearGrip,
      rpgFrontSight,
      rpgRearSight,
      rpgWarhead,
      rpgFuzeTip,
      rpgWarheadBand
    );
    this.rpgMesh.visible = false;
    rightHand.add(this.rpgMesh);

    // Unified weapon mesh registry (preserves pistolMesh & smgMesh aliases)
    this.weaponMeshes = {
      pistol: this.pistolMesh,
      smg: this.smgMesh,
      shotgun: this.shotgunMesh,
      rpg: this.rpgMesh,
    };

    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, -0.44, 0.055);
    rightHand.add(this.muzzleAnchor);

    // === ANATOMICAL LATHEGEOMETRY LEGS & SCULPTED 1980s WHITE LEATHER SNEAKERS ===
    const buildLeg = (xOffset) => {
      const hip = new THREE.Group();
      hip.position.set(xOffset, 0.85, 0);

      const thigh = new THREE.Mesh(g.thigh, pantsMat);

      // Articulated Knee Joint
      const knee = new THREE.Group();
      knee.position.set(0, -0.38, 0);

      const calf = new THREE.Mesh(g.calf, pantsMat);

      const hemCuff = new THREE.Mesh(g.pantHemCuff, pantsMat);
      hemCuff.position.y = -0.352;

      // Sculpted 1980s White Leather Sneaker (outsole bottom sits cleanly at world y = 0.00)
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0, -0.44, 0.032);

      // Rounded rubber midsole + dark tread outsole
      const midsole = new THREE.Mesh(g.sneakerMidsole, soleMat);
      midsole.position.set(0, 0.002, 0.012);

      const outsole = new THREE.Mesh(g.sneakerOutsole, outsoleMat);
      outsole.position.set(0, -0.022, 0.012);

      const upper = new THREE.Mesh(g.sneakerUpper, shoesMat);
      upper.position.set(0, 0.002, 0.0);

      // Crisp 80s side racing stripe, heel accent tab & instep lace bars
      const sideStripe = new THREE.Mesh(g.sneakerStripe, shoeStripeMat);
      sideStripe.position.set(0, 0.040, 0.010);
      sideStripe.rotation.x = -0.10;

      const heelTab = new THREE.Mesh(g.sneakerHeelTab, shoeStripeMat);
      heelTab.position.set(0, 0.070, -0.114);

      const lace1 = new THREE.Mesh(g.sneakerLace, soleMat);
      lace1.position.set(0, 0.072, 0.072);
      lace1.rotation.x = 0.25;
      const lace2 = new THREE.Mesh(g.sneakerLace, soleMat);
      lace2.position.set(0, 0.088, 0.044);
      lace2.rotation.x = 0.28;

      shoeGroup.add(midsole, outsole, upper, sideStripe, heelTab, lace1, lace2);
      knee.add(calf, hemCuff, shoeGroup);
      hip.add(thigh, knee);
      hip.userData.knee = knee;
      return hip;
    };

    this.leftLeg = buildLeg(-0.122);
    this.rightLeg = buildLeg(0.122);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Soft radial dark ground contact shadow disc (shared cached texture & material for 60 FPS)
    const blobShadow = new THREE.Mesh(g.blobShadow, getSharedCharacterShadowMaterial());
    blobShadow.rotation.x = -Math.PI / 2;
    blobShadow.position.y = 0.025;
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
    const nextId = weaponId || 'fists';
    if (this.weaponId === nextId) return;
    this.weaponId = nextId;
    for (const [id, mesh] of Object.entries(this.weaponMeshes)) {
      mesh.visible = id === nextId;
    }
    // Align muzzle anchor precisely to the equipped weapon barrel / warhead tip
    if (nextId === 'pistol') {
      this.muzzleAnchor.position.set(0, -0.30, 0.045);
    } else if (nextId === 'shotgun') {
      this.muzzleAnchor.position.set(0, -0.78, 0.065);
    } else if (nextId === 'rpg') {
      this.muzzleAnchor.position.set(0.015, -0.84, 0.135);
    } else {
      this.muzzleAnchor.position.set(0, -0.44, 0.055);
    }
  }

  setHitFlash(intensity = 0) {
    const val = THREE.MathUtils.clamp(Number(intensity) || 0, 0, 1);
    this.hitFlashTimer = val > 0 ? 0.16 : 0;
    for (const mat of this._flashMaterials) {
      if (val > 0) {
        mat.emissive.set('#ff3b5c');
        mat.emissiveIntensity = val * 0.55;
      } else {
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      }
    }
  }

  setPose(animState, dt = 0.016) {
    this.updateAnimation(animState, dt);
  }

  triggerAttack() {
    this.attackTimer = 0.22;
  }

  getMuzzleWorldPosition(targetVec = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.muzzleAnchor.getWorldPosition(targetVec);
  }

  updateAnimation(animState, dt, speed = 0) {
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
    }
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      const ratio = this.hitFlashTimer / 0.16;
      for (const mat of this._flashMaterials) {
        mat.emissiveIntensity = ratio * 0.55;
        if (this.hitFlashTimer === 0) mat.emissive.set('#000000');
      }
    }

    const isShotgun = this.weaponId === 'shotgun';
    const isRpg = this.weaponId === 'rpg';
    const isTwoHanded = isShotgun || isRpg;
    const holdingGun = this.weaponId === 'pistol' || this.weaponId === 'smg' || isTwoHanded;
    const leftElbow = this.leftArm.userData.elbow;
    const rightElbow = this.rightArm.userData.elbow;
    const leftKnee = this.leftLeg.userData.knee;
    const rightKnee = this.rightLeg.userData.knee;
    const kLerp = Math.min(1, dt * 12);

    // Weapon-specific shoulder/two-handed aim targets
    const aimRightX = isRpg ? -1.52 : isShotgun ? -1.32 : -1.39;
    const aimRightY = isRpg ? 0.06 : isShotgun ? 0.16 : 0;
    const aimRightZ = isRpg ? 0.06 : 0.1;
    const aimRightElbowX = isRpg ? -0.22 : isShotgun ? -0.26 : -0.18;

    const aimLeftX = isRpg ? -1.28 : -1.08;
    const aimLeftY = isRpg ? -0.52 : -0.56;
    const aimLeftZ = isRpg ? 0.14 : 0.12;
    const aimLeftElbowX = isRpg ? -0.42 : -0.48;

    if (animState === 'swim') {
      // Real 3D Swimming: horizontal prone posture, alternating freestyle/breaststroke arms, flutter-kick legs & head above water
      const swimRate = speed > 0.4 ? Math.min(9.5, 4.8 + speed * 0.65) : 5.2;
      this.animTime += dt * swimRate;

      const strokeL = Math.sin(this.animTime);
      const strokeR = -strokeL;
      const recoveryL = Math.cos(this.animTime);
      const recoveryR = -recoveryL;
      const kick = Math.sin(this.animTime * 2.4) * 0.36;

      // Tilt body smoothly to horizontal swimming posture and lower slightly to float at water surface
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, Math.PI * 0.42, Math.min(1, dt * 8));
      this.bodyPivot.position.y = THREE.MathUtils.lerp(
        this.bodyPivot.position.y,
        -0.22 + Math.sin(this.animTime * 2) * 0.035,
        Math.min(1, dt * 8)
      );
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.y,
        Math.sin(this.animTime) * 0.14,
        kLerp
      );

      // Keep Tommy's head cleanly lifted above the water surface
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, -0.68, Math.min(1, dt * 9));
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        -this.bodyPivot.rotation.y * 0.55,
        kLerp
      );

      // Smooth alternating freestyle/breaststroke arm strokes
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -2.15 + strokeL * 0.92, kLerp);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, 0.18 * recoveryL, kLerp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        -0.34 - Math.max(0, recoveryL) * 0.42,
        kLerp
      );
      if (leftElbow) {
        leftElbow.rotation.x = THREE.MathUtils.lerp(
          leftElbow.rotation.x,
          -0.32 - Math.max(0, -recoveryL) * 0.68,
          kLerp
        );
      }

      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.15 + strokeR * 0.92, kLerp);
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, -0.18 * recoveryR, kLerp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        0.34 + Math.max(0, recoveryR) * 0.42,
        kLerp
      );
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(
          rightElbow.rotation.x,
          -0.32 - Math.max(0, -recoveryR) * 0.68,
          kLerp
        );
      }

      // Rhythmic flutter-kick legs
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.12 + kick, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0.12 - kick, kLerp);
      if (leftKnee) {
        leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.24 + Math.max(0, -kick) * 0.45, kLerp);
      }
      if (rightKnee) {
        rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.24 + Math.max(0, kick) * 0.45, kLerp);
      }
    } else if (animState === 'attack') {
      // Crisp alternating right-hook / left-jab melee brawl swing (angry carjacked NPCs & fists combat!)
      this.animTime += dt * 11.5;
      const punchWave = Math.sin(this.animTime);
      const rightHook = Math.max(0, punchWave);
      const leftJab = Math.max(0, -punchWave);

      // Planted brawler stance
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -0.22, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0.24, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.26, kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.32, kLerp);

      if (holdingGun) {
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, aimRightX - rightHook * 0.18, kLerp);
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, aimRightY, kLerp);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, aimRightZ, kLerp);
        if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, aimRightElbowX, kLerp);

        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, isTwoHanded ? aimLeftX : -0.35, kLerp);
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, isTwoHanded ? aimLeftY : 0, kLerp);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, isTwoHanded ? aimLeftZ : -0.15, kLerp);
        if (leftElbow) {
          leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, isTwoHanded ? aimLeftElbowX : -0.5, kLerp);
        }
        this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, 0, kLerp);
      } else {
        // Right hook & left jab alternating from boxer guard
        const rArmX = THREE.MathUtils.lerp(-0.96, -1.78, rightHook);
        const rArmY = rightHook * 0.44;
        const rArmZ = 0.22 + rightHook * 0.34;
        const rElbowX = THREE.MathUtils.lerp(-1.32, -0.34, rightHook);

        const lArmX = THREE.MathUtils.lerp(-0.96, -1.72, leftJab);
        const lArmY = -leftJab * 0.24;
        const lArmZ = -0.22 - leftJab * 0.16;
        const lElbowX = THREE.MathUtils.lerp(-1.32, -0.14, leftJab);

        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, rArmX, Math.min(1, dt * 18));
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, rArmY, Math.min(1, dt * 18));
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, rArmZ, Math.min(1, dt * 18));
        if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, rElbowX, Math.min(1, dt * 18));

        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, lArmX, Math.min(1, dt * 18));
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, lArmY, Math.min(1, dt * 18));
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, lArmZ, Math.min(1, dt * 18));
        if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, lElbowX, Math.min(1, dt * 18));

        this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
          this.bodyPivot.rotation.y,
          -0.34 * rightHook + 0.26 * leftJab,
          Math.min(1, dt * 16)
        );
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.06, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        -this.bodyPivot.rotation.y * 0.75,
        kLerp
      );
    } else if (animState === 'walk' || animState === 'sprint') {
      const isSprint = animState === 'sprint';
      const strideSpeed = isSprint ? 13.4 : 8.2;
      const amp = isSprint ? 0.76 : 0.44;
      this.animTime += dt * strideSpeed;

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

      // Left arm: supports pump forend / RPG launch tube for two-handed weapons, swings naturally otherwise
      if (isTwoHanded) {
        this.leftArm.rotation.x = THREE.MathUtils.lerp(
          this.leftArm.rotation.x,
          aimLeftX + Math.sin(this.animTime * 2) * 0.025,
          kLerp
        );
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, aimLeftY, kLerp);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, aimLeftZ, kLerp);
        if (leftElbow) {
          leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, aimLeftElbowX, kLerp);
        }
      } else {
        this.leftArm.rotation.x = -swing * (isSprint ? 0.82 : 0.65);
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, 0, kLerp);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, -0.1, kLerp);
        if (leftElbow) {
          const lBend = isSprint ? -0.95 - Math.max(0, swing) * 0.35 : -0.28 - Math.max(0, swing) * 0.25;
          leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, lBend, kLerp);
        }
      }

      if (holdingGun) {
        this.rightArm.rotation.x = THREE.MathUtils.lerp(
          this.rightArm.rotation.x,
          aimRightX + Math.sin(this.animTime * 2) * 0.03,
          kLerp
        );
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, aimRightY, kLerp);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, aimRightZ, kLerp);
        if (rightElbow) {
          rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, aimRightElbowX, kLerp);
        }
      } else {
        this.rightArm.rotation.x = swing * (isSprint ? 0.82 : 0.65);
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, 0, kLerp);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, 0.1, kLerp);
        if (rightElbow) {
          const rBend = isSprint ? -0.95 - Math.max(0, -swing) * 0.35 : -0.28 - Math.max(0, -swing) * 0.25;
          rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, rBend, kLerp);
        }
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(
        this.bodyPivot.position.y,
        strideLift * (isSprint ? 0.075 : 0.032),
        kLerp
      );
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, isSprint ? 0.13 : 0.04, kLerp);
      this.bodyPivot.rotation.y = Math.sin(this.animTime) * (isSprint ? 0.065 : 0.038);
      this.headGroup.rotation.y = -this.bodyPivot.rotation.y * 0.7;
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        -this.bodyPivot.rotation.x * 0.55,
        kLerp
      );
    } else if (animState === 'jump') {
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.42, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.34, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.55, kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.78, kLerp);

      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, isTwoHanded ? aimLeftX : -0.68, kLerp);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, isTwoHanded ? aimLeftY : 0, kLerp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, isTwoHanded ? aimLeftZ : -0.1, kLerp);
      if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, isTwoHanded ? aimLeftElbowX : -0.55, kLerp);

      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? aimRightX : -0.68,
        kLerp
      );
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, holdingGun ? aimRightY : 0, kLerp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, holdingGun ? aimRightZ : 0.1, kLerp);
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, holdingGun ? aimRightElbowX : -0.55, kLerp);
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.04, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.07, kLerp);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, 0, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0, kLerp);
    } else {
      // Relaxed confident 1986 Vice City idle stance (smoothly restores from swim/attack/walk)
      this.animTime += dt * 2.1;
      const breath = Math.sin(this.animTime) * 0.022;

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.03, kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.03, kLerp);

      this.leftArm.rotation.x = THREE.MathUtils.lerp(
        this.leftArm.rotation.x,
        isTwoHanded ? aimLeftX + breath * 0.5 : breath,
        kLerp
      );
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, isTwoHanded ? aimLeftY : 0, kLerp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, isTwoHanded ? aimLeftZ : -0.1, kLerp);
      if (leftElbow) {
        leftElbow.rotation.x = THREE.MathUtils.lerp(
          leftElbow.rotation.x,
          isTwoHanded ? aimLeftElbowX : -0.18 + breath,
          kLerp
        );
      }

      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? aimRightX + breath * 0.4 : -breath,
        kLerp
      );
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, holdingGun ? aimRightY : 0, kLerp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, holdingGun ? aimRightZ : 0.1, kLerp);
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(
          rightElbow.rotation.x,
          holdingGun ? aimRightElbowX : -0.18 - breath,
          kLerp
        );
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, Math.abs(breath) * 0.35, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0, kLerp);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, 0, kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, Math.sin(this.animTime * 0.6) * 0.04, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, kLerp);
    }

    // Snappy gun recoil (extra kickback for Shotgun & RPG-7!) or melee punch swing
    if (this.attackTimer > 0) {
      const k = Math.sin((this.attackTimer / 0.22) * Math.PI);
      if (holdingGun) {
        const kick = isRpg ? 0.34 : isShotgun ? 0.30 : 0.24;
        this.rightArm.rotation.x = aimRightX - k * kick;
        if (rightElbow) rightElbow.rotation.x = aimRightElbowX - k * (isTwoHanded ? 0.22 : 0.18);
        if (isTwoHanded) {
          this.leftArm.rotation.x = aimLeftX - k * (isRpg ? 0.24 : 0.18);
          if (leftElbow) leftElbow.rotation.x = aimLeftElbowX - k * 0.16;
        }
      } else {
        // Crisp right-hook punch with guard left arm & torso snap
        this.rightArm.rotation.x = -1.72 * k;
        this.rightArm.rotation.y = 0.38 * k;
        this.rightArm.rotation.z = 0.14 + 0.32 * k;
        if (rightElbow) rightElbow.rotation.x = -0.35 - 0.85 * (1 - k);
        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -0.85, k * 0.7);
        if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, -1.15, k * 0.7);
        this.bodyPivot.rotation.y = -0.32 * k;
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
