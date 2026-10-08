import React, { Suspense, useMemo, useEffect, useRef, useState, useCallback } from 'react'
import * as THREE from 'three'
import { useThree, useFrame } from '@react-three/fiber'
import { useTexture, ContactShadows, useGLTF, TransformControls, OrbitControls } from '@react-three/drei'
import { GrayboxBook } from './Book/GrayboxBook'
import { ScenePropsV2 } from './ScenePropsV2'

// Master Camera Parameters (Locked Candidate B)
const CAM_POS = [0.000, 0.540, 0.880]
const CAM_TARGET = [0.000, 0.015, -0.045]
const BASE_VFOV = 19.805 // Degrees, 58mm lens on 36x20.25mm 16:9 gate

/**
 * Responsive Camera Controller guaranteeing zero drift across 16:9, 4:3, and portrait.
 * Locks horizontal FOV so the book maintains ~63% screen width occupation.
 * Supports interactive camera optical zoom.
 */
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

    camera.zoom = cameraZoom
    camera.position.set(CAM_POS[0], CAM_POS[1], CAM_POS[2])
    camera.lookAt(CAM_TARGET[0], CAM_TARGET[1], CAM_TARGET[2])
    camera.updateProjectionMatrix()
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
        const riseRatio = Math.max(0, Math.min(1, ((pose.posY ?? 18) - 18) / (133.6 - 18)))
        glowLightRef.current.intensity = 0.15 + riseRatio * 0.45 + burst * 0.5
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
        glowLightRef.current.intensity = 0.40 + (primaryBreath * 0.5 + 0.5) * 0.25 * easeFactor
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
        glowLightRef.current.intensity = 0.42
      }
    }
  })

  return (
    <>
      <pointLight
        ref={glowLightRef}
        position={[0, 0.02, 0]}
        intensity={0.45}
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
export function SceneStage({
  flipProgress = 0,
  isFlipping = false,
  isDragging = false,
  flipDirection = 1,
  cornerTease = 0,
  currentPage = 1,
  onFlip,
  rightBlockProps,
  leftBlockProps,
  onMetricsUpdate,
  // Comprehensive Studio System
  studio,
  introAnimation,
  onBookReady,
  onPropsReady,
}) {
  const { gl } = useThree()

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
  const cameraRigRef = useRef()
  const bookStackRigRef = useRef()
  const penLetterRigRef = useRef()
  const candleRigRef = useRef()
  const plantRigRef = useRef()
  const keyLightRigRef = useRef()

  // Notify introAnimation that 3D canvas and SceneStage have mounted and are ready to render
  const sceneReadySentRef = useRef(false)
  useEffect(() => {
    if (!bookRigNode || sceneReadySentRef.current) return
    sceneReadySentRef.current = true
    introAnimation?.onSceneReady?.()
    onBookReady?.()
  }, [bookRigNode, introAnimation?.onSceneReady, onBookReady])

  // Book-only Suspense resolves first. As soon as the book is mounted,
  // start background GLTF requests on the same turn instead of adding
  // 600ms (and then several more seconds in ScenePropsV2) of idle time.
  const [loadProps, setLoadProps] = useState(false)
  useEffect(() => {
    if (bookRigNode) setLoadProps(true)
  }, [bookRigNode])

  // Real-time Tone Mapping Exposure sync
  useEffect(() => {
    if (gl) {
      gl.toneMappingExposure = lighting.exposure ?? 1.18
      gl.shadowMap.enabled = true
      gl.shadowMap.type = THREE.PCFSoftShadowMap
    }
  }, [gl, lighting.exposure])

  // 1. Desk PBR Textures (Calibrated Fine Italian Walnut/Oak matching reference)
  const [woodDiff, woodNor, woodRough] = useTexture([
    '/textures/wood_desk_reference_oak_diff_2k.jpg',
    '/textures/wood_table_nor_gl_2k.jpg',
    '/textures/wood_table_rough_2k.jpg',
  ])

  // Setup wood textures matching warm golden honey oak grain
  useMemo(() => {
    woodDiff.colorSpace = THREE.SRGBColorSpace
    for (const t of [woodDiff, woodNor, woodRough]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(2.6, 2.6)
      t.rotation = Math.PI * 0.02 // Gentle natural diagonal wood grain angle
      t.center.set(0.5, 0.5)
      t.anisotropy = 16
    }
  }, [woodDiff, woodNor, woodRough])

  // Desk material with customizable tone and roughness (satin oiled finish)
  const deskMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: woodDiff,
      normalMap: woodNor,
      normalScale: new THREE.Vector2(0.20, 0.20),
      roughnessMap: woodRough,
      color: lighting.deskColor || '#ffffff',
      roughness: lighting.deskRoughness ?? 0.38,
      metalness: 0.02,
    })
  }, [woodDiff, woodNor, woodRough, lighting.deskColor, lighting.deskRoughness])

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

  // =========================================================================
  // 60 FPS RENDER RATE LIMITER & ACCURATE PERFORMANCE METRICS ENGINE
  // =========================================================================
  // Caps WebGL GPU render draw calls to strictly 60 FPS on high-refresh displays
  // (90Hz, 120Hz, 144Hz, 165Hz, 240Hz), saving GPU energy and thermal throttling.
  const lastRenderTimeRef = useRef(performance.now())
  const accumulatorRef = useRef(0)
  const targetFps = 60
  const targetInterval = 1000 / targetFps // 16.6667ms
  const minInterval = targetInterval - 1.8 // 14.86ms tolerance for 60Hz display refresh jitter

  useFrame((state) => {
    const now = performance.now()
    let delta = now - lastRenderTimeRef.current
    lastRenderTimeRef.current = now

    // Clamp large delta if window was minimized or tab was backgrounded
    if (delta > 200) delta = targetInterval
    accumulatorRef.current += delta

    if (accumulatorRef.current >= minInterval) {
      // Consume frame interval, preserving sub-millisecond precision
      accumulatorRef.current = Math.max(0, accumulatorRef.current - targetInterval)

      // 1. Perform WebGL Draw
      state.gl.render(state.scene, state.camera)

      // 2. Measure performance metrics on actual rendered frames
      if (onMetricsUpdate && gl && gl.info) {
        onMetricsUpdate({
          drawCalls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          points: gl.info.render.points,
          lines: gl.info.render.lines,
          textures: gl.info.memory.textures,
          geometries: gl.info.memory.geometries,
        })
      }
    }
  }, 1)

  const gizmoMode = viewport.gizmoMode || 'none'
  const gizmoSpace = viewport.gizmoSpace || 'local'

  return (
    <>
      <ResponsiveMasterCamera
        orbitEnabled={viewport.orbitEnabled}
        cameraZoom={viewport.cameraZoom ?? 1.0}
      />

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
        position={[
          (objects.keyLight?.posX ?? -1400) / 1000,
          (objects.keyLight?.posY ?? 1750) / 1000,
          (objects.keyLight?.posZ ?? 950) / 1000,
        ]}
        intensity={
          (lighting.keyLightIntensity ?? 3.5) * (introAnimation?.lightFactorRef?.current?.val ?? introAnimation?.keyLightFactor ?? 1.0)
        }
        color={lighting.keyLightColor ?? '#fff0db'}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.5}
        shadow-camera-far={4.5}
        shadow-camera-left={-0.75}
        shadow-camera-right={0.75}
        shadow-camera-top={0.75}
        shadow-camera-bottom={-0.75}
        shadow-bias={-0.00012}
        shadow-radius={2.0}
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

      {/* ========================================================= */}
      {/* SCENE SURFACES & SHADOWS */}
      {/* ========================================================= */}
      {/* Large Desk Plane (5m x 5m at Y=0) */}
      <mesh
        position={[0, 0, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        material={deskMat}
      >
        <planeGeometry args={[5, 5]} />
      </mesh>

      {/* Soft warm contact shadows under floating book on desk */}
      <ContactShadows
        position={[
          introAnimation?.introState === 'playing'
            ? ((introAnimation.poseRef?.current?.posX ?? 12.3) / 1000)
            : (objects.book?.posX ?? 12.3) / 1000,
          0.001,
          introAnimation?.introState === 'playing'
            ? ((introAnimation.poseRef?.current?.posZ ?? 183.1) / 1000)
            : (objects.book?.posZ ?? 183.1) / 1000,
        ]}
        opacity={
          introAnimation?.introState === 'playing'
            ? Math.max(0.35, (lighting.shadowOpacity ?? 0.46) * (1.1 - (((introAnimation.poseRef?.current?.posY ?? 18) - 18) / 200)))
            : (lighting.shadowOpacity ?? 0.46)
        }
        scale={1.2}
        resolution={256}
        frames={introAnimation?.introState === 'completed' ? 2 : 1}
        blur={
          introAnimation?.introState === 'playing'
            ? 1.0 + ((((introAnimation.poseRef?.current?.posY ?? 18) - 18) / 115) * 1.5)
            : (lighting.shadowBlur ?? 2.0)
        }
        far={0.45}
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
          {/* Unified High-Definition 3D Grimoire Album: starts closed on desk, smoothly opens with cascading page riffle */}
          <GrayboxBook
            flipProgress={flipProgress}
            isFlipping={isFlipping}
            isDragging={isDragging}
            flipDirection={flipDirection}
            cornerTease={cornerTease}
            currentPage={currentPage}
            onFlip={onFlip}
            rightBlockProps={rightBlockProps}
            leftBlockProps={leftBlockProps}
            introAnimation={introAnimation}
          />
        </group>
      </FloatingMagicBookRig>

      </Suspense>

      {/* Defer the 22MB props model until the main book is mounted. */}
      <Suspense fallback={null}>
        {loadProps && (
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
