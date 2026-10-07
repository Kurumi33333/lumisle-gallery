import React, { useMemo, useRef, useState, useEffect } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { PAGE_W, PAGE_H, SEG_X, SEG_Z } from '../../constants/book'

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.damp(current, target, lambda, dt)
}

function createPageGeometry() {
  const g = new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEG_X, SEG_Z)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + PAGE_W / 2
    const z = -p.getY(i)
    p.setXYZ(i, x, 0, z)
  }
  g.computeVertexNormals()
  return g
}

export function TurningPage({ frontTexture, backTexture, flipped, onToggle }) {
  const geometry = useMemo(createPageGeometry, [])
  const base = useMemo(() => Float32Array.from(geometry.attributes.position.array), [geometry])
  const progress = useRef(0.0)
  const [hovered, setHovered] = useState(false)
  const front = useMemo(() => frontTexture.clone(), [frontTexture])
  const back = useMemo(() => backTexture.clone(), [backTexture])

  useEffect(() => {
    front.colorSpace = THREE.SRGBColorSpace
    back.colorSpace = THREE.SRGBColorSpace
    back.wrapS = THREE.RepeatWrapping
    back.repeat.x = -1
    back.offset.x = 1
    front.anisotropy = back.anisotropy = 16
    front.generateMipmaps = back.generateMipmaps = true
    front.needsUpdate = back.needsUpdate = true
  }, [front, back])

  useFrame((_, dt) => {
    const target = flipped ? 1.0 : (hovered ? 0.08 : 0.0)
    progress.current = damp(progress.current, target, 4.7, dt)
    const p = progress.current
    const positions = geometry.attributes.position
    const rigid = Math.PI * p
    const curlAmp = Math.sin(Math.PI * p) * 1.02
    const step = PAGE_W / SEG_X
    const cx = new Float32Array(SEG_X + 1)
    const cy = new Float32Array(SEG_X + 1)
    cx[0] = 0
    cy[0] = 0
    for (let j = 1; j <= SEG_X; j++) {
      const t = (j - 0.5) / SEG_X
      const local = rigid + curlAmp * (0.84 * Math.sin(Math.PI * t) - 0.12 * Math.sin(2 * Math.PI * t))
      cx[j] = cx[j - 1] + step * Math.cos(local)
      cy[j] = cy[j - 1] + step * Math.sin(local)
    }
    for (let i = 0; i < positions.count; i++) {
      const ox = base[i * 3]
      const oz = base[i * 3 + 2]
      const t = THREE.MathUtils.clamp(ox / PAGE_W, 0, 1)
      const idx = Math.min(SEG_X, Math.round(t * SEG_X))
      const dynamicArch = Math.sin(Math.PI * p) * 0.055 * Math.sin(Math.PI * t)
      const normZ = oz / (PAGE_H / 2)
      const peelTwist = Math.sin(Math.PI * p) * 0.032 * Math.sin(Math.PI * t) * normZ

      const restingY = 0.138 + 0.022 * Math.sin(t * Math.PI * 0.62) - 0.004 * t * t + 0.0035
      const dynamicY = 0.138 + cy[idx] + dynamicArch + peelTwist
      const turnWeight = Math.sin(Math.PI * p)
      const finalY = (1 - turnWeight) * restingY + turnWeight * dynamicY

      positions.setXYZ(i, cx[idx], finalY, oz)
    }
    positions.needsUpdate = true
    geometry.computeVertexNormals()
  })

  const click = (e) => {
    e.stopPropagation()
    if (onToggle) onToggle()
  }

  return (
    <group
      onClick={click}
      onPointerEnter={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerLeave={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={front}
          color="#ffffff"
          roughness={0.82}
          sheen={0.72}
          sheenRoughness={0.45}
          sheenColor="#ffe8c2"
          side={THREE.FrontSide}
          clearcoat={0.015}
          clearcoatRoughness={0.8}
          polygonOffset={true}
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
        />
      </mesh>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={back}
          color="#ffffff"
          roughness={0.82}
          sheen={0.72}
          sheenRoughness={0.45}
          sheenColor="#ffe8c2"
          side={THREE.BackSide}
          clearcoat={0.015}
          clearcoatRoughness={0.8}
          polygonOffset={true}
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
        />
      </mesh>
    </group>
  )
}
