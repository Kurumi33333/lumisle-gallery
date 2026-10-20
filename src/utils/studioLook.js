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
  intensity: 0.4,
  // Turns the HDRI's brightest softbox towards the key side of the book.
  rotationY: 0.9,
})

export const STUDIO_LIGHTING = Object.freeze({
  exposure: 0.9,

  // Warm low sun from the upper left, the only strong, shadow-casting light.
  keyLightIntensity: 3.5,
  keyLightColor: '#ffeedd',

  // Cool, faint fill: just enough to keep the shadow side from clipping to
  // black, and to give a warm/cool split across the leather.
  fillLightIntensity: 0.2,
  fillLightColor: '#a9c1e6',
  fillLightPos: [1.6, 0.9, -0.3],

  // Back rim separates the book silhouette from the dark desk.
  rimLightIntensity: 1.0,
  rimLightColor: '#dbe6f4',
  rimLightPos: [-0.45, 1.4, -1.15],

  // Ambient floor is deliberately low: the HDRI supplies soft light.
  ambientIntensity: 0.07,
  skyColor: '#d6d0c8',
  groundColor: '#1d1612',

  deskColor: '#c4a88f',
  deskRoughness: 0.9,

  shadowOpacity: 0.85,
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
  radius: 3.0,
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
  opacity: 0.78,
})

// A radial pool of light on the oak: a transparent black overlay whose
// opacity grows with distance from the book.
export const STUDIO_DESK_POOL = Object.freeze({
  size: 3.6,
  // Opacity of the overlay at the centre (lit) and at the edge (dark).
  innerOpacity: 0,
  outerOpacity: 0.6,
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
  bloomIntensity: 0.34,
  bloomThreshold: 0.95,
  bloomSmoothing: 0.2,
  bloomRadius: 0.7,
  vignetteOffset: 0.28,
  vignetteDarkness: 0.5,
  grainOpacity: 0.022,
  // Grade: a touch more contrast, slightly less orange.
  brightness: -0.01,
  contrast: 0.1,
  saturation: -0.06,
})

// Atmosphere layered over the studio look: light shafts along the key ray,
// dust in the beam and a flickering candle. Cheap shaders, no extra passes.
export const STUDIO_ATMOSPHERE = Object.freeze({
  beamTarget: [0.0, 0.04, 0.12],
  beamLength: 3.6,
  beamColor: '#ffd9a0',
  shafts: Object.freeze([
    { offset: [-0.62, 0.0, -0.02], width: 0.2, strength: 0.8 },
    { offset: [-0.4, 0.0, 0.05], width: 0.3, strength: 1.0 },
    { offset: [-0.17, 0.0, -0.04], width: 0.16, strength: 0.9 },
    { offset: [0.02, 0.0, 0.06], width: 0.26, strength: 0.8 },
    { offset: [0.26, 0.0, -0.03], width: 0.18, strength: 0.65 },
    { offset: [0.5, 0.0, 0.04], width: 0.28, strength: 0.5 },
  ]),
  motes: Object.freeze({
    count: 140,
    spread: [1.6, 0, 1.4],
    centre: [0.0, 0, 0.1],
    size: 5.5,
    opacity: 0.85,
  }),
  candle: Object.freeze({ color: '#ffa94d', intensity: 0.9, distance: 0.55 }),
})
