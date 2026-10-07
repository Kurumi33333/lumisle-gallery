import React, { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { ContactShadows, Float, useTexture } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { ModelBookCover } from './Book/ModelBookCover'
import { BookPages } from './Book/BookPages'
import { VintageBook } from './Props/VintageBook'
import { CameraProp } from './Props/CameraProp'
import { Candleholder } from './Props/Candleholder'
import { Pen } from './Props/Pen'
import { Letter } from './Props/Letter'

useTexture.preload('/textures/wood_table_diff_2k.jpg')
useTexture.preload('/textures/wood_table_nor_gl_2k.jpg')
useTexture.preload('/textures/wood_table_rough_2k.jpg')

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.damp(current, target, lambda, dt)
}

export function Scene({ page, setPage }) {
  const [leather] = useTexture(['/textures/leather.jpg'])
  const [woodDiff, woodNor, woodRough] = useTexture([
    '/textures/wood_table_diff_2k.jpg',
    '/textures/wood_table_nor_gl_2k.jpg',
    '/textures/wood_table_rough_2k.jpg',
  ])
  const world = useRef()

  woodDiff.colorSpace = THREE.SRGBColorSpace
  leather.generateMipmaps = true
  leather.minFilter = THREE.LinearMipmapLinearFilter
  leather.magFilter = THREE.LinearFilter
  leather.anisotropy = 16

  for (const t of [woodDiff, woodNor, woodRough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.rotation = Math.PI / 2
    t.center.set(0.5, 0.5)
    t.repeat.set(1.6, 3.2)
    t.anisotropy = 16
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.magFilter = THREE.LinearFilter
    t.needsUpdate = true
  }

  const sunbeamTarget = useMemo(() => {
    const t = new THREE.Object3D()
    t.position.set(-2.8, -0.38, 1.6)
    return t
  }, [])

  useFrame(({ pointer }, dt) => {
    if (!world.current) return
    window.__WORLD = world.current
    world.current.rotation.z = damp(world.current.rotation.z, -0.018 + pointer.x * 0.015, 3, dt)
    world.current.rotation.x = damp(world.current.rotation.x, 0.018 - pointer.y * 0.01, 3, dt)
  })

  return (
    <>
      <color attach="background" args={['#24140b']} />
      <fog attach="fog" args={['#24140b', 9, 20]} />
      <hemisphereLight intensity={0.52} color="#ffe8cc" groundColor="#34180c" />

      {/* Primary Key Light: Cinematic morning sun angling across the scene */}
      <directionalLight
        position={[-5.0, 6.5, 4.0]}
        intensity={3.8}
        color="#ffe4c2"
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.00015}
      />

      {/* Dedicated Raking Sunbeam Spot: Aimed in front of letter and pen */}
      <primitive object={sunbeamTarget} />
      <spotLight
        position={[-6.8, 3.2, 3.4]}
        target={sunbeamTarget}
        intensity={6.0}
        angle={0.36}
        penumbra={0.6}
        color="#ffd899"
        castShadow
      />

      {/* Warm golden spotlight centering the album and pages */}
      <spotLight
        position={[0, 4.6, 1.2]}
        intensity={2.2}
        angle={0.44}
        penumbra={0.8}
        color="#ffe0b2"
      />

      {/* Warm backlight for atmospheric depth */}
      <pointLight position={[0, 3.8, -4.2]} intensity={3.2} distance={9} color="#ff9d47" />

      {/* Right rim light for vintage camera and brass details */}
      <pointLight position={[3.8, 2.6, -0.6]} intensity={9.5} distance={8} color="#ffb875" />

      {/* Cool soft ambient fill in back-left for photographic contrast */}
      <pointLight position={[-4.5, 3.2, -4]} intensity={2.2} distance={9} color="#8498b5" />

      {/* Background Warm Study Depth Elements */}
      <group position={[0, 0, 0]}>
        {/* Large seamless warm study background plane */}
        <mesh position={[0, 4.0, -6.5]}>
          <planeGeometry args={[28, 16]} />
          <meshStandardMaterial color="#22120a" roughness={0.8} />
        </mesh>

        {/* Warm brass lamp glow */}
        <pointLight position={[-3.5, 3.2, -3.8]} intensity={6.5} distance={7} color="#ffaa44" />

        {/* Distant warm study fill */}
        <pointLight position={[3.2, 3.6, -4.5]} intensity={5.0} distance={8} color="#ff9944" />
      </group>

      {/* Warm rich walnut tabletop with horizontal 2K PBR wood planks */}
      <mesh position={[0, -0.42, 0]} receiveShadow>
        <boxGeometry args={[13, 0.45, 8.6]} />
        <meshStandardMaterial
          map={woodDiff}
          normalMap={woodNor}
          normalScale={new THREE.Vector2(0.7, 0.7)}
          roughnessMap={woodRough}
          color="#804a29"
          roughness={0.24}
          metalness={0.03}
        />
      </mesh>

      <group ref={world}>
        <VintageBook />
        <Candleholder />
        <CameraProp />
        <Letter />
        <Pen />

        <Float speed={1.0} rotationIntensity={0.022} floatIntensity={0.035}>
          <group position={[0, 0.12, 0.12]} rotation={[0.02, -0.025, -0.012]}>
            <ModelBookCover />
            <BookPages page={page} setPage={setPage} />
          </group>
        </Float>
      </group>

      <ContactShadows position={[0, -0.17, 0]} opacity={0.86} scale={10.5} blur={2.6} far={4.5} />
      <EffectComposer multisampling={4}>
        <Bloom luminanceThreshold={1.15} mipmapBlur intensity={0.25} />
        <Noise opacity={0.012} blendFunction={BlendFunction.SOFT_LIGHT} />
        <Vignette eskil={false} offset={0.16} darkness={0.42} />
      </EffectComposer>
    </>
  )
}
