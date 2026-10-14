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
        count={44}
        scale={[0.54, 0.40, 0.54]}
        size={2.0}
        speed={0.18}
        opacity={0.42}
        color="#ffdf9e"
        position={[0, 0.07, 0]}
      />
      {/* ONE thin rune ring hovering around the book. The previous pair read
          as neon tubes; a single subtle circle reads as a magic circle. */}
      <mesh ref={ringRef} name="ArcaneRuneRing" position={[0, 0.045, 0]}>
        <torusGeometry args={[ringRadius, 0.0016, 8, 160]} />
        <meshStandardMaterial
          color="#160d02"
          emissive="#ffc978"
          emissiveIntensity={1.5}
          roughness={0.5}
          metalness={0}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
