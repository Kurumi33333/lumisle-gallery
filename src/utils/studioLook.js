/**
 * Studio look — the default lighting/atmosphere of the album.
 *
 * Replaces the earlier stack of opt-in passes (p1 / p2 / relic / mood) with one
 * coherent setup built on four ideas:
 *
 *  1. ONE real environment (the bundled studio HDRI) drives reflections and a
 *     soft base light, instead of hand-baked softboxes plus four fill lamps.
 *  2. ONE warm shadow-casting key; everything else is a subtle accent.
 *  3. Grounding: sharp contact shadow + ambient occlusion in the crevices.
 *  4. A gradient pool of light on the desk so the book is the brightest
 *     thing in frame, then bloom / vignette / grain for a photographic finish.
 *
 * The explicit experiment URLs still win, so any earlier pass can be A/B'd:
 *   ?studioLook=0   previous lighting (p1)   ?look=atelier|relic
 *   ?lightPass=p2                            ?moodPass=cinematic
 */
const EXPERIMENT_LOOKS = ['atelier', 'relic']

export function studioLookEnabled(search = '') {
  const params = new URLSearchParams(search)
  if (params.get('studioLook') === '0') return false
  if (EXPERIMENT_LOOKS.includes(params.get('look'))) return false
  // index.html injects look=hero&lightPass=p1 as the default geometry/finish
  // stack; those two are what this look replaces, so they do not disable it.
  if (params.get('lightPass') === 'p2' || params.get('moodPass')) return false
  if (params.get('lighting') === 'classic') return false
  return true
}

export const STUDIO_ENVIRONMENT = Object.freeze({
  file: '/textures/hdri/ferndale_studio_08_2k.hdr',
  // Reflections only; the dominant light stays the shadow-casting key.
  intensity: 0.55,
  // Turns the HDRI's brightest softbox towards the key side of the book.
  rotationY: 0.9,
})

export const STUDIO_LIGHTING = Object.freeze({
  exposure: 0.9,

  // Warm low sun from the upper left, the only strong, shadow-casting light.
  keyLightIntensity: 3.0,
  keyLightColor: '#ffeedd',

  // Cool, faint fill: just enough to keep the shadow side from clipping to
  // black, and to give a warm/cool split across the leather.
  fillLightIntensity: 0.3,
  fillLightColor: '#a9c1e6',
  fillLightPos: [1.6, 0.9, -0.3],

  // Back rim separates the book silhouette from the dark desk.
  rimLightIntensity: 1.1,
  rimLightColor: '#dbe6f4',
  rimLightPos: [-0.45, 1.4, -1.15],

  // Ambient floor is deliberately low: the HDRI supplies soft light.
  ambientIntensity: 0.12,
  skyColor: '#d6d0c8',
  groundColor: '#1d1612',

  deskColor: '#c4a88f',
  deskRoughness: 0.9,

  shadowOpacity: 0.8,
  shadowBlur: 2.2,
})

export const STUDIO_KEY_POSITION_MM = Object.freeze({
  posX: -1150,
  posY: 1350,
  posZ: 820,
})

// Directional shadow frustum hugging the book (tighter = crisper map texels).
export const STUDIO_SHADOW = Object.freeze({
  mapSize: 2048,
  halfExtent: 0.85,
  radius: 4.0,
  bias: -0.00008,
  normalBias: 0.0015,
})

// Contact shadow right under the book: small, dark, tight.
export const STUDIO_CONTACT = Object.freeze({
  // 512 px over ~1 m is ~2 mm per texel: soft enough that the blurred edge of
  // the layered page cut doesn't read as a ragged dark band under the book.
  resolution: 512,
  scale: 1.05,
  blur: 3.6,
  far: 0.28,
  opacity: 0.6,
})

// A radial pool of light on the oak: a transparent black overlay whose
// opacity grows with distance from the book.
export const STUDIO_DESK_POOL = Object.freeze({
  size: 3.6,
  // Opacity of the overlay at the centre (lit) and at the edge (dark).
  innerOpacity: 0,
  outerOpacity: 0.46,
  // Fraction of the radius that stays fully lit before the falloff begins.
  innerRadius: 0.1,
  centre: [0.012, 0.0006, 0.1],
})

export const STUDIO_POSTFX = Object.freeze({
  ao: Object.freeze({
    aoRadius: 0.055,
    distanceFalloff: 0.9,
    intensity: 2.2,
    quality: 'high',
  }),
  bloomIntensity: 0.28,
  bloomThreshold: 0.95,
  bloomSmoothing: 0.2,
  bloomRadius: 0.7,
  vignetteOffset: 0.28,
  vignetteDarkness: 0.42,
  grainOpacity: 0.022,
  // Grade: a touch more contrast, slightly less orange.
  brightness: -0.01,
  contrast: 0.1,
  saturation: -0.06,
})
