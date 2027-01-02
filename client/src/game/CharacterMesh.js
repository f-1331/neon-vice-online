import * as THREE from 'three';
import { mergeStaticMeshes } from './renderCost.js';
import { getOutfitById } from '../config/outfits.js';
import { buildHead } from './PeopleHead.js';
import { buildWeapon } from './WeaponModels.js';
import { BONE_NAMES, ClothMaterial, PRINTS, SLOT, bodyDims, bodyGeometry, recipeFor, restPose } from './PeopleBody.js';

function createNameTagSprite(nickname, isHost, accentHex) {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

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
  ctx.fillText(String(label || '').slice(0, 20), 160, 37);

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

const blobShadowGeometry = new THREE.CircleGeometry(0.42, 14);

// What someone standing about does now and then: [shoulder x, y, z, elbow] per arm, head [down, turn]
const GESTURES = {
  watch: { L: [-0.01, 0.97, -0.38, -1.77], head: [0.36, -0.25] },
  hips: { L: [1.15, 0.7, -1.02, -1.57], R: [1.15, -0.7, 1.02, -1.57] },
  fold: { L: [-0.23, 1.23, -0.02, -1.62], R: [-0.17, -1.12, 0.1, -1.77] },
};
const IDLE_TURNS = [null, 'watch', null, 'hips', null, 'fold', null];
const GLANCES = [0, 0.5, 0.08, -0.55, 0, 0.2, -0.15];
// How each outfit stands in the shop window (the one rig that has no name); null is arms at ease
const ONE_HIP = { R: GESTURES.hips.R };
const STANCES = { 'vice-white': ONE_HIP, 'neon-pink': ONE_HIP, 'miami-cyan': GESTURES.hips, 'beach-shorts': GESTURES.hips, 'biker-leather': GESTURES.fold, 'golf-club': ONE_HIP, 'tuxedo-boss': GESTURES.watch, 'crimson-suit': GESTURES.fold };

// Where the arms go to aim: [shoulder x, y, z, elbow] for each
function aimPose(id) {
  if (id === 'rpg') return { R: [0.32, -0.02, 0, -2.02], L: [-1.51, 0.79, 0.78, -0.66] };
  if (id === 'shotgun' || id === 'sniper') return { R: [0.32, -0.12, -0.13, -1.91], L: [-1.37, 0.76, 0.61, -0.41] };
  return { R: [-1.39, 0.02, 0.08, -0.18], L: [-1.37, 0.76, 0.61, -0.41] };
}
// A long gun held by somebody who is not aiming: across the body, muzzle to the ground
const LOW_READY = {
  shotgun: { R: [0.56, -0.84, 0.73, -1.4], L: [-0.9, 1.01, 0.41, -0.09] },
  sniper: { R: [0.51, -0.8, 0.6, -1.43], L: [-0.63, 0.37, 0.29, -0.05] },
  rpg: { R: [0.43, -0.84, 0.57, -1.26], L: [-0.72, 0.71, 0.33, -0.21] },
};

// Further off the lighter copy in the same buffer is drawn, and people too small to see are skipped
function pickDetail(renderer, scene, camera, geometry) {
  const e = this.matrixWorld.elements;
  const c = camera.matrixWorld.elements;
  const zoom = Math.min(1, Math.tan(((camera.fov || 60) * Math.PI) / 360) / Math.tan(Math.PI / 6));
  const away = Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]) * zoom;
  const { nearCount, farCount } = geometry.userData;
  if (away > 90) geometry.setDrawRange(0, 0);
  else if (away > 16) geometry.setDrawRange(nearCount, farCount);
}

// Back to the near shape, which is what ray hits are tested against
function fullDetail(renderer, scene, camera, geometry) {
  geometry.setDrawRange(0, geometry.userData.nearCount);
}

// Shared cached soft radial ground contact shadow material (headless-safe!)
let sharedCharShadowMat = null;
export function getSharedCharacterShadowMaterial() {
  if (sharedCharShadowMat) return sharedCharShadowMat;
  if (typeof document === 'undefined') {
    sharedCharShadowMat = new THREE.MeshBasicMaterial({
      color: 0x06040e,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    return sharedCharShadowMat;
  }

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d', { willReadFrequently: true });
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

const JEANS = ['#2f4a73', '#3d5f8f', '#6f8fae', '#25324d'];
// Colours that go together: [top, shirt under it, trousers or skirt, accent]
const PALETTES = [
  ['#f2e9da', '#4f9d97', '#3d5f8f', '#d8574a'], ['#e8776b', '#f4efe4', '#e9dfc8', '#2f6f73'], ['#2f7f86', '#f4efe4', '#cdb792', '#e8a33d'],
  ['#f0c45a', '#f4efe4', '#2f4a73', '#c2503f'], ['#9db8d9', '#f4efe4', '#565b68', '#d8574a'], ['#b94a3c', '#efe6d4', '#25324d', '#f0c45a'],
  ['#86c2a4', '#f4efe4', '#e9dfc8', '#2f5d9b'], ['#2f4a73', '#f4efe4', '#b7a37f', '#e8776b'], ['#9684c4', '#efe9f6', '#3a3d4a', '#f0c45a'],
  ['#efe9df', '#2f4a73', '#6f8fae', '#c2503f'], ['#727b48', '#efe6d4', '#8a6f4d', '#e8a33d'], ['#d9698c', '#f4efe4', '#2b2f3a', '#79c6cc'],
  ['#323744', '#e8a33d', '#6f8fae', '#e8776b'], ['#c2557a', '#f4efe4', '#5c6f8e', '#2f6f73'], ['#58b4c4', '#f4efe4', '#f2ede2', '#d9698c'],
];
const MEN = ['tee', 'tee', 'tee', 'shirt', 'shirt', 'shirt', 'polo', 'polo', 'blazer', 'blazer', 'denim', 'bomber', 'track', 'tank', 'overalls', 'suit', 'sport', 'cook', 'postman', 'builder'];
const WOMEN = ['tee', 'tee', 'blouse', 'blouse', 'dress', 'dress', 'dress', 'skirttop', 'skirttop', 'shirt', 'blazer', 'denim', 'track', 'tank', 'overalls', 'sport', 'suit', 'cook', 'postman'];
const PRINTED = {
  shirt: ['flowers', 'flowers', 'palms', 'palms', 'checks', 'stripes', null],
  tee: ['stripes', null, null, null],
  dress: ['flowers', 'flowers', 'stripes', 'palms', null],
  tank: ['stripes', null, null],
  blouse: ['flowers', null, null],
  skirttop: ['stripes', null, null],
  polo: ['stripes', null, null, null],
};

const SLACKS = ['#e9dfc8', '#cdb792', '#565b68', '#b7a37f', '#3a3d4a', '#8a6f4d', '#2b2f3a', '#5c6f8e'];

function picker(text) {
  let seed = hashString(text);
  return (list) => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) >>> 0;
    return list[(seed >>> 8) % list.length];
  };
}

// Passers-by are drawn from a fixed cast, so each face and cut of clothes is built only once, while the city
// loads. This is everything about one of them that shapes a mesh; clothes colours are each person's own.
function castMember(face) {
  const pick = picker(`cast-${face}`);
  const female = face % 2 === 0;
  const kinds = female ? WOMEN : MEN;
  const kind = kinds[(face >> 1) % kinds.length];
  const build = pick(female ? ['average', 'average', 'slim', 'slim', 'heavy', 'older', 'teen'] : ['average', 'average', 'slim', 'broad', 'broad', 'heavy', 'older', 'teen']);
  const skirt = kind === 'dress' || kind === 'skirttop' || (female && (kind === 'blouse' || kind === 'suit') && pick([true, false]));
  const shorts = !skirt && (kind === 'sport' || pick({ tee: [true, false, false], shirt: [true, false, false], tank: [true, true, false], polo: [true, false, false, false] }[kind] || [false]));
  let jeans = !skirt && !shorts && pick([true, false]);
  let hat = pick(['none', 'none', 'none', 'none', 'none', 'none', 'cap', female ? 'sunhat' : 'cap', 'headband']);
  let hatAccent = pick(['#d8574a', '#2f6f73', '#e8a33d', '#efe6d4', '#2f5d9b', '#79c6cc']);
  let shoes = pick(female && skirt ? ['heels', 'sandals', 'sandals', 'loafers', 'trainers'] : shorts ? ['trainers', 'trainers', 'sandals'] : ['trainers', 'trainers', 'trainers', 'loafers', 'boots']);
  let extras = [pick([null, null, null, 'bag', 'backpack', 'camera', 'headphones', 'beltbag']), pick([null, null, 'watch', 'necklace'])].filter(Boolean);
  if (kind === 'suit') [jeans, shoes, hat] = [false, 'loafers', 'none'];
  else if (kind === 'track') [jeans, shoes] = [false, 'trainers'];
  else if (kind === 'blazer') shoes = skirt ? shoes : pick(['loafers', 'loafers', 'trainers']);
  else if (kind === 'cook') [jeans, hat, hatAccent, shoes, extras] = [false, 'chef', '#d8433f', 'loafers', []];
  else if (kind === 'postman') [jeans, hat, hatAccent, shoes, extras] = [false, 'cap', '#d8433f', 'loafers', ['watch']];
  else if (kind === 'builder') [jeans, hat, hatAccent, shoes, extras] = [true, 'hardhat', '#ffd21a', 'boots', []];
  else if (kind === 'sport') [jeans, hat, shoes] = [false, pick(['headband', 'headband', 'none']), 'trainers'];
  return {
    face,
    female,
    build,
    kind,
    skirt,
    shorts,
    jeans,
    shoeStyle: shoes,
    extras,
    hat,
    hatAccent,
    skin: pick(['#f3cba8', '#e2ab80', '#c68b5f', '#9a6440', '#6f452c']),
    hair: build === 'older' ? '#8a8580' : pick(['#17120f', '#2e1d13', '#5a3820', '#a9702f', '#dcb468']),
    hairStyle: female ? 'long' : pick(['buzz', 'slickback', 'afro', 'pompadour', 'bald', 'buzz']),
    longSleeve: ['blazer', 'denim', 'bomber', 'track', 'suit', 'blouse'].includes(kind),
    shades: pick([true, false, false, false, false]), // dark glasses hide a face, so few wear them
  };
}

const CAST = Array.from({ length: 64 }, (_, i) => castMember(i));

// Walkers take the cast in an order where each is unlike the last few: neighbouring routes walk the same street
const LIKENESS = [
  [4, (a, b) => a.hat !== 'none' && a.hat === b.hat],
  [3, (a, b) => a.hat !== 'none' && a.hatAccent === b.hatAccent && b.hat !== 'none'],
  [2, (a, b) => a.female === b.female],
  [2, (a, b) => a.hair === b.hair],
  [1, (a, b) => a.build === b.build],
  [1, (a, b) => a.hairStyle === b.hairStyle],
  [2, (a, b) => a.kind === b.kind],
];
const ORDER = [CAST[0]];
for (const left = CAST.slice(1); left.length;) {
  const recent = ORDER.slice(-5).reverse();
  const cost = (a) => recent.reduce((sum, b, ago) => sum + LIKENESS.reduce((n, [w, same]) => n + (same(a, b) ? w : 0), 0) / (ago + 1), 0);
  const costs = left.map(cost);
  ORDER.push(...left.splice(costs.indexOf(Math.min(...costs)), 1));
}

// One of the cast in clothes colours, a print and a height that follow from the name
function dressed(who, name, seat) {
  const pick = picker(name);
  const { female, build, kind, shoeStyle } = who;
  const drawn = pick(PALETTES);
  let [jacket, shirt, , accent] = seat >= 0 ? PALETTES[(seat * 7) % PALETTES.length] : drawn;
  let pants = pick(who.jeans ? JEANS : SLACKS);
  if (kind === 'denim') [jacket, shirt] = ['#4a6f9e', '#f4efe4']; // a denim jacket is blue
  else if (kind === 'suit') {
    jacket = pants = pick(['#3a4256', '#6d6a66', '#c9bfa6', '#1f2a44', '#5b3a44']);
    shirt = '#f4f4f0';
    accent = pick(['#b8323c', '#2f5d9b', '#1f7a5a', '#c9902a']);
  } else if (kind === 'track') pants = pick([jacket, '#23262f', '#1f2a44']);
  else if (kind === 'cook') [jacket, pants, accent] = ['#f4f2ec', '#3a3d45', '#d8433f'];
  else if (kind === 'postman') [jacket, pants, accent] = ['#6e9bd1', '#26334f', '#d8433f'];
  else if (kind === 'builder') [jacket, shirt, accent] = [pick(['#ff7a1a', '#e8d81e']), pick(['#9aa3ad', '#f2f2ee', '#3f5a78']), '#ffd21a'];
  else if (kind === 'sport') pants = pick(['#23262f', '#2f5d9b', '#d8433f', '#f2f2ee']);
  const prints = PRINTED[kind];
  return {
    ...who,
    jacket,
    shirt,
    pants,
    accent,
    print: prints ? pick(prints) : null,
    shoes: shoeStyle === 'trainers' ? pick(['#f4f4f0', '#f4f4f0', '#2b2f3a', '#d8433f', '#2f5d9b']) : pick(['#4a2f1e', '#1c1a1c', '#8a5a34', female ? '#c4384a' : '#6d4a2e']),
    extra: pick(['#8a5a34', '#2f5d9b', '#d8433f', '#2b2f3a', '#5fbf8a', '#c9b18a']),
    height: pick([0.95, 0.98, 1, 1.03, 1.06]) * (female ? 0.95 : 1) * ({ older: 0.96, teen: 0.91, broad: 1.02, slim: 1.01, heavy: 0.99 }[build] || 1),
  };
}

// The same name always looks the same
// `seat` is a walker's place among the routes
export function streetLook(name, seat = -1) {
  return dressed(seat >= 0 ? ORDER[seat % ORDER.length] : CAST[hashString(`${name}/who`) % CAST.length], name, seat);
}

// Officers and gang members have a few faces between them: [skin, hair]
const CREW = [['#e8b892', '#1f1916'], ['#9a6440', '#17120f'], ['#d99a70', '#a9702f'], ['#c68b5f', '#17120f'], ['#e2ab80', '#5a3820'], ['#6f452c', '#17120f']];

// Builds one face of the cast or of a crew per step, the way anyone else is built, for the loading screen
export function* prebuildStreetPeople(renderer) {
  const people = [
    ...CAST.map((who) => ({ role: 'citizen', look: dressed(who, 'cast') })),
    ...CREW.flatMap((_, face) => [{ role: 'police', face }, { role: 'citizen', face }]),
  ];
  for (const person of people) {
    const rig = new CharacterRig({ nickname: 'cast', outfitId: 'vice-white', ...person });
    // the face's painted detail goes to the graphics card now, not at first sight
    const { map } = rig.headGroup.children[0].material;
    if (map) renderer?.initTexture(map);
    rig.dispose();
    yield;
  }
}

const BUILD_WIDTH = { slim: 0.9, teen: 0.87, broad: 1.13, heavy: 1.25 };
// and the head that goes with it: [width, height, depth]
const HEAD_SHAPE = { slim: [0.96, 1, 0.98], teen: [1.06, 1.05, 1.06], heavy: [1.07, 1, 1.04] };

// What each player outfit and uniform is cut as
const CUTS = {
  'vice-white': ['blazer', { shoes: 'loafers' }],
  'tommy-hawaiian': ['courier', { jeans: true }],
  'neon-pink': ['blazer', { shoes: 'loafers', shoe: '#f4f1ea', sleeve: 'rolled' }],
  'miami-cyan': ['track', {}],
  'sunset-gold': ['bomber', { jeans: true }],
  'midnight-purple': ['blazer', { shoes: 'loafers', shoe: '#1d1a26' }],
  'beach-shorts': ['tank', { legs: 'shorts', extras: ['whistle'] }],
  'biker-leather': ['leather', { jeans: true, shoes: 'boots' }],
  'golf-club': ['polo', { shoes: 'loafers', shoe: '#8a5a34' }],
  'tuxedo-boss': ['tuxedo', { shoes: 'loafers' }],
  'crimson-suit': ['suit', { shoes: 'loafers' }],
  vcpd: ['police', { shoes: 'boots' }],
  swat: ['swat', { shoes: 'boots' }],
};

// The body: one skinned mesh and the bones that bend it. headGroup must already hang from bodyPivot.
function buildBody(rig, { look, outfitId, palette, accessory }) {
  const [kind, cut] = look ? [look.kind, {}] : CUTS[outfitId] || CUTS['vice-white'];
  const extras = [...(look ? look.extras : cut.extras || [])];
  if (!look && kind !== 'swat') {
    extras.push('watch');
    if (accessory === 'gold-chain' && kind !== 'police') extras.push('necklace');
  }
  const recipe = recipeFor(kind, {
    female: look?.female,
    build: look?.build,
    legs: look ? (look.skirt ? 'skirt' : look.shorts ? 'shorts' : 'long') : cut.legs,
    shoes: look ? look.shoeStyle : cut.shoes,
    jeans: look ? look.jeans : cut.jeans,
    sleeve: cut.sleeve,
    extras,
  });

  const material = new ClothMaterial();
  const leather = kind === 'leather';
  const shoe = cut.shoe || palette.shoes;
  const darkShoes = new THREE.Color(shoe).getHSL({}).l < 0.3;
  const colors = {
    top: palette.jacket,
    legs: palette.pants,
    skin: palette.skin,
    shirt: palette.shirt,
    accent: palette.accent,
    shoe,
    sole: darkShoes ? '#141216' : '#e9e6de',
    leather: kind === 'courier' || kind === 'blazer' ? '#4a2c18' : '#1d171a',
    metal: ['police', 'courier', 'tuxedo'].includes(kind) || outfitId === 'vice-white' ? '#f2c14a' : '#cfd6e0',
    dark: '#15161d',
    light: '#eeeae0',
    extra: palette.extra || palette.accent,
  };
  // what each thing is made of: [roughness, metalness, weave, creases] (see ClothMaterial)
  const KNIT = 1, TWILL = 2, LINEN = 3, GRAIN = 4;
  const cloth = {
    tee: [0.95, 0, KNIT, 0.8], tank: [0.95, 0, KNIT, 0.7], sport: [0.9, 0, KNIT, 0.6], polo: [0.93, 0, KNIT, 0.6], dress: [0.88, 0, KNIT, 0.6], skirttop: [0.94, 0, KNIT, 0.7],
    shirt: [0.92, 0, LINEN, 1], blouse: [0.44, 0, 0, 0.9], cook: [0.9, 0, LINEN, 0.8], postman: [0.9, 0, LINEN, 0.8], police: [0.9, 0, LINEN, 0.6], builder: [0.95, 0, TWILL, 0.5],
    blazer: [0.94, 0, LINEN, 0.55], suit: [0.82, 0, LINEN, 0.35], tuxedo: [0.7, 0, LINEN, 0.3], denim: [0.94, 0, TWILL, 0.9], courier: [0.86, 0, TWILL, 0.8],
    track: [0.55, 0, 0, 0.7], bomber: [0.6, 0, 0, 0.75], leather: [0.36, 0, GRAIN, 0.8], swat: [0.88, 0, TWILL, 0.6], overalls: [0.95, 0, KNIT, 0.7],
  }[kind] || [0.94, 0, KNIT, 0.7];
  const shine = {
    top: cloth,
    legs: recipe.jeans || recipe.kind === 'overalls' ? [0.94, 0, TWILL, 0.7] : [cloth[0], 0, LINEN, kind === 'suit' || kind === 'tuxedo' ? 0.25 : 0.55],
    skin: [0.6, 0, 0, 0], shirt: [0.9, 0, kind === 'builder' ? KNIT : LINEN, 0.6], accent: [0.8, 0, KNIT, 0], shoe: [0.46, 0, GRAIN, 0], sole: [0.85, 0, 0, 0],
    leather: [0.45, 0.05, GRAIN, 0], metal: [0.3, 0.7, 0, 0], dark: kind === 'tuxedo' ? [0.28, 0.15, 0, 0] : [0.55, 0.1, 0, 0], light: [0.7, 0, 0, 0], extra: [0.9, 0, TWILL, 0],
  };
  for (const [name, i] of Object.entries(SLOT)) {
    material.palette[i].set(colors[name]);
    material.surface[i].set(...shine[name]);
  }
  if (look?.print) material.print.set(...PRINTS[look.print]);

  const dims = bodyDims(recipe.female, recipe.build);
  const rest = restPose(dims);
  rig.headGroup.position.z = rest.head[2]; // a stoop carries the head forward with the neck
  const bones = { root: rig.bodyPivot, head: rig.headGroup };
  const bone = (name, parent, from = parent) => {
    const b = new THREE.Bone();
    b.position.set(rest[name][0] - rest[from][0], rest[name][1] - rest[from][1], rest[name][2] - rest[from][2]);
    bones[parent].add(b);
    return (bones[name] = b);
  };
  for (const name of ['hips', 'spine', 'chest']) bone(name, 'root');
  for (const n of ['L', 'R']) {
    const shoulder = bone(`arm${n}`, 'root');
    const elbow = bone(`fore${n}`, `arm${n}`);
    // The hand holds weapons still, while its palm and fingers move to close round them
    const hand = new THREE.Bone();
    hand.position.set(0, rest[`palm${n}`][1] - rest[`fore${n}`][1], 0);
    elbow.add(hand);
    const palm = new THREE.Bone();
    hand.add(palm);
    bones[`palm${n}`] = palm;
    bone(`curl${n}`, `palm${n}`);
    bone(`tip${n}`, `curl${n}`);
    bone(`thumb${n}`, `palm${n}`);
    shoulder.userData.elbow = elbow;
    shoulder.userData.hand = hand;
    const hip = bone(`thigh${n}`, 'root');
    hip.userData.knee = bone(`shin${n}`, `thigh${n}`);
    bone(`foot${n}`, `shin${n}`);
  }

  const mesh = new THREE.SkinnedMesh(bodyGeometry(recipe), material);
  const skeleton = new THREE.Skeleton(
    BONE_NAMES.map((name) => bones[name]),
    BONE_NAMES.map((name) => new THREE.Matrix4().makeTranslation(-rest[name][0], -rest[name][1], -rest[name][2]))
  );
  if (look && HEAD_SHAPE[recipe.build]) {
    // the head is sized to the build, and its bind matrix with it, so the neck stays where it was modelled
    const [x, y, z] = HEAD_SHAPE[recipe.build];
    rig.headGroup.scale.set(x, y, z);
    skeleton.boneInverses[BONE_NAMES.indexOf('head')].premultiply(new THREE.Matrix4().makeScale(1 / x, 1 / y, 1 / z));
  }
  rig.bodyPivot.add(mesh);
  mesh.bind(skeleton, new THREE.Matrix4());
  mesh.boundingSphere = mesh.geometry.boundingSphere.clone();
  mesh.receiveShadow = true;
  mesh.onBeforeRender = pickDetail;
  mesh.onAfterRender = fullDetail;
  rig.disposables.push(material, skeleton);

  // What hit flashes and gang colours reach: the top, the trousers and the skin
  rig._flashMaterials = [SLOT.top, SLOT.legs, SLOT.skin].map((slot) => ({
    color: material.palette[slot],
    emissive: material.emissive,
    set emissiveIntensity(value) {
      material.emissiveIntensity = value;
    },
  }));

  rig.bodyMesh = mesh;
  rig.hipX = dims.hipX;
  rig.bones = bones;
  rig.leftArm = bones.armL;
  rig.rightArm = bones.armR;
  rig.leftLeg = bones.thighL;
  rig.rightLeg = bones.thighR;
  rig.leftArm.rotation.z = -0.01;
  rig.rightArm.rotation.z = 0.01;
  // Wide hips and heavy builds carry their arms a little further out
  rig.armOut = Math.max(0, dims.w * dims.waist - 1) * 0.35 + (dims.female ? 0.045 : 0) + (recipe.legs === 'skirt' ? 0.06 : 0);
  // and the hands clear a flared skirt
  if (recipe.legs === 'skirt') rig.armOut = Math.max(rig.armOut, (0.174 * Math.max(0.96, 1 + (dims.w - 1) * 0.8) + 0.045 - dims.armX) / 0.58);
  return recipe;
}

// One person: the skinned body from PeopleBody, the head from PeopleHead and the weapons they can hold
export class CharacterRig {
  constructor({
    nickname,
    outfitId,
    hairStyle = 'pompadour',
    hairColor = null,
    accessory = 'aviators',
    isLocal = false,
    isHost = false,
    role = 'player',
    look = null, // a passer-by's own build and clothes, from streetLook()
    face = null, // which of the crew's faces an officer or gang member has: a number, or any name
  }) {
    this.outfit = getOutfitById(outfitId);
    this.hairStyle = look?.hairStyle || (typeof hairStyle === 'string' && hairStyle ? hairStyle : 'pompadour');
    this.hairColor = typeof hairColor === 'string' && hairColor ? hairColor : null;
    this.accessory = typeof accessory === 'string' && accessory ? accessory : 'aviators';
    this.isLocal = isLocal;
    this.nickname = nickname;
    this.isHost = isHost;
    this.role = role; // 'player' | 'police' | 'swat' | 'syndicate' | 'citizen'
    this.weaponId = 'fists';
    this.animTime = Math.random() * Math.PI * 2;
    this.breathClock = Math.random() * Math.PI * 2;
    this.idleClock = Math.random() * 40;
    this.weight = 0; // which leg an idle person rests on, -1 left to 1 right
    this.attackTimer = 0;
    this.readyTimer = 0; // how much longer a gun stays up after a shot
    this.stance = isLocal && !nickname ? STANCES[outfitId] || null : null;
    this.hitFlashTimer = 0;
    this.disposables = [];

    this.group = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.group.add(this.bodyPivot);

    const isSwat = role === 'swat' || (role === 'syndicate' && /swat/i.test(nickname || ''));
    const isPolice = role === 'police';
    const isSyndicate = role === 'syndicate' && !isSwat;
    const isBossWhiteSuit = isSyndicate && outfitId === 'vice-white';
    const isCrimsonSuit = outfitId === 'crimson-suit';

    const crew = !look && (isPolice || role === 'citizen') ? (typeof face === 'number' ? face : hashString(String(face ?? nickname))) % CREW.length : null;

    // Role & iconic 1986 outfit palette resolution
    const palette = look
      ? { ...this.outfit, ...look }
      : isSwat
      ? {
          jacket: '#141b29',
          shirt: '#1e293b',
          pants: '#0f172a',
          shoes: '#09090b',
          skin: '#e0ad86',
          hair: '#141115',
          accent: '#38bdf8',
        }
      : isPolice
      ? {
          jacket: '#cbb78a',
          shirt: '#b8a274',
          pants: '#3b3528',
          shoes: '#141210',
          skin: CREW[crew][0],
          hair: CREW[crew][1],
          accent: '#1c7c54',
        }
      : isBossWhiteSuit
      ? {
          jacket: '#f7f4ff',
          shirt: '#ff3b9a',
          pants: '#ece8f8',
          shoes: '#ffffff',
          skin: '#eab68c',
          hair: '#1a1518',
          accent: '#00f0ff',
        }
      : isCrimsonSuit
      ? {
          jacket: '#7f1d1d',
          shirt: '#fef08a',
          pants: '#18181b',
          shoes: '#18181b',
          skin: '#dfa67c',
          hair: '#121018',
          accent: '#ef4444',
        }
      : isSyndicate
      ? {
          jacket: '#2e1065',
          shirt: '#ff2a85',
          pants: '#0f0a1f',
          shoes: '#18181b',
          skin: '#dfa67c',
          hair: '#121018',
          accent: '#ff2a85',
        }
      : crew !== null
      ? { ...this.outfit, skin: CREW[crew][0], hair: CREW[crew][1] }
      : this.outfit;

    const effectiveOutfitId = isSwat
      ? 'swat'
      : isPolice
      ? 'vcpd'
      : isBossWhiteSuit
      ? 'vice-white'
      : isCrimsonSuit
      ? 'crimson-suit'
      : outfitId || this.outfit.id;
    const isCourier = !isPolice && !isSwat && !isSyndicate && effectiveOutfitId === 'tommy-hawaiian';
    const isViceWhite = !isPolice && !isSwat && effectiveOutfitId === 'vice-white';

    const resolvedAccessory = this.accessory;
    const wearsShades = look
      ? look.shades
      : isSwat
      ? false
      : resolvedAccessory === 'none' || resolvedAccessory === 'neon-visor'
      ? false
      : crew === null || crew % 3 !== 2;

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.695, 0.008);
    this.bodyPivot.add(this.headGroup);

    const recipe = buildBody(this, { look, outfitId: effectiveOutfitId, palette, accessory: this.accessory });
    const head = buildHead(this, {
      look,
      skin: palette.skin,
      hairColor: palette.hair,
      chosenHair: this.hairColor,
      hairStyle: this.hairStyle,
      accessory: this.accessory,
      shades: wearsShades,
      isPolice,
      isSwat,
      // not by a passer-by's outfit: the frame colour is part of the head's cache key, and the cast is prebuilt once
      frame: !look && (isViceWhite || isCourier) ? '#eab308' : '#d9dee6',
      seed: look ? `street/${look.face}` : crew !== null ? `${role}/${crew}` : undefined,
      hatColors: { crown: look?.hatAccent || palette.jacket, band: isPolice ? '#3b3528' : undefined, accent: look?.hatAccent || palette.accent },
    });
    if (look) {
      this.group.scale.setScalar(look.height);
      // What FarPeople needs to draw this one from far away, in the live colours of the body
      const { palette: worn } = this.bodyMesh.material;
      this.streetColors = {
        top: worn[SLOT.top],
        skin: worn[SLOT.skin],
        hair: head.hair,
        legs: worn[SLOT.legs],
        shoe: worn[SLOT.shoe],
        hat: head.hat,
        width: (BUILD_WIDTH[recipe.build] || 1) * (recipe.female ? 0.94 : 1),
        who: [
          recipe.legs === 'skirt' ? 2 : recipe.legs === 'shorts' ? 1 : 0,
          recipe.sleeve === 'long' ? 2 : recipe.sleeve === 'none' ? 0 : 1,
          (head.longHair ? 1 : 0) + (recipe.legs === 'skirt' ? 2 : 0) + (recipe.kind === 'dress' ? 4 : 0) + (head.hat ? 8 : 0),
        ],
      };
    }

    // === WEAPONS IN THE RIGHT HAND (see WeaponModels.js) ===
    const rightHand = this.rightArm.userData.hand;
    const hold = (id, x, y, z) => {
      const weapon = buildWeapon(id);
      weapon.position.set(x, y, z);
      weapon.visible = false;
      rightHand.add(weapon);
      return weapon;
    };
    this.pistolMesh = hold('pistol', 0, -0.035, 0.015);
    this.smgMesh = hold('smg', 0, -0.04, 0.02);
    this.shotgunMesh = hold('shotgun', 0, -0.04, 0.018);
    this.rpgMesh = hold('rpg', 0.015, -0.02, 0);
    this.sniperMesh = hold('sniper', 0, -0.04, 0.018);
    this.batMesh = hold('bat', 0, -0.045, 0.016); // through the closed fingers, not under them
    this.batMesh.rotation.x = 1.1;

    this.weaponMeshes = {
      bat: this.batMesh,
      pistol: this.pistolMesh,
      smg: this.smgMesh,
      shotgun: this.shotgunMesh,
      rpg: this.rpgMesh,
      sniper: this.sniperMesh,
    };

    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, -0.44, 0.055);
    rightHand.add(this.muzzleAnchor);

    // Soft contact shadow on the ground
    const blobShadow = new THREE.Mesh(blobShadowGeometry, getSharedCharacterShadowMaterial());
    blobShadow.rotation.x = -Math.PI / 2;
    blobShadow.position.y = 0.025;
    this.group.add(blobShadow);

    mergeStaticMeshes(this, this.group);
    // Head, torso and limbs leave the picture together, not one by one
    this.group.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh) return;
      o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius > 0.07) o.userData.minSize = 0.36;
    });

    this.nameTag = null;
    if (!isLocal && role !== 'citizen' && nickname) {
      this._attachNameTag(nickname, isHost, palette.accent);
    }
  }

  _attachNameTag(nickname, isHost, accent = this.outfit.accent) {
    if (this.nameTag) {
      this.group.remove(this.nameTag.sprite);
      this.nameTag.texture.dispose();
      this.nameTag.material.dispose();
      this.nameTag = null;
    }
    const created = createNameTagSprite(nickname, isHost, accent);
    if (created) {
      this.nameTag = created;
      this.group.add(this.nameTag.sprite);
    }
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
    this._poseHands();
    if (nextId === 'pistol') {
      this.muzzleAnchor.position.set(0, -0.30, 0.045);
    } else if (nextId === 'shotgun') {
      this.muzzleAnchor.position.set(0, -0.78, 0.065);
    } else if (nextId === 'rpg') {
      this.muzzleAnchor.position.set(0.015, -0.84, 0.135);
    } else if (nextId === 'sniper') {
      this.muzzleAnchor.position.set(0, -0.98, 0.068);
    } else {
      this.muzzleAnchor.position.set(0, -0.44, 0.055);
    }
  }

  // Fingers close round whatever is held, or into fists for a fight
  _poseHands(fighting = false) {
    const id = this.weaponId;
    const gun = id !== 'fists' && id !== 'bat';
    const twoHanded = id === 'shotgun' || id === 'rpg' || id === 'sniper';
    for (const [n, s, closed, onGrip] of [['R', 1, id !== 'fists' || fighting, gun], ['L', -1, twoHanded || fighting, false]]) {
      // the grip sits a little inside and below the relaxed hand; a bat handle runs nearly straight through it
      const bat = id === 'bat' && s > 0;
      this.bones[`palm${n}`].position.set(onGrip || bat ? s * 0.024 : 0, 0, onGrip ? -0.03 : bat ? 0.016 : 0);
      this.bones[`curl${n}`].rotation.z = closed ? -s * 1.35 : 0;
      this.bones[`tip${n}`].rotation.z = closed ? -s * 1.4 : 0;
      this.bones[`thumb${n}`].rotation.set(closed ? -0.15 : 0, 0, closed ? -s * 0.65 : 0);
    }
  }

  // Hips, chest, feet and fingers follow whatever the limbs are doing
  _moveBody(animState, dt) {
    const { hips, chest, footL, footR } = this.bones;
    const k = 1 - Math.exp(-9 * dt);
    const t = this.animTime;
    const run = animState === 'sprint';
    const striding = run || animState === 'walk';
    let roll = 0;
    let twist = 0;
    let shift = 0;
    if (striding) {
      roll = -Math.cos(t) * 0.055;
      twist = -Math.sin(t) * (run ? 0.18 : 0.13);
      shift = -Math.cos(t) * (run ? 0.012 : 0.02);
    } else if (animState === 'idle') {
      roll = this.weight * 0.048;
      shift = this.weight * 0.016;
    }
    hips.rotation.z = THREE.MathUtils.lerp(hips.rotation.z, roll, k);
    hips.rotation.y = THREE.MathUtils.lerp(hips.rotation.y, twist, k);
    hips.position.x = THREE.MathUtils.lerp(hips.position.x, shift, k);
    // standing, the shoulders tip against the hips
    chest.rotation.z = THREE.MathUtils.lerp(chest.rotation.z, animState === 'idle' ? -roll * 0.8 : 0, k);
    // the thighs go with them, or they would poke out through a skirt
    this.leftLeg.position.x = hips.position.x - this.hipX;
    this.rightLeg.position.x = hips.position.x + this.hipX;

    // empty hands hang with the knuckles turned a little forward
    const empty = this.weaponId === 'fists' && (animState === 'idle' || striding);
    for (const [arm, s] of [[this.leftArm, -1], [this.rightArm, 1]]) {
      const { elbow } = arm.userData;
      elbow.rotation.y = THREE.MathUtils.lerp(elbow.rotation.y, empty ? -s * 0.32 : 0, k);
    }

    this.breathClock += dt * (run ? 7 : 1.7);
    const breath = animState === 'dead' ? 0 : Math.sin(this.breathClock) * 0.014;
    chest.scale.set(1 + breath * 0.5, 1, 1 + breath);

    for (const [foot, leg, s] of [[footL, this.leftLeg, -1], [footR, this.rightLeg, 1]]) {
      // toes turn a little out, the resting foot more
      const turn = animState === 'idle' ? 0.17 + Math.max(0, -s * this.weight) * 0.16 : striding ? 0.09 : 0;
      foot.rotation.y = THREE.MathUtils.lerp(foot.rotation.y, s * turn, k);
      const thigh = leg.rotation.x;
      const knee = leg.userData.knee.rotation.x;
      // flat on the ground, but toes up as the heel lands in front and down as it pushes off behind
      const pitch = animState === 'dead' || animState === 'swim' || animState === 'sink' ? 0.45 : striding ? -0.4 * thigh - knee : -(thigh + knee);
      foot.rotation.x = THREE.MathUtils.lerp(foot.rotation.x, THREE.MathUtils.clamp(pitch, -0.75, 0.75), k);
    }
    this._poseHands(animState === 'attack');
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
    const id = this.weaponId;
    if (id === 'fists' || id === 'bat') return;
    // the gun is up at once: the shot leaves from its muzzle before the next frame is animated
    this.readyTimer = 2.5;
    const { R, L } = aimPose(id);
    for (const [arm, pose] of id === 'pistol' || id === 'smg' ? [[this.rightArm, R]] : [[this.rightArm, R], [this.leftArm, L]]) {
      arm.rotation.set(pose[0], pose[1], pose[2]);
      arm.userData.elbow.rotation.set(pose[3], 0, 0);
    }
  }

  getMuzzleWorldPosition(targetVec = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.muzzleAnchor.getWorldPosition(targetVec);
  }

  updateAnimation(animState, dt, speed = 0) {
    const safeDt = Math.min(0.1, Math.max(0, dt || 0));
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - safeDt);
    }
    this.readyTimer = Math.max(0, this.readyTimer - safeDt);
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - safeDt);
      const ratio = this.hitFlashTimer / 0.16;
      for (const mat of this._flashMaterials) {
        mat.emissiveIntensity = ratio * 0.55;
        if (this.hitFlashTimer === 0) mat.emissive.set('#000000');
      }
    }

    const isShotgun = this.weaponId === 'shotgun';
    const isRpg = this.weaponId === 'rpg';
    const isSniper = this.weaponId === 'sniper';
    const isTwoHanded = isShotgun || isRpg || isSniper;
    const holdingGun = this.weaponId === 'pistol' || this.weaponId === 'smg' || isTwoHanded;
    this._moveBody(animState, safeDt);
    const leftElbow = this.leftArm.userData.elbow;
    const rightElbow = this.rightArm.userData.elbow;
    const leftKnee = this.leftLeg.userData.knee;
    const rightKnee = this.rightLeg.userData.knee;

    // Frame-rate-independent exponential smoothing
    const kLerp = 1 - Math.exp(-13 * safeDt);
    const kSlow = 1 - Math.exp(-7.5 * safeDt);

    // Pistols and SMGs are held out; long guns are drawn in to the body so the other hand reaches them
    const { R: [aimRightX, aimRightY, aimRightZ, aimRightElbowX], L: [aimLeftX, aimLeftY, aimLeftZ, aimLeftElbowX] } = aimPose(this.weaponId);

    if (animState === 'dead') {
      // Natural ragdoll/collapsed pose resting cleanly on pavement without floating or sinking
      const kDead = Math.min(1, safeDt * 10);

      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, -Math.PI / 2, kDead);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, 0, kDead);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, 0.08, kDead);
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.16, kDead);

      // Gentle sideways head tilt resting on the ground
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0.12, kDead);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0.34, kDead);
      this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, 0.26, kDead);

      // Naturally splayed arms resting onto pavement
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, 0.25, kDead);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, -0.14, kDead);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, -0.65, kDead);
      if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, -0.25, kDead);

      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 0.25, kDead);
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, 0.16, kDead);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, 0.65, kDead);
      if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, -0.22, kDead);

      // Relaxed, asymmetrically bent knees & splayed legs
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -0.22, kDead);
      this.leftLeg.rotation.z = THREE.MathUtils.lerp(this.leftLeg.rotation.z, -0.16, kDead);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.42, kDead);

      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.06, kDead);
      this.rightLeg.rotation.z = THREE.MathUtils.lerp(this.rightLeg.rotation.z, 0.18, kDead);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.14, kDead);
      return;
    }

    // Cleanly reset transforms modified only by the 'dead' pose when returning to living states
    // standing, the head tips over the leg that carries the weight
    this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, animState === 'idle' ? this.weight * 0.035 : 0, kLerp);
    // standing feet are a little apart, the resting leg further out
    for (const [leg, s] of [[this.leftLeg, -1], [this.rightLeg, 1]]) {
      const out = animState === 'idle' ? s * (0.022 + Math.max(0, -s * this.weight) * 0.055) : 0;
      leg.rotation.z = THREE.MathUtils.lerp(leg.rotation.z, out, kLerp);
    }

    if (animState === 'sink') {
      // Heavy upright sinking pose when idle in water (NO automatic swimming!)
      this.animTime += safeDt * 2.2;
      const flail = Math.sin(this.animTime * 1.4) * 0.16;
      const sway = Math.cos(this.animTime * 1.1) * 0.08;

      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.08 + sway * 0.4, kSlow);
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.0, kSlow);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, sway, kSlow);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, sway * 0.7, kSlow);

      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, -0.32 + flail * 0.3, kSlow);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, sway * 1.5, kSlow);

      // Arms drift upward heavily as the body sinks downward
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -2.25 + flail, kSlow);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, 0.15, kSlow);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, -0.52 - flail * 0.5, kSlow);
      if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, -0.45, kSlow);

      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.25 - flail, kSlow);
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, -0.15, kSlow);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, 0.52 + flail * 0.5, kSlow);
      if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, -0.45, kSlow);

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.18 + flail * 0.5, kSlow);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.10 - flail * 0.5, kSlow);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.35, kSlow);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.28, kSlow);
      return;
    }

    if (animState === 'swim') {
      // Smooth 3D freestyle crawl stroke: prone float aligned to the -0.78m ocean waterline!
      const swimRate = speed > 0.4 ? Math.min(9.5, 4.8 + speed * 0.65) : 5.4;
      this.animTime += safeDt * swimRate;

      const strokeL = Math.sin(this.animTime);
      const strokeR = -strokeL;
      const recoveryL = Math.cos(this.animTime);
      const recoveryR = -recoveryL;
      const kick = Math.sin(this.animTime * 2.4) * 0.34;
      const bodyRoll = Math.cos(this.animTime) * 0.22;

      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, Math.PI * 0.43, kSlow);
      this.bodyPivot.position.y = THREE.MathUtils.lerp(
        this.bodyPivot.position.y,
        0.95 + Math.sin(this.animTime * 2) * 0.032,
        kSlow
      );
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.y,
        Math.sin(this.animTime) * 0.14,
        kLerp
      );
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, bodyRoll, kLerp);

      // Keep head cleanly lifted above water with subtle breathing glance
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, -0.70, kSlow);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        -this.bodyPivot.rotation.y * 0.55,
        kLerp
      );

      // Freestyle high-elbow arm crawl stroke
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -2.18 + strokeL * 0.94, kLerp);
      this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, 0.20 * recoveryL, kLerp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        -0.30 - Math.max(0, recoveryL) * 0.46,
        kLerp
      );
      if (leftElbow) {
        leftElbow.rotation.x = THREE.MathUtils.lerp(
          leftElbow.rotation.x,
          -0.28 - Math.max(0, -recoveryL) * 0.72,
          kLerp
        );
      }

      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.18 + strokeR * 0.94, kLerp);
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, -0.20 * recoveryR, kLerp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        0.30 + Math.max(0, recoveryR) * 0.46,
        kLerp
      );
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(
          rightElbow.rotation.x,
          -0.28 - Math.max(0, -recoveryR) * 0.72,
          kLerp
        );
      }

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.12 + kick, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0.12 - kick, kLerp);
      if (leftKnee) {
        leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.22 + Math.max(0, -kick) * 0.44, kLerp);
      }
      if (rightKnee) {
        rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.22 + Math.max(0, kick) * 0.44, kLerp);
      }
    } else if (animState === 'attack') {
      // Crisp alternating right-hook / left-jab brawl OR crisp firearm aiming stance
      this.animTime += safeDt * 11.5;
      const punchWave = Math.sin(this.animTime);
      const rightHook = Math.max(0, punchWave);
      const leftJab = Math.max(0, -punchWave);

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -0.22, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0.24, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, 0.26, kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, 0.32, kLerp);

      if (holdingGun) {
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, aimRightX - rightHook * 0.16, kLerp);
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, aimRightY, kLerp);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, aimRightZ, kLerp);
        if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, aimRightElbowX, kLerp);

        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, isTwoHanded ? aimLeftX : -0.38, kLerp);
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, isTwoHanded ? aimLeftY : 0.12, kLerp);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, isTwoHanded ? aimLeftZ : -0.15, kLerp);
        if (leftElbow) {
          leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, isTwoHanded ? aimLeftElbowX : -0.52, kLerp);
        }
        this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, isTwoHanded ? 0.14 : 0.06, kLerp);
      } else {
        const rArmX = THREE.MathUtils.lerp(-0.96, -1.78, rightHook);
        const rArmY = rightHook * 0.44;
        const rArmZ = 0.22 + rightHook * 0.34;
        const rElbowX = THREE.MathUtils.lerp(-1.32, -0.34, rightHook);

        const lArmX = THREE.MathUtils.lerp(-0.96, -1.72, leftJab);
        const lArmY = -leftJab * 0.24;
        const lArmZ = -0.22 - leftJab * 0.16;
        const lElbowX = THREE.MathUtils.lerp(-1.32, -0.14, leftJab);

        const kAtk = 1 - Math.exp(-18 * safeDt);
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, rArmX, kAtk);
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, rArmY, kAtk);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, rArmZ, kAtk);
        if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, rElbowX, kAtk);

        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, lArmX, kAtk);
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, lArmY, kAtk);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, lArmZ, kAtk);
        if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, lElbowX, kAtk);

        this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
          this.bodyPivot.rotation.y,
          -0.34 * rightHook + 0.26 * leftJab,
          kAtk
        );
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.06, kLerp);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, 0, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        -this.bodyPivot.rotation.y * 0.75,
        kLerp
      );
    } else if (animState === 'walk' || animState === 'sprint') {
      // Each knee folds while its leg swings forward and lands nearly straight; the body dips at the long
      // stride and rises over the standing leg; the arms swing against the legs with soft elbows.
      const isSprint = animState === 'sprint';
      const amp = isSprint ? 0.78 : 0.45;
      this.animTime += safeDt * (isSprint ? 13.8 : 8.2);

      const swing = Math.sin(this.animTime) * amp; // positive: left leg behind
      const reach = Math.cos(this.animTime); // positive: left leg going back, right coming forward
      const fold = (lead) => (isSprint ? 0.2 + Math.max(0, lead) * 1.5 : 0.07 + Math.max(0, lead) * 1.05);
      const drive = isSprint ? -0.12 : 0;

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, swing + drive, kLerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -swing + drive, kLerp);
      if (leftKnee) leftKnee.rotation.x = THREE.MathUtils.lerp(leftKnee.rotation.x, fold(-reach), kLerp);
      if (rightKnee) rightKnee.rotation.x = THREE.MathUtils.lerp(rightKnee.rotation.x, fold(reach), kLerp);

      const hang = 0.03 + this.armOut;
      if (isTwoHanded) {
        this.leftArm.rotation.x = THREE.MathUtils.lerp(
          this.leftArm.rotation.x,
          aimLeftX + Math.sin(this.animTime * 2) * 0.025,
          kLerp
        );
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, aimLeftY, kLerp);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, aimLeftZ, kLerp);
        if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, aimLeftElbowX, kLerp);
      } else {
        this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -swing * (isSprint ? 0.9 : 0.62), kLerp);
        this.leftArm.rotation.y = THREE.MathUtils.lerp(this.leftArm.rotation.y, 0.1 * swing, kLerp);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, -hang, kLerp);
        if (leftElbow) {
          const bend = (isSprint ? -1.35 : -0.34) - Math.max(0, swing) * (isSprint ? 0.35 : 0.5);
          leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, bend, kLerp);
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
        if (rightElbow) rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, aimRightElbowX, kLerp);
      } else {
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, swing * (isSprint ? 0.9 : 0.62), kLerp);
        this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, 0.1 * swing, kLerp);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, hang, kLerp);
        if (rightElbow) {
          const bend = (isSprint ? -1.35 : -0.34) - Math.max(0, -swing) * (isSprint ? 0.35 : 0.5);
          rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, bend, kLerp);
        }
      }

      const bob = isSprint ? Math.abs(reach) * 0.06 - 0.025 : 0.008 - 0.045 * Math.sin(this.animTime) ** 2;
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, bob, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, isSprint ? 0.17 : 0.04, kLerp);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.y,
        Math.sin(this.animTime) * (isSprint ? 0.1 : 0.06),
        kLerp
      );
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, reach * (isSprint ? 0.028 : 0.018), kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, -this.bodyPivot.rotation.y * 0.8, kLerp);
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
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, isTwoHanded ? aimLeftZ : -0.14, kLerp);
      if (leftElbow) leftElbow.rotation.x = THREE.MathUtils.lerp(leftElbow.rotation.x, isTwoHanded ? aimLeftElbowX : -0.55, kLerp);

      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        holdingGun ? aimRightX : -0.68,
        kLerp
      );
      this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, holdingGun ? aimRightY : 0, kLerp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, holdingGun ? aimRightZ : 0.14, kLerp);
      if (rightElbow) {
        rightElbow.rotation.x = THREE.MathUtils.lerp(rightElbow.rotation.x, holdingGun ? aimRightElbowX : -0.55, kLerp);
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.04, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.07, kLerp);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, 0, kLerp);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, 0, kLerp);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, kLerp);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0, kLerp);
    } else {
      // Standing: breathing, weight moving from one leg to the other, glances and the odd gesture
      this.animTime += safeDt * 1.95;
      this.idleClock += safeDt;
      const breath = Math.sin(this.animTime) * 0.026;
      this.weight = Math.tanh(3 * Math.sin(this.idleClock * 0.42));
      const onDuty = this.role === 'police' || this.role === 'swat';
      const turn = Math.floor(this.idleClock / 7);
      // somebody who is not shooting lets the gun down; officers keep theirs trained
      const lowered = holdingGun && !onDuty && this.readyTimer <= 0;
      const gesture = holdingGun ? null : this.stance || (!this.isLocal && !onDuty && this.idleClock % 7 < 3.8 ? GESTURES[IDLE_TURNS[turn % IDLE_TURNS.length]] : null);

      for (const [leg, knee, free] of [[this.leftLeg, leftKnee, Math.max(0, this.weight)], [this.rightLeg, rightKnee, Math.max(0, -this.weight)]]) {
        leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, -0.015 - free * 0.13, kLerp);
        if (knee) knee.rotation.x = THREE.MathUtils.lerp(knee.rotation.x, 0.03 + free * 0.26, kLerp);
      }

      const hang = 0.004 + this.armOut;
      for (const [arm, elbow, s, held] of [[this.leftArm, leftElbow, -1, isTwoHanded], [this.rightArm, rightElbow, 1, holdingGun]]) {
        const side = s < 0 ? 'L' : 'R';
        const pose = gesture?.[side];
        // at ease: a little forward and bent, the arm over the free leg more than the other
        const slack = Math.max(0, s * this.weight);
        let [x, y, z, bend] = pose || [-0.07 - s * (breath * 0.6 + this.weight * 0.07), -s * 0.05, s * (hang + 0.012 + breath * 0.2), -0.34 - s * breath * 0.5 - slack * 0.2];
        if (held) {
          if (lowered && isTwoHanded) [x, y, z, bend] = LOW_READY[this.weaponId][side];
          else if (lowered) [x, y, z, bend] = [-0.1, -0.05, hang + 0.04, -0.42];
          else [x, y, z, bend] = s < 0 ? [aimLeftX + breath * 0.45, aimLeftY, aimLeftZ, aimLeftElbowX] : [aimRightX + breath * 0.35, aimRightY, aimRightZ, aimRightElbowX];
        }
        const k = pose ? kSlow : kLerp;
        arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, x, k);
        arm.rotation.y = THREE.MathUtils.lerp(arm.rotation.y, y, k);
        arm.rotation.z = THREE.MathUtils.lerp(arm.rotation.z, z, k);
        if (elbow) elbow.rotation.x = THREE.MathUtils.lerp(elbow.rotation.x, bend, k);
      }

      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, Math.abs(breath) * 0.2 - 0.004, kLerp);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, breath * 0.2, kLerp);
      this.bodyPivot.rotation.y = THREE.MathUtils.lerp(
        this.bodyPivot.rotation.y,
        holdingGun && !lowered ? (isTwoHanded ? 0.12 : 0.06) : this.weight * 0.03,
        kLerp
      );
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, -this.weight * 0.012, kLerp);
      const glance = holdingGun && !lowered ? 0 : GLANCES[Math.floor(this.idleClock / 3.3) % GLANCES.length] * (this.isLocal ? 0.4 : 1);
      const look = gesture?.head || [-breath * 0.45, glance];
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, look[0], kSlow);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, look[1] - this.bodyPivot.rotation.y * 0.45, kSlow);
    }

    // Snappy gun recoil or melee punch swing
    if (this.attackTimer > 0) {
      const k = Math.sin((this.attackTimer / 0.22) * Math.PI);
      if (holdingGun) {
        const kick = isRpg ? 0.34 : isShotgun ? 0.30 : isSniper ? 0.28 : 0.24;
        this.rightArm.rotation.x = aimRightX - k * kick;
        if (rightElbow) rightElbow.rotation.x = aimRightElbowX - k * (isTwoHanded ? 0.22 : 0.18);
        if (isTwoHanded) {
          this.leftArm.rotation.x = aimLeftX - k * (isRpg ? 0.24 : 0.18);
          if (leftElbow) leftElbow.rotation.x = aimLeftElbowX - k * 0.16;
        }
      } else {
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
