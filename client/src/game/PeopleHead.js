import * as THREE from 'three';
import { NIGHT_FILL } from './PeopleBody.js';

// The face is one grid whose rows follow the features (jaw, lips, lid rims, lashes, brows), moulded by smooth
// functions and lit by their own normals: the shape stays smooth at any density and colour edges stay crisp.
// Skin, hair and hat share one vertex-coloured material, so a head is one draw (two with lenses or a neon visor).
// headGroup coordinates: the eyes are at y 0.012, the chin at -0.108, the crown at 0.131.

const { sin, cos, abs, exp, min, max, sign, sqrt, asin, hypot, PI } = Math;
const RAD = PI / 180;
const Y0 = -0.13;
const Y1 = 0.134;
const EYE_Y = 0.012;
const MOUTH_Y = -0.0605;
const SIZE = 1.15;
const gauss = (a, b = 0) => {
  const r = a * a + b * b;
  return r > 12 ? 0 : exp(-r);
};
const clamp01 = (v) => min(1, max(0, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (v) => clamp01(v) * clamp01(v) * (3 - 2 * clamp01(v));
const bell = (v, r) => (abs(v) < r ? (1 - (v / r) ** 2) ** 2 : 0);
const scatter = (n) => abs(sin(n) * 43758.5453) % 1;
const pw = (v, e) => sign(v) * abs(v) ** e;
const unit = (v) => {
  const l = hypot(...v) || 1;
  return v.map((c) => c / l);
};

// Piecewise linear through [x, ...values] rows
function along(table, x) {
  let i = 1;
  while (i < table.length - 1 && table[i][0] < x) i++;
  const a = table[i - 1];
  const b = table[i];
  const k = clamp01((x - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, j) => lerp(v, b[j + 1], k));
}

// The same, but with no corners at the rows: corners would show in the lighting
function curve(table, x) {
  let i = 1;
  while (i < table.length - 1 && table[i][0] < x) i++;
  const [p0, p1, p2, p3] = [table[max(0, i - 2)], table[i - 1], table[i], table[min(table.length - 1, i + 1)]];
  const h = p2[0] - p1[0];
  const t = clamp01((x - p1[0]) / h);
  const out = [];
  for (let j = 1; j < p1.length; j++) {
    const m1 = ((p2[j] - p0[j]) / (p2[0] - p0[0])) * h;
    const m2 = ((p3[j] - p1[j]) / (p3[0] - p1[0])) * h;
    const t2 = t * t;
    const t3 = t2 * t;
    out.push((2 * t3 - 3 * t2 + 1) * p1[j] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[j] + (t3 - t2) * m2);
  }
  return out;
}

// The skull's row at height y, remembered: most calls ask for the same height again
let lastY = NaN;
let lastRow = null;
const skull = (y) => (y === lastY ? lastRow : (lastRow = curve(SKULL, (lastY = y))));

// y, half width, front z, back z, how the cross-section turns (below 1 is boxy, above 1 the sides fall away sooner)
const SKULL = [
  [-0.125, 0.016, 0.064, 0.03, 1], [-0.108, 0.033, 0.0728, 0.004, 0.97], [-0.096, 0.0495, 0.0815, -0.022, 1], [-0.08, 0.059, 0.0842, -0.041, 1.04],
  [-0.06, 0.0675, 0.0838, -0.056, 1.04], [-0.04, 0.0738, 0.0842, -0.07, 1.02], [-0.015, 0.0773, 0.0855, -0.087, 0.98], [0.012, 0.0762, 0.0858, -0.095, 0.98],
  [0.032, 0.0755, 0.0885, -0.099, 0.96], [0.055, 0.0785, 0.0878, -0.1, 0.96], [0.08, 0.079, 0.0812, -0.098, 0.97], [0.102, 0.07, 0.065, -0.087, 0.98],
  [0.118, 0.052, 0.041, -0.067, 1], [0.128, 0.025, 0.012, -0.039, 1], [0.131, 0.0006, -0.0124, -0.0136, 1],
];
// How far the bridge of the nose stands out, and how wide it is, down to under the tip
const NOSE = [[-0.041, 0, 0.0085], [-0.036, 0.002, 0.0085], [-0.0315, 0.009, 0.0085], [-0.0265, 0.0124, 0.0078], [-0.019, 0.0112, 0.007], [-0.008, 0.0082, 0.0068], [0.006, 0.0046, 0.0074], [0.018, 0.0016, 0.01], [0.028, 0, 0.011]];
// Where the jaw line runs: degrees from the front, height
const JAW = [[0, -0.108], [16, -0.1075], [32, -0.1048], [47, -0.0995], [62, -0.0912], [76, -0.0775], [90, -0.056], [105, -0.043], [140, -0.047], [180, -0.05]];
const jawAt = (a, f) => curve(JAW, abs(a) / RAD)[0] - f.corner * 0.005 * gauss((abs(a) / RAD - 70) / 22);

// --- The face's own shape -----------------------------------------------------------------------

// Everything the sculpting functions need to know about one person
function faceOf(spec) {
  const female = !!spec.female;
  const young = !!spec.young;
  const kin = FACE_SHAPES[spec.shape ?? 0];
  const size = (spec.eyeSize ?? 1) * kin.eye * (young ? 1.05 : 1);
  const open = kin.open * (spec.old ? 0.8 : young ? 1.06 : 1);
  const f = {
    female,
    old: !!spec.old,
    mid: !!spec.mid,
    corner: kin.corner * (female ? 0.3 : young ? 0.6 : 1),
    chin: kin.chin * (female ? 0.6 : young ? 0.7 : 1),
    ex: kin.apart,
    hw: (female ? 0.0173 : 0.0163) * size,
    hu: (female ? 0.0096 : 0.0081) * size * open,
    hl: (female ? 0.0058 : 0.0049) * size * open,
    tilt: kin.tilt + (spec.eyeTilt ?? 0.08) - 0.08 + (female ? 0.02 : 0),
    nose: (spec.noseSize ?? 1) * kin.nose * (young ? 0.82 : 0.92),
    noseW: (spec.noseWidth ?? 1) * kin.noseW,
    hump: (spec.noseBridge ?? 0) + kin.hump * (female ? 0.5 : 1),
    noseUp: (spec.noseUp ?? 0) + kin.tip,
    mw: min(0.0268, (spec.mouthWidth ?? 0.023) * kin.mouth * (female ? 0.96 : 1)), // wider, and two columns of the grid would meet
    smile: spec.smile ?? 0.001,
    lip: min(1.45, (spec.lipFull ?? 1) * kin.lip * (female ? 1.14 : 1) * (spec.old ? 0.68 : 1)),
    bow: kin.bow,
    browY: 0.0285 + (spec.browLift ?? 0) + kin.brow + (female ? 0.0022 : 0),
    arch: (spec.browArch ?? (female ? 0.0036 : 0.0018)) + kin.arch,
    thick: (female ? 0.0042 : 0.0053) * (spec.browWeight ?? 1) * kin.weight,
    ridge: female ? 0.3 : young ? 0.5 : spec.old ? 1.15 : 1,
    cheek: (spec.cheekBone ?? 1) * kin.bone * (female ? 0.7 : 1),
    lean: young ? 0 : (spec.lean ?? 0.6) * (female ? 0.2 : spec.old ? 1.3 : 1),
    plump: young ? 1.7 : female ? 1.25 : 1,
  };
  f.ballZ = baseZ(f.ex, EYE_Y) + relief(f.ex, EYE_Y, f) - 0.0022;
  return f;
}

// How far the face stands out from the plain skull at (x, y)
function relief(x, y, f) {
  const s = abs(x);
  let z =
    -(f.female ? 0.0052 : 0.0074) * gauss((s - f.ex - 0.001) / 0.0175, (y - 0.013) / 0.0128) // eye sockets
    + 0.0058 * f.ridge * gauss((s - f.ex + 0.002) / 0.025, (y - 0.034) / 0.0085) // brow ridge
    + 0.0022 * f.ridge * gauss(x / 0.01, (y - 0.031) / 0.009)
    - 0.0014 * gauss(x / 0.01, (y - 0.014) / 0.009) // root of the nose
    - 0.0016 * gauss((s - 0.068) / 0.018, (y - 0.044) / 0.026) // temples
    + 0.0024 * min(1.5, f.cheek) * gauss((s - 0.052) / 0.022, (y + 0.016) / 0.019) // cheekbones
    - 0.001 * f.lean * gauss((s - 0.046) / 0.022, (y + 0.05) / 0.024) // hollow of the cheek
    + 0.0019 * f.plump * gauss((s - 0.036) / 0.019, (y + 0.03) / 0.018) // apple of the cheek
    + 0.0038 * gauss(x / 0.028, (y - MOUTH_Y - 0.003) / 0.021) // the mouth sits on a mound
    + 0.0048 * f.chin * gauss(x / 0.02, (y + 0.094) / 0.012)
    - 0.001 * gauss((s - 0.012) / 0.008, (y + 0.096) / 0.012) * (f.female ? 0 : max(0, f.corner + 0.3))
    - 0.0016 * gauss(x / 0.022, (y + 0.08) / 0.008) // groove over the chin
    + (f.female ? 0.0024 : 0) * gauss(x / 0.04, (y - 0.062) / 0.022);
  // Nose: a slim bridge, a round ball at the tip and a wing either side
  const ny = y - f.noseUp * bell(y + 0.028, 0.018);
  if (ny > -0.045 && ny < 0.028) {
    const [h, w] = curve(NOSE, ny);
    z += max(0, h * f.nose + f.hump * bell(ny + 0.004, 0.013)) * exp(-((s / (w * f.noseW)) ** 2));
    z += 0.0072 * f.nose * gauss(x / (0.0092 * f.noseW), (ny + 0.0264) / (ny < -0.0264 ? 0.0064 : 0.0095));
    z += 0.0072 * f.nose * gauss((s - 0.0108 * f.noseW) / 0.0052, (ny + 0.0305) / 0.0062); // wings
    z -= 0.0022 * gauss((s - 0.0184 * f.noseW) / 0.0036, (y + 0.029) / 0.0068);
  }
  z += 0.0016 * gauss((s - 0.0045) / 0.0028, (y + 0.0465) / 0.0068) - 0.0014 * gauss(x / 0.0027, (y + 0.0465) / 0.0062); // philtrum
  // Lips, either side of the line between them
  const u = y - seam(x, f);
  const mask = ease((f.mw * 1.1 - s) / (f.mw * 0.45));
  const { up, low } = lips(x, f);
  z += mask * (0.0041 * f.lip * bell(u - up * 0.42, max(0.0032, up * 1.05)) + 0.0048 * f.lip * bell(u + low * 0.55, max(0.0036, low * 1.02)) - 0.0042 * gauss(u / 0.0013));
  z -= 0.0008 * gauss((s - f.mw - 0.002) / 0.006, (y - seam(f.mw, f)) / 0.006); // corners
  const fold = f.old ? 0.0018 : f.mid ? 0.0009 : 0; // the fold from nose to mouth comes with the years
  if (fold) z -= fold * gauss((s - 0.0185 - (-0.028 - y) * 0.4) / 0.0065, (y + 0.047) / 0.017);
  if (f.old) z += 0.002 * gauss((s - 0.043) / 0.014, (y + 0.085) / 0.014) - 0.001 * gauss((s - 0.028) / 0.01, (y + 0.08) / 0.014) + 0.0018 * gauss((s - 0.03) / 0.012, (y + 0.006) / 0.0045); // bags
  return z;
}

const seam = (x, f) => MOUTH_Y + f.smile * min(1.3, abs(x) / f.mw) ** 2 - 0.0007 * gauss(x / 0.004);

// Thickness of the upper and lower lip: a bow above, a cushion below
function lips(x, f) {
  const t = min(1, abs(x) / f.mw);
  return {
    up: 0.0068 * f.lip * (1 - t * t) ** 0.75 * (1 - 0.24 * f.bow * gauss(x / 0.0036) + 0.13 * f.bow * gauss((abs(x) - 0.0065) / 0.0035)),
    low: 0.009 * f.lip * (1 - t * t) ** 0.62,
  };
}

function baseZ(x, y) {
  const [w, fz, bz, e] = skull(y);
  const s = min(1, abs(x) / w) ** (1 / e);
  return (fz + bz) / 2 + ((fz - bz) / 2) * sqrt(1 - s * s) ** e;
}

// Flatter across than down, or the corners of the eye would open into a hole behind the lids
const ball = (x, y, f) => f.ballZ - (abs(x) - f.ex) ** 2 / (abs(x) < f.ex ? 0.09 : 0.046) - (y - EYE_Y) ** 2 / 0.03;

// The point of the head's surface at angle a (0 = front) and height y
function surface(a, y, f) {
  const [w, fz, bz, e] = skull(y);
  const c = cos(a);
  let x = w * pw(sin(a), e);
  let z = (fz + bz) / 2 + ((fz - bz) / 2) * pw(c, e);
  // Behind the jaw the skull draws in towards the neck, or it ends in a ledge with a point at each side
  if (c < 0.2 && y < -0.01) {
    const k = 0.27 * ease((0.2 - c) / 0.6) * ease((-0.01 - y) / 0.04);
    x *= 1 - k;
    z = lerp(z, -0.006, k);
  }
  if (c > 0) {
    z += relief(x, y, f) * ease(c / 0.5);
    // The lids are wrapped on the ball all round the opening: a socket standing proud of it hides the eye from the side
    if (abs(abs(x) - f.ex) < 0.03 && abs(y - EYE_Y) < 0.021) {
      const dx = abs(x) - f.ex;
      const k = ease((1.55 - abs(dx) / f.hw) / 0.55) * ease((2.1 - abs(y - EYE_Y) / (1.08 * (y > EYE_Y ? f.hu : f.hl))) / 1.1);
      if (k > 0) z = lerp(z, ball(f.ex + max(-f.hw, min(f.hw, dx)), y, f) + (y > EYE_Y ? 0.0028 : 0.002), k); // the upper lid is the thicker
    }
  }
  return [x, y, z];
}

// Upper and lower rim of the eye opening, above x (they meet at the corners)
function rims(x, f) {
  const u = (abs(x) - f.ex) / f.hw;
  const mid = EYE_Y + f.tilt * max(-f.hw, min(f.hw, abs(x) - f.ex));
  const open = max(0, 1 - u * u);
  return { top: mid + f.hu * open ** 0.68, bottom: mid - f.hl * open ** 0.82 };
}

function browAt(x, f) {
  const t = (abs(x) - 0.0095) / 0.0475; // 0 by the nose, 1 at the temple
  const k = max(0, min(1, t));
  const y = f.browY - 0.0018 + f.arch * (0.6 + 0.4 * sin(PI * min(1, k * 0.72)) ** 2 - 0.55 * k ** 3);
  const thick = f.thick * (t < 0 || t > 1 ? 0.4 : (0.72 + 0.28 * ease(k / 0.25)) * (1 - 0.82 * ease((k - 0.55) / 0.45)));
  return { low: y, high: y + thick, inside: t > -0.02 && t < 1.02 };
}

// --- Mesh writing -------------------------------------------------------------------------------

// Atlas: the left 3/4 is the face unwrapped around the head, then hair strands above a plain white patch
const PLAIN = [226 / 256, 1 - 226 / 256];
const faceU = (a) => (a / (2 * PI) + 0.5) * 0.75;
const faceV = (y) => (y - Y0) / (Y1 - Y0);

class Shape {
  constructor() {
    this.pos = [];
    this.uv = [];
    this.col = [];
    this.index = [];
    this.welds = [];
    this.seats = []; // [vertex, its own normal]
    this.moves = [[], []]; // morph targets: blink, glance
    this.side = 1;
  }

  vertex([x, y, z], c, uv = PLAIN, normal = null) {
    const n = this.pos.length / 3;
    this.pos.push(x * this.side, y, z);
    this.col.push(c.r, c.g, c.b);
    this.uv.push(uv[0], uv[1]);
    if (normal) this.seats.push([n, [normal[0] * this.side, normal[1], normal[2]]]);
    return n;
  }

  // Counter-clockwise as seen on the unmirrored side; slivers with two corners in one place are left out
  tri(a, b, c) {
    const p = this.pos;
    const same = (i, j) => abs(p[i * 3] - p[j * 3]) < 1e-6 && abs(p[i * 3 + 1] - p[j * 3 + 1]) < 1e-6 && abs(p[i * 3 + 2] - p[j * 3 + 2]) < 1e-6;
    if (same(a, b) || same(b, c) || same(a, c)) return;
    this.index.push(a, ...(this.side < 0 ? [c, b] : [b, c]));
  }

  // A grid of nu x nv quads; at(i, j) returns [x, y, z]. Faces point along (step in i) x (step in j).
  sheet(nu, nv, at, color, uv, weld = false) {
    const start = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) this.vertex(at(i, j), typeof color === 'function' ? color(i, j) : color, uv ? uv(i, j) : PLAIN);
      if (weld) this.welds.push([start + j * (nu + 1), start + j * (nu + 1) + nu]);
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = start + j * (nu + 1) + i;
        const d = a + nu + 1;
        this.tri(a, a + 1, d + 1);
        this.tri(a, d + 1, d);
      }
    }
  }

  // A strip through two rows of points, seen from the side its points run left to right, bottom row first
  strip(low, high, color) {
    this.sheet(low.length - 1, 1, (i, j) => (j ? high : low)[i], color);
  }

  // A flat shape: the rim runs anticlockwise as seen from its front
  fan(rim, centre, color) {
    this.sheet(rim.length, 1, (i, j) => (j ? centre : rim[i % rim.length]), color);
  }

  both(draw) {
    for (const side of [1, -1]) {
      this.side = side;
      draw(side);
    }
    this.side = 1;
  }

  geometry(warp) {
    const g = new THREE.BufferGeometry();
    const scale = [];
    for (let i = 0; i < this.pos.length; i += 3) scale.push(warp(this.pos, i));
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.index);
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (const [a, b] of this.welds) {
      const v = new THREE.Vector3().fromBufferAttribute(n, a).add(new THREE.Vector3().fromBufferAttribute(n, b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
    for (const [v, [x, y, z]] of this.seats) {
      const [w, long] = scale[v];
      n.setXYZ(v, ...unit([x / w, y / long, z]));
    }
    if (this.moves[0].length) {
      g.morphAttributes.position = this.moves.map((list) => {
        const delta = new Float32Array(this.pos.length);
        for (const [v, x, y, z] of list) delta.set([x * scale[v][0], y * scale[v][1], z], v * 3);
        return new THREE.Float32BufferAttribute(delta, 3);
      });
      g.morphTargetsRelative = true;
    }
    return g;
  }
}

// A surface of revolution round the head; profile rows are [radius, y, colour], bottom to top
function turned(shape, profile, { segs = 20, rz = 1.08, cz = -0.006, arc = PI, bend } = {}) {
  shape.sheet(
    segs,
    profile.length - 1,
    (i, j) => {
      const a = -arc + (2 * arc * i) / segs;
      const [r, y] = profile[j];
      const p = [r * sin(a), y, cz + r * rz * cos(a)];
      return bend ? bend(p, a, j) : p;
    },
    (i, j) => profile[j][2],
    null,
    arc === PI
  );
}

const col = (c) => new THREE.Color(c);
const WHITE = col('#ffffff');
const GOLD = col('#e7b52c');
const BLACK = col('#15151a');

// --- The face grid ------------------------------------------------------------------------------

// Columns of the right half: distance from the middle at eye height (the first eleven), then degrees round
function columns(f) {
  const out = f.ex + f.hw + 0.0048;
  const front = [0, 0.0047, 0.0096, min(0.0132, f.ex - f.hw - 0.002), f.ex - f.hw, f.ex - f.hw * 0.5, f.ex, f.ex + f.hw * 0.5, f.ex + f.hw, out, (out + 0.072) / 2];
  const half = [...front.map((x) => ({ s: x / skull(EYE_Y)[0] })), ...[60, 74, 88, 100, 118, 146, 180].map((d) => ({ a: d * RAD }))];
  return half;
}

// Rows from the jaw line up. Each gives its height above a point x from the middle.
function rows(f) {
  const s = (x) => seam(x, f);
  // Past the corner of the mouth the lip rows stay a little apart, so the skin there is not a knot
  const gap = (x) => 0.0034 * ease((abs(x) - f.mw * 0.6) / (f.mw * 0.6));
  const up = (x) => max(gap(x), lips(x, f).up);
  const low = (x) => max(gap(x) * 1.3, lips(x, f).low);
  const lash = (x) => (abs(abs(x) - f.ex) <= f.hw + 0.0002 ? (f.female ? 0.0027 : 0.0015) * (0.55 + 0.45 * ease((abs(x) - f.ex + f.hw) / f.hw)) : 0.0005);
  return {
    jaw: () => -0.2, // replaced by the jaw line
    chinLow: () => -0.0995,
    chin: () => -0.0895,
    groove: () => -0.0795,
    lipLow: (x) => s(x) - low(x) - 0.0006,
    lipLowMid: (x) => s(x) - low(x) * 0.52,
    mouthLow: (x) => s(x) - 0.0009 * ease((f.mw * 1.05 - abs(x)) / 0.006),
    mouthHigh: (x) => s(x) + 0.0006 * ease((f.mw * 1.05 - abs(x)) / 0.006),
    lipUpMid: (x) => s(x) + up(x) * 0.55,
    lipUp: (x) => s(x) + up(x) + 0.0004,
    philtrum: () => -0.0462,
    noseBase: () => -0.0385,
    nostril: (x) => -0.0338 + 0.0012 * bell(abs(x) - 0.0065, 0.004),
    noseTip: () => -0.027,
    noseMid: () => -0.019,
    cheek: () => -0.009,
    bag: (x) => rims(x, f).bottom - 0.0052,
    under: (x) => rims(x, f).bottom - 0.0017,
    eyeLow: (x) => rims(x, f).bottom,
    eyeTop: (x) => rims(x, f).top,
    lash: (x) => rims(x, f).top + lash(x),
    lid: (x) => rims(x, f).top + 0.0036,
    crease: (x) => rims(x, f).top + 0.0061,
    browLow: (x) => max(rims(x, f).top + 0.0068, browAt(x, f).low),
    browHigh: (x) => max(rims(x, f).top + 0.0068, browAt(x, f).low) + browAt(x, f).high - browAt(x, f).low,
    f1: () => 0.048,
    f3: () => 0.068,
    f4: () => 0.084,
    f5: () => 0.098,
    f6: () => 0.11,
    f7: () => 0.121,
    f8: () => 0.128,
    crown: () => 0.131,
  };
}

const MOUTH_WARP = { chin: 0.35, groove: 0.7, lipLow: 1, lipLowMid: 1, mouthLow: 1, mouthHigh: 1, lipUpMid: 1, lipUp: 1, philtrum: 0.7, noseBase: 0.3 };

// The whole head of skin. `paint` gives the colour, `hidden(a, y)` says what hair or a hat covers completely.
function face(s, f, paint, hidden, beard) {
  const half = columns(f);
  const table = rows(f);
  const names = Object.keys(table);
  const last = half.length - 1;
  const full = [];
  for (let i = -last; i <= last; i++) full.push(i);
  const angle = (i, warp) => {
    const c = half[i];
    let a = c.a;
    if (c.s !== undefined) {
      const near = [0, 1, 1, 1, 1, 1, 0.6, 0.25, 0, 0, 0][i];
      const [w, , , e] = skull(MOUTH_Y);
      // The fifth column runs to the corner of the mouth
      const k = 1 + (f.mw / (w * half[5].s) - 1) * warp * near;
      const [, , , eye] = skull(EYE_Y);
      a = asin(min(1, c.s * k) ** (1 / (warp ? e : eye)));
    }
    return a;
  };

  // Every point once: position, normal and where it is
  const mirror = (half) => [...half.slice(1).reverse().map((g) => ({ ...g, a: -g.a, x: -g.x, p: [-g.p[0], g.p[1], g.p[2]] })), ...half];
  const grid = names.map((name) =>
    mirror(half.map((_, i) => {
      const a = angle(i, MOUTH_WARP[name] || 0);
      const jaw = jawAt(a, f);
      let x = skull(EYE_Y)[0] * pw(sin(a), skull(EYE_Y)[3]);
      let y = table[name](x);
      x = skull(max(y, jaw))[0] * pw(sin(a), skull(max(y, jaw))[3]);
      y = name === 'jaw' ? jaw : table[name](x);
      // Away from the chin the jaw line is higher, and the lower face closes up towards it
      if (y < 0 && name !== 'jaw') y *= jaw / JAW[0][1];
      const p = surface(a, y, f);
      // The jaw's own row draws in a little, so the edge of it is round and not a ledge
      if (name === 'jaw') [p[0], p[2]] = [p[0] * 0.965, -0.006 + (p[2] + 0.006) * 0.965];
      return { p, a, x: p[0], y };
    }))
  );
  grid.forEach((row, r) => row.forEach((g, i) => {
    const [w, e] = [row[max(0, i - 1)].p, row[min(row.length - 1, i + 1)].p];
    const [d, u] = [grid[max(0, r - 1)][i].p, grid[min(grid.length - 1, r + 1)][i].p];
    // each neighbour counts by its direction only: rows bunch at the eyes and lips, and a long step would outweigh a short one
    const tangent = (a, b) => unit(b.map((v, j) => v - g.p[j])).map((v, j) => v - unit(a.map((c, k) => c - g.p[k]))[j]);
    const [ix, iy, iz] = tangent(w, e);
    const [jx, jy, jz] = tangent(d, u);
    g.n = names[r] === 'crown' ? [0, 1, 0] : unit([iy * jz - iz * jy, iz * jx - ix * jz, ix * jy - iy * jx]);
  }));
  // Under the jaw the surface turns back and then runs down, so that it becomes the neck without a step
  const beneath = (low) =>
    grid[0].map((g) => {
      const [sa, ca] = [sin(g.a), cos(g.a)];
      const [front, back] = [max(0, ca), max(0, -ca)];
      const r = (f.female ? 0.0335 : 0.0395) * (low ? 0.9 : 1.14); // the lower ring is well inside the body's neck
      const y = (low ? -0.124 : -0.102) + (low ? 0.034 : 0.038) * back + 0.008 * (1 - front - back);
      const to = [r * sa, y, -0.006 + r * ca];
      const p = low ? to : g.p.map((v, j) => lerp(v, to[j], 0.7));
      // it faces down only under the chin: at the sides and back it is neck, and lit like one
      return { p, n: unit([sa, low ? -0.02 : -0.03 - 0.24 * front, ca]), a: g.a, x: p[0], y: p[1], under: low ? 1 : 0.42 };
    });
  grid.unshift(beneath(true), beneath(false));
  names.unshift('neck', 'throat');

  // A beard swells the skin it grows from
  if (beard) {
    for (const row of grid) {
      for (const g of row) {
        const lipped = abs(g.x) < f.mw * 1.05 && g.y > seam(g.x, f) - lips(g.x, f).low - 0.002 && g.y < -0.046;
        const grow = lipped || g.under === 1 ? 0 : beard(g.x, g.y);
        if (grow > 0.02) {
          const th = grow * 0.0062 * (1 - 0.7 * ease((abs(g.x) - 0.045) / 0.02)) * (1 + 0.35 * sin(g.x * 900 + g.y * 500) * sin(g.y * 700 - g.x * 300));
          g.p = g.p.map((v, j) => v + g.n[j] * th);
          g.fur = grow;
        }
      }
    }
  }

  // Eye openings and the lids' blink
  const first = last + 4;
  const eyeCols = (i) => (i >= first && i < first + 4) || (i >= last - 8 && i < last - 4);
  for (let r = 0; r < names.length - 1; r++) {
    const band = `${names[r]}>${names[r + 1]}`;
    const make = (row, i) => {
      const g = grid[row][i];
      const v = s.vertex(g.p, paint(band, names[row], g), [faceU(g.a), faceV(g.y)], g.n);
      // A blink drags the upper lid down over the ball
      const share = { eyeTop: 1, lash: 0.93, lid: 0.55, crease: 0.24 }[names[row]];
      if (share) {
        const { top, bottom } = rims(g.x, f);
        if (top - bottom > 0.0005) {
          const y = g.p[1] - (top - bottom) * share;
          const z = max(ball(g.x, y, f) + 0.0029, share < 0.5 ? g.p[2] : 0);
          s.moves[0].push([v, 0, y - g.p[1], z - g.p[2]]);
          s.moves[1].push([v, 0, 0, 0]);
        }
      }
      return v;
    };
    const lower = full.map((_, i) => make(r, i));
    const upper = full.map((_, i) => make(r + 1, i));
    for (let i = 0; i < full.length - 1; i++) {
      if (names[r] === 'eyeLow' && eyeCols(i)) continue;
      const quad = [grid[r][i], grid[r][i + 1], grid[r + 1][i], grid[r + 1][i + 1]];
      if (quad.every((g) => hidden(g.a, g.y))) continue;
      // Split along the shorter diagonal
      const d = (a, b) => hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]);
      if (d(quad[0], quad[3]) <= d(quad[1], quad[2])) {
        s.tri(lower[i], lower[i + 1], upper[i + 1]);
        s.tri(lower[i], upper[i + 1], upper[i]);
      } else {
        s.tri(lower[i], lower[i + 1], upper[i]);
        s.tri(lower[i + 1], upper[i + 1], upper[i]);
      }
    }
  }
}

function eyes(s, f, c) {
  s.both((side) => {
    const xs = [-1.04, -0.62, 0, 0.62, 1.04].map((u) => f.ex + u * f.hw);
    // The white, running a little way under both lids and shaded by the upper one
    const heights = (x) => {
      const { top, bottom } = rims(x, f);
      return [bottom - 0.0007, (top + bottom) / 2, top - 0.0016, top + 0.0007];
    };
    s.sheet(4, 3, (i, j) => {
      const y = heights(xs[i])[j];
      return [xs[i], y, ball(xs[i], y, f)];
    }, (i, j) => c.white.clone().multiplyScalar([0.86, 1, 0.86, 0.56][j] * (i === 0 || i === 4 ? 0.82 : 1)));
    // The thickness of the lids
    const inside = [-1, -0.5, 0, 0.5, 1].map((u) => f.ex + u * f.hw);
    for (const [edge, color, upper] of [['top', c.lash, true], ['bottom', c.water, false]]) {
      const rim = inside.map((x) => surface(asin(min(1, x / skull(rims(x, f)[edge])[0]) ** (1 / skull(rims(x, f)[edge])[3])), rims(x, f)[edge], f));
      const deep = rim.map(([x, y]) => [x, y + (upper ? 0.0004 : -0.0004), ball(x, y, f)]);
      const start = s.pos.length / 3;
      if (upper) s.strip(rim, deep, c.water.clone().multiplyScalar(0.7));
      else s.strip(deep, rim, color);
      if (upper) {
        inside.forEach((x, i) => {
          const { top, bottom } = rims(x, f);
          const drop = top - bottom;
          for (const v of [start + i, start + 5 + i]) {
            const y = s.pos[v * 3 + 1] - drop;
            s.moves[0].push([v, 0, -drop, ball(x, y, f) + (v < start + 5 ? 0.0029 : 0) - s.pos[v * 3 + 2]]);
            s.moves[1].push([v, 0, 0, 0]);
          }
        });
      }
    }
    // Iris with its darker rim, pupil and a catch of light on the same side in both eyes
    const start = s.pos.length / 3;
    const R = (f.female ? 0.0098 : 0.009) * min(1.08, f.hw / 0.0165);
    const cy = EYE_Y + (f.hu - f.hl) * 0.34;
    const ring = (r, lift, n = 12, cx = f.ex, y0 = cy) =>
      Array.from({ length: n }, (_, i) => {
        const x = cx + r * cos((2 * PI * i) / n);
        const y = y0 + r * sin((2 * PI * i) / n);
        return [x, y, ball(x, y, f) + lift];
      });
    const centre = (lift, x = f.ex, y = cy) => [x, y, ball(x, y, f) + lift];
    const outer = ring(R, 0.0004);
    const inner = ring(R * 0.7, 0.0008);
    s.sheet(12, 1, (i, j) => (j ? inner : outer)[i % 12], (i, j) => (j ? c.iris : c.iris.clone().multiplyScalar(0.35)));
    s.fan(inner, centre(0.0009), c.iris.clone().lerp(WHITE, 0.07));
    s.fan(ring(R * 0.42, 0.0012), centre(0.0013), BLACK);
    const dot = [f.ex + side * 0.0022, cy + 0.0022];
    s.fan(ring(0.0016, 0.0018, 5, ...dot), centre(0.0019, ...dot), WHITE.clone().multiplyScalar(1.7));
    for (let v = start; v < s.pos.length / 3; v++) {
      s.moves[0].push([v, 0, 0, 0]);
      s.moves[1].push([v, 0.0023, 0, -side * 0.0003]);
    }
  });
}

function ears(s, f, spec, c) {
  const k = (spec.earSize ?? 0.9) * 0.93;
  s.both(() => {
    const [bx, , bz] = surface(93 * RAD, -0.004, f);
    const N = 12;
    // [scale, out from the head, colour]: back of the rim, rim, groove, inner ridge, bowl
    const layers = [[0.9, -0.004, c.ear], [1.04, 0.0064, c.ear], [0.82, 0.0034, c.ear.clone().lerp(c.earDeep, 0.5)], [0.63, 0.0066, c.ear.clone().lerp(c.skin, 0.4)], [0.36, 0.0012, c.earDeep]];
    const at = (i, j) => {
      const t = (2 * PI * (i % N)) / N;
      const [r, out] = layers[j];
      const low = max(0, -sin(t));
      const y = -0.002 + 0.0305 * k * r * sin(t);
      const z = bz - 0.0035 - 0.0168 * k * r * cos(t) * (1 - 0.36 * low) - y * 0.24;
      // The front of the ear lies flat to the head, the back stands off; a little tragus guards the hole
      const stand = 0.45 + 0.65 * clamp01(0.55 + cos(t));
      const tragus = j === 3 && i % N === 6 ? 0.0032 : 0;
      return [bx - 0.001 + out * stand * 0.74 * (j > 1 ? 1 - 0.55 * low : 1) + tragus, y, z];
    };
    s.sheet(N, layers.length - 1, at, (i, j) => layers[j][2], null, true);
    s.fan(Array.from({ length: N }, (_, i) => at(i, 4)), [bx + 0.0004, -0.005, bz - 0.001], c.earDeep.clone().multiplyScalar(0.75));
  });
}

// --- Hair ---------------------------------------------------------------------------------------

// Hairlines: height at degrees from the front (forehead, temple, sideburn, over the ear, nape)
const MAN = [[0, 0.077], [16, 0.079], [30, 0.081], [43, 0.078], [55, 0.066], [63, 0.047], [69, 0.031], [75, 0.029], [81, 0.038], [90, 0.042], [104, 0.035], [118, 0.004], [136, -0.034], [180, -0.047]];
const WOMAN = [[0, 0.075], [25, 0.072], [45, 0.062], [62, 0.042], [76, 0.012], [88, -0.012], [105, -0.03], [140, -0.042], [180, -0.046]];
const UPDO = [[0, 0.079], [20, 0.079], [42, 0.07], [60, 0.049], [72, 0.022], [80, 0.017], [87, 0.035], [104, 0.033], [120, -0.006], [140, -0.038], [180, -0.047]];
const HAIR = {
  pompadour: { line: MAN, th: 0.01, top: 0.012, lift: 0.044, sweep: 0.006, locks: 0.0028, strand: 'back', sheen: 0.2 },
  bald: null,
  buzz: { line: MAN, th: 0.0007, top: 0.0016, scalp: 0.3, jag: 0 },
  crew: { line: MAN, th: 0.0036, top: 0.012, locks: 0.0012, spike: 0.005 },
  slickback: { line: MAN, th: 0.0066, back: 0.013, strand: 'back', sheen: 0.28, locks: 0.0024, comb: true },
  'side-part': { line: MAN, th: 0.01, top: 0.016, part: -30, locks: 0.003, strand: 'side', sheen: 0.2, sweep: 0.012, fringe: 0.003 },
  undercut: { line: MAN, paint: 0.75, top: 0.016, th: 0.006, crest: 0.026, locks: 0.0032, strand: 'back', sheen: 0.14, high: 0.052 },
  receding: { line: [[0, 0.106], [20, 0.112], [40, 0.096], [56, 0.064], [68, 0.028], [75, 0.002], [81, 0.004], [87, 0.037], [104, 0.035], [118, 0.0], [136, -0.036], [180, -0.047]], th: 0.0038, top: 0.001, locks: 0.0008 },
  afro: { line: [[0, 0.083], [30, 0.076], [50, 0.064], [70, 0.032], [88, 0.026], [110, 0.008], [140, -0.032], [180, -0.042]], th: 0.036, top: 0.016, curl: 0.0072, rows: 12 },
  curly: { line: [[0, 0.076], [30, 0.074], [50, 0.062], [70, 0.026], [88, 0.022], [110, 0.0], [140, -0.035], [180, -0.052]], th: 0.017, top: 0.008, curl: 0.0062, rows: 10 },
  mohawk: { line: MAN, paint: 0.75, fin: 0.052 },
  pixie: { line: [[0, 0.064], [25, 0.068], [45, 0.056], [62, 0.034], [76, 0.01], [88, 0.026], [104, 0.022], [130, -0.03], [180, -0.054]], th: 0.013, top: 0.01, jag: 0.004, fringe: 0.009, locks: 0.0036, strand: 'side', sheen: 0.2, sweep: 0.02 },
  long: { line: WOMAN, th: 0.015, top: 0.008, locks: 0.003, fall: -0.21, tuck: 0.008, part: -8, curtain: 1, sheen: 0.22 },
  'long-wave': { line: WOMAN, th: 0.019, top: 0.012, locks: 0.004, fall: -0.19, wave: 0.008, flare: 0.012, part: 22, curtain: 0.9, sheen: 0.2, lift: 0.008 },
  shoulder: { line: WOMAN, th: 0.016, top: 0.008, locks: 0.0032, fall: -0.14, flare: 0.005, tuck: -0.009, part: -24, curtain: 0.7, sheen: 0.2, sweep: 0.01 }, // ends flick out
  bob: { line: [[0, 0.056], [25, 0.057], [45, 0.054], [62, 0.034], [76, 0.0], [88, -0.018], [105, -0.03], [140, -0.04], [180, -0.042]], th: 0.018, top: 0.01, jag: 0.002, fringe: 0.004, locks: 0.0026, fall: -0.09, tuck: 0.016, sheen: 0.24, part: -30, sweep: 0.022 },
  ponytail: { line: UPDO, th: 0.01, top: 0.008, tail: true, strand: 'back', locks: 0.0028, sheen: 0.24, comb: true },
  bun: { line: UPDO, th: 0.01, top: 0.007, bun: true, strand: 'back', locks: 0.0028, sheen: 0.24, comb: true },
};
export const HAIR_STYLES = Object.keys(HAIR);

const ROUND = [0, 9, 18, 28, 37, 46, 55, 63, 69, 75, 81, 87, 95, 105, 120, 135, 150, 165, 180];
const AROUND = [...ROUND.slice(1).reverse().map((d) => -d), ...ROUND].map((d) => d * RAD);
const BEHIND = 66 * RAD; // where long hair begins

const hairline = (h, a) => curve(h.line, abs(a) / RAD)[0];

// The hairline as it is worn: swept to one side, or parted with the forehead high at the parting and framed lower at either side
function edge(h, a) {
  let low = hairline(h, a);
  if (h.sweep) low -= h.sweep * bell(a - (h.part < 0 ? 0.45 : -0.45), 0.8);
  if (h.curtain) {
    const d = a - h.part * RAD * 0.9;
    low += h.curtain * (0.014 * bell(d, 0.5) - 0.013 * bell(abs(d) - 0.85, 0.55));
  }
  return low;
}

function hair(s, f, style, color, skin, hatY) {
  const h = HAIR[style];
  if (!h || (h.paint && h.th === undefined && !h.fin)) return;
  const base = color.clone();
  const lit = color.clone().multiplyScalar(1 + (h.sheen ?? 0.1) * 4).lerp(col('#fff2dc'), (h.sheen ?? 0.1) * 0.22);
  const segs = AROUND.length - 1;
  const nv = h.rows || 11;
  const steps = nv === 11 ? [0, 0.045, 0.11, 0.2, 0.3, 0.41, 0.52, 0.63, 0.74, 0.84, 0.93, 1] : Array.from({ length: nv + 1 }, (_, j) => (j / nv) ** 1.25);
  const floor = h.high; // an undercut's top starts above the shaved sides
  const top = hatY ?? 0.131;

  const lowAt = (i) => {
    const a = AROUND[i];
    let low = max(edge(h, a), floor !== undefined ? floor + 0.012 * ease((abs(a) - 0.9) / 1.2) - 0.035 * ease((abs(a) - 1.9) / 1.1) : -1);
    // A hairline is never a ruled edge
    if (abs(a) < 1.2) low += (scatter((i % segs) * 7.13) - 0.5) * (h.jag ?? 0.002) - (h.fringe || 0) * max(0, lock(a, low));
    return min(low, top);
  };
  const lock = (a, y) => {
    const p = surface(a, min(y, 0.125), f);
    const along = h.strand === 'back' ? p[0] * 88 + 1.1 * sin(p[2] * 38 + p[0] * 30) : h.strand === 'side' ? (p[2] - y) * 70 + 0.8 * sin(p[0] * 50) : a * 4.5 + 1.1 * sin(y * 40 + a * 2);
    return abs(sin(along + 0.6)) ** 0.55 * 1.7 - 1.15; // -1.15 in the groove, 0.55 on the back of the lock
  };

  const lows = AROUND.map((_, i) => lowAt(i));

  // The head of hair at column angle a, height y; v runs from the hairline (0) to the crown (1)
  const grow = (a, y, v) => {
    const p = surface(a, y, f);
    const high = clamp01((y - 0.06) / 0.05);
    let th = h.th + (h.top || 0) * v + (h.crest || 0) * high * (0.6 + 0.4 * cos(a));
    const calm = sin(min(1, v * 1.15) * PI * 0.85);
    th += (h.locks || 0) * calm * lock(a, y) * 2.2 + (h.spike || 0) * (v > 0.1 && v < 0.95 ? scatter(a * 91 + v * 57) - 0.5 : 0);
    if (h.part !== undefined) {
      const d = p[0] - 0.079 * sin(h.part * RAD);
      th += (0.0075 * ease(d / 0.028) - 0.0062 * gauss(d / 0.0085)) * high * (1 - ease((-p[2]) / 0.06));
    }
    if (h.back) th += h.back * gauss((abs(a) - PI) / 1.2, (y - 0.06) / 0.05);
    const hanging = h.fall !== undefined && abs(a) > BEHIND; // no rim where long hair carries on downwards
    if (!hanging) th *= h.th > 0.014 ? min(1, 0.08 + sqrt(v * 3.2)) : 0.08 + 0.92 * ease(v * 4.5);
    if (hatY !== undefined) th = min(th, y > hatY - 0.03 ? 0.0028 : 0.012);
    th += 0.0017;
    const n = unit([p[0] / 0.0069, (p[1] - 0.02) / 0.0121, (p[2] + 0.008) / 0.009]);
    const q = p.map((c, k) => c + n[k] * th);
    if (h.lift && hatY === undefined) {
      const k = gauss(a / 1.05, (y - 0.101) / 0.027) * ease(v * 3.5); // the hairline itself stays on the forehead
      q[1] += h.lift * k;
      q[2] += h.lift * 0.35 * k;
    }
    return q;
  };

  // A mohawk has no head of hair, only its paint and fin
  if (h.th !== undefined) {
    const points = [];
    const tone = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= segs; i++) {
        const a = AROUND[i];
        const v = steps[j];
        const y = min(top, lows[i] + (0.131 - lows[i]) * sin((v * PI) / 2));
        let q = grow(a, y, v);
        let shade = 1 + (h.locks ? 0.17 * lock(a, y) * (j ? 1 : 0.3) : 0);
        // Curls stand out irregularly: never in rows or spirals, which read as wound cloth
        if (h.curl && hatY === undefined && j && j < nv) {
          const bump = scatter((i % segs) * 12.9898 + j * 78.233) * 2 - 1;
          const d = unit([q[0], q[1] - 0.02, q[2] + 0.008]);
          q = q.map((c, k) => c + d[k] * bump * h.curl);
          shade = 1 + 0.42 * bump;
        }
        if (h.comb) shade = 1 + 0.16 * sin(a * 27 + v * 2);
        if (h.scalp) shade = 1 + 0.2 * (scatter(i * 7.7 + j * 31.1) - 0.5);
        let c = base.clone().lerp(lit, h.curl ? 0 : gauss((v - 0.56 - 0.07 * sin(a * 5)) / 0.13)).multiplyScalar(shade);
        if (j === 0) c = base.clone().lerp(skin, h.fall !== undefined && abs(a) > BEHIND ? 0 : 0.3);
        if (j === 1 && h.fall === undefined) c.lerp(skin, 0.07);
        if (h.scalp) c.lerp(skin, h.scalp);
        // one column of the grid, or the line zigzags
        if (h.part !== undefined && y > 0.072 && abs(a - h.part * RAD) < 4.6 * RAD) c.lerp(skin, 0.1).multiplyScalar(0.8);
        points.push(q);
        tone.push(c);
      }
    }
    const at = (i, j) => points[j * (segs + 1) + i];
    const FROM = 5; // the cap's row long hair falls from
    // Below that row the fall is the hair: the cap under it is folded away, or it shows through
    if (h.fall !== undefined) for (let i = 0; i <= segs; i++) if (abs(AROUND[i]) > BEHIND + 6 * RAD) for (let j = 0; j < FROM; j++) points[j * (segs + 1) + i] = at(i, FROM);
    // Strands bend as they go, or they read as wood grain. Side-swept hair turns downwards behind,
    // where lines of equal depth would be rings
    const strandU = (p, a) => {
      const along = h.strand === 'back' ? p[0] / 0.2 : h.strand === 'side' ? lerp(p[2] / 0.24, p[0] / 0.2, ease((0.01 - p[2]) / 0.06)) : abs(a) / (1.3 * PI) - 0.25;
      return (194 + 60 * clamp01(along + 0.5 + 0.012 * sin(p[1] * 36 + p[0] * 22 + p[2] * 16))) / 256;
    };
    const cap = s.pos.length / 3;
    s.sheet(segs, nv, at, (i, j) => tone[j * (segs + 1) + i], h.curl ? null : (i, j) => [strandU(at(i, j), AROUND[i]), 0.3 + (0.69 * j) / nv], true);

    if (h.fall !== undefined) {
      // Hangs from the cap's own lower edge: down past the neck, coming to rest on the shoulders
      const cols = [];
      for (let i = 0; i <= segs; i++) if (AROUND[i] > BEHIND - 4 * RAD) cols.push(i);
      for (let i = 1; i <= segs; i++) if (AROUND[i] < 4 * RAD - BEHIND) cols.push(i);
      const nu = cols.length - 1;
      const rowsDown = 9;
      const proud = ([x, y, z]) => [x * 1.045, y, -0.012 + (z + 0.012) * 1.045]; // clear of the head it lies on
      // y, half width, how far back
      const DRAPE = [[-0.23, 0.092, 0.112], [-0.19, 0.094, 0.102], [-0.145, 0.085, 0.088], [-0.1, 0.085, 0.088], [-0.06, 0.092, 0.099], [-0.02, 0.096, 0.108], [0.03, 0.096, 0.112]];
      const fallAt = (k, j) => {
        const i = cols[k];
        const v = j / rowsDown; // 0 at the tips
        const front = abs(k / nu - 0.5) * 2; // 0 at the back, 1 beside the face
        const turn = AROUND[i] < 0 ? 2 * PI + AROUND[i] : AROUND[i];
        const a = PI + (turn - PI) * (1 - (0.1 + 0.13 * front ** 3) * (1 - v) + 0.07 * sin(v * 8 + (turn < PI ? 0 : 2)) * front ** 6); // the front edge sweeps back a little as it falls
        const tips = 0.0055 * sin(k * 2.1) + 0.003 * sin(k * 4.7);
        const clump = h.tuck > 0 ? 0 : 0.03 * (abs(sin(k * 0.55 + 0.4)) - 0.6) * (1 - front ** 4);
        const end = lerp(h.fall, max(h.fall, -0.1), 0.9 * front ** 2.4 + 0.1 * front ** 7) + clump + tips * (front > 0.9 || h.tuck > 0 ? 0.2 : 1);
        const root = at(i, FROM);
        const y = lerp(min(end, root[1] - 0.012), root[1], v);
        const [w, back] = curve(DRAPE, y);
        const gather = 1 - (h.flare ? 0 : 0.12 * (1 - v) ** 2 * (1 - front ** 2)); // ends draw in towards the back
        const out = (h.flare || 0) * (1 - v) ** 2 + (h.wave || 0) * sin(y * 95 + a * 3.4) * (1 - v * v) + 0.0075 * abs(sin(k * 1.1 + v * 1.3)) * (1 - 0.7 * v) - (h.tuck || 0) * (1 - v) ** 4 - 0.006 * front ** 8
          + 0.011 * sin(PI * min(1, v * 1.15)) * (1 - 0.7 * front ** 4) - 0.02 * front ** 3 * (1 - v) ** 3;
        const c = cos(a);
        const loose = [(w * gather + out) * sin(a), y, -0.012 + (c < 0 ? back + out : w * 1.05 + out) * c];
        const hang = ease((0.02 - y) / 0.07);
        const head = proud(grow(a, max(y, -0.035), 0.5));
        return loose.map((val, n) => lerp(lerp(n === 1 ? y : head[n], val, hang), root[n], clamp01((v - 0.55) * 2.2)));
      };
      const fallTone = (k, j) => {
        const v = j / rowsDown;
        const ridge = 2 * abs(sin(k * 1.1 + v * 1.3)) - 1.2;
        const own = base.clone().lerp(lit, 0.6 * gauss((v - 0.45 - 0.05 * sin(k * 1.3)) / 0.16)).multiplyScalar((1 + 0.17 * ridge) * (h.wave ? 1 + 0.24 * sin(v * 14 + k * 0.5) : 1) * (0.8 + 0.2 * ease(v * 3)));
        return own.lerp(tone[FROM * (segs + 1) + cols[k]], ease((v - 0.35) / 0.65)); // fades into the cap's colour, or a line shows where they meet
      };
      const uv = (k, j) => [strandU(at(cols[k], FROM), AROUND[cols[k]]), 0.3 + (0.69 * j) / rowsDown];
      const start = s.pos.length / 3;
      s.sheet(nu, rowsDown, fallAt, fallTone, uv);
      cols.forEach((i, k) => s.welds.push([cap + FROM * (segs + 1) + i, start + rowsDown * (nu + 1) + k]));
      s.welds.push([cap, cap + segs]); // the cap's own back seam again, or a crease shows there
    }
  }

  if (h.fin) {
    // Midline from the hairline over the crown to the nape, as [y, z]
    const mid = [[0.086, 0.083], [0.108, 0.06], [0.127, 0.022], [0.131, -0.014], [0.122, -0.056], [0.096, -0.092], [0.05, -0.104], [0.004, -0.09]];
    const n = 22;
    const spot = (k) => along(mid.map((p, i) => [i / (mid.length - 1), ...p]), k / n);
    s.sheet(n, 6, (i, j) => {
      const [y, z] = spot(i);
      const out = unit([y - 0.02, z + 0.008]);
      const rise = [0, 0.45, 0.82, 1, 0.82, 0.45, 0][j] * h.fin * (hatY === undefined ? 1 : 0) * [1, 0.74, 0.93, 0.7][i % 4] * min(1, i / 4 + 0.3) * (i > n - 4 ? 0.6 : 1);
      const x = [0.019, 0.013, 0.0065, 0, -0.0065, -0.013, -0.019][j];
      return [x, y + out[0] * rise, z + out[1] * rise];
    }, (i, j) => color.clone().lerp(WHITE, j === 3 ? 0.1 : 0).multiplyScalar(i % 2 ? 1.14 : 0.84), (i, j) => [(196 + (i % 12) * 5) / 256, 0.3 + j / 10]);
  }

  if (h.tail || h.bun) {
    if (h.bun) {
      s.sheet(14, 8, (i, j) => {
        const a = (2 * PI * i) / 14;
        const b = -PI / 2 + (PI * j) / 8;
        const r = 0.04 * (1 + 0.07 * sin(a * 3 + b * 3));
        const flat = pw(cos(b), 0.85);
        return [r * 1.08 * flat * sin(a), 0.072 + r * 0.82 * pw(sin(b), 0.85), -0.115 + r * flat * cos(a)];
      }, (i, j) => base.clone().lerp(lit, j === 6 ? 0.55 : j === 5 ? 0.25 : 0).multiplyScalar(1 + 0.17 * sin(((2 * PI * i) / 14) * 3 + ((PI * j) / 8) * 3)), (i, j) => [(196 + (i % 12) * 5) / 256, 0.3 + j / 14], true);
    } else {
      const path = [[0, 0.07, -0.1, 0.017], [0, 0.07, -0.14, 0.037], [0.004, 0.032, -0.156, 0.047], [0.012, -0.028, -0.146, 0.043], [0.019, -0.076, -0.128, 0.031], [0.024, -0.122, -0.118, 0.004]];
      const spot = (k) => curve(path.map((p, i) => [i, ...p]), k);
      const n = 10;
      s.sheet(10, n, (i, j) => {
        const k = ((n - j) / n) * (path.length - 1);
        const [x, y, z, r] = spot(k);
        const [, y2, z2] = spot(min(path.length - 1, k + 0.2));
        const [, y1, z1] = spot(max(0, k - 0.2));
        const d = unit([y2 - y1, z2 - z1]);
        const a = (2 * PI * i) / 10;
        const q = r * (1 + 0.24 * (abs(sin(a * 2.5 + j * 0.45)) - 0.6));
        return [x - q * sin(a), y - d[1] * q * cos(a), z + d[0] * q * cos(a)];
      }, (i, j) => base.clone().lerp(lit, j === 7 ? 0.6 : j === 6 ? 0.3 : 0).multiplyScalar(1 + 0.24 * (abs(sin((PI * i) / 2 + j * 0.45)) - 0.5)), (i, j) => [(196 + i * 6) / 256, 0.3 + j / 14], true);
      s.sheet(10, 1, (i, j) => {
        const a = (2 * PI * i) / 10;
        return [0.0245 * sin(a), 0.069 + 0.0245 * cos(a), -0.11 - 0.012 * j];
      }, col('#e8447a'), null, true);
    }
  }
}

function moustache(s, f, kind, color) {
  const w = kind === 'handlebar' ? 0.037 : f.mw * 1.12;
  const droop = kind === 'handlebar' ? -0.017 : -0.0075;
  const us = [-1, -0.72, -0.44, -0.18, 0, 0.18, 0.44, 0.72, 1];
  const row = (dy, out, taper) =>
    us.map((u) => {
      const x = u * w;
      const y = -0.0478 + droop * u * u + dy * (1 - taper * u * u) - (u === 0 ? 0.001 : 0);
      const a = asin(x / skull(y)[0]);
      const p = surface(a, y, f);
      return [p[0], p[1], p[2] + out * (1 - 0.6 * u * u) + 0.0008];
    });
  const mid = row(0.0012, 0.0062, 0.75);
  color = color.clone().multiplyScalar(0.8).lerp(col('#8a6a55'), 0.18);
  s.strip(row(-0.0042, 0.0028, 0.7), mid, color.clone().multiplyScalar(1.15));
  s.strip(mid, row(0.0086, 0.0004, 0.75), color.clone().multiplyScalar(0.95));
}

// Everything worn on the head; `glow` collects the unlit neon parts
function hat(s, glow, kind, spec, f) {
  const c = spec.hatColors;
  const brim = (from, to, reach, out, dropTo, color, under) => {
    const at = (i, j) => {
      const a = (-reach + (2 * reach * i) / 14) * RAD;
      const k = cos((i / 14 - 0.5) * PI) ** 0.6;
      const r = 0.094 + (j ? out * k : 0);
      return [r * sin(a), j ? lerp(from, dropTo, k) : from, -0.006 + r * to * cos(a)];
    };
    const below = (i, j) => {
      const [x, y, z] = at(i, j);
      return [x, y - 0.007, z];
    };
    s.sheet(14, 1, (i, j) => at(i, 1 - j), color);
    s.sheet(14, 1, below, under || color.clone().multiplyScalar(0.6));
    s.sheet(14, 1, (i, j) => (j ? at : below)(i, 1), color.clone().multiplyScalar(0.8));
  };

  if (kind === 'police') {
    const tilt = (p) => [p[0], p[1] + p[2] * 0.1, p[2]];
    turned(s, [[0.094, 0.064, c.band], [0.096, 0.095, c.band], [0.096, 0.095, c.crown], [0.119, 0.121, c.crown], [0.114, 0.132, c.crown], [0.07, 0.145, c.crown], [0, 0.146, c.crown]], { bend: tilt });
    brim(0.074, 1.08, 68, 0.044, 0.056, BLACK);
    turned(s, [[0.0975, 0.074, GOLD], [0.0975, 0.08, GOLD]], { segs: 10, arc: 70 * RAD, bend: tilt });
    const badge = Array.from({ length: 6 }, (_, i) => [0.015 * sin((-i * PI) / 3), 0.11 + 0.017 * cos((i * PI) / 3), 0.12]);
    s.fan(badge, [0, 0.11, 0.126], GOLD);
  } else if (kind === 'cap') {
    turned(s, [[0.093, 0.062, c.accent], [0.095, 0.085, c.accent], [0.088, 0.115, c.accent], [0.062, 0.14, c.accent], [0.028, 0.15, c.accent], [0, 0.152, c.accent]]);
    brim(0.072, 1.08, 62, 0.06, 0.062, c.accent.clone().multiplyScalar(0.8));
    turned(s, [[0.011, 0.15, WHITE], [0, 0.158, WHITE]], { segs: 6, rz: 1, cz: -0.006 });
  } else if (kind === 'hardhat') {
    const y = col('#ffc61a');
    const rim = y.clone().multiplyScalar(0.8);
    turned(s, [[0.096, 0.064, rim], [0.114, 0.064, rim], [0.114, 0.072, y], [0.099, 0.074, y], [0.096, 0.112, y], [0.077, 0.142, y], [0.042, 0.159, y], [0, 0.164, y]], { segs: 22, rz: 1.12 });
    const ridge = [[0.076, 0.108], [0.118, 0.095], [0.147, 0.072], [0.166, 0.03], [0.17, -0.006], [0.164, -0.045], [0.14, -0.085], [0.105, -0.108], [0.076, -0.116]];
    s.strip(ridge.map(([v, z]) => [0.009, v - 0.002, z]), ridge.map(([v, z]) => [-0.009, v - 0.002, z]), y);
  } else if (kind === 'chef') {
    const w = col('#f6f4ee');
    const puff = (p, a, j) => (j > 2 ? [p[0] * (1 + 0.07 * sin(a * 7)), p[1] + 0.006 * cos(a * 7), p[2] * (1 + 0.07 * sin(a * 7))] : p);
    turned(s, [[0.094, 0.064, w], [0.095, 0.116, w], [0.093, 0.118, w.clone().multiplyScalar(0.85)], [0.122, 0.15, w], [0.116, 0.182, w], [0.07, 0.198, w], [0, 0.192, w]], { segs: 24, bend: puff });
  } else if (kind === 'sunhat' || kind === 'fedora') {
    const fedora = kind === 'fedora';
    const main = col(fedora ? '#f4f1e8' : '#e3c585');
    const ribbon = fedora ? col('#ff2a85') : c.accent;
    const wide = fedora ? 0.142 : 0.172;
    const sway = (p) => [p[0], p[1] - p[2] * (fedora ? 0.1 : 0.06) + p[0] * p[0] * (fedora ? 0.5 : -0.35), p[2]];
    turned(s, [[0.093, 0.07, main], [wide, 0.064, main], [wide, 0.07, main], [0.098, 0.079, main]], { segs: 24, rz: 1.06, bend: sway });
    const pinch = (p, a, j) => sway(j > 3 ? [p[0] * (1 - (fedora ? 0.22 : 0) * max(0, cos(a)) ** 3), p[1], p[2]] : p);
    turned(s, [[0.098, 0.076, ribbon], [0.097, 0.096, ribbon], [0.097, 0.096, main], [0.09, 0.128, main], [0.078, 0.147, main], [0.044, 0.158, main], [0, fedora ? 0.146 : 0.166, main]], { bend: pinch });
  } else if (kind === 'swat') {
    const shell = col('#1d2535');
    const dark = col('#0d1017');
    const cut = (p) => [p[0], p[2] > 0.045 ? max(p[1], 0.062 + (p[1] - 0.03) * 0.1) : p[1], p[2]];
    turned(s, [[0.104, 0.008, dark], [0.116, 0.016, dark], [0.114, 0.05, shell], [0.109, 0.096, shell], [0.086, 0.138, shell], [0.048, 0.158, shell], [0, 0.162, shell]], { segs: 24, rz: 1.1, cz: -0.008, bend: cut });
    // Goggles pushed up on the shell, chin strap
    turned(s, [[0.115, 0.078, BLACK], [0.119, 0.092, col('#4a7fa8')], [0.113, 0.108, BLACK]], { segs: 12, rz: 1.1, cz: -0.008, arc: 62 * RAD });
    s.both(() => {
      const on = (a, y) => surface(a * RAD, y, f).map((v, k) => (k === 1 ? v : v * 1.06));
      const path = [[0.096, 0.016, -0.004], on(68, -0.045), on(50, -0.084), on(18, -0.102)];
      s.strip(path, path.map(([x, y, z]) => [x, y - 0.008, z]), dark);
    });
    const back = (p) => [-p[0], p[1], -p[2] - 0.012];
    turned(s, [[0.084, -0.036, dark], [0.097, -0.012, dark], [0.106, 0.014, shell]], { segs: 10, rz: 1.1, arc: 95 * RAD, bend: back });
  } else if (kind === 'headband') {
    const a = c.accent;
    const th = HAIR[spec.hairStyle]?.th ?? 0;
    const fit = min(0.099, 0.0875 + th); // just clear of the hair, not a hoop around it
    turned(s, [[fit - 0.0035, 0.052, a], [fit, 0.056, a], [fit, 0.066, WHITE], [fit, 0.069, a], [fit - 0.005, 0.076, a]], { segs: 22, rz: (0.101 + th) / fit, bend: (p) => [p[0], p[1] + p[2] * 0.12, p[2]] });
  } else if (kind === 'visor') {
    const pink = col('#ff2a85');
    const fit = min(0.108, 0.0892 + (HAIR[spec.hairStyle]?.th ?? 0)); // just clear of whatever hair is under it
    turned(glow, [[fit, 0.052, pink], [fit + 0.002, 0.07, pink]], { segs: 22, rz: 1.09 });
    const cyan = col('#00d8ee');
    const at = (i, j) => {
      const a = (-66 + (132 * i) / 14) * RAD;
      const k = j * max(0, cos((i / 14 - 0.5) * PI)) ** 0.5;
      const r = fit - 0.005 + 0.05 * k;
      return [r * sin(a), 0.063 - 0.023 * k, -0.006 + r * 1.09 * cos(a)];
    };
    glow.sheet(14, 1, (i, j) => at(i, 1 - j), cyan);
    glow.sheet(14, 1, at, cyan.clone().multiplyScalar(0.55));
  }
}

const HAT_LINE = { police: 0.07, cap: 0.068, hardhat: 0.07, chef: 0.07, sunhat: 0.074, fedora: 0.078, swat: 0.02 };

// Shades are glossy and get their own draw; reading glasses are thin frames in the head's own
function eyewear(s, kind, f, frame) {
  const ex = f.ex;
  const ey = EYE_Y;
  const z = surface(asin(ex / skull(ey)[0]), ey, f)[2] + 0.0135;
  const shades = kind === 'shades';
  // Anticlockwise from the outer top corner, relative to the eye
  const rim = shades
    ? [[0.027, 0.013], [0.001, 0.0155], [-0.021, 0.012], [-0.023, -0.002], [-0.013, -0.017], [0.005, -0.022], [0.022, -0.015], [0.03, 0]]
    : Array.from({ length: 10 }, (_, i) => [0.018 * cos((2 * PI * i) / 10), 0.0125 * sin((2 * PI * i) / 10) - 0.001]);
  const at = ([x, y], k = 1, dz = 0) => [ex + x * k, ey + y * k, z - max(0, x * k) * 0.3 + dz];
  s.both(() => {
    if (shades) {
      s.sheet(rim.length, 1, (i, j) => (j ? [ex, ey, z + 0.001] : at(rim[i % rim.length])), (i, j) => col(!j && i % rim.length < 3 ? '#6f93c4' : '#0b1020'));
    }
    s.sheet(rim.length, 1, (i, j) => at(rim[i % rim.length], j ? 0.97 : shades ? 1.13 : 1.09, 0.0012), frame);
    const temple = [[ex + (shades ? 0.027 : 0.018), ey + 0.006, z - 0.008], [0.073, ey + 0.013, 0.064], [0.092, ey + 0.012, 0.0], [0.091, ey - 0.004, -0.03]];
    s.strip(temple.map(([x, y, q]) => [x, y - 0.0018, q]), temple.map(([x, y, q]) => [x, y + 0.0018, q]), frame);
    s.strip([[0, ey + 0.0065, z + 0.004], [ex - 0.017, ey + 0.004, z + 0.001]], [[0, ey + 0.0095, z + 0.004], [ex - 0.017, ey + 0.0075, z + 0.001]], frame);
  });
  if (shades) s.strip([[-0.04, ey + 0.015, z + 0.001], [0, ey + 0.016, z + 0.004], [0.04, ey + 0.015, z + 0.001]], [[-0.04, ey + 0.018, z + 0.001], [0, ey + 0.019, z + 0.004], [0.04, ey + 0.018, z + 0.001]], frame);
}

// --- Who has which face -------------------------------------------------------------------------

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Six families of faces. The head: width, jaw, cheeks, length of the lower face, the jaw's corner and the chin.
// The features: eyes (distance apart, size, how open, slant), nose (size, width, bridge, tip), mouth (width,
// fullness, bow), brows (height, arch, weight) and cheekbones.
export const FACE_SHAPES = [
  { name: 'oval', w: 1, jaw: 0.97, cheek: 1, long: 1, corner: -0.1, chin: 0.85,
    apart: 0.0322, eye: 1.02, open: 1, tilt: 0.08, nose: 1, noseW: 1, hump: 0, tip: 0, mouth: 1, lip: 1.04, bow: 1, brow: 0, arch: 0.0004, weight: 1, bone: 1 },
  { name: 'round', w: 1.07, jaw: 1.05, cheek: 1.07, long: 0.86, corner: -0.45, chin: 0.45,
    apart: 0.0345, eye: 1.05, open: 1.14, tilt: 0.04, nose: 0.82, noseW: 1.12, hump: -0.001, tip: 0.0032, mouth: 0.93, lip: 1.2, bow: 1.3, brow: 0.0022, arch: 0.0016, weight: 0.85, bone: 0.5 },
  { name: 'square', w: 1.015, jaw: 1.015, cheek: 0.98, long: 0.97, corner: 0.65, chin: 1.2,
    apart: 0.0334, eye: 0.95, open: 0.8, tilt: 0.02, nose: 1.06, noseW: 1.2, hump: 0.0008, tip: 0, mouth: 1.14, lip: 0.84, bow: 0.5, brow: -0.0026, arch: -0.0012, weight: 1.35, bone: 0.9 },
  { name: 'long', w: 0.91, jaw: 0.96, cheek: 0.93, long: 1.13, corner: 0.2, chin: 1.1,
    apart: 0.0297, eye: 0.94, open: 0.94, tilt: 0.05, nose: 1.24, noseW: 0.83, hump: 0.0036, tip: -0.0032, mouth: 0.92, lip: 0.9, bow: 0.8, brow: 0.001, arch: 0, weight: 1, bone: 1.1 },
  { name: 'heart', w: 1.03, jaw: 0.8, cheek: 1.07, long: 0.95, corner: -0.35, chin: 0.75,
    apart: 0.033, eye: 1.04, open: 1.02, tilt: 0.17, nose: 0.88, noseW: 0.86, hump: -0.0006, tip: 0.0022, mouth: 0.92, lip: 1.22, bow: 1.5, brow: 0.0008, arch: 0.0022, weight: 0.82, bone: 1.1 },
  { name: 'diamond', w: 0.95, jaw: 0.86, cheek: 1.14, long: 1.04, corner: 0.15, chin: 1,
    apart: 0.0312, eye: 0.98, open: 0.84, tilt: 0.16, nose: 0.96, noseW: 1.3, hump: -0.0026, tip: 0.001, mouth: 1.19, lip: 1.34, bow: 0.9, brow: -0.001, arch: 0.001, weight: 1.05, bone: 1.45 },
];

const GREYS = ['#8f8b85', '#b6b2ab', '#6f6b66'];

export function headSpec({ nickname = '', role = 'player', look = null, skin = '#e8b892', hairColor = '#2e1d13', chosenHair = null, hairStyle = 'pompadour', accessory = 'aviators', shades = false, isPolice = false, isSwat = false, seed = `${role}:${nickname}` }) {
  const roll = (salt, n) => (hashString(`${seed}/${salt}`) >>> 7) % n;
  const pick = (salt, list) => list[roll(salt, list.length)];
  const female = !!look?.female;
  const player = role === 'player' && !look;
  const old = !player && !isSwat && (look ? look.build === 'older' || look.hair === '#8a8580' : roll('age', 6) === 0);
  const mid = !old && !player && roll('mid', 3) === 0;

  let style = HAIR_STYLES.includes(hairStyle) ? hairStyle : 'pompadour';
  if (look) {
    if (female) {
      style = old ? pick('hair', ['bun', 'bob', 'shoulder', 'pixie']) : pick('hair', ['long', 'long-wave', 'shoulder', 'bob', 'ponytail', 'bun', 'curly', 'pixie', 'long', 'afro']);
    } else if (old) {
      style = pick('hair', ['receding', 'receding', 'crew', 'side-part', 'bald', 'slickback']);
    } else {
      const like = { buzz: ['buzz', 'crew', 'undercut'], slickback: ['slickback', 'side-part'], afro: ['afro', 'curly'], pompadour: ['pompadour', 'side-part', 'undercut'], bald: ['bald', 'buzz'] };
      style = pick('hair', like[style] || [style]);
    }
  } else if (role === 'citizen') {
    style = pick('hair', ['crew', 'buzz', 'undercut']); // gang members: flat enough for their headband to show
  } else if (!player && style === 'pompadour') {
    style = pick('hair', ['pompadour', 'side-part', 'crew', 'slickback', 'undercut', 'curly', 'buzz']);
  }

  const facial = female
    ? 'none'
    : player
    ? pick('facial', ['none', 'stubble'])
    : pick('facial', ['none', 'none', 'none', 'stubble', 'stubble', 'moustache', 'handlebar', 'beard', 'goatee']);

  // A passer-by wears the hat that goes with the clothes; a player, the one bought in the shop
  const worn = look ? look.hat : accessory === 'fedora' ? 'fedora' : accessory === 'neon-visor' ? 'visor' : null;
  const hatKind = isSwat ? 'swat' : isPolice ? 'police' : worn && worn !== 'none' ? worn : null;
  const heavy = look?.build === 'heavy';

  return {
    female,
    old,
    mid,
    young: !old && look?.build === 'teen',
    skin,
    hairColor: chosenHair || (old ? pick('grey', GREYS) : hairColor),
    hairStyle: style,
    facial,
    hat: hatKind,
    eyewear: shades ? 'shades' : !player && !isSwat && roll('glasses', old ? 2 : 14) === 0 ? 'reading' : null,
    shape: heavy ? 1 + roll('shape', 2) : roll('shape', FACE_SHAPES.length), // round or square
    freckles: !old && roll('freckles', 7) === 0,
    lipColor: female ? pick('lips', ['#b9485c', '#c96a62', '#a8404e', '#d07a70']) : '#a4564c',
    shadow: female ? pick('eyes', ['#8a5a6e', '#6a6f9a', '#9a6a4c', '#7a5a50']) : null,
    iris: pick('iris', ['#4a2a14', '#3b2314', '#6a4220', ...(col(skin).getHSL({}).l < 0.4 ? [] : ['#2f6288', '#4f7240', '#6c7a82'])]),
    smile: pick('smile', [0.001, 0.003, 0.0048]),
    mouthWidth: 0.0228 + roll('mouth', 4) * 0.0015,
    lipFull: 0.82 + roll('full', 4) * 0.14,
    noseSize: (0.76 + roll('nose', 5) * 0.125) * (female ? 0.72 : 1) * (old ? 1.08 : 1),
    noseWidth: (0.82 + roll('nosew', 5) * 0.125) * (female ? 0.87 : 1),
    noseBridge: pick('bridge', [-0.0022, 0, 0, 0.0032]) * (female ? 0.6 : 1),
    noseUp: pick('tip', [-0.0025, 0, 0.0028]),
    eyeSize: 0.92 + roll('eye', 4) * 0.055,
    eyeTilt: pick('tilt', [0.02, 0.08, 0.14]),
    browWeight: 0.8 + roll('brow', 4) * 0.15,
    browLift: (roll('lift', 3) - 1) * 0.0018,
    browArch: (female ? 0.0026 : 0.0008) + roll('arch', 3) * 0.001,
    cheekBone: 0.7 + roll('bone', 4) * 0.22,
    lean: heavy ? 0 : roll('lean', 4) * 0.24,
    earSize: 0.86 + roll('ear', 3) * 0.06 + (old ? 0.09 : 0),
  };
}

// --- Canvas detail ------------------------------------------------------------------------------

const textures = new Map();

// Pores, stubble, freckles, the wrinkles of age and the strands of hair: all that is too fine for vertices
function faceTexture(female, old, mid, stubble, freckles) {
  if (typeof document === 'undefined') return null;
  const key = `${female}${old}${mid}${stubble}${freckles}`;
  if (textures.has(key)) return textures.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.scale(2, 2);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 256, 256);

  const px = (x, y) => {
    const [w, , , e] = skull(y);
    const a = sign(x) * asin(min(1, abs(x) / w) ** (1 / e));
    return [faceU(a) * 256, (1 - faceV(y)) * 256];
  };
  const stroke = (points, alpha, width = 0.8) => {
    ctx.strokeStyle = `rgba(105,50,38,${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](...px(x, y)));
    ctx.stroke();
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(120,60,40,0.045)' : 'rgba(255,255,255,0.5)';
    ctx.fillRect(rnd() * 192, rnd() * 256, 1, 1);
  }
  if (stubble) {
    for (let i = 0; i < 2600; i++) {
      const x = (rnd() - 0.5) * 0.14;
      const y = -0.04 - rnd() * 0.07 + max(0, abs(x) - 0.032) * 0.9;
      if (abs(x) < 0.026 && y > -0.07 && y < -0.052) continue;
      if (y > -0.012) continue;
      ctx.fillStyle = `rgba(46,42,52,${0.06 + 0.16 * clamp01((-y - 0.04) / 0.025 + (abs(x) > 0.04 ? 0.2 : 0))})`;
      ctx.fillRect(...px(x, y), 0.7, 0.7);
    }
  }
  if (old || mid) {
    const k = old ? 1 : 0.45;
    for (const [y, a] of [[0.05, 0.13], [0.061, 0.17]]) stroke([[-0.038, y - 0.002], [-0.014, y + 0.001], [0, y], [0.018, y + 0.0014], [0.038, y - 0.003]], a * k);
    for (const s of [-1, 1]) {
      for (const dy of [-0.005, 0.001, 0.007]) stroke([[s * 0.049, 0.012 + dy * 0.3], [s * 0.06, 0.012 + dy]], 0.24 * k, 0.6);
      stroke([[s * 0.017, -0.031], [s * 0.028, -0.048], [s * 0.031, -0.066]], 0.2 * k, 1);
      stroke([[s * 0.019, -0.001], [s * 0.031, -0.005], [s * 0.044, -0.001]], 0.15 * k);
    }
    if (!female) stroke([[-0.004, 0.03], [-0.006, 0.042]], 0.15 * k);
  }
  if (freckles) {
    ctx.fillStyle = 'rgba(150,76,36,0.36)';
    for (let i = 0; i < 70; i++) {
      const x = (rnd() - 0.5) * 0.11;
      ctx.fillRect(...px(x, -0.008 - rnd() * 0.022 + abs(x) * 0.1), 0.9, 0.9);
    }
  }

  // Hair strands: thin lines of different brightness, and a soft wider lock here and there
  for (let x = 192; x < 256; x += 0.5) {
    const v = Math.round(231 + rnd() * 17 + 7 * sin(x * 0.55));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 0.5, 192);
  }
  // Hair ends (v = 0.3 on the cap, the fall and the tail) break up into points; the material cuts them out
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillRect(192, 179, 64, 13);
  for (let x = 192; x < 256; ) {
    const w = 1.2 + rnd() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, 180);
    ctx.lineTo(x + w * (0.2 + 0.6 * rnd()), 176 - rnd() * rnd() * 16);
    ctx.lineTo(x + w, 180);
    ctx.fill();
    x += w * 0.9;
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#fff';
  ctx.fillRect(192, 192, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textures.set(key, tex);
  return tex;
}

// --- Colour -------------------------------------------------------------------------------------

// The vertex colour of the skin: warm and cool zones, shade in the creases, and the painted features
function painter(spec, f, hairColor, beard) {
  const skin = col(spec.skin);
  const parsed = new Map(); // reading the hex for every vertex was a third of the time a head takes
  const to = (c, hex, k) => c.lerp(parsed.get(hex) || parsed.set(hex, col(hex)).get(hex), clamp01(k));
  const dark = skin.getHSL({}).l < 0.2; // blush and shaving shadow read differently on deep skin
  const made = spec.female && !spec.old;
  const deep = skin.getHSL({}).l < 0.36;
  const lip = skin.clone().lerp(col(spec.lipColor).multiplyScalar(deep ? 0.6 : 1), made ? (deep ? 0.6 : 0.82) : deep ? 0.35 : 0.5);
  const brow = hairColor.clone().lerp(skin, spec.old ? 0.2 : 0.06).multiplyScalar(0.72);
  const h = HAIR[spec.hairStyle];
  const c = {
    skin,
    lip,
    ear: to(skin.clone(), '#b8463c', 0.16),
    earDeep: to(skin.clone(), '#8a2e28', 0.3).multiplyScalar(0.72),
    white: col(deep ? '#b3a6a0' : '#d3cac4'), // bright whites stare out of a dark face
    lash: col('#140d0c'),
    water: to(skin.clone(), '#c4625a', 0.35).multiplyScalar(0.86),
    iris: col(spec.iris),
  };
  const plain = skin.clone();
  const light = skin.getHSL({}).l > 0.5; // pale skin washes out under the sun without a little warmth
  if (light) to(skin, '#e0906e', 0.1);
  const paint = (band, row, g) => {
    const { x, y } = g;
    const s = abs(x);
    const out = skin.clone();
    const front = cos(g.a) > 0.2;
    if (front) {
      to(out, '#d8544c', (dark ? 0.12 : f.female ? 0.22 : 0.13) * gauss((s - 0.045) / 0.018, (y + 0.022) / 0.016)); // cheeks
      to(out, '#c4483c', 0.09 * gauss(x / 0.011, (y + 0.027) / 0.008) + 0.06 * gauss((s - 0.011) / 0.005, (y + 0.031) / 0.006)); // nose
      to(out, '#ffd9a0', 0.07 * gauss(x / 0.035, (y - 0.058) / 0.02)); // forehead
      to(out, '#7a4a6a', (spec.old ? 0.2 : 0.11) * gauss((s - f.ex + 0.003) / 0.012, (y - 0.0005) / 0.0045)); // under the eyes
      if (!spec.female) to(out, '#59606e', (dark ? 0.08 : spec.facial === 'none' ? 0.07 : 0.2) * ease((-0.03 - y + max(0, s - 0.035) * 1.2) / 0.025));
      let ao = 1;
      ao -= 0.09 * gauss(x / 0.012, (y + 0.0405) / 0.0034); // under the nose
      ao -= 0.035 * gauss((s - 0.0165) / 0.007, (y - 0.0165) / 0.007); // inner corner of the socket
      ao -= 0.08 * gauss((s - f.ex - 0.002) / 0.016, (y - 0.0245) / 0.0045); // under the brow
      ao -= 0.16 * gauss(x / 0.015, (y + 0.0775) / 0.0042); // under the lip
      ao -= 0.07 * gauss((s - f.mw) / 0.004, (y - seam(f.mw, f)) / 0.004); // mouth corners
      ao -= 0.1 * gauss((s - 0.0175) / 0.0035, (y + 0.03) / 0.0075); // fold of the nose wing
      ao -= 0.04 * f.lean * gauss((s - 0.047) / 0.015, (y + 0.052) / 0.017);
      out.multiplyScalar(ao);
      if (row === 'nostril' || row === 'noseBase') to(out, '#3a120c', (row === 'nostril' ? 0.34 : 0.08) * gauss((s - 0.0066 * f.noseW) / 0.0034));
    }
    // Shade under the jaw
    if (row === 'neck') out.copy(plain).multiplyScalar(0.9);
    if (row === 'throat') out.lerp(plain, 0.55).multiplyScalar(0.93 - 0.04 * max(0, cos(g.a)));
    if (row === 'jaw') out.lerp(plain, 0.25).multiplyScalar(0.985);

    if (front && s < f.mw * 0.985) {
      if (band === 'lipLow>lipLowMid' || band === 'lipLowMid>mouthLow') {
        if (row !== 'lipLow') out.copy(lip).multiplyScalar(row === 'lipLowMid' ? 1.1 : 0.92);
        else out.lerp(lip, 0.55);
      }
      if (band === 'mouthHigh>lipUpMid' || band === 'lipUpMid>lipUp') out.copy(lip).multiplyScalar(row === 'lipUp' ? 0.86 : 0.76);
      if (band === 'mouthLow>mouthHigh') out.copy(lip).multiplyScalar(0.2);
    }
    if (front && s <= f.ex + f.hw + 0.0005) {
      const inEye = s >= f.ex - f.hw - 0.0005;
      if (band === 'eyeTop>lash' && inEye) out.copy(c.lash).lerp(brow, spec.female ? 0 : 0.35);
      if (inEye && (band === 'lash>lid' || band === 'lid>crease')) {
        if (spec.shadow && made) to(out, spec.shadow, row === 'crease' ? 0.08 : 0.34);
        out.multiplyScalar(row === 'crease' ? 0.8 : 0.95);
      }
      if (band === 'under>eyeLow' && inEye) out.multiplyScalar(row === 'eyeLow' ? (spec.female ? 0.55 : 0.66) : 1);
    }
    if (band === 'browLow>browHigh' && front && browAt(x, f).inside) {
      const fade = s < 0.012 || s > 0.052 ? 0.55 : 0.94;
      out.lerp(brow, fade * (row === 'browHigh' ? 0.86 : 1));
    }

    if (h?.th !== undefined && !h.paint && g.under === undefined && spec.hat !== 'swat') {
      const k = ease((y - edge(h, g.a) + 0.011) / 0.012);
      if (k > 0) out.lerp(hairColor, k * (0.28 + 0.05 * scatter(x * 977 + y * 613)));
    }
    // Cropped and shaved heads: the hair is painted on the skin
    if (h?.paint) {
      // a fade, not an edge: the few big quads behind the ear would draw any edge as stairs
      const k = ease((y - hairline(h, g.a) + 0.016) / 0.038);
      if (k > 0 && g.under === undefined) out.lerp(hairColor.clone().multiplyScalar(0.85 + 0.3 * scatter(x * 977 + y * 613 + g.a * 71)), h.paint * k);
    }
    if (g.fur) out.lerp(hairColor.clone().lerp(skin, 0.1).multiplyScalar((hairColor.getHSL({}).l > 0.2 ? 0.68 : 0.95) * (0.84 + 0.36 * scatter(x * 1931 + y * 877)) * (row === 'throat' ? 0.7 : 1)), clamp01(g.fur * 1.05));
    if (beard && !g.fur) {
      const near = beard(x * 0.9, y - 0.006);
      if (near > 0.02) out.lerp(hairColor, 0.22 * clamp01(near * 2));
    }
    return out;
  };
  return { c, paint };
}

// Where a full beard or a goatee grows, 0..1
function beardOf(kind, f) {
  if (kind !== 'beard' && kind !== 'goatee') return null;
  return (x, y) => {
    const s = abs(x);
    const [topY] = along([[0, -0.0745], [0.014, -0.072], [0.024, -0.064], [0.036, -0.055], [0.056, -0.036], [0.066, -0.002], [0.072, 0.022], [0.085, 0.028]], s); // up to meet the sideburn
    let k = ease((topY + 0.012 - y) / 0.03);
    k = max(k, 0.8 * ease((s - f.mw * 0.85) / 0.005) * ease((f.mw * 1.75 - s) / 0.012) * ease((y + 0.078) / 0.01) * ease((-0.044 - y) / 0.008));
    if (kind === 'goatee') k *= ease((0.031 - hypot(s, max(0, -0.092 - y) * 1.6) - max(0, y + 0.082) * 0.5) / 0.012);
    return k * (kind === 'goatee' ? 0.85 : 1);
  };
}

// --- Assembly -----------------------------------------------------------------------------------

class HeadMaterial extends THREE.MeshStandardMaterial {
  customProgramCacheKey() {
    return 'head';
  }

  onBeforeCompile(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', NIGHT_FILL);
  }
}

// Never evicted: the street's cast, the crews and a few players are a small, fixed number of heads
const geometries = new Map();
let shared = null;

function sharedMaterials() {
  return (shared ||= {
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.55, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
}

function headGeometries(spec) {
  const key = JSON.stringify(spec);
  if (geometries.has(key)) return geometries.get(key);
  const f = faceOf(spec);
  const hairColor = col(spec.hairColor);
  const beard = beardOf(spec.facial, f);
  const { c, paint } = painter(spec, f, hairColor, beard);

  const head = new Shape();
  const glass = new Shape();
  const glow = new Shape();

  // Skin that a hat or a thick head of hair covers for good is not built
  const under = HAT_LINE[spec.hat];
  const h = HAIR[spec.hairStyle];
  const covering = h && !h.paint && spec.hat !== 'swat' ? h : null;
  // (beside the face long hair hangs clear of the skin, so there the skin stays)
  const beside = (a) => covering?.fall !== undefined && abs(a) > 0.9 && abs(a) < 1.8;
  const covered = (a, y) => (under !== undefined && spec.hat !== 'swat' && y > under + 0.026) || (covering && !beside(a) && y > edge(covering, a) + 0.015);

  face(head, f, paint, covered, beard);
  eyes(head, f, c);
  if (h?.fall === undefined || spec.hat === 'swat') ears(head, f, spec, c);
  if (['moustache', 'handlebar', 'beard', 'goatee'].includes(spec.facial)) moustache(head, f, spec.facial, hairColor);
  if (spec.hat !== 'swat') hair(head, f, spec.hairStyle, hairColor, c.skin, under);
  if (spec.hat) hat(head, glow, spec.hat, spec, f);
  if (spec.eyewear === 'shades') eyewear(glass, 'shades', f, spec.frame);
  else if (spec.eyewear) eyewear(head, 'reading', f, col('#3a2a22'));

  // The face shape stretches everything together, so features stay seated
  const shape = FACE_SHAPES[spec.shape];
  const warp = (p, i) => {
    const y = p[i + 1];
    let w = shape.w * (1 + (shape.jaw - 1) * (spec.female ? 0.35 : 1) * gauss((y + 0.072) / 0.036) + 0.025 * gauss((y + 0.072) / 0.03) + (shape.cheek - 1) * gauss((y + 0.012) / 0.03));
    w *= spec.female ? 1.005 - 0.085 * gauss((y + 0.082) / 0.042) : 1.005 + 0.025 * gauss((y + 0.092) / 0.028);
    p[i] *= w;
    const long = y < -0.02 ? shape.long * (spec.female ? 0.83 : 0.89) : 1;
    // A shade larger than life: small heads on grown bodies read as toy figures
    p[i] *= SIZE;
    p[i + 1] = -0.056 + (-0.02 + (y + 0.02) * long + 0.035) * SIZE; // set low on the shoulders, or the neck is a stalk
    p[i + 2] *= SIZE;
    return [w, long];
  };

  const built = (s) => (s.pos.length ? s.geometry(warp) : null);
  const out = { head: built(head), glass: built(glass), glow: built(glow) };
  geometries.set(key, out);
  return out;
}

const GAZE = [0, 0, 1, 0, -1, 0, 0.6, -0.4];
const FAR_HATS = { hardhat: '#ffc61a', chef: '#f6f4ee', sunhat: '#e3c585' };

// Builds the head of a rig into rig.headGroup
export function buildHead(rig, options) {
  const spec = headSpec({ nickname: rig.nickname, role: rig.role, ...options });
  const colors = options.hatColors || {};
  spec.hatColors = { crown: col(colors.crown || '#cbb78a'), band: col(colors.band || '#4a4030'), accent: col(colors.accent || '#ff2a85') };
  spec.frame = col(options.frame || '#d9dee6');
  const geo = headGeometries(spec);
  const mats = sharedMaterials();
  const skinMat = new HeadMaterial({
    vertexColors: true,
    side: THREE.DoubleSide, // hair and hats are thin sheets: without it the sky shows under them
    map: faceTexture(spec.female, spec.old, spec.mid, spec.facial === 'stubble', spec.freckles),
    alphaTest: 0.5,
    roughness: 0.62,
    metalness: 0,
  });
  rig.disposables.push(skinMat);
  rig._flashMaterials?.push(skinMat);

  const add = (geometry, material) => {
    if (!geometry) return null;
    const mesh = new THREE.Mesh(geometry, material);
    rig.headGroup.add(mesh);
    return mesh;
  };
  const head = add(geo.head, skinMat);
  add(geo.glass, mats.glass);
  add(geo.glow, mats.glow);
  const phase = (hashString(rig.nickname || '') % 997) / 97;
  const period = 3 + (phase % 2.4);
  // Blinking and glancing about, driven by the draw itself so nothing else has to call it
  head.onBeforeRender = () => {
    const t = performance.now() / 1000 + phase;
    head.morphTargetInfluences[0] = t % period < 0.13 || rig.bodyPivot.rotation.x < -1 ? 1 : 0;
    head.morphTargetInfluences[1] = GAZE[Math.floor(t / 1.6) % GAZE.length];
  };

  const bald = spec.hairStyle === 'bald' && !spec.hat;
  // the colour of a hat worth drawing on the far copy, if there is one
  const hat = spec.hat === 'cap' ? spec.hatColors.accent : FAR_HATS[spec.hat] ? col(FAR_HATS[spec.hat]) : null;
  return { spec, hat, hair: col(bald ? spec.skin : spec.hairColor), longHair: HAIR[spec.hairStyle]?.fall !== undefined };
}
