import React, { useMemo } from 'react'
import * as THREE from 'three'
import { PAGE_W, PAGE_H } from '../../constants/book'

const SEG_X = 24
const SEG_Z = 4

function createStaticPageGeometry(side) {
  const geometry = new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEG_X, SEG_Z)
  const pos = geometry.attributes.position

  for (let i = 0; i < pos.count; i++) {
    const origX = pos.getX(i)
    const origY = pos.getY(i)

    let x, t
    if (side === 1) {
      // Right page: spine at x = 0, outer edge at x = PAGE_W
      x = origX + PAGE_W / 2
      t = THREE.MathUtils.clamp(x / PAGE_W, 0, 1)
    } else {
      // Left page: outer edge at x = -PAGE_W, spine at x = 0
      x = origX - PAGE_W / 2
      t = THREE.MathUtils.clamp(-x / PAGE_W, 0, 1)
    }

    // Spine gutter at t = 0: y = 0.138; crest at t ~ 0.8: y = 0.158; outer edge at t = 1.0: y = 0.154
    const y = 0.138 + 0.022 * Math.sin(t * Math.PI * 0.62) - 0.004 * t * t
    const z = -origY

    pos.setXYZ(i, x, y, z)
  }

  geometry.computeVertexNormals()
  return geometry
}

export function StaticPage({ side = 1, texture, visible = true }) {
  const geometry = useMemo(() => createStaticPageGeometry(side), [side])

  return (
    <mesh geometry={geometry} visible={visible} castShadow receiveShadow>
      <meshPhysicalMaterial
        map={texture}
        color="#fcf6ec"
        roughness={0.82}
        sheen={0.62}
        sheenColor="#fff4df"
        side={THREE.FrontSide}
        polygonOffset={true}
        polygonOffsetFactor={-2}
        polygonOffsetUnits={-2}
      />
    </mesh>
  )
}
