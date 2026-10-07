import React from 'react'
import * as THREE from 'three'
import { PAPER } from '../../constants/book'

export function createPaperMaterial(map, side = THREE.FrontSide) {
  return new THREE.MeshPhysicalMaterial({
    color: PAPER,
    map,
    roughness: 0.88,
    sheen: 0.5,
    sheenColor: new THREE.Color('#fff2d7'),
    side,
  })
}

export function PaperMaterial({ map, side = THREE.FrontSide, ...props }) {
  return (
    <meshPhysicalMaterial
      color={PAPER}
      map={map}
      roughness={0.88}
      sheen={0.5}
      sheenColor="#fff2d7"
      side={side}
      {...props}
    />
  )
}
