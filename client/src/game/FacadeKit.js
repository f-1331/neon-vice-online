// What makes the ordinary houses read as built and lived in from a few metres off: plaster and grime in the shader
// that already draws them, painted shade under everything that juts out, and a few cheap flourishes
import * as THREE from 'three';

const NEAR = { near: true };
const mixed = new Map();
// A paint darkened (f below 1) and, if asked, faded a share t towards another
export function tone(hex, f = 1, other = hex, t = 0) {
  const key = `${hex} ${f} ${other} ${t}`;
  if (!mixed.has(key)) mixed.set(key, `#${new THREE.Color(hex).lerp(new THREE.Color(other), t).multiplyScalar(f).getHexString()}`);
  return mixed.get(key);
}

// Soft shade hanging below height y: darkest at the top, gone into the paint at the bottom (two triangles)
export function under(k, side, u, y, w, h, { f = 0.6, out = 0.035, color = k.wall } = {}) {
  // house walls darken towards the ground; the strip has to do the same or its foot shows
  const low = 0.84 + 0.16 * Math.min(1, Math.max(0, (y - h) / k.H));
  k.pane(side, u, y - h / 2, w, h, tone(color, f * low), out, { near: true, shade: 1 / f });
}

export const roundAll = (k, y, h, f) => {
  for (let side = 0; side < 4; side++) under(k, side, 0, y, side % 2 ? k.D : k.W, h, { f });
};

// The deeper second colour of a house: ground floors, plinth tiles, crests
const ACCENTS = ['#d9765c', '#4f9c9a', '#d8a23f', '#8f7cbc', '#cc6a86', '#5d8fc4', '#6f9e6a'];
export const accent = (k) => ACCENTS[Math.floor(k.roll(31) * ACCENTS.length)];

// The stuccoed ground floor in its own colour, with a moulding over it
export function groundFloor(k, top, color) {
  k.low = { top, color };
  for (let side = 0; side < 4; side++) {
    const len = side % 2 ? k.D : k.W;
    k.pane(side, 0, (0.6 + top) / 2, len + 0.04, top - 0.6, color, 0.02);
    k.ledge(side, 0, top, len + 0.2, 0.14, 0.18, '#f4eee2', side ? NEAR : {});
    under(k, side, 0, top - 0.07, len, 0.3, { color });
  }
}

// Joints cut into the ground floor's stucco; windows and doors stand in front of them
export function courses(k, top) {
  const color = tone(k.low.top ? k.low.color : k.wall, 0.8);
  for (let side = 0; side < 4; side++) {
    for (let y = 1.05; y < top - 0.35; y += 0.44) k.pane(side, 0, y, side % 2 ? k.D : k.W, 0.035, color, 0.028, NEAR);
  }
}

// Ribbed sheet cladding: a shaded groove with a lit edge beside it
export function ribs(k, side, len) {
  const dark = tone(k.wall, 0.8);
  const light = tone(k.wall, 1.1);
  for (let u = -len / 2 + 0.6; u < len / 2 - 0.3; u += 0.95) {
    k.pane(side, u, k.H / 2, 0.09, k.H - 0.1, dark, 0.02, NEAR);
    k.pane(side, u + 0.08, k.H / 2, 0.06, k.H - 0.1, light, 0.022, NEAR);
  }
}

// A stepped art deco crown over the front parapet, with a sun or a lozenge in it
export function crest(k, y, color) {
  const w = k.W * 0.46;
  const paint = accent(k);
  k.put('slab', 0, 0, y + 0.35, -0.05, w, 0.7, 0.32, color);
  k.put('slab', 0, 0, y + 0.9, -0.05, w * 0.55, 0.42, 0.32, color);
  k.pane(0, 0, y + 0.62, w - 0.2, 0.09, paint, 0.14);
  k.pane(0, 0, y + 1.02, w * 0.55 - 0.2, 0.09, paint, 0.14);
  if (k.roll(32) < 0.5) {
    for (const [i, a] of [-1.2, -0.6, 0, 0.6, 1.2].entries()) k.pane(0, Math.sin(a) * 0.55, y + 0.12 + Math.cos(a) * 0.3, 0.09, i % 2 ? 0.3 : 0.42, paint, 0.14, { rz: -a, near: true });
  } else k.pane(0, 0, y + 0.3, 0.34, 0.34, paint, 0.14, { rz: Math.PI / 4, near: true });
}

// The curved Mediterranean gable: a disc half hidden behind the parapet
export function roundGable(k, y, color) {
  k.put('disc', 0, 0, y, 0.11, 2.8, 1, 2.3, color, { rx: Math.PI / 2 });
  k.put('disc', 0, 0, y + 0.45, 0.14, 0.62, 1, 0.62, accent(k), { rx: Math.PI / 2, near: true });
}

// Old paint adverts for things that never existed: [big word, small word, ground, ink]
export const ADVERTS = [
  ['PIPPIX', 'ICE COLD', '#c8463a', '#fbf3e0'],
  ['FOAMELLE', 'SOAP FLAKES', '#3f8f94', '#fbf3e0'],
  ['LUNA', 'BATTERIES', '#35507e', '#f6d65c'],
  ['ZUBBO', 'ORANGE POP', '#e08a2e', '#fff6e4'],
  ['GULL', 'CAMERA FILM', '#f0d25a', '#8a2f2f'],
  ['MAREA', 'SUN LOTION', '#c7597a', '#fff1d6'],
  ['KITE', 'TAPE DECKS', '#40404f', '#8ff0e6'],
];

export function advert(k, side, y, w, h) {
  const [big, small, ground, ink] = ADVERTS[Math.floor(k.roll(33) * ADVERTS.length)];
  // years of sun have taken the paint part of the way back to the wall
  const back = tone(ground, 1, k.wall, 0.28);
  const pale = tone(ink, 1, k.wall, 0.2);
  k.pane(side, 0, y, w, h, back, 0.045);
  for (const e of [-1, 1]) k.pane(side, 0, y + e * (h / 2 - 0.16), w - 0.24, 0.07, pale, 0.06, NEAR);
  k.sign(side, 0, y + h * 0.13, 0.075, big, Math.min(1.5, h * 0.34), pale, { max: w * 0.82 });
  k.sign(side, 0, y - h * 0.24, 0.075, small, Math.min(0.6, h * 0.15), pale, { max: w * 0.7 });
}

// What hangs by the corner of a side wall, clear of its windows: a vent, a junction box and the cables between
export function services(k, side, v) {
  const len = (side % 2 ? k.D : k.W) - 1.3;
  const e = v < 0.5 ? -1 : 1;
  const u = (e * len) / 2;
  const top = k.H - 0.6;
  k.pane(side, u, (top + 2.2) / 2, 0.05, top - 2.2, '#4a4d52', 0.06, NEAR);
  k.pane(side, u - e * 0.02, 2.1, 0.34, 0.44, '#b9bfc2', 0.1, NEAR);
  k.pane(side, u - e * len * 0.16, top - 0.02, len * 0.32, 0.05, '#4a4d52', 0.065, { near: true, rz: 0.05 });
  const at = u - e * 0.5;
  k.pane(side, at, 0.95, 0.6, 0.42, '#8d969b', 0.06, NEAR);
  for (const d of [-0.12, 0, 0.12]) k.pane(side, at, 0.95 + d, 0.48, 0.05, '#4a4d52', 0.08, NEAR);
}

// A shop window as a room: shade under its top, a transom, two hanging lamps and tiles under the sill
export function shopWindow(k, u, w, top, glass) {
  under(k, 0, u, top, w, 0.55, { f: 0.45, out: 0.2, color: glass });
  k.pane(0, u, top - 0.5, w, 0.06, '#efe9dc', 0.3, NEAR);
  for (const e of [-0.22, 0.22]) {
    k.pane(0, u + e * w, top - 0.12, 0.03, 0.24, '#33373d', 0.29, NEAR);
    k.pane(0, u + e * w, top - 0.3, 0.24, 0.14, '#ffe4ac', 0.31, { kind: 'glass', lit: 1 });
  }
  const n = Math.max(2, Math.round(w / 0.36));
  const paint = accent(k);
  for (let i = 0; i < n; i++) k.pane(0, u + (i + 0.5 - n / 2) * (w / n), 0.72, w / n - 0.04, 0.24, i % 2 ? paint : '#f4eee2', 0.12, NEAR);
}

// Fine plaster stipple, thin rain runs, grime along the foot of the walls and rows of tiles on the pitched roofs.
// Goes on after lightCityAtNight, whose world position it reads.
export function weatherWalls(material, noise) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uWallNoise = { value: noise };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uWallNoise;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if ( vColor.a > 0.5 ) { // leaves have their own tufts
    float wUp = dot( normal, viewMatrix[ 1 ].xyz );
    float wStand = 1.0 - smoothstep( 0.3, 0.6, abs( wUp ) );
    float wAlong = vStreetAt.x + vStreetAt.z;
    vec2 wAt = mix( vStreetAt.xz, vec2( wAlong, vStreetAt.y ), wStand );
    // only the two finer octaves: the broad ones read as camouflage from near
    vec4 wFine = texture2D( uWallNoise, wAt / 1.3 );
    float wRun = texture2D( uWallNoise, vec2( wAlong / 2.3, vStreetAt.y / 17.0 ) ).g;
    float wClose = 1.0 - smoothstep( 12.0, 38.0, length( vViewPosition ) ); // grain would shimmer far off
    diffuseColor.rgb *= 1.0 + ( ( wFine.g - 0.5 ) * 0.085 + ( wFine.b - 0.5 ) * 0.13 ) * wClose;
    // trowel marks for whoever stands a few steps off
    diffuseColor.rgb *= 1.0 + ( texture2D( uWallNoise, wAt / 3.1 + 0.4 ).r - 0.5 ) * 0.16 * wStand * ( 1.0 - smoothstep( 6.0, 22.0, length( vViewPosition ) ) );
    diffuseColor.rgb *= 1.0 - 0.07 * wStand * smoothstep( 0.6, 0.85, wRun );
    float wFoot = wStand * ( 1.0 - smoothstep( 0.14, 0.5 + wFine.g * 0.5, vStreetAt.y ) );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.55, 0.49, 0.42 ), wFoot * 0.85 );
    // roof slopes, above the shop awnings: courses of tiles, each course set half a tile over
    float wRoof = step( 0.5, wUp ) * step( wUp, 0.985 ) * step( 3.6, vStreetAt.y ) * wClose;
    float wRow = vStreetAt.y * 7.0;
    float wCol = fract( wAlong * 2.6 + 0.5 * floor( wRow ) );
    diffuseColor.rgb *= 1.0 - wRoof * ( 0.3 * step( fract( wRow ), 0.22 ) + 0.2 * step( wCol, 0.12 ) );
  }`);
  };
  material.customProgramCacheKey = () => `${key}+walls`;
}

// Every window is a room: the wall behind the pane is worked out from the line of sight, so it slides as one walks past.
// Dark panes by the pavement are shops (clothes, food, shelves or record sleeves), the rest have furniture. Goes on after lightCityAtNight.
export function roomsBehindGlass(material) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    vec3 rOut = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
    vec3 rRay = vStreetAt - cameraPosition;
    float rDist = length( rRay );
    rRay /= rDist;
    vec2 rSide = vec2( -rOut.z, rOut.x );
    float rStand = step( abs( rOut.y ), 0.5 );
    float rNear = rStand * ( 1.0 - smoothstep( 20.0, 50.0, rDist ) ); // shelves would shimmer far off
    if ( rNear > 0.0 ) {
      vec3 rBack = vStreetAt + rRay * ( 0.7 / max( -dot( rRay, rOut ), 0.3 ) );
      float rX = dot( rBack.xz, rSide );
      vec3 rRoom = vec3( 1.0 );
      vec4 rGoods = vec4( 0.0 ); // what has a colour of its own, whatever the tint of the pane
      if ( rBack.y < 3.3 && dot( vColor.rgb, vec3( 0.333 ) ) < 0.27 ) {
        // CityHouses tells the trade by the pane's tint (SHOP_GLASS): clothes, food, shelves, sleeves
        float rTrade = vColor.r > 0.14 ? 3.0 : vColor.g > vColor.b ? 2.0 : vColor.g < 0.165 ? 1.0 : 0.0;
        // one paint to a shop: every pane on one face of one building lies on the same plane
        float rShop = fract( sin( floor( dot( vStreetAt.xz, rOut.xz ) * 0.25 + 0.37 ) * 91.7 + rOut.x * 3.1 + rOut.z * 7.7 + rTrade * 2.3 ) * 43758.5453 );
        float rCol = rX / ( rTrade < 1.0 ? 0.24 : rTrade < 2.0 ? 0.85 : rTrade < 3.0 ? 0.36 : 0.62 );
        float rPick = fract( sin( floor( rCol ) * 12.9898 + rShop * 40.0 ) * 43758.5453 );
        float rRowPick = fract( rPick * 17.0 + floor( rBack.y / 0.62 ) * 0.377 );
        float rMid = abs( fract( rCol ) - 0.5 );
        vec3 rInk = 0.34 + 0.28 * cos( 6.283 * ( rRowPick * 3.7 + vec3( 0.0, 0.33, 0.67 ) ) );
        rGoods = vec4( 0.5 + 0.22 * cos( 6.283 * ( rShop * 7.0 + vec3( 0.0, 0.33, 0.67 ) ) ), 0.72 ); // the back wall
        if ( rTrade < 1.0 ) { // clothes on a rail, hat boxes over it
          if ( abs( rBack.y - 1.98 ) < 0.025 ) rGoods = vec4( 0.05, 0.05, 0.07, 0.9 );
          else if ( rBack.y < 1.95 && rBack.y > 1.4 - rPick * 0.6 && rMid < 0.42 && rPick > 0.22 ) rGoods = vec4( rInk, 0.9 );
          else if ( rBack.y > 2.32 && rBack.y < 2.52 && rPick > 0.6 ) rGoods = vec4( rInk * 1.4, 0.85 );
        } else if ( rTrade < 2.0 ) { // a tiled counter under menu boards
          if ( rBack.y < 1.42 ) rGoods.rgb = mod( floor( rX / 0.2 ) + floor( rBack.y / 0.2 ), 2.0 ) < 1.0 ? vec3( 0.75, 0.72, 0.65 ) : rGoods.rgb * 0.55;
          else if ( rBack.y < 1.54 ) rGoods = vec4( 0.5, 0.25, 0.1, 0.95 );
          else if ( abs( rBack.y - 2.22 ) < 0.26 && rMid < 0.36 && rPick > 0.35 )
            rGoods = vec4( rMid < 0.27 && fract( rBack.y * 8.0 ) < 0.3 && rBack.y < 2.38 ? vec3( 0.8, 0.75, 0.6 ) : rGoods.rgb * 0.2, 0.95 );
        } else if ( rTrade < 3.0 ) { // shelves, not every place on them taken
          float rUp = fract( ( rBack.y - 0.55 ) / 0.62 );
          if ( rUp < 0.09 ) rGoods = vec4( 0.7, 0.55, 0.36, 0.9 );
          else if ( rUp < 0.32 + rPick * 0.45 && rMid < 0.2 + rRowPick * 0.2 && rRowPick > 0.42 && rBack.y < 2.4 ) rGoods = vec4( rInk, 0.85 );
        } else if ( abs( rBack.y - 1.86 ) < 0.62 ) { // record sleeves and posters hung in two rows
          vec2 rAt = vec2( fract( rCol ), fract( ( rBack.y - 1.24 ) / 0.62 ) ) - 0.5;
          if ( max( abs( rAt.x ), abs( rAt.y ) ) < 0.4 && rRowPick > 0.25 )
            rGoods = vec4( dot( rAt, rAt ) < 0.06 ? rInk * 0.3 + 0.4 * step( dot( rAt, rAt ), 0.008 ) : rInk * 1.3, 0.9 );
        }
        // the ceiling in shade and the floor darker still
        rGoods.rgb *= ( 1.0 - 0.38 * smoothstep( 2.4, 3.1, rBack.y ) ) * ( rBack.y < 0.72 ? 0.55 : 1.0 );
      } else {
        float rLevel = ( rBack.y - 0.2 ) / 3.2;
        float rUp = fract( rLevel );
        float rCol = rX / 0.85;
        float rPick = fract( sin( floor( rCol ) * 12.9898 + floor( rLevel ) * 78.233 ) * 43758.5453 );
        float rMid = abs( fract( rCol ) - 0.5 );
        rRoom *= 1.0 - 0.34 * smoothstep( 0.6, 0.74, rUp ); // the ceiling in shade
        if ( rUp < 0.28 + rPick * 0.22 && rMid < 0.2 + rPick * 0.22 ) rRoom *= vec3( 0.55, 0.47, 0.5 ); // furniture
        else if ( rPick > 0.66 && rUp > 0.46 && rUp < 0.62 && rMid < 0.18 ) rRoom *= vec3( 1.4, 1.1, 0.8 ); // a picture
        else if ( rMid > 0.47 ) rRoom *= 0.8; // where one room ends
      }
      diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb * rRoom, rGoods.rgb, rGoods.a ), rNear );
      totalEmissiveRadiance *= mix( vec3( 1.0 ), mix( min( rRoom, vec3( 1.5 ) ), rGoods.rgb * 2.2, rGoods.a ), rNear * 0.75 );
    }
    // the sky lies across the pane in two slanting gleams
    float rG = fract( ( dot( vStreetAt.xz, rSide ) + vStreetAt.y * 0.8 ) / 2.9 );
    float rGleam = smoothstep( 0.0, 0.03, rG ) * ( 1.0 - smoothstep( 0.15, 0.18, rG ) ) + 0.7 * smoothstep( 0.23, 0.24, rG ) * ( 1.0 - smoothstep( 0.28, 0.29, rG ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.6, 0.78, 0.95 ), rGleam * 0.2 * rStand * ( 1.0 - smoothstep( 35.0, 80.0, rDist ) ) );
  }`);
  };
  material.customProgramCacheKey = () => `${key}+rooms`;
}
