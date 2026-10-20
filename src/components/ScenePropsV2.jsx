import React, { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { OliveSprigs } from './OliveSprigs'
import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { loadGate, compileForComposer } from '../utils/loadGate.js'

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
  camera: '/models/camera/Camera_01_v2.meshopt.glb',
  books: '/models/books/book_encyclopedia_set_01_v2.meshopt.glb',
  pen: '/models/stationery/stationery_supplies_v2.meshopt.glb',
  candle: '/models/candleholder/brass_candleholder_01_v2.meshopt.glb',
  branches: '/models/plant/potted_plant_01_v2.meshopt.glb',
  antiqueVessel: '/models/vase/brass_vase_03/brass_vase_03_v2.meshopt.glb',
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
    // The camera body self-shadows into a hatched acne pattern under the key
    // (bright/dark stripes on its underside); it is too small to need it.
    object.receiveShadow = object.material?.name !== 'Camera_01_body'
    // The authored flame is an opaque black card with a flame photo on it.
    // Lit, the black card catches the key light and reads as a grey square;
    // additive and unlit, only the flame itself remains.
    if (object.material?.name === 'brass_candleholders_flame') {
      object.material = new THREE.MeshBasicMaterial({
        name: 'brass_candleholders_flame',
        map: object.material.map,
        side: THREE.DoubleSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
      object.castShadow = false
      object.receiveShadow = false
      return
    }
    // Preserve GLTF PBR materials, baseColor, roughness, alpha and textures.
    for (const mat of (Array.isArray(object.material) ? object.material : [object.material])) {
      if (!mat) continue
      // A mirror-smooth GGX lobe under the studio key/HDRI blows out to flat
      // white patches (camera strap, lens, flame holder); keep a floor.
      if (mat.roughness !== undefined) {
        mat.roughness = Math.max(mat.roughness, MIN_PROP_ROUGHNESS)
      }
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
        if (mat[key]) mat[key].anisotropy = Math.min(8, mat[key].anisotropy || 8)
      }
    }
  })
  return oriented
}

const MIN_PROP_ROUGHNESS = 0.3
// Material.clone() does not carry onBeforeCompile, so this runs on the clones.
function guardPropShader(mat) {
  if (mat.roughness === undefined || mat.isMeshBasicMaterial) return
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      // roughness is a multiplier of the roughnessMap; floor the product too.
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
 roughnessFactor = max(roughnessFactor, ${MIN_PROP_ROUGHNESS.toFixed(3)});`
      )
  }
  mat.customProgramCacheKey = () => 'guard' + MIN_PROP_ROUGHNESS
}

const REVEAL_MS = 650
const REVEAL_COMPILE_TIMEOUT_MS = 3000
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)

/**
 * Props used to appear in a single frame: every GLB suspended one shared
 * boundary, then shaders compiled synchronously on first draw. Instead each
 * prop now (1) compiles its shaders asynchronously while still hidden and
 * (2) fades in, so nothing pops and the first-draw hitch is off the main path.
 * Materials are cloned per instance because the GLTF cache shares them.
 */
function usePropReveal(object) {
  const { gl, camera, scene, invalidate } = useThree()
  const state = useRef({ startedAt: 0, fades: [], done: false })

  useEffect(() => {
    const fades = []
    object.traverse((node) => {
      if (!node.isMesh) return
      node.userData.revealCastShadow ??= node.castShadow
      node.castShadow = false
      node.material = Array.isArray(node.material)
        ? node.material.map((m) => m.clone())
        : node.material.clone()
      for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
        guardPropShader(mat)
        fades.push({ mat, transparent: mat.transparent, opacity: mat.opacity })
      }
    })
    const restoreShadow = []
    object.traverse((node) => { if (node.isMesh) restoreShadow.push(node) })
    const current = state.current
    current.fades = fades
    current.startedAt = 0
    current.done = false
    object.visible = false

    let cancelled = false
    let unsubscribe = null
    loadGate.propPending()
    const reveal = () => {
      if (cancelled) return
      object.visible = true
      // Revealed behind the loading screen: no fade needed. Late arrivals
      // (after the gate opened) still fade in so they never pop.
      if (current.lateReveal) {
        // Only a prop that arrives after the opening fades in (one recompile
        // for the transparent variant); the normal path reveals untouched.
        for (const { mat } of fades) { mat.transparent = true; mat.opacity = 0; mat.needsUpdate = true }
        current.startedAt = performance.now()
      } else {
        for (const node of restoreShadow) node.castShadow = node.userData.revealCastShadow
        current.done = true
      }
      invalidate()
    }
    // Compiled and ready: hold hidden until the whole scene is ready together.
    const settled = () => {
      if (cancelled) return
      current.lateReveal = loadGate.isOpen()
      loadGate.propSettled()
      if (loadGate.isOpen()) { reveal(); return }
      unsubscribe = loadGate.subscribe(() => {
        if (!loadGate.isOpen()) return
        unsubscribe?.(); unsubscribe = null
        reveal()
      })
    }
    const compile = compileForComposer(gl, object, camera, scene)
    Promise.race([compile, new Promise((r) => setTimeout(r, REVEAL_COMPILE_TIMEOUT_MS))]).then(settled)
    return () => {
      cancelled = true
      unsubscribe?.()
      for (const { mat } of fades) mat.dispose()
    }
  }, [object, gl, camera, scene, invalidate])

  useFrame(() => {
    const current = state.current
    if (current.done || !current.startedAt) return
    const k = Math.min(1, (performance.now() - current.startedAt) / REVEAL_MS)
    const eased = easeOutCubic(k)
    for (const { mat, opacity } of current.fades) mat.opacity = opacity * eased
    if (k >= 0.4) {
      object.traverse((node) => {
        if (node.isMesh && node.userData.revealCastShadow !== undefined) {
          node.castShadow = node.userData.revealCastShadow
        }
      })
    }
    if (k >= 1) {
      for (const { mat, transparent, opacity } of current.fades) {
        mat.transparent = transparent
        mat.opacity = opacity
        mat.needsUpdate = true
      }
      current.done = true
    }
  })
}

function PBRAsset({ asset, names, orient = [0, 0, 0], fitAxis = 'maxHorizontal', size }) {
  const { scene } = useGLTF(asset)
  const object = useMemo(
    () => buildAssetPivot(scene, names, orient, fitAxis, size),
    [scene, names, orient[0], orient[1], orient[2], fitAxis, size]
  )
  usePropReveal(object)
  useEffect(() => {
    const record = (window.__SCENE_PROPS_METRICS__ ||= {})
    record[names] = Math.round(performance.now())
  }, [names])
  return <primitive object={object} />
}

// Counts a prop as outstanding while its GLB/textures are still loading.
function PropPending() {
  useEffect(() => {
    loadGate.propPending()
    return () => loadGate.propSettled()
  }, [])
  return null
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
      {/* Own boundary: each prop appears as soon as it is ready instead of
          the whole set waiting for the slowest GLB. */}
      <Suspense fallback={<PropPending />}>{children}</Suspense>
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
  return (
    <>
      {/* Authored Poly Haven CC0 PBR brass metal vessel: more faithful
          patina, engraved rim and material response than synthetic lathe. */}
      <PBRAsset asset={SRC.antiqueVessel}
        names="brass_vase_03"
        fitAxis="height" size={0.092} />
      <group position={[0, 0.079, 0]} rotation={[0, -0.24, -0.10]}>
        {typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('foliage') === 'legacy'
          ? <PBRAsset asset={SRC.branches}
              names="potted_plant_01_stem|potted_plant_01_leaves"
              fitAxis="height" size={0.19} />
          : <OliveSprigs />}
      </group>
    </>
  )
}

function AllPropsMounted({ onPropsReady }) {
  useEffect(() => {
    loadGate.propsMounted()
    onPropsReady?.()
    if (window.__CODEC_BENCH__) {
      window.__CODEC_BENCH__.allPropsCommittedMs = Math.round(performance.now())
    }
  }, [onPropsReady])
  return null
}

export function ScenePropsV2({
  cameraRigRef, bookStackRigRef, penLetterRigRef, candleRigRef, plantRigRef,
  setSelectedTarget, objects = {}, onPropsReady,
}) {
  // Start the independent Suspense loaders concurrently, after the hero book.
  // Source GLTFs are already trimmed and small: no extra 3.5s phase timer.
  return (
    <>
      <StudioRig target="camera" reference={cameraRigRef} pose={objects.camera} onPick={setSelectedTarget}>
        
          <group rotation={[0, -0.12, 0]}>
            <PBRAsset asset={SRC.camera} names="Camera_01|Camera_01_strap"
              fitAxis="maxHorizontal" size={0.174} />
          </group>
        
      </StudioRig>

      <StudioRig target="bookStack" reference={bookStackRigRef} pose={objects.bookStack} onPick={setSelectedTarget}>
        <HorizontalBookStack />
      </StudioRig>

      <StudioRig target="penLetter" reference={penLetterRigRef} pose={objects.penLetter} onPick={setSelectedTarget}>
        <Parchment />
        
          <group position={[0.051, 0.006, -0.024]} rotation={[0, -0.42, 0]}>
            <PBRAsset asset={SRC.pen} names="stationery_supplies_pen_fancy"
              fitAxis="maxHorizontal" size={0.140} />
          </group>
        
      </StudioRig>

      <StudioRig target="candle" reference={candleRigRef} pose={objects.candle} onPick={setSelectedTarget}>
        
          <PBRAsset asset={SRC.candle} names="brass_candleholder_01"
            fitAxis="height" size={0.195} />
        
      </StudioRig>

      <StudioRig target="plant" reference={plantRigRef} pose={objects.plant} onPick={setSelectedTarget}>
        <OliveVase />
      </StudioRig>
      <AllPropsMounted onPropsReady={onPropsReady} />
    </>
  )
}
