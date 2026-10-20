import { selectedBookRotation } from '../utils/bookStraightening.js'
import { useState, useCallback, useRef, useEffect } from 'react'
import { lightingPassEnabled, P1_KEY_POSITION_MM, P1_LIGHTING_PRESET, P2_KEY_POSITION_MM, P2_LIGHTING_PRESET } from '../utils/p1Lighting.js'
import { cinematicMoodEnabled, MOOD_LIGHTING } from '../utils/cinematicMood.js'
import { studioLookEnabled, STUDIO_LIGHTING, STUDIO_KEY_POSITION_MM } from '../utils/studioLook.js'

const LIGHT_PASS = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('lightPass')
const P1_LIGHT_ACTIVE = lightingPassEnabled(typeof window === 'undefined' ? '' : window.location.search)
const P2_LIGHT_ACTIVE = LIGHT_PASS === 'p2'
// Cinematic mood layers on top of whatever light study is active.
const MOOD_ACTIVE = typeof window !== 'undefined' && cinematicMoodEnabled(window.location.search)
const STUDIO_ACTIVE = typeof window !== 'undefined' && studioLookEnabled(window.location.search)

const CINEMATIC_LIGHT = typeof window === 'undefined' || new URLSearchParams(window.location.search).get('lighting') !== 'classic'
// Strictly opt-in light study. The unflagged URL is byte-for-byte the frozen
// rendering baseline, including cinematic photo/leaf timing and light handoff.
// ?look=atelier changes only light/material scalar and color parameters.
const ATELIER_LOOK = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('look') === 'atelier'
const HERO_LOOK = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('look') === 'hero'
const RELIC_LOOK = typeof window !== 'undefined' &&
  ['relic', 'hero'].includes(new URLSearchParams(window.location.search).get('look'))

export const INITIAL_STUDIO_CONFIG = {
  // Currently active selected target for 3D Gizmo and pose adjustments:
  // 'book' | 'camera' | 'bookStack' | 'penLetter' | 'candle' | 'plant' | 'keyLight'
  selectedTarget: 'book',

  // 3D Objects in the scene (mm, deg, scale)
  objects: {
    // 1. Master Grimoire (Locked per user calibrated parameters)
    book: {
      name: '📖 主魔法书',
      posX: 12.3,
      posY: 94.0,
      posZ: 82.0,
      ...selectedBookRotation(typeof window === 'undefined' ? '' : window.location.search),
      scale: 0.59,
      breathingEnabled: false,
      breathAmp: 0.0,
      breathSpeed: 3.9,
    },
    // V2 photographic composition: all props use WORLD metres converted from
    // these millimetre controls. The camera looks from +Z toward the background.
    // 2. Camera: partly cropped on the upper-right.
    camera: {
      name: '📷 复古相机 · 右后方',
      posX: 305.0, posY: 0.0, posZ: -340.0,
      rotX: 0.0, rotY: -24.0, rotZ: -1.5, scale: 1.0,
    },
    // 3. Irregular horizontal leather-bound volumes in the upper-left.
    bookStack: {
      name: '📚 横放古书 · 左后方',
      posX: -310.0, posY: 0.0, posZ: -100.0,
      rotX: 0.0, rotY: -12.0, rotZ: 0.0, scale: 0.74,
    },
    // 4. Handwritten stationery in the lower-left foreground.
    penLetter: {
      name: '✒️ 信纸与钢笔 · 左前景',
      posX: -235.0, posY: 0.0, posZ: 160.0,
      rotX: 0.0, rotY: -16.0, rotZ: 0.0, scale: 1.0,
    },
    // 5. Brass candlestick: intentionally near right background edge.
    candle: {
      name: '🕯️ 黄铜烛台 · 右后方',
      posX: 280.0, posY: 0.0, posZ: 85.0,
      rotX: 0.0, rotY: 0.0, rotZ: 0.0, scale: 1.0,
    },
    // 6. Olive branches emerging from an antique vase on the left edge.
    plant: {
      name: '🌿 橄榄枝花瓶 · 左边缘',
      posX: -255.0, posY: 0.0, posZ: 50.0,
      rotX: 0.0, rotY: 22.0, rotZ: 0.0, scale: 1.0,
    },
    // 7. Key Sun Light Position (Upper-left window diagonal beam matching reference)
    keyLight: {
      name: '☀️ 暖阳主光',
      posX: STUDIO_ACTIVE ? STUDIO_KEY_POSITION_MM.posX : P2_LIGHT_ACTIVE ? P2_KEY_POSITION_MM.posX : P1_LIGHT_ACTIVE ? P1_KEY_POSITION_MM.posX : -1400.0,
      posY: STUDIO_ACTIVE ? STUDIO_KEY_POSITION_MM.posY : P2_LIGHT_ACTIVE ? P2_KEY_POSITION_MM.posY : P1_LIGHT_ACTIVE ? P1_KEY_POSITION_MM.posY : 1750.0,
      posZ: STUDIO_ACTIVE ? STUDIO_KEY_POSITION_MM.posZ : P2_LIGHT_ACTIVE ? P2_KEY_POSITION_MM.posZ : P1_LIGHT_ACTIVE ? P1_KEY_POSITION_MM.posZ : 950.0,
      rotX: 0.0,
      rotY: 0.0,
      rotZ: 0.0,
      scale: 1.0,
    },
  },

  // Studio Lighting & Atmosphere (Calibrated strictly against reference image)
  lighting: {
    exposure: RELIC_LOOK ? 1.11 : ATELIER_LOOK ? 1.08 : (CINEMATIC_LIGHT ? 1.05 : 1.18),          // ACESFilmic filmic exposure
    ambientIntensity: RELIC_LOOK ? 0.28 : ATELIER_LOOK ? 0.46 : (CINEMATIC_LIGHT ? 0.38 : 0.62),  // Soft warm ambient fill with rich photographic contrast (no washed-out flat shadows)
    skyColor: RELIC_LOOK ? '#d7e3f0' : ATELIER_LOOK ? '#e3ebf7' : '#fff1de',     // Warm golden room ambient light
    groundColor: RELIC_LOOK ? '#534c4a' : ATELIER_LOOK ? '#776052' : '#6c4728',  // Honey walnut desk bounce light
    keyLightIntensity: RELIC_LOOK ? 3.2 : ATELIER_LOOK ? 2.9 : (CINEMATIC_LIGHT ? 3.1 : 3.5),  // Dramatic golden sunbeam pouring from upper-left window
    keyLightColor: RELIC_LOOK ? '#ffe6c6' : ATELIER_LOOK ? '#ffedda' : '#fff0db',// Warm 3200K golden sunlight
    fillLightIntensity: RELIC_LOOK ? 0.42 : ATELIER_LOOK ? 0.56 : (CINEMATIC_LIGHT ? 0.30 : 0.60),// Soft warm fill from right
    fillLightColor: RELIC_LOOK ? '#cbdfff' : ATELIER_LOOK ? '#dce9ff' : '#ffe9d2',
    fillLightPos: [1.8, 1.2, 0.5],
    rimLightIntensity: RELIC_LOOK ? 0.72 : ATELIER_LOOK ? 0.55 : (CINEMATIC_LIGHT ? 0.42 : 0.75), // Golden edge backlight
    rimLightColor: RELIC_LOOK ? '#e2edff' : ATELIER_LOOK ? '#e5eefe' : '#fff2e0',
    rimLightPos: [-0.3, 1.5, -1.2],
    deskColor: HERO_LOOK ? '#a99a8a' : RELIC_LOOK ? '#eee6dc' : ATELIER_LOOK ? '#e8e2db' : '#ffffff',    // Neutral tint letting calibrated golden oak wood shine naturally without reddish cast
    deskRoughness: HERO_LOOK ? 0.96 : RELIC_LOOK ? 0.78 : ATELIER_LOOK ? 0.80 : (CINEMATIC_LIGHT ? 0.82 : 0.56),     // Oiled satin finish (subtle creamy specular sheen matching reference table)
    shadowOpacity: HERO_LOOK ? 0.52 : RELIC_LOOK ? 0.46 : ATELIER_LOOK ? 0.42 : 0.55,     // Deep grounding contact shadows
    shadowBlur: HERO_LOOK ? 2.0 : RELIC_LOOK ? 2.15 : ATELIER_LOOK ? 2.3 : 1.8,
    ...(P1_LIGHT_ACTIVE ? P1_LIGHTING_PRESET : {}),
    ...(P2_LIGHT_ACTIVE ? P2_LIGHTING_PRESET : {}),
    ...(STUDIO_ACTIVE ? STUDIO_LIGHTING : {}),
    ...(MOOD_ACTIVE ? MOOD_LIGHTING : {}),
  },

  // Viewport Settings
  viewport: {
    cameraZoom: 1.0,
    gizmoMode: 'none',   // 'none' | 'translate' | 'rotate' | 'scale'
    gizmoSpace: 'local', // 'local' | 'world'
    orbitEnabled: false,
  },
}

// Artistic Lighting Presets
export const LIGHTING_PRESETS = {
  referenceMatch: {
    name: '✨ 参考图基准 · 暖金书阁 (Master Reference)',
    desc: '完美还原参考图：暖金斜阳斜照，油润金橡木桌，古董皮革典籍与深邃光影层级',
    lighting: {
      exposure: 1.18,
      ambientIntensity: 0.62,
      skyColor: '#fff1de',
      groundColor: '#6c4728',
      keyLightIntensity: 3.5,
      keyLightColor: '#fff0db',
      fillLightIntensity: 0.60,
      fillLightColor: '#ffe9d2',
      fillLightPos: [1.8, 1.2, 0.5],
      rimLightIntensity: 0.75,
      rimLightColor: '#fff2e0',
      rimLightPos: [-0.3, 1.5, -1.2],
      deskColor: '#ffffff',
      deskRoughness: 0.38,
      shadowOpacity: 0.55,
      shadowBlur: 1.8,
    },
  },
  goldenHour: {
    name: '🌅 暖金黄昏',
    desc: '午后斜阳照耀，深栗胡桃木桌泛出温润金光',
    lighting: {
      exposure: 1.18,
      ambientIntensity: 0.95,
      skyColor: '#fff1db',
      groundColor: '#8c5832',
      keyLightIntensity: 3.4,
      keyLightColor: '#ffe2ba',
      fillLightIntensity: 0.85,
      fillLightColor: '#ffd9b8',
      rimLightIntensity: 0.90,
      rimLightColor: '#ffe8cc',
      deskColor: '#7a4a28',
      deskRoughness: 0.46,
      shadowOpacity: 0.46,
      shadowBlur: 2.0,
    },
  },
  candlelight: {
    name: '🕯️ 烛光夜读',
    desc: '静谧深夜，暖黄烛火摇曳，深邃温馨暗调',
    lighting: {
      exposure: 1.05,
      ambientIntensity: 0.65,
      skyColor: '#ffe0b2',
      groundColor: '#5c3317',
      keyLightIntensity: 2.2,
      keyLightColor: '#ffb366',
      fillLightIntensity: 0.50,
      fillLightColor: '#ffaa55',
      rimLightIntensity: 0.75,
      rimLightColor: '#ffd194',
      deskColor: '#502812',
      deskRoughness: 0.42,
      shadowOpacity: 0.58,
      shadowBlur: 1.8,
    },
  },
  morningStudio: {
    name: '🌤️ 晨曦清透',
    desc: '5500K 晨曦漫射天光，清澈明朗，暗部细节丰沛',
    lighting: {
      exposure: 1.25,
      ambientIntensity: 1.20,
      skyColor: '#fff8f0',
      groundColor: '#96653e',
      keyLightIntensity: 3.8,
      keyLightColor: '#fff5ea',
      fillLightIntensity: 1.10,
      fillLightColor: '#ffeede',
      rimLightIntensity: 1.00,
      rimLightColor: '#ffffff',
      deskColor: '#845330',
      deskRoughness: 0.48,
      shadowOpacity: 0.40,
      shadowBlur: 2.2,
    },
  },
  mysticMoonlight: {
    name: '🌙 幽蓝月华',
    desc: '银蓝月色斜照古籍，典雅神秘冷暖交织',
    lighting: {
      exposure: 1.12,
      ambientIntensity: 0.80,
      skyColor: '#d6e4ff',
      groundColor: '#4d3b30',
      keyLightIntensity: 2.8,
      keyLightColor: '#cce0ff',
      fillLightIntensity: 0.70,
      fillLightColor: '#ffdfba',
      rimLightIntensity: 1.10,
      rimLightColor: '#e0ecff',
      deskColor: '#563826',
      deskRoughness: 0.44,
      shadowOpacity: 0.50,
      shadowBlur: 2.0,
    },
  },
}

export function useSceneStudio(initialOverrides = {}) {
  const [studioState, setStudioState] = useState(() => ({
    ...INITIAL_STUDIO_CONFIG,
    ...initialOverrides,
  }))

  const [panelOpen, setPanelOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('objects') // 'objects' | 'lighting' | 'presets'
  const [isGizmoDragging, setIsGizmoDragging] = useState(false)
  const [copiedNotification, setCopiedNotification] = useState(false)

  const studioRef = useRef(studioState)
  studioRef.current = studioState

  // Update a specific object's transform
  const updateObjectTransform = useCallback((targetKey, patch) => {
    setStudioState((prev) => {
      const currentObj = prev.objects[targetKey] || {}
      const updatedObj = { ...currentObj, ...patch }
      const next = {
        ...prev,
        objects: {
          ...prev.objects,
          [targetKey]: updatedObj,
        },
      }
      studioRef.current = next
      return next
    })
  }, [])

  // Update lighting settings
  const updateLighting = useCallback((patch) => {
    setStudioState((prev) => {
      const next = {
        ...prev,
        lighting: {
          ...prev.lighting,
          ...patch,
        },
      }
      studioRef.current = next
      return next
    })
  }, [])

  // Update viewport settings
  const updateViewport = useCallback((patch) => {
    setStudioState((prev) => {
      const next = {
        ...prev,
        viewport: {
          ...prev.viewport,
          ...patch,
        },
      }
      studioRef.current = next
      return next
    })
  }, [])

  // Set active target for Gizmo manipulation
  const setSelectedTarget = useCallback((targetKey) => {
    setStudioState((prev) => {
      if (prev.selectedTarget === targetKey) return prev
      const next = { ...prev, selectedTarget: targetKey }
      studioRef.current = next
      return next
    })
  }, [])

  // Apply lighting preset
  const applyPreset = useCallback((presetKey) => {
    const preset = LIGHTING_PRESETS[presetKey]
    if (!preset) return
    setStudioState((prev) => {
      const next = {
        ...prev,
        lighting: {
          ...prev.lighting,
          ...preset.lighting,
        },
      }
      studioRef.current = next
      return next
    })
  }, [])

  // Reset selected object to default
  const resetSelectedObject = useCallback(() => {
    const currentTarget = studioRef.current.selectedTarget
    const defaultObj = INITIAL_STUDIO_CONFIG.objects[currentTarget]
    if (defaultObj) {
      updateObjectTransform(currentTarget, defaultObj)
    }
  }, [updateObjectTransform])

  // Reset entire scene to default
  const resetAllToDefaults = useCallback(() => {
    setStudioState(INITIAL_STUDIO_CONFIG)
    studioRef.current = INITIAL_STUDIO_CONFIG
  }, [])

  // Copy full configuration as clean code snippet
  const copyConfigSnippet = useCallback(() => {
    const { objects, lighting, viewport } = studioRef.current

    const cleanConfig = {
      objects,
      lighting,
      cameraZoom: viewport.cameraZoom,
    }

    const snippet = JSON.stringify(cleanConfig, null, 2)
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(snippet)
      setCopiedNotification(true)
      setTimeout(() => setCopiedNotification(false), 2000)
    }
    return snippet
  }, [])

  // Global hotkeys:
  // W: Translate mode, E: Rotate mode, R: Scale mode, Q: Close Gizmo
  // H: Toggle Panel
  // 1-6: Quick target selection
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

      const key = e.key.toLowerCase()
      if (key === 'w') {
        updateViewport({ gizmoMode: 'translate' })
      } else if (key === 'e') {
        updateViewport({ gizmoMode: 'rotate' })
      } else if (key === 'r') {
        updateViewport({ gizmoMode: 'scale' })
      } else if (key === 'q') {
        updateViewport({ gizmoMode: 'none' })
      } else if (key === 'h') {
        setPanelOpen((v) => !v)
      } else if (key === '1') {
        setSelectedTarget('book')
      } else if (key === '2') {
        setSelectedTarget('camera')
      } else if (key === '3') {
        setSelectedTarget('bookStack')
      } else if (key === '4') {
        setSelectedTarget('penLetter')
      } else if (key === '5') {
        setSelectedTarget('candle')
      } else if (key === '6') {
        setSelectedTarget('keyLight')
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [updateViewport, setSelectedTarget])

  return {
    studioState,
    studioRef,
    selectedTarget: studioState.selectedTarget,
    objects: studioState.objects,
    lighting: studioState.lighting,
    viewport: studioState.viewport,
    updateObjectTransform,
    updateLighting,
    updateViewport,
    setSelectedTarget,
    applyPreset,
    resetSelectedObject,
    resetAllToDefaults,
    copyConfigSnippet,
    panelOpen,
    setPanelOpen,
    activeTab,
    setActiveTab,
    isGizmoDragging,
    setIsGizmoDragging,
    copiedNotification,
  }
}
