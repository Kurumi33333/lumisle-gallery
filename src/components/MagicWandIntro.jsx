import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import {
  WAND_BODY, WAND_ALBUM, WAND_CIRCLE,
  circlePoint, wandHandDirection, wandCircleForCamera,
} from '../utils/wandIntro.js'

const TRAIL_POINTS = 260
const SPARK_COUNT = 150
const MOTE_COUNT = 110
const DESK_Y = 0.004
const noRaycast = () => null

// The sigil is modelled in its own plane (x = across, y = up, z = towards the
// lens) and a rig group seats that plane on the camera's view axis every frame.
const LOCAL_CIRCLE = Object.freeze({
  centre: [0, 0, 0], radius: WAND_CIRCLE.radius, startAngle: WAND_CIRCLE.startAngle, u: [1, 0, 0], v: [0, 1, 0],
})
const _axis = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _u = new THREE.Vector3()
const _v = new THREE.Vector3()
const _n = new THREE.Vector3()

const HOT = new THREE.Vector3(2.6, 1.9, 0.95) // >1: survives tone mapping into bloom
const COOL = new THREE.Vector3(1.5, 0.62, 0.2)
const CORE = new THREE.Vector3(1.0, 0.92, 0.74)

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------
function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d'), size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function makeGlowTexture() {
  return canvasTexture(64, (ctx, size) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  })
}

// A soft core with long thin rays: the lens flare of the wand tip and the
// starburst of the finishing flash.
function makeStarTexture() {
  return canvasTexture(256, (ctx, size) => {
    const c = size / 2
    const g = ctx.createRadialGradient(c, c, 0, c, c, c)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.08, 'rgba(255,255,255,0.7)')
    g.addColorStop(0.3, 'rgba(255,255,255,0.12)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
    ctx.globalCompositeOperation = 'lighter'
    const ray = (angle, length, width, alpha) => {
      ctx.save()
      ctx.translate(c, c)
      ctx.rotate(angle)
      const lg = ctx.createLinearGradient(-length, 0, length, 0)
      lg.addColorStop(0, 'rgba(255,255,255,0)')
      lg.addColorStop(0.5, `rgba(255,255,255,${alpha})`)
      lg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = lg
      ctx.beginPath()
      ctx.ellipse(0, 0, length, width, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    ray(0, c, 3.2, 0.9)
    ray(Math.PI / 2, c, 3.2, 0.9)
    ray(Math.PI / 4, c * 0.62, 2.2, 0.45)
    ray(-Math.PI / 4, c * 0.62, 2.2, 0.45)
  })
}

// ---------------------------------------------------------------------------
// Ribbon strokes: one camera-facing triangle strip per stroke, shaped entirely
// in the shader, so the trail costs no per-frame CPU work.
// ---------------------------------------------------------------------------
const RIBBON_VERTEX = /* glsl */`
  attribute vec3 aTan;
  attribute float aSide;
  attribute float aT;
  attribute vec2 aStroke;
  uniform float uWidth;
  uniform float uReveal;
  varying float vSide;
  varying float vAge;
  varying float vT;
  void main() {
    float local = clamp((uReveal - aStroke.x) / max(aStroke.y, 1e-4), 0.0, 1.0);
    float age = (local - aT) / max(local, 1e-3);
    vAge = (local <= 0.0) ? -1.0 : age;
    vSide = aSide;
    vT = aT;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 tangent = normalize(mat3(modelMatrix) * aTan);
    vec3 toCam = normalize(cameraPosition - world.xyz);
    vec3 side = normalize(cross(tangent, toCam));
    // Thin tail, full-bodied head.
    float taper = mix(0.4, 1.0, pow(clamp(1.0 - age, 0.0, 1.0), 0.8));
    world.xyz += side * aSide * uWidth * taper;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
const RIBBON_FRAGMENT = /* glsl */`
  uniform vec3 uHot;
  uniform vec3 uCool;
  uniform vec3 uCore;
  uniform float uFloor;
  uniform float uFade;
  uniform float uTime;
  varying float vSide;
  varying float vAge;
  varying float vT;
  void main() {
    if (vAge < 0.0) discard;
    float b = uFloor + (1.0 - uFloor) * pow(clamp(1.0 - vAge, 0.0, 1.0), 2.2);
    float halo = exp(-vSide * vSide * 3.2);
    float core = exp(-vSide * vSide * 20.0);
    float flicker = 0.86 + 0.14 * sin(vT * 90.0 - uTime * 16.0);
    vec3 col = (mix(uCool, uHot, b) * halo * 0.75 + uCore * core) * b * flicker;
    gl_FragColor = vec4(col * uFade, 1.0);
  }
`

function ribbonMaterial({ width, floor = 0.35 }) {
  return new THREE.ShaderMaterial({
    vertexShader: RIBBON_VERTEX,
    fragmentShader: RIBBON_FRAGMENT,
    uniforms: {
      uWidth: { value: width },
      uReveal: { value: 0 },
      uFade: { value: 1 },
      uTime: { value: 0 },
      uFloor: { value: floor },
      uHot: { value: HOT },
      uCool: { value: COOL },
      uCore: { value: CORE },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
}

/** strokes: [{ points: [[x,y,z]...], start, span }] -> one merged strip geometry. */
function buildRibbonGeometry(strokes) {
  let vertexTotal = 0
  let indexTotal = 0
  for (const s of strokes) {
    vertexTotal += s.points.length * 2
    indexTotal += (s.points.length - 1) * 6
  }
  const position = new Float32Array(vertexTotal * 3)
  const tan = new Float32Array(vertexTotal * 3)
  const side = new Float32Array(vertexTotal)
  const along = new Float32Array(vertexTotal)
  const stroke = new Float32Array(vertexTotal * 2)
  const index = new Uint32Array(indexTotal)
  let v = 0
  let ii = 0
  for (const s of strokes) {
    const n = s.points.length
    for (let i = 0; i < n; i++) {
      const a = s.points[Math.max(0, i - 1)]
      const b = s.points[Math.min(n - 1, i + 1)]
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]
      const l = Math.hypot(tx, ty, tz) || 1
      tx /= l; ty /= l; tz /= l
      for (const sd of [-1, 1]) {
        position.set(s.points[i], v * 3)
        tan.set([tx, ty, tz], v * 3)
        side[v] = sd
        along[v] = i / (n - 1)
        stroke[v * 2] = s.start
        stroke[v * 2 + 1] = s.span
        v++
      }
      if (i < n - 1) {
        const base = v - 2
        index.set([base, base + 1, base + 2, base + 1, base + 3, base + 2], ii)
        ii += 6
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(position, 3))
  g.setAttribute('aTan', new THREE.BufferAttribute(tan, 3))
  g.setAttribute('aSide', new THREE.BufferAttribute(side, 1))
  g.setAttribute('aT', new THREE.BufferAttribute(along, 1))
  g.setAttribute('aStroke', new THREE.BufferAttribute(stroke, 2))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

const polar = (r, a) => [Math.cos(a) * r, Math.sin(a) * r, 0]
const arc = (r, a0, a1, n, cx = 0, cy = 0) =>
  Array.from({ length: n }, (_, i) => {
    const p = polar(r, a0 + ((a1 - a0) * i) / (n - 1))
    return [p[0] + cx, p[1] + cy, 0]
  })

// The inner sigil, in the sigil plane (x = u, y = v, z = plane normal), as
// fractions of the outer radius: a second ring, a hexagram whose points carry
// small circles, and a crown of ticks between the rings. Strokes ignite one
// after another as `sigil` runs 0 -> 1.
function buildSigilStrokes(R) {
  const strokes = []
  strokes.push({ points: arc(R * 0.8, Math.PI / 2, Math.PI / 2 - Math.PI * 2, 120), start: 0, span: 0.5 })
  const star = Array.from({ length: 6 }, (_, i) => Math.PI / 2 - (i * Math.PI) / 3)
  const vertex = (i) => polar(R * 0.8, star[i])
  for (const tri of [[0, 2, 4, 0], [1, 3, 5, 1]]) {
    for (let k = 0; k < 3; k++) {
      const a = vertex(tri[k]); const b = vertex(tri[k + 1])
      const pts = Array.from({ length: 28 }, (_, i) => {
        const t = i / 27
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0]
      })
      strokes.push({ points: pts, start: 0.12 + (tri[0] * 0.04) + k * 0.1, span: 0.42 })
    }
  }
  for (let i = 0; i < 6; i++) {
    const c = vertex(i)
    strokes.push({
      points: arc(R * 0.1, 0, Math.PI * 2, 28, c[0], c[1]),
      start: 0.45 + i * 0.04, span: 0.3,
    })
  }
  strokes.push({ points: arc(R * 0.36, 0, Math.PI * 2, 72), start: 0.3, span: 0.5 })
  const ticks = 36
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2
    const long = i % 3 === 0
    const a1 = polar(R * 0.88, a); const b1 = polar(R * (long ? 1.0 : 0.95), a)
    strokes.push({ points: [a1, b1], start: 0.35 + (i / ticks) * 0.4, span: 0.25 })
  }
  return strokes
}

// ---------------------------------------------------------------------------
// GPU embers and desk motes
// ---------------------------------------------------------------------------
const POINT_VERTEX = /* glsl */`
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uDraw;
  uniform float uFade;
  uniform float uPx;
  uniform float uSize;
  uniform float uMode; // 0 = embers on the stroke, 1 = motes rising from the desk
  uniform float uShock;
  uniform vec3 uC;
  uniform vec3 uU;
  uniform vec3 uV;
  uniform float uR;
  uniform float uStart;
  uniform vec3 uBase;
  varying float vA;
  void main() {
    float age = fract(uTime * aSeed.y + aSeed.z);
    vec3 p;
    float alive;
    if (uMode < 0.5) {
      float reach = min(aSeed.x, max(uDraw, 1e-4));
      float ang = uStart - 6.2831853 * reach;
      p = uC + uU * cos(ang) * uR + uV * sin(ang) * uR;
      float j = fract(aSeed.w * 7.31) - 0.5;
      p += vec3((aSeed.w - 0.5) * 0.05 * age, age * 0.075, j * 0.04 * age);
      alive = step(0.02, uDraw) * (1.0 - age) * (1.0 - age);
    } else {
      float ang = aSeed.x * 6.2831853;
      float rad = 0.02 + aSeed.w * 0.17;
      p = uBase + vec3(cos(ang) * rad, 0.0, sin(ang) * rad * 0.8);
      p.y += age * (0.08 + aSeed.y * 0.16);
      p.x += sin(age * 5.0 + aSeed.z * 6.0) * 0.008;
      alive = sin(age * 3.1415927) * smoothstep(0.0, 0.25, uShock);
    }
    vA = alive * uFade;
    vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.45 + 0.8 * (1.0 - age) * (1.0 - age)) * uPx / -mv.z;
  }
`
const POINT_FRAGMENT = /* glsl */`
  uniform vec3 uColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.0, 1.0, d);
    a *= a;
    gl_FragColor = vec4(uColor * vA * a, 1.0);
  }
`

function pointMaterial(mode, color, size, circle) {
  return new THREE.ShaderMaterial({
    vertexShader: POINT_VERTEX,
    fragmentShader: POINT_FRAGMENT,
    uniforms: {
      uTime: { value: 0 }, uDraw: { value: 0 }, uFade: { value: 1 },
      uPx: { value: 800 }, uSize: { value: size }, uMode: { value: mode },
      uShock: { value: 0 },
      uC: { value: new THREE.Vector3(...circle.centre) },
      uU: { value: new THREE.Vector3(...circle.u) },
      uV: { value: new THREE.Vector3(...circle.v) },
      uR: { value: circle.radius },
      uStart: { value: circle.startAngle },
      uBase: { value: new THREE.Vector3(WAND_ALBUM.centre[0], WAND_ALBUM.centre[1] + 0.005, WAND_ALBUM.centre[2]) },
      uColor: { value: color },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  })
}

function seededPoints(count, seed) {
  // Deterministic low-discrepancy seeds: (at, speed, phase, spread).
  const data = new Float32Array(count * 4)
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    data[i * 4] = (i * 0.6180339 + seed) % 1
    data[i * 4 + 1] = 0.3 + ((i * 0.37 + seed) % 0.55)
    data[i * 4 + 2] = (i * 0.173 + seed) % 1
    data[i * 4 + 3] = (i * 0.911 + seed * 3) % 1
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(data, 4))
  return g
}

// ---------------------------------------------------------------------------
// Wand model
// ---------------------------------------------------------------------------
const yAxis = new THREE.Vector3(0, 1, 0)
const WOOD = '#2f1b10'
const GOLD = '#d8b25a'

function wandShaftGeometry(length) {
  // Lathe profile from the tip (y = 0) towards the hand: a slender, slightly
  // swelling shaft, a collar, a ringed grip and a pommel.
  const L = length
  const pts = [
    [0.0011, 0], [0.0016, 0.012], [0.0026, L * 0.3], [0.0036, L * 0.55],
    [0.0042, L * 0.66], [0.0046, L * 0.68], [0.0043, L * 0.7],
    [0.0052, L * 0.72], [0.0054, L * 0.9], [0.0048, L * 0.96], [0.0030, L], [0, L],
  ]
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 20)
}

const dirTmp = new THREE.Vector3()
const tipTmp = new THREE.Vector3()

/**
 * A wand traces a glowing sigil in the air above the closed album, then flicks
 * towards the cover in a burst of light that ripples across the desk. It never
 * touches the desk or the book. Everything is driven by `introAnimation.wandRef`
 * (written by the GSAP timeline): appear / draw / sigil / ring / shock, each 0..1.
 *
 * Self-contained: no models, no external textures, one shared point light. All
 * strokes and particles are shaded on the GPU. Mounted only while the intro plays.
 */
export function MagicWandIntro({ introAnimation, tipLightRef: sharedTipLight }) {
  const { invalidate } = useThree()
  const circle = LOCAL_CIRCLE
  const rigRef = useRef()
  const wandRef = useRef()
  const ownTipLight = useRef()
  // The light lives in SceneStage for the whole session: adding or removing a
  // light changes every material's shader key and recompiles the entire scene
  // (a visible hitch at the intro start and again when the wand leaves).
  const tipLightRef = sharedTipLight || ownTipLight
  useEffect(() => () => { if (tipLightRef.current) tipLightRef.current.intensity = 0 }, [tipLightRef])

  const flareRef = useRef()
  const coreRef = useRef()
  const haloRef = useRef()
  const burstRef = useRef()
  const flashRef = useRef()
  const waveRef = useRef()
  const wave2Ref = useRef()
  const sigilSpinRef = useRef()

  const glow = useMemo(makeGlowTexture, [])
  const star = useMemo(makeStarTexture, [])

  const ringGeometry = useMemo(() => {
    const pts = Array.from({ length: TRAIL_POINTS }, (_, i) => circlePoint(i / (TRAIL_POINTS - 1), circle))
    return buildRibbonGeometry([{ points: pts, start: 0, span: 1 }])
  }, [circle])
  const ringMaterial = useMemo(() => ribbonMaterial({ width: 0.0036, floor: 0.4 }), [])

  const sigilGeometry = useMemo(() => buildRibbonGeometry(buildSigilStrokes(circle.radius)), [circle])
  const sigilMaterial = useMemo(() => ribbonMaterial({ width: 0.0016, floor: 0.82 }), [])
  const sparkGeometry = useMemo(() => seededPoints(SPARK_COUNT, 0.0), [])
  const sparkMaterial = useMemo(() => pointMaterial(0, new THREE.Vector3(2.6, 1.6, 0.7), 0.009, circle), [circle])
  const moteGeometry = useMemo(() => seededPoints(MOTE_COUNT, 0.37), [])
  const moteMaterial = useMemo(() => pointMaterial(1, new THREE.Vector3(1.9, 1.25, 0.55), 0.011, circle), [circle])

  const shaftGeometry = useMemo(() => wandShaftGeometry(WAND_BODY.length), [])

  useEffect(() => () => {
    for (const d of [ringGeometry, ringMaterial, sigilGeometry, sigilMaterial, sparkGeometry,
      sparkMaterial, moteGeometry, moteMaterial, shaftGeometry, glow, star]) d.dispose()
  }, [ringGeometry, ringMaterial, sigilGeometry, sigilMaterial, sparkGeometry, sparkMaterial,
    moteGeometry, moteMaterial, shaftGeometry, glow, star])

  useFrame((state) => {
    const wand = introAnimation?.wandRef?.current
    if (!wand) return
    const { appear = 0, draw = 0, sigil = 0, ring = 1, shock = 0 } = wand
    const time = state.clock.getElapsedTime()
    const cam = state.camera
    cam.updateMatrixWorld()
    const world = wandCircleForCamera(
      cam.position.toArray(),
      _axis.set(1, 0, 0).transformDirection(cam.matrixWorld).toArray(),
      _axis.set(0, 1, 0).transformDirection(cam.matrixWorld).toArray(),
      _axis.set(0, 0, -1).transformDirection(cam.matrixWorld).toArray(),
    )
    const touch = world.centre
    const origin = circlePoint(0, world)
    if (rigRef.current) {
      _u.fromArray(world.u); _v.fromArray(world.v); _n.crossVectors(_u, _v)
      rigRef.current.position.fromArray(world.centre)
      rigRef.current.quaternion.setFromRotationMatrix(_m.makeBasis(_u, _v, _n))
    }
    for (const m of [sparkMaterial, moteMaterial]) {
      m.uniforms.uC.value.fromArray(world.centre)
      m.uniforms.uU.value.fromArray(world.u)
      m.uniforms.uV.value.fromArray(world.v)
    }
    if (flashRef.current) flashRef.current.position.fromArray(touch)
    if (burstRef.current) burstRef.current.position.fromArray(touch)
    const px = (state.size.height * state.viewport.dpr) / (2 * Math.tan((cam.fov * Math.PI) / 360))

    // --- strokes, embers, motes: uniforms only -------------------------
    ringMaterial.uniforms.uReveal.value = draw
    ringMaterial.uniforms.uFade.value = ring
    ringMaterial.uniforms.uTime.value = time
    sigilMaterial.uniforms.uReveal.value = sigil
    sigilMaterial.uniforms.uFade.value = ring * (0.7 + 0.3 * Math.sin(time * 3.2))
    sigilMaterial.uniforms.uTime.value = time
    for (const m of [sparkMaterial, moteMaterial]) {
      m.uniforms.uTime.value = time
      m.uniforms.uDraw.value = draw
      m.uniforms.uFade.value = ring
      m.uniforms.uPx.value = px
      m.uniforms.uShock.value = shock
    }
    if (sigilSpinRef.current) {
      // The whole inner sigil turns slowly in its plane, faster as it ignites.
      sigilSpinRef.current.rotation.z = time * 0.18 + sigil * 0.9
      sigilSpinRef.current.visible = sigil > 0.001 && ring > 0.001
    }

    // --- wand + tip -----------------------------------------------------
    // Stroke first; then a flick down towards the cover (stopping above it).
    const stroke = circlePoint(Math.max(draw, 0), world)
    const strike = shock > 0 && shock < 1 ? Math.sin(Math.min(1, shock * 4) * Math.PI) : 0
    const tip = [
      stroke[0] + (touch[0] - stroke[0]) * strike,
      stroke[1] + (touch[1] - stroke[1]) * strike,
      stroke[2] + (touch[2] - stroke[2]) * strike,
    ]
    // The hand brings the wand in from the lower right and takes it back out.
    const enter = (1 - appear) * (1 - appear)
    const dir = wandHandDirection(tip, origin)
    tipTmp.set(
      tip[0] + (0.6 * enter) * 0.22,
      tip[1] - (0.5 * enter) * 0.22,
      tip[2] + (0.6 * enter) * 0.22,
    )
    if (wandRef.current) {
      wandRef.current.position.copy(tipTmp)
      dirTmp.set(dir[0], dir[1], dir[2])
      wandRef.current.quaternion.setFromUnitVectors(yAxis, dirTmp)
      wandRef.current.visible = appear > 0.001
      wandRef.current.traverse((o) => {
        if (o.material && o.material.userData.wand) o.material.opacity = appear
      })
    }
    const drawing = draw > 0 && draw < 1 ? 1 : 0.4
    if (tipLightRef.current) {
      tipLightRef.current.position.set(tipTmp.x, tipTmp.y + 0.02, tipTmp.z)
      tipLightRef.current.intensity = appear * (0.06 + 0.12 * drawing)
    }
    const flicker = 1 + 0.12 * Math.sin(time * 21) + 0.07 * Math.sin(time * 37)
    const place = (ref, scale, opacity) => {
      if (!ref.current) return
      ref.current.position.copy(tipTmp)
      ref.current.scale.setScalar(scale)
      ref.current.material.opacity = opacity
    }
    place(coreRef, 0.011 * flicker * appear, appear)
    place(haloRef, 0.04 * flicker * appear, appear * 0.9)
    place(flareRef, (0.055 + 0.03 * drawing) * flicker * appear, appear * 0.75)
    if (flareRef.current) flareRef.current.material.rotation = time * 0.9

    // --- the finishing flash --------------------------------------------
    const on = shock > 0.001 && shock < 0.999
    const k = Math.sin(Math.min(1, shock) * Math.PI)
    if (flashRef.current) {
      flashRef.current.visible = on
      flashRef.current.scale.setScalar(0.05 + shock * 0.26)
      flashRef.current.material.opacity = on ? k : 0
    }
    if (burstRef.current) {
      const burstK = Math.min(1, shock * 3.2)
      burstRef.current.visible = on
      burstRef.current.scale.setScalar(0.05 + 0.5 * (1 - Math.pow(1 - burstK, 3)))
      burstRef.current.material.opacity = on ? Math.pow(1 - Math.min(1, shock * 1.4), 1.6) : 0
      burstRef.current.material.rotation = shock * 0.8
    }
    const wave = (ref, delay) => {
      if (!ref.current) return
      const s = Math.max(0, Math.min(1, (shock - delay) / (1 - delay)))
      ref.current.visible = s > 0.001 && s < 0.999
      const eased = 1 - Math.pow(1 - s, 3)
      ref.current.scale.setScalar(0.03 + eased * 0.5)
      ref.current.material.opacity = Math.pow(1 - s, 1.5) * 0.9
    }
    wave(waveRef, 0)
    wave(wave2Ref, 0.14)

    invalidate()
  })

  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }

  return (
    <group name="MagicWandIntro">
      <group ref={rigRef}>
        <mesh geometry={ringGeometry} material={ringMaterial} renderOrder={3} frustumCulled={false} raycast={noRaycast} />
        <group ref={sigilSpinRef} visible={false}>
          <mesh geometry={sigilGeometry} material={sigilMaterial} renderOrder={3} frustumCulled={false} raycast={noRaycast} />
        </group>
      </group>

      <points geometry={sparkGeometry} material={sparkMaterial} renderOrder={3} frustumCulled={false} raycast={noRaycast} />
      <points geometry={moteGeometry} material={moteMaterial} renderOrder={3} frustumCulled={false} raycast={noRaycast} />

      {/* Ripples of light running outwards across the desk from under the sigil. */}
      {[waveRef, wave2Ref].map((ref, i) => (
        <mesh key={i} ref={ref} visible={false} renderOrder={2} raycast={noRaycast}
          position={[WAND_ALBUM.centre[0], DESK_Y, WAND_ALBUM.centre[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.93, 1, 96]} />
          <meshBasicMaterial color={new THREE.Color(2.4, 1.55, 0.65)} opacity={0} {...additive} />
        </mesh>
      ))}

      <sprite ref={flashRef} renderOrder={4} visible={false}>
        <spriteMaterial map={glow} color={new THREE.Color(2.6, 1.7, 0.7)} opacity={0}
          depthTest={false} {...additive} />
      </sprite>
      <sprite ref={burstRef} renderOrder={4} visible={false}>
        <spriteMaterial map={star} color={new THREE.Color(2.8, 1.9, 0.9)} opacity={0}
          depthTest={false} {...additive} />
      </sprite>

      {!sharedTipLight && <pointLight ref={ownTipLight} color="#ffc27a" intensity={0} distance={0.4} decay={2} />}
      <sprite ref={haloRef} renderOrder={4}>
        <spriteMaterial map={glow} color={new THREE.Color(1.9, 1.15, 0.5)} opacity={0} {...additive} />
      </sprite>
      <sprite ref={flareRef} renderOrder={4}>
        <spriteMaterial map={star} color={new THREE.Color(2.2, 1.6, 0.8)} opacity={0} {...additive} />
      </sprite>
      <sprite ref={coreRef} renderOrder={5}>
        <spriteMaterial map={glow} color={new THREE.Color(3.0, 2.6, 1.9)} opacity={0} {...additive} />
      </sprite>

      {/* Wand: the group origin is the tip; the shaft extends towards the hand. */}
      <group ref={wandRef} visible={false}>
        <mesh geometry={shaftGeometry} raycast={noRaycast}>
          <meshStandardMaterial color={WOOD} roughness={0.42} metalness={0.05} transparent userData={{ wand: true }} />
        </mesh>
        {/* gold collar, grip rings and pommel */}
        {[0.68, 0.72, 0.8, 0.88].map((f) => (
          <mesh key={f} position={[0, WAND_BODY.length * f, 0]} raycast={noRaycast}>
            <cylinderGeometry args={[0.0056, 0.0056, f === 0.68 ? 0.004 : 0.0022, 18]} />
            <meshStandardMaterial color={GOLD} roughness={0.28} metalness={0.92} transparent userData={{ wand: true }} />
          </mesh>
        ))}
        <mesh position={[0, WAND_BODY.length + 0.0012, 0]} raycast={noRaycast}>
          <sphereGeometry args={[0.0058, 18, 12]} />
          <meshStandardMaterial color={GOLD} roughness={0.28} metalness={0.92} transparent userData={{ wand: true }} />
        </mesh>
        {/* the tip itself glows */}
        <mesh raycast={noRaycast}>
          <sphereGeometry args={[0.0019, 12, 8]} />
          <meshBasicMaterial color={new THREE.Color(3, 2.3, 1.2)} toneMapped={false} transparent userData={{ wand: true }} />
        </mesh>
      </group>
    </group>
  )
}
