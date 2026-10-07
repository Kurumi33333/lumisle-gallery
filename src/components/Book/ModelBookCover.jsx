import React, { useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF, useTexture } from '@react-three/drei'

useGLTF.preload('/models/book_candidates/devgurav_book.glb')
useTexture.preload('/textures/pbr_leather/leather_diff_2k.jpg')
useTexture.preload('/textures/pbr_leather/leather_nor_gl_2k.jpg')
useTexture.preload('/textures/pbr_leather/leather_rough_2k.jpg')

export function ModelBookCover() {
  const { nodes } = useGLTF('/models/book_candidates/devgurav_book.glb')

  // High-fidelity 2K Poly Haven PBR Brown Leather
  const [diffMap, norMap, roughMap] = useTexture([
    '/textures/pbr_leather/leather_diff_2k.jpg',
    '/textures/pbr_leather/leather_nor_gl_2k.jpg',
    '/textures/pbr_leather/leather_rough_2k.jpg',
  ])

  useMemo(() => {
    for (const t of [diffMap, norMap, roughMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.generateMipmaps = true
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.magFilter = THREE.LinearFilter
      t.anisotropy = 16
    }
    diffMap.colorSpace = THREE.SRGBColorSpace
    diffMap.repeat.set(4.0, 3.0)
    norMap.repeat.set(4.0, 3.0)
    roughMap.repeat.set(4.0, 3.0)
  }, [diffMap, norMap, roughMap])

  // Precision scaling:
  // Pages block: exact flush fit under BookPages
  const pagesScale = [11.45, 8.15, 11.4]
  // Cover shell: slightly larger to create authentic bookbinding squares / overhang
  const coverScale = [11.95, 7.8, 11.85]

  // Outer corner coordinates for antique brass protective corners
  const cornerX = 0.22499 * 11.95 - 0.12
  const cornerZ = 0.15000 * 11.85 - 0.12

  return (
    <group position={[0, 0, 0]}>
      {/* 1. Sculpted 3D Leather Cover & Spine with 2K PBR Grain & Overhang */}
      {nodes.cover_book && (
        <group position={[0, -0.012, 0]} scale={coverScale}>
          <mesh
            geometry={nodes.cover_book.geometry}
            castShadow
            receiveShadow
          >
            <meshPhysicalMaterial
              map={diffMap}
              normalMap={norMap}
              normalScale={new THREE.Vector2(0.9, 0.9)}
              roughnessMap={roughMap}
              color="#542410"
              roughness={0.70}
              metalness={0.08}
              clearcoat={0.15}
              clearcoatRoughness={0.35}
              sheen={0.5}
              sheenColor="#ffbc78"
            />
          </mesh>
        </group>
      )}

      {/* 2. Sculpted 3D Multi-Layered Paper Stack Block */}
      {nodes.pages_book && (
        <group position={[0, -0.002, 0]} scale={pagesScale}>
          <mesh
            geometry={nodes.pages_book.geometry}
            receiveShadow
            castShadow
          >
            <meshStandardMaterial
              color="#ede0c8"
              roughness={0.92}
              metalness={0.02}
            />
          </mesh>
        </group>
      )}

      {/* 3. Subtle Antique Brass Filigree Protective Corners on Book Shell */}
      {[
        [-cornerX, -cornerZ],
        [cornerX, -cornerZ],
        [-cornerX, cornerZ],
        [cornerX, cornerZ],
      ].map(([cx, cz], idx) => (
        <group key={idx} position={[cx, 0.045, cz]}>
          <mesh rotation={[0, (idx % 2 === 0 ? -1 : 1) * Math.PI * 0.25, 0]}>
            <boxGeometry args={[0.16, 0.014, 0.16]} />
            <meshStandardMaterial
              color="#d4af37"
              roughness={0.32}
              metalness={0.78}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}
