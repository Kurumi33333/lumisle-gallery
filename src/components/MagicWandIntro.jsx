import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import {
  WAND_BODY, WAND_TOUCH, circlePoint, trailBrightness,
} from '../utils/wandIntro.js'

const TRAIL_POINTS = 520
const SPARK_COUNT = 56
const HOT = new THREE.Color(2.4, 1.6, 0.7) // >1: survives tone mapping into bloom
const COOL = new THREE.Color(1.6, 0.9, 0.35)

function makeGlowTexture() {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const wandDirection = new THREE.Vector3(...WAND_BODY.direction).normalize()
const yAxis = new THREE.Vector3(0, 1, 0)
const wandQuaternion = new THREE.Quaternion().setFromUnitVectors(yAxis, wandDirection)

/**
 * A wand traces a glowing sigil in the air above the closed album, then taps
 * towards the cover with a flash of light. It never touches the desk or the book. Everything is driven by `introAnimation.wandRef`
 * (written by the GSAP timeline): appear / draw / ring / shock, each 0..1.
 *
 * Self-contained: no models, no extra textures, one point light and a handful
 * of additive sprites. Mounted only while the intro plays.
 */
export function MagicWandIntro({ introAnimation, tipLightRef: sharedTipLight }) {
  const { invalidate } = useThree()
  const wandRef = useRef()
  const ownTipLight = useRef()
  // The light lives in SceneStage for the whole session: adding or removing a
  // light changes every material's shader key and recompiles the entire scene
  // (a visible hitch at the intro start and again when the wand leaves).
  const tipLightRef = sharedTipLight || ownTipLight
  useEffect(() => () => { if (tipLightRef.current) tipLightRef.current.intensity = 0 }, [tipLightRef])
  const tipGlowRef = useRef()
  const flashRef = useRef()
  const glow = useMemo(makeGlowTexture, [])

  const trailPositions = useMemo(() => {
    const array = new Float32Array(TRAIL_POINTS * 3)
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const p = circlePoint(i / (TRAIL_POINTS - 1))
      array.set(p, i * 3)
    }
    return array
  }, [])
  const trailColors = useMemo(() => new Float32Array(TRAIL_POINTS * 3), [])
  const trailGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3))
    g.setAttribute('color', new THREE.BufferAttribute(trailColors, 3))
    return g
  }, [trailPositions, trailColors])

  // Embers drift up from random spots along the stroke.
  const sparkSeeds = useMemo(() => Array.from({ length: SPARK_COUNT }, (_, i) => ({
    at: ((i * 0.6180339) % 1),
    speed: 0.35 + ((i * 0.37) % 0.5),
    phase: (i * 0.173) % 1,
    drift: ((i * 0.911) % 1) - 0.5,
  })), [])
  const sparkPositions = useMemo(() => new Float32Array(SPARK_COUNT * 3), [])
  const sparkColors = useMemo(() => new Float32Array(SPARK_COUNT * 3), [])
  const sparkGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3))
    g.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3))
    return g
  }, [sparkPositions, sparkColors])

  const tmp = useMemo(() => new THREE.Color(), [])

  useFrame((state) => {
    const wand = introAnimation?.wandRef?.current
    if (!wand) return
    const { appear = 0, draw = 0, ring = 1, shock = 0 } = wand
    const time = state.clock.getElapsedTime()

    // --- trail ---------------------------------------------------------
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const b = trailBrightness(i, TRAIL_POINTS, draw) * ring
      tmp.copy(COOL).lerp(HOT, b > 0 ? Math.min(1, b) : 0).multiplyScalar(b)
      trailColors[i * 3] = tmp.r
      trailColors[i * 3 + 1] = tmp.g
      trailColors[i * 3 + 2] = tmp.b
    }
    trailGeometry.attributes.color.needsUpdate = true

    // --- embers --------------------------------------------------------
    for (let i = 0; i < SPARK_COUNT; i++) {
      const s = sparkSeeds[i]
      const age = (time * s.speed + s.phase) % 1
      const reach = Math.min(s.at, Math.max(draw, 0.0001))
      const base = circlePoint(draw > 0 ? reach : 0)
      sparkPositions[i * 3] = base[0] + s.drift * 0.03 * age
      sparkPositions[i * 3 + 1] = base[1] + age * 0.07
      sparkPositions[i * 3 + 2] = base[2] + s.drift * 0.03 * age * 0.6
      const alive = draw > 0.02 ? (1 - age) * (1 - age) * ring : 0
      sparkColors[i * 3] = 2.6 * alive
      sparkColors[i * 3 + 1] = 1.6 * alive
      sparkColors[i * 3 + 2] = 0.7 * alive
    }
    sparkGeometry.attributes.position.needsUpdate = true
    sparkGeometry.attributes.color.needsUpdate = true

    // --- wand + tip ----------------------------------------------------
    // Stroke first; then a quick tap down towards the cover (stopping above it)
    // and back, which is where the flash blooms.
    const stroke = circlePoint(Math.max(draw, 0))
    const strike = shock > 0 && shock < 1 ? Math.sin(Math.min(1, shock * 4) * Math.PI) : 0
    const tip = [
      stroke[0] + (WAND_TOUCH.point[0] - stroke[0]) * strike,
      stroke[1] + (WAND_TOUCH.point[1] - stroke[1]) * strike,
      stroke[2] + (WAND_TOUCH.point[2] - stroke[2]) * strike,
    ]
    if (wandRef.current) {
      // Before the stroke it hovers at the start point; afterwards it rises
      // away (appear -> 0) while keeping its orientation.
      const lift = (1 - appear) * 0.05
      wandRef.current.position.set(tip[0], tip[1] + lift, tip[2])
      wandRef.current.visible = appear > 0.001
      wandRef.current.scale.setScalar(0.85 + appear * 0.15)
      wandRef.current.traverse((o) => {
        if (o.material && o.material.userData.wand) o.material.opacity = appear
      })
    }
    if (tipLightRef.current) {
      tipLightRef.current.position.set(tip[0], tip[1] + 0.02, tip[2])
      tipLightRef.current.intensity = appear * (0.06 + 0.12 * (draw > 0 && draw < 1 ? 1 : 0.4))
    }
    if (tipGlowRef.current) {
      tipGlowRef.current.position.set(tip[0], tip[1], tip[2])
      const pulse = 1 + 0.15 * Math.sin(time * 18)
      tipGlowRef.current.scale.setScalar(0.028 * pulse * appear)
      tipGlowRef.current.material.opacity = appear
    }

    // --- flash: a soft bloom of light hovering over the cover -----------
    if (flashRef.current) {
      const on = shock > 0.001 && shock < 0.999
      flashRef.current.visible = on
      const k = Math.sin(Math.min(1, shock) * Math.PI)
      flashRef.current.scale.setScalar(0.04 + shock * 0.22)
      flashRef.current.material.opacity = on ? k : 0
    }

    invalidate()
  })

  return (
    <group name="MagicWandIntro">
      <points geometry={trailGeometry} renderOrder={3} frustumCulled={false}>
        <pointsMaterial
          map={glow} vertexColors size={0.016} sizeAttenuation transparent
          depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}
        />
      </points>
      <points geometry={sparkGeometry} renderOrder={3} frustumCulled={false}>
        <pointsMaterial
          map={glow} vertexColors size={0.016} sizeAttenuation transparent
          depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}
        />
      </points>

      <sprite ref={flashRef} position={WAND_TOUCH.point} renderOrder={4} visible={false}>
        <spriteMaterial map={glow} color={new THREE.Color(2.6, 1.7, 0.7)} transparent opacity={0}
          depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>

      {!sharedTipLight && <pointLight ref={ownTipLight} color="#ffc27a" intensity={0} distance={0.4} decay={2} />}
      <sprite ref={tipGlowRef} renderOrder={4}>
        <spriteMaterial map={glow} color={new THREE.Color(2.2, 1.5, 0.7)} transparent opacity={0}
          depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>

      {/* Wand: the group origin is the tip; the shaft extends toward the hand. */}
      <group ref={wandRef} visible={false}>
        <group quaternion={wandQuaternion}>
          {/* tapered shaft: thin end at the tip (local -Y), handle at +Y */}
          <mesh position={[0, WAND_BODY.length / 2, 0]}>
            <cylinderGeometry args={[0.0058, 0.0022, WAND_BODY.length, 16]} />
            <meshStandardMaterial color="#4a2c18" roughness={0.45} metalness={0.05}
              transparent userData={{ wand: true }} />
          </mesh>
          <mesh position={[0, 0.007, 0]}>
            <cylinderGeometry args={[0.0029, 0.0026, 0.014, 16]} />
            <meshStandardMaterial color="#d8b25a" roughness={0.3} metalness={0.9}
              transparent userData={{ wand: true }} />
          </mesh>
          <mesh position={[0, WAND_BODY.length * 0.72, 0]}>
            <cylinderGeometry args={[0.0059, 0.0059, 0.006, 16]} />
            <meshStandardMaterial color="#d8b25a" roughness={0.3} metalness={0.9}
              transparent userData={{ wand: true }} />
          </mesh>
          <mesh position={[0, WAND_BODY.length + 0.0015, 0]}>
            <sphereGeometry args={[0.0068, 16, 12]} />
            <meshStandardMaterial color="#d8b25a" roughness={0.3} metalness={0.9}
              transparent userData={{ wand: true }} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
