import React, { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'

export function CameraProp({
  position = [3.45, -0.19, -1.25],
  rotation = [0, -0.48, 0],
  scale = 6.8,
  ...props
}) {
  const { scene } = useGLTF('/models/camera/Camera_01_1k.gltf')

  const clonedScene = useMemo(() => {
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
    return clone
  }, [scene])

  return (
    <primitive
      object={clonedScene}
      position={position}
      rotation={rotation}
      scale={scale}
      {...props}
    />
  )
}

useGLTF.preload('/models/camera/Camera_01_1k.gltf')
