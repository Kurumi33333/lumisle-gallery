import React from 'react'
import { EffectComposer, Bloom, Vignette, Noise, DepthOfField } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { MOOD_POSTFX } from '../utils/cinematicMood.js'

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
export function CinematicPostFX({ dof = false, bloomOnly = false }) {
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
