import React from 'react'
import { PAGE_W, PAGE_H } from '../../constants/book'
import { Box } from '../shared/Box'

export function PageStack({ side = 1 }) {
  const x = side * (PAGE_W / 2 + 0.035)
  return (
    <group position={[x, -0.025, 0]}>
      {Array.from({ length: 11 }).map((_, i) => (
        <Box
          key={i}
          args={[PAGE_W - 0.07, 0.008, PAGE_H - 0.05]}
          position={[0, i * 0.0095 + 0.004, 0]}
          color={i % 3 === 0 ? '#dfc79f' : i % 2 ? '#ead9b7' : '#e5d1ac'}
          roughness={0.96}
          radius={0.025}
        />
      ))}
    </group>
  )
}
