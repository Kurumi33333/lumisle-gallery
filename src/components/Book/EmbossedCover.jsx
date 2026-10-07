import React, { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { PAGE_W, PAGE_H } from '../../constants/book'
import { Box } from '../shared/Box'

useTexture.preload('/textures/pbr_leather/leather_diff_2k.jpg')
useTexture.preload('/textures/pbr_leather/leather_nor_gl_2k.jpg')
useTexture.preload('/textures/pbr_leather/leather_rough_2k.jpg')

export function EmbossedCover({ leather: fallbackLeather }) {
  // Load high-fidelity Poly Haven PBR Brown Leather textures
  const [diffMap, norMap, roughMap] = useTexture([
    '/textures/pbr_leather/leather_diff_2k.jpg',
    '/textures/pbr_leather/leather_nor_gl_2k.jpg',
    '/textures/pbr_leather/leather_rough_2k.jpg',
  ])

  // Configure texture color space, mipmaps, anisotropy, and tiling
  useMemo(() => {
    for (const t of [diffMap, norMap, roughMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.generateMipmaps = true
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.magFilter = THREE.LinearFilter
      t.anisotropy = 16
    }
    diffMap.colorSpace = THREE.SRGBColorSpace
    diffMap.repeat.set(3, 2.2)
    norMap.repeat.set(3, 2.2)
    roughMap.repeat.set(3, 2.2)
  }, [diffMap, norMap, roughMap])

  // Dedicated texture repeat for spine (higher longitudinal tiling)
  const [spineDiff, spineNor, spineRough] = useMemo(() => {
    const d = diffMap.clone()
    const n = norMap.clone()
    const r = roughMap.clone()
    for (const t of [d, n, r]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.generateMipmaps = true
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.magFilter = THREE.LinearFilter
      t.anisotropy = 16
    }
    d.colorSpace = THREE.SRGBColorSpace
    d.repeat.set(1.5, 4.0)
    n.repeat.set(1.5, 4.0)
    r.repeat.set(1.5, 4.0)
    d.needsUpdate = n.needsUpdate = r.needsUpdate = true
    return [d, n, r]
  }, [diffMap, norMap, roughMap])

  const totalW = PAGE_W * 2 + 0.52
  const totalH = PAGE_H + 0.48
  const xCenters = [-(PAGE_W / 2 + 0.07), PAGE_W / 2 + 0.07]

  return (
    <group position={[0, -0.11, 0]}>
      {/* Heavy antique leather base cover board with rich PBR grain */}
      <Box
        args={[totalW, 0.16, totalH]}
        color="#72361b"
        map={diffMap}
        normalMap={norMap}
        normalScale={[0.8, 0.8]}
        roughnessMap={roughMap}
        roughness={0.72}
        sheen={0.6}
        sheenColor="#ffc485"
        radius={0.11}
      />

      {/* Raised inner leather panels with debossed trench and gold stamping */}
      {xCenters.map((x, i) => (
        <group key={i} position={[x, 0.088, 0]}>
          {/* Subtle warm gold stitched perimeter seam matching 01_CONCEPT_NORTH_STAR */}
          {[-1, 1].map((sz) => (
            <Box
              key={'stitch_h' + sz}
              args={[PAGE_W + 0.18, 0.006, 0.008]}
              position={[0, 0.038, sz * (totalH / 2 - 0.06)]}
              color="#dcb368"
              metalness={0.72}
              roughness={0.28}
              radius={0.002}
            />
          ))}
          {[-1, 1].map((sx) => (
            <Box
              key={'stitch_v' + sx}
              args={[0.008, 0.006, totalH - 0.12]}
              position={[sx * (PAGE_W / 2 + 0.09), 0.038, 0]}
              color="#dcb368"
              metalness={0.72}
              roughness={0.28}
              radius={0.002}
            />
          ))}

          {/* Dark debossed ambient shadow trench surrounding the raised centerpiece */}
          <Box
            args={[PAGE_W + 0.23, 0.016, PAGE_H + 0.22]}
            position={[0, 0.005, 0]}
            color="#140703"
            roughness={0.94}
            radius={0.06}
          />

          {/* Raised centerpiece panel with rich wine-brown leather and high-res grain */}
          <Box
            args={[PAGE_W + 0.19, 0.038, PAGE_H + 0.18]}
            position={[0, 0.024, 0]}
            color="#542814"
            map={diffMap}
            normalMap={norMap}
            normalScale={[0.75, 0.75]}
            roughnessMap={roughMap}
            roughness={0.78}
            radius={0.068}
          />

          {/* Inner stamped debossed field */}
          <Box
            args={[PAGE_W - 0.06, 0.014, PAGE_H - 0.06]}
            position={[0, 0.032, 0]}
            color="#281108"
            map={diffMap}
            normalMap={norMap}
            normalScale={[0.6, 0.6]}
            roughnessMap={roughMap}
            roughness={0.82}
            radius={0.045}
          />

          {/* Outer antique gold foil filigree border */}
          {[-1, 1].map((z) => (
            <Box
              key={'oh' + z}
              args={[PAGE_W - 0.16, 0.018, 0.022]}
              position={[0, 0.035, z * (PAGE_H / 2 - 0.09)]}
              color="#c4934e"
              roughness={0.36}
              metalness={0.65}
              radius={0.009}
            />
          ))}
          {[-1, 1].map((x2) => (
            <Box
              key={'ov' + x2}
              args={[0.022, 0.018, PAGE_H - 0.18]}
              position={[x2 * (PAGE_W / 2 - 0.11), 0.035, 0]}
              color="#c4934e"
              roughness={0.36}
              metalness={0.65}
              radius={0.009}
            />
          ))}

          {/* Inner concentric gold foil border */}
          {[-1, 1].map((z) => (
            <Box
              key={'ih' + z}
              args={[PAGE_W - 0.32, 0.015, 0.014]}
              position={[0, 0.036, z * (PAGE_H / 2 - 0.17)]}
              color="#b87a3d"
              roughness={0.4}
              metalness={0.58}
              radius={0.006}
            />
          ))}
          {[-1, 1].map((x2) => (
            <Box
              key={'iv' + x2}
              args={[0.014, 0.015, PAGE_H - 0.34]}
              position={[x2 * (PAGE_W / 2 - 0.19), 0.036, 0]}
              color="#b87a3d"
              roughness={0.4}
              metalness={0.58}
              radius={0.006}
            />
          ))}

          {/* Stamped corner flourishes */}
          {[-1, 1].map((cx) =>
            [-1, 1].map((cz) => (
              <mesh
                key={'fl' + cx + cz}
                position={[cx * (PAGE_W / 2 - 0.19), 0.044, cz * (PAGE_H / 2 - 0.17)]}
                rotation={[-Math.PI / 2, 0, Math.PI / 4]}
                castShadow
              >
                <boxGeometry args={[0.034, 0.034, 0.012]} />
                <meshStandardMaterial color="#c4934e" metalness={0.68} roughness={0.32} />
              </mesh>
            ))
          )}

          {/* Stamped grimoire central medallion / rosette (subtle recessed relief) */}
          <group position={[0, 0.02, 0]}>
            {/* Outer embossed bronze/gold ring */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.22, 0.008, 12, 48]} />
              <meshStandardMaterial color="#c4934e" roughness={0.36} metalness={0.65} />
            </mesh>
            {/* Inner fluted 8-point stamped floral star */}
            <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]} castShadow>
              <torusGeometry args={[0.13, 0.006, 8, 4]} />
              <meshStandardMaterial color="#c4934e" roughness={0.36} metalness={0.65} />
            </mesh>
            {/* Central cabochon stud */}
            <mesh position={[0, 0.002, 0]} scale={[1, 0.25, 1]} castShadow>
              <sphereGeometry args={[0.03, 16, 16]} />
              <meshStandardMaterial color="#8a5e2d" metalness={0.7} roughness={0.35} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Massive curved spine block with dedicated longitudinal leather PBR texture */}
      <Box
        args={[0.28, 0.30, totalH + 0.12]}
        position={[0, 0.04, 0]}
        color="#642d16"
        map={spineDiff}
        normalMap={spineNor}
        normalScale={[0.85, 0.85]}
        roughnessMap={spineRough}
        roughness={0.82}
        radius={0.13}
      />

      {/* Seven corded raised bands (ribs) with leather wrap and micro-bevels */}
      {[-1.32, -0.88, -0.44, 0, 0.44, 0.88, 1.32].map((z, i) => (
        <group key={i}>
          {/* Base cord underlay */}
          <Box
            args={[0.31, 0.03, 0.09]}
            position={[0, 0.18, z]}
            color="#1e0a04"
            radius={0.015}
          />
          {/* Raised leather wrapped band */}
          <Box
            args={[0.34, 0.052, 0.065]}
            position={[0, 0.198, z]}
            color="#723318"
            normalMap={norMap}
            normalScale={[0.7, 0.7]}
            roughnessMap={roughMap}
            roughness={0.78}
            radius={0.024}
          />
          {/* Flanking gold foil thread grooves */}
          <Box
            args={[0.33, 0.015, 0.01]}
            position={[0, 0.194, z - 0.042]}
            color="#c4934e"
            metalness={0.65}
            roughness={0.35}
            radius={0.003}
          />
          <Box
            args={[0.33, 0.015, 0.01]}
            position={[0, 0.194, z + 0.042]}
            color="#c4934e"
            metalness={0.65}
            roughness={0.35}
            radius={0.003}
          />
        </group>
      ))}

      {/* Recessed spine title cartouche */}
      <group position={[0, 0.193, -0.66]}>
        {/* Recessed dark Morocco leather inlay */}
        <Box
          args={[0.16, 0.012, 0.30]}
          position={[0, 0, 0]}
          color="#160803"
          radius={0.005}
        />
        {/* Ornate gold stamped border */}
        <Box
          args={[0.145, 0.016, 0.28]}
          position={[0, 0.003, 0]}
          color="#c4934e"
          roughness={0.32}
          metalness={0.68}
          radius={0.004}
        />
        {/* Gold lettering foil block */}
        <Box
          args={[0.09, 0.018, 0.18]}
          position={[0, 0.006, 0]}
          color="#e2ba6d"
          roughness={0.25}
          metalness={0.75}
          radius={0.002}
        />
      </group>

      {/* Spine endband at top head only (clean curve at front onto desk) */}
      {[-1.68].map((z, i) => (
        <group key={'endband' + i} position={[0, 0.135, z]}>
          <Box
            args={[0.26, 0.042, 0.04]}
            position={[0, 0, 0]}
            color="#7a141b"
            roughness={0.6}
            radius={0.015}
          />
          <Box
            args={[0.262, 0.044, 0.015]}
            position={[0, 0, 0]}
            color="#c4934e"
            metalness={0.7}
            roughness={0.3}
            radius={0.008}
          />
        </group>
      ))}

      {/* Silk fabric bookmark ribbon draping from the spine */}
      <group position={[0.06, 0.16, -1.62]} rotation={[-0.12, 0.22, -0.04]}>
        <Box
          args={[0.075, 0.008, 0.28]}
          position={[0, 0, 0]}
          color="#781119"
          roughness={0.65}
          radius={0.003}
        />
        <Box
          args={[0.075, 0.007, 0.48]}
          position={[0.12, -0.035, 0.32]}
          rotation={[0.06, 0.18, 0]}
          color="#781119"
          roughness={0.65}
          radius={0.003}
        />
        <Box
          args={[0.075, 0.007, 0.42]}
          position={[0.26, -0.055, 0.70]}
          rotation={[0.08, 0.24, 0]}
          color="#680e15"
          roughness={0.65}
          radius={0.003}
        />
        {/* Gold fringe trim at ribbon tip */}
        <Box
          args={[0.076, 0.010, 0.035]}
          position={[0.34, -0.065, 0.90]}
          rotation={[0.08, 0.24, 0]}
          color="#c4934e"
          metalness={0.72}
          roughness={0.28}
          radius={0.002}
        />
      </group>

      {/* Fore-edge antique brass clasp plate on right board */}
      <group position={[totalW / 2 - 0.05, 0.09, 0]}>
        <Box
          args={[0.16, 0.022, 0.24]}
          position={[-0.04, 0, 0]}
          color="#2c1107"
          normalMap={norMap}
          roughnessMap={roughMap}
          roughness={0.8}
          radius={0.01}
        />
        <Box
          args={[0.11, 0.028, 0.18]}
          position={[0.04, 0.005, 0]}
          color="#b38245"
          metalness={0.68}
          roughness={0.36}
          radius={0.012}
        />
        <mesh position={[0.02, 0.022, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 0.19, 16]} />
          <meshStandardMaterial color="#94662d" metalness={0.72} roughness={0.3} />
        </mesh>
      </group>

      {/* 3D refined antique brass corner guards with subtle patina and rivet studs */}
      {[
        [-2.37, 1.61],
        [-2.37, -1.61],
        [2.37, 1.61],
        [2.37, -1.61],
      ].map(([x, z], i) => {
        const sx = Math.sign(x)
        const sz = Math.sign(z)
        return (
          <group key={'corner' + i} position={[x, 0.098, z]}>
            {/* L-shaped brass corner guard bracket */}
            <Box
              args={[0.22, 0.022, 0.068]}
              position={[-sx * 0.08, 0, 0]}
              color="#b38245"
              metalness={0.65}
              roughness={0.38}
              radius={0.01}
            />
            <Box
              args={[0.068, 0.022, 0.22]}
              position={[0, 0, -sz * 0.08]}
              color="#b38245"
              metalness={0.65}
              roughness={0.38}
              radius={0.01}
            />
            {/* Diagonal reinforcing shield / scallop */}
            <Box
              args={[0.13, 0.025, 0.13]}
              position={[-sx * 0.04, 0.002, -sz * 0.04]}
              color="#c4934e"
              metalness={0.67}
              roughness={0.35}
              radius={0.014}
            />
            {/* Antique brass domed rivet studs pinning the hardware to the leather */}
            <mesh position={[-sx * 0.16, 0.014, 0]} castShadow>
              <sphereGeometry args={[0.018, 12, 12]} scale={[1, 0.45, 1]} />
              <meshStandardMaterial color="#c4934e" metalness={0.72} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.014, -sz * 0.16]} castShadow>
              <sphereGeometry args={[0.018, 12, 12]} scale={[1, 0.45, 1]} />
              <meshStandardMaterial color="#c4934e" metalness={0.72} roughness={0.3} />
            </mesh>
            <mesh position={[-sx * 0.05, 0.016, -sz * 0.05]} castShadow>
              <sphereGeometry args={[0.022, 12, 12]} scale={[1, 0.45, 1]} />
              <meshStandardMaterial color="#e0b86a" metalness={0.75} roughness={0.28} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
