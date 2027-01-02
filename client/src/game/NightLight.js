import * as THREE from 'three';

// What the dark does, all inside shaders and meshes that are drawn anyway: no lamps of its own, no extra passes

// 0 by day, 1 at midnight. A typed array is handed to every program by reference, so one write reaches them all
export const NIGHT = new Float32Array(1);
for (const name of ['standard', 'physical', 'lambert', 'phong']) THREE.ShaderLib[name].uniforms.uCityNight = { value: NIGHT };
THREE.ShaderChunk.common += '\nuniform float uCityNight[ 1 ];';
// Moonlit edges: upright surfaces turning away from the eye catch a cool rim, so people and cars stay easy to see.
// Not the ground (it would shine when seen along), and only near enough to matter
THREE.ShaderChunk.opaque_fragment = `
#if ( defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG ) ) && ! defined( CITY_PERSON )
  // by moonlight colour drains to violet and pale paint sinks into shade, so lit windows and signs carry the picture
  float moon = smoothstep( 0.32, 1.0, uCityNight[ 0 ] ); // nothing at sunset: the gold stays gold
  vec3 moonLit = max( outgoingLight - totalEmissiveRadiance, 0.0 );
  outgoingLight = totalEmissiveRadiance + mix( moonLit, dot( moonLit, vec3( 0.2126, 0.7152, 0.0722 ) ) * vec3( 1.05, 0.8, 1.6 ), 0.55 * moon )
    * ( 1.0 - 0.42 * moon * dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) );
  float moonRim = 1.0 - saturate( dot( normal, geometryViewDir ) );
  outgoingLight += ( vec3( 0.11, 0.21, 0.55 ) * ( moonRim * moonRim * moonRim ) * ( 1.0 - smoothstep( 0.5, 0.85, dot( normal, viewMatrix[ 1 ].xyz ) ) )
    + vec3( 0.006, 0.011, 0.03 ) ) // and the blackest paint still reads as deep blue
    * uCityNight[ 0 ] * ( 1.0 - smoothstep( 35.0, 90.0, length( vViewPosition ) ) );
#endif
${THREE.ShaderChunk.opaque_fragment}`;

// Where a building's surface is in the world, for the light of the street and the colour of its rooms
function patch(material, key, head, anchor, code) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStreetAt;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n  vStreetAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vStreetAt;\n${head}`)
      .replace(anchor, `${anchor}\n${code}`);
  };
  material.customProgramCacheKey = () => key;
}

export function lightCityAtNight({ solid, glass }) {
  // Shop windows and signs spill onto the foot of the walls: mostly amber, with stretches of pink and cyan
  patch(solid, 'city-solid-night', '', '#include <emissivemap_fragment>', `  if ( uCityNight[ 0 ] > 0.0 ) {
    float low = 1.0 - smoothstep( 0.4, 6.5, vStreetAt.y );
    float wall = 1.0 - smoothstep( 0.3, 0.7, abs( dot( normal, viewMatrix[ 1 ].xyz ) ) );
    float run = sin( vStreetAt.x * 0.19 + vStreetAt.z * 0.11 ) * sin( vStreetAt.z * 0.17 - vStreetAt.x * 0.07 );
    vec3 spill = mix( mix( vec3( 1.0, 0.48, 0.16 ), vec3( 0.85, 0.16, 0.42 ), smoothstep( 0.25, 0.55, run ) ), vec3( 0.06, 0.6, 1.0 ), smoothstep( 0.3, 0.6, -run ) );
    totalEmissiveRadiance += diffuseColor.rgb * spill * ( low * low * low * wall * 0.8 * uCityNight[ 0 ] * uCityNight[ 0 ] );
    // at dusk and dawn the walls sink with the sky instead of standing as pale as at noon; deep night has its own shade
    float dusk = smoothstep( 0.08, 0.5, uCityNight[ 0 ] ) * ( 1.0 - smoothstep( 0.7, 1.0, uCityNight[ 0 ] ) );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.56, 0.47, 0.66 ), dusk * wall );
  }`);
  // Rooms differ: each block of the street has its own mix of warm lamps, deep amber, blue screens and pink
  patch(glass, 'city-glass-night', '', '#include <emissivemap_fragment>', `  {
    float room = fract( sin( dot( floor( vStreetAt.xz / 11.0 ) + floor( vColor.a * 23.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    totalEmissiveRadiance *= room < 0.14 ? vec3( 0.5, 1.0, 2.2 ) : room < 0.22 ? vec3( 1.1, 0.5, 1.5 ) : room < 0.5 ? vec3( 1.05, 0.75, 0.5 ) : vec3( 1.0 );
    // a lit room is not one flat card: brighter by the lamp, dimmer behind furniture and blinds
    totalEmissiveRadiance *= 0.82 + 0.3 * sin( vStreetAt.y * 2.7 + sin( ( vStreetAt.x + vStreetAt.z ) * 1.9 ) * 1.6 ) * sin( ( vStreetAt.x - vStreetAt.z ) * 0.83 + 1.0 );
  }`);
}

// How strongly the dark-only lights (lamp pools, search beams) show: not at all until dusk is well on
export const darkness = (night) => THREE.MathUtils.smoothstep(night, 0.35, 0.85);

// Every pool of light on the ground in one mesh, and a halo round every lamp head in one set of points.
// spots: { x, z, y (lamp head, or none), r, color, sx, sz (the pool thrown off to one side of the head) }
export function buildLightPools(spots) {
  let map = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d', { willReadFrequently: true });
    const fade = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    for (const [at, a] of [[0, 1], [0.4, 0.66], [0.74, 0.22], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${a})`);
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
  }
  const glowing = { map, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false };
  const pools = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), // two triangles each: the picture is already round
    new THREE.MeshBasicMaterial({ ...glowing, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    spots.length
  );
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const heads = [];
  const headColors = [];
  spots.forEach((p, i) => {
    dummy.position.set(p.x + (p.sx || 0), 0.16, p.z + (p.sz || 0)); // just over the pavement slabs
    dummy.scale.setScalar(p.r);
    dummy.updateMatrix();
    pools.setMatrixAt(i, dummy.matrix);
    pools.setColorAt(i, color.set(p.color));
    if (p.y) {
      heads.push(p.x, p.y, p.z);
      headColors.push(color.r, color.g, color.b);
    }
  });
  const points = new THREE.BufferGeometry();
  points.setAttribute('position', new THREE.Float32BufferAttribute(heads, 3));
  points.setAttribute('color', new THREE.Float32BufferAttribute(headColors, 3));
  const halos = new THREE.Points(points, new THREE.PointsMaterial({ ...glowing, size: 3.2, vertexColors: true }));
  pools.computeBoundingSphere();

  const setNight = (night) => {
    const d = darkness(night);
    pools.visible = halos.visible = d > 0.01;
    pools.material.opacity = 0.62 * d;
    halos.material.opacity = 0.8 * d;
  };
  setNight(0);
  return { pools, halos, setNight, textures: map ? [map] : [] };
}
