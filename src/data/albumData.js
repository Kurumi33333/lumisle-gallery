/**
 * Lumisle Gallery — Master Album Dataset & Spread Texture Resolution Engine
 * 
 * Defines the complete 48-page heirloom album dataset and provides seamless,
 * zero-pop texture mapping for bidirectional physical page turning.
 */

export const TOTAL_PAGES = 48

export const ALBUM_PAGES = [
  {
    pageNumber: 1,
    spreadNumber: 1,
    side: 'left',
    title: 'A Brighter Chapter',
    subtitle: 'FLORENCE — 2023',
    location: 'Piazzale Michelangelo, Florence',
    description: 'Golden sunset over the Duomo and the historic rooftops of Florence.',
    texture: '/textures/album/page_01.jpg',
  },
  {
    pageNumber: 2,
    spreadNumber: 1,
    side: 'right',
    title: 'Golden Reflections on the Arno',
    subtitle: 'LUNGARNO ACCIAIUOLI — DUSK',
    location: 'Arno River, Florence',
    description: 'The evening light settled softly across the terracotta rooftops and river bridges.',
    texture: '/textures/album/page_02.jpg',
  },
  {
    pageNumber: 3,
    spreadNumber: 2,
    side: 'left',
    title: 'Together, Always',
    subtitle: "TUSCANY — VAL D'ORCIA",
    location: "Val d'Orcia, Tuscany",
    description: 'In every quiet moment, finding another reason to pause beneath the Tuscan sun.',
    texture: '/textures/album/page_03.jpg',
  },
  {
    pageNumber: 4,
    spreadNumber: 2,
    side: 'right',
    title: 'Cobblestones & Jasmine',
    subtitle: 'SAN GIMIGNANO — AFTERNOON',
    location: 'San Gimignano, Tuscany',
    description: 'Sunlit stone archways and flowering terracotta planters along ancient lanes.',
    texture: '/textures/album/page_04.jpg',
  },
  {
    pageNumber: 5,
    spreadNumber: 3,
    side: 'left',
    title: 'Quiet Streets, Warm Light',
    subtitle: 'FLORENCE — VIA DEI VELLUTI',
    location: 'Oltrarno, Florence',
    description: 'Morning stillness along the ancient Renaissance arcades and shaded stone courtyards.',
    texture: '/textures/album/page_05.jpg',
  },
  {
    pageNumber: 6,
    spreadNumber: 3,
    side: 'right',
    title: 'The Amber Lantern',
    subtitle: 'OLTRARNO DISTRICT',
    location: 'Via Dei Velluti, Florence',
    description: 'A warm street lantern glowing softly against weathered stone and trailing ivy.',
    texture: '/textures/album/page_06.jpg',
  },
  {
    pageNumber: 7,
    spreadNumber: 4,
    side: 'left',
    title: 'Golden Hours in the Hills',
    subtitle: 'CHIANTI — 2023',
    location: 'Chianti Hills, Tuscany',
    description: 'Endless rolling horizons across cypress paths, morning mist, and olive groves.',
    texture: '/textures/album/page_07.jpg',
  },
  {
    pageNumber: 8,
    spreadNumber: 4,
    side: 'right',
    title: 'Epilogue: Summer Stillness',
    subtitle: 'GREVE IN CHIANTI',
    location: 'Greve in Chianti, Tuscany',
    description: 'Sun-drenched cottage steps with resting cat and sweet summer quiet. Until next summer.',
    texture: '/textures/album/page_08.jpg',
  },
]

/**
 * Returns metadata and texture path for any page (1 to TOTAL_PAGES).
 * Automatically falls back to cyclic templated spreads for pages 9 through 48.
 */
export function getPageData(pageNum) {
  const normalized = Math.max(1, Math.min(TOTAL_PAGES, Math.round(pageNum)))
  if (normalized <= ALBUM_PAGES.length) {
    return ALBUM_PAGES[normalized - 1]
  }

  // Fallback logic for pages 9 to 48 cycling the 8 master spreads
  const baseIndex = (normalized - 1) % ALBUM_PAGES.length
  const basePage = ALBUM_PAGES[baseIndex]
  const texIndex = String(baseIndex + 1).padStart(2, '0')

  return {
    ...basePage,
    pageNumber: normalized,
    spreadNumber: Math.ceil(normalized / 2),
    side: normalized % 2 === 1 ? 'left' : 'right',
    texture: `/textures/album/page_${texIndex}.jpg`,
  }
}

/**
 * Array of unique master texture paths for asset preloading.
 */
export const ALBUM_TEXTURE_PATHS = ALBUM_PAGES.map((p) => p.texture)

/**
 * Helper function: getSpreadTextures(currentPage, flipDirection)
 * 
 * Returns the exact 6 textures required for rendering the static page blocks
 * and the 3D dynamic turning page without visual pops or discrepancies.
 * 
 * Guarantees:
 * - Forward flip (dir > 0) from page 8:
 *     currentRightTex === turnFrontTex (exact match, no pop upon lift)
 *     turnBackTex === targetLeftTex (lands on left stack)
 *     targetRightTex shows the reveal page underneath
 * - Backward flip (dir < 0) from page 10:
 *     currentLeftTex === turnBackTex (exact match, no pop upon lift)
 *     turnFrontTex === targetRightTex (lands on right stack)
 *     targetLeftTex shows the reveal page underneath
 * 
 * @param {number} currentPage - Currently active spread left page index (e.g. 8)
 * @param {number} flipDirection - 1 for forward, -1 for backward
 * @returns {{
 *   currentLeftTex: string,
 *   currentRightTex: string,
 *   turnFrontTex: string,
 *   turnBackTex: string,
 *   targetLeftTex: string,
 *   targetRightTex: string
 * }}
 */
export function getSpreadTextures(currentPage, flipDirection = 1) {
  const curLeftNum = Math.max(1, Math.min(TOTAL_PAGES, currentPage))
  const curRightNum = Math.min(TOTAL_PAGES, curLeftNum + 1)

  const currentLeftTex = getPageData(curLeftNum).texture
  const currentRightTex = getPageData(curRightNum).texture

  if (flipDirection >= 0) {
    // Forward flip: lifting right page (curRightNum), revealing targetRightNum, landing on targetLeftNum
    const targetLeftNum = Math.min(TOTAL_PAGES, curLeftNum + 2)
    const targetRightNum = Math.min(TOTAL_PAGES, curLeftNum + 3)

    const targetLeftTex = getPageData(targetLeftNum).texture
    const targetRightTex = getPageData(targetRightNum).texture

    // Front of turning page is the current right page that lifts up (Zero pop!)
    const turnFrontTex = currentRightTex
    // Back of turning page will face up when landed on left
    const turnBackTex = targetLeftTex

    return {
      currentLeftTex,
      currentRightTex,
      turnFrontTex,
      turnBackTex,
      targetLeftTex,
      targetRightTex,
    }
  } else {
    // Backward flip: lifting left page (curLeftNum), revealing targetLeftNum, landing on targetRightNum
    const targetLeftNum = Math.max(1, curLeftNum - 2)
    const targetRightNum = Math.max(1, curLeftNum - 1)

    const targetLeftTex = getPageData(targetLeftNum).texture
    const targetRightTex = getPageData(targetRightNum).texture

    // Back of turning page is the current left page that lifts up (Zero pop!)
    const turnBackTex = currentLeftTex
    // Front of turning page will face up when landed on right
    const turnFrontTex = targetRightTex

    return {
      currentLeftTex,
      currentRightTex,
      turnFrontTex,
      turnBackTex,
      targetLeftTex,
      targetRightTex,
    }
  }
}
