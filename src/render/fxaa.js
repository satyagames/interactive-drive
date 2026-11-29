import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'

/**
 * three's FXAA, compiled without the ANGLE D3D11 warnings F1/V0 logged on the
 * medium and low tiers:
 *
 *   X3595 "gradient instruction used in a loop with varying iteration" --
 *         the edge search samples with `texture()` inside a data-dependent
 *         loop, so the implicit-LOD derivatives are undefined. A full-screen
 *         post target has no mips: sampling at LOD 0 explicitly is the same
 *         image and needs no derivatives.
 *   X4000 "potentially uninitialized variable (ApplyFXAA)" -- the early
 *         `return` inside the skip branch; one exit point fixes it.
 *
 * The algorithm is unchanged; the shader source is patched at load, so a
 * three upgrade that changes it fails loudly here (`assertPatched`).
 */
function patchFragment(source) {
  let out = source.replace(
    'return texture( tex2D, uv );',
    'return textureLod( tex2D, uv, 0.0 );',
  )
  out = out.replace(
    /if \( ShouldSkipPixel\( luminance \) \) \{\s*return Sample\( tex2D, uv \);\s*\}/,
    'vec2 fxaaUv = uv;\n\t\t\tif ( !ShouldSkipPixel( luminance ) ) {',
  )
  out = out.replace(
    /if \(edge\.isHorizontal\) \{\s*uv\.y \+= edge\.pixelStep \* finalBlend;\s*\} else \{\s*uv\.x \+= edge\.pixelStep \* finalBlend;\s*\}\s*return Sample\( tex2D, uv \);/,
    'if ( edge.isHorizontal ) fxaaUv.y += edge.pixelStep * finalBlend;\n\t\t\telse fxaaUv.x += edge.pixelStep * finalBlend;\n\t\t\t}\n\t\t\treturn Sample( tex2D, fxaaUv );',
  )
  assertPatched(out)
  return out
}

function assertPatched(out) {
  if (!out.includes('textureLod( tex2D, uv, 0.0 )') || !out.includes('return Sample( tex2D, fxaaUv );')) {
    throw new Error('fxaa.js: three FXAAShader changed; update the patch')
  }
}

const PatchedFXAAShader = {
  ...FXAAShader,
  name: 'PatchedFXAAShader',
  fragmentShader: patchFragment(FXAAShader.fragmentShader),
}

export class FXAAPass extends ShaderPass {
  constructor() {
    super(PatchedFXAAShader)
  }

  setSize(width, height) {
    this.material.uniforms.resolution.value.set(1 / width, 1 / height)
  }
}
