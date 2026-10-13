import {PAGE_WIDTH,PAGE_LENGTH,TOTAL_BLOCK_THICKNESS,COVER_THICKNESS} from './boundPageMath.js'

/**
 * P12: an actual bound paper-cut between front and back casing when shut.
 * Not an overlay covering a broken mesh; the block occupies the real closed
 * inter-cover void and disappears once the binding begins opening.
 *
 * Root-level book coordinates: at closed easing 0, both wing pivots align at
 * x~-10mm, back casing is near Y=4mm and flipped front near Y=28mm.
 */
// P20: nearly flush physical paper cut. The 348mm leather casing retains
// ~0.112mm end overhang, while the P13 329mm control remains untouched.
// This is opt-in so no existing visitor sees the candidate before QA.
export const FLUSH_EDGE_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'exterior' &&
  new URLSearchParams(window.location.search).get('finishPass') === 'atelier' &&
  new URLSearchParams(window.location.search).get('edgePass') === 'flush'

export const FOLIO_EDGE_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'exterior' &&
  new URLSearchParams(window.location.search).get('finishPass') === 'atelier' &&
  new URLSearchParams(window.location.search).get('edgePass') === 'folio'

export const CLOSED_GILT_EDGE_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'exterior' &&
  new URLSearchParams(window.location.search).get('finishPass') === 'atelier' &&
  ['gilt','folio','flush'].includes(new URLSearchParams(window.location.search).get('edgePass'))

export const CLOSED_GILT_EDGE = Object.freeze({
  centreX: 0.098,
  centreY: COVER_THICKNESS/2 + TOTAL_BLOCK_THICKNESS/2,
  centreZ: 0,
  width: PAGE_WIDTH * 1.04,
  height: 0.0134,
  // The P8 board grew to 348mm but retained a 286mm inner page cut.
  // P13's closed folio extends the physical cut to 329mm so the leather
  // overhang is a believable ~9.5mm per end instead of ~31mm.
  length: PAGE_LENGTH * (FLUSH_EDGE_PASS ? 1.216 : FOLIO_EDGE_PASS ? 1.15 : 1),
  scaleZ: FLUSH_EDGE_PASS ? 1.216 : FOLIO_EDGE_PASS ? 1.15 : 1,
  scaleX: 1.04,
  // The BlockGeometry's Y is [-0.5,0.5] and is animated via scale.
  scaleY: 0.0134,
  startHiddenAboveEase:0.15,
})
