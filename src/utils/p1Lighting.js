/**
 * P1 lighting study — antique book in a dark, warm photographic atelier.
 *
 * Deliberately isolated from geometry, flip bones, camera animation, PMREM
 * material calibration and the intro light-factor timeline.
 *
 * Compare the EXACT same build:
 *   ?look=hero                  frozen photographic lighting
 *   ?look=hero&lightPass=p1     warm key / cooler fill / restrained ambient
 *
 * The key is still animated by the original GSAP lightFactorRef. No extra
 * shadow-casting lamps or post-processing render passes are introduced.
 */
export const P1_LIGHT_PASS = 'p1'

export function lightingPassEnabled(search = '') {
  return new URLSearchParams(search).get('lightPass') === P1_LIGHT_PASS
}

export const P1_KEY_POSITION_MM = Object.freeze({
  posX: -1250,
  posY: 1640,
  posZ: 1020,
})

export const P1_LIGHTING_PRESET = Object.freeze({
  // ACES exposure is intentionally lower than the old all-ambient showroom.
  exposure: 1.03,
  keyLightIntensity: 3.45,
  keyLightColor: '#ffdfba',

  // Cooler fill on the opposite side reveals leather form without flattening.
  fillLightIntensity: 0.29,
  fillLightColor: '#bad4ee',
  fillLightPos: [1.55, 1.1, -0.25],

  // Back/top silver-blue edging defines the gold corner and book silhouette.
  rimLightIntensity: 0.90,
  rimLightColor: '#d9eaff',
  rimLightPos: [-0.50, 1.38, -1.10],

  // The sky is not another front-facing key: negative fill is intentional.
  ambientIntensity: 0.22,
  skyColor: '#d9dfdf',
  groundColor: '#45372e',

  // Rich, physically grounded oak; do not substitute or reprocess its maps.
  deskColor: '#b7a495',
  deskRoughness: 0.91,
  shadowOpacity: 0.55,
  shadowBlur: 1.7,
})

export const P1_SHADOW = Object.freeze({
  cameraHalfExtent: 0.70,
  radius: 2.8,
  bias: -0.00010,
  normalBias: 0.001,
})

// This deliberately does not cast shadows. It lightly warms the low gold
// underside/wood bounce without spending a second 1024² shadow-map pass.
export const P1_BOUNCE = Object.freeze({
  position: [0.38, 0.24, -0.27],
  intensity: 0.26,
  color: '#e6ac79',
  distance: 1.4,
  decay: 2,
})
