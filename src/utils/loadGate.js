// One gate for "everything the first frame of the opening needs is ready".
//
// The loading screen used to lift as soon as the hero book mounted, so the HDRI,
// desk wood and every prop popped in one by one afterwards. Now the screen (and the
// cinematic) wait for: the book, environment, desk, every prop GLB with its
// shaders compiled, and a warm-up compile of the whole scene.
// A timeout opens it regardless so a stalled CDN can never trap the page.

import { useSyncExternalStore } from 'react'
import * as THREE from 'three'

const FORCE_OPEN_MS = 20000
const SOURCES = ['book', 'env', 'desk', 'props', 'warm']

const ready = new Set()
const listeners = new Set()
let open = false
let propsMounted = false
let pendingProps = 0
let settleTimer = null
let snapshot = { open: false, ready: [] }

function emit() {
  snapshot = { open, ready: [...ready] }
  for (const fn of listeners) fn()
}

function evaluate() {
  if (open) return
  if (propsMounted && pendingProps <= 0) ready.add('props'); else ready.delete('props')
  if (SOURCES.every((name) => ready.has(name))) open = true
  emit()
}

// Props change state in bursts (fallback unmounts, then the loaded asset mounts):
// settle for a moment before judging so a transient zero is not read as "done".
function settle() {
  clearTimeout(settleTimer)
  settleTimer = setTimeout(evaluate, 60)
}

export const loadGate = {
  mark(name) { if (!ready.has(name)) { ready.add(name); emit(); evaluate() } },
  propsMounted() { propsMounted = true; settle() },
  propPending() { pendingProps++; settle() },
  propSettled() { pendingProps = Math.max(0, pendingProps - 1); settle() },
  skipProps() { propsMounted = true; pendingProps = 0; settle() },
  forceOpen() { if (!open) { open = true; emit() } },
  isOpen: () => open,
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  getSnapshot: () => snapshot,
  // Test/QA: restart the gate (e.g. a replay never needs it, but unit tests do).
  _reset() { ready.clear(); open = false; propsMounted = false; pendingProps = 0; emit() },
}

if (typeof window !== 'undefined') {
  setTimeout(() => loadGate.forceOpen(), FORCE_OPEN_MS)
  window.__LUMISLE_GATE__ = loadGate
}

export const GATE_SOURCES = SOURCES

export function useLoadGate() {
  return useSyncExternalStore(loadGate.subscribe, loadGate.getSnapshot, loadGate.getSnapshot)
}

// Programs are keyed by the render target's colour space. The scene is drawn into
// the post-processing composer's linear buffers, so compiling against the screen
// (sRGB) built a second, never-used set of programs and left the real ones to
// compile on first draw. Compile against a linear half-float target instead.
let probeTarget = null
export function compileForComposer(gl, object, camera, scene) {
  if (!gl.compileAsync) return Promise.resolve()
  probeTarget ||= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  const previous = gl.getRenderTarget()
  gl.setRenderTarget(probeTarget)
  let pending
  try { pending = gl.compileAsync(object, camera, scene) } finally { gl.setRenderTarget(previous) }
  return pending.catch(() => {})
}
