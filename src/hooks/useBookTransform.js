import { useState, useCallback, useRef, useEffect } from 'react'

export const DEFAULT_BOOK_TRANSFORM = {
  // Position in millimeters (Permanently locked per user choice)
  posX: -18.9,
  posY: 139.9,
  posZ: 178.6,
  // Rotation in degrees
  rotX: 50.9,
  rotY: 2.8,
  rotZ: -0.8,
  // Scale & Zoom
  scale: 0.59,
  cameraZoom: 1.0,
  // Warm Golden Lighting & Exposure (matching reference image)
  exposure: 1.18,
  ambientIntensity: 0.95,
  keyLightIntensity: 3.4,
  fillLightIntensity: 0.85,
  // Breathing animation settings
  breathingEnabled: true,
  breathAmp: 6.0,   // mm
  breathSpeed: 3.9, // seconds per cycle
  // Gizmo & Viewport settings
  gizmoMode: 'none',   // Default to clean view now that pose is finalized
  gizmoSpace: 'local', // 'world' | 'local'
  orbitEnabled: false,
}

export function useBookTransform(initialOverrides = {}) {
  const [transform, setTransformState] = useState(() => ({
    ...DEFAULT_BOOK_TRANSFORM,
    ...initialOverrides,
  }))

  const [panelOpen, setPanelOpen] = useState(false)
  const [isGizmoDragging, setIsGizmoDragging] = useState(false)
  const [copiedNotification, setCopiedNotification] = useState(false)

  const transformRef = useRef(transform)
  transformRef.current = transform

  const updateTransform = useCallback((updater) => {
    setTransformState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
      transformRef.current = next
      return next
    })
  }, [])

  const resetToDefaults = useCallback(() => {
    updateTransform(DEFAULT_BOOK_TRANSFORM)
  }, [updateTransform])

  const copyConfigSnippet = useCallback(() => {
    const {
      posX,
      posY,
      posZ,
      rotX,
      rotY,
      rotZ,
      scale,
      cameraZoom,
      exposure,
      ambientIntensity,
      keyLightIntensity,
      fillLightIntensity,
      breathAmp,
      breathSpeed,
    } = transformRef.current

    const snippet = JSON.stringify(
      {
        posX: Number(posX.toFixed(1)),
        posY: Number(posY.toFixed(1)),
        posZ: Number(posZ.toFixed(1)),
        rotX: Number(rotX.toFixed(1)),
        rotY: Number(rotY.toFixed(1)),
        rotZ: Number(rotZ.toFixed(1)),
        scale: Number(scale.toFixed(2)),
        cameraZoom: Number(cameraZoom.toFixed(2)),
        exposure: Number(exposure.toFixed(2)),
        ambientIntensity: Number(ambientIntensity.toFixed(2)),
        keyLightIntensity: Number(keyLightIntensity.toFixed(2)),
        fillLightIntensity: Number(fillLightIntensity.toFixed(2)),
        breathAmp: Number(breathAmp.toFixed(1)),
        breathSpeed: Number(breathSpeed.toFixed(1)),
      },
      null,
      2
    )

    if (navigator.clipboard) {
      navigator.clipboard.writeText(snippet)
      setCopiedNotification(true)
      setTimeout(() => setCopiedNotification(false), 2000)
    }
    return snippet
  }, [])

  // Keyboard shortcuts:
  // W: Translate mode, E: Rotate mode, R: Scale mode, Q: Close Gizmo, H: Toggle Panel
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't trigger shortcuts if user is typing in an input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

      if (e.key === 'w' || e.key === 'W') {
        updateTransform({ gizmoMode: 'translate' })
      } else if (e.key === 'e' || e.key === 'E') {
        updateTransform({ gizmoMode: 'rotate' })
      } else if (e.key === 'r' || e.key === 'R') {
        updateTransform({ gizmoMode: 'scale' })
      } else if (e.key === 'q' || e.key === 'Q') {
        updateTransform({ gizmoMode: 'none' })
      } else if (e.key === 'h' || e.key === 'H') {
        setPanelOpen((v) => !v)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [updateTransform])

  return {
    transform,
    transformRef,
    updateTransform,
    resetToDefaults,
    copyConfigSnippet,
    panelOpen,
    setPanelOpen,
    isGizmoDragging,
    setIsGizmoDragging,
    copiedNotification,
  }
}
