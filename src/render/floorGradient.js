/**
 * The floor's colour: the reference's **screen-space** four-corner gradient
 * (doc 16 V1.3, folio-2019's floor), not a world-space map. The ground and
 * the background dome (`sky.js`) draw the same colour for the same pixel, so
 * the floor never reads as a plane and there is no horizon edge at any zoom.
 *
 * The authored ground mesh keeps its AO bake: a patched clone of its matcap
 * material swaps the matcap colour for the gradient, and the warm-tinted bake
 * (`shading/chunks.js` SHADOW_TINT) still multiplies on top, so contact
 * shadows survive. The ground is excluded from the reveal (it is what things
 * rise out of).
 *
 * Corner colours live in `settings.floor`; `shading/uniforms.js` syncs them.
 * (Until V1 this was a world-space gradient with an extra outer plane, doc 02
 * §2; that plane is gone -- the dome now covers everything past the ground.)
 */
export function createFloorGradient({ ground }) {
  if (ground) ground.material = patchGroundMaterial(ground.material)
  return { update() {} }
}

/**
 * Clone the ground's shared matcap material (other meshes may use the same
 * cached instance) and chain an extra patch after the existing one.
 */
function patchGroundMaterial(source) {
  const material = source.clone()
  const basePatch = source.onBeforeCompile
  material.defines = { ...(material.defines ?? {}), SHADING_NO_REVEAL: '' }
  material.onBeforeCompile = (shader, renderer) => {
    basePatch?.call(material, shader, renderer)
    shader.fragmentShader = shader.fragmentShader
      // shFloorColor() and shAo (the warm-tinted bake) come from the base
      // patch in materials.js; the gradient replaces matcap, bounce and rim.
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight = shFloorColor() * shAo;\n#include <opaque_fragment>',
      )
  }
  material.customProgramCacheKey = () => 'floor-gradient-ground'
  material.name = 'floor-gradient-ground'
  return material
}
