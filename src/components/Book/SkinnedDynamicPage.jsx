import React, { useMemo, useRef, useEffect, useLayoutEffect } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { PAGE_WIDTH, PAGE_LENGTH, PAGE_THICKNESS } from '../../utils/boundPageMath.js'

/**
 * Turning leaf.
 *
 * The deformation is a port of cijjas/page-turn-book (MIT, Copyright (c) cijjas),
 * itself based on the magazine at paper.design/mono: one flat sheet whose
 * vertices are folded, curled and bent in the vertex shader, so the paper is
 * never a rigid hinge-and-bones chain. See THIRD_PARTY_NOTICES.md.
 *
 * What differs from upstream: the sheet lives in the album's own gutter space
 * (hinge anchors, wing tilt and resting-crown profile come from the book), the
 * progress is supplied by useBookInteraction (or the intro timeline) instead
 * of an internal tween, and the curl is a per-flip random corner roll rather
 * than a pointer projection.
 */
const RELIC_LOOK = typeof window !== 'undefined' &&
  ['relic', 'hero'].includes(new URLSearchParams(window.location.search).get('look'))

const PAGE_W = PAGE_WIDTH
const ASPECT = PAGE_LENGTH / PAGE_WIDTH
const HALF = ASPECT / 2
const LEAF_LIFT = 0.0012
const SEG_X = 64
const SEG_Y = Math.round(SEG_X * ASPECT)

// Upstream curl tuning (engine.js DEFAULT_CONFIG.curl / hover).
const CURL = { angleMaxDeg: 45, curlArc: 0.88, curlArcJitter: 0.2, curlAngleJitter: 0.3, curlTiltJitterDeg: 6, cornerRollMax: 2.3, curveSmoothTime: 0.5 }
const HOVER_PROGRESS = 0.03

// Fitted to restingPageLift() so the leaf leaves and meets the bound sheets
// without a step (values are in page widths; upstream's defaults are for a
// loose magazine and sit far higher).
const SHAPE = { liftMaxX: 0.15, liftMaxZ: 0.0216, liftDipX: 0.58, liftDipZ: 0.01, liftMidX: 0.72, liftMidZ: 0.00466, liftEdgeZ: 0.00202, wrinkle: 0.05 }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const lerp = (a, b, t) => a + (b - a) * t

const VERTEX = /* glsl */`
  const float SHEET_ASPECT = ${ASPECT.toFixed(5)};
  const float NORMAL_EPSILON = 0.03;
  const float HALF_PI = 1.57079633;
  uniform float LIFT_MAX_X, LIFT_MAX_Z, LIFT_DIP_X, LIFT_DIP_Z, LIFT_MID_X, LIFT_MID_Z, LIFT_EDGE_Z, DEFORM;
  uniform float uFlipProgress, uWrinkleSide, uBendAngle, uDirection;
  uniform vec2 uFold, uCurl, uFlipRotation;
  attribute vec3 aNoise;

  vec3 _sheetPosition(vec2 uv, float rawNoise) {
    float flatX = uv.x;
    float flatY = (uv.y - 0.5) * SHEET_ASPECT;
    float wrinkle = mix(rawNoise, 1.0 - rawNoise, uFlipProgress) - 0.5;
    wrinkle *= smoothstep(0.0, 0.35, uv.x) * DEFORM;

    float lift;
    if (uv.x <= LIFT_MAX_X) lift = LIFT_MAX_Z * sin(uv.x / LIFT_MAX_X * HALF_PI);
    else if (uv.x <= LIFT_DIP_X) lift = mix(LIFT_MAX_Z, LIFT_DIP_Z, smoothstep(LIFT_MAX_X, LIFT_DIP_X, uv.x));
    else if (uv.x <= LIFT_MID_X) lift = mix(LIFT_DIP_Z, LIFT_MID_Z, smoothstep(LIFT_DIP_X, LIFT_MID_X, uv.x));
    else lift = mix(LIFT_MID_Z, LIFT_EDGE_Z, 1.0 - cos((uv.x - LIFT_MID_X) / (1.0 - LIFT_MID_X) * HALF_PI));

    float localU =  flatX * uFold.x + flatY * uFold.y;
    float localV = -flatX * uFold.y + flatY * uFold.x;
    float beyond = max(0.0, localU - uCurl.x);
    float angle = beyond / uCurl.y * uBendAngle;
    float sinc = abs(angle) < 1e-4 ? 1.0 : sin(angle) / angle;
    float versine = abs(angle) < 1e-4 ? 0.0 : (1.0 - cos(angle)) / angle;
    float curledU = localU - beyond + beyond * sinc;
    float pz = -uDirection * beyond * versine;
    float px = curledU * uFold.x - localV * uFold.y;
    float py = curledU * uFold.y + localV * uFold.x;

    vec3 p = vec3(px * uFlipRotation.x - pz * uFlipRotation.y, py, px * uFlipRotation.y + pz * uFlipRotation.x);
    p.z += lift + uWrinkleSide * wrinkle;
    return p;
  }
  vec3 _sheetP;
`

const FRAGMENT = /* glsl */`
  uniform sampler2D uBackMap;
  uniform float PAPER_TRANSPARENCY;
`

let sheetGeometry = null
function getSheetGeometry() {
  if (sheetGeometry) return sheetGeometry
  const geo = new THREE.PlaneGeometry(1, ASPECT, SEG_X, SEG_Y)
  const uv = geo.attributes.uv
  const count = uv.count
  // Baked value-noise, so each vertex wrinkles the same way every frame.
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
  const value = (x, y) => {
    const cx = Math.floor(x), cy = Math.floor(y), fx = x - cx, fy = y - cy
    const bx = fx * fx * (3 - 2 * fx), by = fy * fy * (3 - 2 * fy)
    return lerp(lerp(hash(cx, cy), hash(cx + 1, cy), bx), lerp(hash(cx, cy + 1), hash(cx + 1, cy + 1), bx), by)
  }
  const raw = (u, v) => {
    let px = u / 1.2 + 614.98, py = (v - 0.5) * ASPECT / 1.2 + 357.42, sum = 0, amp = 0.5
    for (let o = 0; o < 3; o++) { sum += amp * value(px, py); amp *= 0.5; px *= 2; py *= 2 }
    return sum
  }
  const out = new Float32Array(count * 3)
  const du = 0.03, dv = 0.03 / ASPECT
  for (let i = 0; i < count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    out[i * 3] = raw(u, v); out[i * 3 + 1] = raw(u + du, v); out[i * 3 + 2] = raw(u, v + dv)
  }
  geo.setAttribute('aNoise', new THREE.BufferAttribute(out, 3))
  sheetGeometry = geo
  return geo
}

function createUniforms(backMap) {
  return {
    LIFT_MAX_X: { value: SHAPE.liftMaxX }, LIFT_MAX_Z: { value: SHAPE.liftMaxZ },
    LIFT_DIP_X: { value: SHAPE.liftDipX }, LIFT_DIP_Z: { value: SHAPE.liftDipZ },
    LIFT_MID_X: { value: SHAPE.liftMidX }, LIFT_MID_Z: { value: SHAPE.liftMidZ },
    LIFT_EDGE_Z: { value: SHAPE.liftEdgeZ }, DEFORM: { value: SHAPE.wrinkle },
    PAPER_TRANSPARENCY: { value: 0.04 },
    uDirection: { value: 1 }, uFlipProgress: { value: 0 }, uWrinkleSide: { value: 0 }, uBendAngle: { value: 0 },
    uFold: { value: new THREE.Vector2(1, 0) }, uCurl: { value: new THREE.Vector2(0, 1) },
    uFlipRotation: { value: new THREE.Vector2(1, 0) },
    uBackMap: { value: backMap || null },
  }
}

function createSheetMaterial(frontTexture, uniforms) {
  const mat = new THREE.MeshStandardMaterial({
    map: frontTexture || null,
    color: '#f4e9db', // same reflectance as the bound-photo crown
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: RELIC_LOOK ? 0.20 : 1,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms)
    sh.vertexShader = VERTEX + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec2 du = vec2(NORMAL_EPSILON, NORMAL_EPSILON / SHEET_ASPECT);
        vec3 p0 = _sheetPosition(uv, aNoise.x);
        vec3 px = _sheetPosition(uv + vec2(du.x, 0.0), aNoise.y);
        vec3 py = _sheetPosition(uv + vec2(0.0, du.y), aNoise.z);
        objectNormal = normalize(cross(px - p0, py - p0));
        _sheetP = p0;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = _sheetP;')
    sh.fragmentShader = FRAGMENT + sh.fragmentShader
      .replace('#include <normal_fragment_begin>', `
        vec3 normal = normalize(vNormal);
        float faceDirection = normal.z >= 0.0 ? 1.0 : -1.0;
        normal *= faceDirection;
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 frontColor = texture2D(map, vMapUv);
          vec4 backColor = texture2D(uBackMap, vec2(1.0 - vMapUv.x, vMapUv.y));
          bool facing = gl_FrontFacing;
          vec4 faceColor = facing ? frontColor : backColor;
          vec4 otherColor = facing ? backColor : frontColor;
          faceColor.rgb *= mix(vec3(1.0), otherColor.rgb, PAPER_TRANSPARENCY);
          diffuseColor *= faceColor;
        #endif`)
  }
  return mat
}

/**
 * A parked, throwaway sheet that shares the leaf's program, so the load gate
 * can compile the real shader (the leaf itself is invisible until its first
 * turn, and the renderer skips invisible objects when precompiling).
 */
export function createLeafProbe(texture) {
  // A map must be present, or the probe would compile the map-less variant.
  if (!texture) {
    texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    texture.needsUpdate = true
  }
  const uniforms = createUniforms(texture)
  const material = createSheetMaterial(texture, uniforms)
  const mesh = new THREE.Mesh(getSheetGeometry(), material)
  mesh.frustumCulled = false
  mesh.scale.setScalar(0.001)
  return {
    mesh,
    dispose() { material.dispose(); texture.dispose() },
  }
}

const cornerRollLimit = (deg) => {
  const a = Math.abs(deg) * Math.PI / 180
  return CURL.cornerRollMax / (Math.PI * (Math.cos(a) / (1 - HALF * Math.sin(a))))
}

// Upstream cornerCurve(): the bottom outer corner rolls inward by a jittered amount.
function cornerCurve(w, forward) {
  const y = -0.42 + 0.25 * w.angle
  const x = forward ? 0.92 : -0.92
  let a = Math.atan2(y, x) * 180 / Math.PI
  if (a > 90) a = 180 - a
  if (a < -90) a = -180 - a
  const dist = Math.hypot(x, y)
  const deg = clamp(-(a / 90) * CURL.angleMaxDeg * dist * (1 - w.angle * CURL.curlAngleJitter) + w.tilt * CURL.curlTiltJitterDeg, -CURL.angleMaxDeg, CURL.angleMaxDeg)
  return { curlArc: Math.min(CURL.curlArc * (1 - w.arc * CURL.curlArcJitter), cornerRollLimit(deg)), curlAngleDeg: deg }
}

// The sheet is deformed on the GPU, so a CPU raycast would test the flat plane
// (11k triangles) on every pointer event for nothing; the page blocks take the hits.
const NO_RAYCAST = () => null

export function SkinnedDynamicPage({
  progress = 0,       // 0 to 1
  progressRef,        // Optional ref for 60fps GPU animation
  anchorsRef,         // Live geometric gutter anchors shared with resting leaves
  restingProfile = true,
  direction = 1,      // 1 = forward (right-to-left), -1 = backward (left-to-right)
  wingTilt = 0.11,    // Match book obtuse wing tilt
  frontTexture,
  backTexture,
  visible = true,
  leftHeight = 0.0268,  // Elevation of left page block
  rightHeight = 0.0268, // Elevation of right page block
  gutterOffset = 0.010, // 10mm gutter offset from spine centerline
  cornerTeaseRef,
  cornerTease = 0,    // 0 to 1: subtle hover lift of corner while idle
  castShadow = false,
  receiveShadow = true,
}) {
  const groupRef = useRef()
  const meshRef = useRef()
  const state = useRef({
    wobble: { arc: 0.5, angle: 0.5, tilt: 0 },
    curve: { curlArc: 0, curlAngleDeg: 0 },
    target: { curlArc: 0, curlAngleDeg: 0 },
    lastP: 0,
    lastDir: 0,
    lastNow: 0,
    ready: false,
  })

  const uniforms = useMemo(() => createUniforms(backTexture), []) // eslint-disable-line react-hooks/exhaustive-deps
  const material = useMemo(() => createSheetMaterial(frontTexture, uniforms), []) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep textures in sync without rebuilding the material. Layout effects: they
  // must land in the same commit that shows the leaf, otherwise a queued flip
  // lifts off for a frame with the previous photos.
  useLayoutEffect(() => {
    if (frontTexture && material.map !== frontTexture) {
      const hadMap = !!material.map
      material.map = frontTexture
      if (!hadMap) material.needsUpdate = true
    }
  }, [frontTexture, material])

  useLayoutEffect(() => {
    if (backTexture) uniforms.uBackMap.value = backTexture
  }, [backTexture, uniforms])

  useEffect(() => () => { material.dispose() }, [material])

  useFrame(() => {
    // Parent intro slots are toggled imperatively by GrayboxBook. Invisible
    // slots must not keep solving on every frame.
    if (!visible || groupRef.current?.parent?.visible === false || !groupRef.current) return

    const s = state.current
    const rawP = progressRef?.current !== undefined ? progressRef.current : progress
    const p = clamp(rawP, 0, 1)
    const dirSign = direction >= 0 ? 1 : -1
    const tease = clamp(cornerTeaseRef?.current ?? cornerTease, 0, 1)

    // A fresh turn (progress leaves zero, or the direction changed) gets its
    // own corner roll, so successive pages never curl identically.
    if (!s.ready || (s.lastP <= 0.001 && p > 0.001) || dirSign !== s.lastDir) {
      if (p > 0.001 || !s.ready) {
        s.wobble = p > 0.001
          ? { arc: Math.random(), angle: Math.random(), tilt: 2 * Math.random() - 1 }
          : { arc: 0.5, angle: 0.5, tilt: 0 }
        const c = cornerCurve(s.wobble, dirSign > 0)
        s.target.curlArc = c.curlArc; s.target.curlAngleDeg = c.curlAngleDeg
        s.curve.curlArc = c.curlArc; s.curve.curlAngleDeg = c.curlAngleDeg
      }
      s.ready = true
    }
    if (p <= 0.001 && tease > 0.001) {
      const c = cornerCurve(s.wobble, dirSign > 0)
      s.target.curlArc = c.curlArc; s.target.curlAngleDeg = c.curlAngleDeg
    }
    s.lastP = p; s.lastDir = dirSign

    // Eased turn (upstream tween: cosine in time), plus the corner-tease lift.
    const eased = 0.5 * (1 - Math.cos(Math.PI * p))
    const lifted = p <= 0.001 ? tease * HOVER_PROGRESS : 0
    const engine = dirSign > 0 ? eased + lifted : 1 - eased - lifted

    const now = performance.now()
    const dt = s.lastNow ? Math.min((now - s.lastNow) / 1000, 0.1) : 1 / 60
    s.lastNow = now
    const k = 1 - Math.pow(0.001, dt / CURL.curveSmoothTime)
    s.curve.curlArc += (s.target.curlArc - s.curve.curlArc) * k
    s.curve.curlAngleDeg += (s.target.curlAngleDeg - s.curve.curlAngleDeg) * k

    // --- upstream applyUniforms ---
    const r = engine * Math.PI
    const bend = Math.sin(r) * Math.PI * s.curve.curlArc
    const l = s.curve.curlAngleDeg * Math.PI / 180
    const cs = Math.cos(l), sn = Math.sin(l)
    const len = 1 - HALF * Math.sin(Math.abs(l)), startU = 1 - len
    const m = Math.max(0, cs + sn * HALF * Math.sign(sn) - startU)
    const pb = m / len * bend
    const g = r + 0.5 * dirSign * (m * (Math.abs(pb) < 1e-4 ? 0 : (1 - Math.cos(pb)) / pb))
    // The book's wings rest at +-wingTilt, not flat: squeeze the swing into it.
    const gt = wingTilt + g * (Math.PI - 2 * wingTilt) / Math.PI

    const u = uniforms
    u.uFlipProgress.value = engine
    u.uWrinkleSide.value = Math.sin(r)
    u.uDirection.value = dirSign
    u.uBendAngle.value = bend
    u.uFold.value.set(cs, sn)
    u.uCurl.value.set(startU, len)
    u.uFlipRotation.value.set(Math.cos(gt), Math.sin(gt))

    // --- hinge placement (gutter anchors, as for the old skinned leaf) ---
    const anchors = anchorsRef?.current
    const startAnchor = dirSign > 0 ? anchors?.right : anchors?.left
    const endAnchor = dirSign > 0 ? anchors?.left : anchors?.right
    const hStart = startAnchor?.y ?? (dirSign > 0 ? rightHeight : leftHeight)
    const hEnd = endAnchor?.y ?? (dirSign > 0 ? leftHeight : rightHeight)
    const xStart = startAnchor?.x ?? (dirSign > 0 ? gutterOffset : -gutterOffset)
    const xEnd = endAnchor?.x ?? (dirSign > 0 ? -gutterOffset : gutterOffset)
    const swing = p * p * (3 - 2 * p)
    // Ride LEAF_LIFT above the static crowns: flush they z-fought and the
    // spread strobed between two photos at lift-off and landing.
    const hBase = hStart + (hEnd - hStart) * swing - (restingProfile ? PAGE_THICKNESS / 2 : 0) + LEAF_LIFT
    const liftY = 0.002 * Math.sin(Math.PI * p)

    groupRef.current.position.set(xStart + (xEnd - xStart) * eased, hBase + liftY, 0)
    if (meshRef.current) meshRef.current.visible = visible
  })

  return (
    <group ref={groupRef} visible={visible} rotation={[-Math.PI / 2, 0, 0]} scale={PAGE_W}>
      <mesh
        ref={meshRef}
        geometry={getSheetGeometry()}
        material={material}
        frustumCulled={false}
        raycast={NO_RAYCAST}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      />
    </group>
  )
}
