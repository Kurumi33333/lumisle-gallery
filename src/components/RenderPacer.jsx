import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'

// Demand-driven rendering: no renderer takeover via useFrame(priority=1).
// Invalidation coalesces: slow WebGL frames never pile up in a JS queue.
// This is a best-effort cap: controls/state changes can request extra frames.
export function RenderPacer({ fps = 30 }) {
  const invalidate = useThree(state => state.invalidate)
  useEffect(() => {
    let id=0, previous=-Infinity
    const interval=1000/Math.max(1, fps)
    const tick = now => {
      if (now - previous >= interval - 1) {
        previous=now
        invalidate()
      }
      id=requestAnimationFrame(tick)
    }
    id=requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [fps, invalidate])
  return null
}
