import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { flushSync } from 'react-dom'
import * as THREE from 'three'
import { MOTION } from '../utils/motion.js'

/**
 * useBookInteraction
 *
 * Physical Tactile Interaction Controller for Lumisle Gallery book flipping.
 * Features:
 *  - Interactive Drag-to-Peel with spring completion (>0.38 progress or fling velocity)
 *  - Click-to-Flip, one unhurried leaf turn (easing lives in the page kinematics)
 *  - Corner Hover Tease: distance-based dynamic 3D peel lifting on right bottom corner
 *  - Rapid Click Buffering: queues flips clicked during late animation (>0.7)
 *  - Full R3F mesh event handlers and global pointer drag capture
 */
export function useBookInteraction({
  initialPage = 8,
  minPage = 2,
  maxPage = 48,
  step = 2,
  commitThreshold = 0.38,
  flingThreshold = 0.75,
  flipDuration = 600, // ms for click flip
  enabled = true, // Block user page interactions during the cinematic
} = {}) {
  // Primary interaction states
  const [page, setPageState] = useState(initialPage)
  const [flipProgress, setFlipProgressState] = useState(0.0) // 0.0 to 1.0
  const [isFlipping, setIsFlippingState] = useState(false)
  const [isDragging, setIsDraggingState] = useState(false)
  const [flipDirection, setFlipDirectionState] = useState(1) // 1 = forward, -1 = backward
  const [cornerTease, setCornerTeaseState] = useState(0.0) // 0.0 to 1.0

  // Refs for zero-latency frame tracking and async animation loops
  const pageRef = useRef(initialPage)
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled
  const flipProgressRef = useRef(0.0)
  const isFlippingRef = useRef(false)
  const isDraggingRef = useRef(false)
  const flipDirectionRef = useRef(1)
  const cornerTeaseRef = useRef(0.0)
  const targetCornerTeaseRef = useRef(0.0)

  // Animation and interaction tracking refs
  const animFrameRef = useRef(null)
  const teaseAnimFrameRef = useRef(null)
  const flipQueueRef = useRef([]) // Buffers rapid continuous clicks
  const executeFlipRef = useRef(null)
  const handleFlipCompleteRef = useRef(null)

  // Drag tracking state
  const dragRef = useRef({
    active: false,
    started: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    direction: 1, // 1 for right page (flip forward), -1 for left page (flip backward)
    lastX: 0,
    lastTime: 0,
    velocity: 0, // progress units per second
  })

  // Synchronize state and refs
  const setPage = useCallback((newPageOrFn) => {
    const prev = pageRef.current
    const next = typeof newPageOrFn === 'function' ? newPageOrFn(prev) : newPageOrFn
    const clamped = Math.min(maxPage, Math.max(minPage, next))
    pageRef.current = clamped
    setPageState(clamped)
  }, [minPage, maxPage])

  // High-frequency physical motion must not re-render the full React scene.
  // Only explicit test/UI setters and lifecycle boundaries publish React state.
  const setMotionProgress = useCallback((val) => {
    flipProgressRef.current = Math.max(0, Math.min(1.0, val))
  }, [])

  const setFlipProgress = useCallback((val) => {
    const clamped = Math.max(0, Math.min(1.0, val))
    flipProgressRef.current = clamped
    setFlipProgressState(clamped)
  }, [])

  const setFlipProgressWithDir = useCallback((val, dir) => {
    const clamped = Math.max(0, Math.min(1.0, val))
    flipProgressRef.current = clamped
    setFlipProgressState(clamped)
    if (dir !== undefined) {
      flipDirectionRef.current = dir
      setFlipDirectionState(dir)
    }
    const flipping = clamped > 0.0001
    isFlippingRef.current = flipping
    setIsFlippingState(flipping)
  }, [])

  const setIsFlipping = useCallback((val) => {
    isFlippingRef.current = val
    setIsFlippingState(val)
  }, [])

  const setIsDragging = useCallback((val) => {
    isDraggingRef.current = val
    setIsDraggingState(val)
  }, [])

  const setFlipDirection = useCallback((dir) => {
    flipDirectionRef.current = dir
    setFlipDirectionState(dir)
  }, [])

  const setCornerTease = useCallback((val) => {
    const clamped = Math.max(0, Math.min(1.0, val))
    cornerTeaseRef.current = clamped
    teaseVisibleRef.current = clamped > 0.001
    setCornerTeaseState(clamped)
  }, [])

  const teaseVisibleRef = useRef(false)
  const publishTeaseEdge = useCallback((val) => {
    const visible = val > 0.001
    if (visible !== teaseVisibleRef.current) {
      teaseVisibleRef.current = visible
      setCornerTeaseState(visible ? Math.max(val, 0.002) : 0)
    }
  }, [])

  // Navigation limits
  const canFlipNext = page < maxPage
  const canFlipPrev = page > minPage

  // ---------------------------------------------------------------------------
  // Smooth Corner Tease Interpolator (Delta-time based exponential lerp in RAF)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let running = true
    let lastTime = performance.now()

    const stepTease = (now) => {
      if (!running) return

      const dt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now

      // Suppress tease if flipping or dragging
      const target = isFlippingRef.current || isDraggingRef.current ? 0.0 : targetCornerTeaseRef.current
      const current = cornerTeaseRef.current

      if (Math.abs(current - target) > 0.002) {
        // Frame-rate independent responsive attack (speed 14) and smooth decay (speed 8)
        const speed = target > current ? MOTION.tease.attack : MOTION.tease.decay
        const factor = 1.0 - Math.exp(-speed * dt)
        let next = THREE.MathUtils.lerp(current, target, factor)
        if (target === 0 && next < MOTION.tease.snapBelow) {
          next = 0.0
        }
        cornerTeaseRef.current = next
        // The curl itself is read from the ref every frame; React only needs to
        // know when the dynamic leaf must be mounted (0 <-> >0).
        publishTeaseEdge(next)
      } else if (current !== target) {
        cornerTeaseRef.current = target
        publishTeaseEdge(target)
      }

      teaseAnimFrameRef.current = requestAnimationFrame(stepTease)
    }

    teaseAnimFrameRef.current = requestAnimationFrame(stepTease)
    return () => {
      running = false
      if (teaseAnimFrameRef.current) cancelAnimationFrame(teaseAnimFrameRef.current)
    }
  }, [])

  // ---------------------------------------------------------------------------
  // Physics Spring & Cubic Page Turn Animations
  // ---------------------------------------------------------------------------

  /**
   * Executes spring animation from current progress to target (1.0 or 0.0).
   * Uses critically damped analytical spring physics:
   * x(t) = target + (c1 + c2 * t) * exp(-omega * t)
   */
  const runSpringAnimation = useCallback(
    (targetVal, initialVelocity = 0, onComplete) => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)

      const startVal = flipProgressRef.current
      let startTime = null
      const omega = MOTION.springOmega // Natural frequency of the release spring
      const c1 = startVal - targetVal
      const c2 = initialVelocity + omega * c1

      const step = (now) => {
        if (startTime === null) startTime = now
        const t = (now - startTime) / 1000 // elapsed seconds

        // Damped harmonic analytical curve
        const delta = (c1 + c2 * t) * Math.exp(-omega * t)
        const currentVal = targetVal + delta
        const clampedVal = Math.max(0, Math.min(1.0, currentVal))

        setMotionProgress(clampedVal)

        // Settle condition: within 0.002 of target or max 650ms elapsed
        if (Math.abs(currentVal - targetVal) < 0.002 || t > 0.65) {
          setFlipProgress(targetVal)
          if (onComplete) onComplete()
        } else {
          animFrameRef.current = requestAnimationFrame(step)
        }
      }

      animFrameRef.current = requestAnimationFrame(step)
    },
    [setMotionProgress, setFlipProgress]
  )

  /**
   * Click-to-Flip with authentic cubic ease paper curve.
   * If there are queued flips pending, runs at accelerated 360ms duration so rapid flipping is snappy.
   */
  const executeFlip = useCallback(
    (targetDir = 1) => {
      // Bounds check against pageRef.current
      if (targetDir > 0 && pageRef.current >= maxPage) {
        flipQueueRef.current = []
        setIsFlipping(false)
        return
      }
      if (targetDir < 0 && pageRef.current <= minPage) {
        flipQueueRef.current = []
        setIsFlipping(false)
        return
      }

      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current)
        animFrameRef.current = null
      }

      setIsFlipping(true)
      setFlipDirection(targetDir)
      targetCornerTeaseRef.current = 0.0
      setCornerTease(0.0)

      let last = null
      let rawT = 0

      const step = (now) => {
        // Integrate progress per frame so the speed can change mid-flip: the
        // moment further clicks are waiting, the leaf in the air speeds up
        // instead of finishing its slow turn first.
        const dt = last === null ? 0 : Math.min(64, now - last)
        last = now
        const duration = flipQueueRef.current.length > 0 ? MOTION.flip.queuedMs : flipDuration
        rawT = Math.min(1.0, rawT + dt / duration)

        // Progress is deliberately LINEAR in time. SkinnedDynamicPage already
        // eases the root rotation (flipRotationProgress is a smoothstep) and
        // drives the curl and hinge lift with sin(pi*p); also easing here
        // doubled it, so the leaf idled for the first and last quarter and
        // then whipped across the spine in the middle 250ms.
        setMotionProgress(rawT)

        if (rawT < 1.0) {
          animFrameRef.current = requestAnimationFrame(step)
        } else {
          animFrameRef.current = null
          setFlipProgress(1.0)
          handleFlipCompleteRef.current?.(targetDir)
        }
      }

      animFrameRef.current = requestAnimationFrame(step)
    },
    [flipDuration, maxPage, minPage, setCornerTease, setFlipDirection, setMotionProgress, setFlipProgress, setIsFlipping]
  )
  executeFlipRef.current = executeFlip

  /**
   * Finalizes a flip when progress reaches 1.0.
   * Updates page number, resets progress, and immediately processes any queued flips.
   */
  const handleFlipComplete = useCallback(
    (dir) => {
      // 1. Commit the new page and the reset progress together, and only then
      // zero the 60fps ref. The leaf keeps its landed pose (identical to the
      // new resting page) until the static surfaces carry the new spread, so
      // the old spread is never exposed for a frame.
      flushSync(() => {
        setPage((p) => (dir > 0 ? Math.min(maxPage, p + step) : Math.max(minPage, p - step)))
        setFlipProgressState(0.0)
        if (flipQueueRef.current.length === 0) {
          setIsFlippingState(false)
          setIsDraggingState(false)
        }
      })
      flipProgressRef.current = 0.0

      // 2. Process queued rapid clicks
      if (flipQueueRef.current.length > 0) {
        const nextDir = flipQueueRef.current.shift()
        if (
          (nextDir > 0 && pageRef.current < maxPage) ||
          (nextDir < 0 && pageRef.current > minPage)
        ) {
          executeFlipRef.current?.(nextDir)
          return
        } else {
          flipQueueRef.current = []
        }
      }

      // 3. Queue finished and idle
      setIsFlipping(false)
      setIsDragging(false)
    },
    [maxPage, minPage, step, setPage, setFlipProgress, setIsFlipping, setIsDragging]
  )
  handleFlipCompleteRef.current = handleFlipComplete

  /**
   * Main Flip Trigger (usable by UI buttons, pager, keyboard shortcuts, or mesh clicks)
   */
  const triggerFlip = useCallback(
    (targetDir = 1) => {
      if (!enabledRef.current) return
      // Calculate projected page based on current page + pending flips
      const pendingOffset = flipQueueRef.current.reduce((acc, d) => acc + d * step, 0)
      const projected =
        pageRef.current +
        (isFlippingRef.current ? flipDirectionRef.current * step + pendingOffset : pendingOffset)

      if (targetDir > 0 && projected >= maxPage) return
      if (targetDir < 0 && projected <= minPage) return

      if (isFlippingRef.current) {
        // Queue click (cap at 6 to prevent runaway clicks)
        if (flipQueueRef.current.length < 6) {
          flipQueueRef.current.push(targetDir)
        }
        return
      }

      executeFlip(targetDir)
    },
    [maxPage, minPage, step, executeFlip]
  )

  const flipNext = useCallback(() => triggerFlip(1), [triggerFlip])
  const flipPrev = useCallback(() => triggerFlip(-1), [triggerFlip])

  // ---------------------------------------------------------------------------
  // Interactive Drag-to-Peel Logic
  // ---------------------------------------------------------------------------

  const startDrag = useCallback(
    (e, dir) => {
      if (!enabledRef.current) return
      // Check page boundaries
      if (dir > 0 && pageRef.current >= maxPage) return
      if (dir < 0 && pageRef.current <= minPage) return

      const clientX = e.clientX ?? e.nativeEvent?.clientX ?? 0
      const clientY = e.clientY ?? e.nativeEvent?.clientY ?? 0

      dragRef.current = {
        active: true,
        started: false,
        startX: clientX,
        startY: clientY,
        startTime: performance.now(),
        direction: dir,
        lastX: clientX,
        lastTime: performance.now(),
        velocity: 0,
      }
    },
    [maxPage, minPage]
  )

  const updateDrag = useCallback(
    (e) => {
      if (!dragRef.current.active) return

      const clientX = e.clientX ?? e.nativeEvent?.clientX ?? 0
      const clientY = e.clientY ?? e.nativeEvent?.clientY ?? 0
      const now = performance.now()

      const deltaX =
        dragRef.current.direction > 0
          ? dragRef.current.startX - clientX // Drag left on right page to flip forward
          : clientX - dragRef.current.startX // Drag right on left page to flip backward

      const totalDist = Math.hypot(
        clientX - dragRef.current.startX,
        clientY - dragRef.current.startY
      )

      // Deadband check: require > 6px movement before engaging peel
      if (!dragRef.current.started) {
        if (totalDist > 6) {
          if (animFrameRef.current) {
            cancelAnimationFrame(animFrameRef.current)
            animFrameRef.current = null
          }
          flipQueueRef.current = [] // Drag overrides pending queued automated clicks
          dragRef.current.started = true
          setIsDragging(true)
          setIsFlipping(true)
          setFlipDirection(dragRef.current.direction)
          targetCornerTeaseRef.current = 0.0
          setCornerTease(0.0)
        } else {
          return
        }
      }

      // Drag distance scale: responsive to screen width (typically ~260px to 380px)
      const dragScale = Math.max(220, Math.min(window.innerWidth * 0.28, 380))
      const rawProgress = Math.max(0.0, Math.min(1.0, deltaX / dragScale))

      // Track fling velocity (progress units per second)
      const dt = (now - dragRef.current.lastTime) / 1000
      if (dt > 0.004) {
        const dx = rawProgress - flipProgressRef.current
        const instVelocity = dx / dt
        dragRef.current.velocity = dragRef.current.velocity * 0.4 + instVelocity * 0.6
        dragRef.current.lastX = clientX
        dragRef.current.lastTime = now
      }

      setMotionProgress(rawProgress)
    },
    [setCornerTease, setFlipDirection, setMotionProgress, setIsDragging, setIsFlipping]
  )

  const endDrag = useCallback(
    (e) => {
      if (!dragRef.current.active) return

      const wasStarted = dragRef.current.started
      const dir = dragRef.current.direction
      const velocity = dragRef.current.velocity
      const currentProgress = flipProgressRef.current

      dragRef.current.active = false
      dragRef.current.started = false
      setIsDragging(false)

      // If user merely clicked without moving beyond deadband, perform Click-to-Flip
      if (!wasStarted) {
        triggerFlip(dir)
        return
      }

      // Completion conditions:
      //  1. Reached threshold progress (> 0.38) without negative fling
      //  2. Fling velocity exceeds fling threshold (> 0.75 progress/sec)
      const shouldComplete =
        (currentProgress >= commitThreshold && velocity > -0.3) ||
        velocity >= flingThreshold

      if (shouldComplete) {
        // Smooth spring glide to 1.0 (flip succeeds)
        runSpringAnimation(1.0, Math.max(0, velocity), () => {
          handleFlipCompleteRef.current?.(dir)
        })
      } else {
        // Spring bounce back to 0.0 (flip cancelled)
        runSpringAnimation(0.0, Math.min(0, velocity), () => {
          setFlipProgress(0.0)
          setIsFlipping(false)
          flipQueueRef.current = []
        })
      }
    },
    [
      commitThreshold,
      flingThreshold,
      runSpringAnimation,
      setFlipProgress,
      setIsDragging,
      setIsFlipping,
      triggerFlip,
    ]
  )

  // Attach global window listeners when dragging so fast off-mesh mouse sweeps never get stuck
  useEffect(() => {
    const handleGlobalMove = (e) => {
      if (dragRef.current.active) {
        updateDrag(e)
      }
    }

    const handleGlobalUp = (e) => {
      if (dragRef.current.active) {
        endDrag(e)
      }
    }

    window.addEventListener('pointermove', handleGlobalMove)
    window.addEventListener('pointerup', handleGlobalUp)
    return () => {
      window.removeEventListener('pointermove', handleGlobalMove)
      window.removeEventListener('pointerup', handleGlobalUp)
    }
  }, [updateDrag, endDrag])

  // ---------------------------------------------------------------------------
  // Corner Hover Tease Tracker
  // ---------------------------------------------------------------------------
  const updateCornerHover = useCallback(
    (e) => {
      if (isFlippingRef.current || isDraggingRef.current) {
        targetCornerTeaseRef.current = 0.0
        return
      }

      // 1. Precise 3D raycast detection if R3F intersection is available
      if (e.point && e.object) {
        try {
          // Right page block: width 0.208, length 0.286
          // In local coordinates of RightPageBlock: corner is at (+0.104, +0.143)
          const localPt = e.object.worldToLocal(e.point.clone())
          const cornerDist = Math.hypot(localPt.x - 0.104, localPt.z - 0.143)
          const hoverRadius3D = 0.075 // 75mm hover activation radius

          if (cornerDist < hoverRadius3D) {
            const factor = 1.0 - cornerDist / hoverRadius3D
            targetCornerTeaseRef.current = Math.min(1.0, Math.max(0.0, factor * 1.3))
            return
          }
        } catch {
          // Fallback to screen distance if transform fails
        }
      }

      // 2. Fallback: 2D Screen distance tracking
      const clientX = e.clientX ?? e.nativeEvent?.clientX
      const clientY = e.clientY ?? e.nativeEvent?.clientY
      if (clientX !== undefined && clientY !== undefined && e.currentTarget?.getBoundingClientRect) {
        const rect = e.currentTarget.getBoundingClientRect()
        const cornerDistPx = Math.hypot(clientX - rect.right, clientY - rect.bottom)
        const radiusPx = 70

        if (cornerDistPx < radiusPx) {
          const factor = 1.0 - cornerDistPx / radiusPx
          targetCornerTeaseRef.current = Math.min(1.0, Math.max(0.0, factor * 1.25))
          return
        }
      }

      targetCornerTeaseRef.current = 0.0
    },
    []
  )

  const clearCornerHover = useCallback(() => {
    targetCornerTeaseRef.current = 0.0
  }, [])

  // ---------------------------------------------------------------------------
  // Clean R3F Mesh Event Prop Generators
  // ---------------------------------------------------------------------------

  // Handlers for Right Page Block (Forward Flip / Corner Tease)
  const handleRightPointerDown = useCallback(
    (e) => {
      e.stopPropagation()
      startDrag(e, 1)
    },
    [startDrag]
  )

  const handleRightPointerMove = useCallback(
    (e) => {
      e.stopPropagation()
      updateCornerHover(e)
    },
    [updateCornerHover]
  )

  const handleRightPointerUp = useCallback(
    (e) => {
      e.stopPropagation()
      endDrag(e)
    },
    [endDrag]
  )

  const handleRightPointerEnter = useCallback(
    (e) => {
      e.stopPropagation()
      document.body.style.cursor = 'grab'
      updateCornerHover(e)
    },
    [updateCornerHover]
  )

  const handleRightPointerLeave = useCallback(
    (e) => {
      e.stopPropagation()
      document.body.style.cursor = 'default'
      clearCornerHover()
    },
    [clearCornerHover]
  )

  // Handlers for Left Page Block (Backward Flip)
  const handleLeftPointerDown = useCallback(
    (e) => {
      e.stopPropagation()
      startDrag(e, -1)
    },
    [startDrag]
  )

  const handleLeftPointerMove = useCallback((e) => {
    e.stopPropagation()
  }, [])

  const handleLeftPointerUp = useCallback(
    (e) => {
      e.stopPropagation()
      endDrag(e)
    },
    [endDrag]
  )

  const handleLeftPointerEnter = useCallback((e) => {
    e.stopPropagation()
    document.body.style.cursor = 'grab'
  }, [])

  const handleLeftPointerLeave = useCallback((e) => {
    e.stopPropagation()
    document.body.style.cursor = 'default'
  }, [])

  // Bundled props for easy spreading into R3F meshes or groups:
  // e.g. <group name="RightPageBlock" {...rightBlockProps}>
  const rightBlockProps = useMemo(
    () => ({
      onPointerDown: handleRightPointerDown,
      onPointerMove: handleRightPointerMove,
      onPointerUp: handleRightPointerUp,
      onPointerEnter: handleRightPointerEnter,
      onPointerLeave: handleRightPointerLeave,
      onPointerOver: handleRightPointerEnter,
      onPointerOut: handleRightPointerLeave,
    }),
    [
      handleRightPointerDown,
      handleRightPointerMove,
      handleRightPointerUp,
      handleRightPointerEnter,
      handleRightPointerLeave,
    ]
  )

  const leftBlockProps = useMemo(
    () => ({
      onPointerDown: handleLeftPointerDown,
      onPointerMove: handleLeftPointerMove,
      onPointerUp: handleLeftPointerUp,
      onPointerEnter: handleLeftPointerEnter,
      onPointerLeave: handleLeftPointerLeave,
      onPointerOver: handleLeftPointerEnter,
      onPointerOut: handleLeftPointerLeave,
    }),
    [
      handleLeftPointerDown,
      handleLeftPointerMove,
      handleLeftPointerUp,
      handleLeftPointerEnter,
      handleLeftPointerLeave,
    ]
  )

  const getState = useCallback(
    () => ({
      page: pageRef.current,
      flipProgress: flipProgressRef.current,
      isFlipping: isFlippingRef.current,
      isDragging: isDraggingRef.current,
      flipDirection: flipDirectionRef.current,
      cornerTease: cornerTeaseRef.current,
    }),
    []
  )

  const setCornerTeaseTarget = useCallback((val) => {
    targetCornerTeaseRef.current = enabledRef.current
      ? Math.max(0, Math.min(1.0, val)) : 0
  }, [])

  // Replay must restore the same page and idle state that the cinematic
  // will settle into, and cancel any in-flight interactive flip.
  const resetBook = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = null
    }
    flipQueueRef.current = []
    dragRef.current.active = false
    dragRef.current.started = false
    targetCornerTeaseRef.current = 0
    setPage(initialPage)
    setFlipProgress(0)
    setIsFlipping(false)
    setIsDragging(false)
    setFlipDirection(1)
    setCornerTease(0)
  }, [initialPage, setPage, setFlipProgress, setIsFlipping,
      setIsDragging, setFlipDirection, setCornerTease])

  return {
    // State
    page,
    setPage,
    resetBook,
    flipProgress,
    flipProgressRef,
    setFlipProgress,
    setFlipProgressWithDir,
    isFlipping,
    isDragging,
    flipDirection,
    cornerTease,
    cornerTeaseRef,

    // Navigation limits
    canFlipNext,
    canFlipPrev,
    minPage,
    maxPage,

    // Controls
    triggerFlip,
    startFlip: triggerFlip,
    flipNext,
    flipPrev,
    getState,
    setCornerTease,
    setCornerTeaseTarget,

    // Bundled mesh props
    rightBlockProps,
    leftBlockProps,

    // Individual callbacks
    onRightPointerDown: handleRightPointerDown,
    onRightPointerMove: handleRightPointerMove,
    onRightPointerUp: handleRightPointerUp,
    onRightPointerEnter: handleRightPointerEnter,
    onRightPointerLeave: handleRightPointerLeave,

    onLeftPointerDown: handleLeftPointerDown,
    onLeftPointerMove: handleLeftPointerMove,
    onLeftPointerUp: handleLeftPointerUp,
    onLeftPointerEnter: handleLeftPointerEnter,
    onLeftPointerLeave: handleLeftPointerLeave,
  }
}
