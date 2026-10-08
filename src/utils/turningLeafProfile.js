// This is a tangent-angle profile, not a joint rotation. Differencing adjacent
// samples distributes the bend smoothly over all 32 paper bones.
// The crest vanishes at both resting endpoints, preserving page handoff.
const clamp01 = x => Math.max(0, Math.min(1, x))
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export function turningLeafTangent(u, progress, direction = 1, tease = 0) {
  const x = clamp01(u)
  const p = clamp01(progress)
  const sign = direction >= 0 ? 1 : -1
  const flight = Math.pow(Math.max(0, Math.sin(Math.PI * p)), 1.1)

  // The spine leads the turn, while the outer half of the sheet follows.
  // 0.82rad ~= 47° of cumulative, rounded flex during the mid-air phase.
  const continuousArc = 0.82 * smoothstep(0.08, 0.9, x)
  const trailingEdgeRelaxation = 0.08 * smoothstep(0.83, 1, x)
  const curl = (continuousArc - trailingEdgeRelaxation) * flight

  // Hover only affects the outer cut and eases out before the active turn.
  const hover = 0.095 * clamp01(tease) * smoothstep(0.70, 1, x) *
    (1 - smoothstep(0, 0.18, p))
  return sign * (curl + hover)
}

export function turningLeafJointAngle(index, boneCount, progress, direction = 1, tease = 0) {
  if (!Number.isInteger(index) || index < 1 || index >= boneCount) {
    throw new RangeError('Leaf bone index outside the movable chain')
  }
  const previous = (index - 1) / (boneCount - 1)
  const current = index / (boneCount - 1)
  return turningLeafTangent(current, progress, direction, tease) -
    turningLeafTangent(previous, progress, direction, tease)
}
