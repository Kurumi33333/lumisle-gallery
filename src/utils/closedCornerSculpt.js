// Closed-pose-only restoration of the lower-left ornamental seam.
//
// Authored rear GLB: ONE mesh / ONE indexed primitive, 541,664 triangles.
// Connected-component face indices were identified by projecting raw GLB
// triangles into an actual same-camera WebGL screenshot and ray-picking the
// protruding gold fragments. All five components were independently verified
// to occupy the underside artifact, NOT the foreground ornate front cover.
//
// Never modify the source GLB. Duplicate only its 6.5 MB index buffer; reuse
// positions, normals, UVs and material/texture objects. At the start of the
// cover opening the original complete back cover takes over.
// Edits affect only 2,803 / 541,664 triangles (0.517%).
export const BACK_CLOSED_TRIM_RANGES = Object.freeze([
  [52842, 53247],  // detached lower protector: 405 triangles
  [53485, 54369],  // diagonal gold brace: 884
  [54507, 54636],  // bracket screw: 129
  [56531, 57407],  // underside angular foot: 876
  [104412, 104921], // lower foot filigree: 509
])

export const BACK_CLOSED_TRIM_INDEX_COUNT = 1624992
export const BACK_CLOSED_TRIM_TRIANGLES = BACK_CLOSED_TRIM_RANGES
  .reduce((sum, [a,b]) => sum + b-a, 0)
export const CLOSED_TRIM_RELEASE_EASE = 0.06

/** Creates a copy of the index buffer with ONLY target pieces degenerated. */
export function makeClosedBackIndices(source) {
  if (!source || source.length !== BACK_CLOSED_TRIM_INDEX_COUNT) return null
  const indices = source.slice()
  for (const [begin, end] of BACK_CLOSED_TRIM_RANGES) {
    for (let triangle = begin; triangle < end; triangle++) {
      const offset = triangle * 3
      indices[offset + 1] = indices[offset]
      indices[offset + 2] = indices[offset]
    }
  }
  return indices
}

export function showUntrimmedBackCover(introActive, coverEase) {
  return !introActive || coverEase >= CLOSED_TRIM_RELEASE_EASE
}
