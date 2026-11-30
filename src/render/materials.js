import * as THREE from 'three'

import { rendering, settings } from '../config.js'
import { BOUNCE, HOVER, REVEAL_DISCARD, REVEAL_VERTEX, SCREEN_FLOOR, SCREEN_FOG, SHADING_PARS, SHADOW_TINT, shadingUniforms } from './shading/index.js'

/**
 * The prototype's shading model, in one place.
 *
 * Every surface uses `MeshMatcapMaterial`: shading is looked up from a pre-lit
 * sphere texture by view-space normal, so the scene needs no real-time lights
 * at all. That is the whole reason this reads as "lit" while costing roughly
 * what unlit geometry costs -- see `tools/generate-matcaps.mjs` for how the
 * matcaps themselves are made.
 *
 * Static geometry additionally multiplies in an ambient-occlusion bake from
 * Blender. The bake rides in the material's `map` slot, sampled on UV channel
 * 1 so channel 0 stays free for real art later (`blender/bake_ao.py`
 * guarantees that layout). Since V1 (doc 16) it is not a grey multiply: the
 * occlusion multiplies toward the one shared warm shadow colour
 * (`settings.shading.shadowColor`) and fades in with the reveal.
 *
 * The shader patch also carries the 2019-style shading model
 * (`src/render/shading/`): the warm floor bounce on low surfaces, the reveal
 * that raises the world out of the floor, and fog toward the screen-space
 * floor. It keeps AO strength live-tunable and adds restrained Fresnel rims
 * plus time, speed, and trigger-response accents without replacing the
 * matcap look.
 */

/** Shared across every baked material so one GUI slider moves all of them. */
const aoIntensity = { value: settings.render.bakedAo }
const shaderEffects = {
  time: { value: 0 },
  speed: { value: 0 },
  interaction: { value: 0 },
}

/** Called once a frame; keeps the shader uniform in step with `settings`. */
export function syncRenderSettings() {
  aoIntensity.value = settings.render.bakedAo
}

/** Updates the shared clock and gameplay signals used by animated materials. */
export function syncShaderEffects({ time, speed, interaction }) {
  shaderEffects.time.value = time
  shaderEffects.speed.value = speed
  shaderEffects.interaction.value = interaction
}

export async function loadRenderAssets() {
  const loader = new THREE.TextureLoader()

  const matcapNames = new Set([
    rendering.defaultMatcap,
    rendering.wheelMatcap,
    rendering.hubMatcap,
    ...rendering.matcapRules.map((rule) => rule.matcap),
    // Blender-authored arena materials name their matcap directly (mc_*).
    ...rendering.matcaps,
  ])
  const bakeFiles = new Set(rendering.bakeRules.map((rule) => rule.file))

  const [matcapList, bakeList] = await Promise.all([
    Promise.all(
      [...matcapNames].map(async (name) => {
        const texture = await loader.loadAsync(`${rendering.matcapPath}${name}.png`)
        // The matcap is authored colour, so it decodes from sRGB like any
        // other image. Mipmaps stay on: a matcap covers few pixels once the
        // object is small on screen, and aliasing on the specular is ugly.
        texture.colorSpace = THREE.SRGBColorSpace
        return [name, texture]
      }),
    ),
    Promise.all([...bakeFiles].map(async (file) => [file, await loadBakeTexture(loader, file)])),
  ])

  return {
    matcaps: new Map(matcapList),
    bakes: new Map(bakeList),
    /** (matcap, bake) pair -> material, so meshes that share both share one. */
    cache: new Map(),
  }
}

async function loadBakeTexture(loader, file) {
  const texture = await loader.loadAsync(`${rendering.bakePath}${file}`)
  texture.channel = rendering.bakeChannel
  texture.flipY = false
  // Cycles wrote linear occlusion into an sRGB-encoded image, so decoding
  // it as sRGB is what hands the shader the original linear multiplier.
  texture.colorSpace = THREE.SRGBColorSpace
  // The bake fills the whole 0..1 square; clamping stops the ground's
  // outermost texel row wrapping to the opposite edge.
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  return texture
}

/** Load an AO bake on demand (a district's, as it streams in) into `assets.bakes`. */
export async function loadBake(assets, file) {
  if (!assets.bakes.has(file)) assets.bakes.set(file, await loadBakeTexture(new THREE.TextureLoader(), file))
  return assets.bakes.get(file)
}

/**
 * Replaces the material on every mesh under `root` with its matcap equivalent.
 *
 * Matching is on the object's own name, falling back to its ancestors', so a
 * glTF node that got wrapped in a group on import still resolves.
 */
export function applyMatcapMaterials(root, assets, { bakeFor = null } = {}) {
  // Two meshes can share one glTF material, so collect first and dispose
  // once -- every mesh under `root` is being re-materialled anyway, so
  // nothing can still be using them afterwards.
  const replaced = new Set()

  root.traverse((object) => {
    if (!object.isMesh) return

    const name = resolveName(object)
    // A caller's own bake (a district's atlas) first, then the name rules.
    const bakeFile = bakeFor?.(object) ?? matchRule(rendering.bakeRules, name)?.file ?? null
    // An explicit `mc_<matcap>[__<RRGGBB>]` material name (the arena
    // generators) wins; otherwise the object-name prefix rules decide.
    const named = parseMatcapMaterialName(object.material?.name)
    const matcapName = named?.matcap ?? matchRule(rendering.matcapRules, name)?.matcap ?? rendering.defaultMatcap

    // Since V2 the arena's tints arrive as vertex colours (COLOR_0, written
    // by blender/scripts/export_arena.py), so one material per matcap serves
    // every tint and the per-material merge (world.js) needs fewer draws.
    const vertexColors = Boolean(object.geometry?.attributes.color)

    if (object.material) replaced.add(object.material)
    object.material = getMaterial(assets, matcapName, bakeFile, effectProfile(name), named?.tint ?? null, vertexColors)
  })

  // Skip anything from the shared cache -- calling this twice (world, then
  // vehicle) would otherwise dispose a matcap material still in use.
  const ours = new Set(assets.cache.values())
  for (const material of replaced) {
    if (!ours.has(material)) material.dispose()
  }
}

/**
 * Builds a matcap material directly, for geometry that never came from glTF.
 * `tint` multiplies the matcap like an `mc_<matcap>__<RRGGBB>` material name;
 * the result is shared through the same cache as the arena's materials.
 */
export function createMatcapMaterial(assets, matcapName, tint = null) {
  return getMaterial(assets, matcapName, null, effectProfile(matcapName), tint)
}

/**
 * `mc_ivory__86BC25` -> { matcap: 'ivory', tint: '#86BC25' }; `mc_stone` -> { matcap: 'stone' }.
 * Unknown matcap names fall back to the default so a typo can't blank a mesh.
 */
export function parseMatcapMaterialName(name) {
  const match = /^mc_([a-z0-9-]+)(?:__([0-9A-Fa-f]{6}))?/.exec(name ?? '')
  if (!match) return null
  const matcap = rendering.matcaps.includes(match[1]) ? match[1] : rendering.defaultMatcap
  return { matcap, tint: match[2] ? `#${match[2].toUpperCase()}` : null }
}

function getMaterial(assets, matcapName, bakeFile, profile = effectProfile(matcapName), tint = null, vertexColors = false) {
  const key = `${matcapName}|${bakeFile ?? ''}|${profile.name}|${tint ?? ''}${vertexColors ? '|vc' : ''}`
  const cached = assets.cache.get(key)
  if (cached) return cached

  const material = new THREE.MeshMatcapMaterial({
    matcap: assets.matcaps.get(matcapName) ?? null,
    map: bakeFile ? assets.bakes.get(bakeFile) ?? null : null,
    // A tint multiplies the matcap (authored sRGB, like every hex here).
    color: tint ?? 0xffffff,
    vertexColors,
    fog: true,
  })
  material.name = `matcap:${key}`
  patchMaterial(material, profile)

  assets.cache.set(key, material)
  return material
}

function patchMaterial(material, profile) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shadingUniforms)
    shader.uniforms.uAoIntensity = aoIntensity
    shader.uniforms.uTime = shaderEffects.time
    shader.uniforms.uSpeed = shaderEffects.speed
    shader.uniforms.uInteraction = shaderEffects.interaction
    shader.uniforms.uFresnelStrength = { value: profile.fresnel }
    shader.uniforms.uFresnelPower = { value: profile.fresnelPower }
    shader.uniforms.uEmissionStrength = { value: profile.emission }
    shader.uniforms.uAccentColor = { value: new THREE.Color(profile.color) }

    // Vertex: world position + normal for the bounce, and the reveal's rise
    // out of the floor (src/render/shading/chunks.js).
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
${SHADING_PARS}`)
      .replace('#include <project_vertex>', REVEAL_VERTEX)

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
${SHADING_PARS}
${SCREEN_FLOOR}
${BOUNCE}
${HOVER}
${SHADOW_TINT}`,
      )
      .replace(
        '#include <map_pars_fragment>',
        `#include <map_pars_fragment>
        uniform float uAoIntensity;
        uniform float uTime;
        uniform float uSpeed;
        uniform float uInteraction;
        uniform float uFresnelStrength;
        uniform float uFresnelPower;
        uniform float uEmissionStrength;
        uniform vec3 uAccentColor;`,
      )
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
${REVEAL_DISCARD}`)
      // The AO bake no longer multiplies the base colour grey: it becomes a
      // warm multiplier (shared shadow colour), applied after the bounce.
      .replace(
        '#include <map_fragment>',
        `
        vec3 shAo = vec3( 1.0 );
        #ifdef USE_MAP
          shAo = shShadowTint( texture2D( map, vMapUv ).g, uAoIntensity );
        #endif
        `,
      )
      // three r154+ renamed output_fragment to opaque_fragment; the old name
      // matched nothing, so until Phase 7 the rims and accents never rendered.
      .replace(
        '#include <opaque_fragment>',
        `
        outgoingLight = mix( outgoingLight, uBounceColor, shBounce( vShWorld, normalize( vShNormal ) ) ) * shAo;
        float fresnel = pow( 1.0 - max( dot( normal, normalize( -vViewPosition ) ), 0.0 ), uFresnelPower );
        float pulse = 0.5 + 0.5 * sin( uTime * 2.2 + dot( vViewPosition, vec3( 0.17, 0.11, 0.07 ) ) );
        float animatedAccent = mix( 0.35, 1.0, pulse ) * ( 0.35 + 0.65 * uInteraction );
        outgoingLight += uAccentColor * fresnel * uFresnelStrength;
        outgoingLight += uAccentColor * animatedAccent * uEmissionStrength * ( 0.25 + 0.75 * uSpeed );
        outgoingLight = mix( outgoingLight, max( outgoingLight, vec3( 1.0 ) ), shHover( vShWorld ) );
        #include <opaque_fragment>
        `,
      )
      .replace('#include <fog_fragment>', SCREEN_FOG)
  }
  material.customProgramCacheKey = () => `matcap-effects:${profile.name}`
}

function effectProfile(name) {
  if (name.startsWith('vehicle_lamp')) {
    return { name: 'lamp', fresnel: 0.12, fresnelPower: 2.2, emission: 1.8, color: 0xffd6a0 }
  }
  if (name.startsWith('exhibit_')) {
    return { name: 'exhibit', fresnel: 0.48, fresnelPower: 2.4, emission: 0.1, color: 0xffb35c }
  }
  if (name.startsWith('vehicle_')) {
    return { name: 'vehicle', fresnel: 0.2, fresnelPower: 2.8, emission: 0.035, color: 0xffa36a }
  }
  return { name: 'default', fresnel: 0.035, fresnelPower: 3.5, emission: 0, color: 0xffffff }
}

function resolveName(object) {
  for (let node = object; node; node = node.parent) {
    if (node.name) return node.name
  }
  return ''
}

function matchRule(rules, name) {
  return rules.find((rule) => name.startsWith(rule.prefix))
}
