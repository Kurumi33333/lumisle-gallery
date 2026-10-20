import React from 'react'
import { EffectComposer, Bloom, Vignette, Noise, DepthOfField, N8AO, SMAA, BrightnessContrast, HueSaturation } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { MOOD_POSTFX } from '../utils/cinematicMood.js'
import { STUDIO_POSTFX } from '../utils/studioLook.js'

/**
 * Cinematic atmosphere chain.
 *
 * Order matters: bloom must read the pre-vignette frame so highlights still
 * spill into the corners, grain goes last so it sits on the finished image,
 * and DoF precedes colour shaping so the defocused desk blooms softly.
 *
 * Mounted as the LAST child of the scene so it owns the final render pass.
 * multisampling is required: once a composer is attached the WebGL canvas
 * antialias flag stops applying, and the gold tooling edges alias badly.
 */
/**
 * Default studio chain: ambient occlusion first (so bloom and grain sit on the
 * finished, grounded image), then bloom, vignette and grain.
 */
// N8AO is opt-in (?ao=1): at full resolution it costs ~5 ms/frame and leaves
// white/red speckle along depth edges (under the book, beside the camera).
const AO_ENABLED = typeof location !== 'undefined' && new URLSearchParams(location.search).get('ao') === '1'
function StudioPostFX() {
  const ao = STUDIO_POSTFX.ao
  return (
    <EffectComposer disableNormalPass multisampling={0}>
      {AO_ENABLED && <N8AO
        aoRadius={ao.aoRadius}
        distanceFalloff={ao.distanceFalloff}
        intensity={ao.intensity}
        quality={ao.quality}
      />}
      <Bloom
        intensity={STUDIO_POSTFX.bloomIntensity}
        luminanceThreshold={STUDIO_POSTFX.bloomThreshold}
        luminanceSmoothing={STUDIO_POSTFX.bloomSmoothing}
        radius={STUDIO_POSTFX.bloomRadius}
        mipmapBlur
      />
      <BrightnessContrast brightness={STUDIO_POSTFX.brightness} contrast={STUDIO_POSTFX.contrast} />
      <HueSaturation hue={0} saturation={STUDIO_POSTFX.saturation} />
      <Vignette offset={STUDIO_POSTFX.vignetteOffset} darkness={STUDIO_POSTFX.vignetteDarkness} />
      <Noise opacity={STUDIO_POSTFX.grainOpacity} premultiply blendFunction={BlendFunction.SOFT_LIGHT} />
      <SMAA />
    </EffectComposer>
  )
}

export function CinematicPostFX({ dof = false, bloomOnly = false, studio = false }) {
  if (studio) return <StudioPostFX />
  const bloom = (
    <Bloom
      intensity={MOOD_POSTFX.bloomIntensity}
      luminanceThreshold={MOOD_POSTFX.bloomThreshold}
      luminanceSmoothing={MOOD_POSTFX.bloomSmoothing}
      radius={MOOD_POSTFX.bloomRadius}
      mipmapBlur
    />
  )
  const shaping = [
    <Vignette
      key="vignette"
      offset={MOOD_POSTFX.vignetteOffset}
      darkness={MOOD_POSTFX.vignetteDarkness}
    />,
    <Noise
      key="grain"
      opacity={MOOD_POSTFX.grainOpacity}
      premultiply
      blendFunction={BlendFunction.SOFT_LIGHT}
    />,
  ]

  if (bloomOnly) {
    // Magic-only mode: just the bloom so emissive runes/light-leaks glow,
    // without reshaping contrast or adding grain.
    return (
      <EffectComposer disableNormalPass multisampling={4}>
        {bloom}
      </EffectComposer>
    )
  }

  if (dof) {
    return (
      <EffectComposer disableNormalPass multisampling={4}>
        {bloom}
        <DepthOfField
          target={MOOD_POSTFX.dofTarget}
          focalLength={MOOD_POSTFX.dofFocalLength}
          bokehScale={MOOD_POSTFX.dofBokehScale}
        />
        {shaping}
      </EffectComposer>
    )
  }

  return (
    <EffectComposer disableNormalPass multisampling={4}>
      {bloom}
      {shaping}
    </EffectComposer>
  )
}
