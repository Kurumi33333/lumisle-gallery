import React, { Suspense, useState, useRef, useEffect, useCallback } from 'react'
import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import gsap from 'gsap'
import { SceneStage } from './components/SceneStage'
import { RenderPacer, FrameStatistics } from './components/RenderPacer'
import { getRenderPolicy } from './utils/renderPolicy.js'
import { useBookInteraction } from './hooks/useBookInteraction'
import { useSceneStudio } from './hooks/useSceneStudio'
import { useIntroAnimation } from './hooks/useIntroAnimation'
import { SceneStudioPanel } from './components/Controls/SceneStudioPanel'

// Limit GSAP ticker animation updates to strictly 60 FPS
gsap.ticker.fps(60)

const SHOW_STUDIO = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('studio') === '1'
// Same-build visual & performance A/B: ?perf=classic restores the old renderer.
const PERF_PARAMS = new URLSearchParams(window.location.search)
const PERF_CLASSIC = PERF_PARAMS.get('perf') === 'classic'
const PERF_COMPACT = window.matchMedia('(max-width: 768px)').matches
const FPS_OVERRIDE = PERF_PARAMS.get('fps')
const PROBE_SUN_OFF = PERF_PARAMS.get('sunShadow') === 'off'
const PROBE_PROPS_OFF = PERF_PARAMS.get('props') === 'off'
const PROBE_DPR_ONE = PERF_PARAMS.get('dpr') === '1'
const HERO_LOOK = PERF_PARAMS.get('look') === 'hero'

export default function App() {
  const intro = useIntroAnimation()
  const renderPolicy = getRenderPolicy({
    classic: PERF_CLASSIC,
    introPlaying: intro.introState === 'playing',
    compact: PERF_COMPACT,
    fpsOverride: FPS_OVERRIDE,
  })
  useEffect(() => {
    window.__LUMISLE_RENDER_POLICY__ = renderPolicy
  }, [renderPolicy.mode, renderPolicy.fps, renderPolicy.dpr, renderPolicy.sunShadows])
  // Lightweight, opt-in device-side performance readout, without causing
  // React or R3F rerenders. Every A/B route uses the same source revision.
  useEffect(() => {
    if (PERF_PARAMS.get('probe') !== '1') return
    const hud = document.createElement('pre')
    hud.id = 'lumisle-gpu-probe'
    hud.style.cssText = 'position:fixed;left:12px;top:12px;z-index:99999;margin:0;padding:10px 12px;max-width:min(90vw,380px);white-space:pre-wrap;border-radius:9px;background:#0e151be8;color:#d8f2e8;font:12px/1.5 Consolas,monospace;pointer-events:none'
    document.body.appendChild(hud)
    // Catch *stalls* rather than only averages. Long tasks capture JS/decoder
    // blocking; the RAF gap counter also catches compositor/GPU frame misses.
    const stalls = { longTasks: 0, longestTaskMs: 0, rafStalls: 0, worstRafGapMs: 0 }
    let observer
    try {
      observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          stalls.longTasks++
          stalls.longestTaskMs = Math.max(stalls.longestTaskMs, entry.duration)
        }
      })
      observer.observe({ entryTypes: ['longtask'] })
    } catch {}
    let rafId = 0
    let previousRaf = 0
    const observeGap = now => {
      if (previousRaf > 0) {
        const gap = now - previousRaf
        if (gap > 100) {
          stalls.rafStalls++
          stalls.worstRafGapMs = Math.max(stalls.worstRafGapMs, gap)
        }
      }
      previousRaf = now
      rafId = requestAnimationFrame(observeGap)
    }
    rafId = requestAnimationFrame(observeGap)
    window.__LUMISLE_STALLS__ = stalls
    const refresh = () => {
      const f = window.__LUMISLE_FRAME_STATS__ || {}
      const n = (value, digits = 0) => Number.isFinite(value) ? Number(value).toFixed(digits) : '—'
      hud.textContent = [
        'LUMISLE · PERFORMANCE A/B',
        '模式: ' + (PROBE_SUN_OFF ? '关太阳阴影 ' : '开太阳阴影 ') +
          (PROBE_PROPS_OFF ? '关摆件' : '开摆件'),
        '像素比: ' + n(f.pixelRatio, 2) + ' / 目标: ' + n(f.targetFps) + 'fps',
        '实测: ' + n(f.measuredFps, 1) + 'fps',
        '帧间隔 p50 / p95: ' + n(f.p50FrameMs, 1) + ' / ' + n(f.p95FrameMs, 1) + ' ms',
        'Draw calls: ' + n(f.drawCalls) + ' / 三角面: ' + n(f.triangles),
        '主线程长任务: ' + stalls.longTasks + '次 / 最长: ' + n(stalls.longestTaskMs, 0) + 'ms',
        '画面停顿(>100ms): ' + stalls.rafStalls + '次 / 最长: ' + n(stalls.worstRafGapMs, 0) + 'ms',
        '观察卡住时这两项是否突然增加'
      ].join('\n')
    }
    refresh()
    const id = setInterval(refresh, 750)
    return () => { clearInterval(id); cancelAnimationFrame(rafId); observer?.disconnect(); hud.remove(); delete window.__LUMISLE_STALLS__ }
  }, [])

  const [bookReady, setBookReady] = useState(false)
  const [propsReady, setPropsReady] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const { active: assetLoading, progress: assetProgress, loaded: assetLoaded, total: assetTotal } = useProgress()
  // Expose an explicit progress state that does not promise byte accuracy.
  useEffect(() => {
    window.__LUMISLE_LOAD_STATE__ = {
      bookReady, propsReady, sceneReady,
      loaded: assetLoaded, total: assetTotal,
      elapsedMs: Math.round(performance.now())
    }
  }, [bookReady, propsReady, sceneReady, assetLoaded, assetTotal])
  const loadingPhase = '正在加载魔法书'
  // Resource counts are discoverable while GLTFLoader resolves dependent files.
  // Use two real load phases, weighted by task criticality. Unlike a simulated
  // timer, the bar only moves as Three's LoadingManager reports completion.
  const [bookPhaseLoaded, setBookPhaseLoaded] = useState(null)
  const [displayPercent, setDisplayPercent] = useState(0)
  useEffect(() => {
    if (bookReady && bookPhaseLoaded === null) setBookPhaseLoaded(assetLoaded)
  }, [bookReady, bookPhaseLoaded, assetLoaded])
  const rawPhasePercent = !bookReady
    ? Math.min(59, Math.floor(assetProgress * 0.59))
    : bookPhaseLoaded === null ? 60 :
      Math.min(98, 60 + Math.floor(38 * Math.max(0, assetLoaded - bookPhaseLoaded) /
        Math.max(1, assetTotal - bookPhaseLoaded)))
  useEffect(() => {
    setDisplayPercent((previous) => Math.max(previous, sceneReady ? 100 : rawPhasePercent))
  }, [sceneReady, rawPhasePercent])
  const assetPercent = sceneReady ? 100 : displayPercent
  const [slowLoad, setSlowLoad] = useState(false)
  useEffect(() => {
    if (!sceneReady) return
    window.__LUMISLE_SCENE_READY__ = true
    window.dispatchEvent(new Event('lumisle-scene-ready'))
  }, [sceneReady])
  useEffect(() => {
    if (sceneReady) return
    const timer = setTimeout(() => setSlowLoad(true), 12000)
    return () => clearTimeout(timer)
  }, [sceneReady])
  useEffect(() => {
    if (!bookReady || sceneReady) return
    // A visible, interactive main book must not wait for all decorative props.
    // The secondary GLTF suspense boundary reveals the props together later.
    const a = requestAnimationFrame(() => {
      requestAnimationFrame(() => setSceneReady(true))
    })
    return () => cancelAnimationFrame(a)
  }, [bookReady, sceneReady])

  const {
    page,
    setPage,
    flipProgress,
    flipProgressRef,
    setFlipProgress,
    setFlipProgressWithDir,
    isFlipping,
    isDragging,
    flipDirection,
    cornerTease,
    triggerFlip,
    flipNext,
    flipPrev,
    canFlipNext,
    canFlipPrev,
    rightBlockProps,
    leftBlockProps,
    getState,
    setCornerTease,
  } = useBookInteraction({
    initialPage: 1,
    minPage: 1,
    maxPage: 47,
    step: 2,
    flipDuration: 650,
  })

  // Full-Scene Studio & Studio Lighting System
  const studio = useSceneStudio()

  const [metrics, setMetrics] = useState({
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    textures: 0,
    geometries: 0,
  })

  const fpsFramesRef = useRef(0)
  const fpsTimeRef = useRef(performance.now())
  // During cinematic playback metrics are read-only. Publishing React state
  // every second re-rendered the entire R3F tree mid-page-turn; some material
  // and light JSX props could briefly overwrite their frame-driven values.
  const introPlayingRef = useRef(intro.introState === 'playing')
  introPlayingRef.current = intro.introState === 'playing'

  useEffect(() => {
    // Browser-side codec benchmark: timings use performance.now() and keep the
    // same path through the React/R3F application for all three variants.
    if (window.__CODEC_BENCH__) {
      window.__CODEC_BENCH__.reactMountedMs = Math.round(performance.now())
    }
    if (!new URLSearchParams(window.location.search).has('bench')) return
    const panel = document.createElement('pre')
    panel.id = 'codec-bench-telemetry'
    panel.style.cssText = 'position:fixed;top:10px;right:10px;z-index:99999;max-width:47vw;max-height:70vh;overflow:auto;padding:12px;background:#080b0ce0;color:#b7f3d7;border:1px solid #527469;border-radius:8px;font:11px monospace;white-space:pre-wrap;pointer-events:none;'
    document.body.appendChild(panel)
    const update = () => {
      const modelResources = performance.getEntriesByType('resource')
        .filter((entry) => entry.name.includes('grimoire_clean_') && entry.name.endsWith('.glb'))
        .map((entry) => ({
          name: entry.name.split('/').pop(),
          durationMs: Math.round(entry.duration),
          sizeKiB: Math.round(entry.transferSize / 1024),
          endMs: Math.round(entry.responseEnd),
        }))
      const timing = performance.getEntriesByType('resource')
        .filter(entry => entry.name.startsWith(location.origin) &&
          /\.(?:glb|gltf|bin|jpg|jpeg|png|webp|hdr)(?:\?|$)/i.test(entry.name))
        .map(entry => ({
          asset: entry.name.split('/').pop(),
          durationSec: +(entry.duration / 1000).toFixed(2),
          queueSec: +(Math.max(0, entry.requestStart - entry.startTime) / 1000).toFixed(2),
          waitSec: +(Math.max(0, entry.responseStart - entry.requestStart) / 1000).toFixed(2),
          downloadSec: +(Math.max(0, entry.responseEnd - entry.responseStart) / 1000).toFixed(2),
          transferredMB: +(entry.transferSize / 1048576).toFixed(2),
          protocol: entry.nextHopProtocol || 'unknown'
        }))
        .sort((a, b) => b.durationSec - a.durationSec)
      const resourceTransferMB = +(timing.reduce((sum, entry) => sum + entry.transferredMB, 0)).toFixed(2)
      window.__LUMISLE_NETWORK_DIAGNOSTICS__ = { timings: timing, resourceTransferMB }

      const report = {
        ...window.__CODEC_BENCH__,
        renderPolicy: window.__LUMISLE_RENDER_POLICY__,
        actualFrameStats: window.__LUMISLE_FRAME_STATS__,
        elapsedMs: Math.round(performance.now()),
        loadedProps: window.__SCENE_PROPS_METRICS__ || {},
        resourceTransferMB,
        worstRequests: timing.slice(0, 12),
        modelResources,
      }
      panel.textContent = JSON.stringify(report, null, 2)
    }
    update()
    const timer = setInterval(update, 600)
    return () => { clearInterval(timer); panel.remove() }
  }, [])

  // Keyboard navigation: Left Arrow (prev), Right Arrow (next)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't trigger page turns if user is typing in an input field
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        triggerFlip(1)
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        triggerFlip(-1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [triggerFlip])

  // Interactive mouse wheel zoom on 3D canvas (skips panel scrolling)
  useEffect(() => {
    const handleWheel = (e) => {
      // If hovering or scrolling inside the HUD control panel, let panel scroll naturally
      if (e.target && e.target.closest && e.target.closest('.book-transform-panel')) return
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

      e.preventDefault()
      const delta = -e.deltaY * 0.0008
      const currentZoom = studio.viewport.cameraZoom || 1.0
      const nextZoom = Number(Math.min(2.4, Math.max(0.6, currentZoom + delta)).toFixed(2))
      studio.updateViewport({ cameraZoom: nextZoom })
    }

    window.addEventListener('wheel', handleWheel, { passive: false })
    return () => window.removeEventListener('wheel', handleWheel)
  }, [studio])

  // Track FPS
  const onMetricsUpdate = useCallback((data) => {
    fpsFramesRef.current++
    const now = performance.now()
    if (now - fpsTimeRef.current >= 1000) {
      const calculatedFps = Math.round(
        (fpsFramesRef.current * 1000) / (now - fpsTimeRef.current)
      )
      // Publish after the cinematic only. Render-loop counters still reset
      // at each 1s interval so the first settled FPS sample is fresh.
      if (!introPlayingRef.current) {
        setMetrics((m) => ({
          ...m,
          ...data,
          fps: calculatedFps,
        }))
      }
      fpsFramesRef.current = 0
      fpsTimeRef.current = now
    }
  }, [])

  // The isolated visual-QA URL must end at the fully opened hero state. Waiting
  // for bookReady avoids racing the SceneStage onSceneReady -> playIntro effect.
  const qaIntroSettled = useRef(false)
  useEffect(() => {
    if (!bookReady || qaIntroSettled.current) return
    if (new URLSearchParams(window.location.search).get('qa') !== '1') return
    qaIntroSettled.current = true
    intro.skipIntro()
  }, [bookReady, intro.skipIntro])

  // Expose test & studio controls to window for automated testing and interaction
  useEffect(() => {
    window.__TEST_STAGE__ = {
      setFlipProgress: (val, dir = 1) => {
        setFlipProgressWithDir(val, dir)
      },
      flipNext: () => triggerFlip(1),
      flipPrev: () => triggerFlip(-1),
      getMetrics: () => ({ ...metrics, ...getState() }),
      setPage: (p) => setPage(p),
      getState,
      triggerFlip,
      setCornerTease,
      // Full Studio APIs
      studio,
      getStudioState: () => studio.studioState,
      setSelectedTarget: studio.setSelectedTarget,
      updateObjectTransform: studio.updateObjectTransform,
      updateLighting: studio.updateLighting,
      updateViewport: studio.updateViewport,
      applyPreset: studio.applyPreset,
      copyConfigSnippet: studio.copyConfigSnippet,
      // Backward-compatible book transform helpers
      getTransform: () => ({
        ...studio.objects.book,
        ...studio.lighting,
        ...studio.viewport,
      }),
      updateTransform: (patch) => {
        studio.updateObjectTransform('book', patch)
      },
      resetToDefaults: studio.resetAllToDefaults,
      // Cinematic Intro Animation API
      intro,
      playIntro: intro.playIntro,
      skipIntro: intro.skipIntro,
      getIntroState: () => intro.introState,
    }
  }, [
    metrics,
    getState,
    triggerFlip,
    setFlipProgressWithDir,
    setPage,
    setCornerTease,
    studio,
    intro,
  ])

  return (
    <div
      className={`app${HERO_LOOK ? ' app-hero' : ''}${sceneReady ? '' : ' app-scene-pending'}`}
      onClick={() => {
        if (intro.introState === 'playing') {
          intro.skipIntro()
        }
      }}
    >
      <Canvas
        frameloop={renderPolicy.frameLoop}
        dpr={PROBE_DPR_ONE ? 1 : (PERF_CLASSIC ? [1, 1.5] : renderPolicy.dpr)}
        shadows={renderPolicy.sunShadows && !PROBE_SUN_OFF}
        camera={{ position: [0.000, 0.540, 0.880], fov: 19.805 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.18,
        }}
        onCreated={({ scene, camera, gl }) => {
          window.__SCENE__ = scene
          if (new URLSearchParams(window.location.search).get('qa') === '1') {
            window.__RENDER_QA__ = { scene, camera, gl }
          }
          if (window.__CODEC_BENCH__) {
            window.__CODEC_BENCH__.webglReadyMs = Math.round(performance.now())
          }
        }}
      >
        {!PERF_CLASSIC && <RenderPacer fps={renderPolicy.fps} />}
        <FrameStatistics targetFps={renderPolicy.fps} />
        <Suspense fallback={null}>
          <SceneStage
            flipProgress={flipProgress}
            flipProgressRef={flipProgressRef}
            isFlipping={isFlipping}
            isDragging={isDragging}
            flipDirection={flipDirection}
            cornerTease={cornerTease}
            currentPage={page}
            onFlip={triggerFlip}
            rightBlockProps={rightBlockProps}
            leftBlockProps={leftBlockProps}
            onMetricsUpdate={onMetricsUpdate}
            studio={studio}
            introAnimation={intro}
            performanceMode={renderPolicy.mode}
            disableSunShadows={PROBE_SUN_OFF}
            disableProps={PROBE_PROPS_OFF}
            onPropsReady={() => {
              if (window.__CODEC_BENCH__ && !window.__CODEC_BENCH__.propsReadyMs) {
                window.__CODEC_BENCH__.propsReadyMs = Math.round(performance.now())
              }
              setPropsReady(true)
            }}
            onBookReady={() => {
              if (window.__CODEC_BENCH__ && !window.__CODEC_BENCH__.bookRigMountedMs) {
                window.__CODEC_BENCH__.bookRigMountedMs = Math.round(performance.now())
                requestAnimationFrame(() => requestAnimationFrame(() => {
                  window.__CODEC_BENCH__.bookPostPaintMs = Math.round(performance.now())
                }))
              }
              setBookReady(true)
            }}
          />
        </Suspense>
      </Canvas>

      {/* Both hero and all five props must be mounted before the visual reveal. */}
      <div
        className={`scene-loading-screen${sceneReady ? ' is-ready' : ''}`}
        aria-live="polite"
        aria-hidden={sceneReady}
      >
        <span className="scene-loading-ornament" aria-hidden="true">✦</span>
        <span className="scene-loading-title">Lumisle Gallery</span>
        <span className="scene-loading-rule" aria-hidden="true" />
        <span className="scene-loading-subtitle">{loadingPhase}</span>
        <div
          className="scene-loading-track"
          role="progressbar"
          aria-label="当前阶段资源加载进度"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={sceneReady ? 100 : assetPercent}
        >
          <span
            className="scene-loading-fill"
            style={{ width: `${sceneReady ? 100 : assetPercent}%` }}
          />
        </div>
        <span className="scene-loading-count">
          {sceneReady ? '场景已就绪' :
            assetLoading ? `已完成资源 ${assetLoaded}/${assetTotal} · ${assetPercent}%` :
            bookReady ? '正在初始化场景与材质…' : '正在初始化 3D 引擎…'}
        </span>
        {slowLoad && !sceneReady && (
          <span className="scene-loading-hint">资源加载比预期慢，正在继续等待。可检查网络连接。</span>
        )}
      </div>

      {/* Floating HUD Panel for Multi-Object 3D Gizmos & Studio Lighting */}
      {SHOW_STUDIO && (
      <SceneStudioPanel
        studioState={studio.studioState}
        updateObjectTransform={studio.updateObjectTransform}
        updateLighting={studio.updateLighting}
        updateViewport={studio.updateViewport}
        setSelectedTarget={studio.setSelectedTarget}
        applyPreset={studio.applyPreset}
        resetSelectedObject={studio.resetSelectedObject}
        resetAllToDefaults={studio.resetAllToDefaults}
        copyConfigSnippet={studio.copyConfigSnippet}
        panelOpen={studio.panelOpen}
        setPanelOpen={studio.setPanelOpen}
        activeTab={studio.activeTab}
        setActiveTab={studio.setActiveTab}
        copiedNotification={studio.copiedNotification}
      />
      )}

      <div className="grain" />

      {/* Cinematic Intro Skip Prompt */}
      {intro.introState === 'playing' && (
        <div className="intro-skip-hint">
          点击屏幕任意处跳过开场 • Click to skip
        </div>
      )}

      {/* Preserve existing UI headers untouched per instructions */}
      <header className="heroCopy">
        <h1>Lumisle Gallery</h1>
        <p>YOUR STORIES. A BRIGHTER PLACE.</p>
      </header>

      <div className="meta">
        <span>
          A 3D PHOTO ALBUM
          <br />
          FOR YOUR BROWSER
        </span>
        <button
          className="replay-intro-btn"
          title="重播开场动画"
          onClick={(e) => {
            e.stopPropagation()
            intro.playIntro()
          }}
        >
          🎬 重播开场
        </button>
        <i />
        <span className="icons">♫　⛶　•••</span>
      </div>

      <div className="pager" aria-hidden={!sceneReady}>
        <button
          onClick={() => triggerFlip(-1)}
          disabled={!canFlipPrev}
          style={{ opacity: !canFlipPrev ? 0.4 : 1 }}
        >
          ‹
        </button>
        <span>{page} / 48</span>
        <button
          onClick={() => triggerFlip(1)}
          disabled={!canFlipNext}
          style={{ opacity: !canFlipNext ? 0.4 : 1 }}
        >
          ›
        </button>
      </div>
    </div>
  )
}
