import React, { Suspense, useMemo, useEffect, useRef, useState, useCallback } from 'react'
import * as THREE from 'three'
import { useThree, useFrame } from '@react-three/fiber'
import { Bvh, useTexture, ContactShadows, useGLTF, TransformControls, OrbitControls, Environment } from '@react-three/drei'
import { GrayboxBook } from './Book/GrayboxBook'
import { createLeafProbe } from './Book/SkinnedDynamicPage'
import { RelicStudioReflections } from './RelicStudioReflections'
import { ScenePropsV2 } from './ScenePropsV2'
import { introGlowIntensity, settledGlowIntensity } from '../utils/introLighting.js'
import { heroFraming } from '../utils/heroComposition.js'
import { isObliqueCamera, obliqueFraming, OBLIQUE_CAMERA } from '../utils/obliqueFraming.js'
import { isFrontCamera, frontFraming, FRONT_CAMERA } from '../utils/frontFraming.js'
import { loadGate, useLoadGate, compileForComposer } from '../utils/loadGate.js'
import { HEIRLOOM_PASS, heirloomCameraScale } from '../utils/heirloomPage.js'

const OBLIQUE_CAMERA_ACTIVE = typeof window !== 'undefined' && isObliqueCamera(window.location.search)
const FRONT_CAMERA_ACTIVE = typeof window !== 'undefined' && isFrontCamera(window.location.search)
import { CinematicPostFX } from './CinematicPostFX'
import { StudioAtmosphere } from './StudioAtmosphere'
import { ArcaneFX } from './ArcaneFX'
import { MagicWandIntro } from './MagicWandIntro'
import { lightingPassEnabled, P1_SHADOW, P1_BOUNCE, P2_BOUNCE, P2_KICKER } from '../utils/p1Lighting.js'
import { cinematicMoodEnabled, cinematicDofEnabled, MOOD_BOUNCE, MOOD_KICKER, MOOD_SHADOW } from '../utils/cinematicMood.js'

const P1_LIGHT_ACTIVE = typeof window !== 'undefined' && lightingPassEnabled(window.location.search)
const P2_LIGHT_ACTIVE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('lightPass') === 'p2'
const MOOD_ACTIVE = typeof window !== 'undefined' && cinematicMoodEnabled(window.location.search)
const MOOD_DOF = typeof window !== 'undefined' && cinematicDofEnabled(window.location.search)
import {
  studioLookEnabled, STUDIO_ENVIRONMENT, STUDIO_SHADOW, STUDIO_CONTACT, STUDIO_DESK_POOL,
} from '../utils/studioLook.js'

const STUDIO_ACTIVE = typeof window !== 'undefined' && studioLookEnabled(window.location.search)
const MAGIC_ACTIVE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('magicPass') === '1'

// Master Camera Parameters (Locked Candidate B)
const CAM_POS = [0.000, 0.540, 0.880]
const CAM_TARGET = [0.000, 0.015, -0.045]
const BASE_VFOV = 19.805 // Degrees, 58mm lens on 36x20.25mm 16:9 gate

/**
 * Responsive Camera Controller guaranteeing zero drift across 16:9, 4:3, and portrait.
 * Locks horizontal FOV so the book maintains ~63% screen width occupation.
 * Supports interactive camera optical zoom.
 */
const MATTE_DESK = typeof window === 'undefined' || new URLSearchParams(window.location.search).get('desk') !== 'classic'
// Offline-rendered desk plate (Blender Cycles) behind the realtime book. ?plate=0 restores the live desk and props.
const PLATE_BG = typeof window === 'undefined' || new URLSearchParams(window.location.search).get('plate') !== '0'
const PLATE_ASPECT = 16 / 9
const HERO_LOOK = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('look') === 'hero'
const RELIC_LOOK = typeof window !== 'undefined' && ['relic', 'hero'].includes(new URLSearchParams(window.location.search).get('look'))

export function ResponsiveMasterCamera({ orbitEnabled = false, cameraZoom = 1.0 }) {
  const { camera, size } = useThree()

  useEffect(() => {
    if (orbitEnabled) return // Allow OrbitControls full camera jurisdiction
    const aspect = size.width / size.height
    const targetAspect = 16 / 9

    if (aspect < targetAspect) {
      const vFovRad = (BASE_VFOV * Math.PI) / 180
      const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * targetAspect)
      const newVFov = (2 * Math.atan(Math.tan(hFovRad / 2) / aspect) * 180) / Math.PI
      camera.fov = newVFov
    } else {
      camera.fov = BASE_VFOV
    }

    // P3.1: one fixed camera treatment for *both* the cinematic and
    // interaction. Never switch camera framing at the intro handoff.
    const hero = HERO_LOOK ? heroFraming(aspect, cameraZoom) : null
    const oblique = OBLIQUE_CAMERA_ACTIVE ? obliqueFraming(aspect, cameraZoom) : null
    const front = FRONT_CAMERA_ACTIVE ? frontFraming(aspect, cameraZoom) : null
    const view = front || oblique
    camera.zoom = view ? view.zoom : hero ? hero.zoom : cameraZoom
    if (HEIRLOOM_PASS) camera.zoom *= heirloomCameraScale(aspect) // no header/pager collision
    const pos = front ? FRONT_CAMERA.position : oblique ? OBLIQUE_CAMERA.position : CAM_POS
    camera.position.set(pos[0],pos[1],pos[2])
    camera.lookAt(
      view ? view.targetX : CAM_TARGET[0],
      view ? view.targetY : hero ? hero.targetY : CAM_TARGET[1],
      view ? view.targetZ : CAM_TARGET[2]
    )
    camera.updateProjectionMatrix()
    if (typeof window !== 'undefined') {
      window.__LUMISLE_HERO_FRAMING__ = {
        active: !!hero, cameraPass: front ? 'front' : oblique ? 'oblique' : 'original',
        zoom: camera.zoom, aspect,
        targetY: view ? view.targetY : hero ? hero.targetY : CAM_TARGET[1],
        position: [...pos],
      }
    }
  }, [camera, size.width, size.height, orbitEnabled, cameraZoom])

  return null
}

/**
 * FloatingMagicBookRig:
 * Suspends the magical grimoire in mid-air with gentle organic breathing micro-animation.
 * Directly tracked by BaseBookRig which can be manipulated by TransformControls or HUD sliders.
 */
function FloatingMagicBookRig({
  children,
  bookPose,
  isGizmoDragging,
  setBookRigNode,
  introAnimation,
}) {
  const breathingRigRef = useRef()
  const glowLightRef = useRef()
  const baseRigRef = useRef()
  const breathStartTimeRef = useRef(null)

  const handleRef = useCallback((node) => {
    baseRigRef.current = node
    setBookRigNode?.(node)
    if (typeof window !== 'undefined') {
      window.__DEBUG_BASE_RIG__ = node
    }
  }, [setBookRigNode])

  // Sync BaseBookRig pose from props when not dragging gizmo and not playing intro
  useEffect(() => {
    if (!baseRigRef.current || isGizmoDragging) return
    if (introAnimation?.introState === 'playing') return

    const p = baseRigRef.current
    p.position.set(
      (bookPose?.posX ?? 12.3) / 1000,
      (bookPose?.posY ?? 133.6) / 1000,
      (bookPose?.posZ ?? 183.1) / 1000
    )
    p.rotation.set(
      THREE.MathUtils.degToRad(bookPose?.rotX ?? 50.9),
      THREE.MathUtils.degToRad(bookPose?.rotY ?? 2.8),
      THREE.MathUtils.degToRad(bookPose?.rotZ ?? -0.8)
    )
    const s = bookPose?.scale ?? 0.59
    p.scale.set(s, s, s)
  }, [
    isGizmoDragging,
    introAnimation?.introState,
    bookPose?.posX,
    bookPose?.posY,
    bookPose?.posZ,
    bookPose?.rotX,
    bookPose?.rotY,
    bookPose?.rotZ,
    bookPose?.scale,
  ])

  // Root pose must be committed BEFORE book page stacks and paper bones.
  // Negative useFrame priority preserves R3F's own renderer and sorts updates.
  // -3 book world pose -> -2 intro spread + static photo -> 0 skinned bones.
  // Real-time animation loop
  useFrame((state) => {
    if (!breathingRigRef.current || !baseRigRef.current) return

    // 1. Driving intro animation (60fps smooth interpolation)
    if (introAnimation?.introState === 'playing') {
      breathStartTimeRef.current = null
      const pose = introAnimation.poseRef?.current || introAnimation.currentPose || {}
      const burst = introAnimation.burstRef?.current?.val ?? introAnimation.burstIntensity ?? 0
      const p = baseRigRef.current
      p.position.set(
        (pose.posX ?? 12.3) / 1000,
        (pose.posY ?? 18.0) / 1000,
        (pose.posZ ?? 180.0) / 1000
      )
      p.rotation.set(
        THREE.MathUtils.degToRad(pose.rotX ?? 0),
        THREE.MathUtils.degToRad(pose.rotY ?? 0),
        THREE.MathUtils.degToRad(pose.rotZ ?? 0)
      )
      const s = pose.scale ?? 0.59
      p.scale.set(s, s, s)

      breathingRigRef.current.position.set(0, 0, 0)
      breathingRigRef.current.rotation.set(0, 0, 0)

      if (glowLightRef.current) {
        glowLightRef.current.position.set(
          p.position.x,
          Math.max(0.015, p.position.y - 0.05),
          p.position.z
        )
        glowLightRef.current.intensity = introGlowIntensity(pose.posY ?? 18, burst)
      }
      return
    }

    // 2. Interactive breathing micro-animation (intro complete)
    const breathingEnabled = bookPose?.breathingEnabled ?? true
    const breathAmp = bookPose?.breathAmp ?? 6.0
    const breathSpeed = bookPose?.breathSpeed ?? 3.9

    if (breathingEnabled && !isGizmoDragging) {
      if (breathStartTimeRef.current === null) {
        breathStartTimeRef.current = state.clock.getElapsedTime()
      }
      const elapsedBreath = Math.max(0, state.clock.getElapsedTime() - breathStartTimeRef.current)
      const cycleTime = Math.max(0.5, breathSpeed)
      const omega = (2 * Math.PI) / cycleTime

      // Smooth 2.5s ease-in envelope so breathing starts precisely at 0 with zero jerk
      const easeFactor = THREE.MathUtils.clamp(elapsedBreath / 2.5, 0, 1)

      // Primary breath begins exactly at sin(0) = 0
      const primaryBreath = Math.sin(elapsedBreath * omega)
      const secondaryHarmonic = Math.sin(elapsedBreath * omega * 2.0) * 0.10
      const breathSignal = (primaryBreath + secondaryHarmonic) * easeFactor
      const ampM = breathAmp / 1000

      breathingRigRef.current.position.y = breathSignal * ampM
      const wobbleRatio = (breathAmp / 6.0) * easeFactor
      breathingRigRef.current.rotation.x = Math.sin(elapsedBreath * omega) * 0.0075 * wobbleRatio
      breathingRigRef.current.rotation.z = Math.sin(elapsedBreath * omega * 0.65) * 0.0045 * wobbleRatio
      breathingRigRef.current.rotation.y = Math.sin(elapsedBreath * 0.5) * 0.003 * wobbleRatio

      if (glowLightRef.current && baseRigRef.current) {
        glowLightRef.current.position.set(
          baseRigRef.current.position.x,
          Math.max(0.015, baseRigRef.current.position.y - 0.05),
          baseRigRef.current.position.z
        )
        glowLightRef.current.intensity = settledGlowIntensity(bookPose?.posY ?? 94)
      }
    } else {
      breathingRigRef.current.position.set(0, 0, 0)
      breathingRigRef.current.rotation.set(0, 0, 0)
      if (glowLightRef.current && baseRigRef.current) {
        glowLightRef.current.position.set(
          baseRigRef.current.position.x,
          Math.max(0.015, baseRigRef.current.position.y - 0.05),
          baseRigRef.current.position.z
        )
        // The endpoint must match the last frame of the opening sequence:
        // the old 0.12 cut caused book/photographs to dim on completion.
        glowLightRef.current.intensity = settledGlowIntensity(bookPose?.posY ?? 94)
      }
    }
  }, -3)

  return (
    <>
      <pointLight
        name="BookGlowLight"
        ref={glowLightRef}
        position={[0, 0.02, 0]}
        intensity={introAnimation?.introState === 'playing'
          ? introGlowIntensity(introAnimation?.poseRef?.current?.posY ?? 18, 0)
          : settledGlowIntensity(bookPose?.posY ?? 94)}
        color="#ffe2ba"
        distance={0.45}
        decay={2}
      />

      <group ref={handleRef} name="BaseBookRig">
        <group ref={breathingRigRef} name="BreathingBookRig">
          {children}
        </group>
      </group>
    </>
  )
}

/**
 * SceneStage: Calibrated R3F Scene supporting Multi-Object Studio Interaction & Studio Lighting
 */

// Load oak materials in a separate Suspense boundary. An eager useTexture()
// in SceneStage suspended the WHOLE scene (including the magic book) while
// three desk JPEGs downloaded. The first usable book no longer waits on wood.
const DESK_TEXTURES = MATTE_DESK
  ? ['/textures/wood_desk_reference_oak_diff_2k.jpg','/textures/wood_table_nor_gl_2k.jpg']
  : ['/textures/wood_desk_reference_oak_diff_2k.jpg','/textures/wood_table_nor_gl_2k.jpg','/textures/wood_table_rough_2k.jpg']

function DeskSurface({ lighting }) {
  // Matte mode has roughnessMap: null. Do not request or upload its unused
  // 2K roughness texture (~0.96 MB). Classic A/B preserves all three inputs.
  const [woodDiff, woodNor, woodRough] = useTexture(DESK_TEXTURES)
  useMemo(() => {
    woodDiff.colorSpace = THREE.SRGBColorSpace
    for (const t of [woodDiff, woodNor, woodRough].filter(Boolean)) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(2.6, 2.6)
      t.rotation = Math.PI * 0.02
      t.center.set(0.5, 0.5)
      t.anisotropy = 16
    }
  }, [woodDiff, woodNor, woodRough])
  const deskMat = useMemo(() => new THREE.MeshStandardMaterial({
    map: woodDiff,
    normalMap: woodNor,
    normalScale: new THREE.Vector2(HERO_LOOK ? 0.085 : MATTE_DESK ? 0.13 : 0.20, HERO_LOOK ? 0.085 : MATTE_DESK ? 0.13 : 0.20),
    roughnessMap: MATTE_DESK ? null : woodRough,
    color: lighting.deskColor || '#ffffff',
    roughness: lighting.deskRoughness ?? 0.38,
    metalness: 0.02,
  }), [woodDiff, woodNor, woodRough, lighting.deskColor, lighting.deskRoughness])
  useEffect(() => () => deskMat.dispose(), [deskMat])
  return (
    <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={deskMat}>
      <planeGeometry args={[5, 5]} />
    </mesh>
  )
}

/**
 * Radial pool of light on the desk: a black overlay, clear under the book and
 * darker towards the edges, so the book is the brightest thing in frame.
 */
function DeskLightPool() {
  const texture = useMemo(() => {
    const size = 512
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    const half = size / 2
    const g = ctx.createRadialGradient(half, half, half * STUDIO_DESK_POOL.innerRadius, half, half, half)
    g.addColorStop(0, `rgba(8,5,3,${STUDIO_DESK_POOL.innerOpacity})`)
    g.addColorStop(0.45, `rgba(8,5,3,${STUDIO_DESK_POOL.outerOpacity * 0.35})`)
    g.addColorStop(1, `rgba(8,5,3,${STUDIO_DESK_POOL.outerOpacity})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  const [cx, cy, cz] = STUDIO_DESK_POOL.centre
  return (
    <mesh position={[cx, cy, cz]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[STUDIO_DESK_POOL.size, STUDIO_DESK_POOL.size]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/**
 * The plate is rendered from the master camera, so it hangs on the camera and
 * "covers" the view at any aspect. A ShadowMaterial plane on the desk lets the
 * realtime book still cast its shadow onto the pre-rendered wood.
 */
function PlateBackdrop() {
  const tex = useTexture('/textures/desk_plate.webp')
  const front = useRef()
  const back = useRef()
  const { camera, scene } = useThree()
  useMemo(() => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8 }, [tex])
  const DIST = 20
  useFrame(() => {
    const f = front.current, bk = back.current
    if (!f || !bk) return
    if (camera.parent !== scene) scene.add(camera)
    if (f.parent !== camera) { camera.add(f); camera.add(bk) }
    const h = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / (camera.zoom || 1)
    const w = h * camera.aspect
    // The camera locks its horizontal FOV, which is the plate's own, so the plate
    // always fits the width. Taller screens get a dark wood-toned fill behind it.
    f.scale.set(w, w / PLATE_ASPECT, 1)
    const cover = Math.max(w / PLATE_ASPECT, h)
    bk.scale.set(cover * PLATE_ASPECT * 1.15, cover * 1.15, 1)
  })
  useEffect(() => () => { for (const m of [front.current, back.current]) m?.parent?.remove(m) }, [])
  return (
    <>
      <mesh ref={back} position={[0, 0, -DIST - 0.01]} renderOrder={-1001} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#2e180d" toneMapped={false} depthWrite={false} depthTest={false} />
      </mesh>
      <mesh ref={front} position={[0, 0, -DIST]} renderOrder={-1000} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={tex} toneMapped={false} depthWrite={false} depthTest={false} />
      </mesh>
    </>
  )
}

function PlateShadowCatcher() {
  return (
    <mesh position={[0, 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[5, 5]} />
      <shadowMaterial transparent opacity={0.42} color="#1a0d05" />
    </mesh>
  )
}

function DeskFallback({ lighting }) {
  return (
    <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[5, 5]} />
      <meshStandardMaterial color={lighting.deskColor || '#846043'}
        roughness={lighting.deskRoughness ?? 0.38} metalness={0.02} />
    </mesh>
  )
}

// Marks a gate source ready once its Suspense sibling has resolved.
function GateReady({ name }) {
  useEffect(() => { loadGate.mark(name) }, [name])
  return null
}

// After every asset is in, compile the whole scene (HDRI-lit materials, lights,
// shadows) off the critical path so the first revealed frame and the cover-open
// moment never pay for shader compilation.
function GateWarmUp() {
  const { gl, scene, camera, invalidate } = useThree()
  const { ready } = useLoadGate()
  const started = useRef(false)
  const needed = ['book', 'env', 'desk', 'props']
  const all = needed.every((n) => ready.includes(n))
  useEffect(() => {
    if (!all || started.current) return
    started.current = true
    let cancelled = false
    const compile = compileForComposer(gl, scene, camera, scene)
    Promise.race([compile, new Promise((r) => setTimeout(r, 4000))]).then(() => {
      if (cancelled) return
      // The turning leaf is invisible until its first turn, and its sheet
      // shader would otherwise compile then (the cover-open hitch). Park a
      // throwaway sheet that shares the leaf's program in the scene for a few
      // frames, behind the loading screen, so every pass draws it once.
      const probe = createLeafProbe(null)
      probe.mesh.position.set(0, 0.02, 0.1)
      scene.add(probe.mesh)
      let frames = 0
      const step = () => {
        if (cancelled) return
        invalidate()
        if (++frames < 4) { requestAnimationFrame(step); return }
        scene.remove(probe.mesh)
        probe.dispose()
        loadGate.mark('warm')
      }
      requestAnimationFrame(step)
    })
    return () => { cancelled = true }
  }, [all, gl, scene, camera, invalidate])
  return null
}

export function SceneStage({
  flipProgress = 0,
  flipProgressRef,
  isFlipping = false,
  isDragging = false,
  flipDirection = 1,
  cornerTease = 0,
  cornerTeaseRef,
  currentPage = 1,
  onFlip,
  rightBlockProps,
  leftBlockProps,
  onMetricsUpdate,
  // Comprehensive Studio System
  studio,
  introAnimation,
  performanceMode = 'classic',
  disableSunShadows = false,
  disableProps: disablePropsProp = false,
  onBookReady,
  onPropsReady,
}) {
  const { gl } = useThree()
  const disableProps = disablePropsProp || PLATE_BG

  const {
    selectedTarget = 'book',
    objects = {},
    lighting = {},
    viewport = {},
    updateObjectTransform,
    setSelectedTarget,
    isGizmoDragging = false,
    setIsGizmoDragging,
  } = studio || {}

  // Local state for interactive object nodes
  const [bookRigNode, setBookRigNode] = useState(null)
  const [introAssetsStatus, setIntroAssetsStatus] = useState('loading')
  const cameraRigRef = useRef()
  const bookStackRigRef = useRef()
  const penLetterRigRef = useRef()
  const candleRigRef = useRef()
  const plantRigRef = useRef()
  const keyLightRigRef = useRef()
  const keySunRef = useRef()
  const wandLightRef = useRef()

  // The main book is available as soon as the rig mounts. Its opening
  // cinematic has a separate gate: pages 3-8 must actually be decoded.
  const bookReadySentRef = useRef(false)
  useEffect(() => {
    if (!bookRigNode || bookReadySentRef.current) return
    bookReadySentRef.current = true
    onBookReady?.()
  }, [bookRigNode, onBookReady])

  useEffect(() => {
    if (bookRigNode && introAssetsStatus !== 'loading') loadGate.mark('book')
  }, [bookRigNode, introAssetsStatus])
  useEffect(() => {
    if (!STUDIO_ACTIVE) loadGate.mark('env')
    if (disableProps) { loadGate.skipProps() }
  }, [disableProps])
  const { open: gateOpen } = useLoadGate()

  const introStartedRef = useRef(false)
  useEffect(() => {
    if (!bookRigNode || introAssetsStatus === 'loading' || !gateOpen || introStartedRef.current) return
    introStartedRef.current = true
    if (introAssetsStatus === 'ready') introAnimation?.onSceneReady?.()
    else introAnimation?.skipIntro?.()
  }, [bookRigNode, introAssetsStatus, gateOpen, introAnimation?.onSceneReady, introAnimation?.skipIntro])

  // On the performance path prioritize the entire opening book timeline,
  // before decoding five decorative GLBs or compiling their PBR textures.
  // Classic A/B retains the previous simultaneous fetch order.
  const [loadProps, setLoadProps] = useState(false)
  useEffect(() => {
    if (!bookRigNode || loadProps || disableProps) return
    // Props are part of the load gate now: fetch them right away, in parallel
    // with the book's own photo preload, so the opening starts with everything.
    const timer = setTimeout(() => setLoadProps(true), 0)
    return () => clearTimeout(timer)
  }, [bookRigNode, loadProps, disableProps])

  // Keep the shadow pipeline stable for the entire animation. Switching
  // WebGLRenderer.shadowMap.enabled at the 4s boundary flashed the whole
  // lighting rig when the previous experiment re-enabled the 1024px map.
  // Balanced mode uses a permanent smaller shadow map to reduce GPU cost
  // without an on/off transition or shader recompilation at intro completion.
  useEffect(() => {
    if (!gl) return
    gl.toneMappingExposure = lighting.exposure ?? 1.18
    // Same-load shadow-off experiment. Never toggle dynamically mid-cinematic.
    gl.shadowMap.enabled = !disableSunShadows
    gl.shadowMap.type = THREE.PCFSoftShadowMap
  }, [gl, lighting.exposure, disableSunShadows])

  // GSAP writes lightFactorRef every tick; JSX only commits on React updates.
  // Sample the live ref immediately before each 3D render, including replay
  // and completion, so brightness follows one continuous curve.
  useFrame(() => {
    if (!keySunRef.current) return
    keySunRef.current.intensity = (lighting.keyLightIntensity ?? 3.5) *
      (introAnimation?.lightFactorRef?.current?.val ??
        introAnimation?.keyLightFactor ?? 1.0)
  })
  // Use genuine Three renderer frames for the terminal photo/pose latch.
  useFrame(() => {
    introAnimation?.acknowledgeTerminalFrame?.()
  })

  // Synchronize non-book objects poses when not dragging gizmo
  useEffect(() => {
    if (isGizmoDragging) return

    const syncRig = (node, pose) => {
      if (!node || !pose) return
      node.position.set(pose.posX / 1000, pose.posY / 1000, pose.posZ / 1000)
      node.rotation.set(
        THREE.MathUtils.degToRad(pose.rotX),
        THREE.MathUtils.degToRad(pose.rotY),
        THREE.MathUtils.degToRad(pose.rotZ)
      )
      const s = pose.scale ?? 1.0
      node.scale.set(s, s, s)
    }

    syncRig(cameraRigRef.current, objects.camera)
    syncRig(bookStackRigRef.current, objects.bookStack)
    syncRig(penLetterRigRef.current, objects.penLetter)
    syncRig(candleRigRef.current, objects.candle)
    syncRig(plantRigRef.current, objects.plant)
    syncRig(keyLightRigRef.current, objects.keyLight)
  }, [isGizmoDragging, objects])

  // Find currently active node for TransformControls attachment
  const activeGizmoTarget = useMemo(() => {
    switch (selectedTarget) {
      case 'book':
        return bookRigNode
      case 'camera':
        return cameraRigRef.current
      case 'bookStack':
        return bookStackRigRef.current
      case 'penLetter':
        return penLetterRigRef.current
      case 'candle':
        return candleRigRef.current
      case 'plant':
        return plantRigRef.current
      case 'keyLight':
        return keyLightRigRef.current
      default:
        return null
    }
  }, [selectedTarget, bookRigNode])

  // Handle active Gizmo drag update
  const handleGizmoObjectChange = useCallback(() => {
    if (!activeGizmoTarget || !updateObjectTransform) return
    const p = activeGizmoTarget.position
    const r = activeGizmoTarget.rotation
    const s = activeGizmoTarget.scale
    updateObjectTransform(selectedTarget, {
      posX: Number((p.x * 1000).toFixed(1)),
      posY: Number((p.y * 1000).toFixed(1)),
      posZ: Number((p.z * 1000).toFixed(1)),
      rotX: Number(THREE.MathUtils.radToDeg(r.x).toFixed(1)),
      rotY: Number(THREE.MathUtils.radToDeg(r.y).toFixed(1)),
      rotZ: Number(THREE.MathUtils.radToDeg(r.z).toFixed(1)),
      scale: Number(s.x.toFixed(2)),
    })
  }, [activeGizmoTarget, selectedTarget, updateObjectTransform])

  // Let React Three Fiber own the WebGL render loop and frame pacing.
  // The previous manual 'useFrame(..., 1)' took over rendering and skipped
  // frames on 90/120/144Hz displays, creating visible input judder.
  useFrame(({ gl }) => {
    if (!onMetricsUpdate) return
    onMetricsUpdate({
      drawCalls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      points: gl.info.render.points,
      lines: gl.info.render.lines,
      textures: gl.info.memory.textures,
      geometries: gl.info.memory.geometries,
    })
  })


  const gizmoMode = viewport.gizmoMode || 'none'
  const gizmoSpace = viewport.gizmoSpace || 'local'

  return (
    <>
      <ResponsiveMasterCamera
        orbitEnabled={viewport.orbitEnabled}
        cameraZoom={viewport.cameraZoom ?? 1.0}
      />
      {/* Reflection environment is a one-time baked PMREM; no added live lights
          or extra per-frame shadow/draw passes. Baseline and atelier untouched. */}
      {RELIC_LOOK && <RelicStudioReflections />}
      {/* Studio look: one real HDRI for reflections/soft base light. Its own
          Suspense boundary so the 6MB .hdr never delays the first book. */}
      {STUDIO_ACTIVE && (
        <Suspense fallback={null}>
          <Environment
            files={STUDIO_ENVIRONMENT.file}
            environmentIntensity={STUDIO_ENVIRONMENT.intensity}
            environmentRotation={[0, STUDIO_ENVIRONMENT.rotationY, 0]}
          />
          <GateReady name="env" />
        </Suspense>
      )}

      {/* Free 360° Orbit Camera (when enabled by user in HUD panel) */}
      {viewport.orbitEnabled && (
        <OrbitControls
          makeDefault
          enabled={!isGizmoDragging}
          target={[
            (objects.book?.posX ?? -18.9) / 1000,
            (objects.book?.posY ?? 139.9) / 1000,
            (objects.book?.posZ ?? 178.6) / 1000,
          ]}
          enableDamping
          dampingFactor={0.05}
          maxPolarAngle={Math.PI / 2 + 0.05}
        />
      )}

      {/* ========================================================= */}
      {/* STUDIO LIGHTING RIG */}
      {/* ========================================================= */}
      {/* 1. Key Sun Light (Warm diagonal window sunlight beam) */}
      <directionalLight
        name="CinematicKeySun"
        ref={keySunRef}
        position={[
          (objects.keyLight?.posX ?? -1400) / 1000,
          (objects.keyLight?.posY ?? 1750) / 1000,
          (objects.keyLight?.posZ ?? 950) / 1000,
        ]}
        intensity={lighting.keyLightIntensity ?? 3.5}
        color={lighting.keyLightColor ?? '#fff0db'}
        castShadow={!disableSunShadows}
        shadow-mapSize={STUDIO_ACTIVE && performanceMode === 'classic'
          ? [STUDIO_SHADOW.mapSize, STUDIO_SHADOW.mapSize]
          : performanceMode === 'classic' || MOOD_ACTIVE
            ? [MOOD_SHADOW.mapSize, MOOD_SHADOW.mapSize]
            : [STUDIO_ACTIVE ? 1024 : 512, STUDIO_ACTIVE ? 1024 : 512]}
        shadow-camera-near={0.5}
        shadow-camera-far={4.5}
        shadow-camera-left={STUDIO_ACTIVE ? -STUDIO_SHADOW.halfExtent : P1_LIGHT_ACTIVE ? -P1_SHADOW.cameraHalfExtent : -0.75}
        shadow-camera-right={STUDIO_ACTIVE ? STUDIO_SHADOW.halfExtent : P1_LIGHT_ACTIVE ? P1_SHADOW.cameraHalfExtent : 0.75}
        shadow-camera-top={STUDIO_ACTIVE ? STUDIO_SHADOW.halfExtent : P1_LIGHT_ACTIVE ? P1_SHADOW.cameraHalfExtent : 0.75}
        shadow-camera-bottom={STUDIO_ACTIVE ? -STUDIO_SHADOW.halfExtent : P1_LIGHT_ACTIVE ? -P1_SHADOW.cameraHalfExtent : -0.75}
        shadow-bias={STUDIO_ACTIVE ? STUDIO_SHADOW.bias : P1_LIGHT_ACTIVE ? P1_SHADOW.bias : -0.00012}
        shadow-normalBias={STUDIO_ACTIVE ? STUDIO_SHADOW.normalBias : P1_LIGHT_ACTIVE ? P1_SHADOW.normalBias : 0}
        shadow-radius={STUDIO_ACTIVE ? STUDIO_SHADOW.radius : P1_LIGHT_ACTIVE ? P1_SHADOW.radius : 2.0}
      />

      {/* 2. Side Warm Fill Light */}
      <directionalLight
        position={lighting.fillLightPos || [1.8, 1.2, 0.5]}
        intensity={lighting.fillLightIntensity ?? 0.60}
        color={lighting.fillLightColor ?? '#ffe9d2'}
      />

      {/* 3. Rim Highlight */}
      <directionalLight
        position={lighting.rimLightPos || [-0.3, 1.5, -1.2]}
        intensity={lighting.rimLightIntensity ?? 1.15}
        color={lighting.rimLightColor ?? '#fff4e0'}
      />

      {/* 4. Hemisphere Light: Room ambient sky + Honey Walnut Desk reflection */}
      <hemisphereLight
        color={lighting.skyColor || '#fff1de'}
        groundColor={lighting.groundColor || '#6c4728'}
        intensity={(lighting.ambientIntensity ?? 0.62) * 0.72}
      />

      {/* 5. Ambient Fill Light: Gentle shadow lift without washing out contrast */}
      <ambientLight
        color={lighting.keyLightColor || '#ffe2ba'}
        intensity={(lighting.ambientIntensity ?? 0.62) * 0.28}
      />

      {/* P1: one inexpensive unshadowed wood/gold bounce, no extra shadow pass. */}
      {P1_LIGHT_ACTIVE && <pointLight
        name="P1WarmTableBounce"
        visible={!STUDIO_ACTIVE}
        position={MOOD_ACTIVE ? MOOD_BOUNCE.position : (P2_LIGHT_ACTIVE ? P2_BOUNCE.position : P1_BOUNCE.position)}
        intensity={MOOD_ACTIVE ? MOOD_BOUNCE.intensity : (P2_LIGHT_ACTIVE ? P2_BOUNCE.intensity : P1_BOUNCE.intensity)}
        color={MOOD_ACTIVE ? MOOD_BOUNCE.color : (P2_LIGHT_ACTIVE ? P2_BOUNCE.color : P1_BOUNCE.color)}
        distance={MOOD_ACTIVE ? MOOD_BOUNCE.distance : (P2_LIGHT_ACTIVE ? P2_BOUNCE.distance : P1_BOUNCE.distance)}
        decay={MOOD_ACTIVE ? MOOD_BOUNCE.decay : (P2_LIGHT_ACTIVE ? P2_BOUNCE.decay : P1_BOUNCE.decay)}
      />}

      {/* Mood: own cheap unshadowed kicker; never piggybacks on P2 activation. */}
      {MOOD_ACTIVE && <pointLight name="MoodSculptKicker"
        position={MOOD_KICKER.position} intensity={MOOD_KICKER.intensity}
        color={MOOD_KICKER.color} distance={MOOD_KICKER.distance} decay={MOOD_KICKER.decay} />}

      {(P2_LIGHT_ACTIVE && !MOOD_ACTIVE) && <pointLight name="P2SculptKicker"
        position={P2_KICKER.position} intensity={P2_KICKER.intensity}
        color={P2_KICKER.color} distance={P2_KICKER.distance} decay={P2_KICKER.decay} />}
      {/* ========================================================= */}
      {/* SCENE SURFACES & SHADOWS */}
      {/* ========================================================= */}
      {/* Do not block the hero book on 2K desk map decoding. */}
      {PLATE_BG ? (
        <Suspense fallback={null}>
          <PlateBackdrop />
          <PlateShadowCatcher />
          <GateReady name="desk" />
        </Suspense>
      ) : (
      <Suspense fallback={<DeskFallback lighting={lighting} />}>
        <DeskSurface lighting={lighting} />
        <GateReady name="desk" />
      </Suspense>
      )}
      <GateWarmUp />
      {STUDIO_ACTIVE && !PLATE_BG && <DeskLightPool />}
      {STUDIO_ACTIVE && performanceMode !== 'classic' && <StudioAtmosphere />}

      {/* Soft warm contact shadows under floating book on desk */}
      <ContactShadows
        position={[
          (objects.book?.posX ?? 12.3) / 1000, 0.001,
          (objects.book?.posZ ?? 183.1) / 1000,
        ]}
        opacity={STUDIO_ACTIVE ? STUDIO_CONTACT.opacity : (lighting.shadowOpacity ?? 0.46)}
        scale={STUDIO_ACTIVE ? STUDIO_CONTACT.scale : 1.2}
        resolution={STUDIO_ACTIVE ? STUDIO_CONTACT.resolution : MOOD_ACTIVE ? MOOD_SHADOW.contactShadowsResolution : 256}
        frames={STUDIO_ACTIVE ? Infinity : 2}
        blur={STUDIO_ACTIVE ? STUDIO_CONTACT.blur : (lighting.shadowBlur ?? 2.0)}
        far={STUDIO_ACTIVE ? STUDIO_CONTACT.far : 0.45}
        color="#2a180c"
      />

      {/* ========================================================= */}
      {/* INTERACTIVE SCENE OBJECTS */}
      {/* ========================================================= */}
      <Suspense fallback={null}>
      {/* 1. Main Magic Grimoire */}
      <FloatingMagicBookRig
        bookPose={objects.book}
        isGizmoDragging={isGizmoDragging}
        setBookRigNode={setBookRigNode}
        introAnimation={introAnimation}
      >
        <group
          onClick={(e) => {
            e.stopPropagation()
            setSelectedTarget?.('book')
          }}
        >
          <Bvh firstHitOnly>
          {/* Unified High-Definition 3D Grimoire Album: starts closed on desk, smoothly opens with cascading page riffle */}
          <GrayboxBook
            flipProgress={flipProgress}
            flipProgressRef={flipProgressRef}
            isFlipping={isFlipping}
            isDragging={isDragging}
            flipDirection={flipDirection}
            cornerTease={cornerTease}
            cornerTeaseRef={cornerTeaseRef}
            currentPage={currentPage}
            onFlip={onFlip}
            rightBlockProps={rightBlockProps}
            leftBlockProps={leftBlockProps}
            introAnimation={introAnimation}
            onIntroAssetsStatus={setIntroAssetsStatus}
          />
          </Bvh>
        </group>
      </FloatingMagicBookRig>

      </Suspense>

      {/* Defer the 22MB props model until the main book is mounted. */}
      <Suspense fallback={null}>
        {loadProps && !disableProps && (
          <Bvh firstHitOnly>
          <ScenePropsV2
            cameraRigRef={cameraRigRef}
            bookStackRigRef={bookStackRigRef}
            penLetterRigRef={penLetterRigRef}
            candleRigRef={candleRigRef}
            plantRigRef={plantRigRef}
            setSelectedTarget={setSelectedTarget}
            objects={objects}
            onPropsReady={onPropsReady}
          />
          </Bvh>
        )}
      </Suspense>

      {/* 7. Key Sun Light Position Rig (Visible sphere handle when selected) */}
      <group
        ref={keyLightRigRef}
        name="KeyLightRig"
        onClick={(e) => {
          e.stopPropagation()
          setSelectedTarget?.('keyLight')
        }}
      >
        {selectedTarget === 'keyLight' && (
          <mesh>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshBasicMaterial color={lighting.keyLightColor || '#ffe2ba'} />
          </mesh>
        )}
      </group>

      {/* ========================================================= */}
      {/* CINEMATIC ATMOSPHERE / ARCANE BLOOM */}
      {/* Must stay last: the composer owns the final render pass. */}
      {/* ========================================================= */}
      {(MOOD_ACTIVE || MAGIC_ACTIVE || STUDIO_ACTIVE) && (
        <CinematicPostFX dof={MOOD_DOF} studio={STUDIO_ACTIVE && !MOOD_ACTIVE}
          bloomOnly={MAGIC_ACTIVE && !MOOD_ACTIVE && !STUDIO_ACTIVE} />
      )}
      {MAGIC_ACTIVE && <ArcaneFX />}
      {/* Permanent: light count must never change mid-session (full recompile). */}
      <pointLight ref={wandLightRef} name="WandTipLight" color="#ffc27a" intensity={0} distance={0.4} decay={2} />
      {introAnimation?.introState === 'playing' && introAnimation?.wandRef && (
        <MagicWandIntro introAnimation={introAnimation} tipLightRef={wandLightRef} />
      )}

      {/* ========================================================= */}
      {/* UNIFIED 3D TRANSFORM GIZMO */}
      {/* ========================================================= */}
      {activeGizmoTarget && gizmoMode !== 'none' && (
        <TransformControls
          object={activeGizmoTarget}
          mode={gizmoMode}
          space={gizmoSpace}
          size={0.65}
          onMouseDown={() => setIsGizmoDragging?.(true)}
          onMouseUp={() => setIsGizmoDragging?.(false)}
          onObjectChange={handleGizmoObjectChange}
        />
      )}
    </>
  )
}
