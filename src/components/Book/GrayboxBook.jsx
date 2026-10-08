import React, { useMemo, useRef, useState, useEffect } from 'react'
import * as THREE from 'three'
import { useTexture, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { SkinnedDynamicPage } from './SkinnedDynamicPage'
import { getSpreadTextures, TOTAL_PAGES } from '../../data/albumData'
import { reframeFirstSpread } from '../../utils/reframeFirstSpread'


// Controlled codec test. Use one variant per reload, and keep all artistic
// geometry, material and texture assets otherwise identical.
const CODEC = (() => {
  if (typeof window === 'undefined') return 'raw'
  const input = new URLSearchParams(window.location.search).get('codec')
  return input === 'meshopt' || input === 'draco' || input === 'raw' ? input : 'meshopt'
})()
const grimoireAsset = (name) => CODEC === 'raw'
  ? `/models/${name}.glb`
  : `/models/variants/${name}.${CODEC}.glb`
// 1K is the default for cold visits. An explicit ?leather=2k restores the
// exact original high-detail maps (no geometry or material parameter changes).
const LEATHER_DETAIL = (typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('leather') === '2k') ? '2k' : '1k'
if (CODEC === 'draco') useGLTF.setDecoderPath('/draco/')
if (typeof window !== 'undefined') {
  window.__CODEC_BENCH__ = { codec: CODEC, navigationStart: performance.timeOrigin }
}

const COVER_W = 0.246   // 246mm width per board
const COVER_L = 0.322   // 322mm length
const COVER_THICK = 0.008 // 8mm thick luxury leather board
const BLOCK_W = 0.208   // 208mm archival page width
const BLOCK_L = 0.286   // 286mm archival page length
const TOTAL_BLOCK_THICK = 0.024 // 24mm combined page block thickness

// Shallow V-shape wing tilt: 0.11 rad (~6.3 degrees) per wing -> 167.4° regal obtuse angle
const WING_TILT = 0.11
/**
 * A softly bound, solid-edged fibre-paper crown above the rigid page stack.
 * The stack box still supplies clickable area, thickness and gilded edges.
 * This grid uses the same exact photo material and updates its elevation with
 * the top of the stack. No image resampling, no runtime geometry mutations.
 */
const CURVED_PAPER = typeof window === 'undefined' ||
  new URLSearchParams(window.location.search).get('paper') !== 'flat'


/**
 * A curved photo page needs a physical perimeter: the original top-only
 * plane hovered visibly over the flat rectangular page-block. This thin
 * bound-paper crown keeps the authored photo's UVs unchanged and closes
 * the front, back and outer cuts down into the existing page stack.
 *
 * One non-indexed BufferGeometry, two existing materials and no frame-wise
 * vertex uploads or extra texture requests.
 */
function restingPageLift(x, side) {
  const u = side === 'left'
    ? (BLOCK_W / 2 - x) / BLOCK_W
    : (x + BLOCK_W / 2) / BLOCK_W
  const edgeLift = 0.0019 * Math.pow(Math.max(0, u - 0.75) / 0.25, 2)
  const bindingLift = 0.0048 * Math.exp(-Math.pow(u / 0.17, 2))
  const pageBow = 0.00095 * Math.sin(Math.PI * u)
  return bindingLift + edgeLift + pageBow
}

function makeRestingPageGeometry(side) {
  const surface = new THREE.PlaneGeometry(BLOCK_W, BLOCK_L, 30, 12)
  surface.rotateX(-Math.PI / 2)
  const position = surface.attributes.position
  for (let i = 0; i < position.count; i++) {
    position.setY(i, restingPageLift(position.getX(i), side))
  }
  surface.computeVertexNormals()

  // Convert once, because perimeter and photo face use distinct materials.
  const expanded = surface.toNonIndexed()
  const positions = Array.from(expanded.attributes.position.array)
  const normals = Array.from(expanded.attributes.normal.array)
  const uvs = Array.from(expanded.attributes.uv.array)
  const photoVertexCount = positions.length / 3
  surface.dispose()
  expanded.dispose()

  // Each strip extends 1mm inside the existing paper block; its lower seam
  // cannot float above the solid deckle edge at shallow camera angles.
  const bottomY = -0.001
  const appendStrip = (xa, za, xb, zb, nx, nz, u0, u1) => {
    const aTop = [xa, restingPageLift(xa, side), za]
    const aBottom = [xa, bottomY, za]
    const bTop = [xb, restingPageLift(xb, side), zb]
    const bBottom = [xb, bottomY, zb]
    const corners = [
      [aTop, u0, 1], [aBottom, u0, 0], [bTop, u1, 1],
      [aBottom, u0, 0], [bBottom, u1, 0], [bTop, u1, 1],
    ]
    for (const [p, u, v] of corners) {
      positions.push(...p)
      normals.push(nx, 0, nz)
      uvs.push(u, v)
    }
  }

  // Winding is outward-facing: +Z and -Z fore edges, then ±X page cuts.
  for (let i = 0; i < 30; i++) {
    const x0 = -BLOCK_W / 2 + BLOCK_W * i / 30
    const x1 = -BLOCK_W / 2 + BLOCK_W * (i + 1) / 30
    appendStrip(x0, BLOCK_L / 2, x1, BLOCK_L / 2, 0, 1, i / 30, (i + 1) / 30)
    appendStrip(x1, -BLOCK_L / 2, x0, -BLOCK_L / 2, 0, -1, i / 30, (i + 1) / 30)
  }
  for (let i = 0; i < 12; i++) {
    const z0 = -BLOCK_L / 2 + BLOCK_L * i / 12
    const z1 = -BLOCK_L / 2 + BLOCK_L * (i + 1) / 12
    appendStrip(BLOCK_W / 2, z1, BLOCK_W / 2, z0, 1, 0, i / 12, (i + 1) / 12)
    appendStrip(-BLOCK_W / 2, z0, -BLOCK_W / 2, z1, -1, 0, i / 12, (i + 1) / 12)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.addGroup(0, photoVertexCount, 0)
  geometry.addGroup(photoVertexCount, positions.length / 3 - photoVertexCount, 1)
  geometry.computeBoundingSphere()
  return geometry
}


/**
 * MagicGrimoireAlbum (GrayboxBook):
 * High-definition interactive photo album encased in the user's baroque luxury magical grimoire.
 * Features:
 *  - 100% authentic physical front-cover opening (0° closed on table -> 167° open winged album)
 *  - Continuous 4-page cascading riffle turn ("页面一直翻、一直翻、一直翻")
 *  - Zero light-burst explosions or model swaps
 *  - Authentic 3D Baroque Gold Corner Protectors on both inside and outside faces
 *  - Authentic 3D Central Gold Astrolabe Medallions on both outside covers
 *  - Authentic PBR Italian leather and gilded deckle paper edges
 *  - 167.4° regal obtuse winged posture with physical cotton paper simulation
 */
export function GrayboxBook({
  flipProgress = 0, // 0 to 1
  flipProgressRef, // 60fps motion source; React state updates only at lifecycle edges
  isFlipping = false,
  isDragging = false,
  flipDirection = 1, // 1 = forward (1->2), -1 = backward
  cornerTease = 0,   // 0 to 1 hover corner lift factor
  currentPage = 1,   // Base page index
  onFlip,            // Interactive page click handler
  rightBlockProps,
  leftBlockProps,
  introAnimation,
  onIntroAssetsStatus,
}) {
  // Keep only the currently visible spread on the critical path.
  // Other pages are fetched after this component commits, without suspending the book.
  const [
    authoredAlbum01,
    authoredAlbum02,
    gildedDeckleEdge,
    leatherDiff,
    leatherNor,
    leatherRough,
  ] = useTexture([
    '/textures/album/page_01.jpg',
    '/textures/album/page_02.jpg',
    '/textures/album/gilded_deckle_edge.jpg',
    `/textures/pbr_leather/leather_diff_${LEATHER_DETAIL}.jpg`,
    `/textures/pbr_leather/leather_nor_gl_${LEATHER_DETAIL}.jpg`,
    `/textures/pbr_leather/leather_rough_${LEATHER_DETAIL}.jpg`,
  ])

  // Independent authored JPEG textures remain available as original comparison.
  const album01 = useMemo(() => reframeFirstSpread(authoredAlbum01), [authoredAlbum01])
  const album02 = useMemo(() => reframeFirstSpread(authoredAlbum02), [authoredAlbum02])
  const [extraPages, setExtraPages] = useState({})
  const introStatusCallbackRef = useRef(onIntroAssetsStatus)
  introStatusCallbackRef.current = onIntroAssetsStatus

  useEffect(() => {
    // The cinematic actually shows pages 3-8. Fetch them on book mount,
    // independently of slow decorative props, and begin the intro only once
    // every page texture is ready. There is no placeholder-image roulette.
    let cancelled = false
    let completed = false
    const signalStatus = (status) => {
      if (cancelled || completed) return
      completed = true
      introStatusCallbackRef.current?.(status)
    }
    // A failed or stalled CDN image must not leave the closed cover forever.
    const guard = setTimeout(() => {
      console.warn('[album] Intro photo loading timed out; showing settled book.')
      signalStatus('error')
    }, 12000)
    const loader = new THREE.TextureLoader()
    const loaded = []
    const pending = [3, 4, 5, 6, 7, 8].map((number) =>
      new Promise((resolve, reject) => {
        const url = `/textures/album/page_${String(number).padStart(2, '0')}.jpg`
        loader.load(url, (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace
          texture.generateMipmaps = true
          texture.minFilter = THREE.LinearMipmapLinearFilter
          texture.magFilter = THREE.LinearFilter
          texture.anisotropy = 8
          loaded.push(texture)
          resolve({ number, texture })
        }, undefined, reject)
      })
    )

    Promise.allSettled(pending).then((results) => {
      if (cancelled) return
      clearTimeout(guard)
      const complete = results.every((result) => result.status === 'fulfilled')
      const available = Object.fromEntries(results
        .filter((result) => result.status === 'fulfilled')
        .map((result) => [result.value.number, result.value.texture]))
      setExtraPages(available)
      if (!complete) {
        console.error('[album] Intro photo loading failed; bypassing page cascade instead of displaying incorrect photos.')
      }
      signalStatus(complete ? 'ready' : 'error')
    })

    return () => {
      cancelled = true
      clearTimeout(guard)
      for (const texture of loaded) texture.dispose()
    }
  }, [])

  // While later spreads are loading, preserve a valid texture object in every
  // mesh material. The correct images replace the temporary maps on arrival.
  const album03 = extraPages[3] || album01
  const album04 = extraPages[4] || album02
  const album05 = extraPages[5] || album01
  const album06 = extraPages[6] || album02
  const album07 = extraPages[7] || album01
  const album08 = extraPages[8] || album02

  // Load authentic 3D Baroque Gold Sculptures directly from user's grimoire
  const frontCoverGltf = useGLTF(grimoireAsset('grimoire_clean_front'), CODEC === 'draco', true)
  const backCoverGltf = useGLTF(grimoireAsset('grimoire_clean_back'), CODEC === 'draco', true)
  const spineGltf = useGLTF(grimoireAsset('grimoire_clean_spine'), CODEC === 'draco', true)
  useEffect(() => {
    if (window.__CODEC_BENCH__) {
      window.__CODEC_BENCH__.allGrimoireGLBsParsedMs = Math.round(performance.now())
    }
  }, [])


  const albumTextures = useMemo(
    () => [album01, album02, album03, album04, album05, album06, album07, album08],
    [album01, album02, album03, album04, album05, album06, album07, album08]
  )

  // Setup color space & filtering for all textures
  useMemo(() => {
    for (const t of [...albumTextures, gildedDeckleEdge, leatherDiff]) {
      t.colorSpace = THREE.SRGBColorSpace
      t.generateMipmaps = true
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.magFilter = THREE.LinearFilter
      t.anisotropy = 8
    }
    for (const t of [leatherNor, leatherRough]) {
      t.generateMipmaps = true
      t.anisotropy = 8
    }
    gildedDeckleEdge.wrapS = THREE.RepeatWrapping
    gildedDeckleEdge.wrapT = THREE.ClampToEdgeWrapping
    gildedDeckleEdge.repeat.set(2.0, 1.0)

    leatherDiff.wrapS = leatherDiff.wrapT = THREE.RepeatWrapping
    leatherDiff.repeat.set(3.5, 3.5)
    leatherNor.wrapS = leatherNor.wrapT = THREE.RepeatWrapping
    leatherNor.repeat.set(3.5, 3.5)
    leatherRough.wrapS = leatherRough.wrapT = THREE.RepeatWrapping
    leatherRough.repeat.set(3.5, 3.5)
  }, [albumTextures, gildedDeckleEdge, leatherDiff, leatherNor, leatherRough])

  // Prepare cloned authentic 3D sculpts for front cover, back cover, and spine
  const { frontCoverMesh, backCoverMesh, spineMesh } = useMemo(() => {
    const tunePart = (scene) => {
      const clone = scene.clone(true)
      clone.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true
          child.receiveShadow = true
          if (child.material) {
            child.material = child.material.clone()
            child.material.roughness = THREE.MathUtils.clamp(child.material.roughness ?? 0.45, 0.25, 0.70)
            child.material.metalness = THREE.MathUtils.clamp(child.material.metalness ?? 0.40, 0.15, 0.95)
            child.material.envMapIntensity = 1.35
          }
        }
      })
      return clone
    }

    return {
      frontCoverMesh: tunePart(frontCoverGltf.scene),
      backCoverMesh: tunePart(backCoverGltf.scene),
      spineMesh: tunePart(spineGltf.scene),
    }
  }, [frontCoverGltf.scene, backCoverGltf.scene, spineGltf.scene])

  // Map path string from albumData to loaded texture
  const resolveTexture = useMemo(() => {
    return (path) => {
      const match = path?.match(/page_0?(\d+)\.jpg/)
      if (match) {
        const idx = (parseInt(match[1], 10) - 1) % albumTextures.length
        return albumTextures[idx]
      }
      return albumTextures[0]
    }
  }, [albumTextures])

  // Resolve active spread textures dynamically
  const {
    currentLeftTex,
    currentRightTex,
    turnFrontTex,
    turnBackTex,
    targetLeftTex,
    targetRightTex,
  } = useMemo(() => {
    return getSpreadTextures(currentPage, flipDirection)
  }, [currentPage, flipDirection])

  // Page-stack mass is sampled directly from the shared motion ref in useFrame,
  // so React does not have to reconcile the scene on every turn frame.
  // Dynamic stack thickness calculation in 60fps
  const minThick = 0.003
  const usableThick = TOTAL_BLOCK_THICK - 2 * minThick

  const baseRatio = Math.max(0, Math.min(1.0, (currentPage - 1) / (TOTAL_PAGES - 1)))
  const targetPage = flipDirection > 0
    ? Math.min(TOTAL_PAGES, currentPage + 2)
    : Math.max(1, currentPage - 2)
  const targetRatio = Math.max(0, Math.min(1.0, (targetPage - 1) / (TOTAL_PAGES - 1)))

  const activeRatio = useMemo(() => {
    if (!isFlipping && !isDragging && flipProgress < 0.0001) {
      return baseRatio
    }
    const p = THREE.MathUtils.clamp(flipProgress, 0, 1)
    return baseRatio + (targetRatio - baseRatio) * p
  }, [currentPage, flipDirection, flipProgress, isFlipping, isDragging, baseRatio, targetRatio])

  const leftBlockThick = minThick + usableThick * activeRatio
  const rightBlockThick = minThick + usableThick * (1.0 - activeRatio)

  const startLeftThick = minThick + usableThick * baseRatio
  const startRightThick = minThick + usableThick * (1.0 - baseRatio)
  const finalLeftThick = minThick + usableThick * (flipDirection > 0 ? targetRatio : baseRatio)
  const finalRightThick = minThick + usableThick * (1.0 - (flipDirection < 0 ? targetRatio : baseRatio))

  const dynamicLeftHeight = COVER_THICK + (flipDirection > 0 ? finalLeftThick : startLeftThick)
  const dynamicRightHeight = COVER_THICK + (flipDirection > 0 ? startRightThick : finalRightThick)

  // Antique dark grimoire leather material
  const coverMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: leatherDiff,
      normalMap: leatherNor,
      normalScale: new THREE.Vector2(0.78, 0.78),
      roughnessMap: leatherRough,
      color: '#261309', // Deep royal antique grimoire leather
      roughness: 0.46,
      metalness: 0.08,
      envMapIntensity: 1.15,
    })
  }, [leatherDiff, leatherNor, leatherRough])

  // Ornate Gold filigree tooling material
  const goldToolingMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: '#d4af37',
      metalness: 0.92,
      roughness: 0.38,
      envMapIntensity: 1.3,
    })
  }, [])

  // Archival gilded deckle paper edge material
  const paperDeckleMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: gildedDeckleEdge,
      roughness: 0.84,
      metalness: 0.04,
      envMapIntensity: 0.95,
    })
  }, [gildedDeckleEdge])

  // Left and Right top page surface materials with ZERO-POP texture mapping
  const leftSurfaceTex = useMemo(() => {
    if (isFlipping || isDragging) {
      return flipDirection < 0 ? resolveTexture(targetLeftTex) : resolveTexture(currentLeftTex)
    }
    return resolveTexture(currentLeftTex)
  }, [isFlipping, isDragging, flipDirection, targetLeftTex, currentLeftTex, resolveTexture])

  const rightSurfaceTex = useMemo(() => {
    if (isFlipping || isDragging) {
      return flipDirection > 0 ? resolveTexture(targetRightTex) : resolveTexture(currentRightTex)
    }
    return resolveTexture(currentRightTex)
  }, [isFlipping, isDragging, flipDirection, targetRightTex, currentRightTex, resolveTexture])

  const leftTopMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: album01,
      color: '#f4e9db',
      roughness: 0.94,
      metalness: 0.0,
    })
  }, [album01])

  const rightTopMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: album02,
      color: '#f4e9db',
      roughness: 0.94,
      metalness: 0.0,
    })
  }, [album02])

  // Multi-materials for page blocks: sides are gilded deckle edge, top is active album page
  const leftBlockMaterials = useMemo(() => {
    return [
      paperDeckleMaterial, // +X (gutter side)
      paperDeckleMaterial, // -X (outer side)
      leftTopMat,          // +Y (top page surface)
      paperDeckleMaterial, // -Y (bottom against cover)
      paperDeckleMaterial, // +Z (front edge)
      paperDeckleMaterial, // -Z (back edge)
    ]
  }, [paperDeckleMaterial, leftTopMat])

  const leftPaperGeometry = useMemo(() => makeRestingPageGeometry('left'), [])
  const rightPaperGeometry = useMemo(() => makeRestingPageGeometry('right'), [])
  const leftPaperRef = useRef()
  const rightPaperRef = useRef()
  useEffect(() => () => {
    leftPaperGeometry.dispose()
    rightPaperGeometry.dispose()
  }, [leftPaperGeometry, rightPaperGeometry])

  const rightBlockMaterials = useMemo(() => {
    return [
      paperDeckleMaterial, // +X (outer side)
      paperDeckleMaterial, // -X (gutter side)
      rightTopMat,         // +Y (top page surface)
      paperDeckleMaterial, // -Y (bottom against cover)
      paperDeckleMaterial, // +Z (front edge)
      paperDeckleMaterial, // -Z (back edge)
    ]
  }, [paperDeckleMaterial, rightTopMat])

  const dynamicPageVisible =
    isFlipping ||
    isDragging ||
    (flipProgress > 0.001 && flipProgress < 0.999) ||
    cornerTease > 0.001

  const dynamicFrontTex = useMemo(() => resolveTexture(turnFrontTex), [turnFrontTex, resolveTexture])
  const dynamicBackTex = useMemo(() => resolveTexture(turnBackTex), [turnBackTex, resolveTexture])

  // Scale factor to map user's 0.928m grimoire sculpt to 0.330m luxury album length
  const GRIMOIRE_SCALE = 0.3556

  // Refs for 60fps GPU animation of cover opening and cascading page flips
  const leftWingRef = useRef()
  const leftBlockMeshRef = useRef()
  const rightBlockMeshRef = useRef()

  const slot1ProgRef = useRef(0)
  const slot2ProgRef = useRef(0)
  const slot3ProgRef = useRef(0)
  const slot4ProgRef = useRef(0)

  const slot1GroupRef = useRef()
  const slot2GroupRef = useRef()
  const slot3GroupRef = useRef()
  const slot4GroupRef = useRef()
  const closedSpineRef = useRef()
  const openGutterRef = useRef()
  const leftLinerRef = useRef()
  const rightWingRef = useRef()
  const rightLinerRef = useRef()

  // Real-time animation loop for cover swing and continuous page cascade
  useFrame(() => {
    const isIntro = introAnimation?.introState === 'playing'

    let c = 1.0
    let f = 4.0
    if (isIntro) {
      c = introAnimation.coverOpenRef?.current?.val ?? 1.0
      f = introAnimation.flipCascadeRef?.current?.val ?? 4.0
    }

    // 1. Cover Opening Kinematics (0° closed on right -> 167° open on left)
    const cClamped = THREE.MathUtils.clamp(c, 0, 1)
    const cEase = cClamped < 0.5 ? 4 * cClamped * cClamped * cClamped : 1 - Math.pow(-2 * cClamped + 2, 3) / 2
    const leftAngle = THREE.MathUtils.lerp(-Math.PI, -WING_TILT, cEase)
    const rightAngle = THREE.MathUtils.lerp(0, WING_TILT, cEase)
    const leftY = THREE.MathUtils.lerp(COVER_THICK / 2 + TOTAL_BLOCK_THICK, COVER_THICK / 2, cEase) + 0.006 * Math.sin(cEase * Math.PI)

    if (leftWingRef.current) {
      leftWingRef.current.rotation.z = leftAngle
      leftWingRef.current.position.y = leftY
    }
    if (rightWingRef.current) {
      rightWingRef.current.rotation.z = rightAngle
    }

    if (closedSpineRef.current) {
      closedSpineRef.current.visible = cEase < 0.15
    }
    if (openGutterRef.current) {
      openGutterRef.current.visible = cEase >= 0.15
    }
    if (leftLinerRef.current) {
      leftLinerRef.current.visible = cEase >= 0.5
    }
    if (rightLinerRef.current) {
      rightLinerRef.current.visible = cEase >= 0.15
    }

    // 2. Cascading Continuous Page Flips (f: 0.0 to 4.0)
    // Slot 1: f in [0.0, 1.0] (Chianti -> Epilogue)
    const p1 = THREE.MathUtils.clamp(f / 0.85, 0, 1)
    slot1ProgRef.current = p1
    if (slot1GroupRef.current) {
      slot1GroupRef.current.visible = isIntro && f >= 0.05 && f <= 0.95 && cEase >= 0.2
    }

    // Slot 2: f in [0.75, 1.85] (Historic Architecture -> Quiet Streets)
    const p2 = THREE.MathUtils.clamp((f - 0.75) / 0.85, 0, 1)
    slot2ProgRef.current = p2
    if (slot2GroupRef.current) {
      slot2GroupRef.current.visible = isIntro && f >= 0.75 && f <= 1.75
    }

    // Slot 3: f in [1.55, 2.65] (Together Always Tuscany -> Cobblestones)
    const p3 = THREE.MathUtils.clamp((f - 1.55) / 0.85, 0, 1)
    slot3ProgRef.current = p3
    if (slot3GroupRef.current) {
      slot3GroupRef.current.visible = isIntro && f >= 1.55 && f <= 2.55
    }

    // Slot 4: f in [2.35, 3.30] (settles smoothly on Spread 1: Page 1 Left, Page 2 Right)
    const p4 = THREE.MathUtils.clamp((f - 2.35) / 0.95, 0, 1)
    slot4ProgRef.current = p4
    if (slot4GroupRef.current) {
      slot4GroupRef.current.visible = isIntro && f >= 2.35
    }

    const motionP = THREE.MathUtils.clamp(flipProgressRef?.current ?? flipProgress, 0, 1)
    const frameRatio = baseRatio + (targetRatio - baseRatio) * motionP
    const frameLeftThick = minThick + usableThick * frameRatio
    const frameRightThick = minThick + usableThick * (1.0 - frameRatio)

    // The same curved paper surfaces follow the top of each moving page stack.
    // Hide them while the relevant stack is invisible in the opening sequence.
    if (leftPaperRef.current) {
      leftPaperRef.current.position.y = COVER_THICK / 2 + frameLeftThick + 0.0005
      leftPaperRef.current.visible = !isIntro || f >= 0.75
    }
    if (rightPaperRef.current) {
      rightPaperRef.current.position.y = COVER_THICK / 2 + frameRightThick + 0.0005
      rightPaperRef.current.visible = !isIntro || cEase >= 0.15
    }

    // 3. Dynamic Stack Heights & Reveal Textures during Intro
    if (isIntro) {
      if (leftBlockMeshRef.current) {
        // Left stack appears once first page lands
        leftBlockMeshRef.current.visible = f >= 0.75
        leftBlockMeshRef.current.scale.y = frameLeftThick
        leftBlockMeshRef.current.position.y = COVER_THICK / 2 + frameLeftThick / 2
      }

      if (rightBlockMeshRef.current) {
        rightBlockMeshRef.current.visible = cEase >= 0.15
        rightBlockMeshRef.current.scale.y = frameRightThick
        rightBlockMeshRef.current.position.y = COVER_THICK / 2 + frameRightThick / 2
      }

      // Synchronize top surface textures during cascade so reveal matches lifting page
      if (f < 0.85) {
        if (rightTopMat.map !== album08) { rightTopMat.map = album08; rightTopMat.needsUpdate = true }
      } else if (f < 1.65) {
        if (leftTopMat.map !== album07) { leftTopMat.map = album07; leftTopMat.needsUpdate = true }
        if (rightTopMat.map !== album06) { rightTopMat.map = album06; rightTopMat.needsUpdate = true }
      } else if (f < 2.45) {
        if (leftTopMat.map !== album05) { leftTopMat.map = album05; leftTopMat.needsUpdate = true }
        if (rightTopMat.map !== album04) { rightTopMat.map = album04; rightTopMat.needsUpdate = true }
      } else if (f < 3.25) {
        if (leftTopMat.map !== album03) { leftTopMat.map = album03; leftTopMat.needsUpdate = true }
        if (rightTopMat.map !== album02) { rightTopMat.map = album02; rightTopMat.needsUpdate = true }
      } else {
        if (leftTopMat.map !== album01) { leftTopMat.map = album01; leftTopMat.needsUpdate = true }
        if (rightTopMat.map !== album02) { rightTopMat.map = album02; rightTopMat.needsUpdate = true }
      }
    } else {
      if (leftBlockMeshRef.current) {
        leftBlockMeshRef.current.visible = true
        leftBlockMeshRef.current.scale.y = frameLeftThick
        leftBlockMeshRef.current.position.y = COVER_THICK / 2 + frameLeftThick / 2
      }
      if (rightBlockMeshRef.current) {
        rightBlockMeshRef.current.visible = true
        rightBlockMeshRef.current.scale.y = frameRightThick
        rightBlockMeshRef.current.position.y = COVER_THICK / 2 + frameRightThick / 2
      }
      if (leftTopMat.map !== leftSurfaceTex) {
        leftTopMat.map = leftSurfaceTex
        leftTopMat.needsUpdate = true
      }
      if (rightTopMat.map !== rightSurfaceTex) {
        rightTopMat.map = rightSurfaceTex
        rightTopMat.needsUpdate = true
      }
    }
  })

  return (
    <group name="HeroMagicGrimoireAlbum" position={[0, 0, 0]} rotation={[0, -0.044, 0]}>
      {/* =================================================================== */}
      {/* 1. CENTRAL SPINE BINDING BASE */}
      {/* =================================================================== */}
      {/* A. When closed (cEase < 0.15): Authentic 3D Grimoire Spine on the left edge */}
      <group ref={closedSpineRef} name="ClosedSpine" position={[0, COVER_THICK / 2, 0]}>
        <group scale={[GRIMOIRE_SCALE, GRIMOIRE_SCALE, GRIMOIRE_SCALE]}>
          <primitive object={spineMesh} />
        </group>
      </group>

      {/* B. When open (cEase >= 0.15): Seamless Antique Leather Gutter Hinge Plate */}
      <group ref={openGutterRef} name="OpenGutter" position={[0, COVER_THICK / 2, 0]}>
        <mesh material={coverMaterial} castShadow receiveShadow>
          <boxGeometry args={[0.026, COVER_THICK, COVER_L + 0.006]} />
        </mesh>
        <mesh
          position={[0, 0.002, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={coverMaterial}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.004, 0.004, COVER_L + 0.006, 16]} />
        </mesh>
      </group>

      {/* =================================================================== */}
      {/* 2. LEFT WING (Front Cover board swinging from 0° closed to 167° open) */}
      {/* =================================================================== */}
      <group
        ref={leftWingRef}
        name="LeftWing"
        position={[-0.010, COVER_THICK / 2, 0]}
        rotation={[0, 0, -WING_TILT]}
      >
        {/* Authentic Front Cover Sculpt from User's Grimoire */}
        <group
          name="FrontCoverSculpt"
          position={[0, 0, 0]}
          rotation={[0, 0, Math.PI]}
          scale={[GRIMOIRE_SCALE, GRIMOIRE_SCALE, GRIMOIRE_SCALE]}
        >
          <primitive object={frontCoverMesh} />
        </group>

        {/* Clean Italian Leather Inside Liner Pad for Page Block */}
        <mesh
          ref={leftLinerRef}
          position={[-BLOCK_W / 2 - 0.003, 0.001, 0]}
          material={coverMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[BLOCK_W + 0.012, 0.002, BLOCK_L + 0.012]} />
        </mesh>

        {/* Left Page Block (Verso Stack) */}
        <group
          name="LeftPageBlock"
          position={[-BLOCK_W / 2 - 0.003, 0, 0]}
          {...(leftBlockProps || {
            onClick: (e) => {
              e.stopPropagation()
              if (onFlip) onFlip(-1)
            },
            onPointerOver: () => {
              document.body.style.cursor = 'pointer'
            },
            onPointerOut: () => {
              document.body.style.cursor = 'default'
            },
          })}
        >
          <mesh
            ref={leftBlockMeshRef}
            position={[0, COVER_THICK / 2 + leftBlockThick / 2, 0]}
            scale={[1, leftBlockThick, 1]}
            material={leftBlockMaterials}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[BLOCK_W, 1, BLOCK_L]} />
          </mesh>
          {CURVED_PAPER && (
            <mesh
              ref={leftPaperRef}
              geometry={leftPaperGeometry}
              material={[leftTopMat, paperDeckleMaterial]}
              position={[0, COVER_THICK / 2 + leftBlockThick + 0.0005, 0]}
              castShadow receiveShadow
            />
          )}
        </group>
      </group>

      {/* =================================================================== */}
      {/* 3. RIGHT WING (Back Cover & Stack, tilted at +WING_TILT) */}
      {/* =================================================================== */}
      <group
        ref={rightWingRef}
        name="RightWing"
        position={[0.010, COVER_THICK / 2, 0]}
        rotation={[0, 0, WING_TILT]}
      >
        {/* Authentic Back Cover Sculpt from User's Grimoire */}
        <group
          name="BackCoverSculpt"
          position={[0, 0, 0]}
          scale={[GRIMOIRE_SCALE, GRIMOIRE_SCALE, GRIMOIRE_SCALE]}
        >
          <primitive object={backCoverMesh} />
        </group>

        {/* Clean Italian Leather Inside Liner Pad for Page Block */}
        <mesh
          ref={rightLinerRef}
          position={[BLOCK_W / 2 + 0.003, 0.001, 0]}
          material={coverMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[BLOCK_W + 0.012, 0.002, BLOCK_L + 0.012]} />
        </mesh>

        {/* Right Page Block (Recto Stack) */}
        <group
          name="RightPageBlock"
          position={[BLOCK_W / 2 + 0.003, 0, 0]}
          {...(rightBlockProps || {
            onClick: (e) => {
              e.stopPropagation()
              if (onFlip) onFlip(1)
            },
            onPointerOver: () => {
              document.body.style.cursor = 'pointer'
            },
            onPointerOut: () => {
              document.body.style.cursor = 'default'
            },
          })}
        >
          <mesh
            ref={rightBlockMeshRef}
            position={[0, COVER_THICK / 2 + rightBlockThick / 2, 0]}
            scale={[1, rightBlockThick, 1]}
            material={rightBlockMaterials}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[BLOCK_W, 1, BLOCK_L]} />
          </mesh>
          {CURVED_PAPER && (
            <mesh
              ref={rightPaperRef}
              geometry={rightPaperGeometry}
              material={[rightTopMat, paperDeckleMaterial]}
              position={[0, COVER_THICK / 2 + rightBlockThick + 0.0005, 0]}
              castShadow receiveShadow
            />
          )}
        </group>
      </group>

      {/* =================================================================== */}
      {/* 4. INTRO CASCADE: CONTINUOUS FLIPPING PAGES ("一直翻，一直翻，一直翻") */}
      {/* =================================================================== */}
      {/* Slot 1: Chianti -> Epilogue */}
      <group ref={slot1GroupRef} visible={false}>
        <SkinnedDynamicPage
          progressRef={slot1ProgRef}
          direction={1}
          frontTexture={album08}
          backTexture={album07}
          wingTilt={WING_TILT}
          leftHeight={dynamicLeftHeight}
          rightHeight={dynamicRightHeight}
        />
      </group>

      {/* Slot 2: Historic Architecture -> Quiet Streets */}
      <group ref={slot2GroupRef} visible={false}>
        <SkinnedDynamicPage
          progressRef={slot2ProgRef}
          direction={1}
          frontTexture={album08}
          backTexture={album05}
          wingTilt={WING_TILT}
          leftHeight={dynamicLeftHeight}
          rightHeight={dynamicRightHeight}
        />
      </group>

      {/* Slot 3: Romantic Couple -> Tuscan Alleyway */}
      <group ref={slot3GroupRef} visible={false}>
        <SkinnedDynamicPage
          progressRef={slot3ProgRef}
          direction={1}
          frontTexture={album06}
          backTexture={album03}
          wingTilt={WING_TILT}
          leftHeight={dynamicLeftHeight}
          rightHeight={dynamicRightHeight}
        />
      </group>

      {/* Slot 4: Settles on Spread 1 (Page 1 Left, Page 2 Right) */}
      <group ref={slot4GroupRef} visible={false}>
        <SkinnedDynamicPage
          progressRef={slot4ProgRef}
          direction={1}
          frontTexture={album04}
          backTexture={album01}
          wingTilt={WING_TILT}
          leftHeight={dynamicLeftHeight}
          rightHeight={dynamicRightHeight}
        />
      </group>

      {/* =================================================================== */}
      {/* 5. INTERACTIVE POST-INTRO FLIPPING PAGE */}
      {/* =================================================================== */}
      <SkinnedDynamicPage
        progress={flipProgress}
        progressRef={flipProgressRef}
        direction={flipDirection}
        wingTilt={WING_TILT}
        frontTexture={dynamicFrontTex}
        backTexture={dynamicBackTex}
        visible={dynamicPageVisible && introAnimation?.introState !== 'playing'}
        leftHeight={dynamicLeftHeight}
        rightHeight={dynamicRightHeight}
        cornerTease={cornerTease}
        castShadow
        receiveShadow
      />
    </group>
  )
}

useGLTF.preload(grimoireAsset('grimoire_clean_front'), CODEC === 'draco', true)
useGLTF.preload(grimoireAsset('grimoire_clean_back'), CODEC === 'draco', true)
useGLTF.preload(grimoireAsset('grimoire_clean_spine'), CODEC === 'draco', true)
useTexture.preload('/textures/album/page_01.jpg')
useTexture.preload('/textures/album/page_02.jpg')
useTexture.preload('/textures/album/gilded_deckle_edge.jpg')
useTexture.preload(`/textures/pbr_leather/leather_diff_${LEATHER_DETAIL}.jpg`)
useTexture.preload(`/textures/pbr_leather/leather_nor_gl_${LEATHER_DETAIL}.jpg`)
useTexture.preload(`/textures/pbr_leather/leather_rough_${LEATHER_DETAIL}.jpg`)
