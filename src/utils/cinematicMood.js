/**
 * Cinematic mood pass — atmosphere on top of the accepted P1 lighting study.
 *
 * P1 is a correct, clean three-point study, but on its own it reads flat:
 * the frame is evenly lit edge to edge, gold highlights never bloom, and the
 * background props stay as sharp as the hero book. This pass adds what a
 * photographic atelier actually does — contrast shaping, bloom on the metal,
 * a vignette that pulls the eye, and film grain — without touching geometry,
 * textures or the flip rig.
 *
 * Compare the EXACT same build:
 *   (default)                     accepted P1 study, no atmosphere
 *   ?moodPass=cinematic           contrast shaping + bloom + vignette + grain
 *   ?moodPass=cinematic&moodDof=1 additionally defocuses the desk/props
 *
 * Everything here is additive and opt-in. The default look is unchanged.
 */
export const MOOD_PASS = 'cinematic'

export function cinematicMoodEnabled(search = '') {
  return new URLSearchParams(search).get('moodPass') === MOOD_PASS
}

export function cinematicDofEnabled(search = '') {
  return new URLSearchParams(search).get('moodDof') === '1'
}

/**
 * Lighting override layered on top of P1.
 *
 * The single biggest "no atmosphere" cause is a lifted ambient floor: when
 * hemisphere + ambient fill the shadows to ~0.22 there is no black anywhere in
 * the frame, so nothing reads as depth. Drop the floor, push the key, and let
 * the rim carve the silhouette out of the dark.
 */
export const MOOD_LIGHTING = Object.freeze({
  exposure: 1.08,

  keyLightIntensity: 5.15,
  keyLightColor: '#ffd7a3',

  // Starve the shadow side on purpose. Contrast is what reads as "photo".
  fillLightIntensity: 0.16,
  fillLightColor: '#a8c4e6',
  fillLightPos: [1.62, 1.02, -0.30],

  // Stronger separation rim so the book lifts off the desk. Kept warm-neutral:
  // during the intro (key dimmed by lightFactor) a cold rim dominates and
  // tints the leather blue-purple, so the rim must not carry hue alone.
  rimLightIntensity: 1.5,
  rimLightColor: '#d9e6f5',
  rimLightPos: [-0.46, 1.42, -1.15],

  ambientIntensity: 0.15,
  skyColor: '#d8d0c2',
  groundColor: '#171210',

  deskColor: '#a08a76',
  deskRoughness: 0.94,

  // Heavier, tighter contact shadow = the book is actually sitting on wood.
  shadowOpacity: 0.74,
  shadowBlur: 2.35,
})

/** Warm wood/gold bounce filling the low underside. Unshadowed, one pass. */
export const MOOD_BOUNCE = Object.freeze({
  position: [0.40, 0.20, -0.24],
  intensity: 0.48,
  color: '#ff9f5c',
  distance: 1.30,
  decay: 2,
})

/** Cool sculpt kicker grazing the leather grain from behind. */
export const MOOD_KICKER = Object.freeze({
  position: [0.16, 0.62, -0.48],
  intensity: 1.15,
  color: '#bcd7ff',
  distance: 1.05,
  decay: 2,
})

/** Post-processing chain. Kept restrained — this is a book, not a nightclub. */
export const MOOD_POSTFX = Object.freeze({
  // Only the gold tooling and paper specular should spill. Threshold must sit
  // above album paper luminance (~0.8 post-tonemap) or the whole spread glows.
  bloomIntensity: 0.52,
  bloomThreshold: 0.78,
  bloomSmoothing: 0.22,
  bloomRadius: 0.74,

  vignetteOffset: 0.30,
  vignetteDarkness: 0.55,

  grainOpacity: 0.028,

  // Depth of field, only when moodDof=1. Focus is driven by a world-space
  // target (the book), not a normalized distance — normalized focus misfocuses
  // wildly across camera rigs and left the whole book blurred.
  dofTarget: [0.012, 0.094, 0.183],
  dofFocalLength: 0.045,
  dofBokehScale: 1.8,
})

/** Shadow quality bump — 512² maps read as mushy once contrast goes up. */
export const MOOD_SHADOW = Object.freeze({
  mapSize: 1024,
  contactShadowsResolution: 512,
})
