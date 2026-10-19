import { selectedBookRotation } from '../utils/bookStraightening.js'
import { useState, useRef, useEffect, useCallback } from 'react'
import gsap from 'gsap'
import { WAND_TIMELINE, wandIntroEnabled, wandBookOffset } from '../utils/wandIntro.js'

const WAND_ENABLED = typeof window === 'undefined' || wandIntroEnabled(window.location.search)
const WAND_REST = Object.freeze({ appear: 0, draw: 0, ring: 1, shock: 0 })

export const TARGET_BOOK_POSE = {
  posX: 12.3,
  posY: 94.0,
  posZ: 82.0,
  ...selectedBookRotation(typeof window === 'undefined' ? '' : window.location.search),
  scale: 0.59,
  breathingEnabled: false,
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
  // The presented sheet's progress follows the target without skipping large
  // intervals when WebGL frames stall. Only the book render loop writes it.
  const displayedCascadeRef = useRef({ val: 0 })
  // Wand opening: appear / draw / ring / shock, each 0..1, read by MagicWandIntro.
  const wandRef = useRef({ ...WAND_REST })

  const timelineRef = useRef(null)
  // -1 = not armed; 0..2 = genuine Three/R3F frames after final photo.
  const terminalRenderFramesRef = useRef(-1)
  const skipRequestedRef = useRef(false)
  const hasStartedRef = useRef(false)
  const sceneReadyRef = useRef(false)
  const introPagesReadyRef = useRef(false)
  const onTriggerRef = useRef(onTriggerOpeningPage)
  onTriggerRef.current = onTriggerOpeningPage

  // Skip animation immediately. Cancel deferred on-ready animation start too.
  const skipIntro = useCallback(() => {
    terminalRenderFramesRef.current = -1
    skipRequestedRef.current = true
    hasStartedRef.current = true
    if (timelineRef.current) {
      timelineRef.current.kill()
    }
    poseRef.current = { ...TARGET_BOOK_POSE }
    burstRef.current.val = 0
    lightFactorRef.current.val = 1.0
    coverOpenRef.current.val = 1.0
    flipCascadeRef.current.val = 3.0
    displayedCascadeRef.current.val = 3.0
    wandRef.current = { ...WAND_REST }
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
    terminalRenderFramesRef.current = -1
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
    displayedCascadeRef.current.val = 0.0
    wandRef.current = { ...WAND_REST }
    setActiveModel('open')
    setUiOpacity(0)
    setIntroState('playing')

    // Initial UI hidden
    gsap.set(['.heroCopy', '.meta', '.pager'], { opacity: 0, y: 8 })
    gsap.set('.intro-skip-hint', { opacity: 1 })

    const tl = gsap.timeline({
      onComplete: () => {
        // The terminal book/photos/light should be rendered while the scene
        // is STILL in cinematic mode, before React reconciles completed mode.
        // Previously the leaf was hidden in the same tick that it landed,
        // revealing a stale under-sheet for a single rendered frame.
        coverOpenRef.current.val = 1.0
        flipCascadeRef.current.val = 3.0
        lightFactorRef.current.val = 1.0
        poseRef.current = { ...TARGET_BOOK_POSE }
        terminalRenderFramesRef.current = 0
      },
    })
    timelineRef.current = tl

    // Expose for testing/debugging
    if (typeof window !== 'undefined') {
      window.__DEBUG_INTRO_TL__ = tl
    }

    // Stage 0: a wand draws a glowing circle around the closed album, a flash
    // rolls outward, and only then does the original opening below begin.
    const OFF = wandBookOffset(WAND_ENABLED)
    if (WAND_ENABLED) {
      const w = WAND_TIMELINE
      const wand = wandRef.current
      tl.to(wand, { appear: 1, duration: w.appearFor, ease: 'power2.out' }, w.appearAt)
      tl.to(wand, { draw: 1, duration: w.drawFor, ease: 'power1.inOut' }, w.drawAt)
      tl.to(wand, { shock: 1, duration: w.flashFor, ease: 'power2.out' }, w.flashAt)
      tl.to(burstRef.current, { val: 1, duration: 0.18, ease: 'power2.out' }, w.flashAt)
      tl.to(burstRef.current, { val: 0, duration: 0.75, ease: 'power2.in' }, w.flashAt + 0.18)
      tl.to(wand, { appear: 0, duration: w.leaveFor, ease: 'power2.in' }, w.leaveAt)
      tl.to(wand, { ring: 0, duration: w.ringFadeFor, ease: 'power1.in' }, w.ringFadeAt)
    }

    // Stage 1: Resting on table (0.0s -> 0.3s)
    tl.to({}, { duration: 0.3 + OFF })

    // Stage 2: Gentle Anti-Gravity Levitation & 3D Tilt (0.3s -> 1.7s)
    tl.to(
      poseRef.current,
      {
        posY: TARGET_BOOK_POSE.posY,
        posZ: TARGET_BOOK_POSE.posZ,
        rotX: TARGET_BOOK_POSE.rotX,
        rotY: TARGET_BOOK_POSE.rotY,
        rotZ: TARGET_BOOK_POSE.rotZ,
        duration: 1.4,
        ease: 'power2.out',
      },
      0.3 + OFF
    )

    // Warm daylight gently illuminates floating grimoire
    tl.to(
      lightFactorRef.current,
      {
        val: 1.0,
        duration: 1.4,
        ease: 'power1.inOut',
      },
      0.3 + OFF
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
      1.2 + OFF
    )

    // Stage 4: Paper riffling waits for the opening cover to settle.
    // Three backwards page turns (2.1s -> 4.0s)
    // Three physically backward page turns move spreads 4 → 3 → 2 → 1
    tl.to(
      flipCascadeRef.current,
      {
        val: 3.0,
        duration: 1.9,
        ease: 'power1.inOut',
      },
      2.1 + OFF
    )

    // Stage 5: UI Reveal after the paper cascade (3.1s -> 3.85s)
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
      3.1 + OFF
    )

    tl.to(
      '.intro-skip-hint',
      {
        opacity: 0,
        duration: 0.4,
        ease: 'power1.out',
      },
      3.25 + OFF
    )
  }, [])

  // Called from R3F useFrame, not window.requestAnimationFrame: with demand
  // rendering at 30 fps two browser callbacks may not include even one WebGL
  // render. Wait for TWO true renderer passes at the final photo/pose before
  // committing the alternate React tree on the following renderer tick.
  const acknowledgeTerminalFrame = useCallback(() => {
    if (terminalRenderFramesRef.current < 0 || skipRequestedRef.current) return
    // Never complete while a slow GPU is still drawing the second or third
    // sheet. In that case GSAP has reached 3 but WebGL hasn't presented it.
    if (displayedCascadeRef.current.val < 3 - 1e-5) return
    terminalRenderFramesRef.current++
    if (terminalRenderFramesRef.current >= 3) {
      terminalRenderFramesRef.current = -1
      setIntroState('completed')
      setUiOpacity(1)
    }
  }, [])

  // Start animation only after 3D canvas and assets are fully loaded and painted
  const onSceneReady = useCallback(() => {
    if (!hasStartedRef.current) {
      hasStartedRef.current = true
      // Double rAF ensures the first frame with the closed book is fully painted to the screen
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          // A user/test skip can occur while these two rAF callbacks are queued.
          // Do not restart the cinematic after it has explicitly been skipped.
          if (!skipRequestedRef.current) playIntro()
        })
      })
    }
  }, [playIntro])

  // Asset readiness owns cinematic start. Never replay an unfinished intro
  // after an arbitrary timeout while photos or GLTF dependencies are loading.
  useEffect(() => () => {
    terminalRenderFramesRef.current = -1
    timelineRef.current?.kill()
  }, [])

  return {
    introState,
    activeModel,
    poseRef,
    burstRef,
    lightFactorRef,
    coverOpenRef,
    flipCascadeRef,
    displayedCascadeRef,
    wandRef,
    uiOpacity,
    playIntro,
    skipIntro,
    onSceneReady,
    acknowledgeTerminalFrame,
    getLivePose: () => poseRef.current,
  }
}

