import React from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'

export function Box({
  args,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color = '#fff',
  roughness = 0.7,
  metalness = 0,
  map,
  bumpMap,
  bumpScale = 0.02,
  normalMap,
  normalScale = [0.6, 0.6],
  roughnessMap,
  aoMap,
  sheen,
  sheenColor,
  radius = 0.03,
  children,
}) {
  const normScale = normalMap
    ? Array.isArray(normalScale)
      ? new THREE.Vector2(normalScale[0], normalScale[1])
      : normalScale
    : undefined

  const Mat = sheen !== undefined ? 'meshPhysicalMaterial' : 'meshStandardMaterial'

  return (
    <RoundedBox
      args={args}
      position={position}
      rotation={rotation}
      radius={radius}
      smoothness={4}
      castShadow
      receiveShadow
    >
      {children || (
        <Mat
          color={color}
          roughness={roughness}
          metalness={metalness}
          map={map}
          bumpMap={bumpMap}
          bumpScale={bumpScale}
          normalMap={normalMap}
          normalScale={normScale}
          roughnessMap={roughnessMap}
          aoMap={aoMap}
          sheen={sheen}
          sheenColor={sheenColor}
        />
      )}
    </RoundedBox>
  )
}
