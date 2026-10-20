import React, { useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react'
import * as THREE from 'three'
import { useTexture, useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { patinaEnabled, PATINA_MATERIALS, createPatinaMaterial } from '../../utils/heroPatina.js'
import { SkinnedDynamicPage } from './SkinnedDynamicPage'
import { getSpreadTextures, TOTAL_PAGES } from '../../data/albumData'
import { getIntroPageFrame } from '../../utils/introPageFrame.js'
import { introCoverVisibility } from '../../utils/introCoverVisibility.js'
import { rightWingPivotXForCoverEase } from '../../utils/closedShellAlignment.js'
import { trimSpineTerminalScene } from '../../utils/trimSpineTerminalGeometry.js'
import { advanceIntroCascade } from '../../utils/introCascadeMotion.js'
import { reframeFirstSpread } from '../../utils/reframeFirstSpread'
import { HEIRLOOM_PASS, createHeirloomPage } from '../../utils/heirloomPage.js'
import {
  PAGE_WIDTH, PAGE_LENGTH, COVER_THICKNESS, TOTAL_BLOCK_THICKNESS,
  MIN_BLOCK_THICKNESS, INNER_BLOCK_MARGIN, pageGutterAnchor, blockThicknessPair,
} from '../../utils/boundPageMath.js'
import { makeBoundPhotoCrown, makeLayeredPageBlock } from './pageGeometry.js'
import { CASE_PASS, CASE_PROFILE, makeCaseAssembly } from '../../utils/physicalCaseGeometry.js'
import { EXTERIOR_PASS, EXTERIOR_CASE, makeExteriorCaseGeometry, RIVET_SEATS, guardRivetPosition, exteriorShellMeshPositionY } from '../../utils/exteriorCaseGeometry.js'
import { carveAuthoredCoverScene } from '../../utils/carveAuthoredCover.js'
import { makeRebuiltSpine, REBUILT_SPINE, REBUILD_SPINE_PASS } from '../../utils/rebuiltSpineGeometry.js'
import { FILIGREE_PASS, makeMatchedSideFiligree } from '../../utils/sideFiligreeGeometry.js'
import { makeClosedBackIndices, showUntrimmedBackCover } from '../../utils/closedCornerSculpt.js'
import { backSculptNestOffset } from '../../utils/closedBackNesting.js'
import { ATELIER_PASS, makeAtelierFiligree } from '../../utils/atelierMetalworkGeometry.js'
import { ARCANE_PASS, ARCANE_PROFILE, makeArcaneOrnament, disposeArcaneOrnament } from '../../utils/arcaneOrnamentGeometry.js'
import { CLOSED_GILT_EDGE_PASS, CLOSED_GILT_EDGE } from '../../utils/closedGiltPageBlock.js'


// Controlled codec test. Use one variant per reload, and keep all artistic
// geometry, material and texture assets otherwise identical.
const CODEC = (() => {
  if (typeof window === 'undefined') return 'raw'
  const input = new URLSearchParams(window.location.search).get('codec')
  return input === 'meshopt' || input === 'shared' || input === 'combo' || input === 'draco' || input === 'raw' ? input : 'meshopt'
})()
const grimoireAsset = (name) => CODEC === 'combo'
  ? '/models/variants/grimoire_combined.meshopt.glb'
  : CODEC === 'raw'
    ? `/models/${name}.glb`
    : CODEC === 'shared'
      ? `/models/variants/${name}.shared.gltf`
      : `/models/variants/${name}.${CODEC}.glb`
// Desktop gets the 2K leather maps (the grain is the book's main surface and
// 1K magnifies visibly at the hero zoom); compact screens and an explicit
// ?leather=1k keep the lighter 1K set. Keep in sync with index.html preloads.
const LEATHER_DETAIL = (typeof window === 'undefined' ||
  new URLSearchParams(window.location.search).get('leather') === '1k' ||
  window.matchMedia('(max-width: 768px)').matches) ? '1k' : '2k'
const RELIC_LOOK = typeof window !== 'undefined' &&
  ['relic', 'hero'].includes(new URLSearchParams(window.location.search).get('look'))
const PATINA_ACTIVE = typeof window !== 'undefined' && patinaEnabled(window.location.search)
if (CODEC === 'draco') useGLTF.setDecoderPath('/draco/')
if (typeof window !== 'undefined') {
  window.__CODEC_BENCH__ = { codec: CODEC, navigationStart: performance.timeOrigin }
}

const COVER_W = 0.246   // 246mm width per board
const COVER_L = 0.322   // 322mm length
const COVER_THICK = COVER_THICKNESS
const BLOCK_W = PAGE_WIDTH
const BLOCK_L = PAGE_LENGTH
const TOTAL_BLOCK_THICK = TOTAL_BLOCK_THICKNESS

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
// Same-build A/B for the exact dropped-render-frame hypothesis.
// ?introMotion=classic reads raw GSAP progress and may visibly skip pages.
const INTRO_MOTION_CLASSIC = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('introMotion') === 'classic'


// Crown, bound stack and turning leaf derive their physical shape from one
// shared profile, rather than independently hand-tuned deformations.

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
  cornerTeaseRef,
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
  const album01 = useMemo(() => HEIRLOOM_PASS ? createHeirloomPage(authoredAlbum01,1) : reframeFirstSpread(authoredAlbum01), [authoredAlbum01])
  const album02 = useMemo(() => HEIRLOOM_PASS ? createHeirloomPage(authoredAlbum02,2) : reframeFirstSpread(authoredAlbum02), [authoredAlbum02])
  const gl = useThree(state => state.gl)
  // Diagnostic-only: attribute an actual projected corner pixel to its
  // front/back/spine GLB triangles. NEVER influences a production render.
  const p3Cam = useThree(state => state.camera)
  const p3Scene = useThree(state => state.scene)
  const p3Renderer = useThree(state => state.gl)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('qa') !== '1') return
    const parts=['FrontCoverSculpt','BackCoverSculpt','ClosedSpine']
    const lookup=part=>p3Scene.getObjectByName(part)
    const resolve=h=>{
      for(let o=h.object;o;o=o.parent){
        if(parts.includes(o.name))return o.name
      }
      return 'other'
    }
    const pick=(x,y)=>{
      p3Scene.updateMatrixWorld(true)
      p3Cam.updateMatrixWorld(true)
      const b=p3Renderer.domElement.getBoundingClientRect()
      const ray=new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2(((x-b.left)/b.width)*2-1,
        1-((y-b.top)/b.height)*2),p3Cam)
      const hero=p3Scene.getObjectByName('HeroMagicGrimoireAlbum')
      const hits=hero?ray.intersectObject(hero,true):[]
      return hits.filter(h=>{
        for(let o=h.object;o;o=o.parent)if(!o.visible)return false
        return true
      }).slice(0,8).map(h=>({
        part:resolve(h),face:h.faceIndex,
        pos:h.point.toArray().map(v=>+v.toFixed(5)),
        local:h.object.worldToLocal(h.point.clone()).toArray().map(v=>+v.toFixed(5)),
        distance:+h.distance.toFixed(5)
      }))
    }
    const bounds=()=>{
      p3Scene.updateMatrixWorld(true);p3Cam.updateMatrixWorld(true)
      const b=p3Renderer.domElement.getBoundingClientRect()
      return Object.fromEntries(parts.map(part=>{
        const obj=lookup(part)
        if(!obj)return [part,null]
        const box=new THREE.Box3().setFromObject(obj)
        const pts=[]
        for(const x of [box.min.x,box.max.x])
          for(const y of [box.min.y,box.max.y])
            for(const z of [box.min.z,box.max.z]){
              const v=new THREE.Vector3(x,y,z).project(p3Cam)
              pts.push([+((v.x+1)*b.width/2+b.left).toFixed(1),
                +((1-v.y)*b.height/2+b.top).toFixed(1)])
            }
        return [part,{
          min:[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1]))],
          max:[Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))]
        }]
      }))
    }
    window.__P3_CONTACT_QA__={
      pick,bounds,
      setVisible:(part,enabled)=>{const x=lookup(part);if(x)x.traverse(o=>{if(o.isMesh)o.visible=enabled})},
      getVisible:()=>Object.fromEntries(parts.map(p=>[p,lookup(p)?.visible]))
    }
    return ()=>{delete window.__P3_CONTACT_QA__}
  },[p3Cam,p3Scene,p3Renderer])

  const [extraPages, setExtraPages] = useState({})
  const [introLoadState, setIntroLoadState] = useState('loading')
  const introStatusCallbackRef = useRef(onIntroAssetsStatus)
  introStatusCallbackRef.current = onIntroAssetsStatus

  // Signal readiness only AFTER React committed the page texture objects.
  // Previously setExtraPages() and onSceneReady() ran back-to-back, allowing
  // the first animated frame to use album01/02 fallbacks for pages 3..8.
  useEffect(() => {
    if (introLoadState !== 'loading') {
      introStatusCallbackRef.current?.(introLoadState)
    }
  }, [introLoadState, extraPages])

  useEffect(() => {
    // The cinematic actually shows pages 3-8. Fetch them on book mount,
    // independently of slow decorative props, and begin the intro only once
    // every page texture is ready. There is no placeholder-image roulette.
    let cancelled = false
    let completed = false
    const signalStatus = (status) => {
      if (cancelled || completed) return
      completed = true
      setIntroLoadState(status)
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
          const artwork=HEIRLOOM_PASS ? createHeirloomPage(texture,number) : texture
          loaded.push(texture)
          if(artwork!==texture)loaded.push(artwork)
          resolve({ number, texture:artwork })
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
      // Upload ALL intro photos before showing a single animated paper.
      // CPU image decoding alone is insufficient: the first material swap
      // would otherwise trigger texture upload mid-flight (a visible hitch).
      let gpuReady = complete
      if (complete) {
        try {
          for (const texture of [album01, album02, ...Object.values(available)]) {
            gl.initTexture(texture)
          }
        } catch (error) {
          console.error('[album] Unable to prewarm intro photos on GPU:', error)
          gpuReady = false
        }
      }
      setExtraPages(available)
      if (!gpuReady) {
        console.error('[album] Photo loading or GPU upload failed; bypassing page cascade.')
      }
      signalStatus(gpuReady ? 'ready' : 'error')
    })

    return () => {
      cancelled = true
      clearTimeout(guard)
      for (const texture of loaded) texture.dispose()
    }
  }, [gl, album01, album02])

  // While later spreads are loading, preserve a valid texture object in every
  // mesh material. The correct images replace the temporary maps on arrival.
  const album03 = extraPages[3] || album01
  const album04 = extraPages[4] || album02
  const album05 = extraPages[5] || album01
  const album06 = extraPages[6] || album02
  const album07 = extraPages[7] || album01
  const album08 = extraPages[8] || album02

  // Load authentic 3D Baroque Gold Sculptures directly from user's grimoire
  const frontAsset = useGLTF(grimoireAsset('grimoire_clean_front'), CODEC === 'draco', true)
  const backAsset = useGLTF(grimoireAsset('grimoire_clean_back'), CODEC === 'draco', true)
  const spineAsset = useGLTF(grimoireAsset('grimoire_clean_spine'), CODEC === 'draco', true)
  // The combo GLB stores the 3 authored models in separate scenes in the
  // original front/back/spine order, and is requested only once by useGLTF.
  // Keep all 3 hook calls unconditional so codec switching never breaks Hooks.
  const frontCoverGltf = CODEC === 'combo' ? { scene: frontAsset.scenes[0] } : frontAsset
  const backCoverGltf = CODEC === 'combo' ? { scene: backAsset.scenes[1] } : backAsset
  const spineGltf = CODEC === 'combo' ? { scene: spineAsset.scenes[2] } : spineAsset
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
            if (PATINA_ACTIVE) {
              // Keep glTF-authored masks, UVs and tangents. No global metal floor.
              child.material = createPatinaMaterial(child.material)
            } else {
              // A/B baseline unchanged.
              child.material = child.material.clone()
              child.material.roughness = THREE.MathUtils.clamp(child.material.roughness ?? 0.45, 0.25, 0.70)
              child.material.metalness = THREE.MathUtils.clamp(child.material.metalness ?? 0.40, 0.15, 0.95)
              child.material.envMapIntensity = RELIC_LOOK ? 1.95 : 1.35
            }
          }
        }
      })
      return clone
    }

    return {
      frontCoverMesh: (() => {
        const scene=tunePart(frontCoverGltf.scene)
        if(EXTERIOR_PASS && typeof window!=='undefined') {
          window.__P8_FRONT_CARVE__=carveAuthoredCoverScene(scene,'front',{clearSideBands:FILIGREE_PASS,clearEndBands:Number(new URLSearchParams(location.search).get('endband')??0.06)})
        }
        return scene
      })(),
      backCoverMesh: (() => {
        const scene=tunePart(backCoverGltf.scene)
        if(EXTERIOR_PASS && typeof window!=='undefined') {
          window.__P8_BACK_CARVE__=carveAuthoredCoverScene(scene,'back',{clearSideBands:FILIGREE_PASS,clearEndBands:Number(new URLSearchParams(location.search).get('endband')??0.06)})
        }
        return scene
      })(),
      spineMesh: (() => {
        const spine = tunePart(spineGltf.scene)
        // Historical PR35 clean-up: only the redundant closed-spine metal tip.
        // The 3D artwork and authored cover UVs remain untouched.
        // P3 trim now runs by DEFAULT (previously HEIRLOOM_PASS-gated): the
        // dangling lower ornament layer showed as torn fragments at the spine
        // tail in the default look. REBUILD_SPINE_PASS replaces the whole
        // spine, so it must stay off there. Safety-bounded: the trim throws
        // instead of corrupting when removal counts fall outside QA bounds.
        if (!REBUILD_SPINE_PASS && typeof window !== 'undefined') {
          try {
            window.__P6_SPINE_TRIM__=trimSpineTerminalScene(spine)
          } catch (error) {
            console.warn('[GrayboxBook] P3 spine-tail trim skipped:', error?.message)
            window.__P6_SPINE_TRIM__ = null
          }
        }
        return spine
      })(),
    }
  }, [frontCoverGltf.scene, backCoverGltf.scene, spineGltf.scene])

  // Closed rear-cover ornament cleanup without touching the authored GLB.
  // All vertex streams, normals, UVs and textures remain shared with the
  // pristine back sculpture; only one GPU index buffer is duplicated.
  const closedBackCoverMesh = useMemo(() => {
    const clone = backCoverMesh.clone(true)
    let changed = false
    clone.traverse(child => {
      if (!child.isMesh || !child.geometry?.index) return
      const source = child.geometry
      const masked = makeClosedBackIndices(source.index.array)
      if (!masked) return
      const geometry = new THREE.BufferGeometry()
      Object.entries(source.attributes).forEach(([name, attribute]) => geometry.setAttribute(name, attribute))
      geometry.setIndex(new THREE.BufferAttribute(masked, 1))
      geometry.boundingBox = source.boundingBox?.clone() || null
      geometry.boundingSphere = source.boundingSphere?.clone() || null
      child.geometry = geometry
      changed = true
    })
    if (!changed) {
      console.warn('[grimoire] Rear-cover index layout changed; skipping optional closed trim.')
    }
    return changed ? clone : null
  }, [backCoverMesh])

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
  const minThick = MIN_BLOCK_THICKNESS
  const usableThick = TOTAL_BLOCK_THICK - 2 * minThick

  const baseRatio = Math.max(0, Math.min(1.0, (currentPage - 1) / (TOTAL_PAGES - 2)))
  const targetPage = flipDirection > 0
    ? Math.min(TOTAL_PAGES, currentPage + 2)
    : Math.max(1, currentPage - 2)
  const targetRatio = Math.max(0, Math.min(1.0, (targetPage - 1) / (TOTAL_PAGES - 2)))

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
    return new THREE.MeshPhysicalMaterial({
      // Worn leather: a soft fibre sheen on grazing angles and a very faint
      // waxed clearcoat so it picks up the HDRI like real aged hide.
      sheen: 0.45,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#8a5f3f'),
      clearcoat: 0.14,
      clearcoatRoughness: 0.55,
      map: leatherDiff,
      normalMap: leatherNor,
      normalScale: new THREE.Vector2(PATINA_ACTIVE ? PATINA_MATERIALS.leather.normalStrength : RELIC_LOOK ? 0.98 : 0.78, PATINA_ACTIVE ? PATINA_MATERIALS.leather.normalStrength : RELIC_LOOK ? 0.98 : 0.78),
      roughnessMap: leatherRough,
      color: PATINA_ACTIVE ? PATINA_MATERIALS.leather.color : RELIC_LOOK ? '#352016' : '#261309',
      roughness: PATINA_ACTIVE ? PATINA_MATERIALS.leather.roughness : RELIC_LOOK ? 0.60 : 0.46,
      metalness: PATINA_ACTIVE ? PATINA_MATERIALS.leather.metalness : 0.08,
      envMapIntensity: PATINA_ACTIVE ? PATINA_MATERIALS.leather.envMapIntensity : RELIC_LOOK ? 0.64 : 1.15,
    })
  }, [leatherDiff, leatherNor, leatherRough])

  // Ornate Gold filigree tooling material
  const goldToolingMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: PATINA_ACTIVE ? PATINA_MATERIALS.gold.color : '#d4af37',
      metalness: PATINA_ACTIVE ? PATINA_MATERIALS.gold.metalness : 0.92,
      roughness: PATINA_ACTIVE ? PATINA_MATERIALS.gold.roughness : 0.38,
      envMapIntensity: PATINA_ACTIVE ? PATINA_MATERIALS.gold.envMapIntensity : 1.3,
    })
  }, [])

  // Archival gilded deckle paper edge material
  const paperDeckleMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: gildedDeckleEdge,
      roughness: 0.84,
      metalness: 0.04,
      envMapIntensity: PATINA_ACTIVE ? PATINA_MATERIALS.paper.envMapIntensity : RELIC_LOOK ? 0.45 : 0.95,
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

  // Until the leaf has visibly lifted, the surface it is about to reveal keeps
  // the spread it still shows: the leaf's first drawn frame lands one tick
  // after the commit, and the revealed photo must not pop in ahead of it.
  const leftHoldTex = useMemo(() => resolveTexture(currentLeftTex), [currentLeftTex, resolveTexture])
  const rightHoldTex = useMemo(() => resolveTexture(currentRightTex), [currentRightTex, resolveTexture])
  const LIFT_REVEAL_AT = 0.03
  const LAND_SWAP_AT = 0.88
  const landLatchRef = useRef({ on: false, page: 0 })
  const leftLandTex = useMemo(() => resolveTexture(targetLeftTex), [targetLeftTex, resolveTexture])
  const rightLandTex = useMemo(() => resolveTexture(targetRightTex), [targetRightTex, resolveTexture])

  const leftTopMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: album01,
      color: '#f4e9db',
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: RELIC_LOOK ? 0.20 : 1,
    })
  }, [album01])

  const rightTopMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: album02,
      color: '#f4e9db',
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: RELIC_LOOK ? 0.20 : 1,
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

  const leftPaperGeometry = useMemo(() => makeBoundPhotoCrown('left'), [])
  const rightPaperGeometry = useMemo(() => makeBoundPhotoCrown('right'), [])
  const layeredBlockGeometry = useMemo(() => makeLayeredPageBlock(), [])
  // Real solid bevelled leather casing is strictly opt-in. The source GLB
  // sculptures and all dynamic-page/intro anchors are left untouched.
  const physicalCase = useMemo(() => (CASE_PASS || EXTERIOR_PASS) ? makeCaseAssembly() : null, [])
  const exteriorCase = useMemo(() => EXTERIOR_PASS ? makeExteriorCaseGeometry() : null, [])
  const rebuiltSpine = useMemo(() => REBUILD_SPINE_PASS ? makeRebuiltSpine() : null, [])
  const sideFiligree = useMemo(() => FILIGREE_PASS ? (ATELIER_PASS ? makeAtelierFiligree() : makeMatchedSideFiligree()) : null, [])
  const arcaneOrnament = useMemo(() => ARCANE_PASS ? makeArcaneOrnament() : null, [])
  const exteriorLeather = useMemo(() => EXTERIOR_PASS ? new THREE.MeshStandardMaterial({
    map:leatherDiff,normalMap:leatherNor,roughnessMap:leatherRough,
    color:'#9d7455',roughness:.69,metalness:0.025,envMapIntensity:.85,
  }) : null,[leatherDiff,leatherNor,leatherRough])
  const exteriorBronze = useMemo(() => EXTERIOR_PASS ? new THREE.MeshStandardMaterial({
    color:'#c6a168',metalness:.76,roughness:.31,envMapIntensity:1.45,
  }) : null,[])
  const exteriorHighlight = useMemo(() => EXTERIOR_PASS ? new THREE.MeshStandardMaterial({
    color:'#e5c58e',metalness:.82,roughness:.27,envMapIntensity:1.6,
  }) : null,[])
  // Principal stone: a deep ruby in a gilt claw crown. The faint emissive lets
  // it catch fire once a bloom pass is mounted; barely visible under plain P1.
  const arcaneGemMaterial = useMemo(() => ARCANE_PASS ? new THREE.MeshStandardMaterial({
    color:'#7d1220', metalness:0.12, roughness:0.028, envMapIntensity:3.2,
    emissive:'#40060f', emissiveIntensity:0.38,
  }) : null, [])
  // Fore-edge light-leak bar. Self-lit so it reads as "the book glows from
  // within" once any bloom pass is mounted; kept dim enough to stay plausible
  // under plain P1 lighting.
  const arcaneGlowMaterial = useMemo(() => ARCANE_PASS ? new THREE.MeshStandardMaterial({
    color:'#ffe6a8', emissive:'#ffcf6e', emissiveIntensity:0.85,
    roughness:0.6, metalness:0,
  }) : null, [])
  const caseEdgeMaterial = useMemo(() => (CASE_PASS || EXTERIOR_PASS) ? new THREE.MeshStandardMaterial({
    // P12: the black doubled terminal was the board sidewall, not the medallion.
    // Convert it to aged gilded brass for the NEW closed paper-cut variant.
    color:CLOSED_GILT_EDGE_PASS?'#b39a70':EXTERIOR_PASS?'#6b4a35':'#28170f',
    roughness:CLOSED_GILT_EDGE_PASS?0.53:EXTERIOR_PASS?0.69:0.82,
    metalness:CLOSED_GILT_EDGE_PASS?0.40:0.035,
    envMapIntensity:CLOSED_GILT_EDGE_PASS?1.10:0.55,
  }) : null, [])
  const caseWeltMaterial = useMemo(() => CASE_PASS ? new THREE.MeshStandardMaterial({
    color:'#806744',roughness:0.59,metalness:0.60,envMapIntensity:0.68,
  }) : null, [])
  const leftPaperRef = useRef()
  const rightPaperRef = useRef()
  const pageAnchorsRef = useRef({
    left: pageGutterAnchor('left', leftBlockThick, WING_TILT),
    right: pageGutterAnchor('right', rightBlockThick, WING_TILT),
  })
  useEffect(() => () => {
    leftPaperGeometry.dispose()
    rightPaperGeometry.dispose()
    layeredBlockGeometry.dispose()
    if(physicalCase) {
      Object.values(physicalCase).forEach(geometry => geometry.dispose())
    }
    if(sideFiligree){
      for(const meshes of Object.values(sideFiligree))meshes.forEach(geometry=>geometry.dispose())
    }
    if(rebuiltSpine){
      rebuiltSpine.body.dispose()
      rebuiltSpine.band.forEach(geometry=>geometry.dispose())
      rebuiltSpine.cap.dispose()
      rebuiltSpine.ridge.dispose()
    }
    if(exteriorCase){
      exteriorCase.shell.dispose()
      exteriorCase.outer.dispose()
      exteriorCase.inner.dispose()
      exteriorCase.guards.forEach(geometry=>geometry.dispose())
      exteriorCase.engravings.forEach(geometry=>geometry.dispose())
      exteriorCase.endgrain.forEach(geometry=>geometry.dispose())
      exteriorCase.rivet.dispose()
    }
    exteriorLeather?.dispose()
    exteriorBronze?.dispose()
    exteriorHighlight?.dispose()
    caseEdgeMaterial?.dispose()
    caseWeltMaterial?.dispose()
    if(arcaneOrnament) disposeArcaneOrnament(arcaneOrnament)
    arcaneGemMaterial?.dispose()
    arcaneGlowMaterial?.dispose()
  }, [leftPaperGeometry, rightPaperGeometry, layeredBlockGeometry,
      physicalCase, exteriorCase, rebuiltSpine, sideFiligree, exteriorLeather, exteriorBronze, exteriorHighlight,
      caseEdgeMaterial, caseWeltMaterial, arcaneOrnament, arcaneGemMaterial, arcaneGlowMaterial])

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

  // Bind the resting page surfaces in the SAME commit that shows/hides the
  // turning leaf. Doing it later in useFrame left the old spread visible for a
  // few frames after the leaf landed (A, then B), which read as page content
  // flickering at the end of every flip.
  useLayoutEffect(() => {
    if (introAnimation?.introState === 'playing') return
    // While a leaf is in the air the per-frame pass below owns the maps.
    if (isFlipping || isDragging) return
    leftTopMat.map = leftSurfaceTex
    rightTopMat.map = rightSurfaceTex
  }, [leftTopMat, rightTopMat, leftSurfaceTex, rightSurfaceTex,
      isFlipping, isDragging, introAnimation?.introState])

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

  // Cast-shadow switches only at stage boundaries, never per shadow draw.
  // Avoid a huge hard-edged shadow from an upright metal front board falling
  // across the photograph while the cover and sheet are misaligned.
  const frontCoverShadowMeshes = useMemo(() => {
    const meshes = []
    frontCoverMesh.traverse(node => {
      if (node.isMesh) meshes.push(node)
    })
    return meshes
  }, [frontCoverMesh])
  const frontCoverShadowsActiveRef = useRef(true)

  const slot1ProgRef = useRef(0)
  const slot2ProgRef = useRef(0)
  const slot3ProgRef = useRef(0)

  const slot1GroupRef = useRef()
  const slot2GroupRef = useRef()
  const slot3GroupRef = useRef()
  const closedSpineRef = useRef()
  const closedGiltPaperRef = useRef()
  const openGutterRef = useRef()
  const leftLinerRef = useRef()
  const rightWingRef = useRef()
  const backSculptRef = useRef()
  // Diagnostic control is strictly opt-in until the exact millimetre offset
  // is approved from the same-pose comparison shots.
  const cornerNestMm = typeof window === 'undefined'
    ? 0 : Number(new URLSearchParams(window.location.search).get('cornerFit') || 0)
  const rightLinerRef = useRef()

  // Real-time animation loop for cover swing and continuous page cascade
  useFrame(() => {
    const isIntro = introAnimation?.introState === 'playing'

    let c = 1.0
    let f = 4.0
    if (isIntro) {
      c = introAnimation.coverOpenRef?.current?.val ?? 1.0
      const target = introAnimation.flipCascadeRef?.current?.val ?? 0
      const previous = introAnimation.displayedCascadeRef?.current?.val ?? 0
      // Critical: GSAP runs by wall time but our WebGL scene may present
      // only 5-15fps during shader/model compilation. Reading the raw target
      // would then teleport 1-2 photo sheets in a single displayed frame.
      // Never advance the visible leaf more than ~14% per render.
      f = INTRO_MOTION_CLASSIC ? target : advanceIntroCascade(previous, target)
      if (introAnimation.displayedCascadeRef?.current)
        introAnimation.displayedCascadeRef.current.val = f
    }

    // 1. Cover Opening Kinematics (0° closed on right -> 167° open on left)
    const cClamped = THREE.MathUtils.clamp(c, 0, 1)
    // gsap already eases coverOpenRef; a second cubic here squeezed the middle
    // ~70deg of the swing into a few frames, so use the value directly.
    const cEase = cClamped
    const coverStage = introCoverVisibility(cEase)
    // The closed metal board may shadow the desk. As it swings upright,
    // disable its enormous photographic cast shadow until nearly settled.
    const keepFrontCoverShadow = !isIntro || coverStage.frontCoverShadow
    if (frontCoverShadowsActiveRef.current !== keepFrontCoverShadow) {
      frontCoverShadowsActiveRef.current = keepFrontCoverShadow
      for (const mesh of frontCoverShadowMeshes) mesh.castShadow = keepFrontCoverShadow
    }
    const leftAngle = THREE.MathUtils.lerp(-Math.PI, -WING_TILT, cEase)
    const rightAngle = THREE.MathUtils.lerp(0, WING_TILT, cEase)
    const leftY = THREE.MathUtils.lerp(COVER_THICK / 2 + TOTAL_BLOCK_THICK, COVER_THICK / 2, cEase) + 0.006 * Math.sin(cEase * Math.PI)

    if (leftWingRef.current) {
      leftWingRef.current.rotation.z = leftAngle
      leftWingRef.current.position.y = leftY
    }
    if (rightWingRef.current) {
      rightWingRef.current.rotation.z = rightAngle
      // Measured raw front/back GLB widths agree within 0.7 mm. Their 20 mm
      // closed misalignment is entirely from the opposite wing pivot offsets.
      // Move the entire rigid right casing (not only its sculpt) as the spine
      // flexes shut, then restore the exact original open pivot before its
      // photo crown first becomes visible. Skinned-page binding is untouched.
      rightWingRef.current.position.x = rightWingPivotXForCoverEase(cEase)
    }
    if (backSculptRef.current) {
      // Only the ornamental rear GLB gets this correction, never the page
      // wing, photo block, front cover, spine or skinned leaf hinge.
      backSculptRef.current.position.y = backSculptNestOffset(cEase, cornerNestMm)
    }
    if (typeof window !== 'undefined' &&
        ['1', 'stages'].includes(new URLSearchParams(window.location.search).get('qa'))) {
      window.__CLOSED_SHELL_ALIGNMENT__ = {
        coverEase: cEase,
        rightWingX: rightWingRef.current?.position.x,
        leftWingX: leftWingRef.current?.position.x,
        intro: isIntro,
      }
    }

    if (closedBackCoverMesh) {
      // Switch while the back corner is still behind the front board. Both
      // variants share the same world pose; open geometry is always pristine.
      const original = showUntrimmedBackCover(isIntro, cEase)
      backCoverMesh.visible = original
      closedBackCoverMesh.visible = !original
    }
    if (closedSpineRef.current) {
      // Rounded spine sinks into the gutter instead of popping out at 0.15.
      const sink = THREE.MathUtils.clamp((cEase - 0.04) / 0.3, 0, 1)
      const k = 1 - sink * sink * (3 - 2 * sink)
      closedSpineRef.current.visible = cEase < 0.36
      closedSpineRef.current.scale.set(0.25 + 0.75 * k, 0.25 + 0.75 * k, 1)
    }
    if (closedGiltPaperRef.current) {
      closedGiltPaperRef.current.visible =
        cEase < CLOSED_GILT_EDGE.startHiddenAboveEase
    }
    if (openGutterRef.current) {
      openGutterRef.current.visible = cEase >= 0.04
    }
    if (leftLinerRef.current) {
      leftLinerRef.current.visible = coverStage.leftStack
    }
    if (rightLinerRef.current) {
      rightLinerRef.current.visible = coverStage.rightStack
    }

    // 2. Physically backward page-turn cascade: 7/8 -> 5/6 -> 3/4 -> 1/2.
    // Three actual leaf transfers, not four forward turns that couldn't
    // possibly land on spread 1. Side materials reveal the newly uncovered
    // static sheet while the moving leaf carries the outgoing photograph.
    // Only the right-hand page stack is visible early. The left stack
    // rotates *with* the front cover; the world-spine skinned leaf does not.
    // Releasing that leaf at 50% created the photographed "floating left
    // photo while the ornate front cover stands vertical" discontinuity.
    const introRightPageExposed = coverStage.rightStack
    const introLeftPageExposed = coverStage.leftStack
    const introLeafReleased = coverStage.movingLeaf
    const p1 = THREE.MathUtils.clamp(f, 0, 1)
    const p2 = THREE.MathUtils.clamp(f - 1, 0, 1)
    const p3 = THREE.MathUtils.clamp(f - 2, 0, 1)
    slot1ProgRef.current = p1
    slot2ProgRef.current = p2
    slot3ProgRef.current = p3
    const introPageFrame = getIntroPageFrame(f, introLeafReleased)
    if (slot1GroupRef.current) {
      slot1GroupRef.current.visible = isIntro && introPageFrame.slot === 1
    }
    if (slot2GroupRef.current) {
      slot2GroupRef.current.visible = isIntro && introPageFrame.slot === 2
    }
    if (slot3GroupRef.current) {
      slot3GroupRef.current.visible = isIntro && introPageFrame.slot === 3
    }

    const motionP = THREE.MathUtils.clamp(flipProgressRef?.current ?? flipProgress, 0, 1)
    // While the opening riffle turns backward through authored spreads 8..1,
    // the paper mass moves from the left stack to the right stack.
    const introRatio = (6 / (TOTAL_PAGES - 2)) * Math.max(0, 1 - f / 3.0)
    const frameRatio = isIntro
      ? introRatio
      : baseRatio + (targetRatio - baseRatio) * motionP
    const frameLeftThick = minThick + usableThick * frameRatio
    const frameRightThick = minThick + usableThick * (1.0 - frameRatio)
    // Static crowns and skinned leaves now follow the exact same wing
    // transforms (including 3mm gutter offsets, thickness and book tilt).
    pageAnchorsRef.current.left = pageGutterAnchor('left', frameLeftThick, WING_TILT)
    pageAnchorsRef.current.right = pageGutterAnchor('right', frameRightThick, WING_TILT)

    // The same curved paper surfaces follow the top of each moving page stack.
    // Hide them while the relevant stack is invisible in the opening sequence.
    if (leftPaperRef.current) {
      leftPaperRef.current.position.y = COVER_THICK / 2 + frameLeftThick + 0.0005
      leftPaperRef.current.visible = !isIntro || introLeftPageExposed
    }
    if (rightPaperRef.current) {
      rightPaperRef.current.position.y = COVER_THICK / 2 + frameRightThick + 0.0005
      rightPaperRef.current.visible = !isIntro || introRightPageExposed
    }

    // 3. Dynamic Stack Heights & Reveal Textures during Intro
    if (isIntro) {
      if (leftBlockMeshRef.current) {
        // Left stack appears once first page lands
        leftBlockMeshRef.current.visible = introLeftPageExposed
        leftBlockMeshRef.current.scale.y = frameLeftThick
        leftBlockMeshRef.current.position.y = COVER_THICK / 2 + frameLeftThick / 2
      }

      if (rightBlockMeshRef.current) {
        rightBlockMeshRef.current.visible = introRightPageExposed
        rightBlockMeshRef.current.scale.y = frameRightThick
        rightBlockMeshRef.current.position.y = COVER_THICK / 2 + frameRightThick / 2
      }

      // Static under-pages change only when the turning leaf hides them.
      // Slot1 7/8 -> 5/6; slot2 5/6 -> 3/4; slot3 3/4 -> 1/2.
      const photoByNumber = [null, album01, album02, album03,
        album04, album05, album06, album07, album08]
      const introLeftTex = photoByNumber[introPageFrame.leftPage]
      const introRightTex = photoByNumber[introPageFrame.rightPage]
      if (leftTopMat.map !== introLeftTex) {
        leftTopMat.map = introLeftTex
        // The map is always non-null, so this does not change the shader variant.
      }
      if (rightTopMat.map !== introRightTex) {
        rightTopMat.map = introRightTex
        // Texture uniform change only: no shader recompilation per photo.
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
      const moving = isFlipping || isDragging
      const lifted = motionP > LIFT_REVEAL_AT
      // The landing side switches to the leaf's own photo just before touchdown:
      // the leaf settles under the bound crown for the last frames, and the old
      // spread must not show through there (A flashing before B).
      const landing = motionP > LAND_SWAP_AT
      // Once the landing photo is down it stays down until the new page has
      // committed, even if the 60fps progress ref is zeroed a tick earlier.
      const latch = landLatchRef.current
      if (!moving || latch.page !== currentPage) latch.on = false
      if (moving && landing) { latch.on = true; latch.page = currentPage }
      const landed = landing || latch.on
      const wantLeft = moving && flipDirection < 0 && !lifted && !latch.on ? leftHoldTex
        : moving && flipDirection > 0 && landed ? leftLandTex : leftSurfaceTex
      const wantRight = moving && flipDirection > 0 && !lifted && !latch.on ? rightHoldTex
        : moving && flipDirection < 0 && landed ? rightLandTex : rightSurfaceTex
      if (leftTopMat.map !== wantLeft) {
        leftTopMat.map = wantLeft
        // The map is always non-null, so this does not change the shader variant.
      }
      if (rightTopMat.map !== wantRight) {
        rightTopMat.map = wantRight
        // Texture uniform change only: no shader recompilation per photo.
      }
    }
    if (typeof window !== 'undefined' &&
        ['1', 'stages'].includes(new URLSearchParams(window.location.search).get('qa'))) {
      // All values reflect the SAME R3F simulation frame, not sampled GSAP
      // progress from a separate browser callback or the final React state.
      window.__LUMISLE_COVER_FRAME__ = {
        ease: cEase,
        wingAngle: leftAngle,
        visibleRightStack: rightBlockMeshRef.current?.visible ?? false,
        visibleLeftStack: leftBlockMeshRef.current?.visible ?? false,
        visibleFirstLeaf: slot1GroupRef.current?.visible ?? false,
        activeLeafSlot: introPageFrame.slot,
        frontCoverCastShadow: frontCoverShadowsActiveRef.current,
        sourceCascade: isIntro ? f : 3,
        intro: isIntro,
      }
    }
    // QA only: capture the *presented* photo/leaf state as one parent pass.
    // This catches a per-frame material/bone desync missed by checking only
    // terminal texture IDs after the entire cinematic.
    if (typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('qa') === '1') {
      window.__INTRO_FRAME_ATOMIC__ = {
        phase: isIntro ? 'playing' : 'completed',
        f: isIntro ? f : 3,
        activeSlot: isIntro ? introPageFrame.slot : 0,
        leftPage: isIntro ? introPageFrame.leftPage : 1,
        rightPage: isIntro ? introPageFrame.rightPage : 2,
        leftTextureId: leftTopMat.map?.uuid,
        rightTextureId: rightTopMat.map?.uuid,
        leftExpectedId: albumTextures[(isIntro ? introPageFrame.leftPage : 1) - 1]?.uuid,
        rightExpectedId: albumTextures[(isIntro ? introPageFrame.rightPage : 2) - 1]?.uuid,
      }
    }
  }, -2)

  return (
    <group name="HeroMagicGrimoireAlbum" position={[0, 0, 0]} rotation={[0, HEIRLOOM_PASS ? 0 : -0.044, 0]}>
      {/* =================================================================== */}
      {/* 1. CENTRAL SPINE BINDING BASE */}
      {/* =================================================================== */}
      {/* A. When closed (cEase < 0.15): Authentic 3D Grimoire Spine on the left edge */}
      <group ref={closedSpineRef} name="ClosedSpine" position={[0, COVER_THICK / 2, 0]}>
        {!REBUILD_SPINE_PASS && (
          <group scale={[GRIMOIRE_SCALE, GRIMOIRE_SCALE, GRIMOIRE_SCALE]}>
            <primitive object={spineMesh} />
          </group>
        )}
        {rebuiltSpine && (
          <group name="P9ClosedSpinePhysicalReplacement">
            <mesh name="P9LeatherSpineBody" geometry={rebuiltSpine.body}
              material={exteriorLeather} castShadow receiveShadow />
            {rebuiltSpine.band.map((geometry,i)=>(
              <mesh key={i} name={`P9BronzeSpineFerrule_${i}`}
                geometry={geometry} material={exteriorBronze} castShadow />
            ))}
            {[-1,1].map(sign=>(
              <mesh key={sign} name="P9SolidSpineEndCap"
                geometry={rebuiltSpine.cap} material={exteriorBronze}
                position={[REBUILT_SPINE.centreX,REBUILT_SPINE.centreY,
                  sign*REBUILT_SPINE.length/2]} castShadow />
            ))}
            <mesh name="P9AntiqueSpineRidge" geometry={rebuiltSpine.ridge}
              material={exteriorHighlight} castShadow />
          </group>
        )}
        {/* P13 spine gem settings riding the P9 bronze ferrules */}
        {arcaneOrnament && (
          <group name="P13SpineGemRegalia">
            {arcaneOrnament.spineColletSpots.map((p,i)=>(
              <mesh key={`sc_${i}`} name="P13SpineGiltCollet"
                geometry={arcaneOrnament.spineCollet} position={p} material={exteriorBronze} castShadow />
            ))}
            {arcaneOrnament.spineGemSpots.map((p,i)=>(
              <mesh key={`sg_${i}`} name="P13SpineSetSapphire"
                geometry={arcaneOrnament.spineGem} position={p} material={arcaneGemMaterial} castShadow />
            ))}
          </group>
        )}
      </group>

      {/* P13 fore-edge light leak — the book glowing from within */}
      {arcaneOrnament && (
        <group name="P13ForeEdgeGlow">
          {arcaneOrnament.glowSpots.map((p,i)=>(
            <mesh key={`gl_${i}`} name="P13ForeEdgeLightLeak"
              geometry={arcaneOrnament.glow} position={p} material={arcaneGlowMaterial} />
          ))}
        </group>
      )}

      {/* P12: real 13.4mm gilded paper block BETWEEN closed boards.
          Shares the existing layered paper-cut mesh; no new photos, bones,
          loader requests or animation. Open state hides it completely. */}
      {CLOSED_GILT_EDGE_PASS && (
        <mesh ref={closedGiltPaperRef} name="P12PhysicalGildedPageCut"
          position={[CLOSED_GILT_EDGE.centreX,CLOSED_GILT_EDGE.centreY,CLOSED_GILT_EDGE.centreZ]}
          scale={[CLOSED_GILT_EDGE.scaleX,CLOSED_GILT_EDGE.scaleY,CLOSED_GILT_EDGE.scaleZ]}
          geometry={layeredBlockGeometry}
          material={paperDeckleMaterial} receiveShadow />
      )}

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
        {CASE_PASS && physicalCase && (
          <group name="PhysicalFrontCase">
            <mesh name="FrontCaseBoardSolid" geometry={physicalCase.board}
              position={[-CASE_PROFILE.width/2,0,0]}
              material={[coverMaterial,caseEdgeMaterial]} receiveShadow />
            <mesh name="FrontCaseInsetWelt" geometry={physicalCase.welt}
              position={[-CASE_PROFILE.width/2,0,0]}
              material={caseWeltMaterial} />
          </group>
        )}
        {exteriorCase && (
          <group name="P8FrontVisibleRebuiltExterior"
            position={[-1 * EXTERIOR_CASE.centerFromHinge,0,0]}>
            <mesh name="P8FrontLeatherShell"
              geometry={exteriorCase.shell} position={[0,exteriorShellMeshPositionY(),0]}
              material={[exteriorLeather,caseEdgeMaterial]} receiveShadow castShadow />
            {sideFiligree && (
              <group name="P10FrontCoherentGoldFiligree">
                {sideFiligree.rails.map((geometry,i)=>(
                  <mesh key={i} name="P10ContinuousSideRail"
                    geometry={geometry} material={exteriorBronze} />
                ))}
                {sideFiligree.twigs.map((geometry,i)=>(
                  <mesh key={i} name="P10RaisedGoldBranch"
                    geometry={geometry} material={exteriorHighlight} />
                ))}
                {sideFiligree.rosettes.map((geometry,i)=>(
                  <mesh key={i} name="P10ReliefRosette"
                    geometry={geometry} material={exteriorBronze} />
                ))}
                {sideFiligree.leaves.map((geometry,i)=>(
                  <mesh key={i} name="P10CastMetalLeaf"
                    geometry={geometry} material={exteriorHighlight} />
                ))}
                {ATELIER_PASS && sideFiligree.endgrain.map((geometry,i)=>(
                  <mesh key={i} name="P11SolidGiltEndgrainFerrule"
                    geometry={geometry} material={exteriorBronze} castShadow />
                ))}
              </group>
            )}
            <mesh name="P8FrontRaisedBrassRail"
              geometry={exteriorCase.outer} material={exteriorBronze} castShadow />
            <mesh name="P8FrontFineInnerBorder"
              geometry={exteriorCase.inner} material={exteriorHighlight} />
            {exteriorCase.guards.map((geometry,i)=>(
              <mesh key={i} name={`P8FrontBronzeGuard_${i}`}
                geometry={geometry} material={exteriorBronze}
                castShadow receiveShadow />
            ))}
            {exteriorCase.engravings.map((geometry,i)=>(
              <mesh key={i} name="P9RaisedGoldCornerEngraving"
                geometry={geometry} material={exteriorHighlight} castShadow />
            ))}
            {exteriorCase.endgrain.map((geometry,i)=>(
              <mesh key={i} name="P9RealGildedEndgrainLine"
                geometry={geometry} material={exteriorBronze} />
            ))}
            {[-1,1].flatMap(x=>[-1,1].flatMap(z=>
              RIVET_SEATS.map(([u,v],k)=>(
                <mesh key={`${x}_${z}_${k}`}
                  name="P8BronzeRivet" geometry={exteriorCase.rivet}
                  material={exteriorHighlight}
                  position={guardRivetPosition(x,z,u,v)}
                  castShadow />
              ))
            ))}
            {/* P13 principal ruby, seated on the astrolabe medallion. Lives
                inside THIS wing so it swings with the board when the album
                opens — wing-local coords, see ARCANE_PROFILE. */}
            {arcaneOrnament && (
              <group name="P13PrincipalRuby"
                position={[ARCANE_PROFILE.principalX, ARCANE_PROFILE.principalY, ARCANE_PROFILE.principalZ]}>
                <mesh name="P13PrincipalCollet" geometry={arcaneOrnament.principalCollet}
                  position={[0, ARCANE_PROFILE.principalColletOffsetY, 0]}
                  material={exteriorBronze} castShadow />
                <mesh name="P13PrincipalClawCrown" geometry={arcaneOrnament.principalClaw}
                  position={[0, ARCANE_PROFILE.principalClawOffsetY, 0]}
                  material={exteriorHighlight} castShadow />
                <mesh name="P13PrincipalRubyStone" geometry={arcaneOrnament.principalGem}
                  material={arcaneGemMaterial} castShadow />
              </group>
            )}
          </group>
        )}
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
          {physicalCase ? <primitive object={physicalCase.liner} attach="geometry" /> :
            <boxGeometry args={[BLOCK_W + 0.012, 0.002, BLOCK_L + 0.012]} />}
        </mesh>

        {/* Left Page Block (Verso Stack) */}
        <group
          name="LeftPageBlock"
          position={[-BLOCK_W / 2 - INNER_BLOCK_MARGIN, 0, 0]}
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
            geometry={layeredBlockGeometry}
            material={leftBlockMaterials}
            castShadow
            receiveShadow
          />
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
        {CASE_PASS && physicalCase && (
          <group name="PhysicalBackCase">
            <mesh name="BackCaseBoardSolid" geometry={physicalCase.board}
              position={[CASE_PROFILE.width/2,0,0]}
              material={[coverMaterial,caseEdgeMaterial]} receiveShadow />
            <mesh name="BackCaseInsetWelt" geometry={physicalCase.welt}
              position={[CASE_PROFILE.width/2,0,0]}
              material={caseWeltMaterial} />
          </group>
        )}
        {exteriorCase && (
          <group name="P8BackVisibleRebuiltExterior"
            position={[1 * EXTERIOR_CASE.centerFromHinge,0,0]}>
            <mesh name="P8BackLeatherShell"
              geometry={exteriorCase.shell} position={[0,exteriorShellMeshPositionY(),0]}
              material={[exteriorLeather,caseEdgeMaterial]} receiveShadow castShadow />
            {sideFiligree && (
              <group name="P10BackCoherentGoldFiligree">
                {sideFiligree.rails.map((geometry,i)=>(
                  <mesh key={i} name="P10ContinuousSideRail"
                    geometry={geometry} material={exteriorBronze} />
                ))}
                {sideFiligree.twigs.map((geometry,i)=>(
                  <mesh key={i} name="P10RaisedGoldBranch"
                    geometry={geometry} material={exteriorHighlight} />
                ))}
                {sideFiligree.rosettes.map((geometry,i)=>(
                  <mesh key={i} name="P10ReliefRosette"
                    geometry={geometry} material={exteriorBronze} />
                ))}
                {sideFiligree.leaves.map((geometry,i)=>(
                  <mesh key={i} name="P10CastMetalLeaf"
                    geometry={geometry} material={exteriorHighlight} />
                ))}
                {ATELIER_PASS && sideFiligree.endgrain.map((geometry,i)=>(
                  <mesh key={i} name="P11SolidGiltEndgrainFerrule"
                    geometry={geometry} material={exteriorBronze} castShadow />
                ))}
              </group>
            )}
            <mesh name="P8BackRaisedBrassRail"
              geometry={exteriorCase.outer} material={exteriorBronze} castShadow />
            <mesh name="P8BackFineInnerBorder"
              geometry={exteriorCase.inner} material={exteriorHighlight} />
            {exteriorCase.guards.map((geometry,i)=>(
              <mesh key={i} name={`P8BackBronzeGuard_${i}`}
                geometry={geometry} material={exteriorBronze}
                castShadow receiveShadow />
            ))}
            {exteriorCase.engravings.map((geometry,i)=>(
              <mesh key={i} name="P9RaisedGoldCornerEngraving"
                geometry={geometry} material={exteriorHighlight} castShadow />
            ))}
            {exteriorCase.endgrain.map((geometry,i)=>(
              <mesh key={i} name="P9RealGildedEndgrainLine"
                geometry={geometry} material={exteriorBronze} />
            ))}
            {[-1,1].flatMap(x=>[-1,1].flatMap(z=>
              RIVET_SEATS.map(([u,v],k)=>(
                <mesh key={`${x}_${z}_${k}`}
                  name="P8BronzeRivet" geometry={exteriorCase.rivet}
                  material={exteriorHighlight}
                  position={guardRivetPosition(x,z,u,v)}
                  castShadow />
              ))
            ))}
          </group>
        )}
        {/* Authentic Back Cover Sculpt from User's Grimoire */}
        <group
          ref={backSculptRef}
          name="BackCoverSculpt"
          position={[0, 0, 0]}
          scale={[GRIMOIRE_SCALE, GRIMOIRE_SCALE, GRIMOIRE_SCALE]}
        >
          <primitive object={backCoverMesh} />
          {closedBackCoverMesh && <primitive object={closedBackCoverMesh} />}
        </group>

        {/* Clean Italian Leather Inside Liner Pad for Page Block */}
        <mesh
          ref={rightLinerRef}
          position={[BLOCK_W / 2 + 0.003, 0.001, 0]}
          material={coverMaterial}
          castShadow
          receiveShadow
        >
          {physicalCase ? <primitive object={physicalCase.liner} attach="geometry" /> :
            <boxGeometry args={[BLOCK_W + 0.012, 0.002, BLOCK_L + 0.012]} />}
        </mesh>

        {/* Right Page Block (Recto Stack) */}
        <group
          name="RightPageBlock"
          position={[BLOCK_W / 2 + INNER_BLOCK_MARGIN, 0, 0]}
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
            geometry={layeredBlockGeometry}
            material={rightBlockMaterials}
            castShadow
            receiveShadow
          />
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
      {/* Backwards 7/8 to 5/6: left page 7 rises, page 6 lands on right */}
      <group ref={slot1GroupRef} visible={false}>
        <SkinnedDynamicPage
          anchorsRef={pageAnchorsRef}
          restingProfile={CURVED_PAPER}
          progressRef={slot1ProgRef}
          direction={-1}
          castShadow={false}
          frontTexture={album06}
          backTexture={album07}
          wingTilt={WING_TILT}
          leftHeight={dynamicLeftHeight}
          rightHeight={dynamicRightHeight}
        />
      </group>

      {/* Backwards 5/6 to 3/4: left page 5 rises, page 4 lands on right */}
      <group ref={slot2GroupRef} visible={false}>
        <SkinnedDynamicPage
          anchorsRef={pageAnchorsRef}
          restingProfile={CURVED_PAPER}
          progressRef={slot2ProgRef}
          direction={-1}
          castShadow={false}
          frontTexture={album04}
          backTexture={album05}
          wingTilt={WING_TILT}
          leftHeight={dynamicLeftHeight}
          rightHeight={dynamicRightHeight}
        />
      </group>

      {/* Backwards 3/4 to 1/2: left page 3 rises, page 2 lands on right */}
      <group ref={slot3GroupRef} visible={false}>
        <SkinnedDynamicPage
          anchorsRef={pageAnchorsRef}
          restingProfile={CURVED_PAPER}
          progressRef={slot3ProgRef}
          direction={-1}
          castShadow={false}
          frontTexture={album02}
          backTexture={album03}
          wingTilt={WING_TILT}
          leftHeight={dynamicLeftHeight}
          rightHeight={dynamicRightHeight}
        />
      </group>


      {/* =================================================================== */}
      {/* 5. INTERACTIVE POST-INTRO FLIPPING PAGE */}
      {/* =================================================================== */}
      <SkinnedDynamicPage
          anchorsRef={pageAnchorsRef}
          restingProfile={CURVED_PAPER}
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
        cornerTeaseRef={cornerTeaseRef}
        castShadow={false}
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
