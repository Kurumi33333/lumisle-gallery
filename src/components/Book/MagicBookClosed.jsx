import React, { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'

/**
 * MagicBookClosed:
 * High-definition 3D Magical Astrolabe Grimoire with ornate gold filigree and carved leather.
 * Perfectly centered and calibrated to fit the Lumisle Gallery scene rig.
 */
export function MagicBookClosed({
  scale = 1.0,
  castShadow = true,
  receiveShadow = true,
  burstRef,
  burstIntensity = 0,
  ...props
}) {
  // Load the optimized lightweight 3D grimoire GLB asset (9MB fast loading)
  const { scene } = useGLTF('/models/magic_book_closed_fast.glb')
  const pointLightRef = useRef()
  const haloMeshRef = useRef()

  const model = useMemo(() => {
    const clone = scene.clone(true)

    // Compute bounding box and center pivot
    const box = new THREE.Box3().setFromObject(clone)
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())

    // Center the mesh relative to group origin
    clone.position.x -= center.x
    clone.position.y -= center.y
    clone.position.z -= center.z

    // Fine-tune materials for photorealistic gold and leather rendering
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = castShadow
        child.receiveShadow = receiveShadow
        if (child.material) {
          child.material.roughness = THREE.MathUtils.clamp(child.material.roughness ?? 0.45, 0.25, 0.70)
          child.material.metalness = THREE.MathUtils.clamp(child.material.metalness ?? 0.35, 0.10, 0.95)
          child.material.envMapIntensity = 1.4
        }
      }
    })

    return { clone, size }
  }, [scene, castShadow, receiveShadow])

  // Desired scale relative to scene:
  // Model raw length is ~0.928m. Normalizing to ~0.30m matching the album gives factor ~0.32
  const normalizedScale = 0.32 * scale

  // 60fps GPU light and halo animation
  useFrame(() => {
    const b = burstRef?.current?.val ?? burstIntensity ?? 0
    if (pointLightRef.current) {
      pointLightRef.current.intensity = b * 3.5
      pointLightRef.current.visible = b > 0.02
    }
    if (haloMeshRef.current) {
      haloMeshRef.current.visible = b > 0.02
      if (haloMeshRef.current.material) {
        haloMeshRef.current.material.opacity = Math.min(0.85, b * 0.14)
      }
    }
  })

  return (
    <group {...props} name="MagicBookClosedRoot">
      <group
        scale={[normalizedScale, normalizedScale, normalizedScale]}
        rotation={[-Math.PI / 2, 0, 0]} // Lay flat with front cover facing upward
      >
        <primitive object={model.clone} />

        {/* Magical Astrolabe Flare & Radiance Burst */}
        <pointLight
          ref={pointLightRef}
          position={[0, 0.08, 0]}
          color="#ffdf7a"
          intensity={0}
          distance={2.0}
          decay={2}
          visible={false}
        />

        {/* Celestial glowing golden halo ring over the astrolabe medallion */}
        <mesh
          ref={haloMeshRef}
          position={[0, 0.025, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.015, 0.16, 32]} />
          <meshBasicMaterial
            color="#ffeaa8"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  )
}

useGLTF.preload('/models/magic_book_closed_fast.glb')
