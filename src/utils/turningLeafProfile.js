// This is a tangent-angle profile, not a joint rotation. Differencing adjacent
// samples distributes the bend smoothly over all 32 paper bones.
// The crest vanishes at both resting endpoints, preserving page handoff.
const clamp01 = x => Math.max(0, Math.min(1, x))
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export function turningLeafTangent(u, progress, direction = 1, tease = 0, motionSign = -1, shape = 'swept') {
  const x = clamp01(u)
  const p = clamp01(progress)
  const sign = direction >= 0 ? 1 : -1
  const flight = (p <= 0 || p >= 1 ? 0 : Math.pow(Math.max(0, Math.sin(Math.PI * p)), 2))

  // The middle carries a little more bend; the free 15% eases back
  // toward a relaxed tangent, instead of describing one cylindrical tube.
  // Both A/B profiles retain the same 1.53 rad terminal tangent.
  const classic = shape === 'classic'
  const continuousArc = (classic ? 1.62 : 1.80) * smoothstep(0.07, 0.85, x)
  const trailingEdgeRelaxation = (classic ? 0.09 : 0.27) * smoothstep(0.85, 1, x)
  const curl = (continuousArc - trailingEdgeRelaxation) * flight

  // Hover only affects the outer cut and eases out before the active turn.
  const hover = 0.095 * clamp01(tease) * smoothstep(0.70, 1, x) *
    (1 - smoothstep(0, 0.18, p))
  // The hinged root already turns toward the landing wing; the free edge
  // must lag on the source wing during flight. Mirror only the moving curl.
  // Preserve the separately defined hover curl at progress=0.
  return sign * (motionSign * curl + hover)
}

export function turningLeafJointAngle(index, boneCount, progress, direction = 1, tease = 0, motionSign = -1, shape = 'swept') {
  if (!Number.isInteger(index) || index < 1 || index >= boneCount) {
    throw new RangeError('Leaf bone index outside the movable chain')
  }
  const previous = (index - 1) / (boneCount - 1)
  const current = index / (boneCount - 1)
  return turningLeafTangent(current, progress, direction, tease, motionSign, shape) -
    turningLeafTangent(previous, progress, direction, tease, motionSign, shape)
}

/** Smooth cumulative torsion angle: apply differences, not absolutes, per bone. */
export function turningLeafRoll(u, progress, direction = 1, tease = 0, motionSign = -1) {
  const x = clamp01(u)
  const p = clamp01(progress)
  const sign = direction >= 0 ? 1 : -1
  const flight = (p <= 0 || p >= 1 ? 0 : Math.pow(Math.max(0, Math.sin(Math.PI * p)), 2))
  const freeCorner = -0.17 * smoothstep(0.24, 1, x) * flight
  const hoverCorner = -0.052 * clamp01(tease) * smoothstep(0.72, 1, x) *
    (1 - smoothstep(0, 0.18, p))
  // Flip airborne torsion with the corrected airborne bend, while keeping
  // the stationary hover-corner peel exactly as authored.
  const roll = sign * (motionSign * freeCorner + hoverCorner)
  return Math.abs(roll) < 1e-12 ? 0 : roll
}

/** Approximate x-y free edge silhouette, in metres, for unit-level QA. */
export function estimateTurningLeafSilhouette(progress, direction = 1, width = 0.208, shape = 'swept') {
  const p = clamp01(progress)
  const tilt = 0.11
  const ease = p * p * (3 - 2 * p)
  const start = direction >= 0 ? tilt : Math.PI - tilt
  const end = direction >= 0 ? Math.PI - tilt : tilt
  const rootAngle = start + (end - start) * ease
  let x = 0, y = 0, peak = 0, low = 0
  const n = 512
  for(let i=0; i<n; i++) {
    const u = (i + 0.5) / n
    const theta = rootAngle + turningLeafTangent(u, p, direction, 0, -1, shape)
    x += width * Math.cos(theta) / n
    y += width * Math.sin(theta) / n
    peak = Math.max(peak, y)
    low = Math.min(low, y)
  }
  return { x, y, peak, low }
}
