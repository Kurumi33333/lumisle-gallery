import React, { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { STUDIO_ATMOSPHERE, STUDIO_KEY_POSITION_MM } from '../utils/studioLook.js'

/**
 * Atmosphere for the studio look, all of it cheap (no extra render passes):
 *
 *  - Light shafts: a few soft camera-facing ribbons laid along the key light's
 *    ray, shaded with drifting noise so the beams breathe like dusty air.
 *  - Dust motes drifting through the beam, brightest where they cross it.
 *  - A flickering warm point light at the candle flame.
 */

const KEY = new THREE.Vector3(
  STUDIO_KEY_POSITION_MM.posX / 1000,
  STUDIO_KEY_POSITION_MM.posY / 1000,
  STUDIO_KEY_POSITION_MM.posZ / 1000,
)
const TARGET = new THREE.Vector3(...STUDIO_ATMOSPHERE.beamTarget)
const DIR = TARGET.clone().sub(KEY).normalize()

const SHAFT_VERT = /* glsl */ `
  uniform vec3 uCenter;
  uniform vec3 uAxis;
  uniform float uLength;
  uniform float uWidth;
  varying vec2 vUv;
  varying float vHeight;
  void main() {
    vUv = uv;
    // Ribbon that always faces the camera while staying on the light ray.
    vec3 toCam = normalize(cameraPosition - uCenter);
    vec3 side = normalize(cross(uAxis, toCam));
    vec3 p = uCenter + uAxis * ((uv.y - 0.5) * uLength) + side * ((uv.x - 0.5) * uWidth);
    vHeight = p.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`

const SHAFT_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uStrength;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vHeight;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    float across = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
    across = pow(across, 1.6);
    // Fade in from the window, die out as the beam reaches the desk.
    // Fade in from the window and, by HEIGHT, before the beam can touch the
    // book or desk: a ribbon cutting through geometry shows a hard edge.
    float along = smoothstep(0.0, 0.3, vUv.y) * smoothstep(0.06, 0.3, vHeight);
    float t = uTime;
    float streak = noise(vec2(vUv.x * 7.0 + uSeed + t * 0.05, vUv.y * 1.6 - t * 0.04));
    streak += 0.5 * noise(vec2(vUv.x * 17.0 - uSeed - t * 0.08, vUv.y * 3.2 + t * 0.06));
    streak = smoothstep(0.55, 1.3, streak);
    // Slow cloud-like pulse so the shafts breathe instead of sitting still.
    float breathe = 0.78 + 0.22 * sin(t * 0.35 + uSeed * 3.1) * sin(t * 0.17 + uSeed);
    float a = across * along * streak * breathe * uStrength;
    gl_FragColor = vec4(uColor * a, a);
  }
`

function Shafts() {
  const { shafts } = STUDIO_ATMOSPHERE
  const materials = useMemo(() => shafts.map((s, i) => new THREE.ShaderMaterial({
    vertexShader: SHAFT_VERT,
    fragmentShader: SHAFT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      uCenter: { value: TARGET.clone().add(new THREE.Vector3(...s.offset)) },
      uAxis: { value: DIR.clone() },
      uLength: { value: STUDIO_ATMOSPHERE.beamLength },
      uWidth: { value: s.width },
      uTime: { value: 0 },
      uSeed: { value: i * 1.73 + 0.4 },
      uStrength: { value: s.strength },
      uColor: { value: new THREE.Color(STUDIO_ATMOSPHERE.beamColor) },
    },
  })), [shafts])
  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (const m of materials) m.uniforms.uTime.value = t
  })
  return (
    <group name="StudioLightShafts">
      {materials.map((material, i) => (
        <mesh key={i} geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />
      ))}
    </group>
  )
}

const MOTE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform vec3 uKey;
  uniform vec3 uAxis;
  attribute vec3 aSeed;
  varying float vGlow;
  void main() {
    vec3 p = position;
    float t = uTime;
    // Slow upward drift with a lazy wobble; wraps inside the volume.
    p.y = mod(p.y + t * (0.004 + aSeed.x * 0.006), 0.9);
    p.x += sin(t * 0.21 + aSeed.y * 6.28) * 0.02;
    p.z += cos(t * 0.17 + aSeed.z * 6.28) * 0.02;
    // Distance to the key ray: motes light up inside the beam, die outside.
    vec3 rel = p - uKey;
    float along = dot(rel, uAxis);
    float d = length(rel - uAxis * along);
    float inBeam = 1.0 - smoothstep(0.05, 0.38, d);
    float twinkle = 0.6 + 0.4 * sin(t * (0.8 + aSeed.x * 1.4) + aSeed.y * 40.0);
    vGlow = inBeam * twinkle;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.6 + aSeed.z * 0.8) * (1.0 / -mv.z);
  }
`

const MOTE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vGlow;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = (1.0 - smoothstep(0.0, 1.0, d));
    a *= a * vGlow * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`

function Motes() {
  const { motes } = STUDIO_ATMOSPHERE
  const { geometry, material } = useMemo(() => {
    const count = motes.count
    const positions = new Float32Array(count * 3)
    const seeds = new Float32Array(count * 3)
    // Deterministic scatter so the layout never changes between visits.
    let s = 1337
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rnd() - 0.5) * motes.spread[0] + motes.centre[0]
      positions[i * 3 + 1] = rnd() * 0.9
      positions[i * 3 + 2] = (rnd() - 0.5) * motes.spread[2] + motes.centre[2]
      seeds[i * 3] = rnd()
      seeds[i * 3 + 1] = rnd()
      seeds[i * 3 + 2] = rnd()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3))
    const m = new THREE.ShaderMaterial({
      vertexShader: MOTE_VERT,
      fragmentShader: MOTE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: motes.size },
        uKey: { value: KEY.clone() },
        uAxis: { value: DIR.clone() },
        uColor: { value: new THREE.Color(STUDIO_ATMOSPHERE.beamColor) },
        uOpacity: { value: motes.opacity },
      },
    })
    return { geometry: g, material: m }
  }, [motes])
  useFrame(({ clock }) => { material.uniforms.uTime.value = clock.elapsedTime })
  return <points name="StudioDustMotes" geometry={geometry} material={material} frustumCulled={false} renderOrder={4} />
}

/**
 * Warm flicker at the candle. The light exists from the first frame (intensity
 * 0 until the candle has mounted) so adding it never recompiles every material
 * mid-session.
 */
function CandleLight() {
  const light = useRef()
  const flameTop = useRef(new THREE.Vector3())
  const found = useRef(false)
  const nextProbe = useRef(0)
  const box = useMemo(() => new THREE.Box3(), [])
  useFrame(({ scene, clock }) => {
    const l = light.current
    if (!l) return
    const t = clock.elapsedTime
    if (!found.current && t >= nextProbe.current) {
      nextProbe.current = t + 0.5
      const rig = scene.getObjectByName('candleRig')
      if (rig && rig.visible) {
        box.setFromObject(rig)
        if (!box.isEmpty()) {
          flameTop.current.set((box.min.x + box.max.x) / 2, box.max.y + 0.012, (box.min.z + box.max.z) / 2)
          found.current = true
        }
      }
    }
    if (!found.current) { l.intensity = 0; return }
    // Two incommensurate sines + a fast shimmer read as a living flame.
    const flick = 0.82 + 0.1 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 13.1 + 1.7) + 0.03 * Math.sin(t * 23.7)
    l.position.copy(flameTop.current)
    l.position.x += Math.sin(t * 3.1) * 0.0015
    l.intensity = STUDIO_ATMOSPHERE.candle.intensity * flick
  })
  return (
    <pointLight
      ref={light}
      name="StudioCandleLight"
      color={STUDIO_ATMOSPHERE.candle.color}
      intensity={0}
      distance={STUDIO_ATMOSPHERE.candle.distance}
      decay={2}
    />
  )
}

export function StudioAtmosphere() {
  return (
    <>
      <Shafts />
      <Motes />
      <CandleLight />
    </>
  )
}
