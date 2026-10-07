import React, { useMemo, useEffect } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'

useGLTF.preload('/models/postcards/postcard_set_01_1k.gltf')

export function Letter({
  position = [-3.3, -0.188, 1.25],
  rotation = [-Math.PI / 2, 0, 0.16],
  scale = 1,
  ...props
}) {
  const { nodes, materials } = useGLTF('/models/postcards/postcard_set_01_1k.gltf')

  useEffect(() => {
    if (materials && materials.postcard_set_01) {
      const m = materials.postcard_set_01
      ;['map', 'normalMap', 'roughnessMap'].forEach((key) => {
        if (m[key]) {
          m[key].anisotropy = 16
          m[key].needsUpdate = true
        }
      })
    }
  }, [materials])

  const parchmentTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 512
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Base aged parchment tone
    ctx.fillStyle = '#e5d1ac'
    ctx.fillRect(0, 0, 1024, 512)

    // Subtle aged vignette on paper edges
    const grad = ctx.createRadialGradient(512, 256, 180, 512, 256, 520)
    grad.addColorStop(0, 'rgba(235, 215, 180, 0)')
    grad.addColorStop(0.7, 'rgba(215, 185, 140, 0.25)')
    grad.addColorStop(1, 'rgba(180, 145, 100, 0.65)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 1024, 512)

    // Subtle handwritten script lines
    ctx.strokeStyle = 'rgba(78, 56, 38, 0.45)'
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'

    for (let y = 75; y <= 410; y += 32) {
      ctx.beginPath()
      const startX = 70 + Math.sin(y * 0.1) * 10
      const endX = y > 360 ? 460 : 940 - Math.cos(y * 0.08) * 40
      ctx.moveTo(startX, y)

      // Wavy cursive text motion
      let currX = startX
      while (currX < endX) {
        const segLen = 12 + Math.random() * 20
        const wave = (Math.random() - 0.5) * 4
        currX += segLen
        ctx.lineTo(Math.min(currX, endX), y + wave)
      }
      ctx.stroke()
    }

    // Calligraphy signature in bottom right corner: "Yours, always"
    ctx.font = 'italic 26px "Georgia", serif'
    ctx.fillStyle = 'rgba(68, 46, 28, 0.68)'
    ctx.fillText('Yours, always', 680, 445)

    // Postmark / subtle archival circular stamp in upper margin
    ctx.beginPath()
    ctx.arc(880, 85, 42, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(140, 95, 60, 0.28)'
    ctx.lineWidth = 2.0
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(880, 85, 34, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(140, 95, 60, 0.18)'
    ctx.lineWidth = 1.0
    ctx.stroke()

    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 16
    texture.needsUpdate = true
    return texture
  }, [])

  return (
    <group {...props}>
      {/* Procedural cursive stationery base sheet */}
      <group position={position} rotation={rotation} scale={scale}>
        {/* Secondary sheet underneath for stacked stationery realism */}
        <mesh position={[-0.08, -0.003, 0.05]} rotation={[0, 0, -0.05]} receiveShadow>
          <planeGeometry args={[2.42, 1.05]} />
          <meshStandardMaterial color="#d4be95" roughness={0.94} />
        </mesh>

        {/* Main parchment letter */}
        <mesh receiveShadow castShadow>
          <planeGeometry args={[2.45, 1.02]} />
          <meshStandardMaterial
            map={parchmentTexture}
            color="#ffffff"
            roughness={0.92}
          />
        </mesh>
      </group>

      {/* Real 3D Poly Haven Vintage Travel Photo Postcard (postcard_01) */}
      {nodes && nodes.postcard_01 && (
        <mesh
          geometry={nodes.postcard_01.geometry}
          material={materials.postcard_set_01}
          position={[-3.38, -0.183, 1.24]}
          rotation={[0, 0.22, 0]}
          scale={7.2}
          castShadow
          receiveShadow
        />
      )}

      {/* Real 3D Poly Haven Cursive Handwriting & Postage Stamp Postcard (postcard_08) */}
      {nodes && nodes.postcard_08 && (
        <mesh
          geometry={nodes.postcard_08.geometry}
          material={materials.postcard_set_01}
          position={[-2.98, -0.180, 1.36]}
          rotation={[0, -0.12, 0]}
          scale={7.0}
          castShadow
          receiveShadow
        />
      )}
    </group>
  )
}
