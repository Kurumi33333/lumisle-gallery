import React, { useMemo, useRef, useEffect } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { flipRotationProgress } from '../../utils/flipKinematics.js'
import { PAGE_WIDTH, PAGE_LENGTH, PAGE_THICKNESS, restingPageSlope } from '../../utils/boundPageMath.js'

const NUM_BONES = 32
const PAGE_W = PAGE_WIDTH
const PAGE_H = PAGE_LENGTH
const SEG_X = 48      // High-resolution subdivision along width for organic cotton flex
const SEG_Z = 24      // High-resolution subdivision along length for smooth corner roll

/**
 * SkinnedDynamicPage
 *
 * Physical simulation of heavy archival cotton paper (300gsm Hahnemühle / Somerset rag).
 * Employs a 32-bone skeletal forward kinematics chain with:
 *  - Dynamic Height Compensation: prevents Z-clipping and floating gaps between page stacks
 *  - Zero-Shift Gutter Tracking: root bone tracks precisely between left/right stack inner edges
 *  - Asymmetric Corner Peel Lead (p: 0 -> 0.28): outer corner lifts and rolls inward before spine rises
 *  - Catenary Arch & Dynamic S-Curve Traveling Wave during vertical transit
 *  - Gravity Draping (p > 0.45): paper mass causes trailing sheet to sag toward landing stack with gravity acceleration
 *  - Squeeze-film Air Cushion deceleration as paper settles onto opposite stack
 *  - Corner Tease Mode (p = 0, cornerTease > 0): tactile 3-6mm curl on bottom-right corner when hovered
 *  - Bidirectional Symmetry: identical mirroring for forward (+1) and backward (-1) flips
 */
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
  leftHeight = 0.0268,  // Elevation of left page block (e.g. 0.0268m)
  rightHeight = 0.0268, // Elevation of right page block (e.g. 0.0268m)
  gutterOffset = 0.010, // 10mm gutter offset from spine centerline
  cornerTease = 0,    // 0 to 1: subtle hover lift of corner while idle
  castShadow = true,
  receiveShadow = true,
}) {
  const meshRef = useRef()
  const groupRef = useRef()
  const bonesRef = useRef([])

  // Heavy archival cotton paper materials (ultra-matte, velvety fiber finish)
  const frontMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: frontTexture || null,
      color: '#f4e9db', // same reflectance as static bound-photo crown
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  }, [])

  const backMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: backTexture || null,
      color: '#f4e9db', // same reflectance as static bound-photo crown
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  }, [])

  // Real 0.3mm paper cuts remain visible when the turning leaf is edge-on.
  const edgeMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#e8decf',
    roughness: 0.97,
    metalness: 0,
    side: THREE.FrontSide,
  }), [])

  // Keep textures in sync without rebuilding geometry or skeletal hierarchy
  useEffect(() => {
    if (frontTexture && frontMat.map !== frontTexture) {
      frontMat.map = frontTexture
      frontMat.needsUpdate = true
    }
  }, [frontTexture, frontMat])

  useEffect(() => {
    if (backTexture && backMat.map !== backTexture) {
      backMat.map = backTexture
      backMat.needsUpdate = true
    }
  }, [backTexture, backMat])

  // Construct 32-bone skeletal chain and two-sided skinned geometry once
  const { skinnedMesh, bones } = useMemo(() => {
    // 1. Create 32-bone linear hierarchy along X
    const boneSpacing = PAGE_W / (NUM_BONES - 1)
    const boneList = []
    let currentParent = null

    for (let i = 0; i < NUM_BONES; i++) {
      const bone = new THREE.Bone()
      bone.name = `PageBone_${i}`
      if (i === 0) {
        bone.position.set(0, 0, 0)
      } else {
        bone.position.set(boneSpacing, 0, 0)
        currentParent.add(bone)
      }
      boneList.push(bone)
      currentParent = bone
    }

    // 2. Build custom two-sided BufferGeometry with dual-bone skinning
    const positions = []
    const normals = []
    const uvs = []
    const skinIndices = []
    const skinWeights = []
    const indices = []

    const nx = SEG_X
    const nz = SEG_Z
    const numVertsPerSide = (nx + 1) * (nz + 1)

    // Skin weight helper along X
    const getWeights = (x) => {
      const t = Math.max(0, Math.min(1, x / PAGE_W))
      const boneFloat = t * (NUM_BONES - 1)
      const b0 = Math.floor(boneFloat)
      const b1 = Math.min(NUM_BONES - 1, b0 + 1)
      const w1 = boneFloat - b0
      const w0 = 1.0 - w1
      return { b0, b1, w0, w1 }
    }

    // Thickness offset for heavy 300gsm paper (0.3mm total thickness)
    const halfThick = PAGE_THICKNESS / 2 // 0.15mm

    // --- FRONT SIDE (Top face, normal +Y, offset +halfThick) ---
    for (let iz = 0; iz <= nz; iz++) {
      const z = (iz / nz - 0.5) * PAGE_H
      const v = 1.0 - iz / nz
      for (let ix = 0; ix <= nx; ix++) {
        const x = (ix / nx) * PAGE_W
        const u = ix / nx
        positions.push(x, halfThick, z)
        normals.push(0, 1, 0)
        uvs.push(u, v)

        const { b0, b1, w0, w1 } = getWeights(x)
        skinIndices.push(b0, b1, 0, 0)
        skinWeights.push(w0, w1, 0, 0)
      }
    }

    // Front face indices (CCW winding viewed from +Y)
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const a = iz * (nx + 1) + ix
        const b = a + 1
        const c = (iz + 1) * (nx + 1) + ix
        const d = c + 1
        indices.push(a, c, b)
        indices.push(b, c, d)
      }
    }
    const frontIndexCount = indices.length

    // --- BACK SIDE (Bottom face, normal -Y, offset -halfThick) ---
    // Horizontal UV is mirrored (1 - u) so when flipped 180° onto left block it reads left-to-right!
    for (let iz = 0; iz <= nz; iz++) {
      const z = (iz / nz - 0.5) * PAGE_H
      const v = 1.0 - iz / nz
      for (let ix = 0; ix <= nx; ix++) {
        const x = (ix / nx) * PAGE_W
        const u = 1.0 - (ix / nx) // Mirrored UV for back face
        positions.push(x, -halfThick, z)
        normals.push(0, -1, 0)
        uvs.push(u, v)

        const { b0, b1, w0, w1 } = getWeights(x)
        skinIndices.push(b0, b1, 0, 0)
        skinWeights.push(w0, w1, 0, 0)
      }
    }

    // Back face indices (CCW winding viewed from -Y)
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const a = numVertsPerSide + iz * (nx + 1) + ix
        const b = a + 1
        const c = numVertsPerSide + (iz + 1) * (nx + 1) + ix
        const d = c + 1
        indices.push(a, b, c)
        indices.push(b, d, c)
      }
    }
    const backIndexCount = indices.length - frontIndexCount

    // Seal all four exposed cuts between the front and back faces.
    // The ribbons use the exact same bone weights as their neighboring
    // face vertices; they curl with the page instead of remaining rigid.
    const edgeIndexStart = indices.length
    const addEdgeSegment = (x0, z0, x1, z1, nx, nz, u0, u1) => {
      const start = positions.length / 3
      const corners = [
        [x0, halfThick, z0, u0, 1],
        [x0, -halfThick, z0, u0, 0],
        [x1, halfThick, z1, u1, 1],
        [x1, -halfThick, z1, u1, 0],
      ]
      for (const [x, y, z, u, v] of corners) {
        positions.push(x, y, z)
        normals.push(nx, 0, nz)
        uvs.push(u, v)
        const { b0, b1, w0, w1 } = getWeights(x)
        skinIndices.push(b0, b1, 0, 0)
        skinWeights.push(w0, w1, 0, 0)
      }
      indices.push(start, start + 1, start + 2)
      indices.push(start + 1, start + 3, start + 2)
    }

    for (let ix = 0; ix < nx; ix++) {
      const x0 = PAGE_W * ix / nx
      const x1 = PAGE_W * (ix + 1) / nx
      addEdgeSegment(x0, PAGE_H / 2, x1, PAGE_H / 2, 0, 1, ix / nx, (ix + 1) / nx)
      addEdgeSegment(x1, -PAGE_H / 2, x0, -PAGE_H / 2, 0, -1, ix / nx, (ix + 1) / nx)
    }
    for (let iz = 0; iz < nz; iz++) {
      const z0 = -PAGE_H / 2 + PAGE_H * iz / nz
      const z1 = -PAGE_H / 2 + PAGE_H * (iz + 1) / nz
      addEdgeSegment(PAGE_W, z1, PAGE_W, z0, 1, 0, iz / nz, (iz + 1) / nz)
      addEdgeSegment(0, z0, 0, z1, -1, 0, iz / nz, (iz + 1) / nz)
    }
    const edgeIndexCount = indices.length - edgeIndexStart

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4))
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4))
    geo.setIndex(indices)

    // Material groups: Group 0 = frontMat, Group 1 = backMat
    geo.addGroup(0, frontIndexCount, 0)
    geo.addGroup(frontIndexCount, backIndexCount, 1)
    geo.addGroup(edgeIndexStart, edgeIndexCount, 2)

    // 3. Create Skeleton and SkinnedMesh
    const skeleton = new THREE.Skeleton(boneList)
    const mesh = new THREE.SkinnedMesh(geo, [frontMat, backMat, edgeMat])
    mesh.add(boneList[0]) // Root bone must be child of mesh
    mesh.bind(skeleton)
    mesh.castShadow = castShadow
    mesh.receiveShadow = receiveShadow

    return { skinnedMesh: mesh, bones: boneList }
  }, [frontMat, backMat, edgeMat, castShadow, receiveShadow])

  // SkinnedMesh is mounted via <primitive>: R3F does not own its lifecycle.
  // Release one geometry, skeleton and the three leaf materials per slot.
  useEffect(() => () => {
    skinnedMesh.geometry.dispose()
    skinnedMesh.skeleton?.dispose()
    frontMat.dispose()
    backMat.dispose()
    edgeMat.dispose()
  }, [skinnedMesh, frontMat, backMat, edgeMat])

  // Cache bones for useFrame updates
  bonesRef.current = bones

  // Update physical kinematics each frame
  useFrame(() => {
    // Parent intro slots are toggled imperatively by GrayboxBook. Invisible
    // slots must not keep solving 32 bones on every frame.
    if (!visible || groupRef.current?.parent?.visible === false ||
        !bonesRef.current?.length) return

    const rawP = progressRef?.current !== undefined ? progressRef.current : progress
    const p = THREE.MathUtils.clamp(rawP, 0, 1)
    const dirSign = direction >= 0 ? 1 : -1
    const tease = THREE.MathUtils.clamp(cornerTease, 0, 1)

    // =========================================================================
    // 1. DYNAMIC HEIGHT COMPENSATION
    // =========================================================================
    // hStart: elevation of the page stack from which the page lifts
    // hEnd:   elevation of the page stack where the page lands
    // Forward (+1):  Right Block (rightHeight) -> Left Block (leftHeight)
    // Backward (-1): Left Block (leftHeight)  -> Right Block (rightHeight)
    const anchors = anchorsRef?.current
    const startAnchor = dirSign > 0 ? anchors?.right : anchors?.left
    const endAnchor = dirSign > 0 ? anchors?.left : anchors?.right
    const hStart = startAnchor?.y ?? (dirSign > 0 ? rightHeight : leftHeight)
    const hEnd = endAnchor?.y ?? (dirSign > 0 ? leftHeight : rightHeight)

    // The static top sheet is the leaf's visible face; subtract half its
    // physical 0.3mm thickness so either face lands flush at the handoff.
    const stackTransition = p * p * (3 - 2 * p)
    const hBase = hStart + (hEnd - hStart) * stackTransition -
      (restingProfile ? PAGE_THICKNESS / 2 : 0)

    // =========================================================================
    // 2. ROOT BONE ROTATION & DELAYED CORNER PEEL ENVELOPE
    // =========================================================================
    // In authentic page turning, the outer corner peels first (p: 0 -> 0.28)
    // before the spine root rotates. pRot models this initial physical hesitation.
    // Accurately aligns with 167° obtuse wing tilt at both start and landing page stacks.
    const pRot = flipRotationProgress(p)
    const startAngle = dirSign > 0 ? wingTilt : Math.PI - wingTilt
    const endAngle = dirSign > 0 ? Math.PI - wingTilt : wingTilt
    const rootAngle = startAngle + (endAngle - startAngle) * pRot

    // =========================================================================
    // 3. ZERO-SHIFT GUTTER ALIGNMENT & SPINE ARCH LIFT
    // =========================================================================
    // Eliminates the 3mm initial and landing shift:
    // When flipping forward (+1): root bone starts at +gutterOffset (matching RightPageBlock inner edge)
    // and glides across the spine to -gutterOffset (matching LeftPageBlock inner edge).
    // When flipping backward (-1): starts at -gutterOffset and glides to +gutterOffset.
    const xStart = startAnchor?.x ?? (dirSign > 0 ? gutterOffset : -gutterOffset)
    const xEnd = endAnchor?.x ?? (dirSign > 0 ? -gutterOffset : gutterOffset)
    const rootX = xStart + (xEnd - xStart) * pRot

    const rootLiftEnvelope = Math.sin(Math.pow(p, 0.92) * Math.PI)
    const maxLift = 0.028 // 28mm peak lift clearance above stack
    const liftY = maxLift * Math.pow(Math.max(0, rootLiftEnvelope), 1.2)

    const rootBone = bonesRef.current[0]
    rootBone.position.set(rootX, hBase + liftY, 0)
    rootBone.rotation.set(0, 0, rootAngle)

    // =========================================================================
    // 4. KINEMATIC ENVELOPES
    // =========================================================================
    // (a) Active Tease: hover curl decays seamlessly as flip starts
    const activeTease = tease * Math.max(0, 1.0 - p / 0.16)

    // (b) Corner Peel Lead: outer tip bones lift and twist during p: 0 -> 0.28
    let dynamicPeel = 0
    if (p < 0.32) {
      const peelNorm = p / 0.32
      dynamicPeel = Math.sin(peelNorm * Math.PI) * Math.pow(1.0 - peelNorm, 0.45)
    }
    const peelIntensity = Math.min(1.0, activeTease * 0.85 + dynamicPeel * 1.25)

    // (c) Gravity Draping (p > 0.42):
    // Once past vertical (90°), heavy cotton paper (300gsm) sags downward
    // under gravity acceleration toward the landing stack instead of staying stiff.
    let gravityDrape = 0
    if (p > 0.42) {
      const drapeNorm = (p - 0.42) / 0.58
      const drapeAccel = Math.pow(drapeNorm, 1.35) // Gravitational acceleration
      // Pneumatic air cushioning as falling sheet approaches stack (p: 0.80 -> 1.0)
      const airCushion = p > 0.80 ? Math.pow((1.0 - p) / 0.20, 1.35) : 1.0
      gravityDrape = drapeAccel * airCushion
    }

    // (d) Aerodynamic Arch & S-Curve Traveling Wave
    const archIntensity = Math.sin(p * Math.PI) * 0.025
    const sWave = (p - 0.48) * Math.sin(p * Math.PI) * 0.018

    // =========================================================================
    // 5. PER-BONE FORWARD KINEMATICS (Bones 1 to 31)
    // =========================================================================
    for (let i = 1; i < NUM_BONES; i++) {
      const bone = bonesRef.current[i]
      const u = i / (NUM_BONES - 1) // 0 (near spine) to 1 (outer page tip)

      // Weight profiles across the bone chain:
      // - tipWeight: strongly concentrates deformation at outer tip (i >= 20, u >= 0.65)
      const tipWeight = Math.pow(u, 2.8)

      // - drapeWeight: Euler-Bernoulli cantilever bending moment under uniform mass
      const drapeWeight = u * Math.sin(u * Math.PI * 0.5) * (1.1 - 0.2 * u)

      // - archWeight: catenary arch bending across mid-sheet
      const archWeight = Math.sin(u * Math.PI) * (1.0 - 0.25 * u)

      // --- ROTATION AROUND LOCAL Z (Pitch Curvature in Page Width Plane) ---
      // 1. Corner peel & tease upward curl
      const bendPeel = peelIntensity * tipWeight * 0.038
      // 2. Aerodynamic arch lag and inflection traveling wave
      const bendArch = -archIntensity * archWeight + sWave * tipWeight
      // 3. Gravity draping: downward deflection toward landing stack
      const bendDrape = gravityDrape * drapeWeight * 0.044

      // At either resting endpoint, the static photo profile is the actual
      // shape of the leaf. A flipped leaf's local normal faces the opposite
      // way, hence the smoothly inverted tangent at the landing endpoint.
      const profileSign = dirSign * (1 - 2 * pRot)
      const restBend = restingProfile
        ? profileSign * (restingPageSlope(u) - restingPageSlope((i - 1) / (NUM_BONES - 1)))
        : 0
      const totalBend = bendPeel + bendArch + bendDrape
      bone.rotation.z = restBend + dirSign * totalBend

      // --- ROTATION AROUND LOCAL X (Torsion / Roll: 3D Corner Peeling & Twisting) ---
      // Negative rotation around local X lifts the +Z edge (bottom corner facing reader)
      // while keeping the top corner resting naturally, creating an authentic 3D diagonal curl.
      const rollPeel = -peelIntensity * Math.pow(u, 2.2) * 0.015
      const rollFlight = -Math.sin(p * Math.PI) * (1.0 - p) * Math.pow(u, 1.8) * 0.005
      const totalRoll = (rollPeel + rollFlight) * (1.0 - Math.pow(p, 3.0))
      bone.rotation.x = dirSign * totalRoll

      // --- ROTATION AROUND LOCAL Y (Yaw: Subtle Paper Fiber Diagonal Tension) ---
      const yawTension = peelIntensity * Math.pow(u, 2.0) * 0.003
      bone.rotation.y = dirSign * yawTension
    }

    if (meshRef.current) {
      meshRef.current.visible = visible
    }
  })

  return (
    <group ref={groupRef} visible={visible}>
      <primitive
        ref={meshRef}
        object={skinnedMesh}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      />
    </group>
  )
}
