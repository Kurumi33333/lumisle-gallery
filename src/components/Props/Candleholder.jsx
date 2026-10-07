import React, { useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'

export function Candleholder({
  position = [-4.5, -0.195, -0.65],
  rotation = [0, 0.75, 0],
  scale = 3.6,
  ...props
}) {
  const { scene } = useGLTF('/models/candleholder/brass_candleholders_1k.gltf')

  const candleInstance = useMemo(() => {
    const clone = scene.clone()
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true
        child.receiveShadow = true
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material]
          mats.forEach((m) => {
            ;['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach((key) => {
              if (m[key]) m[key].anisotropy = 16
            })
          })
        }
      }
    })

    // Isolate brass_candleholder_01 (classic single candlestick)
    const singleCandle = clone.getObjectByName('brass_candleholder_01')
    if (singleCandle) {
      singleCandle.position.set(0, 0, 0)
      // Ensure the bottom sits exactly flush at y = 0
      const box = new THREE.Box3().setFromObject(singleCandle)
      if (Math.abs(box.min.y) > 0.00001) {
        singleCandle.position.y -= box.min.y
      }
      return singleCandle
    }
    return clone
  }, [scene])

  return (
    <primitive
      object={candleInstance}
      position={position}
      rotation={rotation}
      scale={scale}
      {...props}
    />
  )
}

useGLTF.preload('/models/candleholder/brass_candleholders_1k.gltf')
