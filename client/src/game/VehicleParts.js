import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NIGHT } from './NightLight.js';

// Shared by every vehicle: small shapes, the wheels, the people who sit in them, and the baking
// that joins hundreds of detail parts into a handful of draw calls through vertex colours.

// Rounding is wasted on small or wafer-thin parts, so those stay plain boxes (12 triangles, not 108)
export const rbox = (w, h, d, r = 0.04) => (Math.max(w, h, d) < 0.24 || Math.min(w, h, d) < 0.06 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)));
export const cyl = (r0, r1, h, seg = 8, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open);
export const ball = (r, sx = 1, sy = 1, sz = 1, seg = 8) => new THREE.SphereGeometry(r, seg, Math.max(4, Math.round(seg * 0.6))).scale(sx, sy, sz);

const UP = new THREE.Vector3(0, 1, 0);
// A round bar from a to b
export function rod(a, b, r, seg = 6, r1 = r) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const dir = to.clone().sub(from);
  const g = cyl(r1, r, dir.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()));
  return g.translate(...from.add(to).multiplyScalar(0.5).toArray());
}
export const pipe = (pts, r, seg = 16, sides = 6) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.15), seg, r, sides);

// add(geo, colour or material, x, y, z) onto `parent`; plain colours are turned into (shared) materials
export function toolsFor(track, parent) {
  const mats = new Map();
  const flat = (color, extra) => {
    // a texture goes by its name: written out, it would be packed into a PNG first
    const key = color + Object.entries(extra || {}).map(([k, v]) => k + (v?.isTexture ? v.uuid : JSON.stringify(v)));
    if (!mats.has(key)) mats.set(key, track(new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...extra })));
    return mats.get(key);
  };
  const add = (geo, mat, x = 0, y = 0, z = 0, into = parent) => {
    const mesh = new THREE.Mesh(track(geo), typeof mat === 'string' ? flat(mat) : mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    into.add(mesh);
    return mesh;
  };
  return { add, flat };
}

// ---------------------------------------------------------------------------------------------
// People in vehicles. Modest everyday clothes; `look` picks the colours and hair.
// the same skins, hair and tops as the people on the pavement
const SKINS = ['#f3cba8', '#e2ab80', '#c68b5f', '#9a6440', '#6f452c'];
const HAIRS = ['#17120f', '#2e1d13', '#5a3820', '#a9702f', '#dcb468'];
const SHIRTS = ['#e8776b', '#2f7f86', '#f0c45a', '#9db8d9', '#efe9df', '#9684c4'];
export function lookOf(name) {
  let h = 7;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { skin: SKINS[h % 5], hair: HAIRS[(h >>> 3) % 5], shirt: SHIRTS[(h >>> 6) % 6], long: (h >>> 9) % 3 === 0, shades: (h >>> 11) % 2 === 0 };
}

// One smooth surface through rows of rings, then coloured face by face so lips, eyes and hairline stay crisp.
// rows: [y, half width, front depth, back depth]; angles run from the front (0) round to the back (180)
function ringSurface(rows, angles, shape, colourOf) {
  const all = [...angles.slice(1).reverse().map((a) => -a), ...angles];
  const n = all.length;
  const pos = [];
  const idx = [];
  rows.forEach((row) => all.forEach((a) => pos.push(...shape(row, a))));
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const out = g.toNonIndexed();
  const colours = new Float32Array(out.attributes.position.count * 3);
  const c = new THREE.Color();
  for (let i = 0, k = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      c.set(colourOf((rows[i][0] + rows[i + 1][0]) / 2, Math.abs(all[j] + all[j + 1]) / 2));
      for (let v = 0; v < 6; v++, k++) colours.set([c.r, c.g, c.b], k * 3);
    }
  }
  out.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  g.dispose();
  return out;
}
const RAD = Math.PI / 180;
const ringPoint = (w, front, back, a) => {
  const sn = Math.sin(a * RAD);
  const cs = Math.cos(a * RAD);
  return [Math.sign(sn) * Math.abs(sn) ** 0.85 * w, Math.sign(cs) * Math.abs(cs) ** 0.8 * (cs > 0 ? front : back)];
};

const HEAD_ROWS = [
  [-0.112, 0.012, 0.052, 0], [-0.1, 0.042, 0.092, 0.015], [-0.084, 0.061, 0.097, 0.045], [-0.069, 0.071, 0.095, 0.062], [-0.06, 0.074, 0.101, 0.069],
  [-0.05, 0.077, 0.096, 0.076], [-0.03, 0.082, 0.096, 0.089], [-0.012, 0.087, 0.097, 0.099], [0.004, 0.09, 0.093, 0.105], [0.013, 0.091, 0.089, 0.107],
  [0.025, 0.092, 0.094, 0.109], [0.033, 0.093, 0.103, 0.11], [0.043, 0.093, 0.102, 0.111], [0.06, 0.093, 0.099, 0.11], [0.08, 0.088, 0.09, 0.102],
  [0.102, 0.074, 0.072, 0.087], [0.12, 0.05, 0.046, 0.061], [0.131, 0.002, 0.002, 0.002],
];
const HEAD_ANGLES = [0, 5, 11, 16, 24, 31, 43, 60, 80, 102, 128, 154, 180];
const NOSE = { [-0.03]: 0.008, [-0.012]: 0.024, 0.004: 0.014, 0.013: 0.008, 0.025: 0.004 };
// How low the hair comes, by the angle from the face
const hairline = (a) => (a < 40 ? 0.074 - a * 0.0003 : a < 75 ? 0.05 : a < 100 ? 0.015 : a < 140 ? -0.03 : -0.066);
const heads = new Map();
const skinMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0, vertexColors: true });

// The whole face and hair as one shape, shared by everyone who looks alike
function headShape(look) {
  const key = `${look.skin}${look.hair}${look.long}${look.shades}`;
  if (heads.has(key)) return heads.get(key);
  const lip = `#${new THREE.Color(look.skin).lerp(new THREE.Color('#8e3340'), 0.5).getHexString()}`;
  const hairy = (y, a) => y > hairline(a) - 0.001;
  const face = ringSurface(HEAD_ROWS, HEAD_ANGLES, ([y, w, front, back], a) => {
    const aa = Math.abs(a);
    let [x, z] = ringPoint(w, front, back, a);
    if (aa < 12) z += (NOSE[y] || 0) * (aa < 3 ? 1 : aa < 8 ? 0.6 : 0.1);
    const lift = hairy(y + 0.006, aa) ? 1.1 : 1;
    return [x * lift, y + (lift > 1 && y > 0.07 ? 0.009 : 0), z * lift];
  }, (y, a) => {
    if (hairy(y, a)) return look.hair;
    if (look.shades && y > 0.001 && y < 0.033 && a < 44) return '#15161c';
    if (y > 0.033 && y < 0.044 && a > 7 && a < 33) return look.hair;
    if (y > 0.004 && y < 0.024 && a > 11 && a < 31) return a > 16 && a < 24 ? '#2a1a12' : '#ede7df';
    if (y > -0.069 && y < -0.05 && a < 24) return y > -0.061 && y < -0.059 ? '#4a1c22' : lip;
    return look.skin;
  });
  const parts = [face];
  const hair = new THREE.Color(look.hair);
  const tinted = (g, c) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute('uv');
    const colours = new Float32Array(flat.attributes.position.count * 3);
    for (let i = 0; i < colours.length; i += 3) colours.set([c.r, c.g, c.b], i);
    flat.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return flat;
  };
  const skin = new THREE.Color(look.skin);
  for (const s of [-1, 1]) parts.push(tinted(ball(0.024, 0.45, 1, 0.75, 6).translate(s * 0.091, 0, -0.004), skin));
  if (look.long) parts.push(tinted(ball(0.1, 1.08, 1.5, 0.62, 10).translate(0, -0.085, -0.066), hair));
  const geo = mergeGeometries(parts);
  heads.set(key, geo);
  return geo;
}

// Head centred on the group origin, facing +Z
export function buildHead(add, group, look, hat) {
  const put = (g, c, x, y, z) => add(g, c, x, y, z, group);
  put(headShape(look).clone(), skinMat, 0, 0, 0);
  if (look.shades) for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.006, 0.008, 0.1), '#c8a24a', s * 0.096, 0.026, 0.05);
  if (hat) {
    put(cyl(0.108, 0.105, 0.04, 14), '#3b3528', 0, 0.098, -0.004);
    put(cyl(0.138, 0.112, 0.05, 14), hat, 0, 0.142, -0.008);
    put(new THREE.CylinderGeometry(0.128, 0.142, 0.012, 10, 1, false, -1.2, 2.4), '#15151a', 0, 0.084, 0.038).rotation.x = 0.16;
    put(cyl(0.02, 0.02, 0.012, 6).rotateX(Math.PI / 2), '#e8c24a', 0, 0.128, 0.124);
  }
}

// [height above the waist, half width, front, back]: hips, ribs, chest, shoulders sloping into the neck
const TORSO_ROWS = [[0, 0.132, 0.086, 0.086], [0.04, 0.133, 0.087, 0.087], [0.13, 0.127, 0.09, 0.084], [0.24, 0.155, 0.108, 0.094], [0.33, 0.188, 0.102, 0.1], [0.385, 0.198, 0.082, 0.094], [0.42, 0.15, 0.064, 0.076], [0.452, 0.066, 0.054, 0.058]];
const TORSO_ANGLES = [0, 8, 22, 45, 75, 105, 140, 180];

// Upper body with its waist at y = 0, leaning `lean` radians forwards
export function buildTorso(add, group, look, x, y, z, lean = 0) {
  const body = new THREE.Group();
  body.position.set(x, y, z);
  body.rotation.x = lean;
  group.add(body);
  const put = (g, c, px, py, pz) => add(g, c, px, py, pz, body);
  const { shirt, skin } = look;
  const chest = ringSurface(TORSO_ROWS, TORSO_ANGLES, ([h, w, front, back], a) => {
    const [px, pz] = ringPoint(w, front, back, a);
    return [px, h, pz];
  }, (h, a) => (h < 0.04 ? '#1c1a20' : h > 0.38 && a < 24 ? skin : a < 5 ? '#d8d2c4' : shirt));
  put(chest, skinMat, 0, 0, 0);
  put(cyl(0.047, 0.056, 0.1, 8), skin, 0, 0.475, 0.004);
  put(new THREE.TorusGeometry(0.056, 0.013, 4, 10).rotateX(Math.PI / 2 - 0.25), '#e9e4d8', 0, 0.45, 0.004); // collar
  put(new THREE.BoxGeometry(0.045, 0.03, 0.02), '#c8a24a', 0, 0.02, 0.09);
  return body;
}

// An arm from the shoulder to a hand: sleeve, elbow, bare forearm, palm and thumb
export function buildArm(add, group, look, shoulder, hand, side, glove) {
  const mid = shoulder.map((v, i) => (v + hand[i]) / 2);
  mid[0] += side * 0.05;
  mid[1] -= 0.07;
  add(rod(shoulder, mid, 0.056, 8, 0.042), look.shirt, 0, 0, 0, group);
  add(ball(0.044, 1, 1, 1, 7), glove ? look.shirt : look.skin, ...mid, group);
  add(rod(mid, hand, 0.038, 7, 0.027), glove ? look.shirt : look.skin, 0, 0, 0, group);
  const skin = glove || look.skin;
  add(rbox(0.055, 0.038, 0.075, 0.016), skin, ...hand, group);
  add(ball(0.018, 0.9, 0.9, 1.8, 5), skin, hand[0] - side * 0.032, hand[1] - 0.006, hand[2] + 0.018, group);
}

// A leg bent at the knee, with a shoe or boot
export function buildLeg(add, group, hip, knee, foot, cloth, boot = '#241b18') {
  add(rod(hip, knee, 0.082, 8, 0.062), cloth, 0, 0, 0, group);
  add(ball(0.063, 1, 1, 1, 7), cloth, ...knee, group);
  add(rod(knee, foot, 0.058, 8, 0.045), cloth, 0, 0, 0, group);
  add(rbox(0.105, 0.085, 0.22, 0.035), boot, foot[0], foot[1] - 0.02, foot[2] + 0.05, group);
  add(new THREE.BoxGeometry(0.112, 0.025, 0.228), '#0f0d0d', foot[0], foot[1] - 0.064, foot[2] + 0.05, group);
}

// ---------------------------------------------------------------------------------------------
// Lacquer, chrome, glass and lamps. No cube camera and no environment map: the shader works out what a surface
// mirrors from the colours of the fog and the lights (so it follows the time of day) and one small painted skyline.
let town = null;
function townStrip() {
  if (town || typeof document === 'undefined') return town;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true });
  let seed = 7;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 512, 64);
  g.globalCompositeOperation = 'lighter';
  // red: buildings and palms, green: warm windows, blue: pink neon
  for (let x = 0; x < 512; ) {
    const w = 14 + rnd() * 30;
    const h = 7 + rnd() * rnd() * 36;
    g.fillStyle = '#f00';
    g.fillRect(x, 64 - h, w, h);
    g.fillStyle = '#0f0';
    for (let wy = 67 - h; wy < 60; wy += 6) for (let wx = x + 3; wx < x + w - 4; wx += 6) if (rnd() < 0.3) g.fillRect(wx, wy, 3, 2);
    if (rnd() < 0.4) {
      g.fillStyle = '#00f';
      g.fillRect(x + 2, 65 - h, w * 0.5, 2);
    }
    x += w + rnd() * 12;
  }
  g.strokeStyle = '#f00';
  g.lineCap = 'round';
  for (let x = 24; x < 490; x += 50 + rnd() * 70) {
    const top = 12 + rnd() * 16;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, 64);
    g.quadraticCurveTo(x + 7, 40, x + 2, top);
    g.stroke();
    g.lineWidth = 2.4;
    for (const [dx, dy] of [[-18, 6], [-14, -4], [-5, -10], [7, -9], [15, -2], [17, 8]]) {
      g.beginPath();
      g.moveTo(x + 2, top);
      g.quadraticCurveTo(x + 2 + dx * 0.6, top + dy - 6, x + 2 + dx, top + dy);
      g.stroke();
    }
  }
  town = new THREE.CanvasTexture(c);
  town.wrapS = THREE.RepeatWrapping;
  town.generateMipmaps = false;
  town.minFilter = THREE.LinearFilter;
  return town;
}

const MIRROR = /* glsl */ `
uniform sampler2D uTown;
varying vec3 vObj;
varying vec3 vObjN;
varying vec3 vRay;
float shineHash( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
// What lies in world direction r: sky, the town round the horizon, the street below
vec3 mirrorOf( vec3 r ) {
  float night = uCityNight[ 0 ];
  vec3 horizon = vec3( 0.5, 0.66, 0.78 );
  vec3 zenith = vec3( 0.12, 0.3, 0.62 );
  vec3 ground = vec3( 0.12, 0.1, 0.09 );
  #ifdef USE_FOG
    horizon = fogColor;
  #endif
  #if NUM_HEMI_LIGHTS > 0
    zenith = hemisphereLights[ 0 ].skyColor * ( 0.62 - 0.44 * night );
    ground = hemisphereLights[ 0 ].groundColor * 0.16;
  #endif
  vec3 c = mix( horizon * 1.25, zenith, smoothstep( 0.03, 0.55, r.y ) );
  vec4 t = texture2D( uTown, vec2( atan( r.x, r.z ) * 0.159155 + 0.5, r.y * 2.8 ) );
  float up = step( r.y, 0.35 ) * smoothstep( -0.01, 0.01, r.y );
  c = mix( c, horizon * 0.2 + ground * 0.4, t.r * up );
  c += up * night * ( t.g * vec3( 1.5, 0.9, 0.35 ) + t.b * vec3( 1.1, 0.12, 0.55 ) );
  vec3 below = mix( horizon * 0.22 + ground * 0.3, ground * 0.55, smoothstep( 0.0, 0.4, -r.y ) );
  return mix( c, below, smoothstep( 0.015, -0.02, r.y ) );
}
`;

// What each finish does to the light three has worked out (mr: mirrored direction, nv: how head-on it is seen)
const FINISH = {
  paint: /* glsl */ `
    float gloss = 1.0 - 0.8 * smoothstep( 0.3, 0.5, roughnessFactor );
    outgoingLight = mix( outgoingLight, mirrorOf( mr ), ( 0.075 + 0.68 * rim ) * gloss );
    // counted as own light, so the night grade does not drain it and the colours in traffic stay apart
    // and the street's lamps and neon caught in the lacquer: a warm one overhead, a pink one low down the kerb
    vec3 own = diffuseColor.rgb * ( 0.075 + 0.16 * smoothstep( -0.2, 0.9, mr.y ) ) * night
      + ( vec3( 1.0, 0.6, 0.25 ) * pow( saturate( dot( mr, vec3( 0.48, 0.77, 0.42 ) ) ), 24.0 )
        + vec3( 0.45, 0.05, 0.22 ) * pow( saturate( dot( mr, vec3( -0.97, 0.19, -0.13 ) ) ), 12.0 ) ) * 0.55 * gloss * night
      // the night sky in the lacquer, whatever the colour: a navy camper was one flat black shape
      + vec3( 0.022, 0.022, 0.05 ) * smoothstep( -0.15, 0.85, mr.y ) * night * gloss;
    totalEmissiveRadiance += own;
    outgoingLight += own;
    if ( uFlake > 0.0 ) {
      float spark = shineHash( floor( vObj * 260.0 ) );
      outgoingLight *= 1.0 + step( 0.9, spark ) * 0.22 * uFlake * ( 1.0 - smoothstep( 2.0, 7.0, length( vViewPosition ) ) );
    }`,
  metal: /* glsl */ `
    outgoingLight = mix( outgoingLight, mirrorOf( mr ) * diffuseColor.rgb * 1.6 + diffuseColor.rgb * 0.02, 0.75 );`,
  mixed: /* glsl */ `
    outgoingLight = mix( outgoingLight, mirrorOf( mr ) * diffuseColor.rgb * 1.5, smoothstep( 0.6, 0.9, metalnessFactor ) * 0.7 );
    // rims and the people in the seats would be black holes at night: rims catch the most
    vec3 own = diffuseColor.rgb * night * mix( 0.1, 0.24, smoothstep( 0.6, 0.9, metalnessFactor ) );
    totalEmissiveRadiance += own;
    outgoingLight += own;`,
  glass: /* glsl */ `
    float sweep = vObj.y * 1.1 - vObj.z * 0.55 + abs( vObj.x ) * 0.35;
    float F = 0.07 + 0.85 * pow( 1.0 - nv, 3.0 ) + 0.09 * smoothstep( 0.1, 0.04, abs( fract( sweep * 0.85 ) - 0.5 ) );
    F = min( F, 0.95 );
    float a = diffuseColor.a + F * ( 1.0 - diffuseColor.a );
    outgoingLight = ( outgoingLight * diffuseColor.a * ( 1.0 - F ) + mirrorOf( mr ) * F * 1.3 ) / a + vec3( 0.07, 0.04, 0.02 ) * night;
    diffuseColor.a = a;`,
  lamp: /* glsl */ `
    // by day a dark headlamp is not a dark hole: a silver bowl behind clear glass (a switched-off one has no glow at all)
    float off = 1.0 - step( 0.02, totalEmissiveRadiance.r );
    outgoingLight = mix( outgoingLight, mirrorOf( mr ) * 0.75 + ( 0.16 + 0.5 * pow( nv, 24.0 ) ) * ( 1.0 - 0.8 * night ), off * 0.85 );
    outgoingLight *= ( 0.84 + 0.16 * step( 0.5, fract( ( vObj.x + vObj.y ) * 34.0 ) ) ) * ( 0.75 + 0.55 * pow( nv, 8.0 ) );
    vec3 own = diffuseColor.rgb * night * ( 0.4 + 1.2 * pow( nv, 12.0 ) ); // a lit lens is not dimmed with the rest
    totalEmissiveRadiance += own;
    outgoingLight += own;
    outgoingLight = mix( outgoingLight, mirrorOf( mr ), 0.04 + 0.45 * rim );`,
  plate: /* glsl */ `
    outgoingLight += diffuseColor.rgb * night * 0.45;`,
  // The windows of vans, buses and trucks are panels on a solid body, so the cabin behind them is painted by
  // following the eye's ray into a box: roof lining, the far windows, seat backs and the people on them
  window: /* glsl */ `
    float w0 = uCab.x, w1 = uCab.y, gap = uCab.z, deep = uCab.w;
    vec3 D = normalize( vRay );
    bool flank = abs( vObjN.x ) > 0.6;
    float into = max( abs( flank ? D.x : D.z ), 0.12 );
    float lat = flank ? vObj.z : vObj.x;
    float latD = flank ? D.z : D.x;
    // seen from above, the eye falls on door trim and floor, lit a little through the glass: never a black slab
    vec3 inside = mix( vec3( 0.018, 0.016, 0.02 ), vec3( 0.055, 0.05, 0.055 ), smoothstep( w0 - 0.25, w1, vObj.y + D.y * 0.7 / into ) );
    float tFar = ( flank ? 2.0 * deep : 2.4 ) / into;
    float farY = vObj.y + D.y * tFar;
    if ( farY > w1 ) inside = vec3( 0.085, 0.09, 0.105 );
    else if ( flank && farY > w0 && fract( ( lat + latD * tFar ) / gap ) > 0.14 ) inside = mirrorOf( inverseTransformDirection( - geometryViewDir, viewMatrix ) ) * 0.4;
    float tMid = ( flank ? deep * 0.55 : 0.6 ) / into;
    float qy = vObj.y + D.y * tMid;
    float q = lat + latD * tMid;
    float place = flank ? gap : deep * 0.9;
    float cell = floor( q / place );
    float centre = ( cell + 0.5 ) * place;
    float who = step( shineHash( vec3( cell, uSit.w, 1.0 ) ), uSit.x );
    if ( uSit.y > 0.5 ) { who = 1.0; centre = flank ? uSit.z : -0.45 * deep; }
    float dx = q - centre;
    float dy = qy - ( w0 + 0.22 );
    float side = clamp( 0.75 - dx * 2.2 + dy * 1.8, 0.45, 1.25 );
    if ( abs( dx ) < 0.19 && qy < w0 + 0.19 - 2.0 * dx * dx ) inside = uSeat * ( 0.55 + max( 0.0, qy - w0 ) * 2.0 );
    if ( who > 0.5 ) {
      float tone = shineHash( vec3( cell, uSit.w, 5.0 ) );
      vec3 shirt = 0.04 + 0.3 * vec3( shineHash( vec3( cell, uSit.w, 2.0 ) ), shineHash( vec3( cell, uSit.w, 3.0 ) ), shineHash( vec3( cell, uSit.w, 4.0 ) ) );
      vec3 skin = mix( vec3( 0.25, 0.12, 0.06 ), vec3( 0.66, 0.4, 0.26 ), tone );
      // side windows see him in profile, looking up the road; the screen sees him face on
      float seen = flank ? 1.0 : 0.0;
      vec2 body = vec2( dx * mix( 0.8, 1.15, seen ), dy + 0.29 );
      if ( length( body ) < 0.18 ) inside = shirt * side * ( 1.15 - 6.0 * dot( body, body ) );
      if ( abs( dx - 0.005 * seen ) < 0.038 && dy > -0.15 && dy < -0.06 ) inside = skin * side * 0.6; // neck
      vec2 h = vec2( dx * 1.22, dy ) / 0.112;
      float nose = seen * step( length( vec2( dx - 0.092, dy + 0.012 ) ), 0.024 );
      if ( dot( h, h ) < 1.0 || nose > 0.0 ) {
        inside = skin * side * ( 0.6 + 0.55 * sqrt( max( 0.0, 1.0 - dot( h, h ) ) ) );
        float eye = length( vec2( flank ? dx - 0.055 : abs( dx ) - 0.034, ( dy - 0.008 ) * 1.6 ) );
        bool behind = ! flank && vObjN.z < -0.5; // through a rear window it is the back of a head
        if ( ! behind && eye < 0.017 ) inside *= 0.25;
        if ( ! behind && abs( dy + 0.048 ) < 0.008 && abs( dx - 0.05 * seen ) < 0.028 ) inside *= 0.55; // mouth
        // hair: over the crown, and down the back of the head
        if ( ( behind && dy > -0.05 ) || dy > 0.045 - dx * dx * 4.0 - seen * max( 0.0, -dx ) * 0.9 || ( ! flank && dot( h, h ) > 0.72 && dy > -0.02 ) )
          inside = vec3( 0.03, 0.018, 0.012 ) * side * ( 1.0 + 3.0 * tone * tone );
      }
      if ( uSit.y > 0.5 ) { // the driver holds a wheel
        if ( flank ) {
          vec2 a = vec2( dx, dy + 0.2 ), b = vec2( 0.27, -0.07 );
          if ( length( a - b * clamp( dot( a, b ) / dot( b, b ), 0.0, 1.0 ) ) < 0.032 ) inside = shirt * side * 0.8;
          if ( length( vec2( dx - 0.28, dy + 0.27 ) ) < 0.032 ) inside = skin * 0.8;
          if ( abs( length( vec2( ( dx - 0.3 - ( dy + 0.28 ) * 0.4 ) * 3.0, dy + 0.28 ) ) - 0.11 ) < 0.018 ) inside = vec3( 0.012 );
        } else if ( abs( length( vec2( dx, ( dy + 0.36 ) * 1.5 ) ) - 0.17 ) < 0.018 ) inside = vec3( 0.012 );
      }
    }
    inside *= mix( vec3( 1.0 ), vec3( 0.1, 0.11, 0.17 ), night ) + vec3( 1.9, 1.25, 0.65 ) * uLit * night;
    // a lamp in the roof of those that carry people: the cabin glows through the glass, brightest up by the lining
    vec3 glow = vec3( 0.5, 0.29, 0.1 ) * uLit * night * smoothstep( w0, w1, vObj.y ) * ( ! flank && vObjN.z > -0.5 ? 0.45 : 1.0 ); // less so round the man driving
    inside += glow;
    float sweep = vObj.y * 1.1 - vObj.z * 0.55 + abs( vObj.x ) * 0.35;
    float F = min( 0.95, ( flank ? 0.24 : 0.12 ) + 0.62 * pow( 1.0 - nv, 3.0 ) + 0.09 * smoothstep( 0.16, 0.04, abs( fract( sweep * 0.7 ) - 0.5 ) ) );
    F *= 1.0 - 0.6 * uLit * night; // a lit cabin wins over what the glass reflects
    // a pane is never quite flat: its reflection runs from the street at the sill up through the skyline to open sky
    float up = clamp( ( vObj.y - w0 ) / ( w1 - w0 ), 0.0, 1.0 );
    outgoingLight = inside * ( 1.0 - F ) + mirrorOf( normalize( mr + vec3( 0.0, up * 0.75 - 0.22, 0.0 ) ) ) * F * 1.3;
    totalEmissiveRadiance += glow * ( 1.0 - F ); // counted as own light, as with the paint`,
};

export class ShineMaterial extends THREE.MeshStandardMaterial {
  // `look` travels with every copy (userData), so each copy of a rig gets its own uniforms
  constructor(params, kind = 'paint', look) {
    super(params);
    this.userData = { kind, ...look };
  }

  get isShine() {
    return true;
  }

  customProgramCacheKey() {
    return `shine-${this.userData.kind}`;
  }

  onBeforeCompile(shader) {
    const { kind, flake = 0, fade = 0, cab = [1, 2, 1, 1], sit = [0, 0, 0, 0], seat = '#20242e', lit = 0 } = this.userData;
    Object.assign(shader.uniforms, {
      uTown: { value: townStrip() },
      uFlake: { value: flake },
      uFade: { value: fade },
      uCab: { value: new THREE.Vector4(...cab) },
      uSit: { value: new THREE.Vector4(...sit) },
      uSeat: { value: new THREE.Color(seat) },
      uLit: { value: lit },
    });
    const mixed = kind === 'mixed';
    shader.vertexShader = `varying vec3 vObj;\nvarying vec3 vObjN;\nvarying vec3 vRay;\n${mixed ? 'attribute vec2 surf;\nvarying vec2 vSurf;\n' : ''}${shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>${mixed ? '\nvSurf = surf;' : ''}
      vObj = position;
      vObjN = normal;
      vRay = position - transpose( mat3( modelMatrix ) ) * ( cameraPosition - modelMatrix[ 3 ].xyz );`
    )}`;
    let f = `uniform float uFlake;\nuniform float uFade;\nuniform vec4 uCab;\nuniform vec4 uSit;\nuniform vec3 uSeat;\nuniform float uLit;\n${mixed ? 'varying vec2 vSurf;\n' : ''}${shader.fragmentShader}`;
    f = f.replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${MIRROR}`);
    if (mixed) {
      f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;');
    }
    if (kind === 'paint') {
      // Sun-faded and dusty on everything that looks at the sky
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
      // broad and faint: metre-sized blobs of it read as a skin disease on a roof
      float chalk = uFade * smoothstep( 0.5, 0.95, vObjN.y ) * ( 0.62 + 0.1 * sin( vObj.x * 1.9 + vObj.z * 0.8 ) * sin( vObj.z * 1.3 - vObj.x * 0.6 ) + 0.12 * shineHash( floor( vObj * 55.0 ) ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) * 0.5 + 0.2 ), chalk );`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min( 1.0, roughnessFactor + chalk * 0.45 );');
    }
    shader.fragmentShader = f.replace('#include <opaque_fragment>', `{
      vec3 mr = inverseTransformDirection( reflect( - geometryViewDir, normal ), viewMatrix );
      float nv = saturate( dot( normal, geometryViewDir ) );
      float rim = pow( 1.0 - nv, 4.0 );
      float night = uCityNight[ 0 ];
      ${FINISH[kind]}
    }
    #include <opaque_fragment>`);
    shader.uniforms.uCityNight = { value: NIGHT };
  }
}

// Soft additive halos round the lamps and their light on the road: by day the road ones are not there at all
export class GlowMaterial extends THREE.MeshBasicMaterial {
  customProgramCacheKey() {
    return 'vehicle-glow';
  }

  onBeforeCompile(shader) {
    shader.uniforms.uCityNight = { value: NIGHT };
    shader.vertexShader = `varying float vRoad;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = step( position.y, 0.12 );')}`;
    shader.fragmentShader = `varying float vRoad;\n${shader.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.a *= vRoad > 0.5 ? uCityNight[ 0 ] : 0.35 + 0.65 * uCityNight[ 0 ];'
    )}`;
  }
}

// ---------------------------------------------------------------------------------------------
// Baking
const colored = (color, roughness, metalness, envMapIntensity = 1.4) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity, vertexColors: true });
// The material colour is the typical one of its kind; vertex colours give the exact one.
const KIND = {
  dark: colored('#1a1a22', 0.62, 0.2, 1.1),
  metal: new ShineMaterial({ color: '#d9e0ea', roughness: 0.2, metalness: 0.88, envMapIntensity: 1.0, vertexColors: true }, 'metal'),
  colour: colored('#ffffff', 0.45, 0.1),
};
// One material for parts of mixed finish (wheels, people): roughness and shine travel with each corner
const mixed = new ShineMaterial({ color: '#ffffff', roughness: 1, metalness: 1, envMapIntensity: 1.1, vertexColors: true }, 'mixed');

// A copy of a part in its place, carrying only what the joined mesh needs
function placed(mesh, matrix, extra) {
  const src = mesh.geometry;
  const g = new THREE.BufferGeometry();
  const n = src.attributes.position.count;
  g.setAttribute('position', src.attributes.position.clone());
  g.setAttribute('normal', src.attributes.normal.clone());
  const index = src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i);
  if (matrix.determinant() < 0) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  g.setIndex(index);
  g.applyMatrix4(matrix);
  if (extra.uv) g.setAttribute('uv', src.attributes.uv ? src.attributes.uv.clone() : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (extra.color) {
    const own = src.attributes.color;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const [r, gr, b] = extra.color;
      colors.set(own ? [r * own.getX(i), gr * own.getY(i), b * own.getZ(i)] : extra.color, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  if (extra.surf) {
    const surf = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) surf.set(extra.surf, i * 2);
    g.setAttribute('surf', new THREE.BufferAttribute(surf, 2));
  }
  return g;
}

// Road dust low on the paint, in soft uneven patches
function dirty(geometry, { y, amount }) {
  const pos = geometry.attributes.position;
  const color = geometry.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const patch = Math.sin(px * 9.1 + pz * 5.3) * Math.sin(py * 13.7 - pz * 7.9) * 0.5 + 0.5;
    const t = amount * THREE.MathUtils.clamp((y - py) / 0.3, 0, 1) * (0.55 + 0.45 * patch);
    color.setXYZ(i, color.getX(i) * (1 - 0.34 * t), color.getY(i) * (1 - 0.4 * t), color.getZ(i) * (1 - 0.5 * t));
  }
}

const plain = (m) => m.isMeshStandardMaterial && !m.isShine && !m.map && !m.emissiveMap && !m.transparent && m.side === THREE.FrontSide && (m.emissive.getHex() === 0 || m.emissiveIntensity === 0);

// Joins everything that does not move on its own. Whatever the rig keeps a reference to stays
// separate (lamps, wheels, rotors, driver), and materials the rig changes are never recoloured.
export function bakeParts(rig, root = rig.group) {
  const keep = new Set([root]);
  const live = new Set();
  const seen = new Set();
  const find = (v) => {
    if (!v || typeof v !== 'object' || seen.has(v) || ArrayBuffer.isView(v) || v.isBufferGeometry || v.isTexture) return;
    seen.add(v);
    if (v.isMaterial) live.add(v);
    else if (v.isObject3D) { keep.add(v); find(v.userData); }
    else if (v instanceof Map || v instanceof Set || Array.isArray(v)) v.forEach(find);
    else if (Object.getPrototypeOf(v) === Object.prototype) Object.values(v).forEach(find);
  };
  const { disposables, hitMeshes, ...state } = rig;
  Object.values(state).forEach(find);
  root.traverse((o) => { if (!o.visible) keep.add(o); });
  for (const o of [...keep]) for (let p = o.parent; p && p !== root.parent; p = p.parent) keep.add(p);

  const single = new Set([...(rig.wheelMeshes || []), rig.seatedDriver, rig.driverHeadGroup, rig.driverArmsGroup, rig.steeringWheelPivot]);
  const groups = new Map();
  const visit = (node, anchor, matrix, one) => {
    for (const child of node.children) {
      if (keep.has(child) && !child.isMesh) {
        visit(child, child, new THREE.Matrix4(), one || single.has(child));
        continue;
      }
      child.updateMatrix();
      const local = matrix.clone().multiply(child.matrix);
      const m = child.material;
      if (!keep.has(child) && child.isMesh && m !== mixed && !child.isInstancedMesh && !child.children.length && child.frustumCulled && !Array.isArray(m) && child.geometry.attributes.normal) {
        let kind = m;
        if (one && plain(m) && (!live.has(m) || m === rig.paintMat)) kind = 'mixed';
        else if (m === rig.paintMat) kind = 'paint';
        else if (plain(m) && !live.has(m)) {
          const c = m.color;
          if (m.metalness > 0.6) kind = 'metal';
          else if (Math.max(c.r, c.g, c.b) < 0.09) kind = 'dark';
          else kind = 'colour';
        }
        const key = `${anchor.id}|${typeof kind === 'string' ? kind : kind.id}`;
        if (!groups.has(key)) groups.set(key, { anchor, kind, parts: [] });
        groups.get(key).parts.push({ mesh: child, local });
      }
      visit(child, anchor, local, one);
    }
  };
  visit(root, root, new THREE.Matrix4(), false);

  if (rig.paintMat && [...groups.values()].some((g) => g.kind === 'paint')) rig.paintMat.vertexColors = true;
  for (const { anchor, kind, parts } of groups.values()) {
    const list = parts.map(({ mesh, local }) => {
      const m = mesh.material;
      if (kind === 'mixed') return placed(mesh, local, { color: m.color.toArray(), surf: [m.roughness, m.metalness] });
      if (kind === 'paint') return placed(mesh, local, { color: [1, 1, 1] });
      if (typeof kind === 'string') {
        const base = KIND[kind].color;
        return placed(mesh, local, { color: [m.color.r / base.r, m.color.g / base.g, m.color.b / base.b] });
      }
      return placed(mesh, local, { uv: true, color: m.vertexColors ? [1, 1, 1] : null });
    });
    const geometry = mergeGeometries(list);
    for (const g of list) g.dispose();
    if (kind === 'paint' && rig.dirt) dirty(geometry, rig.dirt);
    rig.disposables.push(geometry);
    const material = kind === 'mixed' ? mixed : kind === 'paint' ? rig.paintMat : typeof kind === 'string' ? KIND[kind] : kind;
    const merged = new THREE.Mesh(geometry, material);
    merged.castShadow = parts.some((p) => p.mesh.castShadow);
    merged.receiveShadow = kind === 'paint';
    merged.renderOrder = parts[0].mesh.renderOrder;
    for (const { mesh } of parts) {
      const i = rig.hitMeshes?.indexOf(mesh) ?? -1;
      if (i >= 0) rig.hitMeshes.splice(i, 1);
      mesh.removeFromParent();
    }
    if (rig.hitMeshes && (kind === 'paint' || kind === 'dark')) rig.hitMeshes.push(merged);
    anchor.add(merged);
  }
  // A paint part that had to stay on its own still needs colours once the paint material reads them
  if (rig.paintMat?.vertexColors) root.traverse((o) => {
    if (o.isMesh && o.material === rig.paintMat && !o.geometry.attributes.color) {
      o.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 3).fill(1), 3));
    }
  });
}

// ---------------------------------------------------------------------------------------------
// Wheels: one mesh each, tyre and metalwork together
const paintVerts = (geo, hex, rough, metal) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const colors = new Float32Array(n * 3);
  const surf = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    colors.set([c.r, c.g, c.b], i * 3);
    surf.set([rough, metal], i * 2);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 2));
  return g;
};
const lathe = (points, seg) => new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2);

const wheelCache = new Map();
// Axle along X, outer face towards +X. rim: star | five | wire | dish | steel | white
export function wheelGeometry(r, width, rim = 'five', offroad = false) {
  const key = `${r}|${width}|${rim}|${offroad}`;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const h = width / 2;
  const ri = r * (rim === 'white' || rim === 'steel' ? 0.6 : 0.66);
  const parts = [];
  const put = (g, hex, rough, metal) => {
    const out = paintVerts(g, hex, rough, metal);
    parts.push(out);
    return out;
  };
  const rubber = (g, hex = '#18181d') => put(g, hex, 0.9, 0.02);

  // Sidewalls with a raised band, and a tread with two grooves round it
  rubber(lathe([[ri, -h * 0.86], [r * 0.8, -h * 0.98], [r * 0.83, -h * 1.03], [r * 0.9, -h], [r * 0.975, -h * 0.8]], 22));
  rubber(lathe([[r * 0.975, h * 0.8], [r * 0.9, h], [r * 0.83, h * 1.03], [r * 0.8, h * 0.98], [ri, h * 0.86]], 22));
  const tread = [[r * 0.975, -0.8], [r, -0.6], [r, -0.3], [r * 0.945, -0.22], [r, -0.14], [r, 0.14], [r * 0.945, 0.22], [r, 0.3], [r, 0.6], [r * 0.975, 0.8]];
  const tyre = rubber(lathe(tread.map(([rr, x]) => [rr, x * h]), 22));
  // Blocks across the tread: every other slice is a shade darker
  const pos = tyre.attributes.position;
  const col = tyre.attributes.color;
  for (let i = 0; i < pos.count; i += 3) {
    const y = pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2);
    const z = pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2);
    if (Math.floor((Math.atan2(z, y) / Math.PI + 1) * 11) % 2) for (let k = i; k < i + 3; k++) col.setXYZ(k, col.getX(k) * 0.45, col.getY(k) * 0.45, col.getZ(k) * 0.45);
  }
  if (offroad) for (let i = 0; i < 11; i++) {
    for (const s of [-1, 1]) rubber(new THREE.BoxGeometry(h * 0.62, r * 0.07, r * 0.13).translate(s * h * 0.6, r * 1.005, 0).rotateX(((i + (s > 0 ? 0.5 : 0)) * Math.PI * 2) / 11));
  }
  // (A lathe faces away from the axle side it is drawn towards, so faces seen from outside run from the rim inwards)
  if (rim === 'white') put(lathe([[r * 0.82, h * 1.045], [ri * 1.03, h * 0.92]], 22), '#f1eee4', 0.75, 0.02);
  else {
    // Maker's lettering, read as a few pale dashes on the sidewall
    for (const a of [0, Math.PI]) for (let i = 0; i < 4; i++) {
      put(new THREE.BoxGeometry(0.004, r * 0.055, r * 0.05).translate(h * 1.035, r * 0.84, 0).rotateX(a + i * 0.11), '#8d8d92', 0.8, 0);
    }
  }

  const face = rim === 'steel' ? ['#aab0b9', 0.42, 0.55] : ['#dde3ec', 0.18, 0.88];
  // Barrel and lip of the rim
  put(lathe([[ri, h * 0.8], [ri * 1.01, h * 0.88], [ri * 0.96, h * 0.9], [ri * 0.9, h * 0.62], [ri * 0.88, -h * 0.8]], 16), ...face);
  put(lathe([[ri * 0.9, -h * 0.05], [0.001, -h * 0.05]], 14), '#08080b', 0.9, 0); // inside of the barrel
  put(lathe([[ri * 0.74, h * 0.18], [ri * 0.3, h * 0.16]], 14), '#77787f', 0.38, 0.9); // brake disc
  put(lathe([[ri * 0.3, h * 0.2], [0.001, h * 0.2]], 12), '#2a2a30', 0.6, 0.5);
  const spoke = (n, wBase, wTip, x = 0.55) => {
    for (let i = 0; i < n; i++) {
      const s = new THREE.BoxGeometry(h * 0.3, ri * 0.72, 1);
      const p = s.attributes.position;
      for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) * (p.getY(k) > 0 ? wTip : wBase));
      s.translate(h * x, ri * 0.56, 0).rotateX((i * Math.PI * 2) / n);
      put(s, ...face);
    }
  };
  if (rim === 'five') spoke(5, ri * 0.34, ri * 0.22);
  else if (rim === 'star') { spoke(5, ri * 0.14, ri * 0.11, 0.6); spoke(10, ri * 0.09, ri * 0.08, 0.45); }
  else if (rim === 'wire') spoke(20, 0.011, 0.009, 0.6);
  else {
    // A pressed disc with holes (steel) or slots (dish, white)
    put(lathe([[ri * 0.9, h * 0.52], [ri * 0.52, h * 0.36], [ri * 0.4, h * 0.56], [0.001, h * 0.58]], 16), ...(rim === 'white' ? ['#e8edf4', 0.14, 0.92] : face));
    const n = rim === 'dish' ? 14 : 8;
    for (let i = 0; i < n; i++) {
      put(new THREE.CircleGeometry(ri * (rim === 'dish' ? 0.055 : 0.1), 6).rotateY(Math.PI / 2).translate(h * 0.47, ri * 0.72, 0).rotateX((i * Math.PI * 2) / n), '#15151a', 0.8, 0.1);
    }
  }
  // Hub cap and wheel nuts
  put(lathe([[ri * 0.27, h * 0.56], [ri * 0.2, h * 0.7], [ri * 0.14, h * 0.9], [0.001, h * 0.95]], 10), rim === 'white' ? '#eef2f8' : '#cfd6e0', 0.15, 0.92);
  if (rim !== 'wire' && rim !== 'white') for (let i = 0; i < 5; i++) {
    put(cyl(ri * 0.055, ri * 0.065, h * 0.2, 6).rotateZ(-Math.PI / 2).translate(h * 0.66, ri * 0.36, 0).rotateX((i * Math.PI * 2) / 5 + 0.6), '#565b66', 0.3, 0.85);
  }
  put(cyl(0.012, 0.012, h * 0.3, 5).rotateZ(Math.PI / 2).translate(h * 0.9, ri * 0.9, 0), '#202024', 0.6, 0.3); // air valve

  const out = mergeGeometries(parts);
  wheelCache.set(key, out);
  return out;
}

// The mesh of one wheel, mirrored for the other side of the car by turning it round
const mirrored = new Map();
const twins = new WeakMap();
// side 0 is a wheel standing on its own, seen from both sides: the two faces in one draw call
export function wheelMesh(geometry, side) {
  let g = geometry;
  if (side < 0) {
    if (!mirrored.has(geometry)) mirrored.set(geometry, geometry.clone().rotateY(Math.PI));
    g = mirrored.get(geometry);
  } else if (!side) {
    if (!twins.has(geometry)) twins.set(geometry, mergeGeometries([geometry, geometry.clone().rotateY(Math.PI).scale(0.999, 1, 1)]));
    g = twins.get(geometry);
  }
  const mesh = new THREE.Mesh(g, mixed);
  mesh.castShadow = true;
  return mesh;
}
