import { useState, useRef, useEffect, useCallback } from 'react'
import gsap from 'gsap'

export const TARGET_BOOK_POSE = {
  posX: 12.3,
  posY: 133.6,
  posZ: 183.1,
  rotX: 50.9,
  rotY: 2.8,
  rotZ: -0.8,
  scale: 0.59,
  breathingEnabled: true,
}

export const START_BOOK_POSE = {
  posX: 12.3,
  posY: 18.0, // Resting flat on desk
  posZ: 180.0,
  rotX: 0.0,  // Flat against table, cover facing up
  rotY: 0.0,
  rotZ: 0.0,
  scale: 0.59,
  breathingEnabled: false,
}

export function useIntroAnimation({ onTriggerOpeningPage } = {}) {
  const [introState, setIntroState] = useState('playing') // 'playing' | 'completed'
  const [activeModel, setActiveModel] = useState('closed') // 'closed' | 'open'
  const [uiOpacity, setUiOpacity] = useState(0)

  // High-performance refs read directly by Three.js useFrame without triggering React re-renders
  const poseRef = useRef({ ...START_BOOK_POSE })
  const burstRef = useRef({ val: 0 })
  const lightFactorRef = useRef({ val: 0.4 })
  const coverOpenRef = useRef({ val: 0 })
  const flipCascadeRef = useRef({ val: 0 })

  const timelineRef = useRef(null)
  const skipRequestedRef = useRef(false)
  const hasStartedRef = useRef(false)
  const sceneReadyRef = useRef(false)
  const introPagesReadyRef = useRef(false)
  const onTriggerRef = useRef(onTriggerOpeningPage)
  onTriggerRef.current = onTriggerOpeningPage

  // Skip animation immediately. Cancel deferred on-ready animation start too.
  const skipIntro = useCallback(() => {
    skipRequestedRef.current = true
    hasStartedRef.current = true
    if (timelineRef.current) {
      timelineRef.current.kill()
    }
    poseRef.current = { ...TARGET_BOOK_POSE }
    burstRef.current.val = 0
    lightFactorRef.current.val = 1.0
    coverOpenRef.current.val = 1.0
    flipCascadeRef.current.val = 4.0
    setActiveModel('open')
    setUiOpacity(1)
    setIntroState('completed')
    if (onTriggerRef.current) {
      onTriggerRef.current()
    }

    // Instantly reveal UI
    gsap.to(['.heroCopy', '.meta', '.pager'], {
      opacity: 1,
      y: 0,
      duration: 0.2,
      overwrite: 'auto',
    })
    gsap.to('.intro-skip-hint', {
      opacity: 0,
      duration: 0.1,
      overwrite: 'auto',
    })
  }, [])

  // Play / Replay opening cinematic animation
  const playIntro = useCallback(() => {
    skipRequestedRef.current = false
    if (timelineRef.current) {
      timelineRef.current.kill()
    }

    // Reset initial state: closed on table
    poseRef.current = { ...START_BOOK_POSE }
    burstRef.current.val = 0
    lightFactorRef.current.val = 0.4
    coverOpenRef.current.val = 0.0
    flipCascadeRef.current.val = 0.0
    setActiveModel('open')
    setUiOpacity(0)
    setIntroState('playing')

    // Initial UI hidden
    gsap.set(['.heroCopy', '.meta', '.pager'], { opacity: 0, y: 8 })
    gsap.set('.intro-skip-hint', { opacity: 1 })

    const tl = gsap.timeline({
      onComplete: () => {
        // Commit the final pose before the state switches to interactive rendering.
        coverOpenRef.current.val = 1.0
        flipCascadeRef.current.val = 3.4
        poseRef.current = { ...TARGET_BOOK_POSE }
        burstRef.current.val = 0
        lightFactorRef.current.val = 1.0
        setUiOpacity(1)
        setIntroState('completed')
      },
    })
    timelineRef.current = tl

    // Expose for testing/debugging
    if (typeof window !== 'undefined') {
      window.__DEBUG_INTRO_TL__ = tl
    }

    // Stage 1: Resting on table (0.0s -> 0.3s)
    tl.to({}, { duration: 0.3 })

    // Stage 2: Gentle Anti-Gravity Levitation & 3D Tilt (0.3s -> 1.7s)
    tl.to(
      poseRef.current,
      {
        posY: TARGET_BOOK_POSE.posY,
        rotX: TARGET_BOOK_POSE.rotX,
        rotY: TARGET_BOOK_POSE.rotY,
        rotZ: TARGET_BOOK_POSE.rotZ,
        duration: 1.4,
        ease: 'power2.out',
      },
      0.3
    )

    // Warm daylight gently illuminates floating grimoire
    tl.to(
      lightFactorRef.current,
      {
        val: 1.0,
        duration: 1.4,
        ease: 'power1.inOut',
      },
      0.3
    )

    // Stage 3: Authentic Physical Cover Opening (1.2s -> 2.2s)
    // Front cover rotates open from 0° closed to 167° open wing
    tl.to(
      coverOpenRef.current,
      {
        val: 1.0,
        duration: 1.0,
        ease: 'power2.inOut',
      },
      1.2
    )

    // Stage 4: Cascading Continuous Page Turns ("一直翻，一直翻，一直翻") (1.5s -> 3.3s)
    // 4 successive spreads riffle through in fluid succession landing at Spread 1
    tl.to(
      flipCascadeRef.current,
      {
        val: 3.4,
        duration: 1.8,
        ease: 'power1.inOut',
      },
      1.5
    )

    // Stage 4: UI Reveal (2.1s -> 2.85s)
    tl.to(
      ['.heroCopy', '.meta', '.pager'],
      {
        opacity: 1,
        y: 0,
        duration: 0.75,
        stagger: 0.1,
        ease: 'power2.out',
        onStart: () => setUiOpacity(1),
      },
      2.1
    )

    tl.to(
      '.intro-skip-hint',
      {
        opacity: 0,
        duration: 0.4,
        ease: 'power1.out',
      },
      2.3
    )
  }, [])

  // Both prerequisites are required. Starting with placeholder textures causes
  // photo swaps in the middle of the cinematic on slow first visits.
  const tryStartIntro = useCallback(() => {
    if (!sceneReadyRef.current || !introPagesReadyRef.current ||
        hasStartedRef.current || skipRequestedRef.current) return
    hasStartedRef.current = true
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!skipRequestedRef.current) playIntro()
      })
    })
  }, [playIntro])

  const onSceneReady = useCallback(() => {
    sceneReadyRef.current = true
    tryStartIntro()
  }, [tryStartIntro])

  const onIntroPagesReady = useCallback(() => {
    introPagesReadyRef.current = true
    tryStartIntro()
  }, [tryStartIntro])

  // If the scene-ready signal was lost, still wait for the actual photo assets.
  useEffect(() => {
    const timer = setTimeout(() => {
      sceneReadyRef.current = true
      tryStartIntro()
    }, 8000)
    return () => {
      clearTimeout(timer)
      if (timelineRef.current) timelineRef.current.kill()
    }
  }, [tryStartIntro])

  return {
    introState,
    activeModel,
    poseRef,
    burstRef,
    lightFactorRef,
    coverOpenRef,
    flipCascadeRef,
    uiOpacity,
    playIntro,
    skipIntro,
    onSceneReady,
    onIntroPagesReady,
    getLivePose: () => poseRef.current,
  }
}

