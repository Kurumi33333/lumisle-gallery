// Glow intensity shared by intro and the settled state.
// Keeping the endpoint identical prevents the whole book's light from
// jumping when introState switches from 'playing' to 'completed'.
export const START_GLOW = 0.15
export const GLOW_RISE = 0.45
export const GLOW_BURST = 0.5
export const INTRO_RISE_MM = 133.6 - 18

export function introGlowIntensity(posY = 18, burst = 0) {
  const normalized = Math.max(0, Math.min(1, (posY - 18) / INTRO_RISE_MM))
  return START_GLOW + normalized * GLOW_RISE + burst * GLOW_BURST
}

export function settledGlowIntensity(targetPosY = 94) {
  return introGlowIntensity(targetPosY, 0)
}
