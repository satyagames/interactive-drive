/**
 * The 2019-style shading model's GLSL, in one place (doc 16 V1).
 *
 * Every matcap material gets these through `materials.js` `patchMaterial()`;
 * the ground, the background dome and the shadow quads reuse the floor and
 * shadow pieces. The uniforms are shared objects (`uniforms.js`), so one
 * settings change moves the whole world.
 *
 * TSL port list (doc 15 F6 -- move these as a set, nothing else depends on them):
 *   SCREEN_FLOOR      -> fn(screenUV): bilinear mix of uFloorTL/TR/BR/BL
 *   REVEAL_VERTEX     -> positionWorld.y -= (1 - progress(positionWorld.xz)) * amplitude
 *   REVEAL_DISCARD    -> Discard(uReveal < 1 && positionWorld.y < floor)
 *   BOUNCE            -> mix(colour, uBounceColor, heightFalloff * facing * strength)
 *   SHADOW_TINT       -> AO bake multiplier mix(uShadowColor, 1, ao), faded by uShadowAlpha
 *   SCREEN_FOG        -> fog factor mixes toward SCREEN_FLOOR instead of a flat colour
 *   shadow quads      -> multiply blend: dst * mix(1, uShadowColor, alpha)
 *   HOVER             -> mix(colour, 1, amount * insideBox(positionWorld, uHoverBox, uHoverSize))
 */

/** Uniform declarations shared by vertex and fragment stages. */
export const SHADING_PARS = /* glsl */ `
  uniform vec3 uFloorTL;
  uniform vec3 uFloorTR;
  uniform vec3 uFloorBR;
  uniform vec3 uFloorBL;
  uniform vec2 uResolution;
  uniform vec3 uShadowColor;
  uniform float uShadowAlpha;
  uniform vec3 uBounceColor;
  uniform float uBounceStrength;
  uniform float uBounceDistance;
  uniform float uBouncePower;
  uniform float uBounceAngleStrength;
  uniform float uBounceAngleOffset;
  uniform float uReveal;
  uniform vec2 uRevealOrigin;
  uniform float uRevealRadius;
  uniform float uRevealWidth;
  uniform float uRevealAmplitude;
  uniform float uRevealFloor;
  uniform vec4 uHoverBox;
  uniform vec4 uHoverSize;
  varying vec3 vShWorld;
  varying vec3 vShNormal;
`

/** The floor and background colour for this pixel: four corners, screen space. */
export const SCREEN_FLOOR = /* glsl */ `
  vec3 shFloorColor() {
    vec2 uv = clamp( gl_FragCoord.xy / max( uResolution, vec2( 1.0 ) ), 0.0, 1.0 );
    vec3 top = mix( uFloorTL, uFloorTR, uv.x );
    vec3 bottom = mix( uFloorBL, uFloorBR, uv.x );
    return mix( bottom, top, uv.y );
  }
`

/**
 * Replaces three's `project_vertex`: world position (instancing included),
 * the reveal's downward offset, then view and clip space. Also writes the
 * world-space normal for the bounce.
 */
export const REVEAL_VERTEX = /* glsl */ `
  vec4 shWorld = vec4( transformed, 1.0 );
  #ifdef USE_BATCHING
    shWorld = batchingMatrix * shWorld;
  #endif
  #ifdef USE_INSTANCING
    shWorld = instanceMatrix * shWorld;
  #endif
  shWorld = modelMatrix * shWorld;
  #ifndef SHADING_NO_REVEAL
    float shFront = uReveal * ( uRevealRadius + uRevealWidth );
    float shProgress = clamp( ( shFront - distance( shWorld.xz, uRevealOrigin ) ) / uRevealWidth, 0.0, 1.0 );
    shWorld.y -= ( 1.0 - shProgress ) * uRevealAmplitude;
  #endif
  vShWorld = shWorld.xyz;
  vShNormal = inverseTransformDirection( transformedNormal, viewMatrix );
  vec4 mvPosition = viewMatrix * shWorld;
  gl_Position = projectionMatrix * mvPosition;
`

/** Rising geometry is hidden until it clears the floor. */
export const REVEAL_DISCARD = /* glsl */ `
  #ifndef SHADING_NO_REVEAL
    if ( uReveal < 1.0 && vShWorld.y < uRevealFloor ) discard;
  #endif
`

/** Warm light bounced off the floor onto low, down- and side-facing surfaces. */
export const BOUNCE = /* glsl */ `
  float shBounce( vec3 worldPosition, vec3 worldNormal ) {
    float height = pow( 1.0 - clamp( worldPosition.y / max( uBounceDistance, 1e-3 ), 0.0, 1.0 ), uBouncePower );
    float facing = clamp( -worldNormal.y * uBounceAngleStrength + uBounceAngleOffset, 0.0, 1.0 );
    return height * facing * uBounceStrength;
  }
`

/**
 * The hovered object (doc 16 V7, `world/pointer.js`): surfaces inside its box (yawed about Y, soft 0.15 m edge)
 * are lifted toward white by the amount. Mixing toward 1 keeps matcap output <= 1, under the bloom threshold.
 */
export const HOVER = /* glsl */ `
  float shHover( vec3 p ) {
    if ( uHoverSize.w <= 0.0 ) return 0.0;
    vec3 d = p - uHoverBox.xyz;
    float c = cos( uHoverBox.w );
    float s = sin( uHoverBox.w );
    vec3 l = abs( vec3( c * d.x - s * d.z, d.y, s * d.x + c * d.z ) ) - uHoverSize.xyz;
    return uHoverSize.w * ( 1.0 - smoothstep( 0.0, 0.15, max( max( l.x, l.y ), l.z ) ) );
  }
`

/** The AO bake as a warm multiplier: full occlusion multiplies by uShadowColor, never grey. */
export const SHADOW_TINT = /* glsl */ `
  vec3 shShadowTint( float ao, float intensity ) {
    return mix( vec3( 1.0 ), mix( uShadowColor, vec3( 1.0 ), ao ), intensity * uShadowAlpha );
  }
`

/** Replaces three's `fog_fragment` (linear `THREE.Fog`): fade toward the floor, not a flat colour. */
export const SCREEN_FOG = /* glsl */ `
  #ifdef USE_FOG
    float shFog = smoothstep( fogNear, fogFar, vFogDepth );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, shFloorColor(), shFog );
  #endif
`
