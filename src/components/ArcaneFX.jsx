import React, { useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'

/**
 * Arcane FX — the "magic" layer that sits on top of the jewelled exterior.
 *
 * Opt-in via ?magicPass=1. Two cheap, self-contained pieces:
 *
 *   - Sparkles: slow dust motes drifting around the album. Pure additive
 *     points, no depth cost.
 *   - A horizontal rune ring lying in the desk plane, slowly rotating and
 *     self-lit (toneMapped off) so it blooms into a "magic circle" once any
 *     bloom pass is mounted.
 *
 * This component lives at the scene root (the book sits at world origin), so
 * no parenting to the book group is needed. It drives its own invalidation so
 * the ring keeps turning under frameloop="demand".
 */
export function ArcaneFX({ ringRadius = 0.225 }) {
  const ringRef = useRef()
  const { invalidate } = useThree()

  useFrame((state, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.15
    }
    invalidate()
  })

  return (
    <group name="ArcaneFX">
      <Sparkles
        count={90}
        scale={[0.56, 0.42, 0.56]}
        size={2.4}
        speed={0.22}
        opacity={0.55}
        color="#ffe3a0"
        position={[0, 0.07, 0]}
      />
      {/* Vertical rune rings hovering around the book, visible from above. */}
      <mesh ref={ringRef} name="ArcaneRuneRing" position={[0, 0.045, 0]}>
        <torusGeometry args={[ringRadius, 0.0030, 10, 160]} />
        <meshStandardMaterial
          color="#160d02"
          emissive="#fff0c2"
          emissiveIntensity={3.0}
          roughness={0.5}
          metalness={0}
          toneMapped={false}
        />
      </mesh>
      {/* A second, larger faint ring for depth. */}
      <mesh name="ArcaneRuneRingOuter" position={[0, 0.045, 0]}>
        <torusGeometry args={[ringRadius * 1.18, 0.0012, 8, 160]} />
        <meshStandardMaterial
          color="#160d02"
          emissive="#ff9e3d"
          emissiveIntensity={1.8}
          roughness={0.5}
          metalness={0}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
