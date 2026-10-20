import { useEffect, useRef } from 'react'
import { useThree, useFrame } from '@react-three/fiber'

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

// Read-only frame-time telemetry for real-browser comparison with ?perf=classic.
// It never updates React state or drives the renderer. Frame intervals include
// JS scheduling and GPU blocking; this is not a WebGL GPU timer query.
export function FrameStatistics({ targetFps = 0 }) {
  const ref = useRef({ last:0, began:0, samples:[], count:0 })
  const gl = useThree(state => state.gl)
  useFrame(() => {
    const now=performance.now(), st=ref.current
    if(st.last>0) {
      const dt=now-st.last
      if(dt<10000) st.samples.push(dt)
      if(st.samples.length>120) st.samples.shift()
    }
    st.last=now
    st.count++
    if(st.began===0) st.began=now
    if(now-st.began<2000) return
    const data=[...st.samples].sort((a,b)=>a-b)
    const elapsed=(now-st.began)/1000
    window.__LUMISLE_FRAME_STATS__ = {
      measuredFps: Math.round(st.count/elapsed*10)/10,
      p50FrameMs: Math.round((data[Math.floor(data.length*.5)]||0)*10)/10,
      p95FrameMs: Math.round((data[Math.floor(data.length*.95)]||0)*10)/10,
      targetFps, pixelRatio:gl.getPixelRatio(), drawCalls:gl.info.render.calls,
      triangles:gl.info.render.triangles,
      frames:st.count,
      timestamp:Math.round(now)
    }
    st.began=now; st.count=0; st.samples.length=0
  })
  return null
}

// Weak GPUs: when the average frame stays well over budget, lower the pixel
// ratio in proportion to the overshoot (cost scales ~ with pixel count), never
// below 1 and never back up, so it cannot oscillate. Ignores the first
// seconds and outlier frames (shader compiles, tab switches).
export function AdaptiveResolution({ targetFps = 60, minDpr = 1 }) {
  const gl = useThree(state => state.gl)
  const setDpr = useThree(state => state.setDpr)
  const ref = useRef({ last: 0, sum: 0, n: 0, born: performance.now() })
  useFrame(() => {
    const st = ref.current, now = performance.now()
    const dt = st.last ? now - st.last : 0
    st.last = now
    if (now - st.born < 3000 || dt <= 0 || dt > 250) return
    st.sum += dt
    st.n++
    if (st.n < 30) return
    const mean = st.sum / st.n
    st.sum = 0
    st.n = 0
    const budget = 1000 / Math.max(1, targetFps)
    const current = gl.getPixelRatio()
    if (mean > budget * 1.5 && current > minDpr + 0.01) {
      const next = current * Math.sqrt((budget * 1.15) / mean)
      setDpr(Math.max(minDpr, Math.min(current - 0.1, Math.round(next * 20) / 20)))
    }
  })
  return null
}
