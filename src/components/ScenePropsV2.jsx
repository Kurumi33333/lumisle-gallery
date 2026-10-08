import React, { Suspense, useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'

/**
 * ScenePropsV2 — independent PBR props, native 1K material sets, grounded poses.
 *
 * Coordinates:
 * - +Y is up; tabletop is y=0 (SceneStage desk plane).
 * - -Z is farther from the camera; +Z is toward the foreground.
 * - Each normalized source is centered horizontally and grounded with Box3.
 * - The studio's per-object group is authoritative for world position/rotation.
 *
 * Avoid loading scene_props_calibrated.glb: it consolidated unrelated assets,
 * re-tinted their materials, and contained ambiguous nested local transforms.
 */

const SRC = Object.freeze({
  camera: '/models/camera/Camera_01_v2.gltf',
  books: '/models/books/book_encyclopedia_set_01_v2.gltf',
  pen: '/models/stationery/stationery_supplies_v2.gltf',
  candle: '/models/candleholder/brass_candleholder_01_v2.gltf',
  branches: '/models/plant/potted_plant_01_v2.gltf',
  card: '/models/postcards/postcard_set_01_v2.gltf',
})

const DEFAULT_POSE = { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scale: 1 }
const DEG = Math.PI / 180

function poseProps(pose = DEFAULT_POSE) {
  return {
    position: [(pose.posX ?? 0) / 1000, (pose.posY ?? 0) / 1000, (pose.posZ ?? 0) / 1000],
    rotation: [(pose.rotX ?? 0) * DEG, (pose.rotY ?? 0) * DEG, (pose.rotZ ?? 0) * DEG],
    scale: pose.scale ?? 1,
  }
}

/**
 * Extract the named objects from an independent authored asset. The original
 * glTF library's scene graph is not modified or shared between instances.
 * Rotate into Y-up tabletop space, then scale uniformly and seat at y=0.
 */
function buildAssetPivot(scene, selection, orient, fitAxis, targetSize) {
  const model = new THREE.Group()
  for (const name of selection.split('|')) {
    const source = scene.getObjectByName(name)
    if (!source) {
      console.warn('[ScenePropsV2] Missing authored object:', name)
      continue
    }
    // Some authoring packs contain gallery-layout translations on each object.
    // Those must not leak into our world-space scene.
    const instance = source.clone(true)
    instance.position.set(0, 0, 0)
    model.add(instance)
  }
  if (!model.children.length) return model

  const oriented = new THREE.Group()
  oriented.rotation.set(orient[0], orient[1], orient[2])
  oriented.add(model)
  oriented.updateMatrixWorld(true)

  const bounds = new THREE.Box3().setFromObject(oriented)
  const size = bounds.getSize(new THREE.Vector3())
  const component = fitAxis === 'height' ? size.y :
    fitAxis === 'width' ? size.x : Math.max(size.x, size.z)
  if (component > 0) oriented.scale.setScalar(targetSize / component)
  oriented.updateMatrixWorld(true)
  bounds.setFromObject(oriented)
  const center = bounds.getCenter(new THREE.Vector3())
  oriented.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z))

  model.traverse((object) => {
    if (!object.isMesh) return
    object.castShadow = true
    object.receiveShadow = true
    // Preserve GLTF PBR materials, baseColor, roughness, alpha and textures.
    for (const mat of (Array.isArray(object.material) ? object.material : [object.material])) {
      if (!mat) continue
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
        if (mat[key]) mat[key].anisotropy = Math.min(8, mat[key].anisotropy || 8)
      }
    }
  })
  return oriented
}

function PBRAsset({ asset, names, orient = [0, 0, 0], fitAxis = 'maxHorizontal', size }) {
  const { scene } = useGLTF(asset)
  const object = useMemo(
    () => buildAssetPivot(scene, names, orient, fitAxis, size),
    [scene, names, orient[0], orient[1], orient[2], fitAxis, size]
  )
  return <primitive object={object} />
}

function StudioRig({ target, reference, pose, onPick, children }) {
  return (
    <group
      ref={reference}
      name={target + 'Rig'}
      {...poseProps(pose)}
      onClick={(event) => {
        event.stopPropagation()
        onPick?.(target)
      }}
    >
      {children}
    </group>
  )
}

function HorizontalBookStack() {
  return (
    <>
      {/* Individually grounded antique volumes, no vertical-standing gallery layout. */}
      <group rotation={[0, -0.12, 0]}>
        <PBRAsset asset={SRC.books} names="book_encyclopedia_set_01_book01"
          orient={[0, 0, -Math.PI / 2]} fitAxis="width" size={0.246} />
      </group>
      <group position={[0.017, 0.039, -0.010]} rotation={[0, 0.18, 0]}>
        <PBRAsset asset={SRC.books} names="book_encyclopedia_set_01_book08"
          orient={[0, 0, -Math.PI / 2]} fitAxis="width" size={0.236} />
      </group>
      <group position={[-0.014, 0.076, 0.007]} rotation={[0, -0.08, 0]}>
        <PBRAsset asset={SRC.books} names="book_encyclopedia_set_01_book14"
          orient={[0, 0, -Math.PI / 2]} fitAxis="width" size={0.236} />
      </group>
    </>
  )
}

function Parchment() {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 512
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#d9be91'
      ctx.fillRect(0, 0, 768, 512)
      const gradient = ctx.createRadialGradient(350, 210, 40, 360, 250, 550)
      gradient.addColorStop(0, '#f3dfb8')
      gradient.addColorStop(1, 'rgba(134,88,47,0.35)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 768, 512)
      ctx.strokeStyle = 'rgba(75,47,29,0.50)'
      ctx.lineWidth = 1.4
      for (let line = 0; line < 8; line++) {
        const y = 85 + line * 43
        ctx.beginPath()
        ctx.moveTo(75, y)
        for (let x = 95; x <= (line === 7 ? 420 : 680); x += 9) {
          const curve = Math.sin(x * 0.041 + line * 2.1) * 3 +
            Math.sin(x * 0.12 + line) * 1.2
          ctx.lineTo(x, y + curve)
        }
        ctx.stroke()
      }
      ctx.font = 'italic 34px Georgia, serif'
      ctx.fillStyle = 'rgba(75,47,29,0.65)'
      ctx.fillText('Florence, 2023', 410, 449)
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    return texture
  }, [])
  return (
    <>
      <mesh position={[-0.016, 0.0015, 0.013]} rotation={[-Math.PI/2, 0, -0.08]} receiveShadow castShadow>
        <planeGeometry args={[0.225, 0.151]} />
        <meshStandardMaterial color="#bea178" roughness={0.96} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.0028, 0]} rotation={[-Math.PI/2, 0, 0.06]} receiveShadow castShadow>
        <planeGeometry args={[0.230, 0.153]} />
        <meshStandardMaterial map={map} roughness={0.94} side={THREE.DoubleSide} />
      </mesh>
    </>
  )
}

function Stationery() {
  return (
    <>
      <group position={[0, 0.001, 0]} rotation={[0, 0.1, 0]}>
        <Parchment />
      </group>
      <group position={[0.021, 0.006, 0.069]} rotation={[0, 0.32, 0]}>
        <PBRAsset asset={SRC.pen} names="stationery_supplies_pen_fancy"
          fitAxis="maxHorizontal" size={0.175} />
      </group>
    </>
  )
}

function OliveVase() {
  const profile = useMemo(() => [
    [0.000, 0.000], [0.016, 0.001], [0.022, 0.012],
    [0.027, 0.034], [0.025, 0.057], [0.019, 0.076],
    [0.021, 0.081], [0.021, 0.084],
  ].map(([x,y]) => new THREE.Vector2(x, y)), [])
  return (
    <>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[profile, 32]} />
        <meshPhysicalMaterial color="#836034" metalness={0.65} roughness={0.30}
          clearcoat={0.25} clearcoatRoughness={0.45} />
      </mesh>
      <group position={[0, 0.060, 0]} rotation={[0, -0.40, 0.73]}>
        {/* Original 1K organic leaf/branch PBR maps, excluding plastic nursery pot. */}
        <PBRAsset asset={SRC.branches}
          names="potted_plant_01_stem|potted_plant_01_leaves"
          fitAxis="height" size={0.235} />
      </group>
    </>
  )
}

export function ScenePropsV2({
  cameraRigRef, bookStackRigRef, penLetterRigRef, candleRigRef, plantRigRef,
  setSelectedTarget, objects = {},
}) {
  // Avoid a burst of five PBR model/material initializations immediately
  // after the hero book: bring peripheral objects online in priority order.
  const [phase, setPhase] = useState(0)
  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 550),
      setTimeout(() => setPhase(2), 1350),
      setTimeout(() => setPhase(3), 2450),
      setTimeout(() => setPhase(4), 3500),
    ]
    return () => timers.forEach(clearTimeout)
  }, [])
  return (
    <>
      <StudioRig target="camera" reference={cameraRigRef} pose={objects.camera} onPick={setSelectedTarget}>
        {phase >= 3 && <Suspense fallback={null}>
          <group rotation={[0, -0.12, 0]}>
            <PBRAsset asset={SRC.camera} names="Camera_01|Camera_01_strap"
              fitAxis="maxHorizontal" size={0.174} />
          </group>
        </Suspense>}
      </StudioRig>

      <StudioRig target="bookStack" reference={bookStackRigRef} pose={objects.bookStack} onPick={setSelectedTarget}>
        {phase >= 1 && <Suspense fallback={null}><HorizontalBookStack /></Suspense>}
      </StudioRig>

      <StudioRig target="penLetter" reference={penLetterRigRef} pose={objects.penLetter} onPick={setSelectedTarget}>
        <Parchment />
        {phase >= 2 && <Suspense fallback={null}>
          <group position={[0.051, 0.006, -0.024]} rotation={[0, -0.42, 0]}>
            <PBRAsset asset={SRC.pen} names="stationery_supplies_pen_fancy"
              fitAxis="maxHorizontal" size={0.140} />
          </group>
        </Suspense>}
      </StudioRig>

      <StudioRig target="candle" reference={candleRigRef} pose={objects.candle} onPick={setSelectedTarget}>
        {phase >= 4 && <Suspense fallback={null}>
          <PBRAsset asset={SRC.candle} names="brass_candleholder_01"
            fitAxis="height" size={0.195} />
        </Suspense>}
      </StudioRig>

      <StudioRig target="plant" reference={plantRigRef} pose={objects.plant} onPick={setSelectedTarget}>
        {phase >= 3 && <Suspense fallback={null}><OliveVase /></Suspense>}
      </StudioRig>
    </>
  )
}
